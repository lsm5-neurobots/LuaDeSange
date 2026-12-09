// Logo da tela de título em pixel art, montado em canvas pequeno e ampliado em passo inteiro pelo CSS.
// O texto sai da fonte Bungee rasterizada com limiar de alfa (borda dura, sem anti-alias); por cima vêm as
// camadas de logo de beat 'em up: sombra, contorno vinho grosso, aro vermelho, preenchimento em faixas
// (brasa → sangue) com dither e escorridos de sangue embaixo de "SANGUE". Design próprio.

const PAD = 8;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

type Mask = Uint8Array;

/** Rasteriza um texto e devolve a máscara (1 = tinta) com limiar duro. */
function textMask(W: number, H: number, text: string, font: string, cx: number, base: number, track = 0): Mask {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = font; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  // espaçamento manual (letter-spacing não existe em todo navegador no canvas)
  const ws = [...text].map((ch) => g.measureText(ch).width);
  const total = ws.reduce((a, b) => a + b, 0) + track * (text.length - 1);
  let x = cx - total / 2;
  [...text].forEach((ch, i) => { g.fillText(ch, Math.round(x), base); x += ws[i] + track; });
  const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= 120 ? 1 : 0;
  return m;
}

function measure(text: string, font: string, track = 0): { w: number; asc: number; desc: number } {
  const g = document.createElement('canvas').getContext('2d')!;
  g.font = font;
  const t = g.measureText(text);
  return { w: t.width + track * (text.length - 1), asc: t.actualBoundingBoxAscent || 0, desc: t.actualBoundingBoxDescent || 0 };
}

/** Dilata a máscara r passos (alterna vizinhança 4 e 8 → borda arredondada em pixel). */
function dilate(m: Mask, W: number, H: number, r: number): Mask {
  let a = m;
  for (let k = 0; k < r; k++) {
    const b = new Uint8Array(a), diag = k % 2 === 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (a[y * W + x]) continue;
      const at = (dx: number, dy: number) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && a[Y * W + X] === 1; };
      if (at(1, 0) || at(-1, 0) || at(0, 1) || at(0, -1) || (diag && (at(1, 1) || at(-1, 1) || at(1, -1) || at(-1, -1)))) b[y * W + x] = 1;
    }
    a = b;
  }
  return a;
}

const hex = (s: string): [number, number, number] => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

export interface LogoArt { cv: HTMLCanvasElement; w: number; h: number }

/**
 * Monta o logo. `wTarget` = largura aproximada em pixels de arte (o CSS amplia em passo inteiro).
 * Chame de novo quando a fonte Bungee terminar de carregar (a primeira versão pode sair com a fonte reserva).
 */
