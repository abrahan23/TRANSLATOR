import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DELAY_CHECK_INTERVAL_MS,
  KEPT_BLOCKS,
  OVERLOAD_HOLD_MS,
  OVERLOAD_LIMIT_SEC,
  UPDATE_VALID_MS,
  createDelayMeter,
  createDelayMonitor,
  delayText,
  median,
  noDelay,
  noOverload,
  overloadStep,
  overloadText,
  type DelayMeter,
  type DelaySummary,
} from './delay';

/** Un bloque de 50 ms de audio a 16 kHz, como los que entrega la captura. */
const BLOCK = 800;

/** Entrega audio seguido, un bloque cada 50 ms, desde `fromMs` y durante esos segundos. */
function deliver(meter: DelayMeter, seconds: number, fromMs = 0) {
  const count = Math.round(seconds * 20);
  for (let index = 1; index <= count; index++) meter.audio(BLOCK, fromMs + index * 50);
}

describe('median', () => {
  it('sin valores no hay mediana', () => {
    expect(median([])).toBeNull();
  });

  it('con un número impar de valores es el del medio', () => {
    expect(median([5])).toBe(5);
    expect(median([0.9, 0.2, 0.5])).toBe(0.5);
    expect(median([3, 1, 10, 2, 9])).toBe(3);
  });

  it('con un número par es la media de los dos del medio', () => {
    expect(median([1, 3])).toBe(2);
    expect(median([4, 1, 2, 10])).toBe(3);
  });

  it('ordena por valor, no como texto', () => {
    expect(median([10, 9, 100])).toBe(10);
  });

  it('no cambia la lista que recibe', () => {
    const values = [3, 1, 2];
    median(values);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe('regla del aviso', () => {
  it('por debajo del límite no hay aviso ni cuenta', () => {
    expect(overloadStep(noOverload, 2.9, 1000)).toEqual(noOverload);
  });

  it('justo en el límite todavía no cuenta: tiene que pasar de 3 segundos', () => {
    expect(overloadStep(noOverload, OVERLOAD_LIMIT_SEC, 1000)).toEqual(noOverload);
    expect(overloadStep(noOverload, 3.01, 1000)).toEqual({ overSinceMs: 1000, warning: false });
  });

  it('por encima del límite empieza a contar, sin avisar todavía', () => {
    let state = overloadStep(noOverload, 4, 1000);
    state = overloadStep(state, 5, 1000 + OVERLOAD_HOLD_MS - 1);
    expect(state).toEqual({ overSinceMs: 1000, warning: false });
  });

  it('a los 10 segundos seguidos por encima, avisa', () => {
    let state = overloadStep(noOverload, 4, 1000);
    state = overloadStep(state, 3.5, 1000 + OVERLOAD_HOLD_MS);
    expect(state).toEqual({ overSinceMs: 1000, warning: true });
  });

  it('si baja antes de los 10 segundos, la cuenta vuelve a empezar', () => {
    let state = overloadStep(noOverload, 4, 0);
    state = overloadStep(state, 4, 9000);
    state = overloadStep(state, 1, 9500);
    expect(state).toEqual(noOverload);
    state = overloadStep(state, 4, 10_000);
    state = overloadStep(state, 4, 19_999);
    expect(state.warning).toBe(false);
    expect(overloadStep(state, 4, 20_000).warning).toBe(true);
  });

  it('el aviso sigue mientras el retardo siga por encima', () => {
    let state = overloadStep(noOverload, 4, 0);
    state = overloadStep(state, 4, OVERLOAD_HOLD_MS);
    state = overloadStep(state, 3.1, OVERLOAD_HOLD_MS + 60_000);
    expect(state.warning).toBe(true);
  });

  it('el aviso se retira en cuanto el retardo baja', () => {
    let state = overloadStep(noOverload, 4, 0);
    state = overloadStep(state, 4, OVERLOAD_HOLD_MS);
    expect(overloadStep(state, 2.9, OVERLOAD_HOLD_MS + 1)).toEqual(noOverload);
  });
});

describe('cuentas del retardo', () => {
  it('sin nada medido no hay cifras', () => {
    expect(createDelayMeter().summary()).toEqual(noDelay);
  });

  it('el retardo de un texto es lo que hace que llegó el audio que cubre', () => {
    const meter = createDelayMeter();
    deliver(meter, 3);
    // El audio hasta el segundo 2 llegó a los 2000 ms; el texto se pinta a los 2600.
    meter.text(2, 2600);
    expect(meter.summary()).toEqual({ usualSec: 0.6, worstSec: 0.6, overloaded: false });
  });

  it('cuenta desde el bloque que trae ese instante, no desde el anterior', () => {
    const meter = createDelayMeter();
    deliver(meter, 3);
    // El segundo 2,01 viene en el bloque que llega a los 2050 ms.
    meter.text(2.01, 2550);
    expect(meter.summary().usualSec).toBe(0.5);
  });

  it('la hora de llegada es la que se anotó, no la que saldría de contar muestras', () => {
    const meter = createDelayMeter();
    // Un segundo de audio que llega de golpe a los 5000 ms.
    meter.audio(16_000, 5000);
    meter.text(0.5, 5400);
    expect(meter.summary().usualSec).toBe(0.4);
  });

  it('un texto sobre audio que todavía no ha llegado no lleva retraso', () => {
    const meter = createDelayMeter();
    deliver(meter, 1);
    meter.text(4, 1200);
    expect(meter.summary()).toEqual({ usualSec: 0, worstSec: 0, overloaded: false });
  });

  it('el habitual es la mediana de los textos y el peor, el máximo', () => {
    const meter = createDelayMeter();
    deliver(meter, 10);
    meter.text(1, 1400);
    meter.text(2, 4500);
    meter.text(5, 5600);
    expect(meter.summary()).toEqual({ usualSec: 0.6, worstSec: 2.5, overloaded: false });
  });

  it('entre textos cuenta lo que el motor tiene pendiente: hay cifra aunque no llegue texto', () => {
    const meter = createDelayMeter();
    deliver(meter, 5);
    meter.pending(1.5, 5000);
    expect(meter.summary()).toEqual({ usualSec: null, worstSec: 1.5, overloaded: false });
  });

  it('lo pendiente no entra en el retardo habitual', () => {
    const meter = createDelayMeter();
    deliver(meter, 5);
    meter.text(1, 1400);
    meter.pending(0, 2000);
    meter.pending(0, 3000);
    expect(meter.summary().usualSec).toBe(0.4);
  });

  it('con el motor atascado y sin texto, el aviso sale a los 10 segundos', () => {
    const meter = createDelayMeter();
    for (let second = 1; second <= 9; second++) meter.pending(3 + second, second * 1000);
    expect(meter.summary().overloaded).toBe(false);
    meter.pending(13, 11_000);
    expect(meter.summary()).toEqual({ usualSec: null, worstSec: 13, overloaded: true });
  });

  it('con textos que llegan tarde y poco pendiente entre ellos, el aviso también sale', () => {
    const meter = createDelayMeter();
    deliver(meter, 30);
    // El motor entrega texto cada 4 segundos, con 4 de retraso, y justo después no tiene nada pendiente.
    for (let now = 8000; now <= 20_000; now += 4000) {
      meter.text(now / 1000 - 4, now);
      for (let tick = 1000; tick < 4000; tick += 1000) meter.pending(0.1, now + tick);
    }
    expect(meter.summary().overloaded).toBe(true);
  });

  it('un texto tardío seguido de silencio no dispara el aviso: su retardo deja de valer a los 5 segundos', () => {
    const meter = createDelayMeter();
    deliver(meter, 30);
    meter.text(1, 5000);
    for (let now = 6000; now <= 10_000; now += 1000) meter.pending(0, now);
    // Hasta aquí cuenta el retardo del último texto: por encima del límite, sin aviso todavía.
    expect(meter.summary().overloaded).toBe(false);
    // Ni a los 10 segundos del texto tardío ni después: en ningún momento.
    for (let now = 11_000; now <= 30_000; now += 1000) {
      meter.pending(0, now);
      expect(meter.summary().overloaded).toBe(false);
    }
  });

  it('el retardo del último texto vale justo hasta el límite de validez', () => {
    const edge = createDelayMeter();
    deliver(edge, 30);
    edge.text(1, 5000);
    // Justo a los 5 segundos todavía cuenta: con otro texto tardío a los 10, son 10 segundos seguidos.
    edge.pending(0, 5000 + UPDATE_VALID_MS);
    edge.text(11, 5000 + OVERLOAD_HOLD_MS);
    expect(edge.summary().overloaded).toBe(true);

    const late = createDelayMeter();
    deliver(late, 30);
    late.text(1, 5000);
    late.pending(0, 5000 + UPDATE_VALID_MS + 1);
    late.text(11, 5000 + OVERLOAD_HOLD_MS);
    expect(late.summary().overloaded).toBe(false);
  });

  it('el aviso se retira cuando un texto vuelve a llegar a tiempo', () => {
    const meter = createDelayMeter();
    deliver(meter, 40);
    for (let now = 5000; now <= 16_000; now += 1000) meter.text(now / 1000 - 4, now);
    expect(meter.summary().overloaded).toBe(true);
    meter.text(16.5, 17_000);
    expect(meter.summary().overloaded).toBe(false);
  });

  it('de un audio tan antiguo que ya no se recuerda, cuenta desde el bloque más antiguo que queda', () => {
    const meter = createDelayMeter();
    const seconds = KEPT_BLOCKS / 20 + 60;
    deliver(meter, seconds);
    // Se recuerdan los dos últimos minutos: el bloque más antiguo es el que llegó a los 60 050 ms.
    meter.text(1, seconds * 1000);
    expect(meter.summary().usualSec).toBeCloseTo(KEPT_BLOCKS / 20 - 0.05, 5);
  });
});

describe('vigilante del retardo', () => {
  let nowMs = 0;
  let pending = 0;
  let shown: DelaySummary[] = [];
  const environment = { now: () => nowMs, pendingSeconds: () => pending };
  const monitor = () => createDelayMonitor((summary) => shown.push(summary), environment);
  /** Pasa el tiempo, de 50 en 50 ms: el reloj y los temporizadores van a la vez. */
  const wait = (ms: number) => {
    for (let passed = 0; passed < ms; passed += 50) {
      const step = Math.min(50, ms - passed);
      nowMs += step;
      vi.advanceTimersByTime(step);
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    nowMs = 0;
    pending = 0;
    shown = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sin audio no mira nada ni avisa de nada', () => {
    monitor();
    wait(5 * DELAY_CHECK_INTERVAL_MS);
    expect(shown).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('con el primer audio empieza a mirar lo pendiente, una vez por segundo', () => {
    const watch = monitor();
    pending = 0.2;
    watch.audio(BLOCK);
    wait(950);
    expect(shown).toEqual([]);
    wait(50);
    expect(shown).toEqual([{ usualSec: null, worstSec: 0.2, overloaded: false }]);
    watch.audio(BLOCK);
    expect(vi.getTimerCount()).toBe(1);
    pending = 0.5;
    wait(1000);
    expect(shown).toHaveLength(2);
  });

  it('solo avisa cuando cambia lo que hay que enseñar', () => {
    const watch = monitor();
    pending = 0.2;
    watch.audio(BLOCK);
    wait(3 * DELAY_CHECK_INTERVAL_MS);
    expect(shown).toHaveLength(1);
    pending = 0.4;
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 0.4, overloaded: false });
    expect(shown).toHaveLength(2);
  });

  it('el retardo de un texto se enseña en la comprobación siguiente', () => {
    const watch = monitor();
    for (let block = 0; block < 40; block++) {
      wait(50);
      watch.audio(BLOCK);
    }
    // El audio hasta el segundo 1,5 llegó a los 1500 ms; el texto se pinta a los 2300.
    wait(300);
    const before = shown.length;
    watch.text([{ audioEndSec: 1.5 }]);
    // Llegan varios textos por segundo: el panel se pone al día en la comprobación, no con cada uno.
    expect(shown).toHaveLength(before);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: 0.8, worstSec: 0.8, overloaded: false });
  });

  it('avisa también cuando solo cambia el retardo habitual', () => {
    const watch = monitor();
    for (let block = 0; block < 100; block++) {
      wait(50);
      watch.audio(BLOCK);
    }
    // A los 5000 ms, un texto con 0,8 s de retraso.
    watch.text([{ audioEndSec: 4.2 }]);
    for (let block = 0; block < 20; block++) {
      wait(50);
      watch.audio(BLOCK);
    }
    expect(shown.at(-1)).toEqual({ usualSec: 0.8, worstSec: 0.8, overloaded: false });
    // A los 6000 ms, otro con 0,2 s: el habitual baja a 0,5 y el peor sigue igual.
    watch.text([{ audioEndSec: 5.8 }]);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: 0.5, worstSec: 0.8, overloaded: false });
  });

  it('un texto con varios fragmentos cubre el audio hasta donde llega el último', () => {
    const watch = monitor();
    for (let block = 0; block < 60; block++) {
      wait(50);
      watch.audio(BLOCK);
    }
    // El fragmento que llega más lejos acaba en el segundo 2,5, que llegó a los 2500 ms; ahora son los 3000.
    watch.text([{ audioEndSec: 1 }, { audioEndSec: 2.5 }, { audioEndSec: 2 }]);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: 0.5, worstSec: 0.5, overloaded: false });
  });

  it('una actualización sin fragmentos no cuenta', () => {
    const watch = monitor();
    for (let block = 0; block < 60; block++) {
      wait(50);
      watch.audio(BLOCK);
    }
    watch.text([]);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 0, overloaded: false });
  });

  it('con el motor atascado, el aviso aparece a los 10 segundos y se retira al bajar', () => {
    const watch = monitor();
    watch.audio(BLOCK);
    pending = 6;
    wait(OVERLOAD_HOLD_MS);
    expect(shown.at(-1)?.overloaded).toBe(false);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 6, overloaded: true });
    pending = 0.3;
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 6, overloaded: false });
  });

  it('al terminar la captura deja de mirar; las cifras se quedan y el aviso se va', () => {
    const watch = monitor();
    watch.audio(BLOCK);
    pending = 6;
    wait(OVERLOAD_HOLD_MS + DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)?.overloaded).toBe(true);
    watch.end();
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 6, overloaded: false });
    expect(vi.getTimerCount()).toBe(0);
    const count = shown.length;
    pending = 9;
    wait(5 * DELAY_CHECK_INTERVAL_MS);
    watch.end();
    expect(shown).toHaveLength(count);
  });

  it('terminar sin haber capturado nada no enseña nada', () => {
    const watch = monitor();
    watch.end();
    expect(shown).toEqual([]);
  });

  it('otro intento empieza de cero', () => {
    const watch = monitor();
    watch.audio(BLOCK);
    pending = 2;
    wait(DELAY_CHECK_INTERVAL_MS);
    watch.end();
    watch.reset();
    expect(shown.at(-1)).toEqual(noDelay);
    expect(vi.getTimerCount()).toBe(0);
    pending = 0.1;
    watch.audio(BLOCK);
    wait(DELAY_CHECK_INTERVAL_MS);
    expect(shown.at(-1)).toEqual({ usualSec: null, worstSec: 0.1, overloaded: false });
  });

  it('empezar de cero con una captura a medias también deja de mirar la anterior', () => {
    const watch = monitor();
    watch.audio(BLOCK);
    pending = 6;
    wait(OVERLOAD_HOLD_MS + DELAY_CHECK_INTERVAL_MS);
    watch.reset();
    expect(shown.at(-1)).toEqual(noDelay);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('lo que se dice', () => {
  it('antes de medir nada', () => {
    expect(delayText(noDelay)).toBe('Retardo: sin medir todavía.');
  });

  it('con audio pero sin texto todavía', () => {
    expect(delayText({ usualSec: null, worstSec: 0.24, overloaded: false })).toBe(
      'Retardo habitual: sin texto todavía. Peor: 0,2 s.',
    );
  });

  it('el habitual y el peor, en segundos con un decimal y coma', () => {
    expect(delayText({ usualSec: 0.649, worstSec: 12.35, overloaded: true })).toBe(
      'Retardo habitual: 0,6 s. Peor: 12,3 s.',
    );
    expect(delayText({ usualSec: 1, worstSec: 2.96, overloaded: false })).toBe(
      'Retardo habitual: 1,0 s. Peor: 3,0 s.',
    );
  });

  it('con Tiny el aviso no sugiere otro tamaño', () => {
    expect(overloadText('tiny')).toBe(
      'Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso.',
    );
  });

  it.each(['small', 'medium'] as const)('con %s sugiere un tamaño más pequeño en los ajustes', (size) => {
    expect(overloadText(size)).toBe(
      'Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso. ' +
        'En los ajustes puedes elegir un tamaño de modelo más pequeño.',
    );
  });
});
