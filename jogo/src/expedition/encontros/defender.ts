// Defender: um alvo (barricada, sobrevivente ou gerador) com vida no meio da arena. Metade dos zumbis de cada onda mira
// no alvo (anda até ele e bate) até um lutador chegar perto ou bater neles; aí brigam com o squad. Alvo caiu = arena
// perdida → a expedição termina como recuo (guarda o loot, devolve parte da energia). Na sala secreta, só perde a sala.
import { setAnim, stepAnim, aliveF, rnd, type World, type Zombie } from '../world';
import { caixa, encOf, exclama, novoProp, tirarProp, arteProp, type Prop, type TipoDef } from './estado';

const NOME: Record<string, string> = { barricada: 'a barricada', sobrevivente: 'o sobrevivente', gerador: 'o gerador' };

/** IA de "mira no alvo" (z.ctrl, chamada pelo ai/index antes do comportamento do tipo). true = controlou este passo. */
export function mirarAlvo(w: World, z: Zombie, dt: number): boolean {
  const R = encOf(w).run, p = R?.st.alvo as Prop | undefined;
  if (!R || !p || p.dead || R.acabou || z.boss) { z.ctrl = null; return false; }
  if (z.mHp != null && z.hp < z.mHp) z.aggroT = 3; // apanhou: briga com quem bateu por uns segundos
  z.mHp = z.hp;
  if (z.aggroT > 0) { z.aggroT -= dt; return false; }
  for (const f of aliveF(w)) if (Math.abs(f.x - z.x) < 46 && Math.abs(f.y - z.y) < 16) return false;
  const A = z.K.F.ANIMS, oy = ((z.uid % 5) - 2) * 4;
  const dx = p.x - z.x, dy = p.y + oy - z.y, reach = p.w0 + 8 + z.K.w * 0.3;
  if (Math.abs(dx) < reach && Math.abs(dy) < 9) {
    z.face = dx >= 0 ? 1 : -1;
    z.mT = (z.mT ?? rnd() * 0.5) - dt;
    if (z.mT <= 0) {
      z.mT = 1.05;
      setAnim(z, A.attack ? 'attack' : 'idle');
      p.hp -= Math.max(1, z.K.dmg * (z.dmgMul ?? 1) * 0.7); p.flash = 0.12;
      w.sparks.push({ x: p.x - z.face * 4, y: p.y - 14, vx: -z.face * 40, vy: -40, t: 0, c: '#c8a070' });
    }
    if (z.anim !== 'attack' && z.anim !== 'idle') setAnim(z, 'idle');
    stepAnim(z, A[z.anim], dt);
    if (z.done) setAnim(z, 'idle');
    return true;
  }
  const d = Math.hypot(dx, dy) || 1, sp = 32 * (z.spdK ?? 1);
  z.x += (dx / d) * sp * dt; z.y += (dy / d) * sp * 0.7 * dt; z.face = dx >= 0 ? 1 : -1;
  if (z.anim !== 'walk') setAnim(z, 'walk');
  stepAnim(z, A.walk, dt);
  return true;
}

function desenhaAlvo(c: CanvasRenderingContext2D, w: World, cam: number, p: Prop): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y), k = p.st.tipo as string, ok = p.hp > 0;
  const fr = Math.max(0, p.hp / p.maxhp);
  if (!arteProp(c, w, k, ok ? (fr < 0.4 ? 1 : 0) : 2, x, y, 1, { estado: ok ? (fr < 0.4 ? 'danificado' : 'inteiro') : 'quebrado' })) {
    if (k === 'sobrevivente') {
      caixa(c, x - 5, y - 24, 10, 14, '#4a7ab0', '#6a9ad0'); caixa(c, x - 4, y - 32, 8, 8, '#e0b090');
      caixa(c, x - 6, y - 10, 5, 10, '#3a3040'); caixa(c, x + 1, y - 10, 5, 10, '#3a3040');
      if (ok && Math.floor(w.clock * 2) % 2) { c.fillStyle = '#fff'; c.fillRect(x + 6, y - 40, 10, 6); c.fillStyle = '#170b1c'; c.fillRect(x + 8, y - 38, 6, 1); c.fillRect(x + 8, y - 36, 4, 1); }
    } else if (k === 'gerador') {
      caixa(c, x - 14, y - 22, 28, 22, '#5e6a78', '#8a96a4');
      c.fillStyle = ok ? (Math.floor(w.clock * 4) % 2 ? '#6dff8a' : '#2a8a4a') : '#5a2020'; c.fillRect(x - 10, y - 18, 4, 4);
      c.fillStyle = '#170b1c'; c.fillRect(x - 2, y - 16, 12, 8);
    } else {
      for (let i = 0; i < 3; i++) caixa(c, x - 18, y - 30 + i * 9, 36, 6, i % 2 ? '#8a6a40' : '#a07a48', '#c09a60');
      caixa(c, x - 16, y - 32, 4, 32, '#5a4028'); caixa(c, x + 12, y - 32, 4, 32, '#5a4028');
    }
  }
  if (p.flash > 0) { c.fillStyle = 'rgba(255,80,80,.45)'; c.fillRect(x - 18, y - 34, 36, 34); }
  // barra de vida do alvo
  c.fillStyle = '#170b1c'; c.fillRect(x - 15, y - 44, 30, 5);
  c.fillStyle = fr < 0.3 ? '#ff4a5a' : '#6dff8a'; c.fillRect(x - 14, y - 43, Math.round(28 * fr), 3);
  if (fr < 0.3 && ok) exclama(c, w, p.x, y - 50, cam, '#ff4a5a');
}

export const defender: TipoDef = {
  sub: 'DEFENDA!',
  start(w, R) {
    const D = R.def.defender ?? { alvo: 'barricada', vida: 400 };
    const p = novoProp(w, 'alvo', D.alvo, w.cam + w.W * 0.42, 172, 18, D.vida, (c, cam, pp) => desenhaAlvo(c, w, cam, pp));
    p.soZumbi = true; p.st.tipo = D.alvo;
    R.st.alvo = p; R.st.nome = NOME[D.alvo] ?? 'o alvo';
  },
  cada(_w, _R, z, i) { if (i % 2 === 0 && !z.boss) z.ctrl = mirarAlvo; },
  tick(_w, R, dt) {
    const p = R.st.alvo as Prop;
    if (p.flash > 0) p.flash -= dt;
    if (p.hp <= 0 && !R.st.caiu) { R.st.caiu = true; p.dead = true; const n = R.st.nome as string; R.st.falha = `${n[0].toUpperCase()}${n.slice(1)} caiu!`; }
  },
  hud(_w, R) {
    const p = R.st.alvo as Prop, fr = Math.max(0, p.hp / p.maxhp);
    return { texto: `Proteja ${R.st.nome}`, barra: fr, barraCor: fr < 0.3 ? '#ff4a5a' : '#6dff8a', alerta: fr < 0.3 };
  },
  end(w, R) { if (R.st.alvo) tirarProp(w, R.st.alvo); for (const z of w.zs) if (z.ctrl === mirarAlvo) z.ctrl = null; },
};
