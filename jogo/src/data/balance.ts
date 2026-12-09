// BALANCEAMENTO (fonte única): força dos zumbis por MAPA e por ARENA, curva de XP e stats dos lutadores do squad
// (vida, dano, esquiva, velocidade com nível, nota e atributos). Usado pelo motor (expedition/combat.ts → mkZ,
// expedition/fighter.ts), pela ficha do Hub (game/atributos.ts) e pelas recompensas (game/rewards.ts).
// Ferramenta de ajuste: `npx vite-node tools/balance.ts`.
// Doc: mecanicas2.html, seção "Balanceamento e curva de progressão".
//
// Regra: a dificuldade NÃO depende dos dias corridos.
// Cada mapa tem uma curva própria de "ameaça" k (multiplica vida × dano dos zumbis comuns): começa em `ini` na
// 1ª arena e cresce em progressão geométrica até `fim` na última arena antes do chefe. Vida e dano recebem √k cada
// (metade da curva vai pra vida, metade pro dano). Mini boss e chefe usam o k da arena deles × `mini`/`chefe`.
// Meta (jogador típico, tools/balance.ts; mapas com rota curta, DESIGN-MAPAS.md): Marco Zero em ~12 expedições (~1 h de jogo),
// Pantanal na ~46ª expedição (~3,3 h de jogo; uma vitória dura ~5–7 min no simulador). O calendário (energia) não mudou.
import { MAPS, type MapDef } from './maps';
import type { EliteMod, MapaRedesenho } from './maps/encontros';
import type { Bag } from './resources';
import type { WeaponFamily } from './weapons';
import type { GolpeId } from './golpes';

export interface EscalaMapa {
  /** ameaça (vida × dano) na 1ª arena */
  ini: number;
  /** ameaça na última arena (o chefe fica nela) */
  fim: number;
  /** multiplicador extra de ameaça do mini boss e do chefe */
  mini: number;
  chefe: number;
  /** XP por abate × este fator (mapas seguintes rendem mais) */
  xp: number;
}

export const ESCALA: Record<string, EscalaMapa> = {
  // economia de fichas + XP 15·lv² (nov/2026): ajustado no simulador (busca binária em ini/fim por mapa) pra o jogador
  // típico vencer o Marco Zero em ~10 expedições (~1,7 h) e cada mapa seguinte em mais ~6 (~1–1,3 h).
  // Antes: MZ 0.18/20 · OL 13/135 · PE 30/140 · VP 55/245 · LA 86/340 · AM 135/620 · PA 215/740 (XP 150·lv²).
  // REDESENHO DE MAPAS (2026-11-26, DESIGN-MAPAS.md): rota curta (6 arenas + chefe, ~4 min) → a curva vai de `ini` na 1ª
  // Arena da rota a `fim` no chefe (nArenas = rota.length). Menos zumbis por expedição: XP por abate (×2–2,1) e
  // LOOT_MAPA.porArena (×6–7, agora por Arena da rota e não por onda) subiram pra manter ~12 expedições no MZ e ~49 no Pantanal.
  // Antes do redesenho: MZ 0.29/32 xp 1 · OL 4.6/48 xp 1.6 · PE 14/65 xp 2.4 · VP 65/290 xp 3.4 · LA 75/295 xp 4.6 ·
  // AM 140/650 xp 6 · PA 280/960 xp 7.6.
  marco_zero: { ini: 0.35, fim: 60, mini: 0.15, chefe: 0.35, xp: 1.8 },
  olinda: { ini: 4.6, fim: 56, mini: 0.6, chefe: 0.5, xp: 3.2 },
  pelourinho: { ini: 14, fim: 65, mini: 0.6, chefe: 0.55, xp: 5 },
  veropeso: { ini: 65, fim: 310, mini: 0.6, chefe: 0.58, xp: 7.2 },
  lapa: { ini: 95, fim: 400, mini: 0.6, chefe: 0.58, xp: 9.5 },
  amazonia: { ini: 140, fim: 850, mini: 0.43, chefe: 0.44, xp: 12.5 },
  pantanal: { ini: 280, fim: 880, mini: 0.39, chefe: 0.36, xp: 16 },
};
const PADRAO: EscalaMapa = { ini: 1, fim: 1, mini: 1, chefe: 1, xp: 1 };

/** Redesenho do mapa (rota de arenas), se o mapa tiver. */
export const rotaDoMapa = (m: MapDef | undefined): MapaRedesenho | null => {
  const r = m as (MapDef & Partial<MapaRedesenho>) | undefined;
  return r?.rota?.length && r.areasRota ? (r as MapDef & MapaRedesenho) : null;
};

