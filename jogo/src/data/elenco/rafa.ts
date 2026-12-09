// RAFA LÂMINA (novo): bruiser de espada, alcance médio. Rig: recruta_base + cfg nova (art-src/hub/espadachim.js),
// kit de anims em art-src/kits/rafa.js. Ficha em RECRUTAS-NOVOS.md. Golpes pesados de arco largo; os especiais flertam
// com a onda de corte, o tornado de três lâminas e o modo despertado (nome e visual nossos).
// Ganchos (onda do Corte Lunar, tornado, Despertar Carmim, passiva Fio da Lua) em src/expedition/kits/rafa.ts.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const RAFA: CharDef = {
  id: 'rafa', nome: 'Rafa Lâmina', oficio: 'espadachim', genero: 'm', rig: 'espadachim', arquetipo: 'Bruiser de espada',
  resumo: 'Espadão quase do tamanho dele: cortes largos e uma onda vermelha que corre a faixa.',
  stars: { vida: 3, forca: 5, vel: 3, alc: 4, focus: 3 },
  kit: {
    basic: cadeia([
      mv('rB1', 'basic', 'Corte largo', 'rCorte1', CMD.basic, { ms: [140, 50, 190], hits: [hit(2, 1, ['push'], { reach: 54 })], ai: ai(['perto'], 2, [0, 54]) }),
      mv('rB2', 'basic', 'Corte de volta', 'rCorte2', CMD.basic, { ms: [130, 50, 180], hits: [hit(2, 1.1, ['push'], { reach: 54 })], ai: ai(['perto'], 2, [0, 54]) }),
      mv('rB3', 'basic', 'Racha-crânio', 'rCorte3', CMD.basic, {
        desc: 'Pula e desce o espadão: manda longe.', ms: [230, 60, 270], hits: [hit(3, 1.9, ['knock', 'farFin'], { reach: 58, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 58]),
      }),
    ]),
    charge: mv('rCharge', 'charge', 'Queda do espadão', 'rErgueRel', CMD.charge, {
      desc: 'Ergue o espadão (a lâmina acende) e desce com tudo: manda longe.', ms: [110, 50, 260], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'rErgueHold' },
      hits: [hit(3, 2.4, ['knock', 'farCharge'], { reach: 60, heavy: true, elem: true })], ai: ai(['perto', 'linha'], 3, [0, 60]),
      variants: {
        n0a: { desc: 'No nível 2 também solta uma onda pequena de Corte Lunar.' },
        n0b: { desc: 'O golpe deixa tonto por 1 s.', hits: [hit(3, 2.4, ['push', 'stun'], { reach: 60, heavy: true, stun: 1, elem: true })] },
      },
    }),
    sprint: mv('rSprint', 'sprint', 'Investida cortante', 'rInvestida', CMD.sprint, {
      desc: 'Vem arrastando o espadão e corta passando: derruba.', ms: [110, 50, 190], hits: [hit(2, 1.4, ['knock'], { reach: 58, heavy: true, pierce: 4 })], ai: ai(['linha', 'longe'], 2, [30, 140]),
    }),
    unique: mv('rUnique', 'unique', 'Estocada que atravessa', 'rEstocada', CMD.unique, {
      desc: 'Encolhe e passa pelo meio da fila com a ponta do espadão.', ms: [170, 120, 220], cd: 5, self: { dx: 70, ifr: [0, 300] },
      hits: [hit(3, 1.2, ['push'], { reach: 80, pierce: Infinity })], ai: ai(['linha', 'perto'], 2, [0, 90]),
      variants: {
        n1a: { desc: '2 estocadas antes da recarga.', charges: 2 },
        n1b: { desc: 'Estocada longa: anda 110 e alcança 100.', self: { dx: 110, ifr: [0, 320] }, hits: [hit(3, 1.2, ['push'], { reach: 100, pierce: Infinity })] },
      },
    }),
    air: [mv('rA1', 'air', 'Corte aéreo', 'rAereo', CMD.air, { ms: [60, 40, 160], hits: [hit(2, 1, ['push'], { reach: 56, heavy: true })], ai: ai(['noAr'], 2, [0, 56]) })],
    dive: mv('rDive', 'dive', 'Espadão cravado', 'rCrava', CMD.dive, { desc: 'Cai com a ponta pra baixo e crava no chão.', ms: [70, 0, 150], hits: [hit(3, 1.5, ['knock', 'bounce'], { around: 42, heavy: true, elem: true })], ai: ai(['cercado'], 1, [0, 42]) }),
    launch: mv('rLaunch', 'launch', 'Corte lua alta', 'rLanca', CMD.launch, { ms: [80, 0, 160], hits: [hit(3, 1.1, ['launch'], { reach: 50 })], ai: ai(['perto', 'juggleLider'], 2, [0, 50]) }),
    grab: {
      take: mv('rGrab', 'grabTake', 'Pela gola', 'rAgarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('rPummel', 'grabPummel', 'Pomo na cara', 'rAgarra', CMD.pummel, { hits: [hit(3, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('rThrowF', 'throw', 'Corte de saída', 'rCorteSaida', CMD.throwF, { desc: 'Empurra e manda longe com um corte largo.', hits: [hit(3, 0.8, ['push'])], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('rThrowB', 'throw', 'Por cima do ombro', 'rJogaTras', CMD.throwB, { desc: 'Levanta pela gola e joga por cima do ombro.', hits: [hit(4, 0.7, ['push'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('rDodge', 'dodge', 'Passo de sombra', 'rPasso', CMD.dodge, {
      desc: 'Abaixa e desliza rente: 50 à frente (ou atrás com ←).', self: { ifr: [0, 250], dx: 50 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: {
        n2a: { desc: 'Passo de 80.', self: { ifr: [0, 260], dx: 80 } },
        n2b: { desc: 'Corta ao sair do passo.', hits: [hit(2, 0.8, ['push'], { reach: 54 })] },
      },
    }),
    specials: [
      mv('rSpLunar', 'spU', 'Corte Lunar', 'spCorteLunar', CMD.spU, {
        desc: 'Corte de cima que solta uma lua crescente vermelha: ela cresce e corre a faixa atravessando todo mundo.', ms: [500, 120, 310], focus: SP_FOCUS.spU, hook: 'rafaCorteLunar',
        ai: ai(['linha', 'longe'], 3, [0, 300]),
        variants: { n3a: { desc: 'Solta duas ondas seguidas.' }, n3b: { desc: 'Onda gigante: maior e 50% mais forte.' } },
      }),
      mv('rSpTornado', 'spI', 'Tornado de Três Lâminas', 'spTornado', CMD.spI, {
        desc: 'Gira com o espadão e duas lâminas de energia: puxa e corta em volta; termina jogando pra cima.', ms: [150, 1400, 350], focus: SP_FOCUS.spI, hook: 'rafaTornado',
        hits: [hit(1, 0.45, ['pull'], { around: 56, tick: 0.2 }), hit(6, 1.5, ['launch'], { around: 64, heavy: true })], ai: ai(['cercado'], 3, [0, 60]),
        variants: { n4a: { desc: 'Puxa de 50% mais longe.' }, n4b: { desc: 'Gira por 2,2 s.', ms: [150, 2200, 350] } },
      }),
      mv('rSpDespertar', 'spO', 'Despertar Carmim', 'spDespertar', CMD.spO, {
        desc: '8 s despertado: aura vermelha e preta, +25% de dano e todo finalizador solta um Corte Lunar.', ms: [650, 100, 360], focus: SP_FOCUS.spO, hook: 'rafaDespertar',
        hits: [hit(5, 1.6, ['knock'], { around: 70, heavy: true })], ai: ai(['cercado', 'chefe'], 3, [0, 300]),
        variants: { n5a: { desc: 'Dura 12 s.' }, n5b: { desc: 'Ao despertar, cura 15% da vida.' } },
      }),
    ],
    assist: mv('rAssist', 'assist', 'Assist: investida cortante', 'rInvestida', CMD.assist, { hits: [hit(2, 1.2, ['knock'], { reach: 58, pierce: 4 })], ai: ai(['juggleLider'], 0, [0, 140]) }),
    passive: { nome: 'Fio da Lua', desc: 'A cada 10 acertos, o próximo finalizador solta uma meia-lua pequena.' },
  },
  arma: {
    peso: 'pesada',
    nomes: { comum: 'Espadão enferrujado', incomum: 'Espadão afiado', raro: 'Espadão temperado', lunar: 'Espadão da Lua' },
    modelos: [
      { id: 'enferrujado', nome: 'Espadão enferrujado', desc: 'O espadão que o Rafa achou na noite da Lua: ferrugem, dentes no fio e cabo de bandagem.', nivel: 0, planta: null },
      { id: 'cosplay', nome: 'Espadão de cosplay reforçado', desc: 'O prop do cosplay com uma tira de aço rebitada no fio: +10 de alcance nos cortes do combo.', nivel: 1, planta: { mapa: 'pelourinho' } },
      { id: 'faisca', nome: 'Lâmina Faísca', desc: 'Lâmina escura com bobina de cobre e pilha na guarda: os golpes fortes dão choque.', elem: 'faisca', nivel: 2, planta: { mapa: 'pelourinho' } },
      { id: 'lua_rubra', nome: 'Lâmina da Lua Rubra', desc: 'Lâmina carmim com uma meia-lua vazada: o Corte Lunar sai 30% maior e os golpes fortes têm o poder da Lua.', elem: 'lunar', nivel: 3, planta: { mapa: 'pelourinho', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'rCharge', a: 'Nível 2 solta uma onda pequena', b: 'Deixa tonto por 1 s' },
    { nv: 3, alvo: 'rUnique', a: '2 estocadas antes da recarga', b: 'Estocada mais longa' },
    { nv: 5, alvo: 'rDodge', a: 'Passo de 80', b: 'Corta ao sair do passo' },
    { nv: 6, alvo: 'rSpLunar', a: 'Duas ondas seguidas', b: 'Onda gigante' },
    { nv: 7, alvo: 'rSpTornado', a: 'Puxa de mais longe', b: 'Gira por 2,2 s' },
    { nv: 9, alvo: 'rSpDespertar', a: 'Dura 12 s', b: 'Cura 15% ao despertar' },
  ],
  unlock: { mapa: 'pelourinho', ordem: 2, onde: 'chefe', fala: 'Achei esse espadão de verdade no meio do Pelourinho! Me ajuda a derrubar aquele chefe que eu luto do teu lado.', dica: 'Perto do chefe do Pelourinho, com um espadão nas costas: vença o chefe de novo.' },
  desafios: [
    { id: 'rafa_onda5', nome: '1 Corte Lunar que pega 5 zumbis', stat: 'ondaMax', meta: 5, tier: 0 },
    { id: 'rafa_ondas', nome: '60 acertos de onda', stat: 'ondaHit', meta: 60, tier: 0 },
    { id: 'rafa_estocada', nome: 'Estocada que atravessa 3 zumbis', stat: 'estocadaMax', meta: 3, tier: 0 },
    { id: 'rafa_tornado', nome: 'Tornado que puxa 6 zumbis', stat: 'tornadoMax', meta: 6, tier: 1 },
    { id: 'rafa_despertar', nome: '15 abates num Despertar Carmim', stat: 'despertarAbates', meta: 15, tier: 1 },
    { id: 'rafa_chefe', nome: 'Vencer um chefe despertado', stat: 'chefeDespertado', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'rafa_padrao', nome: 'Cosplayer', paleta: 'sobretudo preto rasgado, cachecol vermelho, cabelo espetado de pontas vermelhas', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    rCorte1: N(5), rCorte2: N(5), rCorte3: N(6), rErgueHold: N(3), rErgueRel: N(6), rInvestida: N(5), rEstocada: N(6), rAereo: N(5),
    rCrava: N(5), rLanca: N(6), rAgarra: N(6), rCorteSaida: N(6), rJogaTras: N(6), rPasso: N(4), spCorteLunar: N(8), spTornado: N(8), spDespertar: N(8),
  },
  budget: 150,
};
