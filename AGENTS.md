# AGENTS.md — Galería de precisión

Guía para agentes de código (y personas) que trabajen en este repositorio. Recoge qué debe hacer la aplicación, cómo está construida y los datos necesarios para rehacerla desde cero.

## Qué es

Simulador web de tiro de **precisión con pistola .22 LR** en una galería cerrada, contra la **diana olímpica ISSF de 25 m**. Práctica libre, sin series ni cronómetro. Interfaz y comentarios en **español**.

- En línea: https://malbot042.github.io/precision/ (GitHub Pages, rama `master`, raíz del repo).
- Remoto: `git@github.com:malbot042/precision.git`.

## Cómo se ejecuta y se prueba

- **Sin build ni dependencias**: HTML + CSS + módulos ES. three.js r187 va incluido en `vendor/` y se resuelve con el *import map* de `index.html` (`three`, `three/addons/`).
- Hay que servirlo por HTTP (los módulos no cargan con `file://`): `python3 -m http.server 9001`.
- No hay tests automáticos ni linter. Comprobación mínima tras tocar JavaScript: `for f in js/*.js; do node --check "$f"; done`.
- Para probar en el navegador, `window.app` está expuesto: `app.shooter`, `app.tutorial`, `app.settings`, `app.shots`. Se puede avanzar la simulación a mano con `app.shooter.update(1/60, new Set())` (útil en pestañas en segundo plano, donde `requestAnimationFrame` se frena).
- Tras un cambio visual, revisar **escritorio**, **móvil vertical** (~390 px de ancho) y **móvil apaisado** (~390 px de alto).

## Requisitos funcionales

1. **Escenario**: galería cerrada de 17 × 35 × 2,5 m, con el aspecto de una galería real de interior: suelo de losas grises, paredes de paneles oscuros acanalados, techo casi negro de lamas y, al fondo, talud de arena clara parabalas (clara para que las miras, negras, se recorten bien). Luz ambiente pareja, sin puntos de luz en el techo. El tirador está fijo en el origen, de pie (ojos a 1,65 m), mirando hacia −z. **No se mueve ni gira la cabeza**: sin encarar, la vista queda fija al frente. El arma solo se mueve con el arma encarada, dentro de ±0,3 rad en horizontal y ±0,25 rad en vertical, y solo entonces se puede disparar (el botón de disparo está apagado sin encarar).
2. **Diana**: tarjeta de 55 × 55 cm (el anillo 1 mide 50 cm de diámetro y queda entero dentro, con 2,5 cm de margen), centro a **1,60 m** de altura, sin rótulos. En las cuatro esquinas lleva los dos logotipos cruzados (Sports Center arriba a la izquierda y abajo a la derecha; CIFE arriba a la derecha y abajo a la izquierda), de modo que en ningún lado se repite el mismo; van pegados a su esquina, en el hueco que deja el anillo 1: el escudo cabe en 8,5 cm y el de CIFE, apaisado, mide 12,75 cm de ancho (1,5 veces). Anillos 1–10 de 2,5 cm de ancho (el 10 tiene 2,5 cm de radio); negro hasta el anillo 7 (radio 10 cm). El soporte (estacas y base) va **detrás** de la tarjeta.
   En la pared del fondo, a los lados de la diana, van dos logotipos (`img/`): Sports Center Gavarres a la izquierda y CIFE Group a la derecha. Deben leerse sin distraer: sobre una placa clara que los separa de la tierra del fondo, sin brillo propio y con el mismo hueco a los dos lados: el borde interior de cada placa a 1,8 m del eje de la diana.
3. **Distancia**: la tarjeta se coloca a 1, 5, 10, 15, 20 o 25 m. Cambiarla pone tarjeta nueva.
4. **Arma**: una sola, pistola de precisión .22 LR, cargador de 5, miras abiertas negras (alza en U y guion de poste). En pantalla solo aparece el calibre, sin marca ni modelo.
5. **Centrado del arma** (opción):
   - *Pie de negro*: con las miras alineadas y el círculo negro entero sobre el guion, **dejando ver una línea fina de blanco entre los dos**, el disparo va al 10. Se recalcula para cada distancia.
   - *Centro*: el disparo va donde apunta la punta del guion.
