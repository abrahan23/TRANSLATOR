# Backlog de TRANSLATOR

Opciones valoradas al definir el producto que **no entran en la primera versión**. Cada una queda aquí con sus
pros y contras y con la condición para retomarla. Cuando una se retome, se abre como change de OpenSpec
(`/openspec-propose`) y se actualiza su estado aquí.

Estados: `Pendiente` → `En curso` → `Hecho` (o `Descartada`, con el motivo).

## Decisiones tomadas (contexto)

Decididas el 2026-11-19. Son el punto de partida contra el que se leen las opciones de este backlog. B3 se
replanteó ese mismo día, de la nube a todo en local; de ese replanteo salen B8 a B13.

| Decisión | Elegido para la primera versión |
|---|---|
| B1 — Plataforma y captura de audio | **Extensión de navegador.** Cubre las llamadas que ocurren en una pestaña (Meet, Teams web, Zoom web). Se usa para validar el producto. |
| B2 — Contexto sobre preguntas técnicas | **Respuesta en vivo.** Detecta una pregunta técnica en la transcripción y muestra una explicación breve con puntos para responder, con el conocimiento general del modelo. Con todo en local (B3), qué modelo la genera queda por decidir en el change `contexto-tecnico`. |
| B3 — Dónde se procesa | **Todo en local, dentro de la extensión.** La transcripción y la traducción se hacen en el ordenador: el audio no sale del equipo y no hay proveedores de pago ni claves. Solo hace falta internet para descargar los modelos la primera vez. Sustituye a la nube directa, descartada al replantear. Cada motor queda detrás de una interfaz propia para poder cambiarlo. |
| B4 — Idiomas | **Origen y destino elegibles.** El usuario elige los dos idiomas en el panel y se recuerdan para la siguiente llamada. Primer par: del inglés al español. En la primera versión la llamada solo puede ser en inglés, sin selector: la versión publicada de Moonshine (0.1.6) solo transcribe en vivo ese idioma. El selector del idioma de la llamada llega después (BL-44). |
| B5 — Stack de la extensión | **WXT + React + TypeScript**, con la versión de WXT fijada en `package.json`. Primera versión solo para Chrome. |
| B6 — Objetivo de retardo | **Equilibrado.** Transcripción original en ≤ 1,5 s, traducción en ≤ 2 s y el contexto empieza a aparecer en ≤ 4 s. El de la transcripción era ≤ 1 s hasta el 2026-11-20: con el audio de una reunión real, Moonshine Tiny deja dentro de 1 s entre el 85,2 y el 88,2 % de las palabras, y dentro de 1,5 s entre el 93,5 y el 95,3 % (`docs/medicion.md`). Falta confirmarlo en una llamada real. El de la traducción solo está medido con audio sintético (traductor de Chrome: 22 ms por frase). El del contexto está sin medir. |
| B7 — Troceado del trabajo | **Tres changes de OpenSpec, uno por capacidad:** `transcripcion-en-vivo`, `traduccion-en-vivo` y `contexto-tecnico`, en ese orden. El primero se replanifica tras el replanteo de B3: ya no empieza midiendo proveedores. |
| B8 — Motor de transcripción | **Moonshine dentro de la extensión** (`@moonshine-ai/moonshine-wasm`, versión fijada en 0.1.6). El paquete publicado no arranca tal cual en una extensión de Chrome; se corrige con un parche en el build. |
| B9 — Tamaño del modelo de voz | **Elegible en ajustes desde la primera versión:** Tiny, Small o Medium, con Tiny por defecto y recordado entre llamadas. El cambio se aplica con la transcripción parada. |
| B10 — Motor de traducción | **Traductor integrado de Chrome**, detrás de una interfaz propia. Es un modelo local de 99 MB. La app de escritorio (BL-01) necesitará otro motor; Opus-MT está medido como recambio. |
| B11 — Quién habla | **Se distingue por la fuente de audio:** lo que suena en la pestaña son los demás y el micrófono es el usuario. La primera versión solo transcribe la pestaña; el micrófono llega en un paso propio justo después (BL-19). |
| B12 — Voz sintetizada | **No de momento.** La app solo muestra texto. |
| B13 — De dónde sale el modelo de voz | **Se descarga del servidor de Moonshine la primera vez** y queda guardado en el navegador. La descarga empieza al pulsar «Iniciar» si el modelo falta, y se puede adelantar con el botón «Descargar ahora» de los ajustes. |

## Plataforma y captura de audio (B1)

### BL-01 — App de escritorio con captura del audio del sistema

- **Estado:** Pendiente. **Comprometida:** es el paso siguiente a la validación con la extensión.
- **Qué es:** aplicación de escritorio que captura el audio del sistema y el micrófono, y muestra subtítulos y
  contexto en una ventana propia.
- **A favor:** cubre cualquier app de llamadas del ordenador (Zoom, Teams, Meet, WhatsApp, softphone); no
  depende de la plataforma de la llamada.
- **En contra:** la captura se implementa distinta en cada sistema operativo y exige permisos; hay que
  empaquetar y firmar la app. Empezar solo por macOS y dejar Windows para después.
- **Cuándo retomarla:** cuando la extensión haya validado el producto.
- **A verificar al retomarla:** viabilidad exacta de la captura en cada sistema, con documentación oficial. El
  motor de traducción habrá que cambiarlo (ver BL-37).

### BL-02 — Bot que entra en la reunión

- **Estado:** Pendiente.
- **Qué es:** un participante automático que se une a la llamada con el enlace de invitación y transcribe desde
  dentro.
- **A favor:** no hay nada que instalar en el equipo; sirve a todo un grupo a la vez.
- **En contra:** aparece como participante ante todos; solo vale para Zoom, Meet y Teams con enlace, no para
  llamadas telefónicas; depende de un servicio tercero o de mucha infraestructura propia.
- **Cuándo retomarla:** si aparece la necesidad de dar servicio a equipos enteros sin instalar nada.

### BL-03 — App móvil para llamadas telefónicas

- **Estado:** Pendiente.
- **Qué es:** app de móvil que transcribe y traduce llamadas de teléfono.
- **A favor:** es el único camino para telefonía pura.
- **En contra:** iOS no da a apps de terceros el audio de la llamada y Android lo restringe mucho; en la
  práctica queda altavoz más micrófono, con mala calidad.
- **Cuándo retomarla:** si las llamadas telefónicas resultan ser un caso de uso principal.
- **A verificar al retomarla:** restricciones vigentes de iOS y Android, con documentación oficial.

## Contexto sobre preguntas técnicas (B2)

### BL-04 — Glosario en vivo

- **Estado:** Pendiente.
- **Qué es:** detecta términos técnicos y siglas en la transcripción y muestra su definición.
- **A favor:** más rápido y barato que generar respuestas; menos riesgo de respuestas inventadas.
- **En contra:** no responde preguntas, solo aclara vocabulario.
- **Cuándo retomarla:** como complemento de la respuesta en vivo, o si esta resulta demasiado lenta o cara.

### BL-05 — Preparación previa de la llamada

- **Estado:** Pendiente.
- **Qué es:** antes de la llamada se le da el tema o documentos y prepara posibles preguntas con su respuesta;
  durante la llamada las resalta si aparecen.
- **A favor:** las respuestas están revisadas de antemano por el usuario.
- **En contra:** no cubre lo imprevisto; exige trabajo antes de cada llamada.
- **Cuándo retomarla:** si los usuarios piden llegar a la llamada con material preparado.

### BL-06 — Respuesta en vivo sobre documentos propios

- **Estado:** Pendiente. Evolución natural de la respuesta en vivo elegida en B2.
- **Qué es:** igual que la respuesta en vivo, pero buscando en una base de conocimiento del usuario.
- **A favor:** respuestas ajustadas al producto o a la empresa del usuario.
- **En contra:** hay que construir la carga y el indexado de documentos; demasiado para una validación.
- **Cuándo retomarla:** cuando la validación confirme que la respuesta en vivo se usa.

## Dónde se procesa (B3)

### BL-07 — Backend propio delante de los proveedores

- **Estado:** Descartada con el replanteo de B3 (2026-11-19): con todo en local no hay proveedores delante de
  los que ponerse.
- **Qué es:** la extensión envía el audio a un servicio propio, que llama a los proveedores de transcripción,
  traducción y contexto.
- **A favor:** las claves no salen del servidor; se cambia de proveedor sin republicar la extensión; la app de
  escritorio (BL-01) lo reutiliza tal cual.
- **En contra:** hay que desplegarlo, protegerlo con autenticación y mantenerlo; el audio de terceros sale del
  equipo.
- **Cuándo retomarla:** solo si se vuelve a un diseño con proveedores en la nube.

### BL-08 — Todo en local

- **Estado:** En curso. Es la opción elegida en B3 desde el replanteo del 2026-11-19: Moonshine transcribe (B8)
  y el traductor integrado de Chrome traduce (B10).
- **Qué es:** el modelo de voz se ejecuta en el propio navegador; nada sale del equipo.
- **A favor:** el audio no sale del equipo; sin coste por minuto.
- **En contra:** la calidad y el retardo en tiempo real dependen de la máquina (a medir); la respuesta en vivo
  no es realista con un modelo local, así que no cubre el producto entero.
- **Cuándo retomarla:** ya retomada. Queda abierto cómo generar la respuesta en vivo en local (ver B2).

### BL-09 — Híbrido: transcripción en local, texto a la nube

- **Estado:** Pendiente.
- **Qué es:** la transcripción se hace en local y solo el texto va a la nube. Con B3 y B10 la traducción ya es
  local, así que hoy esto solo afectaría a la respuesta en vivo (B2).
- **A favor:** el audio nunca sale del equipo; solo sale texto.
- **En contra:** el texto de la conversación sale del equipo y vuelve a hacer falta una cuenta con un
  proveedor, justo lo que se descartó al replantear B3.
- **Cuándo retomarla:** si en el change `contexto-tecnico` ningún modelo local genera la respuesta en vivo a
  tiempo.

## Idiomas (B4)

### BL-10 — Detección automática del idioma de origen

- **Estado:** Pendiente.
- **Qué es:** la app detecta el idioma que se está hablando y traduce al idioma de destino configurado, sin
  que el usuario elija el origen.
- **A favor:** cero clics por llamada; aguanta llamadas en las que se habla más de un idioma.
- **En contra:** depende de que el motor de voz detecte el idioma en tiempo real. A Moonshine el idioma se le
  indica al cargar el modelo, y su README no menciona detección automática.
