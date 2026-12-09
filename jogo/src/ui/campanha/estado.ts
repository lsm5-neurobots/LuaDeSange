// Campanha (seleção de destino da expedição): lógica pura dos nós da rota, sem DOM nem arte.
// Tudo sai dos dados (MAPS, ORDEM_MAPAS, recrutasDoMapa, balance): mapa novo de live-ops entra sozinho na rota,
// encaixado depois do mapa que ele `requer`.
import type { MapDef } from '../../data/maps';
import { ZOMBIES, type ZombieId } from '../../data/zombies';
import { recrutasDoMapa, type CharId } from '../../data/elenco';
import {
  lootMapa, recrutaChanceChefe, PROJETO_1A_VITORIA, RECRUTA_PITY_GARANTIA, LUA_LOOT_MUL, LUA_XP_MUL,
} from '../../data/balance';

/** Só o que a campanha lê do save (GameState cabe aqui; os testes montam o mínimo). */
export interface SaveCampanha {
  vencidos?: string[];
  vitorias: number;
  derrotados?: Record<string, number>;
  statsMapa?: Record<string, { vit: number }>;
  melhorArea?: number;
  recrutaPity?: Record<string, number>;
  elenco?: Partial<Record<string, { lv: number } | undefined>>;
  lider?: string;
  parceiro?: string | null;
  ultimoMapa?: string;
}

export type EstadoNo = 'bloqueado' | 'construcao' | 'disponivel' | 'atual' | 'vencido';

export interface NoCampanha {
  id: string;
  /** posição na rota (0 = primeiro destino) */
  idx: number;
  estado: EstadoNo;
  /** pode partir para lá agora */
  jogavel: boolean;
  vencido: boolean;
  /** 0..3: vencido · 3+ vitórias · bestiário do mapa completo */
  estrelas: number;
  vitorias: number;
  /** nome do mapa que falta vencer (bloqueado) */
  requerNome: string | null;
  chefe: ZombieId | null;
  mini: ZombieId | null;
  /** já enfrentou (abateu ao menos uma vez) */
  chefeVisto: boolean;
  miniVisto: boolean;
  zumbis: { total: number; vistos: number };
}

/** Rota da campanha: primeiro a ordem oficial (ORDEM_MAPAS), depois os mapas que ela não lista, cada um logo
 *  depois do mapa que ele requer (ou no fim, se não requer nada / requer um que não existe). */
export function ordemCampanha(maps: Record<string, MapDef>, ordem: readonly string[]): MapDef[] {
  const out: MapDef[] = ordem.filter((id) => maps[id]).map((id) => maps[id]);
  const resto = Object.values(maps).filter((m) => !out.includes(m));
  // vários passes: um mapa extra pode requerer outro extra
  for (let guard = 0; resto.length && guard < 64; guard++) {
    for (let i = 0; i < resto.length; i++) {
      const m = resto[i], at = m.requer ? out.findIndex((x) => x.id === m.requer) : -1;
      const reqExiste = !!(m.requer && maps[m.requer]);
      if (at >= 0) {
        // depois do requerido e de quem já foi encaixado depois dele requerendo o mesmo
        let j = at + 1;
        while (j < out.length && out[j].requer === m.requer && !ordem.includes(out[j].id)) j++;
        out.splice(j, 0, m); resto.splice(i--, 1);
      } else if (!reqExiste) { out.push(m); resto.splice(i--, 1); }
    }
  }
  return out.concat(resto);
}

/** Mesma regra de liberação de sempre: livre sem requisito, ou com o requisito vencido (Marco Zero aceita vitória antiga). */
export const mapaLivre = (s: SaveCampanha, m: MapDef): boolean =>
  !m.requer || (s.vencidos ?? []).includes(m.requer) || (m.requer === 'marco_zero' && s.vitorias > 0);