6. **Alineación de miras** (lo más importante del juego):
   - Cada vez que se encara, las miras suben desalineadas y hay que centrarlas.
   - Un desajuste **pequeño** debe bajar la puntuación a **cualquier** distancia.
   - Poner el guion sobre la diana con las miras mal alineadas **no** debe dar buena puntuación.
   - El salto del cañón tras cada disparo vuelve a desalinearlas.
7. **Respiración y cansancio**: la respiración mueve las miras cada vez más mientras se mantiene el encare. A partir de unos 6 s el brazo se cansa: el arma tiembla y las miras se van solas. Cada disparo sin bajar el arma cansa más. Bajar el arma descansa. Una sola barra junto a los cartuchos lo marca: primero **verde**, que se vacía hacia atrás mientras se apunta (el tiempo en que aún se está bien); al agotarse pasa a **naranja** y se llena con el cansancio, y es **roja** desde el 60 %. Al bajar el arma el cansancio baja y vuelve el verde.
8. **Puntuación**: el anillo más alto que toque el agujero (radio 4,5 mm). 0 si da en la cartulina fuera de los anillos; «fuera» si no toca la tarjeta. **No hay Hit Factor ni tiempo.**
9. **Tablero** (arriba, con aspecto de marcador): distancia y centrado, número de disparos, valor del último y total. Debajo, el **casillero**: filas de 10 casillas con la suma de cada fila; se ven la fila en curso y la anterior (solo la fila en curso en móvil). **Diana nueva** (T) limpia la tarjeta y pone el casillero a cero.
10. **Menú**: se muestra al abrir. Botones «1. Practicar» y «2. Ver el tutorial», y tres opciones: centrado, distancia y voz del tutorial. **Esc** lo abre y lo cierra. No lleva sección de controles. Al pie, un aviso discreto de una línea: seguir antes el tutorial, con enlace a la guía con imágenes.
11. **Tutorial**: 10 pasos con texto y voz opcional (síntesis del navegador, `es-ES`), Anterior / Siguiente / Salir. En cada paso el arma se coloca sola para mostrar lo explicado y se iluminan en la botonera los botones de los que se habla. Los textos se adaptan a táctil o escritorio y al centrado y la distancia elegidos. No debe tapar las miras ni la diana.
12. **Guía con imágenes** (`tutorial.html`): página estática con el mismo contenido que el tutorial, en texto y capturas, más las tablas de controles. Enlaza de vuelta a `index.html`.
13. **Escritorio**: botonera vertical de iconos a la izquierda, cada botón con su tecla, y leyenda de ratón y teclado abajo.
14. **Móvil y tablet**: misma botonera a la izquierda (sin teclas) y, abajo a la derecha, **solo** el botón de disparo. Gestos por orden de apoyo de los dedos: 1.º arrastra = mueve el arma; 2.º arrastra = alinea las miras; 3.º toque corto = dispara.
15. **Aplicación instalable y sin conexión** (PWA): manifiesto, iconos y service worker. Tras una primera visita con red debe funcionar entera sin conexión, también `tutorial.html`.
16. Las opciones se guardan en `localStorage` (`precision.settings`: `{ distance, hold, voice }`).

## Controles

| Acción | Código de `App.act()` | Escritorio | Táctil |
|---|---|---|---|
| Menú | `Escape` | Esc | botón |
| Diana nueva y casillero a cero | `KeyT` | T | botón |
| Ver la diana de cerca | `KeyV` | V | botón |
| Acercar / alejar la tarjeta | `KeyQ` / `KeyE` | Q / E, rueda | botones |
| Recargar | `KeyR` | R | botón |
| Encarar | `KeyZ` | Z, o mantener clic derecho | botón |
| Disparar (solo encarado) | `KeyF` | F, o clic izquierdo | botón rojo, o toque de un 3.er dedo |
| Apuntar (solo encarado) | — | ratón o flechas | 1.er dedo |
| Alinear miras | — | W A S D (encarado) | 2.º dedo |

