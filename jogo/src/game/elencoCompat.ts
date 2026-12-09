// CAMADA DE COMPATIBILIDADE (fase 0 → fases 1–3). O save v4 guarda o ELENCO (CharId uniforme, sem "herói principal");
// o motor e a UI de hoje ainda leem a visão antiga (hero/heroLv/recs/armas/equip/golpes/atributos, líder 'hero' ou id
// de recruta). Este arquivo converte nos dois sentidos:
//   · comLegado(save v4)  → GameState em memória (save v4 + visão antiga derivada);
//   · paraSave(GameState) → save v4 (a visão antiga é lida de volta para o elenco e descartada).
// Na transição a visão antiga manda em: nível/XP, atributos, skin de pele (tom), maestria (pela nota, só sobe) e a
// arma equipada; o elenco manda no resto (nós, especiais, desafios, plantas, skins). Dados que o v4 ainda não expressa
// (inventário de armas soltas da Oficina antiga, golpes globais, projetos por família) ficam em `legado`, que a fase 3
// apaga junto com a UI antiga. CADA FASE QUE MIGRAR UM CONSUMIDOR PARA `s.elenco` REMOVE A PARTE CORRESPONDENTE AQUI.
import { CHAR_INICIAL, ELENCO, isCharId, type CharId } from '../data/elenco';
import type { RecruitType } from '../data/recruits';
import type { WeaponFamily } from '../data/weapons';
import { RANK_NOTA, normalizarChar, notaParaRank, novoCharSave, type Rank } from './elenco';
import type { CharSave, GameState, LegadoSave, Recruit, SaveV4, WeaponItem, MemberAttrs, MemberGolpes } from './state';

/** Ofício antigo (RecruitType) ↔ personagem. Dandara não tem ofício antigo: só existe no elenco (a UI antiga não a vê). */
export const TIPO_CHAR: Record<RecruitType, CharId> = {
  vigia: 'damiao', serralheiro: 'biu', pedreira: 'socorro', lenhador: 'tonho', catadora: 'cida', agricultor: 'chico',
  capoeirista: 'kaua', enfermeira: 'graca',
};
export const CHAR_TIPO: Partial<Record<CharId, RecruitType>> = Object.fromEntries(Object.entries(TIPO_CHAR).map(([t, c]) => [c, t]));

/** Id da visão antiga para um personagem: o inicial é 'hero'; os outros usam o próprio CharId. */
export const idLegado = (c: CharId): string => (c === CHAR_INICIAL ? 'hero' : c);
// famílias que também são modelos do inicial ('facao' não: o modelo é 'facao_lunar' e luta como 'bastao')
const FAMILIAS: readonly WeaponFamily[] = ['bastao', 'pistola', 'laser'];
/** Família de ARTE do Herói: o Taco Lunar segue 'bastao' no motor (kit/dano) mas aparece segurando o taco carmim. */
export const famArteHeroi = (modelo: string | undefined, fam: WeaponFamily): WeaponFamily =>
  (modelo === 'facao_lunar' && fam === 'bastao' ? 'facao' : fam);

const LEGADO_KEYS = ['hero', 'heroLv', 'heroXp', 'recs', 'projetos', 'projetosQtd', 'golpes', 'atributos', 'armas', 'equip'] as const;
/** O objeto tem a visão antiga (estado em memória) em vez de ser um save v4 puro? */
export const temVisaoLegado = (raw: Record<string, unknown>): boolean => LEGADO_KEYS.some((k) => k in raw);

/** Personagem de um id da visão antiga ('hero', CharId ou id sorteado de recruta). */
function charDoMembro(id: string | null | undefined, recs: Recruit[]): CharId | null {
  if (!id) return null;
  if (id === 'hero') return CHAR_INICIAL;
  if (isCharId(id)) return id;
  const r = recs.find((x) => x.id === id);
  return r ? TIPO_CHAR[r.tipo] ?? null : null;
}

