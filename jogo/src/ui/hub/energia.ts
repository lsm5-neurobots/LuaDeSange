// Energia na UI (reutilizável): medidor do topo do Hub, estado do botão de partir, recarga com fichas e a tela
// "Sem energia". Regras em game/energia.ts; números em data/balance.ts (bloco ENERGIA).
//
// Uso:
//   const stop = montarMedidor(host, { mapId: () => mapaAtual, botao: ctaDaExpedicao });   // tique de 1 s, para sozinho
//   const e = estadoExpedicao(G(), mapId);   // { pode, custo, faltaMs, texto } para qualquer botão de partir
//   if (!e.pode) abrirSemEnergia(mapId);
import './energia.css';
import { esc } from '../../core/dom';
import { G, mutate, type GameState } from '../../game/state';
import {
  energiaAgora, energiaInt, custoExpedicao, msAteExpedir, proximoPontoMs, cheiaEmMs, recargaInfo, recarregar,
  relogioEnergia, energiaIsentaAqui, energiaDaUrl, aplicarEnergiaDebug, type RecargaInfo,
} from '../../game/energia';
import { ENERGIA_MAX, ENERGIA_RECARGA_PONTOS, ENERGIA_REGEN_MIN } from '../../data/balance';
import { MAPS } from '../../data/maps';
import { fmtCountdown } from '../../game/worldClock';
import { itemImg } from '../../art/items';
import { modoRemoto } from '../../services/api';
import { openModal, type ModalHandle } from '../widgets/modal';
import { toast } from '../widgets/toast';
import { DEBUG } from '../../core/debug';

export interface EstadoExpedicao {
  pode: boolean;
  custo: number;
  /** ms até poder partir (0 = já pode; Infinity = custo acima do máximo) */
  faltaMs: number;
  /** "Custa 15" ou "Energia volta em 1h12" */
  texto: string;
  isento: boolean;
}

/** Pode partir nesse mapa agora? Verificação/debug (?seed, ?fixed, E2E, ?energia=cheia) nunca bloqueia. */
export function estadoExpedicao(s: GameState, mapId: string, now = relogioEnergia()): EstadoExpedicao {
  const isento = energiaIsentaAqui();
  const custo = isento ? 0 : custoExpedicao(s, mapId);
  const faltaMs = isento ? 0 : msAteExpedir(s, mapId, now);
  const pode = faltaMs <= 0;
  const texto = pode
    ? (custo ? `Custa ${custo} de energia` : isento ? 'Sem custo (verificação)' : 'Grátis')
    : Number.isFinite(faltaMs) ? `Energia volta em ${fmtCountdown(faltaMs)}` : 'Energia insuficiente';
  return { pode, custo, faltaMs, texto, isento };
}

const textoRecarga = (r: RecargaInfo): string =>
  r.preco == null ? `Recargas de hoje: ${r.feitas}/${r.limite}` : `Recarregar +${ENERGIA_RECARGA_PONTOS} (${r.preco} fichas) · ${r.feitas}/${r.limite} hoje`;
const tituloRecarga = (r: RecargaInfo): string =>
  r.motivo === 'limite' ? 'Limite de recargas de hoje (zera à meia-noite)'
    : r.motivo === 'fichas' ? 'Fichas insuficientes'
    : r.motivo === 'teto' ? 'Energia já está no teto'
    : r.motivo === 'relogio' ? 'Relógio do aparelho voltou: recarga bloqueada até o dia certo'
    : `Troca fichas por ${ENERGIA_RECARGA_PONTOS} de energia (pode passar do máximo)`;

/** Botão "Recarregar (X fichas) · n/3 hoje". */
export function botaoRecargaHtml(s: GameState, now = relogioEnergia(), cls = 'en-rec'): string {
  const r = recargaInfo(s, now);
  return `<button class="${cls}" type="button" data-energia="recarregar"${r.pode ? '' : ' disabled'} title="${esc(tituloRecarga(r))}">
    ${r.preco != null ? itemImg('fichas', 14) : ''}<span>${esc(textoRecarga(r))}</span></button>`;
}

/** Compra uma recarga (grava e avisa). */
export function recarregarUi(): boolean {
  let pago: number | null = null;
  mutate((s) => { pago = recarregar(s, relogioEnergia()); });
  if (pago == null) { toast(tituloRecarga(recargaInfo(G(), relogioEnergia()))); return false; }
  toast(`+${ENERGIA_RECARGA_PONTOS} de energia · −${pago} fichas`);
  return true;
}