/** Zumbis do mapa na ordem em que aparecem: comuns, depois mini boss, depois chefe. */
export function zumbisDoMapa(m: MapDef): ZombieId[] {
  const seen: ZombieId[] = [];
  for (const area of Object.values(m.ondas)) for (const wave of area ?? []) for (const k of wave) if (ZOMBIES[k as ZombieId] && !seen.includes(k as ZombieId)) seen.push(k as ZombieId);
  const rank = (k: ZombieId) => (ZOMBIES[k].boss === 'chefe' ? 2 : ZOMBIES[k].boss === 'mini' ? 1 : 0);
  return seen.sort((a, b) => rank(a) - rank(b));
}

export function estrelasMapa(s: SaveCampanha, m: MapDef): number {
  if (!(s.vencidos ?? []).includes(m.id)) return 0;
  const vit = s.statsMapa?.[m.id]?.vit ?? 0;
  const zs = zumbisDoMapa(m), todos = zs.length > 0 && zs.every((k) => (s.derrotados?.[k] ?? 0) > 0);
  return 1 + (vit >= 3 ? 1 : 0) + (todos ? 1 : 0);
}

/**
 * Estado de cada nó da rota. `pronto(m)` = a arte do cenário existe (sem arte = "em construção").
 * "atual" = o próximo destino da campanha (primeiro jogável ainda não vencido); com tudo vencido, nenhum.
 */
export function nosCampanha(s: SaveCampanha, rota: MapDef[], pronto: (m: MapDef) => boolean): NoCampanha[] {
  const venc = s.vencidos ?? [];
  const nos = rota.map((m, idx): NoCampanha => {
    const livre = mapaLivre(s, m), ok = pronto(m), vencido = venc.includes(m.id);
    const zs = zumbisDoMapa(m);
    const chefe = zs.find((k) => ZOMBIES[k].boss === 'chefe') ?? null, mini = zs.find((k) => ZOMBIES[k].boss === 'mini') ?? null;
    const visto = (k: ZombieId | null) => !!k && (s.derrotados?.[k] ?? 0) > 0;
    const estado: EstadoNo = !livre ? 'bloqueado' : !ok ? 'construcao' : vencido ? 'vencido' : 'disponivel';
    return {
      id: m.id, idx, estado, jogavel: livre && ok, vencido,
      estrelas: estrelasMapa(s, m), vitorias: s.statsMapa?.[m.id]?.vit ?? 0,
      requerNome: !livre && m.requer ? rota.find((x) => x.id === m.requer)?.nome ?? m.requer : null,
      chefe, mini, chefeVisto: visto(chefe), miniVisto: visto(mini),
      zumbis: { total: zs.length, vistos: zs.filter((k) => visto(k)).length },
    };
  });
  const atual = nos.find((n) => n.estado === 'disponivel');
  if (atual) atual.estado = 'atual';
  return nos;
}

/** Até onde a rota está revelada: índice do último nó jogável (os trechos até ele aparecem). */
export const rotaRevelada = (nos: NoCampanha[]): number => {
  let r = 0;
  nos.forEach((n, i) => { if (n.jogavel || n.vencido) r = i; });
  return r;
};

/** Destino selecionado ao abrir: o último mapa jogado, se jogável; senão o atual; senão o primeiro jogável. */
export function selecaoInicial(s: SaveCampanha, nos: NoCampanha[]): string {
  const u = nos.find((n) => n.id === s.ultimoMapa && n.jogavel);
  return (u ?? nos.find((n) => n.estado === 'atual') ?? nos.find((n) => n.jogavel) ?? nos[0])?.id ?? '';
}

/** Próximo nó na rota (setas): anda em `d`, sem passar do começo/fim. Nós bloqueados também podem ser vistos. */
export function vizinho(nos: NoCampanha[], id: string, d: 1 | -1): string {
  const i = nos.findIndex((n) => n.id === id);
  if (i < 0) return nos[0]?.id ?? id;
  return nos[Math.max(0, Math.min(nos.length - 1, i + d))].id;
}

// ---------------- poder do time × dificuldade ----------------
export type Dificuldade = 'facil' | 'justo' | 'dificil' | 'mortal';
export const DIF_NOME: Record<Dificuldade, string> = { facil: 'Tranquilo', justo: 'Na medida', dificil: 'Puxado', mortal: 'Mortal' };

