# Escenarios recorridos en Chrome

Los 60 escenarios de las tres specs (`captura-audio-pestana`, 15; `modelo-de-voz`, 24;
`transcripcion-en-vivo`, 21), comprobados en un Chrome de verdad, con su resultado y su fecha. Cada
escenario es una fila que empieza por su nombre, en la sección de su requisito. Se fueron recorriendo
tarea a tarea, entre el 2026-11-22 y el 2026-11-29, con la extensión de cada momento. El 2026-11-30 se
recorrieron todos otra vez con la extensión terminada y cargada desde cero (tarea 5.1): el resultado está
en la primera tabla, «Recorrido completo con la extensión terminada». Lo que no se ha podido recorrer está
dicho, y al final hay una lista de lo pendiente.

Los 21 escenarios de la spec `traduccion-en-vivo` (change del mismo nombre) están aparte, en la sección
«Traducción en vivo», recorridos el 2026-12-02.

## Cómo se ha recorrido

- **Equipo:** MacBook Air M1 (16 GB), macOS 26.6.2, Chrome 157.0.8103.79 y 157.0.8103.80. Fechas: 2026-11-22
  y, para lo que necesita que la descarga avance o una captura de verdad, 2026-11-23. Los escenarios de las
  tareas 3.4 y 4.1, el 2026-11-25 con Chrome 158.0.8127.37. Los de la tarea 4.2, el 2026-11-27 con ese
  mismo Chrome, y los de la 4.3, la 4.4, la 4.5 y la 4.6, el 2026-11-28. Los de la 4.7 y el tamaño Medium
  de la 4.4, el 2026-11-29. El recorrido completo de la 5.1, el 2026-11-30.
- **El clic en el icono** es el del protocolo de depuración (`Extensions.triggerAction`), no el del ratón:
  sin ventana no hay icono que pulsar.
- **La extensión que corre es la compilada.** Un perfil que ya tenía la extensión puede seguir con el
  service worker anterior aunque la carpeta haya cambiado. Desde la tarea 3.4, antes de empezar se carga
  dos veces y se compara el service worker que corre con el fichero compilado.
- **Chrome sin ventana, con un perfil temporal** y la extensión compilada (`npm run build`). Un script abre
  el panel y los ajustes, pulsa los botones y lee lo que hay en pantalla. Los scripts son temporales y no
  están en el repositorio. El 2026-11-30 la limpieza de la carpeta temporal del sistema se llevó parte de
  ellos, y para la tarea 5.1 hubo que escribirlos otra vez (BL-75).
- **La captura es de verdad** desde el 2026-11-23 (tarea 3.3): el panel captura una pestaña que reproduce
  audio y toma el bloqueo `translator-capture` al pulsar «Iniciar». El 2026-11-22 se simulaba: el script
  tomaba ese mismo bloqueo a mano desde la página del panel.
- **El panel transcribe con el tamaño elegido desde la tarea 4.2** (2026-11-27). Hasta entonces usaba
  siempre Tiny, y de los escenarios que terminan en una captura solo se recorría la parte de los ajustes.
- **Modelo dañado o incompleto.** Se prepara desde el script, en el perfil de la prueba: para dañarlo se
  sustituye un fichero guardado (`encoder.ort`) por 4 096 bytes a cero; para que falte una parte se quita un
  fichero de lo guardado.
- **Cómo se sabe que se transcribe con Small.** Se quita el Tiny de lo guardado y se corta la conexión: si
  aun así se transcribe, solo puede ser con Small.
- **«Sin conexión»** es el modo sin conexión de las herramientas de Chrome, no el Wi-Fi apagado. Ese modo no
  corta un fichero que ya se está bajando: lo deja terminar y falla en la petición siguiente.
- **Modelo descargado:** el 2026-11-22 se parte de una copia del perfil de la tarea 2.2, que tiene el Tiny
  descargado de verdad (7 ficheros, 51 441 771 bytes).
- **El servidor del modelo.** El 2026-11-22, `download.moonshine.ai` no aceptó conexiones desde la red de la
  prueba entre las 14:41 y las 17:46, como mínimo; otros sitios sí respondían. No se sabe si era el servidor
  o esa red. Ese día se midió qué ocurre cuando el servidor no contesta. El 2026-11-23 volvió a contestar y,
  entre las 10:08 y las 10:21, se recorrieron los escenarios en los que la descarga avanza: con el servidor
  real y partiendo de un perfil vacío. Volvió a pasar el 2026-11-28, de las 19:35 a las 21:33 como mínimo:
  el servidor no aceptaba conexiones, ni siquiera yendo a su dirección ya resuelta, mientras otros sitios
  respondían con normalidad (BL-69). El 2026-11-29 a las 19:25 volvía a contestar, y ese día se recorrió la
  tarea 4.4 con el tamaño Medium.
- **Procesador ocupado** (tarea 4.4). Para que el motor no dé abasto se abre, en el Chrome de la prueba,
  una pestaña con hilos que no hacen nada útil: compiten con el motor de igual a igual. Ocupar el procesador
  con procesos de fuera de Chrome no basta en este ordenador: macOS da prioridad a Chrome.
- **Motor terminado a mano** (tarea 4.5). El script entra en el worker del motor por el protocolo de
  depuración y ejecuta `self.close()`. Es lo que haría una persona en las herramientas de Chrome abiertas
  sobre el panel: en la consola, elegir el contexto de `stt-worker.js` y escribir `close()`. Chrome cierra
  el worker; la página del panel no recibe ningún error, solo deja de tener respuesta.
- **Consola y disco** (tarea 4.6). El script escucha desde su arranque la consola del panel, la del worker
  del motor, la de sus ocho hilos y la del service worker. Con Chrome ya cerrado busca las frases
  transcritas, en UTF-8 y en UTF-16, en todos los ficheros del perfil. Como control busca también el título
  de la pestaña de prueba, que sí está: Chrome lo guarda en su historial.
- **Lo que se oye** (tarea 4.7). Sin ventana nadie oye el audio. En su lugar, la pestaña de la llamada
  reproduce un tono fijo de 440 Hz y una sonda mide, en la página del panel, lo que la extensión manda a la
  salida de audio. La sonda no cambia el código de la extensión y deja esa salida a volumen cero. También se
  mira que Chrome da la pestaña por audible y que su reloj de audio no se separa del reloj real.
- **Voz sin silencios** (tarea 4.7). El audio de referencia tiene un silencio de 18 s (del segundo 29 al
  48). Para los pasos que esperan texto se usa el tramo del segundo 48 al 172, que no tiene ninguno de más
  de 3 s.
- **Red** (tarea 4.7). Se registran las peticiones del panel, del service worker, del worker del motor, de
  sus ocho hilos y del procesador de audio, desde antes de que arranquen.
- **Descarga frenada.** Para que dé tiempo a verla, la velocidad se limita con las herramientas de Chrome
  (entre 0,5 y 6 MB/s, según el caso).
- **Parada a mitad de un fichero.** Ni el modo sin conexión ni el límite de velocidad de Chrome dejan una
  descarga parada a mitad de un fichero. Se consigue pausando medio minuto el proceso de red del Chrome de
  la prueba: la página sigue viva y deja de recibir datos.

## Recorrido completo con la extensión terminada

Tarea 5.1. Recorrido el 2026-11-30 con Chrome 158.0.8127.37 sin ventana y la extensión compilada ese mismo
día para producción (`npm run build`). «Desde cero» quiere decir dos perfiles de Chrome nuevos y vacíos: uno
empieza por los ajustes y otro por un «Iniciar» sin conexión y sin modelo. La voz es el audio de referencia.
Cada escenario se da por cumplido cuando pasan todas las comprobaciones que le tocan: 161 en total para
59 de los 60, dentro de 13 pasadas con 250 comprobaciones, todas cumplidas. Dos de esas pasadas se
repitieron después de corregir la prueba. El escenario que queda, la medición del retardo, se hizo ese mismo
día con la versión de desarrollo (tarea 5.2). Las medidas y los matices están en `docs/medicion.md` (5.1 y
5.2). Las secciones de más abajo conservan el detalle de la primera vez que se recorrió cada escenario.

**`captura-audio-pestana` (15 escenarios)**

| Escenario | Resultado el 2026-11-30 | Pasada |
|---|---|---|
| Inicio en la pestaña de la llamada | Cumple | Captura y red |
| Abrir el panel no captura nada | Cumple | Captura y red |
| Pestaña objetivo antes de iniciar | Cumple | Captura y red |
| El usuario cambia de pestaña durante la captura | Cumple | Captura y red |
| Audio durante la captura | Cumple, medido y sin oírlo | Captura y red |
| Audio al terminar la captura | Cumple, medido y sin oírlo; al detener, el reloj de audio de la pestaña da un salto de unos 30 ms (BL-73) | Captura y red |
| Clic en el icono desde otra pestaña con una captura activa | Cumple | Captura y red |
| El usuario detiene la captura | Cumple | Panel |
| Se cierra el panel | Cumple, cerrándolo desde el script | Panel |
| Se cierra la pestaña capturada | Cumple | Panel |
| La pestaña capturada navega a otra página | Cumple | Panel |
| Aviso durante la captura | Cumple | Interfaz |
| Aviso al terminar | Cumple | Interfaz |
| Página protegida del navegador | Cumple, con `chrome://version` | Panel |
| La extensión no se ha activado en esa pestaña | Cumple | Panel |

