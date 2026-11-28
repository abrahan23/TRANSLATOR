import type { CaptureLock } from '@/src/audio/capture-lock';
import type { TabCapture, TabCaptureHandlers } from '@/src/audio/tab-capture';
import type { EngineEvent, ModelSize, TranscriptionEngine } from '@/src/engine/types';
import type { DownloadOptions, ModelStore } from '@/src/model/store';
import { PROTECTED_PAGE_TEXT, startFailureText, type CaptureEnd } from './capture-text';
import type { PanelEnd, PanelEvent } from './panel-state';
import type { TargetTab } from './target-tab';

// Secuencia de «Iniciar» (design.md, D5): comprobaciones, descarga del modelo si falta, carga del
// motor y captura de la pestaña, por ese orden. Mientras dura la descarga no se captura audio. Lo que
// va pasando sale como eventos para el estado del panel (`panel-state.ts`).

/** Lo que la secuencia necesita de fuera. Las pruebas lo sustituyen por módulos simulados. */
export interface SequenceEnvironment {
  /** Lo que va pasando, para el estado del panel. */
  dispatch(event: PanelEvent): void;
  /** El tamaño del modelo elegido en los ajustes. */
  chosenSize(): Promise<ModelSize>;
  models: ModelStore;
  /** Un motor nuevo, sin cargar. */
  createEngine(): TranscriptionEngine;
  holdCaptureLock(): Promise<CaptureLock | null>;
  startTabCapture(tabId: number, handlers: TabCaptureHandlers): Promise<TabCapture>;
  whyCaptureEnded(tabId: number): Promise<CaptureEnd>;
  /** Desde «Iniciar» hasta el fin, la pestaña objetivo no cambia (design.md, D7). */
  holdTarget(): void;
  releaseTarget(): void;
  /** Mira ya si hay una captura en alguna ventana. */
  refreshCaptureActive(): Promise<void>;
}

export interface StartSequence {
  /** «Iniciar» y «Reintentar». Con algo ya en marcha no hace nada. */
  start(target: TargetTab): Promise<void>;
  /** «Volver a descargar»: como «Iniciar», pero borra el modelo guardado y lo baja otra vez. */
  redownload(target: TargetTab): Promise<void>;
  /** «Cancelar» durante la descarga. La cancela también para las demás páginas que la esperan (design.md, D4). */
  cancelDownload(): void;
  /** «Detener», el cierre del panel, una captura que se corta o un fallo del motor. */
  stop(reason?: CaptureEnd): Promise<void>;
}

/** Lo que hay en marcha desde «Iniciar» hasta el fin. */
interface Run {
  cancel: AbortController;
  /** Captura única (design.md, D13): se toma al pulsar «Iniciar» y se suelta con todo ya liberado. */
  lock: CaptureLock | null;
  engine: TranscriptionEngine | null;
  capture: TabCapture | null;
}

