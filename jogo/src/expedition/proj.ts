// Projéteis genéricos do kit (ProjDef): reto, arco, chão, persegue, bumerangue, armadilha, órbita e chuva.
// Pool reaproveitado (sem alocar por tiro no meio da luta); o acerto passa pelo mesmo `kitStrike` dos golpes corpo a corpo
// (efeitos do HitEv: lançar, mandar longe, estados...). Desenho procedural em tempo de execução (nada assado).
import type { Effect, ProjDef } from '../data/elenco/types';
import { aliveZ, clampY, rnd, RS, SK, spawnFx, type Fighter, type World, type Zombie } from './world';
import { logMv } from './moveset';
import { downHittable, kitStrike } from './kit';
import { drawFx, drawProp, fxAdd, fxGround, fxN, hasFx, liveProps, tickArtProps, type ArtProp } from './artfx';

export interface KProj {
  on: boolean; def: ProjDef; by: Fighter; dir: 1 | -1;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number;
  /** dano base (multiplicador 1) de quem atirou; o acerto usa def.m × base */
  base: number; hit: Set<number>; left: number; back: boolean; tg: Zombie | null; hitT: number; ang: number;
  /** bumerangue: idas e voltas (variante "volta 2×" do machado do Tonho); padrão 1 */
  trips?: number;
  /** arco: quiques que explodem antes de parar (variante "explode 2×" do jerimum do Seu Chico); padrão 0 */
  bounces?: number;
  /** sprite 'zumbiArremessado': quadro do zumbi que o projétil carrega (desenhado girando) · solo = o próprio zumbi voa
   *  junto (soltado pelo arremesso neste quadro) e é o visual, o projétil não desenha nada */
  carry?: { cv: CanvasImageSource & { width: number; height: number }; ax: number; G: number } | null;
  solo?: boolean;
}

const poolOf = (w: World): KProj[] => ((w as any).kproj ??= []) as KProj[];
export const liveProj = (w: World): KProj[] => poolOf(w).filter((p) => p.on);
/** Projéteis que `f` acabou de soltar com este ProjDef (ainda no quadro do disparo): o gancho ajusta trips/bounces. */
export const freshProj = (w: World, f: Fighter, def: ProjDef): KProj[] => poolOf(w).filter((p) => p.on && p.by === f && p.def === def && p.t === 0);

function take(w: World): KProj {
  const P = poolOf(w);
  for (const p of P) if (!p.on) { p.hit.clear(); return p; }
  const p = { on: false, hit: new Set<number>() } as KProj;
  P.push(p);
  return p;
}

