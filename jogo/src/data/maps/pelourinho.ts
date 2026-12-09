// Pelourinho · Salvador (BA): 11 áreas da Cidade Baixa (Farol da Barra) à Cidade Alta (topo do Elevador Lacerda).
// Cenário em ART_EXP.PELOURINHO (mesmo contrato do MAP). Ids das áreas (o cenário usa os mesmos): farol, comercio,
// modelo, plano, ladeiras, largo, rosario, casaroes, terreiro, tome, elevador. Doc: mecanicas2.html, MAP-16 a MAP-21.
import type { MapDef } from './index';
import type { MapaRedesenho } from './encontros';
import { ZOMBIES, type ZombieId } from '../zombies';

// Zumbis novos entram aos poucos (arte/IA de outros agentes): só vão para as ondas os que já estão no bestiário com
// arte. Mini boss e chefe caem num substituto do mesmo porte enquanto não existem, para a arena nunca ficar vazia.
const tem = (k: string): boolean => !!(ZOMBIES as Record<string, { art: string | null } | undefined>)[k]?.art;
const z = (k: string, sub?: ZombieId): ZombieId[] => (tem(k) ? [k as ZombieId] : sub ? [sub] : []);
const onda = (...ks: (string | [string, ZombieId])[]): ZombieId[] => ks.flatMap((k) => (Array.isArray(k) ? z(k[0], k[1]) : z(k)));

/** um zumbi só (ladrão, elite): o próprio se tiver arte, senão o substituto */
const z1 = (k: string, sub: ZombieId): ZombieId => z(k, sub)[0] ?? sub;