/** Nº de arenas da curva: mapa com rota = nº de Arenas da rota (chefe incluso; `ai` = índice da Arena na rota, todas as
 *  ondas da Arena usam o mesmo `ai`); mapa antigo = nº de ondas (cada onda era uma arena). */
const nArenas = (mapId: string): number => {
  const m = MAPS[mapId], r = rotaDoMapa(m);
  if (r) return r.rota.length;
  return m ? Object.values(m.ondas).reduce((a, w) => a + w.length, 0) : 1;
};

/** Modificador de elite (Onda.elite / Arena.elite.mod, a partir da 3ª arena): multiplica vida, dano e velocidade de 1 zumbi
 *  por cima de zMult; o efeito especial (escudo frontal, explosão ao morrer, regeneração fora de combo, tamanho) é do motor.
 *  Elite solta avulso × ELITE_FICHAS_FRAC. */
export const ELITE_MUL: Record<EliteMod, { hp: number; dmg: number; vel: number }> = {
  // espelho de expedition/encontros/eliteMod.ts → ELITE (o motor é a fonte; o simulador usa esta cópia)
  blindado: { hp: 2.6, dmg: 1, vel: 0.9 },
  veloz: { hp: 1.3, dmg: 1.1, vel: 1.55 },
  explosivo: { hp: 1.4, dmg: 1.1, vel: 1 },
  regenera: { hp: 1.8, dmg: 1, vel: 1 },
  gigante: { hp: 3, dmg: 1.6, vel: 0.8 },
  furioso: { hp: 1.6, dmg: 1.7, vel: 1.25 },
};
/** Elite morto solta `LootMapa.avulso` × isto em fichas. */
export const ELITE_FICHAS_FRAC = 0.6;

/** Ameaça k (vida × dano) da arena `ai` (0 = primeira) do mapa. */
export function ameaca(mapId: string, ai: number, boss: 'mini' | 'chefe' | null | undefined = null): number {
  const e = ESCALA[mapId] ?? PADRAO, n = nArenas(mapId);
  const f = n > 1 ? Math.max(0, Math.min(1, ai / (n - 1))) : 0;
  const k = e.ini * Math.pow(e.fim / e.ini, f);
  return k * (boss === 'chefe' ? e.chefe : boss === 'mini' ? e.mini : 1);
}

/** Multiplicadores de vida e de dano de um zumbi nessa arena (√k cada). */
/** Onboarding: na 1ª expedição do save os zumbis têm esta fração da vida e do dano (o herói nv1 vai até ~metade do mapa). */
export const PRIMEIRA_FACIL = 0.35;

export function zMult(mapId: string, ai: number, boss: 'mini' | 'chefe' | null | undefined = null): { hp: number; dmg: number } {
  const r = Math.sqrt(ameaca(mapId, ai, boss));
  return { hp: r, dmg: r };
}

// ---------------- XP ----------------
/** XP pra passar do nível lv pro lv+1: 15 × lv² (nv 2 = 60 · nv 10 = 1.500 · nv 20 = 6.000). Era 150 × lv² na era idle. */
export const XP_K = 15;
export const xpToNext = (lv: number) => XP_K * lv * lv;
/** XP de um abate nesse mapa. */
export const xpAbate = (mapId: string, base: number) => Math.round(base * (ESCALA[mapId]?.xp ?? 1));

// ---------------- lutadores do squad (fonte única: motor e ficha do Hub) ----------------
/** Efeito de cada ponto de atributo. Força: dano. Vida: vida máxima. Agilidade: esquiva (somada) e velocidade. */
export const ATTR_EFEITO = { forca: 0.04, vida: 0.05, agiEsquiva: 0.02, agiVel: 0.015 } as const;
/** Pontos de atributo de um membro (forca/vida/agilidade). */
export interface AttrPts { forca?: number; vida?: number; agilidade?: number }

/** Multiplicadores que os atributos dão ao lutador. */
export function attrMul(a: AttrPts | undefined): { dano: number; vida: number; esquiva: number; vel: number } {
  const f = a?.forca ?? 0, v = a?.vida ?? 0, g = a?.agilidade ?? 0;
  return { dano: 1 + ATTR_EFEITO.forca * f, vida: 1 + ATTR_EFEITO.vida * v, esquiva: ATTR_EFEITO.agiEsquiva * g, vel: 1 + ATTR_EFEITO.agiVel * g };
}

