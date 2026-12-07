// Tutorial guiado: cada paso explica una parte de la técnica (texto y, si se quiere, voz)
// y coloca al tirador en la postura correspondiente para verla en la galería.
import { EYE, HOLD_GAP } from './shooter.js';
import { BLACK_RADIUS } from './target.js';
import * as Audio from './audio.js';

const $ = id => document.getElementById(id);

// Cada paso: title, text(app) y la postura de demostración:
//   ads: arma encarada · aim: 'wall' (pared del fondo, junto a la diana), 'hold' (punto de puntería
//   según el centrado elegido) o nada (al frente) · adj: desalineación de miras [x, y] · align: la
//   corrige sola al cabo de un momento · breath: respiración al máximo · fire: dispara · view: diana de cerca
//   hl: botones de la botonera (por su data-act) que se iluminan durante el paso
const STEPS = [
  {
    title: 'El puesto de tiro',
    text: app => `Estás en el puesto de tiro de una galería olímpica, con una pistola de precisión del .22 y la diana a ${app.settings.distance} metros. No puedes moverte del puesto: lo único que cambia es la distancia de la tarjeta. La vista queda fija al frente: el arma solo se mueve, y solo se puede disparar, cuando está encarada. A la izquierda tienes la barra de botones${app.touch ? ', y abajo a la derecha el botón rojo de disparo' : ': cada uno lleva escrita su tecla, y abajo hay una leyenda con los controles del ratón y del teclado'}. Los botones que se van explicando se iluminan.`,
    hl: ['Escape', 'KeyT', 'KeyV', 'KeyQ', 'KeyE', 'KeyR', 'KeyZ', 'KeyF'],
  },
  {
    title: 'Encarar el arma',
    text: app => (app.touch ? 'Toca el botón de las miras, el último de la barra de la izquierda,' : 'Mantén pulsado el botón derecho del ratón, o pulsa la tecla Z, que es el botón de las miras, el último de la barra,') + ' para encarar: el arma sube a la altura de los ojos y ves las miras. Con el arma encarada, ' + (app.touch ? 'arrastra un dedo por la pantalla' : 'mueve el ratón, o usa las flechas: con toques cortos afinas y, si las mantienes, van más deprisa,') + ' para apuntar. Sin encarar no se puede apuntar ni disparar.',
    ads: true, aim: 'wall', hl: ['KeyZ'],
  },
  {
    title: 'Las miras: alza y guion',
    text: () => 'Las miras son dos piezas: el alza, cerca del ojo, con una ranura en forma de U, y el guion, un poste en la punta del cañón. Están alineadas cuando el guion queda centrado en la ranura, con la misma luz a cada lado, y su punta enrasa con el borde superior del alza. Así es como las ves ahora.',
    ads: true, aim: 'wall',
  },
  {
    title: 'Miras desalineadas',
    text: () => 'Cada vez que encaras, las miras suben desalineadas, como ahora: el guion está corrido a la derecha de la ranura y más bajo que el alza. El disparo se va hacia donde se va el guion: a la derecha y bajo. Un desvío pequeño en las miras ya baja la puntuación, y cuanto más lejos está la diana, más: a 25 metros, uno que apenas se nota saca el impacto del diez.',
    ads: true, aim: 'wall', adj: [0.0007, -0.0006],
  },
  {
    title: 'Alinear las miras',
    text: app => (app.touch ? 'Con el arma encarada, y sin levantar el dedo con el que apuntas, apoya un segundo dedo y arrástralo: el guion se mueve hacia donde arrastras.' : 'Con el arma encarada, las teclas W, A, S y D mueven el guion: W lo sube, S lo baja, A lo lleva a la izquierda y D a la derecha.') + ' Hazlo poco a poco hasta ver otra vez el guion centrado en la ranura y enrasado con el alza. Fíjate en cómo se corrige. Alinea siempre las miras antes de llevarlas a la diana.',
    ads: true, aim: 'wall', adj: [0.0007, -0.0006], align: true,
  },
  {
    title: 'Dónde apuntar',
    text: app => app.settings.hold === 'six'
      ? 'El arma está centrada a pie de negro. Con las miras alineadas, sube el arma hasta que el círculo negro quede, entero, justo encima de la punta del guion, dejando ver entre los dos una línea fina de blanco. No tapes el negro con las miras ni lo toques con el guion: si lo ves completo, con esa línea de blanco, y las miras están alineadas, el disparo va al diez.'
      : 'El arma está centrada a centro. Con las miras alineadas, lleva la punta del guion al centro del círculo negro: el disparo va exactamente donde apunta la punta del guion. Las miras tapan la mitad inferior del negro.',
    ads: true, aim: 'hold',
  },
  {
    title: 'Respiración y cansancio',
    text: () => 'Mientras mantienes el arma encarada, la respiración mueve las miras cada vez más. Y pasados unos seis segundos el brazo se cansa: el arma tiembla, como ves ahora, y las miras se desalinean solas. La barra bajo los cartuchos lo marca: primero es verde y se va vaciando mientras apuntas, que es el tiempo en que aún estás bien; cuando se acaba, pasa a naranja y se va llenando con el cansancio, y al final se pone roja. No te eternices apuntando: si el disparo no sale pronto, baja el arma, descansa y vuelve a encarar.',
    ads: true, aim: 'hold', breath: true,
  },
  {
    title: 'El disparo',
    text: app => `Con las miras alineadas y en su sitio, dispara con ${app.touch ? 'el botón rojo de abajo a la derecha, o con un toque corto de un tercer dedo' : 'el botón izquierdo del ratón o con la tecla F'}. El salto del cañón mueve el arma y desalinea las miras: antes del siguiente disparo, vuelve a alinearlas con ${app.touch ? 'el segundo dedo' : 'W, A, S y D'}. Cada disparo seguido sin bajar el arma cansa, y cansado todo cuesta más: baja el arma entre disparos para descansar.`,
    ads: true, aim: 'hold', fire: true, hl: ['KeyF'],
  },
  {
    title: 'Ver la diana',
    text: app => (app.touch ? 'Toca el botón del ojo para ver la diana de cerca y comprobar tus impactos, y otra vez para volver al puesto.' : 'Pulsa V, el botón del ojo, para ver la diana de cerca y comprobar tus impactos, y V otra vez para volver al puesto.') + ' Los anillos valen de uno a diez, y si el agujero toca la línea de un anillo cuenta el de más valor. Arriba tienes el casillero: una casilla con el valor de cada disparo, en orden, junto al número de disparos y el total. Una equis es un disparo fuera de la tarjeta.',
    view: true, hl: ['KeyV'],
  },
  {
    title: 'Cargador, diana nueva y distancia',
    text: app => (app.touch
      ? 'El cargador lleva cinco cartuchos: recarga con el botón del cargador. El botón de la flecha circular pone una diana nueva y deja el casillero a cero. Con las dos flechas acercas o alejas la tarjeta. Y el primer botón abre el menú.'
      : 'El cargador lleva cinco cartuchos: recarga con R, el botón del cargador. T, la flecha circular, pone una diana nueva y deja el casillero a cero. Con Q y E, las dos flechas, o con la rueda del ratón, acercas o alejas la tarjeta. Y Escape, el primer botón, abre el menú, y lo cierra para seguir.')
      + ' Ya puedes practicar.',
    hl: ['KeyR', 'KeyT', 'KeyQ', 'KeyE', 'Escape'],
  },
];

