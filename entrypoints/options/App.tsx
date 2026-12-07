import { useEffect, useReducer, useRef, useState } from 'react';
import { watchCapture, type CaptureWatch } from '@/src/audio/capture-lock';
import type { ModelSize } from '@/src/engine/types';
import type { ContextStatus, ContextReadiness } from '@/src/context/types';
import { MODEL_SIZES } from '@/src/model/catalog';
import { createSharedModelStore } from '@/src/model/shared';
import { readModelSize, saveModelSize, watchModelSize } from '@/src/settings/model-size';
import {
  initialSettings,
  megabyteSteps,
  reduceSettings,
  selectorDisabled,
  sizeRows,
  slowerWarning,
  type SizeAction,
} from '@/src/settings/settings-state';
import {
  contextReadinessRow,
  readContextEnabled,
  saveContextEnabled,
  watchContextEnabled,
} from '@/src/settings/context';
import {
  readinessRow,
  readTargetLanguage,
  saveTargetLanguage,
  TARGET_CHOICES,
  TARGET_NAMES,
  watchTargetLanguage,
} from '@/src/settings/target-language';
import { createChromeTranslationEngine } from '@/src/translation/chrome/adapter';
import { createTranslationController } from '@/src/translation/controller';
import { createChromeContextEngine } from '@/src/context/chrome/adapter';
import { createContextController } from '@/src/context/controller';
import { translationOff } from '@/src/translation/status';
import type { Readiness, TargetChoice } from '@/src/translation/types';
import { CONTEXT_PREPARE_STALL_MS, CONTEXT_GENERATE_TIMEOUT_MS } from '@/src/context/controller';

// La descarga es la misma que usa el panel (design.md, D4): si una página ya está descargando un
// tamaño, la otra se suma a esa descarga en vez de empezar otra.
const store = createSharedModelStore();

// El traductor que prepara «Preparar ahora» (design.md de `traduccion-en-vivo`, D7). Aquí no traduce nada.
const translator = createChromeTranslationEngine();

const ACTION_LABELS: Record<SizeAction, string> = {
  download: 'Descargar ahora',
  cancel: 'Cancelar',
  retry: 'Reintentar',
};

