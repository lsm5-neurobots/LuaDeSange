// JACI FLECHA (nova): arqueira ribeirinha do Amazonas, zoner de alcance. Rig: recruta_base + cfg nova (art-src/hub/arqueira.js).
// Melee curto (cotovelada, chute); tudo o mais é flecha. Carga = puxar a corda (nível 2 atravessa mais). RECRUTAS-NOVOS.md.
import type { CharDef, ProjDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

const curta: ProjDef = { kind: 'reto', vx: 360, life: 0.32, r: 5, m: 1.3, fx: ['knock'], sprite: 'flecha' };
const carga: ProjDef = { kind: 'reto', vx: 420, life: 0.9, r: 6, m: 1.8, fx: ['push'], pierce: 1, sprite: 'flecha' };
const rasteira: ProjDef = { kind: 'reto', vx: 380, life: 0.7, r: 5, m: 0.9, fx: ['knock'], pierce: 1, sprite: 'flecha' };
const salto: ProjDef = { kind: 'reto', vx: 400, life: 0.8, r: 6, m: 1.4, fx: ['knock'], pierce: 1, sprite: 'flecha' };
const alto: ProjDef = { kind: 'arco', vx: 250, vz: -150, g: 60, life: 0.7, r: 6, m: 1, fx: ['knock'], sprite: 'flecha' };
const perfurante: ProjDef = { kind: 'reto', vx: 460, life: 1.4, r: 7, m: 1.7, fx: ['knock'], pierce: Infinity, sprite: 'flechaPerf' };

export const JACI: CharDef = {
  id: 'jaci', nome: 'Jaci Flecha', oficio: 'arqueira', genero: 'f', rig: 'arqueira', arquetipo: 'Zoner de alcance',
  resumo: 'Ribeirinha do Amazonas e campeã de arco da escola: acerta de longe, atravessa a fila e faz chover flecha.',
  stars: { vida: 2, forca: 3, vel: 4, alc: 5, focus: 4 },
  kit: {
    basic: cadeia([
      mv('jB1', 'basic', 'Cotovelada', 'jCotovelo', CMD.basic, { ms: [70, 40, 90], hits: [hit(2, 0.7, ['push'], { reach: 38 })], ai: ai(['perto'], 2, [0, 38]) }),
      mv('jB2', 'basic', 'Chute', 'jChute', CMD.basic, { ms: [70, 40, 90], hits: [hit(2, 0.8, ['push'], { reach: 42 })], ai: ai(['perto'], 2, [0, 42]) }),
      mv('jB3', 'basic', 'Tiro curto', 'jTiro', CMD.basic, {
        desc: 'Flecha à queima-roupa: derruba quem está colado.', ms: [110, 40, 180], spawn: [{ f: 2, proj: curta }], ai: ai(['perto', 'linha'], 2, [0, 110]),
      }),
    ]),
    charge: mv('jCharge', 'charge', 'Puxar a corda', 'puxaSolta', CMD.charge, {
      desc: 'Segura para puxar a corda. Solta uma flecha forte que atravessa 1 zumbi. No nível 2 atravessa mais 3 e derruba.',
      ms: [50, 0, 300], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'puxaHold' }, spawn: [{ f: 1, proj: carga }], ai: ai(['longe', 'linha'], 3, [60, 260]),
      variants: {
        n0a: { desc: 'No nível 2 saem 3 flechas em leque.' },
        n0b: { desc: 'A flecha carregada deixa tonto.', spawn: [{ f: 1, proj: { ...carga, fx: ['push', 'stun'] } }] },
      },
    }),
    sprint: mv('jSprint', 'sprint', 'Deslize atirando', 'deslize', CMD.sprint, {
      desc: 'Desliza no chão e atira rente.', ms: [60, 60, 140], spawn: [{ f: 2, proj: rasteira }], ai: ai(['linha', 'longe'], 2, [40, 220]),
      variants: {
        n3a: { desc: 'A flecha do deslize atravessa 3.', spawn: [{ f: 2, proj: { ...rasteira, pierce: 3 } }] },
        n3b: { desc: 'O deslize também derruba quem está na frente.', hits: [hit(1, 0.6, ['knock'], { reach: 30 })] },
      },
    }),
    unique: mv('jUnique', 'unique', 'Pulo pra trás', 'saltoTras', CMD.unique, {
      desc: 'Pula para trás atirando: foge do cerco sem parar de acertar.', ms: [90, 60, 200], cd: 4, self: { ifr: [60, 320] },
      spawn: [{ f: 3, proj: salto }], ai: ai(['perto', 'cercado'], 3, [0, 60]),
      variants: {
        n1a: { desc: 'Atira 2 flechas no pulo.', spawn: [{ f: 2, proj: salto }, { f: 3, proj: salto }] },
        n1b: { desc: 'Recarga de 2,5 s.', cd: 2.5 },
      },
    }),
    air: [mv('jA1', 'air', 'Flecha do alto', 'airFlecha', CMD.air, { desc: 'Atira do ar em diagonal para baixo.', ms: [70, 0, 120], spawn: [{ f: 2, proj: alto }], ai: ai(['noAr', 'longe'], 2, [0, 160]) })],
    dive: mv('jDive', 'dive', 'Pouso com o arco', 'pisaoArco', CMD.dive, { ms: [80, 0, 160], hits: [hit(3, 1.3, ['knock'], { around: 36, elem: true })], ai: ai(['cercado'], 1, [0, 36]) }),
    launch: mv('jLaunch', 'launch', 'Chute pra lua', 'chuteLua', CMD.launch, { ms: [90, 0, 150], hits: [hit(3, 1, ['launch'], { reach: 44 })], ai: ai(['perto', 'juggleLider'], 2, [0, 44]) }),
    grab: {
      take: mv('jGrab', 'grabTake', 'Segura firme', 'segura', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('jPummel', 'grabPummel', 'Joelhada', 'segura', CMD.pummel, { hits: [hit(4, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('jThrowF', 'throw', 'Empurra e atira', 'tiroColado', CMD.throwF, {
          desc: 'Empurra o zumbi e atira nele antes de cair.', hits: [hit(3, 0.6, ['push'])], spawn: [{ f: 5, proj: { ...curta, m: 0.9 } }], ai: ai(['tonto', 'linha'], 1, [0, 30]),
        }),
        b: mv('jThrowB', 'throw', 'Joga por cima', 'passaCima', CMD.throwB, { desc: 'Usa o arco de alavanca e joga por cima da cabeça.', hits: [hit(4, 0.7, ['knock'], { both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('jDodge', 'dodge', 'Mortal pra trás', 'mortal', CMD.dodge, {
      desc: 'Mortal para trás sem tomar dano.', self: { ifr: [0, 280], dx: -60 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: { n2a: { desc: 'Mortal de 90.', self: { ifr: [0, 280], dx: -90 } }, n2b: { desc: 'Atira uma flecha no meio do mortal.' } },
    }),
    specials: [
      mv('jSpPerf', 'spU', 'Flecha Perfurante', 'spPerfurante', CMD.spU, {
        desc: 'Puxa a corda até o fim: a flecha atravessa a faixa inteira e derruba todo mundo no caminho.', ms: [540, 300, 320], focus: SP_FOCUS.spU,
        spawn: [{ f: 4, proj: perfurante }], ai: ai(['linha', 'longe'], 3, [0, 400]),
      }),
      mv('jSpChuva', 'spI', 'Chuva de Flechas', 'spChuva', CMD.spI, {
        desc: 'Atira para o alto e as flechas caem numa área em volta do zumbi mais perto.', ms: [340, 300, 200], focus: SP_FOCUS.spI, hook: 'chuvaFlechas',
        ai: ai(['cercado', 'longe'], 2, [0, 300]),
        variants: { n4a: { desc: 'Área 50% maior.' }, n4b: { desc: 'As flechas deixam os zumbis lentos.' } },
      }),
      mv('jSpSagrada', 'spO', 'Flecha Sagrada da Lua', 'spSagrada', CMD.spO, {
        desc: 'Flecha gigante de luz da lua que corre a faixa: acerta forte e purifica o zumbi fraco na hora.', ms: [790, 400, 300], focus: SP_FOCUS.spO, hook: 'flechaSagrada',
        ai: ai(['linha', 'chefe', 'cercado'], 3, [0, 500]),
        variants: { n5a: { desc: 'A flecha volta e acerta de novo.' }, n5b: { desc: 'Purifica zumbi com até 40% de vida.' } },
      }),
    ],
    assist: mv('jAssist', 'assist', 'Assist: flecha do mato', 'puxaSolta', CMD.assist, { spawn: [{ f: 1, proj: { ...carga, m: 1.4 } }], ai: ai(['juggleLider'], 0, [0, 260]) }),
    passive: { nome: 'Olho de Jaci', desc: 'Flecha que acerta de longe é crítico (+50% de dano).' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Arco de escola', incomum: 'Arco de pupunha', raro: 'Arco faísca', lunar: 'Arco de Jaci' },
    modelos: [
      { id: 'escola', nome: 'Arco de escola', desc: 'Arco de madeira entalhada com fita azul: o arco do campeonato da escola.', nivel: 0, planta: null },
      {
        id: 'pupunha', nome: 'Arco de pupunha', desc: 'Madeira escura de pupunha, cabo de fibra de tucum: flechas mais rápidas que atravessam mais 1.', nivel: 1, planta: { mapa: 'amazonia' },
        patch: {
          jCharge: { spawn: [{ f: 1, proj: { ...carga, vx: 500, pierce: 2 } }] },
          jB3: { spawn: [{ f: 2, proj: { ...curta, vx: 430, pierce: 1 } }] },
          jUnique: { spawn: [{ f: 3, proj: { ...salto, vx: 480, pierce: 2 } }] },
        },
      },
      { id: 'faisca', nome: 'Arco faísca', desc: 'Arco com fio de cobre e bateria: a flecha dá choque (Faísca) e deixa tonto.', elem: 'faisca', nivel: 2, planta: { mapa: 'amazonia' } },
      { id: 'jaci', nome: 'Arco de Jaci', desc: 'Arco de prata da Lua com veio carmim: crítico de longe mais forte e golpes lunares.', elem: 'lunar', nivel: 3, planta: { mapa: 'amazonia', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'jCharge', a: 'Nível 2 solta 3 flechas em leque', b: 'Flecha carregada deixa tonto' },
    { nv: 3, alvo: 'jUnique', a: '2 flechas no pulo', b: 'Recarga de 2,5 s' },
    { nv: 5, alvo: 'jDodge', a: 'Mortal de 90', b: 'Atira no meio do mortal' },
    { nv: 6, alvo: 'jSprint', a: 'Flecha do deslize atravessa 3', b: 'Deslize derruba' },
    { nv: 7, alvo: 'jSpChuva', a: 'Área 50% maior', b: 'Flechas deixam lento' },
    { nv: 9, alvo: 'jSpSagrada', a: 'A flecha volta', b: 'Purifica com até 40% de vida' },
  ],
  unlock: {
    mapa: 'amazonia', ordem: 2, onde: 'chefe',
    fala: 'Esse bicho cercou minha comunidade! Derruba ele que eu te cubro de longe.',
    dica: 'Ela está perto do chefe da Amazônia: vença o chefe de novo.',
  },
  desafios: [
    { id: 'jaci_longe', nome: '60 críticos de longe', stat: 'critLonge', meta: 60, tier: 0 },
    { id: 'jaci_perfurante', nome: 'Flecha Perfurante em 4 zumbis', stat: 'perfuranteMax', meta: 4, tier: 0 },
    { id: 'jaci_chuva', nome: '30 acertos de Chuva de Flechas', stat: 'chuvaHit', meta: 30, tier: 0 },
    { id: 'jaci_carga', nome: '25 flechas de carga máxima', stat: 'cargaNv2', meta: 25, tier: 1 },
    { id: 'jaci_sagrada', nome: 'Flecha Sagrada em 8 zumbis', stat: 'sagradaMax', meta: 8, tier: 1 },
    { id: 'jaci_chefe', nome: 'Vencer um chefe só com flechas', stat: 'chefeSoProj', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'jaci_padrao', nome: 'Ribeirinha', paleta: 'regata verde, bermuda de tactel azul, pintura de urucum', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    jCotovelo: N(5), jChute: N(5), jTiro: N(6), puxaHold: N(3), puxaSolta: N(5), deslize: N(5), saltoTras: N(6), airFlecha: N(5),
    pisaoArco: N(5), chuteLua: N(6), segura: N(7), tiroColado: N(6), passaCima: N(6), mortal: N(5),
    spPerfurante: N(7), spChuva: N(8), spSagrada: N(10),
  },
  budget: 150,
};
