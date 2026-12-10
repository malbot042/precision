# AGENTS.md — Galería de precisión

Guía para agentes de código (y personas) que trabajen en este repositorio. Recoge qué debe hacer la aplicación, cómo está construida y los datos necesarios para rehacerla desde cero.

## Qué es

Simulador web de tiro del .22 LR con tres modalidades de práctica libre (PRS tiene una cuenta atrás opcional e IPSC un temporizador de tiro). Interfaz y comentarios en **español**.

- **Pistola 25 m** (`index.html`): pistola de precisión en una galería cerrada, contra la **diana olímpica ISSF de 25 m**. Requisitos en «Requisitos funcionales».
- **PRS .22** (`prs.html`): carabina de cerrojo con visor, tendido, en mesa o de pie con trípode, en un campo exterior, sobre **acero de 25 a 200 m** con caída de la bala y viento. Requisitos en «Modalidad PRS».
- **IPSC** (`ipsc.html`): tiro dinámico en la misma galería que la pistola, con tarjetas IPSC, no-shoots, metales y un blanco móvil, pistola o mini rifle con miras abiertas o punto rojo, temporizador y Hit Factor. Requisitos en «Modalidad IPSC».

Las tres comparten `js/common.js`, `js/tutorial-engine.js`, `js/audio.js`, `css/style.css`, el manifiesto y el service worker; IPSC usa además la galería (`js/range.js`) y piezas del modelo de la pistola (`js/weapon.js`). Cada página enlaza las otras desde el pie de su menú (`.mode-link`).

- En línea: https://malbot042.github.io/precision/ (GitHub Pages, rama `master`, raíz del repo).
- Remoto: `git@github.com:malbot042/precision.git`.

## Cómo se ejecuta y se prueba

