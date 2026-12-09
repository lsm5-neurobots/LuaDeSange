// SIMULADOR DE PROGRESSÃO (balanceamento): roda o "jogador típico" expedição após expedição usando as MESMAS regras
// puras do jogo (Oficina, golpes, atributos, mercado, encontros, buildExpedition, applyExpedition). Sem abrigo, sem
// idle, sem loop offline: o jogo só anda quando o jogador sai numa expedição (manual) e volta pro Hub.
//
// Módulo do simulador (sem saída). CLI: tools/balance.ts · testes: tests/balance*.test.ts.
//
// JOGADOR TÍPICO:
//  - Antes de cada expedição, no Hub, gasta FICHAS de forma GULOSA: pontos de atributo (grátis, vêm do nível) do
//    líder e do parceiro → armas (fabricar pistola/laser, evoluir raridade, forjar força) → golpes → mercado (kits e,
//    quando falta projeto pra próxima raridade que a Oficina já deixa, a Planta da família da arma principal).
//  - Time: herói (líder) + melhor recruta (nível × nota) como parceiro + melhor pet; as 2 melhores armas vão pra eles.
//  - Mapa: empurra a fronteira (1º mapa não vencido) quando espera limpar ≥ 4 arenas; senão farma o último vencido.
//  - Plano: recrutar, kits (2 por expedição se tiver), recua com a vida baixa.
//  - "Dia" = tempo de jogo acumulado ÷ DIA_S (2 sessões de 25 min por dia real, a expedição roda em 1×).
//
// RESOLUÇÃO RÁPIDA DE UMA EXPEDIÇÃO (era o simulador do loop idle, agora só ferramenta de balanceamento):
//  percorre as áreas em ordem; vasculha objetos, abre baús (puzzle sob emboscada: resolve ou desiste) e luta as arenas e as
//  escaramuças do caminho (data/maps/escaramucas.ts: as mesmas do motor, em ordem de câmera). Cada luta é um duelo de
//  Lanchester: margem m = (dano/s do squad × vida efetiva do squad) / (vida dos zumbis × dano dos zumbis) e a chance de
//  passar é p = 1 / (1 + (M50 / m)^INCL). Kits somam +50% de vida efetiva na arena. O squad usa as fórmulas de
//  data/balance.ts (as mesmas do motor: nível, nota, atributos) e os zumbis seguem zMult por mapa/arena.
//
// MAPA COM ROTA (redesenho 2026-11-26, data/maps/encontros.ts → MapaRedesenho; DESIGN-MAPAS.md): a expedição percorre só
//  `areasRota`; cada Arena da `rota` vira uma sequência de lutas (uma por onda; `sobreviver` vira dur/SOBREV_S levas de
//  maxVivos; `ninhos` vira n levas de 3 + a vida dos focos; `perseguicao` soma o ladrão; `elite` soma o elite numa luta
//  própria). `ai` (zMult) = índice da Arena na rota. Loot `porArena` sai uma vez por Arena concluída (não por onda).
//  Sem escaramuças (caminhada curta entre arenas) e com vasculhar reduzido (VASC_ROTA objetos por área).
import { newGame, type AttrId, type GameState } from '../src/game/state';
import { makeRng, type Rng } from '../src/core/rng';
import { MAPS, type MapDef } from '../src/data/maps';
import { danoArma, type WeaponFamily } from '../src/data/weapons';
import { gradeMul, type Grade } from '../src/data/grades';
import { GOLPE_IDS } from '../src/data/golpes';
import { ZOMBIES, type ZombieId } from '../src/data/zombies';
import { lootRes, type Bag, type ResId } from '../src/data/resources';
import type { ItemMk } from '../src/data/market';
import { danoMulLutador, esquivaLutador, vidaMaxLutador, zMult, lootMapa, FICHAS_POR_ITEM, LUA_LOOT_MUL, MERCADO_PRECO, ELITE_MUL, ELITE_FICHAS_FRAC, rotaDoMapa } from '../src/data/balance';
import type { EliteMod } from '../src/data/maps/encontros';
import { PROJETOS_TIER } from '../src/data/weapons';
import { arenasGeo, escaramucasDoMapa, geoMapa, ESC_LOOT_Z } from '../src/data/maps/escaramucas';
import type { ExpeditionConfig, ExpeditionResult, TeamMember } from '../src/expedition/types';
import { aceitaEncontro, type ExpeditionPlan } from '../src/expedition/plan';
import { craft, craftBlock, craftCost, upgradeTier, upgradeBlock, upgradeCost, forja, forjaBlock, forjaCost, equip, copias, oficinaLv, nextTierOf, projetosDe, equipped } from '../src/game/weapons';
import { recipe } from '../src/data/weapons';
import { upGolpe, upBlock, upCost, golpeNv, slotsOf, equipGolpe, mg } from '../src/game/golpes';
import { buy, buyBlock, takeItems } from '../src/game/market';
import { buildExpeditionCom } from '../src/game/team';
import { planEncounters, recruitChance, type EncounterOutcome } from '../src/game/encounters';
import { applyExpedition } from '../src/game/rewards';
import { gastarPonto, pontosLivres } from '../src/game/atributos';

