import type { Fragment, ModelSize } from '@/src/engine/types';

// Estimación en vivo del retardo (design.md, D11). Moonshine no dice cuándo se dijo cada palabra, así
// que el retardo se estima con el reloj del audio: la página anota cuándo recibe cada bloque y, en cada
// actualización de texto, mira cuánto hace que llegó el final del audio que ese texto cubre. Entre
// actualizaciones cuenta el audio que el motor tiene pendiente: así hay cifra aunque se atasque y no
// entregue texto. La estimación se queda corta: no incluye lo que Chrome tarda en entregar el audio ni
// lo que el modelo tarda en escribir una palabra cuyo audio ya tiene. Solo existe en memoria, se
// reinicia en cada captura y no guarda texto.

/** El aviso de que el ordenador no da abasto sale con el retardo por encima de este valor... */
export const OVERLOAD_LIMIT_SEC = 3;
/** ...durante este tiempo seguido (spec `transcripcion-en-vivo`). */
export const OVERLOAD_HOLD_MS = 10_000;
/**
 * Cuánto tiempo vale el retardo de una actualización de texto si no llega otra. Pasado ese rato solo
 * cuenta el audio pendiente: sin texto nuevo y sin nada pendiente no hay retraso, hay silencio.
 */
export const UPDATE_VALID_MS = 5_000;
/** Cada cuánto se mira lo que el motor tiene pendiente. */
export const DELAY_CHECK_INTERVAL_MS = 1_000;

const SAMPLE_RATE = 16_000;
/** De cuántos bloques de audio se recuerda la hora de llegada: dos minutos, con bloques de 50 ms. */
export const KEPT_BLOCKS = 2_400;

/** El valor del medio. Con un número par de valores, la media de los dos del medio. */
export function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)];
  if (upper === undefined) return null;
  const lower = sorted.length % 2 === 1 ? upper : (sorted[sorted.length / 2 - 1] ?? upper);
  return (lower + upper) / 2;
}

export interface OverloadState {
  /** Desde cuándo el retardo está por encima del límite sin haber bajado. */
  overSinceMs: number | null;
  /** El aviso está a la vista. */
  warning: boolean;
}

export const noOverload: OverloadState = { overSinceMs: null, warning: false };

/**
 * La regla del aviso (design.md, D11): aparece cuando el retardo lleva 10 segundos seguidos por encima
 * de 3 y se retira en cuanto baja.
 */
export function overloadStep(state: OverloadState, delaySec: number, nowMs: number): OverloadState {
  if (delaySec <= OVERLOAD_LIMIT_SEC) return noOverload;
  const overSinceMs = state.overSinceMs ?? nowMs;
  return { overSinceMs, warning: state.warning || nowMs - overSinceMs >= OVERLOAD_HOLD_MS };
}

/** Lo que el panel enseña del retardo de una captura. */
export interface DelaySummary {
  /** El retardo habitual: la mediana de las actualizaciones de texto. Sin texto todavía, `null`. */
  usualSec: number | null;
  /** El peor retardo visto. Sin ninguna medida todavía, `null`. */
  worstSec: number | null;
  /** El ordenador no da abasto. */
  overloaded: boolean;
}

export const noDelay: DelaySummary = { usualSec: null, worstSec: null, overloaded: false };

/** Las cuentas del retardo de una captura. Las horas se le dan desde fuera, en milisegundos. */
export interface DelayMeter {
  /** Llega a la página un bloque de audio de la pestaña. */
  audio(sampleCount: number, nowMs: number): void;
  /** Se pinta una actualización de texto que cubre el audio hasta ese segundo. */
  text(audioEndSec: number, nowMs: number): void;
  /** Entre actualizaciones: los segundos de audio que el motor tiene pendientes ahora. */
  pending(pendingSec: number, nowMs: number): void;
  summary(): DelaySummary;
}

