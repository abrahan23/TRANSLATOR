import { describe, expect, it } from 'vitest';
import type { CaptureLock } from '@/src/audio/capture-lock';
import type { TabCapture, TabCaptureHandlers } from '@/src/audio/tab-capture';
import type { EngineEvent, Fragment, ModelSize, TranscriptionEngine } from '@/src/engine/types';
import { failureText } from '@/src/model/failure-text';
import type { DownloadFailure, DownloadOptions, DownloadResult } from '@/src/model/store';
import { PROTECTED_PAGE_TEXT, captureEndText, type CaptureEnd } from './capture-text';
import {
  MODEL_FAILED_TEXT,
  initialPanel,
  mainButton,
  noticeText,
  offersRedownload,
  reducePanel,
  statusText,
  type PanelEvent,
} from './panel-state';
import { createStartSequence } from './start-sequence';
import type { TargetTab } from './target-tab';

const TAB: TargetTab = { id: 7, title: 'Llamada' };

const TINY_BYTES = 51_441_771;

const fragment = (id: string, text: string): Fragment => ({ id, text, audioEndSec: 0 });

/** Una promesa que la prueba termina cuando quiere. */
function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Deja que termine todo lo que ya puede terminar. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

/** La secuencia con módulos simulados y el estado real del panel. */
function setup(options: { stored?: ModelSize[]; chosen?: ModelSize } = {}) {
  /** Lo que se ha pedido a los módulos, en orden. */
  const log: string[] = [];
  const events: PanelEvent[] = [];
  /** Lo que ya se había pedido a los módulos cada vez que se avisó de un fin. */
  const logAtEnd: string[][] = [];
  /** Lo que el panel ha ido diciendo junto al botón. */
  const statuses: string[] = [];
  let state = initialPanel;
  const stored = new Set(options.stored ?? []);

  /** Cómo contesta cada módulo. Sin tocar, todo va bien y en el acto. */
  const answers = {
    chosenSize: async (): Promise<ModelSize> => options.chosen ?? 'tiny',
    lock: async (): Promise<CaptureLock | null> => {
      let released = false;
      return {
        // Como el bloqueo real: soltarlo otra vez no hace nada.
        async release() {
          if (!released) log.push('lock-release');
          released = true;
        },
      };
    },
    isDownloaded: async (size: ModelSize) => stored.has(size),
    load: async (): Promise<void> => undefined,
    engineStart: async (): Promise<void> => undefined,
    capture: async (): Promise<void> => undefined,
    why: async (): Promise<CaptureEnd> => 'capture-lost',
  };

  interface Download {
    options: DownloadOptions;
    finish(result: DownloadResult): void;
  }
  const downloads: Download[] = [];
  const download = (fresh: boolean) => (size: ModelSize, own: DownloadOptions = {}) => {
    log.push(`${fresh ? 'redownload' : 'download'} ${size}`);
    if (fresh) stored.delete(size);
    const result = pending<DownloadResult>();
    // Como el módulo real: cancelar termina la descarga.
    own.signal?.addEventListener('abort', () => result.resolve({ status: 'cancelled' }));
    downloads.push({
      options: own,
      finish(value) {
        if (value.status === 'done') stored.add(size);
        result.resolve(value);
      },
    });
    return result.promise;
  };

  interface FakeEngine {
    audio: Float32Array[];
    /** El motor entrega un evento a quien lo escucha. */
    emit(event: EngineEvent): void;
  }
  const engines: FakeEngine[] = [];
  function createEngine(): TranscriptionEngine {
    let listener: ((event: EngineEvent) => void) | null = null;
    let open: Fragment[] = [];
    const audio: Float32Array[] = [];
    engines.push({
      audio,
      emit(event) {
        if (event.type === 'text') open = event.provisional;
        listener?.(event);
      },
    });
    return {
      load(size) {
        log.push(`load ${size}`);
        return answers.load();
      },
      async start(onEvent) {
        log.push('engine-start');
        await answers.engineStart();
        listener = onEvent;
      },
      pushAudio: (samples) => void audio.push(samples),
      pendingSeconds: () => 0,
      async stop() {
        log.push('engine-stop');
        // Como el motor real: lo que siga abierto sale como definitivo y avisa del cierre.
        const notify = listener;
        listener = null;
        if (open.length > 0) notify?.({ type: 'text', final: open, provisional: [] });
        notify?.({ type: 'closed', reason: 'requested' });
      },
    };
  }

  const captures: TabCaptureHandlers[] = [];
  async function startTabCapture(tabId: number, handlers: TabCaptureHandlers): Promise<TabCapture> {
    log.push(`capture ${tabId}`);
    await answers.capture();
    captures.push(handlers);
    let stopped = false;
    return {
      async stop() {
        if (!stopped) log.push('capture-stop');
        stopped = true;
      },
    };
  }

  const sequence = createStartSequence({
    dispatch(event) {
      events.push(event);
      if (event.type === 'ended') logAtEnd.push([...log]);
      state = reducePanel(state, event);
      const status = statusText(state);
      if (status !== statuses.at(-1)) statuses.push(status);
    },
    chosenSize: () => answers.chosenSize(),
    models: {
      isDownloaded(size) {
        log.push(`is-downloaded ${size}`);
        return answers.isDownloaded(size);
      },
      download: download(false),
      redownload: download(true),
    },
    createEngine,
    holdCaptureLock() {
      log.push('lock');
      return answers.lock();
    },
    startTabCapture,
    whyCaptureEnded(tabId) {
      log.push(`why ${tabId}`);
      return answers.why();
    },
    holdTarget: () => void log.push('hold-target'),
    releaseTarget: () => void log.push('release-target'),
    refreshCaptureActive: async () => void log.push('refresh'),
  });

  return {
    sequence,
    answers,
    log,
    events,
    logAtEnd,
    statuses,
    downloads,
    engines,
    captures,
    stored,
    state: () => state,
    /** Cuántas veces se ha pedido algo a los módulos. */
    count: (entry: string) => log.filter((logged) => logged === entry).length,
  };
}