// ---------------- parâmetros do jogador ----------------
/** Segundos de jogo por dia real (2 sessões de 25 min, expedição em 1×). */
export const DIA_S = 2 * 25 * 60;
/** Pausa no Hub entre expedições (escolher, gastar), em s. */
export const PAUSA_HUB_S = 20;
/** Golpes não gastam os últimos fragmentos (ficam pra raridade lunar). */
const RESERVA_LUXO: Partial<Record<ResId, number>> = { fragmento_lunar: 3 };
export const ORDEM = ['marco_zero', 'olinda', 'pelourinho', 'veropeso', 'lapa', 'amazonia', 'pantanal'];
/** Leva 2 kits e, se tiver, 1 adrenalina e 1 colete (igual à montagem do jogo: ui/screens/expedition.montar). */
const PLANO_ITENS: Partial<Record<ItemMk, number>> = { kit_cura: 2, adrenalina: 1, colete: 1 };
/** Só compra adrenalina/colete com esta folga de fichas no bolso. */
const FOLGA_BONUS = 60;
const PLANO: Omit<ExpeditionPlan, 'itens' | 'isca'> = { recrutar: true, usarKits: true, kitLimiar: 0.35, recuarVida: 0.3 };
/** Ordem de gasto dos pontos de atributo do jogador típico. */
const ATTR_CICLO: AttrId[] = ['forca', 'vida', 'forca', 'vida', 'agilidade'];

// ---------------- resolução rápida (Lanchester) ----------------
/** Margem com 50% de chance de vencer a arena e inclinação da curva. */
export const M50 = 0.22;
export const INCL = 3;
/** Tempo fixo por arena (ondas entrando, aviso, GO, andar até a próxima) e por objeto vasculhado, em s de jogo. */
export const T_ARENA = 26;
export const T_OBJ = 2.2;
/** Escaramuça: zumbis entrando + corpos assentando (a caminhada já está no T_ARENA), em s de jogo. */
export const T_ESC = 5;
/** baú: puzzle (s) + a emboscada que ele chama (s) · chance de o jogador resolver (cada dica do pet soma) */
const T_PUZZLE = 8, T_EMB_BAU = 10, P_RESOLVE = 0.7, P_DICA = 0.1;
/** Perigo extra de zumbis cujo dano não está no `dmg` (salto, explosão, grito que chama reforço). */
const AMEACA: Partial<Record<ZombieId, number>> = { saltador: 2, gritador: 2.5, barrigudo: 2, percussionista: 1.5, barqueiro: 1.3, malandro: 1.4 };
/** Mapas de nível alto: zumbis mais agressivos do que vida×dano indica. */
const ameacaMapa = (map: MapDef) => 1 + 0.45 * Math.max(0, map.nivelRecomendado - 1);
/** Chefes: padrões de ataque muito diferentes. */
const BOSS_K: Partial<Record<ZombieId, number>> = { brutamonte: 3, acougueiro: 1.5, chorona: 1, meianoite: 0.5, estivador: 1.5, passista: 1, maquinista: 1.5 };
/** Golpes especiais: +X de dano por nível equipado. */
const GOLPE_K = 0.06;
/** Cadência efetiva por família (golpes/tiros por segundo × alcance útil). */
const FAM_K: Record<WeaponFamily, number> = { bastao: 1.6, pistola: 1.7, laser: 1.25, facao: 1.6 };
/** Quando a chance da arena cai abaixo disso, o kit de cura entra. */
const KIT_USO = 0.9;
/** O jogador controla o líder: joga um pouco melhor que a IA (esquiva e posiciona). Multiplica a vida efetiva do líder. */
const MANUAL_K = +(typeof process !== 'undefined' && process.env?.MANUAL_K || 1.15);

interface Squad { dps: number; ehp: number }

export function squadPower(team: TeamMember[], bonus: ExpeditionConfig['bonus']): Squad {
  let dps = 0, ehp = 0;
  team.forEach((m, i) => {
    const g = gradeMul(m.nota as Grade | undefined), lv = Math.max(1, m.lv);
    const golpes = (m.golpes ?? []).reduce((a, x) => a + x.nv, 0);
    dps += danoArma(m.arma.familia, m.arma.tier, m.arma.nv) * danoMulLutador(lv, g, m.attrs) * bonus.dano * FAM_K[m.arma.familia] * (1 + GOLPE_K * golpes);
    const hp = vidaMaxLutador(lv, g, bonus.vida, m.attrs);
    const arm = 1 - Math.min(0.6, 0.032 * (lv - 1)), dodge = esquivaLutador(lv, bonus.esquiva, m.attrs);
    ehp += (hp / arm / (1 - dodge)) * (1 + 0.15 * (bonus.cura - 1)) * (i === 0 ? MANUAL_K : 1);
  });
  return { dps, ehp };
}

export interface ArenaDef { area: number; areaId: string; list: ZombieId[]; hp: number; dmg: number; boss: 'mini' | 'chefe' | null; cam?: number; esc?: boolean; ai?: number;
  /** rota: última luta da Arena (o loot da Arena sai aqui) · tempo mínimo da luta (sobreviver) */ fimArena?: boolean; tMin?: number; elite?: boolean }
const LUA_HP = 0.5 * 1.3 + 0.3 * 1.6 + 0.2, LUA_DMG = 0.5 + 0.3 * 1.5 + 0.2;

