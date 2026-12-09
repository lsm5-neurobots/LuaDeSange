// Lutadores do squad: criação, IA (corpo a corpo, pistola, laser), golpes e dano recebido.
import { heroArt, recruitArt, charArt, anchor } from '../art/sprites';
import { ELENCO } from '../data/elenco';
import { famArteHeroi } from '../game/elencoCompat';
import type { CharId } from '../data/elenco/types';
import { withHubK } from '../art/legacy';
import { frameStore } from '../art/frameStore';
import { settings } from '../core/settings';
import { perf } from '../core/perf';
import { T_NOW, fighterJobs, fromFrame, type Warmer } from './warm';
import { WEAPONS, danoArma, danoCorpoACorpo } from '../data/weapons';
import { danoMulLutador, esquivaLutador, velLutador, vidaMaxLutador } from '../data/balance';
import { castEquipped, tickGolpes, tryGolpe, updateGolpe } from './golpes';
import { padOf, CHARGE_T, CHORD_MS } from './manual';
import type { TeamMember } from './types';
import { gradeMul } from '../data/grades';
import { MAESTRIA } from '../data/elenco/shared';
import { estrelaMul } from '../data/balance';
import {
  gingaMul, grabCand, holdAnim, kitAirAttack, kitArmor, kitBlock, kitDodge, kitDodgeTele, kitDoubleJump, kitDrive, kitEnd, kitGrab, kitHeld, kitIfr, kitInterrupt,
  kitLand, kitOf, kitTeamInput, kitTick, kst, startMove, updateKitMove,
} from './kit';
import { aiApproach, aiClose } from './ai/squadAi';
import {
  SK, LOOP, aliveZ, animFrac, clampY, rnd, setAnim, spawnFx, sprTarget, stepAnim,
  type Fighter, type World, type Zombie,
} from './world';
import { damageZ, killZ, knock, launch } from './combat';
import { FOCUS_COST, FOCUS_HIT, HS_HEAVY, HS_LIGHT, airTarget, ciOnHurt, juggleZ, manualFx } from './ci';
import { inChain, nextStrike, resetStrikes } from './strikes';
import {
  animsOf, chainAfter, chooseApproach, chooseClose, grabbable, isX, logMv, meleeHitX, moveFrameX, releaseZ, tickMoveset, updateHeld, updateReact, updateWaves, wantTaunt,
} from './moveset';

const ALIAS: Record<string, string> = {
  run: 'walk', advance: 'walk', comboB: 'combo', dash: 'combo', launcher: 'combo', jump: 'combo', air: 'combo',
  roll: 'walk', hurtB: 'hurt', hurtC: 'hurt', special: 'combo', shoot: 'guard',
  backstep: 'roll', hurtPush: 'hurt', launched: 'fall', taunt: 'victory',
};

// Stats do lutador: fórmulas puras em data/balance.ts (a mesma fonte da ficha do Hub, game/atributos.ts).
/** Multiplicador de vida/dano do membro: elenco = maestria × estrelas (substitui a nota E..S); legado = nota. */
const mulOf = (f: Fighter, k: 'vida' | 'forca'): number => (f.m.charId && f.m.stars
  ? MAESTRIA[Math.max(0, Math.min(4, (f.m.maestria ?? 0) | 0))].mul * estrelaMul(k, f.m.stars[k])
  : gradeMul(f.m.nota));
export const VMAX = (w: World, f: Fighter) => vidaMaxLutador(f.m.lv, mulOf(f, 'vida'), w.cfg.bonus.vida, f.m.attrs);
export const LMUL = (f: Fighter) => danoMulLutador(f.m.lv, mulOf(f, 'forca'), f.m.attrs);
export const ARM = (f: Fighter) => 1 - Math.min(0.6, 0.032 * (f.m.lv - 1));
export const DODGE = (w: World, f: Fighter) => esquivaLutador(f.m.lv, w.cfg.bonus.esquiva, f.m.attrs);
/** Multiplicador de velocidade de movimento (agilidade). */
export const SPD = (f: Fighter) => velLutador(f.m.attrs) * (f.m.stars ? estrelaMul('vel', f.m.stars.vel) : 1) * (f.kspd ?? 1);

/** Arte do membro: ofício antigo pelo recTipo; personagem só do elenco (Dandara/fogueteira) pelo rig próprio do pacote
 *  (src/art/sprites.ts charArt, que cai num rig substituto enquanto a fábrica não existe). */
function memberArt(m: TeamMember) {
  const rig = m.charId ? ELENCO[m.charId as CharId]?.rig : undefined;
  if (rig) return charArt(rig, m.skin ?? 'media', m.modelo ?? ''); // elenco: sempre o rig do personagem (biu = serralheiro, dandara = fogueteira...)
  if (m.recTipo) return recruitArt(m.recTipo, m.skin ?? 'media');
  return charArt(String(m.charId ?? m.id), m.skin ?? 'media');
}

export function makeFighter(w: World, m: TeamMember, slot: number): Fighter {
  const vigia = m.kind === 'rec' && m.recTipo === 'vigia';
  const fam = m.arma.familia;
  const art = vigia ? null : m.kind === 'hero' ? heroArt(m.hero!, { familia: famArteHeroi(m.modelo, fam), tier: m.arma.tier }) : memberArt(m);
  const f: Fighter = {
    m, rig: vigia ? 'vigia' : 'generic', art, fam, w: WEAPONS[fam], tier: m.arma.tier,
    x: 0, y: 178, z: 0, face: 1, hp: 1, maxhp: 1, sp: 0, state: 'idle', anim: 'idle', fi: 0, acc: 0, done: false,
    down: false, stunT: 0, dodge: null, checked: null, target: null, cd: 0, charge: 0, slot,
  };
  f.maxhp = f.hp = VMAX(w, f);
  return f;
}

/** Nome real da animação (o rig genérico não tem o kit inteiro do Vigia). */
export function fa(f: Fighter, name: string): string {
  if (f.rig === 'vigia' || f.art!.has(name)) return name;
  const a = ALIAS[name] ?? 'idle';
  return f.art!.has(a) ? a : 'idle';
}
export const setF = (f: Fighter, name: string) => setAnim(f, fa(f, name));
export function fAnim(w: World, f: Fighter) {
  return f.rig === 'vigia' ? w.A.VIGIA.ANIMS[f.anim] : f.art!.F.ANIMS[f.anim];
}

export function fighterFrame(w: World, f: Fighter): { cv: any; ax: number; G: number } {
  // quadro salvo no disco (cache persistente) que ainda não chegou: segura o anterior um instante em vez de gerar
  const ff = f as Fighter & { _fr?: { cv: any; ax: number; G: number }; _hold?: number };
  const pk = frameStore.peek(() => fighterFrame0(w, f));
  if (pk && pk !== 'wait') { ff._hold = 0; return (ff._fr = pk.v); }
  if (pk === 'wait' && ff._fr) return ff._fr;
  // faltou na memória: segura o anterior por até 4 quadros (líder) / 10 (parceiro) e pede a animação na frente da
  // fila de pré-aquecimento (warm.ts T_NOW), que gera no segundo plano dentro do teto do quadro
  const wm = (w as any).warm as Warmer | undefined;
  if (pk === null && frameStore.on && ff._fr && wm && (ff._hold ?? 0) < (f.slot ? 10 : 4)) {
    if (!ff._hold) wm.add(fromFrame(fighterJobs(w, f, [f.anim]), f.fi), true, T_NOW);
    ff._hold = (ff._hold ?? 0) + 1;
    return ff._fr;
  }
  ff._hold = 0;
  if (!perf.on) return (ff._fr = fighterFrame0(w, f));
  const t0 = performance.now(), v = fighterFrame0(w, f); perf.add(2, performance.now() - t0);
  return (ff._fr = v);
}
function fighterFrame0(w: World, f: Fighter): { cv: any; ax: number; G: number } {
  if (f.rig === 'vigia') {
    // kf = golpes do moveset só em poses-chave (sem sub-quadros de tween): menos quadros, mais estalado
    const V = w.A.VIGIA, T = w.A.TWEEN, VA = fAnim(w, f), fr = settings.q.tween && !VA?.kf ? T.quant(animFrac(f, VA)) : 0, loop = !!LOOP[f.anim];
    const P = { ...T.poseAt(V, f.anim, f.fi, fr, loop), modelo: f.m.modelo ?? '' }; // Damião: o rig do Vigia desenha o modelo equipado
    const tier = f.fam === 'bastao' ? f.tier : 'comum';
    return { cv: V.framePose!(f.m.skin ?? 'media', tier, P, 5, f.anim + f.fi + '.' + fr), ax: V.AX * SK, G: V.GROUND * SK };
  }
  // herói/recrutas: gerados no PIX do hub na escala de alta resolução; âncora em px do canvas
  const cv = withHubK(SK, () => f.art!.frame(f.anim, f.fi)), a = anchor(f.art!.F, cv);
  return { cv, ax: a.ax, G: a.gy };
}

