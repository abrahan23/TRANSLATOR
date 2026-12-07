import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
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
import { readTargetLanguage, watchTargetLanguage } from '@/src/settings/target-language';
import { readContextEnabled, watchContextEnabled } from '@/src/settings/context';
import { createChromeTranslationEngine } from '@/src/translation/chrome/adapter';
import { createTranslationController } from '@/src/translation/controller';
import {
  finalLines,
  lineKey,
  openLines,
  withoutProvisional,
  type ShownTranslation,
} from '@/src/translation/lines';
import { createTranslationQueue } from '@/src/translation/queue';
import { offersTranslationRetry, translationOff, translationStatusText } from '@/src/translation/status';
import { DEFAULT_TARGET_LANGUAGE, type TargetChoice, type TargetLanguage } from '@/src/translation/types';
import { createChromeContextEngine } from '@/src/context/chrome/adapter';
import { createContextController } from '@/src/context/controller';
import { createContextQueue } from '@/src/context/queue';
import type { ContextStatus, ContextPrompt } from '@/src/context/types';
import { CONTEXT_PREPARE_STALL_MS, CONTEXT_GENERATE_TIMEOUT_MS } from '@/src/context/controller';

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

/** Una línea del texto original y, debajo, la traducción que haya de ella. */
function Line(props: { text: string; open: boolean; translation: ShownTranslation | undefined }) {
  const { text, open, translation } = props;
  const classes = [open && 'provisional', translation && 'translated'].filter(Boolean).join(' ');
  return (
    <>
      <p className={classes || undefined}>{text}</p>
      {translation && (
        <p className={translation.provisional ? 'translation draft' : 'translation'} lang={translation.lang}>
          {translation.text}
        </p>
      )}
    </>
  );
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
  const [translations, setTranslations] = useState<Record<string, ShownTranslation>>({});
  /** Lo elegido en los ajustes (D7), al día para tenerlo a mano en el clic. `null`: todavía no se ha leído. */
  const targetChoice = useRef<TargetChoice | null>(null);
  /** El idioma del traductor pedido: en el que están las traducciones que van llegando. */
  const translatingTo = useRef<TargetLanguage>(DEFAULT_TARGET_LANGUAGE);
  const [{ translationQueue, translationControl }] = useState(() => {
    const queue = createTranslationQueue({
      onTranslated(key, text) {
        const lang = translatingTo.current;
        diagnostics.translation({ type: 'line' });
        wordLog?.translated(key);
        setTranslations((all) => ({ ...all, [key]: { text, provisional: false, lang } }));
      },
      onProvisional(key, text) {
        const lang = translatingTo.current;
        wordLog?.translated(key);
        setTranslations((all) => ({ ...all, [key]: { text, provisional: true, lang } }));
      },
      onCleared: () => setTranslations({}),
      // El traductor no contesta: el panel lo avisa y ofrece reintentarlo. La captura sigue.
      onFailed() {
        setTranslations(withoutProvisional);
        control.stopped();
      },
    });
    const control = createTranslationController({
      engine: translator,
      queue,
      onStatus: setTranslation,
      onEvent: (event) => diagnostics.translation(event),
    });
    return { translationQueue: queue, translationControl: control };
  });

  // Contexto técnico (design.md de `contexto-tecnico`, D3, D5, D6, D7)
  const [contextEnabled, setContextEnabled] = useState<boolean | null>(null);
  const [contextStatus, setContextStatus] = useState<ContextStatus>({ status: 'off' });
  const [contextCard, setContextCard] = useState<{
    question: string;
    answer: string;
    translation: string;
    translating: boolean;
    closed: boolean;
  } | null>(null);
  const [contextQueue] = useState(() => createContextQueue());
  const [contextController] = useState(() => {
    const engine = createChromeContextEngine();
    return createContextController({
      engine,
      onStatus: setContextStatus,
      onEvent: (event) => diagnostics.context?.(event),
      prepareStallMs: CONTEXT_PREPARE_STALL_MS,
      generateTimeoutMs: CONTEXT_GENERATE_TIMEOUT_MS,
    });
  });

  useEffect(() => {
    void readContextEnabled().then((enabled) => setContextEnabled((current) => current ?? enabled));
    return watchContextEnabled(setContextEnabled);
  }, []);

  useEffect(() => {
    if (!contextEnabled || contextStatus.status !== 'ready') return;
    // Preparar el modelo de contexto al iniciar la captura
    contextController.prepare();
  }, [contextEnabled, contextStatus.status]);

  /**
   * Procesa una pregunta técnica y genera la respuesta.
   */
  async function processContextQuestion(prompt: ContextPrompt) {
    if (contextStatus.status !== 'ready') return;
    const generator = contextController.generate(prompt);
    if (!generator) {
      contextQueue.stopGenerating();
      return;
    }
    contextQueue.startGenerating();
    setContextCard({ question: prompt.question, answer: '', translation: '', translating: true, closed: false });

    try {
      for await (const chunk of generator) {
        setContextCard((prev) => prev ? { ...prev, answer: prev.answer + chunk } : null);
      }
      setContextCard((prev) => prev ? { ...prev, translating: false } : null);
    } catch {
      // Error silencioso: el controlador ya maneja el estado de fallo
    } finally {
      contextQueue.stopGenerating();
    }
  }

  // Traducir la respuesta del contexto usando el traductor existente (D4)
  useEffect(() => {
    if (!contextCard || contextCard.translating || !contextCard.answer || !targetChoice.current || targetChoice.current === 'off') return;

    const key = `context-${contextCard.question.slice(0, 50)}`;
    translationQueue.setFinalLines([{ key, text: contextCard.answer }]);

    // Esperar a que se traduzca
    const checkTranslation = setInterval(() => {
      const translated = translations[key];
      if (translated && !translated.provisional) {
        setContextCard((prev) => prev ? { ...prev, translation: translated.text } : null);
        clearInterval(checkTranslation);
      }
    }, 50);

    return () => clearInterval(checkTranslation);
  }, [contextCard, targetChoice.current, translationQueue, translations]);

  useEffect(() => {
    // La medición anota cuándo queda pintada cada traducción (D8).
    wordLog?.translationsShown(Date.now());
  }, [translations]);

  useEffect(() => {
    // Cada línea que se cierra entra en la cola; si el traductor aún no está listo, espera en ella. De
    // las que siguen abiertas, la cola solo se queda con lo último que llevan dicho.
    translationQueue.setFinalLines(finalLines(state.transcript));
    translationQueue.setOpenLines(openLines(state.transcript));
  }, [translationQueue, state.transcript]);

  // Contexto técnico: detectar preguntas en líneas cerradas y procesarlas (D2, D3)
  useEffect(() => {
    if (!contextEnabled || !contextQueue || contextStatus.status !== 'ready') return;
    const closedLines = finalLines(state.transcript);
    // Obtener líneas previas (3 últimas de capturas anteriores + fragmentos de la captura actual cerrados)
    const allLines: string[] = closedLines.flatMap((l) => l.text);
    for (const line of closedLines) {
      if (contextQueue.isGenerating()) break;
      if (contextQueue.hasWaiting()) {
        const question = contextQueue.takeNext();
        if (question) {
          processContextQuestion(question.prompt);
        }
        break;
      }
      contextQueue.addClosedLine(line.text, Date.now(), allLines.slice(-3));
    }
  }, [contextEnabled, contextQueue, contextStatus.status, state.transcript]);

  useEffect(() => {
    void readTargetLanguage().then((choice) => (targetChoice.current ??= choice));
    return watchTargetLanguage((choice) => (targetChoice.current = choice));
  }, []);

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

  /**
   * Prepara el traductor al idioma elegido, si no lo está ya; con «Sin traducción», lo apaga. Tiene que
   * ser lo primero que haga el clic (D2). Es también lo que hace «Reintentar la traducción».
   */
  function prepareTranslation() {
    const apply = (choice: TargetChoice) => {
      if (choice === 'off') return translationControl.disable();
      translatingTo.current = choice;
      translationControl.prepare(choice);
    };
    if (targetChoice.current) apply(targetChoice.current);
    // El panel acaba de abrirse y aún no ha leído los ajustes. El permiso del clic dura unos segundos.
    else void readTargetLanguage().then(apply);
  }

  function onMainButton() {
    if (button.action === 'stop') {
      // Al detener, dejar terminar la respuesta del contexto si está generando (D7)
      if (contextStatus.status === 'generating') {
        // El controlador se encarga de terminar la generación; no llamamos a contextController.stopped()
      }
      void sequence.stop();
    }
    else if (button.action === 'cancel-download') sequence.cancelDownload();
    else if (targetTab) {
      prepareTranslation();
      // Preparar el modelo de contexto si está activado
      if (contextEnabled && contextStatus.status === 'off') {
        contextController.prepare();
      }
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
            onClick={() => {
              dispatch({ type: 'clear' });
              setContextCard(null);
              contextQueue.clear();
            }}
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
        {offersTranslationRetry(translation) && (
          <p>
            <button type="button" className="retry-translation" onClick={prepareTranslation}>
              Reintentar la traducción
            </button>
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
              onClick={() => {
                if (!targetTab) return;
                prepareTranslation();
                void sequence.redownload(targetTab);
              }}
              disabled={!canStart}
            >
              Volver a descargar
            </button>
          </p>
        )}
        {contextStatus.status === 'failed' && contextEnabled && (
          <p className="context-error" role="alert">
            {contextStatus.reason === 'stalled' ? 'El modelo de contexto no ha dado noticias.' :
             contextStatus.reason === 'timeout' ? 'El modelo de contexto ha tardado demasiado en responder.' :
             contextStatus.reason === 'error' ? 'Error en el modelo de contexto.' :
             contextStatus.reason === 'stopped' ? 'El modelo de contexto se ha detenido.' :
             'Error en el modelo de contexto.'}
            <button type="button" onClick={() => contextController.prepare()}>
              Reintentar el contexto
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
          {contextCard && (
            <div className="context-card">
              <div className="context-header">
                <span className="context-label">Contexto técnico</span>
                <button type="button" className="context-close" onClick={() => setContextCard(null)}>
                  ✕
                </button>
              </div>
              <p className="context-question">{contextCard.question}</p>
              <div className="context-answer">
                {contextCard.answer}
                {contextCard.translating && <span className="context-generating">…</span>}
              </div>
              {contextCard.translation && targetChoice.current && targetChoice.current !== 'off' && (
                <p className="context-translation" lang={targetChoice.current}>
                  {contextCard.translation}
                </p>
              )}
              <p className="context-disclaimer">
                Generado por un modelo en este ordenador. Puede equivocarse.
              </p>
            </div>
          )}
          {transcript.captures.map((capture, index) => (
            <div className="capture" key={index}>
              {capture.map((fragment) => (
                <Line
                  key={fragment.id}
                  text={fragment.text}
                  open={false}
                  translation={translations[lineKey(index, fragment.id)]}
                />
              ))}
            </div>
          ))}
          {openLines(transcript).map((line) => (
            <Line key={line.key} text={line.text} open translation={translations[line.key]} />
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
