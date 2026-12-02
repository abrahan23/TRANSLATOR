# Comprobaciones y mediciones

Resultados de las comprobaciones del grupo 1 de `transcripcion-en-vivo` y de las tareas 2.2, 3.1, 3.2, 3.3
y 3.4. Cada cifra sale de una ejecución real. Lo que no se ha podido comprobar está dicho.

## Cómo se ha comprobado

- **Equipo:** MacBook Air M1 (16 GB), macOS 26.6.2, Chrome 157.0.8103.79. Fecha: 2026-11-20.
- **Chrome sin ventana, con un perfil temporal** y la extensión compilada (`npm run build`) cargada como
  en desarrollo. El clic en el icono se simula con el protocolo de depuración de Chrome y abre el panel
  lateral de verdad. «Iniciar» y «Detener» se pulsan en ese panel.
- **Audio de prueba:** ocho frases en inglés con voz sintética, en bucle, en una página local. Para el
  estéreo, un tono de 440 Hz en el canal izquierdo y otro de 1000 Hz en el derecho.
- **Límite:** sin ventana nadie escucha el audio ni pulsa los botones propios de Chrome. Lo que queda por
  mirar en un Chrome normal está al final.
- **En un Chrome normal** (prueba del usuario, 2026-11-20): el modelo se descargó, un vídeo de YouTube en
  inglés se transcribió bien y se siguió oyendo mientras tanto. Con esto queda cerrada la tarea 1.3.
- **Para medir el retardo** (1.7 y 1.8): la versión de desarrollo (`npm run build:dev`) y el audio de
  referencia de 1.6 sonando en una pestaña.
- Los scripts que manejan el Chrome sin ventana son temporales y todavía no están en el repositorio.
  Los de la medición sí están, en `tools/`.

## 1.4 — El panel y la captura

| Punto | Resultado | Detalle |
|---|---|---|
| El panel está aislado de otros orígenes | Sí | En la página del panel lateral, `crossOriginIsolated` es `true` y `SharedArrayBuffer` existe. |
| El worker de Moonshine arranca | Sí | Arranca con sus 8 hilos y transcribe. |
| «Iniciar» segundos después del clic en el icono | Funciona | 1 s después del clic: «Transcribiendo» a los 0,3 s (modelo ya guardado) y primera frase cerrada a los 1,5 s. |
| «Iniciar» tras cambiar de pestaña | Funciona | Con otra pestaña activa en la misma ventana: «Transcribiendo» a los 0,3 s. Se captura la pestaña de la llamada, no la activa. |
| «Iniciar» más de 5 minutos después del clic | Funciona | 339 s después del clic, con el service worker ya parado (lo estaba a los 39 s): «Transcribiendo» a los 0,4 s y primera frase a los 2,7 s. |
| Cerrar el panel descarga su página y termina la captura | Sí | Probado de dos formas: la página se cierra a sí misma, y Chrome cierra el panel lateral (`chrome.sidePanel.close`). En las dos la página desaparece y la captura termina en 0,4 s. La pestaña sigue reproduciendo. Al volver a abrir el panel, la página es nueva, está vacía y captura otra vez. No se ha pulsado la X del panel en una ventana real. |
| Qué queda guardado al cerrar | Solo la pestaña objetivo | `storage.session` contiene la pestaña objetivo (número y título) y `storage.local` está vacío. Nada de texto. |
| Error de una pestaña sin permiso | Ver abajo | Mensajes exactos de Chrome. |
| Error de una página protegida | **No hay error** | La captura empieza. Ver «Decisión: páginas protegidas». |
| El segundo contexto de audio entrega 16 kHz | Sí | La pista capturada llega con 2 canales a 48 000 Hz. El contexto del motor trabaja a 16 000 Hz y entrega 16 004 muestras por segundo, en bloques de 800 muestras (162 de 162). |
| Mezcla bien una pestaña en estéreo | Sí | En la señal mono aparecen los dos tonos con la misma fuerza (0,25 cada uno, la mitad de la original) y nada en otras frecuencias. Es la media de los dos canales. |

**Mensajes exactos de Chrome al pulsar «Iniciar»:**

- Pestaña en la que nunca se hizo clic en el icono, o que después del clic pasó a otro sitio web:
  `Extension has not been invoked for the current page (see activeTab permission). Chrome pages cannot be captured.`
- Pestaña que se cerró después del clic: `Invalid tab specified.`
- Si la pestaña navega dentro del mismo sitio, el permiso se conserva y la captura empieza.
- Un nuevo clic en el icono devuelve el permiso.

**Riesgos del diseño que quedan despejados:** ninguna de las salidas de reserva hace falta. No hay que
capturar en el propio clic del icono, ni usar el aviso de cierre del panel (existe en Chrome 157:
`chrome.sidePanel.onClosed`), ni cambiar la forma de pasar el audio a 16 kHz.

## 1.5 — El modelo y la red

| Punto | Resultado | Detalle |
|---|---|---|
| Moonshine acepta los ficheros guardados por una descarga propia | Sí | Se borró su caché (`moonshine-models-v1`) y la página del panel volvió a guardar los 7 ficheros (51 441 771 bytes) con código propio, con la dirección de cada fichero como clave. «Transcribiendo» a los 0,3 s y ninguna petición fuera de la extensión: Moonshine usó esos ficheros. |
| Durante una captura no hay peticiones de red | Ninguna | Captura de 25 s (5 frases) con el registro de red activo en la página del panel, el service worker, el worker de Moonshine, sus 8 hilos y el procesador de audio: 0 peticiones. |
| Con el modelo guardado arranca sin conexión | Sí | Sin conexión y con el panel recargado: «Transcribiendo» a los 0,4 s y 3 frases en 15 s. Una petición de prueba al servidor del modelo falla desde la página y desde el worker, como debe. |
| Un bloqueo se ve entre el panel y otra página de la extensión | Sí | El panel toma el bloqueo; la otra página lo ve ocupado y se queda esperando. Lo recibe cuando el panel lo suelta. Si la página que lo tiene se cierra, la que esperaba lo recibe. |
| Un canal de avisos se ve entre las dos | Sí | Los mensajes llegan en los dos sentidos. |

Matices:

- La descarga propia de prueba recibió los ficheros de la caché de red de Chrome (0,2 s), no de internet.
  Comprueba que Moonshine acepta lo que guarda nuestro código, no la descarga en sí (eso es la tarea 2.1).
- «Sin conexión» es el modo sin conexión de las herramientas de Chrome, no el Wi-Fi apagado.
- La página de ajustes aún no existe. Como segunda página se usó una página de la extensión abierta en
  una pestaña de otra ventana, que tiene el mismo origen que tendrán los ajustes.
- La extensión compilada solo puede hacer peticiones con `fetch` y `XMLHttpRequest`, que el registro de
  red recoge. No contiene WebSocket, WebRTC ni envíos en segundo plano.

**Riesgos del diseño que quedan despejados:** la descarga propia que guarda en la caché de Moonshine (D3)
y la descarga única compartida con un bloqueo y un canal (D4) funcionan como se diseñaron.

## 1.6 — Audio de referencia

| Punto | Resultado | Detalle |
|---|---|---|
| Audio y lista generados fuera de git | Sí | `npm run prepare:reference` deja en `tools/reference-audio/` el audio (`referencia.wav`, 303,4 s, un canal a 16 kHz) y la lista de palabras (`referencia.json`). La carpeta está en `.gitignore`. |
| Origen | Corpus AMI, reunión ES2002a | Cuatro personas, mezcla de sus micrófonos de diadema. Tramo del segundo 706,0 al 1009,4. El script comprueba la huella (sha256) del audio y de las anotaciones antes de usarlos. |
| Palabras con su instante | 898 | Por persona: 41, 350, 44 y 463. Quedan fuera 21 palabras cortadas a medias. 216 se dicen mientras habla otra persona. |
| El audio y la lista van a la par | Sí, comprobado por script | Se compara, en pasos de 10 ms, dónde dice la lista que se habla con dónde hay sonido: el mejor encaje es sin desfase (correlación 0,48). El script falla si el desfase pasa de 0,3 s. |
| 20 palabras revisadas a oído | No se hace | El usuario lo da por bueno (2026-11-20). Quedan la comprobación automática de la fila anterior y un indicio de la medición: las palabras bien reconocidas casi nunca aparecen en el panel antes del instante en que la lista dice que empiezan (de 0 a 3 por pasada). La página del audio (`npm run serve:reference`) sigue trayendo las 20 palabras por si alguien quiere revisarlas. |

Matiz: los instantes de la lista salen de un alineado automático del corpus, que alarga el final de la
última palabra antes de una pausa. 113 palabras duran más de 0,6 s y 37 más de 1 s. Como el retardo se
cuenta desde el final de la palabra, esas salen favorecidas.

## 1.7 y 1.8 — Retardo con el audio de referencia

**Cómo se mide.** La versión de desarrollo anota la hora a la que aparece cada palabra en el panel, y la
página del audio anota la hora a la que empieza a sonar. `npm run compare:delay` empareja lo escrito con
la lista de referencia. La versión normal no lleva esa lista de palabras: una prueba lo comprueba.

- **Retardo de una palabra:** desde que termina de decirse hasta que aparece en el panel, aunque el motor
  la corrija después (D11).
- **Palabra perdida:** está en la lista y el motor no escribe nada en su lugar.
- **Condiciones:** Chrome sin ventana, captura de pestaña real, modelo Tiny ya guardado y nada más en
  marcha en el ordenador. El arnés apaga el sonido que el panel devuelve a los altavoces; lo que recibe
  el motor no cambia.
- **Reloj comprobado:** lo que captura la extensión es el fichero de referencia (correlación 0,995 a
  0,998, sin deriva) y llega 52 ms después de la hora que anota la página. Las cifras incluyen esos 52 ms.
- **Fallo corregido en la lista de palabras** (`src/dev/word-log.ts`): si llegaban palabras nuevas junto
  a una corrección, una palabra nueva heredaba la hora de la corregida. Corregido, con dos pruebas. La
  pasada hecha antes de corregirlo (77,8 %) no cuenta.

**Resultados con Tiny.** «Intervalo» es cada cuánto vuelve el motor a pasar por el audio; el paquete de
Moonshine trae 0,5 s. Cuando se midió, el objetivo de la spec era el 90 % de las palabras dentro de
1 segundo, y por eso la tabla da ese plazo. Desde el 2026-11-20 el plazo es de 1,5 segundos (ver la
decisión, más abajo).

| Intervalo | Pasada | Dentro de 1 s | Mediana | Percentil 90 | Máximo | Perdidas | Cambios de texto | Procesador |
|---|---|---|---|---|---|---|---|---|
| 0,5 s (el del paquete) | 1 | 88,1 % | 0,62 s | 1,04 s | 18,80 s | 10,8 % | 443 | sin medir |
| 0,5 s | 2 | 88,1 % | 0,59 s | 1,06 s | 18,77 s | 10,9 % | 442 | sin medir |
| 0,5 s | 3 | 85,2 % | 0,62 s | 1,16 s | 18,77 s | 9,7 % | 444 | sin medir |
| 0,5 s | 4 | 88,2 % | 0,60 s | 1,05 s | 7,18 s | 10,6 % | 448 | 0,70 núcleos |
| 0,5 s | 5 (anota también los cierres de línea) | 85,4 % | 0,60 s | 1,14 s | 19,80 s | 10,5 % | 441 | 0,71 núcleos |
| **0,25 s** | 1 | **92,1 %** | 0,49 s | 0,88 s | 18,73 s | 10,2 % | 822 | sin medir |
| **0,25 s** | 2 | **91,9 %** | 0,47 s | 0,89 s | 18,76 s | 10,5 % | 819 | 1,13 núcleos |
| **0,25 s** | 3 | **92,3 %** | 0,49 s | 0,86 s | 20,00 s | 10,6 % | 835 | 1,15 núcleos |
| 0,1 s | 1 | 90,4 % | 0,43 s | 0,95 s | 18,73 s | 9,6 % | 1452 | sin medir |
| 1 s | 1 | 63,5 % | 0,82 s | 1,44 s | 4,74 s | 10,7 % | 264 | sin medir |

- **Procesador:** tiempo de procesador de todos los procesos del Chrome de la prueba (cuenta también la
  página que reproduce el audio), dividido entre lo que dura el audio. El ordenador tiene 8 núcleos.
- **El máximo no es fiable.** Entre el segundo 30 y el 48 la lista no tiene palabras, y el emparejado une
  a veces dos que no tienen que ver (un «Mm-hmm» del segundo 29 con un «The» del 48). Contando solo las
  palabras bien reconocidas, el máximo va de 3,8 a 7,3 s.

**Lo que se ve:**

- Con el intervalo del paquete (0,5 s), Tiny **no llega** al 90 % dentro de 1 s: entre 85,2 y 88,2 % en
  cinco pasadas.
- Con 0,25 s **sí llega** en las tres pasadas (91,9 a 92,3 %). Cuesta 1,6 veces más procesador y el
  texto cambia el doble de veces.
- 0,1 s no mejora a 0,25 s (una sola pasada). 1 s es claramente peor.
- Solo con las palabras bien reconocidas: 87,5 a 91,0 % con 0,5 s y 94,7 a 95,1 % con 0,25 s.
- Contando hasta que la palabra queda escrita como al final, con sus correcciones: 72 a 76 % con 0,5 s y
  83 a 84 % con 0,25 s. No es lo que pide la spec, pero es lo que se nota cuando una palabra cambia.
- **Palabras perdidas: alrededor del 10 %, con cualquier intervalo.** Casi todas se dicen mientras habla
  otra persona: de esas se pierde un tercio (70 a 80 de 216); del resto, entre el 2,2 y el 4,1 %. Es un
  límite de transcribir cuatro voces mezcladas en un solo canal, no del retardo.

**Límites de esta medición:**

- Un ordenador, un tramo de 5 minutos y nada más en marcha. En una llamada real el ordenador carga
  también con la videollamada. Las tareas 5.2 y 5.4 vuelven a medir.
- Los finales alargados de la lista (ver 1.6) favorecen a esas palabras. Contando solo las palabras de
  hasta 0,6 s: 83,5 a 86,9 % con 0,5 s y 90,7 a 91,4 % con 0,25 s.
- Las pasadas se hicieron seguidas en un portátil sin ventilador. Las pasadas 3 y 5 de 0,5 s salieron
  algo peor, sin causa conocida.

## Decisión: cada cuánto actualiza el motor y objetivo de retardo

