# Spec Delta

## Purpose

Muestra en el panel, debajo de cada línea del texto original de la llamada, su traducción al idioma elegido,
hecha en el propio ordenador y mientras se habla, sin que la transcripción dependa de ella.

## ADDED Requirements

### Requirement: Cada línea se muestra con su traducción
Con la traducción activada y el traductor listo, el panel SHALL mostrar debajo de cada línea del texto
original su traducción al idioma de destino, con un aspecto que la distinga del original.

#### Scenario: Línea terminada
- **WHEN** una línea del texto original pasa a definitiva
- **THEN** su traducción aparece debajo de ella en 0,5 s como mucho y ya no cambia

#### Scenario: Varias líneas seguidas
- **WHEN** se cierran varias líneas seguidas
- **THEN** cada traducción queda debajo de su línea, en el mismo orden que el original

### Requirement: La línea que se está diciendo se traduce mientras se alarga
El panel SHALL traducir también la línea que sigue abierta y mostrar esa traducción como provisional, con
el mismo aspecto provisional que el texto original. El panel MUST NOT mostrar una traducción más antigua
después de otra más reciente de la misma línea.

#### Scenario: Intervención larga
- **WHEN** alguien habla varios segundos sin hacer una pausa
- **THEN** la traducción provisional de lo que lleva dicho aparece y se va actualizando mientras habla

#### Scenario: La línea se cierra
- **WHEN** una línea con traducción provisional pasa a definitiva
- **THEN** su traducción definitiva sustituye a la provisional

### Requirement: Objetivo de retardo de la traducción
Con el modelo Tiny, al menos el 90 % de las palabras reconocidas SHALL tener a la vista una traducción que
ya las incluye, provisional o definitiva, 2 s como mucho después de haberse dicho.

#### Scenario: Medición con el audio de referencia
- **WHEN** se reproduce el audio de referencia con la versión de desarrollo, Tiny y traducción al español
- **THEN** al menos el 90 % de las palabras reconocidas tiene una traducción que las incluye a la vista en
  2 s como mucho

### Requirement: La traducción no retrasa ni detiene la transcripción
El texto original SHALL aparecer igual con la traducción activada que sin ella. Ningún estado de la
traducción (preparándose, descargándose o fallida) MUST detener la captura ni ocultar el texto original.

#### Scenario: Traductor todavía no listo
- **WHEN** la captura empieza y el traductor aún se está preparando
- **THEN** el texto original aparece con normalidad y el panel indica que la traducción se está preparando

#### Scenario: Líneas escritas antes de que el traductor esté listo
- **WHEN** el traductor queda listo y esa captura ya tiene líneas escritas
- **THEN** esas líneas reciben su traducción, en orden

#### Scenario: La traducción falla durante la captura
- **WHEN** el traductor da error o deja de responder durante una captura
- **THEN** la captura y el texto original siguen, y el panel avisa de que la traducción se ha detenido y
  ofrece «Reintentar la traducción»

### Requirement: Preparación del traductor
El traductor SHALL prepararse al pulsar «Iniciar» y SHALL poder prepararse antes de la llamada desde los
ajustes. Cuando Chrome tenga que descargar el paquete del idioma, la interfaz SHALL mostrar el progreso.

#### Scenario: Primera vez con un idioma
- **WHEN** se pulsa «Iniciar» y el paquete del idioma de destino no está descargado
- **THEN** el panel indica que la traducción se está descargando, con su progreso, y las traducciones
  empiezan al terminar

#### Scenario: Preparar antes de la llamada
- **WHEN** el usuario pulsa «Preparar ahora» en los ajustes
- **THEN** el paquete se descarga con el progreso a la vista, los ajustes pasan a indicar «Preparado» y la
  siguiente captura traduce desde la primera línea

#### Scenario: Sin conexión y sin el paquete
- **WHEN** se pulsa «Iniciar» sin conexión y el paquete del idioma no está descargado
- **THEN** la transcripción funciona, y el panel avisa de que la traducción necesita conexión la primera
  vez y ofrece «Reintentar la traducción»

#### Scenario: Sin conexión con el paquete descargado
- **WHEN** se pulsa «Iniciar» sin conexión y el paquete del idioma ya está descargado
- **THEN** la traducción funciona con normalidad

### Requirement: Idioma de destino elegible
Los ajustes SHALL permitir elegir el idioma de destino entre español, francés, alemán, italiano y
portugués, o «Sin traducción». El valor inicial SHALL ser español y la elección SHALL recordarse entre
llamadas y al reiniciar el navegador. El idioma de destino MUST NOT poder cambiarse durante una captura.

#### Scenario: Sin haber elegido nada
- **WHEN** el usuario usa la extensión sin haber abierto los ajustes
- **THEN** la traducción sale en español

#### Scenario: Otro idioma
- **WHEN** el usuario elige francés y empieza una captura
- **THEN** las traducciones de esa captura salen en francés

#### Scenario: Sin traducción
- **WHEN** el usuario elige «Sin traducción» y empieza una captura
- **THEN** el panel muestra solo el texto original y no se prepara ni se descarga ningún traductor

#### Scenario: Cambio durante una captura
- **WHEN** hay una captura en marcha y el usuario abre los ajustes
- **THEN** los ajustes no dejan cambiar el idioma de destino y explican por qué

### Requirement: El texto no sale del ordenador al traducir
La traducción SHALL hacerse en el propio ordenador. La extensión MUST NOT hacer ninguna petición de red para
traducir: la única descarga es la del paquete del idioma, que hace Chrome la primera vez. El registro de
diagnóstico MUST NOT contener texto original ni traducido.

#### Scenario: Tráfico de red con la traducción activada
- **WHEN** se inspecciona el tráfico de red de la extensión durante una captura con traducción y con el
  paquete del idioma ya descargado
- **THEN** no hay ninguna petición de red

#### Scenario: Registro de diagnóstico
- **WHEN** se revisa la consola después de una captura con traducción
- **THEN** solo hay tipos de evento, palabras de una lista cerrada y números

### Requirement: Detener, limpiar y capturas sucesivas
Las traducciones SHALL acompañar a su texto original: se conservan mientras se conserva el texto y
desaparecen cuando el texto se borra.

#### Scenario: Detener con una línea abierta
- **WHEN** se pulsa «Detener» mientras hay una línea abierta
- **THEN** esa línea se cierra y recibe su traducción definitiva

#### Scenario: Limpiar
- **WHEN** se pulsa «Limpiar»
- **THEN** desaparecen el texto original y sus traducciones

#### Scenario: Captura nueva
- **WHEN** se pulsa «Iniciar» con texto de una captura anterior en el panel
- **THEN** ese texto conserva sus traducciones y el nuevo aparece debajo
