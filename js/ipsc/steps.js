// Tutorial de la modalidad IPSC: pasos, texto y demostraciones (el arma apunta y dispara sola).
//
// Campos de cada paso (además de title, text y hl, ver js/tutorial-engine.js):
//   scope: encarado · seq: lista de { at, aim: [id, x, y], fire } — a los `at` segundos apunta a ese punto del blanco
//   (coordenadas locales de la tarjeta, origen en el centro del borde inferior; en metales, del eje de giro) y,
//   con fire, dispara en cuanto puede · follow: sigue al móvil y le dispara (hasta 2 veces) cuando asoma
//   quick: dispara sin esperar a que se asiente la puntería (pareja rápida sobre el mismo punto)
//   real: con dispersión y miras que saltan (sin `demo`), para enseñar qué pasa al disparar deprisa
import * as THREE from 'three';
import { TutorialEngine } from '../tutorial-engine.js';
import { EYE } from './shooter.js';

const STEPS = [
  {
    title: 'La galería y los blancos',
    text: app => `Estás en la galería, de pie en el puesto, con los blancos de IPSC a ${app.settings.distance} metros. De izquierda a derecha: una tarjeta IPSC; otra con un no-shoot blanco delante que tapa media tarjeta; una batería de tarjeta, no-shoot y tarjeta, una encima de otra; una placa metálica; un popper amarillo; y un bidón azul con una tarjeta móvil escondida detrás. ${app.touch ? 'Con los botones de las flechas' : 'Con Q y E o la rueda del ratón'} acercas o alejas los blancos, de 5 a 25 metros.`,
    seq: [{ at: 0, aim: ['b1', 0, 0.9] }], hl: ['KeyQ', 'KeyE'],
  },
  {
    title: 'Encarar y apuntar',
    text: app => `${app.touch ? 'Toca el botón de encarar' : 'Mantén el botón derecho del ratón, o pulsa Z,'} para llevar el arma a la cara: solo encarado puedes disparar. Apuntas ${app.touch ? 'arrastrando un dedo' : 'con el ratón o las flechas'}, encarado o no. En el menú eliges el arma, pistola o mini rifle del .22, y las miras: abiertas o punto rojo. ${app.settings.sight === 'dot' ? 'Con punto rojo, pon el punto en el blanco: el disparo va ahí.' : 'Con miras abiertas, centra el guion en la ranura del alza y ponlo en el blanco.'}`,
    scope: true, seq: [{ at: 0, aim: ['t1', 0, 0.38] }], hl: ['KeyZ'],
  },
  {
    title: 'Zonas de la tarjeta',
    text: () => 'La tarjeta IPSC tiene tres zonas marcadas con línea discontinua: la A en el centro, la C alrededor y la D por fuera. Con el .22, que puntúa como factor menor, la A vale 5 puntos, la C 3 y la D 1. Si el agujero toca la línea, vale la zona mejor. En cada tarjeta cuentan los dos mejores impactos. Mira: una A, una C y una D.',
    scope: true, seq: [
      { at: 0, aim: ['t1', 0, 0.4], fire: true },
      { at: 1.6, aim: ['t1', 0.11, 0.3], fire: true },
      { at: 3.2, aim: ['t1', 0.19, 0.27], fire: true },
    ],
  },
  {
    title: 'Velocidad y precisión',
    text: app => app.settings.sight === 'dot'
      ? 'Con punto rojo, el disparo va donde está el punto: tras el disparo el arma salta y el punto vuelve. Si disparas antes de que vuelva, el tiro se va. El magnificador de tres aumentos, ' + (app.touch ? 'con su botón' : 'con M') + ', acerca la imagen para los blancos lejanos, pero tarda más en volver a encontrar el blanco.'
      : 'Con miras abiertas, tras cada disparo el guion salta en la ranura y vuelve solo en un instante. Si disparas antes de que vuelva a estar centrado, el tiro se va. Así se ve: dos disparos muy seguidos, el segundo se abre; dos con su pausa, los dos juntos. El mini rifle se recupera antes que la pistola.',
    scope: true, seq: [
      { at: 0.6, aim: ['t1', 0, 0.4], fire: true },
      { at: 1.0, aim: ['t1', 0, 0.4], fire: true, quick: true },
      { at: 2.6, aim: ['t1', 0, 0.4], fire: true },
      { at: 3.4, aim: ['t1', 0, 0.4], fire: true },
    ], real: true, hl: ['KeyM'],
  },
  {
    title: 'El no-shoot',
    text: () => 'El no-shoot, blanco, es un blanco que no se debe tocar: cada impacto en él resta 10 puntos. Además el cartón no se atraviesa: la bala que toca el no-shoot se queda en él aunque detrás esté la tarjeta. En la segunda tarjeta el no-shoot tapa la mitad: apunta a la parte que queda libre. Mira: una A por la parte libre y un disparo al no-shoot.',
    scope: true, seq: [
      { at: 0, aim: ['t2', -0.04, 0.4], fire: true },
      { at: 1.8, aim: ['ns2', 0.05, 0.4], fire: true },
    ],
  },
  {
    title: 'La batería',
    text: () => 'La batería son tres cartones uno encima de otro: tarjeta abajo, no-shoot en medio y tarjeta arriba, solapados. Hay que dar dos veces en cada tarjeta sin tocar el no-shoot, que tapa sus bordes: busca la parte de la A que queda libre, abajo en la tarjeta de arriba y arriba en la de abajo.',
    scope: true, seq: [
      { at: 0, aim: ['b2', 0, 0.36], fire: true },
      { at: 1.6, aim: ['b1', 0, 0.34], fire: true },
    ],
  },
  {
    title: 'Metales y móvil',
    text: () => 'Los metales hay que tirarlos: cuentan 5 puntos si caen y un Miss si quedan en pie. El popper amarillo, al caer, suelta la tarjeta móvil: sale de detrás del bidón, oscila de un lado a otro y vuelve a esconderse. Dispárale cuando asome. Es un blanco que desaparece: si no le das, no cuenta como Miss. El bidón es duro: la bala no lo atraviesa.',
    scope: true, seq: [
      { at: 0, aim: ['plate', 0, 0.1], fire: true },
      { at: 1.6, aim: ['popper', 0, 0.62], fire: true },
    ], follow: 2.6,
  },
  {
    title: 'Temporizador y Hit Factor',
    text: app => `${app.touch ? 'El botón del cronómetro' : 'X'} pone blancos nuevos y arranca el temporizador: espera el pitido y tira. El casillero apunta la zona y el tiempo de cada disparo. Al terminar, ${app.touch ? 'con el mismo botón' : 'con X'} o dos segundos después de completar los blancos, sale el resultado: A, C, D, Miss y no-shoot de cada blanco, los puntos, el tiempo del último disparo y el Hit Factor, puntos por segundo, que es lo que gana en IPSC. ${app.touch ? 'El botón del cargador' : 'R'} recarga y ${app.touch ? 'la flecha circular' : 'T'} pone blancos nuevos.`,
    seq: [{ at: 0, aim: ['t2', 0, 0.3] }], hl: ['KeyX', 'KeyR', 'KeyT'],
  },
];

