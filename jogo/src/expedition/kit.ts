// EXECUÇÃO DE KIT ORIENTADA A DADOS (DESIGN-ELENCO.md 5.x). Cada personagem do elenco luta com o próprio KitDef
// (src/data/elenco): o golpe é um MoveDef — animação, HitEv por quadro, emenda/cancelamento, carga, `self`
// (armadura, invencível, bloqueio, teleporte pra trás do alvo, passo) e ganchos de código (expedition/kits/*).
// A física de impacto continua no ci.ts (lançar, juggle, mandar longe, quique); os estados no status.ts; projéteis no
// proj.ts. Quem não tem kit (testes antigos, ferramentas) segue no caminho clássico do fighter.ts.
//
// Animação: o kit pede `def.anim`; se o rig ainda não tem (a arte está produzindo), usa a base mais próxima do slot e
// avisa UMA vez no console (resolveAnim). Os quadros de acerto do HitEv são mapeados na proporção da anim substituta.
// Diagnóstico/E2E: cada golpe executado entra em `w.mvLog` duas vezes — chave antiga ('m:basic', 'm:fin', 'm:charge',
// 'm:air:<anim>', 'm:dive', 'm:launch'...) e chave nova 'm:<char>.<golpe>' (ex.: 'm:kaua.kUnique').
import type { CharId, Effect, HitEv, KitDef, MoveDef, Slot } from '../data/elenco/types';
import { ELENCO } from '../data/elenco';
import { ACORDE_MS, ASSIST_CD, CARGA_NV2, ESPECIAL_DANO_NV, ESPECIAL_LIBERA, TROCA_CD, estrelaMul } from '../data/balance';
import { danoArma } from '../data/weapons';
import { LOOP, aliveZ, animFrac, clampY, setAnim, spawnFx, stepAnim, type Fighter, type World, type Zombie } from './world';
import { anchorPt, animFxTick, fxAdd, fxGround, hasFx } from './artfx';
import { damageZ, knock, launch } from './combat';
import { FOCUS_HIT, HS_FIN, HS_HEAVY, HS_LIGHT, LAUNCH_V, flingFar, juggleZ, launchUp, ciOf, type Air } from './ci';
import { animsOf, flingZ, grabbable, logMv, releaseZ } from './moveset';
import { applyStatus, isStatus } from './status';
import { spawnProj } from './proj';
import { LMUL, fAnim } from './fighter';
import { golpeVisual } from './golpes';
import { padOf, type ManualPad } from './manual';
import { KIT_HOOKS, charHooks } from './kits';

// ---------------- estado ----------------
/** Memória do kit no lutador: cadeia do Basic, recargas, cargas, histórico (IA), intervalo entre golpes, ginga. */
export interface KState {
  bi: number; bEnd: number; cd: Record<string, number>; chg: Record<string, number>; hist: string[]; gap: number;
  ginga: number; dodgeAt: number; buff: { t: number; dmg: number; spd: number } | null;
}
export const kst = (f: Fighter): KState => (f._k ??= { bi: 0, bEnd: -9, cd: {}, chg: {}, hist: [], gap: 0, ginga: 0, dodgeAt: -9, buff: null }) as KState;
export const kitOf = (f: Fighter): KitDef | null => (f.m.kit as KitDef | undefined) ?? null;
export const charOf = (f: Fighter): CharId | null => (f.m.charId as CharId | undefined) ?? null;

/** Golpe em andamento. */
export interface KRun {
  def: MoveDef; slot: Slot; t: number; an: string; real: boolean; q: number;
  ms: [number, number, number]; aEnd: number; safety: number;
  hits: HitEv[]; fired: boolean[]; sets: Set<number>[]; tickT: number[]; spawned: boolean[];
  sus: boolean; defer: boolean; loopFi: number;
  lvl: 1 | 2; mul: number; fin: boolean; assist: boolean;
  tgt: Zombie | null; x0: number; face0: 1 | -1; flipped: boolean;
  held: Zombie | null; dive: boolean; hooked: boolean; any: boolean; healed?: boolean;
  [k: string]: any;
}

/** Zumbi preso pelo kit (agarrão): `imob` = crítico que o parceiro dá nele (Graça). */
export interface KGrab { z: Zombie; t: number; max: number; imob: number; pT: number; /** tocando o resto da anim de agarrar antes de segurar */ play?: boolean }

// ---------------- animação ----------------
const FALLBACK: Partial<Record<Slot, string[]>> = {
  charge: ['chargeRel', 'atkFin', 'comboB', 'combo'], sprint: ['dash', 'atkS', 'combo'], unique: ['atkS', 'atkFin', 'special', 'combo'],
  air: ['airAtk', 'jumpKick', 'air', 'combo'], dive: ['dive', 'jumpKick', 'air', 'combo'], launch: ['launcher', 'atkFin', 'comboB', 'combo'],
  doubleJump: ['jumpUp', 'jump', 'airAtk', 'jumpKick'], grabTake: ['grab', 'atkS', 'combo'], grabPummel: ['grab', 'atkH', 'combo'],
  throw: ['throw', 'atkFin', 'combo'], dodge: ['roll', 'backstep', 'walk'], spU: ['special', 'atkSpin', 'areaSpin', 'atkFin', 'combo'],
  spI: ['special', 'atkSpin', 'areaSpin', 'atkFin', 'combo'], spO: ['special', 'areaSpin', 'atkSpin', 'atkFin', 'combo'],
  assist: ['atkS', 'dash', 'special', 'combo'], extra: ['atkFin', 'atkK', 'comboB', 'combo'],
};
const BASIC_FB = ['atkH', 'atkV', 'atkS', 'atkK'];
const warned = new Set<string>();
const rigKey = (f: Fighter) => (f.rig === 'vigia' ? 'vigia' : String(f.m.charId ?? f.m.recTipo ?? f.m.kind));

function warnOnce(f: Fighter, want: string, got: string): void {
  const k = rigKey(f) + ':' + want;
  if (warned.has(k)) return;
  warned.add(k);
  console.warn(`[kit] ${rigKey(f)}: rig sem a anim '${want}', usando '${got}' até a arte chegar`);
}

/** Nome real da anim do golpe neste rig (a do kit ou a base mais próxima do slot). */
export function resolveAnim(w: World, f: Fighter, def: MoveDef, idx = 0, last = false): { an: string; real: boolean } {
  const A = animsOf(w, f);
  if (A[def.anim]) return { an: def.anim, real: true }; // em laço (postura 'guard' do Damião) vale quando é a própria anim do golpe: acaba por tempo
  const list = def.slot === 'basic' ? (last ? ['atkFin', 'comboB', 'combo'] : [BASIC_FB[idx % 4], ...BASIC_FB, 'combo']) : FALLBACK[def.slot] ?? ['combo'];
  for (const n of list) if (A[n] && !LOOP[n]) { warnOnce(f, def.anim, n); return { an: n, real: false }; }
  const n = A.combo ? 'combo' : 'idle';
  warnOnce(f, def.anim, n);
  return { an: n, real: false };
}
/** Anim em laço da carga (segurar J). */
export function holdAnim(w: World, f: Fighter, def: MoveDef | undefined): string {
  const A = animsOf(w, f), want = def?.hold?.loopAnim;
  for (const n of [want, 'chargeHold', 'guard', 'idle']) if (n && A[n]) { if (want && n !== want) warnOnce(f, want, n); return n; }
  return 'idle';
}

/** Quantidade de quadros que o design previu pra anim (catálogo do personagem). */
function designQ(f: Fighter, anim: string, n: number, hits: HitEv[]): number {
  const c = charOf(f), q = c ? ELENCO[c].anims[anim]?.q : undefined;
  return q ?? Math.max(n, ...hits.map((h) => h.f + 2));
}
/** Quadro (na anim tocada) do evento que o design marcou no quadro `hf`. */
function frameOf(w: World, f: Fighter, r: KRun, hf: number): number {
  const n = fAnim(w, f)?.n ?? 1;
  if (r.real) return Math.min(hf, n - 1);
  return Math.min(n - 1, Math.round((hf * (n - 1)) / Math.max(1, r.q - 1)));
}

// ---------------- números ----------------
/** Dano base do lutador do kit (multiplicador 1): arma de raridade/forja × nível × maestria × estrelas × atributos. */
export const kitBase = (w: World, f: Fighter): number => {
  const b = kst(f).buff;
  return danoArma('bastao', f.tier as any, f.m.arma.nv) * LMUL(f) * w.cfg.bonus.dano * (b ? b.dmg : 1);
};
export const escolha = (f: Fighter, i: number): 'a' | 'b' | null => (f.m.esc?.[i] as 'a' | 'b' | null | undefined) ?? null;
const espNv = (f: Fighter, id: string): number => Math.max(1, f.m.esp?.[id] ?? 1);

