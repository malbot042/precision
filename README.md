# Galería de precisión — 25 m

🎯 **Jugar online:** https://malbot042.github.io/precision/

Copia reducida del stage **PRECISIÓN** de [Gun Shop](https://github.com/malbot042/gun-shop): solo la galería, la diana olímpica **ISSF de 25 m** y una pistola de precisión del **.22 LR**. Sin armería, editor, stages ni otros blancos.

![Puesto de tiro en escritorio: arma encarada, botonera a la izquierda y tablero con el casillero arriba](docs/escritorio-tiro.jpg)

Hecha con HTML + JavaScript + [three.js](https://threejs.org) (incluido en `vendor/`, sin dependencias externas ni build).

## Ejecutar

Los módulos ES necesitan servirse por HTTP (no funciona abriendo el archivo con `file://`):

```bash
python3 -m http.server 9001
# abrir http://localhost:9001
```

## Qué incluye

- **Galería cerrada** de 17 × 35 × 2,5 m con el puesto de tiro marcado en el suelo.
- **Diana**: tarjeta de 50 × 50 cm sobre estacas, con anillos 1–10 (negro hasta el 7). El agujero puntúa el anillo superior si toca su línea.
- **Arma**: pistola de precisión .22 LR, cargador de 5, miras abiertas (alza en U y guion).
- **Puntería**: al encarar, el arma se acerca para ver alza y guion, y las miras suben **desalineadas**: hay que centrar el guion en la ranura y enrasarlo con el alza (WASD, o el segundo dedo en móvil) antes de disparar. El disparo se va hacia donde se va el guion, y más allá: un desajuste pequeño ya baja la puntuación a cualquier distancia (a 10 m, el guion a media luz del centro es un 8 o un 9; tocando el lado de la ranura, un 6). Poner el guion sobre la diana no compensa unas miras mal alineadas.
- **Respiración y cansancio**: la respiración mueve la mira cada vez más mientras se mantiene el encare. Pasados unos 6 s el brazo se cansa: el arma tiembla y las miras se desalinean solas. Cada disparo seguido sin bajar el arma también cansa y desalinea más las miras. Bajar el arma descansa (unos 3 s). Una barra bajo los cartuchos marca el cansancio.
- **Centrado del arma** (opciones): a **pie de negro** (se alinean las miras y se apoya el círculo negro, entero, sobre la punta del guion; el disparo va al 10) o a **centro** (el disparo va donde apunta la punta del guion). El pie de negro se ajusta a la distancia elegida, así que sirve igual a 5 que a 25 m.
- **Distancia de la tarjeta** (opciones): 1, 5, 10, 15, 20 o 25 m. El tirador no se mueve del puesto: se acerca o se aleja la tarjeta. Al cambiarla se pone una tarjeta nueva.
- **Menú**: al abrir la aplicación se ajustan las opciones (centrado, distancia y voz del tutorial) y se elige entre **1. Practicar** y **2. Ver el tutorial**. **Esc** lo abre y lo cierra en cualquier momento.
- **Tablero**: arriba, con aspecto de marcador, se ven la distancia y el centrado, el número de disparos, el valor del último y el total. Debajo va el **casillero**: filas de 10 casillas con el valor de cada disparo (anillos 1–10; 0 en la cartulina sin puntuar; ✕ fuera de la tarjeta) y la suma de la fila. Se ven la fila en curso y la anterior (en móvil, solo la fila en curso). **Diana nueva** (T) pone una tarjeta limpia y deja el casillero a cero. No hay series ni cronómetro: es práctica libre.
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
| — | Ratón / flechas | Apuntar |
| — | WASD (apuntando) | Alinear las miras (alza/deriva) |
| — | Clic izq. / F | Disparar |

| Menú y opciones | Ver la diana |
|---|---|
| ![Menú inicial con las opciones](docs/escritorio-menu.jpg) | ![Diana de cerca con los impactos y el casillero](docs/escritorio-diana.jpg) |

![Tutorial en escritorio: paso de las miras desalineadas](docs/escritorio-tutorial.jpg)

## Móvil y tablet

En pantalla táctil no hay teclado ni ratón. La misma botonera queda en vertical a la izquierda (pausa, diana nueva, ver la diana, acercar, alejar, recargar y encarar) y abajo a la derecha está el botón rojo de disparo. El resto se hace con gestos sobre la pantalla:

| Gesto | Acción |
|---|---|
| Un dedo, arrastrar | Mueve el arma (más fino con el arma encarada) |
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
css/style.css
js/main.js        app, render, entrada, tablero y casillero
js/shooter.js     tirador: puntería, disparo, retroceso y recarga
js/tutorial.js    tutorial guiado (pasos, voz y posturas de demostración)
js/weapon.js      datos de la pistola y su modelo 3D
js/target.js      diana de precisión: textura, anillos e impactos
js/range.js       galería de tiro
js/audio.js       sonido sintetizado (WebAudio)
docs/             capturas de pantalla del README
AGENTS.md         requisitos del proyecto y datos para rehacerlo (para agentes de código)
CLAUDE.md         notas para Claude Code; importa AGENTS.md
vendor/           three.js r187 + addons RoomEnvironment y RoundedBoxGeometry (MIT)
```
