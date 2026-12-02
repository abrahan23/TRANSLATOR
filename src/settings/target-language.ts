import { browser } from 'wxt/browser';
import type { TranslationStatus } from '@/src/translation/status';
import { DEFAULT_TARGET_LANGUAGE, TARGET_LANGUAGES, type Readiness, type TargetChoice } from '@/src/translation/types';

// Idioma de destino elegido en los ajustes (design.md de `traduccion-en-vivo`, D7). Como el tamaño del
// modelo, va a `storage.local`: se recuerda al reiniciar el navegador y no sale de este ordenador.

export const TARGET_LANGUAGE_KEY = 'targetLanguage';

/** Las opciones de los ajustes, en el orden en que se enseñan. */
export const TARGET_CHOICES: readonly TargetChoice[] = [...TARGET_LANGUAGES, 'off'];

export const TARGET_NAMES: Record<TargetChoice, string> = {
  es: 'Español',
  fr: 'Francés',
  de: 'Alemán',
  it: 'Italiano',
  pt: 'Portugués',
  off: 'Sin traducción',
};

/** Lo guardado solo cuenta si es una de las opciones; si no, vale el español. */
function choiceOrDefault(stored: unknown): TargetChoice {
  return TARGET_CHOICES.find((choice) => choice === stored) ?? DEFAULT_TARGET_LANGUAGE;
}

/** El idioma al que se traducirá la siguiente captura, o `off` si no se traduce. */
export async function readTargetLanguage(): Promise<TargetChoice> {
  const stored = await browser.storage.local.get(TARGET_LANGUAGE_KEY);
  return choiceOrDefault(stored[TARGET_LANGUAGE_KEY]);
}

export async function saveTargetLanguage(choice: TargetChoice): Promise<void> {
  await browser.storage.local.set({ [TARGET_LANGUAGE_KEY]: choice });
}

/** Avisa cada vez que cambia lo elegido, lo cambie esta página u otra. Devuelve cómo dejar de escuchar. */
export function watchTargetLanguage(onChange: (choice: TargetChoice) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    const change = changes[TARGET_LANGUAGE_KEY];
    if (area !== 'local' || !change) return;
    onChange(choiceOrDefault(change.newValue));
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

/** Lo que los ajustes dicen del traductor al idioma elegido, y si ofrecen «Preparar ahora». */
export interface ReadinessRow {
  text: string | null;
  canPrepare: boolean;
}

const NOTHING: ReadinessRow = { text: null, canPrepare: false };
const PREPARED: ReadinessRow = { text: 'Preparado', canPrepare: false };
const NOT_AVAILABLE: ReadinessRow = {
  text: 'La traducción a este idioma no está disponible en este Chrome.',
  canPrepare: false,
};

/**
 * `readiness` es lo que contesta el navegador sin preparar nada, y `preparation`, por dónde va un
 * «Preparar ahora» pedido desde los ajustes, que manda mientras lo haya.
 */
export function readinessRow(
  choice: TargetChoice | null,
  readiness: Readiness | null,
  preparation: TranslationStatus,
): ReadinessRow {
  if (choice === null || choice === 'off') return NOTHING;
  switch (preparation.status) {
    case 'preparing':
      return { text: 'Preparando…', canPrepare: false };
    case 'downloading':
      return { text: `Descargando: ${preparation.percent} %`, canPrepare: false };
    case 'ready':
      return PREPARED;
    case 'failed':
      if (preparation.reason === 'unsupported' || preparation.reason === 'unavailable') return NOT_AVAILABLE;
      return {
        text: 'No se ha podido preparar. Hace falta conexión para descargar el paquete del idioma.',
        canPrepare: true,
      };
    case 'off':
      break;
  }
  switch (readiness) {
    case 'ready':
      return PREPARED;
    case 'missing':
      return { text: 'Sin preparar', canPrepare: true };
    case 'unavailable':
    case 'unsupported':
      return NOT_AVAILABLE;
    case null:
      return NOTHING;
  }
}
