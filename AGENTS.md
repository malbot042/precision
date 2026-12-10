# AGENTS.md — Galería de precisión

Guía para agentes de código (y personas) que trabajen en este repositorio. Recoge qué debe hacer la aplicación, cómo está construida y los datos necesarios para rehacerla desde cero.

## Qué es

Simulador web de tiro con cuatro modalidades: tres de práctica libre (PRS tiene una cuenta atrás opcional e IPSC un temporizador de tiro) y una competición simulada (fuego central). Interfaz y comentarios en **español**. Cada una tiene su **reglamento básico** por separado (`reglamento-pistola.html`, `reglamento-fuego.html`, `reglamento-ipsc.html`, `reglamento-prs.html`), que acompaña a las guías.

- **Pistola 25 m** (`index.html`): pistola de precisión en una galería cerrada, contra la **diana olímpica ISSF de 25 m**. Requisitos en «Requisitos funcionales».
- **Fuego central 9 mm** (`fuego-central.html`): competición ISSF de pistola de fuego central a 25 m, en la galería de la pistola, con fase de precisión y de tiro rápido (blanco que gira), según las Reglas de Pistola ISSF de 2025 (en vigor desde el 1-1-2026). Requisitos en «Modalidad fuego central».
- **PRS .22** (`prs.html`): carabina de cerrojo con visor, tendido, en mesa o de pie con trípode, en un campo exterior, sobre **acero de 25 a 200 m** con caída de la bala y viento. Requisitos en «Modalidad PRS».
- **IPSC** (`ipsc.html`): tiro dinámico en la misma galería que la pistola, con tarjetas IPSC, no-shoots, metales y un blanco móvil, pistola o mini rifle con miras abiertas o punto rojo, temporizador y Hit Factor. Requisitos en «Modalidad IPSC».

Las cuatro comparten `js/common.js`, `js/tutorial-engine.js`, `js/audio.js`, `css/style.css`, el manifiesto y el service worker; IPSC usa además la galería (`js/range.js`) y piezas del modelo de la pistola (`js/weapon.js`), y fuego central reutiliza la galería, la diana (`js/target.js`), el tirador (`js/shooter.js`) y el modelo de la pistola. Cada página enlaza las otras desde el pie de su menú (`.mode-link`), y el aviso del menú enlaza su sección del reglamento.

- En línea: https://malbot042.github.io/precision/ (GitHub Pages, rama `master`, raíz del repo).
- Remoto: `git@github.com:malbot042/precision.git`.

## Cómo se ejecuta y se prueba

- **Sin build ni dependencias**: HTML + CSS + módulos ES. three.js r187 va incluido en `vendor/` y se resuelve con el *import map* de `index.html` (`three`, `three/addons/`).
- Hay que servirlo por HTTP (los módulos no cargan con `file://`): `python3 -m http.server 9001`.
- No hay tests automáticos ni linter. Comprobación mínima tras tocar JavaScript: `for f in js/*.js js/prs/*.js js/ipsc/*.js js/fuego/*.js; do node --check "$f"; done`.
- Para probar en el navegador, `window.app` está expuesto en las cuatro páginas: `app.shooter` (en PRS, el `Rifle`), `app.tutorial`, `app.settings`, `app.shots`. Se puede avanzar la simulación a mano con `app.shooter.update(1/60, new Set())` (útil en pestañas en segundo plano, donde `requestAnimationFrame` se frena).
- Tras un cambio visual, revisar **escritorio**, **móvil vertical** (~390 px de ancho) y **móvil apaisado** (~390 px de alto).

## Requisitos funcionales (pistola)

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
10. **Menú**: se muestra al abrir. Botones «1. Practicar» y «2. Ver el tutorial», y tres opciones: centrado, distancia y voz del tutorial. **Esc** lo abre y lo cierra. No lleva sección de controles. Al pie, un aviso discreto de una línea: seguir antes el tutorial, con enlace a la guía con imágenes. **En móvil** (las cuatro modalidades) no es un panel sobre el simulador sino una pantalla propia, opaca y compacta, **sin scroll**: ver «Menú en móvil», en «Interfaz de PRS».
11. **Tutorial**: 10 pasos con texto y voz opcional (síntesis del navegador, `es-ES`), Anterior / Siguiente / Salir. En cada paso el arma se coloca sola para mostrar lo explicado y se iluminan en la botonera los botones de los que se habla. Los textos se adaptan a táctil o escritorio y al centrado y la distancia elegidos. No debe tapar las miras ni la diana.
12. **Guía con imágenes** (`tutorial.html`): página estática con el mismo contenido que el tutorial, en texto y capturas, más las tablas de controles. Enlaza de vuelta a `index.html`.
13. **Escritorio**: botonera vertical de iconos a la izquierda, cada botón con su tecla, y leyenda de ratón y teclado abajo.
14. **Móvil y tablet**: misma botonera a la izquierda (sin teclas) y, abajo a la derecha, **solo** el botón de disparo. Gestos por orden de apoyo de los dedos: 1.º arrastra = mueve el arma; 2.º arrastra = alinea las miras; 3.º toque corto = dispara.
15. **Aplicación instalable y sin conexión** (PWA): manifiesto (con accesos directos a las cuatro modalidades), iconos y service worker. Tras una primera visita con red debe funcionar entera sin conexión, también `tutorial.html`, `fuego-central.html`, los cuatro `reglamento-*.html`, `prs.html`, `prs-guia.html`, `ipsc.html` e `ipsc-guia.html`.
16. Las opciones se guardan en `localStorage` (`precision.settings`: `{ distance, hold, voice }`).

## Controles (pistola)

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

## Modalidad PRS (`prs.html`)

Inspirada en el PRS Rimfire, en práctica libre con visor, con una cuenta atrás opcional que monta una etapa al azar.