Con el intervalo que trae Moonshine no se cumplía el objetivo que tenía la spec (1 segundo). El diseño ya
preveía el caso: primero ajustar el intervalo y, si no basta, decidir con el usuario. Opciones:

| Opción | Dentro de 1 s | Coste |
|---|---|---|
| A. Fijar el intervalo en 0,25 s | 91,9 a 92,3 % | 1,6 veces más procesador (de 0,70 a 1,13–1,15 núcleos) y el texto cambia el doble de veces. |
| B. Dejar 0,5 s y bajar el objetivo | 85,2 a 88,2 % | No se cumple el objetivo de 1 segundo: habría que cambiarlo en la spec (BL-16). |
| C. Fijar el intervalo en 0,1 s | 90,4 % (una pasada) | No mejora a 0,25 s, y el procesador que gasta está sin medir. |
| D. 0,25 s, y pasar a 0,5 s cuando el ordenador no dé abasto | Como A | Más trabajo: hay que detectarlo y probarlo. |

**Decidido por el usuario (2026-11-20): la B, con el objetivo en 1,5 segundos.** El código no cambia:
0,5 s es lo que ya lleva la extensión. El objetivo de la spec pasa a ser el 90 % de las palabras dentro
de 1,5 segundos. Con 0,5 s, en las cinco pasadas:

| Plazo | Palabras dentro del plazo |
|---|---|
| 1 s (el objetivo anterior) | 85,2 a 88,2 % |
| 1,25 s | 91,1 a 93,9 % |
| **1,5 s (el objetivo nuevo)** | **93,5 a 95,3 %** |
| 2 s (BL-16) | 95,9 a 97,3 % |

- Se vuelve a medir con la extensión terminada (tarea 5.2) y en una llamada real (5.4).
- El intervalo de 0,25 s queda como recambio (BL-47). Los otros objetivos que no se eligieron están en
  BL-16.
- `npm run compare:delay` da ya el porcentaje dentro de 1,5 s.

## Decisión: páginas protegidas

La spec dice que en una página interna de Chrome o de su tienda el panel avisa de que no se puede
transcribir y no se inicia ninguna captura. Lo observado es distinto:

- Tras el clic en el icono en `chrome://version`, `chrome://extensions`, `chrome://newtab` y `about:blank`,
  «Iniciar» **sí empieza la captura** y Chrome no da ningún error.
- La extensión no recibe ni el título ni la dirección de esas pestañas, y el panel muestra «sin título».
- La tienda de extensiones no se pudo probar: el perfil temporal acaba en la página de consentimiento de
  Google.
- Está visto con el clic simulado. Falta repetirlo una vez con un clic real.

**Decidido por el usuario (2026-11-20):** si en el clic en el icono la extensión no recibe la dirección de
la pestaña, el panel avisa de que esa página no se puede transcribir y no captura. No se pide ningún
permiso nuevo. La spec no cambia (el escenario «Página protegida del navegador» ya dice eso); el diseño lo
recoge en D7 y se construye en la tarea 3.4. Las opciones que no se eligieron están en BL-48.

Construido y vuelto a medir el 2026-11-25 con Chrome 158 (sección 3.4): esas páginas siguen llegando sin
dirección ni título, y el panel ya no las captura.

## Dato para `traduccion-en-vivo`: cuándo se cierra cada línea

El usuario propone traducir cuando una línea pasa de provisional a definitiva (el salto de línea). La
pasada 5 anotó la hora de cada cierre:

| Dato | Valor |
|---|---|
| Líneas cerradas en los 5 minutos | 89 |
| Palabras por línea | mediana 6, percentil 90 22, máximo 33 |
| Del fin de la última palabra dicha al cierre | mediana 0,43 s, percentil 90 0,9 s, máximo 1,76 s |
| Tiempo que una línea está abierta | mediana 1,67 s, percentil 90 5,5 s, máximo 9,5 s |
| Líneas abiertas más de 2 s | 39 de 89, con el 80 % de las palabras |
| Palabras corregidas después de aparecer | 260 de 844 (31 %) |
| Líneas en las que el cierre cambia algo del texto | 61 de 89 |
| Traduciendo solo al cerrar: de la palabra dicha al cierre de su línea | mediana 2,4 s, percentil 90 5,3 s; el 42 % dentro de 2 s y el 93 % dentro de 6 s |

- Una línea es un tramo entre pausas, no una frase: hay frases partidas en dos o tres líneas y líneas con
  varias frases.
- Es una sola pasada, con una reunión de cuatro personas. En una llamada entre dos, o con una sola voz,
  las líneas pueden ser distintas: está sin medir.
- No se ha medido cómo traduce Chrome un trozo de frase.
- Sin decisión: se toma en el change `traduccion-en-vivo`.

## 2.2 — Descarga compartida entre dos páginas

Fecha: 2026-11-22. El mismo Chrome sin ventana, con un perfil temporal vacío y la extensión compilada. Las
dos páginas son el panel lateral y una página de la extensión abierta en una pestaña de otra ventana (la
de ajustes aún no existe; tendrá el mismo origen). Cada una pide Tiny al módulo `src/model/shared.ts`. Las
peticiones al servidor del modelo se cuentan con el registro de red de cada página. En los tres últimos
casos la descarga va frenada a 4 MB/s, para poder actuar a mitad.

| Caso | Resultado | Detalle |
|---|---|---|
| Las dos piden Tiny a la vez | Una sola descarga | La primera hace las 7 peticiones y termina en 8,5 s. La segunda espera con el bloqueo pendiente, no hace ninguna petición, muestra los 1 246 avisos de progreso de la primera (nunca hacia atrás) y termina en 8,7 s. Quedan los 7 ficheros (51 441 771 bytes) y ningún bloqueo. |
| Cancela la que espera | Se detienen las dos | Las dos terminan como canceladas 8 ms después. La que descargaba había pedido 3 ficheros: quedan guardados los 2 completos (2 607 208 bytes) y el modelo no cuenta como descargado. |
| Cancela la que descarga | Se detienen las dos | En 1 ms. La que esperaba no toma el relevo: ninguna petición. |
| Se cierra la que descarga | La otra continúa | La que esperaba recibe el bloqueo, pide solo los 5 ficheros que faltan y termina. Quedan los 7 ficheros y ningún bloqueo. |

Matices:

- Se ha probado llamando al módulo desde las dos páginas, con milisegundos de diferencia. Los botones
  «Descargar ahora» e «Iniciar» todavía no lo usan (tareas 2.4 y 4.2): con ellos se repite en la 4.2.
- Al cerrarse la página que descarga, el progreso de la otra retrocede una vez, hasta el último fichero
  completo. El fichero que iba a medias se pierde y se baja de nuevo.
- **Para las tareas 2.4 y 4.2:** llega un aviso de progreso por cada trozo recibido. Sin freno fueron unos
  146 por segundo. Con la red frenada los trozos son más pequeños y llegaron entre 1 750 y 2 000 por
  segundo. La interfaz no debe repintar con cada aviso.
- Tras una descarga compartida, cada página recibe dos avisos de que lo guardado ha cambiado, uno por cada
  página que termina. El segundo solo provoca una lectura de más.
- Cada caso se ha ejecutado una vez. Las 23 pruebas automáticas de `src/model/shared.test.ts` cubren estos
  casos y sus variantes con bloqueo, canal, red y caché simulados.

## 3.1 — El adaptador del motor

Fecha: 2026-11-22. Chrome 157.0.8103.80 sin ventana, con una copia de un perfil que ya tiene Tiny guardado.
No se descarga nada. Dos montajes:

- **Laboratorio:** una página de la extensión habla directamente con el worker de Moonshine y le entrega
  el audio de referencia (1.6) en bloques de 50 ms, a ritmo real. De aquí salen los eventos que usan las
  pruebas (`src/engine/moonshine/recorded-run.json`).
- **Panel:** la extensión compilada, con «Iniciar» y «Detener» pulsados en el panel lateral y las ocho
  frases sintéticas sonando en la pestaña.

**Cómo se comporta Moonshine (laboratorio):**

| Punto | Resultado | Detalle |
|---|---|---|
| Identificador de cada línea | No se repite dentro de un worker | Cada worker parte de un número aleatorio de 64 bits y suma uno por línea (31 líneas en 5 workers). La primera línea de la captura lleva el número siguiente al de la línea del calentamiento. |
| Eventos de 24,5 s de audio | 71 | 10 líneas. El adaptador los convierte en 37 avisos de texto: no escucha `onLineUpdated`, que llega también cuando solo cambia la duración. |
| Worker terminado a los 8 s | No da ningún error | La entrega de audio no falla, el audio sin recoger crece (18 s al acabar) y la orden de detener no recibe respuesta (se esperaron 20 s). Con esa traza, el adaptador avisa del fallo entre 15,0 y 15,1 s después. |
| Cuánto tarda el calentamiento | 71 a 132 ms | 12 pasadas. La primera de un Chrome recién abierto tardó 251 ms. La carga del modelo, 193 a 303 ms. |
| Retraso del primer texto sin calentamiento | 0,08 a 0,13 s | 6 pasadas con tres tramos del audio. Es el tiempo entre que se entrega el audio de la primera línea y llega su texto. |
| Retraso del primer texto con calentamiento | 0,04 a 0,09 s | 10 pasadas con los mismos tramos. |
| Reconocimiento de los primeros segundos | Cambia | Con calentamiento, el audio de referencia empieza con una línea «And?» donde la reunión dice «Um»; sin él no hay texto hasta el segundo 4,5. La siguiente línea es «You can't.» con calentamiento y «Here we go.» sin él (la reunión dice «right okay»). Ninguna de las dos es mejor. |

**Con el panel de la extensión compilada:**

| Caso | Resultado | Detalle |
|---|---|---|
| Captura normal | Bien | «Transcribiendo» entre 0,4 y 0,7 s después de «Iniciar» (3,2 s en el primer arranque de ese Chrome). El panel lee `warm-up.wav` de la propia extensión. El worker recibe, en este orden: la carga, la transcripción de calentamiento entera y la de la pestaña. El texto del calentamiento no aparece en el panel. «Detener» tarda 0,1 s, la línea abierta sale como definitiva y el worker desaparece. |
| El worker muere a mitad de la captura | Detectado a los 15,1 s | 15 063 y 15 148 ms en dos pasadas, con la llamada en silencio desde ese momento. El panel muestra «El motor de transcripción ha fallado. El texto se conserva; pulsa «Iniciar» para seguir.», el texto sigue ahí e «Iniciar» queda disponible. |
| «Iniciar» después del fallo | Bien | Worker nuevo y calentamiento de nuevo. El texto anterior queda encima y el mensaje se borra. |
| El worker se queda colgado y se pulsa «Detener» | Se libera a los 15,0 s | El panel está en «Deteniendo…», con el botón deshabilitado, 15 022 y 15 027 ms en dos pasadas. Después vuelve a «Iniciar» con el texto intacto y **sin ningún mensaje**. El worker colgado gastaba un núcleo entero (3,03 s de procesador en 3 s); después, 0,04 s en 3 s, y desaparece a los 4,1 s. |

Matices:

- **El retraso de ≈ 1,6 s en la primera frase que recogía el diseño no aparece.** Con Tiny, el
  calentamiento adelanta el primer texto 0,1 s como mucho, a cambio de 0,07 a 0,25 s más en «Preparando» y
  de un reconocimiento distinto de los primeros segundos. Con Small y Medium está sin medir: ese día el
  servidor del modelo no contestaba. Se vuelve a mirar en la tarea 5.2 (BL-51).
- Que el panel espere 15 s en «Deteniendo…» y no diga nada cuando el motor ya no responde es
  comportamiento del panel, no del adaptador. Está apuntado en BL-52.
- En una primera pasada el worker se colgó con un bucle lanzado desde el depurador, y 10 s después de
  «Detener» seguía figurando. Colgado desde una tarea normal del propio worker, desaparece: era un efecto
  de la forma de colgarlo.
- La carga del modelo no tiene límite de tiempo propio mientras sea el paquete quien lo descarga (BL-50).
- Todo es con Chrome sin ventana y voz sintética; nadie ha escuchado el audio. Cada caso del panel se ha
  ejecutado una o dos veces.
- Pruebas automáticas: 75 en `src/engine/` y `tools/prepare-warm-up.test.mjs`, con un worker y un reloj
  simulados y con los eventos reales guardados, y 3 sobre la extensión compilada. Para comprobar que
  detectan errores se cambió el código de 80 formas distintas, una cada vez: las 80 hicieron fallar alguna
  prueba.

## 3.2 — La pestaña objetivo

Fecha: 2026-11-23. Chrome 157.0.8103.80 sin ventana, la extensión compilada y un perfil que ya tiene Tiny
guardado. No se descarga nada. El clic en el icono es el del protocolo de depuración
(`Extensions.triggerAction`). Dos pasadas, con el mismo resultado.

| Caso | Resultado | Detalle |
|---|---|---|
| Panel abierto sin clic en el icono | Pide el clic | «Haz clic en el icono de TRANSLATOR en la pestaña de la llamada.» e «Iniciar» desactivado. Visto con la página del panel abierta como pestaña: Chrome no deja que la extensión abra el panel lateral sin un gesto. |
| Primer clic en el icono | Muestra el título | «Pestaña: Llamada de prueba 3.2» e «Iniciar» activado. Solo se guardan el número de la pestaña y su título. |
| Más clics en la misma pestaña | El panel no se cierra | Tres clics con esperas de 1 a 2,5 s entre uno y otro y, en la segunda pasada, un doble clic sin espera. Es la misma página del panel, sin recargar, y hay un solo panel lateral. Chrome avisó de una apertura del panel y de ningún cierre en toda la pasada. |
| Clic desde otra pestaña, sin captura | Muestra la otra | Con otro clic en la de la llamada, vuelve a ella. |
| Clic desde otra pestaña con una captura en marcha | El panel no cambia | Dos clics. Sigue «Transcribiendo» con el título de la llamada, Chrome solo tiene capturada la pestaña de la llamada y siguen llegando frases (de 1 a 3 definitivas en 9 s). |
| «Detener» después | Muestra la otra pestaña | La del último clic. El texto se conserva y no queda ninguna captura. |
| «Iniciar» que falla, con un clic desde otra pestaña mientras dice «Preparando…» | Muestra la del último clic | La pestaña objetivo se había cerrado. Mientras prepara, el panel no cambia; al fallar, a los 0,4 s, dice «No se ha podido empezar: Invalid tab specified.» |

Matices:

- Falta el clic con el ratón en un Chrome con ventana y abrir el panel desde el menú de Chrome: están en
  la lista de abajo.
- Si se cierra la pestaña objetivo, el panel sigue mostrando su título hasta el siguiente clic, y el aviso
  es el de Chrome, en inglés. Es de la tarea 3.4.
- El título es el del momento del clic. Si la página lo cambia después, el panel no se entera hasta el
  siguiente clic (visto en la segunda pasada; BL-54).
- Pruebas automáticas: 23 en `src/panel/target-tab.test.ts`, con el navegador simulado y el service worker
  de verdad. Para comprobar que detectan errores se cambió el código de 28 formas distintas, una cada vez:
  las 28 hicieron fallar alguna prueba.

## 3.3 — La captura

Fecha: 2026-11-23. Chrome 157.0.8103.80 sin ventana, la extensión compilada y un perfil que ya tiene Tiny
guardado. No se descarga nada. Dos pasadas, con el mismo resultado: las cifras son de la segunda y, entre
paréntesis, de la primera.

Cómo se mide lo que nadie escucha:

- La pestaña de la llamada reproduce un tono de 440 Hz en el canal izquierdo y otro de 1000 Hz en el
  derecho, a un cuarto del máximo, o las ocho frases sintéticas.
- En la página del panel, una sonda anota qué contextos de audio y qué conexiones crea la extensión, y mide
  la señal que esta manda a la salida y los bloques que entrega al motor. No cambia el código de la
  extensión.
- Para que la prueba no suene por los altavoces, ese último tramo hacia la salida va a volumen cero. Lo
  medido es lo que la extensión entrega, no lo que sale del altavoz.
- La página de la llamada tiene su propio reloj de audio. Si Chrome la parase, ese reloj se retrasaría
  respecto al reloj real.

**Lo que oye el usuario (D8):**

| Punto | Resultado | Detalle |
|---|---|---|
| Conexiones de audio que crea el panel | Las de D8 y ninguna más | La pista capturada (2 canales, 48 000 Hz) va directa a la salida, en un contexto a 48 000 Hz. Aparte, va al procesador de captura en otro contexto a 16 000 Hz. |
| Lo que el panel manda a la salida | Igual que el original | Canal izquierdo: 440 Hz a 0,25 y nada de 1000 Hz. Canal derecho: 1000 Hz a 0,25 y nada de 440 Hz. No cambia el volumen ni se mezclan los canales. |
| Cortes durante la captura | Ninguno | 20 lecturas seguidas en 6 s, mirando tramos de 10 ms: el nivel se queda entre 0,1749 y 0,1787 (el del tono es 0,1768). |
| La pestaña no se para | Sí (solo en la segunda pasada) | Su reloj de audio se separa del real 3 ms como mucho: al pulsar «Iniciar» (en 1,8 s), durante la captura (8,3 s), al pulsar «Detener» (1,6 s) y después (1,5 s). Antes de capturar, 2 ms en 1,5 s. |
| Chrome da la pestaña por audible | Antes, durante y después (solo en la segunda pasada) | Y sin silenciar en los tres momentos. Dice que la pestaña sigue produciendo sonido, no que alguien lo oiga. |

**Lo que va al motor (D8):**

| Punto | Resultado | Detalle |
|---|---|---|
| Bloques | De 800 muestras, 20 por segundo | 192 de 192 (165 de 165). 20,08 bloques por segundo en 6,2 s; los dos contextos de audio corren al ritmo del reloj real. |
| Pestaña en estéreo | Llega un solo canal, con la media de los dos | Los dos tonos a 0,125, la mitad del original, y nada más. Igual que en 1.4. |
| Con voz en la pestaña | Llega texto | Primera frase cerrada a los 4,3 s de empezar a sonar la voz (4,0 s). No es una medida del retardo. |

**Todo se libera al terminar:**

| Caso | Resultado | Detalle |
|---|---|---|
| «Detener» | No queda nada | El panel vuelve a «Iniciar» en menos de 0,05 s. La pista termina, los dos contextos de audio se cierran, Chrome deja de dar la pestaña por capturada y el bloqueo queda libre. |
| Falla el segundo contexto de audio (fallo forzado) | No queda nada | «No se ha podido empezar: …» a los 0,3 s (0,4 s). Pista terminada, primer contexto cerrado, pestaña sin capturar y bloqueo libre. El siguiente «Iniciar» funciona. |
| La pestaña objetivo ya estaba cerrada | No queda nada | «No se ha podido empezar: Invalid tab specified.» a los 0,4 s (0,3 s). Bloqueo libre. |
| Se cierra la pestaña capturada | No queda nada | El panel vuelve a «Iniciar» con «La captura de la pestaña ha terminado.» en 0,04 s (0,03 s). Bloqueo libre. |
| El panel que captura se cierra de golpe, sin limpiar nada | Lo libera Chrome | Bloqueo libre y ninguna pestaña capturada a los 0,4 s. La otra ventana ofrece «Iniciar» a los 1,0 s y captura. |

**Captura única (D13).** El segundo panel es el panel lateral de una segunda ventana, abierto con el clic
en el icono.

| Caso | Resultado | Detalle |
|---|---|---|
| «Iniciar» | Toma el bloqueo antes que nada | A los 7 ms del clic (12 ms), con el panel en «Preparando…». Una sola vez y sin nadie esperando. |
| Ajustes ya abiertos | Se desactivan sin recargar | A los 0,75 s del clic (0,14 s): miran una vez por segundo. Al detener vuelven a estar disponibles en 0,04 a 0,63 s. |
| Panel de otra ventana, abierto durante una captura | No ofrece «Iniciar» | Desde el primer momento: botón desactivado y «Ya hay una transcripción en marcha en otra ventana. Para empezar aquí, detenla primero.» La captura en marcha sigue igual. |
| La captura termina | La otra ventana ofrece «Iniciar» | A los 0,8 s, sin tocar nada. |
| Al revés: captura la segunda ventana | La primera no ofrece «Iniciar» | Con el mismo aviso. |
| «Iniciar» en las dos ventanas a la vez | Captura una sola: 12 de 12 | Seis rondas en cada pasada, alternando cuál se pulsa primero. Captura la que se pulsó primero. La otra vuelve a «Iniciar» desactivado, con el aviso y sin mensaje de error, en 0,03 a 0,04 s. En cada ronda hay una pestaña capturada y un bloqueo. |
| El panel que captura | Nunca ve el aviso de «otra ventana» | Ni al empezar, ni al detener, ni después de un fallo. |

Matices:

- **Sin ventana nadie oye el audio ni ve el indicador de captura de la pestaña.** Lo que hay en su lugar es
  lo de arriba: lo que el panel manda a la salida es igual al original y no tiene cortes, la pestaña no se
  para, y Chrome deja de darla por capturada al detener. Escucharlo y ver desaparecer el indicador están
  en la lista de abajo. El 2026-11-20 el usuario oyó un vídeo de YouTube durante una captura.
- Los ajustes dejan de permitir el cambio de tamaño desde «Preparando…», no solo desde «Transcribiendo»: el
  bloqueo se toma al pulsar «Iniciar».
- Con el modelo ya guardado, el panel dice «Descargando el modelo de voz: N de 51 MB» durante 0,3 a 0,4 s en
  cada «Iniciar». Es la lectura del modelo guardado, no una descarga (BL-55).
- La pestaña objetivo es una sola para todas las ventanas: la del último clic en el icono. Dos paneles sin
  captura muestran la misma (BL-56).
- Pruebas automáticas: 29 en `src/audio/capture-lock.test.ts`, 12 de ellas de la captura única, con el
  navegador simulado. Para comprobar que detectan errores se cambió la toma del bloqueo de 9 formas
  distintas, una cada vez: las 9 hicieron fallar alguna prueba. La captura del audio no tiene pruebas
  automáticas, como prevé el diseño (D16): es lo que se ha medido aquí.

## 3.4 — Fin de la captura y pestañas que no se pueden capturar

Fecha: 2026-11-25. Chrome 158.0.8127.37 sin ventana, la extensión compilada y un perfil que ya tiene Tiny
guardado. No se descarga nada. El clic en el icono es el del protocolo de depuración. Una pasada completa,
con 51 comprobaciones cumplidas de 51, y otra más corta para los casos límite. Los escenarios de la spec,
uno a uno, están en `docs/qa-manual.md`.

Una sonda en la página del panel anota lo que la extensión pide a Chrome (la captura de la pestaña y la
pregunta por la pestaña), los contextos de audio, la pista capturada y los bloques entregados al motor. No
cambia el código de la extensión.

**Qué entrega Chrome con el clic en el icono, según la página:**

| Página | Dirección y título | Cómo queda anotada |
|---|---|---|
| Página web normal | Los dos | Normal |
| Fichero del ordenador (`file://`) | Los dos | Normal. «Iniciar» la captura. |
| Página de ajustes de la propia extensión | Los dos | Normal. No se ha probado «Iniciar» en ella. |
| `chrome://version`, `chrome://extensions`, `chrome://newtab` y `chrome://settings` | Ninguno | Protegida |
| `about:blank`, `view-source:…` y `data:…` | Ninguno | Protegida (BL-58) |
| Pestaña recién abierta que aún no ha cargado nada | Ninguno | Protegida, aunque no lo sea (BL-58) |

De la pestaña se guardan su número, su título y, si llega sin dirección, la marca de protegida. La
dirección no se guarda.

**Pestaña que no se puede capturar:**

| Caso | Qué dice Chrome | Qué dice el panel | Detalle |
|---|---|---|---|
| Página protegida (las siete de arriba) | Nada: no se le pide la captura | «Esta página es del navegador y no se puede transcribir. Abre la llamada en otra pestaña y haz clic en el icono de TRANSLATOR desde ella.» | Al instante. El panel, leído entre 65 y 68 veces en 1,5 s, no pasa por «Preparando…» ni por «Transcribiendo». Ninguna petición a Chrome, ningún contexto de audio y el bloqueo sin tomar. |
| La extensión no está activada en la pestaña | `Extension has not been invoked for the current page (see activeTab permission). Chrome pages cannot be captured.` | «Chrome no permite capturar esta pestaña porque TRANSLATOR no está activado en ella. Haz clic en el icono de TRANSLATOR en la pestaña de la llamada.» | A los 0,30 s. Se llega aquí cuando la pestaña pasa a otro sitio después del clic en el icono. Tras un nuevo clic, «Iniciar» captura (0,31 s). |
| La pestaña objetivo ya se cerró | `Invalid tab specified.` | «La pestaña se ha cerrado. Haz clic en el icono de TRANSLATOR en la pestaña de la llamada.» | A los 0,32 s. |

Los dos textos de Chrome son los que se midieron en la tarea 1.4. Cualquier otro fallo al empezar sigue
saliendo como «No se ha podido empezar: …», con el texto de Chrome.

**Fin de la captura (D9):**

| Caso | Resultado | Detalle |
|---|---|---|
| «Detener» | El panel vuelve a «Iniciar» a los 4 ms | La captura había empezado en 0,36 s y el primer texto llegó a los 2,4 s de sonar la voz. Sin mensaje y con el texto conservado. |
| Se cierra la pestaña capturada, 8 veces | «La pestaña que se estaba transcribiendo se ha cerrado. El texto se conserva.» | A los 40, 90, 36, 79, 41, 86, 40 y 38 ms del cierre. Cuatro cerrándola desde fuera y cuatro desde la extensión; la mitad con voz sonando. |
| Cómo sabe el panel que se cerró | Se lo pregunta a Chrome | Cuando la pista termina sola, el panel pregunta por la pestaña. Las 8 veces, Chrome contesta `No tab with id: N.` en 3 a 7 ms. La pregunta funciona sin el permiso `tabs`. El aviso de Chrome de que la pestaña se cerró llega 1 o 2 ms antes de que termine la pista. |
| La pista termina con la pestaña abierta (forzado) | «Chrome ha dejado de capturar la pestaña. El texto se conserva; pulsa «Iniciar» para seguir.» | A los 23 ms. Chrome sí conoce la pestaña (contesta en 1 ms). No se conoce ningún caso real en que ocurra. |
| La pestaña navega: al mismo sitio y a otro | La captura sigue | La página nueva carga en 17 y 18 ms. Sigue capturada la misma pestaña, la pista sigue viva y llegan 20 bloques por segundo. Texto nuevo a los 2,4 y 8,5 s de sonar la voz en la página nueva. |
| La página capturada se rompe (forzado) | La captura **no** termina | 8 s después el panel sigue en «Transcribiendo», la pista sigue viva y han llegado 161 bloques. La pestaña sigue abierta y Chrome no avisa de nada (BL-59). |
| Se cierra el panel | Todo se libera en 0,48 s | La página del panel desaparece a los 479 ms, el bloqueo queda libre a los 481 y la pestaña deja de estar capturada a los 483. La pestaña sigue abierta. |

Después de cada caso se mira lo mismo: ninguna pestaña capturada, pista terminada, contextos de audio
cerrados y bloqueo libre.

**Casos límite del clic en el icono** (segunda pasada):

| Caso | Resultado | Detalle |
|---|---|---|
| Un nuevo clic que guarda lo mismo que había | El mensaje anterior no se quita | La pestaña pasa a otro sitio con el mismo título. «Iniciar» pide el clic en el icono. El clic guarda el mismo número y el mismo título, el panel no recibe ningún aviso de cambio y el mensaje sigue. «Iniciar» funciona (0,57 s) y lo quita (BL-57). |
| Clic en una pestaña recién abierta (a los 0,16 s) cuya página tarda 3 s en llegar | Queda como protegida | El clic llega sin dirección ni título, con la pestaña «cargando». Cuando la página carga no cambia nada, e «Iniciar» da el mensaje de página del navegador. Con otro clic queda bien y captura (0,31 s) (BL-58). |
| Clic en una pestaña ya cargada que va camino de otro sitio | Correcto | Llegan la dirección y el título de la página que se va. Con la nueva ya cargada, «Iniciar» pide el clic en el icono (0,33 s). |
| Clic en una pestaña ya cargada que va camino de otra página del mismo sitio | Correcto | «Iniciar» captura (0,36 s). El panel muestra el título de la página anterior (BL-54). |

Matices:

- **El service worker de un perfil ya usado.** Un perfil que ya tenía la extensión siguió con el service
  worker anterior (685 bytes) aunque la carpeta tenía el nuevo (765 bytes). Por eso una primera pasada dio
  45 de 50: las cinco que fallaron eran las de la página protegida. Al cargar la carpeta por segunda vez,
  Chrome lo sustituye y el modelo guardado sigue ahí. Desde ahora las comprobaciones miran, antes de
  empezar, que el service worker que corre es el compilado. Para quien usa la extensión es lo que ya dice
  el README: recargarla en `chrome://extensions` después de compilar.
