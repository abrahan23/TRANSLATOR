# TRANSLATOR

Extensión de Chrome que transcribe y traduce en vivo, **en tu propio ordenador**, lo que se dice en una llamada
o videollamada abierta en una pestaña. El audio y el texto no salen del equipo.

Es el primer paso de un producto más amplio: transcribir, traducir (primero de inglés a español) y
dar contexto sobre las preguntas técnicas que surjan en la llamada. La extensión llega primero; la
aplicación de escritorio, después.

## Estado

Versión mínima, para comprobar que la pieza principal funciona de punta a punta:

- Transcribe el audio de **una pestaña** (lo que dicen los demás), **solo en inglés**.
- Usa por defecto el modelo de voz más pequeño de Moonshine (Tiny). En los ajustes se puede elegir
  Small o Medium y descargar el modelo antes de la llamada; el panel transcribe con el elegido.
- Si el modelo no está guardado, «Iniciar» lo descarga: el panel muestra cuánto lleva, se puede
  cancelar y, al terminar, la transcripción empieza sola.
- Traduce con el traductor integrado de Chrome: la línea que se está diciendo, mientras se alarga,
  y cada línea en cuanto se cierra. El idioma de destino se elige en los ajustes: español (el
  inicial), francés, alemán, italiano, portugués o «Sin traducción». Solo el español y el francés
  están probados. Si la traducción no se puede preparar o se detiene, el panel lo avisa y ofrece
  «Reintentar la traducción»; la transcripción sigue.
