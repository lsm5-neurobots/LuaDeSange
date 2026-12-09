// Física de impacto estilo Marvel Cosmic Invasion + estado do HUD de combate (combo, vida recuperável, Focus).
// Puro o bastante pra testar com mundo de mentira (tests/ci.test.ts).
//
// Valores em unidades lógicas (o mundo tem 384×216; a tela 960×540 = ×2,5):
//   gravidade normal 420/s² · em juggle 250/s² · máx. 6 golpes no ar antes de cair
//   lançador: sobe a 270/s (≈ 87 un. ≈ 1,5 corpo) · mandar longe: 230–290/s na horizontal (~60–80% da tela com quique + rolada)
//   quique: 1× se cai a mais de 110/s (volta com 38% da velocidade, perde 45% do avanço) · borda da tela rebate com 45%
import { aliveZ, setAnim, spawnFx, stepAnim, type Fighter, type World, type Zombie } from './world';
import { bloodOf, damageZ, killZ, knock, launch } from './combat';
import { flingZ, logMv, thrownHits } from './moveset';

export const G_AIR = 420;
export const G_JUG = 250;
export const JUG_MAX = 6;
export const LAUNCH_V = 270;
/** Mandar longe: [vx, vz] por tipo de golpe do jogador. */
export const FAR: Record<'fin' | 'charge' | 'sprint' | 'throw', [number, number]> = {
  fin: [230, 150], charge: [290, 175], sprint: [205, 125], throw: [250, 140],
};
export const BOUNCE_MIN = 110, BOUNCE_K = 0.38, EDGE_K = 0.45;
/** Hitstop (s): leve ≈ 2–3 quadros, finalizador ≈ 5–6. */
export const HS_LIGHT = 0.04, HS_HEAVY = 0.07, HS_FIN = 0.095;
/** Combo some depois de 2 s sem acerto. */
export const COMBO_T = 2;
/** Focus: custo de cada golpe especial (U/I/O) do líder e quanto enche por acerto. */
export const FOCUS_COST = 30, FOCUS_HIT = 6, FOCUS_START = 50;
/** Vida recuperável: parte do dano que vira faixa clara; quanto volta por acerto (fração do dano dado); escoa depois de 3 s. */
export const RHP_K = 0.6, RHP_HEAL = 0.3, RHP_HOLD = 3, RHP_DRAIN = 0.03;

export type Air = NonNullable<Zombie['air']> & { jh?: number; jug?: boolean; spiked?: boolean; far?: boolean; bowl?: boolean; trT?: number };

/** Estado do HUD de combate (fica no World). */
export interface CiState { combo: number; comboT: number; best: number }
export const ciOf = (w: World): CiState => ((w as any).ci ??= { combo: 0, comboT: 0, best: 0 });

// ---------------- juggle ----------------
/**
 * Golpe num zumbi que já está no ar: segura ele lá em cima (gravidade reduzida), até JUG_MAX golpes.
 * k: light (sobe um pouco), heavy (sobe mais e afasta), spike (crava no chão com quique).
 */
export function juggleZ(w: World, z: Zombie, dir: number, k: 'light' | 'heavy' | 'spike'): void {
  const a = z.air as Air | null;
  if (!a) return;
  a.jh = (a.jh ?? 0) + 1; a.jug = true;
  if (k === 'spike') { a.vz = -320; a.vx = dir * 20; a.spiked = true; a.bounced = false; logMv(w, 'e:cravada'); return; }
  if (a.jh > JUG_MAX) { a.vz = Math.min(a.vz, -80); a.vx = dir * 30; logMv(w, 'e:jugCaiu'); return; } // limite: despenca
  if (k === 'heavy') { a.vz = Math.max(a.vz, 150); a.vx = dir * 34; }
  else { a.vz = Math.max(a.vz, 120); a.vx = dir * 14; }
  logMv(w, 'e:juggle');
}

/** Lançador do jogador: sobe ~1,5 corpo, quase no lugar (pra pular atrás e fazer juggle). */
export function launchUp(w: World, z: Zombie, dir: number, v = LAUNCH_V): void {
  launch(z, dir, v);
  const a = z.air as Air | null;
  if (!a) return;
  a.vx = dir * 12; a.jug = true; a.jh = 0;
  logMv(w, 'e:lancador');
}

/** Manda longe girando; vira projétil que derruba quem estiver no caminho (boliche). */
export function flingFar(w: World, z: Zombie, by: Fighter, dir: 1 | -1, k: keyof typeof FAR, dmg: number): void {
  const [vx, vz] = FAR[k];
  flingZ(w, z, by, dir, vx, vz, dmg);
  const a = z.air as Air | null;
  if (a) a.far = true;
  const hy = z.y - (z.z || 0) - z.K.top * 0.45;
  spawnFx(w, 'impactCI', z.x - dir * 4, hy, dir, undefined, 24, false, 1.2); // estrela grande do CI (~300 px em 1080p)
  spawnFx(w, 'speedLines', z.x - dir * 18, hy, dir, undefined, 20, true);
  logMv(w, 'e:longe:' + k);
}

