#!/usr/bin/env python3
"""使っている文字だけを抜き出してフォントを軽くする。
使い方: pip install fonttools brotli のあと python3 tools/build-fonts.py <Dela.ttf> <Zen700.ttf> <Zen900.ttf>"""
import sys, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(0x20, 0x7F)) | set('　、。「」『』・ー〜！？（）：／％＋−×→←↑↓…‥○●△▲▼★☆※々〇①②③④⑤')
chars |= set(chr(c) for c in range(0x3041, 0x3097)) | set(chr(c) for c in range(0x30A1, 0x30FD))
for p in list(root.glob('src/**/*.js')) + list(root.glob('*.html')) + list(root.glob('css/*.css')):
    chars |= set(p.read_text(encoding='utf-8'))
txt = ''.join(sorted(c for c in chars if ord(c) >= 0x20))
for src, out in zip(sys.argv[1:4], ['dela', 'zen-700', 'zen-900']):
    f = root / 'fonts' / f'{out}.woff2'
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text={txt}', '--flavor=woff2', f'--output-file={f}', '--layout-features=palt,kern,liga,tnum'], check=True)
    print(f.name, f.stat().st_size // 1024, 'KB')
