// Arte e efeitos dos gimmicks de Marco Zero, Olinda, Pelourinho e Ver-o-Peso (pacote GIMART do ART_EXP:
// art-src/shared/gimart.js + os blocos GIM_<MAPA> no fim de art-src/map/<mapa>.js). Não registra gimmick nenhum:
// é só o desenho (quadro + âncora com cache), efeitos de vida curta e o pré-aquecimento dos quadros em etapas.
// A caneta/rasterizador do GIMART é a mesma do GIMKIT (_mapgim.ts) — base comum em art-src/shared/gimkit.js.
import { RS, type World } from '../world';

interface GimArt { frame(k: string, fi: number, o?: any): HTMLCanvasElement; N: Record<string, number>; ANCHOR(k: string, o?: any): { ax: number; ay: number; ground: boolean } }
export const gimArt = (w: World): GimArt | null => ((w.A as any)?.GIMART ?? null) as GimArt | null;

const ANC = new Map<string, { ax: number; ay: number }>();
const okey = (o?: any) => (o ? [o.cor ?? '', o.cor2 ?? '', o.v ?? ''].join(',') : '');

/** Número de quadros do kind (0 = arte ausente: o chamador desenha a reserva). */
export const gN = (w: World, k: string): number => gimArt(w)?.N?.[k] ?? 0;

/**
 * Desenha um quadro (x, y já relativos à câmera, unidades lógicas). face<0 espelha. o.rot gira em torno da âncora,
 * o.alpha, o.sc (escala), o.opts (cor...). Devolve false sem arte.
 */
export function gDraw(c: CanvasRenderingContext2D, w: World, k: string, fi: number, x: number, y: number, face = 1,
  o: { alpha?: number; sc?: number; rot?: number; opts?: any; clipY?: number } = {}): boolean {
  const G = gimArt(w), n = G?.N?.[k];
  if (!G || !n) return false;
  try {
    const cv = G.frame(k, ((fi % n) + n) % n, o.opts);
    const key = k + '|' + okey(o.opts);
    let a = ANC.get(key);
    if (!a) { const A = G.ANCHOR(k, o.opts); a = { ax: A.ax, ay: A.ay }; ANC.set(key, a); }
    c.save();
    if (o.clipY != null) { c.beginPath(); c.rect(-1e4, -1e4, 2e4, o.clipY + 1e4); c.clip(); } // corta abaixo de clipY (afundado na água)
    if (o.alpha != null) c.globalAlpha = o.alpha;
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    if (face < 0) c.scale(-1, 1);
    if (o.sc && o.sc !== 1) c.scale(o.sc, o.sc);
    c.drawImage(cv, -a.ax / RS, -a.ay / RS, cv.width / RS, cv.height / RS);
    c.restore();
    return true;
  } catch { return false; }
}

/** Efeito de vida curta (explosão, estilhaço, respingo): toca os quadros uma vez em `fps`. */
export interface GFx { k: string; x: number; y: number; t: number; fps: number; face: number; opts?: any; sc?: number }
export function gFx(list: GFx[], k: string, x: number, y: number, fps = 18, face = 1, opts?: any, sc?: number): void {
  list.push({ k, x, y, t: 0, fps, face, opts, sc });
}
/** Avança os efeitos (no tick) e some com o que acabou. */
export function gFxTick(w: World, list: GFx[], dt: number): void {
  let j = 0;
  for (let i = 0; i < list.length; i++) { const e = list[i]; e.t += dt; if (Math.floor(e.t * e.fps) < (gN(w, e.k) || 1)) list[j++] = e; }
  list.length = j;
}
/** Desenha os efeitos (camada 'topo', por cima dos atores). */
export function gFxDraw(c: CanvasRenderingContext2D, w: World, list: GFx[], cam: number): void {
  for (const e of list) gDraw(c, w, e.k, Math.floor(e.t * e.fps), e.x - cam, e.y, e.face, { opts: e.opts, sc: e.sc });
}

/** Pré-aquecimento em etapas: um quadro por chamada (sem travar a entrada da arena). */
export function gWarmQueue(w: World, items: [string, any?][]): [string, number, any?][] {
  const q: [string, number, any?][] = [];
  for (const [k, o] of items) { const n = gN(w, k); for (let i = 0; i < n; i++) q.push([k, i, o]); }
  return q;
}
export function gWarmStep(w: World, q: [string, number, any?][] | undefined, n = 1): void {
  const G = gimArt(w);
  if (!G || !q) return;
  for (let i = 0; i < n && q.length; i++) { const [k, fi, o] = q.shift()!; try { G.frame(k, fi, o); } catch { /* sem arte */ } }
}
