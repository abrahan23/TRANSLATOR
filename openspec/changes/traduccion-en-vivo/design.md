# Design

## Context

Motivo y alcance: ver `proposal.md`. Lo que ya existe y condiciona el diseño:

- El texto llega al panel en eventos `text` con fragmentos definitivos (se añaden y no cambian) y
  provisionales (sustituyen a los anteriores). Cada fragmento tiene un `id` estable mientras está abierto
  (`src/engine/types.ts`, `src/panel/transcript.ts`).
- Medido el 2026-11-20 con una reunión de cuatro personas: 89 líneas en 5 minutos; una línea está abierta
  1,67 s de mediana (máximo 9,5 s) y las abiertas más de 2 s llevan el 80 % de las palabras. Traduciendo
  solo al cerrar, únicamente el 42 % de las palabras tendría traducción en 2 s (`docs/medicion.md`).
- El traductor de Chrome tarda 22–28 ms por frase (medido el 2026-11-19, fuera de la extensión).
- Comprobado el 2026-11-30 en Chrome 158: `Translator` existe en la página del panel de la extensión
  compilada, sin tocar el manifest, y da inglés → español, francés, alemán, portugués e italiano como
  «descargables». No se ha creado todavía ningún traductor dentro de la extensión.
- Documentación de Chrome (`developer.chrome.com/docs/ai/translator-api`): las traducciones se procesan una
  detrás de otra; `create()` necesita un clic del usuario cuando hay que descargar el paquete; Chrome da
  todos los pares por «descargables» hasta que el sitio crea un traductor, para proteger la privacidad; una
  vez descargado no usa la red ni envía datos a nadie.

## Goals / Non-Goals

**Goals:**

- Traducción a la vista en el Chrome del usuario cuanto antes (grupo 1 de tareas) y en vivo después.
- Que la traducción nunca estropee lo que ya funciona: captura, texto original y su retardo.
- Poder cambiar de traductor más adelante (escritorio, BL-37) tocando solo un adaptador.

**Non-Goals:**

- Mejorar la calidad de lo que traduce Chrome, o darle contexto de las líneas anteriores.
- Cancelar la descarga del paquete del idioma: la hace Chrome, no la extensión.
- Comprobación exhaustiva: ver D9.

## Decisions

### D1 — El traductor de Chrome, detrás de una interfaz propia, en la página del panel

`src/translation/types.ts` define lo mínimo: preparar un par de idiomas (con aviso de progreso), traducir un
texto y liberar. `src/translation/chrome/adapter.ts` lo cumple con `Translator`. Vive en la página del
panel, donde ya está el texto. Alternativas: un worker (la documentación dice que no está disponible ahí, y
no hace falta: la llamada es asíncrona) y Opus-MT (BL-37: diez veces más lento y 490 MB).

### D2 — `create()` es lo primero que hace el clic

El permiso que da un clic caduca a los pocos segundos, y la descarga del modelo de voz puede tardar más.
Por eso «Iniciar», «Preparar ahora» y «Reintentar la traducción» llaman a `create()` antes de cualquier
espera. La preparación corre en paralelo con el arranque de la captura y no lo bloquea.

### D3 — Se traduce cada línea al cerrarse y, mientras está abierta, cada vez que cambia

Con cada evento `text`: las líneas recién cerradas se traducen una sola vez (su traducción es la que
queda), y la línea abierta se traduce con su texto más reciente. Una constante, `PROVISIONAL_AFTER_MS`
(valor inicial 0), permite esperar antes de traducir una línea abierta si la reescritura molesta al leer.
Alternativas: traducir solo al cerrar (la idea inicial del usuario; es la traducción definitiva de este
diseño, pero sola deja fuera del objetivo al 58 % de las palabras) y traducir lo provisional solo tras 2 s
(menos reescritura, pero las primeras palabras de las líneas largas pasan de 2 s).

### D4 — Cola propia: las definitivas en orden y sin perder ninguna; de las provisionales, la última

Chrome traduce de una en una, así que `src/translation/queue.ts` decide qué va después: primero las
definitivas, por orden; de cada línea abierta solo espera su último texto, que sustituye al anterior. El
resultado de un texto que ya ha cambiado se descarta. Es un módulo puro, con el traductor inyectado.

### D5 — La traducción se guarda con su fragmento y se pinta debajo

