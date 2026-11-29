import type { PanelEvent } from './panel-state';

// Registro de diagnóstico (design.md, D13): el único sitio de la extensión que escribe en la consola.
// Sigue lo que pasa entre «Iniciar» y el fin y lo anota con tipos de evento, recuentos y duraciones.
// Nunca texto (spec `transcripcion-en-vivo`, «La transcripción no se conserva fuera del panel»): de los
// eventos de texto solo cuenta cuántos llegan, y de un fin solo anota su motivo, que es una palabra de
// una lista cerrada. Una línea se compone solo del tipo de evento, de esas palabras y de números.

const PREFIX = '[TRANSLATOR]';

/** Las palabras que pueden salir en una línea además del tipo de evento. */
const WORDS: ReadonlySet<string> = new Set([
  // Por qué ha terminado lo que empezó «Iniciar» (`PanelEnd`).
  'stopped',
  'tab-closed',
  'capture-lost',
  'engine-failed',
  'start-failed',
  'download-cancelled',
  'download-failed',
  'model-failed',
  'other-capture',
  // Por qué no se ha completado una descarga (`DownloadFailure`).
  'unreachable',
  'server',
  'interrupted',
  'storage',
]);

/** Una palabra de la lista, o `unknown`: nada que venga de fuera sale tal cual. */
function word(value: unknown): string {
  return typeof value === 'string' && WORDS.has(value) ? value : 'unknown';
}

/** Cuántos elementos trae una lista. Lo que no es una lista no cuenta. */
function count(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

/** Segundos con un decimal. */
function seconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

/** Megabytes enteros. Lo que no es un número cuenta como cero. */
function megabytes(bytes: unknown): number {
  return typeof bytes === 'number' && Number.isFinite(bytes) ? Math.round(bytes / 1e6) : 0;
}

/** Lo que el registro necesita de fuera. Las pruebas lo sustituyen por un reloj y una consola simulados. */
export interface DiagnosticLogEnvironment {
  /** La hora, en milisegundos. Solo importan las diferencias. */
  now(): number;
  write(line: string): void;
}

const browserConsole: DiagnosticLogEnvironment = {
  now: () => performance.now(),
  write: (line) => console.info(line),
};

export interface DiagnosticLog {
  /** Ve pasar cada evento del panel y anota lo que toca. */
  observe(event: PanelEvent): void;
}

/** Las cuentas de lo que hay en marcha desde «Iniciar». */
interface Run {
  startedMs: number;
  downloadStartedMs: number | null;
  downloadedBytes: unknown;
  captureStartedMs: number | null;
  textUpdates: number;
  fragments: number;
}

export function createDiagnosticLog(environment: DiagnosticLogEnvironment = browserConsole): DiagnosticLog {
  let run: Run | null = null;

  const write = (...parts: string[]) => environment.write([PREFIX, ...parts].join(' '));

  return {
    observe(event) {
      const now = environment.now();
      if (event.type === 'start') {
        run = {
          startedMs: now,
          downloadStartedMs: null,
          downloadedBytes: 0,
          captureStartedMs: null,
          textUpdates: 0,
          fragments: 0,
        };
        write('start');
        return;
      }
      // Fuera de lo que empezó «Iniciar» no hay nada que anotar.
      if (!run) return;

      switch (event.type) {
        case 'download-started':
          run.downloadStartedMs = now;
          write('download-started');
          break;
        case 'download-progress':
          // Llegan a cientos por segundo: solo se recuerda por dónde va.
          run.downloadedBytes = event.loadedBytes;
          break;
        case 'download-done':
          write(
            'download-done',
            `seconds=${seconds(now - (run.downloadStartedMs ?? now))}`,
            `megabytes=${megabytes(run.downloadedBytes)}`,
          );
          break;
        case 'capture-started':
          run.captureStartedMs = now;
          write('capture-started', `seconds=${seconds(now - run.startedMs)}`);
          break;
        case 'text':
          // Del texto, solo cuántas veces llega y cuántos fragmentos quedan cerrados.
          run.textUpdates += 1;
          run.fragments += count(event.final);
          break;
        case 'stop':
          write('stop');
          break;
        case 'ended': {
          const parts = [`reason=${word(event.end?.reason)}`];
          if (event.end?.reason === 'download-failed') parts.push(`failure=${word(event.end.failure)}`);
          parts.push(`seconds=${seconds(now - run.startedMs)}`);
          if (run.captureStartedMs !== null) {
            parts.push(
              `captureSeconds=${seconds(now - run.captureStartedMs)}`,
              `textUpdates=${run.textUpdates}`,
              `fragments=${run.fragments}`,
            );
          }
          write('ended', ...parts);
          run = null;
          break;
        }
        default:
          // Lo demás («Limpiar», el cambio de pestaña o un evento que no se conoce) no se anota.
          break;
      }
    },
  };
}
