// Ponte do Hub com o save v4 do elenco: ações (escrevem em `s.elenco` e mantêm a visão antiga coerente para o motor),
// personagem em foco (estado só da UI), arte de cada personagem (retrato, silhueta, prévia) e skins.
import { emit } from '../../core/events';
import { G, mutate, normalizarSave, liderChar, parceiroChar, type CharSave, type GameState, type SaveV4 } from '../../game/state';
import { comLegado, famArteHeroi, idLegado, paraSave } from '../../game/elencoCompat';
import { CHAR_IDS, CHAR_INICIAL, ELENCO, isCharId, type CharId } from '../../data/elenco';
import { HUB, type Factory } from '../../art/legacy';
import { heroArt, charArt as charRigArt, charRigFactory, portrait, type ActorArt } from '../../art/sprites';
import type { WeaponFamily } from '../../data/weapons';
import { tightPortrait } from './live';

// ---------------------------------------------------------------- ações
/**
 * Aplica uma ação no save v4 e regrava a visão antiga a partir dele. Ordem: (1) absorve o que o código antigo escreveu
 * na visão antiga (XP de expedição, recruta novo); (2) larga o inventário de armas soltas (acabou: cada personagem tem a
 * arma assinatura); (3) roda a ação; (4) deriva de novo a visão antiga (o motor ainda lê `armas/equip/atributos`).
 */
export function acaoElenco<T>(fn: (sv: SaveV4) => T): T {
  let out!: T;
  mutate((s) => {
    const sv = normalizarSave(paraSave(s));
    if (sv.legado) { delete sv.legado.armas; delete sv.legado.equip; }
    out = fn(sv);
    const novo = comLegado(sv) as GameState & Record<string, unknown>;
    const alvo = s as GameState & Record<string, unknown>;
    const rev = s.rev;
    for (const k of Object.keys(alvo)) if (!(k in novo)) delete alvo[k];
    Object.assign(alvo, novo);
    alvo.rev = rev;
  });
  return out;
}

/** Visão v4 de leitura (sem gravar): elenco, recursos, líder/parceiro como CharId. */
export function sv0(s: GameState = G()) {
  return { elenco: s.elenco, res: s.res, lider: liderChar(s), parceiro: parceiroChar(s), recrutaPity: s.recrutaPity ?? {}, vencidos: s.vencidos ?? [] };
}

// ---------------------------------------------------------------- foco (só UI)
const FOCO_KEY = 'lds.hub.foco';
let foco: CharId | null = null;
export function focoChar(s: GameState = G()): CharId {
  if (!foco) { try { const v = localStorage.getItem(FOCO_KEY); if (isCharId(v)) foco = v; } catch { /* sem storage */ } }
  return foco ?? liderChar(s);
}
export function setFoco(id: CharId): void {
  if (id === foco) return;
  foco = id;
  try { localStorage.setItem(FOCO_KEY, id); } catch { /* sem storage */ }
  emit('state:changed');
}
/** Anda no seletor (todos os 10, liberados e bloqueados). */
export function cicloFoco(d: 1 | -1): void {
  const i = CHAR_IDS.indexOf(focoChar());
  setFoco(CHAR_IDS[(i + d + CHAR_IDS.length) % CHAR_IDS.length]);
}

// ---------------------------------------------------------------- arte
const FAM: readonly string[] = ['bastao', 'pistola', 'laser'];
/** Rig de um personagem no pacote do Hub (a arte nova, como `FOGUETEIRA`, entra aqui sozinha quando existir). */
function rigFactory(id: CharId): Factory | null {
  return charRigFactory(ELENCO[id].rig);
}
/** A arte do personagem ainda não existe (usa um rig de reserva). */
export const artePendente = (id: CharId): boolean => { try { return !rigFactory(id); } catch { return true; } };

/** Arte de um personagem (liberado ou não), com o tom e a arma do save quando houver. */
export function charArt(id: CharId, cs?: CharSave): ActorArt {
  if (id === CHAR_INICIAL) {
    const H = HUB().HEROI;
    const vis = cs?.visual && Object.keys(cs.visual).length ? { ...cs.visual, nome: cs.apelido ?? '' } : { ...(H.DEFAULT ?? {}), nome: '' };
    const fam = (cs && FAM.includes(cs.arma.modelo) ? cs.arma.modelo : 'bastao') as WeaponFamily;
    return heroArt(vis as never, { familia: famArteHeroi(cs?.arma.modelo, fam), tier: cs?.arma.tier ?? 'comum' });
  }
  // rig do elenco (ELENCO[id].rig → pacote do hub, com reserva em sprites.charArt se a arte ainda não existir)
  return charRigArt(ELENCO[id].rig, cs?.tom ?? 'media', cs?.arma.modelo ?? ELENCO[id].arma.modelos[0].id);
}

