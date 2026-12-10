// Tutorial de la modalidad PRS: pasos y posturas de demostración (el motor está en ../tutorial-engine.js).
import * as THREE from 'three';
import { TutorialEngine } from '../tutorial-engine.js';
import { dropMil } from './ballistics.js';

const f1 = v => v.toFixed(1).replace('.', ',');
// Frases que cambian con la posición de tiro
const PUESTO = {
  prone: 'Tiras tendido sobre una esterilla, con la carabina apoyada en su bípode.',
  bench: 'Tiras sentado ante una mesa de tiro, con la carabina apoyada en su bípode sobre la mesa.',
  tripod: 'Tiras de pie, con la carabina sujeta en la cabeza de un trípode.',
};
const PULSO = {
  prone: 'Tendido y con bípode la cruz está casi quieta. Con el blanco lejos y muchos aumentos se nota un leve temblor y la respiración: al inspirar sube, al espirar vuelve y luego hay una pausa con la cruz quieta.',
  bench: 'En la mesa y con bípode la cruz está casi quieta. Con el blanco lejos y muchos aumentos se nota un leve temblor y la respiración: al inspirar sube, al espirar vuelve y luego hay una pausa con la cruz quieta.',
  tripod: 'De pie con trípode la cruz se mueve más que tendido: con el blanco lejos y muchos aumentos el cuerpo se balancea un poco, tiembla levemente y la respiración la sube y la baja.',
};

