import type { Fragment } from '@/src/engine/types';
import { failureText } from '@/src/model/failure-text';
import type { DownloadFailure } from '@/src/model/store';
import { captureEndText, type CaptureEnd } from './capture-text';
import { applyText, beginCapture, emptyTranscript, finishCapture, hasText, type Transcript } from './transcript';

// Estado del panel como función pura (design.md, D10): por dónde va lo que empezó «Iniciar» y qué texto
// hay a la vista. El panel solo pinta lo que sale de aquí. El texto vive en la memoria de la página y en
// ningún otro sitio.

const MEGABYTE = 1_000_000;
const megabytes = (bytes: number) => Math.round(bytes / MEGABYTE);

/** Por qué el panel ha vuelto a estar listo. */
export type PanelEnd =
  /** Una captura que terminó: la detuvo el usuario, se cerró la pestaña, Chrome la cortó o falló el motor. */
  | { reason: CaptureEnd }
  /** «Iniciar» no ha podido empezar: la pestaña no se puede capturar, u otra causa. `text` es lo que se explica. */
  | { reason: 'start-failed'; text: string }
  | { reason: 'download-cancelled' }
  | { reason: 'download-failed'; failure: DownloadFailure }
  /** El modelo guardado no se puede poner en marcha. */
  | { reason: 'model-failed' }
  /** Otra ventana tiene la captura (design.md, D13). Lo explica su propio aviso. */
  | { reason: 'other-capture' };

export type PanelPhase =
  /** Listo para «Iniciar». `end` es por qué terminó lo último que se intentó, si se intentó algo. */
  | { status: 'ready'; end: PanelEnd | null }
  /** Sin `progress` hasta el primer aviso de la descarga, que dice cuánto hay ya guardado. */
  | { status: 'downloading'; progress: { megabytes: number; totalMegabytes: number } | null }
  /** Entre «Iniciar» y la captura, cuando no se está descargando: comprobaciones y carga del motor. */
  | { status: 'preparing' }
  | { status: 'transcribing' }
  /** Se ha pedido el fin y se está cerrando todo. El motor aún puede entregar el texto que tenía abierto. */
  | { status: 'stopping' };

export interface PanelState {
  phase: PanelPhase;
  transcript: Transcript;
}

export const initialPanel: PanelState = { phase: { status: 'ready', end: null }, transcript: emptyTranscript };

export type PanelEvent =
  /** «Iniciar». */
  | { type: 'start' }
  /** El modelo no está guardado: empieza su descarga, o se espera a la que ya hay en marcha (design.md, D4). */
  | { type: 'download-started' }
  | { type: 'download-progress'; loadedBytes: number; totalBytes: number }
  | { type: 'download-done' }
  /** Chrome ya entrega el audio de la pestaña. */
  | { type: 'capture-started' }
  /** Texto del motor (design.md, D2). */
  | { type: 'text'; final: Fragment[]; provisional: Fragment[] }
  /** Se pide el fin: «Detener», el cierre del panel o una captura que se ha cortado. */
  | { type: 'stop' }
  /** Ya no queda nada en marcha. */
  | { type: 'ended'; end: PanelEnd }
  /** La pestaña objetivo es otra. */
  | { type: 'target-changed' }
  /** «Limpiar». */
  | { type: 'clear' };

