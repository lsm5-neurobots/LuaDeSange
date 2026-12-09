// Painel do destino selecionado (lado direito no PC, gaveta no celular) e a barra PARTIR com a equipe.
import { esc } from '../../core/dom';
import type { MapDef } from '../../data/maps';
import { ZOMBIES, type ZombieId } from '../../data/zombies';
import type { CharId } from '../../data/elenco';
import { ENERGIA_MAX } from '../../data/balance';
import type { GameState } from '../../game/state';
import { liderChar, parceiroChar } from '../../game/state';
import { CLIMA_NOME, PHASE_NOME, dayPhase, fmtCountdown, fmtWorldHour, weatherAt, agora, type LuaStatus } from '../../game/worldClock';
import { energiaInt, relogioEnergia } from '../../game/energia';
import { botaoRecargaHtml, estadoExpedicao, medidorHtml } from '../hub/energia';
import { itemImg } from '../../art/items';
import { charImg, nomeChar } from '../hub/elencoStore';
import { petImgUrl } from '../hub/live';
import { luaDica } from '../hub/luaSelo';
import { mapPreviewSrc, mapPronto, zombieIconSrc } from '../hub/mapSelect';
import {
  DIF_NOME, dificuldade, melhorAreaNo, poderTime, recompensasNo, recrutasNo, zumbisDoMapa, type NoCampanha, type SaveCampanha,
} from './estado';
import { geoDe } from './geo';
import { desafiosDoMapa, secretasDoMapa, metaTexto, premioTexto, quemAbre } from '../../game/desafios';

const pct = (v: number) => Math.round(v * 100) + '%';
const MOON = '<svg viewBox="0 0 8 8" width="14" height="14" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z"/></svg>';
export const LOCK = '<svg class="cmp-lock" viewBox="0 0 10 12" aria-hidden="true" shape-rendering="crispEdges"><path fill="#000" d="M2 0h6v1h1v4h1v7H0V5h1V1h1z"/><path fill="#8d7fb0" d="M3 1h4v1h1v3H7V2H3v3H2V2h1z"/><path fill="#c9bde6" d="M1 6h8v5H1z"/><path fill="#5b4d80" d="M4 7h2v3H4z"/></svg>';
const RAIO = '<svg viewBox="0 0 6 8" width="12" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h3L4 3h2L1 8l1-4H0z"/></svg>';

/** Estado de energia para o destino (API de ui/hub/energia.ts → game/energia.ts). O GASTO acontece na tela da expedição. */
export interface EnergiaNo { custo: number; tem: number; max: number; ok: boolean; espera: number; texto: string }
export function energiaNo(s: GameState, mapId: string): EnergiaNo | null {
  try {
    if (!(s as { energia?: unknown }).energia) return null;
    const now = relogioEnergia(), e = estadoExpedicao(s, mapId, now);
    return { custo: e.custo, tem: energiaInt(s, now), max: ENERGIA_MAX, ok: e.pode, espera: e.faltaMs, texto: e.texto };
  } catch { return null; }
}