// Cada paso: title, text(app), hl (botones que se iluminan) y la postura:
//   scope: mirando por el visor · zoom: aumentos (zoomTo: los cambia a mitad del paso)
//   aim: [id del blanco, placa] · hold: mil que se sube la cruz sobre el blanco (corrección con la retícula)
//   elev: 'table' (la de la tabla de tiro para ese blanco), un número o nada (0) · dialAt: segundos hasta marcarla
//   wind: viento fijo { speed, dir } (si no, en calma) · fire: dispara a los segundos indicados
//   dope: tabla de tiro abierta · breath: respiración visible
const STEPS = [
  {
    title: 'El puesto de tiro',
    text: app => `Estás en un campo de tiro con una carabina de cerrojo del .22 y un visor de 4 a 16 aumentos. ${PUESTO[app.settings.pos]} En el menú puedes elegir la posición: tendido, en mesa o de pie con trípode. Delante hay blancos de acero a 25, 50, 75, 100, 150 y 200 metros, cada uno con su cartel de distancia, y dos baterías de placas cada vez más pequeñas, a 50 y a 100 metros. Las banderas marcan el viento. ${app.touch ? 'A la izquierda tienes la barra de botones; a la derecha, las torretas del visor y el botón rojo de disparo.' : 'Cada botón lleva escrita su tecla, y abajo hay una leyenda con los controles.'}`,
    hl: ['Escape', 'KeyT', 'KeyC', 'KeyQ', 'KeyE', 'KeyR', 'KeyZ'],
  },
  {
    title: 'Mirar por el visor',
    text: app => `${app.touch ? 'Toca el botón de la cruz, el último de la barra,' : 'Mantén pulsado el botón derecho del ratón, o pulsa Z,'} para mirar por el visor. Solo mirando por el visor puedes disparar. Para apuntar, ${app.touch ? 'arrastra un dedo por la pantalla' : 'mueve el ratón o usa las flechas'}: sin visor giras la carabina hacia el blanco, y con visor mueves la cruz para afinar. Con ${app.touch ? 'los botones de la lupa' : 'la rueda del ratón, o con Q y E,'} cambias los aumentos: pocos para buscar el blanco y muchos para afinar.`,
    scope: true, zoom: 4, zoomTo: [2.5, 12], aim: ['g100', 0], hl: ['KeyZ', 'KeyQ', 'KeyE'],
  },
  {
    title: 'La retícula en mil',
    text: () => 'La retícula está graduada en mil, o milirradianes: un mil es un centímetro a diez metros, diez centímetros a cien y veinte a doscientos. Las marcas de la cruz van cada medio mil, con números cada dos. Está en el primer plano focal: aumente lo que aumente, un mil mide siempre lo mismo sobre el blanco. Fíjate en el gong de cien metros: mide dos mil, de la cruz a la segunda marca.',
    scope: true, zoom: 12, aim: ['g100', 0],
  },
  {
    title: 'El cero y la caída',
    text: () => `La carabina tiene el cero a 50 metros: con las torretas a cero, la bala va donde marca la cruz a esa distancia. Más lejos, la bala del .22, que es lenta, cae mucho: a 100 metros, unos ${f1(dropMil(100))} mil, más de veinte centímetros. Mira: la cruz está en el centro del gong de cien metros, sin corregir nada, y el disparo levanta polvo por debajo.`,
    scope: true, zoom: 12, aim: ['g100', 0], fire: 2.5,
  },
  {
    title: 'La tabla de tiro',
    text: app => `La tabla de tiro dice cuántos mil hay que corregir a cada distancia con esta munición. Ábrela con ${app.touch ? 'el botón de la libreta' : 'la tecla C o el botón de la libreta'}. La primera columna es la elevación: lo que hay que subir el impacto. La segunda, la deriva por cada metro por segundo de viento cruzado.`,
    scope: true, zoom: 12, aim: ['g100', 0], dope: true, hl: ['KeyC'],
  },
  {
    title: 'Marcar la torreta',
    text: app => `La forma más precisa de corregir es la torreta de elevación: cada clic sube el impacto una décima de mil. Arriba, debajo del tablero, tienes la rueda de la elevación, con visor o sin él: ${app.touch ? 'arrástrala hacia la derecha para subir o hacia la izquierda para bajar' : 'gírala con W para subir y S para bajar'} hasta marcar la elevación de la tabla para 100 metros, ${f1(dropMil(100))} mil. Lo que llevas marcado se lee encima de la rueda. Ahora, con la cruz en el centro del gong, el disparo da en el acero: escucha el golpe, que llega un poco después. Si activas la torreta inteligente, ${app.touch ? 'con su botón' : 'con B'}, al mirar por el visor mide la distancia a lo que hay bajo la cruz y te dice cuánto marcar en elevación y en deriva, y cuántos clics te faltan; también te enseña el viento: hacia dónde sopla, a qué velocidad y de qué hora viene.`,
    scope: true, zoom: 12, aim: ['g100', 0], elev: 'table', dialAt: 1.5, fire: 5, hl: ['KeyW', 'KeyS', 'KeyB'],
  },
  {
    title: 'Corregir con la retícula',
    text: () => `Cuando no hay tiempo de tocar la torreta se corrige con la retícula. Con la torreta a cero, en vez de poner la cruz sobre el blanco, pon encima la marca que queda ${f1(dropMil(100))} mil por debajo, entre la segunda y la tercera: la cruz queda alta y la bala, al caer, da en el gong. Los puntos de debajo de la cruz sirven igual para el viento.`,
    scope: true, zoom: 12, aim: ['g100', 0], hold: 'table', fire: 3,
  },
  {
    title: 'El viento',
    text: app => `El viento empuja la bala hacia donde sopla, y cuanto más lejos, más. Las banderas te lo dicen: cuanto más tendido está el paño, más fuerte sopla. El anemómetro, ${app.touch ? 'con el botón del viento' : 'con V'}, lo mide donde estás: velocidad, de qué hora viene y cuánto es cruzado; aparece bajo la rueda de la elevación, solo sin mirar por el visor y con la torreta inteligente apagada, que ya lleva el viento. Ahora sopla hacia la derecha a unos tres metros por segundo y, con la elevación bien marcada para 150 metros, el disparo se va a la derecha del gong. Corrige con la torreta de deriva, con la rueda vertical de arriba a la derecha, ${app.touch ? 'arrastrándola hacia arriba para llevar el impacto a la derecha o hacia abajo para llevarlo a la izquierda' : 'A hacia la izquierda y D hacia la derecha'}, o apuntando hacia el lado del que viene el viento. La tabla de tiro te da cuántos mil por cada metro por segundo.`,
    scope: true, zoom: 10, aim: ['g150', 0], elev: 'table', wind: { speed: 3, dir: 0 }, fire: 3, hl: ['KeyA', 'KeyD', 'KeyV'],
  },
  {
    title: 'Respiración y disparo',
    text: app => `${PULSO[app.settings.pos]} Mantén el arma a nivel: el nivel, ${app.touch ? 'con su botón' : 'con N'}, enciende una luz verde si está a nivel y roja si está inclinada. Si la inclinas, la elevación marcada se va hacia ese lado. Se inclina ${app.touch ? 'girando dos dedos sobre la pantalla' : 'con Mayús y las flechas izquierda y derecha'}. Dispara en la pausa entre respiraciones, con la cruz quieta sobre el blanco, ${app.touch ? 'con el botón rojo o con un toque corto de un segundo dedo' : 'con el botón izquierdo del ratón o con F'}. Tras cada disparo se acciona el cerrojo: hay casi un segundo hasta el siguiente. El cargador lleva diez cartuchos; recarga con ${app.touch ? 'el botón del cargador' : 'R'}; al recargar apartas el ojo del visor y el arma se mueve, así que tendrás que volver a mirar por el visor y buscar el blanco. Cuanto más lejos está el blanco y más aumentos llevas, más se nota el temblor.`,
    scope: true, zoom: 10, aim: ['g75', 0], elev: 'table', breath: true, fire: 4, hl: ['KeyF', 'KeyR', 'KeyN'],
  },
  {
    title: 'Placas KYL y tablero',
    text: app => `Las baterías KYL, «conoce tus límites», tienen cuatro placas de dos, uno y medio, uno y medio mil. Como en el reglamento de PRS, cada placa vale un punto, sea grande o pequeña: el reto es saber hasta dónde llegas. En el tablero ves la distancia del último disparo, en verde si acertó y en rojo si falló, los disparos, los impactos, los puntos, la cuenta atrás y los cartuchos que te quedan. ${app.touch ? 'El botón de la flecha circular' : 'T'} limpia los blancos y pone el marcador a cero. Para tirar contra reloj, fija una cuenta atrás en el menú y arráncala ${app.touch ? 'con el botón del cronómetro' : 'con X'}: cada vez se monta una etapa nueva, con uno a tres blancos a cada distancia y tantos disparos como blancos, y cada placa vale un punto, como en las competiciones. Ya puedes practicar.`,
    scope: true, zoom: 16, aim: ['k100', 2], elev: 'table', fire: 3, hl: ['KeyT', 'KeyX'],
  },
];

