import { describe, expect, it } from 'vitest';
import {
  isPreparing,
  offersTranslationRetry,
  translationOff,
  translationStatusText,
  withProgress,
  type TranslationStatus,
} from './status';

const preparing: TranslationStatus = { status: 'preparing' };

describe('estado de la traducción', () => {
  it('enseña la descarga del paquete con su porcentaje', () => {
    const downloading = withProgress(preparing, 0.426);
    expect(downloading).toEqual({ status: 'downloading', percent: 42 });
    expect(translationStatusText(downloading)).toBe('Descargando la traducción: 42 %');
  });

  it('con el paquete ya guardado (avisos de 0 y de 1) no dice que descarga', () => {
    expect(withProgress(preparing, 0)).toBe(preparing);
    expect(withProgress(preparing, 1)).toBe(preparing);
    expect(translationStatusText(preparing)).toBe('Preparando la traducción…');
  });

  it('al terminar la descarga vuelve a «preparando» hasta que el traductor esté creado', () => {
    expect(withProgress({ status: 'downloading', percent: 99 }, 1)).toEqual(preparing);
  });

  it('un aviso que no cambia lo que se ve no cambia el estado', () => {
    const downloading: TranslationStatus = { status: 'downloading', percent: 42 };
    expect(withProgress(downloading, 0.4299)).toBe(downloading);
    expect(withProgress(downloading, 0.43)).toEqual({ status: 'downloading', percent: 43 });
  });

  it('un aviso de progreso fuera de la preparación no cuenta', () => {
    const ready: TranslationStatus = { status: 'ready' };
    const failed: TranslationStatus = { status: 'failed', reason: 'failed' };
    expect(withProgress(ready, 0.5)).toBe(ready);
    expect(withProgress(failed, 0.5)).toBe(failed);
    expect(withProgress(translationOff, 0.5)).toBe(translationOff);
  });

  it('sabe cuándo ya se está preparando', () => {
    expect(isPreparing(preparing)).toBe(true);
    expect(isPreparing({ status: 'downloading', percent: 3 })).toBe(true);
    expect(isPreparing(translationOff)).toBe(false);
    expect(isPreparing({ status: 'ready' })).toBe(false);
    expect(isPreparing({ status: 'failed', reason: 'unavailable' })).toBe(false);
  });

  it('cuando funciona o no se ha pedido, no dice nada', () => {
    expect(translationStatusText(translationOff)).toBeNull();
    expect(translationStatusText({ status: 'ready' })).toBeNull();
  });

  it('cuando no se puede, lo explica y recuerda que el texto original sigue', () => {
    for (const reason of ['unsupported', 'unavailable', 'failed'] as const) {
      expect(translationStatusText({ status: 'failed', reason })).toMatch(/El texto original sigue apareciendo\.$/);
    }
    expect(translationStatusText({ status: 'failed', reason: 'failed' })).toContain('hace falta conexión');
    expect(translationStatusText({ status: 'failed', reason: 'unsupported' })).toContain('no está disponible');
  });

  it('una traducción que se detiene lo dice, y deja claro que el texto original sigue', () => {
    expect(translationStatusText({ status: 'failed', reason: 'stopped' })).toBe(
      'La traducción se ha detenido. El texto original sigue apareciendo.',
    );
  });

  it('ofrece reintentar cuando puede servir: no se pudo preparar o se detuvo', () => {
    expect(offersTranslationRetry({ status: 'failed', reason: 'failed' })).toBe(true);
    expect(offersTranslationRetry({ status: 'failed', reason: 'stopped' })).toBe(true);
  });

  it('no ofrece reintentar si el navegador no tiene traductor, ni cuando no hay ningún fallo', () => {
    expect(offersTranslationRetry({ status: 'failed', reason: 'unsupported' })).toBe(false);
    expect(offersTranslationRetry({ status: 'failed', reason: 'unavailable' })).toBe(false);
    for (const status of [translationOff, { status: 'preparing' }, { status: 'ready' }] as TranslationStatus[]) {
      expect(offersTranslationRetry(status)).toBe(false);
    }
    expect(offersTranslationRetry({ status: 'downloading', percent: 10 })).toBe(false);
  });
});
