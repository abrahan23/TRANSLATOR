import type { TranslationQueue } from './queue';
import { isPreparing, translationOff, withProgress, type TranslationStatus } from './status';
import type { PrepareResult, TargetLanguage, TranslationEngine, TranslationFailure } from './types';

// Quién lleva la traducción (design.md de `traduccion-en-vivo`, D2 y D6): prepara el traductor, sigue por
// dónde va y se lo da a la cola cuando está listo. La captura no depende de nada de esto.
// Módulo puro: el traductor, la cola y el temporizador se le dan desde fuera.

/**
 * Cuánto puede pasar sin noticias de la preparación antes de avisar de que no sale. Es una elección, no
 * una medida. La preparación sigue por detrás: si al final termina, la traducción empieza.
 */
export const PREPARE_STALL_MS = 30_000;

/** Lo que el registro de diagnóstico anota de la traducción. Nunca texto. */
export type TranslationLogEvent =
  | { type: 'preparing' }
  | { type: 'ready'; downloaded: boolean }
  | { type: 'failed'; reason: TranslationFailure | 'stalled' };

export interface TranslationControllerOptions {
  engine: TranslationEngine;
  queue: Pick<TranslationQueue, 'setTranslator'>;
  onStatus(status: TranslationStatus): void;
  onEvent?(event: TranslationLogEvent): void;
  stallMs?: number;
  /** Llama a `run` pasado un tiempo y devuelve cómo anularlo. */
  later?: (run: () => void, ms: number) => () => void;
}

export interface TranslationController {
  /**
   * Prepara el traductor, si no lo está ya. Hay que llamarla dentro de un clic y antes de cualquier espera
   * (D2). Es también lo que hace «Reintentar la traducción».
   */
  prepare(target: TargetLanguage): void;
  /** «Sin traducción»: no se prepara nada, y el traductor que hubiera se libera. */
  disable(): void;
  /** El traductor ha dejado de contestar cuando ya traducía: lo dice la cola. */
  stopped(): void;
}

function setTimer(run: () => void, ms: number): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

const prepareFailed: PrepareResult = { status: 'failed', reason: 'failed' };

export function createTranslationController(options: TranslationControllerOptions): TranslationController {
  const { engine, queue, onStatus, onEvent = () => undefined } = options;
  const { stallMs = PREPARE_STALL_MS, later = setTimer } = options;
  let status: TranslationStatus = translationOff;
  /** El idioma al que se quiere traducir ahora. Lo que termine de prepararse para otro ya no cuenta. */
  let wanted: TargetLanguage | null = null;
  /** La última preparación pedida. Una anterior que siga en marcha solo cuenta si termina bien. */
  let latest = 0;
  /** Se avisó de que la última preparación no daba noticias. */
  let stalled = false;
  /** Chrome ha descargado el paquete del idioma en esta preparación, la pidiera el intento que la pidiera. */
  let downloaded = false;
  let cancelStall: (() => void) | null = null;

  function set(next: TranslationStatus): void {
    if (next === status) return;
    status = next;
    onStatus(next);
  }

  function unwatch(): void {
    cancelStall?.();
    cancelStall = null;
  }

  /** Empieza a contar de nuevo el tiempo sin noticias. */
  function watch(): void {
    unwatch();
    cancelStall = later(() => {
      if (!isPreparing(status)) return;
      stalled = true;
      onEvent({ type: 'failed', reason: 'stalled' });
      set(prepareFailed);
    }, stallMs);
  }

  return {
    prepare(target) {
      if (target === wanted && (isPreparing(status) || status.status === 'ready')) return;
      // El traductor que hubiera era de otro idioma: deja de usarse ya.
      if (wanted !== null && target !== wanted) queue.setTranslator(null);
      wanted = target;
      const mine = ++latest;
      stalled = false;
      const onProgress = (fraction: number) => {
        if (fraction > 0 && fraction < 1) downloaded = true;
        if (mine !== latest) return;
        // Vuelve a haber noticias de una preparación que se había dado por parada.
        if (stalled && status.status === 'failed') {
          stalled = false;
          set({ status: 'preparing' });
        }
        if (!isPreparing(status)) return;
        watch();
        set(withProgress(status, fraction));
      };
      // Lo primero, antes de tocar nada más: Chrome solo deja empezar la descarga dentro del clic (D2).
      let preparation: Promise<PrepareResult>;
      try {
        preparation = engine.prepare(target, onProgress);
      } catch {
        preparation = Promise.resolve(prepareFailed);
      }
      set({ status: 'preparing' });
      onEvent({ type: 'preparing' });
      watch();
      void preparation
        .catch(() => prepareFailed)
        .then((result) => {
          if (target !== wanted) return;
          if (result.status === 'ready') {
            // Vale aunque llegue tarde, cuando ya se había avisado.
            unwatch();
            queue.setTranslator((text) => engine.translate(text));
            if (status.status === 'ready') return;
            onEvent({ type: 'ready', downloaded });
            downloaded = false;
            set({ status: 'ready' });
          } else if (mine === latest && isPreparing(status)) {
            unwatch();
            onEvent({ type: 'failed', reason: result.reason });
            set(result);
          }
        });
    },

    disable() {
      wanted = null;
      latest += 1;
      unwatch();
      queue.setTranslator(null);
      engine.dispose();
      set(translationOff);
    },

    stopped() {
      if (status.status !== 'ready') return;
      queue.setTranslator(null);
      onEvent({ type: 'failed', reason: 'stopped' });
      set({ status: 'failed', reason: 'stopped' });
    },
  };
}
