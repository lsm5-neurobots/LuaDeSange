// Cenário animado da tela de título: Marco Zero (Recife Antigo) em noite de Lua de Sangue.
// Céu estrelado → lua enorme com nuvens → horizonte da cidade e a torre do Parque das Esculturas no arrecife →
// rio com o reflexo da lua → cais com balaustrada, postes e zumbis passando → piso com a rosa dos ventos →
// heróis em pose → névoa, brasas e vinheta. Tudo em pixel art numa resolução baixa ampliada em passo inteiro.
// As camadas fixas são montadas uma vez por tamanho de tela; por quadro só se compõe (barato).
import { ditherHalo, ditherSky, pixCloud, type RGB } from '../pixdither';
import { EXP, withHubK, type Factory } from '../../art/legacy';
import { anchor, type ActorArt } from '../../art/sprites';
import { settings } from '../../core/settings';

export interface TitleCast { lead: ActorArt; partner: ActorArt | null; pet: ActorArt | null }
export type TitlePhase = 'press' | 'menu';

const BODY = 110; // altura útil de um personagem em unidades cruas da arte
const MARGIN = 28; // sobra lateral das camadas (parallax não mostra borda)

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  return [c, g];
}

interface Slot { art: ActorArt; K: number; key: string; fi: number; acc: number; x: number; y: number }
interface ZType { F: Factory; name: string; frames: HTMLCanvasElement[]; n: number; dur: number }
interface Walker { z: ZType; x: number; v: number; t: number; dy: number }
interface Ember { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string }

export class TitleScene {
  readonly cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private ro: ResizeObserver;
  scale = 3; VW = 480; VH = 270; portrait = false;
  private s = 1;
  // layout
  private hz = 160; private quay = 196; private moonX = 240; private moonY = 80; private moonR = 56;
  // camadas prontas
  private sky!: HTMLCanvasElement; private moon!: HTMLCanvasElement; private clouds!: HTMLCanvasElement;
  private far!: HTMLCanvasElement; private water!: HTMLCanvasElement; private rail!: HTMLCanvasElement;
  private floor!: HTMLCanvasElement; private rose!: HTMLCanvasElement; private fog!: HTMLCanvasElement;
  private vign!: HTMLCanvasElement; private halo!: HTMLCanvasElement;
  private lamps: number[] = [];
  private stars: { x: number; y: number; p: number }[] = [];
  // atores
  private cast: TitleCast | null = null;
  private lead: Slot | null = null; private partner: Slot | null = null; private pet: Slot | null = null;
  private frames = new Map<string, HTMLCanvasElement>();
  private K = 1.25;
  private phase: TitlePhase = 'press';
  private mix = 0; // 0 = pose do título, 1 = pose do menu
  // zumbis do cais
  private ztypes: ZType[] = [];
  private zjobs: { z: ZType; fi: number }[] = [];
  private walkers: Walker[] = [];
  private embers: Ember[] = [];
  private t = 0; private cam = 0; private ptr = 0; private ptrT = 0;
  private dirty = true;