export const PELOURINHO: MapDef & MapaRedesenho = {
  id: 'pelourinho',
  nome: 'Pelourinho',
  desc: 'Salvador: do Farol da Barra ao topo do Elevador Lacerda, subindo da Cidade Baixa pelo Plano Inclinado até o Largo do Pelourinho. Estreia do Estalador; o Zumbi Percussionista bate o ritmo a partir do Largo. Mini boss no Terreiro de Jesus, chefe no Elevador.',
  art: 'PELOURINHO',
  areas: 11,
  requer: 'olinda',
  nivelRecomendado: 11,
  // 12 tipos: errante, corredor, cuspidor, gritador, barrigudo, saltador, Estalador (estreia), Percussionista, Baiana e Turista (locais)
  // · mini boss O Vendedor de Fitas · chefe O Ascensorista. Rastejante fica de fora (calçada de pedra, não tem onde se esconder).
  ondas: {
    farol: [onda('errante', 'errante', 'corredor', 'turista'), onda('errante', 'corredor', 'corredor', 'errante')],
    comercio: [onda('errante', 'baiana', 'corredor', 'cuspidor'), onda('errante', 'corredor', 'corredor', 'errante', 'gritador')],
    modelo: [onda('errante', 'corredor', 'cuspidor', 'turista', 'barrigudo'), onda('gritador', 'errante', 'corredor', 'corredor', 'errante')],
    plano: [onda('baiana', 'estalador', 'corredor', 'errante', 'saltador'), onda('saltador', 'errante', 'estalador', 'cuspidor', 'barrigudo')],
    ladeiras: [onda('corredor', 'corredor', 'turista', 'estalador', 'errante'), onda('saltador', 'gritador', 'errante', 'estalador', 'errante', 'cuspidor')],
    largo: [onda('baiana', 'percussionista', 'corredor', 'corredor', 'estalador', 'errante'), onda('barrigudo', 'errante', 'estalador', 'corredor', 'cuspidor', 'saltador')],
    rosario: [onda('estalador', 'turista', 'cuspidor', 'errante', 'corredor'), onda('barrigudo', 'corredor', 'percussionista', 'estalador', 'corredor', 'gritador')],
    casaroes: [onda('saltador', 'saltador', 'baiana', 'estalador', 'corredor', 'percussionista'), onda('barrigudo', 'gritador', 'errante', 'cuspidor', 'estalador', 'estalador')],
    terreiro: [onda('baiana', 'estalador', 'corredor', 'percussionista', 'saltador'), onda(['vendedorfitas', 'chorona'])],
    tome: [onda('turista', 'corredor', 'estalador', 'estalador', 'percussionista', 'saltador'), onda('gritador', 'saltador', 'barrigudo', 'percussionista', 'estalador', 'cuspidor', 'estalador')],
    elevador: [onda(['ascensorista', 'meianoite'])],
  },
  arenaPos: { terreiro: [0.5, 0.85], elevador: [0.8] },
  areaLen: { elevador: 1920 },
  semVasculhar: ['elevador'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~4 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'Carnaval eterno: um trio elétrico desgovernado atravessa a arena numa faixa avisada (luz e grave antes) e varre tudo, zumbi ou squad. Puxe a horda para a faixa e saia na hora. O Percussionista bate o ritmo: mate primeiro.',
  areasRota: ['farol', 'modelo', 'plano', 'largo', 'terreiro', 'tome', 'elevador'],
  rota: [
    { id: 'pe1', area: 'farol', tipo: 'horda', titulo: 'Farol da Barra',
      ondas: [{ zumbis: onda('errante', 'turista', 'corredor', 'baiana') }, { zumbis: onda('errante', 'corredor', 'cuspidor', 'corredor', 'errante'), atraso: 1 }] },
    { id: 'pe2', area: 'modelo', tipo: 'perseguicao', titulo: 'O turista levou a câmera!', perseguicao: { ladrao: z1('turista', 'corredor'), vida: 180, tempo: 22, premio: 'fichas' },
      ondas: [{ zumbis: onda('errante', 'corredor', 'cuspidor', 'barrigudo', 'gritador') }] },
    { id: 'pe3', area: 'plano', tipo: 'sobreviver', titulo: 'Segure até o Plano subir!',
      sobreviver: { dur: 35, maxVivos: 6, pool: onda('estalador', 'errante', 'corredor', 'saltador', 'baiana') },
      ondas: [{ zumbis: onda('baiana', 'estalador', 'corredor', 'errante'), elite: 'blindado' }] },
    { id: 'pe4', area: 'largo', tipo: 'perigo', titulo: 'O trio elétrico vem aí!', gimmick: 'pelourinho_trio',
      ondas: [{ zumbis: onda('baiana', 'percussionista', 'corredor', 'corredor', 'estalador') }, { zumbis: onda('barrigudo', 'errante', 'estalador', 'cuspidor', 'saltador'), atraso: 1, elite: 'furioso' }] },
    { id: 'pe5', area: 'terreiro', tipo: 'elite', titulo: 'O Vendedor de Fitas', elite: { id: z1('vendedorfitas', 'chorona') },
      ondas: [{ zumbis: onda('baiana', 'estalador', 'corredor', 'percussionista', 'saltador') }] },
    { id: 'pe6', area: 'tome', tipo: 'defender', titulo: 'Proteja o gerador do Elevador!', defender: { alvo: 'gerador', vida: 900 }, gimmick: 'pelourinho_trio',
      ondas: [{ zumbis: onda('turista', 'corredor', 'estalador', 'estalador', 'percussionista', 'saltador') }, { zumbis: onda('gritador', 'saltador', 'barrigudo', 'percussionista', 'cuspidor', 'baiana'), atraso: 1, elite: 'regenera' }] },
    { id: 'pec', area: 'elevador', pos: 0.8, tipo: 'chefe', titulo: 'O Ascensorista', ondas: [{ zumbis: [z1('ascensorista', 'meianoite')] }] },
  ],
  desafios: [
    { id: 'pe_trio', nome: 'Atrás do trio: acerte a horda 6 vezes com o trio elétrico ou as caixas de som', tipo: 'usarGimmick', alvo: 6, premio: { fichas: 70 } },
    { id: 'pe_perfeita', nome: 'Axé limpo: 2 arenas sem levar dano', tipo: 'arenaPerfeita', alvo: 2, premio: { fichas: 60, fragmento: 1 } },
    { id: 'pe_recruta', nome: 'Ninguém fica pra trás: o recruta termina o chefe vivo', tipo: 'recrutaVivo', alvo: 1, premio: { fichas: 75 } },
  ],
  secretas: [
    { id: 'pe_s_casarao', area: 'largo', pos: 0.2, abre: { char: 'biu', dica: 'O portão de ferro do casarão azul está soldado e enferrujado. Um serralheiro arranca na marreta.' },
      arena: { tipo: 'horda', titulo: 'O ensaio no casarão', ondas: [{ zumbis: onda('percussionista', 'percussionista', 'estalador', 'baiana', 'corredor') }] },
      bau: { fichas: 110, projeto: true } },
    { id: 'pe_s_terreiro', area: 'terreiro', pos: 0.1, abre: { char: 'chico', dica: 'Atrás da igreja, a terra do canteiro está fofa e alguém enterrou algo ali. A enxada de agricultor desenterra.' },
      bau: { fichas: 90, fragmento: 1 } },
  ],
};
