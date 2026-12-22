/* The installed game: register the worker, and offer a new version instead of forcing it. */
import { save, snd } from './app.js';
export function pwa() {
  if (!window.GT_PWA || !('serviceWorker' in navigator)) return; let asked = false, going = false; const again = () => { if (!going) { going = true; location.reload(); } };
  const offer = (w) => { if (document.querySelector('.update')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn gold update'; b.innerHTML = '<span class="t">A new version is ready<small>Tap to update</small></span>'; b.addEventListener('click', (e) => { e.stopPropagation(); asked = true; save(); snd.sfx('good'); b.disabled = true; w.postMessage({ type: 'SKIP_WAITING' }); setTimeout(again, 4000); }); document.body.append(b); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) again(); });
  navigator.serviceWorker.register('sw.js', { scope: './' }).then((r) => { if (r.waiting && navigator.serviceWorker.controller) offer(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); }); const look = () => { if (!document.hidden) r.update().catch(() => {}); }; document.addEventListener('visibilitychange', look); setInterval(look, 3600e3); }).catch(() => { /* still playable, just not offline */ });
}
