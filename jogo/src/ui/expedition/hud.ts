// HUD da expedição no estilo console (Cosmic Invasion): bloco do líder no canto (retrato + vida com faixa recuperável +
// Focus + golpes), parceiro menor ao lado, selo da Lua de Sangue. Todo o resto (recuar, mochila, diário, relógio/clima,
// controles, configurações) mora no menu de pausa (Esc / P / Start). Dicas de controle só nas primeiras saídas e por
// contexto (baú, sobrevivente). Lê o mundo (handle.world) a cada quadro e só escreve no DOM quando o valor muda.
// Também apresenta o chefe (WARNING + cartão com nome e epíteto) dirigido pela fase 'warning' do motor.
import './hud.css';
import { esc } from '../../core/dom';
import type { ExpeditionHandle } from '../../expedition/engine';
import type { Fighter, World } from '../../expedition/world';
import { curArena } from '../../expedition/world';
import { golpeHud } from '../../expedition/golpes';
import { FOCUS_COST } from '../../expedition/ci';
import { ambienteHud } from '../../expedition/ambiente';
import { golpeImg, itemImg } from '../../art/items';
import { portrait, recruitArt, type ActorArt } from '../../art/sprites';
import { ZOMBIES, type ZombieId } from '../../data/zombies';
import { MAPS } from '../../data/maps';
import { openSettings } from '../widgets/settings';

/** Epíteto do cartão de apresentação (nosso texto; sem campo no dado do zumbi). */
const EPITETO: Partial<Record<ZombieId, string>> = {
  brutamonte: 'O muro da ponte',
  acougueiro: 'O talho do Marco Zero',
  chorona: 'O lamento de Olinda',
  meianoite: 'O gigante do carnaval',
  vendedorfitas: 'O laço do Bonfim',
  ascensorista: 'O senhor do Lacerda',
  erveira: 'A garrafada maldita',
  estivador: 'O gancho do cais',
  passista: 'A rainha das plumas',
  maquinista: 'O bonde sem freio',
  onca: 'A sombra da samaúma',
  cobragrande: 'A lenda do remanso',
  tamandua: 'O abraço do Pantanal',
  reijacare: 'O coroado de aguapé',
};
export function epiteto(id: ZombieId): string {
  const z = ZOMBIES[id];
  return EPITETO[id] ?? `${z.boss === 'chefe' ? 'Chefe' : 'Mini boss'} de ${MAPS[z.mapa]?.nome ?? 'lugar nenhum'}`;
}

/** Duração da fase de WARNING no motor (director.startArena). */
const WARN_T = 3.2, WARN_STRIPES = 1.5;
const DICAS_KEY = 'lds.dicas.n';
const SPEC = ['U', 'I', 'O'];

/** Busto em passo inteiro (cabeça e ombros) recortado do quadro parado; se falhar, o portrait() inteiro. */
function bust(art: ActorArt, size: number): HTMLCanvasElement {
  const src = art.frame('idle', 0), w = src.width, h = src.height;
  let d: Uint8ClampedArray;
  try { d = src.getContext('2d')!.getImageData(0, 0, w, h).data; } catch { return portrait(art, size); }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return portrait(art, size);
  // altura do busto ≈ 40% da figura; centro horizontal = meio da cabeça (linhas do topo)
  const bh = Math.max(8, Math.round((y1 - y0 + 1) * 0.4));
  let hx0 = w, hx1 = -1;
  for (let y = y0; y < y0 + Math.round(bh * 0.45); y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; }
  const cx = hx1 >= 0 ? (hx0 + hx1) / 2 : (x0 + x1) / 2;
  const s = Math.max(1, Math.floor(size / bh));
  const sw = Math.ceil(size / s), sh = Math.ceil(size / s);
  const sx = Math.round(cx - sw / 2), sy = y0 - Math.round(bh * 0.06);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  g.drawImage(src, sx, sy, sw, sh, 0, 0, sw * s, sh * s);
  return c;
}

const artOf = (f: Fighter): ActorArt => f.art ?? recruitArt(f.m.recTipo ?? 'vigia', f.m.skin ?? 'media');

export interface HudHandle {
  destroy(): void; paused(): boolean; setPause(p: boolean): void;
  /** Teclado: a tela liga isto num listener de window registrado ANTES do motor (assim a pausa engole as teclas). */
  onKey(e: KeyboardEvent): void;
}

