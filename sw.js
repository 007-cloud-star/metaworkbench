/* Meta Workbench service worker — conservative offline support.
   Navigations: network-first (fresh content wins), cache fallback offline.
   Other same-origin GETs: cache-first, then network (and cache the result).
   Non-GET and cross-origin requests are never intercepted. */
'use strict';

var CACHE_NAME = 'metaworkbench-v1';

var PRECACHE_URLS = [
  './',
  './index.html',
  './forest-plot-generator/',
  './rob-traffic-light-generator/',
  './prisma-flow-diagram-generator/',
  './sample-size-calculator/',
  './funnel-plot.html',
  './grade-sof-table.html',
   './validation.html',
  './forest-plot-generator-es/',
  './forest-plot-generator-pt/',
  './prisma-flow-diagram-generator-es/',
  './prisma-flow-diagram-generator-pt/',
  './template-pack.html',
  './meta-analysis-submission-checklist.html',
  './verification-service.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name !== CACHE_NAME) {
          return caches.delete(name);
        }
        return undefined;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;

  // Only handle same-origin GET requests.
  if (request.method !== 'GET') {
    return;
  }
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Page navigations: network-first so updates are never stuck behind
  // a stale cache; fall back to the cache when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(request, copy);
        });
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // Static assets: cache-first, then network (caching fresh copies).
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) {
        return cached;
      }
      return fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      });
    })
  );
});
