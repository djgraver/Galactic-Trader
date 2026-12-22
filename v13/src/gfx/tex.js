/* Every texture in the game is painted here at run time: height first, then the light and dark, then the dirt. */
import * as THREE from 'three';
import { local } from '../core/rng.js';
const cv = (n, m) => { const c = document.createElement('canvas'); c.width = n; c.height = m || n; return c; };
/* tileable value noise, n x n, several octaves */
export function noise(n, seed, base = 8, oct = 4, gain = 0.5) {
  const r = local(seed), out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = r(); const st = f / n; tot += amp;
    for (let y = 0; y < n; y++) { const fy = y * st, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 % f * f, b = (y0 + 1) % f * f; for (let x = 0; x < n; x++) { const fx = x * st, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), i = x0 % f, j = (x0 + 1) % f, p = g[a + i] + (g[a + j] - g[a + i]) * sx, q = g[b + i] + (g[b + j] - g[b + i]) * sx; out[y * n + x] += (p + (q - p) * sy) * amp; } } amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
const T = (c, srgb, rep = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.keep = true; return t; };
function grey(c) { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; return h; }
export function normalFrom(h, n, k) { const c = cv(n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data; for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const l = h[y * n + (i + n - 1) % n], r = h[y * n + (i + 1) % n], u = h[(y + n - 1) % n * n + i], b = h[(y + 1) % n * n + i], dx = (l - r) * k, dy = (b - u) * k, m = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = (y * n + i) * 4; d[q] = (dx * m * 0.5 + 0.5) * 255; d[q + 1] = (dy * m * 0.5 + 0.5) * 255; d[q + 2] = (m * 0.5 + 0.5) * 255; d[q + 3] = 255; } x.putImageData(im, 0, 0); return T(c); }
/* h: height field, a function that gives tone (0..1) and roughness (0..1) and metal from height and two noises */
function finish(h, n, seed, k, shade) {
  const a = cv(n), b = cv(n), ax = a.getContext('2d'), bx = b.getContext('2d'), ai = ax.createImageData(n, n), bi = bx.createImageData(n, n), n1 = noise(n, seed + 'g', 4, 6, 0.55), n2 = noise(n, seed + 'd', 16, 4, 0.6);
  for (let i = 0; i < n * n; i++) { const s = shade(h[i], n1[i], n2[i], i % n / n, (i / n | 0) / n), q = i * 4; ai.data[q] = s[0] * 255; ai.data[q + 1] = s[1] * 255; ai.data[q + 2] = s[2] * 255; ai.data[q + 3] = 255; bi.data[q] = 255; bi.data[q + 1] = s[3] * 255; bi.data[q + 2] = (s[4] === undefined ? 1 : s[4]) * 255; bi.data[q + 3] = 255; }
  ax.putImageData(ai, 0, 0); bx.putImageData(bi, 0, 0); const orm = T(b); return { map: T(a, true), normalMap: normalFrom(h, n, k), roughnessMap: orm, metalnessMap: orm };
}
const cache = {}; const memo = (k, f) => cache[k] || (cache[k] = f());
const mixn = (h, n, amt) => { for (let i = 0; i < h.length; i++) h[i] += (n[i] - 0.5) * amt; return h; };
const N = 512;
/* riveted plate: seams, rivets, scratches, rust running from the bolts */
export const plate = (style = 'hull') => memo('plate' + style, () => {
  const r = local('plate' + style), c = cv(N), x = c.getContext('2d'); x.fillStyle = '#999'; x.fillRect(0, 0, N, N); const cells = [];
  const split = (X, Y, W, H, d) => { if (d <= 0 || (W < 150 && H < 150 && r() < 0.5)) { cells.push([X, Y, W, H]); return; } if (W > H) { const k = Math.round(W * r.R(0.35, 0.65) / 32) * 32 || 32; split(X, Y, k, H, d - 1); split(X + k, Y, W - k, H, d - 1); } else { const k = Math.round(H * r.R(0.35, 0.65) / 32) * 32 || 32; split(X, Y, W, k, d - 1); split(X, Y + k, W, H - k, d - 1); } }; split(0, 0, N, N, style === 'fine' ? 5 : 4);
  cells.forEach(([X, Y, W, H]) => { const g = 140 + r() * 40 | 0; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(X + 1.5, Y + 1.5, W - 3, H - 3); x.strokeStyle = '#222'; x.lineWidth = 2.5; x.strokeRect(X, Y, W, H); x.fillStyle = '#f2f2f2'; const st = 21; for (let i = X + 10; i < X + W - 6; i += st) { [Y + 9, Y + H - 9].forEach((y) => { x.beginPath(); x.arc(i, y, 2.6, 0, 7); x.fill(); }); } if (style !== 'fine') for (let j = Y + 30; j < Y + H - 20; j += st) { [X + 9, X + W - 9].forEach((y) => { x.beginPath(); x.arc(y, j, 2.6, 0, 7); x.fill(); }); } if (r() < 0.25 && W > 60 && H > 60) { x.fillStyle = '#555'; for (let v = 0; v < 6; v++) x.fillRect(X + W * 0.25, Y + H * 0.3 + v * 7, W * 0.5, 3); } });
  const h = mixn(grey(c), noise(N, 'pl' + style, 32, 3), 0.06), tone = noise(N, 'plt', 6, 5, 0.6);
  return finish(h, N, 'pl' + style, 3.2, (v, a, b) => { const rust = Math.max(0, a * 1.5 - 0.86) * 1.6 * b, s = 0.62 + v * 0.34 + (b - 0.5) * 0.22, dk = v < 0.35 ? 0.4 : 1; return [Math.min(1, s * dk * (1 - rust * 0.25)), Math.min(1, s * dk * (1 - rust * 0.62)), Math.min(1, s * dk * (1 - rust * 0.8)), Math.min(1, 0.34 + b * 0.3 + rust * 0.9), 1 - Math.min(1, rust * 1.5)]; });
});
/* brushed metal with tarnish and verdigris */
export const brushed = () => memo('brushed', () => { const h = noise(N, 'br', 64, 3), str = noise(N, 'brs', 128, 1), o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = 0.5 + (str[y * N + ((x >> 5) * 7) % N] - 0.5) * 0.25 + (h[y * N + x] - 0.5) * 0.15; return finish(o, N, 'br', 0.9, (v, a, b) => { const g = Math.max(0, a * 1.7 - 1.02) * 1.8, s = 0.78 + (v - 0.5) * 0.3 + (b - 0.5) * 0.24; return [s * (1 - g * 0.62), s * (1 - g * 0.12), s * (1 - g * 0.18), 0.26 + b * 0.26 + g * 0.5, 1 - Math.min(0.9, g)]; }); });
/* courses of stone or brick */
export const blocks = (style = 'stone') => memo('blk' + style, () => {
  const r = local('b' + style), c = cv(N), x = c.getContext('2d'); x.fillStyle = '#3a3a3a'; x.fillRect(0, 0, N, N); const rows = style === 'brick' ? 24 : 8, H = N / rows;
  for (let j = 0; j < rows; j++) { const n = style === 'brick' ? 10 : r.pick([4, 5, 6]), W = N / n, off = (j % 2) * W / 2; for (let i = -1; i <= n; i++) { const g = 130 + r() * 90 | 0, m = style === 'brick' ? 1.6 : 3; x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.roundRect(i * W + off + m, j * H + m, W - m * 2, H - m * 2, style === 'brick' ? 1 : 6); x.fill(); } }
  const h = mixn(grey(c), noise(N, 'bk' + style, 24, 5, 0.65), style === 'brick' ? 0.2 : 0.4);
  return finish(h, N, 'bk' + style, style === 'brick' ? 2.4 : 3.4, (v, a, b) => { const s = 0.4 + v * 0.5 + (a - 0.5) * 0.45; return [s, s * 0.97, s * 0.93, 0.78 + b * 0.2, 0]; });
});
export const plaster = () => memo('plaster', () => finish(noise(N, 'pls', 12, 6, 0.6), N, 'pls', 1.6, (v, a, b, x, y) => { const s = 0.74 + (v - 0.5) * 0.3 + (a - 0.5) * 0.35; return [s, s, s, 0.6 + b * 0.3, 0]; }));
export const boards = () => memo('boards', () => { const h = new Float32Array(N * N), g = noise(N, 'wd', 4, 6, 0.6), r = local('wd'), t = Array.from({ length: 12 }, () => r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const b = x / N * 12, k = b | 0, e = Math.min(b - k, 1 - b + k); h[y * N + x] = (e < 0.045 ? 0.1 : 0.55 + t[k] * 0.25) + (g[((y >> 3) + k * 61) % N * N + x] - 0.5) * 0.4; } return finish(h, N, 'wd', 2.2, (v, a, b) => { const s = 0.28 + v * 0.62; return [s, s * 0.9, s * 0.78, 0.7 + b * 0.25, 0]; }); });
/* rough ground: rock, sand, snow, soil */
export const ground = (kind) => memo('gr' + kind, () => {
  const a = noise(N, 'gr' + kind, kind === 'sand' ? 5 : 6, 7, kind === 'rock' ? 0.62 : 0.5), h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; let v = a[i]; if (kind === 'sand') v = v * 0.5 + 0.25 + Math.sin((y / N * 26 + a[i] * 5) * Math.PI * 2 / 1) * 0.07; if (kind === 'rock') v = Math.abs(v - 0.5) * 2; if (kind === 'soil') v = v * 0.5 + 0.25 + Math.sin(x / N * Math.PI * 2 * 20) * 0.16; h[i] = v; }
  return finish(h, N, 'gr' + kind, kind === 'rock' ? 5 : kind === 'snow' ? 1.4 : 3, (v, p, q) => { const s = kind === 'snow' ? 0.86 + (v - 0.5) * 0.2 : kind === 'rock' ? 0.32 + v * 0.75 : 0.55 + (v - 0.4) * 0.7 + (p - 0.5) * 0.3; return [s, s, s, kind === 'snow' ? 0.45 + q * 0.35 : 0.8 + q * 0.18, 0]; });
});
/* wet paving: slabs with puddles. roughness falls to nothing where the water lies */
export const wet = () => memo('wet', () => {
  const c = cv(N), x = c.getContext('2d'), r = local('wet'); x.fillStyle = '#444'; x.fillRect(0, 0, N, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const g = 130 + r() * 40 | 0; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61); }
  const h = mixn(grey(c), noise(N, 'wet', 32, 4), 0.12), pud = noise(N, 'pud', 3, 5, 0.5); for (let i = 0; i < h.length; i++) { const p = Math.min(1, Math.max(0, (pud[i] - 0.47) * 9)); h[i] = h[i] * (1 - p) + 0.5 * p; }
  return finish(h, N, 'wet', 2.2, (v, a, b, X, Y) => { const p = Math.min(1, Math.max(0, (pud[(Y * N | 0) * N + (X * N | 0)] - 0.47) * 9)), s = (0.3 + v * 0.4 + (a - 0.5) * 0.2) * (1 - p * 0.55); return [s, s, s * 1.05, 0.52 * (1 - p) + 0.03 + b * 0.12 * (1 - p), 0]; });
});
/* a wall of windows, some lit. Returns an emissive map and a dark facade to go under it. */
export const windows = (key, cols = 16, rows = 24, lit = 0.4, tones = ['#ffd9a0', '#ffb765', '#9fd8ff'], style = 'grid') => memo('win' + key, () => {
  const r = local('win' + key), a = cv(N), e = cv(N), h = cv(N), x = a.getContext('2d'), y = e.getContext('2d'), z = h.getContext('2d'); x.fillStyle = '#8a8a90'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N); z.fillStyle = '#aaa'; z.fillRect(0, 0, N, N); const W = N / cols, H = N / rows;
  for (let j = 0; j < rows; j++) { const floor = r() < 0.14; for (let i = 0; i < cols; i++) { const on = floor ? r() < 0.9 : r() < lit, X = i * W + W * 0.18, Y = j * H + H * 0.2, w = W * 0.64, hh = H * (style === 'tall' ? 0.72 : 0.56); x.fillStyle = '#12151b'; x.fillRect(X, Y, w, hh); z.fillStyle = '#333'; z.fillRect(X, Y, w, hh); if (on) { y.globalAlpha = 0.35 + r() * 0.65; y.fillStyle = r.pick(tones); y.fillRect(X, Y, w, hh); y.globalAlpha = 0.5; y.fillStyle = '#000'; if (r() < 0.6) y.fillRect(X + r() * w * 0.7, Y + hh * r.R(0.3, 0.7), w * 0.3, hh); if (r() < 0.35) y.fillRect(X, Y, w, hh * r.R(0.2, 0.6)); y.globalAlpha = 1; } } if (j % 6 === 0) { x.fillStyle = '#4a4a50'; x.fillRect(0, j * H, N, H * 0.12); z.fillStyle = '#eee'; z.fillRect(0, j * H, N, H * 0.12); } }
  const hh = grey(h), n = noise(N, 'wn', 16, 4); return { map: T(a, true), emissiveMap: T(e, true), normalMap: normalFrom(mixn(hh, n, 0.05), N, 2.4) };
});
/* soft round puff, for smoke, glow and dust */
export const puff = () => memo('puff', () => { const n = 128, c = cv(n), x = c.getContext('2d'), im = x.createImageData(n, n), q = noise(n, 'pf', 4, 5, 0.6); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - 63.5, j - 63.5) / 64, a = Math.max(0, 1 - d) ** 1.4 * Math.max(0, Math.min(1, q[j * n + i] * 2.4 - 0.62)), k = (j * n + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = a * 255; } x.putImageData(im, 0, 0); return T(c, false, false); });
export const glow = () => memo('glow', () => { const c = cv(128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return T(c, false, false); });
/* lettering for signs, drawn in the display face with a tube glow */
export function sign(text, color, o = {}) {
  const px = 96, c = cv(8), x = c.getContext('2d'), f = `${px}px ${o.font || 'Federo, serif'}`; x.font = f; const w = Math.ceil(x.measureText(text).width) + 80, h = px * 1.7; c.width = w; c.height = h; x.font = f; x.textBaseline = 'middle'; x.textAlign = 'center';
  if (o.board) { x.fillStyle = o.board; x.fillRect(0, 0, w, h); x.strokeStyle = color; x.lineWidth = 5; x.globalAlpha = 0.8; x.strokeRect(10, 10, w - 20, h - 20); x.globalAlpha = 1; } x.shadowColor = color; x.shadowBlur = 26; x.fillStyle = color; x.fillText(text, w / 2, h / 2 + 4); x.fillText(text, w / 2, h / 2 + 4); x.shadowBlur = 4; x.globalAlpha = 0.65; x.fillStyle = '#fff'; x.fillText(text, w / 2, h / 2 + 4);
  const t = T(c, true, false); t.keep = false; return { tex: t, ratio: w / h };
}

/* what you see through a lit window: lamps, shelves, people, all out of focus */
const rooms = {};
export function room(key) {
  if (rooms[key]) return rooms[key]; const r = local('room' + key), w = 512, c = cv(w), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#2a2420'); g.addColorStop(0.42, '#6e6258'); g.addColorStop(0.62, '#b8a894'); g.addColorStop(1, '#5a4c42'); x.fillStyle = g; x.fillRect(0, 0, w, w);
  x.filter = 'blur(5px)'; for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(20,14,12,${r.R(0.25, 0.5)})`; x.fillRect(i * 60 + r.R(-8, 8), 0, r.R(6, 14), w); } x.strokeStyle = 'rgba(16,12,10,.6)'; x.lineWidth = 9; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, 40 + i * 62); x.lineTo(w, 30 + i * 62 + r.R(-14, 14)); x.stroke(); }
  for (let s = 0; s < 3; s++) { x.fillStyle = 'rgba(22,15,12,.75)'; x.fillRect(0, 300 + s * 52, w, 7); for (let i = 0; i < 26; i++) { const h = r.R(10, 34); x.fillStyle = `rgba(${r.RI(20, 90)},${r.RI(14, 60)},${r.RI(14, 50)},.8)`; x.fillRect(i * 20 + r.R(0, 6), 300 + s * 52 - h, r.R(7, 15), h); } }
  x.filter = 'blur(3px)'; for (let i = 0; i < 7; i++) { const px = r.R(20, w - 20), s = r.R(0.8, 1.2), y = w - 6; x.fillStyle = 'rgba(12,8,8,.93)'; x.beginPath(); x.ellipse(px, y - 112 * s, 15 * s, 18 * s, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(px - 34 * s, y); x.lineTo(px - 28 * s, y - 80 * s); x.quadraticCurveTo(px, y - 104 * s, px + 28 * s, y - 80 * s); x.lineTo(px + 36 * s, y); x.fill(); if (r.chance(0.6)) { x.fillRect(px - 26 * s, y - 126 * s, 52 * s, 5); x.fillRect(px - 14 * s, y - 154 * s, 28 * s, 30 * s); } }
  x.globalCompositeOperation = 'lighter'; x.filter = 'blur(2px)'; for (let i = 0; i < 16; i++) { const px = r.R(0, w), py = r.R(60, 285), R = r.R(5, 15) * (key > 3 ? 0.34 : 1), q = x.createRadialGradient(px, py, 0, px, py, R * 4); q.addColorStop(0, 'rgba(255,248,232,1)'); q.addColorStop(0.2, 'rgba(255,236,200,.75)'); q.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = q; x.fillRect(px - R * 4, py - R * 4, R * 8, R * 8); } x.filter = 'none'; return (rooms[key] = T(c, true));
}
