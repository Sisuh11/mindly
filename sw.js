/* Mindly PWA & Antigravity Engine v2.6 — Cache Shell, Stale-While-Revalidate & Background Sync */
const CACHE = 'mindly-shell-v15';
const DYNAMIC_CACHE = 'mindly-dynamic-v15';

const SHELL = [
  './',
  './index.html',
  './dashboard.html',
  './simulados.html',
  './flashcards.html',
  './mapas.html',
  './mapa.html',
  './chat.html',
  './redacao-ia.html',
  './gamificacao.html',
  './jogos.html',
  './pomodoro.html',
  './planos.html',
  './checkout.html',
  './cronograma.html',
  './caderno-erros.html',
  './simulador-sisu.html',
  './leitor-pdf.html',
  './sisu-data.js',
  './js/modules/caderno-erros.js',
  './js/utils/focus-miniplayer.js',
  './style.css',
  './mapas.css',
  './theme.js',
  './antigravity-engine.js',
  './mindly-games-engine.js',
  './manifest.json',
  './js/storage-adapter.js',
  './storage-adapter.js',
  './firebase-config.js',
  './auth.js',
  './security.js',
  './mapas-ai.js',
  './js/modules/questoes-enem.js',
  './js/modules/chart-loader.js',
  './js/modules/pdf-export-loader.js',
  './js/modules/tri-engine.js',
  './js/modules/adaptive-engine.js',
  './js/modules/global-search.js',
  './js/components/modal-overlay.js',
  './js/workers/antigravity-worker.js',
  './js/utils/selection-toolbar.js',
  './js/utils/noise-generator.js',
  './js/utils/share-deck.js',
  './js/utils/pwa-notifications.js',
  './js/utils/audio-synthesizer.js',
  './js/analytics/learning-reports.js',
  './js/modules/cronograma-adaptativo.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch((err) => {
      console.warn('[SW] Falha ao pré-carregar alguns itens do shell:', err);
    }))
  );
  self.skipWaiting();
});

// Auto-Heal & Purga Total de Caches Antigos (Preserva IndexedDB)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => {
          if (k !== CACHE && k !== DYNAMIC_CACHE) {
            console.log(`[SW v14 Auto-Heal] Purgando cache antigo: ${k}`);
            return caches.delete(k);
          }
        })
      )
    ).then(() => {
      console.log('[SW v14 Auto-Heal] Caches obsoletos eliminados. Dados do IndexedDB preservados.');
      return self.clients.claim();
    })
  );
});

// -------------------------------------------------------------
// PUSH NOTIFICATIONS
// -------------------------------------------------------------
self.addEventListener('push', (event) => {
  const data = event.data?.json() || { title: 'Mindly', body: 'Notificação ativa' };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/assets/logo.png',
      badge: '/assets/logo.png',
      tag: 'mindly-notify',
      requireInteraction: false
    })
  );
});

// -------------------------------------------------------------
// BACKGROUND SYNC API
// -------------------------------------------------------------
self.addEventListener('sync', (event) => {
  if (event.tag === 'antigravity-sync-queue') {
    event.waitUntil(processarFilaBackgroundSync());
  }
});

async function processarFilaBackgroundSync() {
  // Notifica todas as janelas abertas para que o StorageAdapter sincronize com Firestore/Backend
  const allClients = await self.clients.matchAll({ type: 'window' });
  for (const client of allClients) {
    client.postMessage({
      type: 'ANTIGRAVITY_SYNC_TRIGGER',
      timestamp: Date.now()
    });
  }
}

// -------------------------------------------------------------
// ESTRATÉGIAS DE FETCH:
// 1. Cache First com Stale-While-Revalidate para Shell Assets
// 2. Stale-While-Revalidate para Assets dinâmicos (CSS, JS, Fonts, Imagens locais)
// 3. Network First com Fallback para APIs e Documentos
// -------------------------------------------------------------
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Não intercepta chamadas do Firebase Auth, Firestore e Google Cloud APIs
  if (
    url.origin.includes('googleapis.com') ||
    url.origin.includes('firebaseio.com') ||
    url.origin.includes('identitytoolkit') ||
    url.origin.includes('securetoken')
  ) {
    return;
  }

  // 1. App Shell Assets (Cache First com background revalidation)
  const isShellAsset = SHELL.some((asset) => new URL(asset, self.location).href === req.url);
  if (isShellAsset) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cachedResponse = await cache.match(req);
        const fetchPromise = fetch(req)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(req, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 2. Stale-While-Revalidate para recursos estáticos (estilos, fontes, imagens, scripts de CDNs)
  const isStaticResource =
    req.destination === 'style' ||
    req.destination === 'script' ||
    req.destination === 'font' ||
    req.destination === 'image' ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg');

  if (isStaticResource) {
    event.respondWith(
      caches.open(DYNAMIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const revalidate = fetch(req)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
              cache.put(req, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => cached);

        return cached || revalidate;
      })
    );
    return;
  }

  // 3. Navegação HTML: Network com fallback para cache
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(req);
        return cached || cache.match('./index.html');
      })
    );
  }
});
