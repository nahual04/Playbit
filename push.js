// Notificaciones push (RFC 8291 y 8292) con WebCrypto: sirve igual en Node y en Cloudflare, sin dependencias.
const enc = new TextEncoder();
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...l) => { const o = new Uint8Array(l.reduce((s, a) => s + a.length, 0)); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return o; };
const P256 = { name: 'ECDH', namedCurve: 'P-256' };
const hkdf = async (salt, key, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));

/** Solo se envía a los servicios de push de los navegadores: la dirección la manda el cliente y no debe servir para llamar a otros sitios. */
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
export const goodEndpoint = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && HOSTS.test(x.hostname) && u.length < 1000; } catch { return false; } };

/** Par de claves con el que el servidor se identifica: se crea una vez y se guarda en la base. */
export async function newKeys() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
export async function encrypt(text, sub, { pair, salt = crypto.getRandomValues(new Uint8Array(16)) } = {}) {
  pair ||= await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  const ua = un64(sub.p256dh), as = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, P256, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(un64(sub.auth), secret, cat(enc.encode('WebPush: info\0'), ua, as), 32);
  const key = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), Uint8Array.of(2))));
  return cat(salt, Uint8Array.of(0, 0, 16, 0, as.length), as, body);
}
export async function vapid(endpoint, keys, site, now = Date.now()) {
  const part = o => b64(enc.encode(JSON.stringify(o))), head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: site })}`;
  const key = await crypto.subtle.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${keys.pub}`;
}
/** Envía un aviso. Devuelve false si ese dispositivo ya no lo recibe y hay que olvidarlo. */
export async function send(sub, data, keys, site, go = fetch) {
  const r = await go(sub.endpoint, { method: 'POST', headers: { authorization: await vapid(sub.endpoint, keys, site), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' }, body: await encrypt(JSON.stringify(data), sub) });
  return r.status !== 404 && r.status !== 410;
}