// ---------------- dano no lutador ----------------
/** o: push (px do empurrão do golpe) e heavy (golpe pesado) escolhem a reação: dano comum, empurrado ou lançado longe. */
/** Líder preso no baú (puzzle aberto). */
export const presoNoBau = (w: World, f: Fighter): boolean => !!w.bauPz && f === w.fs[0];

/** Pose de mexer na fechadura: ajoelhado (quadro 2 do acender, sem fósforo) ou parado se o rig não tem. */
function poseBau(w: World, f: Fighter, step: () => void): void {
  const tem = f.rig === 'vigia' ? !!w.A.VIGIA.ANIMS.acender : !!f.art?.has('acender');
  if (f.state === 'hurt') { step(); if (!f.done) return; }
  f.state = 'bau';
  if (tem) { if (f.anim !== 'acender') setAnim(f, 'acender'); f.fi = 2; f.hold = true; f.done = false; }
  else { setF(f, 'idle'); step(); }
}

export function hurtF(w: World, f: Fighter, dmg: number, o?: { push?: number; heavy?: boolean; proj?: boolean }): void {
  if (f.down || w.phase === 'victory' || w.phase === 'failed') return;
  if (f.state === 'kd' || f.state === 'getup') return; // caído/levantando: invencível (como num beat 'em up)
  if ((f.dodge?.ifr ?? 0) > 0) return; // esquiva do jogador: uns instantes sem levar o golpe
  if (f.jmp && f.jz > 30 && !o?.heavy) return; // pulou por cima do golpe
  if (kitIfr(f, !!o?.proj)) { logMv(w, 'e:ifr'); return; } // kit: janela invencível do golpe (Aú, rasteira, especiais, assist)
  dmg *= ARM(f) * (1 - kitBlock(f));
  if (w.cfg.pet?.tipo === 'jabuti') dmg *= 0.9;
  f.hp -= dmg;
  ciOnHurt(w, f, dmg); // vida recuperável + zera o combo
  w.fx('hurt', '-' + Math.round(dmg), f.x, f.y - 80);
  if (f.hp > 0 && kitArmor(f)) { w.shake = Math.max(w.shake, 0.05); return; } // armadura: leva sem reagir
  if (f.mv || f.kgrab) kitInterrupt(f);
  if (f.hp <= 0) {
    f.jmp = null; f.jz = 0; f.z = 0;
    f.hp = 0; f.down = true; f.state = 'down'; setF(f, 'hurt'); f.fi = Math.max(0, fAnim(w, f)!.n - 1); f.hold = true; f.downT = 0;
    w.log(`${f.m.nome} caiu!`);
    return;
  }
  if (settings.q.gore) w.A.GORE.hit(f.x, f.y, f.y - 62, -f.face, 0.5, ['#e0604e', '#a82a2a', '#5c1420'], false);
  if (f.held) { releaseZ(f.held); f.held = null; }
  f.mfx = undefined; f.mcrit = false;
  if (presoNoBau(w, f)) { // mexendo na fechadura: pisca e treme, mas não cai nem sai do lugar (o puzzle continua)
    f.state = 'hurt'; f.hold = false; f.anim = ''; setF(f, 'hurt'); f.jmp = null; f.dodge = null;
    w.shake = Math.max(w.shake, 0.08);
    return;
  }
  if (f.jmp) { f.jmp.hurt = true; f.jmp.dive = false; f.hold = false; f.anim = ''; setF(f, 'hurt'); f.state = 'jump'; w.shake = Math.max(w.shake, 0.08); return; } // apanhou no ar: cai
  const big = !!o && (Math.abs(o.push ?? 0) >= 20 || !!o.heavy) || dmg > f.maxhp * 0.22;
  if (f.state !== 'stun') {
    f.state = 'hurt'; f.hold = false; f.dodge = null; f.chainAir = false; f.anim = '';
    const has = (a: string) => fa(f, a) === a;
    if (big && rnd() < 0.35 && has('launched')) { f.state = 'kd'; setF(f, 'launched'); w.shake = Math.max(w.shake, 0.16); logMv(w, 'r:lancado'); }
    else if (o?.push && Math.abs(o.push) >= 14 && has('hurtPush')) { setF(f, 'hurtPush'); logMv(w, 'r:empurrado'); }
    else { const r = ['hurt', 'hurtB', 'hurtC'][Math.floor(rnd() * 3)]; setF(f, r); logMv(w, 'r:' + r); }
    f.x -= f.face * 4;
  }
  w.shake = Math.max(w.shake, 0.08);
}

export function stunF(w: World, f: Fighter, t: number, tag: string): void {
  if (presoNoBau(w, f)) return;
  if (f.down || f.state === 'kd' || f.state === 'getup' || f.jmp) return;
  if ((f.dodge?.ifr ?? 0) > 0 || kitIfr(f)) return;
  if (f.held) { releaseZ(f.held); f.held = null; }
  kitInterrupt(f);
  f.state = 'stun'; f.stunT = t;
  w.fx('tag', tag, f.x, f.y - 90);
}

// ---------------- golpes ----------------
interface Hit { m: number; heavy?: boolean; reach?: number; launch?: boolean; air?: boolean; knock?: boolean }

/** Dano corpo a corpo base do lutador (multiplicador 1). */
export const meleeBase = (w: World, f: Fighter) => danoCorpoACorpo(f.fam, f.tier as any, f.m.arma.nv) * LMUL(f) * w.cfg.bonus.dano;

export function meleeHit(w: World, f: Fighter, h: Hit | number): void {
  if (typeof h === 'number') h = { m: h === 3 ? 2 : 1, heavy: h === 3 };
  const n = h.heavy ? 3 : 1;
  const base = meleeBase(w, f) * h.m;
  const reach = h.reach || (h.heavy ? 44 : 40);
  let any = false;
  aliveZ(w).forEach((z) => {
    if (z.down || z.state === 'boom') return;
    const dz = Math.abs((z.z || 0) - (f.z || 0));
    if (dz > (h.air ? 44 : 24)) return;
    const dx = (z.x - f.x) * f.face, dy = Math.abs(z.y - f.y), zw = z.K.w;
    if (dx > -6 - zw / 2 && dx < reach + zw / 2 && dy < (z.boss ? 20 : 14)) {
      any = true;
      const wasAir = !!z.air;
      const lunar = w.mode === 'lua' && f.tier === 'lunar' ? 1.25 : 1;
      damageZ(w, z, base * (z.state === 'miss' ? 2 : 1) * lunar, n, f);
      if (!z.dead && manualFx(w, f, z, f.face, wasAir, base)) return; // golpe do jogador (lançador, mandar longe, mergulho...)
      if (!z.boss && !z.dead) {
        if (wasAir && z.air) juggleZ(w, z, f.face, h.heavy ? 'heavy' : 'light'); // no ar: juggle (gravidade baixa, até 6 golpes)
        else if (h.launch) launch(z, f.face, 200);
        else if (h.knock && !z.air && !z.down) knock(w, z, f.face);
        else z.x += f.face * (h.heavy ? (f.tier === 'raro' || f.tier === 'lunar' ? 24 : 10) : 0);
      }
    }
  });
  if (any) {
    f.sp = Math.min(100, f.sp + FOCUS_HIT);
    w.hitstop = Math.max(w.hitstop, h.heavy ? HS_HEAVY : HS_LIGHT);
    w.shake = Math.max(w.shake, h.heavy ? 0.12 : 0.04);
    if (h.launch) f.juggle = 1;
    f.airHit = true;
  }
}

