// Prepara en dist-demo/ la versión que se publica como artifact de claude.ai (sin service worker ni manifiesto).
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
rmSync('dist-demo', { recursive: true, force: true });
cpSync('public', 'dist-demo', { recursive: true, filter: f => !/(sw\.js|\.webmanifest|public\/flags|public\/icons)$/.test(f) });
writeFileSync('dist-demo/flags.json', JSON.stringify(Object.fromEntries(readdirSync('public/flags').map(f => [f.slice(0, 2), readFileSync('public/flags/' + f, 'utf8')]))));
const html = readFileSync('public/index.html', 'utf8').replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, '').replace('name="playbit-url" content=""', `name="playbit-url" content="${process.argv[2] || ''}"`);
writeFileSync('dist-demo/index.html', html);