Teclado y botonera comparten `App.act(código)`: un control nuevo se añade ahí y como `<button data-act="…">` en `index.html`.

## Estructura

```
index.html        HUD (tablero, botonera, leyenda), menú y panel del tutorial
manifest.webmanifest  aplicación instalable: nombre, iconos, pantalla completa
sw.js             service worker: precarga la aplicación y la sirve sin conexión
icons/            icon.svg y sus PNG de 192 y 512 px
img/              logotipos de la pared del fondo
tutorial.html     guía estática con texto e imágenes (sin JavaScript, estilos propios)
css/style.css     estilos; las clases de estado están descritas en su cabecera
js/main.js        App: render, opciones, entrada (ratón, teclado, táctil), tablero y casillero
js/shooter.js     Shooter: puntería, miras, disparo, retroceso, cansancio, recarga, arma en pantalla
js/tutorial.js    pasos del tutorial, voz y posturas de demostración
js/weapon.js      datos de la pistola (PISTOL) y su modelo 3D procedural
js/target.js      diana: textura, puntuación por anillos, agujeros
js/range.js       galería: suelo, paredes, techo, luces, puesto de tiro, logotipos del fondo
js/audio.js       sonido sintetizado con WebAudio (disparo, clic en vacío, recarga)
docs/             capturas de pantalla del README y de la guía (guia-*.jpg)
vendor/           three.js r187 y los addons RoundedBoxGeometry y RoomEnvironment (MIT)
```

## Cómo funciona (datos para rehacerlo)

### Render
- Dos escenas: la galería con la cámara del tirador y, encima (tras `clearDepth`), el arma en `vmScene` con `vmCamera`. «Ver la diana» usa una tercera cámara (`viewCam`, 40°) colocada para que la tarjeta quepa.
- Campo de visión: 75° sin encarar; al encarar la cámara hace zoom 1,96 (unos 38°, parecido al que ocupa la pantalla ante el ojo, para que cada distancia se vea como la real) y la del arma pasa de 55° a 20° para ver bien alza y guion. Con zoom 1,25 la diana a 15 m ya se veía como una a 25 m.
- El arma va de la cadera `(0,14, −0,15−S, −0,40)` a la línea de mira `(0, −S, −0,50)`, siendo `S` la altura de la línea de mira; la transición `adsT` (0–1) sigue una exponencial de constante 9 s⁻¹.

### Disparo
Se traza un rayo desde la cámara. Dirección, en ejes de cámara y en radianes:

```
x = dispersión_x + sightAdj.x · sightLever()
y = dispersión_y + sightAdj.y · sightLever() + holdOffset()
z = −1
```

- **Dispersión**: 0,35 mrad de diámetro. Solo se dispara encarado (`canFire()`: encarando, `adsT ≥ 0,8` y sin recargar).
- **`holdOffset()`**: `BLACK_RADIUS / hypot(distancia, EYE − alturaCentroDiana) + HOLD_GAP` con pie de negro; 0 a centro. `HOLD_GAP = 1,8 mrad` es la franja de blanco entre guion y negro; es un ángulo para que se vea igual a cualquier distancia (4,5 cm a 25 m).
- **`sightLever()`**: radianes de disparo por radián de desalineación. Suma de:
  1. Lo que el guion se ve desplazado en pantalla: `SIGHT_GAIN · f / (adsDist + f) · tan(fovCámara/2) / tan(fovArma/2)`, con `f = slideLen − 0,014` (distancia del eje de giro al guion). Vale ≈ 4,3 con el zoom actual (se recalcula solo si cambian los campos de visión). **Sin esta parte, poner el guion sobre la diana compensa la desalineación** (fue un fallo real).
  2. Castigo: `(0,09 + 0,003·d) / (0,001·d)`, es decir, 9 cm + 0,3 cm por metro por cada mrad.
- En pantalla el arma gira `sightAdj · SIGHT_GAIN` (`SIGHT_GAIN = 7`) sobre el alza: guion a la derecha o alto → disparo a la derecha o alto.

Resultado apuntando con el guion al pie del negro (medido):

