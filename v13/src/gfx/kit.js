/* Materials, and a builder that merges hundreds of parts into one mesh per material. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as X from './tex.js';
const cache = {}; const memo = (k, f) => cache[k] || (cache[k] = Object.assign(f(), { keep: true }));
/* a shape that carries no colours of its own is drawn as it is, not in black */
const white = (m) => Object.assign(m, { defaultAttributeValues: { color: [1, 1, 1] } });
const std = (o, n = 1) => { const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o)); if (o.normalMap) m.normalScale.set(n, n); return white(m); };
export const M = {
  brass: () => memo('brass', () => std({ ...X.brushed(), color: '#d39a48', metalness: 1, roughness: 0.98, envMapIntensity: 1.1 }, 0.6)),
  copper: () => memo('copper', () => std({ ...X.brushed(), color: '#c06a42', metalness: 1, roughness: 0.98, envMapIntensity: 1.05 }, 0.6)),
  iron: () => memo('iron', () => std({ ...X.plate(), color: '#6a6663', metalness: 0.9, roughness: 1 })),
  dark: () => memo('dark', () => std({ ...X.plate('fine'), color: '#35322f', metalness: 0.85, roughness: 1 })),
  hull: (c) => memo('hull' + c, () => std({ ...X.plate(), color: c, metalness: 0.72, roughness: 0.95 }, 1.1)),
  steel: () => memo('steel', () => std({ ...X.brushed(), color: '#b9c0c8', metalness: 1, roughness: 0.7 }, 0.5)),
  stone: (c = '#b89a70') => memo('stone' + c, () => std({ ...X.blocks(), color: c, metalness: 0, roughness: 1 })),
  brick: (c = '#7a4634') => memo('brick' + c, () => std({ ...X.blocks('brick'), color: c, metalness: 0, roughness: 1 })),
  plaster: (c = '#d8d2c4') => memo('plas' + c, () => std({ ...X.plaster(), color: c, metalness: 0, roughness: 1 })),
  wood: (c = '#8a5a38') => memo('wood' + c, () => std({ ...X.boards(), color: c, metalness: 0, roughness: 1 })),
  ground: (k, c) => memo('gr' + k + c, () => std({ ...X.ground(k), color: c, metalness: 0, roughness: 1 }, 1.2)),
  wet: (c = '#5c6068') => memo('wet' + c, () => std({ ...X.wet(), color: c, metalness: 0.1, roughness: 1, envMapIntensity: 1.0 }, 0.6)),
  glass: (c = '#2a4a5a') => memo('glass' + c, () => std({ color: c, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.6 })),
  pane: (c = '#bfe6ff', o = 0.22) => memo('pane' + c + o, () => std({ color: c, metalness: 0.2, roughness: 0.05, transparent: true, opacity: o, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false })),
  neon: (c, k = 3) => memo('neon' + c + k, () => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); return m; }),
  /* a window with somebody's evening behind it */
  room: (c, k = 1.6, key = 1) => memo('room' + c + k + key, () => white(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color('#fff0dc'), 0.3).multiplyScalar(k), map: X.room(key), vertexColors: true }))),
  windows: (key, o = {}) => memo('w' + key, () => std({ ...X.windows(key, o.cols, o.rows, o.lit, o.tones, o.style), color: o.color || '#77808c', emissive: '#ffffff', emissiveIntensity: o.k || 1.6, metalness: o.metal === undefined ? 0.4 : o.metal, roughness: 0.5 })),
  cloth: (c) => memo('cloth' + c, () => std({ ...X.plaster(), color: c, metalness: 0, roughness: 1, side: THREE.DoubleSide }))
};
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export const geoCache = {};
const G = (k, f) => geoCache[k] || (geoCache[k] = f());
export class Kit {
  constructor(uv = 0.12) { this.b = new Map(); this.m = new THREE.Matrix4(); this.st = []; this.uv = uv; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), typeof s === 'number' ? _s.setScalar(s) : _s.set(...s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  at(x, y, z, ry, f, s = 1) { this.push(x, y, z, 0, ry, 0, s); f(this); this.pop(); return this; }
  /* put a geometry down with a transform; o.uv is how many texture repeats a metre gets */
  put(geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    const sx = o.sx || o.s || 1, sy = o.sy || o.s || 1, sz = o.sz || o.s || 1; _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(sx, sy, sz)); g.applyMatrix4(_m); if (sx * sy * sz < 0) flip(g);
    if (o.fit !== false) this.fitUv(g, o.uv || this.uv); g.applyMatrix4(this.m); const n = g.attributes.position.count, col = new Float32Array(n * 3); _c.set(o.c || '#ffffff'); if (o.k) _c.multiplyScalar(o.k); for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this;
  }
  /* box mapping in the part's own space, so every plate has rivets the same size */
  fitUv(g, k) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; if (!u) { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); return this.fitUv(g, k); } for (let i = 0; i < p.count; i += 3) { const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)); for (let j = i; j < i + 3; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); if (ay >= ax && ay >= az) u.setXY(j, x * k, z * k); else if (ax >= az) u.setXY(j, z * k, y * k); else u.setXY(j, x * k, y * k); } } }
  /* y is the bottom of the part for box, cyl, cone, dome; the middle for the c-versions */
  box(mat, w, h, d, x = 0, y = 0, z = 0, o) { return this.put(G('box', () => new THREE.BoxGeometry(1, 1, 1)), mat, x, y + h / 2, z, { ...o, sx: w, sy: h, sz: d }); }
  cbox(mat, w, h, d, x = 0, y = 0, z = 0, o) { return this.put(G('box', () => new THREE.BoxGeometry(1, 1, 1)), mat, x, y, z, { ...o, sx: w, sy: h, sz: d }); }
  cyl(mat, r, h, x = 0, y = 0, z = 0, o = {}) { const n = o.n || 20, r2 = o.r2 === undefined ? r : o.r2; return this.put(G(`c${n}_${(r2 / r).toFixed(3)}`, () => new THREE.CylinderGeometry(r2 / r, 1, 1, n)), mat, x, y + h / 2, z, { ...o, sx: r, sy: h, sz: r }); }
  ccyl(mat, r, h, x = 0, y = 0, z = 0, o = {}) { const n = o.n || 20, r2 = o.r2 === undefined ? r : o.r2; return this.put(G(`c${n}_${(r2 / r).toFixed(3)}`, () => new THREE.CylinderGeometry(r2 / r, 1, 1, n)), mat, x, y, z, { ...o, sx: r, sy: h, sz: r }); }
  cone(mat, r, h, x, y, z, o = {}) { return this.cyl(mat, r, h, x, y, z, { ...o, r2: 0.001 }); }
  sph(mat, r, x = 0, y = 0, z = 0, o = {}) { return this.put(G('s' + (o.n || 20), () => new THREE.SphereGeometry(1, o.n || 20, Math.round((o.n || 20) * 0.7))), mat, x, y, z, { s: r, ...(o.sx ? { sx: o.sx * r, sy: o.sy * r, sz: o.sz * r } : {}), ...o, ...(o.sx ? { sx: o.sx * r, sy: o.sy * r, sz: o.sz * r } : {}) }); }
  dome(mat, r, x = 0, y = 0, z = 0, o = {}) { return this.put(G('d' + (o.n || 24), () => new THREE.SphereGeometry(1, o.n || 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mat, x, y, z, { ...o, sx: r, sy: r * (o.flat || 1), sz: r }); }
  tor(mat, r, t, x = 0, y = 0, z = 0, o = {}) { const k = `t${(t / r).toFixed(3)}_${o.n || 32}_${o.arc || 6.2832}`; return this.put(G(k, () => new THREE.TorusGeometry(1, t / r, o.m || 8, o.n || 32, o.arc || Math.PI * 2)), mat, x, y, z, { ...o, s: r }); }
  pipe(mat, pts, r = 0.15, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.tension || 0.12); return this.put(new THREE.TubeGeometry(c, o.seg || pts.length * 6, r, o.n || 8), mat, 0, 0, 0, o); }
  lathe(mat, pts, o = {}) { return this.put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), o.n || 28), mat, o.x || 0, o.y || 0, o.z || 0, o); }
  prism(mat, pts, d, x = 0, y = 0, z = 0, o = {}) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return this.put(g, mat, x, y, z, o); }
  /* a gear, flat, facing +z */
  gear(mat, r, t = 0.4, teeth = 14, x = 0, y = 0, z = 0, o = {}) { return this.put(gearGeo(r, t, teeth), mat, x, y, z, o); }
  bolts(mat, r, n, R, x = 0, y = 0, z = 0, o = {}) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.sph(mat, r, x + Math.cos(a) * R, y + Math.sin(a) * R, z, { n: 6, ...o }); } return this; }
  build(o = {}) { const g = new THREE.Group(); for (const [mat, list] of this.b) { const geo = mergeGeometries(list, false); list.forEach((x) => x.dispose()); const m = new THREE.Mesh(geo, mat); const lit = !mat.isMeshBasicMaterial && !mat.transparent; m.castShadow = lit && o.cast !== false; m.receiveShadow = lit; g.add(m); } this.b.clear(); return g; }
}
function flip(g) { for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const n = a.itemSize, d = a.array; for (let i = 0; i < d.length; i += n * 3) for (let j = 0; j < n; j++) { const t = d[i + n + j]; d[i + n + j] = d[i + 2 * n + j]; d[i + 2 * n + j] = t; } } }
export function gearGeo(r, t, teeth) { return G(`gear${r}_${t}_${teeth}`, () => { const s = new THREE.Shape(), n = teeth * 4; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = i % 4, q = k === 0 || k === 3 ? r * 0.86 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } for (let k = 0; k < 5; k++) { const h = new THREE.Path(), a = k / 5 * Math.PI * 2; h.absarc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.17, 0, Math.PI * 2, true); s.holes.push(h); } const hub = new THREE.Path(); hub.absarc(0, 0, r * 0.1, 0, Math.PI * 2, true); s.holes.push(hub); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: r * 0.02, bevelThickness: r * 0.02, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -t / 2); return g; }); }
/* camera-facing puffs that rise, swell and thin: steam, smoke, dust, embers */
export function puffs(list, o = {}) {
  const n = list.length, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4);
  list.forEach((p, i) => { a.set([p.x, p.y, p.z, p.ph === undefined ? Math.random() : p.ph], i * 4); b.set([p.vx || 0, p.vy === undefined ? 4 : p.vy, p.vz || 0, p.life || 5], i * 4); const k = new THREE.Color(p.c || o.c || '#ffffff').multiplyScalar(p.k || o.k || 1); c.set([k.r, k.g, k.b, p.s || 2], i * 4); }); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('c', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: { value: 0 }, map: { value: o.glow ? X.glow() : X.puff() }, op: { value: o.op || 0.5 }, grow: { value: o.grow === undefined ? 2.5 : o.grow } },
    vertexShader: 'attribute vec4 a,b,c; uniform float t,grow; varying vec2 vUv; varying vec4 vC; void main(){ float k = fract(t / b.w + a.w); vUv = uv; vec3 p = a.xyz + b.xyz * k * b.w + vec3(sin(t * .7 + a.w * 40.) , 0., cos(t * .5 + a.w * 31.)) * k * c.w * .4; vec4 mv = modelViewMatrix * vec4(p, 1.); float s = c.w * (1. + grow * k), an = a.w * 40. + t * (a.w - .5) * .5; vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * position.xy; mv.xy += q * s; vC = vec4(c.rgb, smoothstep(0., .15, k) * (1. - smoothstep(.45, 1., k))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; uniform float op; varying vec2 vUv; varying vec4 vC; void main(){ vec4 x = texture2D(map, vUv); gl_FragColor = vec4(vC.rgb, x.a * vC.a * op); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.tick = (t) => { m.uniforms.t.value = t; }; return mesh;
}
/* falling or drifting specks in a box that follows the camera: rain, snow, ash, dust, fireflies */
export function specks(n, box, o = {}) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: { value: 0 }, box: { value: new THREE.Vector3(...box) }, v: { value: new THREE.Vector3(...(o.v || [0, -20, 0])) }, sz: { value: new THREE.Vector2(...(o.size || [0.03, 0.9])) }, col: { value: new THREE.Color(o.c || '#a8c8e8').multiplyScalar(o.k || 1) }, op: { value: o.op || 0.35 }, wob: { value: o.wob || 0 }, round: { value: o.round ? 1 : 0 }, org: { value: new THREE.Vector3(...(o.org || [0, 0, 0])) } },
    vertexShader: 'attribute vec4 a; uniform float t,wob; uniform vec3 box,v,org; uniform vec2 sz; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vec3 p = mod(a.xyz * box + v * t * (.8 + a.w * .4), box) - box * vec3(.5, 0., .5) + org; p += vec3(sin(t * (.4 + a.w) + a.w * 60.), sin(t * .6 + a.x * 50.), cos(t * (.3 + a.y) + a.y * 40.)) * wob; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * sz * (.6 + a.w * .8); vA = (.4 + .6 * a.w) * smoothstep(1.5, 15., -mv.z) * (wob > 0. ? .5 + .5 * sin(t * 2. + a.x * 90.) : 1.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col; uniform float op, round; varying vec2 vUv; varying float vA; void main(){ float d = length(vUv - .5) * 2.; float s = mix(1. - abs(vUv.x - .5) * 2., smoothstep(1., 0., d), round); gl_FragColor = vec4(col, op * vA * s); }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.tick = (t) => { m.uniforms.t.value = t; }; return mesh;
}
export function halo(color, s, k = 1) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glow(), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.scale.setScalar(s); return m; }
export function signMesh(text, color, h, o = {}) { const s = X.sign(text, color, o), m = new THREE.Mesh(new THREE.PlaneGeometry(h * s.ratio, h), new THREE.MeshBasicMaterial({ map: s.tex, transparent: !o.board, blending: o.board ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: !!o.board, color: new THREE.Color(1, 1, 1).multiplyScalar(o.k || 1.7), side: THREE.DoubleSide })); m.userData.w = h * s.ratio; return m; }
