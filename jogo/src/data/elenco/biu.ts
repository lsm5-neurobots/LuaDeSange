// BIU FAÍSCA, serralheiro (bruiser tanque): lento, super armadura nos golpes pesados, segura o golpe em vez de esquivar.
// DESIGN-ELENCO.md 2.10.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const BIU: CharDef = {
  id: 'biu', nome: 'Biu Faísca', oficio: 'serralheiro', genero: 'm', rig: 'serralheiro', arquetipo: 'Bruiser tanque',
  resumo: 'TUM… TUM… TUM: poucos golpes, cada um pesa; não cai no meio da horda.',
  stars: { vida: 5, forca: 5, vel: 1, alc: 3, focus: 2 },
  kit: {
    basic: cadeia([
      mv('bB1', 'basic', 'Marretada lateral', 'bMarLat', CMD.basic, { ms: [140, 50, 160], self: { armor: [0, 190] }, hits: [hit(4, 1.4, ['push'], { reach: 52, heavy: true, elem: true })], ai: ai(['perto'], 3, [0, 52]) }),
      mv('bB2', 'basic', 'Marretada por cima', 'bMarCima', CMD.basic, { ms: [140, 50, 160], self: { armor: [0, 190] }, hits: [hit(4, 1.4, ['push'], { reach: 52, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 52]) }),
      mv('bB3', 'basic', 'Bigorna', 'bBigorna', CMD.basic, {
        desc: 'Lança alto.', ms: [160, 60, 220], self: { armor: [0, 220] }, hits: [hit(4, 2, ['launchHi'], { reach: 52, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 52]),
        variants: { n3a: { desc: 'Lança ainda mais alto.' }, n3b: { desc: 'Solta uma onda curta no chão.', hits: [hit(4, 2, ['launchHi'], { reach: 52, heavy: true, elem: true }), hit(5, 0.8, ['knock'], { reach: 90, pierce: Infinity })] } },
      }),
    ]),
    charge: mv('bCharge', 'charge', 'Marretada de faísca', 'bFaisca', CMD.charge, {
      desc: 'Armadura durante a carga; nível 2 atordoa tudo em volta 1,6 s.', ms: [120, 50, 220], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'bCargaHold' }, self: { armor: [0, 400] },
      hits: [hit(4, 2.2, ['knock', 'stun'], { around: 56, stun: 1.6, heavy: true })], ai: ai(['cercado'], 3, [0, 56]),
      variants: { n4a: { desc: 'Raio +30%.', hits: [hit(4, 2.2, ['knock', 'stun'], { around: 73, stun: 1.6, heavy: true })] }, n4b: { desc: 'Nível 2 também queima.', hits: [hit(4, 2.2, ['knock', 'stun', 'burn'], { around: 56, stun: 1.6, dur: 3, heavy: true })] } },
    }),
    sprint: mv('bSprint', 'sprint', 'Trator', 'trator', CMD.sprint, {
      desc: 'Ombrada lenta e inquebrável: empurra a fila junta; na borda, esmaga.', ms: [120, 500, 200], self: { armor: [0, 820] },
      hits: [hit(2, 0.3, ['push'], { reach: 50, tick: 0.15, pierce: Infinity }), hit(5, 1.6, ['wallSplat'], { reach: 50, pierce: Infinity })], ai: ai(['linha', 'cercado'], 2, [0, 100]),
      variants: { n1a: { desc: 'Mais rápido.' }, n1b: { desc: 'Esmagamento na borda ×2.' } },
    }),
    unique: mv('bUnique', 'unique', 'Maçarico', 'macarico', CMD.uniqueHold, {
      desc: 'Chama contínua à frente (calor 2 s, recarrega 4 s); queima por 3 s.', ms: [100, 2000, 150], cd: 4, hold: { min: 0, maxT: 2, loopAnim: 'macarico' },
      hits: [hit(1, 0.25, ['burn'], { reach: 44, tick: 0.1, dur: 3, pierce: Infinity })], ai: ai(['perto', 'linha'], 2, [0, 44]),
      variants: { n0a: { desc: 'Cone maior.', hits: [hit(1, 0.25, ['burn'], { reach: 60, tick: 0.1, dur: 3, pierce: Infinity })] }, n0b: { desc: 'Queima dobrada.' } },
    }),
    air: [mv('bA1', 'air', 'Marreta caindo', 'bMarretaCai', CMD.air, { ms: [90, 60, 180], hits: [hit(2, 1.6, ['spike'], { reach: 48, air: true, heavy: true })], ai: ai(['noAr'], 2, [0, 48]) })],
    dive: mv('bDive', 'dive', 'Martelada sísmica', 'bSismica', CMD.dive, { ms: [120, 60, 240], hits: [hit(4, 2, ['knock'], { around: 60, heavy: true })], ai: ai(['cercado'], 2, [0, 60]) }),
    launch: mv('bLaunch', 'launch', 'Bigorna', 'bBigorna', CMD.launch, { ms: [140, 50, 180], self: { armor: [0, 190] }, hits: [hit(4, 1.6, ['launch'], { reach: 48, heavy: true })], ai: ai(['perto', 'juggleLider'], 2, [0, 48]) }),
    grab: {
      take: mv('bGrab', 'grabTake', 'Agarrão de oficina', 'prensa', CMD.grabTake, { desc: 'Pega também os grandes (brutamonte, blindado; chefe não).', tags: ['pegaGrandes'], ms: [90, 0, 140], ai: ai(['tonto'], 1, [0, 32]) }),
      pummel: mv('bPummel', 'grabPummel', 'Prensa', 'prensa', CMD.pummel, { hits: [hit(2, 0.9, []), hit(4, 0.9, [])], ai: ai(['tonto'], 1, [0, 32]) }),
      throws: { f: mv('bThrowF', 'throw', 'Arremesso de bigorna', 'arremBigorna', CMD.throwF, { hits: [hit(4, 2.2, ['knock', 'farFin'], { pierce: Infinity, heavy: true })], ai: ai(['tonto', 'linha'], 1, [0, 32]) }),
        b: mv('bThrowB', 'throw', 'Saco de cimento', 'arremCostas', CMD.throwB, { desc: 'Bota no ombro e despeja lá atrás.', hits: [hit(4, 1.8, ['knock'], { heavy: true, both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 32]) }),
      },
    },
    dodge: mv('bDodge', 'dodge', 'Aguenta', 'bloqueio', CMD.dodge, {
      desc: 'Bloqueia 400 ms (−80% de dano, sem empurrão, sem invencibilidade).', ms: [0, 400, 0], self: { block: 0.8, armor: [0, 400] }, ai: ai(['perto', 'chefe'], 2, [0, 40]),
      variants: { n2a: { desc: 'Bloqueio −95% de dano.', self: { block: 0.95, armor: [0, 400] } }, n2b: { desc: 'Contra-marretada atordoa.' } },
    }),
    specials: [
      mv('bSpFaiscas', 'spU', 'Chuva de faíscas', 'spFaiscas', CMD.spU, { desc: 'Atordoa 2 s em área.', ms: [150, 0, 150], focus: SP_FOCUS.spU, hits: [hit(4, 0.6, ['stun'], { around: 100, stun: 2 })], ai: ai(['cercado'], 3, [0, 100]) }),
      mv('bSpPortao', 'spI', 'Portão de ferro', 'spPortao', CMD.spI, {
        desc: 'Solda uma grade que bloqueia zumbis e projéteis por 5 s; quem bate fica tonto.', ms: [200, 5000, 0], focus: SP_FOCUS.spI, hook: 'grade', ai: ai(['longe', 'linha'], 2, [0, 120]),
        variants: { n5a: { desc: 'Grade dura 8 s.' }, n5b: { desc: 'Grade eletrificada (faísca).' } },
      }),
      mv('bSpForja', 'spO', 'Forja Rubra', 'spForja', CMD.spO, { desc: 'Marreta incandescente por 8 s: todo golpe queima e manda longe.', ms: [300, 8000, 0], focus: SP_FOCUS.spO, hook: 'forjaRubra', ai: ai(['cercado', 'chefe'], 3, [0, 60]) }),
    ],
    assist: mv('bAssist', 'assist', 'Assist: marretada de faísca', 'biuEntra', CMD.assist, { hits: [hit(2, 1.6, ['knock', 'stun'], { around: 56, stun: 1 })], ai: ai(['juggleLider'], 0, [0, 56]) }),
    extras: [mv('bContra', 'extra', 'Contra-marretada', 'bContra', ['L', '~', 'J'], { desc: 'Soltar J durante o bloqueio.', hits: [hit(3, 1.4, ['knock'], { reach: 52, heavy: true })], ai: ai(['perto'], 1, [0, 52]) })],
    passive: { nome: 'Armadura de oficina', desc: 'Golpe leve não interrompe golpe com m ≥ 1,4; −15% Oficina.' },
  },
  arma: {
    peso: 'pesada',
    nomes: { comum: 'Marreta de oficina', incomum: 'Marreta temperada', raro: 'Marreta de bigorna', lunar: 'Marreta da Lua' },
    modelos: [
      { id: 'marreta', nome: 'Marreta', desc: 'Marreta de ferro de duas mãos: o kit padrão do Biu.', nivel: 0, planta: null },
      { id: 'forja', nome: 'Marreta de forja', desc: 'Cabeça em brasa da forja: os golpes queimam (Brasa).', elem: 'brasa', nivel: 1, planta: { mapa: 'lapa' } },
      { id: 'dupla', nome: 'Marreta dupla', desc: 'Marreta de duas cabeças: a armadura também vale nos golpes pesados.', nivel: 2, planta: { mapa: 'lapa' } },
      { id: 'marreta_lunar', nome: 'Marreta Lunar', desc: 'Marreta carmim da Lua: a Forja Rubra dura 12 s.', elem: 'lunar', nivel: 3, planta: { mapa: 'lapa', lunar: true }, patch: { bSpForja: { ms: [300, 12000, 0] } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'bUnique', a: 'Cone maior', b: 'Queima dobrada' },
    { nv: 3, alvo: 'bSprint', a: 'Trator mais rápido', b: 'Esmagamento na borda ×2' },
    { nv: 5, alvo: 'bDodge', a: 'Bloqueio −95%', b: 'Contra-marretada atordoa' },
    { nv: 6, alvo: 'bB3', a: 'Bigorna mais alta', b: 'Bigorna solta onda' },
    { nv: 7, alvo: 'bCharge', a: 'Raio +30%', b: 'Nível 2 queima' },
    { nv: 9, alvo: 'bSpPortao', a: 'Grade dura 8 s', b: 'Grade eletrificada' },
  ],
  passivaEquipe: { serralheiro: 0.15 },
  unlock: { mapa: 'lapa', ordem: 1, onde: 'chefe', fala: 'Fechei minha serralheria com grade e solda, e o chefe arrombou mesmo assim. Derruba ele comigo.', dica: 'Entrincheirado perto do chefe da Lapa: vença o chefe.' },
  desafios: [
    { id: 'biu_brutos', nome: 'Arremessar 10 brutamontes', stat: 'arremessoGrande', meta: 10, tier: 0 },
    { id: 'biu_queima', nome: 'Queimar 40 zumbis no maçarico', stat: 'queimados', meta: 40, tier: 0 },
    { id: 'biu_trator', nome: '10 esmagamentos na borda', stat: 'wallSplats', meta: 10, tier: 0 },
    { id: 'biu_bloqueio', nome: 'Aguentar 30 golpes no bloqueio', stat: 'bloqueios', meta: 30, tier: 1 },
    { id: 'biu_portao', nome: '20 zumbis tontos na grade', stat: 'gradeStun', meta: 20, tier: 1 },
    { id: 'biu_lapa', nome: 'Vencer a Lapa sem usar o bloqueio', stat: 'lapaSemBloqueio', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'biu_padrao', nome: 'Avental de couro', paleta: 'avental marrom, óculos de solda', unlock: { tipo: 'inicial' } },
  ],
  // tudo exclusivo (art-src/kits/biu.js), kf:1
  anims: {
    bMarLat: N(7), bMarCima: N(7), bBigorna: N(8), bCargaHold: N(4), bFaisca: N(8), trator: N(6), macarico: N(4), bMarretaCai: N(5),
    bSismica: N(7), prensa: N(6), arremBigorna: N(7), arremCostas: N(7), bloqueio: N(3), bContra: N(6), spFaiscas: N(8), spPortao: N(8),
    spForja: N(8), biuEntra: N(6),
  },
  budget: 150,
};
