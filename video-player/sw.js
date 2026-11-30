const CACHE_NAME = 'video-player-v12';
const ASSETS_TO_CACHE = [
  './index.html',
  './manifest.json',
  './sw.js',
  './icons/icon.svg',
  './mux-mp4.min.js'
];

// ---- 巨大ファイル用: ページから受け取った File を Range リクエストで小分けに返す ----
const FILES = new Map();
self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'file') FILES.set(d.id, d.file);
  else if (d.type === 'drop') FILES.delete(d.id);
});
async function serveFile(request, id) {
  let file = FILES.get(id);
  if (!file) {
    // SW が再起動されて File を忘れた場合は、ページに再送してもらう
    const cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach((c) => c.postMessage({ type: 'need', id }));
    for (let i = 0; i < 40 && !(file = FILES.get(id)); i++) await new Promise((r) => setTimeout(r, 100));
    if (!file) return new Response('gone', { status: 404 });
  }
  const size = file.size;
  const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  let start = 0, end = size - 1;
  if (m) {
    if (m[1] !== '') { start = Number(m[1]); if (m[2] !== '') end = Number(m[2]); }
    else if (m[2] !== '') start = Math.max(0, size - Number(m[2]));
  }
  if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  end = Math.min(end, size - 1, start + 8 * 1024 * 1024 - 1);
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': file.type || 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Cache-Control': 'no-store',
    },
  });
}

// インストール
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {
        // キャッシュ失敗時はスキップ（ファイルが存在しなくても続行）
        console.log('Some assets could not be cached');
      });
    })
  );
  self.skipWaiting();
});

// アクティベート
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// フェッチ
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  const fm = /\/__file\/([^/]+)\//.exec(new URL(event.request.url).pathname);
  if (fm) { event.respondWith(serveFile(event.request, decodeURIComponent(fm[1]))); return; }

  // 外部URLの動画・音声などはキャッシュしない（容量を食い潰さないため）
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.destination === 'video' || event.request.destination === 'audio' || event.request.destination === 'track') return;

  // ページ本体はネットワーク優先（更新がすぐ届く）、オフライン時のみキャッシュ
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((response) => {
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return response;
      }).catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          return cachedResponse || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // その他のアセットはキャッシュ優先
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        return response;
      }

      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type === 'error') {
          return response;
        }

        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });

        return response;
      }).catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          return cachedResponse || new Response('オフラインです', { status: 503 });
        });
      });
    })
  );
});
