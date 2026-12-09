// CIDA GANCHO, catadora (agarradora / arremessos): o kit de agarrão mais rico do jogo. DESIGN-ELENCO.md 2.9.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const CIDA: CharDef = {
  id: 'cida', nome: 'Cida Gancho', oficio: 'catadora', genero: 'f', rig: 'cata', arquetipo: 'Agarradora / arremessos',
  resumo: 'Puxa de longe, agarra e arremessa de 4 jeitos (até ensacar o zumbi).',
  stars: { vida: 3, forca: 3, vel: 4, alc: 4, focus: 3 },
  kit: {
    basic: cadeia([
      mv('cB1', 'basic', 'Cutucada', 'cJab1', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.6, ['push'], { reach: 56 })], ai: ai(['perto'], 3, [0, 56]) }),
      mv('cB2', 'basic', 'Cutucada alta', 'cJab2', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.6, ['push'], { reach: 56 })], ai: ai(['perto'], 2, [0, 56]) }),
      mv('cB3', 'basic', 'Cutucada girada', 'cJab3', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.6, ['push'], { reach: 56 })], ai: ai(['perto'], 2, [0, 56]) }),
      mv('cB4', 'basic', 'Gancho para trás', 'ganchoTras', CMD.basic, { desc: 'Puxa e joga para trás dela (no parceiro).', ms: [90, 50, 170], hits: [hit(3, 1.3, ['pull', 'behind'], { reach: 56, elem: true })], ai: ai(['perto'], 2, [0, 56]) }),
    ]),
    charge: mv('cCharge', 'charge', 'Fisgada', 'fisgada', CMD.charge, {
      desc: 'Puxa de longe e entra direto no agarrão.', ms: [80, 50, 150], hold: { min: 0.35, loopAnim: 'cFisgaHold' },
      hits: [hit(3, 0.8, ['pull', 'grabInto'], { reach: 100 })], ai: ai(['longe'], 3, [40, 100]),
      variants: { n3a: { desc: 'Alcance 130.', hits: [hit(3, 0.8, ['pull', 'grabInto'], { reach: 130 })] }, n3b: { desc: 'Chega atordoado.', hits: [hit(3, 0.8, ['pull', 'grabInto', 'stun'], { reach: 100, stun: 1 })] } },
    }),
    sprint: mv('cSprint', 'sprint', 'Carrinho de supermercado', 'carrinho', CMD.sprint, {
      desc: 'Até 2 zumbis caem dentro; no fim o carrinho vira projétil (boliche).', ms: [60, 500, 120], hook: 'carrinho',
      hits: [hit(2, 0.6, ['trap'], { reach: 30, tick: 0.2 }), hit(5, 1.8, ['knock'], { reach: 30, pierce: Infinity })], ai: ai(['linha'], 2, [20, 120]),
      variants: { n0a: { desc: 'Cabem 4 zumbis.' }, n0b: { desc: 'O carrinho explode no fim.' } },
    }),
    unique: mv('cUnique', 'unique', 'Laço de arame', 'laco', CMD.unique, {
      desc: 'Prende 1 zumbi longe, puxa e já agarra.', ms: [90, 0, 120], cd: 5, hits: [hit(4, 0.4, ['pull', 'grabInto'], { reach: 120 })], ai: ai(['longe'], 2, [50, 120]),
      variants: { n2a: { desc: 'Alcance 160.', hits: [hit(4, 0.4, ['pull', 'grabInto'], { reach: 160 })] }, n2b: { desc: 'Puxa e arremessa direto.', hits: [hit(4, 0.8, ['pull', 'knock'], { reach: 120 })] } },
    }),
    air: [mv('cA1', 'air', 'Suplex aéreo', 'suplexAr', CMD.air, { desc: 'Agarra no ar e crava.', ms: [60, 0, 120], hits: [hit(4, 1.5, ['spike'], { reach: 40, air: true })], ai: ai(['noAr'], 2, [0, 40]) })],
    dive: mv('cDive', 'dive', 'Gancho cravado', 'cMergulho', CMD.dive, { ms: [90, 60, 160], hits: [hit(4, 1.4, ['knock'], { around: 40 })], ai: ai(['cercado'], 1, [0, 40]) }),
    launch: mv('cLaunch', 'launch', 'Gancho para cima', 'cLanca', CMD.launch, { ms: [80, 40, 130], hits: [hit(2, 1.1, ['launch'], { reach: 50 })], ai: ai(['perto', 'juggleLider'], 2, [0, 50]) }),
    grab: {
      take: mv('cGrab', 'grabTake', 'Agarrão', 'grabCida', CMD.grabTake, { desc: 'Andar no tonto ou J com direção nele.', ms: [60, 0, 100], ai: ai(['tonto'], 3, [0, 30]) }),
      pummel: mv('cPummel', 'grabPummel', '3 cutucadas', 'grabCida', CMD.pummel, { hits: [hit(1, 0.5, []), hit(3, 0.5, []), hit(5, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('cThrowF', 'throw', 'Boliche', 'cBoliche', CMD.throwF, { hits: [hit(4, 1.2, ['knock'], { pierce: Infinity, elem: true })], ai: ai(['tonto', 'linha'], 2, [0, 30]) }),
        b: mv('cThrowB', 'throw', 'Suplex por cima', 'suplex', CMD.throwB, { hits: [hit(5, 1.4, ['behind', 'knock'], { elem: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
        u: mv('cThrowU', 'throw', 'Joga para o alto', 'jogaCima', CMD.throwU, { hits: [hit(3, 0.8, ['launchHi'])], ai: ai(['tonto', 'juggleLider'], 1, [0, 30]) }),
        d: mv('cThrowD', 'throw', 'Ensacar', 'ensaca', CMD.throwD, {
          desc: 'Preso num saco por 3 s; qualquer golpe do squad chuta o saco como projétil.', hits: [hit(5, 0.5, ['bag'], { dur: 3 })], hook: 'saco', ai: ai(['tonto'], 1, [0, 30]),
          variants: { n1a: { desc: 'Saco dura 5 s.', hits: [hit(5, 0.5, ['bag'], { dur: 5 })] }, n1b: { desc: 'O saco chutado explode.' } },
        }),
      },
    },
    dodge: mv('cDodge', 'dodge', 'Rolamento de coleta', 'cRolaColeta', CMD.dodge, { desc: 'Passou por cima de latinha/item, pega; o próximo J arremessa.', self: { ifr: [0, 220], dx: 58 }, hook: 'coleta', ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('cSpLatas', 'spU', 'Chuva de latinhas', 'spLatas', CMD.spU, { ms: [100, 400, 120], focus: SP_FOCUS.spU, spawn: [{ f: 3, proj: { kind: 'reto', vx: 260, life: 0.6, r: 5, m: 0.5, fx: ['push'], n: 8, sprite: 'latinha' } }], ai: ai(['linha', 'longe'], 2, [0, 200]) }),
      mv('cSpRede', 'spI', 'Rede de pesca', 'spRede', CMD.spI, {
        desc: 'Prende até 4 zumbis por 3 s; todos ficam agarráveis.', ms: [120, 0, 120], focus: SP_FOCUS.spI, hook: 'rede', hits: [hit(3, 0, ['trap'], { reach: 80, pierce: 4, dur: 3 })], ai: ai(['cercado', 'linha'], 2, [0, 80]),
        variants: { n4a: { desc: 'Prende 6.', hits: [hit(3, 0, ['trap'], { reach: 80, pierce: 6, dur: 3 })] }, n4b: { desc: 'Dura 5 s.', hits: [hit(3, 0, ['trap'], { reach: 80, pierce: 4, dur: 5 })] } },
      }),
      mv('cSpMontanha', 'spO', 'Montanha de reciclagem', 'spMontanha', CMD.spO, {
        desc: 'Puxa todos da tela para o centro, bate um no outro e explode o lixo.', ms: [300, 1200, 200], focus: SP_FOCUS.spO,
        hits: [hit(4, 1.5, ['pull'], { around: 400 }), hit(8, 2.5, ['knock'], { around: 60 })], ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: 'Puxa 2× mais rápido.' }, n5b: { desc: 'Explosão maior.', hits: [hit(4, 1.5, ['pull'], { around: 400 }), hit(8, 2.5, ['knock'], { around: 90 })] } },
      }),
    ],
    assist: mv('cAssist', 'assist', 'Assist: fisgada', 'fisgada', CMD.assist, { desc: 'Puxa o alvo do líder para ele.', hits: [hit(3, 0.6, ['pull'], { reach: 100 })], ai: ai(['juggleLider'], 0, [0, 100]) }),
    extras: [mv('cLata', 'extra', 'Arremesso de lata', 'arremessoLata', ['L', 'J'], { desc: 'Depois de coletar no rolamento.', spawn: [{ f: 2, proj: { kind: 'reto', vx: 280, life: 0.6, r: 5, m: 0.8, fx: ['push'], sprite: 'latinha' } }], ai: ai(['longe'], 1, [0, 200]) })],
    passive: { nome: 'Olho de catadora', desc: 'Agarra zumbi com < 50% da vida mesmo sem estar tonto; +15% fichas.' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Vergalhão torto', incomum: 'Vergalhão com gancho', raro: 'Gancho de aço', lunar: 'Gancho da Lua' },
    modelos: [
      { id: 'vergalhao', nome: 'Vergalhão', desc: 'Vergalhão de ferro com ponta curva: o kit padrão da Cida.', nivel: 0, planta: null },
      { id: 'acougue', nome: 'Gancho de açougue', desc: 'Gancho de açougue: os golpes fazem sangrar (Brasa).', elem: 'brasa', nivel: 1, planta: { mapa: 'veropeso' } },
      { id: 'arame', nome: 'Arame farpado', desc: 'Vergalhão enrolado em arame farpado: o laço prende 2 zumbis.', nivel: 2, planta: { mapa: 'veropeso' }, patch: { cUnique: { hits: [hit(4, 0.4, ['pull', 'grabInto'], { reach: 120, pierce: 2 })] } } },
      { id: 'gancho_lunar', nome: 'Gancho Lunar', desc: 'Gancho carmim em lua crescente: os arremessos dão Lunar.', elem: 'lunar', nivel: 3, planta: { mapa: 'veropeso', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'cSprint', a: 'Cabem 4 zumbis', b: 'O carrinho explode no fim' },
    { nv: 3, alvo: 'cThrowD', a: 'Saco dura 5 s', b: 'O saco chutado explode' },
    { nv: 5, alvo: 'cUnique', a: 'Laço alcance 160', b: 'Laço puxa e arremessa direto' },
    { nv: 6, alvo: 'cCharge', a: 'Fisgada alcance 130', b: 'Fisgada atordoa' },
    { nv: 7, alvo: 'cSpRede', a: 'Rede prende 6', b: 'Rede dura 5 s' },
    { nv: 9, alvo: 'cSpMontanha', a: 'Puxa 2× mais rápido', b: 'Explosão maior' },
  ],
  passivaEquipe: { catadora: 0.15 },
  unlock: { mapa: 'veropeso', ordem: 1, onde: 'meio', fala: 'Aqui no Ver-o-Peso nada se perde, nem zumbi. Bota o chefe no chão que eu ensaco o resto.', dica: 'Catando no meio do Ver-o-Peso: vença o chefe.' },
  desafios: [
    { id: 'cida_arremesso2', nome: '10 arremessos que acertam 2+', stat: 'arremessoMulti', meta: 10, tier: 0 },
    { id: 'cida_ensacados', nome: 'Ensacar 15 zumbis', stat: 'ensacados', meta: 15, tier: 0 },
    { id: 'cida_fisgadas', nome: '25 fisgadas que viram agarrão', stat: 'fisgadas', meta: 25, tier: 0 },
    { id: 'cida_carrinho', nome: 'Carrinho com 2 zumbis contra a borda', stat: 'carrinhoBorda', meta: 1, tier: 1 },
    { id: 'cida_rede', nome: 'Rede pegando 4 zumbis 5 vezes', stat: 'redeCheia', meta: 5, tier: 1 },
    { id: 'cida_miniboss', nome: 'Arremessar o mini boss do Ver-o-Peso', stat: 'arremessoMiniVP', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'cida_padrao', nome: 'Catadora', paleta: 'boné, colete verde de cooperativa', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    cJab1: N(4), cJab2: N(4), cJab3: N(5), ganchoTras: N(7), cFisgaHold: N(3), fisgada: N(7), carrinho: N(6), laco: N(7), suplexAr: N(7),
    cMergulho: N(6), cLanca: N(6), grabCida: N(6), cBoliche: N(7), suplex: N(8), jogaCima: N(6), ensaca: N(8),
    cRolaColeta: N(5), arremessoLata: N(5), spLatas: N(7), spRede: N(7), spMontanha: N(10),
  },
  budget: 150,
};
