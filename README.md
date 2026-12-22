# Galactic Trader

A browser trading game in one self-contained HTML file. Fly between seven worlds, buy low, sell high, stay alive and reach 150,000 credits, then play on if you like.

**Play it:** https://djgraver.github.io/Galactic-Trader/ (works offline once loaded; install it from Chrome's address bar, or on a phone or iPad use Add to Home Screen). The older address `/play/` still works too.

- `REQUIREMENTS.md` is the living requirements and change log. Read it first.
- `game/galactic-trader-13.html` is the current build: v13, a full remake in real 3D with new rules, new mini-games, a new score and a new story. The site root (`index.html`, `sw.js`, `manifest.webmanifest`, `icons/`) is the same game as an installable offline app; `play/` is a second copy kept for anything installed from there.
- `game/galactic-trader-12.html` down to `galactic-trader-3.html`, `galactic-trader-deluxe.html` (v2) and `galactic-trader.html` (v1) are frozen and still play. Voyages saved in v12 open there.

## Working on v13

```
cd v13
npm install
npm test                    # rules and mini-games, played by bots
npm run sim                 # whole careers, to check the pace of the money
node build.mjs --dev        # game/galactic-trader-13.html, readable
node build.mjs --app        # the same, minified, plus the offline app at the root and in play/
node tools/icons.mjs        # redraws the app icons (needs Playwright)
```

- `src/core/` is the rules, with no screen in them. `src/gfx/` draws the worlds, ships, faces and goods. `src/games/` holds the mini-games, `src/audio/` the score and the sound effects, `src/ui/` the screens.
- Everything is built from code: no downloaded models, pictures or sound files. The bundled library is Three.js (MIT). The typefaces are Federo and Saira (SIL Open Font License, in `v13/fonts/`).
- The service worker template is `game/gt-sw.js`, shared with v12.

## The older versions

- Their source is in `game/gt-*.js` and `game/gt-style*.css`; `python3 game/gt-build12.py` rebuilds v12. It also writes v12 back over the offline app at the site root and in `play/`, so run `node build.mjs --app` in `v13/` afterwards.
- `node game/gt-sim.js`, `gt-sim-multi.js` and `gt-mgsim.js` simulate v12's economy and mini-games; `gtq-test.js`, `gtq11-test.js`, `gtq12-save.js` and the `gtd-*.js` browser tests check it.
