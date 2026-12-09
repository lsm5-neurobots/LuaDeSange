// Mapa-múndi da campanha em pixel art procedural: mar animado, Brasil com biomas pontilhados, rios, rota entre os
// destinos (revelada aos poucos e "desenhada" quando um mapa é vencido), nuvens, Lua de Sangue e o líder andando.
// Duas camadas: `base` (mar, terra, rota, pulsos) por baixo dos nós (DOM) e `topo` (líder) por cima deles.
import { BBOX, BRASIL, RIOS, caixaDestinos, geoDe, projetar, type Caixa, type LonLat, type Proj } from './geo';
import type { NoCampanha } from './estado';
import type { ActorArt } from '../../art/sprites';
import { anchor } from '../../art/sprites';

export interface PontoNo { id: string; x: number; y: number }
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function hash2(x: number, y: number): number { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
/** ruído de valor suave (biomas) */
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}

interface Nuvem { x: number; y: number; v: number; spr: HTMLCanvasElement; sprL: HTMLCanvasElement; sh: HTMLCanvasElement }
interface Onda { x: number; y: number; f: number; w: number }

export class MapaCampanha {
  W = 320; H = 240; s = 3;
  proj!: Proj;
  private bb: Caixa = BBOX;
  pts: PontoNo[] = [];
  private gB: CanvasRenderingContext2D;
  private gT: CanvasRenderingContext2D;
  private terra: HTMLCanvasElement = document.createElement('canvas');
  private mask: Uint8Array = new Uint8Array(0);
  private ondas: Onda[] = [];
  private nuvens: Nuvem[] = [];
  private segs: { x: number; y: number }[][] = [];
  private nos: NoCampanha[] = [];
  private revelada = 0;
  private sel = '';
  lua = false;
  private t = 0;
  // rota se desenhando: trechos [de, ate) em sequência
  private anim: { de: number; ate: number; t: number } | null = null;
  // líder
  private art: ActorArt | null = null;
  private artKey = '';
  private fcache = new Map<string, { c: HTMLCanvasElement; ax: number; gy: number }>();
  private scArt = 0;
  private av = { x: 0, y: 0, face: 1 as 1 | -1, path: [] as { x: number; y: number }[], pi: 0, at: '', ft: 0, walking: false };
  private ids: string[] = [];

  constructor(private cvB: HTMLCanvasElement, private cvT: HTMLCanvasElement) {
    this.gB = cvB.getContext('2d')!;
    this.gT = cvT.getContext('2d')!;
  }

  /** Recalcula a escala para o tamanho do contêiner (px CSS). `pad` = margem (px CSS) livre de terra (gaveta, cabeçalho). */
  resize(cw: number, ch: number, pad: { t: number; r: number; b: number; l: number }, ids: string[], zoomRota = false): void {
    this.ids = ids;
    const s = Math.max(1, Math.min(4, Math.floor(Math.min(cw / 260, ch / 220)) || 1));
    this.s = s;
    this.W = Math.max(80, Math.ceil(cw / s)); this.H = Math.max(80, Math.ceil(ch / s));
    for (const c of [this.cvB, this.cvT]) { c.width = this.W; c.height = this.H; c.style.width = this.W * s + 'px'; c.style.height = this.H * s + 'px'; }
    this.gB.imageSmoothingEnabled = false; this.gT.imageSmoothingEnabled = false;
    const m = 10;
    const area = { x: pad.l / s + m, y: pad.t / s + m, w: this.W - (pad.l + pad.r) / s - 2 * m, h: this.H - (pad.t + pad.b) / s - 2 * m };
    this.bb = zoomRota ? caixaDestinos(ids.map((id, i) => geoDe(id, i).ll), 3) : BBOX;
    this.proj = projetar(this.W, this.H, area, this.bb);
    this.posicionar();
    this.buildTerra();
    this.buildOndas();
    if (!this.nuvens.length) this.buildNuvens();
    this.buildSegs();
    this.fcache.clear(); this.scArt = 0;
    const p = this.pts.find((q) => q.id === (this.av.at || this.sel));
    if (p) { const st = this.standPos(p); this.av.x = st.x; this.av.y = st.y; this.av.path = []; this.av.walking = false; }
  }

