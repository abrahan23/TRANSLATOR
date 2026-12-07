// Quién lleva el contexto técnico (design.md de `contexto-tecnico`, D7): prepara el modelo, sigue por
// dónde va y se lo da a la cola cuando está listo. La captura no depende de nada de esto.
// Módulo puro: el modelo, la cola y el temporizador se le dan desde fuera.

import type {
  ContextEngine,
  ContextPrepareResult,
  ContextStatus,
  ContextLogEvent,
  ContextReadiness,
  ContextPrepareFailure,
} from './types';

/** Cuánto puede pasar sin noticias de la preparación antes de avisar de que no sale. */
export const CONTEXT_PREPARE_STALL_MS = 30_000;

/** Cuánto puede pasar sin que el modelo empiece a responder antes de darlo por fallo. */
export const CONTEXT_GENERATE_TIMEOUT_MS = 10_000;

function setTimer(run: () => void, ms: number): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

const prepareFailed: ContextPrepareResult = { status: 'failed', reason: 'failed' };

export interface ContextControllerOptions {
  engine: ContextEngine;
  onStatus(status: ContextStatus): void;
  onEvent?(event: ContextLogEvent): void;
  prepareStallMs?: number;
  generateTimeoutMs?: number;
  /** Llama a `run` pasado un tiempo y devuelve cómo anularlo. */
  later?: (run: () => void, ms: number) => () => void;
}

export interface ContextController {
  /**
   * Prepara el modelo, si no lo está ya. Hay que llamarla dentro de un clic y antes de cualquier espera.
   * Es también lo que hace «Reintentar el contexto».
   */
  prepare(): void;
  /** Desactiva el contexto: no se prepara nada, y el modelo que hubiera se libera. */
  disable(): void;
  /** Genera una respuesta a una pregunta. Devuelve un iterable asíncrono. */
  generate(prompt: { question: string; previousLines: string[] }): AsyncIterable<string> | null;
  /** El modelo ha dejado de contestar cuando ya generaba. */
  stopped(): void;
}

export function createContextController(options: ContextControllerOptions): ContextController {
  const { engine, onStatus, onEvent = () => undefined } = options;
  const { prepareStallMs = CONTEXT_PREPARE_STALL_MS, generateTimeoutMs = CONTEXT_GENERATE_TIMEOUT_MS, later = setTimer } = options;
  let status: ContextStatus = { status: 'off' };
  let latest = 0;
  let stalled = false;
  let downloaded = false;
  let cancelPrepareStall: (() => void) | null = null;
  let cancelGenerateTimeout: (() => void) | null = null;

  function set(next: ContextStatus): void {
    if (next === status) return;
    status = next;
    onStatus(next);
  }

  function unwatchPrepare(): void {
    cancelPrepareStall?.();
    cancelPrepareStall = null;
  }

  function unwatchGenerate(): void {
    cancelGenerateTimeout?.();
    cancelGenerateTimeout = null;
  }

  function watchPrepare(): void {
    unwatchPrepare();
    cancelPrepareStall = later(() => {
      if (status.status !== 'preparing') return;
      stalled = true;
      onEvent({ type: 'prepare-failed', reason: 'stalled' });
      set({ status: 'failed', reason: 'stalled' });
    }, prepareStallMs);
  }

  function watchGenerate(): void {
    unwatchGenerate();
    cancelGenerateTimeout = later(() => {
      if (status.status !== 'generating') return;
      onEvent({ type: 'generate-failed', reason: 'timeout' });
      set({ status: 'failed', reason: 'timeout' });
    }, generateTimeoutMs);
  }

  return {
    prepare() {
      if (status.status === 'preparing' || status.status === 'ready') return;
      const mine = ++latest;
      stalled = false;
      const onProgress = (fraction: number) => {
        if (fraction > 0 && fraction < 1) downloaded = true;
        if (mine !== latest) return;
        if (stalled && status.status === 'failed') {
          stalled = false;
          set({ status: 'preparing', progress: 0 });
        }
        if (status.status !== 'preparing') return;
        watchPrepare();
        set({ status: 'preparing', progress: fraction });
      };

      let preparation: Promise<ContextPrepareResult>;
      try {
        preparation = engine.prepare(onProgress);
      } catch {
        preparation = Promise.resolve(prepareFailed);
      }
      set({ status: 'preparing', progress: 0 });
      onEvent({ type: 'preparing' });
      watchPrepare();
      void preparation
        .catch(() => prepareFailed)
        .then((result) => {
          if (mine !== latest) return;
          if (result.status === 'ready') {
            unwatchPrepare();
            onEvent({ type: 'ready', downloaded });
            downloaded = false;
            set({ status: 'ready' });
          } else if (mine === latest && status.status === 'preparing') {
            unwatchPrepare();
            onEvent({ type: 'prepare-failed', reason: result.reason });
            set({ status: 'failed', reason: result.reason });
          }
        });
    },

    disable() {
      latest += 1;
      unwatchPrepare();
      unwatchGenerate();
      engine.dispose();
      set({ status: 'off' });
    },

    async *generate(prompt) {
      if (status.status !== 'ready') return null;
      const mine = ++latest;
      set({ status: 'generating' });
      onEvent({ type: 'generating' });
      watchGenerate();

      try {
        for await (const chunk of engine.generate(prompt)) {
          if (mine !== latest) return;
          yield chunk;
        }
        if (mine === latest) {
          unwatchGenerate();
          set({ status: 'ready' });
          onEvent({ type: 'generated' });
        }
      } catch (error) {
        if (mine !== latest) return;
        unwatchGenerate();
        if (error instanceof Error && error.name === 'AbortError') return;
        onEvent({ type: 'generate-failed', reason: 'error' });
        set({ status: 'failed', reason: 'error' });
      }
    },

    stopped() {
      if (status.status !== 'generating' && status.status !== 'ready') return;
      unwatchGenerate();
      onEvent({ type: 'generate-failed', reason: 'stopped' });
      set({ status: 'failed', reason: 'stopped' });
    },
  };
}