/** Vida e dano somados de uma lista de zumbis na arena `ai` (combat.ts: zMult por mapa/arena, Lua). */
function forca(map: MapDef, list: ZombieId[], ai: number, lua: boolean, elite?: EliteMod): { hp: number; dmg: number; boss: ArenaDef['boss'] } {
  const am = ameacaMapa(map);
  let hp = 0, dmg = 0, boss: ArenaDef['boss'] = null;
  list.forEach((k, i) => {
    const Z = ZOMBIES[k], em = zMult(map.id, ai, Z.boss);
    // modificador de elite: 1 zumbi da onda (o 1º) recebe ELITE_MUL
    const E = elite && i === 0 ? ELITE_MUL[elite] : { hp: 1, dmg: 1 };
    if (Z.boss) { boss = Z.boss; hp += Z.hp * em.hp * E.hp; dmg += Z.dmg * em.dmg * 2.2 * (BOSS_K[k] ?? 1.5) * E.dmg; }
    else { hp += Z.hp * em.hp * (lua ? LUA_HP : 1) * E.hp; dmg += Math.max(8, Z.dmg) * (AMEACA[k] ?? 1) * am * em.dmg * (lua ? LUA_DMG : 1) * E.dmg; }
  });
  return { hp, dmg, boss };
}

/** Rota: s por leva do `sobreviver` (uma leva = maxVivos zumbis) · zumbis por foco do `ninhos` · objetos vasculhados por área. */
export const SOBREV_S = 14, NINHO_Z = 3, VASC_ROTA = 2;
/** Rota: tempo fixo por Arena (título, aviso, caminhada curta) e entre ondas, em s de jogo. */
export const T_ARENA_ROTA = 12, T_ONDA = 2.5;

/** Lutas de um mapa com rota, em ordem (uma por onda; tipos especiais convertidos em levas — ver cabeçalho). */
export function lutasRota(map: MapDef, lua: boolean): ArenaDef[] {
  const R = rotaDoMapa(map)!, out: ArenaDef[] = [];
  R.rota.forEach((A, ai) => {
    const area = R.areasRota.indexOf(A.area) + 1;
    const lev: { list: ZombieId[]; elite?: EliteMod; hpExtra?: number; tMin?: number }[] = A.ondas.map((o) => ({ list: o.zumbis, elite: o.elite }));
    const ciclo = (pool: ZombieId[], n: number, off: number) => Array.from({ length: n }, (_, i) => pool[(i + off) % pool.length]);
    if (A.sobreviver && A.sobreviver.pool.length) {
      const { dur, maxVivos, pool } = A.sobreviver, n = Math.max(1, Math.round(dur / SOBREV_S));
      for (let i = 0; i < n; i++) lev.push({ list: ciclo(pool, maxVivos, i * 2), tMin: i === n - 1 ? dur : 0 });
    }
    if (A.ninhos && A.ninhos.pool.length) {
      const em = zMult(map.id, ai, null);
      for (let i = 0; i < A.ninhos.n; i++) lev.push({ list: ciclo(A.ninhos.pool, NINHO_Z, i), hpExtra: A.ninhos.vida * em.hp });
    }
    if (A.perseguicao) lev.push({ list: [A.perseguicao.ladrao], hpExtra: A.perseguicao.vida * zMult(map.id, ai, null).hp });
    if (A.elite) lev.push({ list: [A.elite.id], elite: A.elite.mod });
    lev.forEach((l, k) => {
      const f = forca(map, l.list, ai, lua, l.elite);
      out.push({ area, areaId: A.area, list: l.list, ...f, hp: f.hp + (l.hpExtra ?? 0), cam: ai * 1000 + k, ai, fimArena: k === lev.length - 1, tMin: l.tMin, elite: !!l.elite });
    });
  });
  return out;
}
/** Áreas percorridas (rota: `areasRota`; antigo: as chaves de `ondas`). */
export const areasDoMapa = (map: MapDef): string[] => rotaDoMapa(map)?.areasRota ?? Object.keys(map.ondas);
export const nAreas = (map: MapDef): number => rotaDoMapa(map)?.areasRota.length ?? map.areas;

/** Arenas do mapa em ordem, com vida e dano somados dos zumbis e a câmera de cada uma. */
export function arenasDe(map: MapDef, lua: boolean): ArenaDef[] {
  if (rotaDoMapa(map)) return lutasRota(map, lua);
  const out: ArenaDef[] = [], cams = arenasGeo(map, geoMapa(map));
  let ai = 0;
  Object.keys(map.ondas).forEach((areaId, idx) => {
    for (const list of map.ondas[areaId]) {
      out.push({ area: idx + 1, areaId, list, ...forca(map, list, ai, lua), cam: cams[ai]?.cam ?? 0, ai });
      ai++;
    }
  });
  return out;
}

/** Escaramuças do mapa (mesmas do motor), com a força da arena que vem antes de cada uma. `semEsc` = só arenas. */
export function escaramucasDe(map: MapDef, lua: boolean): ArenaDef[] {
  if (rotaDoMapa(map)) return [];
  const ids = Object.keys(map.ondas);
  return escaramucasDoMapa(map).map((e) => ({ area: ids.indexOf(e.areaId) + 1, areaId: e.areaId, list: e.list, ...forca(map, e.list, e.ai, lua), cam: e.cam, esc: true, ai: e.ai }));
}
/** Desliga as escaramuças no simulador (comparação antes/depois): SEM_ESC=1. */
export const SEM_ESC = { on: !!(typeof process !== 'undefined' && process.env?.SEM_ESC) };

const chanceArena = (m: number) => 1 / (1 + Math.pow(M50 / Math.max(1e-6, m), INCL));
const margem = (sq: Squad, a: ArenaDef, ehpMul = 1) => (sq.dps * sq.ehp * ehpMul) / (a.hp * a.dmg);
const tempoArena = (sq: Squad, a: ArenaDef) => a.fimArena !== undefined
  ? Math.max(a.tMin ?? 0, a.hp / Math.max(1, sq.dps)) + T_ONDA + (a.fimArena ? T_ARENA_ROTA : 0) + (a.boss ? 3.2 : 0)
  : T_ARENA + a.hp / Math.max(1, sq.dps) + (a.boss ? 3.2 : 0);


