// DONA SOCORRO, pedreira (área / controle de chão): ondas de pilão, bate em zumbi caído (OTG). DESIGN-ELENCO.md 2.8.
import type { CharDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

export const SOCORRO: CharDef = {
  id: 'socorro', nome: 'Dona Socorro', oficio: 'pedreira', genero: 'f', rig: 'pedreira', arquetipo: 'Área / controle de chão',
  resumo: 'Ondas pela faixa, muro de taipa e pancada em quem está no chão.',
  stars: { vida: 4, forca: 4, vel: 2, alc: 4, focus: 3 },
  kit: {
    basic: cadeia([
      mv('sB1', 'basic', 'Picaretada', 'sPicH', CMD.basic, { ms: [100, 40, 130], hits: [hit(3, 1, ['push'], { reach: 52, otg: true, elem: true })], ai: ai(['perto', 'caido'], 3, [0, 52]) }),
      mv('sB2', 'basic', 'Picaretada por cima', 'sPicV', CMD.basic, { ms: [100, 40, 130], hits: [hit(4, 1, ['push'], { reach: 52, otg: true, elem: true })], ai: ai(['perto'], 2, [0, 52]) }),
      mv('sB3', 'basic', 'Empurrão de cabo', 'sCabo', CMD.basic, { ms: [100, 40, 130], hits: [hit(2, 1.1, ['push'], { reach: 56, otg: true })], ai: ai(['perto'], 2, [0, 56]) }),
      mv('sB4', 'basic', 'Pilão curto', 'sPilao', CMD.basic, { desc: 'Onda de 60.', ms: [120, 50, 200], hits: [hit(4, 1.6, ['knock'], { reach: 60, pierce: Infinity, otg: true })], ai: ai(['perto', 'linha'], 2, [0, 60]) }),
    ]),
    charge: mv('sCharge', 'charge', 'Pilão', 'sPilaoForte', CMD.charge, {
      desc: 'Onda de choque que corre a faixa e lança; nível 2 = para frente e para trás.', ms: [110, 50, 200], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'sPilaoHold' },
      hits: [hit(4, 1.6, ['launch'], { reach: 200, pierce: Infinity, otg: true })], ai: ai(['linha'], 3, [0, 200]),
      variants: { n0a: { desc: 'Onda +50% de alcance.', hits: [hit(4, 1.6, ['launch'], { reach: 300, pierce: Infinity, otg: true })] }, n0b: { desc: 'Onda lança alto (juggle).', hits: [hit(4, 1.6, ['launchHi'], { reach: 200, pierce: Infinity, otg: true })] } },
    }),
    sprint: mv('sSprint', 'sprint', 'Picareta arrastada', 'arrasta', CMD.sprint, { desc: 'Arrasta faiscando e levanta no fim.', ms: [60, 300, 150], hits: [hit(2, 0.4, ['push'], { reach: 70, tick: 0.1 }), hit(4, 1.4, ['launch'], { reach: 70 })], ai: ai(['linha'], 1, [20, 90]) }),
    unique: mv('sUnique', 'unique', 'Gancho de picareta', 'sGancho', CMD.unique, {
      desc: 'Puxa de longe e emenda uma pancada.', ms: [90, 50, 120], cd: 4, hits: [hit(3, 0.7, ['pull'], { reach: 78 }), hit(6, 1.2, ['knock'], { reach: 40 })], ai: ai(['longe'], 3, [40, 78]),
      variants: { n1a: { desc: 'Puxa 2 alvos.', hits: [hit(3, 0.7, ['pull'], { reach: 78, pierce: 2 }), hit(6, 1.2, ['knock'], { reach: 40 })] }, n1b: { desc: 'Puxa e lança.', hits: [hit(3, 0.7, ['pull'], { reach: 78 }), hit(6, 1.2, ['launch'], { reach: 40 })] } },
    }),
    air: [mv('sA1', 'air', 'Picaretada aérea', 'sAirPic', CMD.air, { ms: [70, 40, 120], hits: [hit(2, 1.1, ['spike'], { reach: 48, air: true })], ai: ai(['noAr'], 2, [0, 48]) })],
    dive: mv('sDive', 'dive', 'Racha o chão', 'sRacha', CMD.dive, {
      desc: 'Crava e deixa uma zona de 3 s que deixa os zumbis lentos (−40%).', ms: [100, 60, 200], hook: 'rachadura', hits: [hit(5, 1.7, ['spike', 'slow'], { around: 48, dur: 3, otg: true })], ai: ai(['cercado'], 2, [0, 48]),
      variants: { n3a: { desc: 'Zona dura 5 s.' }, n3b: { desc: 'Lentidão −60%.' } },
    }),
    launch: mv('sLaunch', 'launch', 'Alavanca', 'alavanca', CMD.launch, {
      desc: 'Enfia a picareta embaixo e lança alto.', ms: [100, 40, 150], hits: [hit(3, 1.2, ['launchHi'], { reach: 46, otg: true })], ai: ai(['perto', 'caido'], 2, [0, 46]),
      variants: { n4a: { desc: 'Lança ainda mais alto.' }, n4b: { desc: 'Lança 2 alvos.', hits: [hit(3, 1.2, ['launchHi'], { reach: 46, otg: true, pierce: 2 })] } },
    }),
    grab: {
      take: mv('sGrab', 'grabTake', 'Saco de cimento', 'ombro', CMD.grabTake, { desc: 'Põe o zumbi no ombro.', ms: [80, 0, 130], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('sPummel', 'grabPummel', 'Sacode', 'ombro', CMD.pummel, { hits: [hit(3, 0.6, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: { f: mv('sThrowF', 'throw', 'Arremesso de cimento', 'arremessoCimento', CMD.throwF, { desc: 'Parábola longa que explode poeira ao cair (around 40, derruba).', hits: [hit(4, 1.4, ['knock'])], spawn: [{ f: 4, proj: { kind: 'arco', vx: 160, vz: 120, g: 400, life: 1, r: 10, m: 1.4, fx: ['knock'], explode: { r: 40, m: 1.2, fx: ['knock'] }, sprite: 'zumbiArremessado' } }], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
        b: mv('sThrowB', 'throw', 'Despejo pra trás', 'despejo', CMD.throwB, { desc: 'Tomba de costas e despeja o zumbi atrás dela.', hits: [hit(3, 1.2, ['behind', 'knock'])], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('sDodge', 'dodge', 'Rolamento pesado', 'sRola', CMD.dodge, { self: { ifr: [0, 200], dx: 45 }, ai: ai(['cercado'], 1, [0, 40]) }),
    specials: [
      mv('sSpMuro', 'spU', 'Muro de Taipa', 'spMuro', CMD.spU, {
        desc: 'Ergue um muro que bloqueia zumbis e projéteis; ao quebrar (ou com U de novo), os tijolos voam (0,8×5).', ms: [150, 5000, 0], focus: SP_FOCUS.spU, hook: 'muro', ai: ai(['longe', 'linha'], 2, [0, 120]),
        variants: { n2a: { desc: 'Muro +5 s.' }, n2b: { desc: 'O muro explode em tijolos ao subir.' } },
      }),
      mv('sSpTerremoto', 'spI', 'Terremoto', 'spTerremoto', CMD.spI, { desc: '3 ondas concêntricas derrubam todo zumbi no chão.', ms: [200, 600, 150], focus: SP_FOCUS.spI, hits: [hit(4, 1.4, ['knock'], { around: 400, otg: true })], ai: ai(['cercado'], 3, [0, 400]) }),
      mv('sSpDesaba', 'spO', 'Desabamento', 'spDesaba', CMD.spO, {
        desc: 'Blocos caem nos 6 zumbis mais perto; zumbi no ar é cravado.', ms: [300, 1500, 200], focus: SP_FOCUS.spO,
        spawn: [{ f: 5, proj: { kind: 'chuva', vx: 0, life: 1.5, r: 14, m: 2, fx: ['knock', 'spike'], n: 6, sprite: 'bloco' } }], ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: '8 blocos.' }, n5b: { desc: 'Os blocos atordoam 1 s.' } },
      }),
    ],
    assist: mv('sAssist', 'assist', 'Assist: onda de pilão', 'sPilaoForte', CMD.assist, { hits: [hit(4, 1.2, ['launch'], { reach: 160, pierce: Infinity, otg: true })], ai: ai(['juggleLider'], 0, [0, 160]) }),
    passive: { nome: 'Pé no chão', desc: 'Bate em zumbi caído (+15% de dano neles); o caído não ganha a invencibilidade de levantar.' },
  },
  arma: {
    peso: 'media',
    nomes: { comum: 'Picareta velha', incomum: 'Picareta de obra', raro: 'Picareta de aço', lunar: 'Picareta da Lua' },
    modelos: [
      { id: 'picareta', nome: 'Picareta', desc: 'Picareta de obra: o kit padrão da Dona Socorro.', nivel: 0, planta: null },
      { id: 'marreta_pedra', nome: 'Marreta de pedra', desc: 'Marreta de pedra bruta: manda mais longe (Peso).', elem: 'peso', nivel: 1, planta: { mapa: 'pelourinho' } },
      { id: 'picareta_longa', nome: 'Picareta longa', desc: 'Picareta de cabo longo: o gancho alcança de 78 para 100.', nivel: 2, planta: { mapa: 'pelourinho' }, patch: { sUnique: { hits: [hit(3, 0.7, ['pull'], { reach: 100 }), hit(6, 1.2, ['knock'], { reach: 40 })] } } },
      { id: 'picareta_lunar', nome: 'Picareta Lunar', desc: 'Picareta carmim da Lua: as ondas viram 2.', elem: 'lunar', nivel: 3, planta: { mapa: 'pelourinho', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'sCharge', a: 'Onda +50% de alcance', b: 'Onda lança alto' },
    { nv: 3, alvo: 'sUnique', a: 'Puxa 2 alvos', b: 'Puxa e lança' },
    { nv: 5, alvo: 'sSpMuro', a: 'Muro +5 s', b: 'Muro explode ao subir' },
    { nv: 6, alvo: 'sDive', a: 'Rachadura dura 5 s', b: 'Lentidão −60%' },
    { nv: 7, alvo: 'sLaunch', a: 'Alavanca mais alta', b: 'Alavanca pega 2' },
    { nv: 9, alvo: 'sSpDesaba', a: '8 blocos', b: 'Blocos atordoam' },
  ],
  passivaEquipe: { pedreira: 0.15 },
  unlock: { mapa: 'pelourinho', ordem: 1, onde: 'meio', fala: 'Levantei metade dessas paredes e não vou deixar bicho nenhum derrubar. Me ajuda com o chefe que eu boto ordem nessa ladeira.', dica: 'Escorando um casarão no meio do Pelourinho: vença o chefe.' },
  desafios: [
    { id: 'socorro_caidos', nome: '30 golpes em caídos', stat: 'otgHits', meta: 30, tier: 0 },
    { id: 'socorro_ganchos', nome: '20 ganchos que puxam', stat: 'pulls', meta: 20, tier: 0 },
    { id: 'socorro_muro', nome: 'Muro bloqueando 15 projéteis', stat: 'muroBloqueios', meta: 15, tier: 0 },
    { id: 'socorro_onda4', nome: 'Uma onda que lança 4 de uma vez', stat: 'ondaMax', meta: 4, tier: 1 },
    { id: 'socorro_lentos', nome: '40 zumbis lentos na rachadura', stat: 'slowAplicados', meta: 40, tier: 1 },
    { id: 'socorro_terremoto', nome: 'Terremoto com 8 zumbis', stat: 'terremotoMax', meta: 8, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'socorro_padrao', nome: 'Mestre de obras', paleta: 'macacão jeans, lenço vermelho', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    sPicH: N(6), sPicV: N(7), sCabo: N(5), sPilao: N(8), sPilaoHold: N(4), sPilaoForte: N(8), arrasta: N(6), sGancho: N(8), sAirPic: N(5),
    sRacha: N(8), alavanca: N(6), ombro: N(6), arremessoCimento: N(7), despejo: N(6), sRola: N(5), spMuro: N(8), spTerremoto: N(8), spDesaba: N(10),
  },
  budget: 150,
};
