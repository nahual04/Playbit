// playbit en Cloudflare: la API sobre D1. Los archivos de public/ los sirve Cloudflare directamente (ver wrangler.jsonc).
import { createApi } from './api.js';

const api = createApi();
const d1 = db => ({
  get: (sql, ...v) => db.prepare(sql).bind(...v).first(),
  all: async (sql, ...v) => (await db.prepare(sql).bind(...v).all()).results,
  run: (sql, ...v) => db.prepare(sql).bind(...v).run(),
  tx: list => db.batch(list.map(([sql, ...v]) => db.prepare(sql).bind(...v))),
  init: list => db.batch(list.map(sql => db.prepare(sql))), // todo o nada
});

export default {
  fetch(req, env, ctx) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    return api(req, d1(env.DB), req.headers.get('cf-connecting-ip'), p => ctx.waitUntil(p));
  },
};