/** «Iniciar» con el modelo sin guardar, hasta que la descarga está en marcha. */
async function startDownloading(kit: ReturnType<typeof setup>, begin = () => kit.sequence.start(TAB)) {
  const before = kit.downloads.length;
  const started = begin();
  await settle();
  const download = kit.downloads[before];
  if (!download) throw new Error('La descarga no ha empezado.');
  return { started, download };
}

const READY_TO_CAPTURE = ['hold-target', 'lock', 'is-downloaded tiny', 'load tiny', 'engine-start', 'capture 7'];
const RELEASED = ['engine-stop', 'lock-release', 'refresh', 'release-target'];

describe('con el modelo ya guardado', () => {
  it('no descarga nada: prepara el motor, pide la captura y transcribe', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    expect(kit.log).toEqual(READY_TO_CAPTURE);
    expect(kit.statuses).toEqual(['Preparando…', 'Transcribiendo']);
    expect(kit.events.map((event) => event.type)).toEqual(['start', 'capture-started']);
    expect(mainButton(kit.state())).toEqual({ action: 'stop', enabled: true });
  });

  it('usa el tamaño elegido en los ajustes, y lo vuelve a mirar cada vez', async () => {
    const kit = setup({ stored: ['tiny', 'small', 'medium'], chosen: 'small' });
    await kit.sequence.start(TAB);
    expect(kit.log).toContain('is-downloaded small');
    expect(kit.log).toContain('load small');
    await kit.sequence.stop();
    kit.answers.chosenSize = async () => 'medium';
    await kit.sequence.start(TAB);
    expect(kit.log).toContain('load medium');
    expect(kit.downloads).toHaveLength(0);
  });

  it('el audio de la pestaña llega al motor y el texto del motor, al panel', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    const samples = new Float32Array(800);
    kit.captures[0]?.onSamples(samples);
    expect(kit.engines[0]?.audio).toEqual([samples]);
    kit.engines[0]?.emit({
      type: 'text',
      final: [fragment('1', 'Good morning.')],
      provisional: [fragment('2', 'thanks')],
    });
    expect(kit.state().transcript).toEqual({
      captures: [[fragment('1', 'Good morning.')]],
      provisional: [fragment('2', 'thanks')],
    });
  });

  it('con algo ya en marcha, otro «Iniciar» no hace nada', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    await kit.sequence.start(TAB);
    await kit.sequence.redownload(TAB);
    expect(kit.log).toEqual(READY_TO_CAPTURE);
    expect(kit.events.filter((event) => event.type === 'start')).toHaveLength(1);
  });
});

