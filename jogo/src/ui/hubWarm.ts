// Pré-aquecimento no tempo livre da landing: o que a próxima tela (criação ou Hub) desenha logo de cara.
// Na 1ª sessão gera (só o que cabe no quadro); da 2ª em diante o Warmer traz do cache persistente (IndexedDB).
import { HUB, withHubK } from '../art/legacy';
import { heroArt, petArt, recruitArt, type ActorArt } from '../art/sprites';
import { G, hasGame } from '../game/state';
import { equipped } from '../game/weapons';
import { famArteHeroi } from '../game/elencoCompat';
import { CHAR_INICIAL } from '../data/elenco';
import type { WarmJob } from '../expedition/warm';
import { itemIconURL } from '../art/items';
import { RESOURCES, type ResId } from '../data/resources';

/** Escala dos quadros do palco do Hub (mesma de ui/hub/stage.ts). */
const K_LEAD = 1.25, K_PARTNER = 1.05;

export function hubJobs(): WarmJob[] {
  const out: WarmJob[] = [];
  const actor = (id: string, art: ActorArt, K: number) => {
    const A = art.F.ANIMS.idle;
    // c: palpite alto até medir (o 1º quadro de cada ator não pode estourar o quadro da landing)
    if (A) for (let fi = 0; fi < A.n; fi++) out.push({ k: `hub|${id}|idle|${fi}@${K}`, g: 'hub:' + id + '@' + K, c: 12 * K * K, run: () => { withHubK(K, () => art.frame('idle', fi)); } });
  };
  // ícones do topo (recursos)
  for (const id of Object.keys(RESOURCES) as ResId[]) out.push({ k: `ic|${id}|40`, g: 'icone', c: 12, again: true, run: () => { itemIconURL(id, 40); } }); // topo do Hub: itemImg(k, 20) = 40 px
  if (hasGame()) {
    const s = G();
    if (s.hero) { const w = equipped(s, 'hero'); actor('hero', heroArt(s.hero, { familia: famArteHeroi(s.elenco?.[CHAR_INICIAL]?.arma.modelo, w.familia), tier: w.tier }), K_LEAD); }
    for (const r of s.recs) actor('rec' + r.id, recruitArt(r.tipo, r.skin), r.id === s.parceiro ? K_PARTNER : K_LEAD);
    const p = s.pets.find((x) => x.id === s.petAtivo);
    if (p) actor('pet' + p.id, petArt(p.tipo, p.variante), K_LEAD);
  } else {
    const H = HUB().HEROI;
    actor('hero', heroArt({ ...H.DEFAULT, nome: 'Sobrevivente' }, { familia: 'bastao', tier: 'comum' }), K_LEAD);
  }
  return out;
}
