'use strict';

const CACHE_NAME = 'tenteki-timer-v7';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './calc.js',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // HTTPキャッシュに残った古いファイルと新しいファイルが混ざらないよう、ネットワークから取り直す。
    caches.open(CACHE_NAME).then((cache) => cache.addAll(
      ASSETS.map((url) => new Request(url, { cache: 'reload' }))
    ))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames
        .filter((cacheName) => cacheName !== CACHE_NAME && cacheName.startsWith('tenteki-timer-'))
        .map((cacheName) => caches.delete(cacheName))
    ))
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request);
    })
  );
});