function shoot(w: World, f: Fighter, spread = 0, mult = 1): void {
  const dmg = danoArma(f.fam, f.tier as any, f.m.arma.nv) * LMUL(f) * w.cfg.bonus.dano * mult;
  const hy = f.y - 52;
  w.proj.push({ kind: 'bullet', t: 0, d: 1, x0: f.x + f.face * 22, y0: hy, x1: 0, y1: 0, x: f.x + f.face * 22, y: hy + spread, ly: f.y + spread * 0.4, vx: f.face * 430, dmg, range: f.w.alcance * 1.6, from: f });
  spawnFx(w, 'muzzle', f.x + f.face * 22, hy, f.face, undefined, 28, true);
  for (let i = 0; i < 2; i++) w.sparks.push({ x: f.x + f.face * 24, y: hy, vx: f.face * (40 + rnd() * 80), vy: (rnd() - 0.5) * 60, t: 0.2, c: i % 2 ? '#ffd23f' : '#fff4c0' });
  w.shake = Math.max(w.shake, 0.03);
}

function fireBeam(w: World, f: Fighter, mult = 1, wide = false): void {
  const dmg = danoArma(f.fam, f.tier as any, f.m.arma.nv) * LMUL(f) * w.cfg.bonus.dano * mult;
  const len = f.w.alcance * (wide ? 1.6 : 1.15), x0 = f.x + f.face * 22, x1 = x0 + f.face * len, tol = wide ? 30 : 14;
  let n = 0;
  aliveZ(w).forEach((z) => {
    if (z.state === 'boom') return;
    if ((z.x - x0) * f.face >= -z.K.w / 2 && (z.x - x0) * f.face <= len && Math.abs(z.y - f.y) < tol) { n++; damageZ(w, z, dmg, 3, f); spawnFx(w, 'laserHit', z.x, f.y - 50, f.face, { cor: f.tier === 'lunar' ? '#ff4a5a' : '#7af0ff' }, 24, true); }
  });
  w.beams.push({ x0, x1, y: f.y - 50, t: 0, d: 0.22, wide, c: f.tier === 'lunar' ? '#ff4a5a' : '#7af0ff' });
  w.shake = Math.max(w.shake, wide ? 0.25 : 0.1);
  w.hitstop = 0.04;
  if (n) f.sp = Math.min(100, f.sp + 4 * n);
}

/** Chamado a cada quadro novo da animação do lutador. */
export function fighterFrameEvent(w: World, f: Fighter, fi: number): void {
  const A = fAnim(w, f);
  if (!A || f.state !== 'combo' && f.state !== 'special') return;
  if (f.state === 'combo') {
    if (A.hitsx && A.hitsx[fi]) { if (isX(A.hitsx[fi])) meleeHitX(w, f, A.hitsx[fi], meleeBase(w, f)); else meleeHit(w, f, A.hitsx[fi]); }
    else if (A.hits && A.hits[fi]) meleeHit(w, f, A.hits[fi]);
    if (A.grab != null || A.release != null) moveFrameX(w, f, A, fi, meleeBase(w, f)); // agarrão/arremesso
    if (A.fireAt?.includes(fi)) { if (f.w.tipo === 'beam') fireBeam(w, f, A.fireMul ?? 1, !!A.fireWide); else shoot(w, f, 0, A.fireMul ?? 1); } // chute e tiro
  }
  if (f.state === 'special' && fi === Math.min(2, A.n - 1)) special(w, f);
}

function special(w: World, f: Fighter): void {
  f.sp = 0;
  if (f.m.recTipo === 'enfermeira') { // "Curativo de Plantão": cura o squad
    for (const o of w.fs) if (!o.down) { o.hp = Math.min(o.maxhp, o.hp + o.maxhp * 0.3); spawnFx(w, 'heal', o.x, o.y, 1, undefined, 16, true); }
    w.fx('bubble', 'CURATIVO!', f.x + f.face * 30, f.y - 92);
    w.log(`${f.m.nome}: curou o squad`);
    return;
  }
  if (f.fam === 'pistola') {
    for (let i = 0; i < 5; i++) setTimeout(() => !f.down && shoot(w, f, (i - 2) * 6, 0.9), i * 70);
    w.fx('bubble', 'RAJADA!', f.x + f.face * 30, f.y - 92);
    w.log(`${f.m.nome}: rajada!`);
    return;
  }
  if (f.fam === 'laser') {
    fireBeam(w, f, 2.2, true);
    w.fx('bubble', 'SOBRECARGA!', f.x + f.face * 30, f.y - 92);
    w.log(`${f.m.nome}: laser em sobrecarga!`);
    return;
  }
  // bastão: apito que atordoa
  w.rings.push({ x: f.x + f.face * 12, y: f.y - 70, t: 0 });
  w.fx('bubble', 'PRIIII!', f.x + f.face * 30, f.y - 92);
  let n = 0;
  aliveZ(w).forEach((z) => {
    if (!z.down && z.state !== 'boom' && Math.hypot(z.x - f.x, (z.y - f.y) * 2) < 100) {
      n++;
      if (z.boss) { damageZ(w, z, 6, 1, f); return; }
      z.stun = 1.8 + (w.mode === 'lua' && f.tier === 'lunar' ? 1 : 0);
      z.hp -= 4;
      if (z.hp <= 0) killZ(w, z, f);
      else { if (z.state !== 'hurt') z.prev = z.state; z.state = 'hurt'; setAnim(z, 'hurt'); }
    }
  });
  w.log(`Apito! ${n} atordoado(s)`);
}

function threat(w: World, f: Fighter) {
  for (const t of w.warns) {
    if (t.kind === 'circle' && Math.hypot(f.x - t.x!, (f.y - t.y) * 2) < t.r! + 8) return t;
    if (t.kind === 'lane' && Math.abs(f.y - t.y) < 16 && (f.x - t.x0!) * (f.x - t.x1!) <= 0) return t;
  }
  return null;
}

const clampX = (w: World, x: number) => Math.max(w.cam + 20, Math.min(w.cam + w.W - 20, x));

/**
 * Flanco do Blindado (IA-29): de frente o escudo bloqueia. Se há outro lutador corpo a corpo, o de menor slot
 * segura a frente e os outros contornam pela profundidade até as costas; sozinho, o lutador contorna.
 * Retorna true se está contornando (o chamador só anima).
 */
export function flankShield(w: World, f: Fighter, T: Zombie, dt: number): boolean {
  const front = (o: Fighter) => Math.sign(o.x - T.x) === T.face || Math.abs(o.x - T.x) < 3;
  if (!front(f)) return false;
  const melee = w.fs.filter((o) => !o.down && o.w.tipo === 'melee');
  const holder = melee.filter((o) => o.target === T && front(o)).sort((a, b) => a.slot - b.slot)[0];
  if (melee.length > 1 && holder === f) return false; // segura a frente (gasta o escudo)
  const back = T.x - T.face * (24 + T.K.w / 2), near = Math.abs(f.x - T.x) < 44;
  const lane = clampY(T.y + (f.y <= T.y ? -26 : 26));
  const ty = near ? lane : T.y;
  f.x = clampX(w, f.x + Math.sign(back - f.x) * Math.min(Math.abs(back - f.x), (near ? 40 : 52) * SPD(f) * dt));
  f.y = clampY(f.y + Math.sign(ty - f.y) * Math.min(Math.abs(ty - f.y), 44 * SPD(f) * dt));
  if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1;
  setF(f, 'advance');
  if (f.slot === 0) w.setIA(`${f.m.nome} · contornando o escudo`);
  return true;
}

// ---------------- modo manual (só o líder) ----------------
// Controles estilo Marvel Cosmic Invasion (mapa completo em manual.ts). O hit continua no quadro da animação;
// f.mfx diz ao meleeHit que golpe do jogador é (ci.manualFx: mandar longe, lançador, mergulho...).
/** Passo do líder no manual (px/s no chão da expedição), antes da agilidade. */
const MANUAL_X = 88, MANUAL_Y = 50, RUN_K = 1.9;
/** Pulo do jogador: velocidade de subida e gravidade (≈ 58 un. de altura ≈ 1 corpo, 0,8 s no ar). */
export const JUMP_V = 290, JUMP_G = 720;
/** Ataques aéreos por pulo. */
const AIR_ATKS = 3;
/** Combo básico: 3 golpes + finalizador (o 4º manda longe). Janela pra emendar o próximo J. */
const BASIC_ANIMS = ['atkH', 'atkK', 'atkS'];
const FIN_ANIMS = ['atkV', 'atkFin', 'comboB', 'combo'];
const CHARGE_ANIMS = ['chargeRel', 'atkV', 'atkFin', 'comboB', 'combo'];
const LUNGE_ANIMS = ['atkS', 'dash', 'combo'];
const CHAIN_GAP = 0.5;

