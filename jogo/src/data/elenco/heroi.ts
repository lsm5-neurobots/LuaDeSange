// HERÓI "o Sobrevivente": personagem INICIAL (nome e visual escolhidos na criação). Equilibrado/híbrido: o modelo da arma
// (bastão/pistola/laser) troca Basic, Charge e Unique. DESIGN-ELENCO.md 2.3.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N, R } from './shared';

const reto = (vx: number, m: number, pierce = 0) =>
  ({ kind: 'reto' as const, vx, life: 0.5, r: 6, m, fx: ['push' as const], pierce, sprite: 'tiro' });

const basicBastao = cadeia([
  mv('hB1', 'basic', 'Taco: golpe lateral', 'atkH', CMD.basic, { ms: [80, 40, 110], hits: [hit(3, 1, ['push'], { reach: 46, elem: true })], ai: ai(['perto'], 3, [0, 48]) }),
  mv('hB2', 'basic', 'Taco: por cima', 'atkV', CMD.basic, { ms: [80, 40, 110], hits: [hit(4, 1, ['push'], { reach: 48, elem: true })], ai: ai(['perto'], 2, [0, 50]) }),
  mv('hB3', 'basic', 'Taco: cutucada de ponta', 'atkS', CMD.basic, { ms: [80, 40, 110], hits: [hit(3, 1.1, ['push'], { reach: 52, elem: true })], ai: ai(['perto'], 2, [0, 54]) }),
  mv('hB4', 'basic', 'Taco: finalizador', 'atkFin', CMD.basic, { desc: '4º golpe manda longe.', ms: [110, 50, 180], hits: [hit(4, 1.8, ['farFin'], { reach: 52, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 54]) }),
]);

const basicPistola = cadeia([
  mv('hP1', 'basic', 'Coronhada', 'atkH', CMD.basic, { ms: [70, 30, 100], hits: [hit(3, 0.8, ['push'], { reach: 40 })], ai: ai(['perto'], 3, [0, 42]) }),
  mv('hP2', 'basic', 'Coronhada por cima', 'atkV', CMD.basic, { ms: [70, 30, 100], hits: [hit(4, 0.8, ['push'], { reach: 40 })], ai: ai(['perto'], 2, [0, 42]) }),
  mv('hP3', 'basic', 'Coronhada de frente', 'atkS', CMD.basic, { ms: [70, 30, 100], hits: [hit(3, 0.9, ['push'], { reach: 42 })], ai: ai(['perto'], 2, [0, 44]) }),
  mv('hP4', 'basic', 'Tiro à queima-roupa', 'shoot', CMD.basic, { desc: 'Termina o combo com um tiro que empurra.', ms: [70, 30, 120], spawn: [{ f: 2, proj: reto(320, 1.6) }], ai: ai(['perto', 'linha'], 2, [0, 120]) }),
]);

const basicLaser = cadeia([
  mv('hL1', 'basic', 'Lâmina curta', 'atkH', CMD.basic, { ms: [80, 40, 120], hits: [hit(3, 0.9, ['push'], { reach: 50 })], ai: ai(['perto'], 3, [0, 50]) }),
  mv('hL2', 'basic', 'Lâmina por cima', 'atkV', CMD.basic, { ms: [80, 40, 120], hits: [hit(4, 0.9, ['push'], { reach: 50 })], ai: ai(['perto'], 2, [0, 50]) }),
  mv('hL3', 'basic', 'Lâmina estocada', 'atkS', CMD.basic, { ms: [80, 40, 120], hits: [hit(3, 1, ['push'], { reach: 52 })], ai: ai(['perto'], 2, [0, 52]) }),
  mv('hL4', 'basic', 'Corte em X', 'atkFin', CMD.basic, { desc: 'Atravessa a fila.', ms: [90, 50, 160], hits: [hit(4, 1.7, ['knock'], { reach: 54, pierce: Infinity })], ai: ai(['linha'], 2, [0, 54]) }),
]);

export const HEROI: CharDef = {
  id: 'heroi', nome: 'Herói', oficio: 'sobrevivente', genero: 'm', rig: 'heroi', arquetipo: 'Equilibrado / híbrido',
  resumo: 'Aprende o jogo: a arma escolhida muda o combo, a carga e o golpe assinatura.',
  stars: { vida: 3, forca: 3, vel: 3, alc: 3, focus: 3 },
  kit: {
    basic: basicBastao,
    charge: mv('hCharge', 'charge', 'Rebatida', 'sigRebatida', CMD.charge, {
      desc: 'Segure J e solte: manda longe (2 níveis).', ms: [90, 50, 200], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'chargeHold' },
      hits: [hit(5, 2.4, ['farCharge'], { reach: 58, heavy: true, elem: true })], ai: ai(['perto', 'linha'], 2, [0, 58]),
      variants: { n0a: { desc: 'Rebatida: +30% de distância.' }, n0b: { desc: 'Rebatida: atordoa em volta ao bater no chão.', hits: [hit(5, 2.4, ['farCharge', 'stun'], { reach: 58, heavy: true, stun: 0.8, elem: true })] } },
    }),
    sprint: mv('hSprint', 'sprint', 'Ombrada', 'dash', CMD.sprint, {
      desc: 'Atravessa e derruba.', ms: [60, 70, 110], hits: [hit(4, 1.4, ['knock'], { reach: 40, pierce: Infinity })], ai: ai(['linha', 'longe'], 1, [30, 110]),
      variants: { n3a: { desc: 'Atravessa com dano dobrado no 1º alvo.' }, n3b: { desc: 'Termina em lançador.', hits: [hit(4, 1.4, ['launch'], { reach: 40, pierce: Infinity })] } },
    }),
    unique: mv('hUnique', 'unique', 'Cutucadas triplas', 'sigEstocadas', CMD.unique, {
      desc: 'Três cutucadas com a ponta do taco; a última atordoa 0,8 s.', ms: [90, 120, 120], cd: 5,
      hits: [hit(2, 0.7, ['push'], { reach: 56 }), hit(4, 0.7, ['push'], { reach: 58 }), hit(6, 0.7, ['stun'], { reach: 60, stun: 0.8 })],
      ai: ai(['perto', 'chefe'], 2, [0, 60]),
      variants: { n4a: { desc: '4 cutucadas.' }, n4b: { desc: 'A última lança.', hits: [hit(2, 0.7, ['push'], { reach: 56 }), hit(4, 0.7, ['push'], { reach: 58 }), hit(6, 0.8, ['launch'], { reach: 60 })] } },
    }),
    air: cadeia([
      mv('hA1', 'air', 'Golpe no ar', 'airAtk', CMD.air, { ms: [60, 40, 90], hits: [hit(2, 0.95, ['juggle'], { reach: 50, air: true })], ai: ai(['noAr'], 2, [0, 50]) }),
      mv('hA2', 'air', 'Golpe no ar pesado', 'airAtk', ['J'], { ms: [60, 40, 90], hits: [hit(2, 1.1, ['juggle', 'push'], { reach: 50, air: true, heavy: true })], ai: ai(['noAr'], 2, [0, 50]) }),
    ]),
    dive: mv('hDive', 'dive', 'Mergulho', 'dive', CMD.dive, { ms: [100, 60, 180], hits: [hit(5, 1.8, ['spike', 'bounce'], { around: 48 })], ai: ai(['noAr', 'cercado'], 1, [0, 48]) }),
    launch: mv('hLaunch', 'launch', 'Lançador', 'launcher', CMD.launch, {
      ms: [90, 40, 140], hits: [hit(2, 1.1, ['launch'], { reach: 46 })], ai: ai(['perto', 'juggleLider'], 2, [0, 46]),
      variants: { n1a: { desc: 'Lança 30% mais alto.', hits: [hit(2, 1.1, ['launchHi'], { reach: 46 })] }, n1b: { desc: 'Já puxa o pulo junto.', cancel: { into: ['air'], from: 120 } } },
    }),
    grab: {
      take: mv('hGrab', 'grabTake', 'Agarrão', 'grab', CMD.grabTake, { ms: [80, 0, 110], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('hPummel', 'grabPummel', 'Joelhadas', 'grab', CMD.pummel, { hits: [hit(3, 0.6, []), hit(5, 0.75, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('hThrowF', 'throw', 'Boliche', 'throw', CMD.throwF, { hits: [hit(4, 1, ['knock'], { pierce: Infinity })], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('hThrowB', 'throw', 'Suplex para trás', 'throwBack', CMD.throwB, { hits: [hit(3, 1.2, ['behind', 'knock'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('hDodge', 'dodge', 'Rolamento', 'roll', CMD.dodge, {
      self: { ifr: [0, 220], dx: 58 }, ai: ai(['cercado'], 1, [0, 40]),
      variants: { n5a: { desc: 'Rolamento de 80.', self: { ifr: [0, 220], dx: 80 } }, n5b: { desc: 'Quem você atravessa fica tonto 0,5 s.', hits: [hit(2, 0, ['stun'], { reach: 20, stun: 0.5 })] } },
    }),
    // Especiais de taco/beisebol (nada de onda de espada, raio ou esfera: esses foram para Rafa e Yumi). O motor do
    // rebatido (voo baixo de boliche, STRIKE, faíscas, anel do estalo, placar) fica em expedition/kits/heroi.ts.
    specials: [
      mv('hSpRebatida', 'spU', 'Rebatida Lunar', 'spRebatida', CMD.spU, {
        desc: 'Home run no zumbi da frente: ele voa baixo pela faixa derrubando os outros como pino de boliche.', ms: [200, 300, 200], focus: SP_FOCUS.spU,
        hits: [hit(5, 2.6, ['farCharge'], { reach: 58, heavy: true, pierce: 1, elem: true })], ai: ai(['linha', 'perto'], 2, [0, 60]),
        variants: {
          n2a: { desc: 'Rebate os 2 zumbis da frente.', hits: [hit(5, 2.6, ['farCharge'], { reach: 58, heavy: true, pierce: 2, elem: true })] },
          n2b: { desc: 'Rebatida mais forte: voa 40% mais longe e o boliche dói o dobro.' },
        },
      }),
      mv('hSpGiro', 'spI', 'Taco Trovão', 'spGiro', CMD.spI, {
        desc: 'Giro completo com o taco: varre em volta duas vezes e o estalo da segunda atordoa todo mundo 1,4 s.', ms: [100, 300, 220], focus: SP_FOCUS.spI,
        hits: [hit(2, 1.4, ['push'], { around: 62, elem: true }), hit(5, 2, ['stun'], { around: 72, stun: 1.4, heavy: true, elem: true })],
        ai: ai(['cercado', 'perto'], 2, [0, 72]),
      }),
      mv('hSpPlacar', 'spO', 'Placar Virado', 'spPlacar', CMD.spO, {
        desc: 'Três rebatidas rápidas e o home run final, que manda longe e faz quicar.', ms: [150, 700, 260], focus: SP_FOCUS.spO,
        hits: [hit(2, 0.9, ['push'], { reach: 56 }), hit(4, 0.9, ['push'], { reach: 56 }), hit(6, 1, ['push'], { reach: 58 }),
          hit(10, 3.4, ['farCharge'], { reach: 60, heavy: true, elem: true })],
        ai: ai(['perto', 'chefe'], 3, [0, 60]),
      }),
    ],
    assist: mv('hAssist', 'assist', 'Assist: rebatida', 'spRebatida', CMD.assist, { hits: [hit(5, 1.2, ['farFin'], { reach: 58, pierce: 1 })], ai: ai(['perto', 'linha'], 0, [0, 58]) }),
    passive: { nome: 'Marcado pela Lua', desc: '+20% Focus por acerto; na Lua de Sangue cada finalizador cura 2% da vida.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Taco com arame farpado', incomum: 'Taco com pregos', raro: 'Taco de alumínio amassado', lunar: 'Taco da Lua de Sangue' },
    modelos: [
      { id: 'bastao', nome: 'Taco', desc: 'Taco de beisebol: combo de 4, Rebatida e Cutucadas.', nivel: 0, planta: null },
      {
        id: 'pistola', nome: 'Pistola', desc: 'Coronhadas que terminam em tiro; carga perfurante; chute + tiro.', nivel: 1, planta: { mapa: 'marco_zero' },
        kit: {
          basic: basicPistola,
          charge: mv('hPCharge', 'charge', 'Tiro perfurante', 'shoot2', CMD.charge, { ms: [80, 40, 200], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'charge' }, spawn: [{ f: 3, proj: reto(420, 2.4, 3) }], ai: ai(['linha', 'longe'], 2, [40, 200]) }),
          unique: mv('hPUnique', 'unique', 'Chute e tiro', 'sigChuteTiro', CMD.unique, { ms: [90, 80, 120], cd: 5, hits: [hit(3, 0.7, ['push'], { reach: 44 })], spawn: [{ f: 6, proj: reto(320, 1.4) }], ai: ai(['perto'], 2, [0, 120]) }),
        },
      },
      {
        id: 'laser', nome: 'Laser', desc: 'Lâmina curta; carga vira feixe que atravessa a tela; lâmina de plasma.', nivel: 2, planta: { mapa: 'marco_zero' },
        kit: {
          basic: basicLaser,
          charge: mv('hLCharge', 'charge', 'Feixe', 'burst', CMD.charge, { ms: [90, 60, 220], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'charge' }, spawn: [{ f: 3, proj: { kind: 'reto', vx: 640, life: 0.6, r: 5, m: 3.2, fx: ['knock'], pierce: Infinity, sprite: 'feixe' } }], ai: ai(['linha'], 2, [40, 300]) }),
          unique: mv('hLUnique', 'unique', 'Lâmina de plasma', 'sigLamina', CMD.unique, { ms: [90, 60, 120], cd: 5, hits: [hit(4, 2.1, ['knock'], { reach: 70, pierce: Infinity })], ai: ai(['linha', 'perto'], 2, [0, 70]) }),
        },
      },
      { id: 'facao_lunar', nome: 'Taco Lunar', desc: 'Taco laqueado de carmim com a lua pintada: o kit do taco com elemento Lunar.', elem: 'lunar', nivel: 3, planta: { mapa: 'marco_zero', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'hCharge', a: 'Rebatida: +30% de distância', b: 'Rebatida: atordoa em volta ao bater no chão' },
    { nv: 3, alvo: 'hLaunch', a: 'Lança mais alto (+30%)', b: 'Lançador que já puxa o pulo junto' },
    { nv: 5, alvo: 'hSpRebatida', a: 'Rebate os 2 da frente', b: 'Voa 40% mais longe e o boliche dói o dobro' },
    { nv: 6, alvo: 'hSprint', a: 'Atravessa com dano dobrado no 1º', b: 'Termina em lançador' },
    { nv: 7, alvo: 'hUnique', a: '4 cutucadas', b: 'A última cutucada lança' },
    { nv: 9, alvo: 'hDodge', a: 'Rolamento de 80', b: 'Atravessar deixa tonto' },
  ],
  unlock: { inicial: true },
  desafios: [
    { id: 'heroi_3armas', nome: 'Vencer o Marco Zero com as 3 armas', stat: 'mzVitoriaModelos', meta: 3, tier: 0 },
    { id: 'heroi_rebatidas', nome: '25 Rebatidas de nível 2', stat: 'cargaNv2', meta: 25, tier: 0 },
    { id: 'heroi_strike', nome: 'Rebatida Lunar derrubando 5 zumbis', stat: 'rebatidaMax', meta: 5, tier: 0 },
    { id: 'heroi_longe', nome: '30 mandados longe numa expedição', stat: 'longeExp', meta: 30, tier: 1 },
    { id: 'heroi_juggle', nome: 'Juggle de 12 golpes', stat: 'juggleMax', meta: 12, tier: 1 },
    { id: 'heroi_combo60', nome: 'Combo x60', stat: 'comboMax', meta: 60, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'heroi_padrao', nome: 'Sobrevivente', paleta: 'visual escolhido na criação', unlock: { tipo: 'inicial' } },
  ],
  // Todas exclusivas do rig 'heroi' (art-src/shared/heroi.js, bloco HK): mesmos nomes/quadros do kit compartilhado,
  // poses próprias do Herói (byArm: atkH/V/S/Fin e os especiais mudam com bastão/pistola/laser sem quadro extra no orçamento).
  anims: {
    atkH: N(R.atkH.q), atkV: N(R.atkV.q), atkS: N(R.atkS.q), atkFin: N(R.atkFin.q), chargeHold: N(R.chargeHold.q), dash: N(R.dash.q), airAtk: N(R.airAtk.q), dive: N(R.dive.q),
    launcher: N(R.launcher.q), grab: N(R.grab.q), throw: N(R.throw.q), roll: N(R.roll.q),
    sigRebatida: N(9), sigEstocadas: N(9), sigChuteTiro: N(9), sigLamina: N(8),
    shoot: N(6), shoot2: N(8), charge: N(6), burst: N(8),
    throwBack: N(6), spRebatida: N(10), spGiro: N(10), spPlacar: N(15),
  },
  budget: 150,
};