- La traducción va pegada al texto: en la medición del 2026-12-02, con Tiny, el 97 % de las palabras
  tiene una traducción a la vista como mucho 2 segundos después de decirse (ver
  [Medir el retardo](#medir-el-retardo)).
- **Contexto técnico**: cuando se detecta una pregunta técnica en la llamada, el panel muestra una
  tarjeta con la pregunta, una explicación breve y puntos para responder. Se genera con el modelo
  de texto integrado de Chrome (Gemini Nano) en el propio ordenador. Viene desactivado; se activa
  en los ajustes, donde se descarga el modelo con el progreso a la vista. La respuesta se escribe
  en inglés y, si hay idioma de destino elegido, lleva su traducción debajo.
- Los avisos están en español: los de la pestaña (página del navegador, pestaña cerrada, extensión
  sin activar en ella), los del modelo de voz (descarga que no se completa, con «Reintentar»; modelo
  guardado que no arranca, con «Volver a descargar») y los del contexto (modelo no disponible, fallo,
  con «Reintentar el contexto»).

Qué viene después y en qué orden: [openspec/changes/transcripcion-en-vivo/tasks.md](openspec/changes/transcripcion-en-vivo/tasks.md)
y, para la traducción, [openspec/changes/traduccion-en-vivo/tasks.md](openspec/changes/traduccion-en-vivo/tasks.md).

## Requisitos

- Google Chrome 116 o posterior (probado con Chrome 157 y 158 en macOS, Apple M1).
- Para la traducción, Chrome 138 o posterior, de escritorio: usa el traductor integrado de Chrome
  (probado con Chrome 158). La primera vez que se usa un idioma, Chrome descarga su paquete, unos
  100 MB para inglés → español; después no vuelve a descargarlo.
- Node.js 22 o posterior, con npm.
- Conexión a internet la primera vez que se usa cada tamaño: se descarga el modelo de voz (51 MB
  con Tiny) desde `download.moonshine.ai` y queda guardado en el navegador. Después funciona sin
  conexión.
- Memoria libre. Mientras transcribe, la extensión ocupa entre 0,4 y 0,5 GB con Tiny y entre 0,7 y
  0,9 GB con Small o Medium; al cargar Medium llega a 1,4 GB durante un momento. Al detener, el
  motor se cierra y la extensión vuelve a unos 0,2 GB. Medido una vez con cada tamaño en un MacBook
  Air M1 ([docs/medicion.md](docs/medicion.md), 4.7).

## Compilar

```sh
npm install
npm run build
```

La extensión compilada queda en `.output/chrome-mv3/`.

## Cargarla en Chrome

1. Abre `chrome://extensions`.
2. Activa «Modo de desarrollador» (arriba a la derecha).
3. Pulsa «Cargar descomprimida» y elige la carpeta `.output/chrome-mv3`.
4. Fija el icono de TRANSLATOR en la barra (icono del puzle → chincheta) para tenerlo a mano.

Después de volver a compilar, pulsa el botón de recargar de la extensión en `chrome://extensions`.

## Usarla

1. Abre la pestaña de la llamada (para probar vale cualquier vídeo en inglés).
2. Haz clic en el icono de TRANSLATOR **estando en esa pestaña**. Se abre el panel lateral con el
   título de la pestaña.
3. Pulsa «Iniciar». La primera vez se descarga el modelo: el panel dice cuánto lleva y el botón
   pasa a «Cancelar». Al terminar, la transcripción empieza sola. Después empieza en menos de un
   segundo.
4. El texto aparece en el panel mientras se habla: en cursiva y gris mientras la frase sigue abierta,
   en normal cuando queda cerrada. La pestaña se sigue oyendo. Mientras se captura, el panel lo
   avisa arriba y recuerda que se transcribe en este ordenador y no se envía a ningún sitio.

   Debajo de cada línea aparece su traducción al idioma elegido en los ajustes (español, si no se
   ha elegido otro; con «Sin traducción», solo el texto original). La de la línea que se está diciendo va
   en gris y cursiva, como su original, y cambia mientras la frase se alarga; cuando la línea se
   cierra, queda su traducción definitiva, en azul. La primera vez, el panel dice «Preparando la
   traducción…» o «Descargando la traducción: N %» mientras Chrome descarga el paquete del idioma.
   La transcripción no espera: las líneas que ya estén escritas se traducen en cuanto el traductor
   está listo.

   Si la traducción no se puede preparar (la primera vez hace falta conexión para descargar el
   paquete; el panel avisa si pasan 30 segundos sin noticias de la descarga) o deja de responder a
   mitad de una llamada, el panel lo dice y ofrece «Reintentar la traducción». El texto original
   sigue apareciendo y, al reintentar, las líneas que se quedaron sin traducir reciben la suya.
5. La vista sigue al texto nuevo. Si subes a releer, deja de moverse y aparece el botón «Ir al
   texto más reciente» para volver al final.
6. Si el ordenador no puede transcribir al ritmo de la llamada (más de 3 segundos de retraso durante
   10 segundos seguidos), el panel lo avisa y, con Small o Medium, sugiere un tamaño más pequeño. La
   transcripción no se detiene por eso. En «Diagnóstico» se puede consultar el retardo de la
   captura: es una estimación de lo que tarda el motor, y el retardo real de cada palabra es mayor.
7. Pulsa «Detener» para terminar. Si vuelves a pulsar «Iniciar», el texto nuevo va debajo del anterior,
   separado por una línea.
8. «Limpiar» quita todo el texto del panel, con sus traducciones. Solo se puede pulsar con la
   transcripción detenida.

El clic en el icono es lo que da permiso a la extensión sobre esa pestaña: si quieres transcribir
otra, haz clic en el icono estando en ella. Si la pestaña pasa a otro sitio web antes de pulsar
«Iniciar», el permiso se pierde: el panel lo dice y pide otro clic en el icono.

Las páginas del propio navegador (las que empiezan por `chrome://`, como la de extensiones o la de
ajustes) no se pueden transcribir. El panel lo dice al pulsar «Iniciar» y no captura nada.

La transcripción termina al pulsar «Detener», al cerrar el panel o al cerrar la pestaña. Si se cierra
la pestaña, el panel lo dice y conserva el texto. Si la pestaña pasa a otra página, la transcripción
sigue.

Si el motor de transcripción deja de funcionar, el panel lo nota a los 15 segundos: termina la
transcripción, conserva el texto y lo dice. No se reintenta solo: «Iniciar» la vuelve a empezar, con
el texto nuevo debajo del anterior.

Solo puede haber una transcripción en marcha a la vez. Si ya hay una en otra ventana, el panel lo
dice y no ofrece «Iniciar» hasta que se detenga.

Si la descarga del modelo no se completa (no hay conexión, o pasan 30 segundos sin que llegue nada
del servidor), el panel lo explica y ofrece «Reintentar», que baja solo lo que falta. Si el modelo
guardado no arranca, el panel lo dice y ofrece «Volver a descargar», que lo borra y lo baja entero.
Mientras se descarga no se captura audio.

## Ajustes

Se abren en una pestaña propia, de dos formas: con el enlace «Ajustes» del panel o con el clic derecho
en el icono de TRANSLATOR → «Opciones».

- **Tamaño del modelo de voz:** Tiny (51 MB), Small (165 MB) o Medium (305 MB). Los dos mayores son
  más precisos, pero más lentos. Lo elegido se guarda en este ordenador y es Tiny mientras no se
  elija otro.
- **«Descargar ahora»** baja el modelo del tamaño elegido sin esperar a la llamada. Muestra cuánto
  lleva, se puede cancelar y, si no se completa, lo explica y ofrece «Reintentar». Si pasan 30
  segundos sin que llegue nada del servidor, la da por no completada. Si se pulsa «Iniciar» en el
  panel mientras tanto, el panel se suma a esa descarga en vez de empezar otra.
- **Idioma de la traducción:** español, francés, alemán, italiano, portugués o «Sin traducción».
  Lo elegido se guarda en este ordenador y es español mientras no se elija otro. Vale a partir de la
  siguiente captura; el texto ya traducido se queda en el idioma en que se tradujo. Con «Sin
  traducción» no se prepara ni se descarga ningún traductor.
- **«Preparar ahora»** aparece junto al idioma elegido cuando Chrome todavía no tiene su traductor
  listo («Sin preparar»): lo descarga sin esperar a la llamada y pasa a «Preparado». Chrome puede
  decir «Sin preparar» de un paquete que ya está en el ordenador si esta extensión aún no lo ha
  usado; en ese caso, prepararlo es inmediato.
- Mientras hay una transcripción en marcha no se puede cambiar el tamaño ni el idioma: hay que
  detenerla primero.
- **Contexto técnico:** activado o desactivado (desactivado por defecto). Cuando se activa, si el
  modelo no está descargado, se baja en los ajustes con el progreso a la vista (requiere Chrome 138+,
  22 GB libres en el perfil, 16 GB de RAM o GPU con 4 GB+). La primera vez que se usa, Chrome
  descarga el modelo; después queda guardado. «Reintentar el contexto» lo vuelve a intentar si falla.
  Mientras hay una transcripción en marcha no se puede activar ni desactivar: hay que detenerla primero.

## Privacidad

- El audio se procesa dentro de la extensión. No se envía a ningún servidor.
- La única petición de red de la extensión es la descarga del modelo de voz, la primera vez.
- La traducción la hace Chrome en este ordenador. Lo único que Chrome descarga para ella es el
  paquete del idioma, también la primera vez.
- El contexto técnico lo genera el modelo de texto integrado de Chrome (Gemini Nano) en este
  ordenador. Lo único que Chrome descarga para él es el modelo, la primera vez que se activa.
- La extensión no pide permiso sobre ningún sitio web: solo `activeTab`, `tabCapture`, `sidePanel`
  y `storage`. Una prueba automática comprueba que esa lista no crece.
- El texto transcrito vive en la página del panel: no se guarda ni se escribe en ningún registro.
- Además del modelo de voz, lo único que la extensión guarda es el tamaño elegido y, mientras Chrome
  sigue abierto, qué pestaña es la de la llamada (su número y su título).
- En la consola del panel la extensión anota qué pasa y cuánto dura, para diagnosticar fallos. Por
  ejemplo: `[TRANSLATOR] ended reason=stopped seconds=52.3 captureSeconds=51.8 textUpdates=98
  fragments=18 translatedLines=17`. De la traducción anota cuándo se prepara, por qué falla y
  cuántas líneas traduce. Son tipos de evento, motivos de una lista cerrada y números: nunca texto,
  ni el original ni el traducido. Una prueba automática comprueba que nada más escribe en la consola.

## Cómo funciona

1. **Clic en el icono.** El service worker ([entrypoints/background.ts](entrypoints/background.ts))
   abre el panel lateral y anota qué pestaña es. Si la pestaña llega sin dirección, es una página
   del navegador: queda anotada como tal y no se captura.
2. **«Iniciar».** La página del panel ([entrypoints/sidepanel/](entrypoints/sidepanel/)) sigue
   siempre el mismo orden ([src/panel/start-sequence.ts](src/panel/start-sequence.ts)): comprueba
   la pestaña y que no haya otra captura, descarga el modelo si falta ([src/model/](src/model/)),
   carga el motor y, lo último, captura el audio de la pestaña.
3. **Dos caminos de audio** ([src/audio/tab-capture.ts](src/audio/tab-capture.ts)). Chrome silencia
   una pestaña mientras se captura, así que la extensión la vuelve a reproducir tal cual; aparte, un
   segundo contexto de audio la convierte a un canal a 16 kHz y la entrega en bloques de 50 ms.
4. **Motor** ([src/engine/](src/engine/)). El panel habla con una interfaz propia
   ([src/engine/types.ts](src/engine/types.ts)); detrás está [Moonshine](https://github.com/moonshine-ai/moonshine),
   que corre en WebAssembly dentro de un worker. Cambiar de motor es escribir otro adaptador.

### Por qué se parchea Moonshine

Las páginas de una extensión no pueden crear funciones a partir de texto, y el código de Moonshine
lo hace en dos sitios. [scripts/prepare-moonshine.mjs](scripts/prepare-moonshine.mjs) copia el
paquete a `public/moonshine/` y sustituye esos dos fragmentos por funciones equivalentes. Se ejecuta
solo antes de compilar y **falla** si el paquete cambia y los fragmentos ya no están exactamente una
vez, o si queda alguna función creada a partir de texto. Por eso la versión de
`@moonshine-ai/moonshine-wasm` está fijada.

## Medir el retardo

El objetivo es que el texto aparezca como mucho 1,5 segundos después de que se diga cada palabra. Se
comprueba con un audio del que se conoce el instante de cada palabra: unos 5 minutos de una reunión
grabada en inglés (ver [Créditos](#créditos)). Resultados: [docs/medicion.md](docs/medicion.md). En la
última medición (2026-11-30, MacBook Air M1), con Tiny aparece dentro de ese plazo el 95 % de las
palabras; con Small, el 96 %; con Medium, el 77 %.

Para la traducción el objetivo es de 2 segundos: que cada palabra tenga a la vista una traducción que
ya la incluya, provisional o definitiva. La misma medición lo da si se hace con la traducción
activada. En la del 2026-12-02, con Tiny y traducción al español, lo cumple el 97 % de las palabras
reconocidas.

1. `npm run prepare:reference` baja la reunión y sus anotaciones (unos 64 MB, una sola vez) y genera
   el tramo de audio y la lista de palabras en `tools/reference-audio/`, que no está en git.
2. `npm run build:dev` compila la versión de desarrollo en `.output/chrome-mv3-dev/`. Cárgala en
   Chrome como la normal. Es la única que anota a qué hora aparece cada palabra y a qué hora tiene
   una traducción a la vista.
3. `npm run serve:reference` abre la página del audio en `http://127.0.0.1:4173/`. La propia página
   dice qué pulsar; al acabar se copian la medición (en el panel) y la hora de inicio (en la página).
4. Guarda la medición en un fichero y compárala:
   `npm run compare:delay -- medicion.json --inicio <hora de inicio>`.

La versión normal no contiene esa lista de palabras, y una prueba automática lo comprueba.

## Estructura

| Ruta | Qué hay |
|---|---|
| `entrypoints/background.ts` | Service worker: clic en el icono → abre el panel y anota la pestaña. |
| `entrypoints/sidepanel/` | Página del panel (React). |
| `entrypoints/options/` | Página de ajustes (React). Se abre en su propia pestaña. |
| `src/engine/` | Interfaz del motor de transcripción, adaptador de Moonshine y lectura de la frase de calentamiento. Las pruebas del adaptador usan eventos reales de Moonshine guardados en `recorded-run.json`. |
| `src/audio/` | Captura del audio de la pestaña y captura única: el bloqueo que el panel toma al pulsar «Iniciar», y cómo saben los ajustes y los demás paneles si hay una captura en marcha. |
| `src/model/` | Modelo de voz: tabla de los tres tamaños, descarga cancelable, qué hay guardado, descarga única compartida entre el panel y los ajustes, y textos de una descarga que no se completa. |
| `src/panel/` | Pestaña objetivo, secuencia de «Iniciar» (comprobaciones, descarga del modelo si falta, motor y captura, por ese orden), estado del panel (por dónde va esa secuencia y qué texto hay a la vista), avisos de la captura (por qué no se puede empezar y por qué ha terminado), estimación del retardo, con el aviso de que el ordenador no da abasto, y registro de diagnóstico (lo único que escribe en la consola; nunca texto). |
| `src/translation/` | Traducción: interfaz propia del traductor, adaptador del traductor integrado de Chrome, cola que traduce de una en una (primero las líneas cerradas, en orden; de la línea abierta, solo su último texto; un fallo se reintenta una vez y, si sigue, la cola se para sin perder líneas), quién prepara el traductor y lo reintenta, y lo que el panel dice mientras el traductor se prepara. |
| `src/settings/` | Tamaño de modelo e idioma de destino elegidos (se guardan en este ordenador; Tiny y español mientras no se elija otra cosa) y lo que muestra la página de ajustes en cada momento. |
| `src/dev/` | Lista de palabras con su hora de aparición y la de su traducción. Solo entra en la versión de desarrollo. |
| `tools/` | Medición del retardo: audio de referencia, página que lo reproduce y comparación. También el recorte de la frase de calentamiento. |
| `docs/` | Resultados de las comprobaciones y mediciones ([medicion.md](docs/medicion.md)) y lista de escenarios recorridos a mano en Chrome ([qa-manual.md](docs/qa-manual.md)). |
| `public/capture-worklet.js` | Procesador de audio que agrupa la captura en bloques. |
| `public/warm-up.wav` | Frase de calentamiento: 2 segundos de voz que el motor transcribe al cargarse, antes de la captura. Su texto se descarta. `public/warm-up.txt` dice de dónde sale y con qué licencia. |
| `public/moonshine/` | Copia parcheada de Moonshine. Se genera al compilar; no está en git. |
| `scripts/` | Preparación de Moonshine y sus pruebas. |
| `tests/build/` | Pruebas sobre la extensión compilada (manifest, parche y frase de calentamiento). |
| `openspec/` | Specs, diseño y tareas (el proyecto se desarrolla con OpenSpec). |
| `BACKLOG.md` | Opciones descartadas o aplazadas, con su motivo. |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run build` | Prepara Moonshine y compila la extensión en `.output/chrome-mv3/`. |
| `npm run build:dev` | Compila la versión de desarrollo en `.output/chrome-mv3-dev/` (para medir el retardo). |
| `npm run compile` | Comprueba los tipos de TypeScript. |
| `npm test` | Compila las dos versiones y ejecuta todas las pruebas. |
| `npm run test:unit` | Ejecuta las pruebas que no necesitan compilar. |
| `npm run dev` | Modo de desarrollo de WXT con recarga en caliente. Todavía sin comprobar con esta extensión. |
| `npm run prepare:reference` | Baja y prepara el audio de referencia de la medición. |
| `npm run prepare:warm-up` | Vuelve a recortar la frase de calentamiento del audio de referencia. Solo hace falta si se quiere cambiar: el recorte ya está en el repositorio. |
| `npm run serve:reference` | Sirve en este ordenador la página que reproduce ese audio. |
| `npm run compare:delay` | Compara una medición con el audio de referencia y da el retardo del texto y el de la traducción. |

## Créditos

- Reconocimiento de voz: [Moonshine](https://github.com/moonshine-ai/moonshine), paquete
  `@moonshine-ai/moonshine-wasm` (licencia MIT).
- Estructura de la extensión: [WXT](https://wxt.dev/) con React y TypeScript.
- Audio de referencia de la medición: [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/)
  (Universidad de Edimburgo), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Se usa la reunión ES2002a (mezcla de los micrófonos de diadema) y sus anotaciones de palabras
  (`ami_public_manual_1.6.2.zip`). Cambios: se recorta un tramo de 5 minutos y se reúnen en una lista
  las palabras de los cuatro hablantes. Ese tramo y las anotaciones no están en este repositorio.
- Del mismo corpus y con la misma licencia sí están en el repositorio dos cosas: un recorte de 2
  segundos de esa reunión (`public/warm-up.wav`, del segundo 757,1 al 759,1, sin más cambios), que va
  dentro de la extensión, y el texto que Moonshine transcribió de ese recorte y de los primeros 24,5
  segundos del tramo (`src/engine/moonshine/recorded-run.json`), que solo usan las pruebas.
