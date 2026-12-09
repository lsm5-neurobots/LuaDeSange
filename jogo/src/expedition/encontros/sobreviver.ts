// Sobreviver: aguente `dur` s de horda contínua (até `maxVivos` vivos ao mesmo tempo, do `pool`). No fim chega o
// resgate: os zumbis que sobraram fogem e somem (sem loot extra). As ondas dos dados (se houver) entram por cima.
import { aliveZ, setAnim, stepAnim, aliveF, rnd, type World, type Zombie } from '../world';
import { anunciar, type TipoDef } from './estado';
import { spawnLista } from './ondas';

/** IA de fuga: corre pra borda mais próxima longe do squad e some fora da tela. */
export function fugirSumir(w: World, z: Zombie, dt: number): boolean {
  if (z.boss) { z.ctrl = null; return false; }
  const F = aliveF(w)[0];
  z.fogeDir ??= F ? (z.x >= F.x ? 1 : -1) : z.x > w.cam + w.W / 2 ? 1 : -1;
  z.x += z.fogeDir * 130 * dt; z.face = z.fogeDir;
  const A = z.K.F.ANIMS, an = A.run ? 'run' : 'walk';
  if (z.anim !== an) setAnim(z, an);
  stepAnim(z, A[an], dt);
  if (z.x < w.cam - 30 || z.x > w.cam + w.W + 30) { z.dead = true; z.deadT = 99; z.artHide = true; z.anim = 'idle'; }
  return true;
}

export const sobreviver: TipoDef = {
  sub: 'SOBREVIVA!',
  start(_w, R) { R.st.spawnT = 0.4; R.st.lado = 0; },
  tick(w, R, dt) {
    const S = R.def.sobreviver;
    if (!S || R.st.resgate) return;
    if (R.t >= S.dur) {
      R.st.resgate = true;
      anunciar(w, 'RESGATE!', 'AGUENTARAM', 'go');
      w.log('Resgate chegou: os zumbis fogem');
      for (const z of aliveZ(w)) if (!z.boss) z.ctrl = fugirSumir;
      return;
    }
    if (!S.pool.length) return;
    R.st.spawnT -= dt;
    if (R.st.spawnT > 0) return;
    R.st.spawnT = 1.1;
    if (aliveZ(w).length >= S.maxVivos) return;
    const k = S.pool[Math.floor(rnd() * S.pool.length)];
    R.st.lado = (R.st.lado + 1) % 2;
    spawnLista(w, [k], { lado: R.st.lado ? 'esq' : 'dir' });
  },
  segura(w, R) { const S = R.def.sobreviver; return !!S && (R.t < S.dur || aliveZ(w).length > 0); },
  hud(_w, R) {
    const S = R.def.sobreviver;
    if (!S) return { texto: 'Aguente firme' };
    const left = Math.max(0, S.dur - R.t);
    return { texto: R.st.resgate ? 'Resgate chegou!' : 'Aguente até o resgate', tempo: left, barra: Math.min(1, R.t / S.dur), barraCor: '#3ed4ff', alerta: left < 5 && !R.st.resgate };
  },
  nZumbis(R) { const S = R.def.sobreviver; return S ? Math.round(S.maxVivos + S.dur / 1.6) : 8; },
};
