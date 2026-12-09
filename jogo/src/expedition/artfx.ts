// FX da arte (art-src/shared/fx.js) ligados ao motor de kits, sem lista de personagens:
//  · âncoras do lutador (_tip/_hand/_handB/_hip/_head do quadro da arte, em unidades lógicas);
//  · `fxAt` {quadro: kind} de QUALQUER anim (golpe, esquiva, carga em laço), com `fxDx` {quadro: px à frente} e
//    `fxAnc` {quadro: 'tip'|'hand'|'handB'|'hip'|'head'|'ground'}; sem fxAnc, FX de chão (FX.ANCHOR(kind).ground) vai no
//    pé e o resto na ponta (_tip). FX ancorado na borda esquerda (fisga, laço, sulco, lanterna) espelha pelo face;
//  · props persistentes (segura um quadro ou repete um trecho enquanto o efeito dura: muro, grade, saco, espantalho...),
//    desenhados na ordem de profundidade (y) junto dos lutadores (render.ts) ou no chão (flat).
// Ganchos que cuidam do próprio FX persistente marcam o kind em `fxOwn` do golpe (ou da esquiva) e o fxAt genérico pula.
import type { KRun } from './kit';
import { fAnim, fighterFrame } from './fighter';
import { logMv } from './moveset';
import { RS, spawnFx, type Fighter, type World } from './world';

export type Anc = 'tip' | 'hand' | 'handB' | 'hip' | 'head' | 'ground';
const ANCS = new Set<string>(['tip', 'hand', 'handB', 'hip', 'head', 'ground']);

// ---------------- pacote FX ----------------
const FXof = (w: World): any => (w.A as any)?.FX;
export const hasFx = (w: World, k: string | null | undefined): boolean => !!k && !!FXof(w)?.N?.[k];
export const fxN = (w: World, k: string): number => FXof(w)?.N?.[k] ?? 0;
const groundC = new Map<string, boolean>();
/** O FX é ancorado no chão (ponto de contato) segundo a arte? */
export function fxGround(w: World, k: string): boolean {
  let g = groundC.get(k);
  if (g === undefined) {
    try { g = !!FXof(w)?.ANCHOR?.(k)?.ground; } catch { g = false; }
    groundC.set(k, g);
  }
  return g;
}
/** Composição aditiva só pros genéricos de luz (impacto, faísca); a arte do elenco tem contorno e fica opaca. */
export const fxAdd = (w: World, k: string): boolean => !k.includes('_') && !fxGround(w, k) && k !== 'dandara_fumaca';
/** Primeiro kind que existe no pacote (ou o último da lista, genérico). */
export function fxPick(w: World, ...ks: (string | null | undefined | false)[]): string {
  let last = '';
  for (const k of ks) { if (!k) continue; last = k; if (hasFx(w, k)) return k; }
  return last;
}

// ---------------- âncoras ----------------
const FB: Record<string, [number, number]> = { tip: [22, 38], hand: [14, 34], handB: [6, 34], hip: [0, 28], head: [2, 60] };
/**
 * Ponto da arte do lutador em coordenadas do mundo (x, y de tela = chão − altura). `cached` usa o último quadro já
 * desenhado (sem efeito colateral; bom pra seguir todo quadro); senão pede o quadro atual ao fighterFrame.
 * 'ground' = x do quadril no chão (y = pé).
 */
export function anchorPt(w: World, f: Fighter, anc: Anc = 'tip', cached = false): { x: number; y: number } {
  let fr: { cv: any; ax: number; G: number } | null | undefined = (f as any)._fr;
  if (!cached || !fr) { try { fr = fighterFrame(w, f); } catch { fr = (f as any)._fr ?? null; } }
  const z = f.z || 0, key = anc === 'ground' ? '_hip' : '_' + anc, p = fr?.cv?.[key] as { x: number; y: number } | undefined;
  if (anc === 'ground') return { x: p && fr ? f.x + f.face * (p.x - fr.ax) / RS : f.x, y: f.y };
  if (p && fr) return { x: f.x + f.face * (p.x - fr.ax) / RS, y: f.y - z + (p.y - fr.G) / RS };
  const d = FB[anc] ?? FB.tip;
  return { x: f.x + f.face * d[0], y: f.y - z - d[1] };
}