export class IpscTutorial extends TutorialEngine {
  constructor(app) { super(app, STEPS); }

  // Dirección (yaw, pitch) hacia un punto (x, y) de un blanco, en sus coordenadas locales
  aimAt(id, x, y) {
    const s = this.app.targets.targets.find(t => t.id === id);
    const o = s.paper || s.pivot;
    o.updateWorldMatrix(true, false); // un metal recién levantado aún no tiene la matriz al día
    const p = o.localToWorld(new THREE.Vector3(x, y, 0));
    return { yaw: Math.atan2(-p.x, -p.z), pitch: Math.atan2(p.y - EYE, Math.hypot(p.x, p.z)) };
  }

  reset() {
    const s = this.app.shooter;
    s.ads = false; s.adsHold = false; s.mag = false;
    s.yaw = 0; s.pitch = -0.05;
    s.updateHUD();
  }

  prepare(step) {
    const app = this.app, s = app.shooter;
    app.resetTargets();
    s.rounds = s.weapon.capacity; s.reloading = null;
    s.ads = !!step.scope;
    s.demo = !step.real;
    s.mag = false;
    s.recoilPitch = s.recoilYaw = 0;
    this.done = new Set();
    this.moverShots = 0;
    app.updateScore();
  }

  pose(step, dt) {
    const s = this.app.shooter;
    let cur = null;
    (step.seq || []).forEach((e, i) => { if (this.t >= e.at) cur = { e, i }; });
    if (step.follow && this.t >= step.follow) {
      // sigue al móvil y le dispara cuando asoma
      const mv = this.app.targets.mover, swing = mv.paper.parent;
      const rot = swing.rotation.z;
      const a = this.aimAt('mover', rot > 0 ? 0.05 : -0.05, 0.38); // a la mitad de la tarjeta que ya asoma
      s.yaw = a.yaw; s.pitch = a.pitch;
      if (this.moverShots < 2 && this.t >= step.follow + 0.35 && Math.abs(rot) > 0.32 && s.canFire() && s.time - s.lastShot > 0.5) { s.fire(); this.moverShots++; }
      return;
    }
    if (!cur) return;
    const a = this.aimAt(...cur.e.aim);
    s.yaw = a.yaw; s.pitch = a.pitch;
    // dispara con la puntería ya asentada (la cámara se mueve en el fotograma siguiente)
    if (cur.e.fire && !this.done.has(cur.i) && this.t >= cur.e.at + (cur.e.quick ? 0 : 0.35) && s.canFire()) {
      const before = s.lastShot;
      s.fire();
      if (s.lastShot !== before) this.done.add(cur.i);
    }
  }
}