const ownsAnim = (w: World, f: Fighter, name: string) => !!animsOf(w, f)[name];

function pickAnim(w: World, f: Fighter, names: string[]): string | null {
  for (const n of names) if (ownsAnim(w, f, n)) return n;
  return ownsAnim(w, f, 'combo') ? 'combo' : null;
}

/** O quadro do hit (o último, se o golpe acerta mais de uma vez) já passou. Sem hit, só a folga final. */
function pastHits(A: { n: number; hits?: Record<number, unknown>; hitsx?: Record<number, unknown> } | undefined, fi: number): boolean {
  if (!A) return true;
  let last = -1;
  const mark = (o?: Record<number, unknown>) => { if (!o) return; for (const k in o) { const n = +k; if (n > last) last = n; } };
  mark(A.hits); mark(A.hitsx);
  if (last < 0) return fi >= Math.max(0, A.n - 2);
  return fi > last;
}
function firstHit(A: { hits?: Record<number, unknown>; hitsx?: Record<number, unknown> } | undefined): number {
  let lo = 99;
  for (const o of [A?.hits, A?.hitsx]) if (o) for (const k in o) lo = Math.min(lo, +k);
  return lo === 99 ? 0 : lo;
}

function manualWants(w: World): boolean {
  const pad = padOf(w);
  if (!pad) return false;
  const ax = pad.axes();
  return ax.x !== 0 || ax.y !== 0 || pad.pressed();
}

/** Começa um golpe do jogador. mfx = efeito do golpe (ci.manualFx); fi0 = quadro inicial (pula a antecipação). */
function startStrike(w: World, f: Fighter, names: string[], mfx = 'basic', fi0 = 0): boolean {
  const an = pickAnim(w, f, names);
  if (!an) return false;
  f.hold = false;
  f.dodge = null;
  f.target = null;
  f.juggle = 0;
  resetStrikes(f);
  f.state = 'combo';
  f.anim = '';
  setF(f, an);
  if (fi0) f.fi = Math.min(fi0, (fAnim(w, f)?.n ?? 1) - 1);
  f.chainAir = false;
  f.mfx = mfx; f.mcrit = mfx === 'charge' || mfx === 'fin'; f.mT0 = w.clock;
  logMv(w, 'm:' + mfx);
  if (f.slot === 0) w.setIA(`${f.m.nome} · ${fAnim(w, f)?.nome ?? an}`);
  return true;
}

/** Rolamento na direção da cara, ou pra trás se a borda da arena está colada. Sem arte de esquiva, vira investida. */
function startDodge(w: World, f: Fighter): void {
  const roll = ownsAnim(w, f, 'roll'), backA = ownsAnim(w, f, 'backstep');
  if (!roll && !backA) { startStrike(w, f, LUNGE_ANIMS, 'basic'); return; }
  const room = f.face > 0 ? w.cam + w.W - 28 - f.x : f.x - (w.cam + 28);
  const back = room < 26;
  const dir = (back ? -f.face : f.face) as 1 | -1;
  const an = back ? (backA ? 'backstep' : 'roll') : (roll ? 'roll' : 'backstep');
  f.hold = false;
  f.target = null;
  f.dodge = { dx: dir * 58, t: 0.42, an, ifr: 0.22 };
  f.state = 'guard';
  if (f.slot === 0) w.setIA(`${f.m.nome} · esquiva`);
}

/** Zumbi tonto/apanhando colado na direção: dá pra agarrar. */
function grabCandidate(w: World, f: Fighter, dirX: number): Zombie | null {
  if (!dirX || !ownsAnim(w, f, 'grab')) return null;
  for (const z of aliveZ(w)) {
    if (!grabbable(z)) continue;
    const dazed = z.state === 'hurt' || z.stun > 0 || z.state === 'dazed' || z.state === 'miss';
    if (!dazed) continue;
    if (Math.sign(z.x - f.x) === dirX && Math.abs(z.x - f.x) < 16 + z.K.w / 2 && Math.abs(z.y - f.y) < 9) return z;
  }
  return null;
}

function startJump(w: World, f: Fighter, run: number): void {
  f.jmp = { vz: JUMP_V, vx: run ? run * MANUAL_X * RUN_K * SPD(f) * 0.9 : 0, atk: 0, t: 0, dive: false, hurt: false, run: !!run };
  f.jz = 0; f.hold = false; f.dodge = null; f.target = null; f.mfx = undefined;
  f.state = 'jump'; f.anim = '';
  spawnFx(w, 'dust', f.x, f.y, f.face);
  logMv(w, 'm:jump');
  w.setIA(`${f.m.nome} · pulo`);
}

/** Pose do pulo: arte nova (jumpUp/jumpDown) se existir; senão quadros do chute voador seguros. */
function jumpPose(w: World, f: Fighter, dt: number): void {
  const up = f.jmp.vz > 0;
  const down = ownsAnim(w, f, 'jumpDown') ? 'jumpDown' : 'jumpFall';
  if (ownsAnim(w, f, 'jumpUp') && ownsAnim(w, f, down)) {
    const an = up ? 'jumpUp' : down;
    f.hold = false;
    if (f.anim !== an) setAnim(f, an);
    stepAnim(f, fAnim(w, f), dt);
    return;
  }
  const an = ownsAnim(w, f, 'jumpKick') ? 'jumpKick' : ownsAnim(w, f, 'jump') ? 'jump' : 'idle';
  if (f.anim !== an) setAnim(f, an);
  f.fi = Math.min(up ? 2 : 3, (fAnim(w, f)?.n ?? 1) - 1); f.acc = 0; f.hold = true;
}

/** Ataque no ar: juggle (airCombo) se tem zumbi no ar perto; senão airAtk (arte nova) ou chute voador. */
function startAirAttack(w: World, f: Fighter, dive: boolean): void {
  const J = f.jmp;
  f.hold = false;
  if (dive) {
    const an = ownsAnim(w, f, 'dive') ? 'dive' : 'jumpKick';
    f.state = 'combo'; f.anim = ''; setF(f, an);
    const A = fAnim(w, f);
    f.fi = Math.max(0, firstHit(A) - 1); f.acc = 0; f.hold = true; // segura a pose de cima até cravar
    J.dive = true; J.vz = Math.min(J.vz, -360); J.vx = f.face * 70;
    f.mfx = 'dive'; f.mcrit = true; f.mT0 = w.clock;
    logMv(w, 'm:dive'); w.setIA(`${f.m.nome} · mergulho`);
    return;
  }
  const T = airTarget(w, f, 80);
  let an: string, fi0 = 0;
  if (T && ownsAnim(w, f, 'airCombo')) { an = 'airCombo'; fi0 = 2; }
  else if (ownsAnim(w, f, 'airAtk')) an = 'airAtk';
  else if (ownsAnim(w, f, 'jumpKick')) { an = 'jumpKick'; fi0 = 3; }
  else an = 'combo';
  if (T) { // persegue o zumbi no ar (juggle): vira pra ele e sobe até a altura dele
    if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1;
    J.vx = Math.sign(T.x - f.face * 16 - f.x) * Math.min(120, Math.abs(T.x - f.face * 16 - f.x) * 4);
    if (T.z > f.jz + 6) J.vz = Math.max(J.vz, Math.min(260, 120 + (T.z - f.jz) * 3));
    else J.vz = Math.max(J.vz, 60);
  }
  f.state = 'combo'; f.anim = ''; setF(f, an);
  if (fi0) f.fi = Math.min(fi0, (fAnim(w, f)?.n ?? 1) - 1);
  f.acc = 0; J.atk++;
  f.mfx = 'air'; f.mcrit = false; f.mT0 = w.clock;
  logMv(w, 'm:air:' + an);
  w.setIA(`${f.m.nome} · ${T ? 'juggle' : 'ataque aéreo'}`);
}