1. **Campo exterior** de 160 × 300 m: cielo en degradado, hierba con calle segada, taludes de tierra a los lados y al fondo (z = −235 m), árboles y puesto de tiro (esterilla para tendido, mesa de tiro para la posición en mesa). Logotipos de Sports Center Gavarres y CIFE Group como lonas tendidas sobre la pendiente de los taludes, alternados y con hueco entre ellos: a lo largo de toda la **franja alta** del talud del fondo (por encima de los blancos, para no taparlos: el acero claro no se vería sobre una placa clara) y a lo largo de los dos laterales, cruzados (frente a uno, el otro). Placa clara y logotipo van en una sola textura (dos planos a 230 m pelean por la profundidad); las placas cuentan como tierra al dispararles. El tirador está fijo en el origen y mirando hacia −z, en una de las tres **posiciones** (`POSITIONS` en `js/prs/rifle.js`): **tendido** (ojos a 0,3 m, bípode sobre la esterilla), **mesa** (sentado, ojos a 1,2 m, bípode sobre una mesa de tiro con el tablero a 0,8 m) o **trípode** (de pie, ojos a 1,55 m, la carabina en la cuna de un trípode, que va con el modelo del arma). La puntería se mueve con visor o sin él (sin visor, para girar la carabina hacia el blanco), dentro de ±0,2 rad en horizontal y ±0,1 rad en vertical.
2. **Blancos de acero** (`TARGETS` en `js/prs/steel.js`), con el centro a 0,55 m del suelo y cartel de distancia (salvo con distancias al azar): un **gong de 2 mil** a 25, 50, 75, 100, 150 y 200 m (1 punto) y dos baterías **KYL** a 50 y 100 m con placas de 2, 1,5, 1 y 0,5 mil. Todas valen **1 punto** (reglamento de PRS Rimfire, 3.4.2 y 3.4.4: sin puntos extra por dificultad, tampoco en KYL). Al impacto la placa se balancea (péndulo amortiguado, ω = √40) y queda la marca; el sonido del acero llega tras el tiempo de vuelo más distancia / 343 s. Un fallo levanta polvo donde cae la bala.
3. **Carabina**: cerrojo .22 LR, cargador de 10, cerrojo de 0,9 s entre disparos, recarga 2,4 s, dispersión de 0,12 mil (σ). En pantalla, los cartuchos que quedan (tablero) y los aumentos (`#t-zoom`: pastilla negra de 46 × 22 px con «8×» en ámbar, monoespaciada, fuera de la botonera, justo debajo de la rueda de la deriva). **Recargar** (`startReload`) aparta el ojo del visor (también si se mantenía el clic derecho: hay que soltarlo y volver a pulsarlo) y, mientras dura, la puntería se desvía de forma suave de 0,03 a 0,06 rad (1,7–3,4°) a un lado al azar y de −0,012 a +0,02 rad en vertical: se pierde el blanco y hay que volver a encarar y buscarlo. En las demostraciones del tutorial no hay desvío.
4. **Visor**: 4–16 aumentos en pasos de 2; campo real `22° / aumentos`, dibujado en un círculo de radio 0,46 × el lado corto de la pantalla (0,58 en pantallas de lado corto menor de 600 px, aunque se salga un poco por los lados: el campo real es el mismo y un mil se ve mayor). **Retícula MIL en primer plano focal** dibujada en `<canvas id="scope">`: cruz con marcas cada 0,5 mil y números cada 2, y árbol de puntos de 1 mil hacia abajo. Un mil de la retícula cubre un mil del campo a cualquier aumento. Sin visor no se ve el arma de cerca ni la retícula; con visor se oculta el modelo del arma.
5. **Torretas**: clics de 0,1 mil; elevación de −2 a 12 mil (sube el impacto) y deriva ±5 mil (+ lleva el impacto a la derecha). Se manejan y se leen, siempre a la vista, con visor o sin él (en móvil, tablet y escritorio), con dos **ruedas** que se giran arrastrando (en escritorio, con el ratón libre) o con W S A D (un clic cada 9 px): la de la **elevación** (`#wheel-top`) arriba, centrada justo debajo de la torreta inteligente o, si está apagada, del tablero (`placeTopWheel`, que mide dónde acaban; en móvil apaisado con la torreta inteligente iría sobre el centro de la retícula y pasa a su derecha, a su altura), horizontal (derecha = sube), y la de la **deriva** (`#wheels`), vertical, arriba a la derecha, con su borde de arriba a la altura del de la rueda de la elevación (arriba = lleva el impacto a la derecha). Cada rueda lleva su escala, como el tambor de una torreta: muesca blanca por clic (más larga en el medio mil) y roja con su número en cada mil entero, leída en una marca amarilla fija en el centro; la escala sigue al dedo y se recoloca también al usar las teclas. Encima de cada rueda, su valor («Elev 2,3», «Der 0,4 D») y, en escritorio, sus teclas. No hay otra lectura de las torretas (junto a los cartuchos no aparece nada) ni cruceta de flechas. Disposición exacta en «Interfaz de PRS».
6. **Balística** (`js/prs/ballistics.js`): ver «Balística PRS». La **tabla de tiro** (C) muestra elevación y deriva por 1 m/s cada 25 m, de 25 a 200 m; el viento del momento lo da el anemómetro, no la tabla.
7. **Viento** (opción): sin viento, suave (1,5–3 m/s, casi constante) o variable (2–4 m/s con rachas y cambios de dirección). Tres banderas lo muestran, a los lados y alternadas (±0,185 rad, a 40, 110 y 175 m), fuera de la franja de los blancos para no tapar ninguno. El tutorial lo fija con `windOverride`. **Anemómetro** opcional (V o botón lateral; `prs.settings.anemo`), centrado justo debajo de la rueda de la elevación y solo sin mirar por el visor. **Con la torreta inteligente activada no se muestra** aunque esté elegido (`body.smart-on`): el viento ya va en su tira; al apagarla vuelve. Va aparte de la tabla de tiro y del nivel, que no se abren a la vez (`closePanels`). El anemómetro muestra velocidad, de qué hora del reloj viene (12 = desde los blancos), flecha hacia donde sopla vista desde arriba y componente cruzada; se refresca cuatro veces por segundo.
8. **Inclinación del arma** (*cant*): Mayús + ← → (8°/s) o dos dedos girando (medio grado por grado), hasta ±20°. El arma apoyada (suelo, mesa o trípode) no queda a nivel: al empezar, al salir del tutorial y en cada recarga toma una inclinación al azar entre −5° y +5° (`CANT_RAND`; en la recarga, repartida a lo largo de ella, como el desvío de la puntería; no en las demostraciones del tutorial, cuyos pasos la ponen a 0). La indica el **nivel** (N o botón lateral; oculto al empezar, no se guarda): una luz verde con el arma a nivel y roja desde 0,5° de inclinación, sin cifras. Se ve también con visor. Con visor la retícula gira con el arma; sin visor, solo el modelo. En el disparo, torretas y ángulo del cañón giran con el arma y la gravedad no (ver «Balística PRS»).
9. **Torreta inteligente** (B o botón lateral; `prs.settings.smart`, apagada por defecto): solo mirando por el visor, una tira arriba, justo debajo del tablero y centrada (se mide dónde acaba el tablero), da la distancia a lo que hay bajo la cruz (rayo desde el centro de la cámara; en verde si es acero), la elevación de la tabla para esa distancia y la deriva para el viento cruzado del momento (`−deriva(d, viento)`), con los clics que faltan desde lo marcado (✓ si coincide), y el **viento** del momento (`renderSmartWind`): flecha hacia donde sopla vista desde arriba (arriba = hacia los blancos), velocidad en m/s y hora del reloj de la que viene, como el anemómetro. Se refresca diez veces por segundo.
10. **Distancias** (opción): *Fijas* (las de `TARGETS`, con cartel) o *Al azar*: `randomTargets()` pone los mismos blancos, con sus ángulos, a distancias enteras entre 25 y 200 m (de menor a mayor de izquierda a derecha, separadas al menos 8 m) y **sin carteles**; T los vuelve a colocar, y las etapas usan también seis distancias al azar. El tutorial siempre usa las fijas (`resetBase`).
11. **Temblor y respiración, sin cansancio**, según la posición (máximos en mil: respiración vertical / horizontal, vaivén y temblor; retroceso relativo):

   | Posición | Respiración | Vaivén | Temblor | Retroceso |
   |---|---|---|---|---|
   | Tendido | 1,1 / 0,3 | — | 0,5 | 1 |
   | Mesa | 0,8 / 0,24 | — | 0,4 | 0,9 |
   | Trípode | 1,8 / 0,6 | 0,35 | 1,2 | 1,6 |

   No hay cansancio ni barra de aguante. Mirando por el visor, todo el movimiento es una fracción de esos máximos (`shake = steadiness(distancia, aumentos)` en `js/prs/rifle.js`): 0 a 25 m o menos con 4 aumentos, y crece por igual con la distancia a lo que hay bajo la cruz (hasta 200 m; rayo desde el centro cada 0,15 s, `aimDist`) y con los aumentos (hasta 16), como mucho `SHAKE_MAX` = 0,15: siempre sutil (tendido, a 200 m con 16 aumentos la cruz se mueve unos 0,3 mil en total). Sin visor, la cruz está quieta. La respiración sigue un ciclo de 5,2 s (`breathCurve`): inspirar (la cruz sube y se va un poco de lado), espirar y una **pausa** de 1,7 s con la cruz donde se apunta, que es el momento de disparar. El tutorial, al enseñarla, la muestra al 60 %. El vaivén es un balanceo lento del cuerpo (senos de 0,2–0,8 rad/s).
