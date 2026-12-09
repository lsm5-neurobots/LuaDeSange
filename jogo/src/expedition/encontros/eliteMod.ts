// Modificadores de elite (EliteMod) aplicáveis a QUALQUER zumbi: vida, dano, velocidade, escala, aura e um efeito
// próprio (explosivo explode ao morrer, regenera cura fora de combate). Elite também ganha o aviso de golpe legível:
// "!" piscando + a preparação do golpe fica mais lenta (z.spdK), e solta fichas extras ao morrer.
import type { EliteMod } from '../../data/maps/encontros';
import { ELITE_FICHAS_FRAC, lootMapa } from '../../data/balance';
import { dropItem } from '../pickups';
import type { World, Zombie } from '../world';
import { encOf, explosao, avisoCirculo, exclama } from './estado';

export interface EliteDef { nome: string; hp: number; dmg: number; spd: number; esc: number; cor: string }
export const ELITE: Record<EliteMod, EliteDef> = {
  blindado: { nome: 'Blindado', hp: 2.6, dmg: 1, spd: 0.9, esc: 1.08, cor: '#7ab8ff' },
  veloz: { nome: 'Veloz', hp: 1.3, dmg: 1.1, spd: 1.55, esc: 1, cor: '#ffe14a' },
  explosivo: { nome: 'Explosivo', hp: 1.4, dmg: 1.1, spd: 1, esc: 1.05, cor: '#ff7a1e' },
  regenera: { nome: 'Regenera', hp: 1.8, dmg: 1, spd: 1, esc: 1.05, cor: '#6dff8a' },
  gigante: { nome: 'Gigante', hp: 3, dmg: 1.6, spd: 0.8, esc: 1.45, cor: '#c58cff' },
  furioso: { nome: 'Furioso', hp: 1.6, dmg: 1.7, spd: 1.25, esc: 1.05, cor: '#ff3b4e' },
};

/** Estados de golpe (todas as IAs): ao entrar num deles o elite avisa. */
const GOLPE = new Set(['attack', 'charge', 'leap', 'throw', 'stomp', 'spin', 'claw', 'wail', 'dash', 'slam', 'maul', 'laco', 'berrante', 'howl', 'dive', 'coil', 'burp', 'clock', 'summon', 'gaze']);

/** Transforma o zumbi em elite. Chefe aceita só o aviso + aura (nada de escala/vida extra: já é chefe). */
export function aplicarElite(w: World, z: Zombie, mod: EliteMod): void {
  const D = ELITE[mod];
  z.elite = mod; z.eliteCor = D.cor;
  z.spdBase = D.spd; z.spdK = D.spd;
  z.dano0 = encOf(w).met.dano;
  if (z.boss) return;
  z.maxhp *= D.hp; z.hp = z.maxhp; z.dmgMul *= D.dmg;
  if (D.esc !== 1) { z.esc = D.esc; z.K = { ...z.K, w: z.K.w * D.esc, top: z.K.top * D.esc }; }
  w.fx('tag', 'ELITE ' + D.nome.toUpperCase(), z.x, z.y - z.K.top - 14);
}

/** Marca um zumbi (elite ou mini-chefe da arena 'elite') para receber o aviso de golpe. */
export function marcarAviso(z: Zombie): void { z.avisa = true; z.spdBase ??= 1; }

/** Passo dos elites: aviso de golpe, preparação lenta, regeneração, explosão na morte, prêmio. */
export function tickElites(w: World, dt: number): void {
  const E = encOf(w);
  for (const z of w.zs) {
    if (!z.elite && !z.avisa) continue;
    if (z.dead) {
      if (z.eliteFim) continue;
      z.eliteFim = true;
      E.met.elites++;
      if (E.met.dano <= (z.dano0 ?? E.met.dano)) { E.met.eliteSemDano++; w.fx('tag', 'ELITE SEM DANO!', z.x, z.y - 70); }
      if (z.elite && !z.boss) { // prêmio do elite
        const q = Math.max(2, Math.round(lootMapa(w.map.id).avulso * ELITE_FICHAS_FRAC));
        w.bag.fichas = (w.bag.fichas ?? 0) + q; dropItem(w, 'fichas', q, z.x, z.y, 1.4);
      }
      if (z.elite === 'explosivo') z.boomT = 0.6;
      continue;
    }
    // aviso de golpe: entrou num estado de golpe → "!" e preparação mais lenta por 0,35 s
    if (z.state !== z.stPrev) {
      if (GOLPE.has(z.state)) { z.avisoT = 0.75; z.prepT = 0.35; }
      z.stPrev = z.state;
    }
    if (z.avisoT > 0) z.avisoT -= dt;
    if (z.prepT > 0) z.prepT -= dt;
    z.spdK = (z.spdBase ?? 1) * (z.prepT > 0 ? 0.55 : 1);
    if (z.elite === 'regenera') {
      if (z.hp < (z.hpPrev ?? z.hp)) z.semDanoT = 0; else z.semDanoT = (z.semDanoT ?? 0) + dt;
      if (z.semDanoT > 2 && z.hp < z.maxhp) { z.hp = Math.min(z.maxhp, z.hp + z.maxhp * 0.04 * dt); if (Math.floor(w.clock * 4) !== Math.floor((w.clock - dt) * 4)) w.sparks.push({ x: z.x, y: z.y - 30, vx: 0, vy: -30, t: 0, c: '#6dff8a' }); }
      z.hpPrev = z.hp;
    }
  }
  // explosões pendentes dos explosivos (fora do laço acima: explosao() mexe nos zumbis)
  for (const z of w.zs) {
    if (!(z.boomT > 0)) continue;
    z.boomT -= dt;
    if (z.boomT <= 0) { z.boomT = 0; explosao(w, z.x, z.y, 52, 0.16, 0.7); }
  }
}

/** Aura (camada do chão) e marcador/aviso (camada de cima). */
export function drawElites(c: CanvasRenderingContext2D, w: World, cam: number, camada: 'chao' | 'topo'): void {
  for (const z of w.zs) {
    if (!z.elite && !z.avisa) continue;
    if (z.dead) { if (camada === 'chao' && z.boomT > 0) avisoCirculo(c, w, z.x, z.y, 52, cam, '255,122,30'); continue; }
    const x = Math.round(z.x - cam);
    if (x < -60 || x > w.W + 60) continue;
    if (camada === 'chao') {
      if (!z.elite) continue;
      const r = (z.K.w || 16) * 0.9 + 4 + Math.sin(w.clock * 6) * 1.5;
      c.save(); c.globalAlpha = 0.55; c.strokeStyle = z.eliteCor; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, Math.round(z.y), r, r * 0.32, 0, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 0.18; c.fillStyle = z.eliteCor; c.fill(); c.restore();
    } else {
      const top = Math.round(z.y - (z.z || 0) - z.K.top * ((z.K.F?.KB ?? 1.25) / 2.5)) - 8;
      if (z.elite && !z.boss) { c.fillStyle = '#170b1c'; c.fillRect(x - 4, top - 4, 8, 6); c.fillStyle = z.eliteCor; c.fillRect(x - 3, top - 3, 6, 4); c.fillStyle = '#fff'; c.fillRect(x - 1, top - 3, 2, 1); }
      if (z.avisoT > 0) exclama(c, w, z.x, top - 10, cam, z.eliteCor ?? '#ffd23f');
    }
  }
}
