// Ferramentas dos gimmicks de Lapa, Amazônia e Pantanal (não registra gimmick nenhum).
//  · arte: pacote GIM do mapa (art-src/map/<mapa>.js → LAPA.GIM / AMAZONIA.GIM / PANTANAL.GIM, montado com art-src/shared/gimkit.js;
//    a caneta/rasterizador do gimkit também servem ao GIMART de MZ/Olinda/Pelourinho/Ver-o-Peso — ver _gimart.ts);
//  · pulo controlado do zumbi (entra no bonde/na balsa pulando): o motor vê o zumbi "no ar" (z.air) e não mexe nele;
//  · leitura de lutador no ar / esquivando (passa por cima do fio, do tronco, da onda).
import { RS, type Fighter, type World, type Zombie } from '../world';
import { aiOf } from '../ai';
import { setAnim } from '../world';
import { kitIfr } from '../kit';

export type MapaGim = 'LAPA' | 'AMAZONIA' | 'PANTANAL';
interface Pack { frame(k: string, fi: number, o?: any): HTMLCanvasElement; N: Record<string, number>; ANCHOR(k: string, o?: any): { ax: number; ay: number; ground: boolean } }

export const packOf = (w: World, m: MapaGim): Pack | null => ((w.A as any)?.[m]?.GIM ?? null) as Pack | null;
const ANC = new Map<string, { ax: number; ay: number }>();
const okey = (o?: any) => (o ? Object.keys(o).sort().map((k) => k + '=' + o[k]).join(',') : '');

/** Nº de quadros do kind (0 = sem arte). */
export const mN = (w: World, m: MapaGim, k: string): number => packOf(w, m)?.N?.[k] ?? 0;

/** Desenha um quadro (x, y relativos à câmera, unidades lógicas). face<0 espelha. Devolve false sem arte. */
export function mDraw(c: CanvasRenderingContext2D, w: World, m: MapaGim, k: string, fi: number, x: number, y: number, face = 1,
  o: { alpha?: number; sc?: number; opts?: any; sx?: number } = {}): boolean {
  const G = packOf(w, m), n = G?.N?.[k];
  if (!G || !n) return false;
  try {
    const cv = G.frame(k, ((fi % n) + n) % n, o.opts);
    const key = m + k + '|' + okey(o.opts);
    let a = ANC.get(key);
    if (!a) { const A = G.ANCHOR(k, o.opts); a = { ax: A.ax, ay: A.ay }; ANC.set(key, a); }
    c.save();
    if (o.alpha != null) c.globalAlpha = o.alpha;
    c.translate(Math.round(x * RS) / RS, Math.round(y * RS) / RS);
    if (face < 0) c.scale(-1, 1);
    const sc = o.sc ?? 1, sx = o.sx ?? 1;
    if (sc !== 1 || sx !== 1) c.scale(sc * sx, sc);
    c.drawImage(cv, -a.ax / RS, -a.ay / RS, cv.width / RS, cv.height / RS);
    c.restore();
    return true;
  } catch { return false; }
}

/** Largura lógica do quadro (0 sem arte). */
export function mWidth(w: World, m: MapaGim, k: string, fi = 0, opts?: any): number {
  const G = packOf(w, m);
  if (!G?.N?.[k]) return 0;
  try { return G.frame(k, fi, opts).width / RS; } catch { return 0; }
}

/** Ladrilha um kind em x (faixa de paisagem, água, piso) de x0 a x1 (tela), deslocado por `off` (px lógicos). */
export function mTile(c: CanvasRenderingContext2D, w: World, m: MapaGim, k: string, fi: number, off: number, y: number, x0 = 0, x1 = w.W, o: { alpha?: number } = {}): boolean {
  const wd = mWidth(w, m, k, fi);
  if (wd <= 1) return false;
  let x = x0 - (((off % wd) + wd) % wd);
  for (; x < x1; x += wd) mDraw(c, w, m, k, fi, x, y, 1, o);
  return true;
}

