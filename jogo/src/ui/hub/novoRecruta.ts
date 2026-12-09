// Cartão "NOVO RECRUTA!": aparece quando um personagem entra no elenco (vitória sobre o chefe com o recruta vivo).
// Mostra retrato, arquétipo e 3 golpes de destaque. Detecta a entrada comparando o elenco com o que o jogador já viu
// (guardado por save, pela data de criação); um save novo/carregado de outro aparelho inicializa calado.
import './elenco.css';
import { esc } from '../../core/dom';
import { DEBUG } from '../../core/debug';
import { G, type GameState } from '../../game/state';
import { charDoSave, golpesDestaque } from '../../game/elenco';
import { CHAR_IDS, ELENCO, type CharId } from '../../data/elenco';
import { MAPS } from '../../data/maps';
import { openModal, type ModalHandle } from '../widgets/modal';
import { cmdHtml } from './golpes';
import { COR_SLOT } from './kitDemo';
import { charImg, nomeChar, setFoco } from './elencoStore';

const KEY = 'lds.elenco.visto';
interface Visto { criadoEm: number; ids: string[] }
const ler = (): Visto | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') as Visto | null; } catch { return null; } };
const gravar = (v: Visto) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* sem storage */ } };
const liberados = (s: GameState) => CHAR_IDS.filter((c) => charDoSave(s, c));

/** Personagens que entraram desde a última vez que o jogador viu o elenco (e marca como vistos). */
export function recrutasNovos(s: GameState = G()): CharId[] {
  const v = ler(), ids = liberados(s);
  if (!v || v.criadoEm !== s.criadoEm) { gravar({ criadoEm: s.criadoEm, ids }); return []; }
  const novos = ids.filter((c) => !v.ids.includes(c));
  if (novos.length) gravar({ criadoEm: s.criadoEm, ids: [...new Set([...v.ids, ...novos])] });
  return novos;
}

export function novoRecrutaHtml(id: CharId, s: GameState = G()): string {
  const d = ELENCO[id], cs = charDoSave(s, id);
  const golpes = golpesDestaque(id).map((m) => `<li style="--gc:${COR_SLOT[m.slot]}"><b>${esc(m.nome)}</b>${cmdHtml(m.cmd, true)}<small>${esc(m.desc)}</small></li>`).join('');
  const u = d.unlock.inicial ? null : d.unlock;
  const mapa = u ? MAPS[u.mapa]?.nome ?? u.mapa : '';
  return `<div class="nr">
    <div class="nr-burst" aria-hidden="true"></div>
    <div class="nr-por"><img class="px" src="${charImg(id, 160, { cs, skin: cs?.skin })}" alt="" width="160" height="160"></div>
    <div class="nr-tx">
      <span class="nr-kick">Entrou no elenco${mapa ? ` · ${esc(mapa)}` : ''}</span>
      <h3 class="nr-nome">${esc(nomeChar(id, cs))}</h3>
      <p class="nr-arq"><b>${esc(d.arquetipo)}</b> · ${esc(d.oficio)}</p>
      ${u?.fala ? `<p class="nr-fala">“${esc(u.fala)}”</p>` : ''}
      <span class="lbl">Golpes de destaque</span>
      <ul class="nr-golpes">${golpes}</ul>
    </div>
  </div>`;
}

/** Abre o cartão de um ou mais recrutas novos, em fila. */
export function openNovoRecruta(ids: CharId | CharId[], onDone?: () => void): ModalHandle | null {
  const fila = Array.isArray(ids) ? [...ids] : [ids];
  const id = fila.shift();
  if (!id) { onDone?.(); return null; }
  const m = openModal({
    kicker: 'Lua de Sangue', title: 'NOVO RECRUTA!',
    html: novoRecrutaHtml(id) + `<div class="nr-acts"><button class="btn" type="button" data-nr="ver">Ver ficha</button></div>`,
    onClose: () => { if (fila.length) openNovoRecruta(fila, onDone); else onDone?.(); },
  });
  m.el.classList.add('nr-modal');
  m.el.querySelector('[data-nr="ver"]')?.addEventListener('click', () => { setFoco(id); m.close(); });
  (m.el.querySelector('[data-nr="ver"]') as HTMLElement | null)?.focus();
  return m;
}

// depuração/prints: window.__ldsUi.novoRecruta('kaua') ou ?novoRecruta=kaua no Hub
if (DEBUG && typeof window !== 'undefined') {
  const w = window as unknown as { __ldsUi?: Record<string, unknown> };
  w.__ldsUi = { ...(w.__ldsUi ?? {}), novoRecruta: (id: CharId) => openNovoRecruta(id) };
}
/** `?novoRecruta=<id>` na URL (só para teste visual). */
export function novoRecrutaDaUrl(): CharId | null {
  if (!DEBUG) return null;
  try { const v = new URLSearchParams(location.search).get('novoRecruta'); return v && (CHAR_IDS as readonly string[]).includes(v) ? (v as CharId) : null; } catch { return null; }
}