/** esc = escaramuças vencidas */
export interface Rodada { r: ExpeditionResult; tempo: number; esc: number }

/** Resolve uma expedição inteira sem o motor (só pro balanceamento). Encontros vêm de cfg.encontros. */
export function simularExpedicao(cfg: ExpeditionConfig, rand: Rng): Rodada {
  const map = cfg.ondas ? { ...MAPS[cfg.mapId], ondas: cfg.ondas } : MAPS[cfg.mapId], sq = squadPower(cfg.team, cfg.bonus), ars = arenasDe(map, cfg.lua);
  const escs = SEM_ESC.on || cfg.escaramucas === false ? [] : escaramucasDe(map, cfg.lua);
  const plano = cfg.plano, lua = cfg.lua;
  const L = lootMapa(map.id), lootM = cfg.bonus.loot * (lua ? LUA_LOOT_MUL : 1), itemM = lootM;
  const kitsLevados = plano?.itens.kit_cura ?? 0;
  let kits = plano?.usarKits === false ? 0 : kitsLevados, kitsUsados = 0;
  const bag: Bag = {}, killsBy: Partial<Record<ZombieId, number>> = {}, killsForm: Record<string, number> = {};
  const projetos: WeaponFamily[] = [], armas: WeaponFamily[] = [];
  const add = (k: ResId, q: number) => { if (q > 0) bag[k] = (bag[k] ?? 0) + q; };
  const item = (k: ResId, n: number) => add(k, Math.max(1, Math.round(n * itemM)));
  let tempo = 0, cleared = 0, maxArea = 1, ok = true, miniBoss = false, chefe = false, abates = 0, recuou = false, escLimpas = 0;
  const areaIds = areasDoMapa(map), rota = !!rotaDoMapa(map);
  const pas: number[] = [];

  for (let idx = 0; idx < areaIds.length && ok; idx++) {
    const id = areaIds[idx];
    maxArea = idx + 1;
    if (!(map.semVasculhar ?? []).includes(id)) {
      const spots = rota ? VASC_ROTA : 3 + ((idx + 1) % 2);
      for (let i = 0; i < spots; i++) {
        tempo += T_OBJ;
        if (rand() < (cfg.pet?.tipo === 'gato' ? 0.95 : 0.85)) item('fichas', FICHAS_POR_ITEM);
      }
      const tipo = (idx + 1) % 4 === 0 ? 'militar' : 'comum';
      const temBau = !rota || idx % 2 === 1; // rota: baú em área sim, área não
      if (temBau) tempo += T_PUZZLE + T_EMB_BAU; // o puzzle sempre chama zumbis
      if (temBau && rand() < Math.min(0.95, P_RESOLVE + P_DICA * (cfg.bonus.dica ?? 0))) {
        item('fichas', 2 * FICHAS_POR_ITEM); item('fichas', 2 * FICHAS_POR_ITEM); // resolveu: loot + loot extra
        const pp = L.projeto * (tipo === 'militar' ? 1.6 : 0.6);
        if (rand() < pp) { const r = rand(); projetos.push(r < 0.45 ? 'pistola' : r < 0.75 ? 'laser' : 'bastao'); }
        if (rand() < (tipo === 'militar' ? 0.3 : 0.1)) { const r = rand(); armas.push(r < 0.45 ? 'pistola' : r < 0.7 ? 'bastao' : 'laser'); }
      } // desistiu: baú trancado
    }
    // arenas e escaramuças da área, na ordem em que a câmera chega nelas
    const lutas = [...ars.filter((x) => x.areaId === id), ...escs.filter((x) => x.areaId === id)].sort((x, y) => (x.cam ?? 0) - (y.cam ?? 0));
    for (const a of lutas) {
      let mul = 1, p = chanceArena(margem(sq, a));
      const kitUso = KIT_USO + ((plano?.kitLimiar ?? 0.35) - 0.35) * 0.2, cap = plano?.kitMaxArena || Infinity;
      for (let nk = 0; kits > 0 && p < kitUso && nk < cap; nk++) { kits--; kitsUsados++; mul += 0.5; p = chanceArena(margem(sq, a, mul)); }
      const rv = plano?.recuarVida ?? 0;
      if (rv > 0 && kits === 0 && p < (a.list.some((k) => ZOMBIES[k].boss) ? rv * 0.4 : rv)) { recuou = true; ok = false; break; }
      pas.push(p);
      const ta = a.esc ? T_ESC + a.hp / Math.max(1, sq.dps) : tempoArena(sq, a);
      if (rand() >= p) { tempo += ta * (0.3 + 0.5 * rand()); ok = false; break; }
      tempo += ta;
      const ai = a.ai ?? cleared;
      if (a.esc) escLimpas++; else if (!rota || a.fimArena) cleared++;
      for (const k of a.list) {
        const Z = ZOMBIES[k];
        abates++;
        killsBy[k] = (killsBy[k] ?? 0) + 1;
        const form = Z.boss ? 'normal' : !lua ? 'comum' : (() => { const r = rand(); return r < 0.45 ? 'enluarado' : r < 0.7 ? 'plenilunar' : 'comum'; })();
        killsForm[k + ':' + form] = (killsForm[k + ':' + form] ?? 0) + 1;
        for (const [res, pr] of Object.entries(Z.drop ?? {})) if (rand() < (pr ?? 0)) add(lootRes(res), (pr ?? 0) >= 1 ? Math.round(pr!) : 1);
        if (Z.boss === 'mini') { miniBoss = true; for (const [r, v] of Object.entries(L.miniBoss)) add(r as ResId, v ?? 0); }
        if (Z.boss === 'chefe') chefe = true;
      }
      if (a.elite) add('fichas', Math.max(2, Math.round(L.avulso * ELITE_FICHAS_FRAC * lootM)));
      const m = (1 + ai * 0.06) * lootM * (a.esc ? ESC_LOOT_Z * a.list.length : 1);
      if (!rota || a.fimArena) for (const [r, v] of Object.entries(L.porArena)) add(r as ResId, Math.floor((v ?? 0) * m * (0.6 + rand() * 0.8)));
    }
  }
  tempo += ok ? 6 : 3.5;
  const sucesso = ok && chefe;
  if (sucesso) for (const [k, v] of Object.entries(L.vitoria)) add(k as ResId, v ?? 0);

  const itensSobra: Partial<Record<ItemMk, number>> = {};
  if (kitsLevados - kitsUsados > 0) itensSobra.kit_cura = kitsLevados - kitsUsados;

  const encontros: EncounterOutcome[] = [];
  if (plano?.recrutar) {
    for (const p of cfg.encontros ?? []) {
      if (!aceitaEncontro(plano, p)) continue;
      const ate = areaIds.indexOf(p.ate);
      const feita = sucesso || maxArea - 1 > ate;
      const pm = pas.length ? pas.reduce((x, y) => x + y, 0) / pas.length : 0.5;
      const desempenho = feita ? Math.max(0.1, Math.min(0.95, 0.4 + 0.9 * (pm - 0.85) + (rand() - 0.5) * 0.2)) : 0.1;
      const chance = feita ? recruitChance(p.nota, desempenho, false, plano.isca) : 0;
      const roll = rand();
      encontros.push({ plan: p, ok: roll < chance, progresso: feita ? 'cumprida' : 'não deu tempo', motivo: 'simulado', desempenho, chance, roll });
    }
  }

  const r: ExpeditionResult = {
    mapId: cfg.mapId, sucesso, areaAlcancada: maxArea, totalAreas: areaIds.length, arenasLimpas: cleared, totalArenas: rota ? rotaDoMapa(map)!.rota.length : ars.length,
    abates, abatesPorTipo: killsBy, abatesPorForma: killsForm, itensSobra, kitsUsados, loot: bag, projetos, armas,
    miniBoss, chefe, lua, primeira: cfg.primeira, recuou: !sucesso && recuou, duracao: tempo, teamIds: cfg.team.map((m) => m.id), encontros,
  };
  return { r, tempo, esc: escLimpas };
}

