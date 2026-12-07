// Cola de preguntas para el contexto técnico (design.md de `contexto-tecnico`, D2 y D3).
// Filtra las líneas que parecen preguntas, y de esas solo responde una a la vez.
// Las que llegan mientras se genera esperan, y solo se responde la más reciente.

import type { ContextPrompt } from './types';

/** Palabras con las que empiezan las preguntas en inglés. */
const QUESTION_STARTS = [
  'what', 'how', 'why', 'when', 'where', 'who', 'which', 'whose', 'whom',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'is', 'are', 'was', 'were',
  'have', 'has', 'had', 'will', 'shall', 'may', 'might', 'must',
];

/** Palabras que indican que NO es una pregunta técnica. */
const NON_TECHNICAL_HINTS = [
  'how are you', 'how do you do', 'nice to meet', 'good morning', 'good afternoon', 'good evening',
  'thank you', 'thanks', 'please', 'sorry', 'excuse me', 'welcome', 'bye', 'goodbye', 'see you',
  'agenda', 'schedule', 'break', 'lunch', 'coffee', 'meeting', 'call', 'time', 'date',
  'can you hear', 'can you see', 'are you there', 'you there', 'hello', 'hi ', 'hey ',
];

/**
 * Detecta si una línea parece una pregunta (barato, sin modelo).
 * Devuelve true si tiene signo de interrogación o empieza por palabra de pregunta.
 */
export function looksLikeQuestion(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.endsWith('?')) return true;
  const lower = trimmed.toLowerCase();
  return QUESTION_STARTS.some((word) => lower.startsWith(word + ' '));
}

/**
 * Heurística barata para descartar preguntas que no son técnicas.
 * Si la línea contiene pistas de cortesía/organización, NO es técnica.
 */
export function isLikelyNonTechnical(line: string): boolean {
  const lower = line.toLowerCase();
  return NON_TECHNICAL_HINTS.some((hint) => lower.includes(hint));
}

/** Una pregunta en espera. */
interface WaitingQuestion {
  prompt: ContextPrompt;
  /** Cuándo se cerró la línea (para medir el retardo). */
  closedAt: number;
}

/** Lo que la cola expone al panel. */
export interface ContextQueue {
  /** Añade una línea cerrada a la cola si parece una pregunta técnica. */
  addClosedLine(line: string, closedAt: number, previousLines: string[]): void;
  /** Saca la siguiente pregunta a responder (la más reciente), o null si no hay ninguna. */
  takeNext(): WaitingQuestion | null;
  /** Indica si hay una respuesta en curso. */
  isGenerating(): boolean;
  /** Indica si hay una pregunta esperando. */
  hasWaiting(): boolean;
  /** Marca que ha empezado una generación. */
  startGenerating(): void;
  /** Marca que ha terminado una generación (bien o mal). */
  stopGenerating(): void;
  /** Limpia la cola (para «Limpiar» o captura nueva). */
  clear(): void;
}

export function createContextQueue(): ContextQueue {
  let waiting: WaitingQuestion | null = null;
  let generating = false;

  return {
    addClosedLine(line, closedAt, previousLines) {
      if (!looksLikeQuestion(line)) return;
      if (isLikelyNonTechnical(line)) return;
      // Solo nos quedamos con la más reciente (D3: la nueva sustituye a la que esperaba).
      waiting = {
        prompt: { question: line, previousLines: previousLines.slice(-3) },
        closedAt,
      };
    },
    /** Devuelve true si hay una pregunta esperando. */
    hasWaiting() {
      return waiting !== null;
    },

    takeNext() {
      if (!waiting || generating) return null;
      const next = waiting;
      waiting = null;
      return next;
    },

    isGenerating() {
      return generating;
    },

    startGenerating() {
      generating = true;
    },

    stopGenerating() {
      generating = false;
    },

    clear() {
      waiting = null;
      generating = false;
    },
  };
}