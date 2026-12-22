/* The app icon, drawn with the game's own ship, world and brass. Built and photographed by tools/icons.mjs. */
import * as THREE from 'three';
import { Stage } from '../src/gfx/stage.js';
import { Kit, M } from '../src/gfx/kit.js';
import { ship } from '../src/gfx/ships.js';
import { planet } from '../src/gfx/space.js';
import { studio } from '../src/gfx/busts.js';

const stage = new Stage(document.getElementById('gl'), { manual: true, quality: 'high' });
/* k is how much of the picture the ring fills: less for the maskable icon, whose corners get cut away */
window.icon = (px, k = 1, plain = false) => {
  const s = new THREE.Scene(), sun = new THREE.Vector3(-0.75, 0.55, 0.35).normalize(); s.environment = studio(stage); s.environmentIntensity = 1.1;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u; void main(){ u=(uv*2.-1.)*4.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d=length(u-vec2(.12,-.06)); vec3 c=mix(vec3(.21,.052,.012),vec3(.010,.009,.013),smoothstep(.25,1.35,d)); c+=vec3(.02,.09,.10)*smoothstep(1.,0.,length(u-vec2(-.7,.8))); gl_FragColor=vec4(c,1.); }' })); sky.position.z = -26; s.add(sky);
  const g = new THREE.Group(); g.scale.setScalar(k); s.add(g);
  const w = planet('quellin', 3.55, { sun }); w.position.set(0, 0, -5.2); w.rotation.set(0.3, 1.2, 0.2); g.add(w);
  const kit = new Kit(0.3); kit.gear(M.brass(), 4.55, 0.7, 28, 0, 0, -5.4); const cut = kit.build(); cut.scale.set(1.06, 1.06, 1); cut.position.z = -0.9; g.add(cut);
  const ring = new Kit(0.3); ring.tor(M.brass(), 3.95, 0.3, 0, 0, -4.7, { n: 96 }); ring.tor(M.copper(), 4.42, 0.12, 0, 0, -4.7, { n: 96 }); if (!plain) ring.bolts(M.steel(), 0.13, 16, 3.95, 0, 0, -4.38); g.add(ring.build());
  const v = ship('wayfarer', { guns: 2 }, { power: 1 }), L = v.info.len || 9; v.scale.setScalar((plain ? 4.9 : 4.15) / L); v.rotation.set(0.42, 2.2, 0.34); v.position.set(0.12, 0, 1); v.tick(1.3); g.add(v);
  const a = new THREE.DirectionalLight('#ffe6c4', 4.2), b = new THREE.DirectionalLight('#ff8a3a', 5), c = new THREE.DirectionalLight('#58c8ff', 2.4); a.position.set(-4, 6, 7); b.position.set(6, 1, -4); c.position.set(-7, -1, -2); s.add(a, b, c, new THREE.HemisphereLight('#8a9ac0', '#3a1c0a', 0.7));
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 400); cam.position.set(0, 0, 21); cam.lookAt(0, 0, -1.4); return stage.snap(s, cam, px, px, { vig: 0.25, expo: 1.08 });
};
window.ready = stage.ok;