  constructor(private host: HTMLElement) {
    [this.cv, this.g] = canvas(1, 1);
    this.cv.className = 'tt-scene';
    this.cv.setAttribute('aria-hidden', 'true');
    host.appendChild(this.cv);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  dispose(): void { this.ro.disconnect(); this.frames.clear(); this.zjobs = []; this.walkers = []; }

  /** Personagens em pose (do save ou o elenco padrão). */
  setCast(c: TitleCast): void { this.cast = c; this.frames.clear(); this.placeActors(); this.dirty = true; }
  setPhase(p: TitlePhase): void { this.phase = p; if (reducedMotion()) this.mix = p === 'menu' ? 1 : 0; this.dirty = true; }
  /** -1..1 (posição horizontal do mouse) → parallax leve. */
  setPointer(nx: number): void { this.ptrT = Math.max(-1, Math.min(1, nx)); }

  // ---------------------------------------------------------------- tamanho / layout
  private resize(): void {
    // tela oculta / ainda sem tamanho: monta no tamanho padrão (o cenário quebra abaixo disso); o próximo resize acerta
    const tiny = this.host.clientWidth < 64 || this.host.clientHeight < 64;
    const w = tiny ? 960 : this.host.clientWidth, h = tiny ? 540 : this.host.clientHeight;
    this.portrait = h > w * 1.08;
    const unit = this.portrait ? w / 200 : h / 270;
    this.scale = Math.max(1, Math.round(unit));
    this.VW = Math.ceil(w / this.scale); this.VH = Math.ceil(h / this.scale);
    this.cv.width = this.VW; this.cv.height = this.VH;
    this.cv.style.width = this.VW * this.scale + 'px';
    this.cv.style.height = this.VH * this.scale + 'px';
    this.g.imageSmoothingEnabled = false;
    this.s = this.portrait ? this.VW / 210 : this.VH / 270;
    const P = this.portrait;
    this.hz = Math.round(this.VH * (P ? 0.38 : 0.6));
    this.quay = Math.round(this.VH * (P ? 0.47 : 0.735));
    this.moonX = Math.round(this.VW * 0.5);
    this.moonY = Math.round(this.VH * (P ? 0.16 : 0.3));
    this.moonR = Math.round(P ? this.VW * 0.3 : this.VH * 0.25);
    const bodyH = this.VH * (P ? 0.27 : 0.44);
    const K = Math.max(0.6, Math.min(2.4, Math.round((bodyH / BODY) * 20) / 20));
    if (K !== this.K) { this.K = K; this.frames.clear(); this.resetZombies(); }
    this.build();
    this.placeActors();
    if (!this.ztypes.length) this.resetZombies();
    this.dirty = true;
    this.draw(0);
  }

  /** Posição alvo de cada ator na pose atual (mix 0..1 entre título e menu). */
  private target(role: 'lead' | 'partner' | 'pet'): { x: number; y: number } {
    const W = this.VW, H = this.VH, m = this.mix, P = this.portrait;
    const gy = Math.round(H * (P ? lerp(0.66, 0.5, m) : 0.94));
    if (P) {
      const xs = { lead: [0.3, 0.42], partner: [0.76, 0.66], pet: [0.5, 0.82] }[role];
      return { x: Math.round(W * lerp(xs[0], xs[1], m)), y: gy + (role === 'pet' ? 2 : role === 'partner' ? -Math.round(H * 0.02 * m) : 0) };
    }
    const xs = { lead: [0.22, 0.32], partner: [0.8, 0.19], pet: [0.33, 0.43] }[role];
    const dy = role === 'partner' ? -Math.round(H * 0.035 * m) : role === 'pet' ? Math.round(H * 0.012) : 0;
    return { x: Math.round(W * lerp(xs[0], xs[1], m)), y: gy + dy };
  }

  private placeActors(): void {
    const c = this.cast; if (!c) return;
    const mk = (art: ActorArt | null, k: number, key: string, role: 'lead' | 'partner' | 'pet', prev: Slot | null): Slot | null => {
      if (!art) return null;
      const p = this.target(role);
      if (prev && prev.art === art && prev.K === k) { prev.x = p.x; prev.y = p.y; return prev; }
      return { art, K: k, key, fi: 0, acc: Math.random() * 400, x: p.x, y: p.y };
    };
    this.lead = mk(c.lead, this.K, 'L', 'lead', this.lead);
    this.partner = mk(c.partner, Math.round(this.K * 0.9 * 20) / 20, 'P', 'partner', this.partner);
    this.pet = mk(c.pet, this.K, 'T', 'pet', this.pet);
  }

  // ---------------------------------------------------------------- camadas fixas
  private build(): void {
    const W = this.VW, H = this.VH, s = this.s, R = rng(1977);
    const LW = W + MARGIN * 2;

    // céu: degradê em dither 2×2 (roxo no alto → vinho/brasa no horizonte)
    {
      const [c, g] = canvas(W, H); this.sky = c;
      const stops: [number, RGB][] = [[0, [8, 4, 18]], [0.35, [24, 8, 42]], [0.62, [64, 12, 50]], [0.82, [128, 22, 52]], [1, [190, 48, 52]]];
      ditherSky(g, W, H, this.hz, stops, 16); // degradê em dither 2×2, sem faixa retangular
      this.stars = [];
      const n = Math.round((W * this.hz) / 260);
      for (let i = 0; i < n; i++) {
        const x = Math.floor(R() * W), y = Math.floor(R() * this.hz * 0.7), b = R();
        g.fillStyle = b > 0.85 ? '#fff2cc' : b > 0.5 ? '#c9b6ff' : '#5d4a98';
        g.fillRect(x, y, 1, 1);
        if (b > 0.93) this.stars.push({ x, y, p: R() * 6.28 });
      }
    }

    // lua: halo em anéis + disco com crateras e luz vindo de cima à esquerda
    {
      const r = this.moonR, hr = r + Math.round(r * 0.75), D = hr * 2 + 2;
      const [c, g] = canvas(D, D); this.moon = c;
      const cx = hr + 1, cy = hr + 1;
      // halo: 3 anéis chapados com borda em dither ordenado 2×2 (mesmo padrão do mapa), nada de degradê suave
      ditherHalo(g, cx, cy, r, Math.max(2, Math.floor((hr - r) / 3)), ['rgba(255,46,77,.24)', 'rgba(255,46,77,.14)', 'rgba(255,46,77,.065)']);
      for (let y = -r; y <= r; y++) {
        const w = Math.floor(Math.sqrt(r * r - y * y));
        for (let x = -w; x <= w; x++) {
          const d = Math.min(1, Math.hypot(x + r * 0.24, y + r * 0.28) / (r * 1.6));
          g.fillStyle = d < 0.34 ? '#ffb48c' : d < 0.52 ? '#ff6c56' : d < 0.72 ? '#e4304a' : d < 0.9 ? '#a8183a' : '#6a0e2c';
          g.fillRect(cx + x, cy + y, 1, 1);
        }
      }
      const Rc = rng(77);
      const shade: Record<string, string> = { '#ffb48c': '#f39478', '#ff6c56': '#e4504a', '#e4304a': '#c42040', '#a8183a': '#8a1232', '#6a0e2c': '#5a0a26' };
      const d0 = g.getImageData(0, 0, D, D).data;
      for (let i = 0; i < 7; i++) {
        const a = Rc() * 6.28, dd = Rc() * r * 0.7, cr = Math.max(2, Math.round(r * (0.05 + Rc() * 0.1)));
        const kx = cx + Math.round(Math.cos(a) * dd), ky = cy + Math.round(Math.sin(a) * dd);
        for (let y = -cr; y <= cr; y++) {
          const w = Math.floor(Math.sqrt(cr * cr - y * y));
          for (let x = -w; x <= w; x++) {
            const X = kx + x, Y = ky + y, o = (Y * D + X) * 4;
            const col = '#' + [d0[o], d0[o + 1], d0[o + 2]].map((v) => (v ?? 0).toString(16).padStart(2, '0')).join('');
            const sh = shade[col]; if (!sh) continue;
            g.fillStyle = y === cr || (y > 0 && x === w) ? col : sh; // borda de baixo/direita acesa
            g.fillRect(X, Y, 1, 1);
          }
        }
      }
    }

    // nuvens finas (faixa que repete, atravessa a lua)
    {
      const CW = Math.max(LW, 360);
      const [c, g] = canvas(CW, Math.round(this.moonR * 2.6)); this.clouds = c;
      const Rn = rng(31), ch = c.height;
      // nuvens deitadas: miolo chapado, topo aceso pelo luar, contorno em dither 2×2 (repetem em laço na horizontal)
      for (let i = 0; i < 7; i++) {
        const w = Math.round((48 + Rn() * 90) * s), h = Math.max(5, Math.round((7 + Rn() * 6) * s));
        const x = Math.floor(Rn() * CW), y = Math.floor(ch * (0.12 + Rn() * 0.7));
        const [body, rim] = i % 3 === 0 ? ['#3e1240', '#62204c'] : ['#1c0828', '#34103a'];
        pixCloud(g, x, y, w, h, body, rim, Rn, CW);
      }
    }

    // horizonte: cidade ao longe + arrecife com a torre do Parque das Esculturas
    {
      const [c, g] = canvas(LW, H); this.far = c;
      const base = this.hz, Rf = rng(11);
      const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
      // camada de trás (vinho)
      for (let x = -2; x < LW;) {
        const bw = (6 + Rf() * 16) * s, bh = (6 + Rf() * 26) * s;
        px(x, base - bh, bw, bh + 1, '#3c1030');
        if (Rf() < 0.3) px(x + bw * 0.3, base - bh - 6 * s, 1, 6 * s, '#3c1030');
        x += bw + (Rf() < 0.4 ? 1 : 0);
      }
      // camada da frente (quase preta): sobrados com frontão, torres gêmeas de igreja, coqueiros, guindaste do porto
      const col = '#1d0718', win = 'rgba(255,170,70,.8)';
      for (let x = -2; x < LW;) {
        const k = Rf();
        if (k < 0.1) {
          const tw = Math.round((8 + Rf() * 4) * s), th = Math.round((18 + Rf() * 10) * s);
          for (const ox of [0, tw * 1.7]) {
            px(x + ox, base - th, tw, th, col);
            px(x + ox + tw * 0.2, base - th - 6 * s, tw * 0.6, 6 * s, col);
            px(x + ox + tw / 2 - 1, base - th - 12 * s, 2, 6 * s, col);
            px(x + ox + tw / 2 - 2 * s, base - th - 10 * s, 4 * s, 1, col);
            px(x + ox + tw / 2 - 1, base - th - 3 * s, 2, 2 * s, win);
          }
          px(x + tw, base - th * 0.6, tw * 0.7, th * 0.6, col);
          x += tw * 2.8;
        } else if (k < 0.2) {
          const th = (16 + Rf() * 10) * s, lean = Rf() < 0.5 ? -1 : 1;
          for (let i = 0; i < th; i++) px(x + Math.round(Math.sin((i / th) * 1.3) * 4 * s * lean), base - i, Math.max(1, s * 1.5), 1, col);
          const tx = x + Math.round(Math.sin(1.3) * 4 * s * lean), ty = base - th;
          for (const [dx, dy, l] of [[-1, 0, 8], [1, 0, 8], [-1, -1, 6], [1, -1, 6], [-1, 1, 5], [1, 1, 5]]) {
            for (let i = 0; i < l * s; i++) px(tx + dx * i, ty + dy * Math.floor(i / 2) + Math.floor((i * i) / (18 * s)), 2, 1, col);
          }
          x += 10 * s;
        } else if (k < 0.24) {
          const ch = (34 + Rf() * 10) * s; // guindaste
          px(x, base - ch, 2 * s, ch, col); px(x - 10 * s, base - ch, 30 * s, 2 * s, col); px(x + 18 * s, base - ch, 1, 14 * s, col);
          px(x - 1, base - ch - 1, 1, 1, '#ff2e4d');
          x += 24 * s;
        } else {
          const bw = (10 + Rf() * 14) * s, bh = (8 + Rf() * 14) * s;
          px(x, base - bh, bw, bh + 1, col);
          // frontão do sobrado
          for (let i = 0; i < 3 * s; i++) px(x + i, base - bh - i, bw - i * 2, 1, col);
          for (let wy = base - bh + 3 * s; wy < base - 3 * s; wy += 5 * s) for (let wx = x + 2 * s; wx < x + bw - 2 * s; wx += 4 * s) if (Rf() > 0.84) px(wx, wy, Math.max(1, s), Math.max(1, 1.5 * s), Rf() > 0.7 ? '#ffd23f' : win);
          x += bw + (Rf() < 0.3 ? 1 : 0);
        }
      }
      // arrecife + torre (coluna com anéis e topo arredondado), um pouco à direita
      const ry = Math.round(lerp(this.hz, this.quay, 0.32));
      const rx0 = Math.round(LW * 0.6), rx1 = Math.round(LW * 0.97);
      px(rx0, ry, rx1 - rx0, Math.max(2, 2 * s), '#170514'); px(rx0 + 4, ry - 1, rx1 - rx0 - 8, 1, '#2a0b24');
      const tx = Math.round(LW * (this.portrait ? 0.84 : 0.8)), th = Math.round(this.VH * (this.portrait ? 0.14 : 0.24)), tw = Math.max(3, Math.round(5 * s));
      px(tx, ry - th, tw, th, '#1a0616');
      for (let y = ry - th + 4; y < ry - 3; y += Math.max(3, Math.round(6 * s))) px(tx, y, tw, 1, '#2c0c26');
      px(tx + 1, ry - th - Math.max(2, Math.round(2 * s)), tw - 2, Math.max(2, Math.round(2 * s)), '#1a0616');
      px(tx, ry - th, 1, th, 'rgba(255,90,100,.45)'); // aro de luz do lado da lua
      // farolete na ponta do molhe
      px(rx0 + 6, ry - 6 * s, Math.max(2, s * 2), 6 * s, '#1a0616'); px(rx0 + 6, ry - 7 * s, Math.max(2, s * 2), Math.max(1, s), '#ff2e4d');
    }

    // rio: faixa escura com riscos de luz (o reflexo da lua é animado por quadro)
    {
      const [c, g] = canvas(LW, this.quay - this.hz + 2); this.water = c;
      const h = c.height;
      for (let y = 0; y < h; y++) {
        const t = y / Math.max(1, h);
        g.fillStyle = t < 0.2 ? '#4a1030' : t < 0.5 ? '#2c0a26' : '#1a0618';
        g.fillRect(0, y, LW, 1);
      }
      const Rw = rng(5);
      for (let i = 0; i < LW * h * 0.012; i++) {
        const y = Math.floor(Rw() * h), x = Math.floor(Rw() * LW), w = Math.round((3 + Rw() * 10) * s);
        g.fillStyle = y < h * 0.3 ? 'rgba(255,110,110,.18)' : 'rgba(170,70,140,.14)';
        g.fillRect(x, y, w, 1);
      }
    }

    // cais: borda do piso, balaustrada e postes (os zumbis passam por trás da balaustrada)
    {
      const rh = Math.max(5, Math.round(9 * s));
      const [c, g] = canvas(LW, rh + Math.round(44 * s) + 4); this.rail = c;
      const top = c.height - rh - 2;
      g.fillStyle = '#12040f'; g.fillRect(0, top, LW, 2); // corrimão
      g.fillStyle = '#3a1630'; g.fillRect(0, top, LW, 1);
      const step = Math.max(3, Math.round(5 * s));
      for (let x = 0; x < LW; x += step) { g.fillStyle = '#1a0716'; g.fillRect(x, top + 2, Math.max(1, Math.round(2 * s)), rh - 2); g.fillStyle = '#4a1c3a'; g.fillRect(x, top + 2, 1, rh - 2); }
      g.fillStyle = '#12040f'; g.fillRect(0, c.height - 2, LW, 2);
      this.lamps = [];
      const gap = Math.round(120 * s);
      for (let x = Math.round(gap * 0.4); x < LW; x += gap) {
        const ph = Math.round(40 * s);
        g.fillStyle = '#12040f'; g.fillRect(x, top - ph + 2, Math.max(2, Math.round(2 * s)), ph);
        g.fillRect(x - Math.round(3 * s), top - ph, Math.round(8 * s), Math.max(2, Math.round(3 * s)));
        g.fillStyle = '#ffd27a'; g.fillRect(x - Math.round(2 * s), top - ph + Math.max(2, Math.round(3 * s)), Math.round(6 * s), Math.max(1, Math.round(2 * s)));
        this.lamps.push(x + Math.round(s));
      }
      const hr = Math.round(26 * s);
      const [hc, hg] = canvas(hr * 2, hr * 2); this.halo = hc;
      // halo do poste também em anéis chapados com dither (sem degradê radial)
      const hk = Math.max(2, Math.round(hr * 0.18));
      ditherHalo(hg, hr, hr, hk, Math.max(1, Math.floor((hr - hk - 1) / 3)), ['rgba(255,170,100,.30)', 'rgba(255,130,80,.15)', 'rgba(255,90,60,.07)']);
      hg.fillStyle = 'rgba(255,200,120,.5)'; hg.beginPath(); for (let y = -hk; y <= hk; y++) { const w = Math.floor(Math.sqrt(hk * hk - y * y)); hg.rect(hr - w, hr + y, w * 2 + 1, 1); } hg.fill();
    }

    // piso do Marco Zero: pedra em perspectiva, linhas que fogem pro centro, luar no meio
    {
      const fh = H - this.quay;
      const [c, g] = canvas(LW, fh); this.floor = c;
      for (let y = 0; y < fh; y++) { const t = y / fh; g.fillStyle = t < 0.08 ? '#3a1834' : t < 0.4 ? '#2a1028' : '#1a0a1c'; g.fillRect(0, y, LW, 1); }
      let yy = 2, gap = 2;
      while (yy < fh) { g.fillStyle = 'rgba(10,2,10,.5)'; g.fillRect(0, Math.round(yy), LW, 1); gap *= 1.35; yy += Math.max(2, gap * s); }
      const vx = LW / 2;
      for (let i = -14; i <= 14; i++) {
        const x0 = vx + i * 22 * s, x1 = vx + i * 70 * s;
        for (let y = 0; y < fh; y += 1) { const x = Math.round(lerp(x0, x1, y / fh)); g.fillStyle = 'rgba(10,2,10,.45)'; g.fillRect(x, y, 1, 1); }
      }
      const gr = g.createRadialGradient(vx, fh * 0.15, 0, vx, fh * 0.15, LW * 0.45);
      gr.addColorStop(0, 'rgba(255,90,100,.16)'); gr.addColorStop(1, 'rgba(255,90,100,0)');
      g.fillStyle = gr; g.fillRect(0, 0, LW, fh);
    }

    // rosa dos ventos do Marco Zero (mosaico no chão, achatado pela perspectiva)
    {
      const rx = Math.round(this.portrait ? W * 0.44 : Math.min(W * 0.2, 120 * s)), ry = Math.max(6, Math.round(rx * 0.26));
      const [c, g] = canvas(rx * 2 + 4, ry * 2 + 4); this.rose = c;
      const cx = rx + 2, cy = ry + 2;
      const inside = (x: number, y: number, a: number, b: number) => (x * x) / (a * a) + (y * y) / (b * b) <= 1;
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        if (!inside(x, y, rx, ry)) continue;
        const outer = !inside(x, y, rx - 2, ry - 1), ring2 = !inside(x, y, rx * 0.86, ry * 0.86) && inside(x, y, rx * 0.9, ry * 0.9);
        const ang = Math.atan2(y / ry, x / rx), d = Math.hypot(x / rx, y / ry);
        // estrela de 8 pontas
        const k = Math.abs(Math.cos(ang * 4)), big = Math.abs(Math.cos(ang * 2)) > 0.92;
        const star = d < 0.18 + 0.62 * Math.pow(k, 6) * (big ? 1 : 0.7);
        let col = (x + y) % 2 ? '#2e1230' : '#2a1029';
        if (ring2) col = '#5a2244';
        if (star) col = (ang > 0) !== ((Math.floor((ang + Math.PI) / (Math.PI / 4)) % 2) === 0) ? '#7a2a4c' : '#a03a56';
        if (outer) col = '#c2405a';
        g.fillStyle = col; g.fillRect(cx + x, cy + y, 1, 1);
      }
    }

    // névoa: faixa que repete (blocos translúcidos em pixel)
    {
      const FW = 320, FH = Math.max(12, Math.round(H * 0.16));
      const [c, g] = canvas(FW, FH); this.fog = c;
      const Rg = rng(99);
      for (let i = 0; i < 26; i++) {
        const w = Math.round((30 + Rg() * 70) * s), h = Math.max(2, Math.round((3 + Rg() * 6) * s));
        const x = Math.floor(Rg() * FW), y = Math.floor(Rg() * (FH - h));
        g.fillStyle = `rgba(255,120,140,${0.035 + Rg() * 0.05})`;
        g.fillRect(x, y, w, h); g.fillRect(x - FW, y, w, h);
      }
    }

    // vinheta: cantos escuros + faixa de baixo pra leitura dos textos
    {
      const [c, g] = canvas(W, H); this.vign = c;
      const gr = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.max(W, H) * 0.75);
      gr.addColorStop(0, 'rgba(6,2,12,0)'); gr.addColorStop(1, 'rgba(6,2,12,.7)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const gb = g.createLinearGradient(0, H * 0.8, 0, H);
      gb.addColorStop(0, 'rgba(6,2,12,0)'); gb.addColorStop(1, 'rgba(6,2,12,.55)');
      g.fillStyle = gb; g.fillRect(0, H * 0.8, W, H * 0.2);
    }
  }

