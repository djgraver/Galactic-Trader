#!/usr/bin/env python3
"""Concatenate the Galactic Trader 12 parts into one self-contained HTML file.
Earlier versions are kept as frozen HTML files in this folder."""
import os
d = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(d, n), encoding='utf8').read()
# engine parts (no DOM) come first, then art, then UI
ENGINE = ['gt-1-data.js', 'gt-2-market.js', 'gt-3-world.js', 'gt-4-social.js', 'gt-5-travel.js', 'gt-6-explore.js',
          'gt-7a-encounter.js', 'gt-7b-encounter.js', 'gt-10-extras.js', 'gt-31-smuggle.js', 'gt-32-stocks.js', 'gt-33-pax.js', 'gt-36-v7.js', 'gt-45-v10.js', 'gt-46-quests.js', 'gt-52-v11.js']
UI = ['gt-8-art.js', 'gt-11-chars.js', 'gt-11b-faces.js', 'gt-12-cast.js', 'gt-38-npc.js', 'gt-49-faces.js', 'gt-21-px.js', 'gt-27-vga.js', 'gt-22-street.js', 'gt-25-bldg.js', 'gt-25b-scene.js', 'gt-26-crowd.js', 'gt-23-rooms.js', 'gt-24-icons.js', 'gt-41-svga.js', 'gt-28-ships.js',
      'gt-14-ui.js', 'gt-15-pages.js', 'gt-34-pages2.js', 'gt-35-port.js', 'gt-37-v7ui.js', 'gt-40-3d.js', 'gt-16-start.js', 'gt-17-flight.js', 'gt-18-mg.js', 'gt-19-mg2.js', 'gt-19b-space.js', 'gt-29-mgvga.js', 'gt-42-v8ui.js', 'gt-43-town.js', 'gt-44-worlds.js', 'gt-47-v10ui.js', 'gt-48-flight.js', 'gt-50-bars.js', 'gt-51-mg10.js', 'gt-53-v11mg.js', 'gt-54-v11ui.js', 'gt-56-save.js', 'gt-57-v12.js', 'gt-20-app.js']
parts = [p for p in ENGINE + UI if os.path.exists(os.path.join(d, p))]
css = ['gt-style2.css', 'gt-style3.css', 'gt-style4.css', 'gt-style5.css', 'gt-style-street.css', 'gt-style-pages.css', 'gt-style-port.css', 'gt-style6.css', 'gt-style7.css', 'gt-fonts8.css', 'gt-style8.css', 'gt-style10.css', 'gt-style11.css', 'gt-style12.css']
js = '\n'.join(rd(p) for p in parts)
assert '</script' not in js.lower(), 'script text would close the tag early'
def head_for(pwa):
    h = ['<!DOCTYPE html>', '<html lang="en">', '<head>', '<meta charset="utf-8">',
         '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
         '<meta name="claude:viewport-fit-sides" content="cover">', '<meta name="theme-color" content="#0b0f18">', '<meta name="color-scheme" content="dark">',
         '<title>Galactic Trader</title>']   # v8: fonts are embedded (gt-fonts8.css), nothing is fetched
    if pwa:
        h += ['<link rel="manifest" href="manifest.webmanifest">', '<link rel="icon" type="image/png" sizes="32x32" href="icons/icon-32.png">',
              '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">', '<meta name="mobile-web-app-capable" content="yes">',
              '<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
              '<meta name="apple-mobile-web-app-title" content="Galactic Trader">', '<script>window.GT_PWA = 1;</script>']
    return '\n'.join(h) + '\n<style>html, body { margin: 0; }</style>\n'
head = head_for(False)
import re
# v8 is a dark interface: the old sheets hard-code dark text colours for light panels, so map those to the new read-out colours as the sheets are joined
REMAP = {'#000': 'var(--fg)', '#000000': 'var(--fg)', '#00a': 'var(--cy)', '#a0a': 'var(--cy)', '#a00': 'var(--rd)', '#060': 'var(--gn)', '#0a0': 'var(--gn)', '#444': 'var(--dim)', '#555': 'var(--dim)', '#a50': 'var(--am)', '#550': 'var(--am)', '#005': 'var(--cy)', '#333': 'var(--dim)'}
def recolor(name, txt):
    if name in ('gt-style8.css', 'gt-fonts8.css', 'gt-style6.css', 'gt-style7.css', 'gt-style10.css', 'gt-style11.css', 'gt-style12.css'): return txt
    return re.sub(r'(?<![-\w])color:\s*(#[0-9a-fA-F]{3,6})\b', lambda m: 'color: ' + REMAP.get(m.group(1).lower(), m.group(1)), txt)
