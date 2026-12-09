// IA do parceiro (e do squad no automático) com kit do elenco: pontua os golpes pelas dicas de IA do MoveDef
// (ai.use = sinais em que vale, ai.w = peso, ai.range = distância). Regras de leitura (DESIGN-ELENCO.md 5.4):
//   · luta junto sem roubar a cena: intervalo entre golpes (kst.gap), nunca o mesmo golpe 3× seguidas;
//   · não bate no alvo do juggle do líder, a não ser com golpe que tem o sinal `juggleLider` (lançador, flutuar);
//   · líder preso no baú: o alvo já vem pesado pra quem bate nele (fighter.updateFighter);
//   · especiais só com Focus e nível; Adrenalina quando o líder já tem Focus pra gastar.
// Assist (H) é chamado pelo líder (kit.kitAssist); aqui só a escolha do dia a dia. Sorteio por world.rnd (replay).
import type { AiSinal, MoveDef } from '../../data/elenco/types';
import { ESPECIAL_LIBERA } from '../../data/balance';
import { aliveZ, rnd, type Fighter, type World, type Zombie } from '../world';
import { grabbable, logMv } from '../moveset';
import { hasSt } from '../status';
import { kitOf, kst } from '../kit';
import { charHooks } from '../kits';

export interface AiPick { def: MoveDef; key: string; idx?: number; fin?: boolean }

/** Sinais do momento para este lutador e alvo. */
export function signals(w: World, f: Fighter, T: Zombie): Set<AiSinal> {
  const s = new Set<AiSinal>();
  const dx = Math.abs(T.x - f.x), L = w.fs[0];
  if (dx < 34 + T.K.w / 2) s.add('perto');
  if (dx > 60) s.add('longe');
  const lane = aliveZ(w).filter((z) => !z.down && (z.x - f.x) * f.face > -6 && Math.abs(z.x - f.x) < 200 && Math.abs(z.y - f.y) < 14).length;
  if (lane >= 2) s.add('linha');
  const side = (d: number) => aliveZ(w).some((z) => !z.down && Math.sign(z.x - f.x) === d && Math.abs(z.x - f.x) < 56 + z.K.w / 2 && Math.abs(z.y - f.y) < 16);
  if (side(1) && side(-1) || aliveZ(w).filter((z) => !z.down && Math.hypot(z.x - f.x, (z.y - f.y) * 2) < 70).length >= 3) s.add('cercado');
  if (T.air) s.add('noAr');
  if (T.stun > 0 || T.state === 'hurt' || T.state === 'dazed' || T.state === 'miss' || hasSt(T, 'sedate') || charHooks(f).grabAny?.(f, T)) s.add('tonto'); // passivas que agarram sem tontura (Olho de catadora)
  if (w.fs.some((o) => o.down || o.hp < o.maxhp * 0.55)) s.add('aliadoFerido');
  if (T.boss) s.add('chefe');
  if (L && L !== f && L.target?.air && (L.target.air as any).jug) s.add('juggleLider');
  if (aliveZ(w).some((z) => z.down && Math.abs(z.x - f.x) < 50)) s.add('caido');
  return s;
}

function candidates(f: Fighter): { def: MoveDef; key: string; idx?: number; fin?: boolean }[] {
  const K = kitOf(f)!, S = kst(f), out: AiPick[] = [];
  const i = S.bi % K.basic.length;
  out.push({ def: K.basic[i], key: 'basic', idx: i, fin: i === K.basic.length - 1 });
  for (const d of [K.charge, K.sprint, K.unique, K.launch, K.grab.take, ...(K.extras ?? [])]) out.push({ def: d, key: d.id });
  K.specials.forEach((d, j) => { if (f.m.lv >= [ESPECIAL_LIBERA.spU, ESPECIAL_LIBERA.spI, ESPECIAL_LIBERA.spO][j] && f.sp >= (d.focus ?? 30)) out.push({ def: d, key: d.id }); });
  return out;
}