// ---------------- voo ----------------
/** Pose do zumbi no ar (arte nova se existir: airUp/airDown/bounce; senão tumble; senão a de dano). */
export function airPose(z: Zombie): string | null {
  const A = z.K.F.ANIMS, a = z.air as Air;
  if (a.bounced && A.bounce) return 'bounce';
  if ((a.thrown || a.far) && A.tumble) return 'tumble'; // mandado longe: gira (a arte tem quadros de costas)
  if (a.vz > 0) return A.airUp ? 'airUp' : A.tumble ? 'tumble' : null;
  return A.airDown ? 'airDown' : A.tumble ? 'tumble' : null;
}

/** Um passo do zumbi no ar: gravidade (reduzida no juggle), giro, boliche, borda da tela, quique 1× e queda. */
export function stepAirZ(w: World, z: Zombie, dt: number): void {
  const a = z.air as Air;
  if (a.gimHop) { const An = z.K.F.ANIMS[z.anim]; if (An) stepAnim(z, An, dt); return; } // pulo de gimmick (startHop): o gimmick posiciona, sem gravidade/borda/quique
  z.z += a.vz * dt; a.vz -= (a.jug ? G_JUG : G_AIR) * dt; z.x += a.vx * dt; a.spin += dt;
  if ((a as any).float > 0 && a.vz <= 0 && z.z >= 18) { a.vz = 0; a.vx *= 0.9; z.z = Math.max(18, z.z - 4 * dt); } // flutuando (Berimbau): paira
  const pose = airPose(z);
  if (pose) { if (z.anim !== pose) setAnim(z, pose); stepAnim(z, z.K.F.ANIMS[pose], dt); }
  if (a.far && z.z > 4) { a.trT = (a.trT ?? 0) - dt; if (a.trT <= 0) { a.trT = 0.07; spawnFx(w, 'bodyTrail', z.x - Math.sign(a.vx) * 8, z.y - z.z - z.K.top * 0.4, (Math.sign(a.vx) || 1) as 1 | -1, undefined, 24, true); } } // rastro do corpo voando
  thrownHits(w, z); // projétil: derruba quem estiver no caminho
  // borda da tela: bate e volta um pouco
  const lo = w.cam + 16, hi = w.cam + w.W - 16;
  if (z.x < lo || z.x > hi) {
    z.x = Math.max(lo, Math.min(hi, z.x));
    if (Math.abs(a.vx) > 50 && Math.sign(a.vx) === (z.x <= lo ? -1 : 1)) {
      a.vx = -a.vx * EDGE_K;
      spawnFx(w, 'impactBig', z.x, z.y - z.z - z.K.top * 0.4, (a.vx > 0 ? 1 : -1) as 1 | -1, undefined, 22);
      w.shake = Math.max(w.shake, 0.14); w.hitstop = Math.max(w.hitstop, 0.04);
      logMv(w, 'e:borda');
    }
  }
  if (z.z <= 0 && a.vz < 0) {
    z.z = 0;
    if ((Math.abs(a.vz) > BOUNCE_MIN || a.spiked) && !a.bounced) {
      a.vz = Math.max(70, -a.vz * BOUNCE_K); a.vx *= 0.55; a.bounced = true; a.jug = false;
      w.shake = Math.max(w.shake, a.thrown || a.spiked ? 0.16 : 0.07);
      w.A.GORE?.stain?.(z.x, z.y, 6, bloodOf(w, z));
      spawnFx(w, 'bounceDust', z.x, z.y, (Math.sign(a.vx) || 1) as 1 | -1, undefined, 24);
      if (a.spiked) { spawnFx(w, 'impactBig', z.x, z.y - 4, 1, undefined, 22); w.hitstop = Math.max(w.hitstop, 0.05); }
      logMv(w, 'e:quique');
    } else {
      z.air = null; z.z = 0;
      if (a.thrown && a.dmg && z.hp > 0) damageZ(w, z, a.dmg * 0.6, 3, a.by); // arremessado: o chão também bate
      if (z.dead) return;
      if (z.hp <= 0) killZ(w, z);
      else { knock(w, z, Math.sign(a.vx) || 1); if (z.down && (a.far || a.thrown)) (z.down as any).v = 120; } // rola mais longe
    }
  }
}

