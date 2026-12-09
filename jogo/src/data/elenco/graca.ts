// GRAÇA, enfermeira (suporte): cura, dá Focus ao parceiro, seda zumbis; esquiva em profundidade. DESIGN-ELENCO.md 2.5.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const GRACA: CharDef = {
  id: 'graca', nome: 'Graça', oficio: 'enfermeira', genero: 'f', rig: 'enfe', arquetipo: 'Suporte',
  resumo: 'Marca alvos com sedativo, cura o squad e liga o Supremo do parceiro.',
  stars: { vida: 3, forca: 2, vel: 3, alc: 3, focus: 5 },
  kit: {
    basic: cadeia([
      mv('gB1', 'basic', 'Maletada lateral', 'maletaLat', CMD.basic, { ms: [100, 40, 120], hits: [hit(3, 0.9, ['push'], { reach: 46 })], ai: ai(['perto'], 3, [0, 46]) }),
      mv('gB2', 'basic', 'Maletada por cima', 'maletaCima', CMD.basic, { ms: [90, 40, 120], hits: [hit(3, 1, ['push'], { reach: 46 })], ai: ai(['perto'], 2, [0, 46]) }),
      mv('gB3', 'basic', 'Injeção', 'injecao', CMD.basic, {
        desc: 'Estocada longa: sedado por 4 s (leva +25% de dano).', ms: [110, 50, 170], hits: [hit(3, 1.3, ['sedate'], { reach: 60, dur: 4, elem: true })], ai: ai(['perto', 'chefe'], 2, [0, 60]),
        variants: { n0a: { desc: 'Sedado leva +40% de dano.' }, n0b: { desc: 'Sedado dura 7 s.', hits: [hit(3, 1.3, ['sedate'], { reach: 60, dur: 7, elem: true })] } },
      }),
    ]),
    charge: mv('gCharge', 'charge', 'Desfibrilador', 'desfibRel', CMD.charge, {
      desc: 'Choque frontal que atordoa; no nível 2 levanta o parceiro caído no cone.', ms: [80, 60, 200], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'desfibHold' },
      hits: [hit(2, 1.2, ['stun', 'revive'], { reach: 50, stun: 1.2 })], ai: ai(['perto', 'aliadoFerido'], 2, [0, 50]),
      variants: { n3a: { desc: 'Cone +40%.', hits: [hit(2, 1.2, ['stun', 'revive'], { reach: 70, stun: 1.2 })] }, n3b: { desc: 'Quem levanta volta com +20% de vida.' } },
    }),
    sprint: mv('gSprint', 'sprint', 'Maca desgovernada', 'maca', CMD.sprint, {
      desc: 'Empurra a maca; zumbis vão junto e batem no fim.', ms: [60, 400, 150], hook: 'maca',
      hits: [hit(2, 0.8, ['push'], { reach: 30, tick: 0.2, pierce: Infinity }), hit(5, 1.4, ['knock'], { reach: 30, pierce: Infinity })], ai: ai(['linha'], 1, [20, 90]),
      variants: { n4a: { desc: 'Carrega 2× mais longe.' }, n4b: { desc: 'Quem vai na maca chega sedado.', hits: [hit(2, 0.8, ['push'], { reach: 30, tick: 0.2, pierce: Infinity }), hit(5, 1.4, ['knock', 'sedate'], { reach: 30, pierce: Infinity, dur: 3 })] } },
    }),
    unique: mv('gUnique', 'unique', 'Injeção sedativa', 'sigSedativo', CMD.unique, { desc: 'Atordoa 2,2 s e seda.', ms: [140, 40, 200], cd: 6, hits: [hit(4, 1.1, ['stun', 'sedate'], { reach: 60, stun: 2.2, dur: 4 })], ai: ai(['perto', 'chefe'], 2, [0, 60]) }),
    air: [mv('gA1', 'air', 'Seringa de cima', 'airSeringa', CMD.air, { ms: [60, 40, 110], hits: [hit(2, 1, ['sedate'], { reach: 50, air: true, dur: 3 })], ai: ai(['noAr'], 2, [0, 50]) })],
    dive: mv('gDive', 'dive', 'Maleta no chão', 'maletaChao', CMD.dive, { ms: [90, 60, 170], hits: [hit(4, 1.4, ['knock'], { around: 44 })], ai: ai(['noAr', 'cercado'], 1, [0, 44]) }),
    launch: mv('gLaunch', 'launch', 'Maletada de baixo', 'maletaLanca', CMD.launch, { ms: [90, 40, 150], hits: [hit(3, 1.1, ['launch'], { reach: 46 })], ai: ai(['perto', 'juggleLider'], 2, [0, 46]) }),
    grab: {
      take: mv('gGrab', 'grabTake', 'Imobilização', 'imobiliza', CMD.grabTake, { desc: 'Enquanto ela segura, todo golpe do parceiro nesse zumbi é crítico (×1,5).', ms: [70, 0, 110], ai: ai(['tonto'], 2, [0, 30]) }),
      pummel: mv('gPummel', 'grabPummel', 'Segura firme', 'imobiliza', CMD.pummel, {
        hits: [hit(3, 0.4, ['crit'])], ai: ai(['tonto'], 1, [0, 30]),
        variants: { n2a: { desc: 'Crítico ×1,8.' }, n2b: { desc: 'Ela cura 1% por golpe do parceiro.', hits: [hit(3, 0.4, ['crit', 'heal'])] } },
      }),
      throws: {
        f: mv('gThrowF', 'throw', 'Empurrão', 'empurrao', CMD.throwF, { hits: [hit(3, 0.9, ['knock'])], ai: ai(['tonto'], 1, [0, 30]) }),
        u: mv('gThrowU', 'throw', 'Para o alto', 'jogaCima', CMD.throwU, { hits: [hit(2, 0.8, ['launchHi'])], ai: ai(['tonto', 'juggleLider'], 1, [0, 30]) }),
      },
    },
    dodge: mv('gDodge', 'dodge', 'Passo lateral', 'sidestep', CMD.dodge, { desc: 'Sobe ou desce na faixa (segue ↑/↓; sem direção, foge do mais perto).', self: { ifr: [0, 220], dy: 40 }, ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('gSpBenze', 'spU', 'Benzedura', 'spBenze', CMD.spU, {
        desc: 'Cura 25% + 6%/nv do squad.', ms: [200, 0, 150], focus: SP_FOCUS.spU, self: { heal: 0.25 }, hook: 'curaSquad', ai: ai(['aliadoFerido'], 3, [0, 400]),
        variants: { n5a: { desc: 'Cura +10%.', self: { heal: 0.35 } }, n5b: { desc: 'Também tira status ruins do squad.' } },
      }),
      mv('gSpAdren', 'spI', 'Adrenalina', 'spAdren', CMD.spI, {
        desc: 'Parceiro: +40 Focus e +30% de velocidade e dano por 6 s.', ms: [120, 0, 120], focus: SP_FOCUS.spI, hook: 'adrenalina', ai: ai(['juggleLider', 'chefe'], 2, [0, 400]),
        variants: { n1a: { desc: '+60 Focus.' }, n1b: { desc: 'Dura 10 s.' } },
      }),
      mv('gSpPlantao', 'spO', 'Plantão Lunar', 'spPlantao', CMD.spO, { desc: 'A vida recuperável do squad volta inteira; parceiro caído revive com 40%.', ms: [300, 0, 200], focus: SP_FOCUS.spO, hook: 'plantao', ai: ai(['aliadoFerido'], 3, [0, 400]) }),
    ],
    assist: mv('gAssist', 'assist', 'Assist: kit de cura', 'assistKit', CMD.assist, { desc: 'Arremessa um kit: cura 8% do líder.', self: { heal: 0.08 }, hook: 'kitCura', ai: ai(['aliadoFerido'], 0, [0, 400]) }),
    passive: { nome: 'Triagem', desc: '50% do Focus que ela ganha vai também para o parceiro; parceiro caído perto dela levanta 2× mais rápido.' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Maleta de primeiros socorros', incomum: 'Maleta reforçada', raro: 'Maleta de resgate', lunar: 'Maleta da Lua' },
    modelos: [
      { id: 'maleta', nome: 'Maleta', desc: 'Maleta de primeiros socorros: o kit padrão da Graça.', nivel: 0, planta: null },
      { id: 'choque', nome: 'Maleta de choque', desc: 'Maleta com desfibrilador: a injeção vira Faísca.', elem: 'faisca', nivel: 1, planta: { mapa: 'marco_zero' } },
      { id: 'seringa', nome: 'Seringa longa', desc: 'Seringa longa: alcance da injeção de 60 para 80.', nivel: 2, planta: { mapa: 'marco_zero' }, patch: { gB3: { hits: [hit(3, 1.3, ['sedate'], { reach: 80, dur: 4, elem: true })] } } },
      { id: 'kit_lunar', nome: 'Kit Lunar', desc: 'Maleta carmim da Lua: a Benzedura também dá +15 de Focus.', elem: 'lunar', nivel: 3, planta: { mapa: 'marco_zero', lunar: true }, patch: { gSpBenze: { self: { heal: 0.25, focus: 15 } } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'gB3', a: 'Sedado +40% de dano', b: 'Sedado dura 7 s' },
    { nv: 3, alvo: 'gSpAdren', a: '+60 Focus', b: 'Dura 10 s' },
    { nv: 5, alvo: 'gPummel', a: 'Crítico ×1,8', b: 'Cura 1% por golpe do parceiro' },
    { nv: 6, alvo: 'gCharge', a: 'Cone +40%', b: 'Quem levanta volta com +20%' },
    { nv: 7, alvo: 'gSprint', a: 'Maca vai 2× mais longe', b: 'Quem vai na maca chega sedado' },
    { nv: 9, alvo: 'gSpBenze', a: 'Cura +10%', b: 'Tira status ruins' },
  ],
  unlock: { mapa: 'marco_zero', ordem: 2, onde: 'chefe', fala: 'Tem gente ferida aqui atrás e aquele monstro não deixa ninguém passar. Vence ele que eu cuido de vocês.', dica: 'Escondida perto do chefe do Marco Zero: vença o chefe de novo.' },
  desafios: [
    { id: 'graca_cura', nome: 'Curar 1.000 de vida', stat: 'curaTotal', meta: 1000, tier: 0 },
    { id: 'graca_sedados', nome: 'Sedar 40 zumbis', stat: 'sedados', meta: 40, tier: 0 },
    { id: 'graca_revive', nome: 'Levantar o parceiro 5 vezes com o Desfibrilador', stat: 'revives', meta: 5, tier: 0 },
    { id: 'graca_crit', nome: '20 críticos do parceiro em zumbi imobilizado', stat: 'critImob', meta: 20, tier: 1 },
    { id: 'graca_adren', nome: 'Parceiro usa o Supremo 5× logo depois da Adrenalina', stat: 'adrenSupremo', meta: 5, tier: 1 },
    { id: 'graca_mapa', nome: 'Vencer um mapa sem o parceiro cair', stat: 'mapaSemQueda', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'graca_padrao', nome: 'Plantão', paleta: 'jaleco branco, cruz vermelha', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    sigSedativo: { q: 8, o: 'R' },
    maletaLat: N(6), maletaCima: N(6), injecao: N(7), maletaLanca: N(7), airSeringa: N(5), maletaChao: N(7),
    empurrao: N(6), jogaCima: N(6),
    desfibHold: N(4), desfibRel: N(6), maca: N(6), imobiliza: N(6), sidestep: N(4), spBenze: N(8), spAdren: N(6), spPlantao: N(10), assistKit: N(5),
  },
  budget: 150,
};
