// ZÉ GATILHO (novo): pistoleiro do sertão, atirador de duas armas. Rig: recruta_base + cfg nova (art-src/hub/pistoleiro.js).
// Perto ele bate de coronhada; o resto é tiro alternando as mãos. Passiva "Mão rápida": o 6º tiro de cada tambor é crítico.
// Especiais: Tambor Relâmpago (6 tiros em leque abanando o cão), Bala Ricochete (pula de zumbi em zumbi), Sol a Pino
// (a tela escurece, mira em cada zumbi e derruba um por um). Balas dos especiais e a passiva: expedition/kits/ze.ts.
import type { CharDef, HitEv } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

/** Tiro do Basic (acerta na linha, à distância; pega o elemento do modelo de arma). */
const tiro = (f: number, m: number, o: Partial<HitEv> = {}): HitEv => hit(f, m, ['push'], { reach: 120, pierce: 1, elem: true, ...o });

export const ZE: CharDef = {
  id: 'ze', nome: 'Zé Gatilho', oficio: 'pistoleiro', genero: 'm', rig: 'pistoleiro', arquetipo: 'Atirador de duas armas',
  resumo: 'Dois revólveres: tiros alternados, bala que ricocheteia e o Sol a Pino que derruba um por um.',
  stars: { vida: 3, forca: 3, vel: 4, alc: 5, focus: 3 },
  kit: {
    basic: cadeia([
      mv('zB1', 'basic', 'Coronhada', 'zCoronha', CMD.basic, { ms: [80, 40, 90], hits: [hit(2, 0.8, ['push'], { reach: 36 })], ai: ai(['perto'], 2, [0, 36]) }),
      mv('zB2', 'basic', 'Tiro de direita', 'zTiroF', CMD.basic, { tags: ['tiro'], ms: [60, 60, 110], hits: [tiro(1, 0.6)], ai: ai(['perto', 'linha'], 2, [0, 120]) }),
      mv('zB3', 'basic', 'Tiro de esquerda', 'zTiroB', CMD.basic, { tags: ['tiro'], ms: [60, 60, 110], hits: [tiro(1, 0.6)], ai: ai(['perto', 'linha'], 2, [0, 120]) }),
      mv('zB4', 'basic', 'Par de balas', 'zDuplo', CMD.basic, {
        desc: 'Abre os dois revólveres e atira duas vezes.', tags: ['tiro'], ms: [130, 120, 230],
        hits: [tiro(2, 0.7, { reach: 130 }), tiro(3, 0.9, { reach: 130, fx: ['knock'] })], ai: ai(['linha', 'longe'], 2, [0, 130]),
      }),
    ]),
    charge: mv('zCharge', 'charge', 'Tiro carregado', 'zCargaRel', CMD.charge, {
      desc: 'Segura e solta um tiro forte que empurra e atravessa 3 zumbis; nível 2 manda longe.', tags: ['tiro'], ms: [100, 70, 300],
      hold: { min: 0.35, lvl2: 0.9, loopAnim: 'zCargaHold' },
      hits: [hit(2, 1.5, ['push', 'knock'], { reach: 160, pierce: 3, heavy: true, elem: true })], ai: ai(['linha', 'longe'], 3, [40, 160]),
      variants: {
        n0a: { desc: 'A bala atravessa todos na linha.', hits: [hit(2, 1.5, ['push', 'knock'], { reach: 180, pierce: Infinity, heavy: true, elem: true })] },
        n0b: { desc: 'Já manda longe no nível 1.', hits: [hit(2, 1.5, ['farCharge'], { reach: 160, pierce: 3, heavy: true, elem: true })] },
      },
    }),
    sprint: mv('zSprint', 'sprint', 'Esporada', 'zEspora', CMD.sprint, {
      desc: 'Corre e acerta a bota com espora no peito do zumbi.', ms: [110, 70, 190], hits: [hit(2, 1, ['knock'], { reach: 40 })], ai: ai(['perto', 'linha'], 2, [20, 80]),
      variants: {
        n3a: { desc: 'A espora deixa tonto.', hits: [hit(2, 1, ['knock', 'stun'], { reach: 40, stun: 1.2 })] },
        n3b: { desc: 'A esporada manda longe.', hits: [hit(2, 1.2, ['farSprint'], { reach: 44 })] },
      },
    }),
    unique: mv('zUnique', 'unique', 'Rolamento atirando', 'zRola', CMD.unique, {
      desc: 'Rola pra frente sem tomar dano e sai ajoelhado atirando com os dois revólveres.', tags: ['tiro'], ms: [250, 220, 130], cd: 4,
      self: { ifr: [0, 300] }, hits: [tiro(4, 0.8), tiro(5, 0.8)], ai: ai(['cercado', 'linha'], 2, [0, 120]),
      variants: {
        n1a: { desc: '2 rolamentos antes da recarga.', charges: 2 },
        n1b: { desc: 'Sai do rolamento atirando 3 vezes.', hits: [tiro(4, 0.8), tiro(5, 0.8), tiro(6, 0.8, { fx: ['knock'] })] },
      },
    }),
    air: [mv('zA1', 'air', 'Tiro do alto', 'zAirTiro', CMD.air, {
      desc: 'No pulo, atira com os dois pra baixo na diagonal.', tags: ['tiro'], ms: [60, 140, 110],
      hits: [hit(1, 0.6, ['push'], { reach: 90, elem: true }), hit(2, 0.6, ['push'], { reach: 90, elem: true })], ai: ai(['noAr', 'linha'], 2, [0, 90]),
    })],
    dive: mv('zDive', 'dive', 'Pouso de espora', 'zPouso', CMD.dive, { ms: [70, 0, 150], hits: [hit(3, 1.3, ['knock'], { around: 36 })], ai: ai(['cercado'], 1, [0, 40]) }),
    launch: mv('zLaunch', 'launch', 'Coronhada pra cima', 'zSobe', CMD.launch, { ms: [80, 0, 140], hits: [hit(2, 1, ['launch'], { reach: 40 })], ai: ai(['perto', 'juggleLider'], 2, [0, 40]) }),
    grab: {
      take: mv('zGrab', 'grabTake', 'Pega pelo colarinho', 'zAgarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('zPummel', 'grabPummel', 'Coronhada na testa', 'zAgarra', CMD.pummel, { hits: [hit(3, 0.4, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('zThrowF', 'throw', 'Chute e tiro', 'zChutaTiro', CMD.throwF, {
          desc: 'Chuta o zumbi longe e acerta dois tiros nele ainda no ar.', hits: [hit(2, 0.6, ['push'])], hook: 'zeTiroNoAr', ai: ai(['tonto', 'linha'], 1, [0, 30]),
        }),
        b: mv('zThrowB', 'throw', 'Por cima do ombro', 'zJogaTras', CMD.throwB, { desc: 'Põe no ombro e joga por cima da cabeça.', hits: [hit(4, 0.6, ['push'], { both: true })], ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('zDodge', 'dodge', 'Pulo pra trás', 'zRecua', CMD.dodge, {
      desc: 'Salta pra trás sem tomar dano.', self: { ifr: [0, 260], dx: -50 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: { n2a: { desc: 'Salto de 80.', self: { ifr: [0, 260], dx: -80 } }, n2b: { desc: 'Atira enquanto salta.' } },
    }),
    specials: [
      mv('zSpTambor', 'spU', 'Tambor Relâmpago', 'zTambor', CMD.spU, {
        desc: 'Esvazia os 6 tiros abanando o cão: rajada em leque na frente.', tags: ['tiro'], ms: [150, 600, 320], focus: SP_FOCUS.spU, hook: 'zeTambor',
        ai: ai(['linha', 'cercado'], 2, [0, 200]),
      }),
      mv('zSpRicochete', 'spI', 'Bala Ricochete', 'zRicochete', CMD.spI, {
        desc: 'Um tiro que pula de zumbi em zumbi até 5 vezes.', tags: ['tiro'], ms: [200, 100, 380], focus: SP_FOCUS.spI, hook: 'zeRicochete',
        ai: ai(['longe', 'cercado'], 2, [0, 300]),
        variants: { n4a: { desc: 'Pula até 8 vezes.' }, n4b: { desc: 'Cada pulo dói mais.' } },
      }),
      mv('zSpSol', 'spO', 'Sol a Pino', 'zSolPino', CMD.spO, {
        desc: 'Tudo escurece no sol do meio-dia: ele mira em cada zumbi da tela e derruba um por um.', tags: ['tiro'], ms: [400, 2400, 300], focus: SP_FOCUS.spO, hook: 'zeSol',
        ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: 'Mira em até 20 zumbis.' }, n5b: { desc: 'Todo tiro é crítico.' } },
      }),
    ],
    assist: mv('zAssist', 'assist', 'Assist: tiro do canto', 'zTiroF', CMD.assist, { tags: ['tiro'], ms: [60, 60, 110], hits: [tiro(1, 0.9, { reach: 160, pierce: 2 })], ai: ai(['juggleLider'], 0, [0, 160]) }),
    passive: { nome: 'Mão rápida', desc: 'O 6º tiro de cada tambor é crítico (dano dobrado).' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Par de revólveres', incomum: 'Revólveres de vaqueiro', raro: 'Revólveres de prata', lunar: 'Par Lunar' },
    modelos: [
      { id: 'revolveres', nome: 'Par de revólveres', desc: 'Dois revólveres de aço com cabo de madeira: o par do Zé.', nivel: 0, planta: null },
      {
        id: 'garruchas', nome: 'Garruchas de dois canos', desc: 'Garruchas de latão com dois canos: o tiro do Basic atravessa 1 zumbi.', nivel: 1, planta: { mapa: 'pantanal' },
        patch: { zB2: { hits: [tiro(1, 0.6, { pierce: 2 })] }, zB3: { hits: [tiro(1, 0.6, { pierce: 2 })] } },
      },
      { id: 'faisca', nome: 'Revólveres Faísca', desc: 'Revólveres azulados com bobina de cobre: os tiros dão choque (Faísca).', elem: 'faisca', nivel: 2, planta: { mapa: 'pantanal' } },
      { id: 'par_lunar', nome: 'Par Lunar', desc: 'Revólveres de prata com lua carmim gravada: os tiros ganham o poder da Lua.', elem: 'lunar', nivel: 3, planta: { mapa: 'pantanal', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'zCharge', a: 'A bala atravessa todos', b: 'Manda longe já no nível 1' },
    { nv: 3, alvo: 'zUnique', a: '2 rolamentos', b: '3 tiros na saída' },
    { nv: 5, alvo: 'zDodge', a: 'Salto de 80', b: 'Atira enquanto salta' },
    { nv: 6, alvo: 'zSprint', a: 'Espora deixa tonto', b: 'Esporada manda longe' },
    { nv: 7, alvo: 'zSpRicochete', a: 'Ricochete até 8 vezes', b: 'Cada pulo dói mais' },
    { nv: 9, alvo: 'zSpSol', a: 'Mira em até 20 zumbis', b: 'Todo tiro é crítico' },
  ],
  unlock: { mapa: 'pantanal', ordem: 2, onde: 'chefe', fala: 'Seis balas no tambor e nenhuma pra perder. Derruba esse bicho que eu vou contigo.', dica: 'Escondido perto do chefe do Pantanal: vença o chefe de novo.' },
  desafios: [
    { id: 'ze_ricochete', nome: 'Ricochete que pega 5 zumbis', stat: 'ricocheteMax', meta: 5, tier: 0 },
    { id: 'ze_tiros', nome: '200 tiros certeiros', stat: 'tiroHit', meta: 200, tier: 0 },
    { id: 'ze_mao', nome: '30 críticos da Mão rápida', stat: 'maoRapida', meta: 30, tier: 0 },
    { id: 'ze_tambor', nome: 'Tambor Relâmpago com 6 acertos', stat: 'tamborMax', meta: 6, tier: 1 },
    { id: 'ze_sol', nome: 'Sol a Pino com 8 abates', stat: 'solAbates', meta: 8, tier: 1 },
    { id: 'ze_chefe', nome: 'Acertar o chefe com o Sol a Pino', stat: 'solChefe', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'ze_padrao', nome: 'Sertão', paleta: 'gibão e chapéu de couro com estrelas, lenço vermelho', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    zCoronha: N(5), zTiroF: N(4), zTiroB: N(4), zDuplo: N(6), zCargaHold: N(3), zCargaRel: N(6), zEspora: N(5), zRola: N(7), zAirTiro: N(4),
    zPouso: N(5), zSobe: N(5), zAgarra: N(5), zChutaTiro: N(6), zJogaTras: N(6), zRecua: N(4), zTambor: N(9), zRicochete: N(7), zSolPino: N(10),
  },
  budget: 150,
};
