import { describe, expect, it, vi } from 'vitest';
import { createTranslationController, type TranslationLogEvent } from './controller';
import type { TranslationStatus } from './status';
import type { PrepareResult, TranslationEngine } from './types';

/** Deja correr lo que esté pendiente de una promesa ya resuelta. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const ready: PrepareResult = { status: 'ready' };

/** Un traductor cuya preparación termina cuando la prueba lo dice. */
function manualEngine() {
  const preparations: { target: string; progress(fraction: number): void; finish(result: PrepareResult): void }[] = [];
  const engine: TranslationEngine = {
    check: vi.fn(async () => 'missing' as const),
    prepare: vi.fn(
      (target, onProgress) =>
        new Promise<PrepareResult>((resolve) => preparations.push({ target, progress: onProgress, finish: resolve })),
    ),
    translate: vi.fn(async (text: string) => `traducido:${text}`),
    dispose: vi.fn(),
  };
  return { engine, preparations };
}

function setup(stallMs = 30_000) {
  const { engine, preparations } = manualEngine();
  const statuses: TranslationStatus[] = [];
  const events: TranslationLogEvent[] = [];
  const setTranslator = vi.fn<(translate: ((text: string) => Promise<string>) | null) => void>();
  /** Los temporizadores pendientes: la prueba dispara el que toque. */
  const timers: { run(): void; ms: number; cancelled: boolean }[] = [];
  const controller = createTranslationController({
    engine,
    queue: { setTranslator },
    onStatus: (status) => statuses.push(status),
    onEvent: (event) => events.push(event),
    stallMs,
    later(run, ms) {
      const timer = { run, ms, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
  });
  /** Pasa el tiempo sin noticias: salta el último temporizador que siga en pie. */
  const stall = () => timers.filter((timer) => !timer.cancelled).at(-1)?.run();
  const pendingTimers = () => timers.filter((timer) => !timer.cancelled).length;
  return { controller, engine, preparations, statuses, events, setTranslator, stall, pendingTimers, timers };
}

describe('preparación de la traducción', () => {
  it('pide el traductor en la misma llamada, sin esperar a nada', () => {
    const { controller, engine, statuses } = setup();
    controller.prepare('es');
    // Chrome solo deja empezar la descarga dentro del clic: aquí no hay ninguna espera por medio.
    expect(engine.prepare).toHaveBeenCalledWith('es', expect.any(Function));
    expect(statuses).toEqual([{ status: 'preparing' }]);
  });

  it('cuando el traductor queda listo se lo da a la cola', async () => {
    const { controller, preparations, statuses, events, setTranslator, pendingTimers } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses).toEqual([{ status: 'preparing' }, { status: 'ready' }]);
    expect(events).toEqual([{ type: 'preparing' }, { type: 'ready', downloaded: false }]);
    expect(await setTranslator.mock.calls[0]![0]!('hello')).toBe('traducido:hello');
    expect(pendingTimers()).toBe(0);
  });

  it('enseña la descarga del paquete y anota que la hubo', async () => {
    const { controller, preparations, statuses, events } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.progress(0);
    preparations[0]!.progress(0.5);
    preparations[0]!.progress(1);
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses).toEqual([
      { status: 'preparing' },
      { status: 'downloading', percent: 50 },
      { status: 'preparing' },
      { status: 'ready' },
    ]);
    expect(events.at(-1)).toEqual({ type: 'ready', downloaded: true });
  });

  it('con el traductor listo o preparándose, otra petición no hace nada', async () => {
    const { controller, engine, preparations } = setup();
    controller.prepare('es');
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    controller.prepare('es');
    await settle();
    expect(engine.prepare).toHaveBeenCalledTimes(1);
  });

  it('si no se puede preparar lo dice con su motivo, y se puede volver a intentar', async () => {
    const { controller, engine, preparations, statuses, events, setTranslator } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish({ status: 'failed', reason: 'failed' });
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'failed', reason: 'failed' });
    expect(events.at(-1)).toEqual({ type: 'failed', reason: 'failed' });
    expect(setTranslator).not.toHaveBeenCalled();
    // «Reintentar la traducción».
    controller.prepare('es');
    await settle();
    expect(engine.prepare).toHaveBeenCalledTimes(2);
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
    expect(setTranslator).toHaveBeenCalledOnce();
  });

  it('si el traductor revienta al prepararse cuenta como que no se ha podido', async () => {
    const { controller, engine, statuses } = setup();
    vi.mocked(engine.prepare).mockImplementation(() => {
      throw new Error('roto');
    });
    controller.prepare('es');
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'failed', reason: 'failed' });
  });
});

