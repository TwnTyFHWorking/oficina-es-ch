// Datos compartidos sin servidor propio: los dos navegadores se conectan entre sí (PeerJS/WebRTC),
// cada uno guarda su copia y todo viaja cifrado con la clave del enlace privado.
const LS = 'ofi_datos', KEY = 'ofi_clave', LIVE = 75000, MAXCHAT = 500;
export const sid = crypto.randomUUID();
export const ice = window.peerjs?.util?.defaultConfig?.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }];
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const enc = new TextEncoder(), dec = new TextDecoder();

// ---- clave del enlace ----
const pick = t => /(?:clave=|^)([\w-]{43})$/.exec((t || '').trim())?.[1];
export function readKey(text) {
  const k = pick(text) || (location.hash.startsWith('#clave=') ? pick(location.hash) : null);
  if (k) { localStorage.setItem(KEY, k); if (location.hash.startsWith('#clave=')) history.replaceState(null, '', location.pathname); }
  return k || get(KEY);
}
export const link = () => location.origin + location.pathname + '#clave=' + get(KEY);
let aes, hostId;
async function open(key) {
  const h = t => crypto.subtle.digest('SHA-256', enc.encode(t + key));
  hostId = 'oficina-' + [...new Uint8Array(await h('sala:'))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
  aes = await crypto.subtle.importKey('raw', await h('aes:'), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function seal(o) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(JSON.stringify(o))));
  const b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); return b;
}
async function unseal(x) {
  try { const b = new Uint8Array(x); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, aes, b.slice(12)))); } catch { return null; }
}

// ---- datos: ruta -> { v: versión, w: quién, d: contenido o null si se borró } ----
let M = new Map(), clock = 0, subs = new Set(), svT, dirty = false;
const okPath = p => typeof p === 'string' && p.length < 200 && /^[a-z]+\/[\w.-]+$/.test(p);
function merge(list) {
  const got = [];
  if (Array.isArray(list)) for (const [p, r] of list) {
    if (!okPath(p) || !r || !Number.isFinite(r.v) || r.v > Date.now() + 864e5 || !(r.d === null || typeof r.d === 'object' && !Array.isArray(r.d))) continue;
    const o = M.get(p); clock = Math.max(clock, r.v);
    if (!o || r.v > o.v || r.v === o.v && String(r.w) > String(o.w)) { M.set(p, { v: r.v, w: String(r.w), d: r.d }); got.push(p); }
  }
  if (got.length) { trim(); notify(got); }
  return got.length;
}
function trim() {
  const c = [...M].filter(([p, r]) => p.startsWith('chat/') && r.d).sort((a, b) => b[1].d.t - a[1].d.t);
  for (const [p] of c.slice(MAXCHAT)) M.delete(p);
}
const disk = () => { try { return JSON.parse(get(LS) || '[]'); } catch { return []; } };
function flush() { clearTimeout(svT); svT = 0; if (!dirty) return; merge(disk()); localStorage.setItem(LS, JSON.stringify([...M])); dirty = false; }
const save = () => { dirty = true; svT ||= setTimeout(() => { svT = 0; try { flush(); } catch { onStatus('No queda sitio en este navegador para guardar', false); } }, 300); };
const notify = ps => { const cs = new Set(ps.map(p => p.split('/')[0])); for (const s of subs) if (cs.has(s.c)) s.f(); };
function write(p, d) {
  clock = Math.max(Date.now(), clock + 1);
  const r = { v: clock, w: sid, d }; M.set(p, r); trim(); save(); notify([p]); cast({ k: 'd', l: [[p, r]] });
}
const meta = { fromCache: false };
const snap = p => { const d = M.get(p)?.d; return { id: p.split('/')[1], exists: !!d, data: () => d || undefined, metadata: meta }; };
const sub = (c, f) => { const s = { c, f }; subs.add(s); queueMicrotask(f); return () => subs.delete(s); };
export const db = {
  doc: p => ({
    set: async d => write(p, { ...d }),
    update: async d => { const o = M.get(p)?.d; if (!o) throw { code: 'invalid_argument' }; write(p, { ...o, ...d }); },
    delete: async () => write(p, null),
    onSnapshot: f => sub(p.split('/')[0], () => f(snap(p))),
  }),
  collection(c) {
    let by, dir = 1, max = Infinity;
    const q = {
      orderBy(f, d) { by = f; dir = d === 'desc' ? -1 : 1; return q; }, limit(n) { max = n; return q; },
      add: async d => write(c + '/' + crypto.randomUUID(), d),
      onSnapshot: f => sub(c, () => f({ docs: [...M.keys()].filter(p => p.startsWith(c + '/') && M.get(p).d).map(snap).sort((a, b) => by ? dir * ((a.data()[by] || 0) - (b.data()[by] || 0)) : 0).slice(0, max), metadata: meta })),
    };
    return q;
  },
};
export const backup = () => JSON.stringify([...M]);
export function restore(t) { // recupera lo que falte; nunca pisa algo más nuevo
  const l = JSON.parse(t); if (!Array.isArray(l)) throw Error('formato');
  const n = merge(l); if (n) { save(); cast({ k: 'd', l: [...M] }); } return n;
}

