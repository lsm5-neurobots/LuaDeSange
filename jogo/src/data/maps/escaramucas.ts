// ESCARAMUÇAS: lutas curtas no caminho entre as arenas (estilo Marvel Cosmic Invasion: quase não há caminhada vazia).
// Regra pura, sem motor: usada pelo diretor (expedition/director.ts, com a geometria real do cenário) e pelo simulador
// de balanceamento (tools/balanceSim.ts, com a geometria de `geoMapa`). Mesmo mapa = mesmas escaramuças em toda run
// (como as arenas): a composição sai de um hash fixo, não da RNG da partida.
//
// - Cada vão entre duas arenas seguidas maior que VAO_MAX (em px lógicos de câmera) ganha escaramuças espaçadas por
//   igual, até nenhum trecho passar de VAO_MAX (≈ 5,5 s andando a 88 px/s, ≈ 2,9 s correndo).
// - Tamanho cresce pelo mapa: 2 zumbis no começo → 5 perto do chefe. A força de cada zumbi segue zMult da arena que
//   veio antes (data/balance.ts), então a curva do mapa vale aqui também.
// - Zumbis: só os comuns que já aparecem nas ondas da área onde a luta acontece (mesmo id/nome; sem chefes). Área sem
//   ondas comuns (arena só de chefe) usa a área anterior.
import { hsh } from '../../core/rng';
import { ZOMBIES, type ZombieId } from '../zombies';
import type { MapDef } from './index';

/** Largura da tela em px lógicos (world.W). */
export const TELA_W = 384;
/** Comprimento padrão de uma área em px lógicos (DEF.len 768 × SC 3 nos cenários); exceções em MapDef.areaLen. */
export const AREA_LEN = 2304;
/** Velocidades do líder no manual (fighter.ts: MANUAL_X e MANUAL_X × RUN_K), só pra medir o tempo dos trechos. */
export const VEL_ANDAR = 88, VEL_CORRER = 88 * 1.9;
/** Maior trecho de câmera sem luta (px lógicos). */
export const VAO_MAX = 520;
/** Escaramuça: 2 zumbis no começo do mapa, até ESC_MAX perto do chefe. */
export const ESC_MIN = 2, ESC_MAX = 5;
/** Loot da escaramuça: fração do loot de uma arena por zumbi (arena ≈ 4,5 zumbis = 1). Fica abaixo da arena por zumbi. */
export const ESC_LOOT_Z = 0.12;

export interface AreaGeo { id: string; x0: number; x1: number }
export interface ArenaGeo { cam: number; areaId: string }
export interface EscDef {
  /** câmera que dispara a luta (a câmera trava aqui até limpar) */
  cam: number;
  areaId: string;
  /** índice da arena logo antes (força dos zumbis = zMult dessa arena) */
  ai: number;
  /** índice da escaramuça no mapa (0..N-1) */
  i: number;
  list: ZombieId[];
}

/** Geometria das áreas a partir dos dados do mapa (mesma ordem das ondas = ordem dos cenários). */
export function geoMapa(map: MapDef): AreaGeo[] {
  let acc = 0;
  return Object.keys(map.ondas).map((id) => {
    const len = map.areaLen?.[id] ?? AREA_LEN, a = { id, x0: acc, x1: acc + len };
    acc += len;
    return a;
  });
}

/** Câmera de cada arena (mesma conta do director.buildArenas). */
export function arenasGeo(map: MapDef, areas: AreaGeo[], W = TELA_W): ArenaGeo[] {
  const pos = map.arenaPos ?? {}, out: ArenaGeo[] = [];
  for (const A of areas) {
    const rels = pos[A.id] ?? [0.5, 1], len = A.x1 - A.x0;
    (map.ondas[A.id] ?? []).forEach((_, k) => out.push({ cam: Math.max(A.x0, Math.min(A.x1 - W, Math.round(A.x0 + (rels[k] ?? 1) * len - W / 2))), areaId: A.id }));
  }
  return out.sort((a, b) => a.cam - b.cam);
}

const comuns = (map: MapDef, id: string): ZombieId[] => (map.ondas[id] ?? []).flat().filter((k) => ZOMBIES[k] && !ZOMBIES[k].boss);
const seedMapa = (id: string): number => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h % 9973); };