describe('con el modelo sin guardar', () => {
  it('lo descarga con el progreso a la vista y, al terminar, la transcripción empieza sola', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    expect(kit.log).toEqual(['hold-target', 'lock', 'is-downloaded tiny', 'download tiny']);
    expect(statusText(kit.state())).toBe('Descargando el modelo de voz…');
    expect(mainButton(kit.state())).toEqual({ action: 'cancel-download', enabled: true });

    download.options.onProgress?.({ loadedBytes: 0, totalBytes: TINY_BYTES });
    download.options.onProgress?.({ loadedBytes: 12_400_000, totalBytes: TINY_BYTES });
    expect(statusText(kit.state())).toBe('Descargando el modelo de voz: 12 de 51 MB');

    download.finish({ status: 'done' });
    await started;
    expect(kit.log).toEqual([...READY_TO_CAPTURE.slice(0, 3), 'download tiny', ...READY_TO_CAPTURE.slice(3)]);
    expect(kit.statuses).toEqual([
      'Preparando…',
      'Descargando el modelo de voz…',
      'Descargando el modelo de voz: 0 de 51 MB',
      'Descargando el modelo de voz: 12 de 51 MB',
      'Preparando…',
      'Transcribiendo',
    ]);
  });

  it('mientras dura la descarga no se carga el motor ni se pide la captura', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    download.options.onProgress?.({ loadedBytes: TINY_BYTES, totalBytes: TINY_BYTES });
    await settle();
    expect(kit.engines).toHaveLength(0);
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.state().phase.status).toBe('downloading');
    download.finish({ status: 'done' });
    await started;
    expect(kit.count('capture 7')).toBe(1);
  });

  it('descarga el tamaño elegido', async () => {
    const kit = setup({ stored: ['tiny'], chosen: 'small' });
    const { started, download } = await startDownloading(kit);
    expect(kit.log).toContain('download small');
    download.finish({ status: 'done' });
    await started;
    expect(kit.log).toContain('load small');
  });

  it('si la descarga ya está en marcha en otra página, la espera sin pedir otra y enseña su progreso', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    // El módulo compartido pasa aquí los avisos de la página que descarga (design.md, D4).
    download.options.onProgress?.({ loadedBytes: 30_000_000, totalBytes: TINY_BYTES });
    expect(statusText(kit.state())).toBe('Descargando el modelo de voz: 30 de 51 MB');
    download.finish({ status: 'done' });
    await started;
    expect(kit.downloads).toHaveLength(1);
    expect(kit.count('redownload tiny')).toBe(0);
    expect(kit.state().phase.status).toBe('transcribing');
  });

  it('si no se puede saber si está guardado, lo trata como sin guardar', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.isDownloaded = () => Promise.reject(new Error('La caché no se abre.'));
    const { started, download } = await startDownloading(kit);
    download.finish({ status: 'failed', reason: 'storage', detail: 'La caché no se abre.' });
    await started;
    expect(noticeText(kit.state())).toBe(failureText('storage'));
  });
});