- **Cuándo retomarla:** si elegir el idioma de origen a mano resulta molesto durante la validación.
- **A verificar al retomarla:** si Moonshine u otro modelo local detecta el idioma hablado, y con qué retardo.

### BL-11 — Par de idiomas fijo

- **Estado:** Descartada. La opción elegida en B4 ya lo cubre: elegir un par y que se recuerde equivale a un par
  fijo, sin perder la posibilidad de cambiarlo.
- **Qué es:** un único par de idiomas, sin selector (por ejemplo inglés → español).
- **A favor:** lo más simple; nada que configurar.
- **En contra:** deja de servir en cuanto cambia el idioma de una llamada.

### BL-44 — Elegir el idioma de la llamada

- **Estado:** Pendiente. **Comprometida:** el usuario la pidió para la primera versión (2026-11-19); se aplaza
  porque la versión publicada de Moonshine no puede con los otros idiomas.
- **Qué es:** un selector en el panel con el idioma que se habla en la llamada, recordado entre llamadas. La
  primera versión solo transcribe inglés y no muestra selector.
- **A favor:** sirve para llamadas en otros idiomas. Moonshine ya tiene modelos en vivo para español, alemán y
  japonés (Tiny y Small) y para árabe, mandarín, vietnamita y tagalo (solo Tiny; el de tagalo sale de un
  entrenamiento sin terminar). Pesan unos 32 MB (Tiny) y 122 MB (Small) por idioma.
- **En contra:** el paquete publicado (0.1.6) no los carga: están en un formato más nuevo. Hace falta una
  versión nueva del paquete o compilarlo nosotros (BL-32). Fuera del inglés no hay modelo Medium, y solo los
  modelos ingleses dan la marca de tiempo de cada palabra, lo que afecta a cómo se calcula el retardo.
- **Cuándo retomarla:** cuando Moonshine publique una versión que cargue esos modelos, o antes si la prueba de
  BL-32 sale bien.
- **Probado (2026-11-19):** el modelo Tiny de español, cargado a mano en la 0.1.6 de tres formas: dos las
  rechaza al cargar y la tercera carga pero falla al transcribir. El Tiny inglés, cargado por el mismo camino,
  transcribe bien.
- **No elegido:** compilar Moonshine ya y sacar la primera versión con el selector (la retrasa y no está
  probado); mostrar ya un selector con el inglés como única opción.
- **A verificar al retomarla:** retardo y calidad de cada idioma con audio real; cómo medir el retardo sin
  marcas de tiempo por palabra; que el traductor (B10) cubre el par elegido.

### BL-45 — Modelos antiguos de Moonshine para los otros idiomas

- **Estado:** Descartada sin probar (2026-11-19).
- **Qué es:** ofrecer ya otros idiomas con los modelos que sí trae la 0.1.6 (árabe, chino, coreano, español,
  japonés, ucraniano y vietnamita), que no son en vivo.
- **A favor:** vienen en el catálogo del paquete publicado; no hay que compilar nada.
- **En contra:** Moonshine los da por obsoletos donde ya hay modelo en vivo; su licencia no permite uso
  comercial; no se han probado ni medido, tampoco si dan texto palabra a palabra.

## Stack de la extensión (B5)

### BL-12 — Vite + CRXJS en lugar de WXT

- **Estado:** Pendiente. Alternativa de reserva.
- **Qué es:** construir la extensión con Vite y el plugin CRXJS, con el manifest escrito a mano, manteniendo
  React y TypeScript.
- **A favor:** menos abstracción: Vite casi puro.
- **En contra:** el proyecto estuvo años parado antes de reactivarse (`@crxjs/vite-plugin` 3.0.0, publicado el
  2026-09-24); futuro menos claro que el de WXT.
- **Cuándo retomarla:** si un cambio incompatible de WXT, que sigue en pre-1.0, bloquea el proyecto.

### BL-13 — Plasmo

- **Estado:** Descartada. `plasmo` 0.90.5 se publicó el 2025-05-17: llevaba 18 meses sin publicar cuando se
  tomó la decisión (2026-11-19).
- **Qué es:** framework de extensiones que fue el más popular.

### BL-14 — Sin framework

- **Estado:** Descartada. Obliga a llevar a mano el manifest, el empaquetado y la recarga; incómodo para un
  panel con texto en vivo.
- **Qué es:** TypeScript y manifest escritos a mano, sin herramienta de construcción específica.
- **A favor:** ninguna dependencia de empaquetado.

## Objetivo de retardo (B6)

### BL-15 — Objetivo estricto

- **Estado:** Pendiente.
- **Qué es:** transcripción original en ≤ 0,5 s, traducción en ≤ 1 s y contexto empezando en ≤ 2 s.
- **A favor:** sensación de inmediatez.
- **En contra:** obliga a traducir frases a medias: el texto se reescribe mientras se lee y la traducción
  pierde calidad.
- **Cuándo retomarla:** si la medición con audio real muestra que Moonshine y el traductor lo alcanzan sin
  degradar la traducción.

### BL-16 — Objetivo relajado

- **Estado:** Pendiente. Plan de reserva.
- **Qué es:** transcripción original en ≤ 2 s, traducción en ≤ 4 s y contexto empezando en ≤ 6 s.
- **A favor:** frases más completas; deja margen para un modelo de voz más grande.
- **En contra:** el usuario va claramente por detrás de la conversación.
- **Cuándo retomarla:** si con audio real de llamada no se cumple el objetivo equilibrado.
- **Nota (2026-11-20):** con el audio de referencia, Tiny no llegó al 90 % de las palabras en 1 s. El usuario
  relajó solo el objetivo de la transcripción original, y a un punto intermedio: 1,5 s (B6). Los 2 s de esta
  opción los cumple entre el 95,9 y el 97,3 % de las palabras.
- **No elegido tampoco:** seguir en 1 s y bajar el porcentaje exigido del 90 al 80 %. Se cumple (85,2 a
  88,2 %), pero acepta que 1 de cada 5 palabras llegue tarde.

### BL-47 — Actualizar el texto cada 0,25 s

- **Estado:** Pendiente. Recambio ya medido si el texto se nota lento.
- **Qué es:** que el motor vuelva a pasar por el audio cada 0,25 s, en lugar de los 0,5 s que trae Moonshine.
- **A favor:** con el audio de referencia, entre el 91,9 y el 92,3 % de las palabras aparece dentro de 1 s
  (con 0,5 s, entre el 85,2 y el 88,2 %). Cumpliría el objetivo anterior, de 1 s.
- **En contra:** 1,6 veces más procesador (de 0,70 a 1,13–1,15 núcleos en este Mac) y el texto cambia el doble
  de veces mientras se lee.
- **Cuándo retomarla:** si la medición con la extensión terminada (tarea 5.2) o la llamada real (5.4) no
  cumplen los 1,5 s, o si el usuario nota el texto lento.
- **No elegido tampoco:** cada 0,1 s (90,4 % en una sola pasada: no mejora a 0,25 s, y el procesador que gasta
  está sin medir); y 0,25 s con paso automático a 0,5 s cuando el ordenador no dé abasto (hay que detectarlo y
  probarlo).

## Troceado del trabajo (B7)

### BL-17 — Change previo solo para medir proveedores

- **Estado:** Descartada. La medición cabe como primer bloque de tareas de `transcripcion-en-vivo`; un change
  aparte añadía ceremonia sin aportar nada.
- **Qué es:** cuatro changes en lugar de tres, con uno inicial dedicado solo a medir y elegir proveedor.
- **A favor:** la elección de proveedor queda como entregable propio.

### BL-18 — Un único change con todo el producto

- **Estado:** Descartada. Sería enorme y difícil de revisar, y el riesgo de latencia se descubriría tarde.
- **Qué es:** captura, transcripción, traducción, contexto y ajustes en una sola propuesta.
- **A favor:** una sola propuesta que revisar.

## Fuera de alcance del change `transcripcion-en-vivo`

Lo que el primer change deja fuera de forma expresa (ver su `proposal.md`, apartado «Fuera de alcance»).

### BL-19 — Transcribir también la voz del usuario

- **Estado:** Pendiente. **Comprometida:** es el paso siguiente a la primera versión (B11).
- **Qué es:** capturar además el micrófono del usuario, para que la transcripción recoja las dos partes de la
  conversación. La primera versión solo transcribe lo que suena en la pestaña, es decir, a los demás
  participantes.
- **A favor:** transcripción completa de la llamada; el contexto técnico podría tener en cuenta lo que el
  usuario ya ha respondido.
- **En contra:** pide permiso de micrófono; hay que mezclar o etiquetar dos fuentes de audio; el usuario no
  necesita leer ni traducir lo que él mismo dice.
- **Cuándo retomarla:** en cuanto funcione la primera versión con el audio de la pestaña.
- **Medido (2026-11-19, audio sintético):** con Moonshine Tiny y dos fuentes a la vez, el 98 % de las palabras
  llega en ≤ 1 s; con Small baja al 72 %.
- **No elegido:** incluir el micrófono ya en la primera versión, ni siquiera apagado por defecto con un
  interruptor en ajustes.
- **A verificar al retomarla:** el permiso de micrófono dentro de la extensión y el eco cuando no se usan
  auriculares.

### BL-20 — Indicar quién habla

- **Estado:** Pendiente. Decidido cómo (B11): por la fuente de audio, pestaña = los demás y micrófono = el
  usuario; llega con BL-19. Distinguir entre sí a los demás participantes sigue sin plan.
- **Qué es:** separar la transcripción por hablante.
- **A favor:** una llamada con varias personas se sigue mejor.
- **En contra:** separar por fuente no distingue a los demás entre sí. La identificación de hablantes de
  Moonshine sí lo hace, pero se midió y hunde el retardo (mediana de 1,1 s, solo el 42 % de las palabras en
  ≤ 1 s).
- **Cuándo retomarla:** si en llamadas con varios participantes el texto resulta confuso.
- **A verificar al retomarla:** si una versión posterior de Moonshine identifica hablantes sin ese coste.

### BL-21 — Guardar o exportar la transcripción

- **Estado:** Pendiente.
- **Qué es:** conservar el texto de la llamada al terminar, o exportarlo a un fichero.
- **A favor:** permite revisar la llamada después y sirve de base para un acta.
- **En contra:** la extensión pasa a almacenar lo que han dicho terceros; hay que decidir dónde se guarda,
  cuánto tiempo y con qué aviso.
- **Cuándo retomarla:** si se pide durante la validación.

### BL-22 — Seguir transcribiendo con el panel cerrado

