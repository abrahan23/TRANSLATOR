import { describe, expect, it } from 'vitest';
import type { Fragment } from '@/src/engine/types';
import { applyText, beginCapture, emptyTranscript, finishCapture } from '@/src/panel/transcript';
import { finalLines, lineKey, openLines, withoutProvisional } from './lines';

const fragment = (id: string, text: string): Fragment => ({ id, text, audioEndSec: 0 });

describe('líneas que se traducen', () => {
  it('da las líneas definitivas de todas las capturas, en el orden en que se leen', () => {
    let transcript = beginCapture(emptyTranscript);
    transcript = applyText(transcript, [fragment('1', 'First call.')], []);
    transcript = applyText(transcript, [fragment('2', 'Still the first.')], []);
    transcript = beginCapture(finishCapture(transcript));
    transcript = applyText(transcript, [fragment('1', 'Second call.')], []);
    expect(finalLines(transcript)).toEqual([
      { key: '0:1', text: 'First call.' },
      { key: '0:2', text: 'Still the first.' },
      { key: '1:1', text: 'Second call.' },
    ]);
  });

  it('deja fuera la línea que sigue abierta, hasta que se cierra', () => {
    let transcript = beginCapture(emptyTranscript);
    transcript = applyText(transcript, [], [fragment('1', 'good morning every')]);
    expect(finalLines(transcript)).toEqual([]);
    // «Detener» cierra lo que quedara abierto.
    expect(finalLines(finishCapture(transcript))).toEqual([{ key: '0:1', text: 'good morning every' }]);
  });

  it('da nombres distintos al mismo fragmento de dos capturas', () => {
    expect(lineKey(0, '1')).not.toBe(lineKey(1, '1'));
    expect(lineKey(1, '12')).not.toBe(lineKey(11, '2'));
  });

  it('sin texto no hay líneas', () => {
    expect(finalLines(emptyTranscript)).toEqual([]);
    expect(openLines(emptyTranscript)).toEqual([]);
  });

  it('cuando el traductor se detiene, de lo que hay a la vista solo quedan las traducciones definitivas', () => {
    const shown = {
      '0:1': { text: 'Buenos días.', provisional: false, lang: 'es' },
      '0:2': { text: 'gracias por', provisional: true, lang: 'es' },
    } as const;
    expect(withoutProvisional(shown)).toEqual({ '0:1': { text: 'Buenos días.', provisional: false, lang: 'es' } });
    expect(withoutProvisional({})).toEqual({});
  });

  it('da las líneas que siguen abiertas, con lo que llevan dicho', () => {
    let transcript = beginCapture(emptyTranscript);
    transcript = applyText(transcript, [fragment('1', 'Closed.')], [fragment('2', 'still talk')]);
    expect(openLines(transcript)).toEqual([{ key: '0:2', text: 'still talk' }]);
    transcript = applyText(transcript, [], [fragment('2', 'still talking'), fragment('3', 'and')]);
    expect(openLines(transcript)).toEqual([
      { key: '0:2', text: 'still talking' },
      { key: '0:3', text: 'and' },
    ]);
  });

  it('una línea abierta se llama igual que cuando se cierra, también en la segunda captura', () => {
    let transcript = beginCapture(emptyTranscript);
    transcript = applyText(transcript, [fragment('1', 'First call.')], []);
    transcript = beginCapture(finishCapture(transcript));
    transcript = applyText(transcript, [], [fragment('1', 'second ca')]);
    const [open] = openLines(transcript);
    expect(open!.key).toBe('1:1');
    // Al cerrarla el motor…
    expect(finalLines(applyText(transcript, [fragment('1', 'Second call.')], [])).at(-1)!.key).toBe(open!.key);
    // …y al cerrarla «Detener».
    expect(finalLines(finishCapture(transcript)).at(-1)!.key).toBe(open!.key);
  });
});