/** Ganho de Focus (estrelas de Focus, passivas: Herói +20%, Graça divide 50% com o parceiro). */
export function gainFocus(w: World, f: Fighter, amt: number): void {
  const H = charHooks(f), st = f.m.stars?.focus ?? 3;
  const k = amt * estrelaMul('focus', st) * (H.focusMul ?? 1);
  f.sp = Math.min(100, f.sp + k);
  if (H.focusShare) for (const o of w.fs) if (o !== f && !o.down) { o.sp = Math.min(100, o.sp + k * H.focusShare); logMv(w, 'e:focusParceiro'); }
}

/** Levanta um aliado caído com uma fração da vida (desfibrilador, Plantão Lunar). */
export function reviveF(w: World, f: Fighter, pct: number): boolean {
  if (!f.down) return false;
  f.down = false; f.hp = Math.max(1, f.maxhp * pct); f.rhp = 0;
  f.state = 'guard'; f.hold = false; f.anim = ''; setAnim(f, animsOf(w, f).getup ? 'getup' : 'idle');
  if (animsOf(w, f).getup) f.state = 'getup';
  f.downAnim = false; f.mv = null; f.kgrab = null;
  spawnFx(w, 'heal', f.x, f.y, 1, undefined, 16, true);
  w.fx('burst', 'DE PÉ!', f.x, f.y - 80);
  w.log(`${f.m.nome} levantou!`);
  logMv(w, 'e:reviveu');
  return true;
}

export function healF(w: World, f: Fighter, pct: number): number {
  if (f.down) return 0;
  const h = Math.min(f.maxhp - f.hp, f.maxhp * pct);
  f.hp += h;
  if (h > 0) { spawnFx(w, 'heal', f.x, f.y, 1, undefined, 16, true); w.fx('dmg', '+' + Math.round(h), f.x, f.y - 70); }
  logMv(w, 'e:cura');
  return h;
}

// ---------------- alvo ----------------
const zOk = (z: Zombie) => !z.dead && z.state !== 'boom';
/** Zumbi mais perto à frente (ou dos dois lados se `any`). */
export function nearTarget(w: World, f: Fighter, range: number, any = false): Zombie | null {
  let best: Zombie | null = null, bd = 1e9;
  for (const z of aliveZ(w)) {
    if (!zOk(z) || z.down) continue;
    const dx = (z.x - f.x) * f.face;
    if (!any && dx < -6) continue;
    if (Math.abs(z.x - f.x) > range || Math.abs(z.y - f.y) > 24) continue;
    const d = Math.abs(z.x - f.x) + 2 * Math.abs(z.y - f.y);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

/** Zumbi tonto/apanhando colado na direção: dá pra agarrar. */
export function grabCand(w: World, f: Fighter, dirX: number, air = false): Zombie | null {
  if (!dirX) return null;
  for (const z of aliveZ(w)) {
    if (air) {
      if (!z.air || (z.air as Air).thrown || z.boss) continue;
      if (Math.sign(z.x - f.x) === dirX && Math.abs(z.x - f.x) < 30 + z.K.w / 2 && Math.abs(z.y - f.y) < 14 && Math.abs((z.z || 0) - (f.z || 0)) < 40) return z;
      continue;
    }
    if (!grabbable(z)) continue;
    const dazed = z.state === 'hurt' || z.stun > 0 || z.state === 'dazed' || z.state === 'miss' || !!charHooks(f).grabAny?.(f, z);
    if (!dazed) continue;
    if (Math.sign(z.x - f.x) === dirX && Math.abs(z.x - f.x) < 16 + z.K.w / 2 && Math.abs(z.y - f.y) < 9) return z;
  }
  return null;
}

/**
 * Zumbi caído que já pode apanhar sem OTG: levantando (últimos 0,4 s do chão) perto de quem tem a passiva que tira a
 * invencibilidade de levantar (CharHooks.wakeOpen = raio; Pé no chão da Socorro).
 */
export function downHittable(w: World, z: Zombie): boolean {
  const d = z.down;
  if (!d || z.dead || d.t < 1.1) return false;
  for (const o of w.fs) {
    const R = o.down ? 0 : charHooks(o).wakeOpen ?? 0;
    if (R > 0 && Math.hypot(z.x - o.x, (z.y - o.y) * 2) < R + z.K.w / 2) return true;
  }
  return false;
}

function targetsFor(w: World, f: Fighter, r: KRun, h: HitEv): Zombie[] {
  if (r.slot === 'grabPummel') { const g = f.kgrab as KGrab | null; return g && !g.z.dead ? [g.z] : []; }
  const out: [Zombie, number][] = [];
  const reach = h.reach ?? 44, both = h.both || !!r.def.self?.moveTo;
  const dzTol = h.around ? 140 : h.air || f.jmp ? 56 : 36;
  for (const z of w.zs) {
    if (!zOk(z)) continue;
    const dOpen = !!z.down && downHittable(w, z);
    if (z.down && !h.otg && !h.around && !dOpen) continue;
    if (z.down && h.around && !h.otg && !r.dive && !dOpen) continue;
    if (z.state === 'grabbed' && z.grabbedBy === f) continue;
    if (Math.abs((z.z || 0) - (f.z || 0)) > dzTol) continue;
    const zw = z.K.w / 2;
    if (h.around) {
      const d = Math.hypot(z.x - f.x, (z.y - f.y) * 2);
      if (d < h.around + zw) out.push([z, d]);
      continue;
    }
    const dx = (z.x - f.x) * f.face, ax = both ? Math.abs(z.x - f.x) : dx, tol = h.yTol ?? (z.boss ? 20 : 14);
    if (ax > -6 - zw && ax < reach + zw && Math.abs(z.y - f.y) < tol) out.push([z, Math.abs(dx)]);
  }
  out.sort((a, b) => a[1] - b[1]);
  const n = h.pierce ?? 3;
  return out.slice(0, n === Infinity ? out.length : n).map((o) => o[0]);
}

// ---------------- acerto ----------------
type HitLike = Partial<HitEv> & { m: number; fx: Effect[] };

/**
 * Aplica um acerto do kit num zumbi: dano (× crítico de imobilização, sedado/enterrado pelo status no damageZ) e os
 * efeitos do HitEv, na ordem de prioridade do deslocamento (mandar longe > parede > lançar alto > lançar > cravar >
 * quicar > derrubar > juggle > empurrar > puxar), depois tontura, estados, crítico, cura, Focus e reviver.
 */
export function kitStrike(w: World, f: Fighter, z: Zombie, h: HitLike, dir: 1 | -1, base: number, src: 'melee' | 'proj' = 'melee', r?: KRun): void {
  if (!zOk(z)) return;
  const fx = h.fx ?? [], has = (e: Effect) => fx.includes(e);
  const wasAir = !!z.air;
  const F = f as any; // contadores de desafio do elenco
  if (src === 'melee') F.golpesMelee = (F.golpesMelee ?? 0) + 1;
  if (has('farFin') || has('farCharge') || has('farSprint')) F.longeExp = (F.longeExp ?? 0) + 1;
  if (wasAir) { const jh = ((z.air as any)?.jh ?? 0) + 1; if (jh > (F.juggleMax ?? 0)) F.juggleMax = jh; }
  let dmg = base * h.m * (r?.mul ?? 1);
  const holder = z.state === 'grabbed' ? (z.grabbedBy as Fighter | null) : null;
  const imob = holder && holder !== f ? ((holder.kgrab as KGrab | null)?.imob ?? 0) : 0;
  if (imob) { dmg *= imob; logMv(w, 'e:critImob'); }
  if (w.mode === 'lua' && f.tier === 'lunar') dmg *= 1.25;
  const CH = charHooks(f);
  if (CH.dmgMul) dmg *= CH.dmgMul(w, f, z, h, r, src); // passivas de dano (Sangue quente, ponta do alcance, Forja)
  const heavy = !!h.heavy || h.m >= 1.6;
  f.mcrit = heavy || !!imob;
  if (dmg > 0) damageZ(w, z, dmg, heavy ? 3 : 1, f);
  if (dmg > 0) CH.onStrike?.(w, f, z, dmg, r, src);
  if (src === 'proj' && dmg > 0) gainFocus(w, f, FOCUS_HIT * 0.5);
  if (has('heal')) healF(w, f, 0.01);
  if (has('focus')) for (const o of w.fs) if (o !== f && !o.down) o.sp = Math.min(100, o.sp + 4);
  if (z.dead) return;
  if (h.elem && f.m.elem) elemFx(w, f, z);
  const heavyBody = z.boss || z.kind === 'rastejante';
  const held = z.state === 'grabbed';
  if (!heavyBody && !held) displace(w, f, z, h, dir, dmg, wasAir, r);
  else if (heavyBody && heavy) z.x += dir * 4;
  if (z.dead) return;
  if (has('stun') && !z.boss && !z.air && !z.down) {
    z.stun = Math.max(z.stun, h.stun ?? 0.8);
    if (z.state !== 'hurt' && z.state !== 'grabbed') { z.prev = z.state; z.state = 'hurt'; setAnim(z, 'hurt'); }
    w.fx('tag', 'TONTO', z.x, z.y - z.K.top * 0.5 - 12);
    logMv(w, 'e:tonto');
  }
  for (const e of fx) if (isStatus(e)) applyStatus(w, z, e, durOf(f, e, h), f, kOf(f, e));
  if (has('crit')) logMv(w, 'e:crit');
  // puxa e já agarra (Fisgada, Laço): o golpe termina e o lutador fica segurando (kitEnd → kgrab)
  if (has('grabInto') && src === 'melee' && !f.kgrab && !f.held && !f.down && !z.dead && !z.air && !z.down && grabbable(z)) {
    z.x = f.x + f.face * (14 + z.K.w / 2); z.y = f.y;
    seize(w, f, z, charHooks(f).grabCrit?.(f) ?? 0);
    if (r) r.grabbed = true;
    logMv(w, 'e:grabInto');
  }
}

function durOf(f: Fighter, e: Effect, h: HitLike): number | undefined {
  const H = charHooks(f);
  return H.statusDur ? H.statusDur(f, e, h.dur) : h.dur;
}
function kOf(f: Fighter, e: Effect): number | undefined {
  return charHooks(f).statusK?.(f, e);
}

/** Elemento do modelo de arma (Faísca atordoa um tico, Brasa queima, Lunar dói mais na Lua, Peso empurra). */
function elemFx(w: World, f: Fighter, z: Zombie): void {
  switch (f.m.elem) {
    case 'brasa': applyStatus(w, z, 'burn', 2, f); break;
    case 'faisca': if (!z.boss) z.stun = Math.max(z.stun, 0.25); spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, f.face, { cor: '#7af0ff' }, 24, true); break;
    case 'lunar': spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, f.face, { cor: '#ff3b55' }, 24, true); break;
    case 'peso': if (!z.boss && !z.air) z.x += f.face * 6; break;
  }
}

