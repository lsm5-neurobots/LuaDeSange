// Lapa · Rio de Janeiro (RJ): 11 áreas da Central do Brasil, pela Cinelândia, Lavradio e Escadaria Selarón, ao Circo Voador,
// à Lapa boêmia, a Santa Teresa e ao mirante, até os Arcos da Lapa.
// Cenário em ART_EXP.LAPA (art-src/map/lapa.js, mesmo contrato do MAP). Ids das áreas (o cenário usa os mesmos):
// central, municipal, catedral, lavradio, selaron, circo, boemia, santateresa, guimaraes, mirante, arcos.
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

export const LAPA: MapDef & MapaRedesenho = {
  id: 'lapa',
  nome: 'Lapa',
  desc: 'Rio de Janeiro: da Central do Brasil pela Cinelândia, pelo Lavradio e pela Escadaria Selarón, passando pelo Circo Voador e pela Lapa boêmia, subindo a Santa Teresa até o mirante e voltando aos Arcos. Estreia do Zumbi Malandro, de navalha e ginga. Mini boss A Passista no Circo Voador, chefe O Maquinista do Bonde nos Arcos da Lapa.',
  art: 'LAPA',
  areas: 11,
  requer: 'veropeso',
  nivelRecomendado: 18,
  // 12 tipos: errante, corredor, cuspidor, saltador, Blindado (volta, tropa de choque), Malandro, Grafiteiro, Seresteiro e Garçom (locais)
  // · mini boss O Vendedor de Fitas (2ª arena da boemia) + A Passista (circo) · chefe O Maquinista do Bonde. Rastejante e Estalador ficam de fora (asfalto e calçada).
  ondas: {
    central: [onda('errante', 'errante', 'corredor', 'cuspidor', 'errante'), onda('corredor', 'errante', 'blindado', 'errante')],
    municipal: [onda('errante', 'malandro', 'corredor', 'cuspidor', 'garcom'), onda('blindado', 'errante', 'corredor', 'saltador', 'errante')],
    catedral: [onda('blindado', 'errante', 'malandro', 'corredor', 'blindado'), onda('saltador', 'cuspidor', 'blindado', 'corredor', 'malandro', 'errante')],
    lavradio: [onda('malandro', 'grafiteiro', 'malandro', 'cuspidor', 'corredor'), onda('saltador', 'malandro', 'blindado', 'garcom', 'malandro', 'corredor')],
    selaron: [onda('malandro', 'saltador', 'saltador', 'grafiteiro', 'cuspidor', 'malandro'), onda('blindado', 'malandro', 'corredor', 'blindado', 'saltador', 'errante')],
    circo: [onda('malandro', 'corredor', 'blindado', 'seresteiro', 'malandro', 'saltador'), onda(['passista', 'vendedorfitas'])],
    boemia: [onda('malandro', 'malandro', 'blindado', 'garcom', 'cuspidor', 'seresteiro'), onda(['vendedorfitas', 'chorona'], 'malandro', 'malandro')],
    santateresa: [onda('blindado', 'malandro', 'saltador', 'corredor', 'corredor', 'cuspidor', 'seresteiro'), onda('blindado', 'blindado', 'malandro', 'blindado', 'saltador', 'malandro')],
    guimaraes: [onda('malandro', 'blindado', 'malandro', 'saltador', 'cuspidor', 'corredor', 'garcom'), onda('blindado', 'malandro', 'saltador', 'corredor', 'cuspidor', 'malandro', 'grafiteiro')],
    mirante: [onda('blindado', 'malandro', 'malandro', 'saltador', 'blindado', 'grafiteiro', 'corredor', 'seresteiro'), onda('blindado', 'blindado', 'malandro', 'saltador', 'blindado', 'corredor', 'malandro')],
    arcos: [onda(['maquinista', 'ascensorista'])],
  },
  arenaPos: { circo: [0.5, 0.85], arcos: [0.8] },
  areaLen: { arcos: 1920 },
  semVasculhar: ['arcos'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~4,5 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'O bonde de Santa Teresa voltou a rodar sozinho: na subida o squad luta EM CIMA do bonde em movimento (borda = queda e dano; zumbis saltam dos postes para dentro) e, nas ruas, o bonde cruza a arena numa faixa avisada. Derrube a horda do bonde.',
  areasRota: ['central', 'lavradio', 'selaron', 'circo', 'boemia', 'santateresa', 'arcos'],
  rota: [
    { id: 'la1', area: 'central', tipo: 'horda', titulo: 'Central do Brasil',
      ondas: [{ zumbis: onda('errante', 'malandro', 'corredor', 'cuspidor', 'errante') }, { zumbis: onda('blindado', 'errante', 'corredor', 'garcom', 'errante'), atraso: 1 }] },
    { id: 'la2', area: 'lavradio', tipo: 'perseguicao', titulo: 'O malandro levou a carteira!', perseguicao: { ladrao: z1('malandro', 'corredor'), vida: 300, tempo: 22, premio: 'projeto' },
      ondas: [{ zumbis: onda('malandro', 'grafiteiro', 'cuspidor', 'corredor', 'garcom') }] },
    { id: 'la3', area: 'selaron', tipo: 'ninhos', titulo: 'Apague os glifos da escadaria!', ninhos: { n: 3, vida: 420, intervalo: 5, pool: onda('malandro', 'saltador', 'corredor', 'errante') },
      ondas: [{ zumbis: onda('blindado', 'grafiteiro', 'saltador', 'cuspidor', 'malandro'), elite: 'veloz' }] },
    { id: 'la4', area: 'circo', tipo: 'elite', titulo: 'A Passista no Circo Voador', elite: { id: z1('passista', 'vendedorfitas') },
      ondas: [{ zumbis: onda('malandro', 'corredor', 'blindado', 'seresteiro', 'saltador') }] },
    { id: 'la5', area: 'boemia', tipo: 'defender', titulo: 'Segure a porta do boteco!', defender: { alvo: 'barricada', vida: 1100 },
      ondas: [{ zumbis: onda('malandro', 'malandro', 'blindado', 'garcom', 'cuspidor', 'seresteiro') }, { zumbis: onda('garcom', 'blindado', 'malandro', 'saltador', 'cuspidor', 'grafiteiro'), atraso: 1, elite: 'regenera' }] },
    { id: 'la6', area: 'santateresa', tipo: 'perigo', titulo: 'Em cima do bonde!', gimmick: 'lapa_bonde', perigos: ['plataformaMovel', 'poste'],
      ondas: [{ zumbis: onda('blindado', 'malandro', 'saltador', 'corredor', 'cuspidor', 'seresteiro'), lado: 'cima' }, { zumbis: onda('saltador', 'saltador', 'malandro', 'blindado', 'malandro', 'corredor'), atraso: 1, elite: 'furioso' }] },
    { id: 'lac', area: 'arcos', pos: 0.8, tipo: 'chefe', titulo: 'O Maquinista do Bonde', ondas: [{ zumbis: [z1('maquinista', 'ascensorista')] }] },
  ],
  desafios: [
    { id: 'la_bonde', nome: 'Desce no ponto: jogue 6 zumbis para fora do bonde ou no fio', tipo: 'usarGimmick', alvo: 6, premio: { fichas: 90 } },
    { id: 'la_combo', nome: 'Roda de samba: combo de 30', tipo: 'comboMin', alvo: 30, premio: { fichas: 80, fragmento: 1 } },
    { id: 'la_secretas', nome: 'Conhece a Lapa de cor: abra as 2 salas secretas', tipo: 'secretas', alvo: 2, premio: { fichas: 100, fragmento: 1 } },
  ],
  secretas: [
    { id: 'la_s_santateresa', area: 'santateresa', pos: 0.2, abre: { char: 'chico', dica: 'Um telhado de casarão fica alto demais para subir. A vara de salto do agricultor alcança a janela.' },
      bau: { fichas: 150, fragmento: 1 } },
    { id: 'la_s_lavradio', area: 'lavradio', pos: 0.8, abre: { char: 'tonho', dica: 'A porta do antiquário foi pregada com tábuas de jacarandá. Um machado abre caminho.' },
      arena: { tipo: 'horda', titulo: 'A gafieira escondida', ondas: [{ zumbis: onda('malandro', 'malandro', 'seresteiro', 'garcom', 'grafiteiro', 'saltador') }] },
      bau: { fichas: 140, projeto: true } },
  ],
};
