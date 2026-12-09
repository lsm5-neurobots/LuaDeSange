// TELA DE CAMPANHA: escolha do destino da expedição num mapa-múndi do Brasil com a rota dos destinos.
// Setas / LB·RB andam pela rota, Enter / Start parte, Esc / B volta; toque seleciona e a gaveta (celular) abre.
// A partida segue o fluxo de sempre (expedicao.ts → partir → tela da expedição monta plano, kits e time).
import './campanha.css';
import { esc, h } from '../../core/dom';
import { on } from '../../core/events';
import { G } from '../../game/state';
import { MAPS, type MapDef } from '../../data/maps';
import { ORDEM_MAPAS } from '../../data/elenco';
import { mapPronto, zombieIconSrc, preloadModalCache, prewarmMapPreviews } from '../hub/mapSelect';
import { luaStatus, tickLuaSelos } from '../hub/luaSelo';
import { toast } from '../widgets/toast';
import { abrirEnergia, abrirSemEnergia, recarregarUi } from '../hub/energia';
import { nosCampanha, ordemCampanha, rotaRevelada, selecaoInicial, trechosNovos, vizinho, type NoCampanha, type SaveCampanha } from './estado';
import { MapaCampanha } from './mapaCanvas';
import { LOCK, energiaNo, painelHtml, partirHtml } from './painel';

const ROTA_KEY = 'lds-campanha-rota';
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* sem storage */ } };
const reduzMov = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const celular = () => innerWidth <= 820;

let aberta: { close(): void } | null = null;
export const campanhaAberta = (): boolean => !!aberta;

/**
 * Abre a campanha. `partir(mapId)` é chamado depois da animação de zoom no nó (a tela fecha antes).
 */
