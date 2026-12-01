import type { PrepareFailure } from './types';

// Por dónde va la traducción (design.md de `traduccion-en-vivo`, D6). Es un estado aparte de la fase del
// panel: la captura y el texto original no dependen de él.

export type TranslationStatus =
  /** Todavía no se ha pedido. */
  | { status: 'off' }
  | { status: 'preparing' }
  /** Chrome está descargando el paquete del idioma. */
  | { status: 'downloading'; percent: number }
  | { status: 'ready' }
  | { status: 'failed'; reason: PrepareFailure };

export const translationOff: TranslationStatus = { status: 'off' };

/** Se está preparando: no hay que volver a pedirla. */
export function isPreparing(status: TranslationStatus): boolean {
  return status.status === 'preparing' || status.status === 'downloading';
}

/**
 * Lo que cambia con un aviso de progreso de la descarga. Solo cuenta mientras se prepara. Con el paquete
 * ya guardado Chrome avisa de 0 y de 1 seguidos: eso no es una descarga y no se enseña como tal.
 */
export function withProgress(current: TranslationStatus, fraction: number): TranslationStatus {
  if (!isPreparing(current)) return current;
  if (!(fraction > 0 && fraction < 1)) return current.status === 'preparing' ? current : { status: 'preparing' };
  const percent = Math.floor(fraction * 100);
  // Solo cuentan los avisos que cambian lo que se ve.
  if (current.status === 'downloading' && current.percent === percent) return current;
  return { status: 'downloading', percent };
}

const NOT_AVAILABLE_TEXT = 'La traducción no está disponible en este Chrome. El texto original sigue apareciendo.';

const FAILURE_TEXT: Record<PrepareFailure, string> = {
  unsupported: NOT_AVAILABLE_TEXT,
  unavailable: NOT_AVAILABLE_TEXT,
  failed:
    'No se ha podido preparar la traducción. La primera vez hace falta conexión para descargarla. ' +
    'El texto original sigue apareciendo.',
};

/** Lo que el panel dice de la traducción. Cuando funciona, nada: se ve en el propio texto. */
export function translationStatusText(status: TranslationStatus): string | null {
  switch (status.status) {
    case 'off':
    case 'ready':
      return null;
    case 'preparing':
      return 'Preparando la traducción…';
    case 'downloading':
      return `Descargando la traducción: ${status.percent} %`;
    case 'failed':
      return FAILURE_TEXT[status.reason];
  }
}
