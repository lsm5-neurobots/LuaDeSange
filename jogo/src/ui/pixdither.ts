// Ferramentas de pixel art com dither ordenado 2×2 (o mesmo padrão da arte dos mapas) para os fundos da UI
// (céu do título e do Hub): degradê do céu sem faixas retangulares, nuvens com borda pontilhada e halo da lua em
// 3 anéis chapados com transição em dither.

export type RGB = [number, number, number];

/** Limiar do dither ordenado 2×2 (Bayer) no pixel (x, y), em ]0,1[. */
export const bayer2 = (x: number, y: number): number => ([0, 2, 3, 1][((y & 1) << 1) | (x & 1)] + 0.5) / 4;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cor do degradê em t (0..1) a partir de paradas [t, rgb]. */
export function gradAt(stops: [number, RGB][], t: number): RGB {
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (t - a) / (b - a || 1);
    return [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)];
  }
  return stops[stops.length - 1][1];
}

/**
 * Céu em degradê vertical quantizado em `levels` cores chapadas, com a passagem entre uma cor e a próxima feita em
 * dither ordenado 2×2 (nada de faixa retangular com borda dura). Pinta as linhas [0, h) e preenche o resto com a última cor.
 */
export function ditherSky(g: CanvasRenderingContext2D, W: number, H: number, h: number, stops: [number, RGB][], levels = 14): void {
  const pal: RGB[] = [];
  for (let i = 0; i < levels; i++) pal.push(gradAt(stops, i / (levels - 1)).map(Math.round) as RGB);
  const img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) {
    const v = Math.min(1, y / Math.max(1, h)) * (levels - 1);
    for (let x = 0; x < W; x++) {
      const k = Math.min(levels - 1, Math.floor(v + bayer2(x, y)));
      const c = pal[k], o = (y * W + x) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}

/**
 * Halo da lua: 3 anéis chapados (cores/alfas fixos, de dentro pra fora) com a borda de cada anel em dither ordenado
 * 2×2. `r` = raio do disco, `ring` = largura de cada anel em px.
 */
export function ditherHalo(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, ring: number, cols: [string, string, string]): void {
  const R = r + ring * 3, edge = Math.max(1, Math.round(ring * 0.45));
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
    const dd = Math.hypot(x, y) - r;
    if (dd <= 0 || dd > ring * 3) continue;
    let k = Math.floor(dd / ring);
    const f = dd - k * ring; // posição dentro do anel
    if (f > ring - edge && bayer2(cx + x, cy + y) < (f - (ring - edge)) / edge) k++; // borda em dither pro anel de fora
    if (k > 2) continue;
    g.fillStyle = cols[k];
    g.fillRect(cx + x, cy + y, 1, 1);
  }
}

/**
 * Nuvem pixel: união de elipses (barriga achatada embaixo), miolo chapado, faixa de cima mais clara e contorno em
 * dither 2×2 (sem retângulo). `wrap` > 0 repete a nuvem na horizontal (faixa que rola em laço).
 */
export function pixCloud(
  g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number,
  body: string, rim: string, rnd: () => number, wrap = 0,
): void {
  const n = 3 + Math.floor(rnd() * 3), blobs: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, bw = w * (0.28 + rnd() * 0.22), bh = h * (0.45 + (1 - Math.abs(t - 0.5) * 2) * 0.55);
    blobs.push([x0 + w * t, y0 + h - bh * 0.55, bw / 2, bh / 2]);
  }
  const put = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    if (wrap > 0) { const X = ((x % wrap) + wrap) % wrap; g.fillRect(X, y, 1, 1); } else g.fillRect(x, y, 1, 1);
  };
  const base = Math.round(y0 + h); // barriga reta (nuvem deitada)
  for (let y = Math.floor(y0 - h * 0.2); y <= base; y++) for (let x = Math.floor(x0 - w * 0.1); x <= Math.ceil(x0 + w * 1.1); x++) {
    let m = 9;
    for (const [bx, by, rx, ry] of blobs) m = Math.min(m, Math.hypot((x - bx) / rx, (y - by) / ry));
    if (m > 1) continue;
    if (m > 0.78 && bayer2(x, y) < (m - 0.78) / 0.22) continue; // contorno pontilhado
    let top = 9; // distância normalizada até a borda de cima → faixa clara
    for (const [bx, by, rx, ry] of blobs) top = Math.min(top, Math.hypot((x - bx) / rx, (y - 1.5 - by) / ry));
    put(x, y, y < base - 1 && top > 1 && m < 0.95 ? rim : body);
  }
}