const estrelasHtml = (n: number) => `<span class="cmp-est" aria-label="${n} de 3 estrelas">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const ESTADO_TXT: Record<NoCampanha['estado'], string> = { bloqueado: 'Trancado', construcao: 'Em construção', disponivel: 'Disponível', atual: 'Próximo destino', vencido: 'Vencido' };

function chefeCard(k: ZombieId | null, visto: boolean, papel: string, s: GameState): string {
  if (!k) return '';
  const d = ZOMBIES[k];
  return `<figure class="cmp-boss${visto ? '' : ' unk'}" title="${esc(visto ? `${d.nome} · ${s.derrotados[k]} abatido(s)` : 'Ainda não enfrentado')}">
    <img class="px" ${zombieIconSrc(k, !visto, 120, 'normal')} alt="">
    <figcaption><small>${papel}</small><b>${visto ? esc(d.nome) : '???'}</b></figcaption></figure>`;
}

/** Corpo do painel (rola). */
export function painelHtml(s: GameState, m: MapDef, no: NoCampanha, total: number, lua: LuaStatus): string {
  const geo = geoDe(m.id, no.idx), bloq = no.estado === 'bloqueado';
  const head = `<div class="cmp-hd">
      <small class="cmp-kick">Destino ${no.idx + 1}/${total} · <span class="st-${no.estado}">${ESTADO_TXT[no.estado]}</span></small>
      <h3>${bloq ? '???' : esc(m.nome)}</h3>
      <div class="cmp-sub">${bloq ? `Vença <b>${esc(no.requerNome ?? '')}</b> para revelar` : esc(geo.cidade || m.desc.split('.')[0])}${no.vencido ? ' · ' + estrelasHtml(no.estrelas) : ''}</div>
    </div>`;
  if (bloq) {
    return head + `<div class="cmp-postal lock"><div class="cmp-void">${LOCK}<span>Rota ainda não revelada</span></div></div>
      <p class="cmp-desc">Siga a rota: cada chefe vencido abre o caminho para o próximo destino.</p>`;
  }
  const ms = agora(), clima = weatherAt(ms, m.id);
  const ceu = lua.ativa ? 'Noite de Lua de Sangue' : `${PHASE_NOME[dayPhase(ms)]} · ${fmtWorldHour(ms)}`;
  const prev = mapPronto(m) ? `<img ${mapPreviewSrc(m)} alt="Prévia do cenário de ${esc(m.nome)}">` : '<div class="cmp-void"><span>EM CONSTRUÇÃO</span></div>';
  const postal = `<div class="cmp-postal${lua.ativa ? ' lua' : ''}">${prev}
      <span class="cmp-selo-postal">${esc(m.nome.toUpperCase())}</span>
      <span class="cmp-clima">${esc(ceu)} · ${esc(CLIMA_NOME[clima])}</span>
      ${lua.ativa ? `<span class="cmp-fita">${MOON}Lua de Sangue</span>` : ''}</div>`;
  // números
  const poder = poderTime(s as unknown as SaveCampanha), dif = dificuldade(poder, m.nivelRecomendado);
  const nAreas = m.rota?.length || m.areas; // mapa com rota de encontros: conta as arenas (o mesmo total do resultado), não as áreas do cenário
  const area = melhorAreaNo(s as unknown as SaveCampanha, no, nAreas);
  const stats = `<div class="cmp-stats">
      <div class="cmp-stat dif-${dif}"><small>Dificuldade</small><b>${DIF_NOME[dif]}</b><span>recomendado nv ${m.nivelRecomendado} · seu time nv ${poder}</span>
        <i class="cmp-bar"><u style="width:${Math.max(6, Math.min(100, (poder / Math.max(1, m.nivelRecomendado)) * 60))}%"></u><em style="left:60%"></em></i></div>
      <div class="cmp-stat"><small>Vitórias</small><b>${no.vitorias}</b><span>${nAreas} áreas</span></div>
      <div class="cmp-stat"><small>Melhor área</small><b>${area ? `${area}/${nAreas}` : '—'}</b><span>${no.vencido ? 'chefe vencido' : area ? 'recorde' : 'ainda não'}</span></div>
    </div>`;
  const bosses = `<div class="cmp-sec"><div class="lbl">Chefes</div><div class="cmp-bosses">${chefeCard(no.chefe, no.chefeVisto, 'Chefe', s)}${chefeCard(no.mini, no.miniVisto, 'Mini boss', s)}</div></div>`;
  const zs = zumbisDoMapa(m).filter((k) => !ZOMBIES[k].boss).map((k) => {
    const v = (s.derrotados?.[k] ?? 0) > 0, d = ZOMBIES[k];
    return `<figure class="cmp-z${v ? '' : ' unk'}" title="${esc(v ? `${d.nome} · ${s.derrotados[k]} abatidos` : '??? · ainda não derrotado')}"><img class="px" ${zombieIconSrc(k, !v)} alt=""></figure>`;
  }).join('');
  const zumbis = `<div class="cmp-sec"><div class="lbl">Bestiário · ${no.zumbis.vistos}/${no.zumbis.total} descobertos</div><div class="cmp-zs">${zs}</div></div>`;
  const r = recompensasNo(s as unknown as SaveCampanha, m.id, lua.ativa), mul = (v: number) => Math.round(v * r.luaMul);
  const rec = `<div class="cmp-sec"><div class="lbl">Recompensas${lua.ativa ? ` <em>× ${r.luaMul.toFixed(1).replace('.', ',')} na Lua</em>` : ''}</div><div class="cmp-rw">
      <span>${itemImg('fichas', 22)}<b>${mul(r.fichasVitoria)}</b><small>fichas na vitória · +${mul(r.fichasArena)}/arena</small></span>
      ${r.fragVitoria ? `<span>${itemImg('fragmento_lunar', 22)}<b>${mul(r.fragVitoria)}</b><small>fragmento${r.fragVitoria > 1 ? 's' : ''} lunar${r.fragVitoria > 1 ? 'es' : ''}</small></span>` : ''}
      <span class="cmp-proj"><b>${r.projeto1a ? `+${r.projeto1a}` : pct(r.projetoChance)}</b><small>${r.projeto1a ? 'projeto garantido (1ª vitória)' : 'chance de projeto por baú'}</small></span>
    </div></div>`;
  const recs = recrutasNo(s as unknown as SaveCampanha, m.id, lua.ativa);
  const rc = recs.length ? `<div class="cmp-sec"><div class="lbl">Recrutas deste chefe</div><div class="cmp-recs">${recs.map((x) => {
    const cs = s.elenco[x.id as CharId], img = charImg(x.id as CharId, 64, { cs, sil: !x.recrutado });
    const info = x.recrutado ? '<span class="ok">No elenco</span>'
      : x.proximo ? `<span>Vença o chefe</span><small>${x.garantido ? '<b class="g">GARANTIDO na próxima vitória</b>' : `chance ${pct(x.chanceMin)}–${pct(x.chanceMax)}${x.falhas ? ` · pity +${x.falhas}` : ''}`}</small>`
        : '<span>Depois</span><small>vem numa vitória seguinte</small>';
    return `<div class="cmp-rec${x.recrutado ? ' on' : ''}">${img ? `<img class="px" src="${img}" alt="">` : '<i></i>'}<div><b>${x.recrutado ? esc(nomeChar(x.id as CharId, cs)) : '???'}</b>${info}</div></div>`;
  }).join('')}</div></div>` : '';
  const desafios = desafiosHtml(s, m);
  const luaSec = lua.ativa
    ? `<div class="cmp-luabox on">${MOON}<div><b>Lua de Sangue ativa</b><small>${esc(luaDica())} · recruta +10%</small></div></div>`
    : `<div class="cmp-luabox">${MOON}<div><b>${esc(lua.texto)}</b><small>das 18h à meia-noite: mais variações, +XP e +loot</small></div></div>`;
  return head + postal + `<p class="cmp-desc">${esc(m.desc)}</p>` + stats + luaSec + bosses + desafios + rc + rec + zumbis;
}

/** Desafios opcionais (check quando cumpridos) e salas secretas ("? / N"; a dica só aparece depois de achar ou com o personagem). */
function desafiosHtml(s: GameState, m: MapDef): string {
  const ds = desafiosDoMapa(m.id), ss = secretasDoMapa(m.id);
  if (!ds.length && !ss.length) return '';
  const feitos = s.desafios?.[m.id] ?? [], achadas = s.secretas?.[m.id] ?? [];
  const lista = ds.length ? `<div class="cmp-sec"><div class="lbl">Desafios · ${ds.filter((d) => feitos.includes(d.id)).length}/${ds.length}</div><ul class="cmp-ds">${ds.map((d) => {
    const ok = feitos.includes(d.id);
    return `<li class="${ok ? 'ok' : ''}"><i class="cmp-chk" aria-hidden="true">${ok ? '✓' : ''}</i><div><b>${esc(d.nome)}</b><small>${esc(metaTexto(d))}</small></div><span class="cmp-prem">${ok ? 'feito' : esc(premioTexto(d.premio))}</span></li>`;
  }).join('')}</ul></div>` : '';
  const salas = ss.length ? `<div class="cmp-sec"><div class="lbl">Salas secretas · ${ss.filter((x) => achadas.includes(x.id)).length || '?'} /${ss.length}</div><ul class="cmp-ds">${ss.map((x) => {
    const ach = achadas.includes(x.id), tem = !!x.abre.char && !!s.elenco[x.abre.char as CharId];
    const quem = quemAbre(x);
    const sub = ach || tem ? esc(x.abre.dica) : 'Alguém, em algum lugar, sabe como entrar';
    return `<li class="${ach ? 'ok' : 'sec'}"><i class="cmp-chk" aria-hidden="true">${ach ? '✓' : '?'}</i><div><b>${ach ? 'Sala achada' : '???'}${ach && quem ? ` · ${esc(quem)}` : ''}</b><small>${sub}</small></div><span class="cmp-prem">${ach ? 'feito' : esc(premioTexto(x.bau))}</span></li>`;
  }).join('')}</ul></div>` : '';
  return lista + salas;
}

/** Barra fixa de partida: equipe (líder, parceiro, pet) + trocar + PARTIR com custo de energia. */
export function partirHtml(s: GameState, m: MapDef, no: NoCampanha, en: EnergiaNo | null): string {
  const L = liderChar(s), P = parceiroChar(s), pet = s.petAtivo ? s.pets.find((p) => p.id === s.petAtivo) : null;
  const face = (id: CharId, tag: string) => {
    const cs = s.elenco[id], u = charImg(id, 56, { cs, skin: cs?.skin });
    return `<span class="cmp-mem" title="${esc(nomeChar(id, cs))} · ${tag}">${u ? `<img class="px" src="${u}" alt="">` : ''}<small>${tag}</small></span>`;
  };
  let petImg = '';
  try { petImg = pet ? petImgUrl(pet.tipo, pet.variante, 56) : ''; } catch { petImg = ''; }
  const team = `${face(L, 'Líder')}${P ? face(P, 'IA') : '<span class="cmp-mem vazio"><small>IA</small></span>'}${pet ? `<span class="cmp-mem" title="${esc(pet.nome)} · pet">${petImg ? `<img class="px" src="${petImg}" alt="">` : ''}<small>Pet</small></span>` : ''}`;
  const motivo = no.estado === 'bloqueado' ? `Vença ${no.requerNome ?? ''}` : no.estado === 'construcao' ? 'Em construção'
    : en && !en.ok ? en.texto : '';
  const ok = no.jogavel && (!en || en.ok);
  const custo = en ? `<span class="cmp-custo${en.ok ? '' : ' falta'}" title="Energia: ${en.tem}/${en.max}">${RAIO}${en.custo ? en.custo : 'grátis'}<small>${en.tem}/${en.max}</small></span>` : '';
  const enRow = en ? `<div class="cmp-energia" data-act="energia" title="Energia">${medidorHtml(s, m.id)}${en.ok ? '' : botaoRecargaHtml(s)}</div>` : '';
  return `${enRow}<div class="cmp-team"><div class="cmp-faces">${team}</div><button class="cmp-trocar" type="button" data-act="trocar">Trocar equipe</button></div>
    <button class="cmp-partir" type="button" data-act="partir" ${ok ? '' : 'disabled'} aria-label="${ok ? `Partir para ${esc(m.nome)}` : esc(motivo)}">
      <span class="cmp-pt">${ok ? 'PARTIR' : esc(motivo)}</span><span class="cmp-ps">${no.estado === 'bloqueado' ? '???' : esc(m.nome)} ${custo}</span>
    </button>`;
}