// ---- red: uno hace de anfitrión y los demás se conectan a él ----
let peer = null, conns = new Set(), hosting = false, turn = 0, onStatus = () => {}, out = Promise.resolve(), sig = () => {};
const cast = o => { out = out.then(async () => { if (!conns.size) return; const b = await seal(o); for (const c of conns) if (c.open) c.send(b); }).catch(() => {}); };
const tellTo = (c, o) => { out = out.then(async () => { const b = await seal(o); if (c.open) c.send(b); }).catch(() => {}); };
function state() { const n = live().length > 1; onStatus(n ? 'Conectados' : peer?.open ? 'Esperando a tu socio' : 'Conectando…', n); }
function wire(c) {
  let inq = Promise.resolve();
  const up = () => { conns.add(c); tellTo(c, { k: 'd', l: [...M] }); beat(); state(); };
  c.on('open', up);
  c.on('data', x => { inq = inq.then(async () => { const o = await unseal(x); if (!o) { c.close(); return; } if (hosting) for (const k of conns) if (k !== c && k.open) k.send(new Uint8Array(x)); hear(o, c); }).catch(e => console.error(e)); });
  c.on('close', () => { conns.delete(c); for (const [i, p] of P) if (p.via === c) { P.delete(i); if (hosting) cast({ k: 'x', i }); } tell(); });
}
function hear(o, c) {
  if (o.k === 'd') { if (merge(o.l)) save(); }
  else if (o.k === 'p' && o.i !== sid && o.v && typeof o.v === 'object') { const fresh = !P.has(o.i); P.set(o.i, { presence: o.v, heard: Date.now(), via: c }); if (fresh) beat(); tell(); }
  else if (o.k === 'x') { P.delete(o.i); tell(); }
  else if (o.k === 's' && o.to === sid) sig(o.i, o.d);
}
function reset(next, ms) { const t = ++turn; try { peer?.destroy(); } catch {} peer = null; conns.clear(); P.clear(); tell(); setTimeout(() => { if (t === turn) next(); }, ms + Math.random() * 1200); }
function host() {
  const t = ++turn, p = peer = new Peer(hostId); hosting = true;
  p.on('open', () => { if (t === turn) state(); });
  p.on('connection', wire);
  p.on('disconnected', () => setTimeout(() => { if (t === turn && !p.destroyed && p.disconnected) p.reconnect(); }, 2000));
  p.on('error', e => { if (t !== turn) return; if (e.type === 'unavailable-id') reset(guest, 0); else if (!conns.size) reset(host, 4000); });
}
function guest() {
  const t = ++turn, p = peer = new Peer(); hosting = false;
  p.on('open', () => {
    if (t !== turn) return;
    const c = p.connect(hostId, { reliable: true }); wire(c);
    c.on('close', () => { if (t === turn) reset(host, 600); });
    setTimeout(() => { if (t === turn && !c.open) reset(host, 500); }, 15000);
  });
  p.on('error', e => { if (t === turn && !conns.size) reset(host, e.type === 'peer-unavailable' ? 1000 : 4000); });
}

// ---- presencia y señales de la llamada ----
const P = new Map(); let mine = { start: Date.now() }, watchers = [];
const live = () => [{ peer: sid, presence: mine }, ...[...P].filter(([, p]) => Date.now() - p.heard < LIVE).map(([i, p]) => ({ peer: i, presence: p.presence }))].sort((a, b) => (b.presence.start || 0) - (a.presence.start || 0));
const tell = () => { const peers = live(); watchers.forEach(f => f({ peers })); state(); };
const beat = () => cast({ k: 'p', i: sid, v: mine });
export const room = { async presence(p) { mine = { ...mine, ...p }; beat(); tell(); }, onPeers(f) { watchers.push(f); queueMicrotask(() => f({ peers: live() })); } };
export const send = (to, d) => cast({ k: 's', to, i: sid, d });
export const onSignal = f => { sig = f; };

export async function enter(key, status) {
  onStatus = status; merge(disk()); await open(key);
  navigator.storage?.persist?.().catch(() => {});
  addEventListener('storage', e => { if (e.key === LS) merge(disk()); });
  addEventListener('pagehide', () => { try { flush(); } catch {} peer?.destroy(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  setInterval(() => { beat(); tell(); }, 5000);
  if (window.Peer) host(); else status('No se ha podido cargar la conexión. Recarga la página.', false);
}