El estado del panel guarda la traducción de cada fragmento con la clave «captura + id del fragmento» (el
`id` puede repetirse de una captura a otra; no está comprobado). Se pinta en un párrafo propio debajo del
original. Alternativas: dos columnas (el panel mide 360 px) y enseñar solo la traducción (se pierde el
original, que es lo que permite fiarse).

### D6 — La traducción tiene su propio estado, aparte de la fase del panel

`off`, `preparing`, `downloading` (con progreso), `ready` y `failed` (con motivo). Una traducción que falla
o tarda más de 5 s se reintenta una vez; si vuelve a fallar, el estado pasa a `failed`, el panel avisa y
ofrece «Reintentar la traducción», que vuelve a crear el traductor y traduce las líneas definitivas que se
quedaron sin traducir. La captura no termina nunca por culpa de la traducción. El límite de 5 s es una
elección, no una medida.

Añadido al construirlo (tarea 2.2): si la preparación pasa 30 s sin noticias (ni progreso ni resultado),
el panel avisa igual que si hubiera fallado, y la preparación sigue por detrás: si termina, la traducción
empieza (con el paquete sin poder descargarse, Chrome deja la petición sin contestar). Los 30 s son otra
elección. Una línea que vuelve a fallar con el traductor nuevo se queda sin traducción, para que una sola
línea no bloquee a las demás. Al detenerse la traducción se quitan las provisionales que hubiera a la vista.

### D7 — Idioma de destino en los ajustes, con el mismo patrón que el tamaño del modelo

`storage.local.targetLanguage`: `es`, `fr`, `de`, `it`, `pt` u `off`; un valor desconocido cuenta como
`es`. Se bloquea durante una captura con el mismo bloqueo que el tamaño. «Preparar ahora» crea el traductor
y enseña el progreso; «Preparado» sale de `Translator.availability()`. Por la regla de privacidad de Chrome,
los ajustes pueden decir «Sin preparar» aunque el paquete ya esté en el ordenador: en ese caso, prepararlo
es inmediato.

### D8 — Medición: cuándo aparece la traducción de cada palabra

La versión de desarrollo anota, por cada traducción que se pinta, de qué fragmento es, cuántas palabras del
original cubre y la hora. `tools/compare-delay.mjs` calcula, para cada palabra de referencia, el primer
momento en que hay a la vista una traducción que ya la incluye. Una pasada con Tiny; en la misma se leen
el procesador y la memoria.

Como quedó (2026-12-02): la hora se anota palabra a palabra en la lista que ya llevaba la versión de
desarrollo, que sigue a cada palabra aunque el motor corrija la línea. Cuando se pinta una traducción, las
palabras que su línea lleva dichas y aún no tenían ninguna reciben esa hora. `tools/compare-delay.mjs` solo
resta la hora a la que se dijo cada palabra y cuenta: la que no llegó a tener traducción no cumple.

### D9 — Comprobación por grupos, no por tarea

Pruebas automáticas para los módulos puros (cola, estado, idioma guardado, registro). Una pasada en Chrome
por tarea que cambia lo que se ve, un recorrido de todos los escenarios al final, una sola sección de
resultados en `docs/medicion.md` y una tabla en `docs/qa-manual.md`. Sin rondas de mutaciones ni repetir
mediciones con los tres tamaños. Es una petición del usuario (2026-11-30): el change anterior tardó
demasiado por el peso de la comprobación.

## Risks / Trade-offs

- [La traducción provisional se reescribe mientras se lee y distrae] → `PROVISIONAL_AFTER_MS` (D3); se
  decide cuando el usuario la pruebe en su Chrome.
- [El permiso del clic caduca antes de `create()`, o Chrome no lo acepta dentro de la extensión] → es lo
  primero que comprueba la tarea 1.1; si falla, se para y se replantea D2.
- [Una línea es un tramo entre pausas, no una frase: los trozos pueden traducirse mal] → se acepta en esta
  versión; no está medido.
- [Chrome no puede traducir en ese equipo o perfil] → aviso «La traducción no está disponible en este
  Chrome» y la transcripción sigue.
- [Procesador y memoria del traductor junto a Moonshine, sin medir] → se miden en la tarea 3.1.
- [Menos comprobación que en el change anterior (D9)] → puede escaparse algún fallo en casos raros; se
  corrige cuando aparezca.
