// Geografia estilizada da campanha: contorno do Brasil (lon/lat simplificado), rios e onde cada destino fica.
// Só decoração: os nós vêm dos dados (MAPS). Mapa que não estiver em GEO ganha um lugar automático no interior.

export type LonLat = [number, number];

/** Contorno do Brasil, sentido horário a partir do Oiapoque (simplificado, ~60 pontos). */
export const BRASIL: LonLat[] = [
  [-51.6, 4.3], [-50.6, 2.2], [-50.0, 1.0], [-49.4, -0.2], [-48.4, -0.8], [-47.2, -0.6], [-45.6, -1.2], [-44.4, -2.4],
  [-42.6, -2.7], [-41.0, -2.9], [-39.4, -3.3], [-38.0, -4.4], [-37.0, -4.9], [-35.4, -5.1], [-34.9, -6.6], [-34.8, -8.0],
  [-35.2, -9.3], [-36.4, -10.5], [-37.4, -11.6], [-38.4, -12.9], [-38.9, -14.0], [-39.0, -15.6], [-39.2, -17.6],
  [-39.7, -19.3], [-40.2, -20.4], [-41.0, -21.6], [-41.9, -22.9], [-43.2, -23.0], [-44.7, -23.4], [-46.3, -24.0],
  [-47.8, -25.0], [-48.6, -26.4], [-48.7, -28.3], [-49.7, -29.4], [-50.6, -30.9], [-51.9, -32.2], [-53.4, -33.7],
  [-53.5, -32.5], [-54.6, -31.5], [-56.0, -30.9], [-57.6, -30.2], [-56.2, -28.6], [-55.0, -27.6], [-53.8, -27.1],
  [-54.6, -25.6], [-54.2, -24.0], [-55.4, -23.0], [-55.8, -22.3], [-57.8, -22.1], [-58.0, -20.2], [-57.6, -18.2],
  [-58.4, -16.8], [-60.2, -16.2], [-60.4, -13.6], [-62.2, -12.8], [-64.4, -12.4], [-65.4, -11.0], [-66.6, -9.9],
  [-68.6, -11.0], [-70.4, -11.0], [-70.6, -9.6], [-72.4, -9.6], [-73.8, -7.4], [-73.0, -5.6], [-70.2, -4.3],
  [-69.6, -1.6], [-69.4, 0.8], [-70.0, 1.6], [-67.6, 2.0], [-66.8, 1.2], [-65.4, 0.8], [-64.0, 1.6], [-64.2, 3.6],
  [-62.8, 4.0], [-61.2, 4.6], [-60.6, 5.2], [-59.8, 4.4], [-59.6, 2.2], [-58.6, 1.4], [-56.4, 1.9], [-54.6, 2.4],
  [-53.0, 2.2], [-52.0, 3.4],
];

/** Rios (linhas finas sobre a terra): Amazonas + afluentes, São Francisco, Paraná, Paraguai. */
export const RIOS: LonLat[][] = [
  [[-70.0, -4.2], [-67.0, -3.4], [-64.6, -3.6], [-62.0, -3.3], [-60.0, -3.1], [-58.4, -2.8], [-56.0, -2.4], [-54.0, -2.2], [-52.0, -1.6], [-50.4, -0.6]],
  [[-60.0, -3.1], [-61.6, -1.6], [-63.6, -0.6], [-66.8, 0.2]],
  [[-58.4, -2.8], [-59.6, -5.2], [-61.2, -7.8], [-62.6, -9.4]],
  [[-56.0, -2.4], [-56.4, -5.0], [-56.6, -8.0], [-56.0, -10.6]],
  [[-52.0, -1.6], [-52.4, -4.0], [-52.0, -7.0], [-52.6, -10.2]],
  [[-46.4, -19.6], [-45.0, -17.0], [-43.6, -14.4], [-42.4, -12.0], [-40.4, -9.4], [-38.4, -9.6], [-36.6, -10.4]],
  [[-51.0, -19.8], [-52.6, -22.0], [-54.2, -24.4], [-54.6, -25.6]],
  [[-56.2, -16.0], [-57.0, -18.0], [-57.6, -20.0], [-57.8, -22.0]],
];

/** Onde cada destino conhecido fica, a cidade mostrada e um empurrão em px lógicos (Recife e Olinda são vizinhas). */
export interface GeoDestino { cidade: string; ll: LonLat; dx?: number; dy?: number; bioma?: 'mata' | 'cidade' | 'agua' }
export const GEO: Record<string, GeoDestino> = {
  marco_zero: { cidade: 'Recife · PE', ll: [-35.0, -8.2], dx: 0, dy: 6 },
  olinda: { cidade: 'Olinda · PE', ll: [-35.0, -7.9], dx: -12, dy: -10 },
  pelourinho: { cidade: 'Salvador · BA', ll: [-38.7, -12.9] },
  veropeso: { cidade: 'Belém · PA', ll: [-48.6, -1.5] },
  lapa: { cidade: 'Rio de Janeiro · RJ', ll: [-43.3, -22.7] },
  amazonia: { cidade: 'Floresta · AM', ll: [-62.5, -4.2], bioma: 'mata' },
  pantanal: { cidade: 'Pantanal · MS', ll: [-56.6, -18.6], bioma: 'agua' },
};

/** Lugar automático (mapa novo sem entrada em GEO): espalha pelo interior, determinístico pelo id. */
export function geoDe(id: string, idx: number): GeoDestino {
  const g = GEO[id];
  if (g) return g;
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const a = (h % 360) * (Math.PI / 180), r = 3 + (idx % 4) * 2.2;
  return { cidade: '', ll: [-50 + Math.cos(a) * r * 1.4, -12 + Math.sin(a) * r] };
}

export const BBOX = { lon0: -74.5, lon1: -34.2, lat0: 5.6, lat1: -34.2 };

/** Projeção equirretangular (com o cosseno da latitude média) que encaixa o Brasil num retângulo. */
export interface Proj { x(ll: LonLat): number; y(ll: LonLat): number; s: number; ox: number; oy: number }
export type Caixa = typeof BBOX;
/** Caixa que envolve os destinos (com folga), dentro do Brasil: no celular o mapa aproxima onde a rota passa. */
export function caixaDestinos(lls: LonLat[], folga = 4): Caixa {
  if (!lls.length) return BBOX;
  const lon0 = Math.max(BBOX.lon0, Math.min(...lls.map((p) => p[0])) - folga), lon1 = Math.min(BBOX.lon1, Math.max(...lls.map((p) => p[0])) + folga);
  const lat0 = Math.min(BBOX.lat0, Math.max(...lls.map((p) => p[1])) + folga), lat1 = Math.max(BBOX.lat1, Math.min(...lls.map((p) => p[1])) - folga);
  return { lon0, lon1, lat0, lat1 };
}
export function projetar(W: number, H: number, area: { x: number; y: number; w: number; h: number }, bb: Caixa = BBOX): Proj {
  const k = Math.cos((15 * Math.PI) / 180);
  const bw = (bb.lon1 - bb.lon0) * k, bh = bb.lat0 - bb.lat1;
  const s = Math.min(area.w / bw, area.h / bh);
  const ox = area.x + (area.w - bw * s) / 2, oy = area.y + (area.h - bh * s) / 2;
  void W; void H;
  return { s, ox, oy, x: (ll) => ox + (ll[0] - bb.lon0) * k * s, y: (ll) => oy + (bb.lat0 - ll[1]) * s };
}
