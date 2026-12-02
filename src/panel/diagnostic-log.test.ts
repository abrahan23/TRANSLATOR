import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Fragment } from '@/src/engine/types';
import { createDiagnosticLog, type TranslationDiagnostic } from './diagnostic-log';
import type { PanelEnd, PanelEvent } from './panel-state';

/** Un registro con el reloj y la consola simulados. */
function setup() {
  const lines: string[] = [];
  let nowMs = 5_000;
  const log = createDiagnosticLog({ now: () => nowMs, write: (line) => lines.push(line) });
  return {
    lines,
    wait(ms: number) {
      nowMs += ms;
    },
    feed(...events: PanelEvent[]) {
      for (const event of events) log.observe(event);
    },
    translation(...events: TranslationDiagnostic[]) {
      for (const event of events) log.translation(event);
    },
  };
}

const fragment = (id: string, text: string): Fragment => ({ id, text, audioEndSec: 0 });
const text = (final: Fragment[], provisional: Fragment[]): PanelEvent => ({ type: 'text', final, provisional });
const ended = (end: PanelEnd): PanelEvent => ({ type: 'ended', end });
const progress = (loadedBytes: number): PanelEvent => ({
  type: 'download-progress',
  loadedBytes,
  totalBytes: 51_441_771,
});
/** Un evento que el compilador no dejaría pasar: lo que llegaría por un error de programación. */
const wrong = (event: unknown) => event as PanelEvent;

// Las palabras que el registro puede escribir, copiadas aquí a mano: la prueba no las toma del código.
const REASONS: PanelEnd['reason'][] = [
  'stopped',
  'tab-closed',
  'capture-lost',
  'engine-failed',
  'start-failed',
  'download-cancelled',
  'download-failed',
  'model-failed',
  'other-capture',
];
const FAILURES = ['unreachable', 'server', 'interrupted', 'storage'] as const;
const WORDS = new Set<string>([...REASONS, ...FAILURES, 'unknown']);
const END_OF: Record<PanelEnd['reason'], PanelEnd> = {
  stopped: { reason: 'stopped' },
  'tab-closed': { reason: 'tab-closed' },
  'capture-lost': { reason: 'capture-lost' },
  'engine-failed': { reason: 'engine-failed' },
  'start-failed': { reason: 'start-failed', text: 'Esta página es del navegador y no se puede transcribir.' },
  'download-cancelled': { reason: 'download-cancelled' },
  'download-failed': { reason: 'download-failed', failure: 'server' },
  'model-failed': { reason: 'model-failed' },
  'other-capture': { reason: 'other-capture' },
};

