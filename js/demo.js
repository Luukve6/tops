// Demobord: een nagebootste camera, zodat je zonder bord kunt spelen en testen.
import { makeCam, drawBoard, drawDart, toRGBA } from './sim.js';
import { unproject } from './board.js';
export class Demo {
  constructor() {
    this.cam = makeCam({ pos: [230, -430, 900], f: 1.75, w: 720, h: 720 }); this.base = drawBoard(this.cam); this.img = this.base.slice();
    this.c = Object.assign(document.createElement('canvas'), { width: 720, height: 720 }); this.x = this.c.getContext('2d'); this.id = this.x.createImageData(720, 720);
    this.draw(); this.timer = setInterval(() => this.draw(), 110); this.stream = this.c.captureStream(15); this.n = 0;
  }
  draw() { toRGBA(this.img, 720, 720, { out: this.id.data, noise: 2.5 }); this.x.putImageData(this.id, 0, 0); }
  throwAt(x, y) { this.n++; drawDart(this.img, this.cam, { x, y, tx: (Math.random() - .5) * .2, ty: Math.random() * .22, col: [232, 90, 50] }); }
  throwPx(u, v) { const [x, y] = unproject(this.cam.H, u, v); this.throwAt(x, y); }
  clear() { this.img = this.base.slice(); this.n = 0; }
}