describe('«Cancelar» durante la descarga', () => {
  it('detiene la descarga, no captura nada y vuelve a ofrecer «Iniciar»', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    download.options.onProgress?.({ loadedBytes: 12_400_000, totalBytes: TINY_BYTES });
    kit.sequence.cancelDownload();
    await started;
    expect(download.options.signal?.aborted).toBe(true);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'download-cancelled' } });
    expect(noticeText(kit.state())).toBeNull();
    expect(mainButton(kit.state())).toEqual({ action: 'start', enabled: true });
    expect(kit.engines).toHaveLength(0);
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.log.slice(-3)).toEqual(['lock-release', 'refresh', 'release-target']);
    expect(kit.stored.has('tiny')).toBe(false);
  });

  it('después se puede volver a iniciar, y descarga otra vez', async () => {
    const kit = setup();
    const first = await startDownloading(kit);
    kit.sequence.cancelDownload();
    await first.started;
    const second = await startDownloading(kit);
    expect(second.download.options.signal?.aborted).toBe(false);
    second.download.finish({ status: 'done' });
    await second.started;
    expect(kit.state().phase.status).toBe('transcribing');
  });

  it('si llega cuando la descarga acaba de terminar, tampoco se captura', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    download.finish({ status: 'done' });
    kit.sequence.cancelDownload();
    await started;
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'download-cancelled' } });
    expect(kit.engines).toHaveLength(0);
    expect(kit.count('capture 7')).toBe(0);
  });

  it('sin descarga en marcha no hace nada', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.sequence.cancelDownload();
    expect(kit.events).toEqual([]);
    await kit.sequence.start(TAB);
    kit.sequence.cancelDownload();
    await settle();
    expect(kit.state().phase.status).toBe('transcribing');
  });
});

describe('descarga que no se completa', () => {
  it.each<DownloadFailure>(['unreachable', 'server', 'interrupted', 'storage'])(
    'si falla por «%s» lo explica, no captura nada y ofrece «Reintentar»',
    async (reason) => {
      const kit = setup();
      const { started, download } = await startDownloading(kit);
      download.options.onProgress?.({ loadedBytes: 12_400_000, totalBytes: TINY_BYTES });
      download.finish({ status: 'failed', reason, detail: 'detalle para el registro' });
      await started;
      expect(noticeText(kit.state())).toBe(failureText(reason));
      expect(mainButton(kit.state())).toEqual({ action: 'retry', enabled: true });
      expect(offersRedownload(kit.state())).toBe(false);
      expect(kit.engines).toHaveLength(0);
      expect(kit.count('capture 7')).toBe(0);
      expect(kit.log.slice(-3)).toEqual(['lock-release', 'refresh', 'release-target']);
      expect(kit.stored.has('tiny')).toBe(false);
    },
  );

  it('«Reintentar» con la conexión recuperada completa la descarga y la transcripción empieza', async () => {
    const kit = setup();
    const first = await startDownloading(kit);
    first.download.finish({ status: 'failed', reason: 'unreachable', detail: 'sin red' });
    await first.started;
    const second = await startDownloading(kit);
    expect(noticeText(kit.state())).toBeNull();
    expect(statusText(kit.state())).toBe('Descargando el modelo de voz…');
    second.download.finish({ status: 'done' });
    await second.started;
    expect(kit.state().phase.status).toBe('transcribing');
    expect(kit.count('download tiny')).toBe(2);
  });
});

describe('modelo guardado que no arranca', () => {
  async function damaged() {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.load = () => Promise.reject(new Error('El fichero no es un modelo.'));
    await kit.sequence.start(TAB);
    return kit;
  }

  it('lo explica, no captura nada y ofrece «Volver a descargar»', async () => {
    const kit = await damaged();
    expect(noticeText(kit.state())).toBe(MODEL_FAILED_TEXT);
    expect(offersRedownload(kit.state())).toBe(true);
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.downloads).toHaveLength(0);
    expect(kit.log).toEqual([...READY_TO_CAPTURE.slice(0, 4), ...RELEASED]);
  });

  it('«Volver a descargar» lo baja otra vez sin mirar lo guardado, y se transcribe con el nuevo', async () => {
    const kit = await damaged();
    kit.answers.load = async () => undefined;
    const { started, download } = await startDownloading(kit, () => kit.sequence.redownload(TAB));
    expect(kit.count('redownload tiny')).toBe(1);
    expect(kit.count('is-downloaded tiny')).toBe(1);
    expect(statusText(kit.state())).toBe('Descargando el modelo de voz…');
    expect(mainButton(kit.state())).toEqual({ action: 'cancel-download', enabled: true });
    expect(kit.count('capture 7')).toBe(0);
    download.finish({ status: 'done' });
    await started;
    expect(kit.log.slice(-4)).toEqual(['redownload tiny', 'load tiny', 'engine-start', 'capture 7']);
    expect(kit.state().phase.status).toBe('transcribing');
  });

  it('si «Volver a descargar» no se completa, «Reintentar» descarga lo que falta', async () => {
    const kit = await damaged();
    kit.answers.load = async () => undefined;
    const again = await startDownloading(kit, () => kit.sequence.redownload(TAB));
    again.download.finish({ status: 'failed', reason: 'interrupted', detail: 'cortada' });
    await again.started;
    expect(mainButton(kit.state())).toEqual({ action: 'retry', enabled: true });
    const retry = await startDownloading(kit);
    expect(kit.count('download tiny')).toBe(1);
    expect(kit.count('redownload tiny')).toBe(1);
    retry.download.finish({ status: 'done' });
    await retry.started;
    expect(kit.state().phase.status).toBe('transcribing');
  });

  it('«Volver a descargar» baja el tamaño elegido en ese momento', async () => {
    const kit = await damaged();
    kit.answers.load = async () => undefined;
    kit.answers.chosenSize = async () => 'small';
    const { started, download } = await startDownloading(kit, () => kit.sequence.redownload(TAB));
    expect(kit.log).toContain('redownload small');
    download.finish({ status: 'done' });
    await started;
    expect(kit.log).toContain('load small');
  });
});

