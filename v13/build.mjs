/* node build.mjs [--dev] : bundles v13 into one self-contained HTML file, and writes the offline app at the site root and in play/. */
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const D = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(D, '..'), dev = process.argv.includes('--dev'), rd = (p) => fs.readFileSync(path.join(D, p), 'utf8');
const entry = process.env.ENTRY || 'src/main.js';
const b = await build({ entryPoints: [path.join(D, entry)], bundle: true, format: 'iife', minify: !dev, write: false, target: 'es2020', legalComments: 'inline', charset: 'utf8', logLevel: 'warning' });
const js = b.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = (f, fam, w) => `@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(D, 'fonts', f)).toString('base64')}) format('woff2')}`;
const fonts = [font('federo-400.woff2', 'Federo', 400), font('saira-400.woff2', 'Saira', 400), font('saira-500.woff2', 'Saira', 500), font('saira-700.woff2', 'Saira', 700)].join('\n');
const css = fonts + '\n' + ['src/ui/frames.css', 'src/ui/style.css'].map((f) => (fs.existsSync(path.join(D, f)) ? rd(f) : '')).join('\n'), body = fs.existsSync(path.join(D, 'src/ui/body.html')) ? rd('src/ui/body.html') : '<canvas id="gl"></canvas>';
const page = (pwa) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0908">
<meta name="color-scheme" content="dark">
<title>Galactic Trader</title>
${pwa ? `<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/icon-32.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Galactic Trader">
<script>window.GT_PWA = 1;</script>
` : ''}<style>
${css}
</style>
</head>
<body>
${body}
<script>
${js}
</script>
</body>
</html>
`;
if (process.env.OUT) { fs.writeFileSync(process.env.OUT, page(false)); console.log(process.env.OUT, fs.statSync(process.env.OUT).size); process.exit(0); }
const out = path.join(ROOT, 'game/galactic-trader-13.html'); fs.writeFileSync(out, page(false)); console.log(out, fs.statSync(out).size, 'bytes');
if (!process.argv.includes('--app')) process.exit(0);
const ICONS = [['icons/icon-32.png', '32x32', 'any'], ['icons/icon-192.png', '192x192', 'any'], ['icons/icon-512.png', '512x512', 'any'], ['icons/icon-maskable-512.png', '512x512', 'maskable'], ['icons/apple-touch-icon.png', '180x180', 'any']];
const app = (dir, key) => {
  fs.mkdirSync(path.join(dir, 'icons'), { recursive: true }); ICONS.forEach(([p]) => fs.copyFileSync(path.join(D, p), path.join(dir, p))); fs.writeFileSync(path.join(dir, 'index.html'), page(true));
  fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), JSON.stringify({ name: 'Galactic Trader', short_name: 'Galactic Trader', description: 'Trade, smuggle and fight your way across seven worlds before the Hush takes them. Plays fully offline.', id: './', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#0b0908', theme_color: '#0b0908', categories: ['games'], icons: ICONS.filter((i) => i[1] !== '32x32').map(([src, sizes, purpose]) => ({ src, sizes, type: 'image/png', purpose })) }, null, 2) + '\n');
  const PRE = ['./', 'index.html', 'manifest.webmanifest', ...ICONS.map((i) => i[0])], h = crypto.createHash('sha256'); PRE.slice(1).forEach((p) => h.update(fs.readFileSync(path.join(dir, p)))); const ver = 'v13-' + h.digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(dir, 'sw.js'), fs.readFileSync(path.join(ROOT, 'game/gt-sw.js'), 'utf8').replace('__APP__', key).replace('__VERSION__', ver).replace('__PRECACHE__', JSON.stringify(PRE))); console.log(path.normalize(dir), ver);
};
app(ROOT, 'root'); app(path.join(ROOT, 'play'), 'play');