/** Posições, áreas e composição das escaramuças do mapa. `arenas` em ordem de câmera. */
export function planoEscaramucas(map: MapDef, areas: AreaGeo[], arenas: ArenaGeo[], W = TELA_W): EscDef[] {
  const pts: { cam: number; ai: number }[] = [];
  for (let a = 0; a + 1 < arenas.length; a++) {
    const g = arenas[a + 1].cam - arenas[a].cam, c = Math.ceil(g / VAO_MAX) - 1;
    for (let j = 1; j <= c; j++) pts.push({ cam: Math.round(arenas[a].cam + (g * j) / (c + 1)), ai: a });
  }
  const N = pts.length, s0 = seedMapa(map.id);
  const out: EscDef[] = [];
  pts.forEach((p, i) => {
    const mid = p.cam + W / 2;
    let ix = areas.findIndex((A) => mid >= A.x0 && mid < A.x1);
    if (ix < 0) ix = areas.length - 1;
    const areaId = areas[ix].id;
    let pool = comuns(map, areaId);
    for (let b = ix - 1; !pool.length && b >= 0; b--) pool = comuns(map, areas[b].id);
    if (!pool.length) return;
    const f = N > 1 ? i / (N - 1) : 0;
    const n = Math.min(ESC_MAX, ESC_MIN + Math.floor(f * (ESC_MAX - ESC_MIN + 1)));
    const list: ZombieId[] = [];
    for (let z = 0; z < n; z++) list.push(pool[Math.floor(hsh(s0 + i * 17 + z * 5.3) * pool.length)]);
    out.push({ cam: p.cam, areaId, ai: p.ai, i, list });
  });
  return out;
}

/** Escaramuças do mapa com a geometria dos dados (simulador e testes). Mapa com `rota`: só corredores curtos. */
export const escaramucasDoMapa = (map: MapDef): EscDef[] => {
  if (map.rota?.length) return planoCorredores(map).filter((c) => c.surpresa === 'emboscada').map((c) => ({ cam: c.i * VAO_ROTA, areaId: c.areaId, ai: c.i, i: c.i, list: c.list }));
  const g = geoMapa(map); return planoEscaramucas(map, g, arenasGeo(map, g));
};

// ---------------- mapas redesenhados (MapDef.rota): corredor curto entre arenas ----------------
// Nada de escaramuça longa: entre duas arenas da rota o caminho tem no máximo VAO_ROTA px de câmera (≈ 3,4 s andando,
// ≈ 1,8 s correndo). Trecho maior é pulado (o motor faz um corte rápido de tela, estilo Cosmic Invasion). Cada corredor
// traz UMA surpresa: item no chão (cura), quebrável (caixote com fichas) ou emboscada pequena (2–3 comuns da arena seguinte).

/** Maior caminho de câmera entre duas arenas da rota (px lógicos). */
export const VAO_ROTA = 300;
export type Surpresa = 'item' | 'quebravel' | 'emboscada';
export interface CorredorDef {
  /** índice do corredor = índice da arena de onde ele sai (vai da arena i à i+1) */
  i: number;
  /** área da arena seguinte */
  areaId: string;
  surpresa: Surpresa;
  /** zumbis da emboscada (vazio nas outras surpresas) */
  list: ZombieId[];
}

/** Uma surpresa por corredor; mesma rota = mesmas surpresas (hash fixo do id do mapa). */
export function planoCorredores(map: MapDef): CorredorDef[] {
  const R = map.rota ?? [], s0 = seedMapa(map.id), out: CorredorDef[] = [];
  const ORDEM: Surpresa[] = ['quebravel', 'emboscada', 'item', 'emboscada', 'quebravel', 'item'];
  for (let i = 0; i + 1 < R.length; i++) {
    const nx = R[i + 1];
    let surpresa = ORDEM[(i + (s0 % ORDEM.length)) % ORDEM.length];
    const pool = nx.ondas.flatMap((o) => o.zumbis).filter((k) => ZOMBIES[k] && !ZOMBIES[k].boss);
    if (surpresa === 'emboscada' && !pool.length) surpresa = 'quebravel';
    const list: ZombieId[] = [];
    if (surpresa === 'emboscada') { const n = 2 + (i >= 3 ? 1 : 0); for (let z = 0; z < n; z++) list.push(pool[Math.floor(hsh(s0 + i * 13 + z * 7.1) * pool.length)]); }
    out.push({ i, areaId: nx.area, surpresa, list });
  }
  return out;
}

/** Trechos de câmera sem luta entre pontos de luta seguidos (arenas e, se dadas, escaramuças). */
export function trechos(arenas: ArenaGeo[], escs: { cam: number; areaId: string }[] = []): { de: string; ate: string; px: number }[] {
  const pts = [...arenas, ...escs].sort((a, b) => a.cam - b.cam), out: { de: string; ate: string; px: number }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) out.push({ de: pts[i].areaId, ate: pts[i + 1].areaId, px: pts[i + 1].cam - pts[i].cam });
  return out;
}