**`modelo-de-voz` (24 escenarios)**

| Escenario | Resultado el 2026-11-30 | Pasada |
|---|---|---|
| Primer uso | Cumple | Ajustes |
| Elegir otro tamaño | Cumple | Small |
| Elegir un tamaño más lento | Cumple | Ajustes |
| Volver a Tiny | Cumple | Ajustes |
| Reinicio del navegador | Cumple | Small, tras reiniciar |
| Ajustes abiertos con una captura activa | Cumple | Ajustes |
| La captura termina | Cumple | Ajustes |
| Un tamaño descargado y otro no | Cumple | Ajustes |
| Los datos guardados se han borrado | Cumple | Ajustes |
| Primera transcripción con un tamaño | Cumple | Descarga 1, Small |
| Modelo ya guardado | Cumple | Descarga 1 |
| Descarga ya en marcha desde los ajustes | Cumple | Descarga 2 |
| Descargar antes de la llamada | Cumple | Ajustes |
| Iniciar después de la descarga anticipada | Cumple | Ajustes, Descarga 2 |
| Cancelar en el panel | Cumple | Descarga 1 |
| Cancelar en los ajustes | Cumple | Ajustes |
| Primer uso sin conexión | Cumple | Descarga 1 |
| La conexión se corta a mitad de la descarga | Cumple | Descarga 1 |
| Reintento con la conexión recuperada | Cumple | Descarga 1 |
| El servidor de descarga no contesta | Cumple | Descarga 1 |
| Transcribir sin conexión | Cumple | Descarga 1 |
| Tras reiniciar el navegador | Cumple | Descarga 2 |
| Modelo guardado dañado | Cumple | Descarga 2 |
| Volver a descargar | Cumple | Descarga 2 |

**`transcripcion-en-vivo` (21 escenarios)**

| Escenario | Resultado el 2026-11-30 | Pasada |
|---|---|---|
| Alguien habla en la llamada | Cumple | Captura y red |
| Silencio en la llamada | Cumple | Panel |
| Corrección del texto provisional | Cumple | Panel |
| Un fragmento pasa a definitivo | Cumple | Panel |
| La captura termina con un fragmento abierto | Cumple, con el matiz ya anotado: el texto que queda es la última versión que da el motor al cerrar | Panel |
| Medición con el audio de referencia | Cumple: 95,5 %, 94,9 % y 95,0 % de las palabras dentro de 1,5 s | Medición (tarea 5.2) |
| Consulta del retardo durante una captura | Cumple, con el matiz ya anotado (BL-67) | Retardo |
| Aviso del idioma antes de iniciar | Cumple | Interfaz |
| Aviso del idioma durante la captura | Cumple | Interfaz |
| Lectura en directo | Cumple | Interfaz |
| El usuario relee texto anterior | Cumple | Interfaz |
| El motor falla durante una captura | Cumple | Fallo del motor |
| Volver a iniciar tras un fallo | Cumple | Fallo del motor |
| La transcripción se queda atrás con un tamaño grande | Cumple, con Medium y con Small | Carga con Medium, Carga con Small |
| La transcripción se queda atrás con Tiny | Cumple | Carga con Tiny |
| El retardo vuelve a la normalidad | Cumple | Carga con Medium, Carga con Small, Carga con Tiny |
| Tráfico de red durante una captura | Cumple | Captura y red |
| Se pierde la conexión durante una captura | Cumple | Captura y red |
| Nueva captura sin cerrar el panel | Cumple | Panel |
| El usuario limpia la transcripción | Cumple | Panel |
| Se cierra y se reabre el panel | Cumple | Panel |

## Cómo se abren los ajustes

| Punto | Resultado | Detalle |
|---|---|---|
| Enlace «Ajustes» del panel | Funciona | Abre la página de ajustes en una pestaña. Un segundo clic no abre otra. |
| Clic derecho en el icono → «Opciones» | Sin pulsar | Sin ventana no se puede usar ese menú. Sí está comprobado, con una prueba automática, que la extensión declara su página de opciones y que se abre en una pestaña. |

## Tamaño del modelo elegible en los ajustes

| Escenario | Resultado | Detalle |
|---|---|---|
| Primer uso | Cumple | Sin nada guardado: Tiny (51 MB), Small (165 MB) y Medium (305 MB), con Tiny elegido. Los tres figuran como «Pendiente de descarga» y solo Tiny ofrece «Descargar ahora». |
| Elegir otro tamaño | Cumple (la captura, el 2026-11-27) | Al elegir Small queda guardado como tamaño elegido. «Iniciar» descarga entonces el Small: el panel cuenta hasta «165 de 165 MB», se piden sus 7 ficheros y ninguno de Tiny (165 489 086 bytes guardados) y, 20,8 s después del clic, transcribe. Con el Tiny quitado de lo guardado y sin conexión, otro «Iniciar» transcribe en 0,6 s y llega texto: solo puede ser con Small. |

## Aviso en los tamaños más lentos

| Escenario | Resultado | Detalle |
|---|---|---|
| Elegir un tamaño más lento | Cumple | Con Small: «Small es más preciso que Tiny, pero más lento: el texto puede llegar con más retardo.» Con Medium, el mismo texto con su nombre. Aparece en 0,05 s. |
| Volver a Tiny | Cumple | El aviso desaparece. |

## El tamaño elegido se recuerda

| Escenario | Resultado | Detalle |
|---|---|---|
| Reinicio del navegador | Cumple (la captura, el 2026-11-27) | Con Small elegido se cierra Chrome y se abre de nuevo con el mismo perfil: los ajustes muestran Small como elegido, con su aviso. La siguiente captura lo usa: sin el Tiny guardado y sin conexión, «Iniciar» transcribe en 0,7 s, sin descargar nada, y llega texto. |

## El tamaño no se cambia durante una captura

Con una captura de verdad (2026-11-23, dos pasadas). El 2026-11-22, con la captura simulada, el resultado
fue el mismo.

| Escenario | Resultado | Detalle |
|---|---|---|
| Ajustes abiertos con una captura activa | Cumple | Los tres tamaños salen desactivados y se lee «Hay una transcripción en marcha. Para cambiar el tamaño del modelo, detenla primero.» Abriendo los ajustes durante la captura, desde el primer momento (0,06 y 0,10 s). Si ya estaban abiertos, 0,14 y 0,75 s después de pulsar «Iniciar»: miran una vez por segundo. Pulsar un tamaño desactivado no cambia nada. |
| La captura termina | Cumple | Sin recargar, el selector vuelve a estar disponible y el texto desaparece: entre 0,04 y 0,63 s después de «Detener», en dos páginas de ajustes abiertas a la vez. |
| Fuera de la spec: clic en un tamaño justo al empezar la captura | Correcto | Con un clic hecho antes de que los ajustes hayan visto la captura, el tamaño **no** se guarda y el aviso aparece (0,03 s). Al terminar la captura, el aviso se retira. |
| Fuera de la spec: el panel todavía está en «Preparando…» | Correcto | Los ajustes ya no dejan cambiar el tamaño: el panel toma el bloqueo al pulsar «Iniciar» (a los 0,01 s del clic), antes de cargar el modelo. Visto en la primera pasada: los ajustes se desactivaron con el panel todavía preparando. |

## Los ajustes indican qué tamaños están descargados

| Escenario | Resultado | Detalle |
|---|---|---|
| Un tamaño descargado y otro no | Cumple | Con el Tiny guardado: Tiny «Descargado», Small y Medium «Pendiente de descarga» (0,06 s, sin ninguna petición al servidor). Con Tiny elegido no se ofrece «Descargar ahora»; al elegir Small se ofrece en Small. |
| Los datos guardados se han borrado | Cumple | Chrome borra lo guardado por la extensión. Unos ajustes abiertos después muestran los tres tamaños como «Pendiente de descarga» y ofrecen «Descargar ahora» en el elegido. |
| Fuera de la spec: falta un fichero del modelo | Correcto | Con 6 de los 7 ficheros de Tiny, los ajustes lo dan por «Pendiente de descarga». |
| Fuera de la spec: se borra con los ajustes ya abiertos | Correcto, con un matiz | Mientras esa pestaña sigue a la vista, sigue diciendo «Descargado»: nadie le avisa. Se pone al día al volver a ella desde otra pestaña (visto: al instante). También está previsto que lo haga al recibir el foco; eso no se ha podido probar sin ventana. |

