// Adaptador del modelo de texto integrado de Chrome (Gemini Nano) para el contexto técnico.
// Design.md de `contexto-tecnico`, D1. Traduce en el propio ordenador; la única descarga es la del
// modelo, que hace Chrome la primera vez.

import type {
  ContextEngine,
  ContextPrompt,
  ContextPrepareResult,
  ContextReadiness,
  ContextPrepareFailure,
} from '@/src/context/types';

/** Lo que se usa del modelo de texto de Chrome. TypeScript todavía no lo trae entre sus tipos. */
export interface ChromeLanguageModel {
  prompt(prompt: string, options?: { signal?: AbortSignal }): Promise<string>;
  promptStreaming(prompt: string, options?: { signal?: AbortSignal }): AsyncIterable<string>;
  destroy(): void;
  clone(): ChromeLanguageModel;
}

interface LanguageModelFactory {
  availability(options: {
    expectedInputs: { type: 'text'; languages: string[] }[];
    expectedOutputs: { type: 'text'; languages: string[] }[];
  }): Promise<'available' | 'downloading' | 'unavailable'>;
  create(options: {
    expectedInputs: { type: 'text'; languages: string[] }[];
    expectedOutputs: { type: 'text'; languages: string[] }[];
    initialPrompts?: { role: 'system'; content: string }[];
    monitor?: (monitor: EventTarget) => void;
  }): Promise<ChromeLanguageModel>;
}

const fromBrowser = () => (globalThis as { LanguageModel?: LanguageModelFactory }).LanguageModel;

/** Lo descargado que trae un aviso de progreso, entre 0 y 1; `null` si el aviso no lo trae. */
function loadedFraction(event: Event): number | null {
  const { loaded } = event as Event & { loaded?: unknown };
  if (typeof loaded !== 'number' || !Number.isFinite(loaded)) return null;
  return Math.min(1, Math.max(0, loaded));
}

/** Cada cuánto se vuelve a preguntar a Chrome si el modelo ya está. */
const POLL_MS = 250;
/** Preguntas que se hacen tras un rechazo antes de darlo por fallo: 3 segundos. */
const SETTLE_POLLS = 12;
/** Preguntas mientras Chrome dice que sigue descargando el modelo: 2 minutos. */
const DOWNLOAD_POLLS = 480;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Instrucciones fijas para la sesión del modelo de contexto. */
const SYSTEM_PROMPT = `Eres un asistente que ayuda a responder preguntas técnicas durante una llamada en inglés.
Cuando te den una pregunta técnica y su contexto (líneas anteriores de la conversación), responde en inglés con:
1. Una explicación breve (2-3 frases) de qué se está preguntando.
2. Una lista de 3-5 puntos clave para responder a la pregunta.

Si la pregunta NO es técnica (es de cortesía, organización, saludo, etc.), responde SOLO con la palabra "no-técnica".

Formato de respuesta para preguntas técnicas:
EXPLICACIÓN: <tu explicación breve>
PUNTOS:
- <punto 1>
- <punto 2>
- <punto 3>
...`;

/**
 * Parsea la respuesta del modelo y devuelve la explicación y los puntos.
 * Si la respuesta es "no-técnica", devuelve null.
 */
function parseResponse(text: string): { explanation: string; points: string[] } | null {
  const trimmed = text.trim();
  if (trimmed === 'no-técnica') return null;

  const explicacionMatch = trimmed.match(/EXPLICACI[ÓO]N:\s*(.+?)(?:\nPUNTOS:|$)/i);
  const puntosMatch = trimmed.match(/PUNTOS:\s*([\s\S]+)/i);

  const explanation = explicacionMatch?.[1]?.trim() || '';
  const pointsText = puntosMatch?.[1]?.trim() || '';

  const points = pointsText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('-') || line.startsWith('•'))
    .map((line) => line.slice(1).trim())
    .filter((point) => point.length > 0);

  if (!explanation && points.length === 0) {
    // Fallback: si el modelo no sigue el formato, intentamos extraer algo útil
    return { explanation: trimmed, points: [] };
  }

  return { explanation, points };
}

export function createChromeContextEngine(
  factory: LanguageModelFactory | undefined = fromBrowser(),
  wait: (ms: number) => Promise<void> = sleep,
): ContextEngine {
  let session: ChromeLanguageModel | null = null;
  let wanted = false;

  /**
   * Tras un rechazo: ¿acaba Chrome teniendo el modelo? La primera vez, Chrome rechaza la petición
   * mientras instala el modelo que esa misma petición ha hecho descargar, y un momento después ya
   * lo da por disponible.
   */
  async function settles(): Promise<'available' | 'unavailable' | 'no'> {
    for (let polls = 1; ; polls++) {
      const availability = await factory?.availability({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      }).catch(() => null);
      if (availability === 'available' || availability === 'unavailable') return availability;
      if (polls >= (availability === 'downloading' ? DOWNLOAD_POLLS : SETTLE_POLLS)) return 'no';
      await wait(POLL_MS);
    }
  }

  return {
    async check() {
      if (!factory) return 'unsupported';
      const availability = await factory
        .availability({
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          expectedOutputs: [{ type: 'text', languages: ['en'] }],
        })
        .catch(() => null);
      if (availability === 'available') return 'ready';
      return availability === 'unavailable' ? 'unavailable' : 'missing';
    },

    async prepare(onProgress) {
      if (!factory) return { status: 'failed', reason: 'unsupported' };
      wanted = true;

      const request = async (): Promise<ChromeLanguageModel | null> => {
        try {
          return await factory.create({
            expectedInputs: [{ type: 'text', languages: ['en'] }],
            expectedOutputs: [{ type: 'text', languages: ['en'] }],
            initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
            monitor(monitor) {
              monitor.addEventListener('downloadprogress', (event) => {
                const fraction = loadedFraction(event);
                if (fraction !== null) onProgress(fraction);
              });
            },
          });
        } catch {
          return null;
        }
      };

      // Lo primero, sin ninguna espera antes: Chrome solo deja empezar la descarga dentro del clic.
      let created = await request();
      if (!created) {
        const outcome = await settles();
        if (outcome === 'unavailable') return { status: 'failed', reason: 'unavailable' };
        if (outcome === 'available') created = await request();
        if (!created) return { status: 'failed', reason: 'failed' };
      }
      if (!wanted) {
        created.destroy();
        return { status: 'failed', reason: 'failed' };
      }
      session?.destroy();
      session = created;
      return { status: 'ready' };
    },

    async *generate(prompt: ContextPrompt, signal) {
      if (!session) throw new Error('El modelo de contexto no está preparado');

      // Construir el prompt con el contexto y la pregunta
      const contextText = prompt.previousLines.length > 0
        ? `Contexto (líneas anteriores):\n${prompt.previousLines.join('\n')}\n\n`
        : '';
      const fullPrompt = `${contextText}Pregunta: ${prompt.question}`;

      try {
        for await (const chunk of session.promptStreaming(fullPrompt, { signal })) {
          yield chunk;
        }
      } catch (error) {
        if (signal?.aborted) return;
        throw error;
      }
    },

    dispose() {
      wanted = false;
      session?.destroy();
      session = null;
    },
  };
}