function subirNivel(c: CharSave, lv: number, xp: number): void {
  if (!(lv > 0)) return;
  if (lv > c.lv || (lv === c.lv && xp > c.xp)) { c.lv = Math.floor(lv); c.xp = Math.max(0, Math.floor(xp || 0)); }
}

/** GameState (com a visão antiga) → save v4. Não altera `s`. */
export function paraSave(s: GameState): SaveV4 {
  const src = s as GameState & Record<string, any>;
  const recs: Recruit[] = Array.isArray(src.recs) ? src.recs : [];
  const elenco: Partial<Record<CharId, CharSave>> = JSON.parse(JSON.stringify(src.elenco ?? {}));
  const atrib: Record<string, MemberAttrs> = src.atributos ?? {};
  const pega = (c: CharId): CharSave => (elenco[c] ??= novoCharSave(c));
  // personagem inicial (o antigo "herói")
  const ini = pega(CHAR_INICIAL);
  subirNivel(ini, Number(src.heroLv) || 1, Number(src.heroXp) || 0);
  if (src.hero && typeof src.hero === 'object') {
    const { nome, ...visual } = src.hero as Record<string, string>;
    ini.apelido = String(nome ?? ''); ini.visual = visual;
  } else if ('hero' in src) { delete ini.apelido; delete ini.visual; }
  if (atrib.hero) ini.attrs = { ...atrib.hero };
  // recrutas (o mesmo ofício repetido vira um personagem só: fica o melhor nível/maestria)
  for (const r of recs) {
    const cid = TIPO_CHAR[r.tipo];
    if (!cid) continue;
    const c = pega(cid);
    subirNivel(c, r.lv, r.xp);
    c.maestria.rank = Math.max(c.maestria.rank, notaParaRank(r.nota)) as Rank;
    if (r.skin && (c.tom !== undefined || r.skin !== 'media')) c.tom = r.skin; // 'media' é o padrão da visão antiga
    if (atrib[r.id]) c.attrs = { ...atrib[r.id] };
  }
  // arma equipada → arma assinatura (raridade/força; no inicial a família vira o modelo)
  const armas: WeaponItem[] = Array.isArray(src.armas) ? src.armas : [];
  const equip: Record<string, string> = src.equip && typeof src.equip === 'object' ? src.equip : {};
  for (const [mid, wid] of Object.entries(equip)) {
    const cid = charDoMembro(mid, recs), w = armas.find((x) => x.id === wid);
    if (!cid || !w || !elenco[cid]) continue;
    const a = elenco[cid]!.arma;
    // modelo fora das famílias antigas (facão lunar = kit do bastão): a visão antiga mostra 'bastao' e não pode desfazer o modelo
    const foraDasFamilias = !(FAMILIAS as readonly string[]).includes(a.modelo) && w.familia === 'bastao';
    if (cid === CHAR_INICIAL && !foraDasFamilias && ELENCO[cid].arma.modelos.some((m) => m.id === w.familia)) {
      // trocou de modelo: guarda raridade/força do anterior (cada modelo do inicial é uma arma)
      if (w.familia !== a.modelo) a.porModelo = { ...(a.porModelo ?? {}), [a.modelo]: { tier: a.tier, nv: a.nv } };
      a.modelo = w.familia;
      if (!a.modelos.includes(w.familia)) a.modelos.push(w.familia);
      if (a.porModelo?.[w.familia]) a.porModelo[w.familia] = { tier: w.tier, nv: w.nv ?? 1 };
    }
    a.tier = w.tier; a.nv = w.nv ?? 1;
  }
  // o que o v4 ainda não expressa
  const remap = <T,>(m: Record<string, T> | undefined): Record<string, T> => {
    const o: Record<string, T> = {};
    for (const [k, v] of Object.entries(m ?? {})) { const c = charDoMembro(k, recs); o[c ? idLegado(c) : k] = v; }
    return o;
  };
  const legado: LegadoSave = {
    armas, equip: remap(equip), golpes: remap<MemberGolpes>(src.golpes),
    projetos: Array.isArray(src.projetos) ? src.projetos : [], projetosQtd: src.projetosQtd ?? {},
  };
  const lider = charDoMembro(src.lider, recs);
  const parc = charDoMembro(src.parceiro, recs);
  const out: Record<string, unknown> = { ...src };
  for (const k of LEGADO_KEYS) delete out[k];
  return {
    ...(out as unknown as SaveV4),
    inicial: CHAR_INICIAL,
    elenco,
    lider: lider && elenco[lider] ? lider : CHAR_INICIAL,
    parceiro: parc && elenco[parc] && parc !== lider ? parc : null,
    legado,
  };
}