## Descarga anticipada desde los ajustes

| Escenario | Resultado | Detalle |
|---|---|---|
| Descargar antes de la llamada | Cumple (2026-11-23) | Con la red limitada a 6 MB/s. «Descargar ahora»: la fila va contando megabyte a megabyte hasta «Descargando: 51 de 51 MB», con «Cancelar». A los 9,6 s figura «Descargado» y ya no se ofrece «Descargar ahora»; quedan guardados los 7 ficheros. Una segunda página de ajustes que pulsa «Descargar ahora» a mitad se suma a la misma descarga: muestra el mismo progreso con «Cancelar», no pide nada al servidor (7 peticiones en total, todas de la primera página) y termina en «Descargado» sin recargar. |

## La descarga se puede cancelar

| Escenario | Resultado | Detalle |
|---|---|---|
| Cancelar en los ajustes | Cumple | Con la descarga avanzada (2026-11-23, red limitada a 4 MB/s, «Descargando: 10 de 51 MB»): «Cancelar» devuelve la fila a «Pendiente de descarga» con «Descargar ahora» al instante y sin mensaje de fallo; otra página de ajustes abierta muestra lo mismo. No se pide ningún fichero más y el que estaba a medias no se guarda. Quedan guardados los dos ficheros que ya estaban completos: el tamaño no figura como descargado y la siguiente descarga no los vuelve a pedir. Con el servidor sin contestar (2026-11-22, «Descargando: 0 de 51 MB»): igual; la petición se corta, no queda nada guardado y ningún bloqueo tomado. |

## Descarga que no se completa

Los escenarios de la spec hablan del panel: están en «El modelo de voz en el panel», más abajo. Aquí está lo
que se ve en los ajustes, que muestran el fallo en la misma fila donde iba el progreso.

| Caso | Resultado | Detalle |
|---|---|---|
| Sin conexión | Cumple | «Descargar ahora» sin conexión: en 0,05 s la fila pasa a «Descarga no completada», con «Reintentar» y el texto «No se ha podido descargar el modelo de voz: no hay conexión con el servidor de descarga. La primera vez hace falta conexión a internet.» «Reintentar», todavía sin conexión, termina igual. No queda nada guardado y el tamaño sigue sin figurar como descargado. |
| La conexión se corta a mitad | Cumple en los ajustes (2026-11-23) | Dos formas de cortar. **Modo sin conexión** a los 12 de 51 MB: Chrome deja terminar el fichero que se estaba bajando y falla al pedir el siguiente; 3,2 s después del corte la fila pasa a «Descarga no completada», con «Reintentar» y el texto de falta de conexión de la fila anterior. **Datos que dejan de llegar** a los 37 de 51 MB (ver la sección siguiente): a los 30 s, «Descarga no completada», «Reintentar» y «La descarga del modelo de voz no se ha completado: se ha cortado antes de terminar.» En los dos casos el tamaño no figura como descargado y solo quedan guardados los ficheros completos (3 de 7). |
| Reintento con la conexión recuperada | Cumple en los ajustes (2026-11-23); en el panel, más abajo | Después de cada uno de los dos cortes: «Reintentar» pide solo los 4 ficheros que faltaban y la fila termina en «Descargado», sin botón (a los 5,8 s y a los 1,9 s). Tras el primero, otra página de ajustes abierta pasa a «Descargado» sin recargar. Matiz de ese día: al pulsar, la fila decía «Descargando: 0 de 51 MB» durante una décima de segundo como mucho, antes de contar lo ya guardado (35 de 51 MB). Cambiado en la tarea 4.2 (BL-53): ahora dice «Descargando…», sin número, hasta que se sabe cuánto hay. Ese instante solo tiene pruebas automáticas; en Chrome no se ha vuelto a mirar. |
| Falta de espacio para guardar | Sin recorrer en Chrome | Solo con pruebas automáticas: el texto es «No se ha podido guardar el modelo de voz en este ordenador. Puede que falte espacio en el disco.» |

## La descarga no espera indefinidamente al servidor

Caso real: el servidor del modelo sin contestar (ver arriba). Recorrido el 2026-11-22 a las 17:47, con
Chrome 157.0.8103.80, después de añadir el límite de 30 segundos (tarea 2.5). Las dos últimas filas, el
2026-11-23, ya con el servidor disponible.

| Escenario | Resultado | Detalle |
|---|---|---|
| El servidor de descarga no contesta, en los ajustes | Cumple | La fila está **30 s** en «Descargando: 0 de 51 MB», con «Cancelar». A los 30 s pasa a «Descarga no completada», con «Reintentar» y el texto de falta de conexión con el servidor. «Reintentar» termina igual, otros 30 s después. Antes del límite eran 150 s, lo que espera Chrome antes de rendirse. Repetido el 2026-11-23 con el servidor disponible y la red limitada a 1 byte por segundo, que deja una petición sin respuesta: igual, a los 30 s. |
| «Cancelar» durante esa espera | Correcto | La fila vuelve a «Pendiente de descarga» al instante, y sigue así pasado el límite: no aparece ningún fallo después. No queda nada guardado ni ningún bloqueo tomado. |
| El servidor de descarga no contesta, en el panel | Cumple (2026-11-27) | Con la red limitada a 1 byte por segundo, que deja la petición sin respuesta: el panel está **30,0 s** en «Descargando el modelo de voz: 35 de 51 MB», con «Cancelar»; después dice el texto de falta de conexión con el servidor y ofrece «Reintentar». No queda nada en marcha ni se guarda nada más. Antes de la tarea 4.2 el panel descargaba por su cuenta, sin este límite: 76 s en «Preparando…» y un error de Chrome sin pulir. Visto además en un caso real el 2026-11-28, con el servidor sin aceptar conexiones: 30,0 s en «Descargando el modelo de voz…», el mismo texto y «Reintentar». |
| Los datos dejan de llegar a mitad de un fichero | Cumple (2026-11-23) | Con la red limitada a 0,5 MB/s, a los 37 de 51 MB (a mitad del cuarto fichero) se pausa el proceso de red del Chrome de la prueba. La fila sigue en «Descargando: 37 de 51 MB», con «Cancelar», durante **30,0 s**; después pasa a «Descarga no completada», con «Reintentar» y «La descarga del modelo de voz no se ha completado: se ha cortado antes de terminar.» La petición queda cancelada, el fichero a medias no se guarda y no queda ningún bloqueo tomado. |
| Una descarga lenta que sigue avanzando no falla | Cumple (2026-11-23) | Con la red limitada a 60 kB/s durante 80 s: la fila avanza un megabyte cada 17 s (de 35 a 40 de 51 MB) y no falla; «Cancelar» responde al instante. Con 300 bytes por segundo durante 100 s (llegan 1 500 bytes cada 5 s): tampoco falla. |

## Inicio de la captura, pestaña objetivo y audio de la llamada

Recorrido el 2026-11-29 con Chrome 158.0.8127.37 y el Tiny ya guardado: no se descarga nada. Son los
escenarios de `captura-audio-pestana` que faltaban en esta lista (tarea 4.7): los requisitos «La captura
empieza solo por acción expresa del usuario», «La pestaña que se captura está identificada», «La llamada
sigue oyéndose durante la captura» y «Una sola captura activa». Se vieron por primera vez en las tareas 3.2
y 3.3 (`docs/medicion.md`). Hay dos pestañas: la de la llamada y otra. Las medidas están en
`docs/medicion.md` (4.7).

| Escenario | Resultado | Detalle |
|---|---|---|
| Inicio en la pestaña de la llamada | Cumple | Con el clic en el icono desde la pestaña de la llamada y Tiny guardado, «Iniciar» pasa a «Transcribiendo» en 0,4 s. Chrome da por capturada esa pestaña y ninguna otra, y el panel muestra el aviso de captura. |
| Abrir el panel no captura nada | Cumple | Con el panel abierto y sin pulsar «Iniciar», 4 s después: ninguna pestaña capturada, ningún bloqueo, ningún motor en marcha, nada de audio hacia la salida y ninguna petición de red. Lo guardado no cambia. |
| Pestaña objetivo antes de iniciar | Cumple | El panel dice «Pestaña: Llamada de prueba 4.7», el título de la pestaña del clic. |
| El usuario cambia de pestaña durante la captura | Cumple | Con la otra pestaña a la vista durante 8 s, sin clic en el icono: Chrome sigue dando por capturada la de la llamada, el panel sigue en «Transcribiendo» con su título y el texto sigue creciendo (de 392 a 549 letras). |
| Audio durante la captura | Cumple, medido y sin oírlo | El panel manda la pestaña a la salida de audio por una sola vía. En 20 lecturas durante 6 s, lo que va a la salida es el tono de la pestaña al mismo volumen (entre 0,1760 y 0,1775; el tono es 0,1768), sin cortes. Chrome da la pestaña por audible y sin silenciar, antes y durante. Su reloj de audio se separa 4 ms del real al empezar la captura. Falta oírlo: tarea 5.4. |
| Audio al terminar la captura | Cumple, medido y sin oírlo | Con el tono sonando, «Detener»: la pestaña deja de estar capturada, la vía de audio del panel se cierra y Chrome sigue dando la pestaña por audible y sin silenciar. Su reloj de audio se separa 24 ms del real en ese paso: no se para. Falta oírlo: tarea 5.4. |
| Clic en el icono desde otra pestaña con una captura activa | Cumple | El clic llega: la extensión anota la otra pestaña. La captura de la primera continúa, sigue habiendo una sola pestaña capturada y un solo bloqueo, y el panel sigue diciendo «Pestaña: Llamada de prueba 4.7» y «Transcribiendo», con texto nuevo (de 549 a 717 letras). Al detener, el panel pasa a mostrar la otra pestaña, la del último clic. |