describe('«Iniciar» que no puede empezar', () => {
  it('en una página protegida lo explica sin pedir nada: ni bloqueo, ni descarga, ni captura', async () => {
    const kit = setup();
    await kit.sequence.start({ ...TAB, protectedPage: true });
    expect(kit.log).toEqual([]);
    expect(noticeText(kit.state())).toBe(PROTECTED_PAGE_TEXT);
    expect(mainButton(kit.state())).toEqual({ action: 'start', enabled: true });
  });

  it('en una página protegida tampoco «Volver a descargar» borra nada', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.redownload({ ...TAB, protectedPage: true });
    expect(kit.log).toEqual([]);
    expect(kit.stored.has('tiny')).toBe(true);
  });

  it('si otra ventana tiene la captura, no descarga ni prepara nada', async () => {
    const kit = setup();
    kit.answers.lock = async () => null;
    await kit.sequence.start(TAB);
    expect(kit.log).toEqual(['hold-target', 'lock', 'refresh', 'release-target']);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'other-capture' } });
  });

  it('si Chrome rechaza la captura, libera el motor y lo explica', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.capture = () =>
      Promise.reject(new Error('Extension has not been invoked for the current page (see activeTab permission).'));
    await kit.sequence.start(TAB);
    expect(noticeText(kit.state())).toContain('TRANSLATOR no está activado en ella');
    expect(kit.log).toEqual([...READY_TO_CAPTURE, ...RELEASED]);
    expect(mainButton(kit.state())).toEqual({ action: 'start', enabled: true });
  });

  it('si la pestaña pierde el permiso durante la descarga, lo explica y el modelo queda guardado', async () => {
    const kit = setup();
    kit.answers.capture = () => Promise.reject(new Error('Extension has not been invoked for the current page.'));
    const { started, download } = await startDownloading(kit);
    download.finish({ status: 'done' });
    await started;
    expect(noticeText(kit.state())).toContain('TRANSLATOR no está activado en ella');
    expect(kit.log.slice(-4)).toEqual(RELEASED);
    expect(kit.stored.has('tiny')).toBe(true);
  });

  it('si el motor no arranca la transcripción, lo libera y lo explica', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.engineStart = () => Promise.reject(new Error('El worker de Moonshine no contesta.'));
    await kit.sequence.start(TAB);
    expect(noticeText(kit.state())).toBe('No se ha podido empezar: El worker de Moonshine no contesta.');
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.log.slice(-4)).toEqual(RELEASED);
  });

  it('si no se puede leer el tamaño elegido, suelta el bloqueo y lo explica', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.chosenSize = () => Promise.reject(new Error('Sin acceso a los ajustes.'));
    await kit.sequence.start(TAB);
    expect(noticeText(kit.state())).toBe('No se ha podido empezar: Sin acceso a los ajustes.');
    expect(kit.log).toEqual(['hold-target', 'lock', 'lock-release', 'refresh', 'release-target']);
  });

  it('tras un intento fallido se puede volver a iniciar', async () => {
    const kit = setup({ stored: ['tiny'] });
    kit.answers.capture = () => Promise.reject(new Error('Invalid tab specified'));
    await kit.sequence.start(TAB);
    kit.answers.capture = async () => undefined;
    await kit.sequence.start(TAB);
    expect(kit.state().phase.status).toBe('transcribing');
  });
});

