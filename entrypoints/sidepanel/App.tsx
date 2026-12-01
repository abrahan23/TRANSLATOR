import { Fragment, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { holdCaptureLock, watchCapture, type CaptureWatch } from '@/src/audio/capture-lock';
import { startTabCapture } from '@/src/audio/tab-capture';
import { createWordLog } from '@/src/dev/word-log';
import { createMoonshineEngine } from '@/src/engine/moonshine/adapter';
import type { ModelSize, TranscriptionEngine } from '@/src/engine/types';
import { loadWarmUp } from '@/src/engine/warm-up';
import { createSharedModelStore } from '@/src/model/shared';
import { whyCaptureEnded } from '@/src/panel/capture-text';
import { createDelayMonitor, delayText, noDelay, overloadText } from '@/src/panel/delay';
import { createDiagnosticLog } from '@/src/panel/diagnostic-log';
import {
  canClear,
  initialPanel,
  mainButton,
  noticeText,
  offersRedownload,
  reducePanel,
  statusText,
  type PanelAction,
} from '@/src/panel/panel-state';
import { createStartSequence } from '@/src/panel/start-sequence';
import { targetTabText, trackTargetTab, type TargetTab, type TargetTabTracker } from '@/src/panel/target-tab';
import { hasText } from '@/src/panel/transcript';
import { readModelSize } from '@/src/settings/model-size';
import { createChromeTranslationEngine } from '@/src/translation/chrome/adapter';
import { finalLines, lineKey } from '@/src/translation/lines';
import { createTranslationQueue } from '@/src/translation/queue';
import { isPreparing, translationOff, translationStatusText, withProgress } from '@/src/translation/status';
import { DEFAULT_TARGET_LANGUAGE } from '@/src/translation/types';

// La descarga es la misma que usa la página de ajustes (design.md, D4): si una página ya está
// descargando un tamaño, la otra se suma a esa descarga en vez de empezar otra.
const store = createSharedModelStore();

const MAIN_BUTTON_LABELS: Record<PanelAction, string> = {
  start: 'Iniciar',
  retry: 'Reintentar',
  'cancel-download': 'Cancelar',
  stop: 'Detener',
};

// Los ficheros de Moonshine van dentro de la extensión, en su carpeta `moonshine/`.
const MOONSHINE_URL = new URL('/moonshine/', location.href).href;
// La frase de calentamiento también: el motor la transcribe al cargarse y descarta su texto.
const WARM_UP_URL = new URL('/warm-up.wav', location.href).href;
/** A menos de esta distancia del final, la vista sigue al texto nuevo. */
const FOLLOW_MARGIN_PX = 40;

/** El usuario está al final del texto, o tan cerca que se le sigue llevando al texto nuevo. */
function atEnd(box: HTMLElement): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight < FOLLOW_MARGIN_PX;
}

// Registro de diagnóstico (design.md, D13): lo único que escribe en la consola. Anota qué pasa entre
// «Iniciar» y el fin con tipos de evento, recuentos y duraciones; del texto solo cuenta cuánto llega.
const diagnostics = createDiagnosticLog();

// El traductor (design.md de `traduccion-en-vivo`, D1): el de Chrome, que traduce en este ordenador.
const translator = createChromeTranslationEngine();

// Medición de comprobación (design.md, D11): solo existe en la versión de desarrollo. Una medición
// automática la lee de `translatorWordLog`; a mano se copia con el botón «Copiar medición».
const wordLog = import.meta.env.MODE === 'development' ? createWordLog() : null;
if (wordLog) Object.assign(globalThis, { translatorWordLog: wordLog });

/** Intervalo de actualización del motor que se quiere probar en una medición, si se ha fijado alguno. */
function testUpdateInterval(): number | undefined {
  const seconds = Number(localStorage.getItem('translator.updateIntervalSec'));
  return seconds > 0 ? seconds : undefined;
}

