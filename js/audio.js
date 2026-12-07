// Sonido sintetizado con WebAudio (sin archivos externos).
let ctx = null;
let master = null;
let noiseBuf = null;

// Crea el contexto de audio (o lo reanuda). Hay que llamarlo desde un gesto del usuario: los
// navegadores no dejan sonar nada antes. Prepara también 1,5 s de ruido blanco para los efectos.
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// Ráfaga de ruido filtrado con envolvente (golpes, cuerpo del disparo, chasquidos)
function noise(start, dur, { freq = 3000, q = 0.7, type = 'lowpass', gain = 1, attack = 0.001 }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  src.connect(f).connect(g).connect(master);
  src.start(start, Math.random() * 0.5);
  src.stop(start + dur + 0.05);
}

// Tono con envolvente y, si se da endFreq, barrido de frecuencia
function tone(start, freq, dur, { type = 'sine', gain = 0.3, attack = 0.002, endFreq = null }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

// Disparo de arma corta. loud: volumen relativo (.22 LR = 0.35)
export function gunshot(loud = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const base = 2800;
  noise(t, 0.05, { freq: 9000, type: 'highpass', gain: 0.6 * loud }); // golpe inicial
  noise(t, 0.3, { freq: base, gain: 1.0 * loud });                    // cuerpo
  tone(t, 120, 0.18, { type: 'sine', gain: 0.6 * loud, endFreq: 40 }); // grave
  noise(t + 0.09, 0.6, { freq: base * 0.4, gain: 0.18 * loud, attack: 0.02 }); // eco de la galería
}

// Percutor en vacío (cargador sin cartuchos)
export function dryClick() {
  if (!ctx) return;
  noise(ctx.currentTime, 0.03, { freq: 5000, type: 'bandpass', q: 4, gain: 0.4 });
}

// Recarga: stage 0 al sacar el cargador, 1 al terminar
export function reloadSound(stage = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  noise(t, 0.05, { freq: stage ? 2500 : 1600, type: 'bandpass', q: 3, gain: 0.5 });
  tone(t, stage ? 600 : 300, 0.05, { type: 'triangle', gain: 0.15 });
}