- **Sin build ni dependencias**: HTML + CSS + módulos ES. three.js r187 va incluido en `vendor/` y se resuelve con el *import map* de `index.html` (`three`, `three/addons/`).
- Hay que servirlo por HTTP (los módulos no cargan con `file://`): `python3 -m http.server 9001`.
- No hay tests automáticos ni linter. Comprobación mínima tras tocar JavaScript: `for f in js/*.js js/prs/*.js js/ipsc/*.js; do node --check "$f"; done`.
- Para probar en el navegador, `window.app` está expuesto en las tres páginas: `app.shooter` (en PRS, el `Rifle`), `app.tutorial`, `app.settings`, `app.shots`. Se puede avanzar la simulación a mano con `app.shooter.update(1/60, new Set())` (útil en pestañas en segundo plano, donde `requestAnimationFrame` se frena).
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
10. **Menú**: se muestra al abrir. Botones «1. Practicar» y «2. Ver el tutorial», y tres opciones: centrado, distancia y voz del tutorial. **Esc** lo abre y lo cierra. No lleva sección de controles. Al pie, un aviso discreto de una línea: seguir antes el tutorial, con enlace a la guía con imágenes.
11. **Tutorial**: 10 pasos con texto y voz opcional (síntesis del navegador, `es-ES`), Anterior / Siguiente / Salir. En cada paso el arma se coloca sola para mostrar lo explicado y se iluminan en la botonera los botones de los que se habla. Los textos se adaptan a táctil o escritorio y al centrado y la distancia elegidos. No debe tapar las miras ni la diana.
12. **Guía con imágenes** (`tutorial.html`): página estática con el mismo contenido que el tutorial, en texto y capturas, más las tablas de controles. Enlaza de vuelta a `index.html`.
13. **Escritorio**: botonera vertical de iconos a la izquierda, cada botón con su tecla, y leyenda de ratón y teclado abajo.
14. **Móvil y tablet**: misma botonera a la izquierda (sin teclas) y, abajo a la derecha, **solo** el botón de disparo. Gestos por orden de apoyo de los dedos: 1.º arrastra = mueve el arma; 2.º arrastra = alinea las miras; 3.º toque corto = dispara.
15. **Aplicación instalable y sin conexión** (PWA): manifiesto (con accesos directos a las tres modalidades), iconos y service worker. Tras una primera visita con red debe funcionar entera sin conexión, también `tutorial.html`, `prs.html`, `prs-guia.html`, `ipsc.html` e `ipsc-guia.html`.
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
3. **Carabina**: cerrojo .22 LR, cargador de 10, cerrojo de 0,9 s entre disparos, recarga 2,4 s, dispersión de 0,12 mil (σ). En pantalla solo el calibre y los aumentos.
4. **Visor**: 4–16 aumentos en pasos de 2; campo real `22° / aumentos`, dibujado en un círculo de radio 0,46 × el lado corto de la pantalla (0,58 en pantallas de lado corto menor de 600 px, aunque se salga un poco por los lados: el campo real es el mismo y un mil se ve mayor). **Retícula MIL en primer plano focal** dibujada en `<canvas id="scope">`: cruz con marcas cada 0,5 mil y números cada 2, y árbol de puntos de 1 mil hacia abajo. Un mil de la retícula cubre un mil del campo a cualquier aumento. Sin visor no se ve el arma de cerca ni la retícula; con visor se oculta el modelo del arma.
5. **Torretas**: clics de 0,1 mil; elevación de −2 a 12 mil (sube el impacto) y deriva ±5 mil (+ lleva el impacto a la derecha). Se leen en el HUD («Elev 2,3 · Der 0,0 mil») y, mirando por el visor (en móvil, tablet y escritorio), con dos **ruedas** que se giran arrastrando (en escritorio, con el ratón libre) o con W S A D (un clic cada 9 px): la de la **elevación** (`#wheel-top`) arriba, centrada justo debajo de la torreta inteligente o, si está apagada, del tablero (`placeTopWheel`, que mide dónde acaban; en móvil apaisado con la torreta inteligente iría sobre el centro de la retícula y pasa a su derecha, a su altura), horizontal (derecha = sube), y la de la **deriva** (`#wheels`), vertical, a la derecha sobre el disparo (arriba = lleva el impacto a la derecha). Cada rueda lleva su escala, como el tambor de una torreta: muesca blanca por clic (más larga en el medio mil) y roja con su número en cada mil entero, leída en una marca amarilla fija en el centro; la escala sigue al dedo y se recoloca también al usar las teclas. Cada rueda indica sus teclas en escritorio. Sin visor no se ven, para dejar la pantalla limpia (las teclas siguen funcionando). No hay cruceta de flechas.
6. **Balística** (`js/prs/ballistics.js`): ver «Balística PRS». La **tabla de tiro** (C) muestra elevación y deriva por 1 m/s cada 25 m, de 25 a 200 m; el viento del momento lo da el anemómetro, no la tabla.
7. **Viento** (opción): sin viento, suave (1,5–3 m/s, casi constante) o variable (2–4 m/s con rachas y cambios de dirección). Tres banderas lo muestran, a los lados y alternadas (±0,185 rad, a 40, 110 y 175 m), fuera de la franja de los blancos para no tapar ninguno. El tutorial lo fija con `windOverride`. **Anemómetro** opcional (V o botón lateral; `prs.settings.anemo`), arriba a la derecha y solo sin mirar por el visor; tabla de tiro, anemómetro y medidor de ángulo ocupan el mismo sitio y solo se abre uno (`closePanels`). El anemómetro muestra velocidad, de qué hora del reloj viene (12 = desde los blancos), flecha hacia donde sopla vista desde arriba y componente cruzada; se refresca cuatro veces por segundo.
8. **Inclinación del arma** (*cant*): Mayús + ← → (8°/s) o dos dedos girando (medio grado por grado), hasta ±20°. La muestra el **medidor de ángulo** (N o botón lateral; oculto al empezar, no se guarda): nivel de burbuja con la inclinación (naranja desde 0,5°) y escala vertical con el ángulo de la puntería (+ arriba, ±6°). Se ve también con visor. Con visor la retícula gira con el arma; sin visor, solo el modelo. En el disparo, torretas y ángulo del cañón giran con el arma y la gravedad no (ver «Balística PRS»).
9. **Torreta inteligente** (B o botón lateral; `prs.settings.smart`, apagada por defecto): solo mirando por el visor, una tira arriba, justo debajo del tablero y centrada (se mide dónde acaba el tablero), da la distancia a lo que hay bajo la cruz (rayo desde el centro de la cámara; en verde si es acero), la elevación de la tabla para esa distancia y la deriva para el viento cruzado del momento (`−deriva(d, viento)`), con los clics que faltan desde lo marcado (✓ si coincide), y el **viento** del momento (`renderSmartWind`): flecha hacia donde sopla vista desde arriba (arriba = hacia los blancos), velocidad en m/s y hora del reloj de la que viene, como el anemómetro. Se refresca diez veces por segundo.
10. **Distancias** (opción): *Fijas* (las de `TARGETS`, con cartel) o *Al azar*: `randomTargets()` pone los mismos blancos, con sus ángulos, a distancias enteras entre 25 y 200 m (de menor a mayor de izquierda a derecha, separadas al menos 8 m) y **sin carteles**; T los vuelve a colocar, y las etapas usan también seis distancias al azar. El tutorial siempre usa las fijas (`resetBase`).
11. **Temblor y respiración, sin cansancio**, según la posición (máximos en mil: respiración vertical / horizontal, vaivén y temblor; retroceso relativo):

   | Posición | Respiración | Vaivén | Temblor | Retroceso |
   |---|---|---|---|---|
   | Tendido | 1,1 / 0,3 | — | 0,5 | 1 |
   | Mesa | 0,8 / 0,24 | — | 0,4 | 0,9 |
   | Trípode | 1,8 / 0,6 | 0,35 | 1,2 | 1,6 |

   No hay cansancio ni barra de aguante. Mirando por el visor, todo el movimiento es una fracción de esos máximos (`shake = steadiness(distancia, aumentos)` en `js/prs/rifle.js`): 0 a 25 m o menos con 4 aumentos, y crece por igual con la distancia a lo que hay bajo la cruz (hasta 200 m; rayo desde el centro cada 0,15 s, `aimDist`) y con los aumentos (hasta 16), como mucho `SHAKE_MAX` = 0,15: siempre sutil (tendido, a 200 m con 16 aumentos la cruz se mueve unos 0,3 mil en total). Sin visor, la cruz está quieta. La respiración sigue un ciclo de 5,2 s (`breathCurve`): inspirar (la cruz sube y se va un poco de lado), espirar y una **pausa** de 1,7 s con la cruz donde se apunta, que es el momento de disparar. El tutorial, al enseñarla, la muestra al 60 %. El vaivén es un balanceo lento del cuerpo (senos de 0,2–0,8 rad/s).
