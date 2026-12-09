// TONHO MACHADO, lenhador (berserker giratório): tornado que anda, machado bumerangue, sangue quente. DESIGN-ELENCO.md 2.11.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const TONHO: CharDef = {
  id: 'tonho', nome: 'Tonho Machado', oficio: 'lenhador', genero: 'm', rig: 'lenhador', arquetipo: 'Berserker giratório',
  resumo: 'Atravessa a horda girando e fica mais forte enquanto não apanha.',
  stars: { vida: 4, forca: 4, vel: 3, alc: 4, focus: 2 },
  kit: {
    basic: cadeia([
      mv('tB1', 'basic', 'Machadada larga', 'tMachLarga', CMD.basic, { ms: [120, 50, 120], hits: [hit(3, 1.2, ['push'], { reach: 56, yTol: 20, elem: true })], ai: ai(['perto', 'cercado'], 3, [0, 56]) }),
      mv('tB2', 'basic', 'Machadada por cima', 'tMachCima', CMD.basic, { ms: [120, 50, 120], hits: [hit(3, 1.2, ['push'], { reach: 56, yTol: 20, elem: true })], ai: ai(['perto'], 2, [0, 56]) }),
      mv('tB3', 'basic', 'Machadada rápida', 'machadaRapida', CMD.basic, { desc: 'Lento-lento-RÁPIDO: o 3º derruba.', ms: [60, 40, 170], hits: [hit(2, 1.6, ['knock'], { reach: 56, yTol: 20, elem: true })], ai: ai(['perto'], 2, [0, 56]) }),
    ]),
    charge: mv('tCharge', 'charge', 'Racha-tora', 'tRacha', CMD.charge, {
      desc: 'A rachadura corre a faixa e lança.', ms: [120, 50, 200], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'tCargaHold' },
      hits: [hit(4, 1.6, ['launch'], { reach: 160, pierce: Infinity })], ai: ai(['linha'], 3, [0, 160]),
      variants: { n3a: { desc: 'Rachadura +50%.', hits: [hit(4, 1.6, ['launch'], { reach: 240, pierce: Infinity })] }, n3b: { desc: '2 rachaduras (frente e trás).', hits: [hit(4, 1.6, ['launch'], { reach: 160, pierce: Infinity, both: true })] } },
    }),
    sprint: mv('tSprint', 'sprint', 'Tora rolando', 'toraChute', CMD.sprint, { desc: 'Chuta uma tora pela faixa que derruba quem pegar.', ms: [80, 0, 140], spawn: [{ f: 2, proj: { kind: 'chao', vx: 200, life: 1.4, r: 10, m: 1.3, fx: ['knock'], pierce: Infinity, sprite: 'tora' } }], ai: ai(['linha', 'longe'], 2, [40, 220]) }),
    unique: mv('tUnique', 'unique', 'Machadada giratória', 'tGiro', CMD.uniqueHold, {
      desc: 'Tornado que anda (0,6× da velocidade) por até 2 s.', ms: [90, 2000, 200], cd: 5, hold: { min: 0, maxT: 2, loopAnim: 'tGiro' },
      hits: [hit(3, 0.35, ['push'], { around: 46, tick: 0.12 })], ai: ai(['cercado'], 3, [0, 46]),
      variants: { n0a: { desc: 'Dura 3 s.', hold: { min: 0, maxT: 3, loopAnim: 'tGiro' } }, n0b: { desc: 'Puxa os zumbis para o centro.', hits: [hit(3, 0.35, ['push', 'pull'], { around: 46, tick: 0.12 })] } },
    }),
    air: [mv('tA1', 'air', 'Machado voador', 'airMachado', CMD.air, {
      desc: 'Arremessa na diagonal; volta e acerta de novo.', ms: [70, 0, 120], spawn: [{ f: 2, proj: { kind: 'bumerangue', vx: 200, vz: -60, life: 1.2, r: 8, m: 1, fx: ['push'], pierce: Infinity, sprite: 'machado' } }], ai: ai(['noAr', 'longe'], 2, [0, 140]),
      variants: { n1a: { desc: '2 machados.' }, n1b: { desc: 'Volta 2×.' } },
    })],
    dive: mv('tDive', 'dive', 'Cair de tora', 'tCairTora', CMD.dive, { ms: [100, 60, 200], hits: [hit(4, 1.8, ['spike'], { around: 50 })], ai: ai(['cercado'], 1, [0, 50]) }),
    launch: mv('tLaunch', 'launch', 'Machadada de baixo', 'tMachBaixo', CMD.launch, { ms: [100, 40, 150], hits: [hit(2, 1.2, ['launch'], { reach: 50 })], ai: ai(['perto', 'juggleLider'], 2, [0, 50]) }),
    grab: {
      take: mv('tGrab', 'grabTake', 'Gira-gira', 'giraGira', CMD.grabTake, { desc: 'Pega pela perna e gira: o corpo do zumbi acerta em volta.', ms: [80, 0, 130], ai: ai(['tonto', 'cercado'], 2, [0, 30]) }),
      pummel: mv('tPummel', 'grabPummel', 'Volta', 'giraGira', CMD.pummel, {
        hits: [hit(4, 0.4, ['push'], { around: 44, tick: 0.25 })], ai: ai(['tonto', 'cercado'], 1, [0, 30]),
        variants: { n4a: { desc: '+2 voltas.' }, n4b: { desc: 'Quem é atingido pelo corpo é lançado.', hits: [hit(4, 0.4, ['launch'], { around: 44, tick: 0.25 })] } },
      }),
      throws: { f: mv('tThrowF', 'throw', 'Solta longe', 'tSoltaLonge', CMD.throwF, { hits: [hit(3, 1.4, ['farFin'], { pierce: Infinity })], ai: ai(['tonto'], 1, [0, 30]) }),
        b: mv('tThrowB', 'throw', 'Por cima', 'tPorCima', CMD.throwB, { desc: 'Ergue pela perna e racha no chão atrás.', hits: [hit(4, 1.5, ['knock'], { heavy: true, both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('tDodge', 'dodge', 'Passo de mato', 'tPassoMato', CMD.dodge, { self: { ifr: [0, 200], dx: -50 }, ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('tSpMadeira', 'spU', '"MADEIRA!"', 'spMadeira', CMD.spU, {
        desc: 'Um poste/árvore cai na faixa e derruba tudo.', ms: [200, 200, 200], focus: SP_FOCUS.spU, hits: [hit(5, 3, ['knock'], { reach: 240, pierce: Infinity })], hook: 'tronco', ai: ai(['linha'], 3, [0, 240]),
        variants: { n2a: { desc: '2 troncos.' }, n2b: { desc: 'O tronco fica no chão como obstáculo.' } },
      }),
      mv('tSpFuria', 'spI', 'Fúria do Mato', 'spFuria', CMD.spI, { desc: '6 s: +25% de velocidade de ataque e 3% de roubo de vida.', ms: [100, 6000, 0], focus: SP_FOCUS.spI, hook: 'furia', ai: ai(['cercado', 'chefe'], 2, [0, 60]) }),
      mv('tSpSerra', 'spO', 'Motosserra', 'spSerra', CMD.spO, {
        desc: 'Serra contínua (anda com ela) e finaliza mandando longe.', ms: [200, 3000, 250], focus: SP_FOCUS.spO,
        hits: [hit(4, 0.3, ['push'], { reach: 50, tick: 0.25 }), hit(8, 2.4, ['farFin'], { reach: 50, heavy: true })], ai: ai(['cercado', 'chefe'], 3, [0, 50]),
        variants: { n5a: { desc: 'Dura +1 s.' }, n5b: { desc: 'Puxa quem está perto.' } },
      }),
    ],
    assist: mv('tAssist', 'assist', 'Assist: tora', 'toraChute', CMD.assist, { spawn: [{ f: 2, proj: { kind: 'chao', vx: 200, life: 1.2, r: 10, m: 1.3, fx: ['knock'], pierce: Infinity, sprite: 'tora' } }], ai: ai(['juggleLider'], 0, [0, 220]) }),
    passive: { nome: 'Sangue quente', desc: '+5% de dano a cada 10 de combo (máx. +25%), zera ao apanhar; +10% fichas.' },
  },
  arma: {
    peso: 'pesada',
    nomes: { comum: 'Machado cego', incomum: 'Machado afiado', raro: 'Machado de lenhador', lunar: 'Machado da Lua' },
    modelos: [
      { id: 'machado', nome: 'Machado', desc: 'Machado de lenhador: o kit padrão do Tonho.', nivel: 0, planta: null },
      { id: 'duas_laminas', nome: 'Machado de duas lâminas', desc: 'Machado de duas lâminas: o giro alcança de 46 para 56.', nivel: 1, planta: { mapa: 'amazonia' }, patch: { tUnique: { hits: [hit(3, 0.35, ['push'], { around: 56, tick: 0.12 })] } } },
      { id: 'cabo_longo', nome: 'Machado de cabo longo', desc: 'Machado de cabo longo: o golpe básico alcança +8.', nivel: 2, planta: { mapa: 'amazonia' } },
      { id: 'machado_lunar', nome: 'Machado Lunar', desc: 'Machado carmim da Lua: o Sangue quente vai a +40%.', elem: 'lunar', nivel: 3, planta: { mapa: 'amazonia', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'tUnique', a: 'Giro dura 3 s', b: 'Giro puxa para o centro' },
    { nv: 3, alvo: 'tA1', a: '2 machados', b: 'Volta 2×' },
    { nv: 5, alvo: 'tSpMadeira', a: '2 troncos', b: 'Tronco fica como obstáculo' },
    { nv: 6, alvo: 'tCharge', a: 'Rachadura +50%', b: 'Rachadura para os dois lados' },
    { nv: 7, alvo: 'tPummel', a: 'Gira-gira +2 voltas', b: 'Corpo girando lança' },
    { nv: 9, alvo: 'tSpSerra', a: 'Motosserra +1 s', b: 'Motosserra puxa' },
  ],
  passivaEquipe: { lenhador: 0.1 },
  unlock: { mapa: 'amazonia', ordem: 1, onde: 'meio', fala: 'Essa mata é minha casa. O bicho que manda aqui vai cair que nem árvore velha. Vem comigo.', dica: 'Abrindo picada no meio da Amazônia: vença o chefe.' },
  desafios: [
    { id: 'tonho_giro6', nome: 'Giro com 6 acertos', stat: 'giroMax', meta: 6, tier: 0 },
    { id: 'tonho_toras', nome: '30 acertos de tora', stat: 'toraHit', meta: 30, tier: 0 },
    { id: 'tonho_machado', nome: '20 machados que acertam na volta', stat: 'bumerangueVolta', meta: 20, tier: 0 },
    { id: 'tonho_sangue', nome: 'Sangue quente no máximo por 30 s', stat: 'sangueMaxT', meta: 30, tier: 1 },
    { id: 'tonho_madeira', nome: '"MADEIRA!" derrubando 6', stat: 'madeiraMax', meta: 6, tier: 1 },
    { id: 'tonho_serra', nome: 'Motosserra com 6 abates', stat: 'serraAbates', meta: 6, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'tonho_padrao', nome: 'Lenhador', paleta: 'camisa xadrez vermelha, suspensório', unlock: { tipo: 'inicial' } },
  ],
  // tudo exclusivo (art-src/kits/tonho.js), kf:1
  anims: {
    tMachLarga: N(6), tMachCima: N(6), machadaRapida: N(6), tCargaHold: N(4), tRacha: N(8), toraChute: N(5), tGiro: N(6), airMachado: N(5),
    tCairTora: N(7), tMachBaixo: N(6), giraGira: N(8), tSoltaLonge: N(6), tPorCima: N(7), tPassoMato: N(4), spMadeira: N(8), spFuria: N(6),
    spSerra: N(10),
  },
  budget: 150,
};
