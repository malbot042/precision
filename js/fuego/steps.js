// Tutorial guiado de fuego central (el motor está en ../tutorial-engine.js): la competición, el arma, las dos
// fases, la posición de preparado y las órdenes. Cada paso coloca al tirador y la diana para verlo.
import { EYE, HOLD_GAP } from '../shooter.js';
import { BLACK_RADIUS } from '../target.js';
import { TutorialEngine } from '../tutorial-engine.js';

const CY = 1.6, D = 25; // altura del centro de la diana y distancia (m)

// Cada paso: title, text(app), hl y la postura:
//   card: 'precision' | 'rapid' · face: false = blanco de canto · ads: arma encarada
//   aim: 'wall' (pared, junto a la diana) | 'hold' (punto de puntería) · adj + align: miras desalineadas que se
//   corrigen solas · fire: un disparo · rapid: el blanco gira (2,5 s de canto, 3 de frente) y el arma sube y
//   dispara en cada aparición · view: diana de cerca
const STEPS = [
  {
    title: 'La competición',
    text: app => {
      const n = { full: 6, half: 3, short: 2 }[app.settings.mode];
      return `Fuego central es una prueba de pistola a 25 metros, con una pistola del nueve milímetros. Tiene dos fases de ${n} series de cinco disparos: precisión y tiro rápido${app.settings.sighters ? '; antes de cada fase hay una serie de ensayo, que no cuenta' : ''}. Cada disparo vale de cero a diez. Las órdenes las da el árbitro: «Carguen», para cargar cinco cartuchos, y «Atención»: la serie empieza y, siete segundos después, el blanco gira de frente. A la izquierda tienes la botonera${app.touch ? ' y, abajo a la derecha, el botón de disparo' : ', con la tecla de cada botón'}.`;
    },
    hl: ['Escape', 'KeyT', 'KeyV', 'KeyX', 'KeyR', 'KeyZ', 'KeyF'],
  },
  {
    title: 'La pistola del 9 mm',
    text: app => `Se tira como en la galería de precisión: ${app.touch ? 'el botón de las miras' : 'Z, o el botón derecho del ratón,'} encara, ${app.touch ? 'un segundo dedo' : 'W, A, S y D'} alinea${app.touch ? '' : 'n'} las miras y ${app.touch ? 'el primer dedo apunta' : 'el ratón o las flechas apuntan'}. La diferencia es el arma: el nueve milímetros salta mucho más que el punto veintidós y cada disparo desalinea más las miras. Antes de cada disparo, vuelve a centrar el guion en la ranura, como ves ahora.`,
    card: 'precision', ads: true, aim: 'wall', adj: [0.0008, -0.0006], align: true, hl: ['KeyZ'],
  },
  {
    title: 'Fase de precisión',
    text: app => `La diana de precisión es la de la galería: el negro llega hasta el siete. Tras «Atención», el blanco está siete segundos de canto y se queda de frente 240 segundos: cinco disparos, con tiempo para apuntar con calma y para bajar el arma y descansar. ${app.settings.hold === 'six' ? 'Con el arma centrada a pie de negro, el negro entero sobre el guion, con una línea fina de blanco entre los dos.' : 'Con el arma centrada a centro, la punta del guion al centro del negro.'} La serie acaba con el quinto disparo o con el tiempo; los disparos que no salen cuentan cero.`,
    card: 'precision', ads: true, aim: 'hold', fire: true, hl: ['KeyF'],
  },
  {
    title: 'Fase de tiro rápido',
    text: () => 'La diana de tiro rápido es toda negra, con anillos del cinco al diez; el diez mide diez centímetros. Tras «Atención», el blanco está siete segundos de canto y gira de frente durante tres, cinco veces. En cada aparición: sube el arma, apunta al centro y dispara antes de que vuelva a girar. Un disparo en cada aparición: si sale un segundo, se anula el impacto de más valor de los dos y se restan dos puntos; el que sale con el blanco de canto se pierde.',
    card: 'rapid', rapid: true,
  },
  {
    title: 'Posición de preparado',
    text: () => 'Mientras el blanco está de canto, el arma va bajada: es la posición de preparado, con el brazo a cuarenta y cinco grados como mucho. No encares hasta que el blanco empiece a girar. Si ya estás encarado cuando gira, la primera vez es un aviso y la serie se repite, contando los cinco impactos más bajos de las dos; la segunda, además, dos puntos menos; y la tercera, descalificación.',
    card: 'rapid', face: false,
  },
  {
    title: 'Órdenes, diana y resultado',
    text: app => `${app.touch ? 'El botón del cronómetro' : 'X, el botón del cronómetro,'} pide «Carguen» y empieza la serie que toca. Arriba, el tablero: fase y serie, tiempo, último disparo, puntos de la serie y total; debajo, qué toca hacer y el casillero con la serie en curso y la anterior. Entre series, ${app.touch ? 'el botón del ojo' : 'V, el botón del ojo,'} enseña la diana de cerca, como ahora. ${app.touch ? 'La flecha circular' : 'T, la flecha circular,'} empieza otra competición. Al terminar sale el resultado: cada fase, el total, los dieces y tu mejor marca. Ya puedes competir.`,
    card: 'precision', view: true, hl: ['KeyX', 'KeyV', 'KeyT', 'Escape'],
  },
];