12. **Cuenta atrás y etapa**: el tiempo se fija en el menú, en segundos enteros de 1 a 999 (campo de texto que solo admite tres cifras; `prs.settings.timer`, 120 por defecto). **X** o el botón del cronómetro arranca una **etapa** (`startStage` en `js/prs/main.js`): los blancos fijos se ocultan y `randomStage()` (`js/prs/steel.js`) monta a 25, 50, 75, 100, 150 y 200 m un grupo de 1 a 3 placas blancas (1–2 mil hasta 100 m, 1,5–2,5 mil a 150 y 200 m) en posiciones laterales barajadas; cargador lleno y casillero a cero. Hay **tantos disparos como placas** (de 6 a 18, `stage.max`; con más de 10 hay que recargar, como en competición: el reglamento no deja que los disparos superen los puntos posibles); cada placa vale **un punto**, solo la primera vez («ya contada» si se repite). Termina con la última bala, al acabarse el tiempo (las balas ya disparadas cuentan) o con X (parada). Al terminar sale el resultado y el montaje se queda para tirar libre; **T** vuelve a los blancos fijos. La cuenta atrás se ve en la quinta ventanilla del tablero (m:ss), en ámbar en marcha, roja en los últimos 10 s y parpadeando a cero; pitidos cortos a 3, 2 y 1 s y uno largo al final. No corre con el menú abierto.
13. **Voz «Impacto»**: con la voz activada (la misma opción que la del tutorial), cada impacto se dice en voz alta, como lo canta el árbitro en PRS (regla 3.2.9: «Impact» es la única palabra para un acierto). No suena durante el tutorial.
14. **Tablero**: distancia del último disparo (verde si acertó, rojo si falló), disparos, impactos, puntos y **Crono**; casillero con los puntos de cada disparo y ✕ en los fallos. **T** limpia las marcas, para las placas, pone el casillero a cero, para una etapa en curso y vuelve a los blancos de base (con distancias al azar, colocados de nuevo).
15. **Menú**: «1. Practicar» y «2. Ver el tutorial», opciones de posición, distancias, viento, cuenta atrás y voz, aviso con enlace a `prs-guia.html` y enlace a la pistola. Opciones en `localStorage` (`prs.settings`: `{ wind, voice, pos, anemo, timer, dist, smart }`).
16. **Tutorial** (`js/prs/steps.js`): 10 pasos (los textos del puesto y de la respiración cambian con la posición) — puesto, visor, retícula, cero y caída, tabla, torreta, corrección con la retícula, viento, respiración y disparo, KYL y casillero —, con demostraciones que aciertan o fallan solas (`rifle.demo` sin dispersión ni temblor).
17. **Guía con imágenes** (`prs-guia.html`, imágenes `docs/prs-*.jpg`): el mismo contenido que el tutorial y la tabla de controles.