  /** Posições lógicas dos nós (projeção + empurrão), afastando os que ficam colados (Recife/Olinda). */
  private posicionar(): void {
    const P = this.proj, k = P.s / 6.4;
    const pts = this.ids.map((id, i) => { const g = geoDe(id, i); return { id, x: P.x(g.ll) + (g.dx ?? 0) * k, y: P.y(g.ll) + (g.dy ?? 0) * k }; });
    const min = 46 / this.s; // px CSS entre centros
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < min) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; moved = true; }
      }
      if (!moved) break;
    }
    const mx = 14 / this.s + 6;
    for (const p of pts) { p.x = Math.max(mx, Math.min(this.W - mx, p.x)); p.y = Math.max(mx, Math.min(this.H - mx, p.y)); }
    this.pts = pts;
  }

  private path(g: CanvasRenderingContext2D, ll: LonLat[], close: boolean): void {
    g.beginPath();
    ll.forEach((p, i) => (i ? g.lineTo(this.proj.x(p), this.proj.y(p)) : g.moveTo(this.proj.x(p), this.proj.y(p))));
    if (close) g.closePath();
  }

  /** Terra (biomas pontilhados, contorno, rios) + mar parado (gradiente, malha náutica, raso perto da costa). */
  private buildTerra(): void {
    const { W, H } = this, c = this.terra; c.width = W; c.height = H;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    // máscara da terra
    const mk = document.createElement('canvas'); mk.width = W; mk.height = H;
    const m = mk.getContext('2d')!;
    m.fillStyle = '#fff'; this.path(m, BRASIL, true); m.fill();
    const md = m.getImageData(0, 0, W, H).data;
    const land = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) land[i] = md[i * 4 + 3] > 110 ? 1 : 0;
    // distância (Chebyshev) do mar até a costa, até 4 px: raso
    const near = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (land[y * W + x]) continue;
      let best = 9;
      for (let dy = -4; dy <= 4 && best > 1; dy++) for (let dx = -4; dx <= 4; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H || !land[yy * W + xx]) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < best) best = d;
      }
      near[y * W + x] = best;
    }
    this.mask = land;
    const img = g.createImageData(W, H), D = img.data;
    const mar0 = hex('#0b1736'), mar1 = hex('#071027'), raso = hex('#173a6b'), raso2 = hex('#12305c'), borda = hex('#03060f');
    const mata = [hex('#173a24'), hex('#1f4a2c')], seca = [hex('#3e3426'), hex('#4b3f2b')], cerr = [hex('#2b3d26'), hex('#36492b')], sul = [hex('#22402e'), hex('#2b4d36')];
    const costa = hex('#7fae6a'), costaSol = hex('#c7d98e');
    const P = this.proj, k = Math.cos((15 * Math.PI) / 180);
    const lonOf = (x: number) => (x - P.ox) / (k * P.s) + this.bb.lon0, latOf = (y: number) => this.bb.lat0 - (y - P.oy) / P.s;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4, b = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      let col: RGB;
      if (!land[i]) {
        const n = near[i];
        if (n === 1) col = borda;
        else if (n <= 3) col = b < 0.6 ? raso : raso2;
        else if (n <= 4) col = b < 0.25 ? raso2 : mar0;
        else { const tY = y / H; col = b < 1 - tY ? mar0 : mar1; if ((y % 7 === 0) && hash2(x >> 3, y) > 0.55) col = raso2; }
      } else {
        const edge = !land[i - 1] || !land[i + 1] || !land[i - W] || !land[i + W];
        if (edge) col = (!land[i - W] || !land[i - 1]) ? costaSol : costa;
        else {
          const wob = (vnoise(x / 14, y / 14) - 0.5) * 7, lon = lonOf(x) + wob, lat = latOf(y) + (vnoise(x / 12 + 50, y / 12) - 0.5) * 6, n = vnoise(x / 9, y / 9) * 0.6 + vnoise(x / 3, y / 3) * 0.4;
          // biomas aproximados: norte mata, nordeste seco, centro cerrado, sul/leste campos e mata atlântica
          const pal = lat > -9 && lon < -45 ? mata : lat > -15 && lon > -45 ? (lon > -37 ? sul : seca) : lat > -21 && lon < -44 ? cerr : sul;
          col = n > 0.35 + b * 0.35 ? pal[1] : pal[0];
        }
      }
      D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // malha náutica (só no mar)
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(160,190,255,.07)';
    for (let lon = -70; lon <= -30; lon += 10) { const x = Math.round(P.x([lon, 0])); for (let y = 0; y < H; y += 3) if (!land[y * W + x]) g.fillRect(x, y, 1, 1); }
    for (let lat = 0; lat >= -30; lat -= 10) { const y = Math.round(P.y([0, lat])); for (let x = 0; x < W; x += 3) if (y >= 0 && y < H && !land[y * W + x]) g.fillRect(x, y, 1, 1); }
    g.restore();
    // rios
    g.strokeStyle = '#2f6aa0'; g.lineWidth = 1;
    for (const r of RIOS) { this.path(g, r, false); g.stroke(); }
    // rosa dos ventos no mar (canto inferior direito)
    const rx = Math.round(Math.min(W - 18, P.x([-36, -30]))), ry = Math.round(Math.min(H - 18, P.y([0, -28])));
    g.fillStyle = '#4a6aa8';
    for (let d = -9; d <= 9; d++) { const w = Math.max(0, 2 - Math.floor(Math.abs(d) / 4)); g.fillRect(rx + d, ry - w / 2, 1, w || 1); g.fillRect(rx - w / 2, ry + d, w || 1, 1); }
    g.fillStyle = '#ffd23f'; g.fillRect(rx, ry - 9, 1, 3);
    g.fillStyle = '#9fb4e8'; g.fillRect(rx - 1, ry - 13, 3, 1); g.fillRect(rx - 1, ry - 12, 1, 2); g.fillRect(rx + 1, ry - 12, 1, 2); // "N"
  }

  private buildOndas(): void {
    const { W, H } = this, n = Math.round((W * H) / 380), out: Onda[] = [];
    for (let i = 0; i < n * 3 && out.length < n; i++) {
      const x = Math.floor(hash2(i, 11) * W), y = Math.floor(hash2(i, 29) * H);
      if (this.mask[y * W + x]) continue;
      out.push({ x, y, f: hash2(i, 5) * Math.PI * 2, w: 2 + Math.floor(hash2(i, 7) * 3) });
    }
    this.ondas = out;
  }

  private buildNuvens(): void {
    const mk = (seed: number, cor: string, sombra: string) => {
      const w = 34 + Math.floor(hash2(seed, 1) * 30), h = 14 + Math.floor(hash2(seed, 2) * 8);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d')!;
      const blobs: [number, number, number][] = [];
      for (let i = 0; i < 6; i++) blobs.push([6 + hash2(seed, i + 3) * (w - 12), h * 0.45 + hash2(seed, i + 13) * h * 0.25, 4 + hash2(seed, i + 23) * (h * 0.42)]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let inside = false, top = false;
        for (const [bx, by, r] of blobs) { const d = Math.hypot(x - bx, (y - by) * 1.3); if (d < r) { inside = true; if (y < by - r * 0.15) top = true; } }
        if (y > h - 3) inside = inside && x % 2 === 0 ? false : inside;
        if (inside) { g.fillStyle = top ? cor : sombra; g.fillRect(x, y, 1, 1); }
      }
      return c;
    };
    this.nuvens = [];
    for (let i = 0; i < 7; i++) {
      const spr = mk(i + 1, '#d9d2ee', '#9c92c4'), sh = document.createElement('canvas');
      sh.width = spr.width; sh.height = spr.height;
      const sg = sh.getContext('2d')!; sg.drawImage(spr, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#000'; sg.fillRect(0, 0, sh.width, sh.height);
      this.nuvens.push({ x: hash2(i, 41) * this.W, y: hash2(i, 43) * this.H * 0.9, v: 2 + hash2(i, 47) * 4, spr, sprL: mk(i + 1, '#f0b6c2', '#a05a74'), sh });
    }
  }

  /** Trechos da rota: curvas suaves (bezier) entre nós vizinhos, amostradas em pontos. */
  private buildSegs(): void {
    this.segs = [];
    for (let i = 0; i + 1 < this.pts.length; i++) {
      const a = this.pts[i], b = this.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const sg = i % 2 ? 1 : -1, cx = (a.x + b.x) / 2 - (dy / L) * L * 0.16 * sg, cy = (a.y + b.y) / 2 + (dx / L) * L * 0.16 * sg;
      const n = Math.max(6, Math.ceil(L * 1.2)), out: { x: number; y: number }[] = [];
      for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }); }
      this.segs.push(out);
    }
  }

  setEstado(nos: NoCampanha[], revelada: number, sel: string): void { this.nos = nos; this.revelada = revelada; this.sel = sel; }

  /** Anima os trechos [de, ate) se desenhando (um mapa vencido desde a última visita). */
  desenharRota(de: number, ate: number): void { this.anim = { de, ate: Math.min(ate, this.segs.length), t: 0 }; }

  setLider(art: ActorArt | null, key: string): void {
    if (key === this.artKey) return;
    this.art = art; this.artKey = key; this.fcache.clear(); this.scArt = 0;
  }

  /** Onde o líder fica parado num nó (ao lado do medalhão, pra não cobrir o chefe). */
  private standPos(p: PontoNo): { x: number; y: number } { return { x: p.x - 42 / this.s, y: p.y + 22 / this.s }; }

  /** Coloca o líder num nó sem andar. */
  colocar(id: string): void {
    const p = this.pts.find((q) => q.id === id); if (!p) return;
    const st = this.standPos(p); this.av.x = st.x; this.av.y = st.y; this.av.at = id; this.av.path = []; this.av.walking = false;
  }

  /** Líder anda pela rota até o nó `id` (passando pelos nós do meio). */
  andarAte(id: string): void {
    const from = this.ids.indexOf(this.av.at), to = this.ids.indexOf(id);
    if (to < 0) return;
    if (from < 0 || from === to) { this.colocar(id); return; }
    const path: { x: number; y: number }[] = [{ x: this.av.x, y: this.av.y }];
    const off = { x: -42 / this.s, y: 22 / this.s };
    if (to > from) for (let i = from; i < to; i++) path.push(...this.segs[i].map((p) => ({ x: p.x + off.x, y: p.y + off.y })));
    else for (let i = from - 1; i >= to; i--) path.push(...[...this.segs[i]].reverse().map((p) => ({ x: p.x + off.x, y: p.y + off.y })));
    this.av.path = path; this.av.pi = 0; this.av.at = id; this.av.walking = true;
  }

  /** Centro (px CSS) do nó, pra o zoom da partida. */
  centroCss(id: string): { x: number; y: number } | null {
    const p = this.pts.find((q) => q.id === id); return p ? { x: p.x * this.s, y: p.y * this.s } : null;
  }

  tick(dt: number): void {
    this.t += dt;
    if (this.anim) { this.anim.t += dt; if (this.anim.t > (this.anim.ate - this.anim.de) * 0.9 + 0.2) this.anim = null; }
    for (const n of this.nuvens) { n.x += n.v * dt; if (n.x > this.W + 10) { n.x = -n.spr.width - 10; n.y = Math.random() * this.H * 0.9; } }
    // andar
    const a = this.av;
    if (a.walking && a.path.length) {
      const total = a.path.length, speed = Math.max(60, total / 1.3) * dt; // nunca mais que ~1,3 s
      let left = speed;
      while (left > 0 && a.pi < total - 1) {
        const p = a.path[a.pi + 1], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.2) a.face = dx > 0 ? 1 : -1;
        if (d <= left) { a.x = p.x; a.y = p.y; a.pi++; left -= d; } else { a.x += (dx / d) * left; a.y += (dy / d) * left; left = 0; }
      }
      if (a.pi >= total - 1) { a.walking = false; a.path = []; }
    }
    a.ft += dt;
    this.draw();
  }

  private draw(): void {
    const g = this.gB, { W, H, t } = this;
    g.drawImage(this.terra, 0, 0);
    // ondas cintilando
    for (const o of this.ondas) {
      const v = Math.sin(t * 1.6 + o.f + o.x * 0.05);
      if (v < 0.55) continue;
      const dx = Math.round(Math.sin(t * 0.7 + o.f) * 1.5);
      g.fillStyle = v > 0.93 ? (this.lua ? '#ff9db0' : '#9cc6ff') : (this.lua ? '#6a2a4a' : '#2c5a9a');
      g.fillRect(o.x + dx, o.y, o.w, 1);
    }
    // sombras das nuvens
    for (const n of this.nuvens) { g.globalAlpha = 0.22; g.drawImage(n.sh, Math.round(n.x + 8), Math.round(n.y + 12)); }
    g.globalAlpha = 1;
    this.drawRota(g);
    this.drawPulsos(g);
    // nuvens
    for (const n of this.nuvens) { g.globalAlpha = 0.5; g.drawImage(this.lua ? n.sprL : n.spr, Math.round(n.x), Math.round(n.y)); }
    g.globalAlpha = 1;
    if (this.lua) this.drawLua(g);
    // vinheta
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, this.lua ? 'rgba(40,0,10,.55)' : 'rgba(4,2,12,.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    this.drawLider();
  }

  private drawRota(g: CanvasRenderingContext2D): void {
    const t = this.t, nos = this.nos;
    for (let i = 0; i < this.segs.length; i++) {
      const seg = this.segs[i], alvo = nos[i + 1];
      if (!alvo) continue;
      let frac = 1;
      if (this.anim && i >= this.anim.de && i < this.anim.ate) frac = Math.max(0, Math.min(1, (this.anim.t - (i - this.anim.de) * 0.9) / 0.9));
      const revel = i + 1 <= this.revelada;
      const teaser = i + 1 === this.revelada + 1; // próximo trecho trancado: só um pedaço apagado
      if (!revel && !teaser) continue;
      const n = Math.floor((seg.length - 1) * (revel ? frac : 0.45));
      const vencido = alvo.vencido, ativo = revel && !vencido;
      for (let j = 0; j <= n; j += 1) {
        const p = seg[j], x = Math.round(p.x), y = Math.round(p.y);
        if (!revel) { if (j % 4 === 0) { g.fillStyle = 'rgba(200,190,230,.28)'; g.fillRect(x, y, 1, 1); } continue; }
        if (ativo) {
          // tracejado andando (vermelho/lua)
          const on = Math.floor(j / 3 - t * 6) % 2 === 0;
          if (!on) continue;
          g.fillStyle = '#000'; g.fillRect(x, y + 1, 2, 1);
          g.fillStyle = this.lua ? '#ff4a66' : '#ff2e4d'; g.fillRect(x, y, 2, 1);
        } else {
          if (j % 3 === 2) continue;
          g.fillStyle = '#000'; g.fillRect(x, y + 1, 2, 1);
          g.fillStyle = '#ffd23f'; g.fillRect(x, y, 2, 1);
        }
      }
      // ponta brilhando enquanto desenha
      if (revel && frac < 1 && n > 0) { const p = seg[n]; g.fillStyle = '#fff'; g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3); }
    }
  }

  private drawPulsos(g: CanvasRenderingContext2D): void {
    const r0 = 22 / this.s;
    this.pts.forEach((p, i) => {
      const n = this.nos[i]; if (!n) return;
      // sombra no chão
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(p.x, p.y + r0 * 0.85, r0 * 0.9, r0 * 0.35, 0, 0, Math.PI * 2); g.fill();
      if (n.estado === 'bloqueado') {
        // névoa sobre destino desconhecido
        g.fillStyle = 'rgba(8,4,18,.45)'; g.beginPath(); g.arc(p.x, p.y, r0 * 1.8, 0, Math.PI * 2); g.fill();
        return;
      }
      if (this.lua && n.jogavel) {
        // feixe de luar vermelho descendo no nó
        const a = 0.12 + 0.06 * Math.sin(this.t * 2 + i);
        const gr = g.createLinearGradient(0, 0, 0, p.y);
        gr.addColorStop(0, 'rgba(255,46,77,0)'); gr.addColorStop(1, `rgba(255,46,77,${a})`);
        g.fillStyle = gr; g.beginPath(); g.moveTo(p.x - r0 * 0.4, 0); g.lineTo(p.x + r0 * 0.4, 0); g.lineTo(p.x + r0 * 1.3, p.y); g.lineTo(p.x - r0 * 1.3, p.y); g.closePath(); g.fill();
      }
      if (n.estado === 'atual' || n.id === this.sel) {
        const cor = n.id === this.sel ? (this.lua ? '255,46,77' : '255,210,63') : '255,46,77';
        for (let k = 0; k < 2; k++) {
          const ph = (this.t * 0.8 + k * 0.5) % 1, r = r0 * (1 + ph * 1.1);
          g.strokeStyle = `rgba(${cor},${(1 - ph) * 0.8})`; g.lineWidth = 1;
          g.beginPath(); g.arc(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, r, 0, Math.PI * 2); g.stroke();
        }
      }
    });
  }

  private drawLua(g: CanvasRenderingContext2D): void {
    const { W } = this, R = Math.max(9, Math.round(Math.min(W, this.H) * 0.06)), cx = W - R - 12, cy = R + 10;
    for (let k = 4; k >= 1; k--) { g.fillStyle = `rgba(255,46,77,${0.05 * k})`; g.beginPath(); g.arc(cx, cy, R + k * 4 + Math.sin(this.t * 1.5) * 1.5, 0, Math.PI * 2); g.fill(); }
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y); if (d > R) continue;
      const cr = vnoise((x + 40) / 3.2, (y + 40) / 3.2);
      g.fillStyle = d > R - 1 ? '#7a0a1e' : cr > 0.62 ? '#b3122e' : x + y < -R * 0.5 ? '#ff6a7e' : '#e3203f';
      g.fillRect(cx + x, cy + y, 1, 1);
    }
    g.fillStyle = 'rgba(255,20,50,.07)'; g.fillRect(0, 0, W, this.H);
  }

  private frameLider(anim: string, i: number): { c: HTMLCanvasElement; ax: number; gy: number } | null {
    const art = this.art; if (!art) return null;
    const k = anim + '|' + i;
    let f = this.fcache.get(k);
    if (f) return f;
    try {
      if (!this.scArt) {
        const c0 = art.frame('idle', 0), d = c0.getContext('2d')!.getImageData(0, 0, c0.width, c0.height).data;
        let y0 = c0.height, y1 = -1;
        for (let y = 0; y < c0.height; y++) for (let x = 0; x < c0.width; x++) if (d[(y * c0.width + x) * 4 + 3] > 20) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const bh = y1 >= y0 ? y1 - y0 + 1 : c0.height;
        this.scArt = (Math.max(34, Math.min(60, Math.min(this.W, this.H) * this.s * 0.07)) / this.s) / bh; // 34–60 px CSS de altura
      }
      const src = art.frame(anim, i), sc = this.scArt;
      const w = Math.max(1, Math.round(src.width * sc)), h = Math.max(1, Math.round(src.height * sc));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, w, h);
      // alfa duro: reduz sem borrar a borda (fica pixel)
      const im = g.getImageData(0, 0, w, h), D = im.data;
      for (let j = 3; j < D.length; j += 4) D[j] = D[j] > 110 ? 255 : 0;
      g.putImageData(im, 0, 0);
      const an = anchor(art.F, src);
      f = { c, ax: an.ax * sc, gy: an.gy * sc };
      this.fcache.set(k, f);
      return f;
    } catch { return null; }
  }

  private drawLider(): void {
    const g = this.gT;
    g.clearRect(0, 0, this.W, this.H);
    const a = this.av; if (!this.art || !a.at) return;
    const walk = a.walking && this.art.has('walk');
    const anim = walk ? 'walk' : 'idle';
    const n = (this.art.F as { ANIMS?: Record<string, { n: number }> }).ANIMS?.[anim]?.n ?? 4;
    const fi = Math.floor(a.ft / (walk ? 0.09 : 0.16)) % Math.max(1, n);
    const f = this.frameLider(anim, fi); if (!f) return;
    const x = Math.round(a.x), y = Math.round(a.y);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - Math.round(f.c.width * 0.18), y, Math.round(f.c.width * 0.36), 2);
    g.save(); g.translate(x, y); if (a.face < 0) g.scale(-1, 1);
    g.drawImage(f.c, Math.round(-f.ax), Math.round(-f.gy));
    g.restore();
  }
}