  // ---------------------------------------------------------------- zumbis
  private resetZombies(): void {
    this.walkers = []; this.zjobs = []; this.ztypes = [];
    let A: any;
    try { A = EXP(); } catch { return; }
    const names = ['ERR', 'COR', 'CUSP'];
    for (const name of names) {
      const F = A[name] as Factory | undefined;
      if (!F?.ANIMS?.walk) continue;
      const z: ZType = { F, name, frames: [], n: F.ANIMS.walk.n, dur: (F.ANIMS.walk.dur?.(0) ?? 130) / 1000 };
      this.ztypes.push(z);
      for (let i = 0; i < z.n; i++) this.zjobs.push({ z, fi: i });
    }
    if (!this.ztypes.length) return;
    const n = this.portrait ? 4 : Math.max(4, Math.round(this.VW / 70));
    const R = rng(404);
    for (let i = 0; i < n; i++) {
      const dir = R() < 0.5 ? -1 : 1;
      this.walkers.push({ z: this.ztypes[i % this.ztypes.length], x: R() * (this.VW + 80) - 40, v: dir * (14 + R() * 10) * this.s, t: R() * 3, dy: R() < 0.5 ? 0 : -Math.round(2 * this.s) });
    }
  }

  /** Gera 1 quadro de zumbi (silhueta tingida). Retorna false quando não há mais o que gerar. */
  genStep(): boolean {
    const j = this.zjobs.shift(); if (!j) return false;
    try {
      const PIX = EXP().PIX, old = PIX.getK?.() ?? 0.7;
      PIX.setK(Math.max(0.3, this.K * 0.34));
      let raw: HTMLCanvasElement;
      try { raw = j.z.F.frame('enluarado', 'walk', j.fi, 5); } finally { PIX.setK(old); }
      const [c, g] = canvas(raw.width, raw.height);
      g.drawImage(raw, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(30,6,30,.78)'; g.fillRect(0, 0, c.width, c.height);
      // aro de luz em cima (lua)
      const [r, rg] = canvas(raw.width, raw.height);
      rg.drawImage(raw, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = 'rgba(255,60,90,.7)'; rg.fillRect(0, 0, r.width, r.height);
      const [o, og] = canvas(raw.width, raw.height);
      og.drawImage(r, 0, -1); og.drawImage(c, 0, 0);
      (o as any)._F = j.z.F; (o as any)._raw = raw;
      j.z.frames[j.fi] = o;
    } catch { j.z.frames[j.fi] = document.createElement('canvas'); }
    this.dirty = true;
    return this.zjobs.length > 0;
  }
  get generating(): boolean { return this.zjobs.length > 0; }

  // ---------------------------------------------------------------- atores
  /** Quadro do ator já com luz da noite e aro vermelho da lua (em cache). */
  private actorFrame(a: Slot): HTMLCanvasElement {
    const k = a.key + a.K + '|' + a.fi;
    let o = this.frames.get(k);
    if (o) return o;
    const raw = withHubK(a.K, () => a.art.frame('idle', a.fi));
    const [c, g] = canvas(raw.width + 2, raw.height + 2);
    const [r, rg] = canvas(raw.width, raw.height);
    rg.drawImage(raw, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#ff4566'; rg.fillRect(0, 0, r.width, r.height);
    g.drawImage(r, 1, 0); g.drawImage(r, 2, 1); // aro em cima e no lado
    g.drawImage(raw, 1, 1);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(40,8,60,.22)'; g.fillRect(0, 0, c.width, c.height); // tom da noite
    (c as any)._ax = anchor(a.art.F, raw).ax + 1; (c as any)._gy = anchor(a.art.F, raw).gy + 1;
    this.frames.set(k, c);
    return c;
  }

  private stepActor(a: Slot | null, dt: number): void {
    if (!a) return;
    const A = a.art.F.ANIMS.idle; if (!A) return;
    a.acc += dt * 1000;
    let d = A.dur(a.fi) || 120;
    while (a.acc >= d) { a.acc -= d; a.fi = (a.fi + 1) % A.n; d = A.dur(a.fi) || 120; }
  }

  private drawActor(a: Slot, face: 1 | -1, off: number): void {
    const g = this.g, cv = this.actorFrame(a), ax = (cv as any)._ax, gy = (cv as any)._gy;
    const x = Math.round(a.x + off), y = Math.round(a.y);
    if (settings.q.shadows) {
      const w = Math.round(cv.width * 0.3);
      g.fillStyle = 'rgba(6,0,10,.55)'; g.fillRect(x - w, y - 1, w * 2, 3); g.fillRect(x - w + 2, y + 2, w * 2 - 4, 1);
    }
    g.save(); g.translate(x, y); if (face < 0) g.scale(-1, 1);
    g.drawImage(cv, -ax, -gy); g.restore();
  }

  // ---------------------------------------------------------------- quadro
  /** Avança o tempo (dt em s) e desenha. Com movimento reduzido só redesenha quando algo mudou. */
  draw(dt: number): void {
    const reduced = reducedMotion();
    const Q = settings.q;
    if (reduced) dt = 0;
    this.t += dt;
    // transição título ↔ menu
    const goal = this.phase === 'menu' ? 1 : 0;
    if (this.mix !== goal) {
      this.mix = reduced ? goal : (goal > this.mix ? Math.min(goal, this.mix + dt / 0.5) : Math.max(goal, this.mix - dt / 0.5));
      this.dirty = true;
    }
    const e = this.mix < 0.5 ? 4 * this.mix ** 3 : 1 - Math.pow(-2 * this.mix + 2, 3) / 2;
    for (const [role, a] of [['lead', this.lead], ['partner', this.partner], ['pet', this.pet]] as const) {
      if (!a) continue;
      const save = this.mix; this.mix = e; const p = this.target(role); this.mix = save;
      a.x = p.x; a.y = p.y;
    }
    if (reduced && !this.dirty) return;
    this.dirty = false;

    this.ptr = lerp(this.ptr, this.ptrT, Math.min(1, dt * 3));
    this.cam = (reduced ? 0 : Math.sin(this.t * 0.09) * 10) + this.ptr * 14;
    const g = this.g, W = this.VW, H = this.VH, cam = this.cam;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(this.sky, 0, 0);
    // estrelas que piscam
    if (Q.skyAnim) for (const st of this.stars) {
      const a = 0.5 + 0.5 * Math.sin(this.t * 2 + st.p);
      if (a > 0.6) { g.fillStyle = `rgba(255,242,204,${(a - 0.6) * 1.6})`; g.fillRect(st.x - 1, st.y, 3, 1); g.fillRect(st.x, st.y - 1, 1, 3); }
    }
    // lua (halo respira devagar)
    const mo = this.moon, mx = Math.round(this.moonX - mo.width / 2 - cam * 0.05), my = Math.round(this.moonY - mo.height / 2);
    g.drawImage(mo, mx, my);
    if (Q.glow) {
      g.globalAlpha = 0.12 + 0.1 * Math.sin(this.t * 0.8);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(mo, mx, my);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    // nuvens
    {
      const c = this.clouds, cx = -(((this.t * (Q.skyAnim ? 3 : 0) + cam * 0.1) % c.width) + c.width) % c.width;
      const cy = Math.round(this.moonY - c.height / 2);
      g.drawImage(c, Math.round(cx), cy); g.drawImage(c, Math.round(cx + c.width), cy);
    }
    // horizonte e rio
    g.drawImage(this.far, Math.round(-MARGIN - cam * 0.2), 0);
    g.drawImage(this.water, Math.round(-MARGIN - cam * 0.3), this.hz);
    // reflexo da lua no rio (riscos que tremem)
    {
      const rows = Math.max(4, Math.floor((this.quay - this.hz) / 2) - 1), wmax = this.moonR * 0.9;
      for (let i = 0; i < rows; i++) {
        const y = this.hz + 1 + i * 2, k = i / rows;
        const w = Math.round(wmax * (0.35 + 0.65 * k) * (0.55 + 0.45 * Math.sin(this.t * 2.3 + i * 1.9)));
        const x = Math.round(this.moonX - cam * 0.3 + Math.sin(this.t * 1.3 + i) * 3 - w / 2);
        g.fillStyle = `rgba(255,${120 - i * 3},${110 - i * 3},${0.55 - k * 0.35})`;
        g.fillRect(x, y, w, 1);
      }
    }
    // zumbis no cais (atrás da balaustrada)
    const railY = this.quay - this.rail.height + 2, railTop = this.rail.height - Math.max(5, Math.round(9 * this.s)) - 2;
    const zFloor = railY + railTop + Math.round(6 * this.s);
    for (const w of this.walkers) {
      if (w.z.frames.length < w.z.n || w.z.frames.some((f) => !f)) continue;
      w.x += w.v * dt; w.t += dt;
      if (w.v < 0 && w.x < -50) w.x = W + 50; else if (w.v > 0 && w.x > W + 50) w.x = -50;
      const f = w.z.frames[Math.floor(w.t / w.z.dur) % w.z.n], raw = (f as any)._raw as HTMLCanvasElement | undefined;
      if (!raw) continue;
      const { ax, gy } = anchor(w.z.F, raw);
      g.save(); g.translate(Math.round(w.x - cam * 0.45), zFloor + w.dy); if (w.v < 0) g.scale(-1, 1); // quadro do zumbi olha pra direita
      g.drawImage(f, -Math.round(ax), -Math.round(gy)); g.restore();
    }
    // balaustrada, postes e halos
    const roff = Math.round(-MARGIN - cam * 0.5);
    g.drawImage(this.rail, roff, railY);
    if (Q.glow) {
      g.globalCompositeOperation = 'lighter';
      const hr = this.halo.width / 2, ph = Math.round(40 * this.s);
      for (const lx of this.lamps) { g.globalAlpha = 0.85 + 0.15 * Math.sin(this.t * 7 + lx); g.drawImage(this.halo, roff + lx - hr, railY + railTop - ph + 2 - hr); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    // piso + rosa dos ventos sob o grupo
    g.drawImage(this.floor, Math.round(-MARGIN - cam * 0.7), this.quay);
    {
      const rc = this.rose;
      const gx = this.portrait ? W / 2 : lerp(W / 2, this.lead ? (this.lead.x + (this.partner?.x ?? this.lead.x)) / 2 : W / 2, e);
      const gy = this.lead ? this.lead.y : H * 0.9;
      g.drawImage(rc, Math.round(gx - rc.width / 2 - cam * 0.85), Math.round(gy - rc.height / 2 - (this.portrait ? 0 : 2)));
    }
    // névoa de trás
    if (Q.clima > 0) this.fogBand(this.quay - Math.round(this.fog.height * 0.6), 7, cam * 0.5, 0.9);
    // heróis (parceiro atrás)
    const off = -cam * 0.9;
    const P = this.partner, L = this.lead, T = this.pet;
    if (P) this.drawActor(P, this.mix < 0.5 ? -1 : 1, off); // no título encara o líder; no menu, lado a lado
    if (L) this.drawActor(L, 1, off);
    if (T) this.drawActor(T, this.portrait && this.mix > 0.5 ? -1 : 1, off);
    // névoa da frente
    if (Q.clima > 0) this.fogBand(H - Math.round(this.fog.height * 0.9), 13, cam, 1);
    // brasas subindo
    if (Q.sparks && !reduced) this.stepEmbers(dt);
    g.drawImage(this.vign, 0, 0);
    this.stepActor(this.lead, dt); this.stepActor(this.partner, dt); this.stepActor(this.pet, dt);
  }

  private fogBand(y: number, speed: number, cam: number, a: number): void {
    const g = this.g, f = this.fog, W = this.VW;
    let x = -(((this.t * speed + cam) % f.width) + f.width) % f.width;
    g.globalAlpha = a;
    for (; x < W; x += f.width) g.drawImage(f, Math.round(x), y);
    g.globalAlpha = 1;
  }

  private stepEmbers(dt: number): void {
    const want = settings.q.glow ? Math.round(this.VW / 9) : Math.round(this.VW / 18);
    const R = Math.random;
    while (this.embers.length < want) {
      this.embers.push({ x: R() * this.VW, y: this.VH + R() * this.VH * 0.4, vx: (R() - 0.5) * 6, vy: -(8 + R() * 16) * this.s, life: 0, max: 3 + R() * 5, c: R() < 0.3 ? '#ffd23f' : R() < 0.6 ? '#ff8a2a' : '#ff2e4d' });
    }
    const g = this.g;
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const p = this.embers[i];
      p.life += dt; p.x += (p.vx + Math.sin(this.t * 2 + i) * 4) * dt; p.y += p.vy * dt;
      if (p.life > p.max || p.y < -4) { this.embers.splice(i, 1); continue; }
      const k = p.life / p.max;
      g.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    g.globalAlpha = 1;
  }
}