- **Estado:** Pendiente.
- **Qué es:** mover la captura y el modelo de voz a un documento en segundo plano de la extensión,
  de modo que cerrar el panel no corte la sesión y al reabrirlo se recupere el texto.
- **A favor:** un cierre accidental del panel no pierde la sesión.
- **En contra:** más piezas y mensajes entre ellas; habría captura sin el aviso del panel a la vista, así que
  haría falta otro aviso; una captura olvidada sigue gastando procesador y batería.
- **Cuándo retomarla:** si los cierres accidentales del panel resultan un problema real.

### BL-23 — Publicación en la Chrome Web Store y avisos legales

- **Estado:** Pendiente.
- **Qué es:** distribuir la extensión por la tienda, con política de privacidad, aviso de primer uso de que se
  transcribe la llamada y recordatorio de informar a los demás participantes.
- **A favor:** instalación sin modo desarrollador y actualizaciones automáticas.
- **En contra:** revisión de la tienda y trabajo legal.
- **Cuándo retomarla:** cuando la vaya a usar alguien más que el propio usuario.
- **A verificar al retomarla:** qué pide la tienda a una extensión que descarga su modelo de voz de un servidor
  externo (B13).

## Alternativas descartadas en el diseño de `transcripcion-en-vivo`

Opciones valoradas en su `design.md` que no se construyen en ese change. Los datos de proveedores son de su
documentación oficial, consultada el 2026-11-19.

### BL-24 — Transcribir con un proveedor y traducir con otro

- **Estado:** Descartada con el replanteo de B3 (2026-11-19): ya no hay proveedores.
- **Qué es:** usar para el texto original el proveedor más rápido aunque no traduzca (Deepgram es el que mejor
  retardo publica) y un segundo servicio para traducir.
- **A favor:** cada parte se elige por separado; puede dar el menor retardo en el texto original.
- **En contra:** dos proveedores, dos claves y un salto más para traducir, que añade retardo a la traducción.
- **Cuándo retomarla:** si ningún proveedor con traducción en la misma conexión cumple los objetivos en la
  medición.

### BL-25 — AssemblyAI como proveedor

- **Estado:** Descartada para la primera medición. Publica texto provisional cada 1 a 1,5 segundos y solo
  traduce turnos terminados, mediante un modelo de lenguaje aparte, así que parte por encima de los objetivos
  de 1 y 2 segundos.
- **Qué es:** incluir AssemblyAI entre los candidatos.
- **A favor:** credencial temporal documentada para el navegador y punto de conexión europeo.
- **Cuándo retomarla:** si cambia su forma de traducir o la frecuencia de su texto provisional.

### BL-26 — Elegir proveedor en los ajustes

- **Estado:** Descartada con el replanteo de B3 (2026-11-19): ya no hay proveedores. Lo que se elige en
  ajustes es el tamaño del modelo de voz (B9).
- **Qué es:** que la extensión incluya varios proveedores y el usuario elija cuál usar. La primera versión sale
  con uno solo, el que gane la medición.
- **A favor:** permite cambiar si un proveedor falla, sube precios o va mal en un idioma concreto.
- **En contra:** más permisos en el manifest (los dominios de todos), más ajustes y más combinaciones que
  probar.
- **Cuándo retomarla:** si el proveedor elegido no cubre bien algún idioma. Los adaptadores ya quedan detrás de
  una interfaz común.

### BL-27 — Empezar a capturar con el propio clic en el icono

- **Estado:** Pendiente. Es el plan B si Chrome no deja abrir la captura desde el botón «Iniciar» del panel.
- **Qué es:** que el clic en el icono abra el panel y empiece la captura a la vez, sin botón «Iniciar».
- **A favor:** un paso menos; es lo más seguro frente al permiso que Chrome concede con el clic.
- **En contra:** la captura empieza antes de que el usuario haya visto el idioma elegido y el aviso; un clic
  por error ya empieza a transcribir. Obliga a cambiar los escenarios de inicio de la spec.
- **Cuándo retomarla:** si el primer experimento de captura falla, o si en el uso real el botón «Iniciar»
  resulta un estorbo.

### BL-28 — Recuperar lo dicho durante un corte de conexión

- **Estado:** Descartada con el replanteo de B3 (2026-11-19): el modelo va dentro de la extensión y no hay
  conexión que se pueda cortar durante la llamada.
- **Qué es:** guardar el audio mientras se reconecta con el proveedor y enviarlo al recuperar la conexión, en
  lugar de dejar una marca de tramo sin transcribir.
- **A favor:** no se pierde texto en un corte breve.
- **En contra:** justo después del corte el texto va por detrás de la conversación, en contra del objetivo de
  retardo; hay que decidir cuánto audio se guarda.
- **Cuándo retomarla:** si los cortes breves resultan frecuentes en el uso real.

### BL-48 — Permiso `tabs` para reconocer las páginas protegidas

- **Estado:** Pendiente. Salida de reserva.
- **Qué es:** pedir el permiso `tabs` para conocer siempre la dirección de la pestaña y saber si es una página
  interna de Chrome. Hoy se reconoce de otra forma: en el clic en el icono, la extensión no recibe la
  dirección de esas páginas (decisión del 2026-11-20, D7 del diseño).
- **A favor:** no depende de un comportamiento de Chrome que solo está visto con un clic simulado.
- **En contra:** es más permiso del necesario. Al instalar, Chrome avisa de que la extensión puede leer el
  historial de navegación.
- **Cuándo retomarla:** si con un clic real una página protegida llega con dirección, o una página normal
  llega sin ella.
- **Visto el 2026-11-25** (tarea 3.4, clic simulado): una página normal llega sin dirección si el clic se
  hace en una pestaña recién abierta, antes de que cargue su primera página. Está en BL-58, con sus
  opciones. Con el clic real sigue sin probar.
- **No elegido tampoco:** quitar de la spec el escenario de la página protegida y dejar que se capture.

## Motor de transcripción (B8)

Opciones valoradas el 2026-11-19 al replantear B3. Las cifras son de pruebas en este Mac (MacBook Air M1, 16 GB,
Chrome 157) con audio sintético.

### BL-29 — Proveedores de transcripción en la nube

- **Estado:** Descartada. El usuario no quiere abrir cuentas ni depender de proveedores de pago; de ahí salió el
  replanteo de B3.
- **Qué es:** enviar el audio a un servicio de transcripción en streaming. Los candidatos eran Soniox, Gladia y
  Speechmatics; no se llegó a medir ninguno.
- **A favor:** no cargan el ordenador y transcriben y traducen en una misma conexión.
- **En contra:** cuenta y pago por uso; el audio de los demás participantes sale del equipo.
- **Cuándo retomarla:** solo si con audio real de llamada ningún modelo local da la calidad necesaria.

### BL-30 — Reconocimiento de voz integrado de Chrome

- **Estado:** Pendiente. Alternativa de reserva a Moonshine.
- **Qué es:** usar la Web Speech API de Chrome en modo local (`processLocally`) en lugar de un modelo propio.
- **A favor:** no hay nada que empaquetar ni parchear. Medido: palabra visible a 0,13 s de mediana y frase
  definitiva a 0,8 s del final de la voz.
- **En contra:** Chrome solo ofrece ahí el nivel de calidad `command`; los niveles `dictation` y `conversation`
  salen como no disponibles.
- **Cuándo retomarla:** si mantener el parche de Moonshine se complica o su calidad no basta con audio real.
- **A verificar al retomarla:** que funciona dentro de una extensión con el audio de la pestaña; eso no se probó.

### BL-31 — Programa local junto a la extensión

- **Estado:** Pendiente. Sin medir.
- **Qué es:** un programa instalado en el ordenador (whisper.cpp para la voz, Ollama para texto) al que la
  extensión le pasa el audio o el texto.
- **A favor:** admite modelos que no caben en el navegador.
- **En contra:** hay que instalar y arrancar algo además de la extensión. En este Mac los dos modelos de Ollama
  ya instalados pesan 9,6 y 13,8 GB y la memoria iba justa (18,5 GB en swap el día de la prueba).
- **Cuándo retomarla:** con la app de escritorio (BL-01), o si la respuesta en vivo (B2) necesita un modelo que
  no cabe en el navegador.

### BL-32 — Compilar Moonshine desde el código fuente

- **Estado:** Pendiente. Plan de reserva del parche elegido en B8 y vía para adelantar los otros idiomas
  (BL-44). **Acordada una prueba acotada** (2026-11-19), fuera del proyecto y sin retrasar la primera versión.
- **Qué es:** generar nuestro propio paquete de Moonshine a partir de su código actual, con la opción
  `-sDYNAMIC_EXECUTION=0`, que evita el `new Function` que Chrome prohíbe en las extensiones.
- **A favor:** no hay parche que mantener. El código actual ya incluye en su catálogo los modelos en vivo de
  los otros idiomas, que el paquete publicado (0.1.6) rechaza.
- **En contra:** exige montar las herramientas de compilación (emsdk 4.0.8 y cmake no están instalados en este
  Mac), compilar también ONNX Runtime y repetir la compilación con cada versión. El código actual usa modelos
  ingleses más nuevos que los medidos, así que habría que volver a medir.
- **Cuándo retomarla:** la prueba, después de replanificar `transcripcion-en-vivo`. Adoptarla, si la prueba
  sale bien o si una versión nueva del paquete cambia y el parche ya no se puede aplicar.
- **A verificar al retomarla:** que la compilación funciona con esa opción y que el resultado carga un modelo
  de otro idioma dentro de la extensión; no se ha probado nada de esto.

### BL-33 — Ejecutar Moonshine en una página `sandbox`

- **Estado:** Descartada sin probar. El parche del build ya funciona y es más simple.
- **Qué es:** cargar Moonshine en una página aislada de la extensión, donde Chrome sí permite `new Function`.
- **En contra:** una página `sandbox` no tiene acceso a las APIs de la extensión, así que el audio y el texto
  tendrían que ir y venir por mensajes.

### BL-34 — Pedir a Moonshine un paquete compatible con extensiones

- **Estado:** Pendiente. Es una acción pública: se hace solo con el ok del usuario.
- **Qué es:** abrir una incidencia en el repositorio de Moonshine pidiendo que publiquen el paquete sin
  `new Function`.
- **A favor:** si lo aceptan, desaparece el parche.
- **En contra:** depende de terceros y no tiene fecha. El 2026-11-19 no había en su repositorio ninguna
  incidencia sobre el tema.
- **Cuándo retomarla:** cuando la primera versión funcione y haya un caso concreto que enseñarles.

### BL-50 — Límite de tiempo en la carga del motor