describe('fin de la captura', () => {
  it('«Detener» corta el audio, cierra el motor, suelta el bloqueo y la pestaña, por ese orden', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    kit.engines[0]?.emit({ type: 'text', final: [], provisional: [fragment('1', 'thanks for')] });
    await kit.sequence.stop();
    expect(kit.log).toEqual([...READY_TO_CAPTURE, 'capture-stop', ...RELEASED]);
    expect(kit.statuses).toEqual(['Preparando…', 'Transcribiendo', 'Deteniendo…', '']);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
    // El texto que el motor cierra al detenerse entra antes de dar la captura por terminada.
    expect(kit.state().transcript).toEqual({ captures: [[fragment('1', 'thanks for')]], provisional: [] });
  });

  it('avisa del fin con todo ya suelto, también la pestaña', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    await kit.sequence.stop();
    // Soltar la pestaña puede cambiar la pestaña objetivo, y ese cambio borraría el aviso del fin.
    expect(kit.logAtEnd).toEqual([[...READY_TO_CAPTURE, 'capture-stop', ...RELEASED]]);
  });

  it('pedir el fin sin nada en marcha no hace nada', async () => {
    const kit = setup();
    await kit.sequence.stop();
    expect(kit.events).toEqual([]);
    expect(kit.log).toEqual([]);
  });

  it.each<CaptureEnd>(['tab-closed', 'capture-lost'])(
    'si la captura se corta sola (%s), termina y dice por qué',
    async (reason) => {
      const kit = setup({ stored: ['tiny'] });
      kit.answers.why = async () => reason;
      await kit.sequence.start(TAB);
      kit.captures[0]?.onEnded();
      await settle();
      expect(kit.log).toContain('why 7');
      expect(kit.state().phase).toEqual({ status: 'ready', end: { reason } });
      expect(noticeText(kit.state())).toBe(captureEndText(reason));
      expect(kit.log.slice(-5)).toEqual(['capture-stop', ...RELEASED]);
    },
  );

  it('si el motor falla, termina la captura y lo explica', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    kit.engines[0]?.emit({ type: 'closed', reason: 'failed' });
    await settle();
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'engine-failed' } });
    expect(noticeText(kit.state())).toBe(captureEndText('engine-failed'));
    expect(kit.log.slice(-5)).toEqual(['capture-stop', ...RELEASED]);
  });

  it('el cierre normal del motor no cuenta como fallo', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    await kit.sequence.stop();
    expect(kit.events.filter((event) => event.type === 'ended')).toEqual([
      { type: 'ended', end: { reason: 'stopped' } },
    ]);
  });

  it('un cierre del motor que no es un fallo no termina la captura', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    kit.engines[0]?.emit({ type: 'closed', reason: 'requested' });
    await settle();
    expect(kit.state().phase.status).toBe('transcribing');
    expect(kit.count('capture-stop')).toBe(0);
  });

  it('el fallo del motor de una captura que se está cerrando no detiene la siguiente', async () => {
    const kit = setup({ stored: ['tiny'] });
    await kit.sequence.start(TAB);
    const stopping = kit.sequence.stop();
    const next = kit.sequence.start(TAB);
    kit.engines[0]?.emit({ type: 'closed', reason: 'failed' });
    await Promise.all([stopping, next]);
    await settle();
    expect(kit.count('capture-stop')).toBe(1);
    expect(kit.events.filter((event) => event.type === 'ended')).toEqual([
      { type: 'ended', end: { reason: 'stopped' } },
    ]);
  });

  it('el aviso tardío de una captura ya terminada no detiene la siguiente', async () => {
    const kit = setup({ stored: ['tiny'] });
    const why = pending<CaptureEnd>();
    kit.answers.why = () => why.promise;
    await kit.sequence.start(TAB);
    kit.captures[0]?.onEnded();
    await kit.sequence.stop();
    await kit.sequence.start(TAB);
    why.resolve('tab-closed');
    await settle();
    expect(kit.state().phase.status).toBe('transcribing');
    expect(kit.count('capture-stop')).toBe(1);
  });
});

