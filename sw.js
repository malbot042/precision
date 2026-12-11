// Service worker: hace que la aplicación funcione sin conexión.
//
// - Al instalarse guarda en caché todo lo que la aplicación necesita (lista ASSETS).
// - Cada petición prueba primero la red, para servir siempre la última versión cuando hay conexión,
//   y actualiza la caché con la respuesta; si la red falla, responde desde la caché.
// - Al añadir o quitar archivos de la aplicación hay que actualizar ASSETS y subir CACHE,
//   para que la instalación nueva sustituya a la anterior.
const CACHE = 'precision-v12';
const ASSETS = [
  './', 'index.html', 'tutorial.html', 'prs.html', 'prs-guia.html', 'ipsc.html', 'ipsc-guia.html', 'fuego-central.html',
  'reglamento-pistola.html', 'reglamento-fuego.html', 'reglamento-ipsc.html', 'reglamento-prs.html', // un reglamento por disciplina
  'manifest.webmanifest',
  'css/style.css', 'css/prs.css', 'css/ipsc.css', 'css/fuego.css',
  'js/main.js', 'js/shooter.js', 'js/tutorial.js', 'js/tutorial-engine.js', 'js/common.js', 'js/weapon.js', 'js/target.js', 'js/range.js', 'js/audio.js',
  // modalidad PRS
  'js/prs/main.js', 'js/prs/rifle.js', 'js/prs/ballistics.js', 'js/prs/field.js', 'js/prs/steel.js', 'js/prs/model.js', 'js/prs/steps.js',
  // modalidad fuego central
  'js/fuego/main.js', 'js/fuego/steps.js',
  // modalidad IPSC
  'js/ipsc/main.js', 'js/ipsc/shooter.js', 'js/ipsc/targets.js', 'js/ipsc/weapons.js', 'js/ipsc/steps.js',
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
  // imágenes de la guía de IPSC (ipsc-guia.html)
  'docs/ipsc-blancos.jpg', 'docs/ipsc-miras.jpg', 'docs/ipsc-puntorojo.jpg', 'docs/ipsc-magnificador.jpg', 'docs/ipsc-rifle.jpg',
  'docs/ipsc-nshoot.jpg', 'docs/ipsc-movil-blanco.jpg', 'docs/ipsc-resultado.jpg', 'docs/ipsc-telefono.jpg',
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
    // no-cache: revalida siempre con el servidor (el navegador no sirve su copia HTTP sin preguntar), así una
    // versión nueva se ve al recargar aunque el servidor no mande cabeceras de caché
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
