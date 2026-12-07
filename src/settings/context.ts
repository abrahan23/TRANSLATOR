// Estado del contexto técnico en los ajustes (design.md de `contexto-tecnico`, D6).
// Va a `storage.local`: se recuerda al reiniciar el navegador y no sale de este ordenador.

import { browser } from 'wxt/browser';
import type { ContextReadiness, ContextStatus, ContextPrepareFailure } from '@/src/context/types';

export const CONTEXT_ENABLED_KEY = 'contextEnabled';

/** El valor guardado solo cuenta si es booleano; si no, vale false (desactivado). */
function enabledOrDefault(stored: unknown): boolean {
  return stored === true;
}

/** Si el contexto técnico está activado. */
export async function readContextEnabled(): Promise<boolean> {
  const stored = await browser.storage.local.get(CONTEXT_ENABLED_KEY);
  return enabledOrDefault(stored[CONTEXT_ENABLED_KEY]);
}

export async function saveContextEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ [CONTEXT_ENABLED_KEY]: enabled });
}

/** Avisa cada vez que cambia lo elegido. Devuelve cómo dejar de escuchar. */
export function watchContextEnabled(onChange: (enabled: boolean) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    const change = changes[CONTEXT_ENABLED_KEY];
    if (area !== 'local' || !change) return;
    onChange(enabledOrDefault(change.newValue));
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

/** Lo que los ajustes dicen del modelo de contexto, y si ofrecen activar/descargar. */
export interface ContextReadinessRow {
  text: string | null;
  canEnable: boolean;
  canDisable: boolean;
  /** Si se muestra como activado en el UI. */
  isOn: boolean;
}

const NOTHING: ContextReadinessRow = { text: null, canEnable: false, canDisable: false, isOn: false };

/**
 * `readiness` es lo que contesta el navegador sin preparar nada.
 * `preparation` es el estado de preparación del controlador de contexto.
 * `enabled` es si el usuario lo ha activado en los ajustes.
 * `capturing` es si hay una captura en marcha (para bloquear cambios).
 */
export function contextReadinessRow(
  enabled: boolean | null,
  readiness: ContextReadiness | null,
  preparation: ContextStatus,
  capturing: boolean,
): ContextReadinessRow {
  if (enabled === null) return NOTHING;

  if (capturing) {
    return {
      text: enabled
        ? 'Activado (no se puede cambiar durante una captura)'
        : 'Desactivado (no se puede cambiar durante una captura)',
      canEnable: false,
      canDisable: false,
      isOn: enabled,
    };
  }

  // Si el usuario lo tiene activado
  if (enabled) {
    switch (preparation.status) {
      case 'preparing':
        return { text: 'Preparando…', canEnable: false, canDisable: true, isOn: true };
      case 'ready':
        return { text: 'Preparado', canEnable: false, canDisable: true, isOn: true };
      case 'generating':
        return { text: 'Generando respuesta…', canEnable: false, canDisable: true, isOn: true };
      case 'failed':
        return {
          text: `Error: ${preparation.reason}`,
          canEnable: false,
          canDisable: true,
          isOn: true,
        };
      case 'off':
        // Activado pero el modelo no está listo: mirar readiness
        break;
    }
  }

  // Si el usuario NO lo tiene activado, o está activado pero el modelo no está listo (off)
  switch (readiness) {
    case 'ready':
      return { text: 'Preparado', canEnable: true, canDisable: false, isOn: false };
    case 'missing':
      return { text: 'Sin descargar', canEnable: true, canDisable: false, isOn: false };
    case 'unavailable':
    case 'unsupported':
      return {
        text: 'El contexto técnico no está disponible en este Chrome.',
        canEnable: false,
        canDisable: false,
        isOn: false,
      };
    case null:
      return NOTHING;
  }
}