// Palco do Hub: o personagem em foco grande (idle animado), o parceiro da IA atrás e o pet na frente.
// Os quadros são gerados na escala nativa da expedição (K 1,25) e o canvas inteiro é ampliado em passo inteiro
// pelo CSS (pixel limpo). Pedestal com aro de luz desenhado em pixel no próprio canvas.
import { withHubK } from '../../art/legacy';
import { anchor, type ActorArt } from '../../art/sprites';

const K_LEAD = 1.25, K_PARTNER = 1.05, K_PET = 1.25;
/** altura útil aproximada de um personagem em unidades cruas da arte (ART_DIRECTION: 104–112) */
const BODY = 110;

interface Actor { art: ActorArt; K: number; key: string; fi: number; acc: number }
export interface Cast { lead: ActorArt | null; partner: ActorArt | null; pet: ActorArt | null; key: { lead: string; partner: string; pet: string } }

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class HubStage {
  readonly cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private W = 160; private H = 160; private scale = 3;
  private lead: Actor | null = null; private partner: Actor | null = null; private pet: Actor | null = null;
  /** 0..1: entrada do personagem novo (desliza e acende) */
  private enter = 1;
  private frames = new Map<string, HTMLCanvasElement>();
  private ro: ResizeObserver;
  private t = 0;

  constructor(private host: HTMLElement) {
    this.cv = document.createElement('canvas');
    this.cv.className = 'hb-cv';
    this.cv.setAttribute('aria-hidden', 'true');
    this.g = this.cv.getContext('2d')!;
    host.appendChild(this.cv);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  dispose(): void { this.ro.disconnect(); this.frames.clear(); }

  /**
   * Escala inteira EM PIXELS DO APARELHO (devicePixelRatio) pro líder ocupar ~84% da altura do palco, e o canvas
   * posicionado em coordenada inteira (sem translate de meio pixel): cada pixel da arte vira um bloco igual (sem mixel).
   */
  private resize(): void {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    const want = (h * dpr * 0.84) / (BODY * K_LEAD);
    this.scale = Math.max(1, Math.min(14, Math.floor(want)));
    const devW = Math.round(w * dpr), devH = Math.round(h * dpr);
    this.W = Math.ceil(devW / this.scale); this.H = Math.ceil(devH / this.scale);
    this.cv.width = this.W; this.cv.height = this.H;
    const cssW = (this.W * this.scale) / dpr, cssH = (this.H * this.scale) / dpr;
    this.cv.style.width = cssW + 'px';
    this.cv.style.height = cssH + 'px';
    // centralizado e encostado embaixo, em pixel inteiro do aparelho
    this.cv.style.left = Math.round(((w - cssW) / 2) * dpr) / dpr + 'px';
    this.cv.style.top = Math.round((h - cssH) * dpr) / dpr + 'px';
    this.g.imageSmoothingEnabled = false;
  }

  setCast(c: Cast): void {
    const mk = (art: ActorArt | null, K: number, key: string, prev: Actor | null): Actor | null => {
      if (!art) return null;
      if (prev && prev.key === key) return prev;
      return { art, K, key, fi: 0, acc: Math.random() * 100 };
    };
    const old = this.lead?.key;
    this.lead = mk(c.lead, K_LEAD, 'L' + c.key.lead, this.lead);
    this.partner = mk(c.partner, K_PARTNER, 'P' + c.key.partner, this.partner);
    this.pet = mk(c.pet, K_PET, 'T' + c.key.pet, this.pet);
    if (old !== this.lead?.key) this.enter = reduced() ? 1 : 0;
    // limpa quadros de quem saiu
    const keep = [this.lead?.key, this.partner?.key, this.pet?.key];
    for (const k of this.frames.keys()) if (!keep.some((p) => p && k.startsWith(p + '|'))) this.frames.delete(k);
  }

  private frame(a: Actor): HTMLCanvasElement {
    const k = a.key + '|' + a.fi;
    let cv = this.frames.get(k);
    if (!cv) { cv = withHubK(a.K, () => a.art.frame('idle', a.fi)); this.frames.set(k, cv); }
    return cv;
  }

  private step(a: Actor | null, dt: number): void {
    if (!a) return;
    const A = a.art.F.ANIMS.idle;
    if (!A) return;
    a.acc += dt * 1000;
    let d = A.dur(a.fi) || 120;
    while (a.acc >= d) { a.acc -= d; a.fi = (a.fi + 1) % A.n; d = A.dur(a.fi) || 120; }
  }

  private drawActor(a: Actor, x: number, y: number, face: 1 | -1, alpha = 1, filter = 'none'): void {
    const cv = this.frame(a), { ax, gy } = anchor(a.art.F, cv), g = this.g;
    g.save();
    g.globalAlpha = alpha;
    g.filter = filter;
    g.translate(Math.round(x), Math.round(y));
    if (face < 0) g.scale(-1, 1);
    g.drawImage(cv, -Math.round(ax), -Math.round(gy));
    g.restore();
  }

  /** Disco achatado em pixel: sombra, topo de pedra e aro de luz vermelha pulsando. */
  private pedestal(cx: number, cy: number, rw: number): void {
    const g = this.g, rh = Math.max(4, Math.round(rw * 0.26));
    const row = (r: number, rhh: number, col: string, dy = 0) => {
      g.fillStyle = col;
      for (let y = -rhh; y <= rhh; y++) {
        const w = Math.round(r * Math.sqrt(1 - (y * y) / (rhh * rhh + 0.01)));
        g.fillRect(Math.round(cx - w), Math.round(cy + y + dy), w * 2, 1);
      }
    };
    const pulse = reduced() ? 0.6 : 0.5 + 0.5 * Math.sin(this.t * 2.2);
    row(rw + 10, rh + 3, `rgba(255,46,77,${0.10 + 0.08 * pulse})`, 1);
    row(rw + 2, rh + 1, '#ff2e4d', 2);   // aro (lado de baixo aparece como faixa)
    row(rw, rh, '#2a1030', 2);           // corpo
    row(rw, rh, '#3d2050');              // topo
    row(rw - 3, rh - 1, '#4a2a62');
    // brilho do aro na frente (meia-lua de baixo)
    g.fillStyle = `rgba(255,140,120,${0.55 + 0.35 * pulse})`;
    for (let x = -rw + 3; x <= rw - 3; x++) {
      const y = Math.round(rh * Math.sqrt(1 - (x * x) / (rw * rw)));
      g.fillRect(Math.round(cx + x), Math.round(cy + y + 1), 1, 1);
    }
    // sombra do personagem no topo
    g.fillStyle = 'rgba(8,2,14,.55)';
    for (let y = -2; y <= 2; y++) { const w = Math.round(rw * 0.55 * Math.sqrt(1 - (y * y) / 6.25)); g.fillRect(Math.round(cx - w), Math.round(cy + y - 1), w * 2, 1); }
  }

  update(dt: number): void {
    this.t += dt;
    if (this.enter < 1) this.enter = Math.min(1, this.enter + dt / 0.28);
    this.step(this.lead, dt); this.step(this.partner, dt); this.step(this.pet, dt);
  }

  draw(): void {
    const g = this.g, W = this.W, H = this.H;
    g.clearRect(0, 0, W, H);
    const ground = H - Math.max(14, Math.round(H * 0.1));
    const lx = Math.round(W * 0.5);
    // parceiro atrás, à esquerda, um pouco acima (profundidade) e escurecido
    if (this.partner) {
      const px = lx - Math.round(Math.min(BODY * K_LEAD * 0.5, W * 0.3)), py = ground - Math.round(H * 0.05);
      g.fillStyle = 'rgba(8,2,14,.45)'; g.fillRect(px - 14, py - 1, 28, 3);
      this.drawActor(this.partner, px, py, 1, 0.95, 'brightness(0.62) saturate(0.85)');
    }
    this.pedestal(lx, ground, Math.round(BODY * K_LEAD * 0.42));
    if (this.lead) {
      const e = 1 - Math.pow(1 - this.enter, 3);
      this.drawActor(this.lead, lx + Math.round((1 - e) * 10), ground, 1, 0.25 + 0.75 * e, e < 1 ? `brightness(${1 + (1 - e) * 1.5})` : 'none');
    }
    // pet na frente, à direita, olhando pro líder
    if (this.pet) {
      const tx = lx + Math.round(Math.min(BODY * K_LEAD * 0.5, W * 0.3)), ty = ground + Math.round(H * 0.04);
      g.fillStyle = 'rgba(8,2,14,.5)'; g.fillRect(tx - 10, ty - 1, 20, 3);
      this.drawActor(this.pet, tx, ty, -1);
    }
  }
}