- **Estado:** Hecho en la tarea 4.2 (2026-11-27). Detectado en la tarea 3.1 (2026-11-22).
- **Qué era:** las órdenes al worker de Moonshine se dan por fallidas si no reciben respuesta en 15 segundos,
  menos la carga del modelo. Esa carga incluía la descarga, que puede tardar más, así que no llevaba
  límite: si el worker moría mientras cargaba, el panel se quedaba en «Preparando».
- **Cómo ha quedado:** la descarga la hace el módulo propio (`src/model/`) antes de cargar. El motor lee el
  modelo de lo guardado y la carga lleva el mismo límite de 15 segundos. Con pruebas automáticas; en Chrome
  no se ha visto un worker que muera al cargar.
- **Lo que queda abierto:** BL-61.

### BL-51 — Quitar la frase de calentamiento si no aporta

- **Estado:** Pendiente. El calentamiento está hecho, como pide el diseño (D5).
- **Qué se ha visto:** el diseño lo incluyó porque la primera frase llegaba tarde (≈ 1,6 s). Medido en la
  tarea 3.1 con Tiny, ese retraso no aparece: el calentamiento adelanta el primer texto 0,1 s como mucho,
  añade entre 0,07 y 0,25 s a «Preparando» y cambia el reconocimiento de los primeros segundos
  (`docs/medicion.md`, 3.1).
- **A favor de quitarlo:** menos código, un fichero menos en la extensión y un arranque algo más corto.
- **En contra:** con Small y Medium está sin medir, y son los que más tardan.
- **Cuándo retomarla:** en la tarea 5.2, al medir con los tres tamaños. Quitarlo es no pasar la opción
  `warmUp` al crear el motor.

### BL-52 — «Detener» con el motor colgado tarda 15 segundos y no avisa

- **Estado:** Pendiente. Detectado en la tarea 3.1 (2026-11-22). Es comportamiento del panel.
- **Qué pasa:** si el motor deja de responder y el usuario pulsa «Detener» antes de que el panel lo haya
  detectado, el panel se queda en «Deteniendo…» hasta 15 segundos. Después vuelve a «Iniciar» con el texto
  intacto, pero sin decir que el motor había fallado y que el final puede faltar.
- **Opciones:**
  - **A. Dejarlo así.** Sin trabajo. El caso es raro y no se pierde el texto ya escrito.
  - **B. Mostrar el mensaje de fallo también en ese caso.** Poco trabajo. La espera sigue.
  - **C. Mensaje y espera más corta al detener** (por ejemplo, 3 segundos). Riesgo: con un ordenador muy
    cargado, una última pasada lenta se daría por fallida y la última línea quedaría sin su corrección final.
- **Cuándo retomarla:** en el grupo 4, al construir los estados y mensajes del panel.

## Tamaño del modelo de voz (B9)

### BL-35 — Ajuste automático del tamaño según el retardo

- **Estado:** Pendiente.
- **Qué es:** que la app mida el retardo real y pase sola a un modelo más pequeño cuando el ordenador no da
  abasto, en lugar de dejar la elección al usuario.
- **A favor:** el usuario no necesita saber qué tamaño le conviene.
- **En contra:** cambiar de modelo obliga a parar la transcripción y cargarlo (0,2 a 0,8 s si ya está guardado;
  de 8 a 32 s si hay que descargarlo), así que en mitad de una llamada se pierde texto.
- **Cuándo retomarla:** si al validar se ve que el tamaño elegido a mano no es el adecuado.

### BL-36 — Tamaño fijo en el código

- **Estado:** Descartada. El usuario pidió poder elegirlo en los ajustes.
- **Qué es:** publicar la extensión con un único tamaño (Tiny), sin selector.
- **A favor:** un ajuste menos y una sola combinación que probar.

## Motor de traducción (B10)

Opciones valoradas el 2026-11-19. Solo Opus-MT se llegó a medir.

### BL-37 — Opus-MT como motor de traducción

- **Estado:** Pendiente. Es el recambio previsto para la app de escritorio (BL-01): si se hace con Electron, el
  traductor de Chrome no está disponible (incidencia `electron/electron#48567`, abierta el 2025-10-15).
- **Qué es:** un modelo abierto de traducción del inglés al español (`Xenova/opus-mt-en-es`) ejecutado dentro de
  la propia app con `@huggingface/transformers`.
- **A favor:** no depende de Chrome y cabe en la app: 115 MB en disco. Medido dentro de una extensión: carga en
  1,6 s y frase completa en 219 ms de mediana, dentro del objetivo de 2 s. Calidad parecida a la de Chrome.
- **En contra:** diez veces más lento que el traductor de Chrome (219 ms frente a 22 ms) y ocupa unos 490 MB de
  memoria. Hace falta un modelo por cada par de idiomas. Traduce la jerga igual de mal ("staging environment" →
  "entorno de puesta en escena").
- **Cuándo retomarla:** al empezar la app de escritorio.
- **A verificar al retomarla:** el retardo con Moonshine funcionando a la vez y el uso sin conexión (no
  medidos); la licencia de los ficheros convertidos; si en escritorio conviene más el traductor del sistema
  operativo.

### BL-38 — SalamandraTA con un programa local

- **Estado:** Pendiente la versión 2B, sin medir. Descartada la 7B: ocupa 4,85 GB incluso comprimida y su
  licencia es GPL-3.0.
- **Qué es:** los modelos de traducción del BSC que propuso el usuario, ejecutados fuera de la extensión con
  Ollama o similar (BL-31).
- **A favor:** al ser modelos de instrucciones, en principio se les puede pedir que respeten los términos
  técnicos (sin probar). La versión 2B tiene licencia Apache-2.0.
- **En contra:** no caben en la extensión: la 2B ocupa 1,52 GB comprimida. Exigen instalar un programa aparte.
- **Cuándo retomarla:** si la traducción literal de la jerga molesta y el glosario (BL-40) no basta.

### BL-39 — Modelos de traducción de Mozilla

- **Estado:** Descartada sin medir. El repositorio de los modelos está archivado y su motor para navegador
  (`@browsermt/bergamot-translator` 0.4.9) es de 2022.
- **Qué es:** los modelos del proyecto Firefox Translations de Mozilla.
- **A favor:** son los más pequeños: el de inglés a español ocupa unos 15 MB comprimido.

### BL-40 — Glosario de términos técnicos para la traducción

- **Estado:** Pendiente.
- **Qué es:** una lista de términos que no se traducen o que tienen traducción fija, aplicada a lo que devuelve
  el traductor. No es lo mismo que BL-04, que muestra definiciones.
- **A favor:** corrige el punto débil medido sin cambiar de motor: el traductor de Chrome convierte "staging
  environment" en "entorno de puesta en escena" y "circuit breaker" en "disyuntor".
- **En contra:** hay que crear y mantener la lista.
- **Cuándo retomarla:** al planificar el change `traduccion-en-vivo`.
- **A verificar al retomarla:** cómo aplicarlo (proteger el término antes de traducir o corregirlo después) y
  cuánto retardo añade.

## Voz sintetizada (B12)

### BL-41 — Leer la traducción en voz alta

- **Estado:** Pendiente. Aplazada por el usuario: de momento la app solo muestra texto.
- **Qué es:** que la app diga la traducción con voz sintetizada además de mostrarla.
- **A favor:** permite seguir la llamada sin mirar la pantalla.
- **En contra:** la voz se superpone a la llamada y suma carga al ordenador.
- **Cuándo retomarla:** cuando el usuario lo pida.
- **A verificar al retomarla:** el paquete de Moonshine incluye síntesis de voz (`TextToSpeech`); falta
  comprobar si tiene voz en español y cuánto tarda.

## De dónde sale el modelo de voz (B13)

### BL-42 — Tiny dentro de la extensión, Small y Medium descargables

- **Estado:** Pendiente.
- **Qué es:** incluir el modelo Tiny (51 MB) en el propio paquete de la extensión y descargar solo los otros dos
  tamaños cuando se elijan.
- **A favor:** la primera transcripción no espera a ninguna descarga (hoy la primera carga tarda 8 o 9 s) y el
  tamaño por defecto deja de depender del servidor de Moonshine.
- **En contra:** la extensión pesa 51 MB más.
- **Cuándo retomarla:** antes de repartir la extensión a otras personas.
- **A verificar al retomarla:** la carga por direcciones funciona dentro de la extensión (probada el 2026-11-19
  con el Tiny inglés, con los ficheros en el servidor de Moonshine); falta probarla con los ficheros dentro
  del paquete de la extensión.

### BL-43 — Los tres tamaños dentro de la extensión

- **Estado:** Descartada. La extensión pesaría unos 522 MB.
- **Qué es:** incluir Tiny, Small y Medium en el paquete, sin ninguna descarga.
- **A favor:** funciona sin conexión desde el primer momento, con cualquier tamaño.

### BL-46 — Descargar el modelo de voz sin que el usuario lo pida

- **Estado:** Pendiente.
- **Qué es:** que el modelo se descargue solo, al abrir el panel por primera vez y al elegir otro tamaño en los
  ajustes, en lugar de esperar a «Iniciar» o al botón «Descargar ahora».
- **A favor:** la primera transcripción no espera a ninguna descarga y el usuario no tiene que acordarse de
  prepararla.
- **En contra:** descarga entre 51 y 305 MB sin que nadie lo haya pedido, también cuando el usuario solo está
  probando tamaños en los ajustes.
- **Cuándo retomarla:** si al validar se ve que la espera de la primera vez molesta y que el botón «Descargar
  ahora» no se usa.
- **No elegido tampoco:** descargar solo al pulsar «Iniciar», sin el botón de los ajustes. Es lo más simple,
  pero la primera llamada con cada tamaño empieza siempre con una espera (8 o 9 s con Tiny, 18 con Small y 32
  con Medium en la conexión de la prueba).

### BL-49 — Límite de tiempo propio cuando el servidor del modelo no contesta

- **Estado:** Decidido por el usuario el 2026-11-22: **opción B**, hecha en la tarea 2.5. A y C quedan aquí
  como no elegidas.
- **Qué pasaba:** si el servidor de descarga no contestaba, la descarga se quedaba en «Descargando: 0 de
  51 MB» hasta que Chrome se rendía. Medido el 2026-11-22 en un caso real: **150 s**. Después aparecían la
  explicación y «Reintentar». Mientras tanto se podía cancelar.
