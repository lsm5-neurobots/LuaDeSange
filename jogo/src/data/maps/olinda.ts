// Olinda (Centro Histórico): 10 áreas de ladeira em ladeira. Cenário em ART_EXP.OLINDA (mesmo contrato do MAP).
// Ids das áreas (o cenário precisa usar os mesmos): carmo, saofrancisco, misericordia, altodase, amparo,
// quatrocantos, ribeira, saobento, bonfim, bonecos.
import type { MapDef } from './index';
import type { MapaRedesenho } from './encontros';

export const OLINDA: MapDef & MapaRedesenho = {
  id: 'olinda',
  nome: 'Olinda',
  desc: 'Centro Histórico de Olinda: da Praça do Carmo até a Casa dos Bonecos, subindo e descendo ladeiras. Mini boss nos Quatro Cantos, chefe na Casa dos Bonecos.',
  art: 'OLINDA',
  areas: 10,
  requer: 'marco_zero',
  nivelRecomendado: 6,
  ondas: {
    carmo: [['errante', 'errante', 'corredor', 'gritador'], ['errante', 'cuspidor', 'corredor', 'errante']],
    saofrancisco: [['barrigudo', 'errante', 'errante', 'rastejante'], ['saltador', 'errante', 'corredor', 'errante']],
    misericordia: [['saltador', 'saltador', 'errante', 'corredor'], ['gritador', 'barrigudo', 'errante', 'cuspidor']],
    altodase: [['corredor', 'corredor', 'saltador', 'frevista', 'errante'], ['barrigudo', 'cuspidor', 'cuspidor', 'errante', 'rastejante']],
    amparo: [['gritador', 'errante', 'frevista', 'saltador', 'corredor'], ['barrigudo', 'barrigudo', 'errante', 'corredor']],
    quatrocantos: [['frevista', 'errante', 'saltador', 'cuspidor', 'gritador'], ['chorona']],
    ribeira: [['barrigudo', 'errante', 'errante', 'corredor', 'saltador'], ['rastejante', 'rastejante', 'cuspidor', 'frevista', 'gritador']],
    saobento: [['saltador', 'saltador', 'corredor', 'errante', 'frevista'], ['barrigudo', 'cuspidor', 'errante', 'errante', 'corredor']],
    bonfim: [['corredor', 'corredor', 'corredor', 'saltador'], ['gritador', 'barrigudo', 'saltador', 'cuspidor', 'frevista']],
    bonecos: [['meianoite']],
  },
  arenaPos: { bonecos: [0.8] },
  areaLen: { bonecos: 1920 },
  semVasculhar: ['bonecos'],

  // ---------------- REDESENHO (DESIGN-MAPAS.md): 6 arenas + chefe, ~4 min. `ondas` acima fica só por compatibilidade. ----------------
  ideia: 'Olinda é ladeira: barris, carrinhos de tapioca e zumbis descem rolando numa faixa avisada (derrubam quem estiver nela, zumbi ou squad). Os bonecos gigantes do carnaval caídos na rua são armas pegáveis: um giro de boneco varre a fila.',
  areasRota: ['carmo', 'misericordia', 'altodase', 'quatrocantos', 'ribeira', 'bonfim', 'bonecos'],
  rota: [
    { id: 'ol1', area: 'carmo', tipo: 'horda', titulo: 'Bloco dos mortos',
      ondas: [{ zumbis: ['errante', 'errante', 'corredor', 'gritador'] }, { zumbis: ['frevista', 'errante', 'cuspidor', 'corredor'], atraso: 1 }] },
    { id: 'ol2', area: 'misericordia', tipo: 'perigo', titulo: 'Lá vem ladeira abaixo!', gimmick: 'olinda_ladeira',
      ondas: [{ zumbis: ['saltador', 'saltador', 'errante', 'corredor'], lado: 'cima' }, { zumbis: ['barrigudo', 'rastejante', 'errante', 'cuspidor'], atraso: 1 }] },
    { id: 'ol3', area: 'altodase', tipo: 'defender', titulo: 'Proteja a tapioqueira!', defender: { alvo: 'sobrevivente', vida: 700 },
      ondas: [{ zumbis: ['corredor', 'corredor', 'saltador', 'frevista', 'errante'] }, { zumbis: ['barrigudo', 'cuspidor', 'cuspidor', 'errante', 'rastejante'], atraso: 1, elite: 'veloz' }] },
    { id: 'ol4', area: 'quatrocantos', tipo: 'elite', titulo: 'A Chorona nos Quatro Cantos', elite: { id: 'chorona' }, gimmick: 'olinda_bonecos',
      ondas: [{ zumbis: ['frevista', 'errante', 'saltador', 'cuspidor', 'gritador'] }] },
    { id: 'ol5', area: 'ribeira', tipo: 'ninhos', titulo: 'Derrube os estandartes!', ninhos: { n: 3, vida: 320, intervalo: 5, pool: ['frevista', 'errante', 'corredor'] },
      ondas: [{ zumbis: ['barrigudo', 'rastejante', 'cuspidor', 'gritador', 'errante'], elite: 'regenera' }] },
    { id: 'ol6', area: 'bonfim', tipo: 'perseguicao', titulo: 'O folião levou a sombrinha de ouro!', gimmick: 'olinda_ladeira',
      perseguicao: { ladrao: 'frevista', vida: 260, tempo: 22, premio: 'projeto' },
      ondas: [{ zumbis: ['corredor', 'corredor', 'saltador', 'barrigudo'] }, { zumbis: ['gritador', 'saltador', 'cuspidor', 'frevista', 'errante'], atraso: 1, elite: 'furioso' }] },
    { id: 'olc', area: 'bonecos', pos: 0.8, tipo: 'chefe', titulo: 'Boneco da Meia-Noite', gimmick: 'olinda_bonecos', ondas: [{ zumbis: ['meianoite'] }] },
  ],
  desafios: [
    { id: 'ol_bonecos', nome: 'Bloco do Homem da Meia-Noite: acerte a horda 8 vezes com o boneco gigante ou a ladeira', tipo: 'usarGimmick', alvo: 8, premio: { fichas: 55 } },
    { id: 'ol_chorona', nome: 'Sem lágrimas: vença a Chorona sem levar dano', tipo: 'eliteSemDano', alvo: 1, premio: { fichas: 50, fragmento: 1 } },
    { id: 'ol_semcair', nome: 'De pé na ladeira: ninguém do squad cai', tipo: 'semCair', alvo: 1, premio: { fichas: 60 } },
  ],
  secretas: [
    { id: 'ol_s_misericordia', area: 'misericordia', pos: 0.15, abre: { char: 'cida', dica: 'Tem uma escada de corda pendurada na janela alta do casarão. Um gancho de catadora puxa ela até o chão.' },
      bau: { fichas: 90, fragmento: 1 } },
    { id: 'ol_s_ribeira', area: 'ribeira', pos: 0.85, abre: { char: 'tonho', dica: 'A porta de madeira maciça do depósito do Mercado não cede a soco. Um machado de lenhador racha.' },
      arena: { tipo: 'horda', titulo: 'O depósito dos foliões', ondas: [{ zumbis: ['frevista', 'frevista', 'barrigudo', 'gritador', 'saltador'] }] },
      bau: { fichas: 80, projeto: true } },
  ],
};