- Con el modelo guardado, antes de los mensajes de «sin activar» y de «pestaña cerrada» el panel pasa unas
  décimas por «Descargando el modelo de voz…» (BL-55). Con el modelo sin descargar, esos dos avisos
  llegarían después de la descarga: es el orden de D5 y se recorre en la tarea 4.2.
- D9 dice que el cierre de la pestaña se detecta porque Chrome avisa. Aquí el panel pregunta a Chrome en
  lugar de esperar el aviso: el resultado es el mismo y no hace falta tener nada escuchando.
- El mensaje de «Chrome ha dejado de capturar» no está en la tabla de D9. Cubre que la pista termine sin
  que la pestaña se haya cerrado.
- Sin recorrer: la tienda de extensiones, el clic con el ratón en una página del navegador y el cierre del
  panel con su X (están en la lista de abajo). Todo es con la versión normal; la de desarrollo no se ha
  pasado por Chrome en esta tarea.
- Pruebas automáticas: 14 en `src/panel/capture-text.test.ts` y 4 nuevas en
  `src/panel/target-tab.test.ts` (ya son 27). Para comprobar que detectan errores se cambió el código de 23
  formas distintas, una cada vez: las 23 hicieron fallar alguna prueba. El cableado del panel no tiene
  pruebas automáticas: es lo que se ha recorrido en Chrome.

## 4.1 — El estado del panel

Fecha: 2026-11-25. Chrome 158.0.8127.37 sin ventana, la extensión compilada y un perfil que ya tiene Tiny
guardado. No se descarga nada. La pestaña capturada reproduce el audio de referencia. Una pasada completa,
con 38 comprobaciones cumplidas de 38. Antes se repitió la pasada de la tarea 3.4 con el panel nuevo: 51 de
51. Los escenarios de la spec, uno a uno, están en `docs/qa-manual.md`.

Un observador en la página del panel anota cada estado por el que pasa, cómo está «Limpiar» en cada uno,
los textos que va mostrando cada párrafo provisional y si aparece el aviso de «otra ventana». No cambia el
código de la extensión.

| Qué se mira | Resultado |
|---|---|
| De «Iniciar» a «Transcribiendo», con el modelo guardado | 0,36 s (0,72 s en la primera pasada) |
| Estados de una captura | «Preparando…» → «Transcribiendo» → «Deteniendo…» → listo. «Limpiar» apagado en los tres. |
| Corrección en su sitio | El mismo párrafo pasa de «But» a «You just go.», 1,8 s después del segundo fragmento definitivo. Nunca hay más de un párrafo provisional ni dos párrafos seguidos iguales. |
| «Detener» con un fragmento abierto | 82 ms hasta «Iniciar». Un fragmento definitivo más y nada provisional. |
| Texto tras dos capturas | Un bloque de 3 fragmentos, sin línea, y otro de 2, con una línea discontinua encima |
| Segunda captura, mientras no tiene texto | No se ve ninguna línea |
| «Iniciar» en una página del navegador, entre dos capturas | El aviso sale sin pasar por «Preparando…» y el texto no cambia |
| 10 s de captura en silencio | Ningún texto y sigue en «Transcribiendo». Al detenerla quedan los mismos bloques que antes. |
| «Limpiar» con texto y un aviso a la vista | Sin bloques, sin aviso, otra vez la frase del hueco y «Limpiar» apagado. Nada en marcha. |
| Captura después de limpiar | Un solo bloque, sin línea |
| Otro panel abierto durante la captura | Aviso de «otra ventana», con «Iniciar» y «Limpiar» apagados. 0,9 s después de «Detener» vuelve a ofrecer «Iniciar». |
| El aviso de «otra ventana» en el panel que captura | Ninguna vez en todo el recorrido |
| «Limpiar» con el panel a 360 y a 320 px | Pegado al final de la fila (a 344 y 304 px). No se mueve cuando aparece el texto del estado y la página no se sale de ancho. |
| Al final | Ninguna pestaña capturada y el bloqueo libre |

Matices:

