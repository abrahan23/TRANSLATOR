import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { TranslationStatus } from '@/src/translation/status';
import type { TargetChoice } from '@/src/translation/types';
import {
  readinessRow,
  readTargetLanguage,
  saveTargetLanguage,
  TARGET_CHOICES,
  TARGET_LANGUAGE_KEY,
  TARGET_NAMES,
  watchTargetLanguage,
} from './target-language';

beforeEach(() => {
  fakeBrowser.reset();
});

describe('idioma de destino elegido', () => {
  it('sin haber elegido ninguno, es español', async () => {
    expect(await readTargetLanguage()).toBe('es');
  });

  it('ofrece español, francés, alemán, italiano, portugués y no traducir, con su nombre', () => {
    expect(TARGET_CHOICES.map((choice) => TARGET_NAMES[choice])).toEqual([
      'Español',
      'Francés',
      'Alemán',
      'Italiano',
      'Portugués',
      'Sin traducción',
    ]);
  });

  it.each(TARGET_CHOICES)('guardado %s, es el que se lee después', async (choice) => {
    await saveTargetLanguage(choice);
    expect(await readTargetLanguage()).toBe(choice);
  });

  it('se guarda en storage.local y nada en storage.sync ni en el de sesión', async () => {
    const syncSet = vi.spyOn(fakeBrowser.storage.sync, 'set');
    const sessionSet = vi.spyOn(fakeBrowser.storage.session, 'set');
    await saveTargetLanguage('fr');
    expect(await fakeBrowser.storage.local.get()).toEqual({ [TARGET_LANGUAGE_KEY]: 'fr' });
    expect(syncSet).not.toHaveBeenCalled();
    expect(sessionSet).not.toHaveBeenCalled();
  });

  it('guardar no toca lo demás que haya en storage.local', async () => {
    await fakeBrowser.storage.local.set({ modelSize: 'small' });
    await saveTargetLanguage('de');
    expect(await fakeBrowser.storage.local.get()).toEqual({ modelSize: 'small', [TARGET_LANGUAGE_KEY]: 'de' });
  });

  it.each([['en'], ['ES'], ['japonés'], [''], [2], [true], [null], [{ lang: 'fr' }], [['fr']]])(
    'un valor guardado que no es una opción (%j) cuenta como español',
    async (stored) => {
      await fakeBrowser.storage.local.set({ [TARGET_LANGUAGE_KEY]: stored });
      expect(await readTargetLanguage()).toBe('es');
    },
  );

  it('avisa cuando cambia, y deja de avisar cuando se le dice', async () => {
    const seen: TargetChoice[] = [];
    const stop = watchTargetLanguage((choice) => seen.push(choice));
    await saveTargetLanguage('it');
    await saveTargetLanguage('off');
    await fakeBrowser.storage.local.set({ modelSize: 'small' });
    expect(seen).toEqual(['it', 'off']);
    stop();
    await saveTargetLanguage('pt');
    expect(seen).toEqual(['it', 'off']);
  });

  it('un cambio en storage.sync no cuenta', async () => {
    const seen: TargetChoice[] = [];
    watchTargetLanguage((choice) => seen.push(choice));
    await fakeBrowser.storage.sync.set({ [TARGET_LANGUAGE_KEY]: 'fr' });
    expect(seen).toEqual([]);
  });
});

describe('lo que los ajustes dicen del traductor', () => {
  const off: TranslationStatus = { status: 'off' };

  it('con «Sin traducción», o sin saber todavía lo elegido, nada', () => {
    expect(readinessRow('off', 'ready', off)).toEqual({ text: null, canPrepare: false });
    expect(readinessRow(null, 'missing', off)).toEqual({ text: null, canPrepare: false });
    expect(readinessRow('off', null, { status: 'ready' })).toEqual({ text: null, canPrepare: false });
  });

  it('mientras el navegador no ha contestado, nada', () => {
    expect(readinessRow('es', null, off)).toEqual({ text: null, canPrepare: false });
  });

  it('si el navegador lo tiene listo, «Preparado», sin botón', () => {
    expect(readinessRow('es', 'ready', off)).toEqual({ text: 'Preparado', canPrepare: false });
  });

  it('si falta, «Sin preparar» y «Preparar ahora»', () => {
    expect(readinessRow('fr', 'missing', off)).toEqual({ text: 'Sin preparar', canPrepare: true });
  });

  it('mientras se prepara enseña el progreso y no ofrece prepararlo otra vez', () => {
    const preparing = readinessRow('fr', 'missing', { status: 'preparing' });
    expect(preparing).toEqual({ text: 'Preparando…', canPrepare: false });
    expect(readinessRow('fr', 'missing', { status: 'downloading', percent: 37 })).toEqual({
      text: 'Descargando: 37 %',
      canPrepare: false,
    });
  });

  it('al terminar pasa a «Preparado», aunque el navegador hubiera dicho antes que faltaba', () => {
    expect(readinessRow('fr', 'missing', { status: 'ready' })).toEqual({ text: 'Preparado', canPrepare: false });
  });

  it('si no se ha podido, lo dice y deja intentarlo otra vez', () => {
    const row = readinessRow('fr', 'missing', { status: 'failed', reason: 'failed' });
    expect(row.text).toBe('No se ha podido preparar. Hace falta conexión para descargar el paquete del idioma.');
    expect(row.canPrepare).toBe(true);
  });

  it.each([
    ['unavailable', off],
    ['unsupported', off],
    ['missing', { status: 'failed', reason: 'unavailable' }],
    ['missing', { status: 'failed', reason: 'unsupported' }],
  ] as const)('si el navegador no puede con ese idioma (%s), lo dice y no ofrece prepararlo', (readiness, status) => {
    expect(readinessRow('de', readiness, status)).toEqual({
      text: 'La traducción a este idioma no está disponible en este Chrome.',
      canPrepare: false,
    });
  });
});