// ---------------- gasto guloso no Hub ----------------
const podeComReserva = (s: GameState, c: Bag, r: Partial<Record<ResId, number>> = {}) =>
  (Object.entries(c) as [ResId, number][]).every(([k, v]) => (s.res[k] ?? 0) - (r[k] ?? 0) >= v);

const wScore = (w: { familia: WeaponFamily; tier: any; nv?: number }) => danoArma(w.familia, w.tier, w.nv) * FAM_K[w.familia];
const recScore = (r: { lv: number; nota?: Grade }) => r.lv * gradeMul(r.nota);

function squadIds(s: GameState): string[] {
  const best = [...s.recs].sort((a, b) => recScore(b) - recScore(a))[0];
  return best ? ['hero', best.id] : ['hero'];
}
function melhorPet(s: GameState): string | null {
  const ord = ['cachorro', 'capivara', 'jabuti', 'papagaio', 'gato', 'sagui'];
  const p = [...s.pets].sort((a, b) => ord.indexOf(a.tipo) - ord.indexOf(b.tipo) || gradeMul(b.nota) - gradeMul(a.nota))[0];
  return p?.id ?? null;
}
function equiparMelhores(s: GameState): void {
  const ids = squadIds(s), armas = [...s.armas].sort((a, b) => wScore(b) - wScore(a));
  ids.forEach((id, i) => { if (armas[i]) equip(s, id, armas[i].id); });
}
function gastarAtributos(s: GameState): void {
  for (const id of squadIds(s)) {
    for (let guard = 0; guard < 200 && pontosLivres(s, id) > 0; guard++) {
      const gastos = Object.values(s.atributos?.[id] ?? {}).reduce((a, n) => a + (n ?? 0), 0);
      if (!gastarPonto(s, id, ATTR_CICLO[gastos % ATTR_CICLO.length]) && !['forca', 'vida', 'agilidade'].some((k) => gastarPonto(s, id, k as AttrId))) break;
    }
  }
}