| Acción | Código de `PrsApp.act()` | Escritorio | Táctil |
|---|---|---|---|
| Menú | `Escape` | Esc | botón |
| Blancos fijos y limpios, casillero a cero | `KeyT` | T | botón |
| Tabla de tiro | `KeyC` | C | botón |
| Anemómetro | `KeyV` | V | botón |
| Medidor de ángulo | `KeyN` | N | botón |
| Torreta inteligente | `KeyB` | B | botón |
| Cuenta atrás y etapa: arrancar / parar | `KeyX` | X | botón |
| Menos / más aumentos | `KeyQ` / `KeyE` | Q / E, rueda | botones |
| Recargar | `KeyR` | R | botón |
| Mirar por el visor | `KeyZ` | Z, o mantener clic derecho | botón |
| Disparar (con visor) | `KeyF` | F, o clic izquierdo | botón rojo, o toque corto de un 2.º dedo |
| Torreta de elevación | `KeyW` / `KeyS` | W / S (con visor, también la rueda de arriba) | rueda de arriba (con visor) |
| Torreta de deriva | `KeyA` / `KeyD` | A / D (con visor, también la rueda de la derecha) | rueda de la derecha (con visor) |
| Apuntar (con o sin visor) | — | ratón o flechas | 1.er dedo |
| Inclinar el arma | — | Mayús + ← → | dos dedos girando |