- **Las opciones eran:**
  - **A. Dejarlo como estaba.** Sin trabajo. Dos minutos y medio sin ninguna explicación.
  - **B. Límite propio (elegida):** si pasan unos segundos sin recibir nada, la descarga se da por fallida,
    con la misma explicación y «Reintentar». Vale también para una descarga que se queda parada a mitad.
    Riesgo: con una conexión muy lenta puede fallar una descarga que habría terminado.
  - **C. Seguir esperando, con un aviso:** a los pocos segundos sin recibir nada, decir que el servidor tarda
    en responder. No falla por error, pero «Reintentar» sigue llegando a los 150 s y hay un estado más que
    pintar en el panel y en los ajustes.
- **Cómo ha quedado:** el límite es de 30 segundos sin recibir nada y vuelve a contar con cada trozo que
  llega, así que una descarga lenta que avanza no falla. Está en el módulo de descarga (`src/model/`).
  Medido el mismo día, con el servidor todavía sin contestar: los ajustes lo dicen a los **30 s**. El
  2026-11-23, con el servidor ya disponible, se vio en Chrome el resto: una descarga parada a mitad de un
  fichero falla a los 30 s y una lenta que sigue avanzando no falla (`docs/qa-manual.md`).
- **Lo que queda abierto:**
  - Los 30 segundos son una elección, no una medida. Si se ve que corta descargas que habrían terminado, se
    sube.
  - El panel usa este módulo desde la tarea 4.2 (2026-11-27): con el servidor sin contestar lo dice a los
    30 s y ofrece «Reintentar» (`docs/qa-manual.md`). Antes tardaba 76 s y enseñaba el error de Chrome sin
    pulir.
  - Con el panel y los ajustes esperando la misma descarga, cuando falla la primera página la otra lo
    intenta por su cuenta (D4): esa segunda página puede tardar hasta 60 s en decirlo. Sin ver en Chrome.

### BL-53 — Al reintentar, los ajustes dicen «0 de 51 MB» un instante

- **Estado:** Hecho en la tarea 4.2 (2026-11-27) con la **opción B**. El usuario contestó «adelante» el
  2026-11-26 sin elegir letra y se tomó la recomendada; si prefiere otra, son pocas líneas.
- **Qué se ha visto** (2026-11-23, `docs/qa-manual.md`): con parte del modelo ya guardada, al pulsar
  «Reintentar» o «Descargar ahora» la fila dice «Descargando: 0 de 51 MB» durante una décima de segundo como
  mucho y luego salta a lo ya guardado (35 de 51 MB en la prueba).
- **Por qué:** la fila empieza en 0 y espera al primer aviso de progreso, que llega después de mirar qué
  ficheros hay guardados (`src/settings/settings-state.ts`).
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo; apenas se ve.
  - **B. Sin número hasta el primer aviso:** la fila dice «Descargando…» y el número aparece cuando se sabe.
  - **C. Mirar lo guardado antes de dar la descarga por empezada:** el número es bueno desde el principio,
    pero el botón tarda ese instante en cambiar a «Cancelar».
- **Cómo ha quedado:** en los ajustes y en el panel, «Descargando…» sin número hasta el primer aviso. En el
  panel está visto en Chrome; en los ajustes, ese instante solo tiene pruebas automáticas.

### BL-54 — El título de la pestaña en el panel puede quedarse viejo

- **Estado:** Pendiente. No afecta a la captura, solo a lo que se lee en el panel.
- **Qué se ha visto** (2026-11-23, `docs/medicion.md`, 3.2): el panel muestra el título que tenía la pestaña
  en el momento del clic en el icono. Si la página lo cambia después (otro vídeo en la misma pestaña, por
  ejemplo), el panel sigue con el antiguo hasta el siguiente clic.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. El título solo sirve para confirmar qué pestaña es.
  - **B. Seguir el título:** el service worker escucha los cambios de la pestaña objetivo y actualiza lo
    guardado. Sin comprobar que Chrome entregue el título solo con el permiso `activeTab`.
  - **C. Volver a leerlo al pulsar «Iniciar»:** menos piezas que B, pero antes de «Iniciar» puede seguir
    viejo. La misma duda sobre el permiso.
- **Cuándo retomarla:** en el grupo 4 (interfaz del panel), o antes si molesta al validar con llamadas
  reales.

### BL-55 — El panel dice «Descargando el modelo de voz» con el modelo ya guardado

- **Estado:** Hecho en la tarea 4.2 (2026-11-27) con la **opción B**. El usuario contestó «adelante» el
  2026-11-26 sin elegir letra y se tomó la recomendada; si prefiere otra, son pocas líneas.
- **Qué se ha visto** (2026-11-23, `docs/medicion.md`, 3.3): con el modelo ya guardado, en cada «Iniciar» el
  panel pasa por «Descargando el modelo de voz: 3 de 51 MB», «35 de 51 MB» y «51 de 51 MB» durante 0,3 a
  0,4 s. No se descarga nada.
- **Por qué:** Moonshine avisa del progreso también cuando lee el modelo de lo guardado, y el panel toma
  cualquier aviso de progreso por una descarga (`entrypoints/sidepanel/App.tsx`).
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Dice algo que no es verdad, aunque dure poco.
  - **B. Decir «Descargando» solo si se descarga:** el panel mira antes si el modelo está guardado
    (`src/model/` ya lo sabe) y, si lo está, se queda en «Preparando…».
  - **C. Esperar medio segundo antes de enseñarlo:** menos piezas, pero una descarga de verdad tarda ese rato
    de más en decirlo y un disco lento volvería a enseñarlo.
- **Cómo ha quedado:** el panel mira antes si el modelo está guardado. Si lo está, pasa de «Preparando…» a
  «Transcribiendo» sin decir que descarga. Visto en Chrome en todos los arranques con el modelo guardado
  (`docs/medicion.md`, 4.2).

### BL-56 — La pestaña objetivo es una sola para todas las ventanas

- **Estado:** Pendiente. Solo se nota con el panel abierto en dos ventanas.
- **Qué se ha visto** (2026-11-23, `docs/medicion.md`, 3.3): la pestaña objetivo es la del último clic en el
  icono, en cualquier ventana. Con el panel abierto en dos ventanas, un clic en el icono en la segunda
  cambia también lo que muestra el panel de la primera, si no está capturando. «Iniciar» en la primera
  captura entonces la pestaña de la segunda ventana.
- **Por qué:** se guarda una sola pestaña objetivo en el almacenamiento de sesión (D7, D13).
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. El panel dice siempre qué pestaña va a capturar y solo puede haber una
    captura.
  - **B. Una pestaña objetivo por ventana:** cada panel muestra la del último clic en su ventana. Más
    piezas: el panel tiene que saber en qué ventana está.
  - **C. Avisar cuando la pestaña objetivo es de otra ventana:** menos trabajo que B, un texto más en el
    panel.
- **Cuándo retomarla:** si se ve que se usa con dos ventanas. No bloquea nada.

### BL-57 — El aviso del panel no se quita si el nuevo clic en el icono guarda lo mismo

- **Estado:** Pendiente. El aviso sobra un rato; la captura funciona.
- **Qué se ha visto** (2026-11-25, `docs/medicion.md`, 3.4): la pestaña pasa a otro sitio que tiene el mismo
  título. «Iniciar» dice que la extensión no está activada en ella y pide el clic en el icono. Se hace el
  clic y el aviso sigue en el panel. «Iniciar» funciona y entonces lo quita. Visto otra vez el 2026-11-27
  (tarea 4.2): la pestaña va a otro sitio y vuelve a la página de la llamada; como el panel conserva el
  título del primer clic (BL-54), el nuevo clic guarda lo mismo y el aviso se queda.
- **Por qué:** el panel quita el aviso cuando cambia la pestaña objetivo guardada. Si el clic guarda el mismo
  número y el mismo título, Chrome no avisa de ningún cambio.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Lo único que se nota es el aviso de más hasta pulsar «Iniciar».
  - **B. Que cada clic en el icono cuente como un cambio:** el service worker guarda también el momento del
    clic. Un dato más guardado, que no dice nada de la página.
  - **C. Quitar el aviso pasados unos segundos:** no depende del clic, pero puede quitar un aviso que
    todavía vale.
- **Cuándo retomarla:** en el grupo 4, con el estado del panel (4.1) y su interfaz (4.3).

### BL-58 — Pestañas que llegan sin dirección y no son del navegador

- **Estado:** Pendiente. No se captura nada que no se deba; el aviso dice algo que no es verdad.
- **Qué se ha visto** (2026-11-25, `docs/medicion.md`, 3.4):
  - Con un clic en el icono en una pestaña recién abierta, antes de que cargue su primera página, la
    extensión no recibe ni la dirección ni el título. La pestaña queda anotada como página del navegador y,
    ya cargada, «Iniciar» dice que no se puede transcribir. Con otro clic en el icono queda bien.
  - `about:blank`, `data:` y `view-source:` también llegan sin dirección y reciben el mismo aviso, que las
    llama «del navegador».
- **Por qué:** una página protegida se reconoce porque llega sin dirección (D7), y no es la única que llega
  así. Solo está visto con el clic simulado.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. El aviso ya pide hacer clic en el icono desde la llamada, y ese clic lo
    arregla.
  - **B. Cambiar el texto del aviso** para que valga en los dos casos: esa pestaña no se puede transcribir
    tal como está y, si es la de la llamada, hay que volver a hacer clic en el icono cuando haya cargado.
    Poco trabajo; el texto queda menos concreto.
  - **C. Tratar aparte la pestaña que llega «cargando»:** no anotarla como protegida y dejar que Chrome
    decida al pulsar «Iniciar». Riesgo sin comprobar: una página del navegador pulsada mientras carga se
    capturaría sin aviso, que es lo que D7 evita.
  - **D. El permiso `tabs` (BL-48):** con él se conoce siempre la dirección. Es más permiso del necesario.
- **Cuándo retomarla:** en el grupo 4, al revisar los textos del panel.

### BL-59 — Si la página capturada se rompe, la captura sigue

- **Estado:** Pendiente. Se espera que sea poco frecuente.
- **Qué se ha visto** (2026-11-25, `docs/medicion.md`, 3.4): con la página de la pestaña capturada rota a
  propósito y la pestaña todavía abierta, la captura no termina. 8 s después el panel sigue en
  «Transcribiendo», sin texto nuevo: Chrome no avisa de nada y sigue entregando bloques de audio. «Detener»
  la termina con normalidad.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. El usuario ve que no llega texto y pulsa «Detener».
  - **B. Avisar cuando pasa mucho rato sin sonido:** sirve también para una pestaña silenciada, pero hay que
    elegir cuánto es mucho y puede avisar en una llamada que simplemente está callada.
  - **C. Vigilar la pestaña desde el service worker:** sin comprobar que Chrome avise de una página rota con
    los permisos actuales.
