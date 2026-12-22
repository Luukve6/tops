// Telefoon als losse camera. De telefoon filmt, zoekt het bord en herkent de pijlen; dit scherm bedient alles.
// RemoteCam gedraagt zich als Camera, zodat de rest van de app geen verschil merkt.
import { Link } from './net.js';
import { bounds } from './board.js';
import { Camera } from './camera.js';
export const CAM = 'tops-cam-v1-';
// H los van de beeldmaat: het beeld komt vaak kleiner aan dan de telefoon filmt
export const unit = (H, w, h) => H.map((v, i) => i < 3 ? v / w : i < 6 ? v / h : v);
export const sized = (H, w, h) => H.map((v, i) => i < 3 ? v * w : i < 6 ? v * h : v);
const okH = H => Array.isArray(H) && H.length === 8 && H.every(Number.isFinite);
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, pt = p => Array.isArray(p) && p.length === 2 && p.every(v => num(v, -5000, 9000));

export class RemoteCam {
  constructor(code, change) {
    this.code = code; this.change = change; this.on = () => {}; this.active = false; this._paused = true; this.state = ''; this.look = { z: 1, x: .5, y: .5 }; this.hard = 1;
    this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true }); for (const a of ['playsinline', 'muted']) this.video.setAttribute(a, '');
    this.video.onresize = this.video.onloadedmetadata = () => this.change();
    this.link = new Link({ code, host: true, pre: CAM, on: (type, d) => {
      if (type === 'status') { this.state = d; if (d === 'live') { if (this.Hn) this.link.send({ t: 'board', H: this.Hn }); this.link.send({ t: 'pause', v: this._paused }); } this.change(); }
      else if (type === 'stream') { this.live = d; this.video.srcObject = d; this.play(); this.change(); }
      else if (type === 'message') this.read(d);
    } });
  }
  get there() { return this.state === 'live' && !!this.live && this.video.videoWidth > 0; }
  get stream() { return this.active ? this.live || null : null; }
  get ready() { return this.active && this.there; }
  get H() { return this.active && this.Hn && this.video.videoWidth ? sized(this.Hn, this.video.videoWidth, this.video.videoHeight) : null; }
  get paused() { return this._paused; }
  set paused(v) { this._paused = v; this.link.send({ t: 'pause', v }); }
  play() { this.video.play().catch(() => {}); }
  attach(on) { this.on = on; this.active = true; this.play(); }
  async open() { this.active = true; }
  // Laat de telefoon gewoon staan en verbonden voor het volgende potje
  stop() { this.active = false; this.Hn = null; this.res = null; this.finding = false; this.paused = true; }
  quit() { this.stop(); this.link.send({ t: 'bye' }); this.link.close(true); this.video.srcObject = null; }
  // Zoomen op dit scherm is een uitsnede; de telefoon zoekt dan ook alleen daar
  async setHard() {}
  area() { return Camera.prototype.area.call(this); }
  other() { this.Hn = null; this.res = null; this.link.send({ t: 'other' }); }
  find(keep) {
    const now = performance.now(); if (!this.asked || now - this.asked > 2500) { this.asked = now; this.link.send({ t: 'find', keep: !!keep, look: this.look }); }
    const r = this.res; if (!this.ready || !r || now - r.at > 1500) return 0;
    this.found = sized(r.H, this.video.videoWidth, this.video.videoHeight); this.sure = r.sure; return r.conf;
  }
  setBoard(H) { this.Hn = unit(H, this.video.videoWidth, this.video.videoHeight); this.res = null; this.link.send({ t: 'board', H: this.Hn }); }
  view() { const H = this.H; if (!H) return null; const w = this.video.videoWidth, h = this.video.videoHeight, b = bounds(H, 235); return [(b.x0 + b.x1) / 2 / w, (b.y0 + b.y1) / 2 / h, (b.x1 - b.x0) / w, (b.y1 - b.y0) / h]; }
  // Berichten van de telefoon controleren voordat we ze gebruiken
  read(m) {
    if (m.t === 'found') { this.asked = 0; this.res = okH(m.H) && num(m.conf, 0, 20) ? { H: m.H, conf: m.conf, sure: !!m.sure, at: performance.now() } : null; return; }
    if (m.t !== 'ev' || !this.active) return; const e = m.e; if (!e) return;
    if (e.type !== 'dart') { if (['ready', 'still', 'moving', 'removed', 'cleared', 'moved'].includes(e.type)) this.on({ type: e.type }); return; }
    const g = Array.isArray(e.guess) && e.guess.slice(0, 5).filter(d => d && Number.isInteger(d.n) && (num(d.n, 0, 20) || d.n === 25) && Number.isInteger(d.m) && num(d.m, 0, d.n === 25 ? 2 : 3) && num(d.p, 0, 1.01)).map(d => ({ n: d.n, m: d.m, v: d.n * d.m, p: d.p }));
    if (!g || !g.length || !num(e.x, -400, 400) || !num(e.y, -400, 400)) return;
    let shot = null; const s = e.shot;
    if (s && pt(s.tip) && pt(s.tail) && num(s.mm, .05, 20) && num(s.w, 1, 1200) && num(s.h, 1, 1200) && typeof s.src === 'string' && s.src.startsWith('data:image/jpeg;base64,')) {
      const c = Object.assign(document.createElement('canvas'), { width: s.w, height: s.h }), i = new Image(); i.onload = () => { c.getContext('2d').drawImage(i, 0, 0, s.w, s.h); this.change(); }; i.src = s.src; shot = { c, tip: s.tip, tail: s.tail, mm: s.mm };
    }
    this.on({ type: 'dart', x: e.x, y: e.y, score: { n: g[0].n, m: g[0].m, v: g[0].v }, guess: g, shot });
  }
}

