# contexto-tecnico Specification

## Purpose
Cuando en la llamada se hace una pregunta técnica, muestra en el panel una tarjeta con la pregunta, una
explicación breve y puntos para responder, generada en el propio ordenador y sin que la transcripción ni
la traducción dependan de ella.

## Requirements

### Requirement: Tarjeta de contexto ante una pregunta técnica
Con el contexto activado y el modelo listo, cuando una línea terminada del texto de la llamada contiene una
pregunta sobre un asunto técnico, el panel SHALL mostrar una tarjeta de contexto con la pregunta, una
explicación breve y puntos para responder. El panel MUST NOT mostrar una tarjeta para lo que no es una
pregunta técnica. La tarjeta SHALL avisar de que la genera un modelo en este ordenador y puede equivocarse.

#### Scenario: Pregunta técnica
- **WHEN** alguien hace en la llamada una pregunta sobre un asunto técnico
- **THEN** el panel muestra una tarjeta con la pregunta, una explicación breve y puntos para responder, y
  el aviso de que puede equivocarse

#### Scenario: Línea que no es una pregunta
- **WHEN** se cierra una línea que no contiene ninguna pregunta
- **THEN** no aparece ninguna tarjeta y la que hubiera no cambia

#### Scenario: Pregunta que no es técnica
- **WHEN** alguien hace una pregunta de cortesía o de organización de la reunión
- **THEN** no aparece ninguna tarjeta

### Requirement: La respuesta aparece mientras se genera
La tarjeta SHALL mostrar la respuesta según se va generando e indicar que aún se está escribiendo. Con el
modelo Tiny de voz, en al menos el 90 % de las preguntas de la lista de prueba la respuesta SHALL empezar a
verse 4 s como mucho después de cerrarse la línea de la pregunta.

#### Scenario: Respuesta en curso
- **WHEN** el modelo está generando la respuesta a una pregunta
- **THEN** el texto de la tarjeta crece mientras tanto y la tarjeta indica que se está escribiendo

#### Scenario: Medición con la lista de preguntas de prueba
- **WHEN** se reproduce el audio de preguntas de prueba con la versión de desarrollo y el contexto activado
- **THEN** en al menos el 90 % de las preguntas la respuesta empieza a verse en 4 s como mucho

### Requirement: Idioma del contexto
La respuesta SHALL escribirse en inglés, el idioma de la llamada. Con un idioma de destino elegido, debajo
SHALL aparecer su traducción a ese idioma. Con «Sin traducción», la tarjeta SHALL mostrar solo el inglés.

#### Scenario: Con idioma de destino
- **WHEN** hay una tarjeta a la vista y el idioma de destino es el español
- **THEN** debajo de la respuesta en inglés aparece su traducción al español

#### Scenario: Sin traducción
- **WHEN** hay una tarjeta a la vista y está elegido «Sin traducción»
- **THEN** la tarjeta muestra solo la respuesta en inglés

### Requirement: Una pregunta cada vez
El panel SHALL mostrar una sola tarjeta: la de la pregunta más reciente que se ha respondido. Las preguntas
que llegan mientras se genera una respuesta SHALL esperar, y de ellas solo se responde la más reciente. El
panel MUST NOT mostrar una respuesta más antigua después de otra más reciente.

#### Scenario: Pregunta nueva con una tarjeta a la vista
- **WHEN** se hace otra pregunta técnica con una tarjeta ya terminada a la vista
- **THEN** la tarjeta nueva sustituye a la anterior

#### Scenario: Varias preguntas mientras se genera
- **WHEN** se hacen dos preguntas técnicas mientras se genera la respuesta a otra
- **THEN** la respuesta en curso termina y después solo se responde la más reciente de las dos

### Requirement: Activación y preparación del modelo
El contexto SHALL venir desactivado. Los ajustes SHALL permitir activarlo y desactivarlo, y SHALL decir
cuándo este Chrome o este ordenador no pueden usarlo. Cuando Chrome tenga que descargar el modelo, los
ajustes SHALL mostrar el progreso. La elección SHALL recordarse entre llamadas y MUST NOT poder cambiarse
durante una captura.

