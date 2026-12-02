import type { Transcript } from '@/src/panel/transcript';
import type { TranslationLine } from './queue';
import type { TargetLanguage } from './types';

// Qué líneas del panel se traducen y cómo se llama cada una (design.md de `traduccion-en-vivo`, D5).

/**
 * Nombre de una línea entre todas las del panel. El identificador de un fragmento se repite de una
 * captura a otra, así que lleva delante el número de su captura.
 */
export function lineKey(captureIndex: number, fragmentId: string): string {
  return `${captureIndex}:${fragmentId}`;
}

/** La traducción que hay a la vista de una línea: la provisional, hasta que llega la definitiva. */
export interface ShownTranslation {
  text: string;
  provisional: boolean;
  /** El idioma en que está: el de destino cuando se tradujo. */
  lang: TargetLanguage;
}

/** Las traducciones que quedan cuando el traductor se detiene: lo provisional ya no se va a poner al día. */
export function withoutProvisional(translations: Record<string, ShownTranslation>): Record<string, ShownTranslation> {
  return Object.fromEntries(Object.entries(translations).filter(([, shown]) => !shown.provisional));
}

/** Las líneas que siguen abiertas. Son de la captura en curso, la última, y al cerrarse conservan el nombre. */
export function openLines(transcript: Transcript): TranslationLine[] {
  const index = Math.max(0, transcript.captures.length - 1);
  return transcript.provisional.map((fragment) => ({ key: lineKey(index, fragment.id), text: fragment.text }));
}

/** Las líneas definitivas del panel, en el orden en que se leen. */
export function finalLines(transcript: Transcript): TranslationLine[] {
  return transcript.captures.flatMap((capture, index) =>
    capture.map((fragment) => ({ key: lineKey(index, fragment.id), text: fragment.text })),
  );
}
