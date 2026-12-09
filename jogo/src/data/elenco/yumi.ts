// YUMI KAGE (nova): ninja de velocidade e teleporte. Rig: recruta_base + cfg nova (art-src/hub/ninja.js), kit em art-src/kits/yumi.js.
// Nipo-brasileira, entregadora de moto de dia, ninja de noite nos telhados de Santa Teresa. RECRUTAS-NOVOS.md (ficha Yumi Kage).
// Golpes que flertam com golpes famosos (nome e visual nossos): Mão de Trovão, Clones de Sombra, Esfera Espiral Gigante.
import type { CharDef, ProjDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

/** Shuriken gigante: vai, para no meio do caminho e volta pra mão dela cortando tudo nas duas passadas. */
const shuriken: ProjDef = { kind: 'bumerangue', vx: 230, life: 1.2, r: 12, m: 1.2, fx: ['push'], pierce: Infinity, sprite: 'shurikenGigante' };
const kunais: ProjDef = { kind: 'reto', vx: 200, vz: -140, life: 0.6, r: 5, m: 0.5, fx: ['push'], n: 3, sprite: 'kunai' };

export const YUMI: CharDef = {
  id: 'yumi', nome: 'Yumi Kage', oficio: 'ninja', genero: 'f', rig: 'ninja', arquetipo: 'Velocidade e teleporte',
  resumo: 'Ninja muito rápida: kunai, troca de lugar, pulo duplo e clones de sombra.',
  stars: { vida: 2, forca: 3, vel: 5, alc: 3, focus: 4 },
  kit: {
    basic: cadeia([
      mv('yB1', 'basic', 'Corte de kunai', 'yCorte1', CMD.basic, { ms: [40, 30, 90], hits: [hit(1, 0.6, ['push'], { reach: 38 })], ai: ai(['perto'], 2, [0, 38]) }),
      mv('yB2', 'basic', 'Corte de volta', 'yCorte2', CMD.basic, { ms: [40, 30, 90], hits: [hit(1, 0.6, ['push'], { reach: 38 })], ai: ai(['perto'], 2, [0, 38]) }),
      mv('yB3', 'basic', 'Estocada', 'yEstocada', CMD.basic, { ms: [50, 40, 80], hits: [hit(2, 0.7, ['push'], { reach: 44 })], ai: ai(['perto'], 2, [0, 44]) }),
      mv('yB4', 'basic', 'Chute giratório', 'yChuteGiro', CMD.basic, { desc: 'Calcanhar alto que derruba.', ms: [100, 40, 180], hits: [hit(3, 1.3, ['knock'], { reach: 46, elem: true })], ai: ai(['perto'], 2, [0, 46]) }),
    ]),
    charge: mv('yCharge', 'charge', 'Shuriken gigante', 'yShurRel', CMD.charge, {
      desc: 'Gira a shuriken gigante e solta: ela vai, volta e corta tudo nas duas passadas.', ms: [50, 0, 190], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'yShurHold' },
      spawn: [{ f: 2, proj: shuriken }], ai: ai(['longe', 'linha'], 3, [50, 200]),
      variants: { n0a: { desc: 'Solta 2 shurikens.' }, n0b: { desc: 'A shuriken vai e volta 2 vezes.' } },
    }),
    sprint: mv('ySprint', 'sprint', 'Corte relâmpago', 'yDisparada', CMD.sprint, {
      desc: 'Corre de braços pra trás e corta passando pelo zumbi.', ms: [50, 110, 100], hits: [hit(2, 1, ['knock'], { reach: 44 })], ai: ai(['linha', 'longe'], 2, [30, 140]),
      variants: {
        n3a: { desc: 'Corta todos na linha.', hits: [hit(2, 1, ['knock'], { reach: 44, pierce: Infinity })] },
        n3b: { desc: 'O corte atordoa.', hits: [hit(2, 1, ['stun'], { reach: 44, stun: 1.2 })] },
      },
    }),
    unique: mv('yUnique', 'unique', 'Troca de lugar', 'yTroca', CMD.unique, {
      desc: 'Some num "puf": um tronco fica no lugar dela e ela aparece atrás do zumbi, cortando.', ms: [60, 140, 200], cd: 4,
      self: { moveTo: 'behindTarget', ifr: [0, 260] }, hook: 'yumiTroca', hits: [hit(3, 1.2, ['push'], { reach: 40 })], ai: ai(['cercado', 'perto'], 2, [0, 90]),
      variants: { n1a: { desc: '2 trocas antes da recarga.', charges: 2 }, n1b: { desc: 'O tronco explode quando ela some.' } },
    }),
    air: cadeia([
      mv('yA1', 'air', 'Corte aéreo', 'yAirCorte', CMD.air, { ms: [50, 30, 140], hits: [hit(2, 0.8, ['push'], { reach: 44 })], ai: ai(['noAr', 'perto'], 2, [0, 44]) }),
      mv('yA2', 'air', 'Chuva de kunai', 'yAirKunai', CMD.air, { desc: '3 kunais em diagonal pra baixo.', ms: [60, 40, 160], spawn: [{ f: 2, proj: kunais }], ai: ai(['noAr', 'longe'], 2, [0, 120]) }),
    ]),
    dive: mv('yDive', 'dive', 'Queda da lua', 'yMergulho', CMD.dive, { ms: [60, 0, 220], hits: [hit(3, 1.3, ['knock'], { around: 40, elem: true })], ai: ai(['cercado'], 1, [0, 40]) }),
    launch: mv('yLaunch', 'launch', 'Chute da lua crescente', 'yLua', CMD.launch, { ms: [80, 40, 280], hits: [hit(2, 1, ['launch'], { reach: 44 })], ai: ai(['perto', 'juggleLider'], 2, [0, 44]) }),
    doubleJump: mv('yPulo', 'doubleJump', 'Pulo duplo', 'yPuloDuplo', CMD.doubleJump, { desc: 'Mortal no ar: pula de novo e recarrega 1 golpe aéreo.', ms: [50, 50, 140], charges: 1, ai: ai(['noAr'], 1, [0, 80]) }),
    grab: {
      take: mv('yGrab', 'grabTake', 'Pega pela gola', 'yAgarra', CMD.grabTake, { ms: [60, 0, 100], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('yPummel', 'grabPummel', 'Cabo da kunai', 'yAgarra', CMD.pummel, { hits: [hit(4, 0.4, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('yThrowF', 'throw', 'Queda da sombra', 'yArremesso', CMD.throwF, { desc: 'Salta por cima e joga o zumbi pra frente.', hits: [hit(3, 0.8, ['knock'])], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('yThrowB', 'throw', 'Joga pra trás', 'yJogaTras', CMD.throwB, { hits: [hit(4, 0.8, ['knock'], { both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('yDodge', 'dodge', 'Vulto', 'yEsquiva', CMD.dodge, {
      desc: 'Vira um borrão e passa 60 à frente.', self: { ifr: [0, 240], dx: 60 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: { n2a: { desc: 'Passa 90 à frente.', self: { ifr: [0, 260], dx: 90 } }, n2b: { desc: 'Toda esquiva perto de zumbi deixa um clone.' } },
    }),
    specials: [
      mv('ySpTrovao', 'spU', 'Mão de Trovão', 'yTrovao', CMD.spU, {
        desc: 'A mão estala em raios azuis: ela atravessa a linha e atordoa quem passar.', ms: [200, 160, 240], focus: SP_FOCUS.spU,
        self: { dx: 120 }, hook: 'yumiTrovao', hits: [hit(5, 0.8, ['stun'], { around: 34, stun: 1.2 })], ai: ai(['linha', 'perto'], 2, [0, 120]),
      }),
      mv('ySpClones', 'spI', 'Clones de Sombra', 'yClones', CMD.spI, {
        desc: '3 clones escuros aparecem e batem junto por 4 s.', ms: [350, 110, 250], focus: SP_FOCUS.spI, hook: 'yumiClones', ai: ai(['cercado', 'perto'], 2, [0, 120]),
        variants: { n4a: { desc: 'Os clones duram 6 s.' }, n4b: { desc: '4 clones.' } },
      }),
      mv('ySpEsfera', 'spO', 'Esfera Espiral Gigante', 'yEsfera', CMD.spO, {
        desc: 'Junta uma esfera girando na mão e estoura numa área grande.', ms: [700, 180, 300], focus: SP_FOCUS.spO, hook: 'yumiEsfera',
        hits: [hit(7, 3, ['knock'], { around: 100, heavy: true, elem: true })], ai: ai(['cercado', 'chefe'], 3, [0, 100]),
        variants: {
          n5a: { desc: 'Estouro 40% maior.', hits: [hit(7, 3, ['knock'], { around: 140, heavy: true, elem: true })] },
          n5b: { desc: 'A esfera puxa os zumbis antes de estourar.' },
        },
      }),
    ],
    assist: mv('yAssist', 'assist', 'Assist: corte relâmpago', 'yDisparada', CMD.assist, { hits: [hit(2, 1, ['knock'], { reach: 44 })], ai: ai(['juggleLider'], 0, [0, 140]) }),
    passive: { nome: 'Sombra', desc: 'Esquiva perfeita (na hora do golpe do zumbi) deixa um clone que dá um golpe.' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Kunai de treino', incomum: 'Kunai afiada', raro: 'Kunai de aço negro', lunar: 'Kunai da Lua' },
    modelos: [
      { id: 'kunai', nome: 'Kunai', desc: 'Kunai de aço com fita roxa: o kit padrão da Yumi.', nivel: 0, planta: null },
      {
        id: 'kunai_dupla', nome: 'Kunai dupla', desc: 'Uma kunai em cada mão: o chute giratório vem com um corte extra.', nivel: 1, planta: { mapa: 'lapa' },
        patch: { yB4: { hits: [hit(3, 1.3, ['knock'], { reach: 46, elem: true }), hit(4, 0.6, ['push'], { reach: 40 })] } },
      },
      {
        id: 'kusarigama', nome: 'Kusarigama Faísca', desc: 'Foice com corrente elétrica: o Basic alcança mais longe e dá choque (Faísca).', elem: 'faisca', nivel: 2, planta: { mapa: 'lapa' },
        patch: {
          yB1: { hits: [hit(1, 0.6, ['push'], { reach: 54, elem: true })] },
          yB2: { hits: [hit(1, 0.6, ['push'], { reach: 54, elem: true })] },
          yB3: { hits: [hit(2, 0.7, ['push'], { reach: 60, elem: true })] },
        },
      },
      { id: 'kunai_lunar', nome: 'Kunai Lunar', desc: 'Kunai carmim da Lua: elemento Lunar e a Mão de Trovão atordoa 1 s a mais.', elem: 'lunar', nivel: 3, planta: { mapa: 'lapa', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'yCharge', a: '2 shurikens', b: 'Shuriken volta 2 vezes' },
    { nv: 3, alvo: 'yUnique', a: '2 trocas antes da recarga', b: 'O tronco explode' },
    { nv: 5, alvo: 'yDodge', a: 'Vulto de 90', b: 'Toda esquiva deixa clone' },
    { nv: 6, alvo: 'ySprint', a: 'Corta todos na linha', b: 'O corte atordoa' },
    { nv: 7, alvo: 'ySpClones', a: 'Clones duram 6 s', b: '4 clones' },
    { nv: 9, alvo: 'ySpEsfera', a: 'Estouro 40% maior', b: 'A esfera puxa antes' },
  ],
  unlock: {
    mapa: 'lapa', ordem: 2, onde: 'chefe',
    fala: 'Tô nos telhados desde que a Lua ficou vermelha. Derruba esse chefe que eu entro no time!',
    dica: 'Escondida nos telhados de Santa Teresa: vença o chefe da Lapa de novo.',
  },
  desafios: [
    { id: 'yumi_trocas', nome: '30 trocas de lugar', stat: 'trocas', meta: 30, tier: 0 },
    { id: 'yumi_clones', nome: '40 acertos de clone', stat: 'cloneHit', meta: 40, tier: 0 },
    { id: 'yumi_shuriken', nome: '20 acertos na volta da shuriken', stat: 'shurikenVolta', meta: 20, tier: 0 },
    { id: 'yumi_trovao', nome: 'Atordoar 3 zumbis com uma Mão de Trovão', stat: 'trovaoMax', meta: 3, tier: 1 },
    { id: 'yumi_esfera', nome: 'Esfera Espiral com 6 zumbis', stat: 'esferaMax', meta: 6, tier: 1 },
    { id: 'yumi_chefe', nome: 'Vencer um chefe sem tomar dano', stat: 'chefeSemDano', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'yumi_padrao', nome: 'Sombra Roxa', paleta: 'roupa preta justa, cachecol e faixa roxos, bandana de metal com lua', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    yCorte1: N(4), yCorte2: N(4), yEstocada: N(4), yChuteGiro: N(6), yShurHold: N(3), yShurRel: N(5), yDisparada: N(5), yTroca: N(6),
    yAirCorte: N(5), yAirKunai: N(5), yMergulho: N(6), yLua: N(6), yPuloDuplo: N(4), yAgarra: N(6), yArremesso: N(6), yJogaTras: N(6),
    yEsquiva: N(4), yTrovao: N(8), yClones: N(6), yEsfera: N(10),
  },
  budget: 150,
};