export function createDelayMeter(): DelayMeter {
  /** Hasta qué muestra llega cada bloque reciente y cuándo llegó. */
  const blocks: { endSample: number; atMs: number }[] = [];
  let delivered = 0;
  /** El retardo de cada actualización de texto. */
  const updates: number[] = [];
  let worst: number | null = null;
  let lastUpdate: { delaySec: number; atMs: number } | null = null;
  let overload = noOverload;

  /** Cuándo llegó a la página el audio de ese segundo. */
  function arrivalMs(audioSec: number, nowMs: number): number {
    const sample = audioSec * SAMPLE_RATE;
    // Los bloques van en orden: el primero que alcanza esa muestra es el que la trajo. Si ya no se
    // recuerda, vale el más antiguo que queda.
    const block = blocks.find((candidate) => candidate.endSample >= sample);
    // Un audio que todavía no ha llegado no puede llevar retraso.
    return block ? block.atMs : nowMs;
  }

  function record(delaySec: number, nowMs: number) {
    worst = worst === null ? delaySec : Math.max(worst, delaySec);
    overload = overloadStep(overload, delaySec, nowMs);
  }

  return {
    audio(sampleCount, nowMs) {
      delivered += sampleCount;
      blocks.push({ endSample: delivered, atMs: nowMs });
      if (blocks.length > KEPT_BLOCKS) blocks.shift();
    },
    text(audioEndSec, nowMs) {
      const delaySec = Math.max(0, (nowMs - arrivalMs(audioEndSec, nowMs)) / 1000);
      updates.push(delaySec);
      lastUpdate = { delaySec, atMs: nowMs };
      record(delaySec, nowMs);
    },
    pending(pendingSec, nowMs) {
      // El retardo de ahora es el mayor de los dos: lo pendiente y el de la última actualización de
      // texto, mientras sea reciente.
      const recent = lastUpdate && nowMs - lastUpdate.atMs <= UPDATE_VALID_MS ? lastUpdate.delaySec : 0;
      record(Math.max(pendingSec, recent), nowMs);
    },
    summary: () => ({ usualSec: median(updates), worstSec: worst, overloaded: overload.warning }),
  };
}

/** Lo que el vigilante necesita de fuera. Las pruebas lo sustituyen por un reloj y un motor simulados. */
export interface DelayMonitorEnvironment {
  /** La hora, en milisegundos. Solo importan las diferencias. */
  now(): number;
  /** Segundos de audio entregados que el motor todavía no ha procesado. */
  pendingSeconds(): number;
}

/** Lleva las cuentas del retardo de la captura en marcha y avisa cuando cambia lo que hay que enseñar. */
export interface DelayMonitor {
  /** Empieza otro intento: las cuentas vuelven a cero. */
  reset(): void;
  /** Llega a la página un bloque de audio de la pestaña. */
  audio(sampleCount: number): void;
  /** Se pinta una actualización de texto con esos fragmentos. Cubre el audio hasta donde llegue el último. */
  text(fragments: readonly Pick<Fragment, 'audioEndSec'>[]): void;
  /** La captura termina: se deja de mirar. Las cifras se conservan; el aviso, no. */
  end(): void;
}

export function createDelayMonitor(
  onChange: (summary: DelaySummary) => void,
  environment: DelayMonitorEnvironment,
): DelayMonitor {
  let meter = createDelayMeter();
  let timer: ReturnType<typeof setInterval> | null = null;
  let shown = noDelay;

  function show(summary: DelaySummary) {
    const same =
      summary.usualSec === shown.usualSec &&
      summary.worstSec === shown.worstSec &&
      summary.overloaded === shown.overloaded;
    if (same) return;
    shown = summary;
    onChange(summary);
  }

  function stopLooking() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }

  return {
    reset() {
      stopLooking();
      meter = createDelayMeter();
      show(noDelay);
    },
    audio(sampleCount) {
      meter.audio(sampleCount, environment.now());
      // Con el primer audio empieza la captura, y con ella las comprobaciones.
      timer ??= setInterval(() => {
        meter.pending(environment.pendingSeconds(), environment.now());
        show(meter.summary());
      }, DELAY_CHECK_INTERVAL_MS);
    },
    text(fragments) {
      // Una actualización sin fragmentos no cubre ningún audio.
      if (fragments.length === 0) return;
      const audioEndSec = Math.max(...fragments.map((fragment) => fragment.audioEndSec));
      meter.text(audioEndSec, environment.now());
    },
    end() {
      stopLooking();
      // El aviso es de la captura en marcha: con ella se va.
      show({ ...meter.summary(), overloaded: false });
    },
  };
}

/** Segundos con un decimal, como se escriben en español: «1,4 s». */
function seconds(value: number): string {
  return `${value.toFixed(1).replace('.', ',')} s`;
}

/** Lo que dice el detalle de diagnóstico (spec `transcripcion-en-vivo`, «Retardo medido a la vista»). */
export function delayText(summary: DelaySummary): string {
  if (summary.worstSec === null) return 'Retardo: sin medir todavía.';
  const usual = summary.usualSec === null ? 'sin texto todavía' : seconds(summary.usualSec);
  return `Retardo habitual: ${usual}. Peor: ${seconds(summary.worstSec)}.`;
}

/** El aviso de que el ordenador no da abasto. Con Tiny no hay un tamaño más pequeño que sugerir. */
export function overloadText(size: ModelSize): string {
  const text = 'Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso.';
  if (size === 'tiny') return text;
  return `${text} En los ajustes puedes elegir un tamaño de modelo más pequeño.`;
}
