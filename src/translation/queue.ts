// Cola de traducción (design.md de `traduccion-en-vivo`, D4). El traductor de Chrome traduce de una en
// una, así que aquí se decide qué va después: las líneas definitivas, por orden y sin perder ninguna.
// Módulo puro: el traductor se le da desde fuera.

/** Una línea del panel que hay que traducir. `key` la identifica entre todas las capturas. */
export interface TranslationLine {
  key: string;
  text: string;
}

export interface TranslationQueueHandlers {
  /** Ya está la traducción de una línea. */
  onTranslated(key: string, translation: string): void;
  /** El texto del panel se ha borrado: las traducciones que hubiera ya no valen. */
  onCleared(): void;
}

export interface TranslationQueue {
  /**
   * Todas las líneas definitivas que hay ahora en el panel, en orden. Cada una se traduce una sola vez.
   * Una línea definitiva solo desaparece cuando se limpia el panel: entonces se empieza de cero.
   */
  setFinalLines(lines: TranslationLine[]): void;
  /** Con qué se traduce, o `null` mientras no hay traductor listo: lo pendiente espera. */
  setTranslator(translate: ((text: string) => Promise<string>) | null): void;
}

export function createTranslationQueue(handlers: TranslationQueueHandlers): TranslationQueue {
  let translate: ((text: string) => Promise<string>) | null = null;
  /** Líneas que ya se han traducido o están esperando. */
  let known = new Set<string>();
  let pending: TranslationLine[] = [];
  /** Cambia cada vez que se limpia el panel: lo que se estuviera traduciendo ya no se entrega. */
  let generation = 0;
  let running = false;

  async function run(): Promise<void> {
    if (running) return;
    running = true;
    while (translate) {
      const line = pending[0];
      if (!line) break;
      const mine = generation;
      // Una línea que no se puede traducir se queda sin traducción; las siguientes no esperan por ella.
      const translation = await translate(line.text).catch(() => null);
      if (mine !== generation) continue;
      pending.shift();
      if (translation !== null) handlers.onTranslated(line.key, translation);
    }
    running = false;
  }

  return {
    setFinalLines(lines) {
      const keys = new Set(lines.map((line) => line.key));
      if ([...known].some((key) => !keys.has(key))) {
        generation += 1;
        known = new Set();
        pending = [];
        handlers.onCleared();
      }
      for (const line of lines) {
        if (known.has(line.key)) continue;
        known.add(line.key);
        // Sin letras no hay nada que traducir.
        if (line.text.trim() !== '') pending.push(line);
      }
      void run();
    },

    setTranslator(next) {
      translate = next;
      void run();
    },
  };
}
