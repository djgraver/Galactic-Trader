/* Galactic Trader service worker (template: the build fills in the version and the file list).
   Offline first: the whole app is precached at install, navigations are answered from the cache at once,
   everything else is cache-first, and the network is only ever a fallback with a 3 second limit. */
'use strict';
var VERSION = 'v12-f9d5487448';
var CACHE = 'galactic-trader-' + VERSION;
var PREFIX = 'galactic-trader-';
var PRECACHE = ["./", "index.html", "manifest.webmanifest", "icons/icon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];          /* relative to this file: './' is the start_url */
var TIMEOUT = 3000;
var SCOPE = self.registration.scope;
var abs = function (p) { return new URL(p, SCOPE).href; };
var INDEX = abs('index.html');

/* a fetch that gives up after 3 seconds */
function netFetch(req) {
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var t;
  return Promise.race([
    fetch(req, ctl ? { signal: ctl.signal } : undefined),
    new Promise(function (_, rej) { t = setTimeout(function () { if (ctl) ctl.abort(); rej(new Error('timeout')); }, TIMEOUT); })
  ]).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
}

self.addEventListener('install', function (e) {
  /* cache:'reload' skips the HTTP cache so a new version never precaches an old file. No skipWaiting here:
     a new version waits until the player taps "update", so a game in progress is never swapped out underneath them. */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(PRECACHE.map(function (p) { return new Request(abs(p), { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'VERSION' && e.source) e.source.postMessage({ type: 'VERSION', version: VERSION });
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  /* every screen is #/route on index.html, so any navigation inside the app gets the cached shell straight away */
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(INDEX).then(function (hit) {
        return hit || c.match(abs('./')).then(function (hit2) {
          return hit2 || netFetch(req).catch(function () {
            return new Response('<!DOCTYPE html><meta charset="utf-8"><title>Galactic Trader</title><body style="background:#05070c;color:#e8f0ff;font:18px sans-serif;padding:2em">Galactic Trader is not cached on this device yet. Connect once to install it.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
          });
        });
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;   /* the app loads nothing from other sites */
  /* static files: cache first, then the network (3 s limit), keeping a copy */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return netFetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