/** Poder do time = nível médio de líder e parceiro (o pet não entra). */
export function poderTime(s: SaveCampanha): number {
  const lv = (id: string | null | undefined) => (id ? s.elenco?.[id]?.lv ?? 0 : 0);
  const a = lv(s.lider), b = s.parceiro ? lv(s.parceiro) : 0;
  return Math.max(1, Math.round(b ? (a + b) / 2 : a));
}
export function dificuldade(poder: number, recomendado: number): Dificuldade {
  const d = poder - recomendado;
  return d >= 3 ? 'facil' : d >= 0 ? 'justo' : d >= -3 ? 'dificil' : 'mortal';
}

// ---------------- recrutas do chefe ----------------
export interface RecrutaNo {
  id: CharId;
  nome: string;
  recrutado: boolean;
  /** é o próximo a chegar ao vencer este chefe */
  proximo: boolean;
  /** vitórias que já falharam a rolagem (pity) */
  falhas: number;
  garantido: boolean;
  /** faixa de chance na próxima vitória (pior e melhor desempenho), já com pity e Lua */
  chanceMin: number;
  chanceMax: number;
}
export function recrutasNo(s: SaveCampanha, mapId: string, lua: boolean): RecrutaNo[] {
  const falhas = Math.max(0, s.recrutaPity?.[mapId] ?? 0);
  const ch = (bom: boolean) => recrutaChanceChefe({
    vidaRecruta: bom ? 1 : 0, vidaSquad: bom ? 1 : 0, tempoChefe: bom ? 0 : 999, comboMax: bom ? 999 : 0, quedas: bom ? 0 : 9,
    danoRecebido: bom ? 0 : 1, golpesVariados: bom ? 99 : 0, recrutaCaiu: !bom, lua, falhas,
  });
  const lo = ch(false), hi = ch(true);
  let achouProx = false;
  return recrutasDoMapa(mapId).map((c) => {
    const recrutado = !!s.elenco?.[c.id];
    const proximo = !recrutado && !achouProx;
    if (proximo) achouProx = true;
    return {
      id: c.id, nome: c.nome, recrutado, proximo, falhas: proximo ? falhas : 0,
      garantido: proximo && falhas >= RECRUTA_PITY_GARANTIA, chanceMin: lo.chance, chanceMax: hi.chance,
    };
  });
}

// ---------------- recompensas ----------------
export interface RecompensaNo { fichasVitoria: number; fragVitoria: number; fichasArena: number; fichasMini: number; projetoChance: number; projeto1a: number; luaMul: number; luaXp: number }
export function recompensasNo(s: SaveCampanha, mapId: string, lua: boolean): RecompensaNo {
  const L = lootMapa(mapId), venceu = (s.vencidos ?? []).includes(mapId);
  return {
    fichasVitoria: L.vitoria.fichas ?? 0, fragVitoria: L.vitoria.fragmento_lunar ?? 0,
    fichasArena: L.porArena.fichas ?? 0, fichasMini: L.miniBoss.fichas ?? 0,
    projetoChance: L.projeto, projeto1a: venceu ? 0 : PROJETO_1A_VITORIA,
    luaMul: lua ? LUA_LOOT_MUL : 1, luaXp: lua ? LUA_XP_MUL : 1,
  };
}

/** Melhor área: vencido = todas; o destino atual = recorde do save (melhorArea); demais = 0. */
export function melhorAreaNo(s: SaveCampanha, no: NoCampanha, areas: number): number {
  if (no.vencido) return areas;
  if (no.estado === 'atual') return Math.min(areas, Math.max(0, s.melhorArea ?? 0));
  return 0;
}

// ---------------- rota que se desenha ----------------
/** Quantos trechos da rota animar desde a última visita (vencidos antes → agora). Sem registro = nada a animar. */
export function trechosNovos(vistoAntes: number | null, vencidosAgora: number): { de: number; ate: number } | null {
  if (vistoAntes == null || !Number.isFinite(vistoAntes) || vencidosAgora <= vistoAntes) return null;
  return { de: Math.max(0, vistoAntes), ate: vencidosAgora };
}
