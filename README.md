# Galería de precisión — 25 m

🎯 **Jugar online:** https://malbot042.github.io/precision/

Simulador web de tiro con cuatro modalidades, en escritorio y en móvil:

- **Pistola 25 m** (`index.html`): una galería cerrada, la diana olímpica **ISSF de 25 m** y una pistola de precisión del **.22 LR**.
- **Fuego central 9 mm** (`fuego-central.html`): competición simulada de pistola de fuego central ISSF a 25 m, con fase de precisión y fase de tiro rápido con el blanco que gira. [Ver más abajo](#modalidad-fuego-central).
- **PRS .22** (`prs.html`): carabina de cerrojo del .22 LR con **visor**, tendido, en mesa o de pie con trípode, en un campo exterior, sobre **acero** de 25 a 200 m con caída de la bala y viento. [Ver más abajo](#modalidad-prs-22).
- **IPSC** (`ipsc.html`): tiro dinámico en la misma galería, con tarjetas IPSC, no-shoots, metales y un blanco móvil, pistola o mini rifle con miras abiertas o punto rojo, temporizador y Hit Factor. [Ver más abajo](#modalidad-ipsc-22).

Pistola, PRS e IPSC son práctica libre (PRS tiene una cuenta atrás opcional e IPSC un temporizador de tiro); fuego central es una competición completa. Cada disciplina tiene su **reglamento básico** por separado: lo esencial, seguridad, motivos de descalificación, indumentaria, arma y puntuación, con el número de cada regla oficial (ISSF 2025, IPSC enero de 2024, PRS Rimfire 2026): [pistola 25 m](reglamento-pistola.html), [fuego central](reglamento-fuego.html), [IPSC](reglamento-ipsc.html) y [PRS .22](reglamento-prs.html).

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

## Modalidad PRS .22

Inspirada en el **PRS Rimfire** (Precision Rifle Series con .22 LR), en práctica libre. Se abre desde el enlace del menú de la pistola o directamente en [`prs.html`](prs.html); su guía con imágenes es [`prs-guia.html`](prs-guia.html).

![PRS: por el visor, la batería KYL de 100 m con tres placas tocadas](docs/prs-kyl.jpg)

- **Campo exterior** con cielo, hierba, taludes de tierra y árboles; en los taludes del fondo y de los lados, los logotipos de Sports Center Gavarres y CIFE Group, alternados. El tirador elige en el menú la **posición**: tendido con bípode, sentado ante una mesa de tiro o de pie con la carabina en un trípode, como en las barricadas de PRS.
- **Blancos de acero**: un gong de 2 mil a 25, 50, 75, 100, 150 y 200 m, con su cartel de distancia (o, si se elige, a distancias al azar y sin cartel), y dos baterías **KYL** a 50 y 100 m con placas de 2, 1,5, 1 y 0,5 mil. Como en el reglamento de PRS Rimfire, cada placa vale 1 punto. Al acertar, el acero suena (con el retraso del vuelo de la bala y del sonido de vuelta) y se balancea; un fallo levanta polvo donde cae la bala.
- **Balística real del .22 LR** (40 gr, 330 m/s, cero a 50 m): la bala cae unos 2,3 mil a 100 m y 8,5 mil a 200 m, y el viento la desvía. La **tabla de tiro** (C) da la elevación y la deriva para cada distancia. Tabla de tiro y nivel no se abren a la vez; el anemómetro va bajo la rueda de la elevación y se oculta con la torreta inteligente.
- **Visor** de 4 a 16 aumentos con **retícula en mil** de primer plano focal (cruz graduada y árbol de puntos para corregir caída y viento sin tocar las torretas).
- **Torretas** de elevación y deriva en clics de 0,1 mil; siempre a la vista, con visor o sin él (en móvil, tablet y escritorio), como dos ruedas con su escala graduada y el valor marcado encima: la de la elevación arriba, bajo la torreta inteligente, y la de la deriva, vertical, arriba a la derecha, a la misma altura.
- **Viento** (opciones): sin viento, suave o variable, con banderas en el campo que lo muestran y un **anemómetro** opcional y compacto (V) con la velocidad, la dirección y el viento cruzado.
- **Inclinación del arma** (Mayús + ← →, o dos dedos girando en móvil) con un **nivel** opcional (N), una luz verde con el arma a nivel y roja si está inclinada: si el arma no está a nivel, la elevación marcada lleva el impacto hacia ese lado. El arma apoyada no queda a nivel: al empezar y en cada recarga se inclina al azar hasta ±5°.
- **Temblor y respiración**: sin cansancio. Un leve temblor y la respiración mueven la cruz más cuanto más lejos está el blanco y más aumentos se llevan; cerca y con pocos aumentos la cruz está quieta. Con trípode, además, el cuerpo se balancea; **cerrojo** entre disparos y cargador de 10.
- **Cuenta atrás** programable (de 1 a 300 s, en el menú; el tablero la cuenta en segundos). Al arrancarla con X empieza una **etapa**: blancos nuevos al azar (de 1 a 3 placas a 25, 50, 75, 100, 150 y 200 m), tantos disparos como placas y un punto por placa, como en PRS Rimfire. Pitidos al final.
- Con la voz activada, cada acierto se canta en voz alta: «Impacto».
- **Distancias al azar** (opción): los blancos se colocan entre 25 y 200 m, sin cartel.
- **Torreta inteligente** opcional (B): con visor, mide la distancia al blanco de la cruz, dice cuánto marcar en elevación y deriva y muestra el viento: dirección, velocidad y hora de la que viene.
- **Tablero** de una sola fila: distancia del último disparo, disparos, impactos, puntos, crono y cartuchos que quedan. Los aumentos del visor, en una pastilla justo debajo de la rueda de la deriva. **Tutorial** de 10 pasos con voz.

| Tecla / ratón | Móvil | Acción |
|---|---|---|
| Clic der. (mantener) / Z | botón de la cruz | Mirar por el visor |
| Ratón / flechas | un dedo | Apuntar (sin visor, para buscar el blanco; con visor, para afinar) |
| Clic izq. / F | botón rojo · toque corto de otro dedo | Disparar |
| Rueda · Q / E | botones de la lupa | Aumentos |
| W / S | rueda de arriba, arrastrar a la derecha / izquierda | Torreta de elevación |
| A / D | rueda vertical de arriba a la derecha, arrastrar arriba (derecha) / abajo (izquierda) | Torreta de deriva |
| C | botón de la libreta | Tabla de tiro |
| V | botón del viento | Anemómetro |
| N | botón del nivel | Nivel (luz verde / roja) |
| B | botón de la torreta | Torreta inteligente: distancia, correcciones y viento (con visor) |
| Mayús + ← → | dos dedos girando | Inclinar el arma |
| X | botón del cronómetro | Cuenta atrás y etapa al azar: arrancar / parar (el tiempo, en el menú) |
| R · T · Esc | botones | Recargar (baja el arma: hay que volver a encarar) · blancos limpios (los de base; al azar, colocados de nuevo) · menú |

| El campo | Corregir con la retícula | Móvil |
|---|---|---|
| ![PRS: el puesto de tiro con la carabina sobre el bípode y los blancos al fondo](docs/prs-campo.jpg) | ![PRS: el gong de 100 m sobre la marca de 2,3 mil de la retícula](docs/prs-holdover.jpg) | ![PRS en móvil: visor, botonera, torretas y botón de disparo](docs/prs-movil.jpg) |

## Modalidad fuego central

Competición simulada de **pistola de fuego central** (ISSF, 25 m) con una pistola del **9 mm**. Se abre desde el pie del menú de las otras modalidades o directamente en [`fuego-central.html`](fuego-central.html); sus normas están en su [reglamento](reglamento-fuego.html).

- **Misma galería y misma técnica que la pistola**: encarar, alinear las miras, apuntar, respiración y cansancio. El 9 mm salta más y cada disparo desalinea más las miras.
- **Dos fases** de series de 5 disparos: **precisión**, sobre la diana de precisión, con 240 s de frente por serie (tras «Atención», 7 s de canto); y **tiro rápido**, sobre la diana de tiro rápido (negra, anillos del 5 al 10), que gira: 7 s de canto y 3 s de frente, cinco veces, con un disparo por aparición.
- **Competición** (opciones): completa (6 + 6 series, 60 disparos), media (3 + 3) o corta (2 + 2), con o sin **serie de ensayo** antes de cada fase.
- **Órdenes del árbitro**, en pantalla y en voz alta: «Carguen» (X; 3 s para cargar el cargador de 5), «Atención» (el blanco gira de frente a los 7 s) y «Alto».
- **Posición de preparado** (regla ISSF 8.7.4): si en tiro rápido el arma está encarada cuando el blanco gira, la primera vez hay un aviso y la serie se repite, y cuentan los cinco impactos más bajos de las dos; la segunda, lo mismo y −2 puntos; la tercera, descalificación. En las series de ensayo solo avisa. Un segundo disparo en la misma aparición anula el impacto más alto de los dos y resta 2 puntos (8.8.2.1); los disparos que no salen cuentan 0.
- **Tablero**: fase y serie, tiempo (cuenta atrás de la serie o, en tiro rápido, de frente / de canto), último disparo, puntos de la serie y total; debajo, qué toca hacer y el casillero con la serie en curso y la anterior. **Resultado** al terminar: series de cada fase, total sobre el máximo, dieces y mejor marca.
- **Tutorial** de 6 pasos con demostraciones (el blanco gira y el arma sube y dispara en cada aparición).

| Tecla / ratón | Móvil | Acción |
|---|---|---|
| X | botón del cronómetro | «Carguen»: empieza la serie que toca (al terminar, otra competición) |
| Clic der. (mantener) / Z | botón de encarar | Encarar |
| Ratón / flechas | un dedo | Apuntar (encarado) |
| W A S D | segundo dedo | Alinear las miras |
| Clic izq. / F | botón rojo · toque de un 3.er dedo | Disparar (solo con la serie en marcha) |
| V | botón del ojo | Ver la diana de cerca (no durante una serie de tiro rápido) |
| T · Esc | botones | Competición nueva (a media competición, dos pulsaciones) · menú |

## Modalidad IPSC

Tiro dinámico con puntuación **IPSC** en la galería de la pistola. Se abre desde el pie del menú de las otras modalidades o directamente en [`ipsc.html`](ipsc.html); su guía con imágenes es [`ipsc-guia.html`](ipsc-guia.html).

![IPSC: la galería con los blancos a 10 m](docs/ipsc-blancos.jpg)

- **Blancos**, todos a la vista y a la distancia elegida (5, 10, 15, 20 o 25 m):
  - una **tarjeta IPSC**;
  - una tarjeta con un **no-shoot** delante que tapa su mitad de abajo (diagrama 31 del [manual de blancos de IPSC](https://www.ipsc.org/wp-content/uploads/2019/10/Target-Arrays-2019.pdf));
  - una **batería T-NS-T** en vertical (diagrama 38);
  - una **placa** metálica, amarilla;
  - un **popper**, amarillo;
  - un **bidón azul** con una **tarjeta móvil** tumbada detrás. El popper, al caer, la suelta: se levanta sobre su base y oscila de lado a lado por encima del bidón, hasta 50° a cada lado, sin pararse hasta poner blancos nuevos.
- **Armas**: **pistola del 9 mm** (cargador de 15, como en Production) o **mini rifle del .22 LR** (de 25), que se cambian también con **C**, con **miras abiertas** o **punto rojo**. El punto rojo admite un **magnificador** ×3.
  - Con miras abiertas, las miras saltan con cada disparo y vuelven solas: tirar demasiado deprisa abre el tiro.
  - Con punto rojo, el disparo va donde está el punto.
  - Tras cada disparo la boca del cañón queda desplazada, cada vez hacia un lado distinto (y más en una pareja rápida): hay que volver a llevar las miras a la A.
- **Puntuación IPSC** con factor menor:

  | Impacto | Puntos |
  |---|---|
  | A | 5 |
  | C | 3 |
  | D | 1 |
  | Metal abatido | 5 |
  | Miss | −10 |
  | No-shoot | −10 |

  - En cada tarjeta cuentan los dos mejores impactos.
  - El área puntuable es impenetrable.
  - Los Miss solo se cuentan al terminar: por impacto que le falte a una tarjeta para llegar a dos y por metal en pie (también el móvil necesita dos impactos).
- **Andar** por toda la galería con WASD; X y T devuelven al puesto. La puntería llega a 90° a cada lado (regla de los 180°).
- **Temporizador** (X): reparte los seis elementos al azar por la galería (metales a 8 m o más de la marca de salida, tarjetas a 5 m o más); T vuelve al montaje fijo. Pitido de salida tras una espera al azar y tiempo de cada disparo en el casillero. Con el tiempo en marcha no se canta ningún impacto: solo se ven los puntos; el tablero lleva el **Hit Factor** del momento. Al terminar, el resultado por blanco con A, C, D, Miss y no-shoot, los puntos, el tiempo y el **Hit Factor**.
- **Tutorial** de 8 pasos con demostraciones.

| Tecla / ratón | Móvil | Acción |
|---|---|---|
| Clic der. (mantener) / Z | botón de encarar | Encarar |
| Ratón / flechas | un dedo | Apuntar (encarado o no) |
| W A S D | — | Andar por la galería |
| C | botón del arma | Cambiar de arma |
| Clic izq. / F | botón rojo · toque corto de otro dedo | Disparar |
| X | botón del cronómetro | Temporizador: blancos nuevos, arrancar / terminar |
| M | botón de la lupa | Magnificador ×3 (punto rojo) |
| Rueda · Q / E | botones de las flechas | Distancia de los blancos |
| R · T · Esc | botones | Recargar · blancos nuevos · menú |

| Punto rojo | Resultado | Móvil |
|---|---|---|
| ![IPSC: punto rojo sobre la tarjeta 2](docs/ipsc-puntorojo.jpg) | ![IPSC: resultado de una serie con el Hit Factor](docs/ipsc-resultado.jpg) | ![IPSC en móvil](docs/ipsc-telefono.jpg) |

## Estructura

```
index.html        UI y HUD de la pistola
fuego-central.html UI y HUD de la modalidad fuego central
reglamento-*.html reglamento básico de cada disciplina, por separado (pistola, fuego, ipsc, prs; páginas estáticas)
prs.html          UI y HUD de la modalidad PRS
ipsc.html         UI y HUD de la modalidad IPSC
manifest.webmanifest  datos de la aplicación instalable (nombre, iconos, pantalla completa)
sw.js             service worker: caché para funcionar sin conexión
icons/            icono de la aplicación (SVG y PNG de 192 y 512 px)
tutorial.html     guía estática con texto e imágenes (pistola)
prs-guia.html     guía estática con texto e imágenes (PRS)
ipsc-guia.html    guía estática con texto e imágenes (IPSC)
css/style.css     estilos comunes
css/prs.css       estilos propios de PRS (visor, torretas y ruedas, paneles, torreta inteligente, crono)
css/fuego.css     estilos propios de fuego central (tablero, órdenes, casillero por series, resultado)
css/ipsc.css      estilos propios de IPSC (tablero, casillero con tiempos, punto rojo, magnificador, resultado)
js/common.js      utilidades compartidas (renderer, opciones, avisos, service worker)
js/tutorial-engine.js  motor del tutorial (pasos, voz, navegación) que usan las cuatro modalidades
js/main.js        app, render, entrada, tablero y casillero
js/shooter.js     tirador: puntería, disparo, retroceso y recarga
js/tutorial.js    tutorial guiado (pasos, voz y posturas de demostración)
js/weapon.js      datos de las pistolas (.22 y 9 mm) y su modelo 3D
js/target.js      dianas de precisión y de tiro rápido: textura, anillos e impactos
js/range.js       galería de tiro
js/audio.js       sonido sintetizado (WebAudio)
js/prs/           modalidad PRS: main (app, paneles, cuenta atrás y etapas), rifle (posiciones, visor, torretas,
                  inclinación, disparo, respiración), ballistics (tabla de tiro), field (campo, mesa y banderas),
                  steel (blancos fijos, al azar y de etapa), model (carabina, bípode y trípode), steps (tutorial)
js/fuego/         modalidad fuego central: main (app, tirador con las reglas, competición, tablero y resultado), steps (tutorial)
js/ipsc/          modalidad IPSC: main (app, tablero, temporizador y resultado), shooter (puntería, miras, disparo),
                  targets (tarjetas, no-shoots, metales, bidón y móvil; puntuación), weapons (pistola y mini rifle), steps (tutorial)
docs/             capturas de pantalla del README y de la guía
AGENTS.md         requisitos del proyecto y datos para rehacerlo (para agentes de código)
CLAUDE.md         notas para Claude Code; importa AGENTS.md
vendor/           three.js r187 + addons RoomEnvironment y RoundedBoxGeometry (MIT)
```
