#!/usr/bin/env python3
"""Rebuild index.html from a standalone Cortona app file (the claude.ai artifact).
Usage: python3 scripts/sync-app.py path/to/apollo-app.html"""
import sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text()
head = ('<link rel="manifest" href="/manifest.webmanifest">\n'
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
        '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">\n'
        '<meta name="apple-mobile-web-app-title" content="Cortona">\n'
        '<meta name="mobile-web-app-capable" content="yes">\n')
assert src.count('</head>') == 1 and src.count('</body>') == 1
src = src.replace('<meta name="theme-color" content="#2a0a0d">', '<meta name="theme-color" content="#f1e6d6" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#170708" media="(prefers-color-scheme: dark)">')
src = src.replace('</head>', head + '</head>')
src = src.replace('</body>', '<script type="module" src="/src/bridge.js"></script>\n</body>')
pathlib.Path(__file__).resolve().parent.parent.joinpath('index.html').write_text(src)
print('index.html updated')