export class PrsTutorial extends TutorialEngine {
  constructor(app) { super(app, STEPS); }

  // Dirección (yaw, pitch) hacia el centro de una placa
  aimAt(id, i = 0) {
    const p = this.app.steel.plates.filter(q => q.target.id === id)[i];
    const pos = p.plate.getWorldPosition(new THREE.Vector3());
    return { yaw: Math.atan2(-pos.x, -pos.z), pitch: Math.atan2(pos.y - this.app.shooter.eye, Math.hypot(pos.x, pos.z)), d: p.d };
  }

  reset() {
    const app = this.app, s = app.shooter;
    s.ads = false; s.adsHold = false;
    s.zoom = 8; s.drawScope();
    app.clearStage();
    s.elev = s.wind = 0;
    s.yaw = s.pitch = 0; s.randomCant(); // fuera del tutorial el arma no queda a nivel (cada paso la pone a 0)
    s.breathDemo = false;
    s.rounds = s.weapon.capacity; s.reloading = null;
    app.windOverride = null;
    app.toggleDope(false);
    s.updateHUD();
  }

  prepare(step) {
    const app = this.app, s = app.shooter;
    s.ads = !!step.scope;
    s.reloading = null;
    s.rounds = s.weapon.capacity;
    s.recoilPitch = s.recoilYaw = 0;
    s.breathDemo = !!step.breath;
    if (step.zoom && s.zoom !== step.zoom) { s.zoom = step.zoom; s.drawScope(); }
    s.elev = 0; s.wind = 0; s.cant = 0;
    if (step.elev === 'table' && !step.dialAt) s.elev = this.tableElev(step);
    app.windOverride = step.wind || { speed: 0, dir: 0 };
    app.toggleDope(!!step.dope);
    s.updateHUD();
  }

  tableElev(step) { return Math.round(dropMil(this.aimAt(...step.aim).d) * 10) / 10; }

  pose(step, dt) {
    const s = this.app.shooter;
    if (step.aim) {
      const a = this.aimAt(...step.aim);
      const hold = step.hold === 'table' ? dropMil(a.d) / 1000 : 0;
      s.yaw = a.yaw; s.pitch = a.pitch + hold;
    } else { s.yaw = 0; s.pitch = 0; }
    if (step.zoomTo && this.t > step.zoomTo[0] && s.zoom !== step.zoomTo[1]) { s.zoom = step.zoomTo[1]; s.drawScope(); s.updateHUD(); }
    // marca la torreta clic a clic, a unos 8 clics por segundo
    if (step.elev === 'table' && step.dialAt && this.t > step.dialAt) {
      const goal = this.tableElev(step);
      this.dialAcc = (this.dialAcc || 0) + dt;
      while (this.dialAcc > 0.12 && s.elev < goal - 1e-6) { this.dialAcc -= 0.12; s.dial(1, 0); }
    }
    if (step.fire && !this.fired && this.t > step.fire && s.adsT > 0.95 && !(s.breathNow > 0.01)) { this.fired = true; s.fire(); } // dispara en la pausa
  }
}
