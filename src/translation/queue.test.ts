import { describe, expect, it, vi } from 'vitest';
import { createTranslationQueue, type TranslationLine, type TranslationQueueOptions } from './queue';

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

function setup(options?: TranslationQueueOptions) {
  const translated: [string, string][] = [];
  const provisional: [string, string][] = [];
  /** Todo lo entregado, en el orden en que llega. */
  const delivered: string[] = [];
  const onCleared = vi.fn();
  const onFailed = vi.fn();
  const queue = createTranslationQueue(
    {
      onTranslated(key, text) {
        translated.push([key, text]);
        delivered.push(`final ${key}`);
      },
      onProvisional(key, text) {
        provisional.push([key, text]);
        delivered.push(`provisional ${key}`);
      },
      onCleared,
      onFailed,
    },
    options,
  );
  return { queue, translated, provisional, delivered, onCleared, onFailed };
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

describe('cola de traducción: la línea que sigue abierta', () => {
  it('traduce lo que lleva dicho y lo vuelve a traducir cuando cambia', async () => {
    const { queue, provisional, translated } = setup();
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'good')]);
    await settle();
    queue.setOpenLines([line('0:1', 'good morning')]);
    await settle();
    expect(provisional).toEqual([
      ['0:1', 'GOOD'],
      ['0:1', 'GOOD MORNING'],
    ]);
    expect(translated).toEqual([]);
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('no vuelve a traducir un texto que no ha cambiado', async () => {
    const { queue, provisional } = setup();
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'good')]);
    await settle();
    queue.setOpenLines([line('0:1', 'good')]);
    await settle();
    expect(provisional).toEqual([['0:1', 'GOOD']]);
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('de cada línea solo espera su último texto, y descarta el resultado de uno que ya ha cambiado', async () => {
    const { queue, provisional } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'a')]);
    await settle();
    queue.setOpenLines([line('0:1', 'a b')]);
    queue.setOpenLines([line('0:1', 'a b c')]);
    waiting[0]!.resolve('A');
    await settle();
    expect(provisional).toEqual([]);
    expect(waiting.map((call) => call.text)).toEqual(['a', 'a b c']);
    waiting[1]!.resolve('A B C');
    await settle();
    expect(provisional).toEqual([['0:1', 'A B C']]);
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('las definitivas van por delante de la línea abierta', async () => {
    const { queue, delivered } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one')]);
    queue.setOpenLines([line('0:3', 'three so far')]);
    await settle();
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    waiting[0]!.resolve('uno');
    await settle();
    expect(waiting.map((call) => call.text)).toEqual(['one', 'two']);
    waiting[1]!.resolve('dos');
    await settle();
    expect(waiting.map((call) => call.text)).toEqual(['one', 'two', 'three so far']);
    waiting[2]!.resolve('tres por ahora');
    await settle();
    expect(delivered).toEqual(['final 0:1', 'final 0:2', 'provisional 0:3']);
  });

  it('al cerrarse la línea llega su definitiva, y lo provisional que estuviera en curso se descarta', async () => {
    const { queue, translated, provisional, delivered } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'good')]);
    await settle();
    waiting[0]!.resolve('bueno');
    await settle();
    queue.setOpenLines([line('0:1', 'good mor')]);
    await settle();
    // La línea se cierra mientras se traducía su texto anterior.
    queue.setFinalLines([line('0:1', 'Good morning.')]);
    queue.setOpenLines([]);
    waiting[1]!.resolve('buen mor');
    await settle();
    waiting[2]!.resolve('Buenos días.');
    await settle();
    expect(waiting.map((call) => call.text)).toEqual(['good', 'good mor', 'Good morning.']);
    expect(provisional).toEqual([['0:1', 'bueno']]);
    expect(translated).toEqual([['0:1', 'Buenos días.']]);
    expect(delivered).toEqual(['provisional 0:1', 'final 0:1']);
  });

  it('una línea que se cierra con el mismo texto que tenía abierta también recibe su definitiva', async () => {
    const { queue, translated, provisional } = setup();
    queue.setTranslator(upper);
    queue.setOpenLines([line('0:1', 'good morning')]);
    await settle();
    // Lo que pasa con «Detener»: lo que quedaba abierto se cierra tal cual.
    queue.setFinalLines([line('0:1', 'good morning')]);
    queue.setOpenLines([]);
    await settle();
    expect(provisional).toEqual([['0:1', 'GOOD MORNING']]);
    expect(translated).toEqual([['0:1', 'GOOD MORNING']]);
  });

  it('no pierde ninguna definitiva aunque la línea abierta cambie sin parar', async () => {
    const { queue, translated, delivered } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    const final: TranslationLine[] = [];
    for (let id = 1; id <= 5; id++) {
      // Cada línea crece tres veces y se cierra; el traductor va siempre por detrás.
      for (const text of ['a', 'a b', 'a b c']) {
        queue.setFinalLines([...final]);
        queue.setOpenLines([line(`0:${id}`, text)]);
        const last = waiting.at(-1);
        last?.resolve(`t:${last.text}`);
        await settle();
      }
      final.push(line(`0:${id}`, `closed ${id}`));
    }
    queue.setFinalLines([...final]);
    queue.setOpenLines([]);
    for (let turn = 0; turn < 20; turn++) {
      for (const call of waiting) call.resolve(`t:${call.text}`);
      await settle();
    }
    expect(translated).toEqual([1, 2, 3, 4, 5].map((id) => [`0:${id}`, `t:closed ${id}`]));
    // Después de la definitiva de una línea no llega nada provisional de esa misma línea.
    for (let id = 1; id <= 5; id++) {
      expect(delivered.lastIndexOf(`provisional 0:${id}`)).toBeLessThan(delivered.indexOf(`final 0:${id}`));
    }
  });

  it('traduce cada una de las líneas abiertas', async () => {
    const { queue, provisional } = setup();
    queue.setTranslator(upper);
    queue.setOpenLines([line('0:1', 'hello'), line('0:2', 'hi there')]);
    await settle();
    expect(provisional).toEqual([
      ['0:1', 'HELLO'],
      ['0:2', 'HI THERE'],
    ]);
  });

  it('no traduce una línea abierta sin letras', async () => {
    const { queue, provisional } = setup();
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', ' ')]);
    await settle();
    expect(translate).not.toHaveBeenCalled();
    expect(provisional).toEqual([]);
  });

  it('sin traductor espera, y cuando lo hay traduce solo lo último', async () => {
    const { queue, provisional } = setup();
    queue.setOpenLines([line('0:1', 'good')]);
    queue.setOpenLines([line('0:1', 'good morning')]);
    await settle();
    expect(provisional).toEqual([]);
    queue.setTranslator(upper);
    await settle();
    expect(provisional).toEqual([['0:1', 'GOOD MORNING']]);
  });

  it('al limpiar el panel no entrega lo provisional que se estaba traduciendo', async () => {
    const { queue, provisional, onCleared } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    waiting[0]!.resolve('uno');
    await settle();
    queue.setOpenLines([line('0:2', 'two so far')]);
    await settle();
    queue.setFinalLines([]);
    queue.setOpenLines([]);
    waiting[1]!.resolve('dos por ahora');
    await settle();
    expect(onCleared).toHaveBeenCalledOnce();
    expect(provisional).toEqual([]);
  });
});

