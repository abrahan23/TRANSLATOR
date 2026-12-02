// Interfaz propia del traductor (design.md de `traduccion-en-vivo`, D1). No depende del traductor de
// Chrome: cambiar de traductor es escribir otro adaptador.

/** Idiomas a los que se puede traducir. La llamada siempre es en inglés. */
export type TargetLanguage = 'es' | 'fr' | 'de' | 'it' | 'pt';

export const TARGET_LANGUAGES: readonly TargetLanguage[] = ['es', 'fr', 'de', 'it', 'pt'];

/** Lo que se elige en los ajustes: un idioma, o no traducir. */
export type TargetChoice = TargetLanguage | 'off';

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

/** Por qué no hay traducción: no se pudo preparar, o dejó de responder cuando ya traducía. */
export type TranslationFailure = PrepareFailure | 'stopped';

export type PrepareResult = { status: 'ready' } | { status: 'failed'; reason: PrepareFailure };

/** Cómo está el traductor a un idioma en este ordenador, sin preparar nada. */
export type Readiness =
  | 'ready'
  /** Hay que prepararlo: lo habitual, falta descargar el paquete del idioma. */
  | 'missing'
  | 'unavailable'
  | 'unsupported';

export interface TranslationEngine {
  /**
   * Si el traductor a `target` ya está listo. El navegador puede contestar que no aunque el paquete esté
   * en el ordenador, hasta que esta extensión lo haya usado: es su regla de privacidad.
   */
  check(target: TargetLanguage): Promise<Readiness>;
  /**
   * Deja listo el traductor del inglés a `target`. Si el navegador tiene que descargar el paquete del
   * idioma, `onProgress` recibe lo descargado, de 0 a 1. Hay que llamarla dentro de un clic del usuario y
   * antes de cualquier espera (D2): el navegador solo deja empezar esa descarga así.
   */
  prepare(target: TargetLanguage, onProgress: (fraction: number) => void): Promise<PrepareResult>;
  // Si mientras se prepara se pide otro idioma, o se libera, la preparación antigua no cuenta: falla.
  /** Traduce un texto con el traductor preparado. */
  translate(text: string): Promise<string>;
  /** Libera el traductor. */
  dispose(): void;
}