export function createStartSequence(environment: SequenceEnvironment): StartSequence {
  const { dispatch, models } = environment;
  let current: Run | null = null;

  /** Suelta lo que la secuencia tenga tomado. Se puede llamar más de una vez. */
  async function release(run: Run) {
    // Primero deja de llegar audio; después el motor cierra el texto que tenga abierto.
    await run.capture?.stop();
    await run.engine?.stop();
    // Con todo ya liberado, el bloqueo: deja de haber captura y otra ventana puede empezar la suya.
    await run.lock?.release();
    // Se mira en el acto para que este panel no tome su propia captura, recién terminada, por la de otra ventana.
    await environment.refreshCaptureActive();
  }

  async function end(run: Run, reason: PanelEnd) {
    await release(run);
    environment.releaseTarget();
    dispatch({ type: 'ended', end: reason });
  }

  async function stop(reason: CaptureEnd = 'stopped') {
    const run = current;
    if (!run) return;
    current = null;
    dispatch({ type: 'stop' });
    // Una descarga en marcha no se corta: otra página puede estar esperándola. La corta «Cancelar».
    await end(run, { reason });
  }

  function onEngineEvent(run: Run, event: EngineEvent) {
    if (event.type === 'text') {
      dispatch({ type: 'text', final: event.final, provisional: event.provisional });
    } else if (event.reason === 'failed' && current === run) {
      void stop('engine-failed');
    }
  }

  /**
   * Los pasos de D5 desde que se toma el bloqueo. Devuelve por qué no se ha llegado a capturar, o
   * `null` si la captura queda en marcha. Tras cada espera mira si se ha pedido el fin; si es así, lo
   * deja, y quien la llama suelta lo que haya llegado después.
   */
  async function steps(run: Run, target: TargetTab, fresh: boolean): Promise<PanelEnd | null> {
    const stopped = () => current !== run;

    // El bloqueo se toma antes que nada. Si lo tiene otra ventana, aquí no empieza nada y el aviso
    // de que hay otra captura sale en el acto.
    run.lock = await environment.holdCaptureLock();
    if (!run.lock) return { reason: 'other-capture' };
    if (stopped()) return null;

    const size = await environment.chosenSize();
    if (stopped()) return null;
    // Si no se puede saber qué hay guardado, lo explicará la descarga, que tropieza con lo mismo.
    const stored = !fresh && (await models.isDownloaded(size).catch(() => false));
    if (stopped()) return null;

    if (!stored) {
      dispatch({ type: 'download-started' });
      const options: DownloadOptions = {
        signal: run.cancel.signal,
        onProgress: (progress) => {
          if (!stopped()) dispatch({ type: 'download-progress', ...progress });
        },
      };
      // Si la descarga ya está en marcha en otra página, esto la espera y enseña su progreso (D4).
      const result = await (fresh ? models.redownload(size, options) : models.download(size, options));
      if (stopped()) return null;
      if (result.status === 'failed') return { reason: 'download-failed', failure: result.reason };
      // Un «Cancelar» que llega cuando la descarga acaba de terminar también vale: no se captura.
      if (result.status === 'cancelled' || run.cancel.signal.aborted) return { reason: 'download-cancelled' };
      dispatch({ type: 'download-done' });
    }

    run.engine = environment.createEngine();
    try {
      await run.engine.load(size);
    } catch {
      // El modelo está guardado pero no arranca: se ofrece «Volver a descargar».
      return { reason: 'model-failed' };
    }
    if (stopped()) return null;
    await run.engine.start((event) => onEngineEvent(run, event));
    if (stopped()) return null;

    // La captura se pide al final: mientras dura la descarga no se captura audio (spec `modelo-de-voz`).
    const { engine } = run;
    run.capture = await environment.startTabCapture(target.id, {
      onSamples: (samples) => engine.pushAudio(samples),
      onEnded: () =>
        void environment.whyCaptureEnded(target.id).then((reason) => {
          if (current === run) return stop(reason);
        }),
    });
    if (stopped()) return null;
    dispatch({ type: 'capture-started' });
    return null;
  }

  async function begin(target: TargetTab, fresh: boolean) {
    if (current) return;
    dispatch({ type: 'start' });
    if (target.protectedPage) {
      // Página protegida (design.md, D7): Chrome la capturaría sin dar error, así que no se le pide.
      dispatch({ type: 'ended', end: { reason: 'start-failed', text: PROTECTED_PAGE_TEXT } });
      return;
    }
    const run: Run = { cancel: new AbortController(), lock: null, engine: null, capture: null };
    current = run;
    environment.holdTarget();

    let reason: PanelEnd | null;
    try {
      reason = await steps(run, target, fresh);
    } catch (cause) {
      reason = { reason: 'start-failed', text: startFailureText(cause) };
    }
    if (current !== run) {
      // Se pidió el fin por el camino y `stop` ya lo ha contado: solo queda soltar lo que llegara después.
      await release(run);
      return;
    }
    if (!reason) return;
    current = null;
    await end(run, reason);
  }

  return {
    start: (target) => begin(target, false),
    redownload: (target) => begin(target, true),
    cancelDownload: () => current?.cancel.abort(),
    stop,
  };
}
