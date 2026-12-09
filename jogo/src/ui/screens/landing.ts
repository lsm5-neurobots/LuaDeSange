// Tela de título (estilo console, sem rolagem): cenário animado do Marco Zero em noite de Lua de Sangue,
// logo em pixel art, "aperte qualquer tecla" piscando e depois o menu vertical (Continuar / Novo jogo /
// Configurações / Sobre o jogo / Sair da conta). Teclado (↑↓ Enter Esc), mouse e toque.
// Com Firebase, Continuar/Novo jogo sem sessão abrem o login antes do Hub ou da criação.
import './landing.css';
import pkg from '../../../package.json';
import type { Screen } from '../../core/router';
import { go } from '../../core/router';
import { startLoop, type Loop } from '../../core/loop';
import { esc, h } from '../../core/dom';
import { G, hasGame, resetGame, startNewGame } from '../../game/state';
import { authExigida, contaRotulo, mensagemAuth, temSessao } from '../../services/authEstado';
import { irParaJogo, sairParaLanding } from '../../services/sessao';
import { recruitArt, petArt } from '../../art/sprites';
import { MAPS } from '../../data/maps';
import { Warmer } from '../../expedition/warm';
import { hubJobs } from '../hubWarm';
import { memberArt, memberImg } from '../hub/live';
import { openSettings } from '../widgets/settings';
import { toast } from '../widgets/toast';
import { TitleScene, type TitleCast } from '../title/scene';
import { renderLogo } from '../title/logo';
import { sobreHtml } from '../title/sobre';

type ItemId = 'continuar' | 'novo' | 'config' | 'sobre' | 'sair';
interface Item { id: ItemId; label: string; desc: string }

const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const CURSOR = `<svg class="tt-cur" viewBox="0 0 7 9" aria-hidden="true" shape-rendering="crispEdges">
  <path d="M0 0h2v1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v1h-2z" fill="#1a0610"/>
  <path d="M1 1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z" fill="#ffd23f"/><path d="M1 1h1v6h-1z" fill="#fff6cf"/></svg>`;

/** Elenco da pose: o líder, o parceiro e o pet do save; sem save, o trio padrão. */
function castFor(): TitleCast {
  if (hasGame()) {
    const s = G();
    const lead = memberArt(s, s.lider) ?? memberArt(s, 'hero');
    const partner = s.parceiro ? memberArt(s, s.parceiro) : null;
    const p = s.pets.find((x) => x.id === s.petAtivo);
    if (lead) return { lead, partner: partner ?? (s.lider !== 'hero' ? memberArt(s, 'hero') : null), pet: p ? petArt(p.tipo, p.variante) : null };
  }
  return { lead: recruitArt('vigia', 'media'), partner: recruitArt('capoeirista', 'escura'), pet: petArt('cachorro', 'caramelo') };
}

function nomeMembro(id: string): string {
  const s = G();
  if (id === 'hero') return s.hero?.nome || 'Herói';
  return s.recs.find((r) => r.id === id)?.nome ?? 'Herói';
}