- **Cuándo retomarla:** si ocurre en llamadas reales. No bloquea nada.

### BL-60 — Frases del diseño que ya no describen lo construido

- **Estado:** Pendiente. El código y las pruebas están bien; lo que se ha quedado atrás es `design.md`.
- **Qué se ha visto** (tareas 3.3, 3.4, 4.1 y 4.2; `docs/medicion.md`):
  - **D2** dice que la carga del modelo queda fuera del límite de 15 segundos «mientras sea el paquete quien
    lo descarga». Desde la tarea 4.2 ya no lo descarga el paquete y la carga lleva ese límite (BL-50).
  - **D8** dice que la mezcla de una pestaña en estéreo «está sin comprobar». Se midió en la 3.3: llega un
    solo canal, con la media de los dos.
  - **D9** dice que el cierre de la pestaña se detecta porque Chrome avisa. El panel pregunta a Chrome cuando
    la captura termina, en lugar de esperar el aviso. Tampoco está en su tabla el mensaje de «Chrome ha
    dejado de capturar».
  - **D10** no nombra «Deteniendo…», ni el intento que no empieza porque otra ventana ya captura, ni el que
    no empieza por otro motivo.
  - **La memoria del motor** (en el contexto, D3, D9 y los riesgos) figura como «entre 0,5 y 0,9 GB con
    Tiny». Medida en la tarea 4.7 con la extensión terminada: de 0,4 a 0,5 GB todo el proceso de la
    extensión con Tiny, y de 0,7 a 0,9 GB con Small y Medium.
- **Opciones:**
  - **A. Retocar esas frases ahora:** unas líneas, y el diseño vuelve a decir lo que hay.
  - **B. Retocarlas al cerrar el change** (tarea 5.5), junto con lo que salga en las tareas que faltan: un
    solo repaso, pero hasta entonces el diseño no coincide en esos puntos.
  - **C. Dejarlo:** `docs/medicion.md` ya cuenta las diferencias; quien lea solo el diseño no las ve.
- **Cuándo retomarla:** cuando se diga. No bloquea nada.

### BL-61 — Si un fichero del modelo desaparece justo antes de cargarlo, Moonshine lo baja por su cuenta

- **Estado:** Pendiente. Visto en el código en la tarea 4.2 (2026-11-27), sin probar. Se espera que sea muy
  poco frecuente.
- **Qué pasa:** el panel mira si el modelo está guardado y después el motor lo carga. Si entre una cosa y
  otra falta un fichero (por ejemplo, porque se borran los datos del navegador), Moonshine lo pide a la red
  sin que el panel lo sepa: sin progreso y sin «Cancelar». Si tarda más de 15 segundos, o no hay conexión,
  el panel dice que el modelo no se ha podido preparar y ofrece «Volver a descargar», que lo arregla.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. La salida que se ofrece funciona.
  - **B. Darle a Moonshine los ficheros ya leídos** en vez de sus direcciones: así no puede usar la red. Sin
    comprobar que el paquete lo admita ni cuánta memoria de más ocupa.
  - **C. Si la carga falla, mirar otra vez qué hay guardado** y, si falta algo, pasar a la descarga normal
    en lugar de avisar.
- **Cuándo retomarla:** si aparece al validar. No bloquea nada.

### BL-62 — «Volver a descargar» borra el modelo antes de tener el nuevo

- **Estado:** Pendiente. Es lo que fija el diseño (D3); visto al recorrerlo en la tarea 4.2 (2026-11-27).
- **Qué pasa:** «Volver a descargar» borra los ficheros de ese tamaño y después los baja. Si no hay conexión
  o la descarga se corta, el usuario se queda sin modelo hasta que pueda reintentar. Solo se ofrece cuando
  el modelo guardado ya no arranca, así que lo que se pierde no servía.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. El modelo borrado estaba dañado.
  - **B. Bajar el nuevo aparte y cambiarlo al terminar:** nunca falta un modelo completo, pero ocupa el
    doble durante la descarga (hasta 610 MB con Medium) y el módulo de descarga gana piezas.
  - **C. Mirar antes si el servidor contesta** y no borrar si no hay conexión: poco trabajo, pero no cubre
    un corte a mitad.
- **Cuándo retomarla:** si al validar alguien se queda sin modelo por esto.

### BL-63 — Durante la descarga del panel, los ajustes y los otros paneles dicen que hay una transcripción

- **Estado:** Pendiente. Es solo de texto; el bloqueo hace lo que debe.
- **Qué se ha visto** (2026-11-27, `docs/qa-manual.md`): el panel toma el bloqueo de captura al pulsar
  «Iniciar» y lo mantiene mientras descarga. Los ajustes desactivan entonces los tamaños, que es lo que
  conviene, pero lo explican con «Hay una transcripción en marcha». Todavía no la hay: se está descargando
  el modelo. Por el mismo motivo, otro panel abierto diría «Ya hay una transcripción en marcha en otra
  ventana»; esto último sale del código y no se ha mirado en Chrome.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. La descarga dura poco y lo que se pide al usuario (esperar o detener) es lo
    mismo.
  - **B. Cambiar los dos textos** para que valgan en los dos casos («…en marcha o preparándose»). Poco
    trabajo.
  - **C. Tomar el bloqueo después de la descarga.** El texto sería exacto, pero durante la descarga otra
    ventana podría empezar a capturar y habría que impedir por otra vía que se cambie de tamaño a mitad.
- **Cuándo retomarla:** en la tarea 4.3, con los textos del panel.

### BL-64 — «El modelo de voz no se ha podido preparar» también cuando el fallo no es del modelo

- **Estado:** Pendiente. Visto en el código en la tarea 4.2 (2026-11-27), sin probar.
- **Qué pasa:** cualquier fallo al cargar el motor recibe ese aviso y la oferta de «Volver a descargar».
  Eso incluye fallos que no vienen del modelo guardado: los ficheros de Moonshine de la propia extensión, la
  frase de calentamiento o un worker que no contesta. En esos casos volver a descargar no arregla nada.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Esos ficheros van dentro de la extensión y no deberían fallar.
  - **B. Distinguirlos:** si lo que falla no es el modelo, decir que la extensión no ha podido arrancar el
    motor y ofrecer solo «Iniciar». Hay que saber distinguir los errores que da Moonshine.
  - **C. Ofrecer «Volver a descargar» solo la primera vez:** si después de volver a descargar falla otra
    vez, cambiar el aviso. No hace falta distinguir errores.
- **Cuándo retomarla:** en la tarea 4.5, que recorre los fallos del motor.

### BL-65 — El texto de la descarga ocupa dos líneas en el panel estrecho

- **Estado:** Pendiente. Es solo de aspecto.
- **Qué se ha visto** (2026-11-27, `docs/medicion.md`, 4.2): con el panel a 360 px, «Descargando el modelo
  de voz: 8 de 51 MB» no cabe en una línea entre «Cancelar» y «Limpiar» y se parte en dos. Los botones no se
  mueven.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Se lee bien.
  - **B. Un texto más corto** junto al botón («Descargando: 8 de 51 MB»), como en los ajustes.
  - **C. Poner el texto del estado en su propia línea,** debajo de los botones.
- **Cuándo retomarla:** en la tarea 4.3, con la interfaz del panel.

### BL-66 — El botón para volver al final tapa parte del texto

- **Estado:** Pendiente. Es solo de aspecto.
- **Qué se ha visto** (2026-11-28, `docs/medicion.md`, 4.3): «Ir al texto más reciente» flota sobre la parte
  baja de la zona del texto y tapa un trozo de una o dos líneas mientras está a la vista. Solo aparece cuando
  el usuario ha subido a releer, y lo que tapa no es lo que está leyendo.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Es lo habitual en las aplicaciones de mensajes.
  - **B. Ponerlo en una franja propia,** debajo del texto: no tapa nada, pero la zona del texto encoge y se
    mueve cada vez que el botón aparece o desaparece.
  - **C. Hacerlo más pequeño** (una flecha en una esquina): tapa menos y se entiende peor.
- **Cuándo retomarla:** si molesta al validar con llamadas reales.

### BL-67 — El retardo que enseña el panel se queda corto

- **Estado:** Pendiente. Hecho como fija el diseño (D11); lo que se ha visto es cuánto se queda corto.
- **Qué se ha visto** (2026-11-28, `docs/medicion.md`, 4.4): con Tiny, el detalle de diagnóstico dice 0,1 s de
  retardo habitual. Medido palabra a palabra con el audio de referencia (tarea 1.8), son 0,60 s. La
  estimación cuenta lo que tarda el motor en procesar el audio que ya tiene; no cuenta la espera hasta su
  siguiente pasada, ni lo que el modelo tarda en escribir una palabra ya oída, ni lo que Chrome tarda en
  entregar el audio. Para el aviso de que el ordenador no da abasto sí sirve.
- **Opciones:**
  - **A. Dejarlo,** diciendo en el panel lo que es (ya lo dice). Sin trabajo. El retardo real se sigue
    midiendo aparte, con el audio de referencia.
  - **B. Contar también la espera entre pasadas:** medir desde el audio más antiguo que cubre cada texto, no
    desde el más nuevo. Sube la cifra unos 0,25 s con Tiny; sigue quedándose corta y hay que tratar aparte
    los silencios. Cambia una frase de D11.
  - **C. Sumar una corrección medida** con el audio de referencia para cada tamaño. La cifra se parecería a
    la real en este ordenador y sería inventada en otro.
  - **D. Pedir a Moonshine el instante de cada palabra:** daría el retardo real en cualquier llamada. Exige
    un fichero más por modelo (32,5 MB con Tiny) y no está comprobado que la versión 0.1.6 lo dé así.
- **Medido en la tarea 5.2** (2026-11-30, `docs/medicion.md`): la estimación se queda corta en 0,5 s con
  Tiny (0,1 s en vivo frente a una mediana de 0,59 a 0,62 s), en 0,6 s con Small (0,2 frente a 0,77) y en
  0,7 s con Medium (0,4 frente a 1,06). La diferencia se parece en los tres tamaños, que es lo que hace
  falta saber para la opción C. Sigue pendiente de decisión.
- **Cuándo retomarla:** cuando se diga. No bloquea nada.

### BL-68 — Con el motor parado del todo, la captura termina aunque solo sea que el ordenador no da abasto