/** Teto da chance de esquiva automática. */
export const ESQUIVA_MAX = 0.85;

/** Vida máxima: (90 + 22 por nível) × bônus de vida da expedição × nota × atributo vida. */
export const vidaMaxLutador = (lv: number, gradeMul: number, bonusVida = 1, attrs?: AttrPts): number =>
  (90 + 22 * (lv - 1)) * bonusVida * gradeMul * attrMul(attrs).vida;
/** Multiplicador de dano do lutador (nível × nota × atributo força). Multiplica arma, golpes especiais e bônus. */
export const danoMulLutador = (lv: number, gradeMul: number, attrs?: AttrPts): number =>
  (1 + 0.16 * (lv - 1)) * gradeMul * attrMul(attrs).dano;
/** Chance de esquiva automática: 15% + 3,5% por nível + bônus da expedição + agilidade (teto ESQUIVA_MAX). */
export const esquivaLutador = (lv: number, bonusEsquiva = 0, attrs?: AttrPts): number =>
  Math.min(ESQUIVA_MAX, 0.15 + 0.035 * lv + bonusEsquiva + attrMul(attrs).esquiva);
/** Multiplicador de velocidade de movimento (1 = base). */
export const velLutador = (attrs?: AttrPts): number => attrMul(attrs).vel;

// ---------------- Lua de Sangue: formas, fúria e recompensa (fonte única) ----------------
// Expedição INICIADA entre 18:00 e 23:59 (hora local do jogador, game/worldClock.luaDeSangueEm) é noite de Lua de Sangue
// do começo ao fim. Forma dos zumbis comuns: sorteio por zumbi (expedition/combat.formFor → rnd(), semeado no replay).
// Multiplicadores de cada forma em expedition/world.FMUL (enluarado 1,3× vida · plenilunar 1,6× vida e 1,5× dano).
//  · normal: comum 90 · enluarado 8 · plenilunar 2   → vida média ×1,04 · dano ×1,01
//  · lua:    comum 40 · enluarado 42 · plenilunar 18 → vida média ×1,23 · dano ×1,09 (antes: 30/45/25 em janelas de 30 min)
export type FormaComum = 'comum' | 'enluarado' | 'plenilunar';
export const FORMA_CHANCE: Record<'normal' | 'lua', Record<FormaComum, number>> = {
  normal: { comum: 0.9, enluarado: 0.08, plenilunar: 0.02 },
  lua: { comum: 0.4, enluarado: 0.42, plenilunar: 0.18 },
};
/** Forma de um zumbi comum a partir de um número 0..1 (r < enluarado → enluarado; depois plenilunar; resto comum). */
export function formaPorSorteio(lua: boolean, r: number): FormaComum {
  const c = FORMA_CHANCE[lua ? 'lua' : 'normal'];
  if (r < c.enluarado) return 'enluarado';
  if (r < c.enluarado + c.plenilunar) return 'plenilunar';
  return 'comum';
}
/** Mini boss e chefe entram em FÚRIA abaixo desta fração da vida (na Lua de Sangue, mais cedo). */
export const FURIA_HP: Record<'normal' | 'lua', number> = { normal: 0.5, lua: 0.65 };
/** Recompensa extra da noite de Lua de Sangue: loot das arenas (expedition/pickups) e XP da expedição (game/rewards). */
export const LUA_LOOT_MUL = 1.3;
export const LUA_XP_MUL = 1.2;

// =====================================================================================================================
// ECONOMIA (fonte única de preços e de loot). Uma moeda comum e um recurso raro:
//  · FICHAS (ficha de orelhão): sai de tudo (abates, arenas, escaramuças, vasculhar, baús, mini boss, chefe, vitória,
//    conquistas) e paga tudo (Oficina, golpes, mercado).
//  · FRAGMENTO LUNAR: só de chefe, mini boss (a partir de Olinda), vitória e conquistas altas. Paga o topo:
//    raridade lunar, forja lunar ★6–★10, golpes nv 4–5 e os golpes lunares.
// Loop: cada volta ao Hub deve render o bastante para 1–3 compras (forja, golpe, kit), e a 1ª vitória de cada mapa dá
// um projeto (raridade nova) — "você volta mais forte". Simulador: tools/balanceSim.ts · relatório: tools/balance.ts.
// =====================================================================================================================

