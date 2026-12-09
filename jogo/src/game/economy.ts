// Regras puras da economia (sem DOM): pagar, ganhar, descontos e texto de preço.
// Uma moeda comum (fichas) e um recurso raro (fragmento_lunar); números em data/balance.ts.
import { RESOURCES, type Bag, type ResId } from '../data/resources';
import type { GameState } from './state';

export const fichas = (s: GameState) => Math.floor(s.res.fichas ?? 0);
export const fragmentos = (s: GameState) => Math.floor(s.res.fragmento_lunar ?? 0);

export function canPay(s: GameState, c: Bag): boolean {
  return Object.entries(c).every(([k, v]) => (s.res[k as ResId] ?? 0) >= (v ?? 0));
}

export function pay(s: GameState, c: Bag): boolean {
  if (!canPay(s, c)) return false;
  for (const [k, v] of Object.entries(c)) s.res[k as ResId] = (s.res[k as ResId] ?? 0) - (v ?? 0);
  return true;
}

export function gain(s: GameState, b: Bag, mult = 1): void {
  for (const [k, v] of Object.entries(b)) if (k in RESOURCES) s.res[k as ResId] = (s.res[k as ResId] ?? 0) + Math.round((v ?? 0) * mult);
}

/** Escala todos os recursos do pacote (arredonda, nunca negativo). */
export function scaleBag(b: Bag, k: number): Bag {
  const o: Bag = {};
  for (const [r, v] of Object.entries(b)) o[r as ResId] = Math.max(0, Math.round((v ?? 0) * k));
  return o;
}

/** Desconto de recruta: só as fichas mudam; fragmento lunar não tem desconto. */
export function descontoFichas(b: Bag, k: number): Bag {
  return k === 1 || !b.fichas ? { ...b } : { ...b, fichas: Math.max(1, Math.round(b.fichas * k)) };
}

export function addBags(a: Bag, b: Bag): Bag {
  const o: Bag = { ...a };
  for (const [r, v] of Object.entries(b)) o[r as ResId] = (o[r as ResId] ?? 0) + (v ?? 0);
  return o;
}

/** "12 fichas · 1 fragmento lunar" (texto pro diário). Com `have`, o que falta vem em <em>. */
export function bagText(b: Bag, have?: Partial<Record<ResId, number>>): string {
  const parts = (Object.entries(b) as [ResId, number][]).filter(([k, v]) => k in RESOURCES && (v ?? 0) > 0).map(([k, v]) => {
    const nome = k === 'fichas' ? (v === 1 ? 'ficha' : 'fichas') : v === 1 ? 'fragmento lunar' : 'fragmentos lunares';
    const ok = !have || (have[k] ?? 0) >= v;
    return ok ? `${v} ${nome}` : `<em>${v} ${nome}</em>`;
  });
  return parts.join(' · ') || '—';
}