// Kant van de telefoon: stuurt beeld en pijlen, en doet wat het andere scherm vraagt
export class CamSender {
  constructor(code, cam, change) {
    this.cam = cam; this.last = null; cam.paused = true; this.state = '';
    this.link = new Link({ code, host: false, pre: CAM, on: (type, m) => { if (type === 'status') { this.state = m; if (m !== 'live') cam.paused = true; change(m); } else if (type === 'message') this.read(m); } });
    this.stream();
  }
  stream() { const t = this.cam.stream?.getVideoTracks()[0]; if (!t) return; try { t.contentHint = 'detail'; } catch { /* oud toestel */ } this.link.setStream(new MediaStream([t])); }
  async read(m) {
    const c = this.cam, w = c.video.videoWidth, h = c.video.videoHeight;
    if (m.t === 'pause') c.paused = !!m.v;
    else if (m.t === 'board' && okH(m.H) && w) c.setBoard(sized(m.H, w, h));
    else if (m.t === 'other') { this.last = null; await c.other(); try { await c.open(); this.stream(); } catch { c.on({ type: 'lost' }); } }
    else if (m.t === 'find') { // pas goed als hij twee keer op dezelfde plek zit
      const l = m.look; if (l && num(l.z, 1, 20) && num(l.x, 0, 1) && num(l.y, 0, 1)) c.look = { z: l.z * c.hard, x: l.x, y: l.y };
      const conf = c.find(m.keep), H = conf ? unit(c.found, w, h) : null, L = this.last, same = H && L && [2, 5].every(i => Math.abs(H[i] - L[i]) < .012); this.last = H; this.link.send({ t: 'found', H, conf: same ? conf : 0, sure: !!c.sure });
    } else if (m.t === 'bye') { c.paused = true; this.gone = true; }
  }
  event(e) {
    if (e.type === 'moved') this.last = null; if (e.type !== 'dart') return this.link.send({ t: 'ev', e: { type: e.type } });
    const s = e.shot, k = Math.min(1, 700 / Math.max(s.c.width, s.c.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(s.c.width * k), height: Math.round(s.c.height * k) }); c.getContext('2d').drawImage(s.c, 0, 0, c.width, c.height);
    this.link.send({ t: 'ev', e: { type: 'dart', x: e.x, y: e.y, guess: e.guess.slice(0, 5).map(({ n, m, p }) => ({ n, m, p })), shot: { src: c.toDataURL('image/jpeg', .72), w: c.width, h: c.height, tip: s.tip.map(v => v * k), tail: s.tail.map(v => v * k), mm: s.mm * k } } });
  }
  close() { this.link.send({ t: 'bye' }); this.link.close(true); }
}
