// SEU DAMIÃO, vigia (defensor / contra-ataque). RESTRIÇÃO DURA: zero quadro novo no rig do Vigia (869/900 poses).
// Todo golpe usa anims que já existem em art-src/shared/vigia.js (VIGIA_ANIMS_EXISTENTES). DESIGN-ELENCO.md 2.6.
// Quadros de acerto conferidos com os hitsx/release do vigia.js (atkFin 3, air 2, throw solta no 5, special apita do 2 ao 4,
// chargeRel 2). O contra-ataque usa `chargeRel` (golpe único e seco, sai na hora) em vez do `comboB` de 3 pancadas.
// Visual próprio sem quadro novo: FX do fx.js por cima, soltos pelo motor nos hooks —
//   guardaContra → `damiao_guarda` (postura) e `damiao_contra` (no acerto do contra) · dSpApito/tresApitos → `damiao_apito`
//   (tresApitos: 3×) · coneLuz → `damiao_lanterna` (âncora na mão, cone pra frente).
import type { AnimDef, CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { VIGIA_ANIMS_EXISTENTES } from './shared';

const ex = (id: string): AnimDef => ({ q: VIGIA_ANIMS_EXISTENTES[id], o: 'R' });

export const DAMIAO: CharDef = {
  id: 'damiao', nome: 'Seu Damião', oficio: 'vigia', genero: 'm', rig: 'vigia', arquetipo: 'Defensor / contra-ataque',
  resumo: 'Lê o ataque e devolve: a Guarda anula o golpe e contra-ataca na hora.',
  stars: { vida: 4, forca: 3, vel: 2, alc: 3, focus: 3 },
  kit: {
    basic: cadeia([
      mv('dB1', 'basic', 'Cassetete lateral', 'atkH', CMD.basic, { ms: [90, 40, 120], hits: [hit(3, 1, ['push'], { reach: 50, elem: true })], ai: ai(['perto'], 3, [0, 50]) }),
      mv('dB2', 'basic', 'Pancada por cima', 'atkV', CMD.basic, { ms: [90, 40, 120], hits: [hit(4, 1, ['push'], { reach: 50, elem: true })], ai: ai(['perto'], 2, [0, 50]) }),
      mv('dB3', 'basic', 'Estocada', 'atkS', CMD.basic, { ms: [90, 40, 120], hits: [hit(3, 1.1, ['push'], { reach: 52, elem: true })], ai: ai(['perto'], 2, [0, 52]) }),
      mv('dB4', 'basic', 'Gancho de cassetete', 'atkFin', CMD.basic, { desc: 'O 4º manda longe.', ms: [100, 50, 170], hits: [hit(3, 1.8, ['farFin'], { reach: 52, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 52]) }),
    ]),
    charge: mv('dCharge', 'charge', 'Cassetetada no joelho', 'sigJoelho', CMD.charge, {
      desc: 'Derruba e atordoa 1 s quem levanta.', ms: [100, 40, 180], hold: { min: 0.35, loopAnim: 'chargeHold' },
      hits: [hit(4, 2.2, ['knock', 'stun'], { reach: 62, stun: 1 })], ai: ai(['perto'], 2, [0, 62]),
      variants: { n3a: { desc: 'Atordoa 1,6 s.', hits: [hit(4, 2.2, ['knock', 'stun'], { reach: 62, stun: 1.6 })] }, n3b: { desc: 'Pega 2 alvos.', hits: [hit(4, 2.2, ['knock', 'stun'], { reach: 62, stun: 1, pierce: 2 })] } },
    }),
    sprint: mv('dSprint', 'sprint', 'Ombrada de plantão', 'sigOmbro', CMD.sprint, {
      desc: 'Com armadura.', ms: [60, 70, 110], self: { armor: [0, 200] }, hits: [hit(3, 1.4, ['knock'], { reach: 40 })], ai: ai(['linha', 'longe'], 1, [30, 100]),
      variants: { n2a: { desc: 'Atravessa 2×.', hits: [hit(3, 1.4, ['knock'], { reach: 40, pierce: 2 })] }, n2b: { desc: 'Termina em lançador.', hits: [hit(3, 1.4, ['launch'], { reach: 40 })] } },
    }),
    unique: mv('dUnique', 'unique', 'Guarda', 'guard', CMD.unique, {
      desc: 'Postura de 500 ms: se apanhar, anula o dano e contra-ataca ("PARADO!"). Errar = 300 ms vulnerável.', ms: [0, 500, 300], cd: 3,
      self: { block: 1 }, hook: 'guardaContra', ai: ai(['perto', 'chefe'], 2, [0, 40]),
      variants: { n0a: { desc: 'Contra-ataque manda longe.' }, n0b: { desc: 'Contra-ataque atordoa em volta.' } },
    }),
    air: [mv('dA1', 'air', 'Golpe no ar', 'air', CMD.air, { hits: [hit(2, 1, ['juggle'], { reach: 50, air: true })], ai: ai(['noAr'], 2, [0, 50]) })],
    dive: mv('dDive', 'dive', 'Mergulho', 'dive', CMD.dive, { hits: [hit(5, 1.6, ['spike'], { around: 46 })], ai: ai(['noAr', 'cercado'], 1, [0, 46]) }),
    launch: mv('dLaunch', 'launch', 'Lançador', 'launcher', CMD.launch, { hits: [hit(2, 1.1, ['launch'], { reach: 46 })], ai: ai(['perto', 'juggleLider'], 2, [0, 46]) }),
    grab: {
      take: mv('dGrab', 'grabTake', 'Agarrão', 'grab', CMD.grabTake, { ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('dPummel', 'grabPummel', 'Joelhadas', 'grab', CMD.pummel, { hits: [hit(3, 0.6, []), hit(5, 0.6, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: { f: mv('dThrowF', 'throw', 'Arremesso', 'throw', CMD.throwF, { hits: [hit(5, 1.1, ['knock'], { pierce: Infinity })], ai: ai(['tonto'], 1, [0, 30]) }) },
    },
    dodge: mv('dDodge', 'dodge', 'Rolamento', 'roll', CMD.dodge, { self: { ifr: [0, 220], dx: 58 }, ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('dSpApito', 'spU', 'Apito', 'special', CMD.spU, {
        desc: 'Atordoa tudo em volta 1,8 s.', focus: SP_FOCUS.spU, hits: [hit(2, 0.5, ['stun'], { around: 90, stun: 1.8 })], ai: ai(['cercado'], 3, [0, 90]),
        variants: { n1a: { desc: 'Raio +30%.', hits: [hit(2, 0.5, ['stun'], { around: 117, stun: 1.8 })] }, n1b: { desc: 'Tontura +0,8 s.', hits: [hit(2, 0.5, ['stun'], { around: 90, stun: 2.6 })] } },
      }),
      mv('dSpLanterna', 'spI', 'Lanterna', 'special', CMD.spI, {
        desc: 'Ofusca a faixa: os atingidos erram o próximo ataque e levam dano dobrado.', focus: SP_FOCUS.spI, hook: 'coneLuz',
        hits: [hit(2, 0.3, ['miss'], { reach: 200, pierce: Infinity, dur: 4 })], ai: ai(['linha', 'chefe'], 2, [0, 200]),
        variants: { n4a: { desc: 'Pega 2 faixas.' }, n4b: { desc: 'Erram 2 ataques.' } },
      }),
      mv('dSpRecolher', 'spO', 'Toque de recolher', 'special', CMD.spO, {
        desc: '3 apitos: a tela inteira fica 50% mais lenta por 5 s.', focus: SP_FOCUS.spO, hook: 'tresApitos',
        hits: [hit(2, 0, ['slow'], { around: 400, dur: 5 })], ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: 'Dura 7 s.', hits: [hit(2, 0, ['slow'], { around: 400, dur: 7 })] }, n5b: { desc: '70% mais lentos.' } },
      }),
    ],
    assist: mv('dAssist', 'assist', 'Assist: ombrada', 'sigOmbro', CMD.assist, { hits: [hit(3, 1.4, ['knock'], { reach: 40 })], ai: ai(['juggleLider'], 0, [0, 40]) }),
    extras: [
      mv('dContra', 'extra', 'Contra-ataque "PARADO!"', 'chargeRel', ['(guarda acertada)'], { desc: 'Sai sozinho quando a Guarda pega um golpe.', hits: [hit(2, 1.9, ['farFin'], { reach: 54, heavy: true })], ai: ai(['perto'], 0, [0, 54]) }),
    ],
    passive: { nome: 'Couro grosso', desc: '−15% de dano recebido; contra-ataque perfeito dá 15 de Focus.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Cassetete de borracha', incomum: 'Cassetete de ronda', raro: 'Tonfa de alumínio', lunar: 'Cassetete da Lua' },
    modelos: [
      { id: 'cassetete', nome: 'Cassetete', desc: 'Cassetete de vigia: o kit padrão do Seu Damião.', nivel: 0, planta: null },
      { id: 'choque', nome: 'Cassetete de choque', desc: 'Cassetete de choque: os golpes dão Faísca.', elem: 'faisca', nivel: 1, planta: { mapa: 'olinda' } },
      { id: 'lanterna', nome: 'Lanterna tática', desc: 'Lanterna tática de metal: a guarda dura 700 ms.', nivel: 2, planta: { mapa: 'olinda' }, patch: { dUnique: { ms: [0, 700, 300] } } },
      { id: 'cassetete_lunar', nome: 'Cassetete Lunar', desc: 'Cassetete carmim da Lua: o contra-ataque cura 5%.', elem: 'lunar', nivel: 3, planta: { mapa: 'olinda', lunar: true }, patch: { dContra: { self: { heal: 0.05 } } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'dUnique', a: 'Contra-ataque manda longe', b: 'Contra-ataque atordoa em volta' },
    { nv: 3, alvo: 'dSpApito', a: 'Raio +30%', b: 'Tontura +0,8 s' },
    { nv: 5, alvo: 'dSprint', a: 'Atravessa 2×', b: 'Termina em lançador' },
    { nv: 6, alvo: 'dCharge', a: 'Atordoa 1,6 s', b: 'Pega 2 alvos' },
    { nv: 7, alvo: 'dSpLanterna', a: 'Pega 2 faixas', b: 'Erram 2 ataques' },
    { nv: 9, alvo: 'dSpRecolher', a: 'Dura 7 s', b: '70% mais lentos' },
  ],
  unlock: { mapa: 'olinda', ordem: 1, onde: 'meio', fala: 'Trinta anos de ronda nessa ladeira e nunca vi coisa assim. Derruba o grandão lá em cima que eu fecho a retaguarda.', dica: 'Fazendo ronda no meio de Olinda: vença o chefe.' },
  desafios: [
    { id: 'damiao_contras', nome: '15 contra-ataques', stat: 'contraAtaques', meta: 15, tier: 0 },
    { id: 'damiao_apito', nome: 'Apito atordoando 5 zumbis', stat: 'stunMax', meta: 5, tier: 0 },
    { id: 'damiao_joelho', nome: '30 cassetetadas no joelho', stat: 'cargaHit', meta: 30, tier: 0 },
    { id: 'damiao_contra_chefe', nome: '5 contra-ataques num chefe', stat: 'contraChefe', meta: 5, tier: 1 },
    { id: 'damiao_lanterna', nome: '20 ataques errados por ofuscamento', stat: 'missCausados', meta: 20, tier: 1 },
    { id: 'damiao_intocavel', nome: 'Arena sem levar dano', stat: 'arenaSemDano', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'damiao_padrao', nome: 'Ronda', paleta: 'farda azul-marinho, quepe', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    atkH: ex('atkH'), atkV: ex('atkV'), atkS: ex('atkS'), atkFin: ex('atkFin'), sigJoelho: ex('sigJoelho'), chargeHold: ex('chargeHold'),
    sigOmbro: ex('sigOmbro'), chargeRel: ex('chargeRel'), air: ex('air'), dive: ex('dive'), launcher: ex('launcher'),
    grab: ex('grab'), throw: ex('throw'), roll: ex('roll'), special: ex('special'),
  },
  budget: 150,
};
