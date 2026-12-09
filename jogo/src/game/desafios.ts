// Desafios opcionais e salas secretas dos mapas (contrato em data/maps/encontros.ts).
// Regras puras: avaliar(métricas, desafio) e aplicarDesafios(s, r) (chamado no fim da expedição por rewards.ts).
import type { Desafio, MapaRedesenho, SalaSecreta } from '../data/maps/encontros';
import { MAPS } from '../data/maps';
import { ELENCO, isCharId } from '../data/elenco';
import type { MetricasExpedicao, ExpeditionResult } from '../expedition/types';
import { gain } from './economy';
import { addLog, type GameState } from './state';
import { addProjeto, equipped } from './weapons';

type MapaExtra = Partial<Pick<MapaRedesenho, 'desafios' | 'secretas'>>;

export const desafiosDoMapa = (mapId: string): Desafio[] => (MAPS[mapId] as unknown as MapaExtra | undefined)?.desafios ?? [];
export const secretasDoMapa = (mapId: string): SalaSecreta[] => (MAPS[mapId] as unknown as MapaExtra | undefined)?.secretas ?? [];

/** Desafios que exigem a vitória no mapa (o resto vale mesmo caindo/recuando). */
const EXIGE_VITORIA: Desafio['tipo'][] = ['tempoMax', 'semCair', 'semDano', 'recrutaVivo'];

/** O desafio foi cumprido nestas métricas? (`sucesso` = o mapa foi vencido) */
export function avaliar(m: MetricasExpedicao | undefined, d: Desafio, sucesso = true): boolean {
  if (!m) return false;
  if (EXIGE_VITORIA.includes(d.tipo) && !sucesso) return false;
  switch (d.tipo) {
    case 'comboMin': return m.comboMax >= d.alvo;
    case 'semCair': return m.quedas <= d.alvo;
    case 'tempoMax': return m.tempo > 0 && m.tempo <= d.alvo;
    case 'recrutaVivo': return !!m.recrutaVivo;
    case 'semDano': return m.danoRecebido <= d.alvo;
    case 'arenaPerfeita': return m.arenasPerfeitas >= d.alvo;
    case 'usarGimmick': return m.gimmickUsos >= d.alvo;
    case 'eliteSemDano': return Number(m.eliteSemDano) >= Math.max(1, d.alvo);
    case 'secretas': return (m.secretas?.length ?? 0) >= d.alvo;
  }
  return false;
}

/** Texto curto da meta, para a UI ("Combo de 30", "Em até 4:00"...). */
export function metaTexto(d: Desafio): string {
  const t = (n: number) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;
  switch (d.tipo) {
    case 'comboMin': return `Combo de ${d.alvo}`;
    case 'semCair': return d.alvo ? `No máximo ${d.alvo} queda${d.alvo > 1 ? 's' : ''}` : 'Sem ninguém cair';
    case 'tempoMax': return `Vença em até ${t(d.alvo)}`;
    case 'recrutaVivo': return 'Recruta vivo no fim';
    case 'semDano': return d.alvo ? `Receba no máximo ${d.alvo} de dano` : 'Vença sem levar dano';
    case 'arenaPerfeita': return `${d.alvo} arena${d.alvo > 1 ? 's' : ''} sem dano`;
    case 'usarGimmick': return `Use a armadilha do mapa ${d.alvo}x`;
    case 'eliteSemDano': return 'Derrote um elite sem dano';
    case 'secretas': return `Ache ${d.alvo} sala${d.alvo > 1 ? 's' : ''} secreta${d.alvo > 1 ? 's' : ''}`;
  }
  return d.nome;
}

export const premioTexto = (p: { fichas?: number; fragmento?: number; projeto?: boolean }): string =>
  [p.fichas ? `${p.fichas} fichas` : '', p.fragmento ? `${p.fragmento} fragmento${p.fragmento > 1 ? 's' : ''}` : '', p.projeto ? 'projeto' : ''].filter(Boolean).join(' + ');

export interface DesafioFeito { id: string; nome: string; novo: boolean; premio: Desafio['premio'] }
export interface SecretaAchada { id: string; novo: boolean; bau: SalaSecreta['bau']; /** quem abre (nome) */ quem?: string }
export interface ResultadoDesafios { desafios: DesafioFeito[]; secretas: SecretaAchada[] }

/** Dica (e quem abre) de uma sala: usada na UI do mapa. */
export function quemAbre(sala: SalaSecreta): string | undefined {
  const c = sala.abre.char;
  return c && isCharId(c) ? ELENCO[c]?.nome : undefined;
}

/**
 * Fim da expedição: marca desafios novos e salas achadas; paga o prêmio só na 1ª vez (por desafio/sala).
 * Salas: o baú é pago aqui (uma vez por sala); se o motor já puser o baú no loot, zere `bau` no motor.
 */
export function aplicarDesafios(s: GameState, r: ExpeditionResult): ResultadoDesafios {
  const out: ResultadoDesafios = { desafios: [], secretas: [] };
  const m = r.metricas;
  if (!m) return out;
  s.desafios = { ...(s.desafios ?? {}) };
  s.secretas = { ...(s.secretas ?? {}) };

  // salas secretas achadas (antes dos desafios: o desafio 'secretas' conta as desta expedição)
  const salas = secretasDoMapa(r.mapId), achadas = s.secretas[r.mapId] ?? [];
  for (const id of new Set(m.secretas ?? [])) {
    const sala = salas.find((x) => x.id === id);
    if (!sala) continue;
    const novo = !achadas.includes(id);
    out.secretas.push({ id, novo, bau: sala.bau, quem: quemAbre(sala) });
    if (!novo) continue;
    s.secretas[r.mapId] = [...(s.secretas[r.mapId] ?? []), id];
    gain(s, { fichas: sala.bau.fichas, ...(sala.bau.fragmento ? { fragmento_lunar: sala.bau.fragmento } : {}) });
    if (sala.bau.projeto) { const f = equipped(s, s.lider ?? 'hero').familia; if (!s.projetos.includes(f)) s.projetos.push(f); addProjeto(s, f); }
    addLog(s, `Sala secreta achada em ${MAPS[r.mapId]?.nome ?? r.mapId}: <b>${premioTexto({ ...sala.bau })}</b>.`);
  }

  // desafios
  const feitos = s.desafios[r.mapId] ?? [];
  for (const d of desafiosDoMapa(r.mapId)) {
    if (!avaliar(m, d, r.sucesso)) continue;
    const novo = !feitos.includes(d.id);
    out.desafios.push({ id: d.id, nome: d.nome, novo, premio: d.premio });
    if (!novo) continue;
    s.desafios[r.mapId] = [...(s.desafios[r.mapId] ?? []), d.id];
    gain(s, { fichas: d.premio.fichas, ...(d.premio.fragmento ? { fragmento_lunar: d.premio.fragmento } : {}) });
    addLog(s, `Desafio cumprido: <b>${d.nome}</b> (${premioTexto(d.premio)}).`);
  }
  return out;
}