export function reducePanel(state: PanelState, event: PanelEvent): PanelState {
  const { phase } = state;
  /** Entre «Iniciar» y el fin. */
  const active = phase.status !== 'ready';

  switch (event.type) {
    case 'start':
      if (active) return state;
      // El texto de lo que empieza irá debajo del de las capturas anteriores.
      return { phase: { status: 'preparing' }, transcript: beginCapture(state.transcript) };

    case 'download-started':
      if (phase.status !== 'preparing') return state;
      return { ...state, phase: { status: 'downloading', progress: null } };

    case 'download-progress': {
      // Con el modelo ya guardado no se descarga nada, y el panel no dice que descarga.
      if (phase.status !== 'downloading') return state;
      const progress = { megabytes: megabytes(event.loadedBytes), totalMegabytes: megabytes(event.totalBytes) };
      // Los avisos llegan a cientos por segundo: solo cuentan los que cambian lo que se ve.
      const shown = phase.progress;
      if (shown?.megabytes === progress.megabytes && shown.totalMegabytes === progress.totalMegabytes) return state;
      return { ...state, phase: { status: 'downloading', progress } };
    }

    case 'download-done':
      if (phase.status !== 'downloading') return state;
      return { ...state, phase: { status: 'preparing' } };

    case 'capture-started':
      // Mientras dura la descarga no se captura audio (spec `modelo-de-voz`).
      if (phase.status !== 'preparing') return state;
      return { ...state, phase: { status: 'transcribing' } };

    case 'text':
      // Fuera de una captura no entra texto: el que ya es definitivo no cambia.
      if (!active) return state;
      return { ...state, transcript: applyText(state.transcript, event.final, event.provisional) };

    case 'stop':
      if (!active || phase.status === 'stopping') return state;
      return { ...state, phase: { status: 'stopping' } };

    case 'ended':
      // Si ya había terminado, vale el primer motivo.
      if (!active) return state;
      return { phase: { status: 'ready', end: event.end }, transcript: finishCapture(state.transcript) };

    case 'target-changed':
      // Lo que se dijo de la pestaña anterior ya no vale para la nueva.
      if (phase.status !== 'ready' || phase.end === null) return state;
      return { ...state, phase: { status: 'ready', end: null } };

    case 'clear':
      // Solo sin nada en marcha. El panel queda como recién abierto: sin texto y sin aviso.
      // También limpia la tarjeta de contexto si la hubiera.
      return active ? state : initialPanel;
  }
}

/** Lo que el panel dice junto al botón mientras hay algo en marcha. */
export function statusText(state: PanelState): string {
  const { phase } = state;
  switch (phase.status) {
    case 'ready':
      return '';
    case 'downloading':
      if (phase.progress === null) return 'Descargando el modelo de voz…';
      return `Descargando el modelo de voz: ${phase.progress.megabytes} de ${phase.progress.totalMegabytes} MB`;
    case 'preparing':
      return 'Preparando…';
    case 'transcribing':
      return 'Transcribiendo';
    case 'stopping':
      return 'Deteniendo…';
  }
}

/** El modelo guardado no arranca (spec `modelo-de-voz`, «Modelo guardado dañado»). */
export const MODEL_FAILED_TEXT = 'El modelo de voz no se ha podido preparar.';

/** Lo que el panel explica de lo último que terminó. Si no hay nada que explicar, nada. */
export function noticeText(state: PanelState): string | null {
  if (state.phase.status !== 'ready' || state.phase.end === null) return null;
  const { end } = state.phase;
  switch (end.reason) {
    case 'start-failed':
      return end.text;
    case 'download-failed':
      return failureText(end.failure);
    case 'model-failed':
      return MODEL_FAILED_TEXT;
    case 'download-cancelled':
    case 'other-capture':
      return null;
    default:
      return captureEndText(end.reason);
  }
}

/** Lo que hace el botón principal del panel. */
export type PanelAction = 'start' | 'retry' | 'cancel-download' | 'stop';

/** Qué botón principal toca en cada momento, y si se puede pulsar. */
export function mainButton(state: PanelState): { action: PanelAction; enabled: boolean } {
  const { phase } = state;
  switch (phase.status) {
    case 'ready':
      // Tras una descarga que no se completa se ofrece «Reintentar», que hace lo mismo que «Iniciar».
      return { action: phase.end?.reason === 'download-failed' ? 'retry' : 'start', enabled: true };
    case 'downloading':
      return { action: 'cancel-download', enabled: true };
    case 'preparing':
      return { action: 'start', enabled: false };
    case 'transcribing':
      return { action: 'stop', enabled: true };
    case 'stopping':
      return { action: 'stop', enabled: false };
  }
}

/** «Volver a descargar» se ofrece cuando el modelo guardado no arranca (spec `modelo-de-voz`). */
export function offersRedownload(state: PanelState): boolean {
  return state.phase.status === 'ready' && state.phase.end?.reason === 'model-failed';
}

/** «Limpiar» se ofrece sin nada en marcha y con texto que quitar. */
export function canClear(state: PanelState): boolean {
  return state.phase.status === 'ready' && hasText(state.transcript);
}