/** Mais perto à frente (ou em qualquer lado) — alvo de persegue/chuva. */
function nearestZ(w: World, x: number, y: number, dir: number, ahead: boolean, skip?: Set<number>): Zombie | null {
  let best: Zombie | null = null, bd = 1e9;
  for (const z of aliveZ(w)) {
    if (z.state === 'boom' || skip?.has(z.uid)) continue;
    if (ahead && (z.x - x) * dir < -8) continue;
    if (z.x < w.cam - 20 || z.x > w.cam + w.W + 20) continue;
    const d = Math.abs(z.x - x) + 2 * Math.abs(z.y - y);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

/** Solta um projétil do kit. `base` = dano base do lutador; `lvl` (carga nv 2) dobra a quantidade do leque.
 *  `at` = ponto de saída (ponta da arte, _tip): x do mundo e altura h acima do chão. */
export function spawnProj(w: World, f: Fighter, def: ProjDef, base: number, o: { lvl?: number; dy?: number; at?: { x: number; h: number } } = {}): number {
  const n = Math.max(1, (def.n ?? 1) * (o.lvl === 2 && def.kind === 'reto' ? 3 : 1));
  const used = new Set<number>();
  for (let i = 0; i < n; i++) {
    const p = take(w);
    p.on = true; p.def = def; p.by = f; p.dir = f.face; p.base = base; p.t = 0; p.back = false; p.hitT = 0; p.ang = (i / n) * Math.PI * 2;
    p.left = def.pierce == null ? 0 : def.pierce; p.tg = null; p.trips = 1; p.bounces = 0;
    const spread = n > 1 ? (i - (n - 1) / 2) * 7 : 0;
    const low = def.kind === 'chao' || def.kind === 'armadilha';
    p.x = o.at ? o.at.x : f.x + f.face * 18; p.y = clampY(f.y + spread + (o.dy ?? 0)); p.z = low ? 0 : o.at ? Math.max(4, o.at.h) : (f.z || 0) + 30;
    p.vx = f.face * def.vx; p.vy = 0; p.vz = def.vz ?? 0;
    if (def.kind === 'arco') p.vz = def.vz ?? 150;
    p.carry = null; p.solo = false;
    if (def.sprite === 'zumbiArremessado') zumbiDoProj(w, f, p);
    if (def.kind === 'armadilha') { p.x = o.at ? o.at.x : f.x + f.face * 16; p.vx = 0; }
    if (def.kind === 'chuva') { p.tg = nearestZ(w, f.x, f.y, f.face, false, used); if (p.tg) { used.add(p.tg.uid); p.x = p.tg.x; p.y = p.tg.y; } else p.x = f.x + f.face * (40 + i * 24); p.z = 150 + i * 18; p.vx = 0; p.vz = -def.vx; }
  }
  logMv(w, 'e:projetil');
  return n;
}

function explode(w: World, p: KProj): void {
  const ex = p.def.explode;
  if (!ex) return;
  const prev = projNow.p;
  projNow.p = p;
  explodeAt(w, p.by, p.x, p.y, ex, p.base, p.dir);
  projNow.p = prev;
}

/** Projétil do kit cujo acerto está sendo aplicado agora (passivas que dependem dele: crítico dos fogos no ar...). */
export const projNow: { p: KProj | null } = { p: null };

/** Ouvintes de explosão (Pavio curto, muro quebrado por explosão, rojão que gruda...). n = zumbis pegos; p = projétil (ou null). */
export type ExplodeHook = (w: World, by: Fighter, x: number, y: number, r: number, n: number, p: KProj | null) => void;
export const EXPLODE_HOOKS: ExplodeHook[] = [];

/** FX de explosão: o pedido, senão `<char>_explosao` / `_estouro` / `_poeira` da arte de quem soltou, senão impactBig. */
export function explFx(w: World, by: Fighter | null | undefined, want?: string): string {
  const c = String(by?.m.charId ?? '');
  for (const k of [want, c && `${c}_explosao`, c && `${c}_estouro`, c && `${c}_poeira`]) if (k && hasFx(w, k)) return k;
  return 'impactBig';
}

/** Explosão do kit em qualquer ponto (projétil, bomba viva, carrinho, tijolos). `o.fx` = FX da arte (cai no genérico). */
export function explodeAt(w: World, by: Fighter, x: number, y: number, ex: { r: number; m: number; fx: readonly string[] }, base: number, dir: 1 | -1, o: { fx?: string; cor?: string } = {}): number {
  const k = explFx(w, by, o.fx), gen = k === 'impactBig';
  spawnFx(w, k, x, fxGround(w, k) ? y : y - 8, dir, gen ? { cor: o.cor ?? '#ffb04a' } : undefined, 22, fxAdd(w, k));
  w.shake = Math.max(w.shake, 0.16);
  let n = 0;
  for (const z of aliveZ(w)) {
    if (z.state === 'boom' || Math.hypot(z.x - x, (z.y - y) * 2) > ex.r + z.K.w / 2) continue;
    n++;
    kitStrike(w, by, z, { m: ex.m, fx: ex.fx as Effect[] }, (Math.sign(z.x - x) || dir) as 1 | -1, base, 'proj');
  }
  logMv(w, 'e:explosao');
  if (n >= 3) (by as any).boom3 = ((by as any).boom3 ?? 0) + 1;
  for (const h of EXPLODE_HOOKS) h(w, by, x, y, ex.r, n, projNow.p);
  return n;
}

/** FX da arte se existir no pacote (prefixo do personagem: dandara_, socorro_...), senão o genérico. */
export function fxKind(w: World, want: string, fb: string): string {
  const N = (w.A as any)?.FX?.N as Record<string, number> | undefined;
  return N && N[want] ? want : fb;
}

/** Solta UM projétil do kit num ponto qualquer (tijolos do muro, fogos do balão). `tg` = alvo da chuva. */
export function spawnProjAt(w: World, f: Fighter, def: ProjDef, base: number, x: number, y: number, dir: 1 | -1, o: { z?: number; tg?: Zombie | null } = {}): KProj {
  const p = take(w);
  p.on = true; p.def = def; p.by = f; p.dir = dir; p.base = base; p.t = 0; p.back = false; p.hitT = 0; p.ang = 0;
  p.left = def.pierce == null ? 0 : def.pierce; p.tg = o.tg ?? null; p.trips = 1; p.bounces = 0;
  p.x = x; p.y = clampY(y); p.z = o.z ?? (def.kind === 'chao' || def.kind === 'armadilha' ? 0 : 30);
  p.vx = dir * def.vx; p.vy = 0; p.vz = def.vz ?? 0;
  if (def.kind === 'arco') p.vz = def.vz ?? 150;
  if (def.kind === 'armadilha') p.vx = 0;
  if (def.kind === 'chuva') { if (p.tg) { p.x = p.tg.x; p.y = p.tg.y; } p.z = o.z ?? 150; p.vx = 0; p.vz = -def.vx; }
  return p;
}

/** Um zumbi pode levar este projétil agora? (chão só pega quem está de pé; aéreos pegam no ar perto da altura) */
function touches(w: World, p: KProj, z: Zombie): boolean {
  if (z.dead || z.state === 'boom' || p.hit.has(z.uid)) return false;
  if (z.down && p.def.kind !== 'chao' && !downHittable(w, z)) return false;
  if (z.state === 'grabbed') return false;
  const dz = Math.abs((z.z || 0) + z.K.top * 0.3 - p.z);
  if (p.def.kind === 'chao' ? (z.z || 0) > 12 : dz > 36) return false;
  return Math.abs(z.x - p.x) < p.def.r + z.K.w / 2 && Math.abs(z.y - p.y) < (z.boss ? 20 : 12);
}

export function updateKitProj(w: World, dt: number): void {
  for (const p of poolOf(w)) {
    if (!p.on) continue;
    const d = p.def;
    p.t += dt;
    projNow.p = p;
    switch (d.kind) {
      case 'arco': p.vz -= (d.g ?? 420) * dt; p.z += p.vz * dt; p.x += p.vx * dt; break;
      case 'persegue': {
        if (!p.tg || p.tg.dead || p.tg.down) p.tg = nearestZ(w, p.x, p.y, p.dir, false, p.hit);
        if (p.tg) { p.vx += Math.sign(p.tg.x - p.x) * 600 * dt; p.vy = Math.sign(p.tg.y - p.y) * 40; }
        const sp = Math.abs(d.vx);
        p.vx = Math.max(-sp, Math.min(sp, p.vx));
        p.x += p.vx * dt; p.y = clampY(p.y + (p.vy + Math.sin(p.t * 18) * 30) * dt); p.z = 6;
        break;
      }
      case 'bumerangue': {
        if (!p.back && p.t > d.life * 0.5) { p.back = true; p.hit.clear(); }
        const tx = p.back ? p.by.x : p.x;
        if (p.back) {
          p.vx = Math.sign(tx - p.x) * Math.abs(d.vx); p.y = clampY(p.y + Math.sign(p.by.y - p.y) * Math.min(Math.abs(p.by.y - p.y), 60 * dt));
          if (Math.abs(tx - p.x) < 8) {
            if ((p.trips ?? 1) > 1) { p.trips = (p.trips ?? 1) - 1; p.back = false; p.t = 0; p.hit.clear(); p.dir = p.by.face; p.vx = p.dir * Math.abs(d.vx); logMv(w, 'e:bumerangueDeNovo'); }
            else p.t = d.life;
          }
        }
        p.x += p.vx * dt; p.ang += dt * 20;
        break;
      }
      case 'orbita': {
        p.ang += dt * 5; p.x = p.by.x + Math.cos(p.ang) * 30; p.y = clampY(p.by.y + Math.sin(p.ang) * 8); p.z = 20;
        p.hitT -= dt; if (p.hitT <= 0) { p.hitT = 0.4; p.hit.clear(); }
        break;
      }
      case 'chuva': p.z += p.vz * dt; if (p.tg && !p.tg.dead) { p.x = p.tg.x; p.y = p.tg.y; } break;
      case 'armadilha': break;
      default: p.x += p.vx * dt; if (d.kind === 'chao') p.z = 0;
    }
    // acerto
    if (d.kind !== 'armadilha' && d.kind !== 'chuva') {
      for (const z of w.zs) {
        if (!touches(w, p, z)) continue;
        p.hit.add(z.uid);
        if (d.kind === 'bumerangue' && p.back) logMv(w, 'e:bumerangueVolta');
        kitStrike(w, p.by, z, { m: d.m, fx: d.fx, heavy: d.m >= 1.6 }, p.dir, p.base, 'proj');
        if (d.explode) { explode(w, p); p.on = false; break; }
        if (d.kind !== 'orbita' && d.kind !== 'bumerangue' && p.left-- <= 0) { p.on = false; break; }
      }
      if (!p.on) continue;
    }
    if (d.kind === 'arco' && p.z <= 0 && (p.bounces ?? 0) > 0) { // quica: explode e sobe de novo
      p.bounces = (p.bounces ?? 0) - 1; explode(w, p); p.hit.clear();
      p.z = 0.5; p.vz = Math.max(110, Math.abs(p.vz) * 0.55); p.t = Math.min(p.t, d.life * 0.5);
      logMv(w, 'e:quiqueProj');
      continue;
    }
    const landed = (d.kind === 'arco' || d.kind === 'chuva') && p.z <= 0;
    const off = p.x < w.cam - 40 || p.x > w.cam + w.W + 40;
    if (landed || p.t >= d.life || (off && d.kind !== 'bumerangue' && d.kind !== 'orbita')) {
      if (landed && d.kind === 'chuva' && !d.explode) {
        for (const z of aliveZ(w)) if (Math.hypot(z.x - p.x, (z.y - p.y) * 2) < d.r + z.K.w / 2) kitStrike(w, p.by, z, { m: d.m, fx: d.fx }, p.dir, p.base, 'proj');
      }
      if (landed || d.kind === 'armadilha' || (d.explode && !off)) explode(w, p);
      if (landed && d.kind === 'chuva' && !d.explode) landFx(w, p); // bloco espatifa / fogos apagam (resto dos quadros da arte)
      p.on = false;
    }
  }
  projNow.p = null;
  tickZones(w, dt);
  tickArtProps(w, dt);
}

// ---------------- zonas/props do kit no chão ----------------
/**
 * Prop ou zona deixada por um golpe do kit que dura mais que o golpe (grade do Biu, sulco e espantalho do Seu Chico,
 * tronco caído do Tonho...). Relógio no updateKitProj (depois dos zumbis andarem: dá pra barrar/puxar) e desenho no
 * drawKitProj, ambos em coordenadas lógicas. `life` em s; `end` roda uma vez quando acaba (ou em endZone).
 */
export interface KZone {
  on: boolean; kind: string; by: Fighter; x: number; y: number; t: number; life: number;
  tick?(w: World, z: KZone, dt: number): void;
  draw?(c: CanvasRenderingContext2D, w: World, cam: number, z: KZone): void;
  end?(w: World, z: KZone): void;
  [k: string]: any;
}
const zonesOf = (w: World): KZone[] => ((w as any).kzone ??= []) as KZone[];
/** Campos para criar uma zona (Omit não serve: o índice `[k: string]` engole as chaves e tira a tipagem dos callbacks). */
export interface KZoneInit {
  kind: string; by: Fighter; x: number; y: number; life: number; t?: number;
  tick?(w: World, z: KZone, dt: number): void;
  draw?(c: CanvasRenderingContext2D, w: World, cam: number, z: KZone): void;
  end?(w: World, z: KZone): void;
  [k: string]: any;
}
export function addZone(w: World, z: KZoneInit): KZone {
  const Z = { ...z, on: true, t: z.t ?? 0 } as KZone;
  zonesOf(w).push(Z);
  return Z;
}
export const liveZones = (w: World, kind?: string): KZone[] => zonesOf(w).filter((z) => z.on && (!kind || z.kind === kind));
export function endZone(w: World, z: KZone): void {
  if (!z.on) return;
  z.on = false;
  z.end?.(w, z);
}
function tickZones(w: World, dt: number): void {
  const Z = zonesOf(w);
  if (!Z.length) return;
  for (const z of Z) {
    if (!z.on) continue;
    z.t += dt;
    z.tick?.(w, z, dt);
    if (z.on && z.t >= z.life) endZone(w, z);
  }
  if (Z.some((z) => !z.on)) (w as any).kzone = Z.filter((z) => z.on);
}

/** Detona as armadilhas de quem plantou (J+L de novo). Devolve quantas. */
export function detonate(w: World, f: Fighter): number {
  let n = 0;
  for (const p of poolOf(w)) if (p.on && p.by === f && p.def.kind === 'armadilha') { explode(w, p); p.on = false; n++; }
  return n;
}

const COR: Record<string, [string, string]> = {
  tiro: ['#fff4c0', '#ffd23f'], feixe: ['#ffffff', '#7af0ff'], rojao: ['#ffd23f', '#ff5a3a'], buscape: ['#ffe08a', '#ff7a1e'], bomba: ['#5a5a6a', '#ff3b55'],
  estrelinha: ['#ffffff', '#ffd23f'], fogos: ['#ffd0f0', '#ff5fa8'], anelFogos: ['#fff4c0', '#ff7a1e'], latinha: ['#e8e8f0', '#9aa0b4'],
  zumbiArremessado: ['#8aa070', '#4a5a3a'], bloco: ['#c8b8a0', '#8a7860'], tijolo: ['#c87850', '#8a4a30'], tora: ['#c89060', '#7a4a2a'], machado: ['#e0e0ea', '#8a6a4a'],
  jerimum: ['#ffb040', '#d06a10'], pipoca: ['#fff8e0', '#ffd890'],
};

/**
 * Nome do projétil (ProjDef.sprite) → nome na arte quando os dois divergem (o mapa tenta `<char>_<sprite>`, `<sprite>`,
 * `<char>_<apelido>`, `<apelido>`). '-' = não desenha (o próprio zumbi arremessado é o visual).
 */
const SPRITE_ART: Record<string, string> = { anelFogos: 'anel', latinha: 'lata', zumbiArremessado: '-' };
/** FX da arte que desenha este projétil ('' = sem arte: quadradinho procedural; '-' = invisível). Cache por mundo. */
export function projFx(w: World, p: KProj): string {
  const c = String(p.by?.m.charId ?? ''), s = p.def.sprite, key = c + '|' + s;
  const C = ((w as any)._pfx ??= new Map<string, string>()) as Map<string, string>;
  let k = C.get(key);
  if (k === undefined) {
    const al = SPRITE_ART[s];
    k = al === '-' ? '-' : [c && `${c}_${s}`, s, al && c && `${c}_${al}`, al].find((n): n is string => !!n && hasFx(w, n)) ?? '';
    C.set(key, k);
  }
  return k;
}
/**
 * Projétil 'zumbiArremessado' (arremesso de cimento da Socorro e afins): o visual é um zumbi girando.
 *  · se o arremesso do kit acabou de soltar o zumbi agarrado (voa com air.thrown/by = f neste quadro), ELE é o visual;
 *  · senão o projétil leva o quadro atual do zumbi agarrado ou, sem agarrado (IA/golpe solto), do zumbi comum mais perto
 *    na tela (cópia do quadro: o original fica onde está); sem nenhum, cai no quadradinho procedural.
 */
function zumbiDoProj(w: World, f: Fighter, p: KProj): void {
  if (w.zs.some((z) => !z.dead && z.air?.thrown && z.air.by === f && z.air.spin < 0.05)) { p.solo = true; return; }
  const comCv = (z: Zombie | null | undefined): z is Zombie => !!z && !z.dead && !!(z as any)._cv;
  let src: Zombie | null = comCv(f.held as Zombie | null) ? (f.held as Zombie) : null;
  if (!src) {
    let bd = 1e9;
    for (const z of w.zs) {
      if (z.boss || !comCv(z) || z.x < w.cam - 10 || z.x > w.cam + w.W + 10) continue;
      const d = Math.abs(z.x - f.x) + 2 * Math.abs(z.y - f.y);
      if (d < bd) { bd = d; src = z; }
    }
  }
  if (!src) return;
  const k = (src.K.F.KB ?? SK) / RS; // mesma escala do render.drawZombie
  p.carry = { cv: (src as any)._cv, ax: src.K.ax * k, G: src.K.G * k };
}
/** Desenha o zumbi carregado pelo projétil, girando em volta do meio do corpo. false = sem quadro. */
function drawCarry(c: CanvasRenderingContext2D, cam: number, p: KProj): boolean {
  const C = p.carry;
  if (!C?.cv || !C.cv.width) return false;
  const dir = (Math.sign(p.vx) || p.dir) as 1 | -1, mid = C.G * 0.55;
  c.save();
  c.translate(Math.round(p.x - cam), Math.round(p.y - p.z - mid));
  c.rotate(dir * p.t * 11);
  if (dir < 0) c.scale(-1, 1);
  c.drawImage(C.cv, -C.ax, -C.G + mid, C.cv.width / RS, C.cv.height / RS);
  c.restore();
  return true;
}

/** Quadro do projétil: laço da arte; chuva só repete a 1ª metade (a outra metade é o impacto, solto ao cair). */
function projFrame(w: World, p: KProj, kind: string): number {
  const n = Math.max(1, fxN(w, kind)), fi = Math.floor(p.t * 16);
  if (p.def.kind === 'chuva' && n >= 4) return fi % Math.floor(n / 2);
  return fi % n;
}
/** Resto dos quadros do FX do projétil de chuva quando ele cai (bloco espatifa e vira poeira). */
function landFx(w: World, p: KProj): void {
  const k = projFx(w, p);
  if (!k || k === '-') return;
  const n = fxN(w, k);
  if (n < 4) return;
  const h = Math.floor(n / 2);
  w.vfx.push({ kind: k, x: p.x, y: fxGround(w, k) ? p.y : p.y - 8, t: h / 18, fps: 18, face: p.dir, add: false, ground: false, sc: 1 });
}

function drawProjOne(c: CanvasRenderingContext2D, w: World, cam: number, p: KProj, rings: Set<Fighter>): void {
  const k = projFx(w, p);
  if (k === '-') {
    if (p.def.sprite !== 'zumbiArremessado' || p.solo) return; // outro sprite invisível / o próprio zumbi é o visual
    if (drawCarry(c, cam, p)) return;
    // sem quadro de zumbi à mão: segue pro quadradinho procedural (cores de COR.zumbiArremessado)
  } else if (k) {
    if (p.def.kind === 'orbita') { // anel no chão em volta de quem soltou (um só, mesmo com vários projéteis)
      if (rings.has(p.by)) return;
      rings.add(p.by);
      drawFx(c, w, k, Math.floor(p.t * 14) % Math.max(1, fxN(w, k)), p.by.x - cam, p.by.y, p.by.face);
      return;
    }
    const face = (Math.sign(p.vx) || p.dir) as 1 | -1;
    drawFx(c, w, k, projFrame(w, p, k), p.x - cam, fxGround(w, k) ? p.y : p.y - p.z, face, { add: fxAdd(w, k) });
    return;
  }
  const [hi, lo] = COR[p.def.sprite] ?? ['#ffffff', '#ff3b55'];
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z);
  if (p.def.sprite === 'feixe') {
    const L = 46;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = lo; c.fillRect(p.dir > 0 ? x - L : x, y - 3, L, 6);
    c.fillStyle = hi; c.fillRect(p.dir > 0 ? x - L : x, y - 1, L, 2);
    c.restore();
    return;
  }
  if (p.def.sprite === 'tiro') { c.fillStyle = hi; c.fillRect(x - 4, y, 8, 1); c.fillStyle = lo; c.fillRect(x - (p.dir > 0 ? 8 : -4), y, 4, 1); return; }
  const r = Math.max(2, Math.min(5, Math.round(p.def.r * 0.6)));
  c.fillStyle = '#170b1c'; c.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
  c.fillStyle = lo; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = hi; c.fillRect(x - r, y - r, r * 2, Math.max(1, r - 1));
  if (p.def.kind === 'armadilha' && Math.floor(p.t * 8) % 2) { c.fillStyle = '#ffd23f'; c.fillRect(x - 1, y - r - 4, 2, 3); }
  if (p.def.kind === 'persegue' || p.def.kind === 'reto') for (let k2 = 1; k2 < 3; k2++) { c.fillStyle = k2 === 1 ? '#ffd23f' : '#ff7a1e'; c.fillRect(x - p.dir * (r + k2 * 3) - 1, y - 1 + (rnd() < 0.5 ? 0 : 1), 2, 2); }
}

/** Item desenhável do kit (zona com desenho, prop da arte, projétil) para a ordem de profundidade do render. */
export interface KDraw { x: number; y: number; w0: number; flat: boolean; draw(c: CanvasRenderingContext2D, cam: number): void }
const DRAW_POOL: KDraw[] = [];
/**
 * Tudo o que o kit desenha no palco, numa lista reaproveitada: `flat` vai no chão (antes dos atores); o resto entra na
 * ordenação por y com lutadores e zumbis (render.ts). w0 > 0 = sombra elíptica (projétil no ar).
 */
export function kitDrawables(w: World): KDraw[] {
  const out = DRAW_POOL;
  out.length = 0;
  for (const z of zonesOf(w)) if (z.on && z.draw) { const Z = z; out.push({ x: Z.x, y: Z.y + (Z.zy ?? 0), w0: 0, flat: !!Z.flat, draw: (c, cam) => Z.draw!(c, w, cam, Z) }); }
  for (const p of liveProps(w)) { const P: ArtProp = p; out.push({ x: P.x, y: P.y + P.zy, w0: 0, flat: !!P.flat, draw: (c, cam) => drawProp(c, w, cam, P) }); }
  const rings = new Set<Fighter>();
  for (const p of poolOf(w)) {
    if (!p.on) continue;
    const P = p, low = p.def.kind === 'chao' || p.def.kind === 'armadilha' || p.def.kind === 'orbita';
    out.push({ x: P.x, y: P.def.kind === 'orbita' ? P.by.y + 0.4 : P.y, w0: !low && p.z > 6 ? 3 : 0, flat: false, draw: (c, cam) => drawProjOne(c, w, cam, P, rings) });
  }
  return out;
}

/** Desenha tudo do kit de uma vez (ferramentas e telas sem ordenação por profundidade). */
export function drawKitProj(c: CanvasRenderingContext2D, w: World, cam: number): void {
  const L = kitDrawables(w);
  for (const d of L) if (d.flat) d.draw(c, cam);
  for (const d of L) if (!d.flat) d.draw(c, cam);
}
