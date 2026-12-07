# Design

## Context

Motivo y alcance: ver `proposal.md`. Lo que ya existe y condiciona el diseño:

- El panel recibe el texto en líneas que se cierran y ya no cambian (`src/panel/transcript.ts`), y cada una
  tiene un nombre estable (`src/translation/lines.ts`). Con una reunión de cuatro personas se cierran unas
  18 líneas por minuto (`docs/medicion.md`).
- El traductor de Chrome está detrás de una interfaz propia y traduce una frase en unos 15 ms
  (`src/translation/`). Su controlador ya resuelve preparar, descargar con progreso, fallar y reintentar.
- Comprobado el 2026-12-02 en Chrome 158: `LanguageModel` existe en la página del panel y en la de ajustes
  de la extensión compilada, sin tocar el manifest, y da «descargable» para inglés → inglés, español y
  francés. No se ha creado ninguna sesión: hacerlo descarga el modelo.
- Documentación de Chrome (`developer.chrome.com/docs/ai/prompt-api` y `/docs/ai/get-started`): para
  extensiones desde Chrome 138; macOS 13 o posterior, Windows 10 u 11 o Linux; 22 GB libres en el disco del
  perfil; más de 4 GB de memoria gráfica, o 16 GB de memoria y 4 núcleos; la descarga la lanza `create()`
  tras un clic y avisa del progreso; después no hace falta conexión y «no data is sent to Google or any
  third party»; idiomas: inglés, japonés, español, alemán y francés; no funciona dentro de un worker; crear
  una sesión tarda, conviene reutilizarla. El tamaño de la descarga no viene en la documentación.
- Este ordenador (MacBook Air M1, 16 GB, 113 GB libres) cumple los requisitos sobre el papel. El Chrome de
  uso diario no tiene el modelo descargado. Ollama está instalado pero parado.
- Sin medir: cuánto tarda en empezar a escribir, cuánta memoria ocupa y si le quita sitio a Moonshine.

## Goals / Non-Goals

**Goals:**

- Saber cuanto antes si el modelo de Chrome sirve en este ordenador (tarea 1.1), antes de construir lo demás.
- Una tarjeta de contexto a la vista en el Chrome del usuario al acabar el grupo 1.
- Que el contexto nunca estropee lo que ya funciona: captura, texto, traducción y sus retardos.
- Poder cambiar de modelo más adelante tocando solo un adaptador.

**Non-Goals:**

- Garantizar que la respuesta es correcta: es un modelo pequeño con su conocimiento general.
- Respuestas sobre documentos propios, historial de respuestas y petición a mano sobre una línea.
- Comprobación exhaustiva: como en `traduccion-en-vivo`, por grupos (D9 de aquel change).

## Decisions

### D1 — El modelo de texto de Chrome, detrás de una interfaz propia, en la página del panel

`src/context/types.ts` define lo mínimo: comprobar si se puede usar, preparar (con aviso de progreso),
generar una respuesta en trozos que se puede cancelar, y liberar. `src/context/chrome/` lo implementa con
`LanguageModel`. Es el mismo patrón que el traductor (B10): no hay nada que instalar ni dependencia nueva.

Alternativas:

- **Ollama junto a la extensión** (BL-31). Admite modelos mayores y mejores. Hay que instalarlo y tenerlo
  arrancado, dar a la extensión permiso para hablar con él y descargar un modelo aparte. En este Mac la
  memoria ya iba justa con los modelos que tenía. No elegida.
- **Un modelo dentro de la extensión, con WebGPU** (WebLLM o Transformers.js). No depende de la versión de
  Chrome y se elige el modelo. Es una dependencia nueva, una descarga de 1 a 2 GB desde un servidor de
  terceros y más trabajo; sin medir. No elegida.
- **Glosario sin generar texto** (BL-04). Rápido y sin respuestas inventadas, pero no responde preguntas:
  cambia lo decidido en B2. No elegida.

Si la tarea 1.1 dice que el modelo de Chrome no cabe o no llega a tiempo, se para y se vuelve a estas
opciones con el dato.

### D2 — Qué líneas se le pasan al modelo

Cada línea que se cierra pasa por un filtro barato, sin modelo: tiene un signo de interrogación o empieza
por una palabra de pregunta en inglés (`what`, `how`, `why`, `can`, `does`…). Solo las que pasan van al
modelo, con las tres líneas anteriores para que entienda de qué se habla. El modelo decide si es una
pregunta técnica: si no lo es, contesta con una palabra fija y no se pinta nada.