export class FuegoTutorial extends TutorialEngine {
  constructor(app) { super(app, STEPS); }

  // Deja al tirador y la diana como estaban en la competición
  reset() {
    const app = this.app, s = app.shooter;
    app.viewing = false;
    s.ads = false;
    s.fatigue = 0;
    s.yaw = s.pitch = 0;
    s.sightAdj.x = s.sightAdj.y = 0;
    s.mag = s.weapon.capacity;
    app.syncCard();
    app.refresh();
  }

  prepare(step) {
    const app = this.app, s = app.shooter;
    app.viewing = !!step.view;
    app.setCard(step.card || 'precision');
    app.setFace(step.face !== false && !step.rapid, true);
    s.ads = !!step.ads;
    s.reloading = null;
    s.mag = s.weapon.capacity;
    s.recoilPitch = s.recoilYaw = 0;
    s.sightAdj.x = step.adj ? step.adj[0] : 0;
    s.sightAdj.y = step.adj ? step.adj[1] : 0;
    this.shotN = -1;
    s.updateHUD();
  }

  pose(step, dt) {
    const app = this.app, s = app.shooter;
    const pitchTo = y => Math.atan((y - EYE) / D);
    const six = app.cardPhase === 'precision' && app.settings.hold === 'six';
    if (step.aim === 'wall') { s.yaw = -Math.atan(1.5 / D); s.pitch = pitchTo(CY); }
    else if (step.aim === 'hold' || step.rapid) { s.yaw = 0; s.pitch = pitchTo(CY - (six ? BLACK_RADIUS : 0)) - (six ? HOLD_GAP : 0); }
    else { s.yaw = 0; s.pitch = 0; }
    s.aimTime = 0;
    s.fatigue = 0;
    if (step.align && this.t > 2.5) {
      const k = Math.exp(-dt * 0.9);
      s.sightAdj.x *= k; s.sightAdj.y *= k;
    }
    if (step.fire && !this.fired) {
      s.sightAdj.x = s.sightAdj.y = 0;
      if (this.t > 2 && s.adsT > 0.95) { this.fired = true; s.fire(); }
    }
    if (step.rapid) {
      // ciclo de 6 s: de canto hasta 2,5 s, de frente hasta 5,5; el arma sube al girar y dispara al segundo
      const c = this.t % 6, n = Math.floor(this.t / 6), face = c >= 2.5 && c < 5.5;
      if (face !== app.facing) app.setFace(face);
      s.ads = face && c >= 2.7;
      if (face && c > 3.6 && s.adsT > 0.95 && this.shotN !== n) {
        this.shotN = n;
        if (n % 3 === 0) app.shooter.resetTarget(); // cada pocas vueltas, diana limpia
        s.sightAdj.x = s.sightAdj.y = 0;
        s.fire();
      }
    }
  }
}
