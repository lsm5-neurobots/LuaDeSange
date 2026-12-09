// Floresta Amazônica · Manaus (AM) → floresta: 12 áreas do porto flutuante de Manaus, pelo Mercado Adolpho Lisboa, pelo Teatro Amazonas
// e pelo Encontro das Águas, entrando pela comunidade ribeirinha, pelo igarapé e pela terra firme até a samaúma gigante, o seringal,
// o garimpo, o igapó e a várzea da Cobra-Grande.
// Cenário em ART_EXP.AMAZONIA (art-src/map/amazonia.js, mesmo contrato do MAP). Ids das áreas (o cenário usa os mesmos):
// porto, adolpho, teatro, encontro, ribeirinha, igarape, terrafirme, samauma, seringal, garimpo, igapo, varzea.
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

export const AMAZONIA: MapDef & MapaRedesenho = {
  id: 'amazonia',
  nome: 'Floresta Amazônica',
  desc: 'Manaus e a floresta: do porto flutuante pelo Mercado Adolpho Lisboa, pelo Teatro Amazonas e pelo Encontro das Águas, entrando pela comunidade ribeirinha, pelo igarapé e pela mata de terra firme até a samaúma gigante, o seringal abandonado, o garimpo, o igapó e a várzea. Estreia do Seringueiro, do Garimpeiro, do Bugio e do Cardume de Piranhas. Mini boss A Onça-Pintada na samaúma, chefe A Cobra-Grande na várzea.',
  art: 'AMAZONIA',
  areas: 12,
  requer: 'lapa',
  nivelRecomendado: 22,
  // 12 tipos: novos seringueiro, garimpeiro, bugio, piranha · mini boss A Onça-Pintada · chefe A Cobra-Grande
  // + reaproveitados errante, corredor, cuspidor, rastejante, saltador, barqueiro.
  // MAP-38: piranha só em área com água (encontro, ribeirinha, igarape, igapo, varzea); bugio em área de mata; garimpeiro/seringueiro em dupla no garimpo.
  ondas: {
    porto: [onda('errante', 'errante', 'corredor', 'rastejante', 'errante'), onda('barqueiro', 'errante', 'corredor', 'cuspidor', 'barqueiro')],
    adolpho: [onda('errante', 'seringueiro', 'corredor', 'cuspidor', 'errante'), onda('seringueiro', 'errante', 'cuspidor', 'corredor', 'saltador')],
    teatro: [onda('errante', 'corredor', 'saltador', 'cuspidor', 'errante'), onda('seringueiro', 'corredor', 'garimpeiro', 'errante', 'saltador', 'cuspidor')],
    encontro: [onda('barqueiro', 'errante', 'barqueiro', 'corredor', 'cuspidor'), onda('barqueiro', 'saltador', 'piranha', 'barqueiro', 'corredor', 'cuspidor')],
    ribeirinha: [onda('errante', 'corredor', 'rastejante', 'cuspidor', 'errante'), onda('barqueiro', 'seringueiro', 'piranha', 'corredor', 'saltador', 'cuspidor')],
    igarape: [onda('rastejante', 'errante', 'piranha', 'corredor', 'errante'), onda('piranha', 'piranha', 'seringueiro', 'saltador', 'cuspidor', 'errante')],
    terrafirme: [onda('bugio', 'bugio', 'errante', 'corredor', 'cuspidor'), onda('bugio', 'bugio', 'seringueiro', 'saltador', 'rastejante', 'errante')],
    samauma: [onda('bugio', 'seringueiro', 'corredor', 'saltador', 'errante'), onda(['onca', 'passista'], 'bugio', 'bugio')],
    seringal: [onda('seringueiro', 'seringueiro', 'errante', 'corredor', 'cuspidor'), onda('seringueiro', 'seringueiro', 'saltador', 'bugio', 'rastejante', 'errante')],
    garimpo: [onda('garimpeiro', 'garimpeiro', 'errante', 'corredor', 'cuspidor'), onda('garimpeiro', 'garimpeiro', 'seringueiro', 'saltador', 'rastejante', 'cuspidor')],
    igapo: [onda('piranha', 'piranha', 'barqueiro', 'errante', 'saltador'), onda('piranha', 'piranha', 'seringueiro', 'garimpeiro', 'bugio', 'cuspidor', 'rastejante')],
    varzea: [onda(['cobragrande', 'maquinista'])],
  },
  arenaPos: { samauma: [0.5, 0.85], varzea: [0.8] },
  areaLen: { varzea: 1920 },
  semVasculhar: ['varzea'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~4,5 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'Rio e mata: no Encontro das Águas o squad luta numa canoa que desce o rio (borda = água e piranha; Barqueiros abordam dos lados) e, na mata, a lama do igarapé e do garimpo deixa todo mundo lento: lute na terra firme, puxe a horda para a lama.',
  areasRota: ['porto', 'teatro', 'encontro', 'igarape', 'samauma', 'garimpo', 'varzea'],
  rota: [
    { id: 'am1', area: 'porto', tipo: 'horda', titulo: 'Porto flutuante',
      ondas: [{ zumbis: onda('errante', 'barqueiro', 'corredor', 'rastejante', 'seringueiro') }, { zumbis: onda('barqueiro', 'errante', 'corredor', 'cuspidor', 'seringueiro'), atraso: 1 }] },
    { id: 'am2', area: 'teatro', tipo: 'defender', titulo: 'Proteja quem se escondeu no Teatro!', defender: { alvo: 'sobrevivente', vida: 1200 },
      ondas: [{ zumbis: onda('errante', 'corredor', 'saltador', 'cuspidor', 'seringueiro') }, { zumbis: onda('seringueiro', 'corredor', 'garimpeiro', 'errante', 'saltador'), atraso: 1 }] },
    { id: 'am3', area: 'encontro', tipo: 'perigo', titulo: 'A canoa no Encontro das Águas', gimmick: 'amazonia_canoa', perigos: ['plataformaMovel'],
      ondas: [{ zumbis: onda('barqueiro', 'piranha', 'barqueiro', 'corredor', 'cuspidor') }, { zumbis: onda('barqueiro', 'saltador', 'piranha', 'piranha', 'corredor'), atraso: 1, elite: 'veloz' }] },
    { id: 'am4', area: 'igarape', tipo: 'ninhos', titulo: 'Quebre as tocas das piranhas!', perigos: ['lama'], gimmick: 'amazonia_lama', ninhos: { n: 3, vida: 480, intervalo: 5, pool: onda('piranha', 'rastejante', 'errante') },
      ondas: [{ zumbis: onda('seringueiro', 'saltador', 'cuspidor', 'errante', 'piranha'), elite: 'regenera' }] },
    { id: 'am5', area: 'samauma', tipo: 'elite', titulo: 'A Onça-Pintada', elite: { id: z1('onca', 'passista') },
      ondas: [{ zumbis: onda('bugio', 'seringueiro', 'corredor', 'saltador', 'bugio') }] },
    { id: 'am6', area: 'garimpo', tipo: 'perseguicao', titulo: 'O garimpeiro levou o ouro!', perigos: ['lama'], gimmick: 'amazonia_lama', perseguicao: { ladrao: z1('garimpeiro', 'corredor'), vida: 600, tempo: 25, premio: 'fragmento' },
      ondas: [{ zumbis: onda('garimpeiro', 'garimpeiro', 'errante', 'corredor', 'cuspidor') }, { zumbis: onda('garimpeiro', 'seringueiro', 'saltador', 'rastejante', 'bugio', 'cuspidor'), atraso: 1, elite: 'blindado' }] },
    { id: 'amc', area: 'varzea', pos: 0.8, tipo: 'chefe', titulo: 'A Cobra-Grande', perigos: ['lama'], ondas: [{ zumbis: [z1('cobragrande', 'maquinista')] }] },
  ],
  desafios: [
    { id: 'am_canoa', nome: 'Rema, rema: jogue 8 zumbis no rio ou atole na lama', tipo: 'usarGimmick', alvo: 8, premio: { fichas: 100 } },
    { id: 'am_onca', nome: 'Pele de onça: vença a Onça sem levar dano', tipo: 'eliteSemDano', alvo: 1, premio: { fichas: 90, fragmento: 1 } },
    { id: 'am_perfeita', nome: 'Pé no seco: 3 arenas sem levar dano', tipo: 'arenaPerfeita', alvo: 3, premio: { fichas: 110, fragmento: 1 } },
  ],
  secretas: [
    { id: 'am_s_igarape', area: 'igarape', pos: 0.85, abre: { char: 'chico', dica: 'O outro lado do igarapé tem uma palafita com a porta aberta. A vara de salto do agricultor cruza a água.' },
      bau: { fichas: 170, fragmento: 1 } },
    { id: 'am_s_garimpo', area: 'garimpo', pos: 0.15, abre: { char: 'biu', dica: 'O cofre do garimpo tem uma grade de aço grossa. Um serralheiro arranca na marreta.' },
      arena: { tipo: 'horda', titulo: 'A boca da mina', ondas: [{ zumbis: onda('garimpeiro', 'garimpeiro', 'garimpeiro', 'seringueiro', 'bugio') }] },
      bau: { fichas: 160, projeto: true } },
  ],
};