/** Save novo começa com isto (dá pro 1º kit ou a 1ª forja). */
export const RES_INICIAL: Bag = { fichas: 25, fragmento_lunar: 0 };
/** Cada item de vasculhar/baú (1 unidade do objeto) vale isto em fichas. */
export const FICHAS_POR_ITEM = 2;
/** Cair na expedição (sem recuar) perde esta fração do loot. A 1ª saída do save e o recuo guardam tudo. */
export const PERDA_AO_CAIR = 0.5;
/** 1ª vitória em cada mapa: projetos garantidos da família da arma do líder. */
export const PROJETO_1A_VITORIA = 1;

/** Loot por mapa. `porArena` = fichas por ARENA concluída (× (1 + 0,06·arena) × sorteio 0,6–1,4 no motor). Mapa com rota
 *  (redesenho 2026-11-26): uma vez por Arena da rota, com todas as ondas dela; `arena` = índice na rota. Antes do redesenho
 *  (por onda): MZ 5 · OL 7 · PE 8 · VP 9 · LA 10 · AM 11 · PA 12. Desafios (MapaRedesenho.desafios) pagam o prêmio só na 1ª vez;
 *  baú de sala secreta também (por save).
 *  `vitoria`/`miniBoss` = prêmio fixo; `projeto` = chance base de projeto num baú (×0,6 comum · ×1,6 militar). */
export interface LootMapa {
  porArena: Bag; vitoria: Bag; miniBoss: Bag; projeto: number;
  /** fichas-base dos drops AVULSOS (elite ×0,6, barril/quebrável ×0,3, ladrão da perseguição...): a escala do antigo
   *  porArena por onda. Use isto, não porArena, para drop fora do loot da Arena (senão sai ~6× maior). */
  avulso: number;
}
export const LOOT_MAPA: Record<string, LootMapa> = {
  marco_zero: { porArena: { fichas: 30 }, vitoria: { fichas: 60, fragmento_lunar: 1 }, miniBoss: { fichas: 20 }, projeto: 0.12, avulso: 5 },
  olinda: { porArena: { fichas: 45 }, vitoria: { fichas: 90, fragmento_lunar: 2 }, miniBoss: { fichas: 30, fragmento_lunar: 1 }, projeto: 0.13, avulso: 7 },
  pelourinho: { porArena: { fichas: 52 }, vitoria: { fichas: 110, fragmento_lunar: 3 }, miniBoss: { fichas: 35, fragmento_lunar: 1 }, projeto: 0.15, avulso: 8 },
  veropeso: { porArena: { fichas: 60 }, vitoria: { fichas: 130, fragmento_lunar: 4 }, miniBoss: { fichas: 40, fragmento_lunar: 1 }, projeto: 0.17, avulso: 9 },
  lapa: { porArena: { fichas: 68 }, vitoria: { fichas: 150, fragmento_lunar: 5 }, miniBoss: { fichas: 45, fragmento_lunar: 1 }, projeto: 0.19, avulso: 10 },
  amazonia: { porArena: { fichas: 75 }, vitoria: { fichas: 170, fragmento_lunar: 6 }, miniBoss: { fichas: 50, fragmento_lunar: 1 }, projeto: 0.2, avulso: 11 },
  pantanal: { porArena: { fichas: 82 }, vitoria: { fichas: 190, fragmento_lunar: 6 }, miniBoss: { fichas: 55, fragmento_lunar: 1 }, projeto: 0.2, avulso: 12 },
};
export const lootMapa = (mapId: string): LootMapa => LOOT_MAPA[mapId] ?? LOOT_MAPA.marco_zero;

// ---------------- Oficina (arma) ----------------
/** Fabricar a comum. Evoluir até a raridade i custa base × ARMA_TIER_MUL[i] (+ fragmentos na lunar). */
export const ARMA_BASE: Record<WeaponFamily, number> = { bastao: 20, pistola: 40, laser: 65, facao: 20 };
export const ARMA_TIER_MUL = [1, 3, 7, 14];
export const ARMA_LUNAR_FRAG: Record<WeaponFamily, number> = { bastao: 2, pistola: 3, laser: 3, facao: 2 };
/** Projetos gastos para subir até cada raridade (comum, incomum, raro, lunar). */
export const PROJETOS_POR_TIER = [0, 1, 2, 4];
/** Forja ★nv→★nv+1 (até ★5): FORJA_K × nv × (1 + FORJA_TIER × raridade) × família. */
export const FORJA_K = 14;
export const FORJA_TIER = 0.6;
export const FORJA_FAM: Record<WeaponFamily, number> = { bastao: 0.8, pistola: 1, laser: 1.3, facao: 0.8 };
/** Forja lunar ★5→★10 (só arma lunar): degrau k = 1..5 custa FORJA_LUNAR × k fichas + ⌈k/2⌉ fragmentos. */
export const FORJA_LUNAR = 300;

