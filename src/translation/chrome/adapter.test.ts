import { describe, expect, it, vi } from 'vitest';
import {
  createChromeTranslationEngine,
  DOWNLOAD_POLLS,
  POLL_MS,
  SETTLE_POLLS,
  type ChromeTranslator,
  type ChromeTranslatorFactory,
} from './adapter';

/**
 * Un traductor de Chrome simulado. `availability` es lo que contesta cada vez que se le pregunta por el
 * idioma: la última respuesta se repite. `fail(n)` hace que las `n` peticiones siguientes se rechacen.
 */
function fakeChrome(...availability: string[]) {
  const created: { translator: ChromeTranslator; monitor: EventTarget }[] = [];
  const answers = availability.length > 0 ? [...availability] : ['downloadable'];
  let failures = 0;
  const factory: ChromeTranslatorFactory = {
    availability: vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0]!)),
    create: vi.fn(async (options) => {
      if (failures > 0) {
        failures -= 1;
        throw new DOMException('Unable to create translator for the given source and target language.');
      }
      const monitor = new EventTarget();
      options.monitor?.(monitor);
      const translator = { translate: vi.fn(async (text: string) => `es:${text}`), destroy: vi.fn() };
      created.push({ translator, monitor });
      return translator;
    }),
  };
  const progress = (monitor: EventTarget, loaded: unknown) =>
    monitor.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded }));
  /** Las esperas no duran: solo se cuentan. */
  const wait = vi.fn(async (_ms: number) => undefined);
  const engine = createChromeTranslationEngine(factory, wait);
  return { factory, engine, created, progress, wait, fail: (times = Infinity) => (failures = times) };
}

const READY = { status: 'ready' };
const failed = (reason: string) => ({ status: 'failed', reason });

