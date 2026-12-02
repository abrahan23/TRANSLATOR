// Cola de traducción (design.md de `traduccion-en-vivo`, D3 y D4). El traductor de Chrome traduce de una en
// una, así que aquí se decide qué va después: primero las líneas definitivas, por orden y sin perder
// ninguna; después, de cada línea que sigue abierta, solo su texto más reciente.
// Una traducción que falla o tarda demasiado se intenta una vez más; si tampoco sale, la cola se para y
// avisa, sin perder las líneas definitivas que quedan por traducir (D6).
// Módulo puro: el traductor, el reloj y el temporizador se le dan desde fuera.

/** Cuánto tiene que llevar abierta una línea para traducirla. Con 0, en cuanto tiene texto (D3). */
export const PROVISIONAL_AFTER_MS = 0;

/** Cuánto puede tardar una traducción antes de darla por perdida (D6). Es una elección, no una medida. */
export const TRANSLATE_LIMIT_MS = 5000;

/** Una línea del panel que hay que traducir. `key` la identifica entre todas las capturas. */
export interface TranslationLine {
  key: string;
  text: string;
}

export interface TranslationQueueHandlers {
  /** Ya está la traducción definitiva de una línea. */
  onTranslated(key: string, translation: string): void;
  /** Traducción de lo que lleva dicho una línea abierta. Nunca llega después de la definitiva de esa línea. */
  onProvisional(key: string, translation: string): void;
  /** El texto del panel se ha borrado: las traducciones que hubiera ya no valen. */
  onCleared(): void;
  /**
   * El traductor no ha contestado ni al segundo intento. La cola se queda parada, con lo pendiente
   * guardado, hasta que le den otro traductor.
   */
  onFailed(): void;
}

export interface TranslationQueueOptions {
  provisionalAfterMs?: number;
  limitMs?: number;
  now?: () => number;
  /** Llama a `run` pasado un tiempo y devuelve cómo anularlo. */
  later?: (run: () => void, ms: number) => () => void;
}

export interface TranslationQueue {
  /**
   * Todas las líneas definitivas que hay ahora en el panel, en orden. Cada una se traduce una sola vez.
   * Una línea definitiva solo desaparece cuando se limpia el panel: entonces se empieza de cero.
   */
  setFinalLines(lines: TranslationLine[]): void;
  /** Todas las líneas que siguen abiertas ahora, con lo que llevan dicho. Se llama después de `setFinalLines`. */
  setOpenLines(lines: TranslationLine[]): void;
  /** Con qué se traduce, o `null` mientras no hay traductor listo: lo pendiente espera. */
  setTranslator(translate: ((text: string) => Promise<string>) | null): void;
}

type Translate = (text: string) => Promise<string>;

interface OpenLine {
  text: string;
  /** Cuándo se vio por primera vez. */
  since: number;
  /** El último texto suyo que ya ha pasado por el traductor. */
  translated: string | null;
}

function setTimer(run: () => void, ms: number): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

