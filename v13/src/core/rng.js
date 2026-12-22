/* Seeded randomness. The state lives in the save file, so a loaded voyage carries on exactly as it would have. */
let S = { s: 1 };
export const bindRng = (holder) => { S = holder; };
export function rnd() {
  S.s = (S.s + 0x6D2B79F5) | 0;
  let t = Math.imul(S.s ^ (S.s >>> 15), 1 | S.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const R = (a, b) => a + rnd() * (b - a);
export const RI = (a, b) => Math.floor(a + rnd() * (b - a + 1));
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export const chance = (p) => rnd() < p;
export const gauss = () => { const u = 1 - rnd(), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
export const weighted = (arr, w) => { let t = 0; const ws = arr.map((x) => { const v = Math.max(0, w(x)); t += v; return v; }); let r = rnd() * t; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0 && ws[i] > 0) return arr[i]; } return arr[arr.length - 1]; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/* A separate generator for things that must not disturb the game's own stream (faces, scenery). */
export function local(seed) {
  let s = typeof seed === 'string' ? hash(seed) : seed | 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.R = (a, b) => a + f() * (b - a); f.RI = (a, b) => Math.floor(a + f() * (b - a + 1)); f.pick = (a) => a[Math.floor(f() * a.length)]; f.chance = (p) => f() < p;
  return f;
}
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; }
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