describe('preparación de la traducción: sin noticias', () => {
  it('pasado el tiempo sin noticias avisa de que no sale', async () => {
    const { controller, statuses, events, stall, timers } = setup(30_000);
    controller.prepare('es');
    await settle();
    expect(timers.at(-1)!.ms).toBe(30_000);
    stall();
    expect(statuses.at(-1)).toEqual({ status: 'failed', reason: 'failed' });
    expect(events.at(-1)).toEqual({ type: 'failed', reason: 'stalled' });
  });

  it('cada aviso de progreso vuelve a empezar la cuenta', async () => {
    const { controller, preparations, statuses, pendingTimers, timers } = setup();
    controller.prepare('es');
    await settle();
    const first = timers.at(-1)!;
    preparations[0]!.progress(0.2);
    expect(first.cancelled).toBe(true);
    expect(pendingTimers()).toBe(1);
    // El temporizador anulado ya no puede dar la preparación por parada.
    expect(statuses.at(-1)).toEqual({ status: 'downloading', percent: 20 });
  });

  it('una preparación que termina bien después del aviso vale: la traducción empieza', async () => {
    const { controller, preparations, statuses, setTranslator, stall } = setup();
    controller.prepare('es');
    await settle();
    stall();
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
    expect(setTranslator).toHaveBeenCalledOnce();
  });

  it('si tras el aviso la descarga vuelve a avanzar, lo enseña otra vez', async () => {
    const { controller, preparations, statuses, stall } = setup();
    controller.prepare('es');
    await settle();
    stall();
    preparations[0]!.progress(0.4);
    expect(statuses.slice(-2)).toEqual([{ status: 'preparing' }, { status: 'downloading', percent: 40 }]);
  });

  it('con un reintento en marcha, el fallo tardío del intento anterior no cuenta', async () => {
    const { controller, preparations, statuses, stall } = setup();
    controller.prepare('es');
    await settle();
    stall();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish({ status: 'failed', reason: 'failed' });
    preparations[0]!.progress(0.9);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'preparing' });
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
  });

  it('anota la descarga aunque el intento que termina no sea el que enseñó el progreso', async () => {
    const { controller, preparations, events, stall } = setup();
    controller.prepare('es');
    await settle();
    stall();
    controller.prepare('es');
    await settle();
    // El progreso llega por el reintento, pero el que termina primero es el intento anterior.
    preparations[1]!.progress(0.5);
    preparations[0]!.finish(ready);
    await settle();
    expect(events.at(-1)).toEqual({ type: 'ready', downloaded: true });
  });

  it('con un reintento en marcha, si el intento anterior termina bien, vale', async () => {
    const { controller, preparations, statuses, events, setTranslator, stall, pendingTimers } = setup();
    controller.prepare('es');
    await settle();
    stall();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
    expect(pendingTimers()).toBe(0);
    // Cuando termina también el segundo, no se anuncia dos veces.
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.filter((status) => status.status === 'ready')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'ready')).toHaveLength(1);
    expect(setTranslator).toHaveBeenCalledTimes(2);
  });
});

describe('traducción que se detiene', () => {
  it('cuando la cola avisa de que el traductor no contesta, lo dice y le quita el traductor', async () => {
    const { controller, preparations, statuses, events, setTranslator } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    controller.stopped();
    expect(statuses.at(-1)).toEqual({ status: 'failed', reason: 'stopped' });
    expect(events.at(-1)).toEqual({ type: 'failed', reason: 'stopped' });
    expect(setTranslator).toHaveBeenLastCalledWith(null);
  });

  it('«Reintentar la traducción» vuelve a crear el traductor y se lo da a la cola', async () => {
    const { controller, engine, preparations, statuses, setTranslator } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    controller.stopped();
    controller.prepare('es');
    await settle();
    expect(engine.prepare).toHaveBeenCalledTimes(2);
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
    expect(setTranslator.mock.calls.at(-1)![0]).toBeTypeOf('function');
  });

  it('un aviso de la cola sin traductor listo no cambia nada', () => {
    const { controller, statuses } = setup();
    controller.stopped();
    expect(statuses).toEqual([]);
  });
});

describe('idioma de destino', () => {
  it('con otro idioma vuelve a preparar, y mientras tanto la cola se queda sin traductor', async () => {
    const { controller, engine, preparations, statuses, setTranslator } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    controller.prepare('fr');
    expect(engine.prepare).toHaveBeenLastCalledWith('fr', expect.any(Function));
    expect(setTranslator).toHaveBeenLastCalledWith(null);
    expect(statuses.at(-1)).toEqual({ status: 'preparing' });
    await settle();
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
    expect(setTranslator.mock.calls.at(-1)![0]).toBeTypeOf('function');
  });

  it('lo que termine de prepararse para el idioma anterior ya no cuenta', async () => {
    const { controller, preparations, statuses, setTranslator } = setup();
    controller.prepare('es');
    await settle();
    controller.prepare('fr');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'preparing' });
    expect(setTranslator.mock.calls.every(([translate]) => translate === null)).toBe(true);
    preparations[0]!.progress(0.5);
    expect(statuses.at(-1)).toEqual({ status: 'preparing' });
  });

  it('«Sin traducción» lo apaga todo: sin traductor, sin aviso y sin nada pendiente', async () => {
    const { controller, engine, preparations, statuses, setTranslator, pendingTimers } = setup();
    controller.prepare('es');
    await settle();
    controller.disable();
    expect(statuses.at(-1)).toEqual({ status: 'off' });
    expect(setTranslator).toHaveBeenLastCalledWith(null);
    expect(engine.dispose).toHaveBeenCalledOnce();
    expect(pendingTimers()).toBe(0);
    // La preparación que estaba en marcha termina después: ya no cuenta.
    preparations[0]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'off' });
    expect(setTranslator).toHaveBeenLastCalledWith(null);
  });

  it('«Sin traducción» sin haber preparado nunca nada no pide ningún traductor', () => {
    const { controller, engine, statuses } = setup();
    controller.disable();
    expect(engine.prepare).not.toHaveBeenCalled();
    expect(statuses).toEqual([]);
  });

  it('después de «Sin traducción», elegir un idioma vuelve a prepararlo', async () => {
    const { controller, engine, preparations, statuses } = setup();
    controller.prepare('es');
    await settle();
    preparations[0]!.finish(ready);
    await settle();
    controller.disable();
    controller.prepare('es');
    await settle();
    expect(engine.prepare).toHaveBeenCalledTimes(2);
    preparations[1]!.finish(ready);
    await settle();
    expect(statuses.at(-1)).toEqual({ status: 'ready' });
  });
});