function displace(w: World, f: Fighter, z: Zombie, h: HitLike, dir: 1 | -1, dmg: number, wasAir: boolean, r?: KRun): void {
  const fx = h.fx, has = (e: Effect) => fx.includes(e);
  const far = has('farCharge') ? 'charge' : has('farFin') ? 'fin' : has('farSprint') ? 'sprint' : has('wallSplat') ? 'fin' : null;
  if (wasAir && z.air) {
    if (has('spike') || has('bounce') && !has('juggle')) juggleZ(w, z, dir, 'spike');
    else if (far) { juggleZ(w, z, dir, 'heavy'); const a = z.air as Air | null; if (a) { a.vx = dir * 160; a.far = true; } }
    else if (has('launchHi')) { juggleZ(w, z, dir, 'heavy'); const a = z.air as Air | null; if (a) a.vz = Math.max(a.vz, 210); }
    else if (has('launch') || has('knock') || h.heavy) juggleZ(w, z, dir, 'heavy');
    else juggleZ(w, z, dir, 'light');
    f.airHit = true;
    if (f.jmp) charHooks(f).onAirHit?.(w, f);
    return;
  }
  if (z.down) return;
  if (far) {
    const k = r?.lvl === 2 ? 1.25 : 1;
    flingFar(w, z, f, dir, far, dmg * 0.7);
    const a = z.air as Air | null;
    if (a) a.vx *= k * (charHooks(f).farMul?.(f, r) ?? 1);
    w.hitstop = Math.max(w.hitstop, far === 'charge' ? HS_FIN + 0.02 : HS_FIN); w.shake = Math.max(w.shake, far === 'charge' ? 0.24 : 0.18);
    return;
  }
  if (has('launchHi')) { launchUp(w, z, dir, LAUNCH_V * 1.3); w.hitstop = Math.max(w.hitstop, HS_HEAVY); f.juggle = 1; return; }
  if (has('launch')) { launchUp(w, z, dir); w.hitstop = Math.max(w.hitstop, HS_HEAVY); f.juggle = 1; return; }
  if (has('spike')) { knock(w, z, dir); return; }
  if (has('bounce')) {
    launch(z, dir, 150);
    const a = z.air as Air | null;
    if (a) { a.vx = dir * 20; a.jug = true; }
    w.hitstop = Math.max(w.hitstop, HS_HEAVY); logMv(w, 'e:quiqueMergulho');
    return;
  }
  if (has('knock')) { knock(w, z, dir); return; }
  if (has('push')) { z.x += dir * (h.heavy ? 10 : 4); return; }
  if (has('pull')) { z.x = f.x + f.face * (14 + z.K.w / 2); return; }
}

/** Dispara um HitEv do golpe em andamento (todos os alvos do alcance). */
function fireHit(w: World, f: Fighter, r: KRun, i: number): void {
  const h = r.hits[i], base = kitBase(w, f);
  if (r.slot === 'throw' && r.held) { throwRelease(w, f, r, h, base); return; }
  let n = 0;
  for (const z of targetsFor(w, f, r, h)) {
    if (r.sets[i].has(z.uid)) continue;
    r.sets[i].add(z.uid);
    const dir = (h.around || r.def.self?.moveTo ? (Math.sign(z.x - f.x) || f.face) : f.face) as 1 | -1;
    kitStrike(w, f, z, h, dir, base, 'melee', r);
    n++;
  }
  if (h.fx.includes('revive') && r.lvl === 2) {
    for (const o of w.fs) {
      if (o === f || !o.down) continue;
      const dx = (o.x - f.x) * f.face;
      if (dx > -12 && dx < (h.reach ?? 50) + 24 && Math.abs(o.y - f.y) < 22) reviveF(w, o, charHooks(f).reviveFrac?.(f) ?? 0.3);
    }
  }
  if (!n) return;
  r.any = true;
  const heavy = !!h.heavy || h.m >= 1.6;
  w.hitstop = Math.max(w.hitstop, heavy ? HS_HEAVY : HS_LIGHT);
  w.shake = Math.max(w.shake, heavy ? 0.12 : 0.04);
  gainFocus(w, f, FOCUS_HIT);
  f.airHit = true;
  if (r.fin || r.slot === 'charge') charHooks(f).onFinisher?.(w, f, r); // passiva de finalizador (Herói: cura na Lua)
}

// ---------------- agarrão / arremesso ----------------
function seize(w: World, f: Fighter, z: Zombie, imob: number): void {
  f.held = z; z.state = 'grabbed'; z.grabbedBy = f; z.react = null; z.stun = 0; z.move = null;
  w.warns = w.warns.filter((t) => t.owner !== z);
  setAnim(z, z.K.F.ANIMS.grabbed ? 'grabbed' : 'hurt');
  f.kgrab = { z, t: 0, max: imob ? 2.5 : 1.4, imob, pT: 0 } as KGrab;
  w.fx('burst', imob ? 'IMOBILIZOU!' : 'AGARROU!', (z.x + f.x) / 2, f.y - 70);
  w.hitstop = 0.05; logMv(w, 'e:agarrou');
}

/** Solta o agarrado sem arremesso. */
export function dropGrab(f: Fighter): void {
  const g = f.kgrab as KGrab | null;
  if (g) { releaseZ(g.z); g.z.grabbedBy = null; }
  f.kgrab = null; f.held = null;
}

