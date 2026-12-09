// Validador do contrato do elenco (usado pelos testes e por ferramentas). Devolve a lista de erros (vazia = ok).
import type { CharDef, Ctx, KitDef, MoveDef, Slot } from './types';
import { CHAR_IDS, EFFECTS } from './types';
import { BASE_COMPARTILHADA, VIGIA_ANIMS_EXISTENTES } from './shared';
import { movesOf, resolveKit, type Escolhas } from './resolve';

export const BUDGET_MAX = 150;
export const NOS_NIVEIS = [2, 3, 5, 6, 7, 9] as const;
const SP_FOCUS_ESPERADO = [30, 30, 60];

const CTX: Record<Slot, Ctx> = {
  basic: 'chao', charge: 'chao', sprint: 'chao', unique: 'chao', launch: 'chao', grabTake: 'chao', dodge: 'chao', extra: 'chao',
  air: 'ar', dive: 'ar', doubleJump: 'ar', grabPummel: 'agarrado', throw: 'agarrado', spU: 'global', spI: 'global', spO: 'global', assist: 'global',
};

/** Anims referenciadas por um golpe (anim + laço de carga). */
const animsDoGolpe = (m: MoveDef): string[] => [m.anim, ...(m.hold?.loopAnim ? [m.hold.loopAnim] : [])];

/** Quadros exclusivos de um kit resolvido: soma das anims distintas que ele usa, fora a base compartilhada. */
export function quadrosDoKit(def: CharDef, k: KitDef): number {
  const usadas = new Set(movesOf(k).flatMap(animsDoGolpe).filter((a) => !(a in BASE_COMPARTILHADA)));
  let n = 0;
  for (const a of usadas) n += def.anims[a]?.q ?? 0;
  return n;
}

/** Grupos de comando do kit: a cadeia do Basic e a do aéreo contam como um comando (o 1º golpe). */
function comandos(k: KitDef): { ctx: Ctx; cmd: string; id: string }[] {
  const ms = movesOf(k).filter((m) => !(k.basic.indexOf(m) > 0) && !(k.air.indexOf(m) > 0));
  return ms.map((m) => ({ ctx: m === k.grab.takeAir ? 'ar' : CTX[m.slot], cmd: m.cmd.join(' '), id: m.id }));
}