style = '<style>\n' + ''.join(recolor(c, rd(c)) for c in css if os.path.exists(os.path.join(d, c))) + '</style>\n'
body = rd('gt-body12.html') + '<script>\n' + js + '\n</script>\n'
html = head + style + '</head>\n<body>\n' + body + '</body>\n</html>\n'
# GT_OUT lets a helper build to its own file (default: galactic-trader-12.html and gtd-test.html next to the sources)
out = os.environ.get('GT_OUT') or os.path.join(d, 'galactic-trader-12.html')
test = (out[:-5] + '-test.html') if os.environ.get('GT_OUT') else os.path.join(d, 'gtd-test.html')
open(out, 'w', encoding='utf8').write(html)
open(test, 'w', encoding='utf8').write(html)
print(out, len(html.encode('utf8')), 'bytes')

# ---------- v12: the offline app ----------
# Built twice from the same files: at the site root (https://djgraver.github.io/Galactic-Trader/, the address to use and install)
# and in ../play (the first home of the app, kept so anything installed from /play/ keeps working).
# Each copy has its own service worker scope and its own cache names, so neither clears the other's cache.
if not os.environ.get('GT_OUT'):
    import hashlib, json, shutil
    ICONS = [('icons/icon-32.png', '32x32', 'any'), ('icons/icon-192.png', '192x192', 'any'), ('icons/icon-512.png', '512x512', 'any'),
             ('icons/icon-maskable-512.png', '512x512', 'maskable'), ('icons/apple-touch-icon.png', '180x180', 'any')]
    app = head_for(True) + style + '</head>\n<body>\n' + body + '</body>\n</html>\n'
    def write_app(folder, key):
        os.makedirs(os.path.join(folder, 'icons'), exist_ok=True)
        if key != 'play':
            for p, _, _ in ICONS: shutil.copyfile(os.path.join(d, '..', 'play', p), os.path.join(folder, p))
        open(os.path.join(folder, 'index.html'), 'w', encoding='utf8').write(app)
        man = {'name': 'Galactic Trader', 'short_name': 'Galactic Trader', 'description': 'Fly between seven alien worlds, buy low, sell high and make your fortune. Plays fully offline.',
               'id': './', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any', 'background_color': '#05070c', 'theme_color': '#0b0f18',
               'categories': ['games'], 'icons': [{'src': p, 'sizes': sz, 'type': 'image/png', 'purpose': pu} for p, sz, pu in ICONS if sz != '32x32']}
        open(os.path.join(folder, 'manifest.webmanifest'), 'w', encoding='utf8').write(json.dumps(man, indent=2) + '\n')
        # the precache list: every file the app needs, and the exact start_url ('./'). One missing file would fail the install, so check them all.
        PRE = ['./', 'index.html', 'manifest.webmanifest'] + [p for p, _, _ in ICONS]
        for p in PRE[1:]:
            assert os.path.exists(os.path.join(folder, p)), 'precache file missing: ' + os.path.join(folder, p) + ' (run node game/gt-icons.js)'
        h = hashlib.sha256()
        for p in PRE[1:]: h.update(open(os.path.join(folder, p), 'rb').read())
        ver = 'v12-' + h.hexdigest()[:10]
        sw = rd('gt-sw.js').replace('__APP__', key).replace('__VERSION__', ver).replace('__PRECACHE__', json.dumps(PRE))
        open(os.path.join(folder, 'sw.js'), 'w', encoding='utf8').write(sw)
        print(os.path.normpath(folder), 'cache galactic-trader-' + key + '-' + ver, len(PRE), 'files')
    write_app(os.path.join(d, '..', 'play'), 'play')
    write_app(os.path.join(d, '..'), 'root')