- **Estado:** Pendiente. Las dos reglas hacen lo que dice el diseño; lo que se ha visto es cómo se juntan.
- **Qué se ha visto** (2026-11-28, `docs/qa-manual.md`): con el procesador tan ocupado que el motor no avanza
  nada, el aviso de que el ordenador no da abasto sale a los 13 s y, 7 s después, la captura termina con «El
  motor de transcripción ha fallado». Es la regla de los 15 segundos sin que el motor complete nada (D2). La
  spec pide que por no dar abasto la captura no termine. Con un motor lento que sí avanza, no termina.
- **Por qué:** un motor que no completa nada en 15 segundos no se distingue de uno caído.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Hace falta una carga extrema; el texto se conserva e «Iniciar» vuelve a
    empezar.
  - **B. Subir el límite** de 15 segundos (a 30 o a 60): menos finales por saturación, y un motor caído de
    verdad tarda más en decirse.
  - **C. Distinguir los dos casos:** preguntar al worker si sigue vivo antes de darlo por caído. Si
    contesta, la captura sigue con el aviso. Más piezas, y sin comprobar que un worker saturado conteste.
- **Visto otra vez con Medium** (2026-11-29): con 32 hilos ocupando el procesador, aviso a los 14,7 s y fin
  de la captura por fallo del motor 5,2 s después. Con 16 hilos el motor va lento pero avanza, y no termina.
- **Retomada en la tarea 4.5** (2026-11-28): con el worker terminado a mano, el panel da el motor por caído
  a los 15,2 s, como fija el diseño. El mismo cruce se ve también ahí: entre 0,3 y 1,3 s antes del fallo
  sale el aviso de que el ordenador no da abasto, porque un motor muerto acumula audio sin recoger. Sigue
  pendiente de decisión; la recomendación es A.
- **Cuándo retomarla:** si en la llamada real de la tarea 5.4 la captura termina por saturación.

### BL-69 — El servidor de Moonshine deja de aceptar conexiones desde esta red algunas tardes

- **Estado:** Pendiente. Sin causa conocida.
- **Qué se ha visto:** `download.moonshine.ai` no aceptó conexiones desde la red de la prueba el domingo
  2026-11-22 de las 14:41 a las 17:46 como mínimo, y el sábado 2026-11-28 de las 19:35 a las 21:33 como
  mínimo. Las dos veces respondían con normalidad otros sitios. El 28 falló también yendo a su dirección ya
  resuelta, que es de Cloudflare. Mientras dura, quien no tenga el modelo guardado no puede empezar: el panel
  lo dice a los 30 s y ofrece «Reintentar». Quien ya lo tiene no lo nota.
- **Después:** el domingo 2026-11-29 a las 19:25 contestaba con normalidad.
- **Tercera vez** (miércoles 2026-12-02, hacia las 19:50): en un perfil nuevo, «Descargar ahora» con Tiny
  acabó en «Descarga no completada… no hay conexión con el servidor de descarga». Desde el terminal, la
  dirección de Cloudflare contesta, pero con un certificado que no es el del servidor (`curl` lo rechaza:
  «self signed certificate»). Otros sitios respondían con normalidad. Ya no es solo en fin de semana.
- **Sin comprobar:** si es el servidor, el operador de esta red u otra cosa. El certificado ajeno apunta a
  algo de por medio en esta red, pero no está comprobado.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Se reintenta más tarde.
  - **B. Llevar Tiny dentro de la extensión** (BL-42): el tamaño por defecto deja de depender del servidor.
    La extensión pesa 51 MB más.
  - **C. Servir los modelos también desde otro sitio** y probar el segundo si el primero no contesta. Hay
    que mantener ese sitio y revisar la licencia de los modelos.
- **Cuándo retomarla:** antes de repartir la extensión a otras personas, junto con BL-42.

### BL-70 — Con el motor muerto, «Detener» tarda 15 segundos

- **Estado:** Pendiente.
- **Qué se ha visto** (2026-11-28, tarea 4.5, `docs/qa-manual.md`): con el worker del motor terminado y
  antes de que el panel lo note, «Detener» corta el audio en menos de un segundo, pero el panel se queda
  15,1 s en «Deteniendo…», con el botón desactivado y el bloqueo de captura tomado. Después queda listo
  sin ningún aviso y con el texto conservado.
- **Por qué:** el panel espera a que el motor conteste a la orden de detener, y un worker muerto no
  contesta. El límite de esa espera son los mismos 15 segundos de las demás llamadas al worker (D2).
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. Hace falta que el motor muera y que el usuario pulse «Detener» en los 15
    segundos siguientes; no se pierde texto.
  - **B. Un límite más corto solo para la orden de detener** (2 o 3 segundos). El panel queda listo
    enseguida. Un motor lento, que sí iba a contestar, puede perder la última frase abierta.
  - **C. Dar el panel por listo en el acto** y dejar que el motor se cierre por detrás. Lo más rápido para
    el usuario; hay que cuidar que una captura nueva no se cruce con el cierre de la anterior.
- **Cuándo retomarla:** si aparece en uso real, o al revisar el límite de 15 segundos (BL-68).

### BL-71 — El registro de diagnóstico no lleva el detalle técnico de los fallos

- **Estado:** Pendiente. Decisión tomada al construirlo (tarea 4.6), sin consultar: la opción A.
- **Qué pasa:** el registro escribe solo tipos de evento, motivos de una lista cerrada y números, como fija
  el diseño (D13). De una descarga que falla anota el motivo (`unreachable`, `server`, `interrupted` o
  `storage`), pero no el detalle que la descarga ya prepara (qué fichero, qué respondió el servidor, el
  mensaje de Chrome). Del modelo que no arranca tampoco anota el mensaje del error.
- **Por qué:** una regla sin excepciones se puede comprobar con una prueba: ninguna línea lleva texto libre.
  En cuanto se deja pasar un mensaje, la garantía de que no sale texto transcrito depende de quién lo llame.
- **Opciones:**
  - **A. Dejarlo.** La garantía es mecánica. Para una descarga, el detalle se ve en la pestaña de red de las
    herramientas de Chrome. Para un modelo que no arranca, no se ve en ningún sitio.
  - **B. Dejar pasar el detalle** de las descargas y de la carga del modelo, que ocurren antes de que haya
    texto. Más útil para diagnosticar; la garantía pasa a depender de que nadie llame con otra cosa.
  - **C. Detalle con forma fija:** nombre del fichero (de la tabla de modelos), código de respuesta (un
    número) y clase del error (de una lista). Mantiene la garantía; hay que cambiar lo que devuelve la
    descarga, que tiene muchas pruebas.
- **Cuándo retomarla:** la primera vez que haga falta diagnosticar un fallo y el motivo no baste.

### BL-72 — Moonshine pasa a la consola lo que su módulo nativo escriba como error

- **Estado:** Pendiente. Sin efecto visto.
- **Qué pasa:** el paquete de Moonshine (`module.js`) envía a la consola del worker la salida de errores de
  su módulo nativo, salvo un aviso conocido que filtra. Es código de terceros: el registro de diagnóstico
  de la extensión no lo controla, y la prueba de que solo él escribe en la consola no lo cubre.
- **Qué se ha visto** (2026-11-28, tarea 4.6): escuchando la consola del worker y de sus ocho hilos desde
  el arranque, durante capturas con Small y con Tiny, no ha salido ninguna línea.
- **Opciones:**
  - **A. Dejarlo.** No escribe nada en lo recorrido. Una versión nueva del paquete podría cambiarlo: la
    versión está fijada y se revisa al subirla.
  - **B. Silenciarlo en el parche** que ya se aplica al paquete al compilar. Garantía completa; se pierde
    lo que el módulo nativo diga cuando falla, que es justo cuando interesa.
  - **C. Repetir la escucha** de la consola como parte de la comprobación de integración (tarea 5.3, que ya
    inspecciona el tráfico de red).
- **Repetido en las tareas 5.1 y 5.3** (2026-11-30), con la extensión terminada: ninguna línea.
- **Cuándo retomarla:** al cambiar la versión de Moonshine.

### BL-73 — Al detener, el audio de la pestaña da un salto de unos 30 milisegundos

- **Estado:** Pendiente. Medido, sin oír.
- **Qué se ha visto** (2026-11-30, tarea 5.1, `docs/medicion.md`): con un tono sonando en la pestaña, el
  reloj de audio de la página va a la par del reloj real antes de detener (menos de 5 ms de diferencia en
  3 s) y después (menos de 5 ms en 5 s). Justo al pulsar «Detener» se separan de golpe entre 24 y 51 ms, en
  siete pasadas de siete. Al empezar la captura no pasa (de 0 a 4 ms). En la tarea 3.3 el mismo paso dio 3 ms
  como mucho, medido de otra forma.
- **Por qué importa:** la spec pide que, al terminar la captura, la llamada siga oyéndose sin interrupción.
  Un salto así puede oírse como un chasquido o un corte muy breve, o no oírse.
- **Sin comprobar:** si se oye, y si el salto es del sonido o solo del reloj con que se mide.
- **Opciones:**
  - **A. Escucharlo** en la llamada real de la tarea 5.4, pulsando «Detener» mientras alguien habla, y
    decidir con eso.
  - **B. Investigar el cierre de la captura:** en qué orden se cierran la pista y los dos contextos de
    audio, y si otro orden evita el salto.
  - **C. Dejarlo:** solo ocurre una vez, al detener.
- **Cuándo retomarla:** en la tarea 5.4.

### BL-74 — Un clic en el icono mientras el panel se está cerrando lo deja abierto, con su texto

- **Estado:** Pendiente. Visto solo cerrando el panel por el protocolo de depuración.
- **Qué se ha visto** (2026-11-30, tarea 5.1): el panel tarda 0,4 s en desaparecer desde que se pide su
  cierre. Con un clic en el icono 0,3 s después de pedirlo, la página del panel no llega a cerrarse: sigue
  abierta, con la captura terminada y el texto de antes a la vista. Esperando a que desaparezca, el panel
  que se abre después sale vacío, que es lo que pide la spec.
- **Sin comprobar:** si puede pasar cerrando el panel con su X, que es como lo cierra una persona.
- **Opciones:**
  - **A. Dejarlo.** Hace falta un clic en el icono en menos de medio segundo, y lo que se ve es el texto de
    la propia sesión del usuario.
  - **B. Comprobarlo en un Chrome con ventana** antes de decidir.
  - **C. Vaciar el texto en cuanto el panel recibe el aviso de que se cierra.** Cumple la spec también en
    ese caso; hay que distinguir ese aviso de otros que no son un cierre.
- **Cuándo retomarla:** con las comprobaciones pendientes en un Chrome con ventana.