function score(w: World, f: Fighter, T: Zombie, c: AiPick, sig: Set<AiSinal>, dx: number): number {
  const d = c.def, S = kst(f), ai = d.ai;
  if (!ai || ai.w <= 0) return 0;
  if ((S.cd[d.id] ?? 0) > 0) return 0;
  if (d.slot === 'extra' && d.cmd[0] === 'L') return 0; // emenda pós-esquiva: só sai depois da esquiva
  if (d.slot === 'grabTake' && (!grabbable(T) || !sig.has('tonto'))) return 0;
  if (dx < ai.range[0] || dx > ai.range[1] + T.K.w / 2) return 0;
  const m = ai.use.filter((u) => sig.has(u)).length;
  if (!m) return 0;
  let k = ai.w * (1 + 0.6 * (m - 1));
  // alvo do juggle do líder: deixa pra ele, a não ser golpe de dupla
  const L = w.fs[0];
  if (L !== f && L?.target === T && T.air && !ai.use.includes('juggleLider')) return 0;
  if (d.slot === 'spI' && d.hook === 'adrenalina') k *= L && L !== f && L.sp >= 30 ? 2 : 0.2;
  if (d.slot === 'spU' || d.slot === 'spI' || d.slot === 'spO') k *= f.slot ? 0.6 : 1; // parceiro guarda o Focus mais tempo
  const h = S.hist, n = h.length;
  if (n >= 2 && h[n - 1] === c.key && h[n - 2] === c.key) return 0; // nunca 3× seguidas
  return k;
}

function pickW(list: [AiPick, number][]): AiPick | null {
  const tot = list.reduce((s, o) => s + o[1], 0);
  if (tot <= 0) return null;
  let r = rnd() * tot;
  for (const [c, k] of list) { r -= k; if (r <= 0) return c; }
  return list[list.length - 1][0];
}

function record(w: World, f: Fighter, c: AiPick): AiPick {
  const h = kst(f).hist;
  h.push(c.key); if (h.length > 6) h.shift();
  logMv(w, 'ai:' + c.key);
  return c;
}

/** Colado no alvo: escolhe o golpe (ou esquiva quando cercado e ferido). null = espera (intervalo de leitura). */
export function aiClose(w: World, f: Fighter, T: Zombie): AiPick | 'dodge' | null {
  const S = kst(f);
  if (S.gap > 0) return null;
  const sig = signals(w, f, T), dx = Math.abs(T.x - f.x);
  if (sig.has('cercado') && f.hp < f.maxhp * 0.4 && rnd() < 0.25) { S.gap = 0.4; return 'dodge'; }
  const list: [AiPick, number][] = [];
  for (const c of candidates(f)) { const k = score(w, f, T, c, sig, dx); if (k > 0) list.push([c, k]); }
  const p = pickW(list);
  if (!p) { S.gap = 0.2; return null; }
  if (p.key !== 'basic') S.bi = 0;
  else S.bi = p.fin ? 0 : (p.idx ?? 0) + 1;
  return record(w, f, p);
}

/** Chegando (fora do alcance): golpe de aproximação (investida, Mão de Trovão...) — no máx. a cada 0,4 s. */
export function aiApproach(w: World, f: Fighter, T: Zombie, dx: number, dy: number): MoveDef | null {
  const S = kst(f);
  if (S.gap > 0 || Math.abs(dy) > 8) return null;
  S.gap = 0.4;
  if (rnd() > 0.45) return null;
  const sig = signals(w, f, T), K = kitOf(f)!;
  const list: [AiPick, number][] = [];
  for (const c of candidates(f)) {
    if (c.def !== K.sprint && !(c.def.ai?.use.includes('longe'))) continue;
    const k = score(w, f, T, c, sig, dx);
    if (k > 0) list.push([c, k]);
  }
  const p = pickW(list);
  return p ? record(w, f, p).def : null;
}