/** Ponto do agarrado pela trilha `hold` da anim tocada ([dx à frente, altura] por quadro; dx < 0 = atrás), ou null. */
function holdPt(w: World, f: Fighter): { dx: number; hz: number } | null {
  const A = fAnim(w, f) as any, H = A?.hold as number[][] | undefined;
  if (!H?.length) return null;
  const a = H[Math.min(f.fi, H.length - 1)], b = H[Math.min(f.fi + 1, H.length - 1)], t = f.hold ? 0 : animFrac(f, A);
  return { dx: a[0] + (b[0] - a[0]) * t, hz: (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * t };
}
/** Posiciona o agarrado: trilha `hold` da arte (agarrões, arremessos, ombro...) ou na frente do lutador. */
function placeHeld(w: World, f: Fighter, g: KGrab): void {
  const z = g.z, hp = holdPt(w, f);
  if (hp) {
    z.x = Math.max(w.cam + 16, Math.min(w.cam + w.W - 16, f.x + f.face * hp.dx));
    z.y = f.y + (hp.dx < 0 ? -0.5 : 0.5); z.z = Math.max(0, hp.hz + (f.z || 0)); z.face = -f.face as 1 | -1;
    return;
  }
  z.x = Math.max(w.cam + 16, Math.min(w.cam + w.W - 16, f.x + f.face * (12 + z.K.w * 0.35)));
  z.y = f.y + 0.5; z.z = f.z || 0; z.face = -f.face as 1 | -1;
}

function throwRelease(w: World, f: Fighter, r: KRun, h: HitEv, base: number): void {
  const z = r.held!, fx = h.fx, has = (e: Effect) => fx.includes(e);
  r.held = null; f.kgrab = null; f.held = null; z.grabbedBy = null;
  if (z.dead) return;
  // trilha da arte: toss {vx, vz} (vx < 0 = arremesso pra trás); o zumbi sai de onde a mão está (hold)
  const toss = (fAnim(w, f) as any)?.toss as { vx: number; vz: number } | undefined, hz = z.z || 0;
  const back = has('behind') || (!!toss && toss.vx < 0);
  z.state = 'hurt'; z.z = 0;
  const dir = (back ? -f.face : f.face) as 1 | -1;
  if (back && (z.x - f.x) * f.face > -4) z.x = f.x - f.face * (10 + z.K.w / 2);
  const fling = (vx: number, vz: number, dmg: number) => { z.z = hz; flingZ(w, z, f, dir, vx, vz, dmg); };
  damageZ(w, z, base * h.m, 3, f);
  gainFocus(w, f, FOCUS_HIT);
  if (z.dead) { logMv(w, 'e:arremessou'); return; }
  if (has('farFin') || has('farCharge')) flingFar(w, z, f, dir, has('farCharge') ? 'charge' : 'throw', base * 1.7);
  else if (has('launchHi') || has('launch')) { launchUp(w, z, dir, LAUNCH_V * (has('launchHi') ? 1.3 : 1)); f.juggle = 1; }
  else if (has('behind')) { fling(Math.max(200, Math.abs(toss?.vx ?? 0)), Math.max(110, toss?.vz ?? 150), base * 1.7); (z.air as Air).far = true; }
  else if (has('bounce')) { knock(w, z, dir); w.shake = Math.max(w.shake, 0.2); spawnFx(w, 'bounceDust', z.x, z.y, dir, undefined, 24); logMv(w, 'e:quique'); }
  else if (h.pierce === Infinity) { fling(Math.max(250, Math.abs(toss?.vx ?? 0)), Math.max(140, toss?.vz ?? 0), base * 1.7); (z.air as Air).far = true; } // boliche: arco baixo mas longo (vz 40 da arte caía a 100 px)
  else if (toss) fling(Math.max(60, Math.abs(toss.vx)), Math.max(20, toss.vz), base * 1.2);
  else fling(150, 90, base * 1.2);
  w.hitstop = Math.max(w.hitstop, 0.06); w.shake = Math.max(w.shake, 0.12);
  w.fx('burst', 'ARREMESSO!', z.x, f.y - 80);
  logMv(w, 'e:arremessou');
}

/** Agarrado (sem golpe em andamento): J + direção arremessa, J sozinho bate, tempo esgotado solta/arremessa. */
export function kitHeld(w: World, f: Fighter, dt: number, lead: boolean): void {
  const g = f.kgrab as KGrab, K = kitOf(f)!;
  if (!g || g.z.dead || g.z.state !== 'grabbed' || f.down) { dropGrab(f); f.state = 'guard'; setAnim(f, guardAnim(w, f)); return; }
  g.t += dt; g.pT -= dt;
  if (g.play) { // termina de tocar a anim de agarrar (ergue no ombro, fecha a tesoura...) e segura no último quadro
    const A = fAnim(w, f);
    f.hold = false; stepAnim(f, A, dt);
    if (f.done || !A) { f.fi = Math.max(0, (A?.n ?? 1) - 1); f.done = false; f.hold = true; g.play = false; }
  }
  placeHeld(w, f, g);
  f.state = 'kgrab';
  const pad = lead ? padOf(w) : null;
  let want: 'f' | 'b' | 'u' | 'd' | 'p' | null = null;
  if (pad) {
    const ax = pad.axes();
    const j = pad.take('j'), k = pad.take('k');
    if (j || k) {
      want = k ? 'f' : ax.y < 0 ? 'u' : ax.y > 0 ? 'd' : ax.x && Math.sign(ax.x) === f.face ? 'f' : ax.x ? 'b' : 'p';
      if (want === 'b' && !K.grab.throws.b) { f.face = (ax.x > 0 ? 1 : -1) as 1 | -1; want = 'f'; } // sem suplex: vira e joga pra frente
    }
  } else if (g.pT <= 0) { // IA: Graça segura (o líder bate com crítico) e aperta; os outros arremessam pro lado com mais zumbis
    g.pT = 0.6;
    want = g.imob ? (g.t > g.max - 0.3 ? 'f' : 'p') : g.t > 0.5 ? 'f' : 'p';
  }
  if (!want && g.t >= g.max) want = g.imob ? null : 'f';
  if (!want && g.t >= g.max) { dropGrab(f); f.state = 'guard'; setAnim(f, guardAnim(w, f)); logMv(w, 'e:soltou'); return; }
  if (!want) return;
  if (want === 'p') { startMove(w, f, K.grab.pummel, { noCd: true }); return; }
  const def = K.grab.throws[want] ?? K.grab.throws.f ?? Object.values(K.grab.throws)[0];
  if (!def) { dropGrab(f); return; }
  if (want === 'f' && !pad) { // IA: vira pro lado com mais zumbis
    const side = (s: number) => aliveZ(w).filter((o) => o !== g.z && !o.down && Math.sign(o.x - f.x) === s && Math.abs(o.x - f.x) < 200).length;
    const l = side(-1), rr = side(1);
    if (l !== rr) f.face = (rr > l ? 1 : -1) as 1 | -1;
  }
  const z = g.z;
  startMove(w, f, def, { noCd: true, held: z });
}

// ---------------- início / fim do golpe ----------------
const LEGACY: Partial<Record<Slot, string>> = {
  basic: 'basic', charge: 'charge', sprint: 'sprint', launch: 'launch', dive: 'dive', air: 'air', grabTake: 'grab', grabPummel: 'grab',
  throw: 'throw', unique: 'unique', spU: 'special', spI: 'special', spO: 'special', assist: 'assist', extra: 'extra', doubleJump: 'jump2', dodge: 'dodge',
};
const isSp = (s: Slot) => s === 'spU' || s === 'spI' || s === 'spO';

function hitsOf(f: Fighter, def: MoveDef, lvl: 1 | 2 = 1): HitEv[] {
  const hs = def.hits ?? [], H = charHooks(f);
  return H.hits ? H.hits(f, def, hs, lvl) : hs;
}
function chargesOf(f: Fighter, def: MoveDef): number {
  return charHooks(f).charges?.(f, def) ?? def.charges ?? 1;
}

export interface StartOpts { lvl?: 1 | 2; assist?: boolean; tgt?: Zombie | null; held?: Zombie | null; noCd?: boolean; idx?: number; fin?: boolean }

/** Começa um golpe do kit. Devolve null se está em recarga. */
export function startMove(w: World, f: Fighter, def: MoveDef, o: StartOpts = {}): KRun | null {
  const K = kst(f);
  if (!o.noCd && (K.cd[def.id] ?? 0) > 0) return null;
  const { an, real } = resolveAnim(w, f, def, o.idx ?? 0, !!o.fin);
  const ms = (def.ms ?? [80, 60, 140]) as [number, number, number];
  const hits = hitsOf(f, def, o.lvl ?? 1);
  const n = animsOf(w, f)[an]?.n ?? 1;
  const tick = hits.some((h) => h.tick);
  const sus = ms[1] >= 300;
  // recarga e cargas (Aú duplo)
  if (def.cd && !o.noCd) {
    const ch = chargesOf(f, def), left = (K.chg[def.id] ?? ch) - 1;
    if (left <= 0) { K.cd[def.id] = def.cd; K.chg[def.id] = ch; } else K.chg[def.id] = left;
  }
  if (f.held && !o.held && !f.kgrab) { releaseZ(f.held); f.held = null; }
  if (f.kgrab && !o.held && def.slot !== 'grabPummel') dropGrab(f);
  const spMul = isSp(def.slot) ? 1 + ESPECIAL_DANO_NV * (espNv(f, def.id) - 1) : 1;
  const r: KRun = {
    def, slot: def.slot, t: 0, an, real, q: designQ(f, def.anim, n, hits), ms, aEnd: (ms[0] + ms[1]) / 1000,
    safety: Math.max((ms[0] + ms[1] + ms[2]) / 1000, 0.3) + 1.6,
    hits, fired: hits.map(() => false), sets: hits.map(() => new Set<number>()), tickT: hits.map(() => 0), spawned: (def.spawn ?? []).map(() => false),
    sus, defer: sus && tick, loopFi: 0,
    lvl: o.lvl ?? 1, mul: spMul * (o.lvl === 2 ? 1.35 : 1) * (o.assist ? 1 : 1), fin: !!o.fin, assist: !!o.assist,
    tgt: o.tgt ?? null, x0: f.x, face0: f.face, flipped: false, held: o.held ?? null, dive: false, hooked: false, any: false,
  };
  f.mv = r;
  f.state = 'combo'; f.hold = false; f.dodge = null; f.target = r.tgt; f.done = false; f.chainAir = false;
  f.anim = ''; setAnim(f, an);
  r.loopFi = hits.length ? Math.max(0, frameOf(w, f, r, Math.min(...hits.map((h) => h.f))) - 1) : 0;
  if (def.self?.moveTo === 'behindTarget' && !r.tgt) r.tgt = nearTarget(w, f, 90) ?? nearTarget(w, f, 90, true);
  if (r.tgt && def.self?.moveTo) f.face = (r.tgt.x >= f.x ? 1 : -1) as 1 | -1, r.face0 = f.face;
  // chaves antigas do E2E/bot e a nova
  const cat = o.fin ? 'fin' : LEGACY[def.slot] ?? def.slot;
  f.mfx = cat === 'air' ? 'air' : cat; f.mcrit = cat === 'charge' || cat === 'fin'; f.mT0 = w.clock;
  logMv(w, cat === 'air' ? 'm:air:' + an : 'm:' + cat);
  logMv(w, `m:${charOf(f) ?? 'x'}.${def.id}`);
  const F = f as any; // contadores de desafio do elenco (lidos no fim da expedição: engine.statsDoElenco)
  if (r.lvl === 2) { logMv(w, 'e:cargaNv2'); F.cargaNv2 = (F.cargaNv2 ?? 0) + 1; }
  if (isSp(def.slot)) F.especiaisExp = (F.especiaisExp ?? 0) + 1;
  if (isSp(def.slot)) {
    w.golpeHud?.(f.m.nome, def.nome, SP_COR[def.slot] ?? '#ffd23f');
    w.fx('bubble golpe', def.nome.toUpperCase() + '!', f.x + f.face * 24, f.y - 96);
    w.log(`${f.m.nome} usou ${def.nome}`);
  }
  if (f.slot === 0) w.setIA(`${f.m.nome} · ${def.nome}`);
  if (def.hook) KIT_HOOKS[def.hook]?.start?.(w, f, r);
  charHooks(f).moveStart?.(w, f, r); // golpes sem gancho que cuidam do próprio FX (fxOwn), variantes...
  return r;
}
const SP_COR: Partial<Record<Slot, string>> = { spU: '#ff5a6a', spI: '#7af0ff', spO: '#b98cff' };

export const guardAnim = (w: World, f: Fighter): string => (animsOf(w, f).guard ? (w.phase === 'fight' ? 'guard' : 'idle') : 'idle');

/** Fim do golpe: volta pra guarda (ou pro pulo / pro agarrão). */
export function kitEnd(w: World, f: Fighter): void {
  const r = f.mv as KRun | null;
  if (!r) return;
  if (r.def.hook) KIT_HOOKS[r.def.hook]?.end?.(w, f, r);
  if (r.held && f.kgrab) { /* arremesso que não soltou (anim curta): solta agora */ const i = r.hits.findIndex(() => true); if (i >= 0) fireHit(w, f, r, i); else dropGrab(f); }
  f.mv = null;
  const K = kst(f);
  if (r.slot === 'basic') K.bEnd = w.clock;
  if (f.slot !== 0 || !w.cfg.manual) K.gap = 0.3 + (f.slot ? 0.25 : 0) + (r.slot === 'basic' ? 0 : 0.15);
  f.mfx = undefined; f.mcrit = false; f.hold = false; f.done = false;
  if (f.kgrab) {
    const g = f.kgrab as KGrab;
    f.state = 'kgrab'; f.anim = ''; setAnim(f, resolveAnim(w, f, kitOf(f)!.grab.take).an);
    const A = fAnim(w, f) as any, n = A?.n ?? 1;
    if (A?.hold && r.slot !== 'grabPummel') { f.fi = Math.max(0, Math.min(n - 1, A.grab ?? 0)); f.hold = false; g.play = true; } // acabou de pegar: toca o resto
    else { f.fi = A?.hold ? n - 1 : Math.max(0, Math.min(n - 1, A?.grab ?? Math.floor(n / 2))); f.hold = true; }
    return;
  }
  if (f.jmp) { f.state = 'jump'; f.anim = ''; return; }
  f.state = 'guard'; f.anim = ''; setAnim(f, guardAnim(w, f));
}

/** Golpe interrompido (apanhou, caiu, preso no baú). */
export function kitInterrupt(f: Fighter): void {
  if (f.mv) { const r = f.mv as KRun; if (r.held) { releaseZ(r.held); r.held.grabbedBy = null; } }
  f.mv = null;
  if (f.kgrab) dropGrab(f);
}

/** Invencível agora (esquiva do kit, janela `self.ifr`, especiais no ativo, assist entrando)? */
export function kitIfr(f: Fighter, proj = false): boolean {
  const r = f.mv as KRun | null;
  if (!r) return false;
  const t = r.t * 1000, s = r.def.self;
  if (s?.ifr && t >= s.ifr[0] && t <= s.ifr[1]) return true;
  if (proj && s?.ifrProj && t >= s.ifrProj[0] && t <= s.ifrProj[1]) return true;
  if (isSp(r.slot) && t <= r.ms[0] + r.ms[1] + 60) return true;
  if (r.assist) return true;
  return false;
}
/** Armadura (leva o dano sem reagir) e bloqueio (fração do dano que some). */
export function kitArmor(f: Fighter): boolean {
  const r = f.mv as KRun | null, a = r?.def.self?.armor;
  if (r && charHooks(f).armor?.(f, r)) return true; // passiva (Armadura de oficina do Biu)
  return !!r && !!a && r.t * 1000 >= a[0] && r.t * 1000 <= a[1];
}
export function kitBlock(f: Fighter): number {
  const r = f.mv as KRun | null;
  return r?.def.self?.block ?? 0;
}

// ---------------- passo do golpe ----------------
const clampX = (w: World, x: number) => Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, x));

