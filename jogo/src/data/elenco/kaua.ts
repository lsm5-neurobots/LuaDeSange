// KAUÃ GINGADO, capoeirista (aéreo / acrobata): pulo duplo, cadeia aérea de 3, agarrão no ar. DESIGN-ELENCO.md 2.4.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N, R } from './shared';

export const KAUA: CharDef = {
  id: 'kaua', nome: 'Kauã Gingado', oficio: 'capoeirista', genero: 'm', rig: 'capo', arquetipo: 'Aéreo / acrobata',
  resumo: 'Joga a luta para o alto: pulo duplo, juggle longo e o Aú que troca de lado.',
  stars: { vida: 2, forca: 3, vel: 5, alc: 3, focus: 4 },
  kit: {
    basic: cadeia([
      mv('kB1', 'basic', 'Armada', 'gArmada', CMD.basic, { ms: [110, 40, 90], hits: [hit(3, 0.8, ['push'], { reach: 50 })], ai: ai(['perto'], 3, [0, 50]) }),
      mv('kB2', 'basic', 'Queixada', 'gQueixada', CMD.basic, { ms: [60, 30, 70], hits: [hit(3, 0.7, ['push'], { reach: 48 })], ai: ai(['perto'], 2, [0, 48]) }),
      mv('kB3', 'basic', 'Ponteira', 'gPonteira', CMD.basic, { ms: [60, 30, 70], hits: [hit(3, 0.7, ['push'], { reach: 52 })], ai: ai(['perto'], 2, [0, 52]) }),
      mv('kB4', 'basic', 'Meia-lua de frente', 'gMeiaLua', CMD.basic, { ms: [100, 40, 110], hits: [hit(3, 1, ['push'], { reach: 56 })], ai: ai(['perto'], 2, [0, 56]) }),
      mv('kB5', 'basic', 'Martelo rodado', 'martelo', CMD.basic, {
        desc: 'Ritmo de berimbau: o 5º manda longe.', ms: [90, 50, 180], hits: [hit(3, 1.8, ['farFin'], { reach: 58, heavy: true, elem: true })], ai: ai(['perto'], 2, [0, 58]),
        variants: { n1a: { desc: 'Manda longe.' }, n1b: { desc: 'Lança (para emendar no ar).', hits: [hit(3, 1.6, ['launch'], { reach: 58, heavy: true, elem: true })] } },
      }),
    ]),
    charge: mv('kCharge', 'charge', 'Benção', 'bencao', CMD.charge, {
      desc: 'Chute de sola que manda longe; nível 2 atravessa 2 alvos.', ms: [80, 50, 170], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'chargeHold' },
      hits: [hit(3, 2.2, ['farCharge'], { reach: 54, heavy: true })], ai: ai(['perto'], 2, [0, 54]),
      variants: { n3a: { desc: 'Atravessa 3 alvos.' }, n3b: { desc: 'Lança em vez de mandar longe.', hits: [hit(3, 2, ['launchHi'], { reach: 54 })] } },
    }),
    sprint: mv('kSprint', 'sprint', 'Rasteira correndo', 'rasteiraRun', CMD.sprint, {
      desc: 'Derruba a fila e passa por baixo de projéteis.', ms: [40, 180, 120], self: { ifrProj: [40, 220], dx: 70 },
      hits: [hit(2, 1.1, ['knock'], { reach: 30, pierce: Infinity })], ai: ai(['linha', 'longe'], 1, [30, 100]),
    }),
    unique: mv('kUnique', 'unique', 'Aú', 'au', CMD.unique, {
      desc: 'Estrela por cima do zumbi, chute lá de cima, cai do outro lado.', ms: [70, 80, 110], cd: 4,
      self: { ifr: [70, 230], moveTo: 'behindTarget' }, hits: [hit(3, 1.3, ['knock'], { reach: 48 })], ai: ai(['cercado', 'perto'], 2, [0, 48]),
      variants: { n0a: { desc: '2 aús seguidos.' }, n0b: { desc: 'Deixa um rastro que atordoa.', hits: [hit(3, 1.3, ['knock', 'stun'], { reach: 48, stun: 0.6 })] } },
    }),
    air: cadeia([
      mv('kA1', 'air', 'Chapéu de couro', 'airChapeu', CMD.air, { ms: [50, 30, 70], hits: [hit(2, 0.8, ['juggle'], { reach: 50, air: true })], ai: ai(['noAr'], 3, [0, 50]) }),
      mv('kA2', 'air', 'Armada no ar', 'airArmada', ['J'], { ms: [50, 30, 70], hits: [hit(2, 0.8, ['juggle'], { reach: 50, air: true })], ai: ai(['noAr'], 2, [0, 50]) }),
      mv('kA3', 'air', 'Parafuso', 'airParafuso', ['J'], { ms: [70, 40, 110], hits: [hit(2, 1.3, ['spike'], { reach: 50, air: true, elem: true })], ai: ai(['noAr'], 2, [0, 50]) }),
    ]),
    doubleJump: mv('kMortal', 'doubleJump', 'Mortal', 'mortal', CMD.doubleJump, {
      desc: 'Segundo pulo (+40 de altura), recarrega 1 golpe aéreo.', ms: [0, 250, 0], ai: ai(['noAr'], 1, [0, 60]),
      variants: { n5a: { desc: 'Recarrega 2 golpes aéreos.' }, n5b: { desc: 'O mortal chuta quem está em cima.', hits: [hit(2, 0.6, ['juggle'], { around: 30, air: true })] } },
    }),
    dive: mv('kDive', 'dive', 'Pisão de calcanhar', 'pisao', CMD.dive, { desc: 'Quica e relança fraco (o juggle continua).', ms: [80, 60, 160], hits: [hit(3, 1.5, ['bounce', 'juggle'], { around: 40 })], ai: ai(['noAr'], 1, [0, 40]) }),
    launch: mv('kLaunch', 'launch', 'Meia-lua de compasso', 'compasso', CMD.launch, { ms: [80, 40, 120], hits: [hit(3, 1.1, ['launchHi'], { reach: 50 })], ai: ai(['perto', 'juggleLider'], 3, [0, 50]) }),
    grab: {
      take: mv('kGrab', 'grabTake', 'Tesoura', 'tesoura', CMD.grabTake, { desc: 'Prende com as pernas.', ms: [70, 0, 110], ai: ai(['tonto'], 1, [0, 30]) }),
      takeAir: mv('kGrabAr', 'grabTake', 'Tesoura aérea', 'tesouraAr', CMD.grabTakeAir, { desc: 'Agarra no ar e crava.', hits: [hit(4, 1.5, ['spike'], { reach: 30, air: true })], ai: ai(['noAr'], 1, [0, 30]) }),
      pummel: mv('kPummel', 'grabPummel', 'Aperto de tesoura', 'tesoura', CMD.pummel, { hits: [hit(2, 0.5, []), hit(4, 0.5, []), hit(6, 0.5, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('kThrowF', 'throw', 'Tesoura solta', 'tesouraSolta', CMD.throwF, { hits: [hit(3, 1.2, ['farFin'])], ai: ai(['tonto'], 1, [0, 30]) }),
        d: mv('kThrowD', 'throw', 'Tesoura no chão', 'tesoura', CMD.throwD, { hits: [hit(6, 1.3, ['knock', 'bounce'])], ai: ai(['tonto'], 1, [0, 30]) }),
      },
    },
    dodge: mv('kDodge', 'dodge', 'Cocorinha', 'cocorinha', CMD.dodge, { desc: 'Abaixa (0,3 s invencível); J logo depois = Rabo de arraia.', self: { ifr: [0, 300], dx: 0 }, ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('kSpRoda', 'spU', 'Roda de Capoeira', 'au', CMD.spU, { desc: 'Aús atravessando a faixa: 6 acertos.', ms: [100, 600, 150], focus: SP_FOCUS.spU, hits: [hit(3, 0.6, ['push'], { reach: 48, tick: 0.1, pierce: Infinity })], hook: 'rodaLaco', ai: ai(['linha'], 2, [0, 200]) }),
      mv('kSpBerimbau', 'spI', 'Berimbau Chamando', 'berimbau', CMD.spI, {
        desc: 'Zumbis em volta flutuam 1,5 s (juggle de graça para a dupla).', ms: [150, 1500, 100], focus: SP_FOCUS.spI,
        hits: [hit(3, 0.4, ['float'], { around: 90, dur: 1.5 })], ai: ai(['cercado', 'juggleLider'], 2, [0, 90]),
        variants: { n4a: { desc: 'Flutuam 2,5 s.' }, n4b: { desc: 'Raio +30%.', hits: [hit(3, 0.4, ['float'], { around: 117, dur: 1.5 })] } },
      }),
      mv('kSpParafuso', 'spO', 'Parafuso Lunar', 'spParafuso', CMD.spO, { desc: 'Sobe em espiral levando todos e crava no chão.', ms: [200, 700, 250], focus: SP_FOCUS.spO, hits: [hit(3, 0.5, ['launch'], { around: 80, tick: 0.14 }), hit(8, 2.5, ['spike'], { around: 80 })], ai: ai(['cercado', 'chefe'], 3, [0, 80]) }),
    ],
    assist: mv('kAssist', 'assist', 'Assist: Aú', 'au', CMD.assist, { self: { moveTo: 'behindTarget' }, hits: [hit(3, 1.1, ['knock'], { reach: 48 })], ai: ai(['juggleLider'], 0, [0, 48]) }),
    extras: [
      mv('kRabo', 'extra', 'Rabo de arraia', 'raboArraia', ['L', 'J'], {
        desc: 'Contra-ataque até 150 ms depois da cocorinha.', ms: [40, 40, 140], hits: [hit(3, 1.6, ['farFin'], { reach: 50 })], ai: ai(['perto'], 1, [0, 50]),
        variants: { n2a: { desc: 'Janela do rabo de arraia +100 ms.' }, n2b: { desc: 'Rabo de arraia lança.', hits: [hit(3, 1.5, ['launch'], { reach: 50 })] } },
      }),
    ],
    passive: { nome: 'Ginga', desc: 'Cada golpe no ar reduz em 10% a própria gravidade (até 40%); combo ≥ 20 dá +10% de velocidade.' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Pés descalços', incomum: 'Pés calejados', raro: 'Pés de mestre', lunar: 'Pés da Lua' },
    modelos: [
      { id: 'pes', nome: 'Pés descalços', desc: 'Pés descalços: o kit padrão do Kauã.', nivel: 0, planta: null },
      { id: 'guizos', nome: 'Tornozeleira de guizos', desc: 'Tornozeleira de guizos: os chutes aéreos dão Faísca.', elem: 'faisca', nivel: 1, planta: { mapa: 'marco_zero' } },
      { id: 'corda', nome: 'Corda de berimbau', desc: 'Corda de berimbau no tornozelo: +1 golpe no ar (cadeia de 4).', nivel: 2, planta: { mapa: 'marco_zero' }, patch: { kA3: { chain: { next: 'kA3', win: [110, 330] } } } },
      { id: 'abada_lunar', nome: 'Abadá Lunar', desc: 'Abadá carmim da Lua: elemento Lunar e Mortal duplo (2 pulos extras).', elem: 'lunar', nivel: 3, planta: { mapa: 'marco_zero', lunar: true }, patch: { kMortal: { charges: 2 } } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'kUnique', a: '2 aús seguidos', b: 'Aú que deixa rastro que atordoa' },
    { nv: 3, alvo: 'kB5', a: 'Martelo manda longe', b: 'Martelo lança' },
    { nv: 5, alvo: 'kRabo', a: 'Janela do rabo de arraia +100 ms', b: 'Rabo de arraia lança' },
    { nv: 6, alvo: 'kCharge', a: 'Benção atravessa 3', b: 'Benção lança' },
    { nv: 7, alvo: 'kSpBerimbau', a: 'Flutuam 2,5 s', b: 'Raio +30%' },
    { nv: 9, alvo: 'kMortal', a: 'Recarrega 2 golpes aéreos', b: 'Mortal chuta' },
  ],
  passivaEquipe: undefined,
  unlock: { mapa: 'marco_zero', ordem: 1, onde: 'meio', fala: 'Ô parceiro! Aquele bicho grande lá na frente pegou minha roda. Derruba ele que eu jogo do teu lado.', dica: 'Pede ajuda no meio do Marco Zero: vença o chefe.' },
  desafios: [
    { id: 'kaua_juggle5', nome: '10 juggles de 5+ golpes', stat: 'juggle5', meta: 10, tier: 0 },
    { id: 'kaua_aus', nome: '30 Aús que acertam', stat: 'uniqueHit', meta: 30, tier: 0 },
    { id: 'kaua_rabo', nome: '15 Rabos de arraia', stat: 'contraAtaques', meta: 15, tier: 0 },
    { id: 'kaua_noar', nome: '20 s seguidos sem tocar o chão numa arena', stat: 'tempoArMax', meta: 20, tier: 1 },
    { id: 'kaua_berimbau', nome: 'Berimbau com 6 zumbis flutuando', stat: 'floatMax', meta: 6, tier: 1 },
    { id: 'kaua_chefe_ar', nome: 'Vencer um chefe só com golpes aéreos', stat: 'chefeSoAr', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'kaua_padrao', nome: 'Calça de roda', paleta: 'abadá branco, cordão verde', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    martelo: { q: 7, o: 'R' }, au: { q: 8, o: 'R' }, chargeHold: R.chargeHold,
    gArmada: N(6), gQueixada: N(6), gPonteira: N(6), gMeiaLua: N(6), bencao: N(7), rasteiraRun: N(6),
    airChapeu: N(5), airArmada: N(5), airParafuso: N(5), mortal: N(5), pisao: N(6), compasso: N(7),
    tesoura: N(7), tesouraAr: N(7), tesouraSolta: N(6), cocorinha: N(4), raboArraia: N(6), berimbau: N(6), spParafuso: N(10),
  },
  budget: 150,
};