describe('lo que anota', () => {
  it('una captura con el modelo guardado: cuándo empieza, cuánto dura y cuánto texto llega', () => {
    const kit = setup();
    kit.feed({ type: 'start' });
    kit.wait(400);
    kit.feed({ type: 'capture-started' });
    kit.wait(30_000);
    kit.feed(text([], [fragment('1', 'Good')]), text([fragment('1', 'Good morning.')], []));
    kit.wait(30_000);
    kit.feed(text([fragment('2', 'Thanks.')], [fragment('3', 'So')]), { type: 'stop' });
    kit.wait(100);
    kit.feed(text([fragment('3', 'So.')], []), ended({ reason: 'stopped' }));
    expect(kit.lines).toEqual([
      '[TRANSLATOR] start',
      '[TRANSLATOR] capture-started seconds=0.4',
      '[TRANSLATOR] stop',
      '[TRANSLATOR] ended reason=stopped seconds=60.5 captureSeconds=60.1 textUpdates=4 fragments=3 translatedLines=0',
    ]);
  });

  it('con descarga: cuánto tarda y cuánto baja, sin una línea por cada aviso de avance', () => {
    const kit = setup();
    kit.feed({ type: 'start' });
    kit.wait(200);
    kit.feed({ type: 'download-started' });
    for (let bytes = 100_000; bytes < 51_441_771; bytes += 100_000) kit.feed(progress(bytes));
    kit.wait(12_300);
    kit.feed(progress(51_441_771), { type: 'download-done' });
    kit.wait(500);
    kit.feed({ type: 'capture-started' });
    expect(kit.lines).toEqual([
      '[TRANSLATOR] start',
      '[TRANSLATOR] download-started',
      '[TRANSLATOR] download-done seconds=12.3 megabytes=51',
      '[TRANSLATOR] capture-started seconds=13.0',
    ]);
  });

  it('una descarga que no se completa: el motivo y el tiempo, sin cuentas de captura', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'download-started' });
    kit.wait(30_000);
    kit.feed(ended({ reason: 'download-failed', failure: 'unreachable' }));
    expect(kit.lines.at(-1)).toBe('[TRANSLATOR] ended reason=download-failed failure=unreachable seconds=30.0');
  });

  it.each(FAILURES)('el motivo de una descarga fallida (%s) sale con su palabra', (failure) => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'download-started' }, ended({ reason: 'download-failed', failure }));
    expect(kit.lines.at(-1)).toBe(`[TRANSLATOR] ended reason=download-failed failure=${failure} seconds=0.0`);
  });

  it.each(REASONS)('un fin por «%s» sale con su palabra', (reason) => {
    const kit = setup();
    kit.feed({ type: 'start' }, ended(END_OF[reason]));
    expect(kit.lines.at(-1)).toContain(`[TRANSLATOR] ended reason=${reason} `);
  });

  it('solo un fin por descarga fallida lleva el motivo de la descarga', () => {
    for (const reason of REASONS.filter((each) => each !== 'download-failed')) {
      const kit = setup();
      kit.feed({ type: 'start' }, ended(END_OF[reason]));
      expect(kit.lines.at(-1)).not.toContain('failure=');
    }
  });

  it('un fin sin haber llegado a capturar no lleva cuentas de captura', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, ended({ reason: 'other-capture' }));
    expect(kit.lines).toEqual(['[TRANSLATOR] start', '[TRANSLATOR] ended reason=other-capture seconds=0.0']);
  });

  it('cada «Iniciar» empieza sus cuentas de cero', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'capture-started' }, text([fragment('1', 'One.')], []));
    kit.wait(10_000);
    kit.feed(ended({ reason: 'engine-failed' }));
    kit.wait(60_000);
    kit.feed({ type: 'start' });
    kit.wait(300);
    kit.feed({ type: 'capture-started' });
    kit.wait(2_000);
    kit.feed(ended({ reason: 'stopped' }));
    expect(kit.lines.slice(-3)).toEqual([
      '[TRANSLATOR] start',
      '[TRANSLATOR] capture-started seconds=0.3',
      '[TRANSLATOR] ended reason=stopped seconds=2.3 captureSeconds=2.0 textUpdates=0 fragments=0 translatedLines=0',
    ]);
  });

  it('un «Iniciar» que llega sin haber terminado lo anterior empieza de cero igualmente', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'capture-started' }, text([fragment('1', 'One.')], []));
    kit.wait(10_000);
    kit.feed({ type: 'start' }, { type: 'capture-started' });
    kit.wait(1_000);
    kit.feed(ended({ reason: 'stopped' }));
    expect(kit.lines.at(-1)).toBe(
      '[TRANSLATOR] ended reason=stopped seconds=1.0 captureSeconds=1.0 textUpdates=0 fragments=0 translatedLines=0',
    );
  });

  it('fuera de lo que empezó «Iniciar» no anota nada', () => {
    const kit = setup();
    kit.feed({ type: 'capture-started' }, text([fragment('1', 'One.')], []), { type: 'stop' });
    kit.feed(ended({ reason: 'stopped' }));
    expect(kit.lines).toEqual([]);
    kit.feed({ type: 'start' }, ended({ reason: 'stopped' }));
    const closed = [...kit.lines];
    // Ya terminó: lo que llegue después no es de nadie.
    kit.feed(text([fragment('2', 'Two.')], []), { type: 'download-done' }, { type: 'stop' });
    kit.feed(ended({ reason: 'tab-closed' }));
    expect(kit.lines).toEqual(closed);
  });

  it('«Limpiar» y el cambio de pestaña no se anotan', () => {
    const kit = setup();
    kit.feed({ type: 'clear' }, { type: 'target-changed' }, { type: 'start' });
    kit.feed({ type: 'clear' }, { type: 'target-changed' });
    expect(kit.lines).toEqual(['[TRANSLATOR] start']);
  });
});