### BL-75 — Las pruebas de Chrome viven en una carpeta temporal y se han perdido dos veces

- **Estado:** Pendiente de decisión.
- **Qué ha pasado:** los scripts que recorren los escenarios en un Chrome sin ventana no están en el
  repositorio (`docs/qa-manual.md` lo dice). El sistema borra de la carpeta temporal lo que lleva más de
  tres días sin tocarse: así se perdieron los de las tareas 2.4, 2.5, 3.2 y 3.3 y, el 2026-11-30, los de
  las tareas 3.4 y 4.1 y la librería común. Para la tarea 5.1 hubo que volver a escribir la parte perdida.
- **Qué hay ahora:** diez scripts y una librería común (unas 5 200 líneas) que entre todos recorren los 60
  escenarios, miden el retardo y la memoria y siguen el README desde una copia limpia. Siguen en la carpeta
  temporal.
- **Opciones:**
  - **A. Guardarlos en el repositorio** (por ejemplo en `tools/chrome/`), con un comando para lanzarlos.
    Cualquiera puede repetir el recorrido y dejan de perderse. Hay que repasarlos, quitarles las rutas de
    este ordenador y mantenerlos; descargan los modelos de verdad.
  - **B. Guardarlos fuera del repositorio**, en una carpeta que no se borre. No se pierden; siguen sin
    poder repetirse desde una copia del repositorio.
  - **C. Dejarlos como están.** Sin trabajo ahora; la próxima vez habrá que reescribirlos.
- **Cuándo retomarla:** antes de cerrar el change (tarea 5.5).

## Alternativas no elegidas en el diseño de `traduccion-en-vivo`

Opciones valoradas en su `design.md` (2026-11-30) que no se construyen tal cual en ese change.

### BL-76 — Traducir solo cuando la línea se cierra

- **Estado:** No elegida como única regla. Es la idea inicial del usuario (2026-11-20) y sigue dentro del
  diseño: la traducción que queda es la del cierre. Lo que no se elige es no traducir nada antes.
- **Qué es:** esperar a que la línea pase de provisional a definitiva y traducirla entonces, una sola vez.
- **A favor:** la traducción no se reescribe mientras se lee, y es lo más sencillo.
- **En contra:** con lo medido el 2026-11-20 (`docs/medicion.md`), solo el 42 % de las palabras tendría
  traducción en 2 s; la mediana es 2,4 s y una línea puede estar abierta hasta 9,5 s.
- **Cuándo retomarla:** si la traducción provisional molesta al leer. Hasta la tarea 2.1 es lo único
  construido.

### BL-77 — Traducir la línea abierta solo cuando lleva un rato abierta

- **Estado:** Aplazada. Está preparada como un ajuste del código (`PROVISIONAL_AFTER_MS` en
  `src/translation/queue.ts`, D3), con valor 0: la línea abierta se traduce desde el primer cambio. La
  espera está construida y con pruebas (2026-12-01), pero con otro valor no se ha visto en Chrome.
- **Qué es:** esperar un tiempo (2 s, por ejemplo) antes de traducir una línea que sigue abierta.
- **A favor:** menos reescritura: 50 de las 89 líneas medidas se cierran antes de 2 s y solo tendrían su
  traducción definitiva.
- **En contra:** las líneas de más de 2 s llevan el 80 % de las palabras, y sus primeras palabras pasarían
  del objetivo de 2 s.
- **Cuándo retomarla:** cuando el usuario pruebe la traducción en vivo (tarea 2.1) o con el dato de la
  tarea 3.1.

### BL-78 — Otras formas de enseñar la traducción

- **Estado:** No elegidas (D5): la traducción va debajo de cada línea.
- **Qué es:** dos columnas (original y traducción), enseñar solo la traducción, o poder ocultar el original.
- **A favor:** dos columnas dejan leer cada idioma de corrido; solo la traducción ocupa la mitad.
- **En contra:** el panel mide 360 px de ancho; sin el original no se puede comprobar una traducción dudosa.
- **Cuándo retomarla:** si al usar el panel el texto doble resulta demasiado largo. Poder ocultar el
  original sería un ajuste pequeño.

### BL-79 — Dar contexto al traductor para los trozos de frase

- **Estado:** Pendiente, sin medir.
- **Qué es:** una línea es un tramo entre pausas, no una frase. Traducir cada línea junto con la anterior,
  o juntar líneas hasta el punto, podría mejorar la traducción de las frases partidas.
- **A favor:** es de esperar que un traductor acierte más con frases completas que con trozos. Aquí no está
  medido.
- **En contra:** más retardo si se espera al punto; más reescritura si se retraduce la línea anterior.
- **Cuándo retomarla:** si al probarla las frases partidas se entienden mal.

### BL-80 — La primera vez, Chrome a veces rechaza la petición del traductor

- **Estado:** Resuelto en el adaptador (2026-11-30), con un resto pendiente.
- **Qué pasa:** en 2 de 4 primeras veces, `Translator.create()` se rechazó (`NotSupportedError`) mientras
  Chrome instalaba el paquete que esa misma petición había hecho descargar; un momento después ya lo daba
  por disponible. Detalle en `docs/medicion.md`. No sé de qué depende.
- **Qué se ha hecho:** tras un rechazo, el adaptador espera a que el paquete esté y lo pide otra vez.
- **Qué queda:** por ese camino Chrome no avisa del progreso, así que el panel dice «Preparando la
  traducción…» sin porcentaje. Con una conexión lenta está sin comprobar: la espera es de 2 minutos como
  mucho mientras Chrome diga que sigue descargando.
- **Después de la tarea 2.2 (2026-12-01):** por ese camino, como no hay avisos de progreso, a los 30 s
  salta el aviso de «No se ha podido preparar la traducción» aunque Chrome siga descargando. Sería una
  falsa alarma: la descarga sigue y, cuando termina, la traducción empieza sola. Sigue sin comprobar con
  una conexión lenta (aquí la descarga tarda de 2 a 4 s).
- **Cuándo retomarla:** si alguien lo ve con una conexión lenta.

### BL-81 — Un inicio de verdad sin conexión, sin el paquete del idioma, está sin comprobar

- **Estado:** Pendiente de comprobar (2026-12-01). No hay ningún fallo conocido.
- **Qué es:** el escenario «Sin conexión y sin el paquete» de la spec se ha comprobado con dos
  aproximaciones (tarea 2.2): la conexión cortada a los 0,5 s de «Iniciar» y un Chrome que no puede
  descargar componentes. En las dos, Chrome deja sin contestar la petición del traductor y el panel avisa a
  los 30 s. Falta verlo con el ordenador realmente sin red desde antes de pulsar.
- **Por qué no se ha hecho:** en el Chrome de prueba, la única forma permitida de cortar la red a Chrome
  entero (pausar su proceso de red) deja también sin cargar el modelo de voz si se hace antes de «Iniciar».
  No se ha investigado por qué; con el modo sin conexión de las herramientas de Chrome el modelo carga.
- **Qué podría pasar distinto:** que Chrome, sin red, rechace la petición enseguida en vez de dejarla
  colgada. Ese camino también acaba en el mismo aviso, a los 3 s (probado con un traductor simulado y
  forzando el rechazo en Chrome), pero no se ha visto con la red cortada de verdad.
- **Cómo comprobarlo a mano:** un perfil de Chrome nuevo, descargar el modelo de voz, quitar la wifi y
  pulsar «Iniciar»: tiene que transcribir y, en 30 s como mucho, avisar y ofrecer «Reintentar la
  traducción».
- **Elecciones sin medir:** los 30 s sin noticias antes de avisar y los 5 s de límite de cada traducción.

### BL-82 — Lo capturado con «Sin traducción» se traduce al volver a elegir un idioma

- **Estado:** Pendiente de decidir (2026-12-01). Visto en la tarea 2.3.
- **Qué pasa:** la cola de traducción guarda las líneas que se quedan sin traducir y las traduce cuando
  vuelve a haber traductor. Sirve para lo escrito antes de que el traductor esté listo y para lo que
  esperó a «Reintentar la traducción». Por lo mismo, si se captura con «Sin traducción» y después se
  elige un idioma y se pulsa «Iniciar», el texto de la captura anterior que siga en el panel también se
  traduce (en la pasada de prueba, 5 líneas). Nadie lo ha pedido así; tampoco lo contrario.
- **Lo mismo con un cambio de idioma:** lo que quedó sin traducir en una captura en francés saldría en el
  idioma de la siguiente. Lo ya traducido no cambia.
- **Opciones:** dejarlo (traducir lo que haya a la vista parece útil); o que «Sin traducción» y el cambio
  de idioma descarten lo pendiente, para que cada captura quede como se hizo; o un botón «Traducir lo
  anterior». Recomendación: dejarlo hasta que alguien lo use y opine.


### BL-83 — Con un segundo idioma, Chrome no informa del progreso de la descarga

- **Estado:** Pendiente de decidir (2026-12-02). Visto en las tareas 2.3 y 3.2, y aclarado con una sonda.
- **Qué pasa:** la primera vez que se prepara un idioma en un Chrome sin ningún paquete, Chrome va
  avisando del progreso y la extensión lo enseña («Descargando: 0 % … 99 %», en el panel y en los
  ajustes). Con un segundo idioma (francés o alemán, con el de español ya puesto) Chrome solo avisa al
  terminar, del 0 % y del 100 % en el mismo instante. Los ajustes pasan de «Preparando…» a «Preparado»
  sin porcentaje. Aquí tardó 5 s las tres veces.
- **Qué no es:** no es el rechazo de BL-80. En la sonda, la petición se resolvió a la primera.
- **A qué afecta:** al escenario «Preparar antes de la llamada», que pide el progreso a la vista. Se
  cumple con el primer idioma; con los siguientes, lo único que se ve es «Preparando…». Con una conexión
  lenta, además, a los 30 s saltaría el aviso de que no se ha podido preparar, aunque la descarga siga
  (el mismo resto que deja BL-80). Sin comprobar con una conexión lenta.
- **Opciones:**
  - **A. Dejarlo.** Sin trabajo. En esta conexión son 5 s de «Preparando…».
  - **B. Decir «Descargando…» sin porcentaje** cuando Chrome dice que está descargando y no da cifras. Poco
    trabajo; el texto es más claro, pero sigue sin haber cifra.
  - **C. No avisar a los 30 s mientras Chrome diga que sigue descargando.** Quita la falsa alarma con una
    conexión lenta, aquí y en BL-80. Hay que decidir hasta cuándo se espera.
- **Recomendación:** A ahora; B y C juntas si alguien lo ve con una conexión lenta.
