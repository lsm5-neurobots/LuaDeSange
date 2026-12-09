// Marco Zero (Recife Antigo): 12 áreas, ondas por área. A arte/cenário vem de ART_EXP.MAP (mesmos ids de área).
import type { MapDef } from './index';
import type { MapaRedesenho } from './encontros';

export const MARCO_ZERO: MapDef & MapaRedesenho = {
  id: 'marco_zero',
  nome: 'Marco Zero',
  desc: 'Recife Antigo: da Ponte Maurício de Nassau ao Molhe. 12 áreas, mini boss no Arsenal, chefe no fim do Molhe.',
  art: 'MAP',
  areas: 12,
  nivelRecomendado: 1,
  // 8 tipos: errante, rastejante, corredor, cuspidor; depois do Arsenal chegam o barrigudo e o gritador (prévia de
  // Olinda) · mini boss Brutamonte · chefe O Açougueiro
  ondas: {
    ponte: [['errante', 'errante', 'corredor'], ['errante', 'rastejante', 'corredor', 'errante']],
    alfandega: [['errante', 'errante', 'rastejante', 'cuspidor'], ['errante', 'corredor', 'corredor', 'errante']],
    feira: [['rastejante', 'rastejante', 'errante', 'errante'], ['cuspidor', 'errante', 'errante', 'corredor']],
    bomjesus: [['errante', 'corredor', 'errante', 'cuspidor'], ['rastejante', 'errante', 'errante', 'corredor', 'cuspidor']],
    apolo: [['cuspidor', 'errante', 'errante', 'rastejante'], ['corredor', 'errante', 'errante', 'corredor']],
    moeda: [['corredor', 'corredor', 'errante', 'errante', 'rastejante'], ['cuspidor', 'cuspidor', 'errante', 'errante']],
    arsenal: [['errante', 'errante', 'corredor', 'cuspidor', 'rastejante'], ['brutamonte']],
    riobranco: [['errante', 'errante', 'corredor', 'corredor', 'cuspidor'], ['rastejante', 'barrigudo', 'errante', 'cuspidor', 'errante']],
    marco: [['errante', 'errante', 'gritador', 'corredor', 'rastejante'], ['cuspidor', 'barrigudo', 'errante', 'errante', 'corredor']],
    sertao: [['corredor', 'corredor', 'errante', 'gritador', 'cuspidor'], ['errante', 'corredor', 'barrigudo', 'errante', 'rastejante']],
    travessia: [['corredor', 'corredor', 'corredor']],
    molhe: [['acougueiro']],
  },
  /** posição relativa (0..1) de cada arena dentro da área; padrão [0.5, 1] */
  arenaPos: { travessia: [0.55], molhe: [1] },
  areaLen: { travessia: 1536, molhe: 1536 },
  semVasculhar: ['travessia', 'molhe'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~3,5 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'Recife Antigo em chamas: carros batidos pegam fogo e explodem quando golpeados (em zumbis também) e postes de luz caem em faixas avisadas. Use o cenário contra a horda.',
  areasRota: ['ponte', 'alfandega', 'bomjesus', 'arsenal', 'marco', 'travessia', 'molhe'],
  rota: [
    { id: 'mz1', area: 'ponte', tipo: 'perigo', titulo: 'Carros em chamas!', gimmick: 'marco_zero_carros',
      ondas: [{ zumbis: ['errante', 'errante', 'corredor'] }, { zumbis: ['errante', 'rastejante', 'corredor', 'errante'], atraso: 1 }] },
    { id: 'mz2', area: 'alfandega', tipo: 'defender', titulo: 'Segure a barricada!', defender: { alvo: 'barricada', vida: 600 },
      ondas: [{ zumbis: ['errante', 'errante', 'rastejante', 'cuspidor'], lado: 'dir' }, { zumbis: ['corredor', 'corredor', 'errante', 'cuspidor'], lado: 'ambos', atraso: 1 }] },
    { id: 'mz3', area: 'bomjesus', tipo: 'perseguicao', titulo: 'Pega o ladrão!', perseguicao: { ladrao: 'corredor', vida: 140, tempo: 20, premio: 'fichas' },
      ondas: [{ zumbis: ['errante', 'rastejante', 'cuspidor', 'corredor'], elite: 'veloz' }] },
    { id: 'mz4', area: 'arsenal', tipo: 'elite', titulo: 'Brutamonte na praça', elite: { id: 'brutamonte' }, gimmick: 'marco_zero_carros',
      ondas: [{ zumbis: ['errante', 'corredor', 'cuspidor', 'rastejante'] }] },
    { id: 'mz5', area: 'marco', tipo: 'ninhos', titulo: 'Tampe os bueiros!', ninhos: { n: 3, vida: 260, intervalo: 5, pool: ['errante', 'rastejante', 'corredor'] },
      ondas: [{ zumbis: ['barrigudo', 'gritador', 'errante', 'cuspidor'], elite: 'blindado' }] },
    { id: 'mz6', area: 'travessia', tipo: 'sobreviver', titulo: 'Aguente até atracar!', perigos: ['plataformaMovel'],
      sobreviver: { dur: 30, maxVivos: 5, pool: ['corredor', 'corredor', 'errante', 'barrigudo', 'cuspidor'] },
      ondas: [{ zumbis: ['corredor', 'corredor', 'corredor'], lado: 'ambos' }] },
    { id: 'mzc', area: 'molhe', pos: 1, tipo: 'chefe', titulo: 'O Açougueiro', perigos: ['barril'], ondas: [{ zumbis: ['acougueiro'] }] },
  ],
  desafios: [
    { id: 'mz_carros', nome: 'Churrasco de Errante: exploda 3 carros ou derrube postes', tipo: 'usarGimmick', alvo: 3, premio: { fichas: 40 } },
    { id: 'mz_combo', nome: 'Frevo de mão: combo de 15', tipo: 'comboMin', alvo: 15, premio: { fichas: 35 } },
    { id: 'mz_tempo', nome: 'Antes do barco sair: vença em até 4 min', tipo: 'tempoMax', alvo: 240, premio: { fichas: 30, fragmento: 1 } },
  ],
  secretas: [
    { id: 'mz_s_alfandega', area: 'alfandega', pos: 0.8, abre: { char: 'socorro', dica: 'Um armazém da Alfândega foi emparedado às pressas. Só uma picareta de pedreira derruba a taipa.' },
      arena: { tipo: 'horda', titulo: 'Quem estava emparedado', ondas: [{ zumbis: ['rastejante', 'rastejante', 'errante', 'cuspidor', 'corredor'] }] },
      bau: { fichas: 60, projeto: true } },
    { id: 'mz_s_arsenal', area: 'arsenal', pos: 0.3, abre: { char: 'biu', dica: 'A porta da Torre Malakoff está soldada. Um serralheiro abre com o maçarico.' },
      bau: { fichas: 80, fragmento: 1 } },
  ],
};