describe('nunca texto', () => {
  const SENTENCES = ['Good morning everyone.', 'Thanks for joining the quarterly review.', 'Um, well, does anybody'];

  /** Ninguna palabra de esas frases aparece en lo escrito. */
  function expectNoneOf(sentences: string[], lines: string[]) {
    const written = lines.join('\n').toLowerCase();
    const words = sentences.flatMap((sentence) => sentence.toLowerCase().match(/[a-zñáéíóú]{4,}/g) ?? []);
    expect(words.length).toBeGreaterThan(0);
    for (const each of words) expect(written).not.toContain(each);
  }

  it('el texto de los fragmentos no sale: solo se cuenta', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'capture-started' });
    kit.feed(
      text([], [fragment('1', 'Good morning')]),
      text([fragment('1', SENTENCES[0] ?? '')], [fragment('2', 'Thanks for')]),
      text([fragment('2', SENTENCES[1] ?? '')], [fragment('3', SENTENCES[2] ?? '')]),
      { type: 'stop' },
      ended({ reason: 'engine-failed' }),
    );
    expectNoneOf(SENTENCES, kit.lines);
    expect(kit.lines.at(-1)).toContain('textUpdates=3 fragments=2');
  });

  it('la explicación de un «Iniciar» que no ha podido empezar tampoco sale', () => {
    const kit = setup();
    const explanation = 'No se ha podido empezar: Good morning everyone.';
    kit.feed({ type: 'start' }, ended({ reason: 'start-failed', text: explanation }));
    expectNoneOf([explanation], kit.lines);
    expect(kit.lines.at(-1)).toBe('[TRANSLATOR] ended reason=start-failed seconds=0.0');
  });

  it('un motivo que no es de la lista sale como «unknown», no tal cual', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, wrong({ type: 'ended', end: { reason: SENTENCES[0] } }));
    kit.feed({ type: 'start' }, wrong({ type: 'ended', end: { reason: 'download-failed', failure: SENTENCES[1] } }));
    kit.feed({ type: 'start' }, wrong({ type: 'ended' }));
    expectNoneOf(SENTENCES, kit.lines);
    expect(kit.lines.filter((line) => line.includes(' ended '))).toEqual([
      '[TRANSLATOR] ended reason=unknown seconds=0.0',
      '[TRANSLATOR] ended reason=download-failed failure=unknown seconds=0.0',
      '[TRANSLATOR] ended reason=unknown seconds=0.0',
    ]);
  });

  it('texto donde se espera un número o una lista no sale: cuenta como cero', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'download-started' });
    kit.feed(wrong({ type: 'download-progress', loadedBytes: SENTENCES[0], totalBytes: SENTENCES[1] }));
    kit.feed({ type: 'download-done' });
    kit.feed({ type: 'capture-started' }, wrong({ type: 'text', final: SENTENCES[1], provisional: SENTENCES[2] }));
    kit.feed(ended({ reason: 'stopped' }));
    expectNoneOf(SENTENCES, kit.lines);
    expect(kit.lines).toContain('[TRANSLATOR] download-done seconds=0.0 megabytes=0');
    expect(kit.lines.at(-1)).toContain('textUpdates=1 fragments=0');
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'un avance de la descarga que no es un número de verdad (%s) cuenta como cero',
    (loadedBytes) => {
      const kit = setup();
      kit.feed({ type: 'start' }, { type: 'download-started' }, progress(loadedBytes), { type: 'download-done' });
      expect(kit.lines.at(-1)).toBe('[TRANSLATOR] download-done seconds=0.0 megabytes=0');
    },
  );

  it('un tipo de evento que no se conoce no se anota, y lo que un evento traiga de más tampoco', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, wrong({ type: SENTENCES[0] }), wrong({ type: 'transcript', text: SENTENCES[1] }));
    kit.feed(wrong({ type: 'capture-started', text: SENTENCES[2], detail: SENTENCES[0] }));
    kit.feed(wrong({ type: 'stop', text: SENTENCES[1] }));
    kit.feed(wrong({ type: 'ended', end: { reason: 'stopped', text: SENTENCES[2] } }));
    expectNoneOf(SENTENCES, kit.lines);
    expect(kit.lines.map((line) => line.split(' ')[1])).toEqual(['start', 'capture-started', 'stop', 'ended']);
  });

  it('cada línea se compone solo del tipo de evento, palabras de la lista y números', () => {
    const kit = setup();
    for (const reason of REASONS) {
      kit.feed({ type: 'start' }, { type: 'download-started' }, progress(12_000_000));
      kit.wait(1_234);
      kit.feed({ type: 'download-done' }, { type: 'capture-started' }, text([fragment('1', SENTENCES[0] ?? '')], []));
      kit.wait(98_765);
      kit.feed({ type: 'stop' }, ended(END_OF[reason]));
    }
    kit.feed({ type: 'start' }, wrong({ type: 'ended', end: { reason: SENTENCES[0], failure: SENTENCES[1] } }));
    expect(kit.lines.length).toBeGreaterThan(40);
    for (const line of kit.lines) {
      const [prefix, type, ...fields] = line.split(' ');
      expect(prefix).toBe('[TRANSLATOR]');
      expect(type).toMatch(/^(start|download-started|download-done|capture-started|stop|ended)$/);
      for (const field of fields) {
        const [key, value, ...rest] = field.split('=');
        expect(rest).toEqual([]);
        expect(key).toMatch(/^[a-zA-Z]+$/);
        expect(/^\d+(\.\d)?$/.test(value ?? '') || WORDS.has(value ?? '')).toBe(true);
      }
    }
  });
});

