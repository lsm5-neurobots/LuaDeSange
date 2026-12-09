// Selo da Lua de Sangue no Hub (CTA da Expedição, modal e cartões de mapa).
// Ativa: selo vermelho + dica do que muda (formas, XP, loot). Inativa: chip discreto com a contagem.
import './luaSelo.css';
import { agora, luaDeSangueStatus, type LuaStatus } from '../../game/worldClock';
import { FORMA_CHANCE, LUA_LOOT_MUL, LUA_XP_MUL } from '../../data/balance';

const pct = (v: number) => Math.round(v * 100) + '%';
/** "enluarados 42% · plenilunares 18% · +20% XP · +30% loot" */
export const luaDica = (): string =>
  `enluarados ${pct(FORMA_CHANCE.lua.enluarado)} · plenilunares ${pct(FORMA_CHANCE.lua.plenilunar)} · +${pct(LUA_XP_MUL - 1)} XP · +${pct(LUA_LOOT_MUL - 1)} loot`;

export const luaStatus = (): LuaStatus => luaDeSangueStatus(agora());

const MOON = '<svg class="lua-ic" viewBox="0 0 8 8" width="14" height="14" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z"/><path fill="rgba(0,0,0,.28)" d="M5 2h1v1H5zM2 4h2v1H2zM5 5h1v1H5z"/></svg>';

/** Selo: variant 'cta' (em cima do botão), 'banner' (topo do modal de mapas) ou 'card' (fita no cartão). */
export function luaSeloHtml(st: LuaStatus, variant: 'cta' | 'banner' | 'card'): string {
  if (variant === 'card') return st.ativa ? `<span class="lua-fita" title="${luaDica()}">${MOON}Lua de Sangue</span>` : '';
  const cls = `lua-selo ${variant}${st.ativa ? ' on' : ''}`;
  if (variant === 'cta') return `<span class="${cls}" data-lua title="${st.ativa ? luaDica() : 'Das 18h à meia-noite do mundo: zumbis mais fortes, mais XP e loot'}">${MOON}<b>${st.texto}</b></span>`;
  return `<div class="${cls}" data-lua role="status">${MOON}<span><b>${st.texto}</b>${st.ativa ? `<small>${luaDica()}</small>` : '<small>das 18h à meia-noite: mais variações, +XP e +loot</small>'}</span></div>`;
}

/** Atualiza os selos [data-lua] dentro de root a cada 30 s. Devolve o cancelamento. */
export function tickLuaSelos(root: HTMLElement, onFlip?: () => void): () => void {
  let last = luaStatus().ativa;
  const id = setInterval(() => {
    const st = luaStatus();
    root.querySelectorAll<HTMLElement>('[data-lua]').forEach((el) => {
      const v = el.classList.contains('banner') ? 'banner' : 'cta';
      el.outerHTML = luaSeloHtml(st, v);
    });
    if (st.ativa !== last) { last = st.ativa; onFlip?.(); }
  }, 30_000);
  return () => clearInterval(id);
}