export function renderLogo(wTarget = 300): LogoArt {
  const FAM = '"Bungee", Impact, "Arial Black", sans-serif';
  // tamanho da fonte grande pra "SANGUE" caber em wTarget
  let S = 64;
  const trackB = 1;
  const mB = measure('SANGUE', `400 ${S}px ${FAM}`, trackB);
  S = Math.max(24, Math.floor(S * (wTarget / Math.max(1, mB.w))));
  const fontB = `400 ${S}px ${FAM}`, sT = Math.round(S * 0.5), fontT = `400 ${sT}px ${FAM}`, trackT = Math.max(1, Math.round(sT * 0.12));
  const bigM = measure('SANGUE', fontB, trackB), topM = measure('LUA DE', fontT, trackT);
  const capB = bigM.asc || S * 0.72, capT = topM.asc || sT * 0.72;
  const overlap = Math.round(capT * 0.12);
  const drip = Math.round(S * 0.32);
  const W = Math.ceil(Math.max(bigM.w, topM.w)) + PAD * 2 + 8;
  const yTopBase = PAD + Math.ceil(capT);
  const yBigBase = yTopBase - overlap + Math.ceil(capB) + 4;
  const H = yBigBase + drip + PAD + 4;
  const cx = W / 2;

  const top = textMask(W, H, 'LUA DE', fontT, cx, yTopBase, trackT);
  const big = textMask(W, H, 'SANGUE', fontB, cx, yBigBase, trackB);

  // limites verticais de "SANGUE" (pra faixas do degradê)
  let bTop = H, bBot = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (big[y * W + x]) { if (y < bTop) bTop = y; if (y > bBot) bBot = y; }
  let tTop = H, tBot = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (top[y * W + x]) { if (y < tTop) tTop = y; if (y > tBot) tBot = y; }

  // escorridos: saem das bordas de baixo de "SANGUE"
  const dr = new Uint8Array(W * H), R = rng(4021);
  for (let x = 2; x < W - 2; x++) {
    for (let y = bBot; y >= bBot - Math.round(S * 0.2); y--) {
      if (!big[y * W + x] || big[(y + 1) * W + x]) continue;
      if (R() > 0.06) break;
      const len = 3 + Math.floor(R() * (drip - 4)), wd = R() < 0.45 ? 2 : 1;
      for (let k = 1; k <= len; k++) for (let j = 0; j < wd; j++) if (y + k < H - PAD) dr[(y + k) * W + x + j] = 1;
      // gota na ponta
      if (y + len + 1 < H - 2) { dr[(y + len + 1) * W + x] = 1; if (wd === 2) dr[(y + len + 1) * W + x + 1] = 1; }
      x += 7;
      break;
    }
  }

  const all = new Uint8Array(W * H);
  for (let i = 0; i < all.length; i++) all[i] = top[i] | big[i] | dr[i];
  const in3 = dilate(all, W, H, 3), in4 = dilate(in3, W, H, 1);

  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H), px = img.data;
  const put = (i: number, col: [number, number, number], a = 255) => { px[i * 4] = col[0]; px[i * 4 + 1] = col[1]; px[i * 4 + 2] = col[2]; px[i * 4 + 3] = a; };

  const SHADOW = hex('#07020a'), PLUM = hex('#26061c'), RIM = hex('#ff3d63');
  const BANDS = ['#fff6cf', '#ffd23f', '#ffa02e', '#ff5a2e', '#ff2e4d', '#c8143a', '#8a0a2a'].map(hex);
  const WHITE = hex('#ffffff'), LILAC = hex('#e6dcf5'), LILAC2 = hex('#b9a8d6'), HI = hex('#fffbea');
  const DRIP = hex('#9c0c2e'), DRIPHI = hex('#ff4a5e');

  // sombra (deslocada pra baixo/direita) → contorno → aro
  const SH = 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const sy = y - SH, sx = x - 1;
    if (sy >= 0 && sx >= 0 && in4[sy * W + sx]) put(i, SHADOW);
  }
  for (let i = 0; i < all.length; i++) {
    if (in4[i] && !in3[i]) put(i, RIM);
    if (in3[i]) put(i, PLUM);
  }
  // preenchimentos
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (big[i]) {
      const t = (y - bTop) / Math.max(1, bBot - bTop), f = t * BANDS.length;
      let b = Math.min(BANDS.length - 1, Math.floor(f));
      // dither de 1 linha na fronteira entre faixas
      if (f - b > 0.82 && (x + y) % 2 === 0 && b < BANDS.length - 1) b++;
      const above = y > 0 && big[(y - 1) * W + x];
      put(i, !above ? HI : BANDS[b]);
    } else if (top[i]) {
      const t = (y - tTop) / Math.max(1, tBot - tTop);
      const above = y > 0 && top[(y - 1) * W + x];
      put(i, !above ? HI : t < 0.55 ? WHITE : t < 0.8 ? ((x + y) % 2 ? WHITE : LILAC) : t < 0.9 ? LILAC : LILAC2);
    } else if (dr[i]) {
      const left = x > 0 && !dr[i - 1] && !big[i - 1];
      put(i, left ? DRIPHI : DRIP);
    }
  }
  g.putImageData(img, 0, 0);
  return { cv: c, w: W, h: H };
}
