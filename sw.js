// Offline-Cache der Power-Liste. Er kümmert sich nur um die eigenen Dateien der App.
// Aufrufe an andere Adressen (die Synchronisation mit api.github.com) lässt er unberührt durch.
// VERSION erhöht .github/workflows/nach-dem-mergen.yml nach jedem Merge (und APP_VERSION in js/app/01-grundlagen.js gleich). Nicht von Hand ändern.
// Neue Dateien unter js/app/ und css/ auch hier in FILES eintragen (gleiche Reihenfolge wie in index.html).
// Die neue VERSION sorgt dafür, dass der Browser den neuen Service Worker installiert und die App
// sich einmal neu lädt. Die Dateien selbst holt der Service Worker immer zuerst aus dem Netz.
const VERSION = '1.75.1-d';
const CACHE = 'powerliste-' + VERSION;
const FILES = [
  './',
  './index.html',
  './css/grundlagen.css',
  './css/bausteine.css',
  './css/karten.css',
  './css/seitenrahmen.css',
  './css/eingabe.css',
  './css/uebersicht.css',
  './css/tagesplan.css',
  './css/notizpanel.css',
  './css/fokus.css',
  './css/popups.css',
  './css/seitenpanel.css',
  './css/ziehen.css',
  './css/anleitung.css',
  './js/store.js',
  './js/sync.js',
  './js/teilen.js',
  './js/app/01-grundlagen.js',
  './js/app/02-wiederholung.js',
  './js/app/03-speichern.js',
  './js/app/04-daten.js',
  './js/app/05-ansichten.js',
  './js/app/06-navigation.js',
  './js/app/07-eingabe.js',
  './js/app/08-popups.js',
  './js/app/09-ziehen.js',
  './js/app/10-ablaeufe.js',
  './js/app/11-overlay.js',
  './js/app/12-sicherung.js',
  './js/app/13-ereignisse.js',
  './js/app/16-fokus.js',
  './js/app/17-pause.js',
  './js/app/18-notizpanel.js',
  './js/app/19-seitenpanel.js',
  './js/app/20-rueckholen.js',
  './js/app/21-teilen.js',
  './js/app/22-menuepanel.js',
  './js/app/23-nachladen.js',
  './js/app/14-start.js',
  './js/app/15-anleitung.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];
// So lange wartet die App auf das Netz, bevor sie die Fassung aus dem Offline-Cache zeigt.
const NETWORK_TIMEOUT_MS = 4000;

// Wichtig für die Daten: Die To-Dos liegen im localStorage, NICHT in diesen Caches.
// Der Service Worker fasst den localStorage nie an. Er löscht nur seine eigenen Caches „powerliste-…“.

// Installieren: alle Dateien frisch aus dem Netz holen ('reload' umgeht den Browser-Cache) und ablegen.
// skipWaiting: die neue Fassung übernimmt sofort, statt zu warten, bis alle Fenster der App zu sind.
self.addEventListener('install', event => {
  const requests = FILES.map(file => new Request(file, { cache: 'reload' }));
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(requests))
      .then(() => self.skipWaiting())
  );
});

// Aktivieren: alte Fassungen der App-Dateien aus dem Cache löschen (nur Caches „powerliste-…“).
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => keys.filter(key => key.startsWith('powerliste-') && key !== CACHE))
      .then(oldKeys => Promise.all(oldKeys.map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Zuerst aus dem Netz (am Browser-Cache vorbei), damit neue Fassungen sofort ankommen,
// auch wenn jemand vergessen hat, VERSION zu erhöhen. Was aus dem Netz kommt, wird im Cache aufgefrischt.
// Ohne Netz (oder wenn es länger als NETWORK_TIMEOUT_MS dauert) kommt die Fassung aus dem Cache.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Das Manifest bekommt die Kurzbefehle aus den eigenen Bereichen (siehe manifestWithShortcuts)
  if (new URL(request.url).pathname.endsWith('/manifest.webmanifest')) {
    event.respondWith(manifestWithShortcuts(request, event));
    return;
  }
  event.respondWith(networkFirst(request, event));
});

// Kurzbefehle am App-Symbol (Android: lange drücken). manifest.webmanifest ist eine feste Datei, die Bereiche
// legt aber jeder selbst an. Deshalb legt die App (js/app/12-sicherung.js, syncShortcuts) die Liste ihrer Bereiche als kleine
// JSON-Datei in einen eigenen Cache, und der Service Worker baut daraus beim Ausliefern des Manifests die
// Kurzbefehle: je Bereich einer, der die App mit ?neu=<Bereich-ID> öffnet (Schnelleingabe in die Sammlung).
// Android prüft das Manifest höchstens einmal am Tag und übernimmt Änderungen, wenn die App zu und WLAN da ist.
// Der Cache-Name beginnt absichtlich NICHT mit „powerliste-“, damit „activate“ ihn nicht wegräumt.
const SHORTCUTS_CACHE = 'kurzbefehle-powerliste';
const SHORTCUTS_FILE = './kurzbefehle.json';
const MAX_SHORTCUTS = 4; // Android zeigt meist nur etwa vier
async function manifestWithShortcuts(request, event) {
  const response = await networkFirst(request, event);
  try {
    const manifest = await response.clone().json();
    const stored = await caches.open(SHORTCUTS_CACHE).then(cache => cache.match(SHORTCUTS_FILE));
    const bereiche = stored ? await stored.json() : null;
    if (!Array.isArray(bereiche) || !bereiche.length) return response;
    manifest.shortcuts = bereiche.slice(0, MAX_SHORTCUTS).map(bereich => ({
      name: 'Neues To-Do in ' + bereich.name,
      short_name: bereich.name,
      description: 'Schnelleingabe in die Sammlung von ' + bereich.name,
      url: './?neu=' + encodeURIComponent(bereich.id),
      icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
    }));
    return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/manifest+json' } });
  } catch (e) {
    return response;
  }
}

function networkFirst(request, event) {
  const fromNetwork = fetch(request, { cache: 'no-cache' }).then(response => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  });
  const fromCache = () => caches.match(request, { ignoreSearch: true })
    .then(cached => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined));

  return new Promise(resolve => {
    let done = false;
    const finish = response => { if (!done && response) { done = true; resolve(response); } };
    // Netz zu langsam: Cache zeigen, falls vorhanden. Das Netz frischt den Cache trotzdem im Hintergrund auf.
    const timer = setTimeout(() => fromCache().then(finish), NETWORK_TIMEOUT_MS);
    fromNetwork
      .then(response => { clearTimeout(timer); finish(response); })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then(cached => finish(cached || Response.error()));
      });
  });
}