export class Tutorial {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.i = 0;
    this.t = 0; // tiempo en el paso actual
    this.canSpeak = 'speechSynthesis' in window;
    $('tut-prev').onclick = () => this.go(this.i - 1);
    $('tut-next').onclick = () => (this.i === STEPS.length - 1 ? this.exit(true) : this.go(this.i + 1));
    $('tut-exit').onclick = () => this.exit(false);
    const chk = $('tut-audio');
    chk.parentElement.classList.toggle('hidden', !this.canSpeak);
    chk.onchange = () => {
      app.setVoice(chk.checked);
      if (chk.checked) this.speak(); else speechSynthesis.cancel();
    };
  }

  // Abre el tutorial: tarjeta limpia, modo demostración (sin desalineación ni cansancio automáticos)
  start() {
    const app = this.app;
    Audio.initAudio();
    this.active = true;
    app.paused = true; // la entrada del tirador queda bloqueada: el tutorial mueve el arma
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('tutorial').classList.remove('hidden');
    document.body.classList.add('in-tutorial');
    app.shooter.resetTarget();
    app.shooter.demo = true;
    $('tut-audio').checked = !!app.settings.voice;
    this.go(0);
  }

  // Cierra el tutorial y deja al tirador como al empezar. practice: pasa a la práctica; si no, al menú
  exit(practice) {
    const app = this.app, s = app.shooter;
    if (this.canSpeak) speechSynthesis.cancel();
    this.active = false;
    app.viewing = false;
    s.ads = false;
    s.demo = false;
    s.fatigue = 0;
    s.yaw = s.pitch = 0;
    s.sightAdj.x = s.sightAdj.y = 0;
    s.mag = s.weapon.capacity;
    s.resetTarget();
    $('tutorial').classList.add('hidden');
    document.body.classList.remove('in-tutorial');
    document.querySelectorAll('#touch button.hl').forEach(b => b.classList.remove('hl'));
    app.syncTouch();
    if (practice) app.play();
    else { $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); }
  }

  // Va al paso i: texto, postura de partida, botones iluminados y voz
  go(i) {
    if (i < 0 || i >= STEPS.length) return;
    this.i = i;
    this.t = 0;
    this.fired = false;
    const step = STEPS[i], app = this.app, s = app.shooter;
    $('tut-step').textContent = `Tutorial · paso ${i + 1} de ${STEPS.length}`;
    $('tut-title').textContent = step.title;
    $('tut-text').textContent = step.text(app);
    $('tut-prev').disabled = i === 0;
    $('tut-next').textContent = i === STEPS.length - 1 ? 'Practicar' : 'Siguiente →';
    // postura de partida del paso
    app.viewing = !!step.view;
    s.ads = !!step.ads;
    s.reloading = null;
    s.mag = s.weapon.capacity;
    s.recoilPitch = s.recoilYaw = 0;
    s.sightAdj.x = step.adj ? step.adj[0] : 0;
    s.sightAdj.y = step.adj ? step.adj[1] : 0;
    s.updateHUD();
    app.syncTouch();
    // ilumina en la botonera los botones de los que habla el paso
    document.querySelectorAll('#touch button').forEach(b => b.classList.toggle('hl', !!step.hl?.includes(b.dataset.act)));
    this.speak();
  }

  // Lee el paso con la síntesis de voz del navegador (si la voz está activada)
  speak() {
    if (!this.canSpeak) return;
    speechSynthesis.cancel();
    if (!this.app.settings.voice) return;
    const step = STEPS[this.i];
    const u = new SpeechSynthesisUtterance(`${step.title}. ${step.text(this.app)}`);
    u.lang = 'es-ES';
    const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('es'));
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }

  // Flechas: anterior / siguiente · Esc: salir
  onKey(e) {
    if (e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('tut-next').click(); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); this.go(this.i - 1); }
    else if (e.code === 'Escape') this.exit(false);
  }

  // Mantiene la postura del paso en cada fotograma
  update(dt) {
    const step = STEPS[this.i], app = this.app, s = app.shooter;
    this.t += dt;
    const d = app.settings.distance;
    const pitchTo = y => Math.atan((y - EYE) / d);
    if (step.aim === 'wall') {
      // a un lado de la tarjeta, sobre la pared clara del fondo, para ver bien las miras
      s.yaw = -Math.atan(1.5 / d);
      s.pitch = pitchTo(app.cardCenterY);
    } else if (step.aim === 'hold') {
      s.yaw = 0;
      // a pie de negro: bajo el círculo negro, dejando la línea de blanco
      s.pitch = pitchTo(app.cardCenterY - (app.settings.hold === 'six' ? BLACK_RADIUS : 0)) - (app.settings.hold === 'six' ? HOLD_GAP : 0);
    } else {
      s.yaw = 0; s.pitch = 0;
    }
    // respiración: quieta salvo en su paso, donde va al máximo
    s.aimTime = step.breath ? 6 : 0;
    s.fatigue = step.breath ? 0.8 : 0;
    // las miras se alinean solas, despacio, tras una pausa
    if (step.align && this.t > 2.5) {
      const k = Math.exp(-dt * 0.9);
      s.sightAdj.x *= k; s.sightAdj.y *= k;
    }
    if (step.fire && !this.fired) {
      s.sightAdj.x = s.sightAdj.y = 0; // miras alineadas hasta el disparo
      if (this.t > 2 && s.adsT > 0.95) { this.fired = true; s.fire(); }
    }
  }
}
