# Proposal

## Why

TRANSLATOR ya escribe lo que se dice en la llamada y lo traduce. Cuando alguien hace una pregunta técnica,
quien la recibe tiene que entenderla y contestar en el momento, en un idioma que no domina. Falta una ayuda
para eso: qué preguntan y por dónde contestar. Este es el tercero de los tres changes previstos (decisión B2
del backlog) y se apoya en el texto y en la traducción que ya existen.

## What Changes

- Cuando en la llamada se hace una pregunta técnica, el panel enseña una tarjeta de contexto: la pregunta,
  una explicación breve y unos puntos para responder.
- La genera un modelo de texto que funciona en el propio ordenador: el que trae Chrome (Gemini Nano). El
  texto no sale del equipo. Chrome descarga el modelo una vez, y es grande: pide 22 GB libres en el disco
  y un ordenador con 16 GB de memoria o una tarjeta gráfica con más de 4 GB.
- Por eso el contexto viene **desactivado**. Se activa en los ajustes, donde se descarga el modelo con el
  progreso a la vista. Quien no lo active sigue con la transcripción y la traducción como hasta ahora.
- La respuesta se escribe en inglés, que es el idioma en que se contesta en la llamada, y debajo va su
  traducción al idioma elegido, hecha por el traductor que ya hay.
- La respuesta aparece mientras se genera. Objetivo: que empiece a verse 4 s como mucho después de la
  pregunta (decisión B6). Se mide antes de cerrar el change.
- El contexto nunca detiene ni retrasa la transcripción ni la traducción. Si el modelo falla o no está, el
  panel lo dice y el resto sigue.

Fuera de este change:

- Respuestas sobre documentos propios (BL-06), preparación previa de la llamada (BL-05) y glosario (BL-04).
- Pedir contexto a mano sobre una línea, y guardar las respuestas anteriores.
- Otro motor que no sea el de Chrome (un programa aparte como Ollama, BL-31, o un modelo dentro de la
  extensión). Queda detrás de una interfaz propia para poder cambiarlo.
- Llamadas en un idioma que no sea el inglés (BL-44) y el micrófono del usuario (BL-19).

## Capabilities

### New Capabilities

- `contexto-tecnico`: detección de preguntas técnicas en el texto de la llamada y tarjeta de contexto en el
  panel, generada en el propio ordenador; activación y descarga del modelo, idioma, y qué pasa cuando el
  contexto no está disponible.

### Modified Capabilities

Ninguna. Los requisitos de `captura-audio-pestana`, `transcripcion-en-vivo`, `modelo-de-voz` y
`traduccion-en-vivo` no cambian.

## Impact

- Código nuevo en `src/context/` (interfaz propia del modelo de texto, adaptador del modelo de Chrome,
  detector de preguntas y cola) y en `src/settings/` (contexto activado o no).
- Cambios en el panel (`entrypoints/sidepanel/`, `src/panel/`) y en la página de ajustes
  (`entrypoints/options/`).
- Sin dependencias nuevas y sin permisos nuevos en el manifest: el modelo de Chrome ya responde dentro del
  panel y de los ajustes de la extensión compilada (comprobado el 2026-12-02 en Chrome 158: «descargable»).
  Crear una sesión ahí dentro, con la descarga, se comprueba en la primera tarea.
- El modelo de Chrome existe para extensiones desde Chrome 138 y solo en escritorio. Admite inglés,
  español, japonés, alemán y francés.
- Memoria y procesador: el modelo comparte el ordenador con Moonshine. Cuánto ocupa y si retrasa el texto
  está sin medir; se mide en la primera tarea, antes de construir nada más.