/** Save v4 (já normalizado) → GameState com a visão antiga derivada do elenco. */
export function comLegado(sv: SaveV4): GameState {
  const el = sv.elenco;
  const ini = el[CHAR_INICIAL] ?? novoCharSave(CHAR_INICIAL);
  const recs: Recruit[] = [];
  const atributos: Record<string, MemberAttrs> = { hero: { ...ini.attrs } };
  for (const [cid, c] of Object.entries(el) as [CharId, CharSave][]) {
    const tipo = CHAR_TIPO[cid];
    if (cid === CHAR_INICIAL || !tipo || !c) continue;
    recs.push({ id: cid, tipo, skin: c.tom ?? 'media', nome: ELENCO[cid].nome, lv: c.lv, xp: c.xp, nota: RANK_NOTA[c.maestria.rank] });
    atributos[cid] = { ...c.attrs };
  }
  const membros = new Set(['hero', ...recs.map((r) => r.id)]);
  let armas: WeaponItem[], equip: Record<string, string>;
  const lg = sv.legado;
  if (lg && Array.isArray(lg.armas)) {
    armas = lg.armas.map((w) => ({ ...w }));
    equip = Object.fromEntries(Object.entries(lg.equip ?? {}).filter(([m, w]) => membros.has(m) && armas.some((x) => x.id === w)));
  } else {
    armas = []; equip = {};
    for (const [cid, c] of Object.entries(el) as [CharId, CharSave][]) {
      const mid = idLegado(cid);
      if (!c || !membros.has(mid)) continue;
      const fam: WeaponFamily = cid === CHAR_INICIAL && (FAMILIAS as string[]).includes(c.arma.modelo) ? (c.arma.modelo as WeaponFamily) : 'bastao';
      const pm = c.arma.porModelo?.[c.arma.modelo];
      const w: WeaponItem = { id: cid === CHAR_INICIAL ? 'w-inicial' : `w-${cid}`, familia: fam, tier: pm?.tier ?? c.arma.tier };
      const nv = pm?.nv ?? c.arma.nv;
      if (nv > 1) w.nv = nv;
      armas.push(w); equip[mid] = w.id;
    }
  }
  // quem não tem ofício antigo (Dandara) ainda pode ser líder/parceiro: o id é o próprio CharId
  const view = (c: CharId | null) => (c && (membros.has(idLegado(c)) || el[c]) ? idLegado(c) : null);
  const lider = view(sv.lider) ?? 'hero';
  const parceiro = view(sv.parceiro);
  const { legado: _l, lider: _li, parceiro: _p, ...resto } = sv;
  return {
    ...resto,
    hero: ini.visual ? { ...ini.visual, nome: ini.apelido ?? ELENCO[CHAR_INICIAL].nome } : null,
    heroLv: ini.lv, heroXp: ini.xp,
    recs, atributos, armas, equip,
    golpes: lg?.golpes ? JSON.parse(JSON.stringify(lg.golpes)) : {},
    projetos: lg?.projetos ? [...lg.projetos] : [],
    projetosQtd: lg?.projetosQtd ? { ...lg.projetosQtd } : {},
    lider, parceiro: parceiro !== lider ? parceiro : null,
  };
}

/** Garante a forma do CharSave (usado por quem escreve direto em `s.elenco`). */
export const charNormalizado = normalizarChar;
