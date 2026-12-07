# Galería de precisión — 25 m

🎯 **Jugar online:** https://malbot042.github.io/precision/

Copia reducida del stage **PRECISIÓN** de [Gun Shop](https://github.com/malbot042/gun-shop): solo la galería, la diana olímpica **ISSF de 25 m** y una pistola de precisión del **.22 LR**. Sin armería, editor, stages ni otros blancos.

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
- **Puntería**: al encarar, el arma se acerca para ver alza y guion, y las miras suben **desalineadas**: hay que centrar el guion en la ranura y enrasarlo con el alza (WASD, o el segundo dedo en móvil) antes de disparar. El disparo se va hacia donde se va el guion.
- **Respiración y cansancio**: la respiración mueve la mira cada vez más mientras se mantiene el encare. Pasados unos 6 s el brazo se cansa: el arma tiembla y las miras se desalinean solas. Cada disparo seguido sin bajar el arma también cansa y desalinea más las miras. Bajar el arma descansa (unos 3 s). Una barra bajo los cartuchos marca el cansancio.
- **Centrado del arma** (opciones): a **pie de negro** (se alinean las miras y se apoya el círculo negro, entero, sobre la punta del guion; el disparo va al 10) o a **centro** (el disparo va donde apunta la punta del guion). El pie de negro se ajusta a la distancia elegida, así que sirve igual a 5 que a 25 m.
- **Distancia de la tarjeta** (opciones): 1, 5, 10, 15, 20 o 25 m. El tirador no se mueve del puesto: se acerca o se aleja la tarjeta. Al cambiarla se pone una tarjeta nueva.
- **Menú inicial**: al abrir la aplicación se ajustan las opciones y se elige entre **1. Practicar** y **2. Ver el tutorial**.
- **Tutorial**: 10 pasos con texto y voz opcional (síntesis de voz del navegador, en español), con Anterior / Siguiente (o flechas ← →) y Salir (Esc). En cada paso el arma se coloca sola para mostrar lo que se explica: encarar, miras alineadas y desalineadas, cómo alinearlas, dónde apuntar según el centrado elegido, la respiración, el disparo y la revisión de la diana.
- **Serie cronometrada**: Enter → «Atención»… «¡Ya!» (con pitido) → 10 disparos → «¡Alto!», «Descarguen» y el resultado. Las órdenes se muestran en pantalla y, con la voz activada en las opciones, también se oyen. El tiempo se para en el último. Cuentan los 10 mejores impactos y cada disparo que falte resta 10. Se guarda un récord por distancia en el navegador.

## Controles

| | |
|---|---|
| Ratón / flechas | Apuntar |
| Clic der. (mantener) / Z | Encarar las miras |
| WASD (apuntando) | Alinear las miras (alza/deriva) |
| Clic izq. / F | Disparar |
| R | Recargar |
| Enter | Empezar / terminar una serie |
| T | Diana nueva (práctica) |
| Q / E · rueda | Acercar / alejar la tarjeta |
| V | Ver la diana de cerca |
| Esc | Pausa |

En **móvil o tablet** (pantalla táctil) no hay teclado ni ratón: con el arma encarada, un dedo arrastrando mueve el arma, un segundo dedo arrastrando (sin levantar el primero) alinea alza y guion, y un toque corto de un tercer dedo dispara. Abajo solo queda el botón de disparo; el resto son botones de icono en una barra superior: pausa, serie, diana nueva, ver la diana, acercar/alejar la tarjeta, recargar y encarar.

## Estructura

```
index.html        UI y HUD
css/style.css
js/main.js        app, render, entrada, HUD y resultados
js/shooter.js     tirador: puntería, disparo, retroceso, recarga y serie
js/tutorial.js    tutorial guiado (pasos, voz y posturas de demostración)
js/weapon.js      datos de la pistola y su modelo 3D
js/target.js      diana de precisión: textura, anillos e impactos
js/range.js       galería de tiro
js/audio.js       sonido sintetizado (WebAudio)
vendor/           three.js r187 + addons RoomEnvironment y RoundedBoxGeometry (MIT)
```
