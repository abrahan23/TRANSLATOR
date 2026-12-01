import type { Transcript } from '@/src/panel/transcript';
import type { TranslationLine } from './queue';

// Qué líneas del panel se traducen y cómo se llama cada una (design.md de `traduccion-en-vivo`, D5).

/**
 * Nombre de una línea entre todas las del panel. El identificador de un fragmento se repite de una
 * captura a otra, así que lleva delante el número de su captura.
 */
export function lineKey(captureIndex: number, fragmentId: string): string {
  return `${captureIndex}:${fragmentId}`;
}

/** Las líneas definitivas del panel, en el orden en que se leen. */
export function finalLines(transcript: Transcript): TranslationLine[] {
  return transcript.captures.flatMap((capture, index) =>
    capture.map((fragment) => ({ key: lineKey(index, fragment.id), text: fragment.text })),
  );
}
