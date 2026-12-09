// DANDARA FOGUETEIRA (nova): projétil / zoner com fogos de São João. Rig: recruta_base + cfg nova (art-src/hub/fogueteira.js).
// Melee fraco (−20%); joga de longe e com armadilhas. DESIGN-ELENCO.md 2.7.
import type { CharDef, ProjDef } from './types';
import { CMD, ai, cadeia, hit, mv, SP_FOCUS } from './build';
import { N } from './shared';

const rojao: ProjDef = { kind: 'reto', vx: 260, life: 0.9, r: 6, m: 1.8, fx: ['knock'], explode: { r: 26, m: 1.8, fx: ['knock'] }, sprite: 'rojao' };

export const DANDARA: CharDef = {
  id: 'dandara', nome: 'Dandara Fogueteira', oficio: 'fogueteira', genero: 'f', rig: 'fogueteira', arquetipo: 'Projétil / zoner',
  resumo: 'Fogos de São João: rojão com mira, buscapé que caça e bomba com pavio.',
  stars: { vida: 2, forca: 3, vel: 4, alc: 5, focus: 4 },
  kit: {
    basic: cadeia([
      mv('fB1', 'basic', 'Chute', 'fChute', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.7, ['push'], { reach: 40 })], ai: ai(['perto'], 2, [0, 40]) }),
      mv('fB2', 'basic', 'Cotovelada', 'fCotovelo', CMD.basic, { ms: [60, 30, 80], hits: [hit(2, 0.7, ['push'], { reach: 40 })], ai: ai(['perto'], 2, [0, 40]) }),
      mv('fB3', 'basic', 'Estalo', 'fEstalo', CMD.basic, { desc: 'Bombinha no chão: empurra em área pequena.', ms: [90, 40, 150], hits: [hit(3, 1.1, ['push', 'knock'], { around: 30, elem: true })], ai: ai(['perto', 'cercado'], 2, [0, 40]) }),
    ]),
    charge: mv('fCharge', 'charge', 'Rojão', 'rojaoRel', CMD.charge, {
      desc: 'Foguete reto que explode no 1º alvo (↑/↓ mira a faixa); nível 2 = 3 em leque.', ms: [60, 0, 160], hold: { min: 0.35, lvl2: 0.9, loopAnim: 'rojaoHold' },
      spawn: [{ f: 2, proj: rojao }], ai: ai(['longe', 'linha'], 3, [60, 220]),
      variants: { n0a: { desc: '3 rojões já no nível 1.', spawn: [{ f: 2, proj: { ...rojao, n: 3, m: 1.2 } }] }, n0b: { desc: 'O rojão gruda e explode 2×.' } },
    }),
    sprint: mv('fSprint', 'sprint', 'Buscapé', 'buscape', CMD.sprint, {
      desc: 'Solta um buscapé que persegue zumbis em zigue-zague por 2 s.', ms: [50, 60, 100],
      spawn: [{ f: 2, proj: { kind: 'persegue', vx: 140, life: 2, r: 6, m: 0.5, fx: ['push'], pierce: 4, sprite: 'buscape' } }], ai: ai(['longe', 'linha'], 2, [40, 200]),
      variants: { n3a: { desc: '2 buscapés.' }, n3b: { desc: 'Dura 4 s.' } },
    }),
    unique: mv('fUnique', 'unique', 'Bomba de São João', 'plantar', CMD.unique, {
      desc: 'Planta bomba com pavio (3 s ou J+L de novo detona): around 44, lança.', ms: [80, 0, 120], cd: 5,
      spawn: [{ f: 3, proj: { kind: 'armadilha', vx: 0, life: 3, r: 10, m: 0, fx: [], explode: { r: 44, m: 2.2, fx: ['launch'] }, sprite: 'bomba' } }], ai: ai(['cercado', 'perto'], 2, [0, 60]),
      variants: { n1a: { desc: '2 bombas ao mesmo tempo.', charges: 2 }, n1b: { desc: 'A bomba puxa os zumbis antes de explodir.' } },
    }),
    air: [mv('fA1', 'air', 'Chuvinha', 'airChuvinha', CMD.air, { desc: 'Estrelinhas em diagonal para baixo.', ms: [60, 0, 110], spawn: [{ f: 2, proj: { kind: 'reto', vx: 180, vz: -120, life: 0.6, r: 5, m: 0.6, fx: ['push'], n: 3, sprite: 'estrelinha' } }], ai: ai(['noAr', 'longe'], 2, [0, 120]) })],
    dive: mv('fDive', 'dive', 'Pouso de traque', 'traquePouso', CMD.dive, { ms: [70, 0, 150], hits: [hit(3, 1.3, ['knock'], { around: 40, elem: true })], ai: ai(['cercado'], 1, [0, 40]) }),
    launch: mv('fLaunch', 'launch', 'Traque de rodinha', 'rodinha', CMD.launch, { ms: [80, 0, 140], hits: [hit(3, 1, ['launch'], { reach: 44 })], ai: ai(['perto', 'juggleLider'], 2, [0, 44]) }),
    grab: {
      take: mv('fGrab', 'grabTake', 'Amarra uma bomba', 'amarra', CMD.grabTake, { ms: [70, 0, 120], ai: ai(['tonto'], 1, [0, 30]) }),
      pummel: mv('fPummel', 'grabPummel', 'Aperta o nó', 'amarra', CMD.pummel, { hits: [hit(4, 0.4, [])], ai: ai(['tonto'], 1, [0, 30]) }),
      throws: {
        f: mv('fThrowF', 'throw', 'Empurra a bomba viva', 'empurraBomba', CMD.throwF, { desc: 'Ele explode em 1,5 s (around 40, m 2).', hits: [hit(3, 0.6, ['push'])], hook: 'bombaViva', ai: ai(['tonto', 'linha'], 1, [0, 30]) }),
        b: mv('fThrowB', 'throw', 'Joga pra trás', 'jogaTras', CMD.throwB, { desc: 'Põe no ombro e joga por cima da cabeça; explode em 1,5 s (around 40, m 2).', hits: [hit(4, 0.6, ['push'])], hook: 'bombaViva', ai: ai(['tonto', 'cercado'], 1, [0, 30]) }),
      },
    },
    dodge: mv('fDodge', 'dodge', 'Fumaça colorida', 'fumaca', CMD.dodge, {
      desc: 'Some numa nuvem e reaparece 50 à frente (ou atrás com ←).', self: { ifr: [0, 250], dx: 50 }, ai: ai(['cercado', 'perto'], 2, [0, 40]),
      variants: { n2a: { desc: 'Teleporte de 80.', self: { ifr: [0, 250], dx: 80 } }, n2b: { desc: 'A fumaça cega (miss).', hits: [hit(1, 0, ['miss'], { around: 30, dur: 3 })] } },
    }),
    specials: [
      mv('fSpFogos', 'spU', 'Fogos de artifício', 'spFogos', CMD.spU, { desc: '5 foguetes caem nos zumbis mais próximos.', ms: [120, 900, 120], focus: SP_FOCUS.spU, spawn: [{ f: 4, proj: { kind: 'chuva', vx: 0, life: 0.9, r: 8, m: 1.2, fx: ['knock'], n: 5, explode: { r: 24, m: 1.2, fx: ['knock'] }, sprite: 'fogos' } }], ai: ai(['longe', 'cercado'], 2, [0, 300]) }),
      mv('fSpQuadrilha', 'spI', 'Quadrilha!', 'spQuadrilha', CMD.spI, {
        desc: 'Anel de fogos girando em volta dela por 5 s; ela anda e ataca.', ms: [100, 5000, 0], focus: SP_FOCUS.spI,
        spawn: [{ f: 3, proj: { kind: 'orbita', vx: 0, life: 5, r: 40, m: 0.3, fx: ['push'], pierce: Infinity, sprite: 'anelFogos' } }], ai: ai(['cercado'], 2, [0, 40]),
        variants: { n4a: { desc: 'Raio +50%.' }, n4b: { desc: 'O anel empurra para fora.' } },
      }),
      mv('fSpBalao', 'spO', 'Balão de São João', 'spBalao', CMD.spO, {
        desc: 'O balão sobe e despeja fogos na tela inteira.', ms: [300, 3000, 200], focus: SP_FOCUS.spO, hook: 'balao',
        spawn: [{ f: 6, proj: { kind: 'chuva', vx: 0, life: 3, r: 8, m: 0.5, fx: ['knock'], n: 12, sprite: 'fogos' } }], ai: ai(['cercado', 'chefe'], 3, [0, 400]),
        variants: { n5a: { desc: 'Dura 5 s.' }, n5b: { desc: 'Explosões maiores.' } },
      }),
    ],
    assist: mv('fAssist', 'assist', 'Assist: rojão do canto', 'rojaoRel', CMD.assist, { spawn: [{ f: 2, proj: { ...rojao, m: 1.4 } }], ai: ai(['juggleLider'], 0, [0, 220]) }),
    extras: [mv('fDetona', 'extra', 'Detonar bomba', 'plantar', ['J', '+', 'L', '(bomba no chão)'], { desc: 'Explode a bomba plantada na hora.', hook: 'detonar', ai: ai(['cercado'], 1, [0, 400]) })],
    passive: { nome: 'Pavio curto', desc: 'Explosão dela que pega ≥ 3 zumbis devolve 10 de Focus.' },
  },
  arma: {
    peso: 'leve',
    nomes: { comum: 'Bolsa de bombinhas', incomum: 'Bolsa de traques', raro: 'Bolsa de rojões', lunar: 'Bolsa da Lua' },
    modelos: [
      { id: 'bombinhas', nome: 'Bolsa de bombinhas', desc: 'Bolsa de bombinhas: o kit padrão da Dandara.', nivel: 0, planta: null },
      { id: 'caruaru', nome: 'Fogos de Caruaru', desc: 'Fogos de São João de Caruaru: explosões com 30% mais raio.', nivel: 1, planta: { mapa: 'olinda' } },
      { id: 'polvora_molhada', nome: 'Pólvora molhada', desc: 'Pólvora molhada e pesada: os projéteis atravessam 1 alvo.', nivel: 2, planta: { mapa: 'olinda' } },
      { id: 'polvora_lunar', nome: 'Pólvora Lunar', desc: 'Pólvora carmim da Lua: todas as explosões queimam (Brasa).', elem: 'brasa', nivel: 3, planta: { mapa: 'olinda', lunar: true } },
    ],
  },
  nos: [
    { nv: 2, alvo: 'fCharge', a: '3 rojões no nível 1', b: 'Rojão gruda e explode 2×' },
    { nv: 3, alvo: 'fUnique', a: '2 bombas ao mesmo tempo', b: 'A bomba puxa antes de explodir' },
    { nv: 5, alvo: 'fDodge', a: 'Teleporte 80', b: 'A fumaça cega' },
    { nv: 6, alvo: 'fSprint', a: '2 buscapés', b: 'Buscapé dura 4 s' },
    { nv: 7, alvo: 'fSpQuadrilha', a: 'Anel +50% de raio', b: 'Anel empurra para fora' },
    { nv: 9, alvo: 'fSpBalao', a: 'Balão dura 5 s', b: 'Explosões maiores' },
  ],
  unlock: { mapa: 'olinda', ordem: 2, onde: 'chefe', fala: 'Era pra ser a maior festa de Olinda! Derruba aquele bicho que eu solto os fogos em tua homenagem.', dica: 'Escondida com os fogos perto do chefe de Olinda: vença o chefe de novo.' },
  desafios: [
    { id: 'dandara_5', nome: '1 explosão com 5 zumbis', stat: 'explosaoMax', meta: 5, tier: 0 },
    { id: 'dandara_buscape', nome: '40 acertos de buscapé', stat: 'buscapeHit', meta: 40, tier: 0 },
    { id: 'dandara_bomba', nome: 'Detonar 10 bombas na mão', stat: 'detonacoes', meta: 10, tier: 0 },
    { id: 'dandara_abates', nome: '50 abates por explosão', stat: 'abatesExplosao', meta: 50, tier: 1 },
    { id: 'dandara_balao', nome: 'Balão com 10 abates', stat: 'balaoAbates', meta: 10, tier: 1 },
    { id: 'dandara_chefe', nome: 'Vencer um chefe só com projéteis', stat: 'chefeSoProj', meta: 1, tier: 2 },
  ],
  // só o visual inicial: re-personalizar e skins novas virão pela loja de visuais (paga, em breve)
  skins: [
    { id: 'dandara_padrao', nome: 'Quadrilha', paleta: 'vestido xadrez vermelho, chapéu de palha', unlock: { tipo: 'inicial' } },
  ],
  anims: {
    fChute: N(5), fCotovelo: N(5), fEstalo: N(5), rojaoHold: N(3), rojaoRel: N(6), buscape: N(5), plantar: N(6), airChuvinha: N(5),
    traquePouso: N(5), rodinha: N(6), amarra: N(7), empurraBomba: N(6), jogaTras: N(6), fumaca: N(4), spFogos: N(8), spQuadrilha: N(6), spBalao: N(10),
  },
  budget: 150,
};
