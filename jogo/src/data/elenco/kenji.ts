// KENJI RONIN (novo): samurai de contra-ataque e precisão. Rig: recruta_base + cfg nova (art-src/hub/samurai.js).
// A katana mora na bainha da cintura: todo golpe começa no saque e termina guardando a lâmina. RECRUTAS-NOVOS.md.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const KENJI: CharDef = {
  id: 'kenji', nome: 'Kenji Ronin', oficio: 'samurai', genero: 'm', rig: 'samurai', arquetipo: 'Contra-ataque / precisão',
  resumo: 'Ex-sushiman de katana na cintura: corta no saque, apara e devolve o golpe.',
  stars: { vida: 3, forca: 4, vel: 3, alc: 3, focus: 3 },
  kit: {
    basic: cadeia([
      mv('keB1', 'basic', 'Saque lateral', 'kCorte1', CMD.basic, { desc: 'A katana sai da bainha num corte reto.', ms: [60, 30, 80], hits: [hit(2, 1, ['push'], { reach: 50, elem: true })], ai: ai(['perto'], 2, [0, 50]) }),
      mv('keB2', 'basic', 'Corte de cima', 'kCorte2', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 1, ['push'], { reach: 52, elem: true })], ai: ai(['perto'], 2, [0, 52]) }),
      mv('keB3', 'basic', 'Corte de baixo', 'kCorte3', CMD.basic, { desc: 'Corte que sobe, sacode o sangue da lâmina e guarda a katana.', ms: [80, 40, 160], hits: [hit(2, 1.8, ['farFin'], { reach: 54, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 54]) }),
    ]),
    charge: mv('keCharge', 'charge', 'Saque que atravessa', 'kSaque', CMD.charge, {
      desc: 'Segura em postura de saque e solta um corte que atravessa até 3 zumbis.', ms: [60, 60, 160], hold: { min: 0.35, loopAnim: 'kPostura' },
      hits: [hit(2, 2, ['knock'], { reach: 70, pierce: 3, heavy: true, elem: true })], ai: ai(['linha', 'perto'], 3, [20, 70]),
      variants: {
        n1a: { desc: 'Atravessa todos na linha.', hits: [hit(2, 2, ['knock'], { reach: 70, pierce: Infinity, heavy: true, elem: true })] },
        n1b: { desc: 'Alcance +40%.', hits: [hit(2, 2, ['knock'], { reach: 98, pierce: 3, heavy: true, elem: true })] },
      },
    }),
    sprint: mv('keSprint', 'sprint', 'Estocada correndo', 'kInvestida', CMD.sprint, {
      ms: [60, 70, 110], hits: [hit(2, 1.4, ['knock'], { reach: 56 })], ai: ai(['linha', 'longe'], 1, [30, 100]),
      variants: {
        n3a: { desc: 'Atravessa 2 zumbis.', hits: [hit(2, 1.4, ['knock'], { reach: 56, pierce: 2 })] },
        n3b: { desc: 'Termina em lançador.', hits: [hit(2, 1.4, ['launch'], { reach: 56 })] },
      },
    }),
    unique: mv('keUnique', 'unique', 'Iai Relâmpago', 'kIai', CMD.unique, {
      desc: 'Atravessa o alvo e aparece atrás dele já guardando a katana; o corte acerta um instante depois.', ms: [80, 160, 440], cd: 4,
      self: { moveTo: 'behindTarget', ifr: [0, 300] }, hook: 'iaiAtras', hits: [hit(6, 1.9, ['knock'], { reach: 60, heavy: true, elem: true })], ai: ai(['perto', 'chefe'], 2, [0, 90]),
      variants: {
        n0a: { desc: 'O corte atordoa por 1 s.', hits: [hit(6, 1.9, ['knock', 'stun'], { reach: 60, heavy: true, elem: true, stun: 1 })] },
        n0b: { desc: 'O corte pega todo mundo em volta.', hits: [hit(6, 1.9, ['knock'], { around: 50, heavy: true, elem: true })] },
      },
    }),
    air: [mv('keA1', 'air', 'Corte no ar', 'kAereo', CMD.air, { hits: [hit(2, 1, ['juggle'], { reach: 50, air: true })], ai: ai(['noAr'], 2, [0, 50]) })],
    dive: mv('keDive', 'dive', 'Queda da lâmina', 'kMergulho', CMD.dive, { desc: 'Desce cravando a katana no chão.', ms: [70, 0, 150], hits: [hit(3, 1.6, ['knock'], { around: 40 })], ai: ai(['noAr', 'cercado'], 1, [0, 40]) }),
    launch: mv('keLaunch', 'launch', 'Corte que sobe', 'kLancador', CMD.launch, { ms: [80, 0, 140], hits: [hit(2, 1.1, ['launch'], { reach: 48 })], ai: ai(['perto', 'juggleLider'], 2, [0, 48]) }),
    grab: {
      take: mv('keGrab', 'grabTake', 'Pega pela gola', 'kAgarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('kePummel', 'grabPummel', 'Pomo da katana', 'kAgarra', CMD.pummel, { desc: 'Bate com o cabo da katana.', hits: [hit(4, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('keThrowF', 'throw', 'Empurra e corta', 'kArremesso', CMD.throwF, { hits: [hit(3, 0.8, ['knock'])], ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('keThrowB', 'throw', 'Joga pra trás', 'kJogaTras', CMD.throwB, { hits: [hit(4, 0.8, ['knock'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('keDodge', 'dodge', 'Aparar', 'kAparar', CMD.dodge, {
      desc: 'Ergue a katana por 350 ms: se apanhar, anula o dano e contra-ataca na hora (contra-ataque perfeito). J logo depois = contra-ataque.',
      ms: [0, 350, 120], self: { block: 1 }, hook: 'aparar', ai: ai(['perto', 'chefe'], 2, [0, 40]),
      variants: {
        n2a: { desc: 'Janela de 500 ms.', ms: [0, 500, 120] },
        n2b: { desc: 'Aparar perfeito cura 3% da vida.' },
      },
    }),
    specials: [
      mv('kSpIai', 'spU', 'Iai Relâmpago em Linha', 'kSpIai', CMD.spU, {
        desc: 'Dispara pela faixa atravessando todo mundo; guarda a katana e os cortes acertam todos de uma vez.', ms: [130, 180, 600], focus: SP_FOCUS.spU,
        self: { dx: 170 }, hook: 'iaiLinha', ai: ai(['linha', 'longe'], 2, [0, 170]),
      }),
      mv('kSpPetalas', 'spI', 'Mil Pétalas', 'kSpPetalas', CMD.spI, {
        desc: 'A lâmina vira pétalas cortantes que giram em volta dele por 5 s; ele anda e ataca.', ms: [200, 300, 300], focus: SP_FOCUS.spI,
        hook: 'milPetalas', hits: [hit(3, 0.6, [], { around: 64 })], ai: ai(['cercado'], 2, [0, 64]),
        variants: { n4a: { desc: 'Raio +50%.' }, n4b: { desc: 'Dura 8 s.' } },
      }),
      mv('kSpDragao', 'spO', 'Voo do Dragão Celeste', 'kSpDragao', CMD.spO, {
        desc: 'A tela escurece, ele puxa os zumbis e solta o saque supremo: um corte gigante em arco que lança todos.', ms: [500, 250, 700], focus: SP_FOCUS.spO,
        hook: 'vooDragao', hits: [hit(6, 3, ['launch'], { around: 400, pierce: Infinity, heavy: true, elem: true })], ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: {
          n5a: { desc: 'Dano +30%.', hits: [hit(6, 3.9, ['launch'], { around: 400, pierce: Infinity, heavy: true, elem: true })] },
          n5b: { desc: 'Quem sobra fica lento por 4 s.', hits: [hit(6, 3, ['launch', 'slow'], { around: 400, pierce: Infinity, heavy: true, elem: true, dur: 4 })] },
        },
      }),
    ],
    assist: mv('keAssist', 'assist', 'Assist: saque de passagem', 'kSaque', CMD.assist, { hits: [hit(2, 1.4, ['knock'], { reach: 70, pierce: 3 })], ai: ai(['juggleLider'], 0, [0, 70]) }),
    extras: [mv('kContra', 'extra', 'Contra-ataque', 'kContra', ['L', 'J'], { desc: 'Depois de aparar: corte de saque que manda longe.', ms: [40, 40, 140], hits: [hit(2, 2, ['farFin'], { reach: 56, heavy: true, elem: true })], ai: ai(['perto'], 1, [0, 56]) })],
    passive: { nome: 'Bushido', desc: 'Contra-ataque perfeito (depois de aparar um golpe) é crítico garantido.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Katana de cozinha', incomum: 'Katana afiada', raro: 'Katana de aço', lunar: 'Katana da Lua' },
    modelos: [
      { id: 'cozinha', nome: 'Katana de cozinha', desc: 'Lâmina de faca de sushi com cabo de madeira: a katana padrão do Kenji.', nivel: 0, planta: null },
      { id: 'bambu', nome: 'Katana de bambu', desc: 'Leve, de bambu com nós: o Iai Relâmpago recarrega em 2,5 s.', nivel: 1, planta: { mapa: 'olinda' }, patch: { keUnique: { cd: 2.5 } } },
      { id: 'faisca', nome: 'Katana de aço faísca', desc: 'Aço forjado que solta faíscas: os cortes eletrizam (Faísca).', elem: 'faisca', nivel: 2, planta: { mapa: 'olinda' } },
      { id: 'lunar', nome: 'Katana Lunar', desc: 'Lâmina carmim da Lua: os cortes queimam com a Lua e o contra-ataque cura 5% da vida.', elem: 'lunar', nivel: 3, planta: { mapa: 'olinda', lunar: true }, patch: { kContra: { self: { heal: 0.05 } } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'keUnique', a: 'O Iai atordoa 1 s', b: 'O Iai pega em volta' },
    { nv: 3, alvo: 'keCharge', a: 'Saque atravessa todos', b: 'Saque com +40% de alcance' },
    { nv: 5, alvo: 'keDodge', a: 'Aparar por 500 ms', b: 'Aparar perfeito cura 3%' },
    { nv: 6, alvo: 'keSprint', a: 'Estocada atravessa 2', b: 'Estocada lança' },
    { nv: 7, alvo: 'kSpPetalas', a: 'Pétalas +50% de raio', b: 'Pétalas duram 8 s' },
    { nv: 9, alvo: 'kSpDragao', a: 'Dragão com +30% de dano', b: 'Dragão deixa lento' },
  ],
  unlock: { mapa: 'olinda', ordem: 3, onde: 'chefe', fala: 'Fechei o balcão do sushi e peguei a katana. Derruba aquele monstro comigo!', dica: 'Esperando perto do chefe de Olinda: vença o chefe de novo.' },
  desafios: [
    { id: 'kenji_contras', nome: '15 contra-ataques perfeitos', stat: 'contraPerfeito', meta: 15, tier: 0 },
    { id: 'kenji_iai', nome: '30 acertos de Iai Relâmpago', stat: 'iaiHit', meta: 30, tier: 0 },
    { id: 'kenji_saque', nome: '40 acertos de saque carregado', stat: 'cargaHit', meta: 40, tier: 0 },
    { id: 'kenji_linha', nome: 'Iai em linha que pega 5 zumbis', stat: 'iaiLinhaMax', meta: 5, tier: 1 },
    { id: 'kenji_petalas', nome: '50 acertos de pétala', stat: 'petalaHit', meta: 50, tier: 1 },
    { id: 'kenji_dragao', nome: 'Voo do Dragão com 8 abates', stat: 'dragaoAbates', meta: 8, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'kenji_padrao', nome: 'Ronin', paleta: 'hakama índigo, quimono cru, faixa com lua vermelha', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    kCorte1: N(5), kCorte2: N(5), kCorte3: N(7), kPostura: N(3), kSaque: N(6), kInvestida: N(5), kIai: N(7), kAereo: N(5), kMergulho: N(5),
    kLancador: N(5), kAgarra: N(6), kArremesso: N(6), kJogaTras: N(6), kAparar: N(4), kContra: N(5), kSpIai: N(8), kSpPetalas: N(7), kSpDragao: N(10),
  },
  budget: 150,
};
