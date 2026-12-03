/* Galactic Trader service worker (template: the build fills in the version and the file list).
   Offline first: the whole app is precached at install, navigations are answered from the cache at once,
   everything else is cache-first, and the network is only ever a fallback with a 3 second limit. */
'use strict';
var APP = 'play';                 /* 'root' (the site root) or 'play' (the /play/ copy): each keeps its own caches */
var VERSION = 'v12-7adebc6921';
var PREFIX = 'galactic-trader-' + APP + '-';
var CACHE = PREFIX + VERSION;
var LEGACY = /^galactic-trader-v\d/;  /* the first v12 release (in /play/ only) named its cache without the app key */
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
    return Promise.all(keys.filter(function (k) { return (k.indexOf(PREFIX) === 0 && k !== CACHE) || (APP === 'play' && LEGACY.test(k)); }).map(function (k) { return caches.delete(k); }));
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
  /* every screen is #/route on index.html, so any navigation to the app (the folder, index.html, or any path
     without a file extension, such as /play without its slash) gets the cached shell straight away */
  var path = url.pathname, base = new URL(SCOPE).pathname;
  var isApp = url.origin === self.location.origin && (path === base || path === base + 'index.html' || !/\.[a-z0-9]+$/i.test(path));
  if (req.mode === 'navigate' && !isApp) {
    /* another page on the site (an old frozen build, the README): the network, with the 3 s limit; offline, the game */
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || netFetch(req).catch(function () { return caches.open(CACHE).then(function (c) { return c.match(INDEX); }).then(function (r) { return r || Response.error(); }); });
    }));
    return;
  }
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