function motion(w: World, f: Fighter, r: KRun, dt: number, A: ReturnType<typeof fAnim>): void {
  const s = r.def.self, ms0 = r.ms[0] / 1000, ms1 = Math.max(0.12, r.ms[1] / 1000);
  if (s?.moveTo === 'behindTarget' && r.tgt) {
    const T = r.tgt, tx = clampX(w, T.x + r.face0 * (T.K.w / 2 + 16));
    const k = Math.min(1, r.t / Math.max(0.1, r.aEnd));
    f.x = r.x0 + (tx - r.x0) * (k * k * (3 - 2 * k));
    f.y = clampY(f.y + Math.sign(T.y - f.y) * Math.min(Math.abs(T.y - f.y), 60 * dt));
    if (k >= 1 && !r.flipped) { r.flipped = true; f.face = -r.face0 as 1 | -1; logMv(w, 'e:atras'); }
    return;
  }
  if (s?.dx && r.slot !== 'dodge') {
    if (r.t >= ms0 && r.t <= ms0 + ms1) f.x = clampX(w, f.x + f.face * (s.dx / ms1) * dt);
    return;
  }
  if (r.def.hook && KIT_HOOKS[r.def.hook]?.moves) return;
  if (A?.move) f.x = clampX(w, f.x + f.face * (A.move[f.fi] || 0) * dt);
}