// ---------------- fxAt genérico ----------------
/** Solta o FX da arte marcado no quadro `q` da anim A (âncora/deslocamento lidos de fxAnc/fxDx). */
export function animFxAt(w: World, f: Fighter, A: any, q: number, kind: string): boolean {
  if (!hasFx(w, kind)) return false;
  const a = A?.fxAnc?.[q] as string | undefined, dx = Number(A?.fxDx?.[q] ?? 0) || 0;
  const anc: Anc = a && ANCS.has(a) ? (a as Anc) : fxGround(w, kind) ? 'ground' : 'tip';
  const p = anchorPt(w, f, anc);
  spawnFx(w, kind, p.x + f.face * dx, p.y, f.face, undefined, 20, fxAdd(w, kind));
  logMv(w, 'fx:' + kind);
  return true;
}
/** fxDx que a arte deu pro kind na anim (o 1º quadro que solta esse kind), ou `fb`. */
export function animFxDx(A: any, kind: string, fb = 0): number {
  const fa = A?.fxAt as Record<string, string> | undefined;
  if (!fa) return fb;
  for (const q in fa) if (fa[q] === kind) return Number(A?.fxDx?.[q] ?? fb) || 0;
  return fb;
}
/** Tempo (s) até a anim atual chegar no quadro `q` (a partir do quadro/acúmulo de agora). */
export function animTimeTo(w: World, f: Fighter, q: number): number {
  const A = fAnim(w, f) as any;
  if (!A?.dur) return 0;
  let t = -(f.acc || 0) / 1000;
  for (let i = f.fi; i < Math.min(q, A.n); i++) t += (A.dur(i) || 100) / 1000;
  return Math.max(0, t);
}

/** O golpe (ou a esquiva) cuida destes FX: o fxAt genérico não solta. */
export function ownFx(r: KRun | { fxOwn?: Set<string> } | null | undefined, ...kinds: string[]): void {
  if (!r) return;
  const o = ((r as any).fxOwn ??= new Set<string>()) as Set<string>;
  for (const k of kinds) o.add(k);
}

interface AfxState { an: string; fi: number; mv: unknown }
/**
 * Todo quadro (kitTick): solta o fxAt dos quadros da anim que passaram desde a última olhada (qualquer anim: golpe do
 * kit, esquiva, laço da carga, pulo). Anim nova (ou o mesmo golpe recomeçado) começa do quadro 0.
 */
export function animFxTick(w: World, f: Fighter): void {
  const S = ((f as any)._afx ??= { an: '', fi: -1, mv: null }) as AfxState;
  const A = fAnim(w, f) as any;
  let from: number;
  if (S.an !== f.anim || S.mv !== f.mv) from = 0;
  else if (f.fi > S.fi) from = S.fi + 1;
  else if (f.fi < S.fi) from = 0;
  else return;
  S.an = f.anim; S.fi = f.fi; S.mv = f.mv;
  const fa = A?.fxAt as Record<number, string> | undefined;
  if (!fa || f.down) return;
  const own = ((f.mv as any)?.fxOwn ?? (f.dodge as any)?.fxOwn) as Set<string> | undefined;
  for (let q = from; q <= f.fi; q++) { const k = fa[q]; if (k && !own?.has(k)) animFxAt(w, f, A, q, k); }
}

// ---------------- props persistentes ----------------
/**
 * FX da arte que dura mais que a própria anim: segura o quadro `hold` (padrão: o último) ou repete `loop` [a, b]
 * depois de tocar a entrada. (x, y) = ponto da âncora no chão; `h` = altura acima do chão; `zy` = ajuste da ordem de
 * profundidade; `flat` = desenhado no chão (debaixo dos atores); `sx` = esticar em x; `follow` roda todo quadro
 * (devolver false encerra); `blink` = pisca nos últimos s da vida.
 */
export interface ArtProp {
  on: boolean; kind: string; x: number; y: number; h: number; zy: number; face: 1 | -1; t: number; fps: number; life: number;
  hold?: number; loop?: [number, number]; flat?: boolean; sx?: number; alpha?: number; blink?: number; opts?: any;
  follow?: (w: World, p: ArtProp) => boolean | void;
}
export type ArtPropInit = Partial<Omit<ArtProp, 'on' | 'kind' | 'x' | 'y' | 'face'>>;
const propsOf = (w: World): ArtProp[] => ((w as any).kart ??= []) as ArtProp[];
export const liveProps = (w: World, kind?: string): ArtProp[] => propsOf(w).filter((p) => p.on && (!kind || p.kind === kind));