/** Pulo do líder: física própria (z sobe/desce, sombra no chão), controle no ar, ataques aéreos e mergulho. */
function updateJump(w: World, f: Fighter, dt: number): void {
  const J = f.jmp, pad = padOf(w);
  J.t += dt;
  // J logo depois do K (até 0,1 s, ainda no chão): vira lançador
  if (pad && !J.hurt && J.t < 0.1 && !J.atk && pad.recent('k', CHORD_MS + 20) && pad.take('j')) {
    f.jmp = null; f.jz = 0; f.z = 0;
    if (kitOf(f)) startMove(w, f, kitOf(f)!.launch);
    else startStrike(w, f, ['launcher', ...FIN_ANIMS], 'launch');
    return;
  }
  const busy = f.state === 'combo';
  if (f.airHit) { f.airHit = false; if (!J.dive) J.vz = Math.max(J.vz, 40); } // acertou no ar: fica pairando
  const g = (J.dive ? JUMP_G * 1.4 : busy ? JUMP_G * 0.5 : JUMP_G) * (J.dive ? 1 : gingaMul(f));
  f.jz += J.vz * dt; J.vz -= g * dt;
  // controle no ar
  const ax = pad && !J.hurt ? pad.axes() : { x: 0, y: 0 };
  if (J.hurt) f.x = clampX(w, f.x - f.face * 40 * dt);
  else if (J.dive) f.x = clampX(w, f.x + J.vx * dt);
  else {
    const vx = J.run ? J.vx + ax.x * 30 : ax.x * MANUAL_X * SPD(f);
    f.x = clampX(w, f.x + (busy && J.vx && !J.run ? J.vx : vx) * dt);
    f.y = clampY(f.y + ax.y * MANUAL_Y * 0.5 * SPD(f) * dt);
    if (ax.x && !busy) f.face = ax.x > 0 ? 1 : -1;
  }
  // entradas no ar
  if (pad && !J.hurt && !J.dive && f.slot === 0 && kitOf(f)) { // kit: cadeia aérea, mergulho, agarrão no ar, pulo duplo
    const r = f.mv;
    const free = !r || (r.fired.every(Boolean) && (r.def.chain ? r.t * 1000 >= r.def.chain.win[0] : r.t >= r.aEnd));
    if (free && (!r || r.slot === 'air' || r.slot === 'doubleJump') && pad.take('j')) { if (r) kitEnd(w, f); kitAirAttack(w, f, ax); }
    if (pad.take('k')) kitDoubleJump(w, f);
    pad.take('l');
  } else if (pad && !J.hurt && !J.dive) {
    if (!busy && J.atk < AIR_ATKS && pad.take('j')) startAirAttack(w, f, ax.y > 0);
    else if (busy && f.mfx === 'air' && pastHits(fAnim(w, f), f.fi) && ax.y > 0 && pad.take('j')) startAirAttack(w, f, true);
    pad.take('k'); pad.take('l');
  }
  if (f.mv) updateKitMove(w, f, dt);
  else if (f.state === 'combo') {
    if (!f.hold) stepAnim(f, fAnim(w, f), dt, (e, fi) => fighterFrameEvent(w, e, fi));
    if (f.done && !J.dive) { f.state = 'jump'; f.anim = ''; f.mfx = undefined; }
  } else if (J.hurt) { if (f.anim !== fa(f, 'hurt')) setF(f, 'hurt'); f.hold = false; stepAnim(f, fAnim(w, f), dt); }
  else jumpPose(w, f, dt);
  f.z = f.jz;
  if (f.jz <= 0 && J.vz < 0) { // aterrissou
    f.jz = 0; f.z = 0; f.jmp = null;
    spawnFx(w, 'dust', f.x - 5, f.y, -1); spawnFx(w, 'dust', f.x + 5, f.y, 1);
    if (J.dive && f.mv) { kitLand(w, f); return; } // kit: o mergulho crava (recuperação segue no golpe)
    if (f.mv) kitEnd(w, f); // golpe aéreo que não terminou: some na aterrissagem
    if (J.dive && f.state === 'combo') { // crava: o golpe do mergulho sai no chão
      const A = fAnim(w, f), hf = firstHit(A);
      f.hold = false; f.fi = hf; f.acc = 0;
      fighterFrameEvent(w, f, hf);
      w.shake = Math.max(w.shake, 0.18);
      return; // o resto da anim (recuperação) segue no ramo de combo
    }
    f.hold = false; f.done = false; f.mfx = undefined;
    if (!J.hurt && ownsAnim(w, f, 'land')) { f.state = 'combo'; f.anim = ''; setF(f, 'land'); } // aterrissagem (agacha e levanta; cancelável)
    else { f.state = 'guard'; setF(f, 'guard'); }
  }
}

/** Zumbi agarrado pelo jogador: segura até J/K (arremesso) ou 1,4 s. */
function manualGrab(w: World, f: Fighter, dt: number): boolean {
  const pad = padOf(w);
  f.hold = true;
  f.grabT = (f.grabT ?? 0) + dt;
  const ax = pad?.axes() ?? { x: 0, y: 0 };
  const go = !!pad && (pad.take('j') || pad.take('k')) || f.grabT > 1.4;
  if (!go) return true;
  f.grabT = 0;
  if (ax.x) f.face = ax.x > 0 ? 1 : -1;
  else {
    const z = f.held as Zombie;
    const side = (s: number) => aliveZ(w).filter((o) => o !== z && !o.down && Math.sign(o.x - f.x) === s && Math.abs(o.x - f.x) < 200).length;
    const l = side(-1), r = side(1);
    if (l !== r) f.face = (r > l ? 1 : -1) as 1 | -1;
  }
  f.hold = false; f.anim = '';
  if (!ownsAnim(w, f, 'throw')) { releaseZ(f.held); f.held = null; f.state = 'guard'; setF(f, 'guard'); return true; }
  setF(f, 'throw');
  f.mfx = 'throw'; f.mcrit = true;
  logMv(w, 'm:throw');
  w.setIA(`${f.m.nome} · arremesso`);
  return true;
}

/** Golpe especial do líder: gasta Focus (além da recarga do catálogo). */
function castFocus(w: World, f: Fighter, i: number): boolean {
  if (f.sp < FOCUS_COST) { w.fx('tag', 'SEM FOCUS', f.x, f.y - 90); return false; }
  if (!castEquipped(w, f, i)) return false;
  f.sp -= FOCUS_COST;
  return true;
}

/**
 * Dirige o líder. Devolve true se este quadro ficou com o jogador.
 * J no alcance interage; fora disso é ataque. O hit continua no quadro da animação.
 */