describe('registro de diagnóstico: la traducción', () => {
  const SENTENCES = ['Good morning everyone.', 'Buenos días a todos.', 'Um, well, does anybody'];
  /** Ninguna palabra de esas frases aparece en lo anotado. */
  function expectNoneOf(sentences: string[], lines: string[]) {
    const written = lines.join('\n').toLowerCase();
    for (const token of sentences.join(' ').toLowerCase().match(/[a-záéíóúñ]{3,}/g) ?? []) {
      expect(written).not.toContain(token);
    }
  }

  it('anota cuándo se prepara, cuánto tarda y si hubo descarga', () => {
    const kit = setup();
    kit.feed({ type: 'start' });
    kit.translation({ type: 'preparing' });
    kit.wait(3_456);
    kit.translation({ type: 'ready', downloaded: true });
    expect(kit.lines).toEqual([
      '[TRANSLATOR] start',
      '[TRANSLATOR] translation-preparing',
      '[TRANSLATOR] translation-ready seconds=3.5 downloaded=1',
    ]);
  });

  it('sin descarga lo dice con un cero', () => {
    const kit = setup();
    kit.translation({ type: 'preparing' }, { type: 'ready', downloaded: false });
    expect(kit.lines.at(-1)).toBe('[TRANSLATOR] translation-ready seconds=0.0 downloaded=0');
  });

  it('anota por qué no hay traducción, con una palabra de la lista', () => {
    const kit = setup();
    for (const reason of ['unsupported', 'unavailable', 'failed', 'stalled', 'stopped'] as const) {
      kit.translation({ type: 'failed', reason });
    }
    expect(kit.lines).toEqual([
      '[TRANSLATOR] translation-failed reason=unsupported',
      '[TRANSLATOR] translation-failed reason=unavailable',
      '[TRANSLATOR] translation-failed reason=failed',
      '[TRANSLATOR] translation-failed reason=stalled',
      '[TRANSLATOR] translation-failed reason=stopped',
    ]);
  });

  it('cuenta las líneas traducidas de cada captura, sin una línea de registro por cada una', () => {
    const kit = setup();
    kit.feed({ type: 'start' }, { type: 'capture-started' });
    kit.translation({ type: 'line' }, { type: 'line' }, { type: 'line' });
    kit.feed({ type: 'stop' }, ended({ reason: 'stopped' }));
    expect(kit.lines).toHaveLength(4);
    expect(kit.lines.at(-1)).toContain('fragments=0 translatedLines=3');
    // La captura siguiente empieza su cuenta de cero.
    kit.feed({ type: 'start' }, { type: 'capture-started' });
    kit.translation({ type: 'line' });
    kit.feed({ type: 'stop' }, ended({ reason: 'stopped' }));
    expect(kit.lines.at(-1)).toContain('translatedLines=1');
  });

  it('se anota también sin ninguna captura en marcha (un reintento después de «Detener»)', () => {
    const kit = setup();
    kit.translation({ type: 'preparing' }, { type: 'failed', reason: 'failed' }, { type: 'line' });
    expect(kit.lines).toEqual(['[TRANSLATOR] translation-preparing', '[TRANSLATOR] translation-failed reason=failed']);
  });

  it('nada de lo que traiga de más un evento sale, y un motivo que no es de la lista sale como «unknown»', () => {
    const kit = setup();
    const sneaky = (event: unknown) => event as TranslationDiagnostic;
    kit.feed({ type: 'start' }, { type: 'capture-started' });
    kit.translation(
      sneaky({ type: 'preparing', text: SENTENCES[0] }),
      sneaky({ type: 'ready', downloaded: SENTENCES[1], text: SENTENCES[2] }),
      sneaky({ type: 'failed', reason: SENTENCES[0] }),
      sneaky({ type: 'line', text: SENTENCES[1], translation: SENTENCES[2] }),
      sneaky({ type: SENTENCES[0] }),
    );
    kit.feed({ type: 'stop' }, ended({ reason: 'stopped' }));
    expectNoneOf(SENTENCES, kit.lines);
    expect(kit.lines).toContain('[TRANSLATOR] translation-failed reason=unknown');
    expect(kit.lines).toContain('[TRANSLATOR] translation-ready seconds=0.0 downloaded=0');
    for (const line of kit.lines) {
      const [prefix, type, ...fields] = line.split(' ');
      expect(prefix).toBe('[TRANSLATOR]');
      expect(type).toMatch(/^(start|capture-started|stop|ended|translation-(preparing|ready|failed))$/);
      for (const field of fields) {
        const [key, value, ...rest] = field.split('=');
        expect(rest).toEqual([]);
        expect(key).toMatch(/^[a-zA-Z]+$/);
        expect(/^\d+(\.\d)?$/.test(value ?? '') || WORDS.has(value ?? '')).toBe(true);
      }
    }
  });
});

