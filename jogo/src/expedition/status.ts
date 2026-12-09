// Estados no zumbi aplicados pelos golpes do kit (DESIGN-ELENCO.md 5.2): sedado, queimando, lento, flutuando, preso,
// enterrado, ensacado e "erra o próximo" (miss). Puro o bastante pra testar com mundo de mentira; o desenho é overlay
// em tempo de execução (nada assado na arte). Todo sorteio passa por world.rnd (replay determinístico).
import type { Effect } from '../data/elenco/types';
import { spawnFx, type Fighter, type World, type Zombie } from './world';
import { damageZ, killZ } from './combat';
import { logMv } from './moveset';

export type StatusId = 'sedate' | 'burn' | 'slow' | 'float' | 'trap' | 'bury' | 'bag' | 'miss';
export const STATUS_IDS: readonly StatusId[] = ['sedate', 'burn', 'slow', 'float', 'trap', 'bury', 'bag', 'miss'];
export const isStatus = (e: Effect): e is StatusId => (STATUS_IDS as readonly string[]).includes(e);

/** Duração padrão (s) quando o HitEv não diz `dur`. */
export const STATUS_DUR: Record<StatusId, number> = { sedate: 4, burn: 3, slow: 3, float: 1.5, trap: 3, bury: 3, bag: 3, miss: 4 };
/** Sedado: +25% de dano recebido (variante pode subir: `k`). Miss: o próximo golpe dele erra e ele leva dano dobrado. */
export const SEDATE_K = 0.25, MISS_K = 1, BURN_DPS = 0.02, SLOW_K = 0.4, FLOAT_Z = 26;

export interface StatusRun { t: number; dur: number; k?: number; by?: Fighter | null; acc?: number }
type StMap = Partial<Record<StatusId, StatusRun>>;
export const stOf = (z: Zombie): StMap => (z.st ??= {}) as StMap;
export const hasSt = (z: Zombie, id: StatusId): boolean => { const s = (z.st as StMap | undefined)?.[id]; return !!s && s.t < s.dur; };

const TAG: Record<StatusId, string> = { sedate: 'SEDADO', burn: 'QUEIMANDO', slow: 'LENTO', float: 'FLUTUANDO', trap: 'PRESO', bury: 'ENTERRADO', bag: 'ENSACADO', miss: 'OFUSCADO' };
const LOG: Record<StatusId, string> = { sedate: 'e:sedado', burn: 'e:queima', slow: 'e:lento', float: 'e:flutua', trap: 'e:preso', bury: 'e:enterrado', bag: 'e:ensacado', miss: 'e:miss' };

/**
 * Aplica (ou renova) um estado. `k` = intensidade (sedado: +dano; lento: fração; queima: fração da vida por s).
 * Chefe: só sedado, queima, lento e miss (nada que tire ele do chão ou prenda).
 */
export function applyStatus(w: World, z: Zombie, id: StatusId, dur?: number, by?: Fighter | null, k?: number): boolean {
  if (z.dead) return false;
  if (z.boss && (id === 'float' || id === 'trap' || id === 'bury' || id === 'bag')) return false;
  const d = dur ?? STATUS_DUR[id], m = stOf(z), cur = m[id];
  if (cur && cur.t < cur.dur) { const rem = cur.dur - cur.t; cur.t = 0; cur.dur = Math.max(rem, d); if (k != null) cur.k = Math.max(cur.k ?? 0, k); cur.by = by ?? cur.by; }
  else m[id] = { t: 0, dur: d, k, by: by ?? null, acc: 0 };
  if (id === 'float' && !z.air && !z.down) {
    z.air = { vz: 110, vx: 0, spin: 0, jug: true, float: d } as any;
    z.z = Math.max(z.z || 0, 1); z.state = 'air'; z.down = null; z.stun = 0;
  } else if (id === 'float' && z.air) (z.air as any).float = d;
  if (id === 'trap' || id === 'bury' || id === 'bag') z.stun = Math.max(z.stun, d);
  if (id === 'miss') z.missNext = true;
  w.fx('tag', TAG[id], z.x, z.y - (z.z || 0) - z.K.top * 0.5 - 12);
  logMv(w, LOG[id]);
  return true;
}