/** Cria o prop se o pacote tem o FX (senão null: o chamador usa o procedural). */
export function artProp(w: World, kind: string, x: number, y: number, face: 1 | -1, o: ArtPropInit = {}): ArtProp | null {
  if (!hasFx(w, kind)) return null;
  const p: ArtProp = { h: 0, zy: 0, t: 0, fps: 20, life: 1e9, ...o, on: true, kind, x, y, face };
  propsOf(w).push(p);
  logMv(w, 'fx:' + kind);
  return p;
}
export function endProp(p: ArtProp | null | undefined): void { if (p) p.on = false; }

/** Segue um ponto da arte do lutador (âncora) todo quadro enquanto `alive()`. */
export function followAnchor(f: Fighter, anc: Anc, alive: () => boolean, dx = 0): (w: World, p: ArtProp) => boolean {
  return (w, p) => {
    if (!alive() || f.down) return false;
    const a = anchorPt(w, f, anc, true);
    p.face = f.face; p.x = a.x + f.face * dx; p.y = f.y; p.h = Math.max(0, f.y - a.y);
    return true;
  };
}

export function tickArtProps(w: World, dt: number): void {
  const P = propsOf(w);
  if (!P.length) return;
  for (const p of P) {
    if (!p.on) continue;
    p.t += dt;
    if (p.follow && p.follow(w, p) === false) { p.on = false; continue; }
    if (p.t >= p.life) p.on = false;
  }
  if (P.some((p) => !p.on)) (w as any).kart = P.filter((p) => p.on);
}

export function propFrame(w: World, p: ArtProp): number {
  const n = Math.max(1, fxN(w, p.kind)), fi = Math.floor(p.t * p.fps);
  if (p.loop) {
    const a = Math.min(p.loop[0], n - 1), b = Math.max(a, Math.min(p.loop[1], n - 1));
    return fi < a ? fi : a + ((fi - a) % (b - a + 1));
  }
  return Math.min(fi, Math.min(n - 1, p.hold ?? n - 1));
}

/** Um quadro da arte FX em (x, y) já relativos à câmera (unidades lógicas), espelhado pelo face, esticado por sx. */
export function drawFx(c: CanvasRenderingContext2D, w: World, kind: string, fi: number, x: number, y: number, face: number,
  o: { alpha?: number; add?: boolean; sx?: number; sc?: number; opts?: any } = {}): boolean {
  const FX = FXof(w);
  if (!FX?.N?.[kind]) return false;
  const n = FX.N[kind] || 1, cv = FX.frame(kind, Math.max(0, Math.min(n - 1, fi)), o.opts), a = FX.ANCHOR(kind, o.opts), sc = o.sc ?? 1;
  c.save();
  if (o.add) c.globalCompositeOperation = 'lighter';
  if (o.alpha != null) c.globalAlpha = o.alpha;
  c.translate(x, y);
  if (face < 0) c.scale(-1, 1);
  if ((o.sx ?? 1) !== 1 || sc !== 1) c.scale((o.sx ?? 1) * sc, sc);
  c.drawImage(cv, -a.ax / RS, -a.ay / RS, cv.width / RS, cv.height / RS);
  c.restore();
  return true;
}
/** Largura lógica de um quadro do FX (pra esticar o sulco e afins). */
export function fxWidth(w: World, kind: string, fi = 0): number {
  const FX = FXof(w);
  if (!FX?.N?.[kind]) return 0;
  try { return FX.frame(kind, Math.max(0, Math.min(FX.N[kind] - 1, fi))).width / RS; } catch { return 0; }
}

export function drawProp(c: CanvasRenderingContext2D, w: World, cam: number, p: ArtProp): void {
  if (!p.on) return;
  const left = p.life - p.t;
  if (p.blink && left < p.blink && Math.floor(left * 10) % 2) return;
  drawFx(c, w, p.kind, propFrame(w, p), p.x - cam, p.y - p.h, p.face, { alpha: p.alpha, sx: p.sx, opts: p.opts });
}