| Guion en la ranura | 1 m | 10 m | 25 m |
|---|---|---|---|
| Centrado | 10 | 10 | 10 |
| Un cuarto de la luz fuera (0,23 mrad) | 10 | 10 | 9 |
| A media luz (0,45 mrad) | 9 | 8–9 | 8 |
| Tocando el lado de la ranura (0,9 mrad) | 7 | 6 | 5 |

### Desalineación, cansancio y retroceso (valores actuales)
- Al encarar: `sightAdj` a cero y desalineación de 0,5–1,0 mrad × (1 + 0,6·cansancio), en dirección al azar.
- Tras cada disparo: desalineación de 0,3–0,6 mrad × (1 + 1,5·cansancio); cansancio +0,2.
- Encare mantenido más de 6 s: cansancio + dt/10; deriva de las miras 0,3 mrad/s × cansancio en una dirección que cambia al azar.
- Sin encarar: cansancio −0,3 por segundo.
- Respiración: seno de 0,6 mrad (vertical) y 0,3 mrad (horizontal), creciendo durante los primeros 6 s de encare.
- Temblor: hasta 1,1 mrad × cansancio, suma de dos senos rápidos por eje.
- Corrección: WASD a 1,2 mrad/s; segundo dedo a 0,01 mrad por píxel. `sightAdj` limitado a ±30 mrad.
- Retroceso: salto de cañón de `0,008 · 1,6` rad con dirección aleatoria, que se recupera, y un 20 % queda como desplazamiento de la puntería.
- Modo demostración (`shooter.demo`, lo usa el tutorial): sin desalineación al encarar ni cansancio automáticos.

### Pistola (`PISTOL` en `js/weapon.js`)
`capacity 5 · minInterval 0,14 s · recoil 0,008 · recover 0,95 · spread 0,35 mrad · reload 1,8 s · zoom 1,96 · holeR 0,0045 m · slideLen 0,245 m`. Modelo procedural (corredera, armazón, cachas, manos); alza a z = −0,012 y guion a z = −slideLen + 0,014; ranura de 3,8 mm y poste de 2,4 mm.

### Entrada
- Escritorio: captura de puntero (*pointer lock*) al hacer clic; Esc la libera y eso abre el menú. Tras un Esc el navegador puede negarse a recapturar el ratón enseguida: se muestra el aviso «Haz clic para capturar el ratón».
- Flechas: mueven la puntería a 3 mrad/s al pulsar y aceleran (cuadráticamente) hasta 80 mrad/s si se mantienen 1,2 s. Un toque corto mueve unos 0,25 mrad (6 mm a 25 m), para poder afinar dentro del 10.
- Táctil: se activa con `matchMedia('(pointer: coarse)')` o al primer `touchstart` (`body.touch`). Sensibilidad del primer dedo: 0,12 × la del ratón. Toque de disparo: menos de 350 ms y menos de 14 px de recorrido.

### Sin conexión (`sw.js`)
- Al instalarse precarga la lista `ASSETS` en la caché (`CACHE`, ahora `precision-v4`).
- Cada petición GET del mismo origen va **primero a la red** (así, con conexión, siempre se sirve lo último) y actualiza la caché; si la red falla, responde desde la caché.
- **Al añadir, quitar o renombrar un archivo que use la aplicación o la guía, actualizar `ASSETS`** y subir el nombre de `CACHE`. Las imágenes de `docs/` que solo usa el README no van en la lista.
- El service worker solo se registra en HTTPS o en `localhost`. Los PNG del icono se generan a partir de `icons/icon.svg`.

## Convenciones

- Español en interfaz, comentarios y mensajes de commit.
- JavaScript sin dependencias nuevas ni paso de compilación; nada de frameworks.
- Los valores de ajuste (desalineación, cansancio, sensibilidades) son estimaciones afinadas a mano: si se cambian, medir el efecto en la puntuación a 1, 10 y 25 m.
- Al cambiar controles o HUD, actualizar a la vez el tutorial (`STEPS` en `js/tutorial.js`), la guía `tutorial.html`, el `README.md` y sus capturas de `docs/`.
- Fuera de alcance, no añadir: otras armas, otros blancos, series cronometradas, cronómetro o Hit Factor.