function manualWants(w: World): boolean {
  const pad = padOf(w);
  if (!pad) return false;
  const ax = pad.axes();
  return ax.x !== 0 || ax.y !== 0 || pad.pressed();
}

/** Um quadro do golpe em andamento. `air` = no pulo (a física é do updateJump). */
export function updateKitMove(w: World, f: Fighter, dt: number): void {
  const r = f.mv as KRun | null;
  if (!r) return;
  r.t += dt;
  const A = fAnim(w, f);
  if (!f.jmp) motion(w, f, r, dt, A);
  if (f.kgrab) placeHeld(w, f, f.kgrab as KGrab);
  if (!f.hold) stepAnim(f, A, dt);
  if (r.sus && f.done && r.t < r.aEnd) { f.done = false; f.fi = r.loopFi; f.acc = 0; }
  // agarrão: fecha a pegada no quadro de agarrar da arte (ou no meio)
  if (r.slot === 'grabTake' && !r.hits.length && !f.kgrab && !r.grabTried) {
    const gf = A?.grab ?? Math.floor((A?.n ?? 2) / 2);
    if (f.fi >= gf || f.done) {
      r.grabTried = true;
      const z = r.tgt && grabbable(r.tgt) && Math.abs(r.tgt.x - f.x) < 34 + r.tgt.K.w / 2 && Math.abs(r.tgt.y - f.y) < 14 ? r.tgt
        : aliveZ(w).find((o) => grabbable(o) && (o.x - f.x) * f.face > -4 && (o.x - f.x) * f.face < 30 + o.K.w / 2 && Math.abs(o.y - f.y) < 12) ?? null;
      if (z) { seize(w, f, z, charHooks(f).grabCrit?.(f) ?? 0); kitEnd(w, f); return; }
      logMv(w, 'e:agarraoErrou');
    }
  }
  // acertos
  if (!r.dive) {
    for (let i = 0; i < r.hits.length; i++) {
      const h = r.hits[i];
      if (!r.fired[i]) {
        const due = r.defer && !h.tick ? r.t >= r.aEnd : f.fi >= frameOf(w, f, r, h.f) || f.done;
        if (due) { r.fired[i] = true; r.tickT[i] = h.tick ?? 0; fireHit(w, f, r, i); if (!f.mv) return; }
      } else if (h.tick && r.t < r.aEnd) {
        r.tickT[i] -= dt;
        if (r.tickT[i] <= 0) { r.tickT[i] += h.tick; r.sets[i].clear(); fireHit(w, f, r, i); }
      }
    }
  }
  // projéteis
  const sp = r.def.spawn;
  if (sp) for (let i = 0; i < sp.length; i++) {
    if (r.spawned[i]) continue;
    const sa = (A as any)?.spawnAt as number | undefined; // quadro de soltar que a arte marcou (vale pro 1º projétil)
    const due = i === 0 && r.real && sa != null ? Math.min(sa, (A?.n ?? 1) - 1) : frameOf(w, f, r, sp[i].f);
    if (f.fi < due && !f.done) continue;
    r.spawned[i] = true;
    const tip = anchorPt(w, f, 'tip'); // nasce na ponta da arte (_tip)
    spawnProj(w, f, sp[i].proj, kitBase(w, f) * r.mul, { lvl: r.lvl, at: { x: tip.x, h: f.y - tip.y } });
  }
  // gancho e visual do especial no começo do ativo
  const H = r.def.hook ? KIT_HOOKS[r.def.hook] : undefined;
  if (!r.hooked && r.t * 1000 >= r.ms[0]) {
    r.hooked = true; H?.active?.(w, f, r); spVisual(w, f, r);
    // self.heal / self.focus genéricos (quando não há gancho registrado que cuide deles)
    if (!H && r.def.self?.heal) healF(w, f, r.def.self.heal);
    if (!H && r.def.self?.focus) f.sp = Math.min(100, f.sp + r.def.self.focus);
  }
  H?.tick?.(w, f, r, dt);
  if (!f.mv) return;
  charHooks(f).moveTick?.(w, f, r, dt); // golpes sem gancho nos dados (giro que anda, maçarico segurado, motosserra...)
  if (f.mv !== r) return;
  // líder: acorde J+L logo depois do J (cancela no Unique), J+K logo depois do J (lançador), corte da folga
  const lead = !!w.cfg.manual && f.slot === 0 && !f.jmp;
  const pad = lead ? padOf(w) : null;
  if (pad && r.slot === 'basic' && r.t < 0.15) {
    if (pad.recent('j', ACORDE_MS) && pad.held('l') && pad.take('l')) { if (kitUnique(w, f)) return; }
    if (pad.take('k')) { const K = kitOf(f)!; startMove(w, f, K.launch); return; }
  }
  const all = r.fired.every(Boolean) && r.spawned.every(Boolean) && (r.slot !== 'grabTake' || r.hits.length > 0 || !!r.grabTried);
  if (pad && all && r.t >= r.aEnd && !r.held && manualWants(w)) { kitEnd(w, f); return; }
  const laco = !!LOOP[r.an] && r.t >= r.aEnd + r.ms[2] / 1000; // anim em laço nunca dá done
  if (((f.done || !A || laco) && r.t >= r.aEnd && all) || r.t > r.safety) kitEnd(w, f);
}

/** Pulo terminou num mergulho do kit: o golpe crava no chão. */
export function kitLand(w: World, f: Fighter): void {
  const r = f.mv as KRun | null;
  if (!r || !r.dive) return;
  r.dive = false; f.hold = false;
  const A = fAnim(w, f), hf = r.hits.length ? frameOf(w, f, r, r.hits[0].f) : 0;
  f.fi = Math.min(hf, (A?.n ?? 1) - 1); f.acc = 0;
  for (let i = 0; i < r.hits.length; i++) { r.fired[i] = true; fireHit(w, f, r, i); }
  r.t = Math.max(r.t, r.aEnd);
  w.shake = Math.max(w.shake, 0.18);
}

/** FX da arte ancorado no lutador `at`: FX de chão (FX.ANCHOR(kind).ground) no pé, o resto na ponta (_tip). */
export function artFx(w: World, f: Fighter, kind: string, at: Fighter = f): boolean {
  if (!hasFx(w, kind)) return false;
  const p = anchorPt(w, at, fxGround(w, kind) ? 'ground' : 'tip');
  spawnFx(w, kind, p.x, p.y, at.face, undefined, 20, fxAdd(w, kind));
  logMv(w, 'fx:' + kind);
  return true;
}

function spVisual(w: World, f: Fighter, r: KRun): void {
  if (!isSp(r.slot) && r.slot !== 'assist') return;
  const T = r.tgt && !r.tgt.dead ? r.tgt : nearTarget(w, f, 120);
  const FXN = (w.A as any).FX?.N as Record<string, number> | undefined;
  const own = !!(fAnim(w, f) as any)?.fxAt; // a arte já solta os FX dela pelo fxAt
  const art = (k: string, x: number, y: number) => { if (own) return true; if (!FXN?.[k]) return false; spawnFx(w, k, x, y, f.face, undefined, 20, true); return true; };
  switch (r.def.id) {
    case 'hSpRebatida': case 'hSpGiro': case 'hSpPlacar': case 'hAssist': break; // o kit do Herói desenha os próprios efeitos
    case 'gSpBenze': case 'gSpPlantao': golpeVisual(w, f, 'benze'); break;
    case 'kSpRoda': golpeVisual(w, f, 'spin'); break;
    case 'kSpBerimbau': w.rings.push({ x: f.x, y: f.y - 60, t: 0 }); break;
    case 'kSpParafuso': golpeVisual(w, f, 'shock'); break;
    default: if (isSp(r.slot) && !own) golpeVisual(w, f, 'burst', f.x + f.face * 30, f.y - 28);
  }
}

