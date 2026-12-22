#!/usr/bin/env python3
"""使っている文字だけを抜き出してフォントを軽くする。
使い方: pip install fonttools brotli のあと python3 tools/build-fonts.py <Dela.ttf> <Zen700.ttf> <Zen900.ttf>"""
import sys, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(0x20, 0x7F)) | set('　、。「」『』・ー〜！？（）：／％＋−×→←↑↓…‥○●△▲▼★☆※々〇①②③④⑤')
chars |= set(chr(c) for c in range(0x3041, 0x3097)) | set(chr(c) for c in range(0x30A1, 0x30FD))
# クラブ名の入力でよく使われる漢字
chars |= set('愛葵秋明旭朝天雨荒安伊井石泉磯市稲犬岩上宇海浦江永円王大岡沖音女帝加賀鏡学影霞風片桂金鎌上亀鴨川河関神木菊岸北吉絹京清霧金銀国熊倉栗黒桑剣県光弘幸高虎小駒近坂咲桜佐沢山三塩鹿島清白下城杉鈴瀬関千仙草太高滝竹館谷玉多田千中津月土鶴手寺天東徳戸冨富友豊鳥中長夏七浪成西丹庭根野萩橋幡花羽浜林原春日東光平福富藤船古星本前槙松丸美水三道緑港南宮武村森矢八柳大和雪横吉米竜龍若鷲渡和部連合倶楽団魂翼覇闘獅子狼鷹隼燕鯨鮫嵐炎雷波空陽心夢華舞桃梅楓柊蓮')
for p in list(root.glob('src/**/*.js')) + list(root.glob('*.html')) + list(root.glob('css/*.css')):
    chars |= set(p.read_text(encoding='utf-8'))
txt = ''.join(sorted(c for c in chars if ord(c) >= 0x20))
for src, out in zip(sys.argv[1:4], ['dela', 'zen-700', 'zen-900']):
    f = root / 'fonts' / f'{out}.woff2'
    subprocess.run([sys.executable, '-m', 'fontTools.subset', src, f'--text={txt}', '--flavor=woff2', f'--output-file={f}', '--layout-features=palt,kern,liga,tnum'], check=True)
    print(f.name, f.stat().st_size // 1024, 'KB')
