/* The renderer. One canvas behind everything; a "view" is a scene, a camera and an update function. Views cross-fade through black. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const FINAL = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, fade: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, shadow: { value: new THREE.Color(0, 0, 0) }, sat: { value: 1.06 }, expo: { value: 1 }, vig: { value: 1 }, ca: { value: 1 }, grain: { value: 0.035 }, hurt: { value: 0 }, quiet: { value: 0 }, aspect: { value: 1.7 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, fade, sat, expo, vig, ca, grain, hurt, quiet, aspect; uniform vec3 tint, shadow; varying vec2 vUv;
    vec3 aces(vec3 x){ const mat3 a = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777); const mat3 b = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602); x = a * x; vec3 n = x * (x + 0.0245786) - 0.000090537; vec3 d = x * (0.983729 * x + 0.4329510) + 0.238081; return clamp(b * (n / d), 0.0, 1.0); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c); vec2 off = c * r2 * 0.012 * ca * (1.0 + hurt * 3.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      if (!(dot(col, vec3(1.0)) < 200000.0)) col = vec3(0.0); col *= expo; col = aces(col * 1.55);
      col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, sat * (1.0 - quiet * 0.9));
      col = col * tint + shadow * (1.0 - col);
      vec2 v = c * vec2(mix(1.0, aspect, 0.35), 1.0); col *= 1.0 - smoothstep(0.32, 0.95, length(v)) * 0.75 * vig;
      col = mix(col, vec3(0.5, 0.03, 0.01), hurt * smoothstep(0.15, 0.7, length(c)) * 0.75);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2)); col += (hash(vUv * 913.0) - 0.5) * grain;
      gl_FragColor = vec4(col * fade, 1.0);
    }`
};

/* What glows is chosen gently. Four soft samples, each weighed down the brighter it is, so that one tiny bright pixel cannot flash a whole halo on and off;
   a wide knee, so that nothing pops in at a threshold; and anything that is not a number is thrown away before it can spread. */
const GLOW = `
  uniform sampler2D tDiffuse; uniform float luminosityThreshold, smoothWidth; varying vec2 vUv;
  vec4 tap(vec2 o, vec2 px){ vec3 c = texture2D(tDiffuse, vUv + o * px).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); if (!(l >= 0.0 && l < 60000.0)) return vec4(0.0); c = min(c, vec3(14.0)); return vec4(c, 1.0) / (1.0 + l); }
  void main(){ vec2 px = 1.0 / vec2(textureSize(tDiffuse, 0)); vec4 s = tap(vec2(-1.0, -1.0), px) + tap(vec2(1.0, -1.0), px) + tap(vec2(-1.0, 1.0), px) + tap(vec2(1.0, 1.0), px); vec3 c = s.rgb / max(s.a, 1e-4); float v = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(c * smoothstep(luminosityThreshold - smoothWidth, luminosityThreshold + smoothWidth, v), 1.0); }`;

export const Q = { low: { dpr: 0.75, max: 1, shadow: 0, msaa: 2, bloom: 0.4, dens: 0.5 }, med: { dpr: 1, max: 1.25, shadow: 1024, msaa: 4, bloom: 0.5, dens: 0.8 }, high: { dpr: 1, max: 2, shadow: 2048, msaa: 4, bloom: 0.5, dens: 1 } };
const now = () => performance.now() / 1000;