describe('único punto de registro', () => {
  const root = path.resolve(import.meta.dirname, '../..');

  /** El código propio de la extensión: sin pruebas y sin Moonshine, que se copia tal cual del paquete. */
  function ownSources(): string[] {
    const inFolder = (folder: string) =>
      readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' })
        .map((file) => path.join(folder, file))
        .filter((file) => /\.(ts|tsx|js)$/.test(file) && !/\.test\./.test(file) && !file.includes('moonshine'));
    return [...inFolder('src'), ...inFolder('entrypoints'), ...inFolder('public')];
  }

  it('solo el registro de diagnóstico escribe en la consola, y en un único sitio', () => {
    const sources = ownSources();
    expect(sources).toContain(path.join('src', 'panel', 'diagnostic-log.ts'));
    expect(sources).toContain(path.join('entrypoints', 'sidepanel', 'App.tsx'));
    expect(sources).toContain(path.join('public', 'capture-worklet.js'));
    const writers = sources.filter((file) => readFileSync(path.join(root, file), 'utf8').includes('console.'));
    expect(writers).toEqual([path.join('src', 'panel', 'diagnostic-log.ts')]);
    const code = readFileSync(path.join(root, 'src', 'panel', 'diagnostic-log.ts'), 'utf8');
    expect(code.match(/console\./g)).toHaveLength(1);
  });
});