// ---------------- entradas do líder ----------------
/** Basic em cadeia: depois de 0,5 s sem emendar, recomeça do 1º. */
export function kitBasic(w: World, f: Fighter): boolean {
  const K = kitOf(f)!, S = kst(f), b = K.basic;
  if (w.clock - S.bEnd > 0.5) S.bi = 0;
  const i = S.bi % b.length, fin = i === b.length - 1;
  S.bi = fin ? 0 : i + 1;
  return !!startMove(w, f, b[i], { idx: i, fin });
}
export function kitUnique(w: World, f: Fighter): boolean {
  const K = kitOf(f)!, S = kst(f);
  if ((S.cd[K.unique.id] ?? 0) > 0) { w.fx('tag', 'RECARGA', f.x, f.y - 90); return false; }
  return !!startMove(w, f, K.unique);
}
/** Esquiva própria do personagem (rolamento, cocorinha parada, passo lateral). */
export function kitDodge(w: World, f: Fighter, ai = false): void {
  const K = kitOf(f)!, d = K.dodge, s = d.self ?? {};
  if (s.block) { // bloqueio no lugar da esquiva (Biu "Aguenta", Damião): vira golpe parado com self.block/armor, sem invencibilidade
    if (f.kgrab) dropGrab(f);
    f.hold = false; f.target = null; f.dodge = null;
    if (startMove(w, f, d, { noCd: true })) kst(f).dodgeAt = w.clock + Math.max(0.1, (d.ms?.[1] ?? 300) / 1000); // J logo depois = contra (extra L,J)
    return;
  }
  const ifr = s.ifr ? (s.ifr[1] - s.ifr[0]) / 1000 : 0.22;
  const an = resolveAnim(w, f, d).an;
  const H = charHooks(f), variant = H.dodgeDx ? H.dodgeDx(f, s.dx ?? 0) : s.dx ?? 0;
  f.hold = false; f.target = null; f.mv = null;
  if (f.kgrab) dropGrab(f);
  if (s.dy) { // passo lateral: segue ↑/↓; sem direção, foge do mais perto
    const ax = !ai ? padOf(w)?.axes() : null;
    let dir = ax?.y ? Math.sign(ax.y) : 0;
    if (!dir) { const z = nearTarget(w, f, 80, true); dir = z ? (z.y >= f.y ? -1 : 1) : (f.y > 176 ? -1 : 1); }
    if (f.y + dir * s.dy < 146 || f.y + dir * s.dy > 206) dir = -dir;
    f.dodge = { dy: dir * s.dy, t: 0.34, an, ifr };
  } else if (variant && H.dodgeTeleport) { // some e reaparece (Fumaça colorida): FX da anim na origem e no destino
    const ax = !ai ? padOf(w)?.axes() : null;
    let dir = (ax?.x && Math.sign(ax.x) !== f.face ? -f.face : f.face) as 1 | -1;
    const room = dir > 0 ? w.cam + w.W - 28 - f.x : f.x - (w.cam + 28);
    if (room < 26) dir = -dir as 1 | -1;
    const A = animsOf(w, f)[an] as any, fa = A?.fxAt as Record<string, string> | undefined;
    const qs = fa ? Object.keys(fa).map(Number).filter(Number.isFinite) : [];
    const q = qs.length ? Math.min(...qs) : 1, kind = fa?.[q] ?? `${charOf(f)}_fumaca`;
    const tele = { dx: dir * variant, q, fx: kind, done: false };
    f.dodge = { t: Math.max(0.3, ifr + 0.06), an, ifr, stay: true, tele, fxOwn: new Set([kind]) } as any;
    teleFx(w, f, kind);
  } else if (variant) {
    const room = f.face > 0 ? w.cam + w.W - 28 - f.x : f.x - (w.cam + 28);
    const dir = (room < 26 ? -f.face : f.face) as 1 | -1;
    f.dodge = { dx: dir * variant, t: 0.42, an, ifr };
  } else {
    f.dodge = { t: Math.max(0.3, ifr + 0.06), an, ifr, stay: true } as any;
  }
  f.state = 'guard';
  kst(f).dodgeAt = w.clock;
  logMv(w, 'm:dodge'); logMv(w, `m:${charOf(f) ?? 'x'}.${d.id}`);
  if (f.slot === 0) w.setIA(`${f.m.nome} · ${d.nome}`);
}

/** Nuvem do teleporte no centro do corpo (a âncora da fumaça é o centro). */
function teleFx(w: World, f: Fighter, kind: string): void {
  if (hasFx(w, kind)) spawnFx(w, kind, f.x, fxGround(w, kind) ? f.y : f.y - 30, f.face, undefined, 20, false);
  else spawnFx(w, 'dust', f.x, f.y, f.face);
  logMv(w, 'fx:' + kind);
}
/** Esquiva-teleporte em andamento (fighter.ts, todo quadro da esquiva): salta no quadro do FX da anim. */
export function kitDodgeTele(w: World, f: Fighter): void {
  const d = f.dodge as any, T = d?.tele as { dx: number; q: number; fx: string; done: boolean } | undefined;
  if (!T || T.done) return;
  d.rt = (d.rt ?? 0) + 1;
  if (f.fi < T.q && d.rt < 30 && (d.t ?? 0) > 0.06) return;
  T.done = true;
  f.x = clampX(w, f.x + T.dx);
  teleFx(w, f, T.fx);
  logMv(w, 'e:teleporte');
}

/** Especial do slot (0 = U, 1 = I, 2 = O): liberado pelo nível, gasta o Focus do golpe (30/30/60). */
export function kitSpecial(w: World, f: Fighter, i: number): boolean {
  const K = kitOf(f)!, def = K.specials[i];
  if (!def) return false;
  const req = [ESPECIAL_LIBERA.spU, ESPECIAL_LIBERA.spI, ESPECIAL_LIBERA.spO][i];
  if (f.m.lv < req) { w.fx('tag', 'NV ' + req, f.x, f.y - 90); return false; }
  const cost = def.focus ?? 30;
  if (f.sp < cost) { w.fx('tag', 'SEM FOCUS', f.x, f.y - 90); return false; }
  if (!startMove(w, f, def)) return false;
  f.sp -= cost;
  return true;
}

/** Carga solta: nível 2 se segurou ≥ lvl2 (padrão CARGA_NV2). */
export function kitCharge(w: World, f: Fighter, dur: number): boolean {
  const def = kitOf(f)!.charge;
  const lvl: 1 | 2 = dur >= (def.hold?.lvl2 ?? CARGA_NV2) ? 2 : 1;
  const ok = !!startMove(w, f, def, { lvl });
  if (ok) w.fx('tag', lvl === 2 ? 'CARGA MÁXIMA!' : 'CARREGADO!', f.x, f.y - 92);
  return ok;
}

/** Agarrão no chão (andar contra o zumbi tonto ou J + direção nele). */
export function kitGrab(w: World, f: Fighter, z: Zombie): boolean {
  return !!startMove(w, f, kitOf(f)!.grab.take, { tgt: z, noCd: true });
}

/**
 * Entradas do líder com kit no chão (chamado pelo driveManual depois do verbo de interação).
 * Devolve true se começou algo. K (pulo) e andar continuam no driveManual.
 */
export function kitDrive(w: World, f: Fighter, pad: ManualPad): boolean {
  const K = kitOf(f)!, S = kst(f), ax = pad.axes(), run = pad.run();
  if (pad.take('l')) {
    if (pad.recent('j', ACORDE_MS)) { pad.take('j'); if (kitUnique(w, f)) return true; }
    kitDodge(w, f); return true;
  }
  if (pad.takeCharge()) { S.bi = 0; if (kitCharge(w, f, pad.chargeDur())) return true; }
  if (pad.take('j')) {
    if (pad.recent('k', ACORDE_MS) || (pad.held('k') && pad.recent('k', ACORDE_MS * 2))) { pad.take('k'); S.bi = 0; if (startMove(w, f, K.launch)) return true; }
    if (pad.held('l') && pad.recent('l', ACORDE_MS)) { if (kitUnique(w, f)) return true; }
    // emenda pós-esquiva (extra com cmd L, J — ex.: Rabo de arraia): J durante a esquiva ou logo depois
    const rabo = K.extras?.find((m) => m.cmd[0] === 'L' && m.cmd.includes('J'));
    const dodgeT = (K.dodge.self?.ifr ? K.dodge.self.ifr[1] / 1000 : 0.3) + 0.06;
    if (rabo && w.clock - S.dodgeAt < dodgeT + (charHooks(f).afterDodgeWin?.(f) ?? 0.15)) { S.dodgeAt = -9; if (startMove(w, f, rabo, { noCd: true })) return true; }
    if (run) { S.bi = 0; if (startMove(w, f, K.sprint)) return true; }
    const g = grabCand(w, f, ax.x);
    if (g) { S.bi = 0; if (kitGrab(w, f, g)) return true; }
    return kitBasic(w, f);
  }
  for (const [k, i] of [['u', 0], ['i', 1], ['o', 2]] as const) if (pad.take(k)) { if (kitSpecial(w, f, i)) { pad.flush(); return true; } }
  return false;
}