/** HTML do medidor (raio/pilha em pixel art, atual/máximo, barra, próximo ponto e custo da expedição). */
export function medidorHtml(s: GameState, mapId: string | null, now = relogioEnergia()): string {
  const v = energiaAgora(s, now), n = energiaInt(s, now);
  const acima = v >= ENERGIA_MAX;
  const prox = proximoPontoMs(s, now), cheia = cheiaEmMs(s, now);
  const pct = Math.min(100, (Math.min(v, ENERGIA_MAX) / ENERGIA_MAX) * 100);
  const e = mapId ? estadoExpedicao(s, mapId, now) : null;
  const sub = acima ? (v > ENERGIA_MAX ? `+${n - ENERGIA_MAX} acima do máximo` : 'cheia') : `+1 em ${fmtCountdown(prox)}`;
  const custo = e ? `<span class="en-custo${e.pode ? '' : ' falta'}" title="${esc(MAPS[mapId!]?.nome ?? '')}">Expedição <b>${e.custo}</b></span>` : '';
  return `<div class="en-box${n === 0 ? ' zero' : ''}${acima ? ' cheia' : ''}" title="Energia: ${n}/${ENERGIA_MAX}${cheia ? ` · cheia em ${fmtCountdown(cheia)}` : ''}">
      ${itemImg('energia', 22, 'ico en-ico')}
      <span class="en-num"><b>${n}</b><small>/${ENERGIA_MAX}</small></span>
      <span class="en-mid"><span class="en-bar"><i style="width:${pct.toFixed(1)}%"></i></span><small class="en-sub">${sub}</small></span>
      ${custo}
    </div>`;
}

let debugAplicado = false;
/** ?energia=cheia|vazia (uma vez por carga da página). Logado, só "vazia" (as rules recusam energia sem tempo). */
export function aplicarEnergiaDaUrl(): void {
  if (!DEBUG) return;
  if (debugAplicado || typeof location === 'undefined') return;
  debugAplicado = true;
  const modo = energiaDaUrl(location.search);
  if (modo === 'cheia' && modoRemoto()) { if (DEBUG) console.warn('[energia] ?energia=cheia só funciona sem conta (rules)'); return; }
  if (modo === 'cheia' || modo === 'vazia') mutate((s) => { aplicarEnergiaDebug(s, modo, relogioEnergia()); });
}

/** Desabilita (ou libera) um botão de partir, com o texto "Energia volta em 1h12" num <span class="en-cta">. */
export function aplicarBotaoExpedicao(btn: HTMLButtonElement, mapId: string, now = relogioEnergia()): EstadoExpedicao {
  const e = estadoExpedicao(G(), mapId, now);
  // o botão do Hub só abre a campanha (que mostra o bloqueio e a recarga); nunca fica desabilitado
  btn.classList.toggle('en-bloq', !e.pode);
  let span = btn.querySelector<HTMLElement>('.en-cta');
  if (!span) { span = document.createElement('span'); span.className = 'en-cta'; btn.appendChild(span); }
  const html = `${itemImg('energia', 14)}${esc(e.pode ? (e.custo ? `−${e.custo}` : e.isento ? '' : 'grátis') : e.texto)}`;
  if (span.dataset.h !== html) { span.dataset.h = html; span.innerHTML = html; }
  btn.title = e.pode ? e.texto : `${e.texto} · ou recarregue com fichas`;
  return e;
}

/**
 * Monta o medidor em `host` (topo do Hub) com tique de 1 s. `botao` (opcional) é o botão de partir que fica
 * desabilitado sem energia. Clique no medidor abre a tela de energia (recarga). Devolve a função que desmonta.
 */