/** Pré-gera os quadros em etapas (um por chamada), pra não travar a entrada da arena. */
export function warmQueue(w: World, m: MapaGim, items: [string, any?][]): [string, number, any?][] {
  const q: [string, number, any?][] = [];
  for (const [k, o] of items) { const n = mN(w, m, k); for (let i = 0; i < n; i++) q.push([k, i, o]); }
  return q;
}
export function warmStep(w: World, m: MapaGim, q: [string, number, any?][] | undefined, n = 1): void {
  const G = packOf(w, m);
  if (!G || !q) return;
  for (let i = 0; i < n && q.length; i++) { const [k, fi, o] = q.shift()!; try { G.frame(k, fi, o); } catch { /* sem arte */ } }
}

// ---------------- lutador no ar / invencível ----------------
/** Pulou alto o bastante pra passar por cima de algo baixo (fio, tronco, onda rasa). */
export const noAr = (f: Fighter, h = 12): boolean => ((f.jmp && (f.jz ?? 0) > h) || (f.z ?? 0) > h);
/** Esquiva com janela invencível (ou golpe do kit com i-frames). */
export const invencivel = (f: Fighter): boolean => (f.dodge?.ifr ?? 0) > 0 || kitIfr(f) || f.state === 'kd' || f.state === 'getup';

// ---------------- pulo controlado do zumbi ----------------
export interface Hop { z: Zombie; t: number; dur: number; x0: number; y0: number; z0: number; x1: number; y1: number; h: number; done: boolean; onLand?: (z: Zombie) => void }

/**
 * Começa um pulo de (x0,y0,z0) até (x1,y1) no chão em `dur` s, arco de altura h. Enquanto dura, o zumbi fica "no ar"
 * (z.air com subida mínima e z.state 'air'): o motor não anda com ele nem o mata na borda da plataforma; quem
 * posiciona é tickHop. No fim, volta ao estado de descanso da IA andando.
 */
export function startHop(z: Zombie, x1: number, y1: number, dur: number, h: number, o: { x0?: number; y0?: number; z0?: number; onLand?: (z: Zombie) => void } = {}): Hop {
  const H: Hop = { z, t: 0, dur, x0: o.x0 ?? z.x, y0: o.y0 ?? z.y, z0: o.z0 ?? Math.max(0, z.z || 0), x1, y1, h, done: false, onLand: o.onLand };
  z.x = H.x0; z.y = H.y0; z.z = Math.max(2, H.z0);
  z.air = { vz: 1, vx: 0, spin: 0, gimHop: true } as any;
  z.state = 'air'; z.down = null; z.stun = 0;
  z.face = (x1 >= H.x0 ? 1 : -1) as 1 | -1;
  return H;
}
/** Avança os pulos; devolve só os que continuam. */
export function tickHops(hops: Hop[], dt: number): Hop[] {
  for (const H of hops) {
    const z = H.z;
    if (H.done) continue;
    if (z.dead || z.state === 'grabbed' || !z.air || !(z.air as any).gimHop) { H.done = true; continue; } // pegaram/mataram no ar: o motor assume
    H.t += dt;
    const u = Math.min(1, H.t / H.dur);
    z.x = H.x0 + (H.x1 - H.x0) * u; z.y = H.y0 + (H.y1 - H.y0) * u;
    z.z = Math.max(2, H.z0 * (1 - u) + Math.sin(u * Math.PI) * H.h);
    (z.air as any).vz = 1; (z.air as any).vx = 0;
    if (u >= 1) {
      H.done = true;
      z.air = null; z.z = 0;
      z.state = aiOf(z.K).rest; setAnim(z, 'walk');
      H.onLand?.(z);
    }
  }
  return hops.filter((H) => !H.done);
}
/** O zumbi está num pulo controlado (não mexa nele). */
export const pulando = (z: Zombie): boolean => !!(z.air as any)?.gimHop;

/** Zumbi novo que ainda não entrou na tela (candidato a entrada cenográfica: pingente, canoa...). */
export const foraDaTela = (w: World, z: Zombie, m = 6): boolean => z.x < w.cam - m || z.x > w.cam + w.W + m;

/** Solta o zumbi segurado pelo gimmick (fim da arena): volta ao chão andando. */
export function soltar(z: Zombie): void {
  if (!(z.air as any)?.gimHop) return;
  z.air = null; z.z = 0; z.state = aiOf(z.K).rest; setAnim(z, 'walk');
}
