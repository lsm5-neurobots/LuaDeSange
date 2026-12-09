// SEU CHICO, agricultor (alcance / zoner de arco): o maior alcance do jogo, fraco colado. DESIGN-ELENCO.md 2.12.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N, R } from './shared';

const jerimum = { kind: 'arco' as const, vx: 140, vz: 150, g: 420, life: 1.2, r: 8, m: 1.8, fx: ['knock' as const], explode: { r: 32, m: 1.8, fx: ['knock' as const] }, sprite: 'jerimum' };

export const CHICO: CharDef = {
  id: 'chico', nome: 'Seu Chico', oficio: 'agricultor', genero: 'm', rig: 'agri', arquetipo: 'Alcance / zoner de arco',
  resumo: 'Brinca de espaçamento: acerto na ponta da enxada dói mais.',
  stars: { vida: 3, forca: 3, vel: 2, alc: 5, focus: 3 },
  kit: {
    basic: cadeia([
      mv('xB1', 'basic', 'Varrida', 'cVarrida', CMD.basic, { ms: [110, 40, 130], hits: [hit(3, 0.9, ['push'], { reach: 64, elem: true })], ai: ai(['perto'], 3, [20, 64]) }),
      mv('xB2', 'basic', 'Enxadada por cima', 'cEnxadada', CMD.basic, { ms: [110, 40, 130], hits: [hit(4, 0.9, ['push'], { reach: 60, elem: true })], ai: ai(['perto'], 2, [20, 60]) }),
      mv('xB3', 'basic', 'Cutucada de cabo', 'cCutucada', CMD.basic, { ms: [110, 40, 130], hits: [hit(2, 1, ['push'], { reach: 72, elem: true })], ai: ai(['perto'], 2, [20, 72]) }),
      mv('xB4', 'basic', 'Enxadada de baixo', 'cLevanta', CMD.basic, { desc: 'Lança.', ms: [120, 50, 190], hits: [hit(4, 1.5, ['launch'], { reach: 58, elem: true })], ai: ai(['perto'], 2, [0, 58]) }),
    ]),
    charge: mv('xCharge', 'charge', 'Capina', 'cCapina', CMD.charge, {
      desc: 'Três enxadadas avançando.', ms: [100, 120, 180], hold: { min: 0.35, loopAnim: 'cCapinaHold' },
      hits: [hit(2, 0.9, ['push'], { reach: 64 }), hit(5, 0.9, ['push'], { reach: 64 }), hit(8, 0.9, ['knock'], { reach: 64 })], ai: ai(['perto', 'linha'], 2, [0, 64]),
      variants: { n3a: { desc: '4 enxadadas.' }, n3b: { desc: 'A última lança.', hits: [hit(2, 0.9, ['push'], { reach: 64 }), hit(5, 0.9, ['push'], { reach: 64 }), hit(8, 1, ['launch'], { reach: 64 })] } },
    }),
    sprint: mv('xSprint', 'sprint', 'Arado', 'arado', CMD.sprint, {
      desc: 'Abre um sulco; quem pisa nele (3 s) tropeça.', ms: [60, 400, 150], hook: 'sulco', hits: [hit(2, 0.5, ['knock'], { reach: 60, tick: 0.2 })], ai: ai(['linha'], 1, [20, 100]),
      variants: { n4a: { desc: 'Sulco dura 5 s.' }, n4b: { desc: 'O sulco deixa lento.', hits: [hit(2, 0.5, ['knock', 'slow'], { reach: 60, tick: 0.2, dur: 2 })] } },
    }),
    unique: mv('xUnique', 'unique', 'Jerimum!', 'jerimum', CMD.unique, {
      desc: 'Abóbora em parábola que explode (around 32, derruba). 2 cargas.', ms: [80, 0, 130], cd: 4, charges: 2, spawn: [{ f: 3, proj: jerimum }], ai: ai(['longe', 'cercado'], 3, [60, 160]),
      variants: { n0a: { desc: 'A abóbora quica e explode 2×.' }, n0b: { desc: 'Vira 4 sementes explosivas.', spawn: [{ f: 3, proj: { ...jerimum, n: 4, m: 0.6, explode: { r: 20, m: 0.6, fx: ['knock'] } } }] } },
    }),
    air: [mv('xA1', 'air', 'Enxadada aérea', 'airEnxada', CMD.air, { desc: 'Diagonal para baixo (pega rastejante).', ms: [70, 40, 120], hits: [hit(2, 1.1, ['spike'], { reach: 50, air: true })], ai: ai(['noAr'], 2, [0, 50]) })],
    dive: mv('xDive', 'dive', 'Fincada', 'cFincada', CMD.dive, { ms: [100, 60, 190], hits: [hit(5, 1.6, ['knock'], { around: 46 })], ai: ai(['cercado'], 1, [0, 46]) }),
    launch: mv('xLaunch', 'launch', 'Terra pra cima', 'cTerra', CMD.launch, { ms: [100, 50, 150], hits: [hit(3, 1.3, ['launch'], { reach: 50 })], ai: ai(['perto', 'juggleLider'], 2, [0, 50]) }),
    grab: {
      take: mv('xGrab', 'grabTake', 'Plantar', 'plantarZumbi', CMD.grabTake, {
        desc: 'Enterra o zumbi até a cintura por 3 s (não ataca, leva +20%).', ms: [90, 0, 130], hits: [hit(4, 0.6, ['bury'], { dur: 3 })], ai: ai(['tonto'], 2, [0, 30]),
        variants: { n1a: { desc: 'Fica plantado 5 s.', hits: [hit(4, 0.6, ['bury'], { dur: 5 })] }, n1b: { desc: 'Explode ao ser colhido (→J).' } },
      }),
      pummel: mv('xPummel', 'grabPummel', 'Soca a terra', 'cSoca', CMD.pummel, { hits: [hit(2, 0.6, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('xThrowF', 'throw', 'Arremesso de vara', 'cArremesso', CMD.throwF, { hits: [hit(3, 1, ['knock'])], ai: ai(['tonto'], 1, [0, 30]) }),
        b: mv('xThrowB', 'throw', 'Por cima do ombro', 'cPorCima', CMD.throwB, { desc: 'Espeta como fardo de capim e joga pra trás.', hits: [hit(4, 1.2, ['knock', 'behind'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('xDodge', 'dodge', 'Salto de vara', 'saltoVara', CMD.dodge, { desc: '80 para trás com o cabo da enxada.', self: { ifr: [0, 250], dx: -80 }, ai: ai(['perto', 'cercado'], 2, [0, 40]) }),
    specials: [
      mv('xSpMilho', 'spU', 'Chuva de milho', 'spMilho', CMD.spU, { desc: 'As sementes viram pipoca explosiva.', ms: [150, 1000, 120], focus: SP_FOCUS.spU, spawn: [{ f: 3, proj: { kind: 'chuva', vx: 0, life: 1, r: 6, m: 0.5, fx: ['push'], n: 8, sprite: 'pipoca' } }], ai: ai(['cercado', 'linha'], 2, [0, 90]) }),
      mv('xSpEspantalho', 'spI', 'Espantalho', 'spEspantalho', CMD.spI, {
        desc: 'Atrai os zumbis por 6 s e explode no fim.', ms: [150, 6000, 0], focus: SP_FOCUS.spI, hook: 'espantalho', ai: ai(['cercado', 'aliadoFerido'], 2, [0, 120]),
        variants: { n2a: { desc: 'Atrai 2× mais longe.' }, n2b: { desc: 'Explode 2× mais forte.' } },
      }),
      mv('xSpColheita', 'spO', 'Colheita', 'spColheita', CMD.spO, {
        desc: 'Foice gigante em meia-lua manda todo mundo longe.', ms: [300, 300, 250], focus: SP_FOCUS.spO, hits: [hit(6, 3.2, ['farFin'], { reach: 384, pierce: Infinity, both: true })], ai: ai(['cercado', 'chefe'], 3, [0, 384]),
        variants: { n5a: { desc: '2 foiçadas.' }, n5b: { desc: 'A foice queima.', hits: [hit(6, 3.2, ['farFin', 'burn'], { reach: 384, pierce: Infinity, both: true, dur: 3 })] } },
      }),
    ],
    assist: mv('xAssist', 'assist', 'Assist: jerimum', 'cAssist', CMD.assist, { spawn: [{ f: 2, proj: { ...jerimum, m: 1.5 } }], ai: ai(['juggleLider'], 0, [0, 160]) }),
    passive: { nome: 'Distância certa', desc: 'Acerto nos últimos 30% do alcance dá +25% de dano; −15% mercado.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Enxada gasta', incomum: 'Enxada afiada', raro: 'Enxada de ferro', lunar: 'Enxada da Lua' },
    modelos: [
      { id: 'enxada', nome: 'Enxada', desc: 'Enxada de roça: o kit padrão do Seu Chico.', nivel: 0, planta: null },
      { id: 'foice', nome: 'Foice', desc: 'Foice de lâmina curva: o golpe básico queima (Brasa).', elem: 'brasa', nivel: 1, planta: { mapa: 'pantanal' } },
      { id: 'ancinho', nome: 'Ancinho', desc: 'Ancinho de dentes largos: o golpe básico pega mais acima e abaixo (±20).', nivel: 2, planta: { mapa: 'pantanal' } },
      { id: 'enxada_lunar', nome: 'Enxada Lunar', desc: 'Enxada carmim da Lua: o Jerimum ganha 3 cargas.', elem: 'lunar', nivel: 3, planta: { mapa: 'pantanal', lunar: true }, patch: { xUnique: { charges: 3 } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'xUnique', a: 'Jerimum explode 2×', b: 'Vira 4 sementes explosivas' },
    { nv: 3, alvo: 'xGrab', a: 'Plantado 5 s', b: 'Explode ao ser colhido' },
    { nv: 5, alvo: 'xSpEspantalho', a: 'Atrai 2× mais longe', b: 'Explode 2× mais forte' },
    { nv: 6, alvo: 'xCharge', a: '4 enxadadas', b: 'A última lança' },
    { nv: 7, alvo: 'xSprint', a: 'Sulco dura 5 s', b: 'Sulco deixa lento' },
    { nv: 9, alvo: 'xSpColheita', a: '2 foiçadas', b: 'Foice queima' },
  ],
  passivaEquipe: { agricultor: 0.15 },
  unlock: { mapa: 'pantanal', ordem: 1, onde: 'chefe', fala: 'Perdi a roça, não vou perder o Pantanal. Derruba o bicho grande que eu cuido de quem chegar perto.', dica: 'Na beira do brejo, perto do chefe do Pantanal: vença o chefe.' },
  desafios: [
    { id: 'chico_ponta', nome: '50 acertos na ponta do alcance', stat: 'acertoPonta', meta: 50, tier: 0 },
    { id: 'chico_jerimum', nome: '25 jerimuns que derrubam', stat: 'jerimumHit', meta: 25, tier: 0 },
    { id: 'chico_sulco', nome: '20 tropeços no sulco', stat: 'sulcoHit', meta: 20, tier: 0 },
    { id: 'chico_plantados', nome: '3 zumbis plantados ao mesmo tempo', stat: 'plantadosMax', meta: 3, tier: 1 },
    { id: 'chico_espantalho', nome: 'Espantalho explodindo 6', stat: 'espantalhoMax', meta: 6, tier: 1 },
    { id: 'chico_distancia', nome: 'Arena sem tomar dano corpo a corpo', stat: 'arenaSemMelee', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'chico_padrao', nome: 'Roça', paleta: 'chapéu de couro, camisa xadrez verde', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    // kit inteiro exclusivo (art-src/kits/chico.js): 20 anims, 128 quadros, nenhuma reaproveitada
    cVarrida: N(6), cEnxadada: N(6), cCutucada: N(5), cLevanta: N(7), cCapinaHold: N(4), cCapina: N(10), arado: N(6), jerimum: N(6),
    airEnxada: N(5), cFincada: N(7), cTerra: N(7), plantarZumbi: N(7), cSoca: N(5), cArremesso: N(6), cPorCima: N(7), saltoVara: N(6),
    spMilho: N(7), spEspantalho: N(6), spColheita: N(10), cAssist: N(5),
  },
  budget: 150,
};