12. **Cuenta atrás y etapa**: el tiempo se fija en el menú, en segundos enteros de **1 a 300** (campo de texto de tres cifras como mucho; lo que pase de 300, también un valor guardado antes, se ajusta a 300: `TIMER_MAX` y `clampTimer`; `prs.settings.timer`, 120 por defecto). **X** o el botón del cronómetro arranca una **etapa** (`startStage` en `js/prs/main.js`): los blancos fijos se ocultan y `randomStage()` (`js/prs/steel.js`) monta a 25, 50, 75, 100, 150 y 200 m un grupo de 1 a 3 placas blancas (1–2 mil hasta 100 m, 1,5–2,5 mil a 150 y 200 m) en posiciones laterales barajadas; cargador lleno y casillero a cero. Hay **tantos disparos como placas** (de 6 a 18, `stage.max`; con más de 10 hay que recargar, como en competición: el reglamento no deja que los disparos superen los puntos posibles); cada placa vale **un punto**, solo la primera vez («ya contada» si se repite). Termina con la última bala, al acabarse el tiempo (las balas ya disparadas cuentan) o con X (parada). Al terminar sale el resultado y el montaje se queda para tirar libre; **T** vuelve a los blancos fijos. La cuenta atrás se ve en la quinta ventanilla del tablero, **en segundos** («90 s», con la «s» pequeña), en ámbar en marcha, roja en los últimos 10 s y parpadeando a cero; pitidos cortos a 3, 2 y 1 s y uno largo al final. No corre con el menú abierto.
13. **Voz «Impacto»**: con la voz activada (la misma opción que la del tutorial), cada impacto se dice en voz alta, como lo canta el árbitro en PRS (regla 3.2.9: «Impact» es la única palabra para un acierto). No suena durante el tutorial.
14. **Tablero**: una sola fila, **sin casillero**: distancia del último disparo (verde si acertó, rojo si falló), disparos, impactos, puntos, **Crono** y cartuchos que quedan. **T** limpia las marcas, para las placas, pone el marcador a cero, para una etapa en curso y vuelve a los blancos de base (con distancias al azar, colocados de nuevo).
15. **Menú**: «1. Practicar» y «2. Ver el tutorial», opciones de posición, distancias, viento, cuenta atrás y voz, aviso con enlace a `prs-guia.html` y enlace a la pistola. Opciones en `localStorage` (`prs.settings`: `{ wind, voice, pos, anemo, timer, dist, smart }`).
16. **Tutorial** (`js/prs/steps.js`): 10 pasos (los textos del puesto y de la respiración cambian con la posición) — puesto, visor, retícula, cero y caída, tabla, torreta, corrección con la retícula, viento, respiración y disparo, KYL y tablero —, con demostraciones que aciertan o fallan solas (`rifle.demo` sin dispersión ni temblor).
17. **Guía con imágenes** (`prs-guia.html`, imágenes `docs/prs-*.jpg`): el mismo contenido que el tutorial y la tabla de controles.

| Acción | Código de `PrsApp.act()` | Escritorio | Táctil |
|---|---|---|---|
| Menú | `Escape` | Esc | botón |
| Blancos fijos y limpios, marcador a cero | `KeyT` | T | botón |
| Tabla de tiro | `KeyC` | C | botón |
| Anemómetro | `KeyV` | V | botón |
| Nivel | `KeyN` | N | botón |
| Torreta inteligente | `KeyB` | B | botón |
| Cuenta atrás y etapa: arrancar / parar | `KeyX` | X | botón |
| Menos / más aumentos | `KeyQ` / `KeyE` | Q / E, rueda | botones |
| Recargar | `KeyR` | R | botón |
| Mirar por el visor | `KeyZ` | Z, o mantener clic derecho | botón |
| Disparar (con visor) | `KeyF` | F, o clic izquierdo | botón rojo, o toque corto de un 2.º dedo |
| Torreta de elevación | `KeyW` / `KeyS` | W / S, o la rueda de arriba con el ratón libre | rueda de arriba |
| Torreta de deriva | `KeyA` / `KeyD` | A / D, o la rueda de la derecha con el ratón libre | rueda de la derecha |
| Apuntar (con o sin visor) | — | ratón o flechas | 1.er dedo |
| Inclinar el arma | — | Mayús + ← → | dos dedos girando |

### Interfaz de PRS

Referencia para rehacer la pantalla de `prs.html` tal como es: qué hay, dónde, cuándo se ve y cómo se comporta. Las medidas son píxeles CSS; los márgenes de los bordes suman `env(safe-area-inset-*)`. Estilos en `css/style.css` (comunes) y `css/prs.css` (propios, se cargan después); la lógica, en `js/prs/main.js` y `js/prs/rifle.js`. Las cifras usan coma decimal y el signo menos `−`.

**Tres tamaños de pantalla** (los usa toda la sección):
- **Escritorio**: más de 600 px de ancho y más de 520 de alto. Teclas visibles en botones y ruedas.
- **Móvil vertical**: `max-width: 600px` (y para el tutorial, `max-width: 700px` en vertical).
- **Móvil apaisado**: `max-height: 520px` en apaisado.
- Además, **táctil** (`body.touch`, por `pointer: coarse` o al primer `touchstart`) es independiente del tamaño: oculta teclas y leyenda, y muestra el botón de disparo.

**Capas** (de abajo arriba): el lienzo 3D (`#game`, a pantalla completa; sin visor dibuja encima la carabina, `vmScene`) → `#scope` (lienzo del visor a pantalla completa, z 1, opacidad 0–1 según `adsT`) → `#hud` (z 2, `pointer-events: none` salvo botones y ruedas) → `#menu` y `#tutorial` (z 20) → `#toast` (z 50).

**Estados de pantalla**:

| Estado | Qué se ve |
|---|---|
| Menú (al abrir y con Esc) | Solo el campo 3D difuminado detrás de `#menu`; `#hud` oculto |
| Práctica sin visor | Campo con la carabina sobre su apoyo, `#hud` completo; anemómetro si está elegido y la torreta inteligente apagada |
| Práctica con visor (`body.scoped`, cuando `adsT > 0,5`) | Círculo del visor con retícula, sin modelo del arma; se ocultan el anemómetro y la leyenda queda al 35 %; aparece la torreta inteligente si está activada; el botón de disparo se enciende |
| Tutorial (`body.in-tutorial`) | `#hud` y panel `#tutorial`; la botonera se ve pero no responde; de las ruedas solo se ve la que ilumina el paso |

#### Menú (`#menu`)
El marcado es el mismo en las cuatro modalidades: `.panel.menu-panel` con dos bloques, `.m-main` (título, texto, botones, aviso y enlaces) y `.m-opts` (rótulo «Opciones» y filas). Estilos en `css/style.css` («Menú de inicio»).

**Escritorio**: capa a pantalla completa con fondo radial oscuro sobre el simulador y, centrado, un panel de `min(560px, 94vw)` (máx. 92 % del alto). Los bloques no cuentan (`display: contents`) y el aviso y los enlaces se ordenan al final (`order: 2`). De arriba abajo:
1. Título «PRS .22» (34 px, espaciado 3 px) y, debajo, en ámbar y espaciado, «carabina con visor · campo exterior».
2. Texto gris: «Práctica libre sobre acero de 25 a 200 m, con caída de la bala y viento.» + «Esc abre y cierra este menú» (oculto en táctil).
3. Dos botones a todo el ancho, mitad y mitad: «1. Practicar» (ámbar; tras la primera pausa pasa a «Seguir practicando») y «2. Ver el tutorial».
4. «Opciones» (ámbar) y filas `etiqueta … botones` alineadas a la derecha, cada una con una nota gris debajo que cambia con la elección: **Posición** (Tendido · Mesa · Trípode), **Distancias** (Fijas · Al azar), **Viento** (Sin viento · Suave · Variable), **Cuenta atrás** (campo de texto de 3 cifras + «s»; de 1 a 300) y **Voz (tutorial e «Impacto»)** (Sí · No). El botón elegido lleva borde y texto ámbar. 
5. Aviso amarillo claro con triángulo: «¿Primera vez? Sigue antes el tutorial o mira la guía con imágenes».
6. Al pie, a la derecha, en ámbar: «← Pistola 25 m (galería) · IPSC →».