describe('fin pedido antes de capturar', () => {
  it('durante la descarga: termina sin cortarla y, cuando acaba, no carga el motor ni captura', async () => {
    const kit = setup();
    const { started, download } = await startDownloading(kit);
    await kit.sequence.stop();
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
    // Otra página puede estar esperando esa descarga: solo «Cancelar» la corta.
    expect(download.options.signal?.aborted).toBe(false);
    expect(kit.log.slice(-3)).toEqual(['lock-release', 'refresh', 'release-target']);

    download.options.onProgress?.({ loadedBytes: 12_400_000, totalBytes: TINY_BYTES });
    download.finish({ status: 'done' });
    await started;
    expect(kit.engines).toHaveLength(0);
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
    expect(kit.events.filter((event) => event.type === 'download-progress')).toEqual([]);
  });

  it('mientras se mira qué hay guardado: no empieza ninguna descarga', async () => {
    const kit = setup();
    const known = pending<boolean>();
    kit.answers.isDownloaded = () => known.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    known.resolve(false);
    await started;
    expect(kit.downloads).toHaveLength(0);
    expect(kit.events.some((event) => event.type === 'download-started')).toBe(false);
    expect(kit.engines).toHaveLength(0);
  });

  it('durante la carga del motor: cuando el motor termina de cargar, se cierra y no se captura', async () => {
    const kit = setup({ stored: ['tiny'] });
    const load = pending<void>();
    kit.answers.load = () => load.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
    const stopsBefore = kit.count('engine-stop');
    load.resolve();
    await started;
    expect(kit.count('engine-stop')).toBe(stopsBefore + 1);
    expect(kit.count('engine-start')).toBe(0);
    expect(kit.count('capture 7')).toBe(0);
  });

  it('mientras el motor arranca: no se llega a pedir la captura', async () => {
    const kit = setup({ stored: ['tiny'] });
    const engineStart = pending<void>();
    kit.answers.engineStart = () => engineStart.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    engineStart.resolve();
    await started;
    expect(kit.count('capture 7')).toBe(0);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
  });

  it('mientras Chrome prepara la captura: la captura que llega después se corta', async () => {
    const kit = setup({ stored: ['tiny'] });
    const capture = pending<void>();
    kit.answers.capture = () => capture.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    expect(kit.count('capture-stop')).toBe(0);
    capture.resolve();
    await started;
    expect(kit.count('capture-stop')).toBe(1);
    expect(kit.state().phase).toEqual({ status: 'ready', end: { reason: 'stopped' } });
    expect(kit.events.some((event) => event.type === 'capture-started')).toBe(false);
  });

  it('mientras se espera el bloqueo: el bloqueo que llega después se suelta', async () => {
    const kit = setup({ stored: ['tiny'] });
    const lock = pending<CaptureLock | null>();
    kit.answers.lock = () => lock.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    lock.resolve({ release: async () => void kit.log.push('lock-release') });
    await started;
    expect(kit.count('lock-release')).toBe(1);
    expect(kit.count('is-downloaded tiny')).toBe(0);
  });

  it('si después falla algo de lo que quedaba en marcha, no cambia el motivo del fin', async () => {
    const kit = setup({ stored: ['tiny'] });
    const capture = pending<void>();
    kit.answers.capture = () => capture.promise;
    const started = kit.sequence.start(TAB);
    await settle();
    await kit.sequence.stop();
    capture.reject(new Error('Invalid tab specified'));
    await started;
    expect(kit.events.filter((event) => event.type === 'ended')).toEqual([
      { type: 'ended', end: { reason: 'stopped' } },
    ]);
  });
});