#### Scenario: Sin haber activado nada
- **WHEN** el usuario usa la extensión sin haber activado el contexto
- **THEN** no aparece ninguna tarjeta y no se prepara ni se descarga ningún modelo de texto

#### Scenario: Activar por primera vez
- **WHEN** el usuario activa el contexto en los ajustes y el modelo no está descargado
- **THEN** el modelo se descarga con el progreso a la vista y los ajustes pasan a indicar «Preparado»

#### Scenario: Captura con el contexto activado
- **WHEN** se pulsa «Iniciar» con el contexto activado y el modelo ya descargado
- **THEN** el contexto queda listo sin descargar nada y responde a las preguntas de esa captura

#### Scenario: Este Chrome no puede usar el modelo
- **WHEN** el usuario abre los ajustes en un Chrome o un ordenador que no cumple los requisitos del modelo
- **THEN** los ajustes dicen que el contexto no está disponible aquí y no dejan activarlo

#### Scenario: Cambio durante una captura
- **WHEN** hay una captura en marcha y el usuario abre los ajustes
- **THEN** los ajustes no dejan activar ni desactivar el contexto y explican por qué

### Requirement: El contexto no retrasa ni detiene lo demás
El texto original y su traducción SHALL aparecer igual con el contexto activado que sin él. Ningún estado
del contexto (preparándose, generando o fallido) MUST detener la captura ni ocultar el texto.

#### Scenario: Modelo todavía no listo
- **WHEN** la captura empieza y el modelo de texto aún se está preparando
- **THEN** el texto y la traducción aparecen con normalidad y el panel indica que el contexto se prepara

#### Scenario: El modelo falla durante la captura
- **WHEN** el modelo de texto da error o deja de responder durante una captura
- **THEN** la captura, el texto y la traducción siguen, y el panel avisa de que el contexto se ha detenido
  y ofrece «Reintentar el contexto»

#### Scenario: Retardo del texto con el contexto activado
- **WHEN** se mide el retardo del texto original con el contexto activado y respondiendo preguntas
- **THEN** al menos el 90 % de las palabras sigue apareciendo dentro de 1,5 s

### Requirement: La conversación no sale del ordenador al generar el contexto
El contexto SHALL generarse en el propio ordenador. La extensión MUST NOT hacer ninguna petición de red
para generarlo: la única descarga es la del modelo, que hace Chrome la primera vez. El registro de
diagnóstico MUST NOT contener texto de la llamada ni de las respuestas.

#### Scenario: Tráfico de red con el contexto activado
- **WHEN** se inspecciona el tráfico de red de la extensión durante una captura con el contexto activado y
  el modelo ya descargado
- **THEN** no hay ninguna petición de red

#### Scenario: Registro de diagnóstico
- **WHEN** se revisa la consola después de una captura con contexto
- **THEN** solo hay tipos de evento, palabras de una lista cerrada y números

### Requirement: Cerrar, detener, limpiar y capturas sucesivas
La tarjeta SHALL poder cerrarse. «Detener» SHALL conservar la tarjeta y dejar terminar la respuesta que se
estuviera escribiendo. «Limpiar» SHALL quitarla junto con el texto.

#### Scenario: Cerrar la tarjeta
- **WHEN** el usuario cierra la tarjeta
- **THEN** la tarjeta desaparece y la siguiente pregunta técnica muestra una nueva

#### Scenario: Detener con una respuesta a medias
- **WHEN** se pulsa «Detener» mientras se escribe una respuesta
- **THEN** la respuesta termina de escribirse y la tarjeta se conserva

#### Scenario: Limpiar
- **WHEN** se pulsa «Limpiar»
- **THEN** desaparecen el texto, sus traducciones y la tarjeta

#### Scenario: Captura nueva
- **WHEN** se pulsa «Iniciar» con una tarjeta de una captura anterior a la vista
- **THEN** la tarjeta sigue a la vista hasta que una pregunta nueva la sustituye
