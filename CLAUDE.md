# CLAUDE.md

Este archivo orienta a Claude Code al trabajar en este repositorio. Los requisitos del proyecto, su arquitectura y los datos para rehacerlo están en `AGENTS.md`, que se importa aquí:

@AGENTS.md

## Notas para Claude Code

- Responder y escribir commits en español.
- No hay build, tests ni linter. Tras editar JavaScript: `for f in js/*.js js/prs/*.js js/ipsc/*.js js/fuego/*.js; do node --check "$f"; done`.
- Para ver la aplicación hace falta un servidor HTTP en la raíz del repo (por ejemplo `python3 -m http.server 9001`); si no hay uno en marcha, pedir al usuario que lo arranque.
- Probar siempre en el navegador los cambios de comportamiento o de aspecto, en escritorio y en móvil (vertical y apaisado), antes de darlos por buenos. `window.app` permite preparar estados desde la consola.
- El navegador de pruebas puede compartir `localStorage` con el del usuario: si una prueba cambia `precision.settings`, restaurarlo al terminar.
- Hacer commit o push solo cuando el usuario lo pida.
