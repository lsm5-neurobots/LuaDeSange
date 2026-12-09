// Economia: uma moeda comum (Fichas) e um recurso raro (Fragmento lunar). Preços e loot em data/balance.ts.
//  · Fichas: a ficha de orelhão. Todo mundo guardava umas na gaveta; depois do fim, viraram o troco da feira.
//  · Fragmento lunar: cristal que a Lua de Sangue deixa nos chefes. Paga raridade lunar, forja lunar e golpes altos.
export type ResId = 'fichas' | 'fragmento_lunar';
export type Bag = Partial<Record<ResId, number>>;

export const RESOURCES: Record<ResId, { nome: string; curto: string; cor: string; desc: string }> = {
  fichas: { nome: 'Fichas', curto: 'fichas', cor: '#d9a441', desc: 'Fichas de orelhão: a moeda da feira. Sai de zumbis, arenas, baús e chefes; paga Oficina, golpes e mercado.' },
  fragmento_lunar: { nome: 'Fragmento lunar', curto: 'frag.', cor: '#c8323a', desc: 'Cristal da Lua de Sangue. Só chefes, mini bosses e vitórias dão. Paga a raridade lunar, a forja lunar e golpes de nível alto.' },
};

export const RES_IDS = Object.keys(RESOURCES) as ResId[];
/** Recursos sempre visíveis no topo do Hub e no HUD. */
export const RES_HUD: ResId[] = ['fichas', 'fragmento_lunar'];

/** Item que cai de objeto/baú/zumbi na expedição → recurso. Qualquer item comum (sucata, lata, garrafa...) vira fichas. */
export const lootRes = (item: string): ResId => (item === 'fragmento_lunar' ? 'fragmento_lunar' : 'fichas');