describe('traductor de Chrome', () => {
  it('pide el traductor del inglés al idioma de destino sin esperar a nada antes', () => {
    const chrome = fakeChrome();
    void chrome.engine.prepare('es', () => undefined);
    // Sin `await`: la petición ya tiene que estar hecha cuando `prepare` devuelve el control.
    expect(chrome.factory.create).toHaveBeenCalledWith(
      expect.objectContaining({ sourceLanguage: 'en', targetLanguage: 'es' }),
    );
    expect(chrome.factory.availability).not.toHaveBeenCalled();
  });

  it('queda listo y traduce con el traductor creado', async () => {
    const { engine, factory, wait } = fakeChrome();
    expect(await engine.prepare('es', () => undefined)).toEqual(READY);
    expect(await engine.translate('Good morning.')).toBe('es:Good morning.');
    expect(factory.create).toHaveBeenCalledOnce();
    expect(wait).not.toHaveBeenCalled();
  });

  it('avisa del progreso de la descarga, entre 0 y 1', async () => {
    const chrome = fakeChrome();
    const seen: number[] = [];
    await chrome.engine.prepare('es', (fraction) => seen.push(fraction));
    const { monitor } = chrome.created[0]!;
    for (const loaded of [0, 0.25, 1, 1.7, -3, Number.NaN, undefined, '0.5']) chrome.progress(monitor, loaded);
    expect(seen).toEqual([0, 0.25, 1, 1, 0]);
  });

  it('sin traductor en el navegador, lo dice sin intentar nada', async () => {
    const result = await createChromeTranslationEngine(undefined).prepare('es', () => undefined);
    expect(result).toEqual(failed('unsupported'));
  });

  describe('cuando Chrome rechaza la petición', () => {
    it('si el paquete acaba estando disponible, lo pide otra vez y queda listo', async () => {
      // Lo visto en Chrome 158 la primera vez: rechazo, y un momento después el paquete ya está.
      const chrome = fakeChrome('downloadable', 'downloadable', 'available');
      chrome.fail(1);
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(READY);
      expect(chrome.factory.create).toHaveBeenCalledTimes(2);
      expect(chrome.wait).toHaveBeenCalledTimes(2);
      expect(chrome.wait).toHaveBeenCalledWith(POLL_MS);
      expect(await chrome.engine.translate('Hello')).toBe('es:Hello');
    });

    it('la segunda petición también avisa del progreso', async () => {
      const chrome = fakeChrome('available');
      chrome.fail(1);
      const seen: number[] = [];
      await chrome.engine.prepare('es', (fraction) => seen.push(fraction));
      chrome.progress(chrome.created[0]!.monitor, 0.5);
      expect(seen).toEqual([0.5]);
    });

    it('mientras Chrome sigue descargando el paquete, espera bastante más', async () => {
      const downloading = Array.from({ length: SETTLE_POLLS * 3 }, () => 'downloading');
      const chrome = fakeChrome(...downloading, 'available');
      chrome.fail(1);
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(READY);
      expect(chrome.wait).toHaveBeenCalledTimes(SETTLE_POLLS * 3);
    });

    it('una descarga que no acaba nunca termina siendo un fallo', async () => {
      const chrome = fakeChrome('downloading');
      chrome.fail();
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('failed'));
      expect(chrome.factory.availability).toHaveBeenCalledTimes(DOWNLOAD_POLLS);
      expect(chrome.factory.create).toHaveBeenCalledOnce();
    });

    it('si el paquete sigue sin estar (sin conexión, por ejemplo), es un fallo a los pocos segundos', async () => {
      const chrome = fakeChrome('downloadable');
      chrome.fail();
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('failed'));
      expect(chrome.factory.availability).toHaveBeenCalledTimes(SETTLE_POLLS);
      expect(chrome.wait).toHaveBeenCalledTimes(SETTLE_POLLS - 1);
      expect(chrome.factory.create).toHaveBeenCalledOnce();
    });

    it('si Chrome da el idioma por imposible, lo dice sin esperar ni insistir', async () => {
      const chrome = fakeChrome('unavailable');
      chrome.fail();
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('unavailable'));
      expect(chrome.wait).not.toHaveBeenCalled();
      expect(chrome.factory.create).toHaveBeenCalledOnce();
    });

    it('si con el paquete disponible la segunda petición también se rechaza, es un fallo', async () => {
      const chrome = fakeChrome('available');
      chrome.fail(2);
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('failed'));
      expect(chrome.factory.create).toHaveBeenCalledTimes(2);
    });

    it('un fallo al preguntar por el idioma cuenta como que el paquete no está', async () => {
      const chrome = fakeChrome();
      chrome.fail();
      vi.mocked(chrome.factory.availability).mockRejectedValue(new Error('roto'));
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('failed'));
    });

    it('un error al pedir el traductor no se escapa: es un rechazo más', async () => {
      const chrome = fakeChrome('downloadable');
      vi.mocked(chrome.factory.create).mockImplementation(() => {
        throw new TypeError('opciones no válidas');
      });
      expect(await chrome.engine.prepare('es', () => undefined)).toEqual(failed('failed'));
    });
  });

  it('no traduce sin haberse preparado', async () => {
    await expect(fakeChrome().engine.translate('Hello')).rejects.toThrow();
  });

  it('al prepararse otra vez libera el traductor anterior y usa el nuevo', async () => {
    const chrome = fakeChrome();
    await chrome.engine.prepare('es', () => undefined);
    await chrome.engine.prepare('fr', () => undefined);
    expect(chrome.created[0]!.translator.destroy).toHaveBeenCalledOnce();
    await chrome.engine.translate('Hello');
    expect(chrome.created[1]!.translator.translate).toHaveBeenCalledWith('Hello');
    expect(chrome.created[0]!.translator.translate).not.toHaveBeenCalled();
  });

  it('una preparación fallida no quita el traductor que ya había', async () => {
    const chrome = fakeChrome('downloadable');
    await chrome.engine.prepare('es', () => undefined);
    chrome.fail();
    expect(await chrome.engine.prepare('fr', () => undefined)).toEqual(failed('failed'));
    expect(chrome.created[0]!.translator.destroy).not.toHaveBeenCalled();
    expect(await chrome.engine.translate('Hello')).toBe('es:Hello');
  });

  it('al liberarlo deja de traducir', async () => {
    const chrome = fakeChrome();
    await chrome.engine.prepare('es', () => undefined);
    chrome.engine.dispose();
    expect(chrome.created[0]!.translator.destroy).toHaveBeenCalledOnce();
    await expect(chrome.engine.translate('Hello')).rejects.toThrow();
  });
});
