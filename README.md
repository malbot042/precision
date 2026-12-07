# Galería de precisión — 25 m

🎯 **Jugar online:** https://malbot042.github.io/precision/

Simulador web de tiro de precisión: una galería cerrada, la diana olímpica **ISSF de 25 m** y una pistola de precisión del **.22 LR**. Práctica libre, en escritorio y en móvil.

![Puesto de tiro en escritorio: arma encarada, botonera a la izquierda y tablero con el casillero arriba](docs/escritorio-tiro.jpg)

Hecha con HTML + JavaScript + [three.js](https://threejs.org) (incluido en `vendor/`, sin dependencias externas ni build).

## Ejecutar

Los módulos ES necesitan servirse por HTTP (no funciona abriendo el archivo con `file://`):

```bash
python3 -m http.server 9001
# abrir http://localhost:9001
```

## Instalar y usar sin conexión

Es una **aplicación web instalable** (PWA). Tras abrirla una vez con conexión queda guardada en el dispositivo y funciona sin red, incluida la guía con imágenes.

- **Móvil (Android / Chrome)**: menú del navegador → «Instalar aplicación» o «Añadir a pantalla de inicio».
- **iPhone / iPad (Safari)**: botón de compartir → «Añadir a pantalla de inicio».
- **Escritorio (Chrome / Edge)**: icono de instalar en la barra de direcciones.

Instalada, se abre a pantalla completa, sin la barra del navegador. Con conexión siempre carga la última versión publicada.

## Qué incluye

- **Galería cerrada** de 17 × 35 × 2,5 m con el aspecto de una galería real de interior: suelo de losas, paredes oscuras acanaladas, techo de lamas y talud de tierra al fondo, con el puesto de tiro marcado en el suelo. En el fondo, a los lados de la diana, los logotipos de Sports Center Gavarres y CIFE Group.
- **Diana**: tarjeta de 55 × 55 cm sobre estacas, con anillos 1–10 (negro hasta el 7) y los dos logotipos cruzados en las esquinas. El agujero puntúa el anillo superior si toca su línea.
- **Arma**: pistola de precisión .22 LR, cargador de 5, miras abiertas (alza en U y guion).
- **Vista fija**: el tirador no se mueve ni gira la cabeza. El arma solo se mueve, y solo se puede disparar, con el arma encarada; hasta entonces el botón de disparo está apagado.
- **Puntería**: al encarar, el arma se acerca para ver alza y guion, y las miras suben **desalineadas**: hay que centrar el guion en la ranura y enrasarlo con el alza (WASD, o el segundo dedo en móvil) antes de disparar. El disparo se va hacia donde se va el guion, y más allá: un desajuste pequeño ya baja la puntuación a cualquier distancia (a 10 m, el guion a media luz del centro es un 8 o un 9; tocando el lado de la ranura, un 6). Poner el guion sobre la diana no compensa unas miras mal alineadas.
- **Respiración y cansancio**: la respiración mueve la mira cada vez más mientras se mantiene el encare. Pasados unos 6 s el brazo se cansa: el arma tiembla y las miras se desalinean solas. Cada disparo seguido sin bajar el arma también cansa y desalinea más las miras. Bajar el arma descansa (unos 3 s). Una sola barra junto a los cartuchos lo marca: primero **verde**, que se vacía hacia atrás mientras se apunta (el tiempo en que aún se está bien); al agotarse pasa a **naranja** y se llena con el cansancio, y es **roja** desde el 60 %. Al bajar el arma el cansancio baja y vuelve el verde.
- **Centrado del arma** (opciones): a **pie de negro** (se alinean las miras y se deja el círculo negro, entero, sobre la punta del guion, con una línea fina de blanco entre los dos; el disparo va al 10) o a **centro** (el disparo va donde apunta la punta del guion). El pie de negro se ajusta a la distancia elegida, así que sirve igual a 5 que a 25 m.
- **Distancia de la tarjeta** (opciones): 1, 5, 10, 15, 20 o 25 m. El tirador no se mueve del puesto: se acerca o se aleja la tarjeta. Al cambiarla se pone una tarjeta nueva.
- **Menú**: al abrir la aplicación se ajustan las opciones (centrado, distancia y voz del tutorial) y se elige entre **1. Practicar** y **2. Ver el tutorial**. **Esc** lo abre y lo cierra en cualquier momento.
- **Tablero**: arriba, con aspecto de marcador, se ven la distancia y el centrado, el número de disparos, el valor del último y el total. Debajo va el **casillero**: filas de 10 casillas con el valor de cada disparo (anillos 1–10; 0 en la cartulina sin puntuar; ✕ fuera de la tarjeta) y la suma de la fila. Se ven la fila en curso y la anterior (en móvil, solo la fila en curso). **Diana nueva** (T) pone una tarjeta limpia y deja el casillero a cero. No hay series ni cronómetro: es práctica libre.
- **Guía con imágenes**: [`tutorial.html`](tutorial.html) explica lo mismo que el tutorial con texto y capturas, para leerlo con calma. El menú la enlaza junto al aviso de seguir antes el tutorial.
- **Tutorial**: 10 pasos con texto y voz opcional (síntesis de voz del navegador, en español), con Anterior / Siguiente (o flechas ← →) y Salir (Esc). En cada paso el arma se coloca sola para mostrar lo que se explica y se iluminan en la botonera los botones de los que se habla: encarar, miras alineadas y desalineadas, cómo alinearlas, dónde apuntar según el centrado elegido, la respiración y el cansancio, el disparo, la revisión de la diana y el casillero.

## Escritorio

A la izquierda hay una **botonera** de iconos, cada uno con su tecla; abajo, una leyenda con los controles del ratón y del teclado. Con el ratón capturado se juega con ratón y teclas; los botones se pueden pulsar cuando el ratón está libre.

| Botón | Tecla / ratón | Acción |
|---|---|---|
| Menú | Esc | Abre el menú; Esc otra vez lo cierra y sigue la práctica |
| Diana nueva | T | Tarjeta limpia y casillero a cero |
| Ojo | V | Ver la diana de cerca |
| Flecha abajo / arriba | Q / E · rueda | Acercar / alejar la tarjeta |
| Cargador | R | Recargar (cargador de 5) |
| Miras | Clic der. (mantener) / Z | Encarar las miras |
| — | Ratón / flechas | Apuntar (solo con el arma encarada). Las flechas empiezan finas, para afinar con toques cortos, y aceleran al mantenerlas |
| — | WASD (apuntando) | Alinear las miras (alza/deriva) |
| — | Clic izq. / F | Disparar (solo con el arma encarada) |

| Menú y opciones | Ver la diana |
|---|---|
| ![Menú inicial con las opciones](docs/escritorio-menu.jpg) | ![Diana de cerca con los impactos y el casillero](docs/escritorio-diana.jpg) |

![Tutorial en escritorio: paso de las miras desalineadas](docs/escritorio-tutorial.jpg)

## Móvil y tablet

En pantalla táctil no hay teclado ni ratón. La misma botonera queda en vertical a la izquierda (pausa, diana nueva, ver la diana, acercar, alejar, recargar y encarar) y abajo a la derecha está el botón rojo de disparo. El resto se hace con gestos sobre la pantalla:

| Gesto | Acción |
|---|---|
| Un dedo, arrastrar | Mueve el arma (solo con el arma encarada) |
| Segundo dedo, arrastrar (sin levantar el primero) | Alinea alza y guion |
| Tercer dedo, toque corto · botón rojo | Dispara |

| Puesto de tiro | Ver la diana | Menú |
|---|---|---|
| ![Móvil: arma encarada, tablero, botonera y botón de disparo](docs/movil-tiro.jpg) | ![Móvil: diana de cerca](docs/movil-diana.jpg) | ![Móvil: menú y opciones](docs/movil-menu.jpg) |

Con el móvil tumbado, el tablero se pone a la izquierda, junto a la botonera:

![Móvil apaisado: tablero compacto junto a la botonera](docs/movil-apaisado.jpg)

## Estructura

```
index.html        UI y HUD
manifest.webmanifest  datos de la aplicación instalable (nombre, iconos, pantalla completa)
sw.js             service worker: caché para funcionar sin conexión
icons/            icono de la aplicación (SVG y PNG de 192 y 512 px)
tutorial.html     guía estática con texto e imágenes
css/style.css
js/main.js        app, render, entrada, tablero y casillero
js/shooter.js     tirador: puntería, disparo, retroceso y recarga
js/tutorial.js    tutorial guiado (pasos, voz y posturas de demostración)
js/weapon.js      datos de la pistola y su modelo 3D
js/target.js      diana de precisión: textura, anillos e impactos
js/range.js       galería de tiro
js/audio.js       sonido sintetizado (WebAudio)
docs/             capturas de pantalla del README y de la guía
AGENTS.md         requisitos del proyecto y datos para rehacerlo (para agentes de código)
CLAUDE.md         notas para Claude Code; importa AGENTS.md
vendor/           three.js r187 + addons RoomEnvironment y RoundedBoxGeometry (MIT)
```