// ---------------- golpes do jogador ----------------
/**
 * Efeito do golpe do líder no zumbi atingido (f.mfx diz que golpe é). Devolve true se tratou a reação
 * (o meleeHit não aplica a reação padrão).
 */
export function manualFx(w: World, f: Fighter, z: Zombie, dir: 1 | -1, wasAir: boolean, dmg: number): boolean {
  const k = f.mfx as string | undefined;
  if (!k || z.dead) return false;
  const heavyBody = z.boss || z.kind === 'rastejante';
  if (heavyBody) { if (k !== 'basic' && k !== 'air') z.x += dir * 6; return k !== 'basic' && k !== 'air'; } // chefe: só recuo
  if (wasAir && z.air) { // juggle comum (air/basic) fica com o meleeHit (respeita spike/heavy da arte)
    if (k === 'dive') juggleZ(w, z, dir, 'spike');
    else if (k === 'fin' || k === 'charge') { juggleZ(w, z, dir, 'heavy'); if (z.air) { (z.air as Air).vx = dir * 160; (z.air as Air).far = true; } }
    else if (k === 'launch') juggleZ(w, z, dir, 'heavy');
    else return false;
    return true;
  }
  if (z.state === 'grabbed' || z.down) return false;
  switch (k) {
    case 'fin': flingFar(w, z, f, dir, 'fin', dmg * 0.7); w.hitstop = HS_FIN; w.shake = Math.max(w.shake, 0.18); return true;
    case 'charge': flingFar(w, z, f, dir, 'charge', dmg * 0.9); w.hitstop = HS_FIN + 0.02; w.shake = Math.max(w.shake, 0.24); return true;
    case 'sprint': flingFar(w, z, f, dir, 'sprint', dmg * 0.6); w.hitstop = HS_HEAVY; w.shake = Math.max(w.shake, 0.14); return true;
    case 'launch': launchUp(w, z, dir); w.hitstop = HS_HEAVY; w.shake = Math.max(w.shake, 0.1); return true;
    case 'dive': launch(z, dir, 150); if (z.air) { (z.air as Air).vx = dir * 20; (z.air as Air).jug = true; } w.hitstop = HS_HEAVY; logMv(w, 'e:quiqueMergulho'); return true;
    default: return false; // basic/air no chão: reação padrão (empurra/derruba)
  }
}

// ---------------- HUD de combate ----------------
/** Chamado em todo dano em zumbi (combat.damageZ): combo, Focus e vida recuperável de quem bateu. */
export function ciOnHit(w: World, by: Fighter | null | undefined, dmg: number): void {
  if (!by) return;
  if ((by.rhp ?? 0) > 0 && !by.down) { const h = Math.min(by.rhp, Math.max(1, dmg * RHP_HEAL)); by.rhp -= h; by.hp = Math.min(by.maxhp, by.hp + h); }
  if (by.slot !== 0) return;
  const s = ciOf(w);
  s.combo++; s.comboT = COMBO_T; if (s.combo > s.best) s.best = s.combo;
  (w as any).comboHud?.(s.combo);
}

/** Dano recebido: parte vira vida recuperável; o combo do líder zera. */
export function ciOnHurt(w: World, f: Fighter, dmg: number): void {
  f.rhp = Math.min(Math.max(0, f.maxhp - f.hp), (f.rhp ?? 0) + dmg * RHP_K);
  f.rhpT = RHP_HOLD;
  if (f.slot === 0) { const s = ciOf(w); if (s.combo) { s.combo = 0; s.comboT = 0; (w as any).comboHud?.(0); } }
}

/** Relógio do HUD: combo some, vida recuperável escoa. */
export function tickCI(w: World, dt: number): void {
  const s = ciOf(w);
  if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) { s.combo = 0; (w as any).comboHud?.(0); } }
  for (const f of w.fs) {
    if (!f.rhp) continue;
    if (f.down) { f.rhp = 0; continue; }
    f.rhpT = (f.rhpT ?? 0) - dt;
    if (f.rhpT <= 0) f.rhp = Math.max(0, f.rhp - f.maxhp * RHP_DRAIN * dt);
    f.rhp = Math.min(f.rhp, f.maxhp - f.hp);
  }
}

/** Zumbis no ar perto (alvo do ataque aéreo/juggle). */
export function airTarget(w: World, f: Fighter, range = 70): Zombie | null {
  let best: Zombie | null = null, bd = 1e9;
  for (const z of aliveZ(w)) {
    if (!z.air || (z.air as Air).thrown) continue;
    const d = Math.abs(z.x - f.x) + 2 * Math.abs(z.y - f.y);
    if (Math.abs(z.x - f.x) < range && Math.abs(z.y - f.y) < 18 && d < bd) { bd = d; best = z; }
  }
  return best;
}
