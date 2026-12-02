import { SOURCE_LANGUAGE, type TargetLanguage, type TranslationEngine } from '@/src/translation/types';

// Adaptador del traductor integrado de Chrome (design.md de `traduccion-en-vivo`, D1 y D2). Traduce en el
// propio ordenador; la única descarga es la del paquete del idioma, que hace Chrome la primera vez.

/** Lo que se usa del traductor de Chrome. TypeScript todavía no lo trae entre sus tipos. */
export interface ChromeTranslator {
  translate(text: string): Promise<string>;
  destroy(): void;
}

interface LanguagePair {
  sourceLanguage: string;
  targetLanguage: string;
}

export interface ChromeTranslatorFactory {
  availability(pair: LanguagePair): Promise<string>;
  create(options: LanguagePair & { monitor?: (monitor: EventTarget) => void }): Promise<ChromeTranslator>;
}

const fromBrowser = () => (globalThis as { Translator?: ChromeTranslatorFactory }).Translator;

/** Lo descargado que trae un aviso de progreso, entre 0 y 1; `null` si el aviso no lo trae. */
function loadedFraction(event: Event): number | null {
  const { loaded } = event as Event & { loaded?: unknown };
  if (typeof loaded !== 'number' || !Number.isFinite(loaded)) return null;
  return Math.min(1, Math.max(0, loaded));
}

/** Cada cuánto se vuelve a preguntar a Chrome si el paquete del idioma ya está. */
export const POLL_MS = 250;
/** Preguntas que se hacen tras un rechazo antes de darlo por fallo: 3 segundos. */
export const SETTLE_POLLS = 12;
/** Preguntas mientras Chrome dice que sigue descargando el paquete: 2 minutos. */
export const DOWNLOAD_POLLS = 480;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createChromeTranslationEngine(
  factory: ChromeTranslatorFactory | undefined = fromBrowser(),
  wait: (ms: number) => Promise<void> = sleep,
): TranslationEngine {
  let translator: ChromeTranslator | null = null;
  /** El idioma de la última preparación pedida. Una anterior a otro idioma, si termina después, no vale. */
  let wanted: TargetLanguage | null = null;

  /**
   * Tras un rechazo: ¿acaba Chrome teniendo el paquete? La primera vez, Chrome rechaza la petición
   * («NotSupportedError») mientras instala el paquete que esa misma petición ha hecho descargar, y un
   * momento después ya lo da por disponible (visto el 2026-11-30 en Chrome 158).
   */
  async function settles(pair: LanguagePair): Promise<'available' | 'unavailable' | 'no'> {
    for (let polls = 1; ; polls++) {
      const availability = await factory?.availability(pair).catch(() => null);
      if (availability === 'available' || availability === 'unavailable') return availability;
      if (polls >= (availability === 'downloading' ? DOWNLOAD_POLLS : SETTLE_POLLS)) return 'no';
      await wait(POLL_MS);
    }
  }

  return {
    async check(target) {
      if (!factory) return 'unsupported';
      const availability = await factory
        .availability({ sourceLanguage: SOURCE_LANGUAGE, targetLanguage: target })
        .catch(() => null);
      if (availability === 'available') return 'ready';
      return availability === 'unavailable' ? 'unavailable' : 'missing';
    },

    async prepare(target, onProgress) {
      if (!factory) return { status: 'failed', reason: 'unsupported' };
      wanted = target;
      const pair = { sourceLanguage: SOURCE_LANGUAGE, targetLanguage: target };
      const request = async (): Promise<ChromeTranslator | null> => {
        try {
          return await factory.create({
            ...pair,
            monitor(monitor) {
              monitor.addEventListener('downloadprogress', (event) => {
                const fraction = loadedFraction(event);
                if (fraction !== null) onProgress(fraction);
              });
            },
          });
        } catch {
          return null;
        }
      };
      // Lo primero, sin ninguna espera antes: Chrome solo deja empezar la descarga dentro del clic.
      let created = await request();
      if (!created) {
        const outcome = await settles(pair);
        // Si Chrome da el par por imposible, no es cosa de la conexión.
        if (outcome === 'unavailable') return { status: 'failed', reason: 'unavailable' };
        // Con el paquete ya en el ordenador, la segunda petición no necesita el clic.
        if (outcome === 'available') created = await request();
        if (!created) return { status: 'failed', reason: 'failed' };
      }
      if (wanted !== target) {
        // Mientras tanto se ha pedido otro idioma, o ninguno: este traductor ya no hace falta.
        created.destroy();
        return { status: 'failed', reason: 'failed' };
      }
      translator?.destroy();
      translator = created;
      return { status: 'ready' };
    },

    async translate(text) {
      if (!translator) throw new Error('El traductor no está preparado');
      return translator.translate(text);
    },

    dispose() {
      wanted = null;
      translator?.destroy();
      translator = null;
    },
  };
}