function driveManual(w: World, f: Fighter, dt: number, step: () => void): boolean {
  const pad = padOf(w);
  if (!pad) return false;
  const phase = w.phase;
  if (phase !== 'fight' && phase !== 'walk') {
    pad.flush();
    return false;
  }
  // golpe do jogador acabou: guarda a hora pra emendar o próximo do combo básico
  const mc = (f.mc ??= { i: 0, end: 0 });
  if (f.mfx) { if (f.mfx === 'basic') mc.end = w.clock; f.mfx = undefined; f.mcrit = false; }
  const verb = w.manualJ?.(f, false) ?? null;
  if (verb && pad.take('j')) { w.manualJ?.(f, true); pad.flush(); return true; }
  if (kitOf(f) && kitDrive(w, f, pad)) return true; // kit do elenco: J/L/carga/acordes/especiais pelos dados
  if (pad.take('l')) { startDodge(w, f); pad.flush(); return true; }
  const ax = pad.axes(), run = pad.run();
  if (pad.takeCharge()) { // segurou J e soltou: golpe carregado (manda longe)
    mc.i = 0;
    if (startStrike(w, f, CHARGE_ANIMS, 'charge')) { w.fx('tag', 'CARREGADO!', f.x, f.y - 92); return true; }
  }
  if (pad.take('j')) {
    if (pad.recent('k', CHORD_MS) || (pad.held('k') && pad.recent('k', CHORD_MS * 2))) { // J+K juntos: lançador
      pad.take('k'); mc.i = 0;
      if (startStrike(w, f, ['launcher', ...FIN_ANIMS], 'launch')) return true;
    }
    if (run && ownsAnim(w, f, 'dash')) { mc.i = 0; startStrike(w, f, ['dash'], 'sprint'); return true; } // investida correndo
    if (grabCandidate(w, f, ax.x)) { mc.i = 0; startStrike(w, f, ['grab'], 'grab'); return true; }
    if (w.clock - mc.end > CHAIN_GAP) mc.i = 0;
    const basics = BASIC_ANIMS.filter((n) => ownsAnim(w, f, n));
    const fin = mc.i >= 3;
    const ok = fin ? startStrike(w, f, FIN_ANIMS, 'fin') : startStrike(w, f, basics.length ? [basics[mc.i % basics.length]] : ['combo'], 'basic');
    mc.i = fin ? 0 : mc.i + 1;
    if (ok) return true;
  }
  if (pad.take('k')) { startJump(w, f, run); return true; }
  if (pad.take('u') && castFocus(w, f, 0)) { pad.flush(); return true; }
  if (pad.take('i') && castFocus(w, f, 1)) { pad.flush(); return true; }
  if (pad.take('o') && castFocus(w, f, 2)) { pad.flush(); return true; }
  const moving = ax.x !== 0 || ax.y !== 0;
  const charging = pad.chargeT() >= CHARGE_T;
  if (charging) { // carregando: faíscas em volta e passo lento
    if (rnd() < 0.7) w.sparks.push({ x: f.x + (rnd() - 0.5) * 22, y: f.y - 20 - rnd() * 40, vx: (rnd() - 0.5) * 30, vy: -30 - rnd() * 40, t: 0.25, c: rnd() < 0.5 ? '#ffd23f' : '#fff4c0' });
    if (!f.chgTag) { f.chgTag = true; w.fx('tag', 'CARREGANDO', f.x, f.y - 92); }
  } else f.chgTag = false;
  if (moving) {
    const len = Math.hypot(ax.x, ax.y) || 1, k = charging ? 0.5 : run ? RUN_K : 1;
    f.x = clampX(w, f.x + (ax.x / len) * MANUAL_X * k * SPD(f) * dt);
    f.y = clampY(f.y + (ax.y / len) * MANUAL_Y * SPD(f) * dt);
    if (ax.x) f.face = ax.x > 0 ? 1 : -1;
    setF(f, run && !charging ? 'run' : 'walk');
    if (run) { f.dustT = (f.dustT ?? 0) - dt; if (f.dustT <= 0) { f.dustT = 0.16; spawnFx(w, 'dust', f.x - f.face * 6, f.y, -f.face as 1 | -1); } }
    // andar contra um zumbi tonto: agarra
    const gz = kitOf(f) ? grabCand(w, f, ax.x) : grabCandidate(w, f, ax.x);
    if (gz) { f.grabPush = (f.grabPush ?? 0) + dt; if (f.grabPush > 0.12) { f.grabPush = 0; if (kitOf(f)) kitGrab(w, f, gz); else startStrike(w, f, ['grab'], 'grab'); return true; } }
    else f.grabPush = 0;
  } else if (charging && kitOf(f)) setAnim(f, holdAnim(w, f, kitOf(f)!.charge));
  else setF(f, charging && ownsAnim(w, f, 'chargeHold') ? 'chargeHold' : phase === 'fight' ? 'guard' : 'idle');
  f.state = 'guard';
  if (phase === 'walk' && !moving) w.setIA(verb ? `J ${verb}` : 'ande com WASD ou setas');
  step();
  return true;
}