function gastar(s: GameState): void {
  // o Hub monta o time: herói líder + melhor recruta como parceiro + melhor pet
  const ids = squadIds(s);
  s.lider = 'hero'; s.parceiro = ids[1] ?? null; s.petAtivo = melhorPet(s);
  gastarAtributos(s);
  for (let it = 0; it < 300; it++) {
    let fez = false;
    for (const f of ['laser', 'pistola'] as WeaponFamily[]) if (copias(s, f) < Math.min(2, ids.length) && !craftBlock(s, f) && podeComReserva(s, craftCost(s, f, 'comum'))) { if (craft(s, f)) fez = true; }
    const todas = [...s.armas].sort((a, b) => wScore(b) - wScore(a)), top = todas.slice(0, ids.length);
    const cand = new Set([...top, ...(['laser', 'pistola'] as WeaponFamily[]).map((f) => todas.find((w) => w.familia === f)).filter((w): w is NonNullable<typeof w> => !!w)]);
    for (const w of cand) if (!upgradeBlock(s, w.id) && podeComReserva(s, upgradeCost(s, w))) { if (upgradeTier(s, w.id)) fez = true; }
    for (const w of top) if (!forjaBlock(s, w.id) && podeComReserva(s, forjaCost(s, w))) { if (forja(s, w.id)) fez = true; }
    if (fez) continue;
    let g = false;
    for (const id of ids) {
      const m = mg(s, id), livre = m.eq.length < slotsOf(s, id);
      const c = GOLPE_IDS.filter((x) => (livre ? !golpeNv(s, id, x) : m.eq.includes(x)) && !upBlock(s, id, x) && podeComReserva(s, upCost(s, id, x), RESERVA_LUXO));
      const prefer = c.sort((a, b) => golpeNv(s, id, a) - golpeNv(s, id, b))[0];
      if (prefer && upGolpe(s, id, prefer)) {
        if (!m.eq.includes(prefer) && m.eq.length < slotsOf(s, id)) equipGolpe(s, id, prefer);
        g = true; break;
      }
    }
    if (g) continue;
    // Planta da família da arma do líder quando só falta projeto pra próxima raridade (a Oficina já deixa)
    const w0 = equipped(s, 'hero'), t0 = nextTierOf(w0);
    if (t0 && oficinaLv(s) >= recipe(w0.familia, t0).serralheria && projetosDe(s, w0.familia) < PROJETOS_TIER[t0]) {
      const pid = `planta_${w0.familia}`;
      if (!buyBlock(s, pid) && podeComReserva(s, MERCADO_PRECO[pid], { fichas: 0 }) && buy(s, pid)) continue;
    }
    if ((s.itens.kit_cura ?? 0) < 2 && !buyBlock(s, 'kit_cura') && buy(s, 'kit_cura')) continue;
    for (const b of ['colete', 'adrenalina'] as ItemMk[]) if ((s.itens[b] ?? 0) < 1 && (s.res.fichas ?? 0) >= FOLGA_BONUS + (MERCADO_PRECO[b].fichas ?? 0) && !buyBlock(s, b) && buy(s, b)) { fez = true; }
    if (fez) continue;
    break;
  }
  equiparMelhores(s);
}

// ---------------- escolha de mapa ----------------
const fronteira = (s: GameState) => ORDEM.find((id) => !(s.vencidos ?? []).includes(id)) ?? ORDEM[ORDEM.length - 1];
function arenasEsperadas(s: GameState, mapId: string): number {
  const cfg = buildExpeditionCom(s, squadIds(s), melhorPet(s), mapId, { lua: false });
  const sq = squadPower(cfg.team, cfg.bonus);
  let p = 1, e = 0, n = 0;
  const map = MAPS[mapId], lutas = [...arenasDe(map, false), ...(SEM_ESC.on ? [] : escaramucasDe(map, false))].sort((x, y) => (x.cam ?? 0) - (y.cam ?? 0));
  for (const a of lutas) { const m = (sq.dps * sq.ehp) / (a.hp * a.dmg); p *= 1 / (1 + Math.pow(M50 / Math.max(1e-6, m), INCL)); if (!a.esc) { e += p; n++; } }
  // em lutas equivalentes a um mapa antigo de 23 ondas (empurra a fronteira quando espera limpar ≥ 4 de 23)
  return (e * 23) / Math.max(1, n);
}
function escolherMapa(s: GameState): string {
  const f = fronteira(s);
  const venc = ORDEM.filter((id) => (s.vencidos ?? []).includes(id)).pop();
  if (!venc || (s.vencidos ?? []).includes(f)) return f;
  return arenasEsperadas(s, f) >= 4 ? f : venc;
}

export const med = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : NaN; };
export const abrev: Record<string, string> = { marco_zero: 'MZ', olinda: 'OL', pelourinho: 'PE', veropeso: 'VP', lapa: 'LA', amazonia: 'AM', pantanal: 'PA' };

// ---------------- uma corrida ----------------
export interface Linha {
  dia: number; lv: number; recs: number; recLv: number; arma: string; golpes: number; oficina: number;
  area: Record<string, number>; vencidos: number; P: number; tipica: number; fr: string; exped: number; vit: number; res: Bag; mapa: string;
}
/** `chefe[mapa]` = dia (tempo de jogo ÷ DIA_S) da 1ª vitória; `chefeExp[mapa]` = nº da expedição da 1ª vitória.
 *  Economia: `ganho`/`gasto` = fichas acumuladas; `chefeH/Lv/Ganho/Gasto/Frag` = horas, nível do herói, fichas ganhas e
 *  gastas e fragmentos ganhos até a 1ª vitória de cada mapa; `voltas` = visitas ao Hub, `comprou` = visitas em que comprou
 *  algo (Oficina, golpe ou mercado); `saldo` = fichas no bolso ao sair de cada visita; `raroExp`/`raroVenc` = expedição e
 *  mapas vencidos quando a 1ª arma rara (raro/lunar) foi equipada no líder. */
export interface Corrida {
  ganho: number; gasto: number; frag: number; voltas: number; comprou: number; saldo: number[];
  chefeH: Record<string, number>; chefeLv: Record<string, number>; chefeGanho: Record<string, number>; chefeGasto: Record<string, number>; chefeFrag: Record<string, number>;
  raroExp: number | null; raroVenc: number | null;
  linhas: Linha[]; chefe: Record<string, number | null>; chefeExp: Record<string, number | null>; primeira: number }

