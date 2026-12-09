// Ver-o-Peso · Belém (PA): 11 áreas da Praça do Relógio, pela feira e pelo Mercado de Ferro, às docas e ao porto.
// Cenário em ART_EXP.VEROPESO (art-src/map/ver-o-peso.js, mesmo contrato do MAP). Ids das áreas (o cenário usa os
// mesmos): relogio, acai, ervas, ferro, doca, barcos, presepio, docas, armazem, porto, cais. Doc: mecanicas2.html, MAP-22 a MAP-27.
import type { MapDef } from './index';
import type { MapaRedesenho } from './encontros';
import { ZOMBIES, type ZombieId } from '../zombies';

// Zumbis novos chegam aos poucos (arte/IA de outros agentes): só entram nas ondas os que já têm arte no bestiário.
// Mini boss e chefe caem num substituto do mesmo porte enquanto não existem, para a arena nunca ficar vazia.
const tem = (k: string): boolean => !!(ZOMBIES as Record<string, { art: string | null } | undefined>)[k]?.art;
const z = (k: string, sub?: ZombieId): ZombieId[] => (tem(k) ? [k as ZombieId] : sub ? [sub] : []);
const onda = (...ks: (string | [string, ZombieId])[]): ZombieId[] => ks.flatMap((k) => (Array.isArray(k) ? z(k[0], k[1]) : z(k)));

/** um zumbi só (ladrão, elite): o próprio se tiver arte, senão o substituto */
const z1 = (k: string, sub: ZombieId): ZombieId => z(k, sub)[0] ?? sub;