export function montarMedidor(host: HTMLElement, opts: { mapId?: () => string; botao?: HTMLButtonElement | null } = {}): () => void {
  aplicarEnergiaDaUrl();
  host.classList.add('en-host');
  host.setAttribute('role', 'button');
  host.tabIndex = 0;
  host.setAttribute('aria-label', 'Energia');
  const render = () => {
    if (!host.isConnected) { stop(); return; }
    let s: GameState;
    try { s = G(); } catch { return; }
    const now = relogioEnergia(), mapId = opts.mapId?.() ?? null;
    const html = medidorHtml(s, mapId, now) + botaoRecargaHtml(s, now);
    if (host.dataset.h !== html) { host.dataset.h = html; host.innerHTML = html; }
    if (opts.botao && mapId) aplicarBotaoExpedicao(opts.botao, mapId, now);
  };
  const onClick = (e: Event) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-energia=recarregar]')) { e.stopPropagation(); recarregarUi(); render(); return; }
    abrirEnergia(opts.mapId?.() ?? null);
  };
  const onKey = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === host) { e.preventDefault(); e.stopPropagation(); abrirEnergia(opts.mapId?.() ?? null); } };
  host.addEventListener('click', onClick);
  host.addEventListener('keydown', onKey);
  const iv = setInterval(render, 1000);
  function stop() { clearInterval(iv); host.removeEventListener('click', onClick); host.removeEventListener('keydown', onKey); }
  render();
  return stop;
}

/** Tela de energia: sem energia (título "Sem energia" e contagem até poder partir) ou só informação + recarga. */
function telaHtml(s: GameState, mapId: string | null, now: number): string {
  const e = mapId ? estadoExpedicao(s, mapId, now) : null;
  const cheia = cheiaEmMs(s, now);
  const conta = e && !e.pode
    ? `<p class="en-falta">${Number.isFinite(e.faltaMs) ? `Energia volta em <b>${fmtCountdown(e.faltaMs)}</b>` : 'Energia insuficiente para este mapa'}</p>
       <p class="en-nota">${esc(MAPS[mapId!]?.nome ?? 'Expedição')} custa <b>${e.custo}</b>. A barra enche sozinha, 1 ponto a cada ${ENERGIA_REGEN_MIN} min${cheia ? ` (cheia em ${fmtCountdown(cheia)})` : ''}.</p>`
    : `<p class="en-nota">${cheia ? `Cheia em <b>${fmtCountdown(cheia)}</b>.` : 'Barra cheia.'} Cada expedição gasta energia; recuar ou cair devolve uma parte.</p>`;
  return `${medidorHtml(s, mapId, now)}${conta}<div class="en-acts">${botaoRecargaHtml(s, now, 'btn en-rec big')}</div>
    <p class="en-nota fino">Recargas com fichas: o preço sobe a cada uma no mesmo dia e zera à meia-noite.</p>`;
}
let telaAberta: ModalHandle | null = null;
export function abrirEnergia(mapId: string | null, opts: { semEnergia?: boolean; onPronto?: () => void } = {}): ModalHandle {
  telaAberta?.close();
  const s0 = G();
  const sem = opts.semEnergia ?? (mapId ? !estadoExpedicao(s0, mapId).pode : false);
  let iv = 0;
  const m = openModal({ kicker: 'Energia', title: sem ? 'Sem energia' : 'Energia', html: '', onClose: () => { clearInterval(iv); if (telaAberta === m) telaAberta = null; } });
  m.el.classList.add('en-modal');
  const render = () => {
    if (!m.el.isConnected) { clearInterval(iv); return; }
    const html = telaHtml(G(), mapId, relogioEnergia());
    if (m.body.dataset.h !== html) { m.body.dataset.h = html; m.body.innerHTML = html; }
    const h2 = m.el.querySelector('h2');
    if (h2 && mapId) { const t = estadoExpedicao(G(), mapId).pode ? 'Energia' : 'Sem energia'; if (h2.lastChild?.textContent !== t && h2.lastChild) h2.lastChild.textContent = t; }
    if (sem && mapId && opts.onPronto && estadoExpedicao(G(), mapId).pode) {
      if (!m.body.querySelector('[data-energia=partir]')) m.body.querySelector('.en-acts')?.insertAdjacentHTML('beforeend', '<button class="btn big red" type="button" data-energia="partir">Partir ▶</button>');
    }
  };
  m.body.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-energia=recarregar]')) { recarregarUi(); m.body.dataset.h = ''; render(); }
    else if (t.closest('[data-energia=partir]')) { m.close(); opts.onPronto?.(); }
  });
  iv = window.setInterval(render, 1000);
  render();
  telaAberta = m;
  return m;
}
/** Atalho: a tela "Sem energia" para o mapa (com "Partir" quando a energia der, se `onPronto`). */
export const abrirSemEnergia = (mapId: string, onPronto?: () => void): ModalHandle => abrirEnergia(mapId, { semEnergia: true, onPronto });
