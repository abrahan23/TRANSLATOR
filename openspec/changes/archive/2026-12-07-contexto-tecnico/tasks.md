# Tasks

## 1. Contexto a la vista (lo primero que se prueba en Chrome)

- [x] 1.1 El modelo de Chrome dentro de la extensión, y si sirve: interfaz propia y adaptador en `src/context/` (comprobar, preparar con progreso, generar en trozos, cancelar y liberar) y, en los ajustes, el interruptor «Contexto técnico» que lo descarga (D1, D6). Verificación: pruebas con un modelo simulado; en el Chrome de prueba, leer el tamaño de la descarga y avisar al usuario antes de hacerla; después, una pregunta de ejemplo respondida dentro del panel, con el tiempo hasta el primer texto, la memoria y el retardo del texto de Moonshine mientras tanto, en `docs/medicion.md`. Si el modelo no carga, no cabe o no llega a 4 s, se para y se presenta el dato con las alternativas de D1.
- [x] 1.2 Tarjeta de contexto en el panel: filtro de líneas, sesión por captura, una respuesta cada vez y la tarjeta al pie con la pregunta, la respuesta mientras se genera, el aviso y el botón de cerrar; «Limpiar» la quita (D2, D3, D5). Audio de preguntas de prueba con `say` (D8). README: qué hace el contexto y qué descarga. Verificación: pruebas del filtro, de la cola y del estado; una pasada en Chrome con el audio de preguntas (tarjeta en las técnicas, ninguna en las demás, cuántas se escapan al filtro); y prueba del usuario en su Chrome.

## 2. Completo y sin sorpresas

- [x] 2.1 Traducción de la tarjeta con el traductor que ya existe: provisional mientras la respuesta crece y definitiva al terminar; solo inglés con «Sin traducción» (D4). Verificación: pruebas; en Chrome, tarjeta con su traducción al español y tarjeta sin traducción.
- [x] 2.2 Estados, fallos y ajustes completos (D6, D7): contexto desactivado sin haber tocado nada, recordado y bloqueado durante una captura; «Iniciar» nunca descarga el modelo; ordenador o Chrome que no puede usarlo; modelo que falla o no contesta y «Reintentar el contexto»; «Detener» deja terminar la respuesta. El registro de diagnóstico anota los eventos, solo con tipos y números. Verificación: pruebas del estado y del registro; en Chrome: sin activar no se pide ningún modelo, bloqueo con una captura en marcha, modelo no disponible (forzado) y fallo forzado a mitad de una respuesta.

## 3. Medir y cerrar

- [x] 3.1 Medición (D8): la versión de desarrollo anota cuándo se cierra cada pregunta y cuándo empieza a verse su respuesta; porcentaje de preguntas dentro de 4 s, retardo del texto con el contexto respondiendo, procesador y memoria. Verificación: una pasada con Tiny y el audio de preguntas, con el resultado en `docs/medicion.md`; si no llega al 90 %, o el texto baja del 90 % dentro de 1,5 s, se presenta el dato al usuario con opciones antes de seguir.
- [x] 3.2 Recorrido de integración con la extensión terminada: cada escenario de la spec una vez, incluida la red (ninguna petición de la extensión con el contexto activado). Verificación: tabla en `docs/qa-manual.md` con el resultado y la fecha de cada escenario.
- [x] 3.3 Cierre: `npm test`, `npm run compile`, `npm run build` y `openspec validate "contexto-tecnico" --strict` en verde. Verificación: salida de los cuatro comandos.
