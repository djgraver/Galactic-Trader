# Galactic Trader

A browser trading game in one self-contained HTML file. Fly between seven alien worlds, buy low, sell high, dodge trouble and reach 150,000 credits, then play on if you like.

**Play it:** https://djgraver.github.io/Galactic-Trader/ (works offline once loaded; install it from Chrome's address bar, or on a phone or iPad use Add to Home Screen). The older address `/play/` still works too.

- `REQUIREMENTS.md` is the living requirements and change log. Read it first.
- `game/galactic-trader-12.html` is the current build (v12: phone layouts for portrait and landscape, autosave, a Back button that steps through screens and dialogs) and the site root (`index.html`, `sw.js`, `manifest.webmanifest`, `icons/`) is the same game as an installable offline app; `play/` is a second copy kept for anything installed from there. `galactic-trader-11.html` (v11: play on after the race, slower quest and job money, keyboard-only mini-games, three sabotage games, separate quest slots, SHIP and PLANETS pop-ups, new top bar). `galactic-trader-10.html` (quests, bar interiors, Defence Grid), `galactic-trader-9.html` (3D town squares), `galactic-trader-8.html` (late-90s space-sim graphics), `galactic-trader-7.html` down to `galactic-trader-3.html`, `galactic-trader-deluxe.html` (v2) and `galactic-trader.html` (v1) are frozen.
- Source lives in `game/gt-*.js` and `game/gt-style*.css`. `python3 game/gt-build12.py` joins them into the HTML file and writes the offline app (site root and `play/`) (run `node game/gt-icons.js` first if the icons are missing).
- `node game/gt-sim.js` and `node game/gt-sim-multi.js` simulate the economy; `node game/gt-mgsim.js` plays the mini-games with bots. `node game/gtq-test.js`, `gtq11-test.js` and `gtq12-save.js` test the engine and the save format. `game/gtd-*.js` are Playwright browser tests (run after a build).