// ---------------- golpes especiais ----------------
/** Nível n custa fichas × n; fragmentos: `frag` fixo por nível + (n − 3) a partir do nv 4. */
export const GOLPE_PRECO: Record<GolpeId, { fichas: number; frag?: number }> = {
  meia_lua: { fichas: 16 }, grito_frevo: { fichas: 20 }, benzedura: { fichas: 24 }, mao_trovao: { fichas: 28 },
  tiro_laser: { fichas: 34 }, corte_lunar: { fichas: 38, frag: 1 }, baque_virado: { fichas: 38 }, esfera_espiral: { fichas: 44, frag: 1 },
};

// ---------------- mercado (feira de troca) ----------------
export const MERCADO_PRECO: Record<string, Bag> = {
  kit_cura: { fichas: 12 }, presente: { fichas: 15 }, adrenalina: { fichas: 20 }, colete: { fichas: 18 },
  arma_bastao: { fichas: 20 }, arma_pistola: { fichas: 45 }, arma_laser: { fichas: 75, fragmento_lunar: 1 },
  planta_bastao: { fichas: 45 }, planta_pistola: { fichas: 65 }, planta_laser: { fichas: 95 },
};

// ---------------- conquistas ----------------
/** Prêmio por nível da conquista (0, 1, 2). */
export const CONQ_PREMIO: Bag[] = [{ fichas: 30 }, { fichas: 80, fragmento_lunar: 1 }, { fichas: 200, fragmento_lunar: 3 }];

// ---------------- recrutas de apoio (bônus econômicos) ----------------
export const BONUS_RECRUTA = {
  /** catadora: +fichas das expedições */ catadora: 0.15,
  /** lenhador: +fichas das expedições (soma com a catadora) */ lenhador: 0.1,
  /** serralheiro: fabricar/evoluir arma mais barato */ serralheiro: 0.15,
  /** pedreira: forja de força mais barata */ pedreira: 0.15,
  /** agricultor: mercado mais barato */ agricultor: 0.15,
} as const;

// ---------------- atributos ----------------
/** Redistribuir os pontos de atributo de um membro custa isto (nível do membro × fator). */
export const ATTR_RESET_K = 4;
export const attrResetCusto = (lv: number): Bag => ({ fichas: ATTR_RESET_K * Math.max(1, lv) });

// ---------------- ELENCO (DESIGN-ELENCO.md; contrato da fase 0 — ainda não ligado no motor/UI) ----------------
// Personagens únicos com kit próprio, arma assinatura (raridade × força × modelo), variantes A/B, maestria e skins.
// Sem moeda nova: tudo em fichas + fragmento lunar. Os números das armas reaproveitam os das famílias de hoje.

/** Recrutamento: SÓ vencendo o chefe do mapa, e por CHANCE. O recruta pendente aparece no mapa (meio ou perto do chefe)
 *  com a missão "mate o chefe" e luta junto. A chance é montada pelo desempenho na luta com o chefe (fatores abaixo),
 *  aparece ao vivo no HUD durante a missão e detalhada no resultado. Chefe não morreu = não rola. Pity: cada vitória
 *  sem recrutar soma RECRUTA_PITY_POR_FALHA na próxima, e depois de RECRUTA_PITY_GARANTIA falhas a seguinte é garantida.
 *  chance = clamp(BASE + Σ peso·fator + lua − recrutaCaiu + pity, MIN, MAX)  (pity garantido → 1) */
