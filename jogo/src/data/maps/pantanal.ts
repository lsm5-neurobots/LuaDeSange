// Pantanal (MT/MS): 12 áreas da Transpantaneira pela fazenda, pelo curral e pelo campo alagado, entrando no corixo, na baía,
// na salina e na cordilheira, passando pelo ninhal de tuiuiús e por Porto Jofre, até a ponte quebrada e a margem do rio Cuiabá.
// Cenário em ART_EXP.PANTANAL (art-src/map/pantanal.js, mesmo contrato do MAP). Ids das áreas (o cenário usa os mesmos):
// transpantaneira, porteira, curral, campoalagado, corixo, baia, salina, cordilheira, ninhal, jofre, pontequebrada, rio.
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

export const PANTANAL: MapDef & MapaRedesenho = {
  id: 'pantanal',
  nome: 'Pantanal',
  desc: 'O Pantanal na cheia: da estrada de terra da Transpantaneira pela porteira da fazenda e pelo curral, atravessando o campo alagado, o corixo, a baía e a salina, subindo à cordilheira e passando pelo ninhal de tuiuiús e por Porto Jofre, até a ponte quebrada e a margem do rio Cuiabá. Estreia do Peão Pantaneiro, do Tuiuiú, da Queixada e da Ariranha. Mini boss O Tamanduá-Bandeira na cordilheira, chefe O Rei Jacaré no rio.',
  art: 'PANTANAL',
  areas: 12,
  requer: 'amazonia',
  nivelRecomendado: 26,
  // 12 tipos: novos peao, tuiuiu, queixada, ariranha · mini boss O Tamanduá-Bandeira · chefe O Rei Jacaré
  // + reaproveitados errante, corredor, rastejante, piranha, blindado.
  // MAP-35: ariranha e piranha só em área de água (campoalagado, corixo, baia, pontequebrada, rio e as margens do ninhal/jofre);
  // queixada em bando no campo e na cordilheira; tuiuiu no ninhal e nos campos; peão na porteira e no curral.
  ondas: {
    transpantaneira: [onda('errante', 'errante', 'corredor', 'peao', 'queixada'), onda('corredor', 'errante', 'peao', 'tuiuiu', 'errante')],
    porteira: [onda('peao', 'errante', 'queixada', 'corredor', 'peao'), onda('blindado', 'peao', 'errante', 'tuiuiu', 'corredor')],
    curral: [onda('peao', 'peao', 'blindado', 'queixada', 'errante'), onda('queixada', 'queixada', 'peao', 'corredor', 'blindado', 'tuiuiu')],
    campoalagado: [onda('tuiuiu', 'queixada', 'errante', 'ariranha', 'peao'), onda('ariranha', 'tuiuiu', 'piranha', 'blindado', 'peao', 'errante')],
    corixo: [onda('ariranha', 'piranha', 'piranha', 'rastejante', 'errante'), onda('ariranha', 'ariranha', 'peao', 'queixada', 'tuiuiu', 'piranha')],
    baia: [onda('piranha', 'ariranha', 'tuiuiu', 'peao', 'blindado', 'errante'), onda('ariranha', 'piranha', 'queixada', 'tuiuiu', 'rastejante', 'peao')],
    salina: [onda('peao', 'queixada', 'tuiuiu', 'corredor', 'blindado', 'rastejante'), onda('queixada', 'queixada', 'blindado', 'peao', 'tuiuiu', 'corredor')],
    cordilheira: [onda('queixada', 'peao', 'tuiuiu', 'errante', 'blindado', 'corredor'), onda(['tamandua', 'passista'])],
    ninhal: [onda('tuiuiu', 'tuiuiu', 'peao', 'ariranha', 'blindado', 'corredor'), onda('tuiuiu', 'tuiuiu', 'tuiuiu', 'queixada', 'peao')],
    jofre: [onda('peao', 'ariranha', 'piranha', 'blindado', 'tuiuiu', 'queixada', 'errante'), onda('blindado', 'peao', 'ariranha', 'queixada', 'corredor', 'tuiuiu')],
    pontequebrada: [onda('piranha', 'piranha', 'ariranha', 'rastejante', 'peao', 'corredor'), onda('blindado', 'ariranha', 'tuiuiu', 'queixada', 'peao', 'piranha')],
    rio: [onda(['reijacare', 'maquinista'])],
  },
  arenaPos: { cordilheira: [0.45, 0.95], rio: [0.8] },
  areaLen: { rio: 1920 },
  semVasculhar: ['rio'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~5 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'O Pantanal na cheia: ondas de enchente varrem a arena em intervalos avisados (empurram e derrubam quem não estiver no alto ou guardando) e onças-pintadas vivas rondam a mata e atacam QUALQUER UM perto, zumbi ou squad. Atraia a onça para a horda.',
  areasRota: ['transpantaneira', 'curral', 'campoalagado', 'cordilheira', 'ninhal', 'pontequebrada', 'rio'],
  rota: [
    { id: 'pa1', area: 'transpantaneira', tipo: 'horda', titulo: 'Transpantaneira',
      ondas: [{ zumbis: onda('errante', 'peao', 'corredor', 'queixada', 'errante') }, { zumbis: onda('corredor', 'errante', 'peao', 'tuiuiu', 'queixada'), atraso: 1 }] },
    { id: 'pa2', area: 'curral', tipo: 'defender', titulo: 'Segure a porteira do curral!', defender: { alvo: 'barricada', vida: 1300 },
      ondas: [{ zumbis: onda('peao', 'peao', 'blindado', 'queixada', 'queixada') }, { zumbis: onda('queixada', 'queixada', 'queixada', 'peao', 'corredor', 'tuiuiu'), atraso: 1 }] },
    { id: 'pa3', area: 'campoalagado', tipo: 'perigo', titulo: 'A enchente vem aí!', gimmick: 'pantanal_enchente', perigos: ['enchente'],
      ondas: [{ zumbis: onda('tuiuiu', 'queixada', 'errante', 'ariranha', 'peao') }, { zumbis: onda('ariranha', 'tuiuiu', 'piranha', 'blindado', 'peao', 'errante'), atraso: 1, elite: 'veloz' }] },
    { id: 'pa4', area: 'cordilheira', tipo: 'elite', titulo: 'O Tamanduá-Bandeira', elite: { id: z1('tamandua', 'passista') },
      ondas: [{ zumbis: onda('queixada', 'peao', 'tuiuiu', 'blindado', 'corredor') }] },
    { id: 'pa5', area: 'ninhal', tipo: 'sobreviver', titulo: 'Noite no ninhal: as onças rondam', perigos: ['predador'], gimmick: 'pantanal_oncas',
      sobreviver: { dur: 40, maxVivos: 7, pool: onda('tuiuiu', 'tuiuiu', 'peao', 'ariranha', 'queixada', 'blindado') },
      ondas: [{ zumbis: onda('tuiuiu', 'tuiuiu', 'peao', 'ariranha', 'blindado'), elite: 'furioso' }] },
    { id: 'pa6', area: 'pontequebrada', tipo: 'ninhos', titulo: 'Tocas de ariranha na ponte!', gimmick: 'pantanal_enchente', perigos: ['enchente'],
      ninhos: { n: 3, vida: 560, intervalo: 5, pool: onda('ariranha', 'piranha', 'rastejante') },
      ondas: [{ zumbis: onda('blindado', 'peao', 'ariranha', 'queixada', 'corredor', 'tuiuiu'), elite: 'regenera' }] },
    { id: 'pac', area: 'rio', pos: 0.8, tipo: 'chefe', titulo: 'O Rei Jacaré', gimmick: 'pantanal_enchente', perigos: ['enchente'], ondas: [{ zumbis: [z1('reijacare', 'maquinista')] }] },
  ],
  desafios: [
    { id: 'pa_onca', nome: 'Lei da mata: deixe as onças e a enchente derrubarem 10 zumbis', tipo: 'usarGimmick', alvo: 10, premio: { fichas: 120 } },
    { id: 'pa_semcair', nome: 'Comitiva inteira: ninguém do squad cai', tipo: 'semCair', alvo: 1, premio: { fichas: 130, fragmento: 1 } },
    { id: 'pa_secretas', nome: 'Pantaneiro de verdade: abra as 2 salas secretas', tipo: 'secretas', alvo: 2, premio: { fichas: 150, fragmento: 2 } },
  ],
  secretas: [
    { id: 'pa_s_cordilheira', area: 'cordilheira', pos: 0.15, abre: { char: 'tonho', dica: 'Um corixo fundo corta a mata. Um lenhador derruba o tronco seco e faz a ponte.' },
      arena: { tipo: 'horda', titulo: 'O acampamento da comitiva', ondas: [{ zumbis: onda('peao', 'peao', 'peao', 'queixada', 'queixada', 'tuiuiu') }] },
      bau: { fichas: 190, projeto: true } },
    { id: 'pa_s_ninhal', area: 'ninhal', pos: 0.85, abre: { char: 'chico', dica: 'O ninho mais alto do ninhal guarda um brilho. Só a vara de salto do Seu Chico alcança (vença o Rei Jacaré para recrutá-lo).' },
      bau: { fichas: 200, fragmento: 2 } },
  ],
};
