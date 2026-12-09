// Fundo do Hub em pixel art (gerado uma vez): céu noturno em dither 2×2, Lua de Sangue enorme, Recife em silhueta
// (prédios, torres de igreja, coqueiros, janelas acesas) e névoa no chão. Desenhado em baixa resolução e ampliado
// com `image-rendering: pixelated` — fica com cara de cenário do jogo, sem custo por quadro.

import { bayer2, ditherHalo, ditherSky, pixCloud, type RGB } from '../pixdither';

const W = 480, H = 270;

/** Gerador determinístico (o fundo é sempre o mesmo). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let cached: string | null = null;

/** Data URL do fundo (PNG 480×270). */
export function hubBackdropURL(): string {
  if (cached) return cached;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const R = rng(1977);
  const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  // céu: degradê em dither ordenado 2×2 (roxo profundo no alto → vinho/sangue no horizonte)
  const stops: [number, RGB][] = [
    [0, [10, 5, 22]], [0.35, [28, 10, 48]], [0.62, [74, 14, 52]], [0.8, [138, 24, 50]], [1, [196, 52, 48]],
  ];
  const horizon = 200;
  ditherSky(g, W, H, horizon, stops, 16); // degradê em dither 2×2, sem faixa retangular

  // estrelas (só no alto)
  for (let i = 0; i < 140; i++) {
    const x = R() * W, y = R() * 120, b = R();
    px(x, y, 1, 1, b > 0.85 ? '#fff2cc' : b > 0.5 ? '#c9b6ff' : '#6d5aa8');
    if (b > 0.96) { px(x - 1, y, 3, 1, 'rgba(255,242,204,.55)'); px(x, y - 1, 1, 3, 'rgba(255,242,204,.55)'); }
  }

  // Lua de Sangue: halo em 3 anéis chapados com borda em dither 2×2, disco com crateras e luz de cima
  const mx = 128, my = 78, mr = 44;
  ditherHalo(g, mx, my, mr, 10, ['rgba(255,46,77,.26)', 'rgba(255,46,77,.15)', 'rgba(255,46,77,.07)']);
  for (let y = -mr; y <= mr; y++) {
    const w = Math.floor(Math.sqrt(mr * mr - y * y));
    for (let x = -w; x <= w; x++) {
      const d = Math.hypot(x + 10, y + 12) / (mr * 1.6); // luz vem de cima à esquerda
      const t = Math.min(1, d);
      const col = t < 0.35 ? '#ffb08a' : t < 0.55 ? '#ff6a55' : t < 0.75 ? '#e2304a' : t < 0.92 ? '#a8183a' : '#6e0e2c';
      g.fillStyle = col; g.fillRect(mx + x, my + y, 1, 1);
    }
  }
  const crater = (cx: number, cy: number, r: number) => {
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); px(mx + cx - w, my + cy + y, w * 2 + 1, 1, 'rgba(90,6,30,.45)'); }
    px(mx + cx - r + 1, my + cy - r, r * 2 - 1, 1, 'rgba(255,190,160,.35)');
  };
  crater(-14, -8, 7); crater(12, 4, 9); crater(-4, 18, 5); crater(20, -18, 4); crater(-24, 12, 4); crater(4, -24, 3);
  // borda escura (contorno do disco) em pixel
  g.fillStyle = 'rgba(40,4,20,.6)';
  for (let y = -mr; y <= mr; y++) { const w = Math.floor(Math.sqrt(mr * mr - y * y)); g.fillRect(mx - w, my + y, 1, 1); g.fillRect(mx + w, my + y, 1, 1); }

  // nuvens deitadas longe da lua: miolo chapado, topo aceso pelo luar, contorno em dither
  pixCloud(g, 286, 30, 132, 16, '#2a0c36', '#4a1640', R);
  pixCloud(g, 352, 96, 104, 14, '#44123e', '#6a1c48', R);
  pixCloud(g, 214, 132, 70, 10, '#5a1446', '#82244e', R);

  // silhuetas: camada de trás (mais clara, vinho) e da frente (quase preta), Recife: prédios, torres e coqueiros
  const layer = (base: number, hmin: number, hmax: number, col: string, win: string | null, seed: number) => {
    const r = rng(seed);
    let x = -4;
    while (x < W) {
      const kind = r();
      const bw = 10 + Math.floor(r() * 26), bh = hmin + Math.floor(r() * (hmax - hmin));
      if (kind < 0.12) {
        // torre de igreja (Olinda/Recife Antigo): corpo + campanário + ponta
        const tw = 10 + Math.floor(r() * 6);
        px(x, base - bh, tw, bh, col);
        px(x + 2, base - bh - 10, tw - 4, 10, col);
        px(x + Math.floor(tw / 2) - 1, base - bh - 18, 2, 8, col);
        px(x + Math.floor(tw / 2) - 3, base - bh - 15, 6, 1, col);
        if (win) px(x + Math.floor(tw / 2) - 1, base - bh - 7, 2, 3, win);
        x += tw + 2;
      } else if (kind < 0.24) {
        // coqueiro: tronco curvo + folhas
        const th = 22 + Math.floor(r() * 16), lean = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < th; i++) px(x + Math.round(Math.sin(i / th * 1.4) * 4 * lean), base - i, 2, 1, col);
        const tx = x + Math.round(Math.sin(1.4) * 4 * lean), ty = base - th;
        for (const [dx, dy, l] of [[-1, 0, 9], [1, 0, 9], [-1, -1, 7], [1, -1, 7], [-1, 1, 6], [1, 1, 6]]) {
          for (let i = 0; i < l; i++) px(tx + dx * i, ty + dy * Math.floor(i / 2) + Math.floor(i * i / 18), 2, 1, col);
        }
        x += 10;
      } else {
        // prédio: caixa, às vezes com caixa d'água/antena e janelas acesas
        px(x, base - bh, bw, bh, col);
        if (r() < 0.4) px(x + 3, base - bh - 4, 6, 4, col);
        if (r() < 0.25) px(x + bw - 4, base - bh - 12, 1, 12, col);
        if (win) {
          for (let wy = base - bh + 4; wy < base - 6; wy += 5) for (let wx = x + 2; wx < x + bw - 2; wx += 4) {
            const q = r();
            if (q > 0.86) px(wx, wy, 2, 2, q > 0.95 ? '#ffd23f' : win);
          }
        }
        x += bw + (r() < 0.3 ? 2 : 0);
      }
    }
    px(0, base, W, H - base, col);
  };
  layer(214, 24, 70, '#3a0f2e', 'rgba(255,138,42,.55)', 7);
  layer(232, 18, 52, '#1a0718', 'rgba(255,170,60,.8)', 11);

  // névoa rasteira: pontilhado 2×2 que rareia pra cima (sem faixas translúcidas)
  for (let y = 214; y < 250; y++) {
    const dens = (y - 214) / 36 * 0.55;
    g.fillStyle = 'rgba(255,90,100,.22)';
    for (let x = 0; x < W; x++) if (bayer2(x, y) < dens) g.fillRect(x, y, 1, 1);
  }
  px(0, 250, W, 20, '#0a030e');

  cached = c.toDataURL();
  return cached;
}

/**
 * Encaixa o fundo no elemento em escala INTEIRA de pixel do aparelho (cobre a tela, nada de 2,85×) e posição em pixel
 * inteiro. `fx`/`fy` = ponto do fundo que fica no mesmo lugar relativo da tela (como background-position em %).
 * Devolve o cancelamento do ResizeObserver.
 */
export function fitBackdrop(el: HTMLElement, fx = 0.22, fy = 0.7): () => void {
  const fit = () => {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const vw = el.clientWidth, vh = el.clientHeight;
    if (!vw || !vh) return;
    const s = Math.ceil(Math.max(vw / W, vh / H) * dpr) / dpr; // px CSS por pixel da arte, múltiplo inteiro no aparelho
    const bw = W * s, bh = H * s;
    const snap = (v: number) => Math.round(v * dpr) / dpr;
    el.style.backgroundSize = `${bw}px ${bh}px`;
    el.style.backgroundPosition = `${snap((vw - bw) * fx)}px ${snap((vh - bh) * fy)}px`;
  };
  const ro = new ResizeObserver(fit);
  ro.observe(el);
  fit();
  return () => ro.disconnect();
}
