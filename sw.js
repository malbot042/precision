// Service worker: hace que la aplicación funcione sin conexión.
//
// - Al instalarse guarda en caché todo lo que la aplicación necesita (lista ASSETS).
// - Cada petición prueba primero la red, para servir siempre la última versión cuando hay conexión,
//   y actualiza la caché con la respuesta; si la red falla, responde desde la caché.
// - Al añadir o quitar archivos de la aplicación hay que actualizar ASSETS y subir CACHE,
//   para que la instalación nueva sustituya a la anterior.
const CACHE = 'precision-v6';
const ASSETS = [
  './', 'index.html', 'tutorial.html', 'prs.html', 'prs-guia.html', 'manifest.webmanifest',
  'css/style.css', 'css/prs.css',
  'js/main.js', 'js/shooter.js', 'js/tutorial.js', 'js/tutorial-engine.js', 'js/common.js', 'js/weapon.js', 'js/target.js', 'js/range.js', 'js/audio.js',
  // modalidad PRS
  'js/prs/main.js', 'js/prs/rifle.js', 'js/prs/ballistics.js', 'js/prs/field.js', 'js/prs/steel.js', 'js/prs/model.js', 'js/prs/steps.js',
  'vendor/three.module.js', 'vendor/three.core.js',
  'vendor/addons/environments/RoomEnvironment.js', 'vendor/addons/geometries/RoundedBoxGeometry.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'img/logo-sports-center.png', 'img/logo-cife.png', 'img/logo-ciar.png', // logotipos de la pared del fondo
  // imágenes de la guía (tutorial.html)
  'docs/escritorio-tiro.jpg', 'docs/escritorio-diana.jpg', 'docs/movil-tiro.jpg',
  'docs/guia-miras-alineadas.jpg', 'docs/guia-miras-desalineadas.jpg', 'docs/guia-pie-de-negro.jpg',
  'docs/guia-centro.jpg', 'docs/guia-aguante.jpg', 'docs/guia-cansancio.jpg', 'docs/guia-tablero.jpg',
  // imágenes de la guía de PRS (prs-guia.html)
  'docs/prs-campo.jpg', 'docs/prs-visor.jpg', 'docs/prs-reticula.jpg', 'docs/prs-caida.jpg', 'docs/prs-tabla.jpg',
  'docs/prs-torreta.jpg', 'docs/prs-holdover.jpg', 'docs/prs-viento.jpg', 'docs/prs-kyl.jpg', 'docs/prs-movil.jpg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

// borra las cachés de versiones anteriores
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
