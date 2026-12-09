// Mercado (feira de troca do Hub): paga em fichas, recebe itens de expedição, armas comuns ou plantas (projetos).
// Preços em data/balance.ts (MERCADO_PRECO).
import type { Bag } from './resources';
import { MERCADO_PRECO } from './balance';
import type { WeaponFamily } from './weapons';

export type ItemMk =
  | 'kit_cura' | 'presente' | 'adrenalina' | 'colete';

export interface MarketItem {
  id: ItemMk | `arma_${WeaponFamily}` | `planta_${WeaponFamily}`;
  nome: string;
  desc: string;
  preco: Bag;
  cat: 'consumiveis' | 'armas' | 'plantas';
  /** cor do selo/borda do card (o ícone é pixel art: itemImg / weaponImg) */
  cor: string;
  /** só aparece depois de vencer este mapa */
  requer?: string;
}

/** Itens consumíveis usados no plano da expedição. */
export const ITEM_MK: Record<ItemMk, { nome: string; desc: string; cor: string }> = {
  kit_cura: { nome: 'Kit de cura', desc: 'Usado sozinho quando alguém do squad fica com pouca vida: cura 50% de todos.', cor: '#6fdc7a' },
  presente: { nome: 'Presente', desc: 'Comida boa e cigarro de palha: +15% de chance de recrutar sobrevivente ou pet na expedição.', cor: '#e8b8ff' },
  adrenalina: { nome: 'Adrenalina', desc: '+15% de dano durante uma expedição.', cor: '#ff5a3a' },
  colete: { nome: 'Colete improvisado', desc: '+15% de vida durante uma expedição.', cor: '#8a9ab0' },
};

export const MARKET: MarketItem[] = [
  { id: 'kit_cura', ...ITEM_MK.kit_cura, preco: MERCADO_PRECO.kit_cura, cat: 'consumiveis' },
  { id: 'presente', ...ITEM_MK.presente, preco: MERCADO_PRECO.presente, cat: 'consumiveis' },
  { id: 'adrenalina', ...ITEM_MK.adrenalina, preco: MERCADO_PRECO.adrenalina, cat: 'consumiveis' },
  { id: 'colete', ...ITEM_MK.colete, preco: MERCADO_PRECO.colete, cat: 'consumiveis' },
  { id: 'arma_bastao', nome: 'Bastão (comum)', desc: 'Arma corpo a corpo. Evolua a raridade no Arsenal.', preco: MERCADO_PRECO.arma_bastao, cat: 'armas', cor: '#a8743a' },
  { id: 'arma_pistola', nome: 'Pistola (comum)', desc: 'Tiro à distância. Ensina a fabricar pistolas.', preco: MERCADO_PRECO.arma_pistola, cat: 'armas', cor: '#8a8a96' },
  { id: 'arma_laser', nome: 'Laser (comum)', desc: 'Feixe de energia lunar que atravessa a fila. Ensina a fabricar lasers.', preco: MERCADO_PRECO.arma_laser, cat: 'armas', cor: '#3ed4ff', requer: 'marco_zero' },
  { id: 'planta_bastao', nome: 'Planta de bastão', desc: '1 projeto de bastão: evolui a raridade no Arsenal.', preco: MERCADO_PRECO.planta_bastao, cat: 'plantas', cor: '#3a7ad8', requer: 'marco_zero' },
  { id: 'planta_pistola', nome: 'Planta de pistola', desc: '1 projeto de pistola: evolui a raridade no Arsenal.', preco: MERCADO_PRECO.planta_pistola, cat: 'plantas', cor: '#3a7ad8', requer: 'marco_zero' },
  { id: 'planta_laser', nome: 'Planta de laser', desc: '1 projeto de laser: evolui a raridade no Arsenal.', preco: MERCADO_PRECO.planta_laser, cat: 'plantas', cor: '#3a7ad8', requer: 'olinda' },
];