export default function App() {
  const [targetTab, setTargetTab] = useState<TargetTab | null>(null);
  // Por dónde va lo que empezó «Iniciar» y el texto a la vista (design.md, D10).
  const [state, dispatch] = useReducer(reducePanel, initialPanel);
  /** Hay una captura en alguna ventana: la de este panel o la de otro. */
  const [captureActive, setCaptureActive] = useState(false);
  const targetTracker = useRef<TargetTabTracker | null>(null);
  const captureWatch = useRef<CaptureWatch | null>(null);
  const textBox = useRef<HTMLElement>(null);
  // La vista sigue al texto nuevo mientras el usuario no haya subido a releer. `followText` es lo que
  // vale en cada momento; `following` es su copia para pintar el control de volver al final.
  const followText = useRef(true);
  const [following, setFollowing] = useState(true);
  // El retardo de la captura (design.md, D11): lo que enseña el diagnóstico y lo que dispara el aviso de
  // que el ordenador no da abasto. Necesita el motor de la captura y el tamaño con que transcribe.
  const [delay, setDelay] = useState(noDelay);
  const engine = useRef<TranscriptionEngine | null>(null);
  const captureSize = useRef<ModelSize>('tiny');
  const [delayMonitor] = useState(() =>
    createDelayMonitor(setDelay, {
      now: () => performance.now(),
      pendingSeconds: () => engine.current?.pendingSeconds() ?? 0,
    }),
  );
  // Lo que pasa entre «Iniciar» y el fin (design.md, D5): descarga si falta, motor y captura.
  const [sequence] = useState(() =>
    createStartSequence({
      dispatch(event) {
        // Con cada captura nueva, la vista vuelve al final y sigue otra vez al texto.
        if (event.type === 'capture-started') goToLatest();
        if (event.type === 'text') delayMonitor.text([...event.final, ...event.provisional]);
        if (event.type === 'stop' || event.type === 'ended') delayMonitor.end();
        diagnostics.observe(event);
        dispatch(event);
      },
      chosenSize: async () => (captureSize.current = await readModelSize()),
      models: store,
      createEngine: () =>
        (engine.current = createMoonshineEngine({
          baseUrl: MOONSHINE_URL,
          warmUp: () => loadWarmUp(WARM_UP_URL),
          updateIntervalSec: wordLog ? testUpdateInterval() : undefined,
        })),
      holdCaptureLock: () => holdCaptureLock(),
      startTabCapture(tabId, handlers) {
        // Las cuentas del retardo empiezan de cero con cada captura, y ven llegar cada bloque de audio.
        delayMonitor.reset();
        return startTabCapture(tabId, {
          ...handlers,
          onSamples(samples) {
            delayMonitor.audio(samples.length);
            handlers.onSamples(samples);
          },
        });
      },
      whyCaptureEnded: (tabId) => whyCaptureEnded(tabId),
      holdTarget: () => targetTracker.current?.hold(),
      releaseTarget: () => targetTracker.current?.release(),
      async refreshCaptureActive() {
        // Si ahora no se puede saber, lo dirá la siguiente comprobación.
        await captureWatch.current?.checkNow().catch(() => undefined);
      },
    }),
  );

  useEffect(() => {
    // Desde «Iniciar» hasta que termina la captura, la pestaña mostrada no cambia (design.md, D7).
    const tracker = trackTargetTab((tab) => {
      setTargetTab(tab);
      dispatch({ type: 'target-changed' });
    });
    targetTracker.current = tracker;
    return () => tracker.stop();
  }, []);

  useEffect(() => {
    // Captura única (design.md, D13): mientras otra ventana captura, aquí no se ofrece «Iniciar».
    const watch = watchCapture(setCaptureActive);
    captureWatch.current = watch;
    return () => watch.stop();
  }, []);

  useEffect(() => {
    const onPageHide = () => void sequence.stop();
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [sequence]);

  useEffect(() => {
    wordLog?.observe(state.transcript, Date.now());
  }, [state.transcript]);

  // La traducción (design.md de `traduccion-en-vivo`, D4 a D6) va aparte de la captura: su estado, la
  // cola que decide qué se traduce y la traducción de cada línea, por el nombre de la línea.
  const [translation, setTranslation] = useState(translationOff);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translationQueue] = useState(() =>
    createTranslationQueue({
      onTranslated: (key, text) => setTranslations((all) => ({ ...all, [key]: text })),
      onCleared: () => setTranslations({}),
    }),
  );

  useEffect(() => {
    // Cada línea que se cierra entra en la cola; si el traductor aún no está listo, espera en ella.
    translationQueue.setFinalLines(finalLines(state.transcript));
  }, [translationQueue, state.transcript]);

  /** Prepara el traductor. Tiene que ser lo primero que haga el clic (D2). */
  function prepareTranslation() {
    // Una preparación en marcha o ya terminada vale para esta captura.
    if (isPreparing(translation) || translation.status === 'ready') return;
    setTranslation({ status: 'preparing' });
    void translator
      .prepare(DEFAULT_TARGET_LANGUAGE, (fraction) => setTranslation((current) => withProgress(current, fraction)))
      .then((result) => {
        if (result.status === 'ready') translationQueue.setTranslator((text) => translator.translate(text));
        setTranslation(result);
      });
  }

  // Cada vez que el panel se repinta: llega texto, o un aviso de la cabecera aparece o desaparece y
  // cambia el alto de la zona del texto. Si la vista seguía al texto, sigue al final.
  useLayoutEffect(() => {
    const box = textBox.current;
    if (!box) return;
    if (followText.current) box.scrollTop = box.scrollHeight;
    // Si el texto se acorta (con «Limpiar», por ejemplo) y ya no queda nada por debajo, no hay a dónde volver.
    else if (atEnd(box)) follow(true);
  });

  useEffect(() => {
    const box = textBox.current;
    if (!box) return;
    // Lo mismo cuando es el usuario quien cambia el tamaño del panel.
    const observer = new ResizeObserver(() => {
      if (followText.current) box.scrollTop = box.scrollHeight;
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  function follow(value: boolean) {
    followText.current = value;
    setFollowing(value);
  }

  function onScroll() {
    const box = textBox.current;
    if (box) follow(atEnd(box));
  }

  function goToLatest() {
    const box = textBox.current;
    if (box) box.scrollTop = box.scrollHeight;
    follow(true);
  }

  const { transcript } = state;
  const { status } = state.phase;
  const otherCapture = captureActive && status === 'ready';
  const notice = noticeText(state);
  const button = mainButton(state);
  /** Para empezar hace falta una pestaña y que no haya otra captura (design.md, D13). */
  const canStart = targetTab !== null && !otherCapture;
  const starts = button.action === 'start' || button.action === 'retry';

  function onMainButton() {
    if (button.action === 'stop') void sequence.stop();
    else if (button.action === 'cancel-download') sequence.cancelDownload();
    else if (targetTab) {
      prepareTranslation();
      void sequence.start(targetTab);
    }
  }

  const translationText = translationStatusText(translation);

  return (
    <main className="panel">
      <header className="panel-header">
        <div className="title-row">
          <h1>TRANSLATOR</h1>
          <button type="button" className="settings-link" onClick={() => void browser.runtime.openOptionsPage()}>
            Ajustes
          </button>
        </div>
        <p className="target">{targetTabText(targetTab)}</p>
        <div className="controls">
          <button type="button" onClick={onMainButton} disabled={!button.enabled || (starts && !canStart)}>
            {MAIN_BUTTON_LABELS[button.action]}
          </button>
          <span className="status" aria-live="polite">
            {statusText(state)}
          </span>
          <button
            type="button"
            className="clear"
            onClick={() => dispatch({ type: 'clear' })}
            disabled={!canClear(state)}
          >
            Limpiar
          </button>
        </div>
        {status === 'transcribing' && (
          <p className="capturing">
            Se está capturando el audio de esta pestaña.{' '}
            <span className="capturing-where">Se transcribe en este ordenador y no se envía a ningún sitio.</span>
          </p>
        )}
        {status === 'transcribing' && delay.overloaded && (
          <p className="overload" role="status">
            {overloadText(captureSize.current)}
          </p>
        )}
        {otherCapture && (
          <p className="other-capture" role="status">
            Ya hay una transcripción en marcha en otra ventana. Para empezar aquí, detenla primero.
          </p>
        )}
        {translationText && (
          <p className="translation-status" role="status">
            {translationText}
          </p>
        )}
        <p className="notice">Solo se transcriben llamadas en inglés.</p>
        {wordLog && (
          <p>
            <button type="button" onClick={() => void navigator.clipboard.writeText(JSON.stringify(wordLog.data()))}>
              Copiar medición
            </button>
          </p>
        )}
        {notice && (
          <p className="error" role="alert">
            {notice}
          </p>
        )}
        {offersRedownload(state) && (
          <p>
            <button
              type="button"
              className="redownload"
              onClick={() => targetTab && void sequence.redownload(targetTab)}
              disabled={!canStart}
            >
              Volver a descargar
            </button>
          </p>
        )}
        <details className="diagnostics">
          <summary>Diagnóstico</summary>
          <p className="delay">{delayText(delay)}</p>
          <p className="delay-note">
            Es una estimación: cuenta lo que tarda el motor. El retardo real de cada palabra es mayor.
          </p>
        </details>
      </header>
      <div className="transcript-area">
        <section className="transcript" ref={textBox} onScroll={onScroll}>
          {!hasText(transcript) && <p className="placeholder">Aquí aparecerá el texto de la llamada.</p>}
          {transcript.captures.map((capture, index) => (
            <div className="capture" key={index}>
              {capture.map((fragment) => {
                const translated = translations[lineKey(index, fragment.id)];
                return (
                  <Fragment key={fragment.id}>
                    <p className={translated === undefined ? undefined : 'translated'}>{fragment.text}</p>
                    {translated !== undefined && (
                      <p className="translation" lang={DEFAULT_TARGET_LANGUAGE}>
                        {translated}
                      </p>
                    )}
                  </Fragment>
                );
              })}
            </div>
          ))}
          {transcript.provisional.map((fragment) => (
            <p className="provisional" key={fragment.id}>
              {fragment.text}
            </p>
          ))}
        </section>
        {!following && (
          <button type="button" className="to-latest" onClick={goToLatest}>
            Ir al texto más reciente
          </button>
        )}
      </div>
    </main>
  );
}