/** Uma expedição do jogador típico no mapa (mochila, time, encontros, resolução rápida e recompensas). */
function expedirSim(s: GameState, mapId: string, rand: Rng) {
  const got = takeItems(s, PLANO_ITENS);
  const cfg = buildExpeditionCom(s, squadIds(s), melhorPet(s), mapId, { lua: false, rand });
  cfg.encontros = planEncounters(s, MAPS[mapId], { lua: false, rand });
  if (got.adrenalina) cfg.bonus.dano *= 1.15;
  if (got.colete) cfg.bonus.vida *= 1.15;
  cfg.plano = { ...PLANO, isca: 0, itens: got };
  const rod = simularExpedicao(cfg, rand);
  const sum = applyExpedition(s, rod.r, rand);
  return { rod, sum, cfg };
}

export function correr(seed: number, DIAS = 16): Corrida {
  const rand: Rng = makeRng(seed);
  const s = newGame(0);
  s.hero = { nome: 'Lia' } as any;
  const area: Record<string, number> = {};
  const chefe: Record<string, number | null> = Object.fromEntries(ORDEM.map((m) => [m, null]));
  const chefeExp: Record<string, number | null> = Object.fromEntries(ORDEM.map((m) => [m, null]));
  let exped = 0, vit = 0, primeira = 0, t = 0, ganho = 0, gasto = 0, frag = 0, voltas = 0, comprou = 0;
  let raroExp: number | null = null, raroVenc: number | null = null;
  const saldo: number[] = [];
  const chefeH: Record<string, number> = {}, chefeLv: Record<string, number> = {}, chefeGanho: Record<string, number> = {}, chefeGasto: Record<string, number> = {}, chefeFrag: Record<string, number> = {};
  const linhas: Linha[] = [];

  for (let d = 0; d < DIAS; d++) {
    const areasDia: number[] = [], frId = fronteira(s);
    const fimDia = (d + 1) * DIA_S;
    let mapId = frId;
    while (t < fimDia) {
      { const a = s.res.fichas ?? 0; gastar(s); const g = Math.max(0, a - (s.res.fichas ?? 0)); gasto += g; voltas++; if (g > 0) comprou++; saldo.push(s.res.fichas ?? 0); }
      if (raroExp == null && ['raro', 'lunar'].includes(equipped(s, 'hero').tier)) { raroExp = exped; raroVenc = (s.vencidos ?? []).length; }
      mapId = escolherMapa(s);
      const { rod, sum, cfg } = expedirSim(s, mapId, rand);
      // ids determinísticos (applyEncounters usa Date.now: expedições no mesmo ms dariam ids repetidos)
      if (sum.novoRecruta) sum.novoRecruta.id = `r${seed}-${exped}`;
      if (sum.novoPet) sum.novoPet.id = `p${seed}-${exped}`;
      ganho += sum.loot.fichas ?? 0; frag += sum.loot.fragmento_lunar ?? 0;
      if (exped === 0) primeira = rod.r.areaAlcancada;
      exped++;
      if (rod.r.sucesso) vit++;
      area[mapId] = Math.max(area[mapId] ?? 0, rod.r.sucesso ? nAreas(MAPS[mapId]) + 1 : rod.r.areaAlcancada);
      if (rod.r.sucesso && chefe[mapId] == null) { chefe[mapId] = (t + rod.tempo) / DIA_S; chefeExp[mapId] = exped; chefeH[mapId] = (t + rod.tempo) / 3600; chefeLv[mapId] = s.heroLv; chefeGanho[mapId] = ganho; chefeGasto[mapId] = gasto; chefeFrag[mapId] = frag; }
      if (mapId === frId) areasDia.push(rod.r.sucesso ? nAreas(MAPS[mapId]) + 1 : rod.r.areaAlcancada);
      if (process.env.DBG) console.log(`d${d + 1} ${mapId} lv${s.heroLv} ${JSON.stringify(cfg.team.map((m) => [m.lv, m.arma.familia, m.arma.tier, m.arma.nv, m.attrs]))} → área ${rod.r.areaAlcancada} ${rod.r.sucesso ? 'VENCEU' : ''} t=${Math.round(rod.tempo)}`);
      t += rod.tempo + PAUSA_HUB_S;
    }
    const c = buildExpeditionCom(s, squadIds(s), melhorPet(s), 'marco_zero', { lua: false });
    const q = squadPower(c.team, c.bonus);
    linhas.push({
      dia: d + 1, lv: s.heroLv, recs: s.recs.length, recLv: Math.max(0, ...s.recs.map((r) => r.lv)),
      arma: (() => { const w = s.armas.find((x) => x.id === s.equip.hero); return w ? `${w.familia[0]}${w.tier[0]}${w.nv ?? 1}` : '-'; })(),
      golpes: Object.values(s.golpes?.hero?.nv ?? {}).reduce((a, b) => a + (b ?? 0), 0), oficina: oficinaLv(s),
      area: { ...area }, vencidos: (s.vencidos ?? []).length, tipica: med(areasDia.length ? areasDia : [0]), fr: abrev[frId] ?? frId,
      P: Math.round((q.dps * q.ehp) / 1000), exped, vit, res: { ...s.res }, mapa: mapId,
    });
  }
  return { ganho, gasto, frag, voltas, comprou, saldo, chefeH, chefeLv, chefeGanho, chefeGasto, chefeFrag, raroExp, raroVenc, linhas, chefe, chefeExp, primeira };
}