export function mountHud(section: HTMLElement, handle: ExpeditionHandle, opts: { onRetreat(): void }): HudHandle {
  const w: World = handle.world, cfg = w.cfg, manual = !!cfg.manual;
  const host = document.createElement('div');
  host.className = 'ch';
  host.innerHTML = `
    <div class="ch-team"></div>
    <div class="ch-moon" hidden></div>
    <div class="ch-area" aria-live="polite"></div>
    <div class="ch-ctx" aria-live="polite"></div>
    <div class="ch-tips" hidden></div>
    <button class="ch-pbtn" type="button" aria-label="Pausar (Esc)" title="Pausar (Esc)"><i></i><i></i></button>
    <div class="ch-intro" aria-live="assertive">
      <div class="ch-warn"><div class="ch-stripe"></div><b>WARNING</b><span class="ch-wsub"></span><div class="ch-stripe b"></div></div>
      <div class="ch-card"><small class="ch-kind"></small><b class="ch-bname"></b><span class="ch-epi"></span></div>
    </div>
    <div class="ch-pause" hidden role="dialog" aria-modal="true" aria-label="Pausa"></div>`;
  section.appendChild(host);
  const $ = <T extends HTMLElement>(s: string) => host.querySelector(s) as T;
  const teamEl = $('.ch-team'), moonEl = $('.ch-moon'), areaEl = $('.ch-area'), ctxEl = $('.ch-ctx'), tipsEl = $('.ch-tips');
  const introEl = $('.ch-intro'), pauseEl = $('.ch-pause'), pbtn = $<HTMLButtonElement>('.ch-pbtn');
  const stage = section.querySelector('.xp-stage') as HTMLElement | null;

  const memo = new WeakMap<Element, string>();
  const put = (el: HTMLElement | null, k: 'w' | 't' | 'h' | 'c', v: string) => {
    if (!el) return;
    const key = k + v; if (memo.get(el) === key) return; memo.set(el, key);
    if (k === 'w') el.style.width = v; else if (k === 't') el.textContent = v; else if (k === 'c') el.className = v; else el.innerHTML = v;
  };

  // ---------------- blocos dos jogadores ----------------
  let teamN = -1;
  const buildTeam = () => {
    teamN = w.fs.length;
    teamEl.innerHTML = w.fs.map((f, i) => {
      const lead = i === 0;
      const gs = lead ? golpeHud(f) : [];
      return `<div class="ch-p${lead ? ' lead' : ' mate'}" data-i="${i}">
        <div class="ch-face"></div>
        <div class="ch-bars">
          <div class="ch-name"><b>${esc(f.m.nome)}</b><small>NV ${f.m.lv}</small>${!lead && manual ? '<em>IA</em>' : ''}</div>
          <div class="ch-hp"><u></u><i></i></div>
          ${lead ? `<div class="ch-forow${manual ? '' : ' auto'}"><div class="ch-fo"><i></i></div><span>FOCUS</span></div>` : ''}
          ${gs.length ? `<div class="ch-gs">${gs.map((g, k) => `<i data-g="${k}" style="--gc:${g.cor}" title="${esc(g.nome)}">${golpeImg(g.id, 24)}${manual ? `<kbd>${SPEC[k] ?? ''}</kbd>` : ''}</i>`).join('')}</div>` : ''}
        </div>
      </div>`;
    }).join('');
    w.fs.forEach((f, i) => {
      const box = teamEl.querySelector(`[data-i="${i}"] .ch-face`) as HTMLElement;
      try { const cv = bust(artOf(f), i === 0 ? 64 : 40); cv.className = 'px'; box.appendChild(cv); } catch { /* sem arte: fica o quadro vazio */ }
    });
  };

  const updTeam = () => {
    if (w.fs.length !== teamN) buildTeam();
    w.fs.forEach((f, i) => {
      const p = teamEl.querySelector(`[data-i="${i}"]`) as HTMLElement | null;
      if (!p) return;
      const hp = Math.max(0, f.hp / f.maxhp), rhp = Math.min(1, (f.hp + (f.rhp ?? 0)) / f.maxhp);
      put(p.querySelector('.ch-hp i'), 'w', (hp * 100).toFixed(1) + '%');
      put(p.querySelector('.ch-hp u'), 'w', (rhp * 100).toFixed(1) + '%');
      p.classList.toggle('low', hp > 0 && hp < 0.25);
      p.classList.toggle('ko', !!f.down || hp <= 0);
      const fo = p.querySelector('.ch-fo') as HTMLElement | null;
      if (fo) { put(fo.querySelector('i'), 'w', Math.min(100, f.sp).toFixed(1) + '%'); fo.classList.toggle('full', f.sp >= 100); }
      if (i === 0) golpeHud(f).forEach((g, k) => {
        const el = p.querySelector(`[data-g="${k}"]`) as HTMLElement | null;
        if (!el) return;
        el.style.setProperty('--p', g.pronto.toFixed(2));
        el.classList.toggle('ok', g.pronto >= 1 && (!manual || f.sp >= FOCUS_COST));
        el.classList.toggle('now', f.state === 'golpe' && f.gr?.id === g.id);
      });
    });
  };

  // ---------------- selo da Lua de Sangue ----------------
  let moonK = '';
  const updMoon = () => {
    const on = cfg.lua || ambienteHud(w).warn, k = on ? (cfg.lua ? 'on' : 'soon') : '';
    if (k === moonK) return;
    moonK = k; moonEl.hidden = !on;
    moonEl.className = 'ch-moon ' + k;
    moonEl.innerHTML = `<i></i><b>${cfg.lua ? 'LUA DE SANGUE' : 'A LUA VEM AÍ'}</b>`;
    moonEl.title = cfg.lua ? 'Noite de Lua de Sangue: zumbis enluarados, mais XP e loot' : 'A Lua de Sangue nasce às 18h do mundo';
  };

  // ---------------- área: letreiro curto quando muda ----------------
  let lastArea = -1, areaT = 0;
  const updArea = () => {
    const ar = curArena(w);
    if (ar.area.n !== lastArea) {
      const first = lastArea < 0;
      lastArea = ar.area.n;
      if (!first) { put(areaEl, 'h', `<small>ÁREA ${ar.area.n}/${w.MAP.AREAS.length}</small><b>${esc(ar.area.short)}</b>`); areaT = w.clock + 2.4; }
    }
    areaEl.classList.toggle('on', w.clock < areaT);
  };

  // ---------------- dicas: só nas primeiras saídas e por contexto ----------------
  let dicasN = 0;
  try { dicasN = +(localStorage.getItem(DICAS_KEY) ?? 0) || 0; } catch { /* sem storage */ }
  const showTips = manual && dicasN < 3;
  if (showTips) {
    try { localStorage.setItem(DICAS_KEY, String(dicasN + 1)); } catch { /* sem storage */ }
    tipsEl.innerHTML = `<span><kbd>WASD</kbd> anda</span><span><kbd>J</kbd> bate</span><span><kbd>K</kbd> pula</span><span><kbd>J</kbd>+<kbd>K</kbd> lança</span><span><kbd>L</kbd> esquiva</span><span><kbd>U</kbd><kbd>I</kbd><kbd>O</kbd> golpes</span><span><kbd>Esc</kbd> pausa</span>`;
  }
  const updTips = () => {
    if (!showTips) return;
    const on = w.clock > 0.6 && w.clock < 9 && !pausedNow && w.phase !== 'warning' && !w.boss;
    tipsEl.hidden = !on && w.clock >= 9;
    tipsEl.classList.toggle('on', on);
  };
  const updCtx = () => {
    let html = '';
    if (w.bauPz) html = ''; // o próprio painel do baú mostra as teclas e o "Desistir (Esc)"
    else if (manual && w.fs[0] && !w.fs[0].down) {
      const t = w.manualJ?.(w.fs[0], false) ?? null;
      if (t) html = `<span class="hot"><kbd>J</kbd> ${esc(t)}</span>`;
    }
    put(ctxEl, 'h', html);
    ctxEl.classList.toggle('on', !!html);
  };

  // ---------------- apresentação do chefe ----------------
  let introKind: ZombieId | null = null;
  const updIntro = () => {
    const loading = !!section.querySelector('.xp-loading:not(.off)');
    if (w.phase !== 'warning' || !w.pendingWave || loading || w.pzOpen /* recruta falando antes do chefe */) { introEl.className = 'ch-intro'; if (w.phase !== 'warning') introKind = null; return; }
    const bk = w.pendingWave.list.find((k) => ZOMBIES[k].boss) as ZombieId | undefined;
    if (!bk) return;
    if (introKind !== bk) {
      introKind = bk;
      const z = ZOMBIES[bk];
      put($('.ch-wsub'), 't', z.boss === 'chefe' ? 'CHEFE SE APROXIMA' : 'MINI BOSS SE APROXIMA');
      put($('.ch-kind'), 't', z.boss === 'chefe' ? 'CHEFE' : 'MINI BOSS');
      put($('.ch-bname'), 't', z.nome.toUpperCase());
      put($('.ch-epi'), 't', epiteto(bk));
    }
    const t = WARN_T - w.phaseT;
    put(introEl, 'c', 'ch-intro ' + (t < WARN_STRIPES ? 'warn' : 'card') + (ZOMBIES[bk].boss === 'chefe' ? ' chefe' : ' mini'));
  };
  // o motor também escreve o nome do chefe na faixa central quando ele nasce: o cartão já apresentou, some com ela
  const bannerEl = section.querySelector('.xp-banner') as HTMLElement | null;
  const updBanner = () => {
    if (!bannerEl || !w.boss) return;
    if (bannerEl.textContent === w.boss.K.nome.toUpperCase() && !bannerEl.classList.contains('ch-dup')) bannerEl.classList.add('ch-dup');
  };
  // grito do especial: o rótulo do canto (.xp-golpe) já diz o nome; o balão só fica se disser outra coisa
  const fxEl = section.querySelector('.xp-fx');
  const norm = (s: string) => s.toUpperCase().replace(/[^A-ZÀ-Ú0-9 ]/g, '').trim();
  const mo = fxEl ? new MutationObserver((ms) => {
    const label = norm(section.querySelector('.xp-golpe b')?.textContent ?? '');
    for (const m of ms) m.addedNodes.forEach((n) => {
      const el = n as HTMLElement;
      if (el.classList?.contains('golpe') && label && norm(el.textContent ?? '') === label) el.remove();
    });
  }) : null;
  mo?.observe(fxEl!, { childList: true });

  // ---------------- painel do baú: acima do líder, longe da briga ----------------
  const dock = section.querySelector('.xp-pzdock') as HTMLElement | null;
  const canvas = section.querySelector('.xp-view canvas') as HTMLCanvasElement | null;
  const updDock = () => {
    if (!dock || !canvas || !dock.classList.contains('on')) return;
    const vw = section.clientWidth, vh = section.clientHeight;
    if (vw < 721 || matchMedia('(orientation: portrait)').matches) { dock.style.left = dock.style.top = ''; dock.classList.remove('ch-float'); return; }
    const L = w.fs[0]; if (!L) return;
    const r = canvas.getBoundingClientRect(), sr = section.getBoundingClientRect(), sc = r.width / w.W;
    const dw = dock.offsetWidth, dh = dock.offsetHeight;
    const headY = r.top - sr.top + (L.y - 118) * sc; // ~altura do personagem em unidades lógicas
    const x = Math.round(Math.max(8, Math.min(vw - dw - 8, r.left - sr.left + (L.x - w.cam) * sc - dw / 2)));
    const top = Math.round(Math.max(teamEl.offsetHeight + 16, Math.min(vh - dh - 8, headY - dh - 10)));
    dock.classList.add('ch-float');
    dock.style.left = x + 'px'; dock.style.top = top + 'px';
  };

  // ---------------- pausa ----------------
  let pausedNow = false, view: 'menu' | 'keys' | 'recuar' = 'menu', pauseSel = 0;
  const menuItems = () => view === 'recuar'
    ? [['recuar-sim', 'Recuar com o loot'], ['menu', 'Cancelar']]
    : view === 'keys' ? [['menu', 'Voltar']]
    : [['continuar', 'Continuar'], ['keys', 'Controles'], ['cfg', 'Configurações'], ['recuar', 'Recuar']];
  const renderPause = () => {
    const ar = curArena(w), ah = ambienteHud(w);
    const bag = Object.entries(w.bag).filter(([, v]) => v);
    const route = w.arenas.map((a, i) => {
      const b = a.list.some((k) => ZOMBIES[k].boss === 'chefe'), mb = a.list.some((k) => ZOMBIES[k].boss === 'mini');
      return `<i class="${i < w.ai ? 'done' : i === w.ai ? 'now' : ''}${mb ? ' mb' : ''}${b ? ' b' : ''}"></i>`;
    }).join('');
    const items = menuItems();
    pauseSel = Math.min(pauseSel, items.length - 1);
    const golpes = w.fs[0] ? golpeHud(w.fs[0]) : [];
    const side = view === 'keys'
      ? `<section class="cp-sec"><h3>Controles</h3><ul class="cp-keys">
          <li><kbd>WASD</kbd><kbd>←↑↓→</kbd> andar · toque duplo corre</li><li><kbd>J</kbd> atacar · segure: carregado</li>
          <li><kbd>K</kbd> pular · <kbd>↓</kbd>+<kbd>J</kbd> no ar: mergulho</li><li><kbd>J</kbd>+<kbd>K</kbd> lançador</li><li><kbd>L</kbd> esquiva</li>
          ${golpes.map((g, k) => `<li><kbd>${SPEC[k]}</kbd> ${esc(g.nome)} <small>(${FOCUS_COST} Focus)</small></li>`).join('')}
          <li><kbd>Esc</kbd><kbd>P</kbd> pausa · controle: <kbd>Start</kbd></li></ul></section>`
      : view === 'recuar'
        ? `<section class="cp-sec warn"><h3>Recuar agora?</h3><p>A equipe volta pro Hub com o loot que já pegou. Não conta como vitória.</p></section>`
        : `<section class="cp-sec"><h3>Rota</h3><p class="cp-area">ÁREA <b>${ar.area.n}</b>/${w.MAP.AREAS.length} · ${esc(ar.area.short)} · abates <b>${w.kills}</b></p><div class="cp-route">${route}</div></section>
          <section class="cp-sec${ah.lua ? ' lua' : ''}"><h3>Relógio</h3><div class="cp-clock">${ah.html}</div></section>
          <section class="cp-sec"><h3>Mochila</h3><div class="cp-bag">${bag.length ? bag.map(([k, v]) => `<span title="${esc(k.replace('_', ' '))}">${itemImg(k as never, 24)}<b>×${v}</b></span>`).join('') : '<small>vazia</small>'}${w.projetos.length ? `<span class="proj">${itemImg('projeto', 24)}${esc(w.projetos.join(', '))}</span>` : ''}</div></section>
          <section class="cp-sec"><h3>Diário</h3><ul class="cp-log">${handle.log().slice(0, 14).map((l) => `<li>${l}</li>`).join('') || '<li>nada ainda</li>'}</ul></section>`;
    pauseEl.innerHTML = `<div class="cp-box">
      <header class="cp-hd"><small>${cfg.lua ? 'Noite de Lua de Sangue' : 'Expedição'}</small><b>PAUSA</b><span>${esc(w.map.nome)}</span></header>
      <div class="cp-body">
        <ul class="cp-menu" role="menu">${items.map(([id, t], i) => `<li><button type="button" role="menuitem" class="cp-it${i === pauseSel ? ' on' : ''}${id === 'recuar' || id === 'recuar-sim' ? ' danger' : ''}" data-cp="${id}">${t}</button></li>`).join('')}</ul>
        <div class="cp-side">${side}</div>
      </div>
      <p class="cp-hint"><kbd>↑</kbd><kbd>↓</kbd> escolhe · <kbd>Enter</kbd> confirma · <kbd>Esc</kbd> volta</p></div>`;
    (pauseEl.querySelector('.cp-it.on') as HTMLElement | null)?.focus({ preventScroll: true });
  };
  const setPause = (p: boolean) => {
    if (p === pausedNow) return;
    if (p && w.paused !== true) handle.togglePause();
    if (!p && w.paused) handle.togglePause();
    pausedNow = p; view = 'menu'; pauseSel = 0;
    pauseEl.hidden = !p; host.classList.toggle('paused', p);
    if (p) renderPause(); else pauseEl.innerHTML = '';
  };
  const act = (id: string) => {
    if (id === 'continuar') setPause(false);
    else if (id === 'keys') { view = 'keys'; pauseSel = 0; renderPause(); }
    else if (id === 'recuar') { view = 'recuar'; pauseSel = 1; renderPause(); }
    else if (id === 'menu') { view = 'menu'; pauseSel = 0; renderPause(); }
    else if (id === 'cfg') openSettings();
    else if (id === 'recuar-sim') { setPause(false); opts.onRetreat(); }
  };
  pauseEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cp]');
    if (b) act(b.dataset.cp!);
    else if (e.target === pauseEl) setPause(false);
  });
  pbtn.addEventListener('click', () => setPause(!pausedNow));
  const canPause = () => !w.bauPz && !w.pzOpen && !document.querySelector('.modal') && !section.querySelector('.xp-loading:not(.off)');
  const onKey = (e: KeyboardEvent) => {
    if (!host.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (document.querySelector('.modal')) return; // configurações / resultado por cima
    if (!pausedNow) {
      if ((k === 'Escape' || k === 'p' || k === 'P') && canPause()) { e.preventDefault(); e.stopImmediatePropagation(); setPause(true); }
      return;
    }
    const items = menuItems();
    const kl = k.toLowerCase();
    if (k === 'Escape' || kl === 'p' || kl === 'k' || k === 'Backspace') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (view !== 'menu' && kl !== 'p') act('menu'); else setPause(false);
    } else if (kl === 'arrowdown' || kl === 's') { e.preventDefault(); e.stopImmediatePropagation(); pauseSel = (pauseSel + 1) % items.length; renderPause(); }
    else if (kl === 'arrowup' || kl === 'w') { e.preventDefault(); e.stopImmediatePropagation(); pauseSel = (pauseSel - 1 + items.length) % items.length; renderPause(); }
    else if (k === 'Enter' || k === ' ' || kl === 'j') { e.preventDefault(); e.stopImmediatePropagation(); act(items[pauseSel][0]); }
    else e.stopImmediatePropagation(); // pausa: nada de golpe vazando pro motor
  };

  // botão discreto de pausa: sempre no toque; no mouse, só enquanto ele se mexe
  let mouseT = 0;
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') { host.classList.add('mouse'); clearTimeout(mouseT); mouseT = window.setTimeout(() => host.classList.remove('mouse'), 2200); } };
  section.addEventListener('pointermove', onMove);

  // gamepad: Start (9) pausa/continua; no menu, direcional ↑↓ (12/13), A/X confirma (0/2), B volta (1)
  const gpPrev: Record<number, boolean> = {};
  const pollGp = () => {
    const gps = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    const gp = gps ? Array.from(gps).find((g) => g && g.connected) : null;
    if (!gp) return;
    const edge = (i: number) => { const v = !!gp.buttons[i]?.pressed, e = v && !gpPrev[i]; gpPrev[i] = v; return e; };
    const start = edge(9), up = edge(12), down = edge(13), ok = edge(0) || edge(2), back = edge(1);
    if (start && (pausedNow || canPause())) { setPause(!pausedNow); return; }
    if (!pausedNow) return;
    const items = menuItems();
    if (down) { pauseSel = (pauseSel + 1) % items.length; renderPause(); }
    else if (up) { pauseSel = (pauseSel - 1 + items.length) % items.length; renderPause(); }
    else if (ok) act(items[pauseSel][0]);
    else if (back) { if (view !== 'menu') act('menu'); else setPause(false); }
  };

  // ---------------- laço ----------------
  let alive = true, raf = 0, slow = 0;
  const frame = () => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    try {
      if (w.paused !== pausedNow && !w.paused && pausedNow) { pausedNow = false; pauseEl.hidden = true; host.classList.remove('paused'); }
      updTeam(); updIntro(); updBanner(); updArea(); updCtx(); updTips(); updDock(); pollGp();
      if (--slow <= 0) { slow = 30; updMoon(); }
    } catch (e) { console.error(e); }
  };
  stage?.classList.add('ch-on');
  frame();

  return {
    destroy() { alive = false; cancelAnimationFrame(raf); mo?.disconnect(); clearTimeout(mouseT); section.removeEventListener('pointermove', onMove); host.remove(); },
    paused: () => pausedNow,
    setPause,
    onKey,
  };
}
