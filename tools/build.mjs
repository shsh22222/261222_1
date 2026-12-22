// 配布用フォルダ dist/ を作り、オフライン用の一覧（sw.js）を更新する
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const root = path.resolve(new URL('..', import.meta.url).pathname), out = path.join(root, 'dist');
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = ['index.html', 'privacy.html', 'manifest.webmanifest', 'css/style.css', ...walk('src'), ...walk('vendor'), ...walk('fonts'), ...['180', '192', '512'].map((s) => `icons/icon-${s}.png`), 'icons/maskable-512.png'].sort();
const hash = crypto.createHash('sha256'); for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const ver = hash.digest('hex').slice(0, 12), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace(/const VER = .*;/, `const VER = '${ver}';`).replace(/const FILES = .*;/, `const FILES = ${JSON.stringify(['./', ...files])};`);
fs.writeFileSync(path.join(root, 'sw.js'), sw); fs.rmSync(out, { recursive: true, force: true }); let n = 0;
for (const f of [...files, 'sw.js']) { const t = path.join(out, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(root, f), t); n += fs.statSync(t).size; }
console.log(`dist/ ${files.length + 1}ファイル ${(n / 1024 / 1024).toFixed(2)}MB 版 ${ver}`);