## Fin de la captura

Recorrido el 2026-11-25 con Chrome 158.0.8127.37 y el Tiny ya guardado: no se descarga nada. La pestaña
capturada reproduce voz en inglés. Después de cada caso se mira que no queda nada en marcha: Chrome no da
ninguna pestaña por capturada, la pista de audio está terminada, los dos contextos de audio cerrados y el
bloqueo `translator-capture` libre. Las medidas están en `docs/medicion.md` (3.4).

| Escenario | Resultado | Detalle |
|---|---|---|
| El usuario detiene la captura | Cumple | Con texto ya en pantalla, «Detener»: el panel vuelve a ofrecer «Iniciar» 4 ms después del clic, sin ningún mensaje y con el texto conservado. No queda nada en marcha. |
| Se cierra el panel | Cumple, cerrándolo desde el script | Con una captura en marcha y texto llegando se cierra la página del panel. A los 0,48 s ya no existe, y con ella se van el motor y su modelo; en ese mismo momento el bloqueo queda libre y la pestaña deja de estar capturada. La pestaña sigue abierta. Un panel abierto después empieza vacío y vuelve a capturar. Falta cerrarlo con su X en un Chrome con ventana. |
| Se cierra la pestaña capturada | Cumple | Ocho veces: cuatro cerrándola desde fuera y cuatro desde la extensión, la mitad con voz sonando y la mitad en silencio. El panel vuelve a «Iniciar» con «La pestaña que se estaba transcribiendo se ha cerrado. El texto se conserva.» entre 36 y 90 ms después del cierre. En ninguna queda nada en marcha. |
| La pestaña capturada navega a otra página | Cumple | A otra página del mismo sitio y a una de otro sitio. La captura sigue con la misma pestaña, el panel sigue en «Transcribiendo» sin ningún mensaje y al motor le siguen llegando 20 bloques de audio por segundo. Con voz en la página nueva llega texto nuevo. «Detener» la termina después. Matiz: el panel sigue mostrando el título de la primera página (BL-54). |
| Fuera de la spec: clic en el icono desde otra pestaña durante la captura, y la capturada se cierra | Correcto | El panel dice que la pestaña se cerró y pasa a mostrar la otra, lista para «Iniciar». |
| Fuera de la spec: Chrome deja de capturar con la pestaña abierta | Correcto | Forzado desde el script: no se conoce ninguna forma real de que ocurra. El panel vuelve a «Iniciar» en 23 ms y dice que Chrome ha dejado de capturar la pestaña, que el texto se conserva y que se pulse «Iniciar» para seguir. No dice que la pestaña se cerró. |
| Fuera de la spec: la página capturada se rompe | **La captura no termina** | Con la página rota a propósito y la pestaña todavía abierta, 8 s después el panel sigue en «Transcribiendo»: Chrome no avisa de nada y sigue entregando bloques de audio, sin que llegue texto nuevo. «Detener» la termina. Anotado en el BACKLOG (BL-59). |

## Pestaña que no se puede capturar

Recorrido el 2026-11-25, como la sección anterior. Después de cada «Iniciar» se lee el panel unas 65 veces
durante 1,5 s: en ningún caso llega a decir «Transcribiendo».

| Escenario | Resultado | Detalle |
|---|---|---|
| Página protegida del navegador | Cumple; la tienda de extensiones, sin recorrer | Con `chrome://version`, `chrome://extensions`, `chrome://newtab` y `chrome://settings`. El clic en el icono abre el panel, que muestra «Pestaña: sin título». «Iniciar»: «Esta página es del navegador y no se puede transcribir. Abre la llamada en otra pestaña y haz clic en el icono de TRANSLATOR desde ella.» El panel no pasa por «Preparando…», no se pide la captura a Chrome y no queda nada en marcha. Con un clic en el icono desde la pestaña de la llamada, el mensaje desaparece. La tienda de extensiones no se ha podido abrir con el perfil temporal. |
| La extensión no se ha activado en esa pestaña | Cumple | Después del clic en el icono, la pestaña pasa a una página de otro sitio y se pulsa «Iniciar». A los 0,3 s: «Chrome no permite capturar esta pestaña porque TRANSLATOR no está activado en ella. Haz clic en el icono de TRANSLATOR en la pestaña de la llamada.» No queda nada en marcha. Con un clic en el icono desde esa pestaña el mensaje desaparece, e «Iniciar» la captura. |
| Fuera de la spec: la pestaña objetivo se cerró antes de «Iniciar» | Correcto | A los 0,3 s: «La pestaña se ha cerrado. Haz clic en el icono de TRANSLATOR en la pestaña de la llamada.» Igual si la que se cerró era la que se estaba transcribiendo y se vuelve a pulsar «Iniciar» sin elegir otra. |
| Fuera de la spec: `about:blank`, `data:` y `view-source:` | Correcto, con un matiz | Llegan sin dirección, como las páginas del navegador, y reciben el mismo mensaje. No se capturan. El mensaje las llama «del navegador» (BL-58). |
| Fuera de la spec: una página abierta desde un fichero del ordenador | Se captura | Llega con su dirección y su título, e «Iniciar» la transcribe como a cualquier otra. |
| Fuera de la spec: clic en el icono en una pestaña recién abierta, antes de que cargue nada | **Mensaje equivocado** | El clic llega sin dirección y la pestaña queda anotada como página del navegador. Ya cargada, «Iniciar» dice que es del navegador, y no lo es. Con otro clic en el icono queda bien y se captura. Anotado en el BACKLOG (BL-58). |
| Fuera de la spec: se hace lo que pide el mensaje y la pestaña tiene el mismo título | **El mensaje se queda** | La pestaña cambia a una página de otro sitio con el mismo título; «Iniciar» pide el clic en el icono; se hace, y el mensaje sigue en el panel. «Iniciar» funciona y entonces lo quita. Anotado en el BACKLOG (BL-57). |

Ese día, en el caso de la extensión sin activar y en el de la pestaña cerrada antes de «Iniciar», el panel
decía durante unas décimas «Descargando el modelo de voz…» antes del mensaje, aunque el modelo ya estaba
guardado. Cambiado en la tarea 4.2 (BL-55): con el modelo guardado el panel pasa de «Preparando…» al mensaje.
Repetida la pasada el 2026-11-27 con el panel nuevo: 51 comprobaciones de 51. Con una página protegida el
mensaje sale al instante, como antes.

## Texto del panel

Recorrido el 2026-11-25 con Chrome 158.0.8127.37 y el Tiny ya guardado: no se descarga nada. La pestaña
capturada reproduce el audio de referencia (voz en inglés). Son los escenarios de `transcripcion-en-vivo`
que dependen del estado del panel (tarea 4.1). Las medidas están en `docs/medicion.md` (4.1).