// ---------------- no ar ----------------
/** Limite de golpes aéreos por pulo (cadeia do kit; a Corda de berimbau emenda o último nele mesmo = +1). */
export function airMax(f: Fighter): number {
  const a = kitOf(f)!.air, last = a[a.length - 1];
  return a.length + (last?.chain?.next === last?.id ? 1 : 0);
}
/** J no ar: mergulho (↓), agarrão aéreo (direção num zumbi no ar, Kauã) ou o próximo da cadeia aérea. */
export function kitAirAttack(w: World, f: Fighter, ax: { x: number; y: number }): 'dive' | 'air' | 'grab' | null {
  const K = kitOf(f)!, J = f.jmp;
  if (ax.y > 0) {
    if (!startMove(w, f, K.dive, { noCd: true })) return null;
    const r = f.mv as KRun;
    r.dive = true;
    const A = fAnim(w, f), hf = r.hits.length ? frameOf(w, f, r, r.hits[0].f) : 0;
    f.fi = Math.max(0, Math.min(hf - 1, (A?.n ?? 1) - 1)); f.acc = 0; f.hold = true;
    J.dive = true; J.vz = Math.min(J.vz, -360); J.vx = f.face * 70;
    return 'dive';
  }
  const ga = K.grab.takeAir;
  if (ga && ax.x) {
    const z = grabCand(w, f, Math.sign(ax.x), true);
    if (z) { f.face = (Math.sign(ax.x) as 1 | -1); startMove(w, f, ga, { noCd: true, tgt: z }); J.atk++; return 'grab'; }
  }
  if (J.atk >= airMax(f)) return null;
  const i = Math.min(J.atk, K.air.length - 1);
  const T = aliveZ(w).find((z) => z.air && !(z.air as Air).thrown && Math.abs(z.x - f.x) < 80 && Math.abs(z.y - f.y) < 18) ?? null;
  if (T) { // persegue o zumbi no ar (juggle)
    if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1;
    J.vx = Math.sign(T.x - f.face * 16 - f.x) * Math.min(120, Math.abs(T.x - f.face * 16 - f.x) * 4);
    if (T.z > f.jz + 6) J.vz = Math.max(J.vz, Math.min(260, 120 + (T.z - f.jz) * 3)); else J.vz = Math.max(J.vz, 60);
  }
  if (!startMove(w, f, K.air[i], { noCd: true, tgt: T })) return null;
  J.atk++;
  return 'air';
}

/** K no ar: pulo duplo (Mortal do Kauã). Recarrega golpe aéreo. */
export function kitDoubleJump(w: World, f: Fighter): boolean {
  const K = kitOf(f), J = f.jmp, d = K?.doubleJump;
  if (!d || !J || J.hurt || J.dive) return false;
  J.dj ??= d.charges ?? 1;
  if (J.dj <= 0) return false;
  J.dj--;
  J.vz = Math.max(J.vz, 250);
  J.atk = Math.max(0, J.atk - (charHooks(f).airRefill?.(f) ?? 1));
  spawnFx(w, 'dust', f.x, f.y - (f.jz || 0) + 4, f.face);
  if (f.mv) kitEnd(w, f);
  startMove(w, f, d, { noCd: true }); // loga 'm:jump2' e 'm:kaua.kMortal'
  return true;
}

// ---------------- dupla: assist (H) e troca (segurar H) ----------------
interface KTeam { acd: number; scd: number }
export const teamOf = (w: World): KTeam => ((w as any).kteam ??= { acd: 0, scd: 0 }) as KTeam;

/** Assist: o parceiro entra com o golpe de assist perto do alvo do líder (+50% se o alvo está em juggle). */
export function kitAssist(w: World, L: Fighter, free = false): boolean {
  const T = teamOf(w), P = w.fs.find((o) => o !== L && !o.down && !o.guest);
  if (!P || !kitOf(P)) return false;
  if (!free && T.acd > 0) { w.fx('tag', 'ASSIST ' + Math.ceil(T.acd) + 's', L.x, L.y - 92); return false; }
  const Z = (L.target && !L.target.dead ? L.target : null) ?? nearTarget(w, L, 160) ?? nearTarget(w, L, 200, true);
  P.jmp = null; P.jz = 0; P.z = 0; P.dodge = null; P.hold = false;
  if (P.held) { releaseZ(P.held); P.held = null; }
  kitInterrupt(P);
  if (Z) {
    const side = (Math.sign(P.x - Z.x) || -L.face) as 1 | -1;
    if (Math.abs(P.x - Z.x) > 70) { P.x = clampX(w, Z.x + side * 46); P.y = clampY(Z.y + (P.y > Z.y ? 6 : -6)); spawnFx(w, 'dust', P.x, P.y, -side as 1 | -1); }
    P.face = (Z.x >= P.x ? 1 : -1) as 1 | -1;
  } else P.face = L.face;
  const team = !!Z?.air && !!(Z.air as Air).jug;
  const r = startMove(w, P, kitOf(P)!.assist, { assist: true, tgt: Z, noCd: true });
  if (!r) return false;
  if (team) { r.mul *= 1.5; w.banner('COMBO EM EQUIPE!', 1, 'combo'); logMv(w, 'e:comboEquipe'); }
  if (!free) T.acd = ASSIST_CD; // 'm:assist' sai no startMove
  return true;
}

/** Troca líder ⇄ parceiro: o novo líder entra com o assist dele (de graça). */
export function kitSwap(w: World): boolean {
  const T = teamOf(w), L = w.fs[0], P = w.fs[1];
  if (!P || P.down || P.guest || w.bauPz || T.scd > 0) { if (T.scd > 0) w.fx('tag', 'TROCA ' + Math.ceil(T.scd) + 's', L.x, L.y - 92); return false; }
  w.fs[0] = P; w.fs[1] = L; P.slot = 0; L.slot = 1;
  for (const f of [L, P]) { kitInterrupt(f); f.jmp = null; f.jz = 0; f.z = 0; f.dodge = null; f.hold = false; f.state = 'guard'; f.anim = ''; setAnim(f, guardAnim(w, f)); }
  if (L.held) { releaseZ(L.held); L.held = null; }
  T.scd = TROCA_CD;
  padOf(w)?.flush();
  w.fx('burst', 'TROCA!', P.x, P.y - 86);
  w.log(`${P.m.nome} assume a liderança.`);
  logMv(w, 'm:troca');
  (w as any).teamChanged?.();
  if (kitOf(P) && !L.down) { // entra com o golpe de assist
    const Z = nearTarget(w, P, 160, true);
    if (Z) P.face = (Z.x >= P.x ? 1 : -1) as 1 | -1;
    startMove(w, P, kitOf(P)!.assist, { assist: true, tgt: Z, noCd: true });
  }
  return true;
}

/** H do líder (lido todo quadro, antes de qualquer estado): toque = assist, segurar = troca. */
export function kitTeamInput(w: World, dt: number): void {
  const T = teamOf(w);
  T.acd = Math.max(0, T.acd - dt); T.scd = Math.max(0, T.scd - dt);
  const pad = padOf(w);
  if (!pad || !w.cfg.manual || (w.phase !== 'fight' && w.phase !== 'walk' && w.phase !== 'warning')) return;
  const h = pad.takeH();
  if (h === 'tap') { if (!w.fs[0].down) kitAssist(w, w.fs[0]); }
  else if (h === 'hold') kitSwap(w);
}

// ---------------- relógio ----------------
/** Recargas, intervalo da IA, buff (Adrenalina), passivas contínuas (Ginga do Kauã) e pegada do agarrão. */
export function kitTick(w: World, f: Fighter, dt: number): void {
  const S = kst(f);
  for (const k in S.cd) S.cd[k] = Math.max(0, S.cd[k] - dt);
  S.gap = Math.max(0, S.gap - dt);
  if (S.buff) { S.buff.t -= dt; if (S.buff.t <= 0) S.buff = null; }
  f.kspd = (S.buff ? S.buff.spd : 1) * (charHooks(f).speedMul?.(w, f) ?? 1);
  if (!f.jmp) S.ginga = 0;
  if (f.kgrab && (f.down || (f.kgrab as KGrab).z.dead)) dropGrab(f);
  animFxTick(w, f); // fxAt da arte em qualquer anim (golpe, esquiva, carga)
  charHooks(f).tick?.(w, f, dt); // passivas com relógio (Forja Rubra, Fúria do Mato...)
}

/** Gravidade do pulo com a Ginga do Kauã (−10% por golpe aéreo, até −40%). */
export const gingaMul = (f: Fighter): number => charHooks(f).gravityMul?.(f) ?? 1;