export const RECRUTA_CHANCE_BASE = 0.3;
export const RECRUTA_CHANCE_MIN = 0.1;
export const RECRUTA_CHANCE_MAX = 0.95;
/** Pesos (somam 0,75): cada fator vai de 0 a 1. */
export const RECRUTA_PESOS = {
  /** vida restante do recruta (ele acompanha e luta junto: proteger conta) */ vidaRecruta: 0.15,
  /** vida restante média do squad */ vidaSquad: 0.1,
  /** tempo para vencer o chefe: ≤ alvo = 1, ≥ 2× alvo = 0 */ tempo: 0.1,
  /** maior combo/juggle no chefe (RECRUTA_COMBO_CHEIO = 1) */ combo: 0.1,
  /** ninguém caiu na luta (1 queda = metade) */ semQueda: 0.1,
  /** dano recebido (fração da vida máxima do squad; 0 = 1, ≥ 100% = 0) */ dano: 0.1,
  /** golpes diferentes do kit usados no chefe (RECRUTA_VARIEDADE_CHEIA = 1) */ variedade: 0.1,
} as const;
export const RECRUTA_TEMPO_ALVO = 60;
export const RECRUTA_COMBO_CHEIO = 20;
export const RECRUTA_VARIEDADE_CHEIA = 8;
export const RECRUTA_LUA_BONUS = 0.1;
/** O recruta caiu durante a luta (não foi protegido). */
export const RECRUTA_CAIU_PENALIDADE = 0.25;
export const RECRUTA_PITY_POR_FALHA = 0.15;
export const RECRUTA_PITY_GARANTIA = 3;

export interface RecrutaDesempenho {
  vidaRecruta: number; vidaSquad: number; tempoChefe: number; comboMax: number; quedas: number;
  danoRecebido: number; golpesVariados: number; recrutaCaiu: boolean; lua: boolean;
  /** vitórias sobre o chefe deste mapa que já falharam a rolagem (save.recrutaPity[mapa]) */
  falhas: number;
}
export type RecrutaFatorId = keyof typeof RECRUTA_PESOS | 'base' | 'lua' | 'recrutaCaiu' | 'pity';
/** Chance de recrutar e o detalhamento (HUD ao vivo e tela de resultado). `pts` = quanto o fator soma na chance. */
export function recrutaChanceChefe(d: RecrutaDesempenho): { chance: number; garantido: boolean; fatores: { id: RecrutaFatorId; valor: number; pts: number }[] } {
  const c01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
  const f: Record<keyof typeof RECRUTA_PESOS, number> = {
    vidaRecruta: d.recrutaCaiu ? 0 : c01(d.vidaRecruta),
    vidaSquad: c01(d.vidaSquad),
    tempo: c01((2 * RECRUTA_TEMPO_ALVO - d.tempoChefe) / RECRUTA_TEMPO_ALVO),
    combo: c01(d.comboMax / RECRUTA_COMBO_CHEIO),
    semQueda: d.quedas <= 0 ? 1 : d.quedas === 1 ? 0.5 : 0,
    dano: c01(1 - d.danoRecebido),
    variedade: c01(d.golpesVariados / RECRUTA_VARIEDADE_CHEIA),
  };
  const fatores: { id: RecrutaFatorId; valor: number; pts: number }[] = [{ id: 'base', valor: 1, pts: RECRUTA_CHANCE_BASE }];
  for (const k of Object.keys(RECRUTA_PESOS) as (keyof typeof RECRUTA_PESOS)[]) fatores.push({ id: k, valor: f[k], pts: RECRUTA_PESOS[k] * f[k] });
  if (d.lua) fatores.push({ id: 'lua', valor: 1, pts: RECRUTA_LUA_BONUS });
  if (d.recrutaCaiu) fatores.push({ id: 'recrutaCaiu', valor: 1, pts: -RECRUTA_CAIU_PENALIDADE });
  const falhas = Math.max(0, Math.floor(d.falhas));
  if (falhas > 0) fatores.push({ id: 'pity', valor: falhas, pts: RECRUTA_PITY_POR_FALHA * falhas });
  const garantido = falhas >= RECRUTA_PITY_GARANTIA;
  const soma = fatores.reduce((a, x) => a + x.pts, 0);
  return { chance: garantido ? 1 : Math.max(RECRUTA_CHANCE_MIN, Math.min(RECRUTA_CHANCE_MAX, soma)), garantido, fatores };
}
/** Recrutas por vitória sobre o chefe (o 2º do mapa vem numa vitória seguinte). */
export const RECRUTA_POR_CHEFE = 1;
/** Quem chega entra no nível max(1, maior nível do elenco − isto). */
export const RECRUTA_NV_ATRAS = 3;