export default function App() {
  const [state, dispatch] = useReducer(reduceSettings, initialSettings);
  /** Cómo cancelar cada descarga pedida desde esta página. */
  const cancels = useRef(new Map<ModelSize, AbortController>());
  const capture = useRef<CaptureWatch | null>(null);
  /** El idioma de destino elegido. `null`: todavía no se ha leído. */
  const [language, setLanguage] = useState<TargetChoice | null>(null);
  /** Lo que dice el navegador del traductor a ese idioma, sin preparar nada. */
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  /** Por dónde va un «Preparar ahora» pedido desde aquí. */
  const [preparation, setPreparation] = useState(translationOff);
  const [preparer] = useState(() =>
    createTranslationController({
      engine: translator,
      queue: { setTranslator: () => undefined },
      onStatus: setPreparation,
    }),
  );

  // Contexto técnico (design.md de `contexto-tecnico`, D6)
  const [contextEnabled, setContextEnabled] = useState<boolean | null>(null);
  const [contextReadiness, setContextReadiness] = useState<import('@/src/context/types').ContextReadiness | null>(null);
  const [contextPreparation, setContextPreparation] = useState<import('@/src/context/types').ContextStatus>({ status: 'off' });
  const [contextController] = useState(() => {
    const engine = createChromeContextEngine();
    return createContextController({
      engine,
      onStatus: setContextPreparation,
      onEvent: () => {},
      prepareStallMs: CONTEXT_PREPARE_STALL_MS,
      generateTimeoutMs: CONTEXT_GENERATE_TIMEOUT_MS,
    });
  });

  useEffect(() => {
    void readTargetLanguage().then((choice) => setLanguage((current) => current ?? choice));
    return watchTargetLanguage(setLanguage);
  }, []);

  useEffect(() => {
    void readContextEnabled().then((enabled) => setContextEnabled((current) => current ?? enabled));
    return watchContextEnabled(setContextEnabled);
  }, []);

  useEffect(() => {
    if (contextEnabled === null || !contextEnabled) return;
    let current = true;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void (globalThis as { LanguageModel?: any }).LanguageModel?.availability?.({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      }).then((answer: string) => current && setContextReadiness(answer as any)).catch(() => current && setContextReadiness(null));
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [contextEnabled, contextController]);

  useEffect(() => {
    // Con cada idioma se empieza de cero: lo preparado para el anterior no cuenta.
    preparer.disable();
    setReadiness(null);
    if (language === null || language === 'off') return;
    let current = true;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void translator.check(language).then((answer) => current && setReadiness(answer));
    };
    check();
    // El panel puede haberlo preparado mientras tanto: se vuelve a mirar al volver a esta pestaña.
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [language, preparer]);

  async function chooseLanguage(choice: TargetChoice) {
    // Como con el tamaño: una captura puede haber empezado sin que esta página lo haya visto aún.
    if (await capture.current?.checkNow()) return;
    await saveTargetLanguage(choice);
    setLanguage(choice);
  }

  useEffect(() => {
    // Lo que se muestra como descargado es lo que hay de verdad en la caché del modelo.
    const refresh = (size: ModelSize) =>
      void store.isDownloaded(size).then((downloaded) => dispatch({ type: 'stored', size, downloaded }));
    void readModelSize().then((size) => dispatch({ type: 'chosen', size }));
    MODEL_SIZES.forEach(refresh);
    const watch = watchCapture((active) => dispatch({ type: 'capture', active }));
    capture.current = watch;
    // Lo guardado puede cambiar sin que nadie avise (por ejemplo, si se borran los datos del navegador):
    // se vuelve a mirar cada vez que esta pestaña pasa a verse o recibe el foco.
    const recheck = () => {
      if (document.visibilityState === 'visible') MODEL_SIZES.forEach(refresh);
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    const stops = [
      watchModelSize((size) => dispatch({ type: 'chosen', size })),
      store.onChange(refresh),
      watch.stop,
      () => document.removeEventListener('visibilitychange', recheck),
      () => window.removeEventListener('focus', recheck),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  async function choose(size: ModelSize) {
    // Una captura puede haber empezado hace menos de un segundo, sin que esta página lo haya visto aún.
    if (await capture.current?.checkNow()) return;
    await saveModelSize(size);
    dispatch({ type: 'chosen', size });
  }

  async function download(size: ModelSize) {
    if (cancels.current.has(size)) return;
    const cancel = new AbortController();
    cancels.current.set(size, cancel);
    dispatch({ type: 'download-started', size });
    const result = await store.download(size, {
      signal: cancel.signal,
      onProgress: megabyteSteps((megabytes) => dispatch({ type: 'download-progress', size, megabytes })),
    });
    cancels.current.delete(size);
    dispatch({ type: 'download-ended', size, result });
  }

  function act(size: ModelSize, action: SizeAction) {
    if (action === 'cancel') cancels.current.get(size)?.abort();
    else void download(size);
  }

  const warning = slowerWarning(state);
  const translatorRow = readinessRow(language, readiness, preparation);
  const contextRow = contextReadinessRow(contextEnabled, contextReadiness, contextPreparation, state.capturing);

  return (
    <main className="settings">
      <h1>Ajustes de TRANSLATOR</h1>
      <section>
        <h2>Modelo de voz</h2>
        <p className="hint">
          Convierte en texto lo que se oye en la llamada. Se descarga una sola vez y queda guardado en este ordenador.
        </p>
        {state.capturing && (
          <p className="capturing" role="status">
            Hay una transcripción en marcha. Para cambiar el tamaño del modelo, detenla primero.
          </p>
        )}
        <ul className="sizes">
          {sizeRows(state).map((row) => {
            const { action } = row;
            return (
              <li key={row.size}>
                <div className="size">
                  <label>
                    <input
                      type="radio"
                      name="model-size"
                      value={row.size}
                      checked={row.chosen}
                      disabled={selectorDisabled(state)}
                      onChange={() => void choose(row.size)}
                    />
                    <span className="name">{row.name}</span>
                    <span className="weight">{row.megabytes} MB</span>
                  </label>
                  <span className="status">{row.status}</span>
                  {action && (
                    <button type="button" onClick={() => act(row.size, action)}>
                      {ACTION_LABELS[action]}
                    </button>
                  )}
                </div>
                {row.failure && (
                  <p className="error" role="alert">
                    {row.failure}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {warning && (
          <p className="warning" role="status">
            {warning}
          </p>
        )}
      </section>
      <section>
        <h2>Traducción</h2>
        <p className="hint">
          Idioma al que se traduce lo que se dice en la llamada. Se traduce en este ordenador; la primera vez que
          se usa un idioma, Chrome descarga su paquete.
        </p>
        {state.capturing && (
          <p className="capturing" role="status">
            Hay una transcripción en marcha. Para cambiar el idioma, detenla primero.
          </p>
        )}
        <ul className="languages">
          {TARGET_CHOICES.map((choice) => (
            <li key={choice}>
              <div className="size">
                <label>
                  <input
                    type="radio"
                    name="target-language"
                    value={choice}
                    checked={language === choice}
                    disabled={state.capturing || language === null}
                    onChange={() => void chooseLanguage(choice)}
                  />
                  <span className="name">{TARGET_NAMES[choice]}</span>
                </label>
                {language === choice && translatorRow.text && <span className="status">{translatorRow.text}</span>}
                {language === choice && choice !== 'off' && translatorRow.canPrepare && (
                  <button type="button" onClick={() => preparer.prepare(choice)}>
                    Preparar ahora
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Contexto técnico</h2>
        <p className="hint">
          Cuando se detecta una pregunta técnica en la llamada, genera una explicación y puntos para responder,
          usando el modelo de texto integrado de Chrome (Gemini Nano). El modelo se descarga una sola vez y
          queda guardado en este ordenador. Requiere Chrome 138+, 22 GB libres en el perfil y 16 GB de RAM o
          GPU con 4 GB+.
        </p>
        {state.capturing && (
          <p className="capturing" role="status">
            Hay una transcripción en marcha. Para activar o desactivar el contexto, detenla primero.
          </p>
        )}
        <ul className="languages">
          <li>
            <div className="size">
              <label>
                <input
                  type="checkbox"
                  checked={contextEnabled === true}
                  disabled={state.capturing || contextEnabled === null}
                  onChange={() => void (contextEnabled !== null && saveContextEnabled(!contextEnabled))}
                />
                <span className="name">Activar contexto técnico</span>
              </label>
              {contextEnabled !== null && contextRow.text && <span className="status">{contextRow.text}</span>}
              {contextEnabled === true && contextRow.canDisable && contextPreparation.status === 'failed' && (
                <button type="button" onClick={() => contextController.prepare()}>
                  Reintentar el contexto
                </button>
              )}
            </div>
          </li>
        </ul>
      </section>
    </main>
  );
}
