/* ==========================================================================
   Service Worker - Soundboard Drama Natal GKSBS Sumberhadi
   Menyimpan aplikasi & seluruh file audio di cache perangkat (Offline Ready)
   dengan dukungan HTTP Range Request (206 Partial Content) untuk <audio>.
   ========================================================================== */

const APP_CACHE = "soundboard-app-v1";
const AUDIO_CACHE = "soundboard-audio-v1";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/dramas.js",
  "./js/audio-engine.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

function isAudioRequest(url) {
  return /\.(mp3|mpeg|wav|ogg|m4a)$/i.test(url.pathname);
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(APP_CACHE).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== APP_CACHE && key !== AUDIO_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

async function buildRangeResponse(cachedResponse, rangeHeader) {
  const buffer = await cachedResponse.arrayBuffer();
  const total = buffer.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);

  if (!match) {
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": cachedResponse.headers.get("Content-Type") || "audio/mpeg",
        "Content-Length": String(total),
        "Accept-Ranges": "bytes"
      }
    });
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;

  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": "bytes */" + total
      }
    });
  }

  const chunk = buffer.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cachedResponse.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": "bytes " + start + "-" + end + "/" + total,
      "Content-Length": String(chunk.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}

async function handleAudioFetch(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cleanUrl = request.url;
  const rangeHeader = request.headers.get("range");

  // 1. Cek cache lokal dulu (tidak minta ulang ke server jika sudah tersimpan)
  let cached = await cache.match(cleanUrl, { ignoreSearch: false });

  if (!cached) {
    // Ambil file utuh (status 200) tanpa header Range agar bisa disimpan di Cache Storage
    const networkResponse = await fetch(new Request(cleanUrl, { method: "GET" }));
    if (networkResponse && networkResponse.status === 200) {
      await cache.put(cleanUrl, networkResponse.clone());
      cached = networkResponse;
    } else {
      return networkResponse;
    }
  }

  if (rangeHeader) {
    return buildRangeResponse(cached, rangeHeader);
  }
  return cached;
}

async function handleAppFetch(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    // Network-First: ambil pembaruan terbaru jika online, lalu perbarui cache
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.status === 200 && request.method === "GET") {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (_err) {
    // Offline fallback dari cache perangkat
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    if (request.mode === "navigate") {
      return cache.match("./index.html");
    }
    throw _err;
  }
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (isAudioRequest(url)) {
    event.respondWith(handleAudioFetch(request));
    return;
  }

  event.respondWith(handleAppFetch(request));
});

async function notifyClients(payload) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  clients.forEach(function (client) {
    client.postMessage(payload);
  });
}

self.addEventListener("message", function (event) {
  const data = event.data;
  if (!data || data.type !== "CACHE_ALL_AUDIO" || !Array.isArray(data.urls)) {
    return;
  }

  event.waitUntil(
    (async function () {
      const cache = await caches.open(AUDIO_CACHE);
      const uniqueUrls = Array.from(new Set(data.urls));
      const total = uniqueUrls.length;
      let cachedCount = 0;

      for (let i = 0; i < uniqueUrls.length; i += 1) {
        const audioUrl = uniqueUrls[i];
        try {
          const existing = await cache.match(audioUrl);
          if (!existing) {
            const resp = await fetch(new Request(audioUrl, { method: "GET" }));
            if (resp && resp.status === 200) {
              await cache.put(audioUrl, resp);
              cachedCount += 1;
            }
          } else {
            cachedCount += 1;
          }
        } catch (_err) {
          // Lewati file yang gagal saat offline; akan dicoba lagi saat online
        }

        await notifyClients({
          type: "AUDIO_CACHE_PROGRESS",
          cached: cachedCount,
          total: total,
          done: i === uniqueUrls.length - 1
        });
      }
    })()
  );
});
