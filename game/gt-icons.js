// Draws the app icons for the offline app (play/icons) with the game's own 3D ship renderer.
// Run once (or when the look changes): NODE_PATH=/opt/npm-tools/node_modules node game/gt-icons.js
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, '..', 'play', 'icons');
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'gtd-test.html')); await p.waitForTimeout(400);
  // size, file, safe zone (maskable icons keep the art inside the middle 80%), rounded corners
  for (const [size, file, safe, round] of [[512, 'icon-512.png', 0.9, 0.18], [512, 'icon-maskable-512.png', 0.66, 0], [192, 'icon-192.png', 0.9, 0.18], [180, 'apple-touch-icon.png', 0.86, 0], [32, 'icon-32.png', 1.02, 0.18]]) {
    const url = await p.evaluate(([N, safe, round]) => {
      const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
      // deep space: a violet nebula over near-black, a scatter of stars, the cyan horizon of a world
      const bg = x.createRadialGradient(N * 0.3, N * 0.25, 0, N * 0.5, N * 0.5, N * 0.8); bg.addColorStop(0, '#3b1f6e'); bg.addColorStop(0.45, '#151a3a'); bg.addColorStop(1, '#05070c');
      if (round) { const r = N * round; x.beginPath(); x.moveTo(r, 0); x.arcTo(N, 0, N, N, r); x.arcTo(N, N, 0, N, r); x.arcTo(0, N, 0, 0, r); x.arcTo(0, 0, N, 0, r); x.closePath(); x.clip(); }
      x.fillStyle = bg; x.fillRect(0, 0, N, N);
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      if (N > 64) for (let i = 0; i < N * 0.35; i++) { const a = rnd(); x.fillStyle = 'rgba(220,235,255,' + (0.3 + a * 0.7) + ')'; const s = a > 0.92 ? N / 180 : N / 400; x.fillRect(rnd() * N, rnd() * N, s, s); }
      const pl = x.createRadialGradient(N * 0.5, N * 1.55, N * 0.6, N * 0.5, N * 1.55, N * 0.95); pl.addColorStop(0, '#0e3b5a'); pl.addColorStop(0.93, '#1b6f9a'); pl.addColorStop(0.97, '#6fe3ff'); pl.addColorStop(1, 'rgba(111,227,255,0)');
      x.fillStyle = pl; x.fillRect(0, 0, N, N);
      // the Wayfarer, three-quarter view, filling the safe zone
      const W = Math.round(N * safe), H = Math.round(W * 0.62);
      const img = new Image(); img.src = G3.still('wayfarer', '#4fd2ff', W, H, { yaw: -2.25, pitch: 0.34, roll: 0.12 });
      return new Promise(res => { img.onload = () => { x.shadowColor = 'rgba(111,227,255,.55)'; x.shadowBlur = N / 14; x.drawImage(img, (N - W) / 2, (N - H) / 2 - N * 0.03, W, H); res(c.toDataURL('image/png')); }; });
    }, [size, safe, round]);
    fs.writeFileSync(path.join(out, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', file);
  }
  await b.close();
})();