/** Classe de peso da arma assinatura (substitui as famílias): base de fabricar/evoluir, fator de forja, fragmentos na lunar. */
export const PESO_ARMA: Record<'leve' | 'media' | 'pesada', { base: number; forja: number; lunarFrag: number }> = {
  leve: { base: ARMA_BASE.bastao, forja: FORJA_FAM.bastao, lunarFrag: ARMA_LUNAR_FRAG.bastao },
  media: { base: ARMA_BASE.pistola, forja: FORJA_FAM.pistola, lunarFrag: ARMA_LUNAR_FRAG.pistola },
  pesada: { base: ARMA_BASE.laser, forja: FORJA_FAM.laser, lunarFrag: ARMA_LUNAR_FRAG.laser },
};
/** Modelos da arma assinatura (índice = ModeloDef.nivel): fichas além da planta. 0 = padrão (grátis). */
export const MODELO_PRECO: Bag[] = [{}, { fichas: 45 }, { fichas: 65 }, { fichas: 120, fragmento_lunar: 3 }];
/** Planta de modelo 2/3 à venda no Mercado depois de vista. */
export const PLANTA_MERCADO: Bag = { fichas: 95 };
/** Planta lunar (modelo 4): drop de chefe a partir do mapa do recrutamento. Também vem no rank Lunar de maestria. */
export const PLANTA_LUNAR_CHANCE = 0.25;
/** Trocar de modelo no Hub: grátis. */
export const MODELO_TROCA: Bag = {};
/** Arma achada na expedição vira sucata: fichas cada, ou projeto do líder com esta chance. */
export const SUCATA_FICHAS = 10;
export const SUCATA_PROJETO_CHANCE = 0.15;

/** Especiais exclusivos (U/I/O): nível de personagem que libera, preço por nível n (fichas × n; frag a partir do nv 4). */
export const ESPECIAL_LIBERA = { spU: 1, spI: 4, spO: 8 } as const;
export const ESPECIAL_PRECO = { spU: { fichas: 16 }, spI: { fichas: 28 }, spO: { fichas: 44, frag: 1 } } as const;
export const ESPECIAL_NV_MAX = 5;
/** Cada nível do especial: +25% de dano, −6% de recarga. */
export const ESPECIAL_DANO_NV = 0.25;
export const ESPECIAL_CD_NV = 0.06;
/** Custo do especial no nível n (n ≥ 2; o nv 1 vem com o personagem): fichas × n; fragmentos `frag` + (n − 3) a partir do nv 4. */
export function especialCusto(slot: keyof typeof ESPECIAL_PRECO, n: number): Bag {
  const p = ESPECIAL_PRECO[slot] as { fichas: number; frag?: number };
  const frag = (p.frag ?? 0) + Math.max(0, n - 3);
  return frag > 0 ? { fichas: p.fichas * n, fragmento_lunar: frag } : { fichas: p.fichas * n };
}

/** Nós de variante A/B: níveis que liberam, preço de liberar cada nó (o 5º e o 6º somam fragmento). Trocar A↔B é grátis. */
export const NO_NIVEIS = [2, 3, 5, 6, 7, 9] as const;
export const NO_PRECO: Bag[] = [
  { fichas: 20 }, { fichas: 30 }, { fichas: 45 }, { fichas: 60 }, { fichas: 80, fragmento_lunar: 1 }, { fichas: 100, fragmento_lunar: 1 },
];

/** Maestria (substitui a nota): XP por acerto; golpe do kit ainda não usado nesta expedição vale ×2. Ranks em data/elenco/shared.ts. */
export const MAESTRIA_XP_ACERTO = 1;
export const MAESTRIA_XP_GOLPE_NOVO = 2;
/** XP de maestria por desafio (tier 0, 1, 2); as fichas vêm de CONQ_PREMIO[tier]. */
export const MAESTRIA_XP_DESAFIO = [150, 400, 1000];

/** Atributos em estrelas (1–5, ★3 = 1,0): passo por estrela acima/abaixo de 3. */
export const ESTRELA_PASSO = { vida: 0.12, forca: 0.12, vel: 0.08, focus: 0.15 } as const;
export const estrelaMul = (k: keyof typeof ESTRELA_PASSO, stars: number): number => 1 + ESTRELA_PASSO[k] * (stars - 3);

/** Dupla: assist (toque em H) e troca (segurar H). */
export const ASSIST_CD = 10;
export const TROCA_CD = 6;
export const TROCA_SEGURAR = 0.4;
/** Acordes (J+K, J+L) e carga. */
export const ACORDE_MS = 100;
export const CARGA_MIN = 0.35;
export const CARGA_NV2 = 0.9;

