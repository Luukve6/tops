// Rechtstreeks van telefoon naar telefoon (WebRTC). De gratis PeerJS-dienst brengt alleen het
// eerste contact tot stand; stand, video en geluid lopen daarna direct (of via hun doorgeefpunt).
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PRE = 'tops-darts-v1-';
export const makeCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => ABC[b % ABC.length]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

// Vaste sleutel van dit toestel: wie herlaadt mag meteen terug op zijn eigen plek, een vreemde niet
const KEY = (() => { try { let k = localStorage.getItem('tops.key'); if (!k) localStorage.setItem('tops.key', k = makeCode() + makeCode()); return k; } catch { return makeCode() + makeCode(); } })();
export class Link {
  // on(type, data): status | message | stream
  constructor({ code, host, on, pre = PRE }) { Object.assign(this, { code, host, on, pre, stream: null, live: false, dead: false }); this.start(); this.beat = setInterval(() => this.pulse(), 2500); }
  status(s) { if (s !== this.state) { this.state = s; this.on('status', s); } }
  start() {
    if (this.dead) return; clearTimeout(this.retry); this.began = Date.now(); this.peer?.destroy();
    const p = this.peer = this.host ? new Peer(this.pre + this.code) : new Peer();
    p.on('open', () => { if (p !== this.peer) return; this.status(this.host ? 'open' : 'connecting'); if (!this.host) this.dial(); });
    p.on('connection', c => { if (this.host && p === this.peer) this.adopt(c); });
    p.on('call', c => { if (c.peer !== this.other) return c.close(); c.answer(); c.on('stream', s => this.on('stream', s)); });
    p.on('disconnected', () => { if (p === this.peer && !p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    p.on('error', e => {
      if (p !== this.peer || this.dead) return;
      if (e.type === 'peer-unavailable') { this.status('missing'); this.again(4000, () => this.dial()); }
      else if (e.type === 'unavailable-id') { this.status('busy'); this.again(2500, () => this.start()); }
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { if (!this.live) this.status('offline'); this.again(4000, () => { if (!this.live) this.start(); }); }
      else if (e.type === 'browser-incompatible') this.status('unsupported');
    });
  }
  again(ms, f) { clearTimeout(this.retry); this.retry = setTimeout(f, ms); }
  dial() { if (this.dead || this.live) return; this.adopt(this.peer.connect(this.pre + this.code, { reliable: true, metadata: { key: KEY } })); this.again(12000, () => { if (!this.live) { this.status('blocked'); this.start(); } }); }
  adopt(c) {
    c.on('open', () => {
      // Een derde speler weigeren zolang de tegenstander er nog is
      if (this.host && this.live && c.peer !== this.other && !(c.metadata?.key && c.metadata.key === this.key) && Date.now() - this.heard < 7000) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
      if (this.conn && this.conn !== c) this.conn.close();
      clearTimeout(this.retry); this.conn = c; this.other = c.peer; this.key = c.metadata?.key; this.heard = Date.now(); this.live = true; this.status('live'); this.call();
    });
    c.on('data', m => { if (m?.t === 'full') { this.status('full'); this.close(true); return; } if (c !== this.conn) return; this.heard = Date.now(); if (m && typeof m === 'object' && m.t !== 'ping') this.on('message', m); });
    c.on('close', () => { if (c === this.conn) this.drop(); });
    c.on('error', () => { if (c === this.conn) this.drop(); });
  }
  drop() { if (!this.live || this.dead) return; this.live = false; this.conn = null; this.status('lost'); if (!this.host) this.again(1000, () => this.start()); }
  // Weer internet: niet wachten op de volgende poging
  nudge() { if (this.dead) return; if (!this.live) this.start(); else if (this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect(); }
  // Na wifi-verlies kan de verbinding met de bemiddelaar stilletjes dood zijn; dan opnieuw beginnen
  pulse() {
    if (!this.live) { const p = this.peer, t = Date.now() - this.began; if (!this.dead && navigator.onLine !== false && this.state !== 'unsupported' && ((t > 6000 && (p.destroyed || p.disconnected)) || (t > 15000 && !p.open))) this.start(); return; }
    this.send({ t: 'ping' }); if (Date.now() - this.heard > 9000) { this.conn?.close(); this.drop(); }
  }
  send(m) { if (this.live && this.conn?.open) this.conn.send(m); }
  setStream(s) { this.stream = s; if (this.live) this.call(); }
  call() {
    this.out?.close(); this.out = null; if (!this.stream || !this.live) return;
    const m = this.out = this.peer.call(this.other, this.stream);
    // Beeld klein houden: de tegenstander hoeft alleen het bord te zien
    setTimeout(() => { for (const s of m?.peerConnection?.getSenders?.() || []) if (s.track?.kind === 'video') { const p = s.getParameters(); if (p.encodings?.[0]) { p.encodings[0].maxBitrate = 1200000; s.setParameters(p).catch(() => {}); } } }, 2500);
  }
  close(keep) { this.dead = true; clearInterval(this.beat); clearTimeout(this.retry); setTimeout(() => this.peer?.destroy(), 300); if (!keep) this.status('closed'); }
}

// Stand van de tegenstander controleren voordat we hem gebruiken.
export function readGame(g) {
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const D = d => d && int(d.t, 1, 3) && int(d.v, 0, 180) ? { n: 0, m: 0, v: d.v, t: d.t } : d && int(d.n, 0, 25) && int(d.m, 0, 3) && (d.n <= 20 || (d.n === 25 && d.m < 3)) ? { n: d.n, m: d.m, v: d.n * d.m } : null;
  if (!g || ![301, 501, 701].includes(g.start) || !['double', 'straight'].includes(g.out) || !int(g.legs, 1, 9) || !int(g.rev, 0, 1e6) || !Array.isArray(g.visits) || g.visits.length > 3000 || !Array.isArray(g.players) || g.players.length !== 2) return null;
  const V = v => Array.isArray(v) && v.length <= 3 && v.map(D); const visits = g.visits.map(V), cur = V(g.cur);
  if (!cur || cur.includes(null) || visits.some(v => !v || v.includes(null))) return null;
  return { start: g.start, out: g.out, legs: g.legs, first: g.first ? 1 : 0, rev: g.rev, visits, cur, players: g.players.map(p => ({ name: String(p?.name || '').slice(0, 14) })) };
}