### Balística PRS
- Munición `AMMO`: 40 gr de velocidad estándar, v₀ = 330 m/s, BC G1 = 0,13; altura del visor 4 cm; **cero a 50 m**.
- Punto-masa con la tabla de arrastre G1: `a = ρ·v²·Cd_G1(Mach)·π / (8·BC·703,07)`, ρ = 1,225, paso de integración pequeño al cargar. Se guarda una tabla cada metro hasta 300 m con caída (mil), deriva por 1 m/s de viento cruzado (método de Didion: `viento · (tof − d/v₀)`) y tiempo de vuelo.
- Valores (caída en mil): 25 m −0,4 · 50 m 0 · 75 m 1,1 · 100 m 2,3 · 150 m 5,2 · 200 m 8,5. Velocidad a 100 m ≈ 278 m/s; deriva a 100 m ≈ 0,3 mil por m/s.
- **Disparo**: la trayectoria se recorre en tramos de 2 m. La caída se separa en `caída = gravedad − cañón`, con `cañón(x) = ángulo de cero − altura del visor / x` (`boreMil` y `gravityMil`). Punto a distancia x = origen + x·adelante + arribaV·x·(arriba₀ + cañón(x)/1000) + derechaV·x·derecha₀ − arribaN·x·gravedad(x)/1000 + derechaN·x·deriva(x, viento)/1000, donde los ejes N están a nivel, los V son los del visor girados con la inclinación del arma, y arriba₀ y derecha₀ incluyen torretas y dispersión. Sin inclinación queda arriba₀ − caída(x). Con 5° de inclinación y la elevación de 200 m marcada, el impacto se va 1 mil hacia el lado inclinado (0,26 mil si se corrige con la retícula). Se lanza un rayo por cada tramo contra acero, carteles y suelo; así el *holdover* (cruz alta y bala que cae) da en el blanco correcto. El impacto se aplica pasado el tiempo de vuelo.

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
ipsc.html         IPSC: HUD (tablero con tiempo, fila de A/C/D/M/NS, casillero con tiempos, punto rojo, magnificador, resultado), menú y tutorial
prs.html          PRS: HUD (tablero con crono, torretas, tabla de tiro, anemómetro, medidor de ángulo, torreta inteligente, ruedas de las torretas con visor), menú, tutorial y canvas del visor
manifest.webmanifest  aplicación instalable: nombre, iconos, pantalla completa
sw.js             service worker: precarga la aplicación y la sirve sin conexión
icons/            icon.svg y sus PNG de 192 y 512 px
img/              logotipos de la pared del fondo
tutorial.html     guía estática de la pistola con texto e imágenes (sin JavaScript, estilos propios)
prs-guia.html     guía estática de PRS (mismos estilos que tutorial.html)
ipsc-guia.html    guía estática de IPSC (mismos estilos)
css/style.css     estilos comunes; las clases de estado están descritas en su cabecera
css/ipsc.css      estilos propios de IPSC (body.ipsc): tablero, casillero con tiempos, punto rojo, magnificador, resultado
css/prs.css       estilos propios de PRS (body.prs): visor, torretas, paneles (tabla, anemómetro, ángulo), torreta inteligente, crono, ruedas de las torretas
js/common.js      utilidades compartidas: $, load/save, createRenderer, envMapFor, toast, makeSpriteTex, registerSW
js/tutorial-engine.js  TutorialEngine: pasos, voz, Anterior/Siguiente, resaltado; cada modalidad define prepare/pose/reset
js/main.js        App: render, opciones, entrada (ratón, teclado, táctil), tablero y casillero
js/shooter.js     Shooter: puntería, miras, disparo, retroceso, cansancio, recarga, arma en pantalla
js/tutorial.js    pasos del tutorial de pistola y sus posturas de demostración
js/weapon.js      datos de la pistola (PISTOL) y su modelo 3D procedural
js/target.js      diana: textura, puntuación por anillos, agujeros
js/range.js       galería: suelo, paredes, techo, luces, puesto de tiro, logotipos del fondo
js/audio.js       sonido sintetizado con WebAudio (disparo, clic en vacío, recarga, acero, torreta, cerrojo, pitidos de la cuenta atrás)
js/prs/main.js    PrsApp: render, opciones, viento, entrada (con ruedas de torretas e inclinación táctil), tablero, casillero, tabla de tiro, anemómetro, medidor de ángulo, torreta inteligente, cuenta atrás y etapas, voz «Impacto»
js/prs/rifle.js   Rifle: posiciones de tiro, visor, retícula, torretas, inclinación, disparo con balística, cerrojo, respiración y temblor según distancia y aumentos
js/prs/ballistics.js  tabla balística del .22 LR (caída, deriva, tiempo de vuelo; caída separada en cañón y gravedad)
js/prs/field.js   campo exterior, esterilla y mesa de tiro, carteles de distancia y banderas de viento
js/prs/steel.js   gongs y placas KYL: montaje de base (fijo o al azar) y de etapa, impacto, balanceo y marcas
js/prs/model.js   datos de la carabina (RIFLE) y su modelo 3D con visor, bípode y trípode
js/prs/steps.js   pasos del tutorial de PRS y sus demostraciones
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
- Al instalarse precarga la lista `ASSETS` en la caché (`CACHE`, ahora `precision-v8`).
- Cada petición GET del mismo origen va **primero a la red**, con `cache: 'no-cache'` para que el navegador revalide con el servidor en vez de usar su copia HTTP (así, con conexión, siempre se sirve lo último, también con `python3 -m http.server`), y actualiza la caché; si la red falla, responde desde la caché.
- **Al añadir, quitar o renombrar un archivo que use la aplicación o la guía, actualizar `ASSETS`** y subir el nombre de `CACHE`. Las imágenes de `docs/` que solo usa el README no van en la lista.
- El service worker solo se registra en HTTPS o en `localhost`. Los PNG del icono se generan a partir de `icons/icon.svg`.

## Convenciones

- Español en interfaz, comentarios y mensajes de commit.
- JavaScript sin dependencias nuevas ni paso de compilación; nada de frameworks.
- Los valores de ajuste (desalineación, cansancio, sensibilidades) son estimaciones afinadas a mano: si se cambian, medir el efecto en la puntuación a 1, 10 y 25 m.
- Al cambiar controles o HUD, actualizar a la vez el tutorial (`STEPS` en `js/tutorial.js`, `js/prs/steps.js` o `js/ipsc/steps.js`), la guía (`tutorial.html`, `prs-guia.html` o `ipsc-guia.html`), el `README.md` y sus capturas de `docs/`.
- Fuera de alcance, no añadir: más modalidades que las tres actuales ni más armas que las suyas, otros blancos que la diana de 25 m, el acero de PRS y los blancos de IPSC. Series cronometradas, etapas y Hit Factor solo donde los pidió el usuario: la cuenta atrás de PRS, que monta una etapa al azar con un disparo por placa, y el temporizador con Hit Factor de IPSC.