export const VEROPESO: MapDef & MapaRedesenho = {
  id: 'veropeso',
  nome: 'Ver-o-Peso',
  desc: 'Belém: da Praça do Relógio, pela feira do açaí e pelo Mercado de Ferro, às docas, à Estação das Docas e ao porto dos guindastes. Estreia do Blindado; o Zumbi Barqueiro guarda as docas e os barcos. Mini boss na Feira das Ervas, chefe no cais do guindaste.',
  art: 'VEROPESO',
  areas: 11,
  requer: 'pelourinho',
  nivelRecomendado: 14,
  // 12 tipos: errante, rastejante (lodo das docas), corredor, cuspidor, saltador, Barqueiro, Peixeiro e Açaizeiro (locais), Blindado
  // (estreia) · mini boss A Erveira · chefe O Estivador. Gritador e Estalador ficam nos mapas anteriores.
  ondas: {
    relogio: [onda('errante', 'errante', 'corredor', 'errante'), onda('errante', 'rastejante', 'corredor', 'cuspidor', 'errante')],
    acai: [onda('acaizeiro', 'rastejante', 'cuspidor', 'errante', 'corredor'), onda('corredor', 'errante', 'saltador', 'acaizeiro', 'barqueiro')],
    ervas: [onda('peixeiro', 'cuspidor', 'rastejante', 'errante', 'saltador'), onda(['erveira', 'chorona'])],
    ferro: [onda('peixeiro', 'corredor', 'corredor', 'cuspidor', 'acaizeiro', 'cuspidor'), onda('saltador', 'saltador', 'errante', 'rastejante', 'rastejante', 'corredor')],
    doca: [onda('corredor', 'peixeiro', 'barqueiro', 'cuspidor', 'barqueiro', 'corredor'), onda('cuspidor', 'rastejante', 'barqueiro', 'saltador', 'corredor', 'errante')],
    barcos: [onda('saltador', 'barqueiro', 'saltador', 'rastejante', 'corredor', 'peixeiro'), onda('corredor', 'corredor', 'cuspidor', 'barqueiro', 'rastejante', 'barqueiro')],
    presepio: [onda('saltador', 'acaizeiro', 'corredor', 'cuspidor', 'corredor', 'barqueiro'), onda('corredor', 'errante', 'errante', 'rastejante', 'blindado', 'saltador')],
    docas: [onda('blindado', 'peixeiro', 'barqueiro', 'corredor', 'cuspidor'), onda('blindado', 'saltador', 'cuspidor', 'errante', 'saltador', 'corredor')],
    armazem: [onda('blindado', 'blindado', 'acaizeiro', 'cuspidor', 'corredor', 'barqueiro'), onda('blindado', 'saltador', 'corredor', 'blindado', 'errante', 'saltador', 'corredor')],
    porto: [onda('blindado', 'corredor', 'corredor', 'rastejante', 'peixeiro', 'cuspidor', 'errante'), onda('blindado', 'blindado', 'saltador', 'corredor', 'rastejante', 'cuspidor', 'errante')],
    cais: [onda(['estivador', 'acougueiro'])],
  },
  arenaPos: { ervas: [0.5, 0.85], cais: [0.8] },
  areaLen: { cais: 1920 },
  semVasculhar: ['cais'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~4 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'A maré da baía do Guajará sobe em ciclos: a água avança pela faixa de baixo e encolhe o chão (quem fica na água anda lento e o Barqueiro e o lodo ganham força). Lute no seco, empurre a horda para a água e aproveite a maré baixa.',
  areasRota: ['acai', 'ervas', 'ferro', 'doca', 'barcos', 'presepio', 'cais'],
  rota: [
    { id: 'vp1', area: 'acai', tipo: 'horda', titulo: 'Feira do Açaí',
      ondas: [{ zumbis: onda('acaizeiro', 'rastejante', 'cuspidor', 'errante', 'corredor') }, { zumbis: onda('corredor', 'errante', 'saltador', 'acaizeiro', 'peixeiro'), atraso: 1 }] },
    { id: 'vp2', area: 'ervas', tipo: 'elite', titulo: 'A Erveira', elite: { id: z1('erveira', 'chorona') },
      ondas: [{ zumbis: onda('peixeiro', 'cuspidor', 'rastejante', 'errante', 'saltador') }] },
    { id: 'vp3', area: 'ferro', tipo: 'ninhos', titulo: 'Quebre os paneiros podres!', ninhos: { n: 3, vida: 380, intervalo: 5, pool: onda('rastejante', 'errante', 'corredor', 'acaizeiro') },
      ondas: [{ zumbis: onda('peixeiro', 'corredor', 'corredor', 'cuspidor', 'acaizeiro'), elite: 'blindado' }] },
    { id: 'vp4', area: 'doca', tipo: 'perigo', titulo: 'A maré está subindo!', gimmick: 'veropeso_mare', perigos: ['mare'],
      ondas: [{ zumbis: onda('corredor', 'peixeiro', 'barqueiro', 'cuspidor', 'barqueiro') }, { zumbis: onda('cuspidor', 'rastejante', 'barqueiro', 'saltador', 'corredor', 'errante'), atraso: 1, elite: 'veloz' }] },
    { id: 'vp5', area: 'barcos', tipo: 'defender', titulo: 'Proteja o barqueiro vivo!', defender: { alvo: 'sobrevivente', vida: 1000 }, gimmick: 'veropeso_mare', perigos: ['mare'],
      ondas: [{ zumbis: onda('saltador', 'barqueiro', 'saltador', 'rastejante', 'corredor', 'peixeiro') }, { zumbis: onda('corredor', 'corredor', 'cuspidor', 'barqueiro', 'rastejante', 'acaizeiro'), atraso: 1, elite: 'regenera' }] },
    { id: 'vp6', area: 'presepio', tipo: 'sobreviver', titulo: 'A tropa de choque cerca o Forte!',
      sobreviver: { dur: 40, maxVivos: 6, pool: onda('blindado', 'corredor', 'saltador', 'cuspidor', 'errante', 'peixeiro') },
      ondas: [{ zumbis: onda('blindado', 'peixeiro', 'barqueiro', 'corredor', 'cuspidor'), elite: 'furioso' }] },
    { id: 'vpc', area: 'cais', pos: 0.8, tipo: 'chefe', titulo: 'O Estivador', gimmick: 'veropeso_mare', perigos: ['mare'], ondas: [{ zumbis: [z1('estivador', 'acougueiro')] }] },
  ],
  desafios: [
    { id: 'vp_mare', nome: 'Maré cheia: derrube 8 zumbis na água', tipo: 'usarGimmick', alvo: 8, premio: { fichas: 80 } },
    { id: 'vp_erveira', nome: 'Garrafada no vazio: vença a Erveira sem levar dano', tipo: 'eliteSemDano', alvo: 1, premio: { fichas: 70, fragmento: 1 } },
    { id: 'vp_tempo', nome: 'Antes da maré virar: vença em até 4 min 30 s', tipo: 'tempoMax', alvo: 270, premio: { fichas: 90 } },
  ],
  secretas: [
    { id: 'vp_s_barcos', area: 'barcos', pos: 0.85, abre: { char: 'tonho', dica: 'Um barco de carga está amarrado com cabos grossos ao trapiche. Um machado corta as amarras e o barco encosta.' },
      arena: { tipo: 'horda', titulo: 'Os porões do barco', ondas: [{ zumbis: onda('barqueiro', 'barqueiro', 'peixeiro', 'rastejante', 'rastejante', 'saltador') }] },
      bau: { fichas: 130, projeto: true } },
    { id: 'vp_s_ervas', area: 'ervas', pos: 0.15, abre: { char: 'chico', dica: 'A banca da erveira tem um canteiro de raízes que esconde um alçapão. A enxada de agricultor limpa o mato.' },
      bau: { fichas: 110, fragmento: 1 } },
  ],
};
