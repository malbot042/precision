// Motor de los tutoriales guiados: panel de texto, voz, Anterior / Siguiente / Salir y botones iluminados.
// Cada modalidad lo extiende con sus pasos y con tres ganchos:
//   prepare(step)   postura de partida al entrar en un paso
//   pose(step, dt)  mantiene la postura en cada fotograma (this.t = segundos en el paso)
//   reset()         deja al tirador como al empezar, al salir
// Cada paso: title, text(app) y hl (botones de la botonera, por su data-act, que se iluminan); el resto de
// campos los interpreta la modalidad. La app aporta paused, settings.voice, setVoice(), syncTouch(), play()
// y shooter.resetTarget().
import * as Audio from './audio.js';
import { $ } from './common.js';

export class TutorialEngine {
  constructor(app, steps) {
    this.app = app;
    this.steps = steps;
    this.active = false;
    this.i = 0;
    this.t = 0; // tiempo en el paso actual
    this.canSpeak = 'speechSynthesis' in window;
    $('tut-prev').onclick = () => this.go(this.i - 1);
    $('tut-next').onclick = () => (this.i === this.steps.length - 1 ? this.exit(true) : this.go(this.i + 1));
    $('tut-exit').onclick = () => this.exit(false);
    const chk = $('tut-audio');
    chk.parentElement.classList.toggle('hidden', !this.canSpeak);
    chk.onchange = () => {
      app.setVoice(chk.checked);
      if (chk.checked) this.speak(); else speechSynthesis.cancel();
    };
  }

  // Ganchos de la modalidad (ver la cabecera)
  prepare() {}
  pose() {}
  reset() {}

  // Abre el tutorial: blancos limpios y la entrada del tirador bloqueada (el tutorial mueve el arma)
  start() {
    const app = this.app;
    Audio.initAudio();
    this.active = true;
    app.paused = true;
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('tutorial').classList.remove('hidden');
    document.body.classList.add('in-tutorial');
    app.shooter.resetTarget();
    app.shooter.demo = true;
    $('tut-audio').checked = !!app.settings.voice;
    this.go(0);
  }

  // Cierra el tutorial. practice: pasa a la práctica; si no, al menú
  exit(practice) {
    const app = this.app;
    if (this.canSpeak) speechSynthesis.cancel();
    this.active = false;
    app.shooter.demo = false;
    this.reset();
    app.shooter.resetTarget();
    $('tutorial').classList.add('hidden');
    document.body.classList.remove('in-tutorial');
    document.querySelectorAll('#touch .hl').forEach(b => b.classList.remove('hl'));
    app.syncTouch();
    if (practice) app.play();
    else { $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); }
  }

  // Va al paso i: texto, postura de partida, botones iluminados y voz
  go(i) {
    if (i < 0 || i >= this.steps.length) return;
    this.i = i;
    this.t = 0;
    this.fired = false;
    const step = this.steps[i], app = this.app;
    $('tut-step').textContent = `Tutorial · paso ${i + 1} de ${this.steps.length}`;
    $('tut-title').textContent = step.title;
    $('tut-text').textContent = step.text(app);
    $('tut-prev').disabled = i === 0;
    $('tut-next').textContent = i === this.steps.length - 1 ? 'Practicar' : 'Siguiente →';
    this.prepare(step);
    app.syncTouch();
    document.querySelectorAll('#touch button').forEach(b => b.classList.toggle('hl', !!step.hl?.includes(b.dataset.act)));
    // controles que no son botones (las ruedas de las torretas en PRS): data-hl con sus códigos, separados por espacios
    document.querySelectorAll('#touch [data-hl]').forEach(w => w.classList.toggle('hl', w.dataset.hl.split(' ').some(k => step.hl?.includes(k))));
    this.speak();
  }

  // Lee el paso con la síntesis de voz del navegador (si la voz está activada)
  speak() {
    if (!this.canSpeak) return;
    speechSynthesis.cancel();
    if (!this.app.settings.voice) return;
    const step = this.steps[this.i];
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

  update(dt) {
    this.t += dt;
    this.pose(this.steps[this.i], dt);
  }
}
