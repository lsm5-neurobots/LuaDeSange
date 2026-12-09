// TICO-9 (novo): robô de segurança do Porto Digital do Recife, reprogramado na noite da Lua. Rig: recruta_base + cfg nova
// (art-src/hub/robo.js), kit de animações em art-src/kits/tico.js. Zoner de feixe e armadura: socos de pistão perto,
// canhão de braço longe. RECRUTAS-NOVOS.md (ficha TICO-9). Especiais flertam com Rocket Punch, Kamehameha e a chuva de mísseis.
import type { CharDef, ProjDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

const tiroCurto: ProjDef = { kind: 'reto', vx: 300, life: 0.28, r: 5, m: 0.6, fx: ['push'], sprite: 'tiro' };
const tiroCanhao: ProjDef = { kind: 'reto', vx: 320, life: 0.8, r: 7, m: 1.6, fx: ['knock'], pierce: 2, sprite: 'feixe' };
const laserAr: ProjDef = { kind: 'reto', vx: 220, vz: -160, life: 0.5, r: 6, m: 0.8, fx: ['push'], sprite: 'feixe' };

export const TICO: CharDef = {
  id: 'tico', nome: 'TICO-9', oficio: 'robô de segurança', genero: 'm', rig: 'robo', arquetipo: 'Zoner de feixe e armadura',
  resumo: 'Robô vigia do Porto Digital: socos de pistão, punho foguete e canhão de braço.',
  stars: { vida: 4, forca: 3, vel: 2, alc: 5, focus: 3 },
  kit: {
    basic: cadeia([
      mv('tcB1', 'basic', 'Soco de pistão', 'tJab', CMD.basic, { ms: [80, 50, 190], hits: [hit(1, 0.8, ['push'], { reach: 44 })], ai: ai(['perto'], 2, [0, 44]) }),
      mv('tcB2', 'basic', 'Martelo de punho', 'tMartelo', CMD.basic, { ms: [110, 50, 220], hits: [hit(1, 1, ['push'], { reach: 42 })], ai: ai(['perto'], 2, [0, 42]) }),
      mv('tcB3', 'basic', 'Tiro curto', 'tTiro', CMD.basic, {
        desc: 'O braço vira canhão e dá um tiro curto que empurra.', ms: [150, 50, 230],
        hits: [hit(2, 0.9, ['push', 'knock'], { reach: 40, elem: true })], spawn: [{ f: 2, proj: tiroCurto }], ai: ai(['perto', 'linha'], 2, [0, 90]),
      }),
    ]),
    charge: mv('tcCharge', 'charge', 'Canhão carregado', 'canhaoRel', CMD.charge, {
      desc: 'Carrega o canhão e solta um tiro de energia que atravessa 2 zumbis; nível 2 = 3 tiros em leque.', ms: [60, 60, 300],
      hold: { min: 0.35, lvl2: 0.9, loopAnim: 'canhaoHold' }, spawn: [{ f: 1, proj: tiroCanhao }], ai: ai(['longe', 'linha'], 3, [60, 260]),
      variants: { n0a: { desc: 'O tiro atravessa todos.', spawn: [{ f: 1, proj: { ...tiroCanhao, pierce: Infinity } }] }, n0b: { desc: 'O tiro explode no 1º alvo.', spawn: [{ f: 1, proj: { ...tiroCanhao, pierce: 0, explode: { r: 26, m: 1.4, fx: ['knock'] } } }] } },
    }),
    sprint: mv('tcSprint', 'sprint', 'Investida de propulsor', 'investida', CMD.sprint, {
      desc: 'Ombrada com a mochila cuspindo fogo: atravessa e derruba.', ms: [70, 130, 210],
      hits: [hit(1, 0.6, ['push'], { reach: 36, pierce: 4 }), hit(2, 1.1, ['knock'], { reach: 40, pierce: 4 })], ai: ai(['linha', 'longe'], 2, [30, 120]),
      variants: { n3a: { desc: 'Super armadura durante o avanço.', self: { armor: [0, 220] } }, n3b: { desc: 'Termina com explosão do propulsor.', hits: [hit(1, 0.6, ['push'], { reach: 36, pierce: 4 }), hit(2, 1.1, ['knock'], { reach: 40, pierce: 4 }), hit(3, 0.8, ['knock', 'burn'], { around: 34, dur: 2 })] } },
    }),
    unique: mv('tcUnique', 'unique', 'Punho Foguete', 'punhoFoguete', CMD.unique, {
      desc: 'O antebraço voa com chama, acerta tudo no caminho e volta para o encaixe.', ms: [150, 420, 210], cd: 4, hook: 'punho',
      ai: ai(['linha', 'longe'], 3, [40, 150]),
      variants: { n1a: { desc: 'O punho vai 50% mais longe.' }, n1b: { desc: 'O punho explode no 1º zumbi.' } },
    }),
    air: [mv('tcA1', 'air', 'Laser em mergulho', 'airLaser', CMD.air, { desc: 'Tiro de laser para baixo na diagonal.', ms: [70, 60, 200], spawn: [{ f: 1, proj: laserAr }], ai: ai(['noAr', 'longe'], 2, [0, 140]) })],
    dive: mv('tcDive', 'dive', 'Pisão de pistão', 'pisao', CMD.dive, { desc: 'Crava os dois pés no chão: derruba em volta.', ms: [70, 0, 300], hits: [hit(3, 1.4, ['knock'], { around: 42, heavy: true })], ai: ai(['cercado'], 2, [0, 42]) }),
    launch: mv('tcLaunch', 'launch', 'Gancho hidráulico', 'gancho', CMD.launch, { ms: [90, 50, 240], hits: [hit(2, 1, ['launch'], { reach: 42 })], ai: ai(['perto', 'juggleLider'], 2, [0, 42]) }),
    grab: {
      take: mv('tcGrab', 'grabTake', 'Garra de vigia', 'agarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('tcPummel', 'grabPummel', 'Cabeçada de visor', 'agarra', CMD.pummel, { hits: [hit(3, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('tcThrowF', 'throw', 'Arremesso a jato', 'arremesso', CMD.throwF, { desc: 'Ergue o zumbi e arremessa longe para a frente.', hits: [hit(3, 1, ['farFin'])], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('tcThrowB', 'throw', 'Suplex de fábrica', 'suplex', CMD.throwB, { desc: 'Gira e crava o zumbi atrás.', hits: [hit(4, 1.2, ['knock'], { both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('tcDodge', 'dodge', 'Propulsor', 'propulsor', CMD.dodge, {
      desc: 'Dash curto com chama nas costas.', self: { ifr: [0, 220], dx: 50 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: { n2a: { desc: 'Dash de 80.', self: { ifr: [0, 260], dx: 80 } }, n2b: { desc: 'A chama do propulsor queima quem fica para trás.', hits: [hit(1, 0.4, ['burn'], { around: 28, dur: 2 })] } },
    }),
    specials: [
      mv('tSpPunho', 'spU', 'Punho Foguete Duplo', 'spPunhoDuplo', CMD.spU, {
        desc: 'Os dois antebraços voam juntos, atravessam a faixa e voltam derrubando.', ms: [190, 560, 260], focus: SP_FOCUS.spU, hook: 'punhoDuplo',
        ai: ai(['linha', 'longe'], 2, [0, 200]),
      }),
      mv('tSpCanhao', 'spI', 'Canhão Fotônico', 'spCanhao', CMD.spI, {
        desc: 'Junta energia nas mãos e solta um feixe largo que atravessa a tela inteira.', ms: [560, 1100, 240], focus: SP_FOCUS.spI, hook: 'fotonico',
        hits: [hit(5, 0.32, ['push'], { reach: 400, pierce: Infinity, yTol: 18, tick: 0.12, elem: true })], ai: ai(['linha', 'longe'], 3, [0, 400]),
        variants: { n4a: { desc: 'O feixe dura 50% mais.', ms: [560, 1650, 240] }, n4b: { desc: 'Feixe mais largo que queima.', hits: [hit(5, 0.32, ['push', 'burn'], { reach: 400, pierce: Infinity, yTol: 30, tick: 0.12, dur: 2, elem: true })] } },
      }),
      mv('tSpMisseis', 'spO', 'Sobrecarga: Chuva de Mísseis', 'spMisseis', CMD.spO, {
        desc: 'Abre os ombros, marca até 8 zumbis na tela e despeja um míssil em cada.', ms: [340, 440, 280], focus: SP_FOCUS.spO, hook: 'misseis',
        ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: '12 mísseis.' }, n5b: { desc: 'Explosões que queimam.' } },
      }),
    ],
    assist: mv('tcAssist', 'assist', 'Assist: tiro de canhão', 'canhaoRel', CMD.assist, { spawn: [{ f: 1, proj: { ...tiroCanhao, m: 1.3 } }], ai: ai(['juggleLider'], 0, [0, 260]) }),
    passive: { nome: 'Bateria', desc: 'Apanhar recarrega a bateria: +4 de Focus a cada 10% de vida perdida.' },
  },
  arma: {
    peso: 'pesada',
    nomes: { comum: 'Canhão de patrulha', incomum: 'Canhão reforçado', raro: 'Canhão de elite', lunar: 'Canhão da Lua' },
    modelos: [
      { id: 'patrulha', nome: 'Canhão de patrulha', desc: 'Canhão branco e laranja de vigia: o kit padrão do TICO-9.', nivel: 0, planta: null },
      { id: 'faisca', nome: 'Canhão de plasma Faísca', desc: 'Bobinas de cobre e garfo de plasma: os tiros e o feixe atordoam (Faísca).', elem: 'faisca', nivel: 1, planta: { mapa: 'marco_zero' } },
      { id: 'lamina', nome: 'Lâmina de energia', desc: 'Lâmina verde por baixo do braço: socos de pistão com +12 de alcance.', nivel: 2, planta: { mapa: 'marco_zero' },
        patch: { tcB1: { hits: [hit(1, 0.9, ['push'], { reach: 56 })] }, tcB2: { hits: [hit(1, 1.1, ['push'], { reach: 54 })] } } },
      { id: 'lunar', nome: 'Núcleo Lunar', desc: 'Núcleo carmim da Lua: tiros, feixe e mísseis doem mais na noite de Lua (Lunar).', elem: 'lunar', nivel: 3, planta: { mapa: 'marco_zero', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'tcCharge', a: 'Tiro atravessa todos', b: 'Tiro explode no 1º alvo' },
    { nv: 3, alvo: 'tcUnique', a: 'Punho vai 50% mais longe', b: 'Punho explode no 1º zumbi' },
    { nv: 5, alvo: 'tcDodge', a: 'Dash de 80', b: 'Chama que queima' },
    { nv: 6, alvo: 'tcSprint', a: 'Super armadura no avanço', b: 'Explosão no fim' },
    { nv: 7, alvo: 'tSpCanhao', a: 'Feixe dura 50% mais', b: 'Feixe largo que queima' },
    { nv: 9, alvo: 'tSpMisseis', a: '12 mísseis', b: 'Explosões que queimam' },
  ],
  unlock: { mapa: 'marco_zero', ordem: 3, onde: 'chefe', fala: 'Alerta! Ameaça no Marco Zero. Derrote o chefe e TICO-9 entra na sua equipe.', dica: 'Robô vigia perto do chefe do Marco Zero: vença o chefe de novo.' },
  desafios: [
    { id: 'tico_punho', nome: '30 acertos de Punho Foguete', stat: 'punhoHit', meta: 30, tier: 0 },
    { id: 'tico_feixe', nome: 'Feixe que pega 5 zumbis', stat: 'feixeMax', meta: 5, tier: 0 },
    { id: 'tico_tiros', nome: '60 acertos de tiro', stat: 'tiroHit', meta: 60, tier: 0 },
    { id: 'tico_misseis', nome: 'Chuva de Mísseis com 6 abates', stat: 'misseisAbates', meta: 6, tier: 1 },
    { id: 'tico_bateria', nome: 'Usar 10 especiais numa expedição', stat: 'especiaisExp', meta: 10, tier: 1 },
    { id: 'tico_chefe', nome: 'Vencer um chefe sem esquivar', stat: 'chefeSemEsquiva', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'tico_padrao', nome: 'Patrulha', paleta: 'carcaça branca e laranja riscada, visor azul, adesivo PATRIMÔNIO', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    tJab: N(4), tMartelo: N(4), tTiro: N(5), canhaoHold: N(3), canhaoRel: N(5), investida: N(5), punhoFoguete: N(7), airLaser: N(4),
    pisao: N(5), gancho: N(5), agarra: N(6), arremesso: N(6), suplex: N(6), propulsor: N(4), spPunhoDuplo: N(8), spCanhao: N(9), spMisseis: N(9),
  },
  budget: 150,
};
