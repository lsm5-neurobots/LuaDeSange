// Aplica o resultado de uma expedição no estado (regras puras): loot, achados, XP, recrutas/pets, contadores.
import { returnItems } from './market';
import { RECRUITS, PETS } from '../data/recruits';
import { gradeOf } from '../data/grades';
import { applyEncounters, pct, type EncounterOutcome } from './encounters';
import { ZOMBIES } from '../data/zombies';
import { WEAPONS } from '../data/weapons';
import { xpToNext, xpAbate, LUA_XP_MUL, BONUS_RECRUTA, PERDA_AO_CAIR, PROJETO_1A_VITORIA } from '../data/balance';
import type { Bag } from '../data/resources';
import { rng as defaultRng, type Rng } from '../core/rng';
import type { ExpeditionResult } from '../expedition/types';
import { gain, bagText } from './economy';
import { temRecruta } from './golpes';
import { addLog, type GameState, type Recruit, type Pet } from './state';
import { addFoundWeapon, addProjeto, equipped } from './weapons';
import { checkConquistas, checkLembrancas } from './conquistas';
import type { LembrancaDef } from '../data/lembrancas';
import { ELENCO, isCharId, type CharId } from '../data/elenco';
import { RANK_NOTA, aplicarDesafiosChar, nivelChegada, novoCharSave } from './elenco';
import { CHAR_TIPO, idLegado } from './elencoCompat';
import { MAPS } from '../data/maps';
import { aplicarDesafios, type DesafioFeito, type SecretaAchada } from './desafios';

export interface RewardSummary {
  xp: number;
  ups: string[];
  loot: Bag;
  novoRecruta: Recruit | null;
  novoPet: Pet | null;
  projetosNovos: string[];
  /** fichas antes do loot (a tela de resultado conta de `fichasAntes` até `fichasAntes + loot.fichas`) */
  fichasAntes?: number;
  /** bônus de fichas dos recrutas de coleta (já somado em loot.fichas) */
  bonusFichas?: number;
  /** 1ª vitória no mapa: projeto garantido (família) */
  projetoVitoria?: string;
  /** armas achadas (sempre comuns; repetidas demais viram projeto) */
  armasNovas?: string[];
  /** encontros do mapa (missão, desempenho, chance e se veio) */
  encontros?: EncounterOutcome[];
  /** lembranças dos mapas achadas nesta expedição */
  lembrancas?: LembrancaDef[];
  /** conquistas batidas nesta expedição (nomes) */
  conquistas?: string[];
  /** rolagem do recrutamento pelo chefe (a tela de resultado mostra chance/fatores) */
  recruta?: ExpeditionResult['recruta'];
  /** personagem que entrou no elenco nesta expedição (o Hub abre o cartão "NOVO RECRUTA!") */
  novoChar?: CharId;
  /** desafios do mapa cumpridos nesta expedição (`novo` = 1ª vez, prêmio pago) */
  desafiosFeitos?: DesafioFeito[];
  /** salas secretas achadas nesta expedição (`novo` = 1ª vez, baú pago) */
  secretasAchadas?: SecretaAchada[];
}

/**
 * Recrutamento pelo chefe (DESIGN-ELENCO.md 4.1): a rolagem já veio do motor (ExpeditionResult.recruta).
 * Passou → o personagem entra no elenco (CharSave novo no nível de chegada) e o pity do mapa zera; falhou → pity +1.
 * Mantém a visão antiga coerente (recs/atributos/arma) para quem ainda lê dela até a próxima normalização.
 */
export function aplicarRecruta(s: GameState, rec: ExpeditionResult['recruta']): CharId | null {
  if (!rec || !isCharId(rec.charId)) return null;
  s.recrutaPity = { ...(s.recrutaPity ?? {}) };
  if (!rec.ok) {
    s.recrutaPity[rec.mapa] = Math.min(99, (s.recrutaPity[rec.mapa] ?? 0) + 1);
    return null;
  }
  delete s.recrutaPity[rec.mapa];
  const c = rec.charId;
  if (s.elenco[c]) return null; // já estava (save de outra aba/aparelho): só zera o pity
  const cs = novoCharSave(c, nivelChegada(s.elenco));
  s.elenco = { ...s.elenco, [c]: cs };
  const tipo = CHAR_TIPO[c];
  if (tipo && !s.recs.some((r) => r.id === c)) s.recs.push({ id: c, tipo, skin: cs.tom ?? 'media', nome: ELENCO[c].nome, lv: cs.lv, xp: cs.xp, nota: RANK_NOTA[cs.maestria.rank] });
  s.atributos = { ...(s.atributos ?? {}), [c]: { ...cs.attrs } };
  const mid = idLegado(c);
  if (Array.isArray(s.armas) && s.equip && !s.equip[mid]) {
    const w = { id: `w-${c}`, familia: 'bastao' as const, tier: cs.arma.tier };
    if (!s.armas.some((x) => x.id === w.id)) s.armas.push(w);
    s.equip[mid] = w.id;
  }
  if (!s.parceiro) s.parceiro = mid; // dupla incompleta: o recruta novo vira o parceiro
  return c;
}