export function openCampanha(o: { inicial?: string; partir: (mapId: string) => void }): { close(): void } {
  aberta?.close();
  void preloadModalCache();
  let rota: MapDef[] = ordemCampanha(MAPS, ORDEM_MAPAS);
  const calc = () => nosCampanha(G() as unknown as SaveCampanha, rota, mapPronto);
  let nos: NoCampanha[] = calc();
  let sel = o.inicial && nos.some((n) => n.id === o.inicial && n.jogavel) ? o.inicial : selecaoInicial(G() as unknown as SaveCampanha, nos);
  let lua = luaStatus();
  let saindo = false;

  const root = h(`<div class="modal cmp${lua.ativa ? ' lua' : ''}" role="dialog" aria-modal="true" aria-label="Campanha: escolha o destino">
    <header class="cmp-top">
      <div class="cmp-tit"><small>Expedição</small><b>Campanha</b></div>
      <div class="cmp-prog" data-prog></div>
      <div class="cmp-luachip" data-luachip></div>
      <button class="cmp-x" type="button" data-act="fechar" aria-label="Voltar ao Hub"><kbd>Esc</kbd> Voltar</button>
    </header>
    <div class="cmp-mapa">
      <div class="cmp-zoom">
        <canvas class="cmp-cv cmp-cvb" aria-hidden="true"></canvas>
        <div class="cmp-nos" role="listbox" aria-label="Destinos da rota"></div>
        <canvas class="cmp-cv cmp-cvt" aria-hidden="true"></canvas>
      </div>
      <div class="cmp-dica" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> rota · <kbd>Enter</kbd> partir · <kbd>Esc</kbd> voltar</div>
      <div class="cmp-flash"></div>
    </div>
    <aside class="cmp-painel" data-aberto="0">
      <button class="cmp-alca" type="button" data-act="gaveta" aria-label="Detalhes do destino"><i></i></button>
      <div class="cmp-scroll"></div>
      <div class="cmp-go"></div>
    </aside>
  </div>`);
  document.body.appendChild(root);
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const mapaEl = $('.cmp-mapa'), zoomEl = $('.cmp-zoom'), nosEl = $('.cmp-nos'), scrollEl = $('.cmp-scroll'), goEl = $('.cmp-go'), painel = $('.cmp-painel');
  const mapa = new MapaCampanha($<HTMLCanvasElement>('.cmp-cvb'), $<HTMLCanvasElement>('.cmp-cvt'));
  mapa.lua = lua.ativa;

  // ---------- nós (DOM sobre o canvas) ----------
  const noHtml = (n: NoCampanha) => {
    const m = MAPS[n.id], bloq = n.estado === 'bloqueado';
    const icon = bloq ? LOCK : n.chefe ? `<img class="px" ${zombieIconSrc(n.chefe, !n.chefeVisto)} alt="">` : '';
    const nome = bloq ? '???' : esc(m.nome);
    const est = n.vencido ? `<span class="cmp-nest">${'★'.repeat(n.estrelas)}<i>${'★'.repeat(3 - n.estrelas)}</i></span>` : n.estado === 'atual' ? '<span class="cmp-nnovo">!</span>' : '';
    return `<button class="cmp-no est-${n.estado}" type="button" role="option" data-act="no" data-id="${n.id}" aria-selected="${n.id === sel}"
      aria-label="${esc(`${n.idx + 1}. ${bloq ? 'Destino trancado' : m.nome} · ${n.estado}`)}">
      <span class="cmp-med">${icon}<span class="cmp-nidx">${n.idx + 1}</span></span>${est}<span class="cmp-nome">${nome}</span></button>`;
  };
  const renderNos = () => {
    nosEl.innerHTML = nos.map(noHtml).join('');
    posNos();
  };
  const posNos = () => {
    nosEl.querySelectorAll<HTMLElement>('.cmp-no').forEach((b) => {
      const p = mapa.pts.find((q) => q.id === b.dataset.id);
      if (!p) return;
      const x = p.x * mapa.s, w = mapa.W * mapa.s;
      b.style.left = x + 'px'; b.style.top = p.y * mapa.s + 'px';
      // nome perto da borda: cresce para dentro do mapa
      b.classList.toggle('lbl-esq', x > w - 64);
      b.classList.toggle('lbl-dir', x < 64);
    });
  };

  /** Troca a barra de partir sem perder o foco (teclado/controle). */
  const setGo = (html: string) => {
    const at = document.activeElement as HTMLElement | null;
    const k = at && goEl.contains(at) ? (at.dataset.act ? `[data-act="${at.dataset.act}"]` : at.dataset.energia ? '[data-energia]' : '') : '';
    goEl.innerHTML = html; goEl.dataset.h = html;
    if (k) goEl.querySelector<HTMLElement>(k)?.focus({ preventScroll: true });
  };
  const renderPainel = () => {
    const s = G(), m = MAPS[sel], no = nos.find((n) => n.id === sel)!;
    const top = scrollEl.scrollTop;
    scrollEl.innerHTML = painelHtml(s, m, no, nos.length, lua);
    scrollEl.scrollTop = top;
    setGo(partirHtml(s, m, no, energiaNo(s, m.id)));
    const venc = nos.filter((n) => n.vencido).length, est = nos.reduce((a, n) => a + n.estrelas, 0);
    $('[data-prog]').innerHTML = `<span><b>${venc}</b>/${nos.length} vencidos</span><span class="cmp-est">★ <b>${est}</b>/${nos.length * 3}</span>`;
    $('[data-luachip]').innerHTML = lua.ativa ? `<span class="on">LUA DE SANGUE · até 00h</span>` : `<span>${esc(lua.texto)}</span>`;
  };

  // o mapa do Brasil fica limpo: sem o personagem andando pela rota
  const syncLider = () => mapa.setLider(null, '');

  const selecionar = (id: string, foco = false) => {
    if (!MAPS[id]) return;
    const mudou = id !== sel;
    sel = id;
    nosEl.querySelectorAll<HTMLElement>('.cmp-no').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === sel)));
    mapa.setEstado(nos, rotaRevelada(nos), sel);
    const no = nos.find((n) => n.id === id);
    if (mudou && no?.jogavel) mapa.andarAte(id);
    if (foco) nosEl.querySelector<HTMLElement>(`.cmp-no[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    renderPainel();
  };

  const layout = () => {
    const r = mapaEl.getBoundingClientRect();
    const mob = celular();
    const pad = mob ? { t: 6, r: 30, b: Math.min(r.height * 0.42, 250), l: 6 } : { t: 8, r: 8, b: 8, l: 8 };
    mapa.resize(r.width, r.height, pad, nos.map((n) => n.id), mob);
    mapa.setEstado(nos, rotaRevelada(nos), sel);
    posNos();
  };

  const refresh = () => {
    rota = ordemCampanha(MAPS, ORDEM_MAPAS);
    const antes = nos.map((n) => n.id).join();
    nos = calc();
    if (!nos.some((n) => n.id === sel)) sel = selecaoInicial(G() as unknown as SaveCampanha, nos);
    if (nos.map((n) => n.id).join() !== antes) layout();
    renderNos();
    mapa.setEstado(nos, rotaRevelada(nos), sel);
    syncLider();
    renderPainel();
  };

  // ---------- partida com zoom no nó ----------
  const partir = () => {
    const no = nos.find((n) => n.id === sel);
    if (saindo || !no) return;
    const en = energiaNo(G(), sel);
    if (!no.jogavel) { toast(no.estado === 'construcao' ? 'Este destino ainda está em construção' : `Trancado · vença ${no.requerNome ?? 'o destino anterior'}`); return; }
    if (en && !en.ok) { abrirSemEnergia(sel, () => { renderPainel(); partir(); }); return; }
    saindo = true;
    const id = sel, c = mapa.centroCss(id);
    const fim = () => { close(); o.partir(id); };
    if (reduzMov() || !c) { fim(); return; }
    root.classList.add('saindo');
    zoomEl.style.transformOrigin = `${c.x}px ${c.y}px`;
    requestAnimationFrame(() => { zoomEl.classList.add('zoom'); });
    setTimeout(fim, 820);
  };

  // ---------- eventos ----------
  const onClick = (e: Event) => {
    if ((e.target as HTMLElement).closest('[data-energia="recarregar"]')) { e.stopPropagation(); recarregarUi(); renderPainel(); return; }
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!t || t.hasAttribute('disabled') || saindo) return;
    const a = t.dataset.act;
    if (a === 'fechar') close();
    else if (a === 'no') {
      const id = t.dataset.id!;
      if (id === sel && celular()) painel.dataset.aberto = painel.dataset.aberto === '1' ? '0' : '1';
      selecionar(id);
    } else if (a === 'partir') partir();
    else if (a === 'energia') abrirEnergia(sel, { onPronto: () => renderPainel() });
    else if (a === 'gaveta') painel.dataset.aberto = painel.dataset.aberto === '1' ? '0' : '1';
    else if (a === 'trocar') { close(); toast('Escolha líder, parceiro e pet no Elenco do Hub', 2600); }
  };
  root.addEventListener('click', onClick);
  nosEl.addEventListener('focusin', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.cmp-no');
    if (b && b.dataset.id !== sel) selecionar(b.dataset.id!);
  });
  const onKey = (e: KeyboardEvent) => {
    if (saindo || e.ctrlKey || e.metaKey || e.altKey) return;
    // outro modal por cima (tela de energia): ele cuida das teclas
    if ([...document.querySelectorAll('.modal')].some((m) => m !== root)) return;
    const k = e.key, tg = e.target as HTMLElement;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'ArrowRight' || k === 'ArrowDown') {
      e.preventDefault();
      selecionar(vizinho(nos, sel, k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1), true);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      const emNo = tg === document.body || tg === root || tg.classList?.contains('cmp-no');
      if (k === 'Enter' && emNo) { e.preventDefault(); partir(); }
    }
  };
  document.addEventListener('keydown', onKey, true);

  // controle: o padTick do Hub faz foco espacial (d-pad), A e B; aqui LB/RB andam pela rota e Start parte
  let padAntes: boolean[] = [];
  const padPoll = () => {
    let g: Gamepad | null = null;
    try { g = [...(navigator.getGamepads?.() ?? [])].find((x) => x && x.connected) ?? null; } catch { g = null; }
    if (!g) { padAntes = []; return; }
    const now = g.buttons.map((b) => b.pressed || b.value > 0.5), down = (i: number) => !!now[i] && !padAntes[i];
    if (down(4)) selecionar(vizinho(nos, sel, -1), true);
    if (down(5)) selecionar(vizinho(nos, sel, 1), true);
    if (down(9)) partir();
    padAntes = now;
  };

  // ---------- laço ----------
  let raf = 0, last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    mapa.tick(dt);
    padPoll();
    raf = requestAnimationFrame(loop);
  };

  const ro = new ResizeObserver(() => layout());
  ro.observe(mapaEl);
  const offState = on('state:changed', () => { if (!saindo) refresh(); });
  const stopLua = tickLuaSelos(root, () => { lua = luaStatus(); mapa.lua = lua.ativa; root.classList.toggle('lua', lua.ativa); renderPainel(); });
  const luaIv = setInterval(() => { lua = luaStatus(); renderPainel(); }, 30_000);
  // energia: o medidor e a contagem do PARTIR andam a cada segundo (só a barra de baixo)
  const enIv = setInterval(() => {
    if (saindo || !root.isConnected) return;
    const s = G(), m = MAPS[sel], no = nos.find((n) => n.id === sel);
    if (!m || !no) return;
    const html = partirHtml(s, m, no, energiaNo(s, m.id));
    if (html === goEl.dataset.h) return;
    setGo(html);
  }, 1000);

  function close(): void {
    if (!root.isConnected) return;
    cancelAnimationFrame(raf);
    ro.disconnect(); offState(); stopLua(); clearInterval(luaIv); clearInterval(enIv);
    document.removeEventListener('keydown', onKey, true);
    root.remove();
    if (aberta === handle) aberta = null;
  }
  const handle = { close };
  aberta = handle;

  // primeira montagem
  layout();
  renderNos();
  syncLider();
  mapa.colocar(sel);
  // rota que se desenha: trechos revelados desde a última visita
  const rev = rotaRevelada(nos), visto = lsGet(ROTA_KEY);
  const novos = trechosNovos(visto == null ? null : Number(visto), rev);
  if (novos && !reduzMov()) {
    mapa.desenharRota(novos.de, novos.ate);
    const prevNo = nos[novos.de];
    if (prevNo) { mapa.colocar(prevNo.id); setTimeout(() => { if (root.isConnected) mapa.andarAte(sel); }, Math.min(2400, (novos.ate - novos.de) * 900 + 200)); }
  }
  lsSet(ROTA_KEY, String(rev));
  mapa.setEstado(nos, rev, sel);
  renderPainel();
  raf = requestAnimationFrame(loop);
  // prévias dos outros destinos depois da do selecionado (o worker atende em ordem)
  setTimeout(() => { if (root.isConnected) try { prewarmMapPreviews(); } catch { /* arte ainda carregando */ } }, 1500);
  requestAnimationFrame(() => nosEl.querySelector<HTMLElement>(`.cmp-no[data-id="${CSS.escape(sel)}"]`)?.focus({ preventScroll: true }));
  return handle;
}