- **La primera pasada dio 31 de 33**, y las dos que fallaron eran de la comprobación, no del panel. Una
  esperaba una corrección en las primeras frases del audio, que son tan cortas («And, um,», «You can't.»)
  que pasan a definitivo sin corregirse. La otra no contaba con que el panel dice «Descargando…» con el
  modelo ya guardado. Corregidas, 33 de 33; con el silencio de 10 s y el segundo panel añadidos, 38 de 38.
- Con el modelo guardado, cada «Iniciar» pasa unas décimas por «Descargando el modelo de voz: 1, 3, 35, 43
  y 51 de 51 MB» (BL-55). El panel anterior hacía lo mismo. Se decide en la tarea 4.2.
- Al terminar con un fragmento abierto, el texto definitivo es la última versión que da el motor al cerrar
  («You just get on it and then you'»), no letra por letra el provisional que se veía («You just go.»).
- El estado tiene tres cosas que D10 no nombra: «Deteniendo…», el intento que no empieza porque otra
  ventana ya captura y el intento que no empieza por otro motivo, con su texto.
- D10 nombra tres finales que nada produce todavía: descarga cancelada, descarga fallida y modelo que no
  arranca. Están en el estado, con pruebas automáticas, pero no se han visto en Chrome: llegan con la
  tarea 4.2.
- Sin recorrer: el fallo del motor a mitad de una captura (tarea 4.5). Todo es con la versión normal y sin
  ventana; la de desarrollo no se ha pasado por Chrome en esta tarea.
- Pruebas automáticas: 54 en `src/panel/panel-state.test.ts` y 6 nuevas en `src/panel/transcript.test.ts`
  (ya son 10). Para comprobar que detectan errores se cambió el código de 53 formas distintas, una cada
  vez. A la primera, 50 hicieron fallar alguna prueba; con tres comprobaciones más, las 53. El cableado
  del panel no tiene pruebas automáticas: es lo que se ha recorrido en Chrome.

## 4.2 — La secuencia de «Iniciar»

Fecha: 2026-11-27. Chrome 158.0.8127.37 sin ventana, la extensión compilada, un perfil vacío y el servidor
real de Moonshine. Cuatro pasadas sobre el mismo perfil, cerrando Chrome entre una y otra. Los escenarios de
la spec, uno a uno, están en `docs/qa-manual.md`.

| Pasada | Qué recorre | Comprobaciones cumplidas |
|---|---|---|
| 1 | Perfil vacío: sin conexión, progreso, «Cancelar», los tres cortes, reintento, modelo guardado y sin conexión | 35 de 36; la que falló, repetida aparte: 10 de 10 |
| 2 | Tras reiniciar: modelo dañado, «Volver a descargar», descarga empezada en los ajustes, pestaña sin permiso, tamaño elegido | 32 de 35; las tres que fallaron, repetidas aparte: 8 de 8 |
| 3 | Small elegido: descarga y captura con Small | 10 de 10 |
| 4 | Tras reiniciar con Small elegido | 6 de 6 |
| Tarea 3.4, repetida con el panel nuevo | Fin de la captura y pestañas que no se pueden capturar | 51 de 51 |
| Tarea 4.1, repetida con el panel nuevo | Texto del panel | 38 de 38 |

Las cuatro comprobaciones que fallaron a la primera eran de la comprobación, no del panel:

- Una preguntaba también a los workers del motor de los dos pasos anteriores, que Chrome estaba cerrando. El
  del paso en curso contestaba bien.
- Una esperaba que el panel cambiase el título al pasar la pestaña a otra página. No lo cambia: es el BL-54,
  ya anotado.
- Dos esperaban que el aviso desapareciese con el nuevo clic en el icono. Se queda hasta pulsar «Iniciar»: es
  el BL-57, ya anotado. Corregidas para mirar lo de esta tarea: que después de ese clic «Iniciar» transcribe.

| Qué se mira | Resultado |
|---|---|
| «Iniciar» sin conexión y sin modelo | Aviso y «Reintentar» a los 0,03 s. La única petición, la del primer fichero, falla sin respuesta. |
| Estados de una descarga | «Preparando…» (unos milisegundos) → «Descargando el modelo de voz…» → «N de 51 MB» → «Preparando…» → «Transcribiendo» |
| Progreso con la red a 2 MB/s | De 0 a 8 de 51 MB en 5,3 s, megabyte a megabyte y con «Cancelar». Mientras tanto, ninguna pestaña capturada; bloqueos tomados: el de la captura y el de la descarga de Tiny. |
| «Cancelar» a los 8 MB | «Iniciar» 1 ms después del clic, sin aviso. La petición en curso se corta y no hay ninguna más en 3 s. Quedan 2 ficheros guardados. |
| Corte con el modo sin conexión, a los 12 MB | Chrome termina el fichero en curso (35 de 51 MB) y falla al pedir el siguiente. Aviso y «Reintentar» 1,8 s después del corte. Quedan 3 ficheros. |
| Los datos dejan de llegar, a los 38 MB | 30,02 s hasta «…se ha cortado antes de terminar.» |
| El servidor no contesta (1 byte por segundo) | 30,01 s hasta el aviso de falta de conexión con el servidor |
| «Reintentar» con conexión | Pide solo los 4 ficheros que faltan (16 MB). «Transcribiendo» a los 3,5 s: 2,9 s de descarga y 0,6 s de «Preparando…». |
| De «Iniciar» a «Transcribiendo», con Tiny guardado | Entre 0,30 y 0,64 s en ocho arranques, tres de ellos sin conexión. Ninguna petición al servidor. |
| Sin conexión de verdad | `navigator.onLine` es falso y una petición de prueba al servidor del modelo falla desde la página y desde el worker del motor (`ERR_INTERNET_DISCONNECTED`) |
| Modelo dañado | Aviso y «Volver a descargar» a los 0,14 s, sin pasar por «Descargando» |
| «Volver a descargar», con la red a 8 MB/s | 7 peticiones, de 0 a 51 MB, «Transcribiendo» a los 7,2 s. El fichero dañado vuelve a medir 7 675 440 bytes. |
| Descarga empezada en los ajustes, a 0,7 MB/s | El panel se suma en 0,02 s y dice «44 de 51 MB», lo mismo que la fila de los ajustes. Una sola petición, la de los ajustes. «Transcribiendo» a los 11,7 s. |
| «Cancelar» en el panel, con la descarga de los ajustes | Panel listo en 0,02 s. La fila de los ajustes vuelve a «Pendiente de descarga» sin fallo y su petición queda cortada. |
| Pestaña sin permiso y modelo incompleto | El aviso llega cuando termina la descarga frenada (a los 6,7 y a los 10,3 s), no antes. El modelo queda guardado. |
| Small, primera vez | 165 489 086 bytes en 7 ficheros, en 20,1 s. «Transcribiendo» a los 20,8 s, con 0,7 s de «Preparando…». |
| De «Iniciar» a «Transcribiendo», con Small guardado | 0,63 s, y 0,73 s tras reiniciar Chrome |
| Primer texto desde que se reanuda el audio | Entre 1,2 y 1,9 s en nueve capturas, con Tiny y con Small; 0,6 s en otra. No es el retardo por palabra (tarea 4.4): el audio se reanuda donde se había parado. |
| Al final de cada pasada | Ninguna pestaña capturada y ningún bloqueo tomado |

Matices:

- **La pasada del 2026-11-26 se quedó parada y no dejó resultado.** El script daba una orden de red al worker
  del motor mientras Chrome lo cerraba, y esa orden no recibe respuesta nunca. No era de la extensión. La
  orden sobraba: el modo sin conexión de la página ya alcanza al worker. Desde entonces cada orden a Chrome
  tiene un límite y el script deja escrito por dónde va.
- Al pulsar «Iniciar» el panel dice «Preparando…» unos milisegundos antes de «Descargando…»: es el rato en
  que toma el bloqueo y mira qué hay guardado.
- Con el panel a 360 px, «Descargando el modelo de voz: 8 de 51 MB» ocupa dos líneas junto al botón (BL-65).
- Durante la descarga del panel, los ajustes dicen «Hay una transcripción en marcha» (BL-63).
- Con el modelo guardado el panel ya no dice «Descargando» en ningún arranque (BL-55).
- El worker del motor sigue apareciendo en las herramientas de Chrome unos 2 s después de «Detener». El
  código lo termina en el acto; el panel ya está listo y no queda nada capturando.
- Solo con pruebas automáticas, sin ver en Chrome: el límite de 15 s en la carga del motor (BL-50), la fila
  de los ajustes sin número hasta el primer aviso (BL-53), un «Cancelar» que llega justo al terminar la
  descarga y el cierre del panel a mitad de una descarga.
- Sin recorrer: el tamaño Medium, la falta de espacio, el servidor que responde con un error, y el panel y
  los ajustes esperando la misma descarga cuando falla. Todo es con la versión normal y sin ventana.
- Entre todas las pasadas se han bajado del servidor de Moonshine unos 350 MB: Tiny entero unas tres veces,
  parte en trozos, y Small una vez.
- Pruebas automáticas: 47 nuevas en `src/panel/start-sequence.test.ts`, con módulos simulados y el estado
  real del panel, y 18 más en `src/panel/panel-state.test.ts` (ya son 72). Para comprobar que detectan
  errores se cambió el código de 91 formas distintas, una cada vez. A la primera, 85 hicieron fallar alguna
  prueba; con cinco pruebas más, las 91. El cableado del panel no tiene pruebas automáticas: es lo que se ha
  recorrido en Chrome.

## 4.3 — La interfaz del panel

Fecha: 2026-11-28. Chrome 158.0.8127.37 sin ventana, la extensión compilada y un perfil que ya tiene Tiny
guardado. No se descarga nada. El panel mide 360 × 440 px, para que el texto desborde la vista en un minuto.
Pasada final: 33 comprobaciones cumplidas de 33. Después se repitieron las de las tareas 3.4 y 4.1 con el
panel nuevo: 51 de 51 y 38 de 38. Los escenarios, uno a uno, están en `docs/qa-manual.md`.

De la tarea ya estaban hechos el título de la pestaña, el aviso de solo inglés, el aspecto del texto
provisional y la vista que sigue al texto. Lo nuevo: el aviso de captura dice también que se transcribe en
este ordenador y que no se envía a ningún sitio, y hay un botón para volver al texto más reciente.

| Qué se mira | Resultado |
|---|---|
| Aviso de captura | Texto completo, entero dentro de la cabecera, por encima de la zona del texto. Desaparece 2 ms después del clic en «Detener» y 0,05 s después de cerrarse la pestaña. |
| Aviso de solo inglés | A la vista antes, durante y después de la captura. Ningún selector en el panel. |
| Lectura en directo | 257 lecturas en 65 s, con el texto pasando por 12 alturas distintas: la vista, siempre a 0 px del final |
| Subir a releer | Con la rueda del ratón. Llegan 61 letras nuevas en 3,6 s: la posición de la vista no cambia y no hay ningún desplazamiento. La distancia al final pasa de 274 a 289 px. |
| Botón «Ir al texto más reciente» | Aparece al subir; lleva a 0 px del final y desaparece. No aparece a 20 px del final. |
| Zona del texto que cambia de alto | Al quitarse el aviso de captura crece de 268 a 304 px; al cambiar el tamaño del panel pasa a 214 px. La vista sigue a 0 px del final. |
| «Iniciar» estando subido a releer | La vista va al final al empezar la captura (0 px) y el botón desaparece |
| Botón en panel estrecho | Entre los 105 y los 255 px a 360 de ancho; entre los 85 y los 235 a 320. La página no se sale de ancho. |
| Al final | Ninguna pestaña capturada y ningún bloqueo tomado |

Matices:

- **Hicieron falta cuatro pasadas.** La primera, con el botón recién hecho, dio 29 de 29. Al afinar que una
  captura nueva lleve la vista al final en el acto, la comprobación nueva falló dos veces por lo mismo: la
  vista bajaba, pero un instante después aparecía el aviso de captura, la zona del texto encogía 36 px y la
  última línea quedaba tapada hasta el siguiente texto. Era un defecto del panel, no de la comprobación. Ahora
  la vista se recoloca cada vez que el panel se repinta y cuando cambia el tamaño del panel.
- El botón flota sobre las últimas líneas visibles y tapa un trozo de una o dos mientras está a la vista
  (BL-66).
- El botón se ofrece siempre que la vista está a más de 40 px del final, también con la captura detenida. La
  spec lo pide cuando llega texto nuevo; así está ya puesto cuando llega.
- Sin pruebas automáticas nuevas: lo cambiado es cómo se pinta y cómo se desplaza la vista, y eso es lo
  recorrido en Chrome. Las 465 pruebas siguen en verde.
- Sin recorrer: desplazarse con el teclado o arrastrando la barra, en un Chrome con ventana. Todo es con la
  versión normal; la de desarrollo no se ha pasado por Chrome en esta tarea.

## 4.4 — El retardo a la vista

Fecha: 2026-11-28. Chrome 158.0.8127.37 sin ventana y la extensión compilada, con Tiny y Small ya guardados.
No se descarga nada. Los escenarios, uno a uno, están en `docs/qa-manual.md`.

| Pasada | Comprobaciones cumplidas |
|---|---|
| Captura normal con Tiny: el detalle antes, durante y después, y en una captura nueva | 13 de 13 |
| Small con 32 hilos ocupando el procesador | 11 de 11 |
| Tiny con 48 hilos | 11 de 11 |
| Medium con 16 hilos (2026-11-29) | 11 de 11 |
| Tareas 3.4, 4.1 y 4.3, repetidas con el panel nuevo | 51 de 51, 38 de 38 y 33 de 33 |

| Qué se mira | Resultado |
|---|---|
| Retardo que enseña el detalle, captura normal | Tiny: habitual 0,1 s (entre 0,1 y 0,3 según el momento), peor 0,5 o 0,6 s. Small: habitual 0,2 s, peor 0,5 s. |
| Lo mismo, medido palabra a palabra (tarea 1.8, Tiny) | Mediana 0,60 s; percentil 90, entre 1,04 y 1,16 s |
| Antes de capturar, y al empezar una captura | «Retardo: sin medir todavía.» y «Retardo habitual: sin texto todavía.» |
| Small con 32 hilos: cuándo sale el aviso | El retardo pasa de 3 s a los 4 s de ocupar el procesador; el aviso sale a los 13,5 s |
| Con el aviso a la vista, 8 s más de carga | Sigue en «Transcribiendo»; el peor retardo sube de 13,5 a 16,8 s |
| Al quitar la carga | El aviso se retira a los 9,1 s. Vuelve a llegar texto (de 88 a 464 letras en toda la pasada). |
| Tiny con 48 hilos | Aviso a los 57,7 s, sin sugerir tamaño, con el retardo habitual en 1,5 s. Se retira 1,1 s después de quitar la carga. En una pasada anterior: aviso a los 20,2 s, retirado solo con la carga puesta, al bajar el retardo de 3 s. |
| Small con 64 hilos, mantenidos | Aviso a los 12,9 s; a los 7 s, «El motor de transcripción ha fallado…» y fin de la captura. Nada en marcha. |
| Small con 16 y con 48 procesos de fuera de Chrome, 3 minutos | Sin aviso: habitual 0,5 s, peor 1,8 y 2,0 s |

Matices:

- **La cifra del detalle se queda corta, y ya se sabe cuánto.** Con Tiny dice 0,1 s de retardo habitual; la
  medición palabra a palabra da 0,60 s. La estimación cuenta lo que tarda el motor en procesar el audio que
  ya tiene. No cuenta la espera hasta la siguiente pasada del motor (cada 0,5 s), ni lo que el modelo tarda
  en escribir una palabra cuyo audio ya ha oído, ni lo que Chrome tarda en entregar el audio. Es lo que fija
  el diseño (D11), que ya avisaba de que se quedaría corta. Sirve para ver que el motor se retrasa, que es lo
  que dispara el aviso; no sirve como retardo real. El detalle lo dice y queda anotado en BL-67. La
  diferencia con los tres tamaños se mide en la tarea 5.2.
- **Cómo se ha forzado el aviso.** Este ordenador aguanta Small con el procesador ocupado por procesos de
  fuera de Chrome. Lo que sí deja atrás al motor son hilos ocupados dentro del propio Chrome de la prueba, que
  compiten con él de igual a igual. También se probó a bajar la prioridad de los procesos de ese Chrome
  (`taskpolicy`): frena también la página que mide, el retardo va a saltos (hasta 12,8 s) y no llega a
  estar 10 s seguidos por encima de 3.
- **Con el motor parado del todo, la captura termina por fallo del motor** a los 15 s (D2), unos segundos
  después del aviso de que el ordenador no da abasto. Pasó sin buscarlo en una de dos pasadas con 48 hilos y
  se repitió a propósito con 64. Anotado en BL-68.
- **Con Medium, un día después.** El 2026-11-28 el servidor del modelo dejó de aceptar conexiones desde esta
  red (BL-69) antes de poder descargarlo; de paso se vio en un caso real el límite de 30 s del panel. El
  2026-11-29 volvía a contestar: el panel descargó Medium (305 MB) y pasó a «Transcribiendo» a los 18,0 s
  de «Iniciar»; ya guardado, a los 1,0 s. Sin carga, este ordenador aguanta Medium: retardo habitual de 0,2
  a 0,3 s y peor de 0,5 a 0,6 s. Con 16 hilos ocupando el procesador, el aviso sale a los 13,4 s, con la
  sugerencia de tamaño; 8 s después la captura sigue y el peor retardo es de 16,8 s; al quitar la carga, el
  aviso se retira a los 8,1 s. Con 32 hilos Medium se para del todo: aviso a los 14,7 s y fin de la
  captura por fallo del motor 5,2 s después (BL-68).
- Una actualización de texto tardía vale como retardo durante 5 s si no llega otra. Es una concreción de la
  regla de D11, para que un texto tardío seguido de silencio no dispare el aviso. El valor es una elección.
- El panel se pone al día una vez por segundo, no con cada texto.
- Pruebas automáticas: 44 en `src/panel/delay.test.ts`, con el reloj y los temporizadores simulados. Para
  comprobar que detectan errores se cambió el código de 80 formas distintas, una cada vez. A la primera, 74
  de 81 hicieron fallar alguna prueba; de las 7 restantes, una estaba mal planteada y otra señalaba una
  línea que sobraba y se quitó. Con las pruebas ajustadas, las 80. El cableado del panel no tiene pruebas
  automáticas: es lo recorrido en Chrome.

## 4.5 — El fallo del motor

Fecha: 2026-11-28. Chrome 158.0.8127.37 sin ventana y la extensión compilada, con Tiny ya guardado. No se
descarga nada. El código es el de las tareas 3.1, 4.1 y 4.2: en esta tarea no cambia; se recorre en Chrome
terminando a mano el worker del motor. Los escenarios, uno a uno, están en `docs/qa-manual.md`.

| Pasada | Comprobaciones cumplidas |
|---|---|
| El worker muere durante una captura; volver a iniciar; «Detener» con el motor muerto; muerte en silencio | 20 de 20 |
| La misma, repetida | 20 de 20 |

| Qué se mira | Resultado |
|---|---|
| De terminar el worker a que el panel lo da por caído | 15,17 s las dos veces. Con la llamada en silencio, 15,16 y 15,15 s |
| Mientras tanto | «Transcribiendo», sin texto nuevo. El peor retardo del detalle sube hasta 15,1 s |
| Aviso de que el ordenador no da abasto | Sale entre 13,9 y 14,9 s después de terminar el worker: entre 0,3 y 1,3 s antes del fallo |
| Al darlo por caído | Listo, con «Iniciar» y el aviso del fallo. Sin captura, sin bloqueo y sin worker. 7 s después, igual |
| Texto | El definitivo no cambia; la frase abierta («Ah,») pasa a definitiva |
| «Iniciar» tras el fallo | «Transcribiendo» a los 0,37 y 0,45 s, con un worker nuevo (la primera captura, 0,42 s) |
| Separación entre los dos bloques | Línea discontinua de 1 px, con 12 px de margen y 12 px de relleno |
| «Detener» 3 s después de terminar el worker | La pestaña deja de estar capturada en menos de 1 s; el panel sigue en «Deteniendo…» 15,1 s |

Matices:

- **Cómo se termina el worker.** Con `self.close()` ejecutado dentro del worker por el protocolo de
  depuración. En la tarea 3.1 se terminó desde la página, con `terminate()`, en un laboratorio. Para la
  página es lo mismo: ningún error y ninguna respuesta más.
- **El aviso de que el ordenador no da abasto sale justo antes del fallo.** Un motor muerto acumula audio
  sin recoger, que es lo que mide el retardo: a los 3 s pasa del límite y 10 s después sale el aviso. El
  fallo llega a los 15 s. Las dos reglas hacen lo que dice el diseño; es el mismo cruce de BL-68.
- **«Detener» con el motor muerto tarda 15 s.** El audio se corta en el acto, pero el panel espera a que el
  motor conteste a la orden de detener, y un worker muerto no contesta: se queda en «Deteniendo…» hasta el
  límite de 15 s. Luego queda listo sin decir nada, porque el fin lo pidió el usuario. Anotado en BL-70.
- **El texto que se cierra al terminar cuenta como una actualización más del retardo.** Por eso, tras
  «Detener» con el motor muerto, el detalle dice «Peor: 18,1 s»: es lo que tardó en cerrarse la frase.
- **Sin recorrer en Chrome:** las otras dos formas de fallo (Moonshine avisa de un error, o una llamada al
  worker devuelve un error). Solo tienen pruebas automáticas (tarea 3.1).
- Pruebas automáticas: las del estado ya existían (tareas 4.1 y 4.2): el fin por fallo conserva el texto y
  lo explica, la frase abierta pasa a definitiva y la captura siguiente va en un bloque aparte. Se añade
  una, con tres casos: tras una captura que termina sola el botón vuelve a ser «Iniciar». Se comprobó que
  detecta el error cambiando el código a propósito. Total: 500 pruebas unitarias.

## 4.6 — El registro de diagnóstico y lo que queda guardado

Fecha: 2026-11-28. Chrome 158.0.8127.37 sin ventana y la extensión compilada, con Tiny y Small ya guardados.
No se descarga nada. Lo que se mira, punto por punto, está en `docs/qa-manual.md`.

| Pasada | Comprobaciones cumplidas |
|---|---|
| Captura con Small: lo guardado, la consola y el disco | 20 de 20, dos veces (la primera, 19 de 19, sin el control del disco) |
| La misma con Tiny | 20 de 20 |
| Tareas 3.4, 4.1, 4.3 y 4.5, repetidas con el panel nuevo | 51 de 51, 38 de 38, 33 de 33 y 20 de 20 |

| Qué se mira | Resultado |
|---|---|
| Líneas del registro en una captura de 17 s | Cuatro: `start`, `capture-started`, `stop` y `ended` |
| La última, con Small | `ended reason=stopped seconds=17.9 captureSeconds=17.1 textUpdates=21 fragments=7` |
| De «Iniciar» a la captura, según el registro | 0,7 s con Small y 0,4 s con Tiny |
| Párrafos del panel y fragmentos del registro | 7 y 7 |
| Otras líneas en la consola del panel | Ninguna |
| Consola del worker del motor, de sus 8 hilos y del service worker | Ninguna línea, con Small y con Tiny |
| `storage.local` | `modelSize: small`. En el perfil de Tiny, vacío: nunca se eligió tamaño |
| `storage.session` | La pestaña objetivo: su número y su título |
| Lo demás (`storage.sync`, `localStorage`, `sessionStorage`, cookies, IndexedDB) | Vacío |
| Caché | Solo `moonshine-models-v1`, con los 7 ficheros del modelo |
| Frases transcritas en el disco, con Chrome cerrado | Ninguna de las 3, en 859 ficheros (637 MB) con Small y en 1 037 (747 MB) con Tiny |
| Control de esa búsqueda | El título de la pestaña sí aparece: en el historial y en la caché de Chrome |

Matices:

- **Qué escribe el registro.** Una línea por cada paso entre «Iniciar» y el fin: el tipo de evento, motivos
  de una lista cerrada (por qué terminó, por qué falló la descarga) y números (segundos, megabytes,
  cuántas veces llegó texto y cuántos fragmentos quedaron cerrados). El avance de la descarga y los
  eventos de texto no dan línea: solo se cuentan.
- **El registro ve pasar los eventos de texto, pero de ellos solo cuenta cuántos llegan.** Lo que no es de
  la lista sale como `unknown`, y lo que no es un número, como cero. Las pruebas le pasan frases por todos
  los sitios por donde podrían entrar y comprueban que ninguna palabra sale.
- **No lleva el detalle técnico de los fallos** (qué fichero, qué respondió el servidor, el mensaje de
  Chrome). Es lo que fija el diseño (D13) y lo que permite comprobarlo con una prueba. Anotado en BL-71.
- **Solo anota lo que pasa en el panel entre «Iniciar» y el fin.** «Limpiar», el cambio de pestaña y la
  página de ajustes no escriben nada.
- **Moonshine envía a la consola lo que su módulo nativo escriba como error.** En estas pasadas no ha
  escrito nada. Es código de terceros y la prueba de «único punto» no lo cubre. Anotado en BL-72.
- **El título de la pestaña sí se guarda:** en `storage.session`, hasta cerrar Chrome, y en el historial de
  Chrome. No es texto transcrito.
- **La búsqueda en disco** se hace con Chrome ya cerrado (con la señal de terminar), al menos 7 s después
  de «Detener». Busca las frases enteras de tres palabras o más, en UTF-8 y en UTF-16. No busca texto
  comprimido.
- Pruebas automáticas: 32 en `src/panel/diagnostic-log.test.ts`. Una recorre el código propio (`src/`,
  `entrypoints/` y `public/`, sin Moonshine) y comprueba que solo el registro escribe en la consola, en un
  único sitio. Para comprobar que detectan errores se cambió el código de 50 formas, una cada vez: 48
  hicieron fallar alguna prueba a la primera y, con dos pruebas más, las 50. Total: 544 pruebas.

## 4.7 — Los escenarios que faltaban, la memoria del motor y el README desde una copia limpia

Fecha: 2026-11-29. Chrome 158.0.8127.37 sin ventana y la extensión compilada. Los escenarios, uno a uno,
están en `docs/qa-manual.md`, que desde esta tarea tiene los 60 de las tres specs. Que figuran los 60 se ha
comprobado con un script que busca el nombre de cada escenario de las specs entre las filas de la lista.

**Los once escenarios que faltaban** (inicio de la captura, pestaña objetivo, audio de la llamada, texto
mientras se habla, red y conexión). Una sola captura de 66 s con Tiny ya guardado, sin descargar nada.

| Pasada | Comprobaciones cumplidas |
|---|---|
| Primera | 23 de 25. Los dos fallos eran de la prueba (ver los matices) |
| Segunda, con la prueba corregida | 25 de 25 |

| Qué se mira | Resultado |
|---|---|
| Panel abierto sin pulsar «Iniciar», 4 s | Sin captura, sin bloqueo, sin motor, sin audio hacia la salida y sin peticiones |
| De «Iniciar» a «Transcribiendo» | 0,38 s |
| Lo que el panel manda a la salida, con un tono de 440 Hz en la pestaña | Valor eficaz entre 0,1760 y 0,1775 en 20 lecturas (el del tono es 0,1768). Una sola vía, a 48 000 Hz |
| Reloj de audio de la pestaña frente al reloj real | Se separan 3,6 ms al empezar la captura y 23,8 ms al detenerla |
| Chrome da la pestaña por audible y sin silenciar | Antes, durante y después de la captura |
| Texto con voz, leyendo el panel cada 0,1 s durante 25 s | 41 cambios; en 25 lecturas la frase abierta ha crecido sin cerrarse. 392 letras y 8 frases |
| Otra pestaña a la vista, 8 s | Sigue capturada la de la llamada; de 392 a 549 letras |
| Clic en el icono desde la otra pestaña, 8 s | Una pestaña capturada y un bloqueo; de 549 a 717 letras; el panel no cambia de título |
| Peticiones de «Iniciar» a «Transcribiendo» | 38, todas a ficheros de la propia extensión: 19 del panel, 18 del worker del motor y 1 del procesador de audio |
| Peticiones con la captura en marcha (66 s) | Ninguna |
| Sin conexión a mitad de la captura, 15 s | Sigue en «Transcribiendo», sin aviso; de 717 a 971 letras |
| «Detener» | La vía de audio del panel se cierra y la pestaña deja de estar capturada |

**Memoria que ocupa el motor.** Memoria residente (`ps`) de los procesos de Chrome que llevan las páginas
de la extensión: el panel, con el motor dentro, los ajustes y el service worker. Una pasada por tamaño, con
45 s de voz.

| Momento | Tiny | Small | Medium |
|---|---|---|---|
| Panel abierto, sin capturar | 202 MB | 208 MB | 191 MB |
| Al empezar a transcribir | 508 MB | 867 MB | 1 362 MB |
| A los 5 s de voz | 460 MB | 881 MB | 672 MB |
| A los 15 s | 467 MB | 885 MB | 673 MB |
| A los 30 s | 395 MB | 724 MB | 725 MB |
| A los 45 s | 397 MB | 724 MB | 732 MB |
| 5 s después de «Detener» | 188 MB | 187 MB | 174 MB |
| 20 s después | 185 MB | 156 MB | 177 MB |

**El README, seguido desde una copia limpia.** Una carpeta nueva con solo los ficheros versionados (91),
sin `node_modules`, sin compilación y sin el audio de referencia; y un perfil de Chrome vacío.

| Paso del README | Resultado |
|---|---|
| `npm install` | 153 paquetes en 3 s (ya estaban en la caché de npm de este ordenador), sin avisos de seguridad |
| `npm run build` | Compila; la extensión ocupa 14 MB |
| Cargarla y hacer clic en el icono | El panel se abre con el título de la pestaña y «Iniciar» |
| Primer «Iniciar» | Descarga Tiny (51 MB en 7,2 s), con «Cancelar» a la vista, y pasa sola a «Transcribiendo» a los 7,8 s |
| Texto | 201 letras y 5 frases a los 14,6 s, con el aviso de captura |
| «Detener» y otro «Iniciar» | «Transcribiendo» a los 0,3 s, sin descargar; el texto nuevo va en otro bloque |
| Comprobaciones | 9 de 9 |
| `npm test` en la copia limpia | 543 pruebas pasan y 1 se salta: la que compara el recorte de la frase de calentamiento con el audio de referencia, que en una copia limpia no está |

Matices:

- **Los dos fallos de la primera pasada eran de la prueba.** Uno contaba el service worker como si fuera
  el motor. El otro esperaba texto nuevo durante un silencio de 18 s que tiene el audio de referencia (del
  segundo 29 al 48); desde entonces se usa el tramo del 48 al 172.
- **El audio está medido, no escuchado.** Lo que el panel manda a la salida es igual al tono de la pestaña,
  pero nadie lo ha oído salir del altavoz. Eso es de la tarea 5.4.
- **La memoria es una sola medida por tamaño**, y de todo el proceso de la extensión, no solo del motor. Lo
  que añade el motor es la diferencia con el panel abierto: de 0,2 a 0,3 GB con Tiny y de 0,5 a 0,7 GB con
  Small y Medium, con un pico de 1,2 GB al cargar Medium. El diseño daba de 0,5 a 0,9 GB con Tiny, medido
  de otra forma antes de construir la extensión. Al detener, la memoria vuelve a la de antes.
- **La medición del retardo no se ha repetido.** En la lista figura con el resultado de la tarea 1.8; con
  la extensión terminada se mide en la tarea 5.2.
- **«Cargar descomprimida» se hace por el protocolo de depuración**, no con el ratón en
  `chrome://extensions`. El usuario la cargó a mano el 2026-11-20.
- La pestaña de prueba de la copia limpia reproduce el audio de referencia de este ordenador: en la copia
  limpia no hay ninguno, y el README dice que para probar vale cualquier vídeo en inglés.

## 5.1 — Los 60 escenarios con la extensión terminada

Fecha: 2026-11-30. Chrome 158.0.8127.37 sin ventana y la extensión compilada ese día para producción. El
resultado de cada escenario está en `docs/qa-manual.md` («Recorrido completo con la extensión terminada»):
cumplen 59 y el que queda, la medición del retardo, es la tarea 5.2.

«Desde cero» son dos perfiles de Chrome nuevos y vacíos. El primero empieza por los ajustes; el segundo,
por un «Iniciar» sin conexión y sin modelo. La carga con Medium es la excepción: usa el perfil de la tarea
4.4, que ya lo tenía descargado, para no bajar otros 305 MB.

| Pasada | Perfil | Comprobaciones cumplidas |
|---|---|---|
| Ajustes | Primero, vacío | 19 de 19 |
| Panel: texto, fin de la captura y páginas que no se pueden capturar | Primero | 20 de 20 (la primera vez, 18 de 20) |
| Interfaz | Primero | 33 de 33 |
| Captura y red | Primero | 25 de 25, cuatro veces (la primera, 24 de 25) |
| Fallo del motor | Primero | 20 de 20 |
| Retardo | Primero | 13 de 13 |
| Carga con Tiny (48 hilos) | Primero | 11 de 11 |
| Lo guardado y la consola (no es un escenario) | Primero | 20 de 20 |
| Descarga 1: sin conexión, progreso, «Cancelar», cortes y reintento | Segundo, vacío | 36 de 36 |
| Descarga 2: reinicio, modelo dañado, descarga compartida con los ajustes | Segundo | 35 de 35 |
| Small: elegirlo, descargarlo y transcribir con él | Segundo | 10 de 10 |
| Small, tras reiniciar Chrome | Segundo | 6 de 6 |
| Carga con Small (32 hilos) | Segundo | 11 de 11 |
| Carga con Medium (16 hilos) | El de la tarea 4.4 | 11 de 11 |

| Qué se mira | Resultado |
|---|---|
| Ajustes: aparece el aviso de tamaño más lento | 22 a 24 ms después de elegir |
| Ajustes: «Cancelar» con 8 de 51 MB | La fila vuelve a «Pendiente de descarga» en 2 ms; quedan 2 ficheros de 7 y no se pide nada más |
| Ajustes: «Descargar ahora» con la red a 8 MB/s | 8,4 s, contando megabyte a megabyte (49 valores distintos) |
| Ajustes ya abiertos, al empezar una captura | Se desactivan a los 0,58 s de pulsar «Iniciar». Abiertos durante la captura, desde el primer momento (23 ms) |
| Ajustes, al terminar la captura | Vuelven a estar disponibles a los 0,30 y 0,42 s |
| De «Iniciar» a «Transcribiendo», con Tiny guardado | Entre 0,29 y 0,58 s, en ocho arranques |
| Texto con voz, 40 s | 68 cambios, 14 frases cerradas, 36 correcciones en su sitio. Ninguna frase duplicada y ningún texto cerrado que cambie |
| Aspecto del texto | Abierto: cursiva y gris. Cerrado: normal y claro |
| «Detener» con una frase abierta | Panel listo a los 68 ms. La frase «I better want to.» queda cerrada como «A better one or something.» |
| La pestaña pasa a otra página y luego a otro sitio | La captura sigue: de 130 a 259 letras. El panel conserva el título de la primera página (BL-54) |
| Se cierra la pestaña capturada | Panel listo a los 0,14 s, con su aviso |
| Página del navegador (`chrome://version`) | Aviso en el acto (1 ms), sin pasar por «Preparando…» |
| Pestaña que ha cambiado de sitio tras el clic | Aviso a los 0,24 s. Con otro clic en el icono, «Transcribiendo» a los 0,29 s |
| Se cierra el panel | Captura y bloqueo libres a los 60 ms; la página desaparece a los 0,42 s. Reabierto, sin texto |
| Primer «Iniciar» sin conexión y sin modelo | Aviso y «Reintentar»; el paso entero, con otro intento sin conexión, dura 0,16 s |
| Datos que dejan de llegar, y servidor que no contesta | El panel deja de esperar a los 30 s las dos veces (los pasos enteros duran 34,0 y 30,0 s) |
| Small: descarga y arranque | 165 489 086 bytes; 12,9 s el paso entero |
| Motor terminado a mano | Fallo a los 15,17 s; en silencio, 15,19 s. «Iniciar» después: 0,36 s |
| Retardo que enseña el detalle, con Tiny | «Retardo habitual: 0,1 s. Peor: 0,6 s.» |
| Aviso de carga con Tiny, Small y Medium | A los 70,1, 16,3 y 13,6 s. Se retira 2,1, 8,1 y 8,1 s después de quitar la carga |
| Audio que el panel manda a la salida | Entre 0,1760 y 0,1775 (el tono es 0,1768) |
| Reloj de audio de la pestaña al detener | Salta una vez entre 24 y 51 ms (siete pasadas, dos de ellas del día anterior). Antes y después va a la par |
| Peticiones con la captura en marcha (66 s) | Ninguna |
| Frases transcritas en el disco | Ninguna, en 812 ficheros (468 MB) |

Matices:

- **Parte de las pruebas hubo que escribirlas otra vez.** El 2026-11-30 la limpieza de la carpeta temporal
  del sistema borró los scripts de las tareas 3.4 y 4.1 y la librería común; los de las tareas 2.4 y 2.5 ya
  se habían perdido antes. Los 24 escenarios que cubrían se recorren ahora con un script nuevo (las pasadas
  «Ajustes» y «Panel»). El resto, con los scripts de las tareas 4.2 a 4.7. Anotado en BL-75.
- **Las dos pasadas que no salieron completas a la primera fallaron por la prueba.** En «Panel», el script
  hacía clic en el icono 0,3 s después de pedir el cierre del panel, antes de que desapareciera, y el
  panel seguía abierto con su texto (BL-74). En «Captura y red», el límite para el reloj de audio al
  detener era de 50 ms y salió 51.
- **Al detener, el reloj de audio de la pestaña da un salto.** Se afinó la prueba para saber de qué era:
  antes de detener va a la par del reloj real (0,4 y 4,3 ms en 3 s), al detener se separa de golpe entre 24
  y 51 ms, y después vuelve a ir a la par (menos de 5 ms en 5 s). La pestaña no se para, pero el salto puede
  oírse. Queda para la llamada real de la tarea 5.4 (BL-73).
- **Con Medium no se parte de cero.** Las demás pasadas descargan lo que necesitan: Tiny entero unas ocho
  veces, entre las dos tandas, y Small una.
- **Sin recorrer aquí:** lo de siempre sin ventana (el clic con el ratón, la X del panel, oír el audio) y la
  medición del retardo, que es la tarea 5.2.
- `chrome://extensions`, `chrome://newtab` y `chrome://settings` se vieron en la tarea 3.4; aquí, solo
  `chrome://version`.

## 5.2 — El retardo con la extensión terminada

Fecha: 2026-11-30. Chrome 158.0.8127.37 sin ventana y la versión de desarrollo de la extensión terminada
(`npm run build:dev`), que es la única que anota a qué hora aparece cada palabra. Se sigue lo que dice el
README: la página del audio de referencia, clic en el icono, «Iniciar», «Reproducir» y, al acabar los 5
minutos, «Detener». El motor actualiza cada 0,5 s, que es lo que trae. Cinco pasadas seguidas, sin nada más
en marcha. Cómo se mide cada cosa está en la sección 1.7 y 1.8.

**El objetivo de la spec se cumple:** con Tiny, al menos el 90 % de las palabras dentro de 1,5 segundos.

| Tamaño | Pasada | Dentro de 1,5 s | Mediana | Percentil 90 | Perdidas | Bien reconocidas | Procesador |
|---|---|---|---|---|---|---|---|
| **Tiny** | 1 | **95,5 %** | 0,59 s | 1,04 s | 10,1 % | 643 de 807 | 0,7 núcleos |
| **Tiny** | 2 | **94,9 %** | 0,61 s | 1,02 s | 10,7 % | 656 de 802 | 0,7 núcleos |
| **Tiny** | 3 | **95,0 %** | 0,62 s | 1,08 s | 10,1 % | 639 de 807 | 0,8 núcleos |
| Small | 1 | 95,9 % | 0,77 s | 1,20 s | 10,8 % | 719 de 801 | 1,7 núcleos |
| Medium | 1 | 77,0 % | 1,06 s | 2,02 s | 11,0 % | 737 de 799 | 2,6 núcleos |

**La diferencia con la estimación en vivo** (lo que enseña el detalle «Diagnóstico» al acabar el audio):

| Tamaño | Retardo habitual en vivo | Mediana medida | La estimación se queda corta en | Peor en vivo | Percentil 90 medido |
|---|---|---|---|---|---|
| Tiny | 0,1 s | 0,59 a 0,62 s | 0,5 s | 0,6 a 0,8 s | 1,02 a 1,08 s |
| Small | 0,2 s | 0,77 s | 0,6 s | 1,2 s | 1,20 s |
| Medium | 0,4 s | 1,06 s | 0,7 s | 3,1 s | 2,02 s |

Matices:

- **Tiny cumple con margen y sale como en la tarea 1.8** (entre el 93,5 y el 95,3 % entonces): lo construido
  después no ha añadido retardo.
- **Small también llega; Medium, no.** Con Medium solo el 77 % de las palabras aparece dentro de 1,5 s en
  este ordenador, sin nada más en marcha. La spec solo exige el objetivo con Tiny, y los ajustes ya avisan
  de que Small y Medium son más lentos. No salió el aviso de que el ordenador no da abasto: el peor retardo
  en vivo fue de 3,1 s, y no estuvo 10 s seguidos por encima de 3.
- **Los tamaños mayores reconocen mejor:** de las palabras emparejadas, escriben igual que la referencia el
  79 al 82 % con Tiny, el 90 % con Small y el 92 % con Medium.
- **La estimación en vivo se queda corta entre 0,5 y 0,7 s, con los tres tamaños.** Es el dato que pedía
  BL-67.
- **Palabras perdidas: alrededor del 10 %, con cualquier tamaño.** Como en la tarea 1.8, casi todas se dicen
  mientras habla otra persona.
- **El máximo no se da** porque no es fiable (18,7 a 18,9 s en las cinco pasadas): es el emparejado de dos
  palabras a los lados del silencio de 18 s, como se explica en la sección 1.7 y 1.8.
- Hasta que la palabra queda escrita como al final, con sus correcciones: dentro de 1,5 s el 87,5 a 89,1 %
  con Tiny, el 92,0 % con Small y el 68,6 % con Medium.
- **Procesador** es el uso que da `ps` para los procesos de la extensión, en media de una lectura cada 5 s.
  Es orientativo y no se mide igual que en la tarea 1.8.
- El margen del reloj de la página fue de 16 a 51 ms. De «Iniciar» a «Transcribiendo»: 0,3 y 0,6 s con Tiny
  ya guardado.
- **La versión de desarrollo es otra extensión para Chrome** y no comparte lo guardado con la normal: la
  medición descargó sus propios modelos (Tiny, Small y Medium, 521 MB).
- Las mediciones no están en el repositorio: contienen el texto transcrito del audio de referencia.

## 5.3 — Red y arranque sin conexión

Fecha: 2026-11-30. Chrome 158.0.8127.37 sin ventana y la extensión compilada para producción, con Tiny ya
guardado. Lo anotado en `docs/qa-manual.md` es lo mismo, por escenario.

| Qué se mira | Resultado |
|---|---|
| Pasada | 29 comprobaciones de 29 |
| A quién se le escucha la red | Al panel, al service worker, al worker del motor, a sus 8 hilos y al procesador de audio, desde antes de que arranquen |
| Primera captura, 66 s: peticiones fuera de la extensión desde «Iniciar» | Ninguna |
| De «Iniciar» a «Transcribiendo» | 38 peticiones, todas a ficheros de la propia extensión |
| Con la captura en marcha | Ninguna petición, de ningún tipo |
| Sin conexión a mitad de esa captura, 15 s | Sigue transcribiendo, sin aviso |
| Segunda captura, empezada sin conexión | «Transcribiendo» a los 0,29 s, sin ningún aviso; el texto sigue creciendo durante 20 s |
| Peticiones de esa segunda captura | 21 al empezar, todas a ficheros de la propia extensión. Con la captura en marcha, ninguna |
| Que está sin conexión de verdad | Una petición de prueba al servidor del modelo falla, antes de «Iniciar» y a mitad de la primera captura |
| Consola del worker del motor y de sus hilos (BL-72) | Ninguna línea, en la pasada «Lo guardado y la consola» de la tarea 5.1 |

Matices:

- «Sin conexión» es el modo sin conexión de las herramientas de Chrome, no el Wi-Fi apagado.
- Empezar sin conexión se vio también en la tarea 5.1 con el otro perfil: con Tiny tras una descarga recién
  hecha, y con Small después de quitar el Tiny de lo guardado.
- Las peticiones a ficheros de la propia extensión son la carga del código de Moonshine: no salen del
  ordenador.

## Traducción — primeras comprobaciones (change `traduccion-en-vivo`, tareas 1.1 y 1.2)

2026-11-30, Chrome 158 sin ventana, extensión compilada y el tramo 48–172 s del audio de referencia.

| Qué se miró | Resultado |
|---|---|
| El traductor de Chrome dentro del panel de la extensión | Existe sin tocar el manifest y traduce: «Good morning, how are you?» → «Buenos días, ¿cómo estás?» |
| Paquete inglés → español | 101 MB en el perfil (carpeta `TranslateKit`) más 78 MB de copia de instalación; con esta conexión, entre 2 y 4 s de descarga |
| Recorrido de 24 comprobaciones en un perfil sin el paquete (Small) | 24 de 24. El panel enseña «Descargando la traducción: N %»; primera traducción a los 4,0 s de «Iniciar» |
| El mismo recorrido con el paquete ya descargado (Tiny) | 24 de 24. Solo «Preparando la traducción…», sin descarga; primera traducción a los 3,9 s, al cerrarse la primera línea |
| Del cierre de una línea a su traducción a la vista | mediana 10 y 15 ms, máximo 49 y 50 ms (13 líneas en cada pasada). La spec pide 0,5 s como mucho |
| Cada traducción es la de su línea | 15 de 15 en cada pasada, comparando con la misma línea traducida aparte; también después de «Limpiar» |
| Crear el traductor sin clic, con el paquete ya descargado | Funciona, en una página recién abierta y sin ninguna interacción |

El recorrido mira: que la captura empieza sin esperar a la traducción, lo que dice el panel mientras el
traductor se prepara, que cada traducción queda justo debajo de su línea y con su idioma marcado, el tiempo
del cierre a la traducción, «Detener» con una línea abierta (no queda ninguna sin traducir), una segunda
captura (el texto anterior conserva sus traducciones), y «Limpiar» seguido de otra captura (ninguna
traducción vieja se cuela en las líneas nuevas).

**Hallazgo: la primera vez, Chrome a veces rechaza la petición del traductor.** En 2 de las 4 primeras
veces (perfiles sin el paquete), `Translator.create()` se rechazó con `NotSupportedError: Unable to create
translator for the given source and target language.`, sin ningún aviso de progreso; en la que se midió,
a los 2,3 s, y 0,3 s después Chrome ya daba el paquete por disponible. En las otras 2, la petición siguió
adelante con sus avisos de progreso. No sé de qué depende. Con el primer código, el panel decía «No se ha
podido preparar la traducción» y no traducía hasta el siguiente «Iniciar».

Arreglo: tras un rechazo, el adaptador pregunta cada 250 ms si el paquete ya está (durante 3 s, o 2 minutos
si Chrome dice que lo sigue descargando) y entonces lo pide otra vez. Comprobado en Chrome forzando ese
mismo rechazo 7 s después del clic: el segundo intento deja listo el traductor y las líneas escritas
mientras tanto se traducen (en la pasada del fallo inicial, las 13 líneas escritas antes se tradujeron
todas al quedar listo).

Sin comprobar todavía:

- Una descarga lenta por el camino del rechazo: el panel diría «Preparando la traducción…» sin porcentaje
  (BL-80).
- Sin conexión, los avisos de fallo con reintento (tarea 2.2) y otros idiomas de destino (tarea 2.3).
- En un Chrome con ventana: lo prueba el usuario.

## Traducción — la línea abierta (change `traduccion-en-vivo`, tarea 2.1)

2026-12-01, Chrome 158 sin ventana, extensión compilada, Tiny, el paquete inglés → español ya descargado
y el tramo 48–172 s del audio de referencia: una captura de algo más de un minuto, 21 líneas.

| Qué se miró | Resultado |
|---|---|
| Recorrido de 20 comprobaciones | 20 de 20 |
| Líneas con traducción provisional mientras estaban abiertas | 21 de 21 |
| Textos distintos de las líneas abiertas que llegaron a tener su traducción a la vista | 95 de 95 |
| Versiones de la traducción provisional en la línea más larga | 12 |
| De un texto nuevo de la línea abierta a una traducción que ya lo incluye | mediana 15 ms, percentil 90 de 34 ms |
| Del cierre de la línea a su traducción definitiva | mediana 12 ms, máximo 81 ms (21 líneas). La spec pide 0,5 s como mucho |
| Llamadas al traductor en la captura | 225, siempre de una en una; mediana 12 ms, máximo 80 ms |

El recorrido mira, además: que la traducción provisional va justo debajo de la línea abierta y con su
mismo aspecto (gris y cursiva), y la definitiva en otro color y sin cursiva; que cada traducción
provisional es la de un texto que esa línea tuvo (cada texto se tradujo aparte para comparar) y que nunca
se enseña una más antigua después de otra más reciente; que la definitiva es la de la línea cerrada y ya no
cambia; que después de la definitiva no vuelve a salir una provisional; y que con «Detener» la línea
abierta se cierra, recibe su definitiva y no queda nada provisional.

Un ejemplo de lo que se ve bajo una línea mientras se alarga: «Pero» → «producción de una producción de» →
«Producción de mando a distancia.» → «La producción de control remoto para mí es eso.», y al cerrarse,
«La producción de control remoto para mí es que,».

Nota sobre la medición: en las dos primeras pasadas, la comprobación del cierre daba esperas de 0,5 a
1,1 s en unas pocas líneas. Era un fallo del guion de prueba: cuando la definitiva tiene el mismo texto que
la última provisional solo cambia el estilo, y el guion no vigilaba ese cambio. Con el guion corregido no
aparece, y ninguna llamada al traductor pasó de 80 ms.

Sin comprobar todavía: el retardo contra el objetivo de 2 s por palabra, y el procesador y la memoria con
el traductor trabajando a este ritmo (tarea 3.1); y si tanta reescritura bajo la línea abierta molesta al
leer, que solo lo puede decir una persona (para eso está el ajuste `PROVISIONAL_AFTER_MS`, BL-77).

## Traducción — fallos y reintento (change `traduccion-en-vivo`, tarea 2.2)

2026-12-01, Chrome 158 sin ventana, versión de desarrollo de la extensión, Tiny y el tramo 48–172 s del
audio de referencia. Tres pasadas, cada una en un perfil con el modelo de voz guardado.

| Pasada | Resultado | Lo que se vio |
|---|---|---|
| La conexión se corta al empezar la captura, perfil sin el paquete | 22 de 22 (con la del fallo forzado) | «Transcribiendo» a los 0,5 s de «Iniciar»; ahí se pone en pausa el proceso de red de ese Chrome. El panel dice «Preparando la traducción…» y, a los 30,1 s, «No se ha podido preparar la traducción. La primera vez hace falta conexión…», con «Reintentar la traducción». Mientras tanto se escriben 12 líneas, sin traducción |
| Reintento con la conexión recuperada (misma pasada) | — | «Preparando…», «Descargando la traducción: 0 % … 99 %», y la primera traducción a los 3,5 s del clic. Las líneas escritas sin conexión reciben su traducción: 15 de 15 coinciden con la de su línea traducida aparte |
| Fallo forzado a mitad de la captura (misma pasada) | — | El traductor empieza a rechazar todo: 2 intentos y, a los 0,26 s, «La traducción se ha detenido. El texto original sigue apareciendo.» y «Reintentar la traducción». En 8 s más no hay ningún otro intento, la captura sigue (2 líneas nuevas), las 15 traducciones que había se conservan y no queda ninguna provisional. Tras el reintento, todo traducido en 0,05 s; al final, 18 de 18 líneas con su traducción |
| El paquete no se puede descargar desde el primer momento (`--disable-component-update`), perfil sin el paquete | 8 de 8 | La captura empieza a los 0,5 s; aviso a los 30,1 s; «Reintentar la traducción» lo intenta otra vez y vuelve a avisar a los 30,0 s; en 66 s de captura, 22 líneas de texto original |
| Chrome dice que no hay traductor para ese idioma (forzado) | 7 de 7 | «La traducción no está disponible en este Chrome. El texto original sigue apareciendo.» nada más pulsar, sin botón de reintento; la captura sigue con normalidad |

Lo que anotó el registro de diagnóstico en la primera pasada, entero:

```text
[TRANSLATOR] translation-preparing
[TRANSLATOR] start
[TRANSLATOR] capture-started seconds=0.5
[TRANSLATOR] translation-failed reason=stalled
[TRANSLATOR] translation-preparing
[TRANSLATOR] translation-ready seconds=3.4 downloaded=1
[TRANSLATOR] translation-failed reason=stopped
[TRANSLATOR] translation-preparing
[TRANSLATOR] translation-ready seconds=0.0 downloaded=0
[TRANSLATOR] stop
[TRANSLATOR] ended reason=stopped seconds=52.3 captureSeconds=51.8 textUpdates=98 fragments=18 translatedLines=17
```

(`translatedLines` es 17 y no 18 porque la última línea, la que cierra «Detener», se traduce cuando la
captura ya ha terminado.)

Dos cosas que salieron por el camino:

- En un primer intento puse en pausa el proceso de red **antes** de «Iniciar». La traducción se portó
  igual (aviso a los 30 s), pero el modelo de voz tampoco cargó («El modelo de voz no se ha podido
  preparar», a los 15 s), así que no había captura que mirar. No he investigado por qué; con el modo sin
  conexión de las herramientas de Chrome, el modelo sí carga (sección 5.3). Por eso el corte se hace al
  empezar la captura, y por eso existe la pasada con `--disable-component-update`.
- El registro anotaba `downloaded=0` después de una descarga, si el intento que terminaba no era el que
  había enseñado el progreso. Corregido, con su prueba.

Sin comprobar: un inicio de verdad sin conexión en un ordenador sin el paquete (BL-81). Lo comprobado son
dos aproximaciones: la conexión cortada a los 0,5 s y un Chrome que no puede descargar el paquete. En las
dos Chrome deja la petición sin contestar, y el aviso sale a los 30 s.

## Traducción — el idioma de destino (change `traduccion-en-vivo`, tarea 2.3)

2026-12-01, Chrome 158 sin ventana, versión de desarrollo, Tiny, en un perfil con el paquete inglés →
español y sin el de francés. Dos pasadas del mismo recorrido; la segunda, 24 de 24. La primera dio 23 de
26: tres comprobaciones estaban mal escritas en el guion (contaba como del panel los traductores que crea
el propio guion para comparar, y leía los ajustes un instante antes de que se repintaran).

| Qué se miró | Resultado |
|---|---|
| Sin haber elegido nada | Los ajustes marcan español y no hay nada guardado; del español dicen «Preparado». La captura sale en español: 5 de 5 traducciones coinciden con las de su línea y llevan `lang="es"` |
| Con una captura en marcha | Las seis opciones de idioma quedan bloqueadas (y los tres tamaños), con «Hay una transcripción en marcha. Para cambiar el idioma, detenla primero.»; un clic sobre francés no cambia nada |
| Elegir francés (primera pasada, con el paquete sin descargar) | Queda guardado; «Sin preparar» y «Preparar ahora». Al pulsarlo: «Preparando…» y, a los 2,5 s, «Preparado», sin botón. No llegó a enseñar porcentaje |
| Captura con francés | 4 de 4 traducciones coinciden con las de su línea traducida aparte al francés, con `lang="fr"`. El panel solo dijo «Preparando la traducción…»: no tuvo que descargar nada. El texto de la captura anterior conserva sus traducciones en español |
| «Sin traducción» | Queda guardado y los ajustes no dicen nada de ningún traductor. La captura transcribe (5 líneas), sin ninguna traducción provisional ni definitiva y sin aviso; el panel no pide ningún traductor, y el registro no anota ninguna preparación (`translatedLines=0`) |
| Volver a español | La captura siguiente se traduce al español (3 de 3) |
| Portugués, sin usar todavía | «Sin preparar» y «Preparar ahora» (no se descargó) |
| Cerrar y abrir Chrome | Sigue elegido el portugués |

Dos cosas que conviene saber:

- Al volver a un idioma después de «Sin traducción», las 5 líneas de la captura hecha sin traducción se
  tradujeron también (al español): la cola guarda lo que se queda sin traducir y lo traduce cuando vuelve a
  haber traductor. Es el mismo mecanismo que traduce lo escrito antes de que el traductor esté listo; aquí
  es una consecuencia que nadie ha pedido (BL-82).
- «Preparar ahora» con el francés no enseñó «Descargando: N %». Es lo esperable si Chrome rechazó la
  primera petición mientras instalaba el paquete (BL-80), pero en esta pasada no lo he comprobado.

Sin comprobar: alemán, italiano y portugués traduciendo (solo se ha visto que se pueden elegir y que el
portugués se recuerda), y todo ello en un Chrome con ventana.

Pasada final del grupo 2 con la compilación de producción (la que carga el usuario), en un perfil con
Tiny y el paquete de español: el recorrido de la línea abierta, 20 de 20 (del cierre a la definitiva,
mediana 13 ms y máximo 45 ms; 221 llamadas al traductor, máximo 67 ms), y el del traductor no disponible,
7 de 7. Los recorridos de la conexión cortada y del idioma se hicieron con la versión de desarrollo, que
solo se diferencia en el botón «Copiar medición».

## Traducción — el retardo (change `traduccion-en-vivo`, tarea 3.1)

Fecha: 2026-12-02. Chrome 158.0.8127.37 sin ventana y la versión de desarrollo de la extensión
(`npm run build:dev`), con Tiny y el paquete inglés → español ya descargado. Se sigue lo mismo que en la
5.2: la página del audio de referencia, clic en el icono, «Iniciar», «Reproducir» y, al acabar los 5
minutos, «Detener». Tres pasadas seguidas, sin nada más en marcha: dos con traducción al español y una con
«Sin traducción», para comparar.

**El objetivo de la spec se cumple:** con Tiny, al menos el 90 % de las palabras reconocidas tiene a la
vista una traducción que ya las incluye, 2 segundos como mucho después de decirse.

| Pasada | Traducción a la vista en 2 s | Mediana | Percentil 90 | De la palabra escrita a su traducción | Texto original dentro de 1,5 s | Líneas con traducción |
|---|---|---|---|---|---|---|
| Español, 1 | **97,4 %** | 0,62 s | 1,04 s | mediana 0,02 s; máximo 0,13 s | 95,9 % (mediana 0,60 s) | 87 de 87 |
| Español, 2 | **97,1 %** | 0,62 s | 1,13 s | mediana 0,02 s; máximo 0,07 s | 95,0 % (mediana 0,61 s) | 87 de 87 |
| Sin traducción | — | — | — | — | 94,6 % (mediana 0,62 s) | Ninguna, de 90 líneas |

Procesador y memoria, en las mismas pasadas:

| Pasada | Procesos de la extensión | Servicio de traducción de Chrome | Todos los procesos de ese Chrome |
|---|---|---|---|
| Español, 1 | 0,7 núcleos; 301 MB de media, 503 MB como máximo | Menos del 0,5 % de un núcleo en las 60 lecturas; 85 MB de media, 117 MB como máximo | 0,8 núcleos |
| Español, 2 | 0,7 núcleos; 320 MB de media, 478 MB como máximo | Menos del 0,5 % en las 60 lecturas; 112 MB de media, 116 MB como máximo | 0,8 núcleos |
| Sin traducción | 0,8 núcleos; 316 MB de media, 469 MB como máximo | No existe | 0,8 núcleos |

Cómo se mide:

- La versión de desarrollo anota, palabra a palabra, la primera vez que hubo a la vista una traducción
  —provisional o definitiva— de un texto que ya tenía esa palabra. `npm run compare:delay` le resta la hora
  a la que la palabra terminó de decirse. Una palabra que el motor corrige después conserva su primera
  hora, igual que se hace con el texto original.
- El porcentaje es sobre las palabras reconocidas: 800 de las 898 del audio, en las dos pasadas. El 10,9 %
  restante no llega a escribirse, como en la 5.2. Ninguna palabra reconocida se quedó sin traducción.
- Las horas anotadas se contrastaron con los cambios vistos desde fuera en las traducciones del panel. En
  la pasada 2, de 383 horas distintas, 382 van justo después de un cambio en pantalla (mediana 0 ms,
  percentil 90 de 1 ms). La otra no tiene cambio porque no lo hubo: la línea creció y su traducción era la
  que ya estaba a la vista. En la pasada 1, 397 horas con la misma mediana y el mismo percentil 90.

Matices:

- **La traducción va pegada al texto:** llega 0,02 s después de la palabra, de mediana, y 0,13 s como
  mucho. El retardo de la traducción es, en la práctica, el del texto original.
- **Hay más palabras a tiempo en la traducción que en el texto** (97 % frente a 95 %) porque los plazos
  son distintos: 2 s y 1,5 s.
- **La traducción no retrasa el texto original:** dentro de 1,5 s, el 95,9 % y el 95,0 % con traducción,
  y el 94,6 % sin ella. En la 5.2, entre el 94,9 y el 95,5 %.
- **Tampoco se nota en el procesador:** 0,8 núcleos en total, con traducción y sin ella. Lo que añade es
  memoria: el servicio de traducción de Chrome, un proceso aparte que solo existe con la traducción
  activada, ocupa unos 115 MB.
- **El máximo no se da** (18,8 a 18,9 s en las tres pasadas): es el emparejado de dos palabras a los lados del
  silencio de 18 s, como en la 5.2.
- De «Iniciar» a «Transcribiendo» con la traducción lista: 0,4 s; el panel dice «Preparando la
  traducción…» un instante. No salió el aviso de que el ordenador no da abasto. El detalle «Diagnóstico»
  dio un retardo habitual de 0,1 s y un peor de 0,7 s, con traducción y sin ella.
- Procesador y memoria son lo que da `ps` cada 5 s, en media de 60 lecturas. Es orientativo: la memoria de
  cada proceso incluye la que comparte con los demás.
- El margen del reloj de la página fue de 18 y 19 ms.
- Las mediciones no están en el repositorio: contienen el texto transcrito del audio de referencia.

Sin medir: la traducción con Small y Medium, con otro idioma de destino, con otros programas en marcha y
en un ordenador más lento.

## Traducción — recorrido final (change `traduccion-en-vivo`, tarea 3.2)

Fecha: 2026-12-02. Chrome 158.0.8127.37 sin ventana y la extensión compilada para producción. El perfil
de partida tiene Tiny guardado y ningún paquete de idioma. Qué escenario cubre cada pasada está en
`docs/qa-manual.md`, sección «Traducción en vivo».

| Pasada | Resultado | Medidas |
|---|---|---|
| Traducción (perfil sin el paquete) | 24 de 24 | «Transcribiendo» a los 0,4 s; «Descargando la traducción: 3 % … 97 %»; primera traducción a los 4,8 s de «Iniciar»; 15 traducciones de 15 iguales a la de su línea |
| Línea abierta | 20 de 20 | 21 líneas y 92 versiones provisionales a la vista. De un texto nuevo a su traducción: mediana 16 ms, máximo 45 ms. Del cierre a la definitiva: mediana 13 ms, máximo 47 ms |
| Red | 23 de 23 (a la tercera; las dos primeras fallaron por la prueba) | 72 s de captura con traducción: 38 peticiones desde «Iniciar», todas a ficheros de la extensión; con la captura en marcha, ninguna. Con el proceso de red en pausa 25 s: de 15 a 22 líneas traducidas. Empezada sin conexión: «Transcribiendo» a los 0,4 s y 21 peticiones, todas propias; 29 traducciones de 29 iguales a la de su línea |
| Idioma | 26 de 26 | Español 5 de 5, francés 4 de 4; «Preparar ahora» con francés, 5,1 s sin porcentaje; «Sin traducción», 4 líneas y `translatedLines=0`; el portugués se recuerda tras reiniciar Chrome |
| Fallos (perfil sin el paquete) | 22 de 22 | Aviso a los 30,0 s de «Iniciar» con la conexión cortada; reintento con conexión, primera traducción a los 7,1 s; fallo forzado, aviso a los 0,5 s tras 2 intentos; reanudación en 0,1 s; 19 líneas de 19 al final |
| Preparar (perfil sin el paquete) | 8 de 8 | «Preparar ahora» con español: «Descargando: 0 % … 99 %» y «Preparado» a los 5,1 s; en la captura siguiente, primera traducción a los 1,4 s de «Iniciar», sin descargar nada |

Matices:

- **Las dos pasadas fallidas de la red fueron de la prueba.** En la primera, el guion buscaba el registro
  de diagnóstico con otro nombre y se quedó esperando a un worker que ya no existía. En la segunda, su
  petición de prueba «con conexión» fallaba siempre: la página del panel está aislada de otros orígenes y
  no puede leer una respuesta que no lo permita. Lo que mira de la extensión salió bien las tres veces.
- **«Sin conexión»** es aquí dos cosas: el modo sin conexión de las herramientas de Chrome, puesto en el
  panel, el service worker y los workers; y el proceso de red de ese Chrome en pausa. Ninguna es el Wi-Fi
  apagado.
- **El porcentaje de «Preparar ahora» depende de Chrome.** Con el primer idioma lo va dando; con un
  segundo idioma solo avisa al terminar. Una sonda con el alemán lo confirma: la petición se resuelve a
  la primera a los 5,1 s, con el 0 % y el 100 % en el mismo instante (BL-83). La nota de la tarea 2.3 lo
  atribuía a BL-80, sin comprobar; no era eso.
- **No se partió de un perfil vacío.** El servidor de los modelos de voz no contestaba (BL-69), y el
  intento de descargar Tiny en un perfil nuevo acabó en «Descarga no completada». Se usó un perfil de la
  tarea 4.2 que ya tenía Tiny y nunca había tenido un paquete de idioma.
- Descargas de estas pasadas, todas en perfiles de prueba: el paquete de español tres veces, el de francés
  una y el de alemán una.

## Pendiente en un Chrome con ventana

1. Cerrar el panel con su X durante una captura: el indicador de captura de la pestaña desaparece y el
   vídeo sigue sonando.
2. Clic con el ratón en el icono e «Iniciar» en `chrome://extensions` y en la tienda de extensiones: el
   panel dice que esa página no se puede transcribir y no captura (tarea 3.4; con el clic simulado ya está
   visto, salvo la tienda).
3. Arrancar con el Wi-Fi apagado. En la tarea 4.2 se ha visto con el modo sin conexión de Chrome, que no es
   lo mismo.
4. Dos clics seguidos con el ratón en el icono: el panel sigue abierto (tarea 3.2).
5. Abrir el panel desde el menú de paneles laterales de Chrome, sin clic en el icono: pide hacer clic en
   el icono (tarea 3.2).
6. Escuchar la pestaña antes de «Iniciar», durante la captura y después de «Detener»: suena igual, sin
   cortes ni eco (tarea 3.3).
7. El indicador de captura de la pestaña aparece al pulsar «Iniciar» y desaparece al pulsar «Detener»
   (tarea 3.3).