export function landingScreen(): Screen {
  let root: HTMLElement;
  let el: HTMLElement;
  let scene: TitleScene | null = null;
  let loop: Loop | null = null;
  let phase: 'press' | 'menu' = 'press';
  let sel = 0;
  let items: Item[] = [];
  let panel: { el: HTMLElement; onKey: (e: KeyboardEvent) => void } | null = null;
  let guardUntil = 0; // ignora o clique que acabou de abrir o menu
  let logoKey = '';
  let fontsT = 0;
  const offs: (() => void)[] = [];

  const precisaLogin = () => authExigida() && !temSessao();

  function buildItems(): Item[] {
    const out: Item[] = [];
    const saved = hasGame();
    if (saved) {
      const s = G(), venc = s.vencidos.length, total = Object.keys(MAPS).length;
      out.push({ id: 'continuar', label: 'Continuar', desc: `Volte ao Hub com ${esc(nomeMembro(s.lider))}: nível ${s.heroLv}, ${venc} de ${total} mapas vencidos.` });
    } else if (precisaLogin()) {
      out.push({ id: 'continuar', label: 'Continuar', desc: 'Entre com e-mail ou Google para carregar o seu save.' });
    }
    out.push({ id: 'novo', label: 'Novo jogo', desc: precisaLogin() ? 'Entre na conta e crie o seu herói.' : saved ? 'Cria um herói novo do zero. Apaga o progresso deste save.' : 'Crie o seu herói e saia na primeira expedição, no Marco Zero.' });
    out.push({ id: 'config', label: 'Configurações', desc: 'Gráficos: Automático, Qualidade, Equilibrado ou Desempenho.' });
    out.push({ id: 'sobre', label: 'Sobre o jogo', desc: 'Como funciona, a rota de mapas, a Lua de Sangue e os controles.' });
    if (temSessao()) out.push({ id: 'sair', label: 'Sair da conta', desc: `Conectado como <b>${esc(contaRotulo())}</b>. Sai da conta neste aparelho; o progresso continua salvo na conta.` });
    return out;
  }

  function profileHtml(): string {
    const conta = temSessao() ? esc(contaRotulo() || 'Conta conectada') : authExigida() ? 'Sem conta conectada' : 'Save neste aparelho';
    if (!hasGame()) return `<div class="tt-pf-b"><b>Nenhum herói ainda</b><small>${conta}</small></div>`;
    const s = G(), img = memberImg(s, s.lider, 64);
    return `${img ? `<img src="${img}" alt="" width="40" height="40">` : ''}<div class="tt-pf-b"><b>${esc(nomeMembro(s.lider))}</b><small>Nv ${s.heroLv} · ${s.vitorias} vitórias · ${conta}</small></div>`;
  }

  function renderMenu(): void {
    items = buildItems();
    sel = Math.max(0, Math.min(sel, items.length - 1));
    const ul = el.querySelector('.tt-menu ul')!;
    ul.innerHTML = items.map((it, i) => `<li role="none"><button type="button" role="menuitem" class="tt-item" data-i="${i}" tabindex="${phase === 'menu' ? 0 : -1}">${CURSOR}<span>${it.label}</span></button></li>`).join('');
    el.querySelector('.tt-pf')!.innerHTML = profileHtml();
    select(sel, false);
  }

  function select(i: number, focus = true): void {
    if (!items.length) return;
    sel = (i + items.length) % items.length;
    el.querySelectorAll<HTMLElement>('.tt-item').forEach((b, k) => { b.classList.toggle('on', k === sel); b.setAttribute('aria-current', String(k === sel)); });
    el.querySelector('.tt-desc')!.innerHTML = items[sel].desc;
    if (focus && phase === 'menu') el.querySelector<HTMLElement>(`.tt-item[data-i="${sel}"]`)?.focus({ preventScroll: true });
  }

  function setPhase(p: 'press' | 'menu'): void {
    if (p === phase) return;
    phase = p;
    el.classList.toggle('phase-menu', p === 'menu');
    el.classList.toggle('phase-press', p === 'press');
    scene?.setPhase(p);
    guardUntil = performance.now() + 320;
    el.querySelectorAll<HTMLElement>('.tt-item').forEach((b) => (b.tabIndex = p === 'menu' ? 0 : -1));
    if (p === 'menu') { sel = 0; select(0); }
    else el.querySelector<HTMLElement>('.tt-press')?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ ações
  async function activate(i = sel): Promise<void> {
    if (performance.now() < guardUntil) return;
    const it = items[i]; if (!it) return;
    select(i, false);
    switch (it.id) {
      case 'continuar':
        if (precisaLogin()) go('login'); else irParaJogo();
        break;
      case 'novo':
        if (precisaLogin()) { go('login'); break; }
        if (hasGame()) confirmNovo();
        else { startNewGame(); go('create'); }
        break;
      case 'config':
        openSettings();
        break;
      case 'sobre':
        openPanel('Sobre o jogo', 'Lua de Sangue', `<div class="tp-body">${sobreHtml()}</div>`, [{ label: 'Voltar', act: () => closePanel() }], true);
        break;
      case 'sair':
        try { await sairParaLanding(); } catch (err) { toast(mensagemAuth(err)); }
        break;
    }
  }

  function confirmNovo(): void {
    openPanel('Novo jogo?', 'Atenção', `<p class="tp-warn">Começar do zero apaga o progresso deste save: herói, recrutas, armas, golpes e mapas vencidos. <b>Não dá pra desfazer.</b></p>`, [
      { label: 'Cancelar', act: () => closePanel() },
      { label: 'Apagar e começar', danger: true, act: async () => { closePanel(); await resetGame(); startNewGame(); go('create'); } },
    ]);
  }

  /** Painel no estilo do jogo (por cima do título). Esc fecha; ↑↓/←→ escolhem a opção; Enter confirma. */
  function openPanel(title: string, kicker: string, body: string, opts: { label: string; danger?: boolean; act: () => void }[], wide = false): void {
    closePanel();
    const p = h(`<div class="tt-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="tp-box${wide ? ' wide' : ''}">
        <header><small>${kicker}</small><h2>${title}</h2></header>
        <div class="tp-content">${body}</div>
        <div class="tp-opts">${opts.map((o, i) => `<button type="button" class="tp-opt${o.danger ? ' danger' : ''}" data-o="${i}">${CURSOR}<span>${o.label}</span></button>`).join('')}</div>
        <p class="tp-hint">${coarse() ? 'Toque numa opção' : '<kbd>Esc</kbd> voltar'}</p>
      </div></div>`);
    let o = 0;
    const btns = [...p.querySelectorAll<HTMLButtonElement>('.tp-opt')];
    const pick = (k: number) => { o = (k + btns.length) % btns.length; btns.forEach((b, j) => b.classList.toggle('on', j === o)); btns[o].focus({ preventScroll: true }); };
    btns.forEach((b, j) => { b.addEventListener('click', () => opts[j].act()); b.addEventListener('pointerenter', () => pick(j)); });
    p.addEventListener('pointerdown', (e) => { if (e.target === p) closePanel(); });
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); closePanel(); }
      else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'w' || k === 'a') { e.preventDefault(); pick(o - 1); }
      else if (k === 'ArrowDown' || k === 'ArrowRight' || k === 's' || k === 'd') { e.preventDefault(); pick(o + 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); opts[o].act(); }
      else if (k === 'Tab') { e.preventDefault(); pick(o + (e.shiftKey ? -1 : 1)); }
    };
    el.appendChild(p);
    panel = { el: p, onKey };
    el.classList.add('has-panel');
    pick(0);
  }
  function closePanel(): void {
    if (!panel) return;
    panel.el.remove(); panel = null;
    el.classList.remove('has-panel');
    select(sel);
  }

  // ------------------------------------------------------------ entrada
  const onKey = (e: KeyboardEvent) => {
    if (document.querySelector('.modal')) return; // Configurações (modal próprio cuida do Esc)
    if (panel) { panel.onKey(e); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (phase === 'press') {
      if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'CapsLock', 'Escape'].includes(k)) return;
      e.preventDefault();
      setPhase('menu');
      return;
    }
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); select(sel - 1); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); select(sel + 1); }
    else if (k === 'Enter' || k === ' ' || k === 'j' || k === 'J') { e.preventDefault(); void activate(); }
    else if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); setPhase('press'); }
    else if (k === 'Home') { e.preventDefault(); select(0); }
    else if (k === 'End') { e.preventDefault(); select(items.length - 1); }
  };

  // ------------------------------------------------------------ logo (pixel art em passo inteiro)
  function fitLogo(force = false): void {
    if (!scene) return;
    const P = scene.portrait, sc = scene.scale;
    const want = Math.round(P ? scene.VW * 0.84 : Math.min(scene.VW * 0.5, 300));
    const key = `${want}|${sc}|${P}`;
    if (!force && key === logoKey) return;
    logoKey = key;
    const art = renderLogo(want);
    const host = el.querySelector('.tt-logo-art')!;
    art.cv.className = 'tt-logo-cv';
    art.cv.style.width = art.w * sc + 'px';
    art.cv.style.height = art.h * sc + 'px';
    art.cv.setAttribute('role', 'img'); art.cv.setAttribute('aria-label', 'Lua de Sangue');
    host.replaceChildren(art.cv);
    el.style.setProperty('--px', sc + 'px');
  }

  function mount(r: HTMLElement): void {
    root = r;
    phase = 'press'; sel = 0;
    const touch = coarse();
    el = h(`<section class="screen title phase-press" aria-label="Lua de Sangue: tela de título">
      <div class="tt-stage"></div>
      <div class="tt-logo">
        <div class="tt-logo-art"></div>
        <p class="tt-tag"><span>Sobreviva ao Brasil</span></p>
      </div>
      <button type="button" class="tt-press"><span>${touch ? 'Toque para começar' : 'Aperte qualquer tecla'}</span></button>
      <p class="tt-copy">© 2026 Lua de Sangue · beat 'em up de zumbis feito no Brasil</p>
      <nav class="tt-menu" aria-label="Menu principal"><ul role="menu"></ul></nav>
      <div class="tt-pf" aria-label="Save"></div>
      <div class="tt-bottom">
        <p class="tt-desc" aria-live="polite"></p>
        <p class="tt-hints">${touch ? 'Toque numa opção · <kbd>‹</kbd> volta pro título' : '<kbd>↑</kbd><kbd>↓</kbd> escolher <kbd>Enter</kbd> confirmar <kbd>Esc</kbd> voltar'}</p>
      </div>
      <button type="button" class="tt-back" aria-label="Voltar ao título">‹</button>
      <span class="tt-ver">v${esc(String(pkg.version))}</span>
    </section>`);
    root.replaceChildren(el);

    scene = new TitleScene(el.querySelector('.tt-stage') as HTMLElement);
    scene.setCast(castFor());
    renderMenu();
    fitLogo(true);
    const ro = new ResizeObserver(() => fitLogo());
    ro.observe(el);
    offs.push(() => ro.disconnect());
    // a 1ª versão do logo pode ter saído com a fonte reserva: refaz quando a Bungee chegar
    if (document.fonts?.load) {
      void document.fonts.load('400 48px "Bungee"').then(() => { if (el.isConnected) fitLogo(true); }).catch(() => {});
      fontsT = window.setTimeout(() => { if (el.isConnected) fitLogo(true); }, 1500);
    }

    // entrada
    document.addEventListener('keydown', onKey);
    offs.push(() => document.removeEventListener('keydown', onKey));
    el.addEventListener('pointerdown', (e) => {
      if (panel || phase !== 'press') return;
      if ((e.target as HTMLElement).closest('.tt-ver')) return;
      e.preventDefault();
      setPhase('menu');
    });
    el.querySelector('.tt-press')!.addEventListener('click', () => setPhase('menu'));
    el.querySelector('.tt-back')!.addEventListener('click', () => setPhase('press'));
    const ul = el.querySelector('.tt-menu ul') as HTMLElement;
    ul.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.tt-item'); if (!b || phase !== 'menu') return;
      void activate(Number(b.dataset.i));
    });
    ul.addEventListener('pointerover', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.tt-item'); if (!b || phase !== 'menu') return;
      const i = Number(b.dataset.i); if (i !== sel) select(i);
    });
    el.addEventListener('pointermove', (e) => { scene?.setPointer((e.clientX / Math.max(1, innerWidth)) * 2 - 1); });
    el.querySelector<HTMLElement>('.tt-press')?.focus({ preventScroll: true });

    // laço: cenário + no tempo que sobra gera os zumbis e aquece a próxima tela (Hub/criação)
    const warm = new Warmer();
    warm.add(hubJobs());
    let bank = 0, last = 0;
    loop = startLoop((dt) => {
      const t0 = performance.now();
      scene?.draw(dt);
      const fdt = last ? t0 - last : 16; last = t0;
      bank = Math.max(-100, Math.min(150, bank + 30 - fdt));
      const used = performance.now() - t0;
      if (scene?.generating && used < 10) scene.genStep();
      else if (warm.pending && bank > 0) bank -= warm.run(Math.max(0, Math.min(bank, 24 - used)));
    });
  }

  return {
    mount,
    unmount() {
      loop?.stop(); loop = null;
      clearTimeout(fontsT);
      offs.splice(0).forEach((f) => f());
      panel = null;
      scene?.dispose(); scene = null;
    },
  };
}