**Menú en móvil** (`max-width: 820px` o `max-height: 520px`; igual en pistola, IPSC y PRS): pantalla propia, no un panel sobre el simulador. Fondo opaco en degradado vertical (#1a1d21 → #0b0d0f), sin borde ni sombra, el contenido centrado en vertical con márgenes de 12–16 px más las zonas seguras, y **sin scroll** (solo queda `overflow: auto` como último recurso). Se quitan el texto de entrada y las notas grises de las opciones. Título de 24 px (subtítulo de 11 px), botones de inicio de 15 px, botones de opción de 13 px, aviso de 12 px y enlaces de 13 px.
- **Vertical**: una columna en el orden de escritorio; cada fila de opción con la etiqueta arriba y sus botones debajo; enlaces centrados. En PRS ocupa unos 420 px de alto.
- **Apaisado**: dos columnas (0,8 fr y 1,2 fr, 28 px entre ellas). A la izquierda `.m-main` (título, botones, aviso y enlaces); a la derecha `.m-opts`, con «Opciones» y cada opción en una línea, la etiqueta a la izquierda y los botones a la derecha.

#### Tablero (`#board`)
Arriba, centrado (`top: 12px`), con aspecto de marcador: caja degradada gris oscura, borde y sombra.
- **Fila de 6 ventanillas** iguales, negras (rótulo gris pequeño en mayúsculas y cifra grande de 26 px, monoespaciada): **Último** (distancia del último disparo + « m», verde si acertó, rojo si falló, «–» al empezar; mínimo 100 px, que la rejilla aplica a todas en escritorio), **Disparos**, **Impactos** (ámbar), **Puntos** (blanco), **Crono** (en segundos, «90 s» con la «s» pequeña; azul claro parado, ámbar en marcha, rojo en los últimos 10 s, rojo parpadeando seis veces al llegar a 0) y **cartuchos** (`.ammo`): rótulo «Munición» y, en blanco, **solo los cartuchos que quedan** («10», y tras cada disparo 9, 8, 7…; sin la capacidad); mientras recarga, «…» ámbar parpadeando; con el cargador vacío, en rojo. No hay otra caja de munición en pantalla.
- **Sin casillero** (en PRS no hay `#tally`, a diferencia de la pistola e IPSC): el tablero es solo esta fila.
- **Móvil vertical**: ocupa todo el ancho menos 12 px, `top: 6px`, cifras de 21 px.
- **Móvil apaisado**: compacto (cifras de 19 px, ventanillas de 52 px, sin el mínimo de 100 px para no llegar al nivel de arriba a la derecha), arrimado a la izquierda (`left: 112px`, junto a la botonera).

#### Botonera (`#touch .tbar`)
Columna de botones redondos de 46 px (40 px por debajo de 820 px de ancho), grises translúcidos con desenfoque, sobre una cápsula oscura, pegada a la izquierda (`left: 8px`) y por debajo del tablero (`top: 64px`; 98 px en móvil vertical; 50 px por debajo de 820 px). Si no cabe en alto, sigue en una segunda columna (en móvil apaisado queda en dos columnas). En escritorio cada botón lleva su tecla en una etiqueta abajo a la derecha. Orden:
1. Pausa / menú (Esc) · 2. Blancos limpios (T) · 3. Tabla de tiro (C) · 4. Anemómetro (V) · 5. Nivel (N) · 6. Torreta inteligente (B) · 7. Cuenta atrás (X) · separador · 8. Menos aumentos (Q) · 9. Más aumentos (E) · separador · 10. Recargar (R) · 11. Visor (Z).

Los botones de algo abierto o activo (tabla, anemómetro, nivel, torreta inteligente, crono en marcha, visor) se pintan en ámbar con el icono oscuro (`#touch.dope`, `.anemo`, `.level`, `.smart`, `.crono`, `.aiming`). El tutorial ilumina con un pulso ámbar los del paso (`.hl`).

#### Botón de disparo (`.tfire`, solo táctil)
Círculo rojo de 96 px (82 px en apaisado) abajo a la derecha (22 px de los bordes), con un punto de mira blanco. Apagado (35 %, gris) mientras no se mira por el visor.

#### Ruedas de las torretas (`#wheel-top` y `#wheels`)
Siempre a la vista durante la práctica, con visor y sin él, en escritorio y táctil. Son tambores de fondo gris oscuro con sombra de cilindro (negro en los extremos); la escala tiene una muesca blanca por clic de 0,1 mil (más larga en el medio mil) y una roja con su número en cada mil; el valor marcado queda en una raya ámbar fija en el centro. Encima de cada una, una etiqueta en mayúsculas con el valor en ámbar y, en escritorio, sus teclas: «ELEV 2,3 W S» y «DER 0,4 D A D».
- **Elevación**: horizontal, 150 × 46 px (124 × 38 en apaisado), centrada en horizontal. Su `top` lo pone `placeTopWheel()` cada 0,25 s y al cambiar de tamaño o de estado: 22 px por debajo de la torreta inteligente si se ve, o del tablero si no (deja sitio a la etiqueta). Si así su borde inferior pasara de la mitad de la pantalla menos 12 px (móvil apaisado con la torreta inteligente), va a la derecha de la tira de la torreta inteligente, a su altura. Las ruedas no se mueven por el anemómetro ni el nivel: son estos los que se apartan (ver «Paneles de arriba a la derecha»). Arrastrar a la derecha sube el impacto.
- **Deriva**: vertical, 46 × 150 px (38 × 118 en apaisado), **arriba a la derecha** (`right: 18px`, 14 en apaisado), con el mismo `top` que la de la elevación (lo pone `placeTopWheel()`); si así pisara la tira de la torreta inteligente, baja 22 px por debajo de ella. En el tutorial en apaisado, cuyo panel va arriba a la derecha, pasa a la izquierda del panel (`right: min(280px, 31vw) + 22px`). Arrastrar hacia arriba lleva el impacto a la derecha. Etiqueta alineada a su borde derecho.
- Cada 9 px de arrastre es un clic; la escala sigue al dedo y al soltar se ajusta al clic. Mientras se arrastra, contorno ámbar. En el tutorial no responden.

#### Anemómetro y paneles (tabla de tiro y nivel no se abren a la vez: `closePanels`; el anemómetro va aparte)
Ninguno desplaza a las ruedas ni a la torreta inteligente. El anemómetro lo coloca `placeTopWheel()`. El nivel, si al abrirlo (y cada 0,25 s) se cruza con la tira de la torreta inteligente o con una rueda (contando su etiqueta, 22 px por encima), baja hasta 6 px por debajo, sin moverse de lado.
- **Anemómetro** (`#anemo`, V; recuerda si estaba abierto), compacto, unos 118 × 52 px, **centrado justo debajo de la rueda de la elevación** (8 px por debajo; `placeTopWheel()` le pone `top` y `left`, con `translateX(-50%)`), en todos los tamaños. Una sola ventanilla negra con borde gris, sin rótulo: a la izquierda una esfera de 34 px con marca verde arriba (los blancos) y flecha ámbar hacia donde sopla; a la derecha, en tres líneas, la velocidad (16 px ámbar) + «m/s», «viene de las N» (o «en calma») y «Cruz. 1,7 →» (gris, 9,5 px, la cifra en ámbar). **Solo sin visor y con la torreta inteligente apagada** (`.smart-on #anemo`); su botón sigue marcando la elección.
- **Nivel** (`#level`, N; cerrado al empezar): arriba a la derecha, a 20 px de la derecha y 12 de arriba; en móvil vertical, a 8 px y `top: 98px` (bajo el tablero); en apaisado, a 8 px y `top: 6px`. Pastilla negra redondeada con una luz de 12 px y el rótulo «NIVEL»: luz **verde** con el arma a nivel y **roja** (`#level.off`) desde 0,5° de inclinación; sin cifras. **Se ve también con visor.** Si lo tapan la torreta inteligente, una rueda (con su etiqueta) o la pastilla de aumentos, `placeTopWheel()` lo baja justo por debajo, sin moverlo de lado.
- **Tabla de tiro** (`#dope`, C; cerrada al empezar): panel oscuro de 240 px a 76 px de la derecha (a la izquierda de la rueda de la deriva, para no taparla) y `top: 118px`, por encima del resto (z 3). Título ámbar «Tabla de tiro · cero a 50 m», tabla de tres columnas (m · Elev. (mil) · Viento 1 m/s) para 25, 50, 75, 100, 125, 150, 175 y 200 m, y una nota. En móvil vertical, centrada abajo (`bottom: 150px`, `min(300px, 92vw)`); en apaisado, `top: 54px` con scroll.

#### Torreta inteligente (`#smart`, B; recuerda si estaba activada)
**Solo con visor y activada.** Tira centrada justo debajo del tablero (`top` = borde inferior del tablero + 6 px, lo mide `renderSmart`), fondo negro translúcido, con cuatro ventanillas en fila (rótulo gris pequeño, cifra ámbar de 18 px; 15 px en móvil vertical, más estrechas):
1. **Distancia** a lo que hay bajo la cruz («227 m», verde si es acero; «—» si no hay nada).
2. **Elevación** de la tabla para esa distancia y, debajo, en naranja, lo que falta: «↑ 104 clics» / «↓ 3 clics», o «✓ marcada» en verde.
3. **Deriva** para el viento del momento («1,0 D») y lo que falta: «→ 10 clics» / «← 2 clics» / «✓ marcada».
4. **Viento**: flecha que gira hacia donde sopla y velocidad en azul claro («↗ 1,8 m/s»), y debajo, en gris, «de las N» (o «en calma»).
Se refresca 10 veces por segundo.

#### Visor (`#scope`)
Negro fuera de un círculo centrado de radio 0,46 × el lado corto (0,58 si el lado corto mide menos de 600 px), con viñeteado en el borde. Retícula negra: cruz fina hasta ±10 mil y postes gruesos más allá; marcas cada 0,5 mil (solo las enteras a pocos aumentos) y números cada 2 mil a la derecha y abajo; árbol de puntos cada mil bajo la cruz (8 filas, hasta 4 puntos a cada lado); punto rojo en el centro. Aparece con un fundido al acercar el ojo y gira con la inclinación del arma.

#### Leyenda de teclas (`#keys`, solo escritorio de más de 1100 px y sin táctil)
Abajo y centrada (18 px del fondo), cápsula negra translúcida, en una o dos líneas centradas (ancho máximo: el de la pantalla menos 500 px, para no pisar la botonera). Entradas, cada una con sus teclas como `kbd`: Clic izq. F Disparar · Clic der. Z Visor · Ratón ← ↑ ↓ → Apuntar · Mayús ← → Inclinar · N Nivel · B Torreta int. · Rueda Q E Aumentos · W S Elevación · A D Deriva · X Crono. Con visor, al 35 %.

#### Avisos
- **Resultado del disparo** (`#hitpop`): centrado, 40 px por debajo del centro de la pantalla, 22 px negrita; «Impacto · 100 m» en verde (con «· ya contada» si la placa ya puntuó en la etapa) o «Fallo · 100 m» en rojo. Aparece grande y sube desvaneciéndose en 0,9 s.
- **Mensajes** (`#toast`): rótulo negro centrado a 150 px de arriba (108 en móvil vertical), 0,25 s de fundido: «Vacío — R para recargar», «Blancos fijos y limpios: marcador a cero», «Etapa: 12 placas, 12 disparos, 120 s. Cada placa vale un punto.», «Etapa terminada: …», «¡Tiempo! …», «Etapa parada: …», «Ya has hecho los N disparos de la etapa».

#### Tutorial (`#tutorial`)
Panel oscuro con cabecera ámbar («TUTORIAL · PASO 3 DE 10», en mayúsculas por CSS; casilla «Voz» y botón «Salir»), título, texto (alto mínimo de 13,5 líneas en escritorio) y «← Anterior» / «Siguiente →» (ámbar) en los extremos.
- **Escritorio**: a la izquierda, junto a la botonera (`left: 96px`), centrado en vertical, `min(400px, 94vw)` de ancho.
- **Móvil vertical**: abajo a todo el ancho (94vw), como mucho el 31 % inferior, texto con scroll; se oculta, salvo que el paso lo ilumine, el botón de disparo (que sube por encima del panel).
- **Móvil apaisado**: arriba a la derecha (`top: 50px`), `min(280px, 31vw)`, con scroll.

### Balística PRS
- Munición `AMMO`: 40 gr de velocidad estándar, v₀ = 330 m/s, BC G1 = 0,13; altura del visor 4 cm; **cero a 50 m**.
- Punto-masa con la tabla de arrastre G1: `a = ρ·v²·Cd_G1(Mach)·π / (8·BC·703,07)`, ρ = 1,225, paso de integración pequeño al cargar. Se guarda una tabla cada metro hasta 300 m con caída (mil), deriva por 1 m/s de viento cruzado (método de Didion: `viento · (tof − d/v₀)`) y tiempo de vuelo.
- Valores (caída en mil): 25 m −0,4 · 50 m 0 · 75 m 1,1 · 100 m 2,3 · 150 m 5,2 · 200 m 8,5. Velocidad a 100 m ≈ 278 m/s; deriva a 100 m ≈ 0,3 mil por m/s.
- **Disparo**: la trayectoria se recorre en tramos de 2 m. La caída se separa en `caída = gravedad − cañón`, con `cañón(x) = ángulo de cero − altura del visor / x` (`boreMil` y `gravityMil`). Punto a distancia x = origen + x·adelante + arribaV·x·(arriba₀ + cañón(x)/1000) + derechaV·x·derecha₀ − arribaN·x·gravedad(x)/1000 + derechaN·x·deriva(x, viento)/1000, donde los ejes N están a nivel, los V son los del visor girados con la inclinación del arma, y arriba₀ y derecha₀ incluyen torretas y dispersión. Sin inclinación queda arriba₀ − caída(x). Con 5° de inclinación y la elevación de 200 m marcada, el impacto se va 1 mil hacia el lado inclinado (0,26 mil si se corrige con la retícula). Se lanza un rayo por cada tramo contra acero, carteles y suelo; así el *holdover* (cruz alta y bala que cae) da en el blanco correcto. El impacto se aplica pasado el tiempo de vuelo.

## Modalidad fuego central (`fuego-central.html`)

Competición simulada de **pistola de fuego central ISSF a 25 m** con una pistola del **9 mm**, en la galería de la pistola. Es la única modalidad que es una competición completa, no práctica libre. Código en `js/fuego/main.js` (`FuegoApp` y `FuegoShooter`) y `js/fuego/steps.js` (tutorial); estilos en `css/fuego.css` (`body.fuego`).

1. **Galería, tirador y técnica de la pistola**: `buildRange`, ojos a 1,65 m, diana a **25 m fija** (centro a 1,60 m), encare, desalineación de miras, respiración y cansancio de `Shooter` (`js/shooter.js`), que recibe el arma como parámetro. `FuegoShooter` la extiende: dispara solo con la serie en marcha (`canFire` + `app.canShoot()`; si no, aviso «Aún no: espera la orden de fuego»), no recarga durante la serie y `resetTarget` limpia las dos dianas.
2. **Arma** (`PISTOL_9` en `js/weapon.js`): «9 mm Luger», cargador de 5, intervalo mínimo 0,2 s, `recoil 0,014`, `recover 0,8`, dispersión 0,4 mrad, recarga 2 s, agujero de 4,5 mm, `jump 1,6` (multiplica la desalineación de miras que deja cada disparo; `Shooter.fire` usa `w.jump ?? 1`). Mismas miras y `slideLen` que la del .22, para que la desalineación pese igual; corredera más oscura.
3. **Dianas** (`js/target.js`, `createTarget(obj, spec)`): `CARD` (precisión: anillos 1–10 de 2,5 cm, negro hasta el 7) y `RAPID` (tiro rápido, ISSF 6.3.4.4: anillos 5–10, el 10 de 5 cm de radio y 4 cm más por anillo hasta el 5, de 25 cm; todo negro con líneas blancas, números del 5 al 9 solo arriba y abajo, sin número en el 10, y dos líneas blancas de puntería de 125 × 5 mm a los lados del centro). Las dos en el mismo sitio; se ve y recibe los disparos solo la de la fase (`setCard`). Puntuación como en la pistola (`ringAt` con el `spec` de la tarjeta; 0 en la cartulina, «fuera» si no la toca).
4. **Competición** (`newMatch`): lista de series de 5 disparos (`m.plan`): por cada fase, precisión y luego tiro rápido, una serie de **ensayo** opcional (no cuenta) y 6, 3 o 2 series según la opción (completa, media o corta). Estados `m.state`: `wait` → X → `load` («Carguen», `LOAD_TIME` = 3 s: baja el arma, diana limpia y cargador lleno con la animación de recarga) → `fire` → fin de serie → `wait` (o `done` y resultado). El reloj no corre con el menú abierto ni en el tutorial.
   - Al cargar, la diana se pone de canto. Al acabar `load` se da «Atención» (estado `fire`, `m.t` cuenta desde ahí) en las dos fases.
   - **Precisión** (ISSF 8.7.6.4): la diana gira de frente a los `AWAY` = 7 s (pitido largo) y se queda `PREC_TIME` = 240 s; acaba 0,6 s después del quinto disparo o al acabarse el tiempo (pitidos a 3, 2 y 1 s). Centrado a pie de negro o a centro (opción).
   - **Tiro rápido**: «Atención»; la diana empieza de canto y gira de frente (`setFace`, giro de `TURN` = 0,3 s sobre su eje vertical) en `AWAY + k·(FACE + AWAY)` durante `FACE` = 3 s, con `AWAY` = 7 s, para k = 0…4; acaba 1 s después de la quinta. Se apunta siempre **a centro** (`holdOffset` 0). De canto, la tarjeta no recibe disparos (el rayo no la corta). **Un disparo por aparición** (8.8.2.1): `rec.exp[k]` guarda el índice del disparo de la aparición k; un segundo disparo en ella deja en esa casilla el impacto más bajo de los dos y suma 2 a `rec.penalty` («Disparo de más: −2»). **Posición de preparado** (`exposureStart`, 8.7.4): si al girar el blanco el arma está encarada (`isAiming()` o `adsT > 0,3`), en una serie de ensayo solo hay aviso; en una de competición, una vez por serie (`rec.violation`), cuenta `m.rv`: 1.ª, aviso y la serie se repite (`endSeries` guarda en `m.redo` sus disparos y su penalización, y la repetición anota los cinco impactos más bajos de las dos, `rec.repeated`); 2.ª, lo mismo y −2; 3.ª, `disqualify`: fin de la competición, resultado «DSQ» que no cuenta para la mejor marca. V no funciona durante una serie de tiro rápido.
   - Los disparos que no salen cuentan 0 (se rellenan con `null`, «✕»). Suma de serie = Σ − penalización, nunca menos de 0. Total = series de las dos fases sin los ensayos (máximo 50 por serie).
5. **Órdenes** (`command`): rótulo grande centrado (`#call`, 46 px, se desvanece en 1,6 s) y, con la voz activada, dicho en voz alta (síntesis `es-ES`): «Carguen», «Atención», «Alto» (este con un aviso con la suma de la serie, o con la repetición o la descalificación).
6. **Tablero** (`refresh`): cinco ventanillas — **fase y serie** (rótulo «Precisión» / «Tiro rápido», cifra «2/6» o «Ensayo»), **tiempo** (`renderClock`: en `load` «Carguen» y segundos, ámbar; en precisión, «De canto» y los segundos hasta que gira, y después los segundos que quedan, ámbar y rojo en los últimos 30; en tiro rápido «De frente» en verde o «De canto» en gris con los segundos que faltan; «–» en espera), **Último**, **Serie** (puntos de la serie en curso o la última) y **Total**. Debajo, `#f-note`: qué toca hacer («Precisión, serie 2 de 6: pulsa X para «Carguen».», «De frente: 5 disparos en 240 s, 3 de 5.», «Arma bajada hasta que el blanco gire…»). Debajo, el casillero (`#tally`) con la serie en curso y la anterior (en móvil vertical, solo la en curso): rótulo `P1`…`P6`, `R1`…`R6`, `PE` / `RE` (ensayo, más apagado), cinco casillas y la suma (con «−2» en rojo si hubo penalización). Abajo a la derecha, `#weaponbox` como en la pistola (calibre, cartuchos y barra de aguante).
7. **Resultado** (`showResult`, `#result`, a la derecha bajo el tablero; en móvil vertical, sobre el botón de disparo): series de cada fase y su suma, total «de 600» (o el máximo de la opción), dieces, **mejor marca** por duración (`localStorage` `fuego.best`, «¡nueva!» si se supera), las penalizaciones si las hubo y, si hubo descalificación, el motivo en rojo y «DSQ» en el total. X empieza otra competición.
8. **Menú**: «1. Competir» (tras la primera pausa, «Seguir compitiendo») y «2. Ver el tutorial»; opciones: **Competición** (Completa · Media · Corta), **Series de ensayo** (Sí · No) — cambiar cualquiera de las dos empieza una competición nueva —, **Centrado en precisión** (A pie de negro · A centro) y **Voz (órdenes y tutorial)**. Aviso con enlace al tutorial y a `reglamento-fuego.html`. `localStorage` `fuego.settings`: `{ mode, sighters, hold, voice }`.
9. **Tutorial** (`js/fuego/steps.js`, 6 pasos): la competición, la pistola del 9 mm (miras que se alinean solas), fase de precisión (dispara un 10), fase de tiro rápido (ciclo de 6 s: el blanco gira, el arma sube y dispara en cada aparición), posición de preparado y órdenes, diana y resultado (vista de cerca). Al salir, la diana vuelve a la de la competición (`syncCard`).
10. **Botonera**: Menú (Esc) · Competición nueva (T; a media competición pide una segunda pulsación en 2,5 s) · Ver la diana (V) · separador · «Carguen» (X; ámbar con la serie cargando o en marcha, `#touch.series`) · Recargar (R) · Encarar (Z); y en táctil el botón rojo de disparo. Gestos táctiles como en la pistola.

| Acción | Código de `FuegoApp.act()` | Escritorio | Táctil |
|---|---|---|---|
| Menú | `Escape` | Esc | botón |
| Competición nueva | `KeyT` | T (dos veces a media competición) | botón |
| Ver la diana de cerca | `KeyV` | V | botón |
| «Carguen»: empezar la serie / otra competición al terminar | `KeyX` | X | botón |
| Recargar (fuera de las series) | `KeyR` | R | botón |
| Encarar | `KeyZ` | Z, o mantener clic derecho | botón |
| Disparar (encarado y con la serie en marcha) | `KeyF` | F, o clic izquierdo | botón rojo, o toque de un 3.er dedo |
| Apuntar / alinear miras | — | ratón o flechas / W A S D | 1.er dedo / 2.º dedo |

## Reglamentos (`reglamento-*.html`)

Un reglamento básico **por disciplina, en páginas separadas** para no mezclar normas: `reglamento-pistola.html`, `reglamento-fuego.html`, `reglamento-ipsc.html` y `reglamento-prs.html`. Páginas estáticas (estilos de las guías, sin JavaScript), con la misma estructura:
1. Cabecera «REGLAMENTO» con el nombre de la disciplina y la **fuente**: reglamento oficial y edición (ISSF Reglas de Pistola 2025 y Reglas Técnicas Generales; IPSC Handgun, enero de 2024; PRS Rimfire 2026).
2. **Lo esencial** (`#esencial`): recuadro con lo que el tirador tiene que saber.
3. **Seguridad** (`#seguridad`), **Motivos de descalificación** (`#descalificacion`, viñetas rojas), **Indumentaria y protección** (`#indumentaria`), **Arma y munición** (`#arma`) y **La prueba / El ejercicio y la puntuación** (`#prueba`).
4. **En el simulador** (`#simulador`): lo que la aplicación aplica y lo que simplifica; pie con el enlace a su modalidad y a su guía con imágenes (fuego central no tiene guía).

Cada norma lleva entre paréntesis el número de la regla oficial (`.ref`), comprobado en el texto del reglamento: no añadir normas sin su número ni de memoria. Se generan a mano (no hay plantilla en el repo); las cuatro comparten los estilos.

Ninguna página nombra ni enlaza las normas de otra disciplina. Las enlazan el aviso del menú de su modalidad y el pie de su guía. Si cambia una regla en el simulador, actualizar el párrafo «En el simulador» de su reglamento.

## Modalidad IPSC (`ipsc.html`)

Tiro dinámico con puntuación IPSC en la galería de la pistola (`buildRange`, misma luz). El puesto está en el origen, ojos a 1,65 m (`EYE` en `js/ipsc/shooter.js`). Con **WASD** el tirador anda por toda la galería (`shooter.pos`, 1,6 m/s, la mitad encarado), hacia donde mira, sin pasar a menos de 1 m de la línea de blancos ni atravesar las paredes; X, T y el tutorial lo devuelven al puesto (`toBox`). La puntería se mueve encarado o no, dentro de ±90° en horizontal (regla de los 180°) y ±0,4 rad en vertical, y solo se dispara encarado.

1. **Blancos** (`buildIpscArray` en `js/ipsc/targets.js`), todos a la vez y a la distancia elegida (5, 10, 15, 20 o 25 m; cambiarla pone blancos nuevos). De izquierda a derecha (`X`):
   - **Tarjeta 1** IPSC.
   - **Tarjeta 2** con un **no-shoot** blanco delante que tapa su mitad de abajo: diagrama 31 del *IPSC Target Array Handbook* (2019, https://www.ipsc.org/wp-content/uploads/2019/10/Target-Arrays-2019.pdf).
   - **Batería** vertical T-NS-T, diagrama 38: tarjeta arriba (detrás), no-shoot delante de ella y tarjeta abajo delante del no-shoot; cada cartón tapa unos 0,24 m del siguiente.
   - **Placa** metálica amarilla de 20 cm de diámetro sobre poste.
   - **Popper** amarillo.
   - **Bidón azul** y, detrás, la **tarjeta móvil** (`MOVER`) sobre un mástil con el eje a ras de suelo. En reposo está tumbada hacia atrás en el suelo y el bidón (0,88 m, 0,55 m más cerca) la tapa. El popper, al caer, la suelta: se levanta en 0,6 s, con la tarjeta entera **por encima del bidón** (borde inferior a 0,95 m), oscila de lado a lado **sin parar**, entre +50° y −50° (`amp·sin ωt`, ω = 1,8 rad/s), hasta que se reinician los blancos (T, X, distancia o tutorial). Su base se coloca en x según la distancia (`X.drum·d/(d − DRUM.front)`) y el conjunto gira para mirar al puesto, de modo que se tumba a lo largo de la línea de mira y queda oculto a cualquier distancia.
   Tarjetas con la geometría de la tienda (45 × 57 cm, zonas A, C y D, borde troquelado de 5 mm); los metales caen girando hacia atrás.
2. **Puntuación** (factor menor):

   | Impacto | Puntos |
   |---|---|
   | A | 5 |
   | C | 3 |
   | D | 1 |
   | Metal abatido | 5 |
   | Miss | −10 |
   | No-shoot | −10 |

   - **Zonas**: el agujero (radio 2,8 mm) que toca una línea vale la zona mejor.
   - **Área impenetrable**: la bala se queda en el primer cartón que toca, salvo que rompa el borde troquelado o caiga entera en él. El bidón, las estacas, los postes y las bases son duros: paran la bala sin puntuar.
   - **Miss, solo al terminar** el ejercicio: uno por cada impacto que le falte a una tarjeta para llegar a dos (cuentan los dos mejores) y uno por cada metal en pie. Un disparo que no toca nada que puntúe no es un Miss por sí mismo (código `O`: «Mike» en el aviso de pantalla y «·» en el casillero).
   - **No-shoot**: como mucho dos impactos penalizados por no-shoot.
   - **Móvil**: como no desaparece (una vez suelto se ve hasta el final), es una tarjeta más: dos impactos o Miss. `scoreArray` admite blancos que desaparecen (`disappearing`, sin Miss), pero ahora ninguno lo es.
   - **Puntos**: nunca menos de cero (`scoreArray`).
3. **Armas** (`WEAPONS` en `js/ipsc/weapons.js`), pistola del **9 mm** y mini rifle del **.22 LR**, los dos de factor menor. En pantalla, solo el nombre, el calibre y las miras. **C** pasa de uno a otro: pistola con miras abiertas, con punto rojo, mini rifle con miras abiertas, con punto rojo (`cycleLoadout`).
   - **Pistola**: 9 mm, cargador de 15 (división Production / Production Optics), corredera de 21 cm, intervalo mínimo 0,12 s, recarga 2 s, más retroceso que el rifle y agujero de 9 mm.
   - **Mini rifle**: cargador de 25 (el máximo para mini rifle), intervalo mínimo 0,09 s, recarga 2,3 s, menos retroceso.
   - **Miras**:
     - *Miras abiertas*: alza en U y guion en la pistola; diópter y poste con orejas en el rifle.
     - *Punto rojo*: ventana abierta en la pistola; tubo en el rifle.
   - **Magnificador** ×3: con punto rojo, con `M`. Multiplica el zoom, oculta el arma y pone una viñeta (`#magnifier`).
4. **Miras abiertas**: al encarar (`upMis`) y tras cada disparo (`kickMis`) las miras se desalinean y vuelven solas con `exp(−dt/settle)` (0,26 s pistola, 0,14 s rifle). El disparo se desvía `sightAdj · 4,5` (`LEVER`), así que tirar deprisa abre el tiro. Medido a 25 m con pistola, el segundo disparo de una pareja se abre unos 11 cm a 0,09 s y 1,5 cm a 0,6 s (solo por las miras; aparte va el desplazamiento del cañón). Con **punto rojo** el disparo va al centro de la pantalla (`#dot`). En los dos casos hay dispersión y un vaivén suave (sin cansancio).
   **Desplazamiento del cañón** (todas las armas, `drift`): tras cada disparo, además del salto que se recupera, la puntería queda desplazada en una dirección al azar a más de 90° de la anterior: 7–10 mrad con la pistola y 4–6 con el mini rifle, ×1,5 si el disparo sigue a menos de 0,6 s del anterior y ×1,2 a menos de 1,2 s (a 10 m, de 7 a 15 cm: sale de la A). Obliga a volver a llevar las miras a la A en cada disparo. No actúa en las demostraciones del tutorial (`demo`).
5. **Tablero**:
   - Arriba: arma y distancia, disparos, último, puntos, tiempo y **HF** (puntos / tiempo, con 4 decimales; en marcha, con los puntos del momento). Los puntos se cuentan en vivo, sin los Miss.
   - Debajo, la fila `#counts`: A, C, D, M y NS. M se llena al terminar la serie, con los Miss del resultado.
   - El casillero: filas de 10, con la zona y, con el temporizador, el tiempo de cada disparo (*split*).
   - **T** pone blancos nuevos, deja el casillero a cero y para el temporizador.
6. **Temporizador** (X):
   - **Montaje al azar** (`randomize` en `js/ipsc/targets.js`): cada elemento es un grupo (`units`: t1, t2, bat, plate, popper, drum) que se coloca entero. Al arrancar, los seis se reparten por la galería (|x| ≤ 6,8 m, z de −3 a −27 m, hasta ±54° del frente), cada uno mirando a la marca de salida: metales a 8 m o más de ella, tarjetas (y el bidón) a 5 m o más, separados al menos 2,2 m (3 m del bidón, por el móvil) y 5° vistos desde la salida para no taparse. La base del móvil va 0,55 m detrás del bidón en la línea de mira (`putDrum`), así que sigue oculto en reposo. El tablero pone «Al azar» en vez de la distancia; el montaje se queda al terminar y T, la distancia o el tutorial vuelven al fijo (`place`). Andando, no se pasa a menos de 1 m del elemento más cercano (`layout.front`).
   - **Salida**: pone blancos nuevos y, tras una espera al azar de 1,5–3,5 s, da el pitido.
   - **Sin cantar impactos** (`blind()`): en espera y en marcha no se dice dónde da cada disparo: el aviso solo da el tiempo, «Último» y el casillero muestran «?» (con el tiempo de cada disparo) y las cuentas A/C/D/NS «–». Sí se ven los puntos y el HF del tablero. Al terminar se muestra todo.
   - **Final**: termina con X, o solo 2 s después de completar los blancos (dos impactos en cada tarjeta, también el móvil, y metales abatidos). El tiempo es el del último disparo. No corre con el menú abierto.
   - **Resultado** (`#result`): cada blanco con sus impactos y puntos, los totales A/C/D/M/NS, los puntos, el tiempo y el **Hit Factor** (puntos / tiempo, con 4 decimales). En escritorio va bajo el tablero, a la derecha; en móvil vertical, encima del botón de disparo; en apaisado, bajo el tablero.
7. **Menú**: «1. Practicar» y «2. Ver el tutorial»; opciones de arma, miras, distancia y voz; aviso con enlace a `ipsc-guia.html`; enlaces a las otras modalidades. Las opciones se guardan en `localStorage` (`ipsc.settings`: `{ weapon, sight, distance, voice }`).
8. **Tutorial** (`js/ipsc/steps.js`): 8 pasos con demostraciones que disparan solas:
   1. galería y blancos
   2. encarar y apuntar
   3. zonas de la tarjeta
   4. velocidad y precisión (pareja rápida y pausada, con dispersión real)
   5. no-shoot
   6. batería
   7. metales y móvil (sigue al móvil y le dispara cerca de los extremos de la oscilación)
   8. temporizador y Hit Factor

   Las demostraciones esperan 0,35 s a que la puntería se asiente antes de disparar.
9. **Guía con imágenes** (`ipsc-guia.html`, imágenes `docs/ipsc-*.jpg`): el mismo contenido que el tutorial y la tabla de controles.

| Acción | Código de `IpscApp.act()` | Escritorio | Táctil |
|---|---|---|---|
| Menú | `Escape` | Esc | botón |
| Blancos nuevos, casillero a cero | `KeyT` | T | botón |
| Temporizador: blancos al azar y arrancar / terminar | `KeyX` | X | botón |
| Acercar / alejar los blancos | `KeyQ` / `KeyE` | Q / E, rueda | botones |
| Cambiar de arma | `KeyC` | C | botón |
| Magnificador (punto rojo) | `KeyM` | M | botón |
| Recargar | `KeyR` | R | botón |
| Encarar | `KeyZ` | Z, o mantener clic derecho | botón |
| Disparar (encarado) | `KeyF` | F, o clic izquierdo | botón rojo, o toque corto de un 2.º dedo |
| Apuntar | — | ratón o flechas | 1.er dedo |
| Andar por la galería | — | W A S D | — |

## Estructura

```
index.html        pistola: HUD (tablero, botonera, leyenda), menú y panel del tutorial
fuego-central.html fuego central: HUD (tablero de competición, orden en curso, casillero por series, órdenes, resultado), menú y tutorial
reglamento-*.html reglamento básico de cada disciplina por separado: pistola, fuego, ipsc, prs (estáticos, estilos de las guías)
ipsc.html         IPSC: HUD (tablero con tiempo, fila de A/C/D/M/NS, casillero con tiempos, punto rojo, magnificador, resultado), menú y tutorial
prs.html          PRS: HUD (tablero con crono, torretas, tabla de tiro, anemómetro, nivel, torreta inteligente, ruedas de las torretas), menú, tutorial y canvas del visor
manifest.webmanifest  aplicación instalable: nombre, iconos, pantalla completa
sw.js             service worker: precarga la aplicación y la sirve sin conexión
icons/            icon.svg y sus PNG de 192 y 512 px
img/              logotipos de la pared del fondo
tutorial.html     guía estática de la pistola con texto e imágenes (sin JavaScript, estilos propios)
prs-guia.html     guía estática de PRS (mismos estilos que tutorial.html)
ipsc-guia.html    guía estática de IPSC (mismos estilos)
css/style.css     estilos comunes; las clases de estado están descritas en su cabecera
css/fuego.css     estilos propios de fuego central (body.fuego): tablero, nota, casillero de 5, órdenes, resultado
css/ipsc.css      estilos propios de IPSC (body.ipsc): tablero, casillero con tiempos, punto rojo, magnificador, resultado
css/prs.css       estilos propios de PRS (body.prs): visor, torretas, paneles (tabla, anemómetro, nivel), torreta inteligente, crono, ruedas de las torretas
js/common.js      utilidades compartidas: $, load/save, createRenderer, envMapFor, toast, makeSpriteTex, registerSW
js/tutorial-engine.js  TutorialEngine: pasos, voz, Anterior/Siguiente, resaltado; cada modalidad define prepare/pose/reset
js/main.js        App: render, opciones, entrada (ratón, teclado, táctil), tablero y casillero
js/shooter.js     Shooter: puntería, miras, disparo, retroceso, cansancio, recarga, arma en pantalla
js/tutorial.js    pasos del tutorial de pistola y sus posturas de demostración
js/weapon.js      datos de las pistolas (PISTOL .22 y PISTOL_9 de fuego central) y su modelo 3D procedural
js/target.js      dianas de precisión (CARD) y de tiro rápido (RAPID): textura, puntuación por anillos, agujeros
js/range.js       galería: suelo, paredes, techo, luces, puesto de tiro, logotipos del fondo
js/audio.js       sonido sintetizado con WebAudio (disparo, clic en vacío, recarga, acero, torreta, cerrojo, pitidos de la cuenta atrás)
js/prs/main.js    PrsApp: render, opciones, viento, entrada (con ruedas de torretas e inclinación táctil), tablero, tabla de tiro, anemómetro, nivel, torreta inteligente, cuenta atrás y etapas, voz «Impacto»
js/prs/rifle.js   Rifle: posiciones de tiro, visor, retícula, torretas, inclinación, disparo con balística, cerrojo, respiración y temblor según distancia y aumentos
js/prs/ballistics.js  tabla balística del .22 LR (caída, deriva, tiempo de vuelo; caída separada en cañón y gravedad)
js/prs/field.js   campo exterior, esterilla y mesa de tiro, carteles de distancia y banderas de viento
js/prs/steel.js   gongs y placas KYL: montaje de base (fijo o al azar) y de etapa, impacto, balanceo y marcas
js/prs/model.js   datos de la carabina (RIFLE) y su modelo 3D con visor, bípode y trípode
js/prs/steps.js   pasos del tutorial de PRS y sus demostraciones
js/fuego/main.js  FuegoApp y FuegoShooter: render, competición (series, fases, giro del blanco, posición de preparado), órdenes, tablero, resultado, entrada
js/fuego/steps.js pasos del tutorial de fuego central y sus demostraciones
js/ipsc/main.js   IpscApp: render, opciones, entrada, tablero, casillero, temporizador y resultado con Hit Factor
js/ipsc/shooter.js  IpscShooter: puntería, miras abiertas o punto rojo, magnificador, disparo (cartón impenetrable), retroceso, recarga
js/ipsc/targets.js  tarjetas IPSC, no-shoots, batería, placa, popper, bidón y móvil; zonas y puntuación IPSC
js/ipsc/weapons.js  pistola y mini rifle (datos y modelos con miras abiertas o punto rojo)
js/ipsc/steps.js  pasos del tutorial de IPSC y sus demostraciones
docs/             capturas de pantalla del README y de las guías (guia-*.jpg, prs-*.jpg, ipsc-*.jpg)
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
- Escritorio: captura de puntero (*pointer lock*) al hacer clic; Esc la libera y eso abre el menú. Tras un Esc el navegador puede negarse a recapturar el ratón enseguida; basta otro clic (no hay aviso en pantalla).
- Flechas: mueven la puntería a 3 mrad/s al pulsar y aceleran (cuadráticamente) hasta 80 mrad/s si se mantienen 1,2 s. Un toque corto mueve unos 0,25 mrad (6 mm a 25 m), para poder afinar dentro del 10.
- Táctil: se activa con `matchMedia('(pointer: coarse)')` o al primer `touchstart` (`body.touch`). Sensibilidad del primer dedo: 0,12 × la del ratón. Toque de disparo: menos de 350 ms y menos de 14 px de recorrido.

### Sin conexión (`sw.js`)
- Al instalarse precarga la lista `ASSETS` en la caché (`CACHE`, ahora `precision-v11`).
- Cada petición GET del mismo origen va **primero a la red**, con `cache: 'no-cache'` para que el navegador revalide con el servidor en vez de usar su copia HTTP (así, con conexión, siempre se sirve lo último, también con `python3 -m http.server`), y actualiza la caché; si la red falla, responde desde la caché.
- **Al añadir, quitar o renombrar un archivo que use la aplicación o la guía, actualizar `ASSETS`** y subir el nombre de `CACHE`. Las imágenes de `docs/` que solo usa el README no van en la lista.
- El service worker solo se registra en HTTPS o en `localhost`. Los PNG del icono se generan a partir de `icons/icon.svg`.

## Convenciones

- Español en interfaz, comentarios y mensajes de commit.
- JavaScript sin dependencias nuevas ni paso de compilación; nada de frameworks.
- Los valores de ajuste (desalineación, cansancio, sensibilidades) son estimaciones afinadas a mano: si se cambian, medir el efecto en la puntuación a 1, 10 y 25 m.
- Al cambiar controles o HUD, actualizar a la vez el tutorial (`STEPS` en `js/tutorial.js`, `js/prs/steps.js`, `js/ipsc/steps.js` o `js/fuego/steps.js`), la guía (`tutorial.html`, `prs-guia.html` o `ipsc-guia.html`; fuego central no tiene guía con imágenes, sus normas están en `reglamento-fuego.html`), el `README.md` y sus capturas de `docs/`. Al cambiar una regla, también el reglamento de esa disciplina (`reglamento-*.html`).
- Fuera de alcance, no añadir: más modalidades que las cuatro actuales ni más armas que las suyas, otros blancos que las dianas de 25 m (precisión y tiro rápido), el acero de PRS y los blancos de IPSC. Series cronometradas, etapas y Hit Factor solo donde los pidió el usuario: la cuenta atrás de PRS, que monta una etapa al azar con un disparo por placa, el temporizador con Hit Factor de IPSC y la competición de fuego central.
