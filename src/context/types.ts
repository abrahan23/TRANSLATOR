// Interfaz propia del modelo de texto (design.md de `contexto-tecnico`, D1). No depende del modelo de
// Chrome: cambiar de modelo es escribir otro adaptador.

/** Lo que se pregunta al modelo de texto. */
export interface ContextPrompt {
  /** La pregunta técnica detectada. */
  question: string;
  /** Contexto previo: hasta 3 líneas anteriores para que entienda de qué se habla. */
  previousLines: string[];
}

/** La respuesta que genera el modelo. */
export interface ContextResponse {
  /** Explicación breve de la pregunta. */
  explanation: string;
  /** Puntos para responder. */
  points: string[];
}

/** Por qué no se ha podido preparar el modelo de contexto. */
export type ContextPrepareFailure =
  /** Este navegador no tiene modelo de texto integrado. */
  | 'unsupported'
  /** El navegador lo tiene, pero no en este ordenador. */
  | 'unavailable'
  /** No se ha podido crear. Lo habitual: falta descargar el modelo y no hay conexión. */
  | 'failed';

/** Por qué no hay contexto: no se pudo preparar, o dejó de responder cuando ya generaba. */
export type ContextFailure = ContextPrepareFailure | 'stopped';

export type ContextPrepareResult = { status: 'ready' } | { status: 'failed'; reason: ContextPrepareFailure };

/** Cómo está el modelo de contexto en este ordenador, sin preparar nada. */
export type ContextReadiness =
  | 'ready'
  /** Hay que prepararlo: lo habitual, falta descargar el modelo. */
  | 'missing'
  | 'unavailable'
  | 'unsupported';

/** Estado del modelo de contexto. */
export type ContextStatus =
  | { status: 'off' }
  | { status: 'preparing'; progress: number }
  | { status: 'ready' }
  | { status: 'generating' }
  | { status: 'failed'; reason: ContextPrepareFailure | 'stalled' | 'timeout' | 'error' | 'stopped' };

/** Lo que el registro de diagnóstico anota del contexto. Nunca texto. */
export type ContextLogEvent =
  | { type: 'preparing' }
  | { type: 'ready'; downloaded: boolean }
  | { type: 'prepare-failed'; reason: ContextPrepareFailure | 'stalled' }
  | { type: 'generating' }
  | { type: 'generated' }
  | { type: 'generate-failed'; reason: 'timeout' | 'error' | 'stopped' };

export interface ContextEngine {
  /**
   * Si el modelo de contexto ya está listo. El navegador puede contestar que no aunque el modelo esté
   * en el ordenador, hasta que esta extensión lo haya usado: es su regla de privacidad.
   */
  check(): Promise<ContextReadiness>;
  /**
   * Deja listo el modelo de contexto. Si el navegador tiene que descargar el modelo,
   * `onProgress` recibe lo descargado, de 0 a 1. Hay que llamarla dentro de un clic del usuario y
   * antes de cualquier espera (D1): el navegador solo deja empezar esa descarga así.
   */
  prepare(onProgress: (fraction: number) => void): Promise<ContextPrepareResult>;
  /**
   * Genera una respuesta a una pregunta técnica. Devuelve un iterable asíncrono de trozos
   * (streaming). Se puede cancelar con la signal.
   */
  generate(prompt: ContextPrompt, signal?: AbortSignal): AsyncIterable<string>;
  /** Libera el modelo. */
  dispose(): void;
}