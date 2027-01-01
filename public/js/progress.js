// Une el progreso de dos dispositivos o de dos perfiles. Sin interfaz; lo usan el navegador y el servidor.
const obj = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const n = v => (Number.isFinite(v) ? v : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const each = (f, ...l) => Object.fromEntries([...new Set(l.flatMap(o => Object.keys(obj(o))))].map(k => [k, f(...l.map(o => obj(o)[k]))]));
/** mine y theirs parten de base (lo último que compartieron; null si nunca): los contadores suman lo nuevo de cada uno y los récords se quedan con el mejor. */
export function join(base, mine, theirs) {
  const b = obj(base), m = obj(mine), t = obj(theirs), add = (x, y, z) => Math.max(0, n(y) + n(z) - n(x)), most = (...l) => Math.max(...l.map(n));
  const pick = k => (base ? (same(m[k], b[k]) ? t[k] : m[k]) : t[k]) ?? m[k]; // gana quien lo cambió; en la primera unión, el perfil que se conserva
  const o = { ...t, ...m };
  for (const k of ['points', 'ms']) o[k] = add(b[k], m[k], t[k]);
  for (const k of ['count', 'days']) o[k] = each(add, b[k], m[k], t[k]);
  const weeks = each(add, b.weeks, m.weeks, t.weeks), last = Object.keys(weeks).sort().at(-1); o.weeks = last ? { [last]: weeks[last] } : {};
  o.games = each((x, y, z) => each(add, x, y, z), b.games, m.games, t.games);
  o.levels = each(most, m.levels, t.levels); o.stars = each((x, y) => each(most, x, y), m.stars, t.stars);
  o.best = { drive: most(obj(m.best).drive, obj(t.best).drive), air: most(obj(m.best).air, obj(t.best).air), half: true };
  o.bestStreak = most(m.bestStreak, t.bestStreak); o.streak = base && same(m.streak, b.streak) ? n(t.streak) : n(m.streak);
  o.ach = each((x, y) => Math.min(x ?? Infinity, y ?? Infinity), m.ach, t.ach); o.vs = { ...obj(t.vs), ...obj(m.vs) }; o.seenVs = { ...obj(t.seenVs), ...obj(m.seenVs) };
  const own = !base && m.named && !t.named; for (const k of ['name', 'avatar', 'named']) o[k] = own ? m[k] : pick(k);
  o.sudokuSave = pick('sudokuSave') ?? null;
  const shelf = pick('shelf'); o.shelf = !base && !(shelf || []).some(Boolean) ? m.shelf || shelf : shelf;
  return o;
}
