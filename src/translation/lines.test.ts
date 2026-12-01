import { describe, expect, it } from 'vitest';
import type { Fragment } from '@/src/engine/types';
import { applyText, beginCapture, emptyTranscript, finishCapture } from '@/src/panel/transcript';
import { finalLines, lineKey } from './lines';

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
  });
});