const ic = new Map<string, string>();
/** Ícone de um modelo de arma do elenco, desenhado pelo próprio rig (rig.armaIcon). '' se o rig ainda não sabe desenhar. */
export function armaModeloURL(id: CharId, modelo: string, px: number): string {
  const k = id + '|' + modelo + '@' + px, hit = ic.get(k);
  if (hit !== undefined) return hit;
  let u = '';
  try { const F = rigFactory(id); const cv = F?.armaIcon?.(modelo, px) as HTMLCanvasElement | undefined; if (cv) u = cv.toDataURL(); } catch { u = ''; }
  if (u) ic.set(k, u);
  return u;
}
export const charArtKey = (id: CharId, cs?: CharSave): string =>
  id + ':' + (cs ? `${cs.tom ?? ''}|${cs.arma.modelo}|${cs.arma.tier}|${cs.skin}|${id === CHAR_INICIAL ? JSON.stringify(cs.visual ?? {}) + (cs.apelido ?? '') : ''}` : 'base');

/** Filtro de paleta da skin enquanto a arte não tem a skin desenhada (índice 0 = sem filtro). */
export function skinFiltro(id: CharId, skinId: string | undefined): string {
  const i = Math.max(0, ELENCO[id].skins.findIndex((s) => s.id === skinId));
  return ['', 'hue-rotate(40deg) saturate(1.25)', 'sepia(.55) saturate(2.2) hue-rotate(-12deg) brightness(1.08)', 'hue-rotate(-95deg) saturate(1.6) contrast(1.1)'][i] ?? '';
}
/** A arte do rig já desenha as skins do elenco? (senão a UI aplica o filtro de paleta). */
export const skinNaArte = (id: CharId): boolean => { try { const F = rigFactory(id); return !!F?.SKINS && ELENCO[id].skins.every((s) => !!F.SKINS?.[s.id]); } catch { return false; } };

const pc = new Map<string, string>();
/** Retrato (data URL) — `sil` = silhueta escura (bloqueado); `skin` aplica o filtro de paleta. */
export function charImg(id: CharId, size: number, o: { cs?: CharSave; sil?: boolean; skin?: string; tight?: boolean } = {}): string {
  const k = charArtKey(id, o.cs) + '@' + size + (o.sil ? ':sil' : '') + (o.skin ? ':' + o.skin : '') + (o.tight === false ? ':full' : '');
  const hit = pc.get(k);
  if (hit) return hit;
  let u = '';
  try {
    const art = charArt(id, o.cs);
    const base = o.tight === false ? portrait(art, size) : tightPortrait(art, size);
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    const f = o.skin ? skinFiltro(id, o.skin) : '';
    if (f && !skinNaArte(id)) g.filter = f;
    g.drawImage(base, 0, 0);
    g.filter = 'none';
    if (o.sil) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#05010b'; g.fillRect(0, 0, size, size);
      // aro de luar na silhueta
      g.globalCompositeOperation = 'destination-over';
    }
    u = c.toDataURL();
  } catch { u = ''; }
  if (pc.size > 160) pc.clear();
  pc.set(k, u);
  return u;
}

/** Arte para o palco/prévia: silhueta (bloqueado) desenhada por cima da arte normal. */
export function silArt(art: ActorArt): ActorArt {
  const cache = new Map<string, HTMLCanvasElement>();
  return {
    F: art.F, has: art.has,
    frame: (a, i) => {
      const src = art.frame(a, i), k = a + '|' + i + '|' + src.width;
      let c = cache.get(k);
      if (!c) {
        c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d')!; g.drawImage(src, 0, 0);
        g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0414'; g.fillRect(0, 0, c.width, c.height);
        cache.set(k, c);
      }
      return c;
    },
  };
}

/** Arte com o filtro de paleta da skin aplicado quadro a quadro (enquanto o rig não desenha a skin). */
export function skinArt(id: CharId, art: ActorArt, skinId: string | undefined): ActorArt {
  const f = skinFiltro(id, skinId);
  if (!f || skinNaArte(id)) return art;
  const cache = new Map<string, HTMLCanvasElement>();
  return {
    F: art.F, has: art.has,
    frame: (a, i) => {
      const src = art.frame(a, i), k = a + '|' + i + '|' + src.width;
      let c = cache.get(k);
      if (!c) {
        c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d')!; g.filter = f; g.drawImage(src, 0, 0);
        cache.set(k, c);
      }
      return c;
    },
  };
}
const stc = new Map<string, ActorArt>();
/** Arte do palco do Hub / prévia de golpes: skin vestida; silhueta se ainda não recrutado. */
export function stageArt(id: CharId, cs: CharSave | undefined): { art: ActorArt; key: string } {
  const key = charArtKey(id, cs) + (cs ? '' : ':sil');
  let art = stc.get(key);
  if (!art) {
    const base = charArt(id, cs);
    art = cs ? skinArt(id, base, cs.skin) : silArt(base);
    if (stc.size > 24) stc.clear();
    stc.set(key, art);
  }
  return { art, key };
}

/** Nome mostrado (o inicial usa o nome escolhido na criação). */
export function nomeChar(id: CharId, cs?: CharSave): string {
  if (id === CHAR_INICIAL) return cs?.apelido || ELENCO[id].nome;
  return ELENCO[id].nome;
}
/** Id da visão antiga (para quem ainda precisa: palco do pet etc.). */
export const legId = idLegado;