// =====================================================================================================================
// ENERGIA (ritmo de calendário: o jogo não termina no mesmo dia). Lógica pura em game/energia.ts; UI em ui/hub/energia.ts.
//  · A barra enche sozinha com o TEMPO REAL (1 ponto a cada ENERGIA_REGEN_MIN; cheia em ENERGIA_MAX × REGEN), calculada
//    pelo timestamp guardado no save (`energia: { v, t, rd, rn }`), sem timer. Logado, o relógio é o do SERVIDOR
//    (offset medido no Firestore) e as rules recusam energia que o tempo não explica.
//  · Partir numa expedição custa ENERGIA_CUSTO[mapa] (mapas mais fundos custam mais). A 1ª expedição do save é grátis.
//  · Resultado: venceu → nada volta; recuou ou caiu → volta ENERGIA_DEVOLVE_FALHA do custo; saiu logo no começo
//    (área 1, nenhuma arena limpa) → volta tudo.
//  · ACIMA DO MÁXIMO: o save novo começa com ENERGIA_MAX + ENERGIA_BONUS_INICIAL (1ª sessão generosa) e a recarga
//    com fichas também passa do máximo; acima do máximo a barra não regenera. Teto absoluto: ENERGIA_TETO.
//  · RECARGA COM FICHAS (sumidouro da moeda): +ENERGIA_RECARGA_PONTOS, preço sobe a cada recarga no mesmo dia local
//    (ENERGIA_RECARGA_PRECO[n] × (1 + ENERGIA_RECARGA_MAPA × mapas vencidos)), no máximo ENERGIA_RECARGA_LIMITE por dia;
//    o contador zera à meia-noite local.
//  · Pagar com dinheiro real: só ponto de extensão (game/energia.ts → `FONTE_RECARGA`), não implementado.
// Calibração (`npx vite-node tools/balanceEnergia.ts -- 12 40`, jogador típico, 12 sementes, dia de calendário mediano da
// 1ª vitória), com os mapas de rota curta (2026-11-26; custos mantidos, o nº de expedições por mapa ficou igual):
// 3 sessões/dia (8h, 13h, 20h) → MZ dia 2 · OL 2 · PE 4 · VP 7 · LA 8 · AM 9 · PA 13 (p90 15; antes PA 14);
// 2 sessões/dia (12h, 21h) → MZ 2 · OL 3 · PE 4 · VP 8 · LA 10 · AM 13 · PA 16 (antes 18); quem compra toda recarga possível →
// MZ 1 · OL 2 · PE 3 · VP 5 · LA 6 · AM 8 · PA 12 (antes do redesenho: PA 10).
// Dia 1: ~9 expedições (~32 min), 8 de 12 chegam ao chefe do MZ; depois ~3 expedições por dia (~16 min; antes ~55 min).
// Ressalva: após o MZ cada mapa custa só 4–10 expedições, então os custos sobem até quase a barra cheia (PA 36/40);
// alongar a curva de expedições por mapa (ESCALA) deixaria custos mais baixos com o mesmo calendário.
// =====================================================================================================================

/** Pontos de energia com a barra cheia (a regeneração para aqui). */
export const ENERGIA_MAX = 40;
/** Minutos reais por ponto regenerado (cheia do zero em ENERGIA_MAX × isto = 10 h). */
export const ENERGIA_REGEN_MIN = 15;
export const ENERGIA_REGEN_MS = ENERGIA_REGEN_MIN * 60_000;
/** Teto absoluto (bônus inicial + recargas não passam disto). */
export const ENERGIA_TETO = 80;
/** Save novo: barra cheia + este extra (a 1ª sessão rende o tutorial e algumas tentativas a mais). */
export const ENERGIA_BONUS_INICIAL = 20;
/** Custo para partir, por mapa (fora da lista: o do último mapa). */
export const ENERGIA_CUSTO: Record<string, number> = {
  marco_zero: 15, olinda: 18, pelourinho: 22, veropeso: 24, lapa: 28, amazonia: 32, pantanal: 36,
};
export const ENERGIA_CUSTO_PADRAO = 36;
/** Recuou ou caiu antes do chefe: devolve esta fração do custo (arredonda para baixo). */
export const ENERGIA_DEVOLVE_FALHA = 0.25;
/** Recarga com fichas: pontos por recarga, preço base da 1ª, 2ª, 3ª do dia e limite diário. */
export const ENERGIA_RECARGA_PONTOS = 15;
export const ENERGIA_RECARGA_PRECO = [60, 120, 240];
export const ENERGIA_RECARGA_LIMITE = 3;
/** Preço × (1 + isto × mapas vencidos): a recarga acompanha a renda do jogador. */
export const ENERGIA_RECARGA_MAPA = 0.5;
/** Folga (s) que as rules dão ao relógio do cliente (latência). Espelhado em firestore.rules. */
export const ENERGIA_FOLGA_S = 120;