function validarKit(def: CharDef, k: KitDef, rotulo: string, err: string[]): void {
  const e = (s: string) => err.push(`${def.id} [${rotulo}]: ${s}`);
  const moves = movesOf(k);
  // slots coerentes com a taxonomia
  k.basic.forEach((m) => m.slot !== 'basic' && e(`${m.id} no basic com slot ${m.slot}`));
  k.air.forEach((m) => m.slot !== 'air' && e(`${m.id} no air com slot ${m.slot}`));
  const fixo: [MoveDef | undefined, Slot][] = [[k.charge, 'charge'], [k.sprint, 'sprint'], [k.unique, 'unique'], [k.dive, 'dive'], [k.launch, 'launch'],
    [k.doubleJump, 'doubleJump'], [k.grab.take, 'grabTake'], [k.grab.takeAir, 'grabTake'], [k.grab.pummel, 'grabPummel'], [k.dodge, 'dodge'], [k.assist, 'assist'],
    [k.specials[0], 'spU'], [k.specials[1], 'spI'], [k.specials[2], 'spO']];
  for (const [m, s] of fixo) if (m && m.slot !== s) e(`${m.id} deveria ter slot ${s} (tem ${m.slot})`);
  Object.values(k.grab.throws).forEach((m) => m && m.slot !== 'throw' && e(`${m.id} arremesso com slot ${m.slot}`));
  (k.extras ?? []).forEach((m) => m.slot !== 'extra' && e(`${m.id} extra com slot ${m.slot}`));
  if (k.basic.length < 3 || k.basic.length > 5) e(`basic com ${k.basic.length} golpes (3–5)`);
  if (k.air.length < 1 || k.air.length > 4) e(`air com ${k.air.length} golpes`);
  if (Object.keys(k.grab.throws).filter((d) => k.grab.throws[d as 'f']).length < 1) e('agarrão sem arremesso');
  if (!k.passive?.nome || !k.passive?.desc) e('sem passiva');
  k.specials.forEach((m, i) => m.focus !== SP_FOCUS_ESPERADO[i] && e(`${m.id}: Focus ${m.focus} (esperado ${SP_FOCUS_ESPERADO[i]})`));
  if (!(k.unique.cd! > 0)) e('unique sem recarga (cd)');
  if (k.unique.focus) e('unique não gasta Focus');
  // cadeia do basic termina e aponta só para golpes que existem
  const ids = new Set(moves.map((m) => m.id));
  for (const m of moves) if (m.chain?.next && !ids.has(m.chain.next)) e(`${m.id}: chain.next ${m.chain.next} não existe`);
  // animação nomeada, quadros dentro da anim, efeitos válidos
  for (const m of moves) {
    if (!m.anim) e(`${m.id} sem animação`);
    for (const a of animsDoGolpe(m)) if (!def.anims[a] && !(a in BASE_COMPARTILHADA)) e(`${m.id}: anim '${a}' fora do catálogo`);
    const q = def.anims[m.anim]?.q ?? BASE_COMPARTILHADA[m.anim] ?? 0;
    for (const h of m.hits ?? []) {
      if (h.f < 0 || h.f >= q) e(`${m.id}: hit no quadro ${h.f} fora da anim ${m.anim} (${q} q)`);
      for (const fx of h.fx) if (!EFFECTS.includes(fx)) e(`${m.id}: efeito ${fx} desconhecido`);
    }
    for (const s of m.spawn ?? []) if (s.f < 0 || s.f >= q) e(`${m.id}: projétil no quadro ${s.f} fora da anim ${m.anim} (${q} q)`);
    if (!m.cmd.length) e(`${m.id} sem comando`);
    if (m.ai.w < 0 || m.ai.range[0] > m.ai.range[1]) e(`${m.id}: dica de IA inválida`);
  }
  // comandos não colidem (no mesmo contexto; global colide com tudo)
  const cs = comandos(k);
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j];
    if (a.cmd === b.cmd && (a.ctx === b.ctx || a.ctx === 'global' || b.ctx === 'global')) e(`comando '${a.cmd}' colide: ${a.id} × ${b.id}`);
  }
  // orçamento de quadros
  const q = quadrosDoKit(def, k);
  if (q > def.budget) e(`orçamento estourado: ${q} > ${def.budget} quadros`);
  // Vigia: só anims existentes
  if (def.rig === 'vigia') for (const m of moves) for (const a of animsDoGolpe(m)) {
    if (!(a in VIGIA_ANIMS_EXISTENTES)) e(`Vigia sem anim nova: '${a}' não existe no rig`);
    else if (def.anims[a] && (def.anims[a].o !== 'R' || def.anims[a].q !== VIGIA_ANIMS_EXISTENTES[a])) e(`Vigia: '${a}' precisa ser R com ${VIGIA_ANIMS_EXISTENTES[a]} q`);
  }
}

