/*
 * Service worker КБЖУ: кэш оболочки для работы офлайн.
 * Данные приложения живут в IndexedDB и здесь не кэшируются.
 * На iOS регистрируется только в HTTPS/localhost и только в
 * standalone-режиме — в локальной сети по http молча пропускается.
 */
'use strict';

const CACHE = 'kbzhu-v1';

const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'seeds.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // навигация — сначала сеть, при офлайне — кэшированная оболочка
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // остальные ассеты — кэш сначала
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return response;
        }),
    ),
  );
});