describe('cola de traducción: espera antes de traducir una línea abierta', () => {
  /** Un reloj y un temporizador que avanzan cuando la prueba lo dice. */
  function clock() {
    let nowMs = 0;
    let timer: { run(): void; at: number } | null = null;
    return {
      options: {
        provisionalAfterMs: 1000,
        now: () => nowMs,
        later(run: () => void, ms: number) {
          const mine = { run, at: nowMs + ms };
          timer = mine;
          return () => {
            if (timer === mine) timer = null;
          };
        },
      } satisfies TranslationQueueOptions,
      advance(ms: number) {
        nowMs += ms;
        const due = timer;
        if (due && due.at <= nowMs) {
          timer = null;
          due.run();
        }
      },
    };
  }

  it('no traduce la línea hasta que lleva abierta el tiempo fijado, y entonces traduce lo último', async () => {
    const { options, advance } = clock();
    const { queue, provisional } = setup(options);
    const translate = vi.fn(upper);
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'good')]);
    advance(400);
    queue.setOpenLines([line('0:1', 'good morning')]);
    advance(599);
    await settle();
    expect(translate).not.toHaveBeenCalled();
    advance(1);
    await settle();
    expect(provisional).toEqual([['0:1', 'GOOD MORNING']]);
    // Pasada la espera, cada cambio se traduce en cuanto llega.
    queue.setOpenLines([line('0:1', 'good morning everyone')]);
    await settle();
    expect(provisional.at(-1)).toEqual(['0:1', 'GOOD MORNING EVERYONE']);
  });

  it('una línea que se cierra antes de ese tiempo solo recibe la definitiva', async () => {
    const { options, advance } = clock();
    const { queue, provisional, translated } = setup(options);
    queue.setTranslator(upper);
    queue.setOpenLines([line('0:1', 'good')]);
    advance(500);
    queue.setFinalLines([line('0:1', 'Good.')]);
    queue.setOpenLines([]);
    advance(2000);
    await settle();
    expect(provisional).toEqual([]);
    expect(translated).toEqual([['0:1', 'GOOD.']]);
  });
});

