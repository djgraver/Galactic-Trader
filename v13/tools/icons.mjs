/* node tools/icons.mjs : draws v13/icons/*.png. Needs Playwright with Chromium, and is only run when the icon changes. */
import fs from 'fs'; import path from 'path'; import os from 'os'; import { createRequire } from 'module'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright'), html = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gt-icon-')), 'icon.html');
execFileSync('node', [path.join(D, 'build.mjs')], { env: { ...process.env, ENTRY: 'tools/icon.js', OUT: html }, stdio: 'inherit' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await p.goto('file://' + html); await p.waitForFunction('window.ready');
/* drawn at 1024 and shrunk by the browser, which is kinder to thin brass than drawing small */
const shrink = (url, n) => p.evaluate(async ([url, n]) => { let im = new Image(); im.src = url; await im.decode(); let w = im.width; while (w / 2 >= n) { const c = document.createElement('canvas'); w /= 2; c.width = c.height = w; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, w); im = c; } const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, n, n); return c.toDataURL('image/png').split(',')[1]; }, [url, n]);
const any = await p.evaluate('icon(1024, 1)'), mask = await p.evaluate('icon(1024, .78)'), tiny = await p.evaluate('icon(1024, 1.02, true)');
for (const [f, u, n] of [['icon-512', any, 512], ['icon-192', any, 192], ['apple-touch-icon', any, 180], ['icon-maskable-512', mask, 512], ['icon-32', tiny, 32]]) { fs.writeFileSync(path.join(D, 'icons', f + '.png'), Buffer.from(await shrink(u, n), 'base64')); console.log(f, fs.statSync(path.join(D, 'icons', f + '.png')).size); }
await b.close();
