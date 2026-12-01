// Interfaz propia del traductor (design.md de `traduccion-en-vivo`, D1). No depende del traductor de
// Chrome: cambiar de traductor es escribir otro adaptador.

/** Idiomas a los que se puede traducir. La llamada siempre es en inglés. */
export type TargetLanguage = 'es' | 'fr' | 'de' | 'it' | 'pt';

export const SOURCE_LANGUAGE = 'en';

/** El idioma de destino mientras el usuario no elija otro. */
export const DEFAULT_TARGET_LANGUAGE: TargetLanguage = 'es';

/** Por qué no se ha podido preparar el traductor. */
export type PrepareFailure =
  /** Este navegador no tiene traductor integrado. */
  | 'unsupported'
  /** El navegador lo tiene, pero no para este idioma o no en este ordenador. */
  | 'unavailable'
  /** No se ha podido crear. Lo habitual: falta descargar el paquete del idioma y no hay conexión. */
  | 'failed';

export type PrepareResult = { status: 'ready' } | { status: 'failed'; reason: PrepareFailure };

export interface TranslationEngine {
  /**
   * Deja listo el traductor del inglés a `target`. Si el navegador tiene que descargar el paquete del
   * idioma, `onProgress` recibe lo descargado, de 0 a 1. Hay que llamarla dentro de un clic del usuario y
   * antes de cualquier espera (D2): el navegador solo deja empezar esa descarga así.
   */
  prepare(target: TargetLanguage, onProgress: (fraction: number) => void): Promise<PrepareResult>;
  /** Traduce un texto con el traductor preparado. */
  translate(text: string): Promise<string>;
  /** Libera el traductor. */
  dispose(): void;
}