describe('cola de traducción: cuando el traductor falla', () => {
  /** Un traductor que falla las veces que se le diga y después traduce. */
  function flaky(failures: number) {
    let left = failures;
    return vi.fn(async (text: string) => {
      if (left > 0) {
        left -= 1;
        throw new Error('roto');
      }
      return text.toUpperCase();
    });
  }
  const broken = () => vi.fn(async (): Promise<string> => Promise.reject(new Error('roto')));

  it('una traducción que falla se intenta una vez más, y si sale no pasa nada', async () => {
    const { queue, translated, onFailed } = setup();
    const translate = flaky(1);
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:2', 'TWO'],
    ]);
    expect(translate).toHaveBeenCalledTimes(3);
    expect(onFailed).not.toHaveBeenCalled();
  });

  it('si falla también el segundo intento, avisa una vez y se para sin perder ninguna línea', async () => {
    const { queue, translated, onFailed } = setup();
    const translate = broken();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two')]);
    await settle();
    expect(onFailed).toHaveBeenCalledOnce();
    expect(translate).toHaveBeenCalledTimes(2);
    // Mientras está parada siguen llegando líneas: esperan.
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two'), line('0:3', 'three')]);
    queue.setOpenLines([line('0:4', 'four so')]);
    await settle();
    expect(translate).toHaveBeenCalledTimes(2);
    expect(translated).toEqual([]);
    // «Reintentar la traducción»: otro traductor, y todo lo pendiente sale en orden.
    queue.setTranslator(upper);
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:2', 'TWO'],
      ['0:3', 'THREE'],
    ]);
    expect(onFailed).toHaveBeenCalledOnce();
  });

  it('una línea que tampoco sale con otro traductor se queda sin traducción y las demás siguen', async () => {
    const { queue, translated, onFailed } = setup();
    const refuses = (bad: string) =>
      vi.fn(async (text: string) => {
        if (text === bad) throw new Error('no puedo con esta');
        return text.toUpperCase();
      });
    queue.setTranslator(refuses('two'));
    queue.setFinalLines([line('0:1', 'one'), line('0:2', 'two'), line('0:3', 'three')]);
    await settle();
    expect(translated).toEqual([['0:1', 'ONE']]);
    expect(onFailed).toHaveBeenCalledOnce();
    queue.setTranslator(refuses('two'));
    await settle();
    expect(translated).toEqual([
      ['0:1', 'ONE'],
      ['0:3', 'THREE'],
    ]);
    expect(onFailed).toHaveBeenCalledOnce();
  });

  it('una traducción que no llega a tiempo cuenta como fallida, y su resultado tardío no se entrega', async () => {
    const timers: { run(): void; ms: number; cancelled: boolean }[] = [];
    const { queue, translated, onFailed } = setup({
      limitMs: 5000,
      later(run, ms) {
        const timer = { run, ms, cancelled: false };
        timers.push(timer);
        return () => {
          timer.cancelled = true;
        };
      },
    });
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    expect(timers.at(-1)!.ms).toBe(5000);
    timers.at(-1)!.run();
    await settle();
    // Segundo intento del mismo texto.
    expect(waiting.map((call) => call.text)).toEqual(['one', 'one']);
    expect(onFailed).not.toHaveBeenCalled();
    timers.at(-1)!.run();
    await settle();
    expect(onFailed).toHaveBeenCalledOnce();
    waiting[0]!.resolve('uno, tarde');
    waiting[1]!.resolve('uno, tarde también');
    await settle();
    expect(translated).toEqual([]);
    // Con otro traductor, la línea sale una sola vez.
    queue.setTranslator(upper);
    await settle();
    expect(translated).toEqual([['0:1', 'ONE']]);
  });

  it('una traducción que llega a tiempo anula su límite', async () => {
    const timers: { cancelled: boolean }[] = [];
    const { queue } = setup({
      later() {
        const timer = { cancelled: false };
        timers.push(timer);
        return () => {
          timer.cancelled = true;
        };
      },
    });
    queue.setTranslator(upper);
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    expect(timers).toHaveLength(1);
    expect(timers[0]!.cancelled).toBe(true);
  });

  it('si falla la traducción de la línea abierta también avisa, y ese texto no se vuelve a intentar', async () => {
    const { queue, provisional, translated, onFailed } = setup();
    const translate = broken();
    queue.setTranslator(translate);
    queue.setOpenLines([line('0:1', 'good')]);
    await settle();
    expect(translate).toHaveBeenCalledTimes(2);
    expect(onFailed).toHaveBeenCalledOnce();
    const next = vi.fn(upper);
    queue.setTranslator(next);
    await settle();
    expect(next).not.toHaveBeenCalled();
    queue.setOpenLines([line('0:1', 'good morning')]);
    await settle();
    expect(provisional).toEqual([['0:1', 'GOOD MORNING']]);
    queue.setFinalLines([line('0:1', 'Good morning.')]);
    queue.setOpenLines([]);
    await settle();
    expect(translated).toEqual([['0:1', 'GOOD MORNING.']]);
  });

  it('si mientras fallaba ya le han dado otro traductor, sigue con él sin avisar', async () => {
    const { queue, translated, onFailed } = setup();
    const { translate, waiting } = manualTranslator();
    queue.setTranslator(translate);
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    waiting[0]!.reject(new Error('roto'));
    await settle();
    queue.setTranslator(upper);
    waiting[1]!.reject(new Error('roto'));
    await settle();
    expect(onFailed).not.toHaveBeenCalled();
    expect(translated).toEqual([['0:1', 'ONE']]);
  });

  it('al limpiar el panel se olvida de qué líneas habían fallado', async () => {
    const { queue, translated, onFailed } = setup();
    queue.setTranslator(broken());
    queue.setFinalLines([line('0:1', 'one')]);
    await settle();
    queue.setFinalLines([]);
    // La línea nueva se llama igual que la que falló: tiene derecho a su propio aviso, no a que se la salten.
    queue.setTranslator(broken());
    queue.setFinalLines([line('0:1', 'another one')]);
    await settle();
    expect(onFailed).toHaveBeenCalledTimes(2);
    queue.setTranslator(upper);
    await settle();
    expect(translated).toEqual([['0:1', 'ANOTHER ONE']]);
  });
});

describe('cola de traducción: cuando le cambian el traductor', () => {
  it('lo que el traductor anterior estuviera traduciendo no se entrega: se repite con el nuevo', async () => {
    const { queue, translated, provisional } = setup();
    const spanish = manualTranslator();
    queue.setTranslator(spanish.translate);
    queue.setFinalLines([line('0:1', 'one')]);
    queue.setOpenLines([line('0:2', 'two so far')]);
    await settle();
    // Otro idioma: mientras se prepara no hay traductor, y luego llega el nuevo.
    queue.setTranslator(null);
    spanish.waiting[0]!.resolve('uno');
    await settle();
    expect(translated).toEqual([]);
    queue.setTranslator(async (text) => `fr:${text}`);
    await settle();
    expect(translated).toEqual([['0:1', 'fr:one']]);
    expect(provisional).toEqual([['0:2', 'fr:two so far']]);
    expect(spanish.translate).toHaveBeenCalledTimes(1);
  });
});