// ---------------- calendário com ENERGIA (data/balance.ts → bloco ENERGIA; game/energia.ts) ----------------
// O mesmo jogador típico, mas em dias de CALENDÁRIO: entra nos horários de `sessoes` (hora local), joga enquanto tem
// energia para o mapa escolhido (e a sessão não passou de `sessaoMaxMin`), e sai. A energia regenera em tempo real
// entre as sessões (inclusive de madrugada, até o máximo). `pagador` = compra recargas com fichas quando falta energia,
// antes de gastar o resto das fichas no Hub (até o limite diário).
import { ENERGIA_MAX, ENERGIA_REGEN_MS } from '../src/data/balance';
import { energiaAgora, custoExpedicao, gastar as gastarEnergia, devolver as devolverEnergia, recargaInfo, recarregar } from '../src/game/energia';

export interface OpcoesEnergia {
  /** horas locais em que o jogador abre o jogo (ex.: [8, 13, 20]) */
  sessoes: number[];
  /** duração máxima de uma sessão em min (cansou / tem mais o que fazer) */
  sessaoMaxMin: number;
  /** compra recargas com fichas quando falta energia */
  pagador: boolean;
  dias: number;
}
export interface CorridaEnergia {
  /** dia de calendário (1 = dia da instalação) da 1ª vitória de cada mapa */
  chefeDia: Record<string, number | null>;
  chefeExp: Record<string, number | null>;
  /** expedições por dia e minutos jogados por dia */
  expDia: number[]; minDia: number[];
  /** área máxima alcançada no fim do dia 1 (fronteira) e se viu o chefe do Marco Zero no dia 1 */
  dia1Area: number; dia1Chefe: boolean;
  /** até vencer o Pantanal: fichas ganhas, recargas compradas e fichas gastas nelas */
  ganho: number; recargas: number; fichasRecarga: number;
  voltas: number; comprou: number; saldo: number[];
  /** energia desperdiçada (horas com a barra cheia fora do jogo) */
  horasCheia: number;
}

const H_MS = 3600_000;
export function correrEnergia(seed: number, o: OpcoesEnergia): CorridaEnergia {
  const rand: Rng = makeRng(seed);
  const base = new Date(2026, 0, 5).getTime(); // meia-noite LOCAL (as recargas viram à meia-noite local)
  const s = newGame(base + o.sessoes[0] * H_MS);
  s.hero = { nome: 'Lia' } as any;
  const chefeDia: Record<string, number | null> = Object.fromEntries(ORDEM.map((m) => [m, null]));
  const chefeExp: Record<string, number | null> = Object.fromEntries(ORDEM.map((m) => [m, null]));
  const expDia: number[] = [], minDia: number[] = [], saldo: number[] = [];
  let exped = 0, ganho = 0, recargas = 0, fichasRecarga = 0, voltas = 0, comprou = 0, dia1Area = 0, dia1Chefe = false, horasCheia = 0;
  let ultimoFim = base + o.sessoes[0] * H_MS;
  for (let d = 0; d < o.dias; d++) {
    let nDia = 0, segDia = 0;
    for (const h of o.sessoes) {
      let t = base + (d * 24 + h) * H_MS;
      // horas que a barra passou cheia desde a última sessão (energia jogada fora)
      { const falta = Math.max(0, ENERGIA_MAX - energiaAgora(s, ultimoFim)) * ENERGIA_REGEN_MS; horasCheia += Math.max(0, (t - ultimoFim) - falta) / H_MS; }
      const fimSessao = t + o.sessaoMaxMin * 60_000;
      while (t < fimSessao) {
        let mapId = escolherMapa(s);
        if (energiaAgora(s, t) < custoExpedicao(s, mapId) && o.pagador) {
          while (energiaAgora(s, t) < custoExpedicao(s, mapId) && recargaInfo(s, t).pode) { const p = recarregar(s, t); if (p == null) break; if (chefeDia.pantanal == null) { recargas++; fichasRecarga += p; } }
        }
        if (energiaAgora(s, t) < custoExpedicao(s, mapId)) break;
        { const a = s.res.fichas ?? 0; gastar(s); const g = Math.max(0, a - (s.res.fichas ?? 0)); if (chefeDia.pantanal == null) { voltas++; if (g > 0) comprou++; saldo.push(s.res.fichas ?? 0); } }
        mapId = escolherMapa(s);
        const custo = gastarEnergia(s, mapId, t);
        if (custo == null) break;
        const { rod, sum } = expedirSim(s, mapId, rand);
        if (chefeDia.pantanal == null) ganho += sum.loot.fichas ?? 0;
        if (process.env.DBG) console.log(`d${d + 1} ${h}h ${mapId} lv${s.heroLv} E=${energiaAgora(s, t).toFixed(1)} → área ${rod.r.areaAlcancada} ${rod.r.sucesso ? 'VENCEU' : ''}`);
        exped++; nDia++;
        t += (rod.tempo + PAUSA_HUB_S) * 1000;
        segDia += rod.tempo + PAUSA_HUB_S;
        devolverEnergia(s, custo, rod.r, t);
        if (rod.r.sucesso && chefeDia[mapId] == null) { chefeDia[mapId] = d + 1; chefeExp[mapId] = exped; }
        if (d === 0) { if (mapId === 'marco_zero') dia1Area = Math.max(dia1Area, rod.r.sucesso ? nAreas(MAPS[mapId]) + 1 : rod.r.areaAlcancada); if (rod.r.areaAlcancada >= nAreas(MAPS.marco_zero)) dia1Chefe = true; }
      }
      ultimoFim = t;
    }
    expDia.push(nDia); minDia.push(Math.round(segDia / 60));
  }
  return { chefeDia, chefeExp, expDia, minDia, dia1Area, dia1Chefe, ganho, recargas, fichasRecarga, voltas, comprou, saldo, horasCheia };
}
