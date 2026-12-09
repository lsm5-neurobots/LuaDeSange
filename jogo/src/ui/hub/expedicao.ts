// Escolha do destino (tela de campanha: mapa-múndi com a rota dos destinos) e partida da expedição manual.
import { go } from '../../core/router';
import { G } from '../../game/state';
import { MAPS } from '../../data/maps';
import { mapLivre, mapPronto } from './mapSelect';
import { openCampanha } from '../campanha/campanha';

/** Último mapa escolhido (se ainda livre) ou o primeiro mapa. */
export function mapaInicial(): string {
  const s = G(), u = s.ultimoMapa;
  return u && MAPS[u] && mapLivre(s, MAPS[u]) && mapPronto(MAPS[u]) ? u : 'marco_zero';
}

/**
 * Parte para a expedição no mapa (a tela da expedição monta o time do Hub, o plano, o início e os kits).
 * Energia: a tela de campanha já bloqueia o PARTIR com `podeExpedir` (game/energia.ts) e mostra o custo; o GASTO
 * (`gastar`) fica com o fluxo de energia (não é feito aqui, para não cobrar em dobro).
 */
export function partir(mapId: string): void {
  go('expedition', { mapId });
}

/** Abre a tela de campanha. */
export function openMapa(): void {
  // abre no último destino jogado; sem ele, no próximo destino da campanha (a tela valida se está liberado)
  openCampanha({ inicial: G().ultimoMapa, partir });
}
