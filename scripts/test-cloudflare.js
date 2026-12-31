// Arranca la app en el simulador local de Cloudflare, con una base vacía, y le pasa las pruebas del servidor.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'playbit-')), url = 'http://127.0.0.1:8799';
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
const dev = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', '8799', '--ip', '127.0.0.1', '--persist-to', dir], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; for (const s of [dev.stdout, dev.stderr]) s.on('data', d => { log += d; });
let up = false;
for (let i = 0; i < 80 && !up && dev.exitCode === null; i++) { await new Promise(r => setTimeout(r, 500)); up = await fetch(url + '/api/health').then(r => r.ok, () => false); }
let code = 1;
if (up) code = await new Promise(r => spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--test', 'test/server.test.js'], { env: { ...env, PLAYBIT_URL: url }, stdio: 'inherit' }).on('exit', r));
if (code) console.error(log);
dev.kill('SIGINT'); await new Promise(r => { if (dev.exitCode !== null) r(); dev.on('exit', r); setTimeout(() => { dev.kill('SIGKILL'); r(); }, 5000).unref(); });
rmSync(dir, { recursive: true, force: true });
process.exit(code ? 1 : 0);