/** Multiplicador de dano recebido pelos estados (sedado, miss). Chamado pelo combat.damageZ. */
export function statusDmgMul(z: Zombie): number {
  const m = z.st as StMap | undefined;
  if (!m) return 1;
  let k = 1;
  const s = m.sedate; if (s && s.t < s.dur) k *= 1 + (s.k ?? SEDATE_K);
  const b = m.bury; if (b && b.t < b.dur) k *= 1.2;
  const x = m.miss; if (x && x.t < x.dur) k *= 1 + MISS_K;
  return k;
}

/** Fração da velocidade do zumbi (lento, sedado não). 1 = normal. */
export function statusSpeed(z: Zombie): number {
  const m = z.st as StMap | undefined;
  if (!m) return 1;
  const s = m.slow; return s && s.t < s.dur ? 1 - (s.k ?? SLOW_K) : 1;
}

/** Relógio dos estados: queima dá dano por tempo, flutuar segura no alto, presos ficam tontos. */
export function tickStatus(w: World, dt: number): void {
  for (const z of w.zs) {
    const m = z.st as StMap | undefined;
    if (!m || z.dead) continue;
    for (const id of STATUS_IDS) {
      const s = m[id];
      if (!s) continue;
      s.t += dt;
      if (s.t >= s.dur) { delete m[id]; if (id === 'miss') z.missNext = false; if (id === 'float' && z.air) { (z.air as any).float = 0; } continue; }
      if (id === 'burn') {
        s.acc = (s.acc ?? 0) + dt;
        if (s.acc >= 0.5) {
          s.acc -= 0.5;
          const dmg = Math.max(1, z.maxhp * (s.k ?? BURN_DPS) * 0.5);
          if (z.boss) damageZ(w, z, dmg, 1, s.by); else { z.hp -= dmg; z.flash = 0.03; w.fx('dmg', String(Math.round(dmg)), z.x, z.y - z.K.top - 4); if (z.hp <= 0) killZ(w, z, s.by); }
          spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.4, 1, { cor: '#ff7a1e' }, 24, true);
        }
      }
      if ((id === 'trap' || id === 'bury' || id === 'bag') && !z.air) z.stun = Math.max(z.stun, 0.1);
    }
  }
}

/** Overlay dos estados (coordenadas lógicas). */
export function drawStatus(c: CanvasRenderingContext2D, w: World, cam: number): void {
  for (const z of w.zs) {
    const m = z.st as StMap | undefined;
    if (!m || z.dead) continue;
    const x = Math.round(z.x - cam), top = Math.round(z.y - (z.z || 0) - z.K.top * 0.62);
    if (x < -40 || x > w.W + 40) continue;
    let k = 0;
    const dot = (col: string) => { c.fillStyle = '#170b1c'; c.fillRect(x - 6 + k * 5, top - 14, 4, 4); c.fillStyle = col; c.fillRect(x - 5 + k * 5, top - 13, 2, 2); k++; };
    if (hasSt(z, 'sedate')) { dot('#7dff9a'); const a = w.clock * 3; c.fillStyle = '#c8ffdc'; c.fillRect(Math.round(x + 6 + Math.sin(a) * 2), Math.round(top - 18 - (a * 6) % 8), 2, 1); }
    if (hasSt(z, 'burn')) { dot('#ff7a1e'); if (Math.floor(w.clock * 12) % 2) { c.fillStyle = '#ffd23f'; c.fillRect(x - 3, top + 6, 2, 3); c.fillRect(x + 2, top + 10, 2, 2); } }
    if (hasSt(z, 'slow')) dot('#7aa8ff');
    if (hasSt(z, 'miss')) dot('#fff4a0');
    if (hasSt(z, 'float')) { dot('#b98cff'); c.strokeStyle = 'rgba(185,140,255,.7)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, Math.round(z.y), 9, 2.5, 0, 0, Math.PI * 2); c.stroke(); }
    if (hasSt(z, 'trap') || hasSt(z, 'bury') || hasSt(z, 'bag')) dot('#c8a070');
  }
}