| Escenario | Resultado | Detalle |
|---|---|---|
| Silencio en la llamada | Cumple | Captura de 10 s con la pestaña en silencio: no aparece ningún texto y el panel sigue en «Transcribiendo». Al detenerla no queda un hueco ni una separación de más. |
| Corrección del texto provisional | Cumple | El mismo párrafo provisional cambia de texto en su sitio: de «But» a «You just go.»; en otra pasada, de «Let me just go.» a «Let me just go on and let it go». En todo el recorrido no hay más de un párrafo provisional a la vez ni dos párrafos seguidos con el mismo texto. Las primeras frases del audio son tan cortas («Um,», «Okay.») que pasan a definitivo sin corrección intermedia: la corrección se ve con unos segundos más de voz. |
| Un fragmento pasa a definitivo | Cumple | El texto provisional va en cursiva y gris; al cerrarse pasa a letra normal. Los fragmentos definitivos no cambian después: ni durante la captura, ni al detenerla, ni al hacer otra. |
| La captura termina con un fragmento abierto | Cumple, con un matiz | «Detener» con «You just go.» en provisional: 82 ms después el panel ofrece «Iniciar», no queda nada provisional y hay un fragmento definitivo más, una sola vez. Matiz: el texto definitivo es la última versión que da el motor al cerrar («You just get on it and then you'»), no letra por letra el que se veía al pulsar. |
| Nueva captura sin cerrar el panel | Cumple | El texto anterior sigue igual y el nuevo va debajo, en su propio bloque, con una línea discontinua encima. La línea aparece con el primer texto nuevo, no al pulsar «Iniciar». |
| El usuario limpia la transcripción | Cumple | Con cinco fragmentos en dos bloques y un aviso a la vista, «Limpiar»: el panel queda sin texto, con la frase «Aquí aparecerá el texto de la llamada.», sin el aviso y con «Limpiar» apagado. No se pone nada en marcha. La captura siguiente empieza arriba, sin separación. |
| Se cierra y se reabre el panel | Cumple | Visto en «Se cierra el panel» de la sección «Fin de la captura», repetida hoy con el panel nuevo: un panel abierto después empieza vacío. Además, un segundo panel abierto durante una captura no muestra el texto del primero. |
| Fuera de la spec: «Limpiar» con una captura en marcha | Correcto | Está apagado en «Preparando…», «Transcribiendo» y «Deteniendo…», y pulsarlo desde el script no quita nada. También está apagado cuando no hay texto. |
| Fuera de la spec: un «Iniciar» que no llega a empezar entre dos capturas | Correcto | En una página del navegador: sale el aviso, el texto sigue igual y no queda ningún bloque vacío ni una separación de más. |
| Fuera de la spec: otro panel abierto durante la captura | Correcto | Dice «Ya hay una transcripción en marcha en otra ventana. Para empezar aquí, detenla primero.», con «Iniciar» y «Limpiar» apagados. Al detener la captura, quita el aviso y ofrece «Iniciar» (0,9 s después). El panel que captura no enseña ese aviso en ningún momento del recorrido. |
| Fuera de la spec: panel estrecho (320 px) | Correcto | La fila de botones no se sale y «Limpiar» queda al final, en el mismo sitio con y sin el texto del estado. |

Ese día, con el modelo ya guardado, cada «Iniciar» pasaba unas décimas por «Descargando el modelo de voz…».
Desde la tarea 4.2 ya no (BL-55): de «Preparando…» pasa a «Transcribiendo». Repetida la pasada el 2026-11-27
con el panel nuevo: 38 comprobaciones de 38.

## El modelo de voz en el panel

Recorrido el 2026-11-27 con Chrome 158.0.8127.37, la extensión compilada y el servidor real de Moonshine,
partiendo de un perfil vacío. Son los escenarios de `modelo-de-voz` que la spec sitúa en el panel (tarea 4.2).
Un observador en la página del panel anota cada estado por el que pasa y el botón que ofrece en cada uno.
Después de cada caso se mira que no queda nada en marcha: Chrome no da ninguna pestaña por capturada y no
hay ningún bloqueo tomado. Las medidas están en `docs/medicion.md` (4.2).

| Escenario | Resultado | Detalle |
|---|---|---|
| Primer uso sin conexión | Cumple | Sin nada guardado y sin conexión, «Iniciar»: a los 0,03 s el panel dice «No se ha podido descargar el modelo de voz: no hay conexión con el servidor de descarga. La primera vez hace falta conexión a internet.» y el botón pasa a «Reintentar». No llega a «Transcribiendo», no se guarda nada y los ajustes siguen dando Tiny por pendiente. «Reintentar», todavía sin conexión, termina igual. |
| Primera transcripción con un tamaño | Cumple | Con Small elegido y nada suyo guardado: «Descargando el modelo de voz: 0 de 165 MB» y va contando megabyte a megabyte hasta 165, con «Cancelar» en el sitio de «Iniciar». Al terminar pasa por «Preparando…» y a «Transcribiendo» sin pulsar nada (20,8 s después del clic); con voz en la pestaña llega texto. Con Tiny se ve lo mismo sobre 51 MB (en «Cancelar en el panel», hasta los 8 MB, y entero en «Volver a descargar»). Mientras dura la descarga Chrome no da ninguna pestaña por capturada y el panel no enseña el aviso de captura; después sí. |
| Modelo ya guardado | Cumple | «Iniciar»: «Preparando…» y «Transcribiendo» entre 0,3 y 0,6 s después. El panel no dice que descarga y no se pide nada al servidor, ni desde el panel ni desde el motor. |
| Descarga ya en marcha desde los ajustes | Cumple | Falta un fichero del modelo (8 MB). «Descargar ahora» en los ajustes, con la red de esa página limitada a 0,7 MB/s. Con la fila en «Descargando: 44 de 51 MB», «Iniciar» en el panel: a los 0,02 s muestra «Descargando el modelo de voz: 44 de 51 MB», con «Cancelar», y sigue ese mismo progreso. La única petición al servidor es la de los ajustes. Mientras tanto no se captura. Al terminar, el panel transcribe solo (11,7 s después del clic), llega texto y los ajustes pasan a «Descargado». |
| Iniciar después de la descarga anticipada | Cumple | Terminada la descarga con «Descargar ahora» en los ajustes, «Iniciar» transcribe en 0,3 s sin decir que descarga y sin pedir nada. |
| Cancelar en el panel | Cumple | A los 8 de 51 MB, «Cancelar»: el panel vuelve a ofrecer «Iniciar» al instante, sin aviso. La petición a medias se corta y en los 3 s siguientes no se pide nada más ni empieza ninguna captura. Quedan guardados solo los dos ficheros completos, los ajustes dicen «Pendiente de descarga» y no queda nada en marcha. Con la descarga empezada en los ajustes, «Cancelar» en el panel la detiene también allí: la fila vuelve a «Pendiente de descarga», con «Descargar ahora» y sin mensaje de fallo. |
| La conexión se corta a mitad de la descarga | Cumple | Dos formas de cortar. **Modo sin conexión** a los 12 de 51 MB: Chrome deja terminar el fichero que se estaba bajando (el panel llega a 35 de 51 MB) y falla al pedir el siguiente; 1,8 s después del corte el panel dice el texto de falta de conexión y ofrece «Reintentar». **Datos que dejan de llegar** a los 38 de 51 MB: el panel sigue 30,0 s en «Descargando el modelo de voz: 38 de 51 MB», con «Cancelar»; después dice «La descarga del modelo de voz no se ha completado: se ha cortado antes de terminar.» y ofrece «Reintentar». En los dos casos quedan guardados 3 ficheros de 7, los ajustes dicen «Pendiente de descarga» y no queda nada en marcha. |
| Reintento con la conexión recuperada | Cumple | «Reintentar»: se piden solo los 4 ficheros que faltaban, el panel cuenta de 35 a 51 de 51 MB, pasa por «Preparando…» y a los 3,5 s del clic está en «Transcribiendo», sin pulsar nada más. Quedan guardados los 7 ficheros con su tamaño (51 441 771 bytes) y los ajustes dicen «Descargado». Con voz llega texto. |
| El servidor de descarga no contesta | Cumple | En «La descarga no espera indefinidamente al servidor», más arriba: 30,0 s y «Reintentar». |
| Transcribir sin conexión | Cumple | Con el modelo guardado y sin conexión (una petición de prueba al servidor del modelo falla desde la página y desde el worker del motor): «Iniciar» pasa a «Transcribiendo» en 0,3 o 0,4 s, sin decir que descarga, y con voz llega texto a los 1,7 s. Ninguna petición recibe respuesta. |
| Tras reiniciar el navegador | Cumple | Chrome cerrado y vuelto a abrir con el mismo perfil: los ajustes siguen dando Tiny por «Descargado» e «Iniciar» transcribe en 0,4 s sin pedir nada al servidor. |
| Modelo guardado dañado | Cumple | Con un fichero del modelo dañado, los ajustes lo siguen dando por descargado. «Iniciar»: a los 0,14 s el panel dice «El modelo de voz no se ha podido preparar.», sigue ofreciendo «Iniciar» y debajo aparece «Volver a descargar». No dice que descarga, no pide nada al servidor y no queda nada en marcha. |
| Volver a descargar | Cumple | «Volver a descargar» baja el modelo entero: 7 peticiones y el panel cuenta de 0 a 51 de 51 MB, con «Cancelar». Durante la descarga no se captura y los ajustes dan Tiny por «Pendiente de descarga». Al terminar, la transcripción empieza sola (7,2 s después del clic, con la red limitada a 8 MB/s), el aviso y el botón desaparecen, el fichero dañado vuelve a tener su tamaño y llega texto. |
| Fuera de la spec: pestaña que no se puede capturar, con el modelo sin guardar | Correcto | La pestaña ha pasado a otro sitio web (el permiso del clic ya no vale) y falta un fichero del modelo. «Iniciar»: primero descarga, sin ningún aviso; al terminar pasa por «Preparando…» y dice que TRANSLATOR no está activado en esa pestaña. El modelo queda guardado y no queda nada en marcha. Es el orden que fija el diseño (D5). |
| Fuera de la spec: la pestaña pierde el permiso durante la descarga | Correcto | Igual: el aviso llega al terminar la descarga. De vuelta en la página de la llamada y con otro clic en el icono, «Iniciar» transcribe. Matiz: el aviso sigue a la vista hasta pulsar «Iniciar» (BL-57). |
| Fuera de la spec: Small elegido, sin descargar y sin conexión | Correcto | «Iniciar» dice «Descargando el modelo de voz: 0 de 165 MB» y después el texto de falta de conexión, con «Reintentar». Pide un fichero de Small y ninguno de Tiny. Al volver a elegir Tiny en los ajustes, «Reintentar» transcribe: el tamaño se mira en cada intento. |
| Fuera de la spec: los ajustes durante la descarga del panel | Correcto, con un matiz | Los tres tamaños salen desactivados, así que no se puede cambiar de tamaño a mitad. El texto que lo explica dice «Hay una transcripción en marcha», aunque todavía solo se está descargando (BL-63). |
| Falta de espacio para guardar; servidor que responde con un error | Sin recorrer en Chrome | Solo con pruebas automáticas, como en los ajustes. |

## Avisos del panel y vista del texto

Recorrido el 2026-11-28 con Chrome 158.0.8127.37 y el Tiny ya guardado: no se descarga nada. La pestaña
capturada reproduce el audio de referencia. Son los escenarios de la tarea 4.3. El panel mide 360 × 440 px
para que el texto desborde pronto la vista. «A la vista» quiere decir que el elemento queda entero dentro
del panel. Las medidas están en `docs/medicion.md` (4.3).

| Escenario | Resultado | Detalle |
|---|---|---|
| Aviso durante la captura (`captura-audio-pestana`) | Cumple | Con la captura en marcha, en la cabecera del panel: «Se está capturando el audio de esta pestaña. Se transcribe en este ordenador y no se envía a ningún sitio.» La cabecera no se desplaza con el texto: después de subir a releer con la rueda del ratón, y con texto nuevo llegando, el aviso sigue entero a la vista. |
| Aviso al terminar (`captura-audio-pestana`) | Cumple | Con «Detener», el aviso ya no está 2 ms después del clic. Al cerrarse la pestaña capturada, desaparece en 0,05 s y queda el mensaje de que la pestaña se ha cerrado. Las demás condiciones de fin pasan por el mismo sitio del código y no se han repetido una a una. |
| Aviso del idioma antes de iniciar | Cumple | Al abrir el panel: «Solo se transcriben llamadas en inglés.», a la vista. El panel no tiene ningún selector: ni lista, ni opciones, ni casillas. |
| Aviso del idioma durante la captura | Cumple | El mismo texto sigue a la vista con la captura en marcha, también después de subir a releer, y después de detenerla. |
| Lectura en directo | Cumple | Durante 65 s el texto crece hasta el doble de lo que cabe. En 257 lecturas seguidas la vista está siempre al final (a 0 px) y no aparece ningún control. |
| El usuario relee texto anterior | Cumple | Se sube al principio con la rueda del ratón. Aparece el botón «Ir al texto más reciente», a la vista y dentro del panel. Llega texto nuevo (61 letras en 3,6 s) y la vista no se mueve: ningún desplazamiento. El botón lleva al final y desaparece; con el texto siguiente la vista vuelve a seguir. |
| Fuera de la spec: desplazamiento pequeño | Correcto | A 20 px del final no aparece el botón y el texto nuevo vuelve a llevar la vista al final. El margen es de 40 px. |
| Fuera de la spec: cambia el alto de la zona del texto | Correcto | Al aparecer o quitarse un aviso de la cabecera, y al cambiar el tamaño del panel (de 440 a 350 px de alto y de 360 a 300 de ancho), si la vista estaba al final, sigue al final. |
| Fuera de la spec: releer con la captura detenida, e «Iniciar» | Correcto | El botón aparece también sin captura. Una captura nueva lleva la vista al final en cuanto empieza y el botón desaparece. |
| Fuera de la spec: «Limpiar» con el botón a la vista | Correcto | El panel queda sin texto y sin botón. |
| Fuera de la spec: panel estrecho | Correcto | El botón cabe a 360 y a 320 px y la página no se sale de ancho. |
| Aspecto del texto provisional | Cumple | Cursiva y gris, frente a letra normal en el definitivo. Ya estaba visto en la tarea 4.1. |

## Retardo a la vista y aviso de que el ordenador no da abasto

Recorrido el 2026-11-28 con Chrome 158.0.8127.37, sin descargar nada: Tiny y Small ya estaban guardados.
Con Medium, el 2026-11-29, después de descargarlo desde el panel (305 MB). Son los escenarios de la tarea
4.4. El panel tiene un detalle «Diagnóstico», cerrado mientras no se abra,
que el script abre y lee una vez por segundo. Las medidas están en `docs/medicion.md` (4.4).

| Escenario | Resultado | Detalle |
|---|---|---|
| Consulta del retardo durante una captura | Cumple, con un matiz | Con Tiny y voz en la pestaña, el detalle dice «Retardo habitual: 0,1 s. Peor: 0,6 s.» y las cifras cambian mientras dura la captura (seis textos distintos en 40 s). El peor no baja nunca. Matiz: la cifra es una estimación de lo que tarda el motor y se queda corta; medido palabra a palabra, el retardo habitual con Tiny es de 0,6 s (BL-67). El propio detalle lo avisa: «Es una estimación: cuenta lo que tarda el motor. El retardo real de cada palabra es mayor.» |
| La transcripción se queda atrás con un tamaño grande | Cumple, con Medium y con Small | Con Medium y 16 hilos ocupando el procesador: el retardo pasa de 3 s a los 4 s y, a los 13,4 s, el panel dice «Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso. En los ajustes puedes elegir un tamaño de modelo más pequeño.» La captura continúa: 8 s después sigue en «Transcribiendo», con su aviso de captura, el peor retardo ha subido a 16,8 s y el tamaño elegido sigue siendo Medium. Sin carga, este ordenador aguanta Medium: retardo habitual de 0,2 a 0,3 s. Con Small y 32 hilos ocupando el procesador: el retardo pasa de 3 s a los 4 s y, a los 13,5 s, el panel dice «Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso. En los ajustes puedes elegir un tamaño de modelo más pequeño.» La captura continúa: el panel sigue en «Transcribiendo», con su aviso de captura, y el tamaño elegido sigue siendo Small. |
| La transcripción se queda atrás con Tiny | Cumple | Con Tiny y 48 hilos. Tiny aguanta más: el retardo habitual sube poco a poco hasta 1,5 s y el aviso tarda 57,7 s en salir (20,2 s en una pasada anterior). Dice «Este ordenador no puede transcribir al ritmo de la llamada: el texto llega con retraso.», sin sugerir otro tamaño. La captura continúa. |
| El retardo vuelve a la normalidad | Cumple | Con Medium, el aviso se retira 8,1 s después de cerrar la pestaña que ocupaba el procesador, con la captura todavía en marcha; durante toda la pasada ha seguido llegando texto (de 94 a 424 letras). Con Small, al cerrar la pestaña que ocupaba el procesador, el motor se pone al día y el aviso se retira 9,1 s después, con la captura todavía en marcha; ha seguido llegando texto. Con Tiny, 1,1 s después de quitar la carga; en la pasada anterior se había retirado solo, con el procesador todavía ocupado, en cuanto el retardo bajó de 3 s. |
| Fuera de la spec: el detalle antes y después de una captura | Correcto | Antes de capturar: «Retardo: sin medir todavía.» Al detener, las cifras de la captura se quedan a la vista y ya no cambian. Una captura nueva empieza de cero: «Retardo habitual: sin texto todavía.» hasta que llega texto. |
| Fuera de la spec: el motor se queda parado del todo | **La captura termina** | Con 64 hilos, Small no avanza nada. El aviso sale a los 12,9 s y, 7 s después, la captura termina con «El motor de transcripción ha fallado. El texto se conserva; pulsa «Iniciar» para seguir.» Es la regla de los 15 segundos sin que el motor complete nada (D2): un motor parado del todo no se distingue de uno caído. No queda nada en marcha y el texto se conserva. Lo mismo con Medium y 32 hilos: aviso a los 14,7 s y fin de la captura 5,2 s después. Anotado en el BACKLOG (BL-68). |
| Fuera de la spec: procesador ocupado desde fuera de Chrome | No llega a avisar | Con 16 y con 48 procesos ocupando el procesador durante tres minutos, Small sigue al ritmo de la llamada en este ordenador: retardo habitual de 0,5 s y peor de 2,0 s. No sale el aviso, que es lo correcto. |

## Fallo del motor de transcripción

Recorrido el 2026-11-28 con Chrome 158.0.8127.37 y el Tiny ya guardado: no se descarga nada. Son los
escenarios de la tarea 4.5. La pestaña reproduce voz en inglés y, con texto ya en pantalla y una frase
todavía abierta, el script termina a mano el worker del motor. Dos pasadas, con los mismos resultados. Las
medidas están en `docs/medicion.md` (4.5).

| Escenario | Resultado | Detalle |
|---|---|---|
| El motor falla durante una captura | Cumple | Terminado el worker deja de llegar texto y el panel sigue en «Transcribiendo». A los 15,2 s lo da por caído: la captura termina (Chrome ya no da la pestaña por capturada y el bloqueo queda libre), el panel vuelve a ofrecer «Iniciar» y dice «El motor de transcripción ha fallado. El texto se conserva; pulsa «Iniciar» para seguir.» El texto definitivo no cambia y la frase que estaba abierta («Ah,») pasa a definitiva. La llamada sigue sonando en su pestaña. Siete segundos después todo sigue igual: no se reintenta solo. Matiz: justo antes del fallo (entre 0,3 y 1,3 s) sale el aviso de que el ordenador no da abasto (BL-68). |
| Volver a iniciar tras un fallo | Cumple | «Iniciar» retira el aviso y vuelve a transcribir en 0,4 s, con un worker nuevo. El texto nuevo va debajo del anterior, que no cambia, separado por una línea discontinua con 12 px de espacio a cada lado. «Detener» deja después el panel listo, sin aviso y con los dos bloques. |
| Fuera de la spec: el motor falla durante un silencio | Correcto | Con la llamada en pausa, el panel lo da por caído igual, a los 15,2 s: Chrome sigue entregando audio aunque sea silencio. Mismo aviso y texto conservado. |
| Fuera de la spec: «Detener» con el motor ya muerto | **Tarda 15 segundos** | Pulsado «Detener» 3 s después de terminar el worker: un segundo más tarde la pestaña ya no está capturada, pero el panel se queda en «Deteniendo…», con el botón desactivado y el bloqueo tomado, 15,1 s. Es lo que espera a que el motor conteste. Después queda listo, sin ningún aviso, con el texto conservado y la frase abierta («Consciousness,») pasada a definitiva. Anotado en el BACKLOG (BL-70). |

Sin recorrer en Chrome: las otras dos formas en que el motor se da por caído (Moonshine avisa de un error,
o una llamada al worker devuelve un error). No se conoce forma de provocarlas a mano; tienen pruebas
automáticas desde la tarea 3.1.

## Texto en vivo, red y medición del retardo

Recorrido el 2026-11-29 con Chrome 158.0.8127.37 y el Tiny ya guardado, salvo la medición del retardo. Son
los escenarios de `transcripcion-en-vivo` que faltaban en esta lista (tarea 4.7): los requisitos «Texto en
vivo mientras se habla», «Objetivo de retardo del texto original» y «El audio y el texto no salen del
ordenador». Las medidas están en `docs/medicion.md` (4.7).

| Escenario | Resultado | Detalle |
|---|---|---|
| Alguien habla en la llamada | Cumple | Con voz en la pestaña, leyendo el panel cada 0,1 s durante 25 s: el texto cambia 41 veces y en 25 de esas lecturas la frase abierta ha crecido sin haberse cerrado todavía. Al final hay 8 frases cerradas y 392 letras. |
| Medición con el audio de referencia | Cumple | Tarea 5.2, 2026-11-30, con la versión de desarrollo de la extensión terminada y Tiny: el 95,5 %, el 94,9 % y el 95,0 % de las palabras aparece dentro de 1,5 segundos, en tres pasadas (mediana de 0,59 a 0,62 s). El objetivo es el 90 %. Como dato: Small, 95,9 %; Medium, 77,0 %. En la tarea 1.8 (2026-11-20), con la versión de entonces: entre el 93,5 y el 95,3 % (`docs/medicion.md`, 5.2 y 1.7 y 1.8). |
| Tráfico de red durante una captura | Cumple | Captura de 66 s, con el registro de red puesto en el panel, el service worker, el worker del motor, sus ocho hilos y el procesador de audio. Desde «Iniciar» no hay ninguna petición fuera de la extensión. Entre «Iniciar» y «Transcribiendo» se cargan 38 ficheros de la propia extensión (el código de Moonshine); con la captura en marcha, ninguna petición de ningún tipo. |
| Se pierde la conexión durante una captura | Cumple | Con el modo sin conexión de Chrome puesto a mitad de la captura, durante 15 s: el panel sigue en «Transcribiendo» sin ningún aviso y el texto sigue creciendo (de 717 a 971 letras, de 15 a 20 frases). Que está sin conexión de verdad se comprueba después: una petición de prueba al servidor del modelo falla. |

## Red y conexión con la extensión terminada

Tarea 5.3. Recorrido el 2026-11-30 con Chrome 158.0.8127.37 y la extensión compilada para producción, con
Tiny ya guardado. Una captura de 66 s con la red vigilada y, después, otra empezada sin conexión. Las
medidas están en `docs/medicion.md` (5.3).

| Qué se mira | Resultado | Detalle |
|---|---|---|
| Tráfico de red durante una captura (5.3) | Cumple | Con el registro de red puesto en el panel, el service worker, el worker del motor, sus ocho hilos y el procesador de audio. Desde «Iniciar» no hay ninguna petición fuera de la extensión; con la captura en marcha, ninguna de ningún tipo, en 66 s. |
| Otra captura, empezada sin conexión y con el modelo guardado (5.3) | Cumple | Con el modo sin conexión de Chrome puesto antes de pulsar «Iniciar»: «Transcribiendo» a los 0,29 s, sin ningún aviso, y el texto crece con normalidad durante 20 s. Ninguna petición fuera de la extensión. |
| La consola del motor (BL-72) | Sin nada | El worker de Moonshine y sus ocho hilos no escriben ninguna línea en la consola durante la captura. |

## El texto no sale del panel

Recorrido el 2026-11-28 con Chrome 158.0.8127.37, sin descargar nada. Es la comprobación de la tarea 4.6
sobre el requisito «La transcripción no se conserva fuera del panel», que prohíbe guardar el texto en disco
y escribirlo en registros. Una captura de 17 s con voz en inglés deja siete párrafos en el panel; después
se mira qué hay guardado, qué ha salido por la consola y qué hay en el disco. Dos pasadas con Small y una
con Tiny, con los mismos resultados. Las medidas están en `docs/medicion.md` (4.6).

| Qué se mira | Resultado | Detalle |
|---|---|---|
| El almacenamiento de la extensión tras una captura | Cumple | `storage.local` solo tiene el tamaño elegido (`modelSize`: `small`; con Tiny sin elegir nunca, nada). `storage.session` solo tiene la pestaña objetivo: su número y su título. `storage.sync`, `localStorage`, `sessionStorage` y las cookies, vacíos. Ninguna base de datos IndexedDB. En la caché, solo los 7 ficheros del modelo. Nada de eso cambia durante la captura ni después. |
| La consola | Cumple | El panel escribe solo las líneas del registro: `start`, `capture-started seconds=0.7`, `stop` y `ended reason=stopped seconds=17.9 captureSeconds=17.1 textUpdates=21 fragments=7`. El worker del motor, sus ocho hilos y el service worker no escriben nada. Ninguna frase ni palabra del texto aparece. |
| El disco | Cumple | Con Chrome cerrado, las tres frases enteras del texto no están en ninguno de los 859 ficheros del perfil (637 MB). El control sí encuentra el título de la pestaña, en el historial y en la caché de Chrome. |

Matiz: el título de la pestaña de la llamada sí queda guardado, en `storage.session` (hasta cerrar Chrome)
y en el historial de Chrome, que no es de la extensión.

## Traducción en vivo

Tarea 3.2 del change `traduccion-en-vivo`. Recorrido el 2026-12-02 con Chrome 158.0.8127.37 sin ventana y
la extensión compilada ese mismo día para producción (`npm run build`). Se parte de un perfil que tiene el
modelo Tiny guardado y ningún paquete de idioma: el servidor de los modelos no contestaba esa tarde
(BL-69), así que no se pudo empezar de un perfil vacío. La voz es el audio de referencia. Seis pasadas con
123 comprobaciones, todas cumplidas. La de la red se repitió dos veces después de corregir la prueba, no
la extensión. Las medidas están en `docs/medicion.md`.

| Escenario | Resultado el 2026-12-02 | Pasada | Detalle |
|---|---|---|---|
| Línea terminada | Cumple | Línea abierta | En 21 líneas, la traducción definitiva queda bajo su línea 13 ms después de cerrarse (mediana; máximo 47 ms; la spec da 0,5 s) y ya no cambia |
| Varias líneas seguidas | Cumple | Traducción | 15 líneas: cada traducción justo debajo de la suya, y las 15 iguales a la de su línea traducida aparte |
| Intervención larga | Cumple | Línea abierta | Las 21 líneas tuvieron traducción provisional mientras estaban abiertas; la más larga, 12 versiones. Cada versión aparece 16 ms después de su texto (mediana; máximo 45 ms), y nunca una más antigua después de otra más reciente |
| La línea se cierra | Cumple | Línea abierta | En las 21 líneas la definitiva sustituye a la provisional, y después no vuelve a aparecer ninguna provisional |
| Medición con el audio de referencia | Cumple | Tarea 3.1, con la versión de desarrollo | El 97,4 % y el 97,1 % de las palabras reconocidas tiene una traducción a la vista en 2 s, en dos pasadas. El objetivo es el 90 % |
| Traductor todavía no listo | Cumple | Traducción | Perfil sin el paquete: «Transcribiendo» a los 0,4 s y el texto original aparece mientras el panel dice «Preparando la traducción…» y «Descargando la traducción: N %» |
| Líneas escritas antes de que el traductor esté listo | Cumple | Fallos | Las 12 líneas escritas sin traductor reciben su traducción cuando lo hay, en orden; 15 de 15 traducciones coinciden con la de su línea |
| La traducción falla durante la captura | Cumple | Fallos | Con el traductor fallando a propósito: dos intentos y, a los 0,5 s, «La traducción se ha detenido. El texto original sigue apareciendo.» con «Reintentar la traducción». No insiste y la captura sigue. El reintento traduce lo pendiente en 0,1 s; al final, 19 líneas de 19 |
| Primera vez con un idioma | Cumple | Traducción | «Descargando la traducción: 3 % … 97 %» en el panel, y la primera traducción a los 4,8 s de «Iniciar» |
| Preparar antes de la llamada | Cumple con el primer idioma. Con un segundo idioma, sin porcentaje | Preparar, Idioma | Español en un perfil sin paquetes: «Sin preparar», «Preparando…», «Descargando: 0 % … 99 %» y «Preparado» a los 5,1 s; la captura siguiente traduce desde la primera línea sin descargar nada. Francés, con el de español ya puesto: de «Preparando…» a «Preparado» en 5,1 s, sin porcentaje, porque Chrome no informa del progreso de un segundo idioma (BL-83) |
| Sin conexión y sin el paquete | Cumple con una aproximación | Fallos | La conexión se corta a los 0,5 s de «Iniciar» (el proceso de red de ese Chrome, en pausa): la captura sigue escribiendo y, a los 30,0 s, el panel dice «No se ha podido preparar la traducción. La primera vez hace falta conexión…» con «Reintentar la traducción». Con conexión, el reintento descarga el paquete y traduce a los 7,1 s. Un inicio de verdad sin conexión está sin recorrer (BL-81) |
| Sin conexión con el paquete descargado | Cumple | Red | Con el modo sin conexión de Chrome puesto antes de «Iniciar»: «Transcribiendo» a los 0,4 s, ningún aviso de la traducción y las líneas nuevas salen traducidas. Además, con el proceso de red de ese Chrome en pausa 25 s a mitad de otra captura, se cierran y se traducen 7 líneas más |
| Sin haber elegido nada | Cumple | Idioma | Nada guardado y el español marcado: la captura sale en español (5 traducciones de 5, con `lang="es"`) |
| Otro idioma | Cumple | Idioma | Con francés elegido, 4 traducciones de 4 coinciden con las de su línea traducida aparte al francés, con `lang="fr"`. La elección sigue ahí después de cerrar y abrir Chrome (visto con el portugués) |
| Sin traducción | Cumple | Idioma | Solo texto original (4 líneas), sin aviso; el panel no pide ningún traductor y el registro cuenta `translatedLines=0`. Al volver a español, esas 4 líneas se tradujeron también (BL-82) |
| Cambio durante una captura | Cumple | Idioma | Las seis opciones quedan bloqueadas, con «Hay una transcripción en marcha. Para cambiar el idioma, detenla primero.»; un clic sobre otro idioma no cambia nada |
| Tráfico de red con la traducción activada | Cumple | Red | Con el registro de red puesto en el panel, el service worker, el worker del motor, sus ocho hilos y el procesador de audio, desde que nacen. En 72 s de captura con traducción: 38 peticiones desde «Iniciar», todas a ficheros de la propia extensión, y ninguna de ningún tipo con la captura en marcha |
| Registro de diagnóstico | Cumple | Red, Idioma, Fallos | En las tres pasadas, solo tipos de evento, palabras de la lista y números. En la de la red se buscó además cada palabra de 5 letras o más del texto y de las traducciones: ninguna está en el registro |
| Detener con una línea abierta | Cumple | Traducción, Línea abierta | «Detener» con una línea abierta y su provisional a la vista: la línea se cierra con su traducción definitiva y no queda nada provisional |
| Limpiar | Cumple | Traducción | Desaparecen el texto y sus traducciones; una captura nueva vuelve a traducirse, y cada traducción es la de su línea nueva |
| Captura nueva | Cumple | Traducción | El texto de la captura anterior conserva sus traducciones y el nuevo aparece debajo, traducido sin volver a preparar nada |

Las pasadas: Traducción (24 comprobaciones), Línea abierta (20), Red (23), Idioma (26), Fallos (22) y
Preparar (8).

## Llamada real

Tarea 5.4. **Pendiente:** hace falta una persona que escuche. Una llamada o videollamada en inglés de al
menos 15 minutos, abierta en una pestaña de Chrome con ventana, con la extensión compilada para producción
y Tiny. La mitad con auriculares y la mitad con altavoces.

| Qué mirar | Resultado |
|---|---|
| Con auriculares: la llamada se oye bien, sin cortes, sin eco y sin desfase apreciable | Pendiente |
| Con altavoces: lo mismo | Pendiente |
| Los demás participantes no oyen eco | Pendiente |
| El texto sigue llegando al pasar a otra pestaña | Pendiente |
| El texto sigue llegando tras 5 minutos con la ventana de Chrome minimizada | Pendiente |
| La captura no termina sola en los 15 minutos (BL-68) | Pendiente |
| Retardo que enseña «Diagnóstico» al final: habitual y peor | Pendiente |
| Si sale el aviso de que el ordenador no da abasto, y cuánto dura | Pendiente |
| Al pulsar «Detener» mientras alguien habla: si se oye un corte o un chasquido (BL-73) | Pendiente |
| Al cerrar el panel con su X: la llamada se sigue oyendo y el indicador de captura de la pestaña desaparece | Pendiente |

## Pendiente

1. De la tarea 4.2, sin recorrer en Chrome: la falta de espacio y el servidor que responde con un error;
   cerrar el panel a mitad de una descarga; y el panel y los ajustes esperando la misma descarga cuando esta
   falla. El tamaño Medium se descargó desde el panel el 2026-11-29 (de «Iniciar» a «Transcribiendo», 18,0
   s), sin mirar el progreso paso a paso.
2. En un Chrome con ventana: abrir los ajustes con el clic derecho en el icono → «Opciones».
3. En un Chrome con ventana: el clic con el ratón en el icono desde una página del navegador, cerrar el
   panel con su X durante una captura y la tienda de extensiones como página protegida.
4. Con el Wi-Fi apagado de verdad: «Primer uso sin conexión», «Transcribir sin conexión» y «Se pierde la
   conexión durante una captura». Están vistos con el modo sin conexión de Chrome.
5. En un Chrome con ventana: terminar el motor desde la consola de las herramientas de Chrome (tarea 4.5).
   Está visto con el Chrome sin ventana.
6. En un Chrome con ventana: subir a releer con el ratón o el teclado y usar «Ir al texto más reciente». La
   rueda del ratón está vista con el Chrome sin ventana.
7. Con oídos, en una llamada real (tarea 5.4): «Audio durante la captura» y «Audio al terminar la captura».
   Están medidos, no escuchados. El 2026-11-20 el usuario oyó un vídeo durante una captura. La lista de lo
   que hay que mirar está arriba, en «Llamada real».
8. De la traducción, en un Chrome con ventana: ver el panel con la traducción bajo cada línea y decidir si
   molesta que la provisional se reescriba mientras se habla (la prueba del usuario, tarea 1.2 del change
   `traduccion-en-vivo`).
9. De la traducción, con el Wi-Fi apagado de verdad: «Sin conexión y sin el paquete» (BL-81) y «Sin conexión
   con el paquete descargado». Están vistos con el proceso de red de Chrome en pausa y con su modo sin
   conexión.
10. De la traducción: alemán, italiano y portugués traduciendo en el panel. Están vistos como opciones de
    los ajustes; del alemán se ha visto además que Chrome lo traduce en una página de la extensión.
