import { describe, expect, it, vi } from 'vitest';
import { createTranslationQueue, type TranslationLine } from './queue';

const line = (key: string, text: string): TranslationLine => ({ key, text });
/** Deja correr lo que esté pendiente de una promesa ya resuelta. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Un traductor que contesta cuando la prueba lo dice. */
function manualTranslator() {
  const waiting: { text: string; resolve(value: string): void; reject(error: Error): void }[] = [];
  const translate = vi.fn(
    (text: string) => new Promise<string>((resolve, reject) => waiting.push({ text, resolve, reject })),
  );
  return { translate, waiting };
}

function setup() {
  const translated: [string, string][] = [];
  const onCleared = vi.fn();
  const queue = createTranslationQueue({ onTranslated: (key, text) => translated.push([key, text]), onCleared });
  return { queue, translated, onCleared };
}

const upper = async (text: string) => text.toUpperCase();

describe('cola de traducción', () => {
  it('traduce cada línea definitiva una sola vez y en orden', async () => {
    const { queue, translated } = setup();
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one')]);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two'), line('0:3', 'three')]);
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:2', 'TWO'],
      ['0:3', 'THREE'],
    ]);
    expect(translate).toHaveBeenCalledTimes(3);
  });

  it('lo que se cierra antes de que el traductor esté listo espera y se traduce después, en orden', async () => {
    const { queue, translated } = setup();
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    expect(translated).toEqual([]);
    queue.setTranslator(upper);
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:2', 'TWO'],
    ]);
  });

  it('traduce de una en una', async () => {
    const { queue, translated } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    expect(translate).toHaveBeenCalledTimes(1);
    waiting[0]!.resolve('uno');
    await settle();
    expect(translate).toHaveBeenCalledTimes(2);
    waiting[1]!.resolve('dos');
    await settle();
    expect(translated).toEqual([
      ['0:1', 'uno'],
      ['0:2', 'dos'],
    ]);
  });

  it('una línea que no se puede traducir se queda sin traducción y las siguientes siguen', async () => {
    const { queue, translated } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    waiting[0]!.reject(new Error('roto'));
    await settle();
    waiting[1]!.resolve('dos');
    await settle();
    expect(translated).toEqual([['0:2', 'dos']]);
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('al limpiar el panel avisa, olvida lo pendiente y no entrega lo que se estaba traduciendo', async () => {
    const { queue, translated, onCleared } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'old one'), line('0:2', 'old two')]);
    await settle();
    queue.setFinalLines([]);
    expect(onCleared).toHaveBeenCalledOnce();
    // Una captura nueva vuelve a usar los mismos nombres de línea.
    queue.setFinalLines([line('0:1', 'new one')]);
    waiting[0]!.resolve('viejo uno');
    await settle();
    expect(translated).toEqual([]);
    expect(waiting.map((call) => call.text)).toEqual(['old one', 'new one']);
    waiting[1]!.resolve('nuevo uno');
    await settle();
    expect(translated).toEqual([['0:1', 'nuevo uno']]);
    expect(onCleared).toHaveBeenCalledOnce();
  });

  it('no avisa de limpieza mientras solo se añaden líneas', async () => {
    const { queue, onCleared } = setup();
    queue.setFinalLines([]);
    queue.setFinalLines([line('0:1', 'one')]);
    queue.setFinalLines([line('0:1', 'one'), line('1:1', 'other call')]);
    expect(onCleared).not.toHaveBeenCalled();
  });

  it('no traduce una línea sin letras', async () => {
    const { queue, translated } = setup();
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', '  '), line('0:2', 'two')]);
    await settle();
    expect(translated).toEqual([['0:2', 'TWO']]);
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('sin traductor deja de traducir, y sigue por donde iba cuando vuelve a haberlo', async () => {
    const { queue, translated } = setup();
    queue.setTranslator(upper);
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    queue.setTranslator(null);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    expect(translated).toEqual([['0:1', 'ONE']]);
    queue.setTranslator(upper);
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:2', 'TWO'],
    ]);
  });
});
