// Hub: tela inicial do jogo. Personagem em foco à esquerda (grande, animado, com parceiro e pet),
// painel de abas à direita (Ficha, Arsenal, Golpes, Visual, Equipe, Mercado, Diário) e a chamada da Expedição.
import './hub.css';
import '../hub/bestiary.css';
import { go, type Screen } from '../../core/router';
import { startLoop, type Loop } from '../../core/loop';
import { esc, h } from '../../core/dom';
import { on } from '../../core/events';
import { G, hasGame, save, liderChar, parceiroChar, type GameState } from '../../game/state';
import { RESOURCES, RES_HUD } from '../../data/resources';
import { MAPS } from '../../data/maps';
import { CHAR_IDS, ELENCO, type CharId } from '../../data/elenco';
import { charDoSave, definirLider, definirParceiro, maestriaInfo, pontosChar, recrutaInfo, xpInfo } from '../../game/elenco';
import { itemImg, menuIconURL } from '../../art/items';
import { petArt } from '../../art/sprites';
import { contaAtual, contaRotulo, temSessao, mensagemAuth } from '../../services/authEstado';
import { sairParaLanding } from '../../services/sessao';
import { bindSettings, gearButton } from '../widgets/settings';
import { toast } from '../widgets/toast';
import { HubStage } from '../hub/stage';
import { fitBackdrop, hubBackdropURL } from '../hub/backdrop';
import { closeAllPanels } from '../hub/live';
import { TABS, mapaNome, rankBadge, seloFonte, tabAct, tabBadge, tabChange, tabHtml, type TabId } from '../hub/tabs';
import { mapaInicial, openMapa } from '../hub/expedicao';
import { montarMedidor } from '../hub/energia';
import { luaSeloHtml, luaStatus, tickLuaSelos } from '../hub/luaSelo';
import { golpesKey, golpesMount, golpesTick, golpesUnmount, navFrom } from '../hub/golpes';
import { acaoElenco, charImg, cicloFoco, focoChar, nomeChar, setFoco, stageArt, sv0 } from '../hub/elencoStore';
import { novoRecrutaDaUrl, openNovoRecruta, recrutasNovos } from '../hub/novoRecruta';
import { padTick } from '../hub/padNav';
import { skinPreviewMount, skinPreviewTick, skinPreviewUnmount } from '../hub/skinPreview';

const TAB_KEY = 'lds.hub.aba';
const loadTab = (): TabId => { try { const v = localStorage.getItem(TAB_KEY) as TabId | null; return v && TABS.some((t) => t.id === v) ? v : 'ficha'; } catch { return 'ficha'; } };
const pct = (v: number) => Math.round(v * 100) + '%';
/** retrato do seletor (sem arte ainda: um "?" no lugar da imagem quebrada) */
const img = (src: string) => (src ? `<img class="px" src="${src}" alt="">` : '<span class="hb-noimg" aria-hidden="true">?</span>');
/** cadeado em pixel (retrato bloqueado do seletor) */
const LOCK = '<svg class="hb-lk" viewBox="0 0 7 8" width="14" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="#000" d="M1 0h5v1h1v3h-1V1H1v3H0V1h1z"/><path fill="#c8b6e6" d="M2 1h3v3H4V2H3v2H2z"/><path fill="#000" d="M0 3h7v5H0z"/><path fill="#ffd23f" d="M1 4h5v3H1z"/><path fill="#000" d="M3 5h1v1H3z"/></svg>';

/** Qual conta está logada (e-mail) + sair. */
function contaChip(): string {
  const c = contaAtual(), rot = contaRotulo() || 'Conta conectada';
  const ic = c?.google ? '<b class="hb-acc-g">G</b>' : `<b class="hb-acc-i">${esc((c?.nome || '?').slice(0, 1).toUpperCase())}</b>`;
  return `<span class="hb-acc" title="Conectado como ${esc(rot)}">${ic}<span class="hb-acc-t"><small>Conta</small>${esc(rot)}</span>
    <button class="hb-acc-x" type="button" data-a="sair" title="Sair da conta" aria-label="Sair da conta">⏻</button></span>`;
}