Sin filtro, el modelo trabajaría 18 veces por minuto al lado de Moonshine. Cuántas preguntas se escapan al
filtro se cuenta en la tarea 1.2 con el audio de prueba.

### D3 — Una sesión por captura y una respuesta cada vez

La sesión se crea al pulsar «Iniciar», con las instrucciones fijas, y cada pregunta se responde en una
copia de esa sesión (`clone()`), para que una respuesta no arrastre las anteriores. Solo se genera una
respuesta a la vez. Las preguntas que llegan mientras tanto esperan en una cola de un solo sitio: la nueva
sustituye a la que esperaba.

Alternativa: cortar la respuesta en curso cuando llega otra pregunta. Deja al usuario sin la respuesta que
estaba leyendo. No elegida.

### D4 — La respuesta, en inglés y con su traducción debajo

El modelo escribe en inglés: es el idioma en que el usuario va a contestar y el que mejor domina el
modelo. La traducción la hace el traductor que ya existe, con su misma cola: provisional mientras la
respuesta crece y definitiva al terminar. Así valen los cinco idiomas de destino y «Sin traducción».

Alternativa: pedirle la respuesta directamente en el idioma de destino. El modelo de Chrome no admite
italiano ni portugués, y el usuario se quedaría sin las palabras en inglés. No elegida.

### D5 — La tarjeta, fija al pie del panel

Una zona propia entre el texto y el pie: la pregunta, la respuesta (explicación y puntos), la traducción
debajo, el aviso de que puede equivocarse y un botón para cerrarla. El texto de la llamada sigue corriendo
por encima. Solo hay una tarjeta; la nueva sustituye a la anterior.

### D6 — Desactivado hasta que el usuario lo activa en los ajustes

Los ajustes ganan una sección «Contexto técnico» con un interruptor. Al activarlo, si el modelo no está, se
descarga ahí, con el progreso y el tamaño a la vista. «Iniciar» nunca lanza esa descarga: solo crea la
sesión si el contexto está activado y el modelo ya está. La elección se guarda con el mismo patrón que el
idioma de destino y se bloquea durante una captura.

Alternativa: activado desde el principio, con la descarga al primer «Iniciar», como la traducción. Es una
descarga de varios GB que nadie ha pedido, en mitad de una llamada. No elegida.

### D7 — El contexto tiene su propio estado y no toca la captura

Estado aparte, como el de la traducción: apagado, preparando, listo, generando, fallido. Si el modelo no
contesta en un plazo, la respuesta se abandona y el panel ofrece «Reintentar el contexto». El registro de
diagnóstico anota los eventos con tipos y números, nunca texto.

### D8 — Medición con un audio de preguntas

La lista de prueba son unas 12 preguntas técnicas y 6 frases que no lo son, dichas con la voz sintética de
macOS (`say`), en un WAV que se genera en el propio ordenador. La versión de desarrollo anota cuándo se
cierra la línea de cada pregunta y cuándo empieza a verse su respuesta. En la misma pasada se mira el
retardo del texto, el procesador y la memoria.

## Risks / Trade-offs

- **El modelo no cabe o va lento junto a Moonshine** → se mide lo primero (tarea 1.1); si no llega, se
  para y se decide con el dato entre las alternativas de D1.
- **La descarga es grande y su tamaño no está documentado** → se lee antes de descargar y se avisa; el
  contexto viene desactivado (D6).
- **Respuestas equivocadas con tono seguro** → aviso fijo en la tarjeta; instrucciones que piden brevedad y
  decir «no lo sé». La calidad no se mide de forma sistemática en este change.
- **El filtro deja pasar pocas preguntas**: Moonshine no siempre pone el signo de interrogación → se cuenta
  en la tarea 1.2; si se escapan demasiadas, se trae el dato con opciones.
- **Chrome borra los modelos sin uso**: desde Chrome 160, a los 45 días; y también si el disco baja de
  10 GB libres → los ajustes vuelven a decir «Sin descargar» y la tarjeta no aparece hasta descargarlo.
- **Versión de Chrome**: el manifest admite desde la 116 y el modelo existe desde la 138 → en un Chrome
  anterior los ajustes dicen que el contexto no está disponible.