export function validarChar(def: CharDef, mapas?: readonly string[]): string[] {
  const err: string[] = [];
  const e = (s: string) => err.push(`${def.id}: ${s}`);
  if (!CHAR_IDS.includes(def.id)) e('id fora de CHAR_IDS');
  if (def.budget > BUDGET_MAX) e(`budget ${def.budget} > ${BUDGET_MAX}`);
  for (const [k, v] of Object.entries(def.stars)) if (v < 1 || v > 5) e(`estrela ${k}=${v} fora de 1..5`);
  if (def.arma.modelos.length !== 4) e('precisa de 4 modelos');
  def.arma.modelos.forEach((m, i) => { if (m.nivel !== i) e(`modelo ${m.id} com nivel ${m.nivel} (esperado ${i})`); });
  if (def.arma.modelos[0].planta !== null) e('modelo padrão não tem planta');
  if (def.arma.modelos[3].planta && !def.arma.modelos[3].planta.lunar) e('modelo 4 pede planta lunar');
  // ids de golpe únicos em todo o personagem (kit base + kits de modelo)
  const todos = [def.kit, ...def.arma.modelos.map((m) => resolveKit(def, m.id))];
  const vistos = new Map<string, MoveDef>();
  for (const k of todos) for (const m of movesOf(k)) {
    const v = vistos.get(m.id);
    if (v && v.anim !== m.anim && v.slot !== m.slot) e(`id de golpe repetido: ${m.id}`);
    vistos.set(m.id, m);
  }
  // cada modelo (sem variantes) e cada variante (no modelo padrão) gera um kit válido
  for (const m of def.arma.modelos) validarKit(def, resolveKit(def, m.id), `modelo ${m.id}`, err);
  def.nos.forEach((no, i) => {
    for (const ab of ['a', 'b'] as const) {
      const esc: Escolhas = { [i]: ab };
      validarKit(def, resolveKit(def, undefined, esc), `nó ${i}${ab}`, err);
    }
  });
  // anims do catálogo: todas usadas por algum kit; N não pode ser nome da base
  const usadas = new Set(todos.flatMap((k) => movesOf(k).flatMap(animsDoGolpe)));
  for (const [a, d] of Object.entries(def.anims)) {
    if (!usadas.has(a)) e(`anim '${a}' no catálogo sem golpe`);
    if (a in BASE_COMPARTILHADA) e(`anim '${a}' é da base compartilhada`);
    if (!(d.q > 0)) e(`anim '${a}' sem quadros`);
  }
  // nós de variante
  if (def.nos.length !== 6) e('precisa de 6 nós');
  def.nos.forEach((no, i) => {
    if (no.nv !== NOS_NIVEIS[i]) e(`nó ${i} no nv ${no.nv} (esperado ${NOS_NIVEIS[i]})`);
    const alvo = movesOf(def.kit).find((m) => m.id === no.alvo);
    if (!alvo) { e(`nó ${i}: alvo ${no.alvo} não existe no kit padrão`); return; }
    for (const ab of ['a', 'b']) if (!alvo.variants?.[`n${i}${ab}`]) e(`nó ${i}: ${no.alvo} sem variants.n${i}${ab}`);
  });
  for (const m of movesOf(def.kit)) for (const key of Object.keys(m.variants ?? {})) {
    const i = Number(key.slice(1, -1));
    if (!/^n\d[ab]$/.test(key) || def.nos[i]?.alvo !== m.id) e(`${m.id}: variante ${key} sem nó correspondente`);
  }
  // desafios: 6 (3 fáceis, 2 médios, 1 difícil)
  const t = [0, 0, 0];
  def.desafios.forEach((d) => { t[d.tier]++; if (!(d.meta > 0)) e(`desafio ${d.id} sem meta`); });
  if (def.desafios.length !== 6 || t[0] !== 3 || t[1] !== 2 || t[2] !== 1) e(`desafios ${t.join('/')} (esperado 3/2/1)`);
  // skins: por enquanto só o visual inicial (a loja paga de visuais vem depois); desafio citado existe
  if (def.skins.length < 1) e('sem skin inicial');
  if (def.skins[0]?.unlock.tipo !== 'inicial') e('1ª skin precisa ser a inicial');
  for (const s of def.skins) if (s.unlock.tipo === 'desafio' && !def.desafios.some((d) => d.id === (s.unlock as { id: string }).id)) e(`skin ${s.id}: desafio inexistente`);
  // recrutamento
  if (!def.unlock.inicial && mapas && !mapas.includes(def.unlock.mapa)) e(`mapa de recrutamento ${def.unlock.mapa} não existe`);
  for (const m of def.arma.modelos) if (m.planta && mapas && !mapas.includes(m.planta.mapa)) e(`planta de ${m.id} num mapa inexistente`);
  return err;
}

/** Validação do elenco inteiro (cruzada: desafios/skins únicos, 1 inicial, 1–3 recrutas por mapa sem ordem repetida). */
export function validarElenco(elenco: Record<string, CharDef>, mapas: readonly string[]): string[] {
  const err: string[] = [];
  const defs = Object.values(elenco);
  for (const d of defs) err.push(...validarChar(d, mapas));
  if (defs.length !== CHAR_IDS.length) err.push(`elenco com ${defs.length} personagens (esperado ${CHAR_IDS.length})`);
  if (defs.filter((d) => d.unlock.inicial).length !== 1) err.push('precisa de exatamente 1 personagem inicial');
  const porMapa: Record<string, number[]> = {};
  for (const d of defs) if (!d.unlock.inicial) (porMapa[d.unlock.mapa] ??= []).push(d.unlock.ordem);
  for (const [m, ords] of Object.entries(porMapa)) {
    if (ords.length > 3) err.push(`${m}: ${ords.length} recrutas (máx. 3)`);
    if (new Set(ords).size !== ords.length || !ords.includes(1)) err.push(`${m}: ordens de recrutamento inválidas (${ords.join(',')})`);
  }
  const dup = (xs: string[], nome: string) => { const s = new Set<string>(); for (const x of xs) { if (s.has(x)) err.push(`${nome} repetido: ${x}`); s.add(x); } };
  dup(defs.flatMap((d) => d.desafios.map((x) => x.id)), 'desafio');
  dup(defs.flatMap((d) => d.skins.map((x) => x.id)), 'skin');
  return err;
}
