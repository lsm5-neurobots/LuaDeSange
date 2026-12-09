// HUD de recrutamento na luta contra o chefe e o bloco do resultado (rolagem com fatores e pity).
//
// CONTRATO COM O MOTOR (ainda não existe em src/expedition — ver relato da trilha de UI):
//   ao vivo  → `handle.world.recruta?: RecrutaAoVivo`   (preenchido enquanto o recruta do mapa está na luta do chefe)
//   no fim   → `ExpeditionResult.recruta?: RecrutaFim`  (rolagem já feita pelo motor/rewards)
// Sem esses campos o HUD não aparece e o resultado não mostra o bloco (a interface fica pronta).
import './recrutaHud.css';
import { esc } from '../../core/dom';
import { ELENCO, type CharId } from '../../data/elenco';
import { RECRUTA_PITY_GARANTIA, recrutaChanceChefe, type RecrutaDesempenho, type RecrutaFatorId } from '../../data/balance';
import { MAPS } from '../../data/maps';
import { charImg } from '../hub/elencoStore';

export interface RecrutaAoVivo {
  charId: CharId;
  mapa: string;
  /** o recruta está na arena do chefe (o HUD só aparece com ativo) */
  ativo: boolean;
  /** vida atual do recruta 0..1 (para a barrinha); o desempenho também tem vidaRecruta */
  vida?: number;
  desempenho: RecrutaDesempenho;
}
export interface RecrutaFim {
  charId: CharId;
  mapa: string;
  chance: number;
  /** número sorteado 0..1 (ok = rolagem < chance) */
  rolagem: number;
  ok: boolean;
  garantido: boolean;
  /** falhas antes desta rolagem (pity) */
  falhas: number;
  fatores: { id: RecrutaFatorId; valor: number; pts: number }[];
}

export const FATOR_NOME: Record<RecrutaFatorId, string> = {
  base: 'Base', vidaRecruta: 'Vida do recruta', vidaSquad: 'Vida da equipe', tempo: 'Tempo no chefe', combo: 'Maior combo',
  semQueda: 'Sem cair', dano: 'Pouco dano', variedade: 'Golpes variados', lua: 'Lua de Sangue', recrutaCaiu: 'Recruta caiu', pity: 'Pity',
};
const pct = (v: number) => Math.round(v * 100) + '%';
const sinal = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + '%';

function fatoresHtml(f: RecrutaFim['fatores'], compact: boolean): string {
  return f.filter((x) => !compact || x.id === 'base' || Math.abs(x.pts) >= 0.005).map((x) =>
    `<li class="rh-f${x.pts < 0 ? ' neg' : ''}${x.id === 'pity' ? ' pity' : ''}"><span>${FATOR_NOME[x.id]}</span>${x.id !== 'base' && x.id !== 'lua' && x.id !== 'recrutaCaiu' && x.id !== 'pity' ? `<i style="--v:${Math.round(x.valor * 100)}%"></i>` : ''}<b>${sinal(x.pts)}</b></li>`).join('');
}

/** HUD ao vivo. Devolve destroy(). */
export function mountRecrutaHud(section: HTMLElement, world: unknown): () => void {
  const el = document.createElement('div');
  el.className = 'rh';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  section.appendChild(el);
  let raf = 0, alive = true, last = '', t = 0;
  const loop = () => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (++t % 6) return; // ~10 Hz basta
    const r = (world as { recruta?: RecrutaAoVivo }).recruta;
    if (!r || !r.ativo) { if (!el.hidden) el.hidden = true; return; }
    const c = recrutaChanceChefe(r.desempenho), d = ELENCO[r.charId];
    const vida = Math.max(0, Math.min(1, r.vida ?? r.desempenho.vidaRecruta));
    const key = `${r.charId}|${Math.round(c.chance * 100)}|${Math.round(vida * 20)}|${c.fatores.map((f) => Math.round(f.pts * 100)).join(',')}`;
    if (key === last) return;
    last = key; el.hidden = false;
    el.innerHTML = `<div class="rh-top"><img class="px" src="${charImg(r.charId, 48)}" alt="" width="48" height="48">
        <div class="rh-id"><small>Proteja e vença o chefe</small><b>${esc(d.nome)}</b><span class="rh-vida"><i style="width:${Math.round(vida * 100)}%"></i></span></div>
        <div class="rh-ch${c.garantido ? ' ok' : ''}"><small>chance</small><b>${c.garantido ? '100%' : pct(c.chance)}</b></div></div>
      <ul class="rh-fs">${fatoresHtml(c.fatores, true)}</ul>
      ${r.desempenho.falhas ? `<small class="rh-pity">Pity ${Math.min(r.desempenho.falhas, RECRUTA_PITY_GARANTIA)}/${RECRUTA_PITY_GARANTIA}${c.garantido ? ' · garantido' : ''}</small>` : ''}`;
  };
  raf = requestAnimationFrame(loop);
  return () => { alive = false; cancelAnimationFrame(raf); el.remove(); };
}

/** Bloco do resultado: rolagem animada contra a chance, fatores e pity. */
export function recrutaFimHtml(r: RecrutaFim): string {
  const d = ELENCO[r.charId], mapa = MAPS[r.mapa]?.nome ?? r.mapa;
  const prox = Math.min(r.falhas + 1, RECRUTA_PITY_GARANTIA);
  return `<section class="rh-res${r.ok ? ' ok' : ' bad'}">
    <div class="rh-res-por"><img class="px" src="${charImg(r.charId, 96, { sil: !r.ok })}" alt="" width="96" height="96"></div>
    <div class="rh-res-tx">
      <span class="lbl">Recrutamento · ${esc(mapa)}</span>
      <b class="rh-res-nome">${esc(d.nome)} ${r.ok ? 'entrou no elenco!' : 'não veio desta vez'}</b>
      <div class="rh-roll" style="--ch:${(r.chance * 100).toFixed(1)}%;--rl:${(r.rolagem * 100).toFixed(1)}%"><i class="rh-roll-ch"></i><i class="rh-roll-pt"></i>
        <small>chance <b>${r.garantido ? 'garantida' : pct(r.chance)}</b> · rolou <b>${pct(r.rolagem)}</b></small></div>
      <ul class="rh-fs">${fatoresHtml(r.fatores, false)}</ul>
      ${r.ok ? '' : `<small class="rh-pity">Pity: ${prox}/${RECRUTA_PITY_GARANTIA}${prox >= RECRUTA_PITY_GARANTIA ? ' · a próxima vitória no chefe garante' : ` · +chance na próxima vitória`}</small>`}
    </div></section>`;
}
