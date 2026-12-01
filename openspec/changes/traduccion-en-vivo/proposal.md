# Proposal

## Why

TRANSLATOR ya enseña por escrito, en inglés, lo que se dice en la llamada (change `transcripcion-en-vivo`).
Quien no domina el inglés sigue sin entenderlo: falta verlo en su idioma mientras se habla. Este es el
segundo de los tres changes previstos y se apoya en el texto en vivo que ya existe.

## What Changes

- Debajo de cada línea del texto original, el panel muestra su traducción; al español si no se elige otra
  cosa.
- La traducción es en vivo: la línea que se está diciendo se traduce mientras se alarga y, al cerrarse,
  queda su traducción definitiva, que ya no cambia.
- Traduce el traductor integrado de Chrome, en el propio ordenador: el texto no sale del equipo. Chrome
  descarga el paquete del idioma la primera vez (unos 100 MB para inglés → español); después no hace falta
  conexión.
- El traductor se prepara al pulsar «Iniciar» y también antes de la llamada, desde los ajustes. La
  transcripción no espera a la traducción ni se detiene si la traducción falla.
- En los ajustes se elige el idioma de destino (español, francés, alemán, italiano o portugués) o «Sin
  traducción». La elección se recuerda entre llamadas.
- Objetivo de retardo: la traducción de lo dicho está a la vista en 2 s como mucho (decisión B6 del
  backlog). Se mide con el audio de referencia antes de cerrar el change.

Fuera de este change:

- Llamadas en un idioma que no sea el inglés (BL-44) y el micrófono del usuario (BL-19).
- Voz sintetizada, copiar o exportar el texto, y volver a traducir a otro idioma lo ya traducido.
- El contexto técnico (change `contexto-tecnico`) y la app de escritorio, que necesitará otro traductor
  (BL-37).

## Capabilities

### New Capabilities

- `traduccion-en-vivo`: traducción del texto de la llamada en el panel, en vivo y en el propio ordenador;
  preparación del traductor, idioma de destino y qué pasa cuando la traducción no está disponible.

### Modified Capabilities

Ninguna. Los requisitos de `captura-audio-pestana`, `transcripcion-en-vivo` y `modelo-de-voz` no cambian.

## Impact

- Código nuevo en `src/translation/` (interfaz propia del traductor, adaptador del traductor de Chrome y
  cola de traducción) y en `src/settings/` (idioma de destino).
- Cambios en el panel (`entrypoints/sidepanel/`, `src/panel/`) y en la página de ajustes
  (`entrypoints/options/`).
- Sin dependencias nuevas. No se prevén permisos nuevos en el manifest: el traductor ya responde dentro del
  panel de la extensión compilada (comprobado el 2026-11-30 en Chrome 158); crear el traductor ahí dentro se
  comprueba en la primera tarea.
- El traductor de Chrome existe desde Chrome 138 y solo en escritorio.
- La versión de desarrollo anota cuándo aparece cada traducción, para medir el retardo.
