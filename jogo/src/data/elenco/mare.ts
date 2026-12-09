// CAPITÃ MARÉ (nova): pirata dos rios. Rig: recruta_base + cfg nova (art-src/hub/pirata.js), kit em art-src/kits/mare.js.
// Alfanje na mão da frente, garrucha na de trás, âncora com corrente nas costas. Média distância: puxa e explode.
// RECRUTAS-NOVOS.md (ficha "Capitã Maré"). Ganchos do motor em expedition/kits/mare.ts.
import type { CharDef, ProjDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N, R } from './shared';

const tiro: ProjDef = { kind: 'reto', vx: 340, life: 0.5, r: 5, m: 1.5, fx: ['knock'], sprite: 'tiro' };

export const MARE: CharDef = {
  id: 'mare', nome: 'Capitã Maré', oficio: 'pirata', genero: 'f', rig: 'pirata', arquetipo: 'Média distância / puxão',
  resumo: 'Pirata dos rios: alfanje, garrucha e uma âncora na corrente que puxa zumbi de longe.',
  stars: { vida: 3, forca: 4, vel: 3, alc: 4, focus: 3 },
  kit: {
    basic: cadeia([
      mv('mrB1', 'basic', 'Talho', 'mTalho', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.8, ['push'], { reach: 48 })], ai: ai(['perto'], 2, [0, 48]) }),
      mv('mrB2', 'basic', 'Revés', 'mReves', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.8, ['push'], { reach: 48 })], ai: ai(['perto'], 2, [0, 48]) }),
      mv('mrB3', 'basic', 'Estocada', 'mEstoca', CMD.basic, { ms: [70, 30, 90], hits: [hit(2, 0.9, ['push'], { reach: 54 })], ai: ai(['perto'], 2, [0, 54]) }),
      mv('mrB4', 'basic', 'Queima-roupa', 'mQueima', CMD.basic, {
        desc: 'Fecha a sequência com um tiro de garrucha colado: manda longe.', ms: [100, 40, 160],
        hits: [hit(3, 1.8, ['farFin'], { reach: 60, heavy: true })], ai: ai(['perto'], 2, [0, 60]),
      }),
    ]),
    charge: mv('mrCharge', 'charge', 'Âncora de corrente', 'ancoraRel', CMD.charge, {
      desc: 'Arremessa a âncora na corrente e puxa o 1º zumbi da faixa até ela; nível 2 = mais longe e tonteia mais.',
      ms: [80, 0, 180], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'ancoraHold' }, hook: 'mareArpao',
      hits: [hit(3, 0.9, ['pull', 'stun'], { reach: 110, stun: 0.6 })], ai: ai(['longe', 'linha'], 3, [50, 110]),
      variants: {
        n0a: { desc: 'Corrente mais longa: alcance 150.', hits: [hit(3, 0.9, ['pull', 'stun'], { reach: 150, stun: 0.6 })] },
        n0b: { desc: 'Puxa e já agarra o zumbi.', hits: [hit(3, 0.9, ['pull', 'grabInto'], { reach: 110 })] },
      },
    }),
    sprint: mv('mrSprint', 'sprint', 'Abordagem', 'abordagem', CMD.sprint, {
      desc: 'Avança de alfanje em riste como quem pula no barco inimigo: derruba.', ms: [60, 60, 120],
      hits: [hit(3, 1.4, ['knock'], { reach: 54, heavy: true })], ai: ai(['longe', 'linha'], 2, [30, 140]),
      variants: {
        n3a: { desc: 'A abordagem atravessa a fila inteira.', hits: [hit(3, 1.4, ['knock'], { reach: 54, heavy: true, pierce: Infinity })] },
        n3b: { desc: 'Quem leva a abordagem fica tonto.', hits: [hit(3, 1.4, ['knock', 'stun'], { reach: 54, heavy: true, stun: 1 })] },
      },
    }),
    unique: mv('mrUnique', 'unique', 'Tiro de garrucha', 'garrucha', CMD.unique, {
      desc: 'Tiro reto da garrucha: derruba o 1º zumbi da faixa.', ms: [80, 0, 160], cd: 4,
      spawn: [{ f: 2, proj: tiro }], ai: ai(['longe', 'linha'], 3, [40, 200]),
      variants: {
        n1a: { desc: 'Garrucha de dois canos: 2 tiros antes da recarga.', charges: 2 },
        n1b: { desc: 'A bala atravessa todos da faixa.', spawn: [{ f: 2, proj: { ...tiro, pierce: Infinity } }] },
      },
    }),
    air: [mv('mrA1', 'air', 'Corte de gávea', 'airTalho', CMD.air, { ms: [60, 0, 110], hits: [hit(2, 0.9, ['push'], { reach: 46 })], ai: ai(['noAr', 'perto'], 2, [0, 46]) })],
    dive: mv('mrDive', 'dive', 'Âncora cai', 'ancoraQueda', CMD.dive, {
      desc: 'Cai com a âncora no chão: derruba em volta.', ms: [70, 0, 160], hits: [hit(3, 1.5, ['knock'], { around: 44, heavy: true })], ai: ai(['cercado'], 1, [0, 44]),
    }),
    launch: mv('mrLaunch', 'launch', 'Revés pra cima', 'mLanca', CMD.launch, { ms: [80, 0, 140], hits: [hit(2, 1.1, ['launch'], { reach: 48 })], ai: ai(['perto', 'juggleLider'], 2, [0, 48]) }),
    grab: {
      take: mv('mrGrab', 'grabTake', 'Pega pela gola', 'mAgarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('mrPummel', 'grabPummel', 'Coronhada', 'mAgarra', CMD.pummel, { hits: [hit(4, 0.4, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('mrThrowF', 'throw', 'Anda na prancha!', 'mPrancha', CMD.throwF, { desc: 'Empurra o zumbi pra frente com um chute.', hits: [hit(3, 0.6, ['push'])], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('mrThrowB', 'throw', 'Por cima da amurada', 'mAmurada', CMD.throwB, { desc: 'Joga o zumbi por cima do ombro, pra trás.', hits: [hit(4, 0.6, ['behind'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('mrDodge', 'dodge', 'Cambalhota de convés', 'roll', CMD.dodge, {
      desc: 'Rola pelo chão e passa pelos golpes.', self: { ifr: [0, 240], dx: 56 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: {
        n2a: { desc: 'Rola mais longe (80).', self: { ifr: [0, 240], dx: 80 } },
        n2b: { desc: 'Fica intocável por mais tempo.', self: { ifr: [0, 380], dx: 56 } },
      },
    }),
    specials: [
      mv('mrSpCanhao', 'spU', 'Canhonaço', 'spCanhao', CMD.spU, {
        desc: 'Dispara um canhão de mão: a bala voa longe e explode no 1º zumbi (ou no fim do voo) e derruba quem estiver perto.',
        ms: [440, 300, 300], focus: SP_FOCUS.spU, hook: 'mareCanhao', ai: ai(['longe', 'linha'], 3, [60, 260]),
      }),
      mv('mrSpAncora', 'spI', 'Âncora Giratória', 'spAncora', CMD.spI, {
        desc: 'Gira a âncora na corrente em volta dela por 2 s: puxa os zumbis pra perto e bate em quem encosta; no fim, derruba todos.',
        ms: [200, 2000, 300], focus: SP_FOCUS.spI, hook: 'mareAncora',
        hits: [hit(3, 0.35, ['push'], { around: 64, tick: 0.25 }), hit(6, 1.6, ['knock'], { around: 70, heavy: true })], ai: ai(['cercado'], 3, [0, 70]),
        variants: { n4a: { desc: 'Gira por 3 s.' }, n4b: { desc: 'Raio da corrente +40%.' } },
      }),
      mv('mrSpBoiuna', 'spO', 'Chamado da Boiuna', 'spBoiuna', CMD.spO, {
        desc: 'Ela chama a Boiuna: uma cobra-grande d’água atravessa a faixa e engole os zumbis do caminho (chefe só leva dano).',
        ms: [700, 1800, 500], focus: SP_FOCUS.spO, hook: 'mareBoiuna', ai: ai(['cercado', 'chefe', 'linha'], 3, [0, 400]),
        variants: { n5a: { desc: 'A Boiuna volta e passa de novo.' }, n5b: { desc: 'Morde mais forte e deixa o chefe tonto.' } },
      }),
    ],
    assist: mv('mrAssist', 'assist', 'Assist: tiro de garrucha', 'garrucha', CMD.assist, { spawn: [{ f: 2, proj: { ...tiro, m: 1.2 } }], ai: ai(['juggleLider'], 0, [0, 200]) }),
    passive: { nome: 'Saque', desc: 'Fichas achadas na expedição rendem +10% para a equipe.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Alfanje', incomum: 'Alfanje de carranca', raro: 'Garrucha faísca', lunar: 'Âncora lunar' },
    modelos: [
      { id: 'alfanje', nome: 'Alfanje', desc: 'Alfanje de lâmina curva com guarda de concha: a arma padrão da Capitã.', nivel: 0, planta: null },
      { id: 'carranca', nome: 'Alfanje de carranca', desc: 'Lâmina larga com cabo de carranca do São Francisco: golpes do Basic mais fortes.', nivel: 1, planta: { mapa: 'veropeso' } },
      { id: 'faisca', nome: 'Garrucha faísca', desc: 'Garrucha com bobina de cobre: os tiros dão choque (Faísca).', elem: 'faisca', nivel: 2, planta: { mapa: 'veropeso' } },
      { id: 'lunar', nome: 'Âncora lunar', desc: 'Âncora de ferro carmim com a lua no cepo: a âncora dá Lunar.', elem: 'lunar', nivel: 3, planta: { mapa: 'veropeso', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'mrCharge', a: 'Corrente com alcance 150', b: 'Puxa e já agarra' },
    { nv: 3, alvo: 'mrUnique', a: '2 tiros antes da recarga', b: 'A bala atravessa a faixa' },
    { nv: 5, alvo: 'mrDodge', a: 'Rola mais longe', b: 'Intocável por mais tempo' },
    { nv: 6, alvo: 'mrSprint', a: 'Abordagem atravessa a fila', b: 'Abordagem deixa tonto' },
    { nv: 7, alvo: 'mrSpAncora', a: 'Gira por 3 s', b: 'Raio da corrente +40%' },
    { nv: 9, alvo: 'mrSpBoiuna', a: 'A Boiuna passa duas vezes', b: 'Mordida mais forte e chefe tonto' },
  ],
  unlock: {
    mapa: 'veropeso', ordem: 2, onde: 'chefe',
    fala: 'Esse rio é meu e ninguém afunda meu barco! Derruba o chefe que eu entro pra tua tripulação.',
    dica: 'Presa no barco perto do chefe do Ver-o-Peso: vença o chefe.',
  },
  desafios: [
    { id: 'mare_puxa', nome: 'Puxar 40 zumbis com a âncora', stat: 'ancoraPuxou', meta: 40, tier: 0 },
    { id: 'mare_garrucha', nome: '30 acertos de garrucha', stat: 'garruchaHit', meta: 30, tier: 0 },
    { id: 'mare_saque', nome: 'Juntar 300 fichas', stat: 'fichasSaque', meta: 300, tier: 0 },
    { id: 'mare_canhao', nome: 'Canhonaço com 4 zumbis', stat: 'canhaoMax', meta: 4, tier: 1 },
    { id: 'mare_boiuna', nome: 'Boiuna engole 8 zumbis de uma vez', stat: 'boiunaMax', meta: 8, tier: 1 },
    { id: 'mare_chefe', nome: 'Vencer o chefe do Ver-o-Peso com ela na equipe', stat: 'chefeVeropeso', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'mare_padrao', nome: 'Capitã dos rios', paleta: 'casaca vermelha desbotada, tricórnio com pena de arara', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    mTalho: N(5), mReves: N(5), mEstoca: N(5), mQueima: N(6), ancoraHold: N(3), ancoraRel: N(6), abordagem: N(6), garrucha: N(6),
    airTalho: N(5), ancoraQueda: N(5), mLanca: N(6), mAgarra: N(7), mPrancha: N(6), mAmurada: N(6), spCanhao: N(8), spAncora: N(8), spBoiuna: N(10), roll: R.roll,
  },
  budget: 150,
};
