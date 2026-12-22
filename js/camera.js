// Camera openen, bord volgen en het beeld op het bord inzoomen.
import { calibrate, Tracker } from './vision.js';
import { bounds, remap } from './board.js';

const WORK = 640;
export class Camera {
  constructor(on) {
    this.on = on; this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
    this.video.setAttribute('playsinline', ''); this.video.setAttribute('muted', '');
    this.tracker = new Tracker(); this.c = document.createElement('canvas'); this.x = this.c.getContext('2d', { willReadFrequently: true });
    this.facing = 'environment'; this.H = null; this.paused = false; this.hard = 1; this.look = { z: 1, x: .5, y: .5 };
  }
  get ready() { return !!this.stream && this.video.videoWidth > 0; }
  async open(demo) {
    this.stop(); this.demo = demo || null;
    if (demo) this.stream = demo.stream;
    else {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('geen camera'), { name: 'NoSupport' });
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(this.device ? { deviceId: { exact: this.device } } : { facingMode: { ideal: this.facing } }), width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 24, max: 30 } } });
      this.stream.getVideoTracks()[0].addEventListener('ended', () => { if (this.stream) this.on({ type: 'lost' }); });
    }
    this.hard = 1; this.look = { z: 1, x: .5, y: .5 };
    this.video.srcObject = this.stream; await this.video.play().catch(() => {});
    for (let i = 0; i < 60 && !this.video.videoWidth; i++) await new Promise(r => setTimeout(r, 50));
    this.size = [this.video.videoWidth, this.video.videoHeight];
    this.timer = setInterval(() => this.tick(), 90);
  }
  // Volgende camera: op een computer kunnen meerdere webcams of een iPhone zijn aangesloten
  async other() {
    const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId), now = this.stream?.getVideoTracks()[0]?.getSettings().deviceId;
    if (all.length > 1) this.device = all[(all.findIndex(d => d.deviceId === now) + 1) % all.length].deviceId;
    else { this.device = null; this.facing = this.facing === 'environment' ? 'user' : 'environment'; }
  }
  stop() {
    clearInterval(this.timer); const s = this.stream; this.stream = null; this.H = null; this.tracker.H = null;
    if (s && !this.demo) s.getTracks().forEach(t => t.stop()); this.video.srcObject = null;
  }
  // Zoom: eerst met de lens van het toestel als dat kan (echt scherper), de rest is een uitsnede. look: { z: hele zoom, x, y: midden }
  get lens() { const c = this.demo ? null : this.stream?.getVideoTracks()[0]?.getCapabilities?.().zoom; return c && c.max > 1 ? c : null; }
  async setHard(z) {
    const c = this.lens; if (!c) return; const want = Math.min(c.max, Math.max(1, z)); if (Math.abs(want - this.hard) < .02) return;
    try { await this.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: want }] }); this.hard = want; } catch { /* toestel weigert: dan alleen de uitsnede */ }
  }
  // Deel van het beeld waar we nu naar kijken, als fractie: [midden x, midden y, breedte, hoogte]
  area() { const k = Math.min(1, this.hard / this.look.z), c = v => Math.min(1 - k / 2, Math.max(k / 2, v)); return [c(this.look.x), c(this.look.y), k, k]; }
  // Zoek het bord in het beeld, of in het stuk waarop is ingezoomd. Geeft de zekerheid terug. keep: staat de camera nog bijna hetzelfde, dan blijft de 20 waar hij was.
  find(keep) {
    if (!this.ready) return 0;
    const { videoWidth: w, videoHeight: h } = this.video, [cx, cy, part] = keep && this.H ? [.5, .5, 1] : this.area(), X = (cx - part / 2) * w, Y = (cy - part / 2) * h, k = Math.min(1, 960 / Math.max(w, h) / part), W = Math.round(w * part * k), H = Math.round(h * part * k);
    this.c.width = W; this.c.height = H; this.x.drawImage(this.video, X, Y, w * part, h * part, 0, 0, W, H);
    const r = calibrate(this.x.getImageData(0, 0, W, H).data, W, H, keep && this.H ? remap(this.H, 0, 0, k) : undefined); if (!r) return 0;
    this.found = remap(remap(r.H, 0, 0, 1 / k), -X, -Y, 1); this.sure = r.turned; return r.conf;
  }
  // H in videopixels
  setBoard(H) {
    const { videoWidth: w, videoHeight: h } = this.video, b = bounds(H, 240), s = Math.min(1.5, WORK / Math.max(b.x1 - b.x0, b.y1 - b.y0));
    this.H = H; this.size = [w, h];
    this.crop = { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0, s, W: Math.round((b.x1 - b.x0) * s), H: Math.round((b.y1 - b.y0) * s) };
    this.tracker.setBoard(remap(H, b.x0, b.y0, s), this.crop.W, this.crop.H, { cx: (w / 2 - b.x0) * s, cy: (h / 2 - b.y0) * s, f: .85 * Math.max(w, h) * s * this.hard });
  }
  tick() {
    if (!this.ready || document.hidden || this.paused) return;
    const v = this.video;
    if (this.H && (v.videoWidth !== this.size[0] || v.videoHeight !== this.size[1])) { this.H = null; this.tracker.H = null; this.on({ type: 'moved' }); return; }
    if (!this.H) return;
    const c = this.crop; if (this.c.width !== c.W || this.c.height !== c.H) { this.c.width = c.W; this.c.height = c.H; }
    this.x.fillStyle = '#000'; this.x.fillRect(0, 0, c.W, c.H); this.x.drawImage(v, -c.x * c.s, -c.y * c.s, v.videoWidth * c.s, v.videoHeight * c.s);
    const e = this.tracker.feed(this.x.getImageData(0, 0, c.W, c.H).data, performance.now());
    if (e?.type === 'dart') e.shot = this.shot(e);
    if (e) this.on(e);
  }
  // Foto van het bord met deze pijl, in de scherpte van de camera. tip en tail in pixels van de foto.
  shot(e) {
    const { x, y, w, h, s } = this.crop, c = document.createElement('canvas'), k = Math.min(1, 1100 / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(this.video, -x * k, -y * k, this.video.videoWidth * k, this.video.videoHeight * k);
    const at = ([u, v]) => [u / s * k, v / s * k]; return { c, tip: at([e.u, e.v]), tail: at(e.tail), mm: Math.min(w, h) * k / 480 };
  }
  // Uitsnede rond het bord, als fractie van het beeld; gaat ook naar de tegenstander.
  view() {
    if (!this.H) return null; const { videoWidth: w, videoHeight: h } = this.video, b = bounds(this.H, 235);
    return [(b.x0 + b.x1) / 2 / w, (b.y0 + b.y1) / 2 / h, (b.x1 - b.x0) / w, (b.y1 - b.y0) / h];
  }
}

// Plaats een video zo dat het bord (view) in de doos past. Geeft { s, x, y }.
export function place(video, box, view, bottom = 0, top = 0) {
  const w = video.videoWidth || 16, h = video.videoHeight || 9, W = box.clientWidth, H = box.clientHeight - bottom - top;
  let s, cx, cy;
  if (view) { s = Math.min(W / (view[2] * w), H / (view[3] * h)); s = Math.max(s, .2); cx = view[0] * w; cy = view[1] * h; }
  else { s = Math.max(W / w, (H + bottom + top) / h); cx = w / 2; cy = h / 2; }
  const x = W / 2 - cx * s, y = (view ? top + H / 2 : (H + bottom + top) / 2) - cy * s;
  video.style.width = w + 'px'; video.style.height = h + 'px'; video.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  return { s, x, y };
}
