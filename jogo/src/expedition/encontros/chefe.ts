// Chefe: tela de WARNING e a luta do chefe (missão do recruta continua em expedition/recruta.ts, que acha a arena pelo
// chefe na lista). A 1ª onda (com o chefe) nasce pelo director.spawnWave depois do WARNING; ondas seguintes pelo index.
import { ZOMBIES } from '../../data/zombies';
import { anunciar, type TipoDef } from './estado';
import { recrutaAntesDoChefe } from '../recruta';

export const chefe: TipoDef = {
  sub: 'CHEFE',
  start(w, R) {
    const A = R.arena!;
    const list = R.def.ondas[0]?.zumbis ?? A.list.filter((k) => ZOMBIES[k].boss);
    const bk = list.find((k) => ZOMBIES[k].boss) ?? A.list.find((k) => ZOMBIES[k].boss);
    R.onda = 1; R.espera = -1; // a 1ª onda é a do WARNING
    if (!bk) { anunciar(w, R.def.titulo, 'CHEFE', 'fail'); w.phase = 'fight'; R.onda = 0; R.espera = 0; return; }
    const def = ZOMBIES[bk];
    const wave = list.includes(bk) ? list : [bk, ...list];
    w.phase = 'warning'; w.phaseT = 3.2; w.pendingWave = { ...A, list: wave.filter((k) => w.zk[k]) };
    const aviso = () => {
      w.phaseT = 3.2;
      anunciar(w, R.def.titulo, 'CHEFE', 'fail');
      w.warning(def.boss === 'chefe' ? 'CHEFE' : 'MINI BOSS', def.nome);
      w.log(`<b>WARNING</b>: ${def.nome} se aproxima!`);
    };
    // recruta do mapa: aparece e fala ANTES do chefe (a conversa pausa o mundo); o WARNING vem depois
    if (!recrutaAntesDoChefe(w, aviso)) aviso();
  },
  hud(w) { return { texto: w.boss && !w.boss.dead ? `Derrote ${w.boss.K.nome}` : 'Derrote o chefe' }; },
};