export { xpToNext } from '../data/balance';

/** `rand` fica na assinatura por compatibilidade (o sorteio já acontece no motor). */
export function applyExpedition(s: GameState, r: ExpeditionResult, _rand: Rng = defaultRng): RewardSummary {
  // loot (cair perde metade; recuar a tempo e a 1ª saída do save trazem tudo; catadora/lenhador na equipe: +fichas)
  const loot: Bag = {};
  for (const [k, v] of Object.entries(r.loot)) if (k === 'fichas' || k === 'fragmento_lunar') loot[k] = v ?? 0;
  const perdeu = !r.sucesso && !r.primeira && !r.recuou;
  if (perdeu) for (const k of Object.keys(loot) as (keyof Bag)[]) loot[k] = Math.floor((loot[k] ?? 0) * (1 - PERDA_AO_CAIR));
  const bonusK = (temRecruta(s, 'catadora') ? BONUS_RECRUTA.catadora : 0) + (temRecruta(s, 'lenhador') ? BONUS_RECRUTA.lenhador : 0);
  const bonusFichas = loot.fichas && bonusK ? Math.round(loot.fichas * bonusK) : 0;
  if (bonusFichas) loot.fichas = (loot.fichas ?? 0) + bonusFichas;
  const fichasAntes = Math.floor(s.res.fichas ?? 0);
  gain(s, loot);

  const projetosNovos: string[] = [];
  // cada projeto achado vale 1 projeto de melhoria; o primeiro da família também libera fabricar a comum
  for (const f of r.projetos) {
    if (!s.projetos.includes(f)) s.projetos.push(f);
    addProjeto(s, f);
    projetosNovos.push(WEAPONS[f].nome);
  }
  // 1ª vitória no mapa: projeto garantido da família da arma do líder (a raridade nova chega a cada mapa vencido)
  let projetoVitoria: string | undefined;
  if (r.sucesso && !(s.vencidos ?? []).includes(r.mapId) && PROJETO_1A_VITORIA > 0) {
    const f = equipped(s, s.lider ?? 'hero').familia;
    if (!s.projetos.includes(f)) s.projetos.push(f);
    addProjeto(s, f, PROJETO_1A_VITORIA);
    projetoVitoria = WEAPONS[f].nome;
  }
  // expedição só traz arma COMUM; raridade e força sobem na Oficina
  const armasNovas: string[] = [];
  for (const f of r.armas ?? []) {
    const it = addFoundWeapon(s, f);
    armasNovas.push(it ? WEAPONS[f].nomes.comum : `${WEAPONS[f].nome} repetida → projeto`);
  }

  // xp: só pra quem foi (r.teamIds)
  const xp = Math.round((Object.entries(r.abatesPorTipo).reduce((a, [k, n]) => a + xpAbate(r.mapId, ZOMBIES[k as keyof typeof ZOMBIES].xp) * (n ?? 0), 0) + r.areaAlcancada * 4) * (r.lua ? LUA_XP_MUL : 1)); // Lua de Sangue: +XP (data/balance.ts)
  const ups: string[] = [];
  for (const id of r.teamIds) {
    if (id === 'hero') {
      s.heroXp += xp;
      while (s.heroXp >= xpToNext(s.heroLv)) { s.heroXp -= xpToNext(s.heroLv); s.heroLv++; ups.push(`${s.hero?.nome ?? 'Herói'} → nv ${s.heroLv}`); }
    } else {
      const o = s.recs.find((x) => x.id === id);
      if (!o) continue;
      o.xp += xp;
      while (o.xp >= xpToNext(o.lv)) { o.xp -= xpToNext(o.lv); o.lv++; ups.push(`${o.nome} → nv ${o.lv}`); }
    }
  }

  // recrutas / pets vêm dos encontros no mapa (missão → desempenho → chance → rolagem, já feita no motor)
  const encontros = r.encontros ?? [];
  const enc = applyEncounters(s, encontros);
  const novoRecruta: Recruit | null = enc.recrutas[0] ?? null, novoPet: Pet | null = enc.pets[0] ?? null;
  // quem entrou no squad no caminho lutou junto: ganha o XP da expedição e vira o parceiro (se não havia um)
  for (const o of encontros) {
    if (!o.entrou) continue;
    const r = enc.recrutas.find((x) => x.nome === o.plan.nome && x.tipo === o.plan.recTipo);
    if (!r || !s.recs.includes(r)) continue;
    r.xp += xp;
    while (r.xp >= xpToNext(r.lv)) { r.xp -= xpToNext(r.lv); r.lv++; ups.push(`${r.nome} → nv ${r.lv}`); }
    if (!s.parceiro) s.parceiro = r.id;
  }

  // recrutamento pelo chefe: entra no elenco ou soma pity (a rolagem já veio do motor)
  const novoChar = aplicarRecruta(s, r.recruta) ?? undefined;

  s.expedicoes++;
  s.derrotados = { ...(s.derrotados ?? {}) };
  for (const [k, n] of Object.entries(r.abatesPorTipo)) if (n) s.derrotados[k] = (s.derrotados[k] ?? 0) + n;
  returnItems(s, r.itensSobra);
  s.derrotadosForma = { ...(s.derrotadosForma ?? {}) };
  for (const [k, n] of Object.entries(r.abatesPorForma ?? {})) if (n) s.derrotadosForma[k] = (s.derrotadosForma[k] ?? 0) + n;
  s.dia++;
  if (r.sucesso) { s.vitorias++; s.vencidos = [...new Set([...(s.vencidos ?? []), r.mapId])]; }
  // Lua de Sangue é só modificador do mapa: vencer em noite de Lua conta pras conquistas
  if (r.lua && r.sucesso) s.stats = { ...(s.stats ?? { luasVencidas: 0 }), luasVencidas: (s.stats?.luasVencidas ?? 0) + 1 };
  s.melhorArea = Math.max(s.melhorArea, r.areaAlcancada);

  addLog(s, `Expedição ${r.sucesso ? '<b>concluída</b>' : r.primeira || r.recuou ? `<b>recuou</b> na área ${r.areaAlcancada} com todo o loot` : `<b>falhou</b> na área ${r.areaAlcancada}`}: ${r.abates} zumbis · ${bagText(loot)}.`);
  if (projetoVitoria) addLog(s, `1ª vitória no mapa: <b>projeto de ${projetoVitoria.toLowerCase()}</b> garantido.`);
  if (projetosNovos.length) addLog(s, `Projeto encontrado: <b>${projetosNovos.join(', ')}</b>. Use na <b>Oficina</b> pra evoluir a raridade.`);
  if (armasNovas.length) addLog(s, `Arma achada: <b>${armasNovas.join(', ')}</b> (comum). Evolua na <b>Oficina</b>.`);
  for (const o of encontros) if (o.recusada) addLog(s, `O squad recusou a missão de <b>${o.plan.nome}</b>.`);
  for (const o of encontros) if (!o.ok && !o.recusada) addLog(s, `<b>${o.plan.nome}</b> não quis vir (missão ${o.progresso}, chance ${pct(o.chance)}).`);
  if (novoRecruta) addLog(s, `<b>${novoRecruta.nome}</b> (${RECRUITS[novoRecruta.tipo].nome}, nota <b>${gradeOf(novoRecruta)}</b>) foi resgatado e entrou na equipe.`);
  if (novoPet) addLog(s, `Um <b>${PETS[novoPet.tipo].nome}</b> (nota <b>${gradeOf(novoPet)}</b>) seguiu o squad e entrou na equipe!`);
  if (novoChar) addLog(s, `<b>${ELENCO[novoChar].nome}</b> (${ELENCO[novoChar].oficio}) entrou no elenco depois do chefe de ${MAPS[r.recruta!.mapa]?.nome ?? r.recruta!.mapa}!`);
  else if (r.recruta && !r.recruta.ok && isCharId(r.recruta.charId)) addLog(s, `<b>${ELENCO[r.recruta.charId].nome}</b> não veio desta vez (chance ${pct(r.recruta.chance)}). A próxima vitória sobre o chefe fica mais fácil.`);
  ups.forEach((u) => addLog(s, 'Subiu de nível: <b>' + u + '</b>'));
  const dsf = aplicarDesafios(s, r);
  for (const d of aplicarDesafiosChar(s, r.statsChar)) addLog(s, `Desafio de <b>${ELENCO[d.char].nome}</b> cumprido: <b>${d.nome}</b>. Resgate o prêmio na ficha.`);
  const lembrancas = checkLembrancas(s, r);
  const conquistas = checkConquistas(s);

  return { xp, ups, loot, novoRecruta, novoPet, projetosNovos, armasNovas, encontros, lembrancas, conquistas, fichasAntes, bonusFichas, projetoVitoria, recruta: r.recruta, novoChar, desafiosFeitos: dsf.desafios, secretasAchadas: dsf.secretas };
}
