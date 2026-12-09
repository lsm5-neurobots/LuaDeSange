// Preço com ícone (fichas / fragmento lunar) para Arsenal, Golpes, Mercado e Ficha. O que falta fica vermelho.
import { itemImg } from '../../art/items';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';

export function precoHtml(b: Bag, have?: Partial<Record<ResId, number>>, px = 14): string {
  const parts = (Object.entries(b) as [ResId, number][]).filter(([k, v]) => k in RESOURCES && (v ?? 0) > 0).map(([k, v]) => {
    const falta = have && (have[k] ?? 0) < v;
    return `<span class="preco${falta ? ' falta' : ''}" title="${RESOURCES[k].nome}${falta ? ` · faltam ${v - Math.floor(have![k] ?? 0)}` : ''}">${itemImg(k, px)}<b>${v.toLocaleString('pt-BR')}</b></span>`;
  });
  return parts.join('') || '<span class="preco gratis">grátis</span>';
}