// ---------------- IA do lutador ----------------
export function updateFighter(w: World, f: Fighter, dt: number): void {
  const A = () => fAnim(w, f);
  const step = (cb?: boolean) => stepAnim(f, A(), dt, cb ? (e, fi) => fighterFrameEvent(w, e, fi) : undefined);
  f.cd = Math.max(0, f.cd - dt);
  // lentidão (lodo do Barqueiro): só deslocamento fica mais lento; golpes e recargas seguem normais
  if (f.slowT > 0) { f.slowT -= dt; if (f.state !== 'combo') dt *= 1 - (f.slowK ?? 0.25); }
  tickGolpes(w, f, dt);
  tickMoveset(w, f, dt, A()); // recargas do moveset + altura do pulo (trilha z)
  const KIT = kitOf(f);
  if (KIT) kitTick(w, f, dt);
  if (f.slot === 0 && w.cfg.manual) { kitTeamInput(w, dt); if (w.fs[0] !== f) return; } // H: assist (toque) / troca (segurar)
  if (!f.kgrab) updateHeld(w, f, A()); // zumbi agarrado acompanha a mão (o kit segura sozinho)

  if (f.down) { if (f.art?.has('fall') || f.rig === 'vigia' && w.A.VIGIA.ANIMS.fall) { if (f.anim !== 'fall') { f.hold = false; setAnim(f, 'fall'); } step(); f.downAnim = true; } return; }
  if (w.phase === 'victory') { setF(f, f.rig === 'vigia' ? (w.A.VIGIA.ANIMS.victory ? 'victory' : 'idle') : f.art!.has('victory') ? 'victory' : 'idle'); step(); return; }
  if (presoNoBau(w, f)) { // líder preso no baú: ignora a entrada (as teclas vão pro puzzle) e fica na fechadura
    kitInterrupt(f);
    padOf(w)?.flush(); f.jmp = null; f.jz = 0; f.z = 0; f.dodge = null;
    const sp = w.bauPz!.sp, t = sprTarget(sp); f.x = t.x; f.y = t.y; f.face = sp.x >= t.x ? 1 : -1;
    poseBau(w, f, () => step());
    return;
  }
  if (f.hold && f.anim === 'acender' && f.state === 'bau') { f.hold = false; f.state = 'idle'; setF(f, 'idle'); }
  if (f.jmp) { updateJump(w, f, dt); return; } // pulo do jogador (física própria, ataques aéreos, mergulho)
  if (updateReact(w, f, dt, () => step(), setF, A)) return; // lançado longe → levantar (invencível)
  if (f.state === 'taunt') { step(); if (f.done) { f.state = 'guard'; setF(f, 'guard'); } return; } // provocação
  if (f.state === 'stun') {
    f.stunT -= dt; f.hold = true; setF(f, 'hurt'); f.fi = Math.min(1, A()!.n - 1);
    if (f.stunT <= 0) { f.hold = false; f.state = 'guard'; setF(f, 'guard'); }
    return;
  }
  if (f.dodge) {
    const d = f.dodge;
    const mx = d.dx ? Math.sign(d.dx) * Math.min(Math.abs(d.dx), 140 * dt) : 0, my = d.dy ? Math.sign(d.dy) * Math.min(Math.abs(d.dy), 150 * dt) : 0;
    f.x = clampX(w, f.x + mx); f.y = clampY(f.y + my);
    if (d.dx) d.dx -= mx;
    if (d.dy) d.dy -= my;
    d.t -= dt;
    if (d.ifr) d.ifr = Math.max(0, d.ifr - dt);
    // manual: depois da invencibilidade, soltar o direcional ou outro golpe corta a folga do rolamento
    const cut = w.cfg.manual && f.slot === 0 && (d.ifr ?? 0) <= 0 && manualWants(w);
    // kit: J logo depois do L (acorde) vira o Unique, cancelando a esquiva
    if (KIT && w.cfg.manual && f.slot === 0) {
      const pad = padOf(w);
      if (pad && pad.recent('l', CHORD_MS) && pad.take('j')) { f.dodge = null; if (!startMove(w, f, KIT.unique)) { f.state = 'guard'; w.fx('tag', 'RECARGA', f.x, f.y - 90); } return; }
    }
    if (cut || d.t <= 0 || (!(d as any).stay && Math.abs(d.dx || 0) < 0.5 && Math.abs(d.dy || 0) < 0.5)) {
      f.dodge = null;
      if (!cut) return;
    } else {
      const dn = d.an ?? 'roll'; // salto pra trás quando o perigo vem da frente, rolamento no resto
      if (f.anim !== fa(f, dn)) { setF(f, dn); f.state = 'idle'; }
      step();
      if ((d as any).tele) kitDodgeTele(w, f); // esquiva-teleporte do kit (some e reaparece)
      return;
    }
  }
  if (f.mv) { updateKitMove(w, f, dt); return; } // golpe do kit em andamento
  if (f.kgrab) { kitHeld(w, f, dt, !!w.cfg.manual && f.slot === 0 && !!padOf(w)); return; } // agarrado pelo kit
  if (f.state === 'golpe') { updateGolpe(w, f, dt); return; } // golpe especial em andamento
  if (f.state === 'hurt' || f.state === 'combo' || f.state === 'special') {
    const a = A();
    if (f.state === 'combo' && a?.move) f.x = clampX(w, f.x + f.face * (a.move[f.fi] || 0) * dt);
    if (f.state === 'combo' && (f.anim === 'air' || f.anim === 'jump' || (a?.z && a.kind !== 'react')) && f.target && !f.target.dead) { // golpes no ar perseguem o alvo
      const tx = f.target.x - f.face * (a?.kind === 'juggle' ? 18 : 22);
      f.x += Math.sign(tx - f.x) * Math.min(Math.abs(tx - f.x), 70 * dt);
      f.y = clampY(f.y + Math.sign(f.target.y - f.y) * Math.min(Math.abs(f.target.y - f.y), 40 * dt));
    }
    if (f.rig === 'vigia' && f.state === 'combo' && f.anim === 'jump' && f.chainAir && f.fi >= 3) { f.chainAir = false; setAnim(f, 'air'); f.fi = 1; }
    if (f.rig === 'vigia' && f.state === 'combo' && f.anim === 'launcher' && f.fi >= 3 && f.juggle && f.m.lv >= 5) {
      const tz = aliveZ(w).find((z) => z.air && Math.abs(z.x - f.x) < 80);
      f.juggle = 0;
      if (tz) { f.target = tz; setAnim(f, 'air'); }
    }
    const lead = !!w.cfg.manual && f.slot === 0 && !!padOf(w);
    if (lead && f.state === 'combo') {
      const pad = padOf(w)!;
      // K logo depois do J (até 0,12 s, antes do hit): vira lançador
      if (f.mfx === 'basic' && w.clock - (f.mT0 ?? 0) < 0.12 && pad.take('k')) { startStrike(w, f, ['launcher', ...FIN_ANIMS], 'launch'); return; }
      // agarrou: segura até J/K (arremesso)
      if (a?.kind === 'grab' && f.held && (f.done || f.hold)) { manualGrab(w, f, dt); return; }
    }
    step(true);
    if (lead && f.state === 'combo' && a?.kind === 'grab' && f.held && f.done) { f.hold = true; f.grabT = 0; return; } // segura o agarrado esperando J/K
    // manual: a folga depois do hit pode ser cortada no mesmo quadro. O quadro do hit em si não.
    const cut = lead && f.state === 'combo' && !f.held && pastHits(A(), f.fi) && manualWants(w);
    if (cut) {
      f.state = 'guard'; f.hold = false; f.done = false; f.target = null;
    } else {
      if (f.done && f.state === 'combo' && !lead) { // agarrão → arremesso; lançador → juggle aéreo (IA)
        const ch = chainAfter(w, f, a);
        if (ch) { f.anim = ''; setF(f, ch); if (f.slot === 0) w.setIA(`${f.m.nome} · ${fAnim(w, f)?.nome ?? ch}`); return; }
      }
      if (f.done) {
        // sequência variada: emenda o próximo golpe se o alvo continua de pé e no alcance
        const T = f.target, ok = f.state === 'combo' && inChain(f) && T && !T.dead && !T.down && !T.air
          && Math.abs(T.x - f.x) < 48 + T.K.w / 2 && Math.abs(T.y - f.y) < 10;
        const nx = ok ? nextStrike(w, f) : null;
        if (nx) { f.face = T!.x >= f.x ? 1 : -1; f.anim = ''; setF(f, nx); if (f.slot === 0) w.setIA(`${f.m.nome} · ${fAnim(w, f)?.nome ?? nx}`); }
        else { if (!T || T.dead) resetStrikes(f); f.state = 'guard'; setF(f, 'guard'); }
      }
      return;
    }
  }
  if (f.state === 'shot') { // pose de tiro/disparo (anims com fireAt disparam nos quadros marcados)
    stepAnim(f, A(), dt, (_e, fi) => { const SA = A(); if (!SA?.fireAt?.includes(fi)) return; if (f.w.tipo === 'beam') fireBeam(w, f, SA.fireMul ?? 0.45); else shoot(w, f, 0, SA.fireMul ?? 1); });
    if (f.done) { f.state = 'guard'; setF(f, 'guard'); }
    return;
  }
  if (f.state === 'charge') { // laser carregando
    f.charge -= dt; setF(f, f.art?.has('charge') ? 'charge' : 'guard'); step();
    if (rnd() < 0.6) w.sparks.push({ x: f.x + f.face * (22 + rnd() * 6), y: f.y - 52 + (rnd() - 0.5) * 8, vx: (rnd() - 0.5) * 30, vy: -20 - rnd() * 30, t: 0.25, c: f.tier === 'lunar' ? '#ff6a6a' : '#7af0ff' });
    if (f.charge <= 0) { fireBeam(w, f); f.state = 'guard'; f.cd = f.w.cadencia; if (f.art?.has('fire')) { setAnim(f, 'fire'); f.state = 'shot'; } }
    return;
  }
  // líder no manual: o jogador anda e bate. O resto deste update (combo, golpe, dano, esquiva) já rodou acima.
  if (w.cfg.manual && f.slot === 0 && driveManual(w, f, dt, () => step())) return;
  const slotY = 178 + (f.slot ? 16 : 0) * (f.slot % 2 ? 1 : -1);
  if (w.phase === 'walk') {
    if (w.cfg.manual && f.slot !== 0) {
      // no manual o líder para quando solta a tecla; o aliado fica do lado em vez de marchar pra fora da tela
      const lead = w.fs[0];
      const tx = lead.x - 22 * f.slot, ty = clampY(lead.y + (f.slot % 2 ? 14 : -14));
      const dx = tx - f.x, dy = ty - f.y, dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const v = Math.min(dist, 80 * SPD(f) * dt);
        f.x = clampX(w, f.x + (dx / dist) * v);
        f.y = clampY(f.y + (dy / dist) * v);
        if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
        setF(f, 'walk');
      } else setF(f, 'idle');
      step();
      return;
    }
    setF(f, 'walk'); f.face = 1; f.x += 64 * dt; f.y += (slotY - f.y) * Math.min(1, dt * 2); step();
    if (f.slot === 0) w.setIA('arena limpa · avançando');
    return;
  }
  if (w.phase === 'go' && !f.taunted && fa(f, 'taunt') === 'taunt') { f.taunted = true; f.state = 'taunt'; f.anim = ''; setF(f, 'taunt'); logMv(w, 'a:taunt'); return; } // arena limpa: provoca
  if (w.phase === 'approach') { // quem vai vasculhar anda até o objeto; o resto espera
    const a = w.appr;
    if (a && a.f === f) {
      const t = sprTarget(a.sp), dx = t.x - f.x, dy = t.y - f.y, d = Math.hypot(dx, dy);
      if (d > 2) { const v = Math.min(d, 64 * dt); f.x += (dx / d) * v; f.y += (dy / d) * v; f.face = dx >= 0 ? 1 : -1; setF(f, 'walk'); }
      else { f.face = 1; setF(f, 'idle'); }
    } else setF(f, 'idle');
    step(); return;
  }
  if (w.phase === 'search' || w.phase === 'chest' || w.phase === 'warning' || w.phase === 'go') { setF(f, 'idle'); step(); return; }
  f.taunted = false;

  const zs = aliveZ(w).filter((z) => z.state !== 'boom');
  if (!zs.length) { setF(f, 'idle'); step(); return; }

  const th = threat(w, f);
  if (th && !f.checked) {
    f.checked = th;
    if (rnd() < DODGE(w, f)) {
      if (th.kind === 'circle') { const ang = Math.atan2((f.y - th.y) * 2, f.x - th.x!) || Math.PI; f.dodge = { dx: Math.cos(ang) * (th.r! + 20), dy: Math.sin(ang) * 14, t: 0.6 }; }
      else f.dodge = { dy: (f.y > 176 ? -1 : 1) * 30, t: 0.5 };
      { const d = f.dodge as any; d.an = Math.sign(d.dx || 0) === -f.face && Math.abs(d.dx || 0) > 10 && rnd() < 0.7 ? 'backstep' : 'roll'; logMv(w, 'a:' + d.an); }
      if (f.held) { releaseZ(f.held); f.held = null; }
      if (f.state === 'combo') f.state = 'guard';
      w.setIA(`${f.m.nome} leu o aviso · saindo da área`);
      return;
    }
  }
  if (!th) f.checked = null;

  if (!KIT && tryGolpe(w, f, zs)) return; // golpe especial equipado no Hub, se estiver pronto e valer a pena
  const near = zs.filter((z) => !z.down && !z.boss && Math.hypot(z.x - f.x, (z.y - f.y) * 2) < 95 && z.state !== 'dead');
  if (!KIT && f.sp >= 100 && (near.length >= 2 || (w.boss && Math.abs(w.boss.x - f.x) < (f.w.tipo === 'melee' ? 90 : 160)))) {
    f.state = 'special'; setF(f, 'special'); w.setIA(`${f.m.nome}: barra cheia → especial`);
    return;
  }
  const up = zs.filter((z) => !z.down);
  if (!up.length) { setF(f, 'guard'); step(); return; }
  const cand = up.filter((z) => z.state !== 'dead'), pool = cand.length ? cand : up;
  let t: Zombie | null = null, best = 1e9;
  pool.forEach((z) => {
    const Lb = w.bauPz && f.slot !== 0 ? w.fs[0] : null; // líder preso no baú: defende quem está batendo nele
    const d = Math.abs(z.x - f.x) * (Lb ? 0.4 : 1) + 2 * Math.abs(z.y - f.y) * (Lb ? 0.4 : 1) + (Lb ? Math.abs(z.x - Lb.x) + 2 * Math.abs(z.y - Lb.y) : 0) + (z.state === 'miss' || z.state === 'dazed' || z.vuln ? -60 : 0) + (f.slot && z === w.fs[0]?.target ? 40 : 0);
    if (d < best) { best = d; t = z; }
  });
  const T = t as unknown as Zombie;
  f.target = T;
  if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1;
  const dx = Math.abs(T.x - f.x), dy = T.y - f.y;
  if (wantTaunt(w, f, best)) { f.state = 'taunt'; f.anim = ''; setF(f, 'taunt'); if (f.slot === 0) w.setIA(`${f.m.nome} · provocação`); return; } // ninguém perto: provoca

  // ---- armas à distância: mantém distância e atira na faixa ----
  if (!KIT && f.w.tipo !== 'melee' && dx > 30) {
    const want = f.w.alcance * 0.8, minD = 56;
    let mvx = 0;
    if (dx > f.w.alcance) mvx = Math.sign(T.x - f.x);
    else if (dx < minD) mvx = -Math.sign(T.x - f.x);
    f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 30, f.x + mvx * 50 * SPD(f) * dt));
    if (Math.abs(dy) > 6) f.y = clampY(f.y + Math.sign(dy) * Math.min(Math.abs(dy), 40 * SPD(f) * dt));
    setF(f, 'guard'); // arma sempre empunhada (o andar não segura a arma)
    if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1; // recua de frente pro alvo
    step();
    if (Math.abs(dy) <= 8 && dx <= f.w.alcance * 1.2 && f.cd <= 0) {
      if (Math.abs(T.x - f.x) > 3) f.face = T.x > f.x ? 1 : -1;
      // variações: laser alterna feixe carregado e rajada; pistola alterna tiro rápido e tiro duplo
      if (f.w.tipo === 'beam' && f.art?.has('burst') && rnd() < 0.4) { f.anim = ''; setAnim(f, 'burst'); f.state = 'shot'; f.cd = f.w.cadencia * 1.1; w.setIA(`${f.m.nome}: rajada de laser`); }
      else if (f.w.tipo === 'beam') { f.state = 'charge'; f.charge = 0.5; w.setIA(`${f.m.nome}: carregando o laser`); }
      else {
        const two = !!f.art?.has('shoot2') && rnd() < 0.35, an = two ? 'shoot2' : 'shoot', SA = f.art?.has(an) ? f.art.F.ANIMS[an] : null;
        if (!SA?.fireAt) shoot(w, f);
        f.cd = f.w.cadencia * (two ? 1.6 : 1); w.setIA(`${f.m.nome}: ${two ? 'tiro duplo' : 'tiro'} em ${T.K.nome}`);
        if (SA) { f.anim = ''; setAnim(f, an); f.state = 'shot'; }
      }
    }
    void want;
    return;
  }

  // ---- corpo a corpo ----
  if (T.shielded && flankShield(w, f, T, dt)) { step(); return; } // Blindado: dá a volta no escudo (IA-29)
  const reach = 26 + T.K.w / 2, dyTol = T.boss ? 12 : 6;
  if (dx > reach + 4 || Math.abs(dy) > dyTol) {
    const sx = dx > reach ? Math.sign(T.x - f.x) * Math.min(dx - reach, 46 * SPD(f) * dt) : 0;
    f.x += sx; f.y = clampY(f.y + Math.sign(dy) * Math.min(Math.abs(dy), 34 * SPD(f) * dt));
    f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 30, f.x));
    if (f.slot) { // parceiro não gruda no líder (crítica item 8): abre faixa de profundidade
      const L = w.fs[0];
      if (L && L !== f && !L.down && Math.abs(L.x - f.x) < 22 && Math.abs(L.y - f.y) < 10) f.y = clampY(f.y + (f.y >= L.y ? 1 : -1) * 40 * dt);
    }
    // chegando: investida correndo, chute voador ou mergulho (moveset.ts escolhe com peso e recarga)
    if (KIT) { const mv = aiApproach(w, f, T, dx, dy); if (mv) { startMove(w, f, mv, { tgt: T }); return; } }
    const ap = KIT ? null : chooseApproach(w, f, T, dx, dy);
    if (ap) { f.state = 'combo'; f.anim = ''; setF(f, ap); if (f.slot === 0) w.setIA(`${f.m.nome} · ${fAnim(w, f)?.nome ?? ap}`); return; }
    if (dx > 110) { f.x += Math.sign(T.x - f.x) * 46 * SPD(f) * dt; setF(f, 'run'); } else setF(f, 'advance');
    if (f.slot === 0) w.setIA(`alvo ${T.K.nome} · avançando`);
    step();
  } else {
    if (KIT) { // elenco: a IA pontua os golpes do kit pelas dicas (ai.use/w/range)
      const c = aiClose(w, f, T);
      if (c === 'dodge') { kitDodge(w, f, true); return; }
      if (c && c.def.slot === 'grabTake') { if (kitGrab(w, f, T)) return; }
      else if (c && startMove(w, f, c.def, { tgt: T, idx: c.idx, fin: c.fin })) return;
      setF(f, 'guard'); step(); return;
    }
    // colado: combo, giro em área (cercado), juggle, lançador, agarrão, assinatura ou salto pra trás (arma de fogo)
    let a = chooseClose(w, f, T);
    if (a === 'DODGE') { f.dodge = { dx: -f.face * 46, t: 0.45 }; (f.dodge as any).an = 'backstep'; return; }
    if (a === 'COMBO') a = nextStrike(w, f) ?? (f.rig === 'vigia' && rnd() >= 0.6 ? 'comboB' : 'combo'); // sequência variada de golpes avulsos
    f.state = 'combo'; f.anim = ''; setF(f, a); f.chainAir = a === 'jump';
    if (f.slot === 0) w.setIA(`alvo ${T.K.nome} · ${fAnim(w, f)?.nome ?? a}`);
  }
}

export function updateBullets(w: World, dt: number): void {
  updateWaves(w, dt); // ondas de choque no chão (golpes assinatura)
  for (const p of w.proj) {
    if (p.kind !== 'bullet') continue;
    const step = p.vx! * dt;
    p.x += step; p.range! -= Math.abs(step);
    if (p.range! <= 0 || p.x < w.cam - 20 || p.x > w.cam + w.W + 20) { p.done = true; continue; }
    for (const z of w.zs) {
      if (z.dead || z.down || z.state === 'boom') continue;
      if (Math.abs(z.y - p.ly!) < (z.boss ? 22 : 12) && Math.abs(z.x - p.x) < z.K.w / 2 + Math.abs(step) + 2) {
        damageZ(w, z, p.dmg, 1, p.from);
        p.done = true;
        if (p.from) p.from.sp = Math.min(100, p.from.sp + 5);
        break;
      }
    }
  }
}