export class Stage {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.ok = true; this.view = null; this.t = 0; this.fade = 1; this.manual = !!opts.manual; this.cbs = [];
    try { this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { this.ok = false; return; }
    this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.autoClear = true;
    this.pm = new THREE.PMREMGenerator(this.r);
    this.setQuality(opts.quality || 'med');
    addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; if (this.onRestore) this.onRestore(); });
    this.last = now(); this.slow = 0; this.n = 0;
    if (!this.manual) { const loop = () => { requestAnimationFrame(loop); if (this.cap && now() - this.last < 0.92 / this.cap) return; this.frame(); }; requestAnimationFrame(loop); }
  }
  setQuality(q) {
    this.quality = q; const s = this.q = Q[q]; if (!this.ok) return;
    this.r.shadowMap.enabled = !!s.shadow; if (this.comp) { this.comp.renderTarget1.dispose(); this.comp.renderTarget2.dispose(); }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s.msaa });
    this.comp = new EffectComposer(this.r, rt); this.rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); this.comp.addPass(this.rp);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.7, 0.85); this.comp.addPass(this.bloom); this.bloom.materialHighPassFilter.fragmentShader = GLOW; this.bloom.highPassUniforms.smoothWidth.value = 0.35;
    this.final = new ShaderPass(FINAL); this.comp.addPass(this.final); this.u = this.final.uniforms; this.resize(); this.applyLook();
  }
  resize() {
    if (!this.ok) return; const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.max) * this.q.dpr * (this.scaleDown || 1);
    this.w = w; this.h = h; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h);
    this.bloom.setSize(w * d * this.q.bloom, h * d * this.q.bloom); this.u.aspect.value = w / h; if (this.view) this.fit(this.view);
  }
  fit(v) { const c = v.camera; if (c.isPerspectiveCamera) { c.aspect = this.w / this.h; const base = v.fov || 50; c.fov = c.aspect < 1.2 ? Math.min(86, 2 * Math.atan(Math.tan(base * Math.PI / 360) * Math.min(2.1, 1.35 / c.aspect)) * 180 / Math.PI) : base; c.updateProjectionMatrix(); } if (v.onResize) v.onResize(this.w, this.h); }
  /* A look is the grade: bloom, exposure, tint, saturation. */
  applyLook() { const L = Object.assign({ bloom: 0.55, radius: 0.65, thresh: 0.9, expo: 1, tint: [1, 1, 1], shadow: [0, 0, 0], sat: 1.06, vig: 1 }, this.view && this.view.look); this.bloom.strength = L.bloom; this.bloom.radius = L.radius; this.bloom.threshold = L.thresh; this.u.expo.value = L.expo; this.u.tint.value.setRGB(...L.tint); this.u.shadow.value.setRGB(...L.shadow); this.u.sat.value = L.sat; this.u.vig.value = L.vig; }
  show(v) { if (this.view === v) return; const old = this.view; this.view = v; if (!this.ok || !v) return; this.rp.scene = v.scene; this.rp.camera = v.camera; this.fit(v); this.applyLook(); this.u.hurt.value = 0; if (old && old.once && old !== v) this.dispose(old); }
  /* Fade out, swap (building the next view while the screen is dark), fade in. */
  async go(make, ms = 350) {
    this.token = (this.token || 0) + 1; const tk = this.token; this.fadeTo = 0; this.fadeV = 1000 / ms; if (!this.manual) await new Promise((r) => setTimeout(r, ms + 30)); if (tk !== this.token) return null;
    const v = typeof make === 'function' ? await make() : make; if (tk !== this.token) { return null; } this.fade = 0; this.show(v); this.fadeTo = 1; if (this.manual) this.fade = 1; return v;
  }
  frame(dt) {
    const t = now(); if (dt === undefined) { dt = Math.min(0.05, t - this.last); const raw = t - this.last; this.last = t; this.watch(raw); }
    if (this.frozen) dt = 0; this.t += dt; for (const f of [...this.cbs]) f(dt, this.t);
    if (!this.ok || !this.view || this.lost) return;
    if (this.fadeTo !== undefined && this.fade !== this.fadeTo) { const s = Math.sign(this.fadeTo - this.fade) * dt * (this.fadeV || 3); this.fade = Math.abs(this.fadeTo - this.fade) <= Math.abs(s) ? this.fadeTo : this.fade + s; }
    if (this.view.update) this.view.update(dt, this.t);
    this.u.time.value = (this.t * 7.13) % 10; this.u.fade.value = this.fade; if (this.u.hurt.value > 0) this.u.hurt.value = Math.max(0, this.u.hurt.value - dt * 1.6);
    if (!this.paused) this.comp.render(dt);
  }
  /* If the machine cannot keep up, drop resolution first and never ask. */
  watch(raw) { if (raw > 0.5 || document.hidden) return; this.n++; this.slow = this.slow * 0.97 + raw * 0.03; if (this.n > 150 && this.slow > (this.cap ? 1.5 / this.cap : 1 / 34) && (this.scaleDown || 1) > 0.5 && this.auto !== false) { this.scaleDown = (this.scaleDown || 1) * 0.82; this.n = 0; this.resize(); } }
  onTick(f) { this.cbs.push(f); return () => { this.cbs = this.cbs.filter((x) => x !== f); }; }
  /* Bakes a sky shader into a cube map used as both backdrop and reflections. */
  bakeSky(meshes, size = 1024) {
    const s = new THREE.Scene(); meshes.forEach((m) => s.add(m)); const rt = new THREE.WebGLCubeRenderTarget(this.quality === 'low' ? 512 : size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.1, 5000, rt); cam.update(this.r, s); const env = this.pm.fromCubemap(rt.texture); meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); return { bg: rt.texture, env: env.texture, free: () => { rt.dispose(); env.dispose(); } };
  }
  dispose(v) { if (!v) return; v.scene.traverse((o) => { if (o.geometry && !o.geometry.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (!m.keep) { for (const k in m) if (m[k] && m[k].isTexture && !m[k].keep) m[k].dispose(); m.dispose(); } }); }); if (v.free) v.free(); }
  /* Draws a small scene to a data URL, for portraits and pictures. */
  snap(scene, camera, w, h, look = {}) {
    if (!this.ok) return ''; const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), out = new THREE.WebGLRenderTarget(w, h);
    const old = this.r.getRenderTarget(), sh = this.r.shadowMap.enabled; this.r.setRenderTarget(rt); this.r.clear(); this.r.render(scene, camera);
    if (!this.sq) { this.sq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial(FINAL)); this.sq.material.uniforms = THREE.UniformsUtils.clone(FINAL.uniforms); this.sq.frustumCulled = false; this.sqs = new THREE.Scene(); this.sqs.add(this.sq); }
    const u = this.sq.material.uniforms; u.tDiffuse.value = rt.texture; u.vig.value = look.vig === undefined ? 0.9 : look.vig; u.expo.value = look.expo || 1; u.grain.value = 0.03; u.ca.value = 0; u.aspect.value = w / h; this.r.setRenderTarget(out); this.r.render(this.sqs, camera);
    const px = new Uint8Array(w * h * 4); this.r.readRenderTargetPixels(out, 0, 0, w, h, px); this.r.setRenderTarget(old); rt.dispose(); out.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'), im = cx.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cx.putImageData(im, 0, 0); return cv.toDataURL('image/jpeg', 0.88);
  }
}
export { THREE };
