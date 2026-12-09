// Utilidades do Hub: modal que se redesenha com o estado, retratos em cache e textos de arma.
import { on } from '../../core/events';
import { openModal, type ModalHandle } from '../widgets/modal';
import type { GameState } from '../../game/state';
import { equipped } from '../../game/weapons';
import { famArteHeroi } from '../../game/elencoCompat';
import { CHAR_INICIAL } from '../../data/elenco';
import { FORCA_BASE, TIER_INFO, WEAPONS, type Tier, type WeaponFamily } from '../../data/weapons';
import { heroArt, petArt, portrait, recruitArt, type ActorArt } from '../../art/sprites';

const opened = new Set<ModalHandle>();
export function closeAllPanels(): void { [...opened].forEach((m) => m.close()); }

/** Modal que se redesenha sozinho quando o estado muda. Cliques em [data-act] vão pro `act`. */
export function live(
  o: { title: string; kicker?: string; wide?: boolean; onClose?: () => void },
  render: () => string,
  act: (el: HTMLElement, ev: Event, close: () => void) => void,
): ModalHandle {
  let off = () => {};
  // eslint-disable-next-line prefer-const
  let m!: ModalHandle;
  const redraw = () => {
    if (!m.el.isConnected) return;
    const box = m.el.querySelector<HTMLElement>('.mbox');
    const top = box?.scrollTop ?? 0;
    m.body.innerHTML = render();
    if (box) box.scrollTop = top;
  };
  m = openModal({ ...o, html: render(), onClose: () => { off(); opened.delete(m); o.onClose?.(); } });
  opened.add(m);
  off = on('state:changed', redraw);
  const handler = (ev: Event) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!t || t.hasAttribute('disabled')) return;
    const isSel = t.tagName === 'SELECT';
    if (isSel !== (ev.type === 'change')) return;
    act(t, ev, () => m.close());
    redraw();
  };
  m.body.addEventListener('click', handler);
  m.body.addEventListener('change', handler);
  return m;
}

// ---------------- retratos ----------------
/** Retrato justo: recorta o quadro idle pelo alfa e amplia em passo inteiro (pixel limpo). */
export function tightPortrait(art: ActorArt, size: number): HTMLCanvasElement {
  const src = art.frame('idle', 0), w = src.width, h = src.height;
  let d: Uint8ClampedArray;
  try { d = src.getContext('2d')!.getImageData(0, 0, w, h).data; } catch { return portrait(art, size); }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return portrait(art, size);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, fit = Math.min((size * 0.9) / bh, (size * 0.9) / bw), s = fit >= 1 ? Math.max(1, Math.floor(fit)) : fit;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  const dw = Math.round(bw * s), dh = Math.round(bh * s);
  g.drawImage(src, x0, y0, bw, bh, Math.round((size - dw) / 2), Math.round(size * 0.96 - dh), dw, dh);
  return c;
}

const pcache = new Map<string, string>();
function portraitUrl(key: string, mk: () => ActorArt, size: number): string {
  const k = key + '@' + size;
  let u = pcache.get(k);
  if (!u) { u = tightPortrait(mk(), size).toDataURL(); pcache.set(k, u); }
  return u;
}

/** Arte do membro ('hero' ou id do recruta), já com a arma equipada no herói. */
export function memberArt(s: GameState, id: string): ActorArt | null {
  if (id === 'hero') {
    if (!s.hero) return null;
    const w = equipped(s, 'hero');
    return heroArt(s.hero, { familia: famArteHeroi(s.elenco?.[CHAR_INICIAL]?.arma.modelo, w.familia), tier: w.tier });
  }
  const r = s.recs.find((x) => x.id === id);
  return r ? recruitArt(r.tipo, r.skin) : null;
}

const memberKey = (s: GameState, id: string) => {
  if (id === 'hero') { const w = equipped(s, 'hero'); return 'hero:' + famArteHeroi(s.elenco?.[CHAR_INICIAL]?.arma.modelo, w.familia) + w.tier + JSON.stringify(s.hero); }
  const r = s.recs.find((x) => x.id === id);
  return r ? 'rec:' + r.tipo + r.skin : 'none';
};

/** Data URL do retrato do membro. */
export function memberImg(s: GameState, id: string, size = 64): string {
  const art = () => memberArt(s, id)!;
  if (!memberArt(s, id)) return '';
  return portraitUrl(memberKey(s, id), art, size);
}

export function petImgUrl(tipo: Parameters<typeof petArt>[0], variante: string, size = 64): string {
  return portraitUrl('pet:' + tipo + variante, () => petArt(tipo, variante), size);
}

/** Nome da arma na cor da raridade. */
export const wname = (f: WeaponFamily, t: Tier) => `<span style="color:${TIER_INFO[t].cor}">${WEAPONS[f].nomes[t]}</span>`;

/** ★ de força: ★1–★5 vermelho/amarelo, ★6–★10 (forja lunar) dourado; apagadas = o que falta até o teto. */
export const stars = (n: number, max = FORCA_BASE) => {
  const base = Math.min(n, FORCA_BASE), lun = Math.max(0, n - FORCA_BASE);
  const offB = Math.max(0, Math.min(max, FORCA_BASE) - base), offL = Math.max(0, max - FORCA_BASE - lun);
  return `<span class="hb-stars">${'★'.repeat(base)}<i>${'★'.repeat(offB)}</i>${max > FORCA_BASE ? `<span class="lun">${'★'.repeat(lun)}<i>${'★'.repeat(offL)}</i></span>` : ''}</span>`;
};