export function createTranslationQueue(
  handlers: TranslationQueueHandlers,
  options: TranslationQueueOptions = {},
): TranslationQueue {
  const { provisionalAfterMs = PROVISIONAL_AFTER_MS, limitMs = TRANSLATE_LIMIT_MS } = options;
  const { now = () => performance.now(), later = setTimer } = options;
  let translate: Translate | null = null;
  /** Líneas definitivas que ya se han traducido o están esperando. */
  let known = new Set<string>();
  /** Líneas definitivas por las que la cola ya se paró una vez: si vuelven a fallar, se quedan sin traducir. */
  let gaveUp = new Set<string>();
  let pending: TranslationLine[] = [];
  let open = new Map<string, OpenLine>();
  /** Cambia cada vez que se limpia el panel: lo que se estuviera traduciendo ya no se entrega. */
  let generation = 0;
  let running = false;
  let cancelWake: (() => void) | null = null;

  /** La línea abierta que toca traducir, si alguna tiene texto nuevo y ha esperado lo suyo. */
  function nextOpen(): TranslationLine | null {
    cancelWake?.();
    cancelWake = null;
    let wakeInMs = Infinity;
    for (const [key, line] of open) {
      // Sin letras no hay nada que traducir.
      if (line.text === line.translated || line.text.trim() === '') continue;
      const waitMs = line.since + provisionalAfterMs - now();
      if (waitMs <= 0) return { key, text: line.text };
      wakeInMs = Math.min(wakeInMs, waitMs);
    }
    if (wakeInMs !== Infinity) cancelWake = later(() => void run(), wakeInMs);
    return null;
  }

  /** Una traducción con su límite de tiempo. `null` si falla o no llega a tiempo. */
  function limited(translateNow: Translate, text: string): Promise<string | null> {
    return new Promise((resolve) => {
      const cancel = later(() => resolve(null), limitMs);
      Promise.resolve()
        .then(() => translateNow(text))
        .then(resolve, () => resolve(null))
        .finally(cancel);
    });
  }

  /** Traduce y, si no sale, lo intenta una vez más. `null` si tampoco. */
  async function attempt(translateNow: Translate, text: string): Promise<string | null> {
    return (await limited(translateNow, text)) ?? (await limited(translateNow, text));
  }

  /** El traductor no contesta: la cola se para, salvo que mientras tanto le hayan dado otro. */
  function stop(used: Translate): void {
    if (translate !== used) return;
    translate = null;
    handlers.onFailed();
  }

  async function run(): Promise<void> {
    if (running) return;
    running = true;
    while (translate) {
      const mine = generation;
      const translateNow = translate;
      const final = pending[0];
      if (final) {
        const translation = await attempt(translateNow, final.text);
        // Si mientras tanto el traductor es otro (otro idioma, por ejemplo), esto no vale: se repite con él.
        if (mine !== generation || (translation !== null && translate !== translateNow)) continue;
        if (translation === null && !gaveUp.has(final.key)) {
          // La línea se queda la primera de la cola: se traducirá cuando haya otro traductor.
          gaveUp.add(final.key);
          stop(translateNow);
          continue;
        }
        // Una línea que falla también con otro traductor se queda sin traducción; las demás no esperan.
        pending.shift();
        if (translation !== null) handlers.onTranslated(final.key, translation);
        continue;
      }
      const line = nextOpen();
      if (!line) break;
      const translation = await attempt(translateNow, line.text);
      if (mine !== generation || (translation !== null && translate !== translateNow)) continue;
      const current = open.get(line.key);
      const same = current?.text === line.text;
      // Aunque haya fallado: el mismo texto no se vuelve a intentar.
      if (current && same) current.translated = line.text;
      if (translation === null) stop(translateNow);
      // Mientras se traducía, la línea se ha cerrado o ha cambiado: esto ya es viejo y se descarta.
      else if (same) handlers.onProvisional(line.key, translation);
    }
    running = false;
  }

  return {
    setFinalLines(lines) {
      const keys = new Set(lines.map((line) => line.key));
      if ([...known].some((key) => !keys.has(key))) {
        generation += 1;
        known = new Set();
        gaveUp = new Set();
        pending = [];
        open = new Map();
        handlers.onCleared();
      }
      for (const line of lines) {
        if (known.has(line.key)) continue;
        known.add(line.key);
        // Ya no está abierta: de ella solo queda por llegar la traducción definitiva.
        open.delete(line.key);
        // Sin letras no hay nada que traducir.
        if (line.text.trim() !== '') pending.push(line);
      }
      void run();
    },

    setOpenLines(lines) {
      const next = new Map<string, OpenLine>();
      for (const line of lines) {
        if (known.has(line.key)) continue;
        const before = open.get(line.key);
        next.set(line.key, {
          text: line.text,
          since: before?.since ?? now(),
          translated: before?.translated ?? null,
        });
      }
      open = next;
      void run();
    },

    setTranslator(next) {
      translate = next;
      void run();
    },
  };
}