export function hubScreen(): Screen {
  let loop: Loop | null = null, stage: HubStage | null = null;
  const offs: (() => void)[] = [];

  return {
    mount(root) {
      if (!hasGame()) { go('create'); return; }
      let tab: TabId = loadTab();
      const embers = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${6 + (i % 5) * 1.7}s;--dl:${-(i * 1.3)}s;--s:${i % 3 ? 2 : 3}px"></i>`).join('');
      const el = h(`<section class="hub" aria-label="Hub">
        <div class="hb-bg" style="background-image:url(${hubBackdropURL()})" aria-hidden="true"></div>
        <div class="hb-vig" aria-hidden="true"></div>
        <div class="hb-embers" aria-hidden="true">${embers}</div>
        <header class="hb-top">
          <div class="hb-logo" aria-label="Lua de Sangue">LUA DE <b>SANGUE</b></div>
          <div class="hb-energia"></div>
          <div class="hb-res" aria-label="Recursos"></div>
          <div class="hb-sys">${gearButton('hb-ib')}${temSessao() ? contaChip() : ''}</div>
        </header>
        <main class="hb-main">
          <section class="hb-left" aria-label="Personagem em foco">
            <div class="hb-id"></div>
            <div class="hb-stagebox"><div class="hb-glow" aria-hidden="true"></div></div>
            <nav class="hb-roster" aria-label="Seletor de personagem">
              <button class="hb-arr" type="button" data-a="prev" title="Anterior (Q · LB)" aria-label="Anterior (Q ou LB)"><kbd>Q</kbd></button>
              <div class="hb-cards" role="listbox" aria-label="Elenco"></div>
              <button class="hb-arr" type="button" data-a="next" title="Próximo (E · RB)" aria-label="Próximo (E ou RB)"><kbd>E</kbd></button>
            </nav>
          </section>
          <section class="hb-right" aria-label="Opções">
            <nav class="hb-tabs" role="tablist" aria-label="Seções"></nav>
            <div class="hb-pane" role="tabpanel" tabindex="-1"></div>
            <footer class="hb-foot">
              <div class="hb-luawrap"></div>
              <button class="hb-cta" type="button" data-a="exp">
                <span class="hb-cta-k">Expedição</span><span class="hb-cta-sub"></span><kbd>Enter</kbd>
              </button>
            </footer>
          </section>
        </main>
      </section>`);
      root.appendChild(el);
      bindSettings(el);
      offs.push(fitBackdrop(el.querySelector('.hb-bg') as HTMLElement));
      // energia: medidor no topo; sem energia o botão da Expedição fica desabilitado ("Energia volta em 1h12")
      offs.push(montarMedidor(el.querySelector('.hb-energia') as HTMLElement, { mapId: mapaInicial, botao: el.querySelector<HTMLButtonElement>('.hb-cta') }));

      const $ = <T extends HTMLElement>(sel: string) => el.querySelector(sel) as T;
      const idEl = $('.hb-id'), cards = $('.hb-cards'), tabsEl = $('.hb-tabs'), pane = $('.hb-pane'), resEl = $('.hb-res'), ctaSub = $('.hb-cta-sub');
      stage = new HubStage($('.hb-stagebox'));
      const st = stage;

      // ---------- esquerda: personagem em foco + seletor dos 10 ----------
      const renderLeft = () => {
        const s = G(), c = focoChar(s), d = ELENCO[c], cs = charDoSave(s, c), L = liderChar(s), P = parceiroChar(s);
        const papel = c === L ? '<span class="hb-you">Líder</span>' : c === P ? '<span class="hb-you ia">Parceiro</span>' : cs ? '<span class="hb-you off">No elenco</span>' : '<span class="hb-you lock">Bloqueado</span>';
        if (cs) {
          const xp = xpInfo(cs), ma = maestriaInfo(cs), livres = pontosChar(cs).livres;
          const acts = [
            c !== L ? `<button class="hb-act" type="button" data-a="lider">Definir líder</button>` : '',
            c !== L && c !== P ? `<button class="hb-act ghost" type="button" data-a="parc">Definir parceiro</button>` : '',
            c === P ? `<button class="hb-act ghost" type="button" data-a="tirar">Tirar da dupla</button>` : '',
          ].join('');
          idEl.innerHTML = `<div class="hb-kick">${papel}<span class="hb-arq">${esc(d.arquetipo)}</span>${rankBadge(ma.rank)}</div>
            <h1 class="hb-name" data-curto="${esc(nomeChar(c, cs).split(' ')[0])}"><span>${esc(nomeChar(c, cs))}</span></h1>
            <div class="hb-lvrow">
              <span class="hb-lv"><small>NV</small>${xp.lv}</span>
              <div class="hb-xp" title="${Math.floor(xp.xp)} / ${xp.prox} XP"><div class="hb-xpbar"><i style="width:${Math.round(xp.frac * 100)}%"></i></div><small>${Math.floor(xp.xp)}/${xp.prox} XP</small></div>
              ${livres ? `<button class="hb-free" type="button" data-a="ficha"><b>+${livres}</b> ponto${livres > 1 ? 's' : ''}</button>` : ''}
              ${acts}
            </div>`;
        } else {
          const r = recrutaInfo(sv0(s), c), sf = seloFonte(c);
          idEl.innerHTML = `<div class="hb-kick">${papel}<span class="hb-arq">${esc(d.arquetipo)}</span></div>
            <h1 class="hb-name lock" data-curto="${esc(d.nome.split(' ')[0])}"><span>${esc(d.nome)}</span></h1>
            ${r ? `<div class="hb-lvrow hb-lockrow"><b>Vença o chefe de ${esc(mapaNome(r.mapa))}</b>
              <span class="hb-chance"><small>chance</small>${pct(r.chanceBase)}+</span>
              <span class="hb-chance${r.garantido ? ' ok' : ''}"><small>pity</small>${r.garantido ? 'garantido' : `${r.falhas}/3`}</span></div>` : sf ? `<div class="hb-lvrow hb-lockrow"><span class="el-fonte ${sf.cls}">${sf.txt}</span></div>` : ''}`;
        }
        fitName();
        cards.innerHTML = CHAR_IDS.map((x, i) => {
          const xs = charDoSave(s, x), on = x === c, tag = x === L ? 'L' : x === P ? 'P' : '';
          const lado = i < 2 ? ' ini' : i > CHAR_IDS.length - 3 ? ' fim' : '';
          if (!xs) {
            const r = recrutaInfo(sv0(s), x), dica = r ? `Chefe de ${mapaNome(r.mapa)}` : seloFonte(x)?.txt ?? 'Bloqueado';
            return `<button class="hb-card lock${on ? ' on' : ''}${lado}" type="button" role="option" aria-selected="${on}" data-a="foco" data-id="${x}" aria-label="Bloqueado · ${esc(dica)}">
              ${img(charImg(x, 64, { sil: true }))}${LOCK}<span class="hb-tip" aria-hidden="true">${esc(dica)}${r?.falhas ? ` · pity ${r.falhas}/3` : ''}</span></button>`;
          }
          const nm = nomeChar(x, xs);
          return `<button class="hb-card${on ? ' on' : ''}${lado}" type="button" role="option" aria-selected="${on}" data-a="foco" data-id="${x}" aria-label="${esc(nm)} · nível ${xs.lv}${tag === 'L' ? ' · líder' : tag === 'P' ? ' · parceiro' : ''}">
            ${img(charImg(x, 64, { cs: xs, skin: xs.skin }))}${tag ? `<i class="hb-tag${tag === 'L' ? ' l' : ''}" title="${tag === 'L' ? 'Líder' : 'Parceiro'}">${tag}</i>` : ''}<span class="hb-tip" aria-hidden="true">${esc(nm)} · nv ${xs.lv}</span></button>`;
        }).join('');
        const pet = s.petAtivo ? s.pets.find((p) => p.id === s.petAtivo) ?? null : null;
        // palco: o personagem em foco; se ele está na dupla, o outro da dupla ao lado
        const outro: CharId | null = c === L ? P : c === P ? L : null;
        const a1 = stageArt(c, cs), a2 = outro ? stageArt(outro, charDoSave(s, outro)) : null;
        st.setCast({ lead: a1.art, partner: a2?.art ?? null, pet: pet ? petArt(pet.tipo, pet.variante) : null, key: { lead: a1.key, partner: a2?.key ?? '', pet: pet ? pet.id + pet.variante : '' } });
        const M = MAPS[mapaInicial()];
        ctaSub.textContent = M.nome;
        ctaSub.title = `${M.nome} · ${nomeChar(L, charDoSave(s, L))}${P ? ' + ' + nomeChar(P, charDoSave(s, P)) : ' sozinho'}${pet ? ' + ' + pet.nome : ''}`;
      };
      // nome nunca quebra: reduz a fonte até caber; se nem no mínimo couber, usa o primeiro nome
      function fitName() {
        const h1 = idEl.querySelector<HTMLElement>('.hb-name'), sp = h1?.querySelector('span');
        if (!h1 || !sp) return;
        h1.style.fontSize = '';
        let fs = parseFloat(getComputedStyle(h1).fontSize) || 56;
        const cabe = () => sp.getBoundingClientRect().width <= h1.clientWidth + 0.5;
        while (!cabe() && fs > 26) { fs -= 2; h1.style.fontSize = fs + 'px'; }
        if (!cabe() && h1.dataset.curto && sp.textContent !== h1.dataset.curto) { sp.textContent = h1.dataset.curto; fitName2(h1, sp, fs); }
      }
      function fitName2(h1: HTMLElement, sp: HTMLElement, fs: number) {
        h1.style.fontSize = '';
        let f = parseFloat(getComputedStyle(h1).fontSize) || fs;
        while (sp.getBoundingClientRect().width > h1.clientWidth + 0.5 && f > 18) { f -= 2; h1.style.fontSize = f + 'px'; }
      }
      const roName = new ResizeObserver(() => fitName());
      roName.observe(idEl);
      offs.push(() => roName.disconnect());

      // ---------- topo ----------
      const renderRes = () => {
        const s = G();
        // só a moeda (fichas) e o recurso raro (fragmento lunar), sempre visíveis
        const html = RES_HUD
          .map((k) => `<span class="hb-r hb-r-${k}" title="${RESOURCES[k].nome}: ${RESOURCES[k].desc}">${itemImg(k, 20)}<b>${Math.floor(s.res[k] ?? 0).toLocaleString('pt-BR')}</b><small>${RESOURCES[k].curto}</small></span>`).join('');
        if (resEl.dataset.h !== html) { resEl.dataset.h = html; resEl.innerHTML = html; }
      };

      // ---------- direita ----------
      const renderTabs = () => {
        const s = G();
        tabsEl.innerHTML = TABS.map((t, i) => {
          const b = tabBadge(s, t.id);
          return `<button class="hb-tab" type="button" role="tab" id="hbt-${t.id}" aria-selected="${tab === t.id}" aria-controls="hb-pane" data-a="tab" data-id="${t.id}" title="${t.nome} (${i + 1})">
            <img src="${menuIconURL(t.icon, 40, tab === t.id ? 'h' : 'n')}" alt="" width="28" height="28"><span>${t.nome}</span>${b ? `<i class="hb-dot">${b}</i>` : ''}</button>`;
        }).join('');
      };
      const renderPane = (anim: boolean) => {
        const top = pane.scrollTop;
        pane.innerHTML = `<div class="hb-panein${anim ? ' in' : ''}">${tabHtml(tab)}</div>`;
        pane.setAttribute('aria-labelledby', 'hbt-' + tab);
        if (!anim) pane.scrollTop = top; else pane.scrollTop = 0;
        if (tab === 'golpes') golpesMount(pane); else golpesUnmount();
        if (tab === 'visual') skinPreviewMount(pane); else skinPreviewUnmount();
      };
      const setTab = (t: TabId, focusPane = false) => {
        if (t !== tab) { tab = t; try { localStorage.setItem(TAB_KEY, t); } catch { /* sem storage */ } }
        renderTabs(); renderPane(true);
        if (focusPane) pane.focus({ preventScroll: true });
      };
      const refresh = () => { renderLeft(); renderRes(); renderTabs(); renderPane(false); };

      const ciclo = (d: 1 | -1) => cicloFoco(d);
      const abaRel = (d: 1 | -1) => { const i = TABS.findIndex((t) => t.id === tab); setTab(TABS[(i + d + TABS.length) % TABS.length].id); };
      const papel = (a: 'lider' | 'parc' | 'tirar') => {
        const c = focoChar(), nome = nomeChar(c, charDoSave(G(), c));
        const ok = acaoElenco((sv) => (a === 'lider' ? definirLider(sv, c) : definirParceiro(sv, a === 'parc' ? c : null)));
        if (ok) toast(a === 'lider' ? `${nome} lidera` : a === 'parc' ? `${nome} vai com você` : 'Você vai sem parceiro');
      };

      // ---------- eventos ----------
      el.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        const b = t.closest<HTMLElement>('[data-a]');
        if (b) {
          const a = b.dataset.a;
          if (a === 'tab') setTab(b.dataset.id as TabId);
          else if (a === 'ficha') setTab('ficha');
          else if (a === 'foco') setFoco(b.dataset.id as CharId);
          else if (a === 'lider' || a === 'parc' || a === 'tirar') papel(a);
          else if (a === 'prev') ciclo(-1);
          else if (a === 'next') ciclo(1);
          else if (a === 'exp') openMapa();
          else if (a === 'sair') void sairParaLanding().catch((err) => toast(mensagemAuth(err)));
          return;
        }
        const c = t.closest<HTMLElement>('.hb-pane [data-act], .hb-pane [data-hk]');
        if (c && !c.hasAttribute('disabled') && c.tagName !== 'INPUT') tabAct(c, (x) => setTab(x));
      });
      pane.addEventListener('change', (e) => {
        const t = e.target as HTMLInputElement;
        if (t.tagName === 'INPUT' && t.dataset.act) tabChange(t);
      });
      // prévia do ganho ao passar no "+"
      const prev = (btn: HTMLElement | null) => {
        const d: Record<string, string> = btn ? JSON.parse(btn.dataset.prev || '{}') : {};
        pane.querySelectorAll<HTMLElement>('.hb-stat').forEach((c) => {
          const v = d[c.dataset.stat!] ?? '';
          c.classList.toggle('up', !!v);
          const i = c.querySelector('.hb-delta'); if (i) i.textContent = v;
        });
      };
      pane.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.hb-plus:not(:disabled)'); prev(b); });
      pane.addEventListener('pointerout', (e) => { if ((e.target as HTMLElement).closest('.hb-plus')) prev(null); });
      pane.addEventListener('focusin', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.hb-plus'); if (b) prev(b); });
      pane.addEventListener('focusout', (e) => { if ((e.target as HTMLElement).closest('.hb-plus')) prev(null); });

      const onKey = (e: KeyboardEvent) => {
        if (!el.isConnected) return;
        if (document.querySelector('.modal')) return;
        const tg = e.target as HTMLElement;
        if (tg instanceof Element && tg.closest('input, textarea, select, [contenteditable]')) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (tab === 'golpes' && golpesKey(e)) return;
        const k = e.key;
        // setas dentro do painel andam entre os botões (foco espacial); fora dele trocam o personagem
        const dir = k === 'ArrowLeft' ? 'l' : k === 'ArrowRight' ? 'r' : k === 'ArrowUp' ? 'u' : k === 'ArrowDown' ? 'd' : null;
        if (dir && tg instanceof Element && tg.closest('.hb-pane')) {
          e.preventDefault();
          navFrom(pane, tg as HTMLElement, dir, '[data-gnav]:not(:disabled), input');
          return;
        }
        if (k === 'ArrowLeft' || k === 'q' || k === 'Q') { e.preventDefault(); ciclo(-1); }
        else if (k === 'ArrowRight' || k === 'e' || k === 'E') { e.preventDefault(); ciclo(1); }
        else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); navFrom(pane, null, k === 'ArrowUp' ? 'u' : 'd'); }
        else if (/^[1-7]$/.test(k)) { e.preventDefault(); setTab(TABS[+k - 1].id); }
        else if (k === 'Enter' && (tg === document.body || tg === pane || (tg instanceof Element && tg.classList.contains('hb-cta')))) { e.preventDefault(); openMapa(); }
      };
      document.addEventListener('keydown', onKey);
      offs.push(() => document.removeEventListener('keydown', onKey));
      offs.push(on('state:changed', refresh));

      // estado vazio útil: quem volta de expedição com pontos novos cai direto na Ficha
      { const c = focoChar(), cs = charDoSave(G(), c); if (cs && pontosChar(cs).livres > 0) tab = 'ficha'; }
      refresh();
      setTab(tab);
      const luaEl = $('.hb-luawrap');
      luaEl.innerHTML = luaSeloHtml(luaStatus(), 'cta');
      luaEl.addEventListener('click', () => openMapa());
      offs.push(tickLuaSelos(luaEl));
      if (G().expedicoes === 0) toast('Bem-vindo! Prepare seu herói e parta na Expedição.', 3200);
      // recruta novo desde a última visita: cartão "NOVO RECRUTA!"
      const novos = recrutasNovos(), daUrl = novoRecrutaDaUrl();
      if (daUrl && !novos.includes(daUrl)) novos.push(daUrl);
      if (novos.length) setTimeout(() => openNovoRecruta(novos), 350);

      const pad = { ciclo, aba: abaRel, expedicao: () => openMapa() };
      loop = startLoop((dt) => { st.update(dt); st.draw(); if (tab === 'golpes') golpesTick(dt); else if (tab === 'visual') skinPreviewTick(dt); padTick(dt, el, pad); });
    },

    unmount() {
      loop?.stop(); loop = null;
      offs.splice(0).forEach((f) => f());
      stage?.dispose(); stage = null;
      golpesUnmount();
      skinPreviewUnmount();
      closeAllPanels();
      save();
    },
  };
}
