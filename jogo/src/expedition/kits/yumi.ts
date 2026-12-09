// Ganchos do kit da Yumi Kage (ninja; RECRUTAS-NOVOS.md): Troca de lugar (tronco fica, ela aparece atrás), Mão de Trovão
// (atravessa a linha atordoando), Clones de Sombra (3 clones escuros batem junto 4 s), Esfera Espiral Gigante (estouro em
// área grande), passiva Sombra (esquiva perfeita deixa um clone que dá um golpe) e as variantes A/B que os dados não cobrem.
// Sem arte de FX no pacote compartilhado: tronco, raios, clones, esfera e shuriken gigante são desenhados aqui (zonas com draw).
import { RS, aliveZ, rnd, spawnFx, type Fighter, type World, type Zombie } from '../world';
import { escolha, kitBase, kitStrike, type KRun } from '../kit';
import { logMv } from '../moveset';
import { addZone, explodeAt, freshProj, liveProj, projFx, projNow, spawnProjAt, type KProj, type KZone } from '../proj';
import type { CharHooks, KitHook } from './types';

const ROXO = '#9a5cff', ROXO_C = '#d2b4ff', AZUL = '#7af0ff', AZUL_E = '#2a8cff', CONT = '#170b1c';
const cnt = (f: Fighter, k: string, n = 1) => { (f as any)[k] = ((f as any)[k] ?? 0) + n; };
const maxStat = (f: Fighter, k: string, v: number) => { (f as any)[k] = Math.max((f as any)[k] ?? 0, v); };
const okZ = (z: Zombie) => !z.dead && !z.down && z.state !== 'boom' && z.state !== 'grabbed';

/** Estado próprio da Yumi no lutador. */
interface YState { dodge: boolean; dodgeT: number }
const yst = (f: Fighter): YState => ((f as any)._yumi ??= { dodge: false, dodgeT: 0 }) as YState;

// ---------------- sombra (clone escuro desenhado com o quadro atual dela) ----------------
let tintCv: HTMLCanvasElement | null = null, tintG: CanvasRenderingContext2D | null = null;
/** Desenha o último quadro da Yumi (f._ds) em x,y, tingido de roxo-escuro e translúcido. */
function drawShadow(c: CanvasRenderingContext2D, f: Fighter, x: number, y: number, face: 1 | -1, alpha: number): void {
  const d = (f as any)._ds as { cv: HTMLCanvasElement | null; ax: number; G: number; fx: number } | undefined;
  if (!d || !d.cv || typeof document === 'undefined') return;
  const cv = d.cv, W0 = cv.width | 0, H0 = cv.height | 0;
  if (!tintCv) { tintCv = document.createElement('canvas'); tintCv.width = 256; tintCv.height = 256; tintG = tintCv.getContext('2d'); }
  if (tintCv.width < W0 || tintCv.height < H0) { tintCv.width = Math.max(tintCv.width, W0); tintCv.height = Math.max(tintCv.height, H0); }
  const S = tintG!;
  S.globalCompositeOperation = 'source-over'; S.clearRect(0, 0, tintCv.width, tintCv.height); S.drawImage(cv, 0, 0);
  S.globalCompositeOperation = 'source-atop'; S.fillStyle = 'rgba(26,8,44,0.78)'; S.fillRect(0, 0, W0, H0); S.globalCompositeOperation = 'source-over';
  // o quadro já vem virado pra onde ela olha: só vira de novo se o clone olha pro outro lado
  const flip = (d.fx === 1 ? 1 : -1) * (face === f.face ? 1 : -1);
  c.save(); c.globalAlpha = alpha; c.translate(Math.round(x), Math.round(y)); if (flip !== 1) c.scale(-1, 1);
  c.drawImage(tintCv, 0, 0, W0, H0, -d.ax, -d.G, W0 / RS, H0 / RS);
  // contorno roxo que pulsa (fumaça de sombra)
  c.globalAlpha = alpha * 0.5; c.globalCompositeOperation = 'lighter';
  c.drawImage(tintCv, 0, 0, W0, H0, -d.ax - 1, -d.G, W0 / RS, H0 / RS);
  c.restore();
}

/** Fumacinha roxa (puf) na hora que um clone aparece ou some. */
function puf(w: World, x: number, y: number, face: 1 | -1 = 1): void {
  spawnFx(w, 'dust', x, y, face, { cor: ROXO }, 22, false);
}

/**
 * Clone de sombra: anda até o zumbi mais perto e bate a cada `cada` s (m baixo). `golpes` = número máximo de golpes
 * (passiva: 1). Desenhado com o quadro atual da Yumi tingido.
 */
function addClone(w: World, f: Fighter, x: number, y: number, life: number, o: { m: number; cada: number; golpes?: number; dx?: number } ): KZone {
  const base = kitBase(w, f);
  puf(w, x, y);
  return addZone(w, {
    kind: 'yumi_clone', by: f, x, y, life, face: f.face, hitT: 0.25, golpes: o.golpes ?? 99, dx: o.dx ?? 0,
    tick(W, Z, dt) {
      Z.hitT -= dt;
      const alvo = aliveZ(W).filter(okZ).sort((a, b) => Math.abs(a.x - Z.x) + Math.abs(a.y - Z.y) * 2 - (Math.abs(b.x - Z.x) + Math.abs(b.y - Z.y) * 2))[0];
      if (!alvo) return;
      const dx = alvo.x - Z.x, gap = 22 + alvo.K.w / 2;
      Z.face = (Math.sign(dx) || Z.face) as 1 | -1;
      if (Math.abs(dx) > gap) Z.x += Math.sign(dx) * Math.min(Math.abs(dx) - gap, 150 * dt);
      if (Math.abs(alvo.y - Z.y) > 3) Z.y += Math.sign(alvo.y - Z.y) * Math.min(Math.abs(alvo.y - Z.y), 60 * dt);
      if (Z.hitT > 0 || Z.golpes <= 0 || Math.abs(dx) > gap + 14 || Math.abs(alvo.y - Z.y) > 14) return;
      Z.hitT = o.cada; Z.golpes--;
      kitStrike(W, f, alvo, { m: o.m, fx: ['push'] }, Z.face, base, 'melee');
      spawnFx(W, 'hitspark', alvo.x, alvo.y - alvo.K.top * 0.5, Z.face, { cor: ROXO_C }, 24, true);
      cnt(f, 'cloneHit'); logMv(W, 'e:yumiClone');
      if (Z.golpes <= 0) Z.life = Math.min(Z.life, Z.t + 0.25);
    },
    draw(c, W, cam, Z) {
      const fade = Math.min(1, Z.t * 6, (Z.life - Z.t) * 4);
      const tremor = Math.floor(W.clock * 20) % 2;
      drawShadow(c, f, Z.x - cam + Z.dx, Z.y + tremor * 0, Z.face, 0.72 * Math.max(0, fade));
    },
    end(W, Z) { puf(W, Z.x, Z.y, Z.face); },
  });
}

// ---------------- Troca de lugar (unique) ----------------
/** Tronco de madeira que fica no lugar dela (com fumaça no começo). */
function addTronco(w: World, f: Fighter, x: number, y: number, explode: boolean): void {
  const base = kitBase(w, f);
  puf(w, x, y); puf(w, x + 6, y - 10, -1);
  addZone(w, {
    kind: 'yumi_tronco', by: f, x, y, life: explode ? 0.7 : 1.3, face: f.face,
    draw(c, W, cam, Z) {
      const x0 = Math.round(Z.x - cam), y0 = Math.round(Z.y), cai = Math.min(1, Z.t / 0.35);
      const h = 34, lean = Math.round(cai * cai * 10) * Z.face; // o tronco tomba um pouco
      const fade = Math.min(1, (Z.life - Z.t) * 3);
      c.save(); c.globalAlpha = fade;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x0 - 9, y0 - 2, 18, 3); // sombra
      for (let i = 0; i < h; i += 2) { // tronco inclinado, de baixo pra cima
        const k = i / h, xx = x0 + Math.round(lean * k);
        c.fillStyle = CONT; c.fillRect(xx - 7, y0 - i - 2, 14, 2);
        c.fillStyle = '#8a5a32'; c.fillRect(xx - 6, y0 - i - 2, 12, 2);
        c.fillStyle = '#b07a44'; c.fillRect(xx - 6, y0 - i - 2, 4, 2);
        c.fillStyle = '#5e3a20'; c.fillRect(xx + 3, y0 - i - 2, 3, 2);
      }
      const tx = x0 + lean; // topo cortado (anéis)
      c.fillStyle = CONT; c.fillRect(tx - 7, y0 - h - 5, 14, 5);
      c.fillStyle = '#d9a86a'; c.fillRect(tx - 6, y0 - h - 4, 12, 3);
      c.fillStyle = '#a3713e'; c.fillRect(tx - 3, y0 - h - 3, 6, 1);
      c.fillStyle = '#5e3a20'; c.fillRect(x0 - 2 + Math.round(lean * 0.5), y0 - 20, 4, 2); // nó da madeira
      if (Z.t < 0.45) { // fumaça roxa do "puf"
        const s = 1 - Z.t / 0.45;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + Z.t * 3, rr = 8 + (1 - s) * 16;
          c.fillStyle = i % 2 ? 'rgba(210,180,255,.6)' : 'rgba(154,92,255,.55)';
          const px = x0 + Math.cos(a) * rr, py = y0 - 18 + Math.sin(a) * rr * 0.7;
          c.fillRect(Math.round(px - 4 * s - 2), Math.round(py - 4 * s - 2), Math.round(8 * s + 4), Math.round(8 * s + 4));
        }
      }
      c.restore();
    },
    end(W, Z) {
      if (!explode) { puf(W, Z.x, Z.y); return; }
      explodeAt(W, f, Z.x, Z.y, { r: 38, m: 1.2, fx: ['knock'] }, base, Z.face);
      logMv(W, 'e:yumiTroncoBum');
    },
  });
}

const yumiTroca: KitHook = {
  start(w, f, r) {
    r.trX = f.x; r.trY = f.y;
    addTronco(w, f, f.x, f.y, escolha(f, 1) === 'b');
    cnt(f, 'trocas'); logMv(w, 'e:yumiTroca');
    w.fx('tag', 'TROCA!', f.x, f.y - 96);
  },
  tick(w, f, r) {
    // some no "puf" e reaparece atrás do alvo: fumaça também no ponto de chegada
    if (!r.trPuf && r.t * 1000 >= r.ms[0] + r.ms[1] * 0.8) { r.trPuf = true; puf(w, f.x, f.y, f.face); }
  },
};

// ---------------- Mão de Trovão (spU) ----------------
/** Raio azul em zigue-zague de (x0,y0) a (x1,y1). */
function raio(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seg: number, larg: number): void {
  let px = x0, py = y0;
  for (let i = 1; i <= seg; i++) {
    const k = i / seg, nx = x0 + (x1 - x0) * k + (i < seg ? (rnd() - 0.5) * 8 : 0), ny = y0 + (y1 - y0) * k + (i < seg ? (rnd() - 0.5) * 10 : 0);
    const n = Math.max(1, Math.ceil(Math.hypot(nx - px, ny - py)));
    for (let s = 0; s <= n; s++) {
      const xx = Math.round(px + ((nx - px) * s) / n), yy = Math.round(py + ((ny - py) * s) / n);
      c.fillStyle = AZUL_E; c.fillRect(xx - larg, yy - larg, larg * 2 + 1, larg * 2 + 1);
      c.fillStyle = '#ffffff'; c.fillRect(xx, yy, 1, 1);
    }
    px = nx; py = ny;
  }
}

const yumiTrovao: KitHook = {
  start(w, f, r) {
    r.tvSet = new Set<number>(); r.tvN = 0; r.tvX0 = f.x;
    const stunX = f.m.modelo === 'kunai_lunar' ? 1 : 0;
    r.tvStun = 2 + stunX;
    // mão estalando em raios enquanto o golpe dura (segue a mão dela)
    addZone(w, {
      kind: 'yumi_maoTrovao', by: f, x: f.x, y: f.y, life: (r.ms[0] + r.ms[1] + r.ms[2]) / 1000, zy: 0.5, run: r,
      tick(_W, Z) { Z.x = f.x; Z.y = f.y; if (f.mv !== Z.run) Z.life = Math.min(Z.life, Z.t); },
      draw(c, W, cam, Z) {
        const hx = Math.round(f.x - cam + f.face * 18), hy = Math.round(f.y - (f.z || 0) - 44);
        const carga = Math.min(1, Z.t / Math.max(0.05, r.ms[0] / 1000));
        c.save(); c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(42,140,255,.35)'; const g = Math.round(6 + carga * 6); c.fillRect(hx - g, hy - g, g * 2, g * 2);
        c.fillStyle = 'rgba(122,240,255,.7)'; c.fillRect(hx - 3, hy - 3, 6, 6);
        const n = 2 + Math.round(carga * 4);
        for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, L = 8 + rnd() * 14 * carga; raio(c, hx, hy, hx + Math.cos(a) * L, hy + Math.sin(a) * L, 3, 0); }
        if (Math.floor(W.clock * 30) % 2) { c.fillStyle = '#ffffff'; c.fillRect(hx - 1, hy - 1, 3, 3); }
        c.restore();
      },
    });
    w.fx('bubble', 'MÃO DE TROVÃO!', f.x + f.face * 24, f.y - 100);
  },
  active(w, f, r) {
    // rastro do raio por onde ela passa (do ponto de partida até onde chegar)
    const x0 = f.x, y0 = f.y;
    addZone(w, {
      kind: 'yumi_rastroTrovao', by: f, x: x0, y: y0, life: (r.ms[1] + r.ms[2]) / 1000 + 0.15, zy: 0.4, x1: x0, run: r,
      tick(_W, Z) { if (f.mv === Z.run) Z.x1 = f.x; },
      draw(c, _W, cam, Z) {
        const fade = Math.min(1, (Z.life - Z.t) * 4), y = Math.round(Z.y - 40);
        c.save(); c.globalAlpha = fade; c.globalCompositeOperation = 'lighter';
        raio(c, Math.round(Z.x - cam), y, Math.round(Z.x1 - cam), y - 4, 7, 1);
        raio(c, Math.round(Z.x - cam), y + 6, Math.round(Z.x1 - cam), y + 2, 6, 0);
        c.restore();
      },
    });
    spawnFx(w, 'speedLines', f.x, f.y - 40, f.face, undefined, 22, true);
  },
  tick(w, f, r) {
    // atravessa: quem ela tocar no ativo leva o raio (m 2,2 + tonto); o acerto em volta do quadro 5 dos dados fecha o golpe
    if (r.t * 1000 < r.ms[0] || r.t * 1000 > r.ms[0] + r.ms[1] + 60) return;
    const set = r.tvSet as Set<number>, base = kitBase(w, f) * r.mul;
    for (const z of aliveZ(w)) {
      if (!okZ(z) || set.has(z.uid)) continue;
      if (Math.abs(z.x - f.x) > 16 + z.K.w / 2 || Math.abs(z.y - f.y) > 14) continue;
      set.add(z.uid);
      kitStrike(w, f, z, { m: 2.2, fx: ['stun'], stun: r.tvStun }, f.face, base, 'melee', r);
      spawnFx(w, 'hitspark', z.x, z.y - z.K.top * 0.5, f.face, { cor: AZUL }, 24, true);
      if (!z.boss) r.tvN++;
    }
  },
  end(w, f, r) {
    if (r.tvN) { maxStat(f, 'trovaoMax', r.tvN); logMv(w, 'e:yumiTrovao'); }
  },
};

// ---------------- Clones de Sombra (spI) ----------------
const yumiClones: KitHook = {
  active(w, f) {
    const dur = escolha(f, 4) === 'a' ? 6 : 4, n = escolha(f, 4) === 'b' ? 4 : 3;
    const pos: [number, number][] = [[-30, -10], [30, 10], [-14, 18], [16, -18]];
    for (let i = 0; i < n; i++) {
      const [dx, dy] = pos[i];
      addClone(w, f, f.x + dx * f.face, f.y + dy, dur, { m: 0.45, cada: 0.5 + i * 0.05 });
    }
    w.fx('bubble', 'CLONES DE SOMBRA!', f.x + f.face * 24, f.y - 100);
    logMv(w, 'e:yumiClones');
  },
};

// ---------------- Esfera Espiral Gigante (spO) ----------------
const yumiEsfera: KitHook = {
  start(w, f, r) {
    const puxa = escolha(f, 5) === 'b', R = escolha(f, 5) === 'a' ? 140 : 100;
    r.esN = 0;
    w.fx('bubble', 'ESFERA ESPIRAL!', f.x + f.face * 24, f.y - 104);
    // a esfera cresce na mão dela durante a preparação (gira) e estoura no acerto dos dados
    addZone(w, {
      kind: 'yumi_esfera', by: f, x: f.x, y: f.y, life: (r.ms[0] + r.ms[1]) / 1000 + 0.05, zy: 0.5, run: r,
      tick(W, Z, dt) {
        Z.x = f.x + f.face * 22; Z.y = f.y;
        if (f.mv !== Z.run) { Z.life = Math.min(Z.life, Z.t); return; }
        if (!puxa || Z.t < 0.25) return; // 5B: puxa os zumbis pro estouro
        for (const z of aliveZ(W)) {
          if (z.boss || z.air || !okZ(z)) continue;
          const dx = Z.x - z.x, dy = Z.y - z.y;
          if (Math.abs(dx) < R + 40 && Math.abs(dy) < 40) { z.x += Math.sign(dx) * Math.min(Math.abs(dx), 70 * dt); z.y += Math.sign(dy) * Math.min(Math.abs(dy), 24 * dt); }
        }
      },
      draw(c, W, cam, Z) {
        const k = Math.min(1, Z.t / Math.max(0.1, r.ms[0] / 1000)), rr = Math.round(5 + k * 13);
        const cx = Math.round(Z.x - cam), cy = Math.round(Z.y - (f.z || 0) - 46 - k * 10);
        c.save(); c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(42,140,255,.28)'; c.beginPath(); c.arc(cx, cy, rr + 5, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(122,240,255,.55)'; c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(cx, cy, Math.max(2, rr * 0.45), 0, Math.PI * 2); c.fill();
        // braços da espiral girando
        const a0 = W.clock * 14;
        for (let i = 0; i < 4; i++) for (let s = 0; s < 8; s++) {
          const a = a0 + i * (Math.PI / 2) + s * 0.35, d = rr * (0.3 + s * 0.12);
          c.fillStyle = s % 2 ? '#ffffff' : ROXO_C; c.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.9), 2, 2);
        }
        c.restore();
      },
    });
  },
  active(w, f, r) {
    // estouro: anel grande que se abre (o dano é o acerto around dos dados)
    const R = escolha(f, 5) === 'a' ? 140 : 100;
    const x = f.x + f.face * 22, y = f.y;
    r.esN = aliveZ(w).filter((z) => okZ(z) && Math.hypot(z.x - x, (z.y - y) * 2) < R + z.K.w / 2).length;
    if (r.esN) maxStat(f, 'esferaMax', r.esN);
    (w as any).shake = Math.max((w as any).shake ?? 0, 6);
    spawnFx(w, 'impactBig', x, y - 30, f.face, { cor: AZUL }, 22, true);
    addZone(w, {
      kind: 'yumi_estouro', by: f, x, y, life: 0.55, zy: 0.5,
      draw(c, _W, cam, Z) {
        const k = Z.t / Z.life, rr = Math.round(R * (0.25 + 0.75 * Math.sqrt(k))), a = 1 - k;
        const cx = Math.round(Z.x - cam), cy = Math.round(Z.y - 22);
        c.save(); c.globalCompositeOperation = 'lighter';
        c.globalAlpha = a * 0.5; c.fillStyle = AZUL_E; c.beginPath(); c.ellipse(cx, cy, rr, rr * 0.55, 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = a; c.strokeStyle = AZUL; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, rr, rr * 0.55, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.ellipse(cx, cy, rr * 0.7, rr * 0.38, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = ROXO_C; // lascas de espiral voando pra fora
        for (let i = 0; i < 12; i++) { const ang = i * 0.52 + k * 4; c.fillRect(Math.round(cx + Math.cos(ang) * rr * 0.9), Math.round(cy + Math.sin(ang) * rr * 0.5), 3, 2); }
        c.restore();
      },
    });
    logMv(w, 'e:yumiEsfera');
  },
};

export const YUMI_HOOKS: Record<string, KitHook> = { yumiTroca, yumiTrovao, yumiClones, yumiEsfera };

// ---------------- projéteis desenhados aqui (shuriken gigante e kunais) ----------------
/** Sem arte no pacote: o projétil fica invisível no motor e esta zona desenha por cima, seguindo-o. */
function drawOwnProj(w: World, p: KProj): void {
  if ((p as any)._yz) return;
  (p as any)._yz = true;
  const C = ((w as any)._pfx ??= new Map<string, string>()) as Map<string, string>;
  if (projFx(w, p) === '') C.set(String(p.by?.m.charId ?? '') + '|' + p.def.sprite, '-');
  else return; // a arte existe (alguém adicionou yumi_<sprite>): deixa o motor desenhar
  const giant = p.def.sprite === 'shurikenGigante';
  addZone(w, {
    kind: 'yumi_proj', by: p.by, x: p.x, y: p.y, life: p.def.life + 2, zy: 0.5, p, h: p.z,
    tick(_W, Z) { const q = Z.p as KProj; if (!q.on || q.def !== p.def) { Z.life = Math.min(Z.life, Z.t); return; } Z.x = q.x; Z.y = q.y; Z.h = q.z; },
    draw(c, W, cam, Z) {
      const q = Z.p as KProj, x = Math.round(Z.x - cam), y = Math.round(Z.y - Z.h);
      if (!q.on) return;
      if (giant) {
        const a = W.clock * 22 * (q.vx >= 0 ? 1 : -1), R = 14;
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 10, Math.round(Z.y) - 1, 20, 3);
        for (let i = 0; i < 4; i++) { // 4 lâminas largas girando
          const b = a + (i * Math.PI) / 2;
          c.fillStyle = CONT; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * (R + 1), y + Math.sin(b) * (R + 1) * 0.8);
          c.lineTo(x + Math.cos(b + 0.75) * 7, y + Math.sin(b + 0.75) * 7 * 0.8); c.closePath(); c.fill();
          c.fillStyle = i % 2 ? '#b9c3d6' : '#e8eef8'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R * 0.8);
          c.lineTo(x + Math.cos(b + 0.7) * 6, y + Math.sin(b + 0.7) * 6 * 0.8); c.closePath(); c.fill();
        }
        c.fillStyle = CONT; c.fillRect(x - 3, y - 3, 6, 6); c.fillStyle = ROXO; c.fillRect(x - 2, y - 2, 4, 4);
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; c.strokeStyle = ROXO_C; c.lineWidth = 2;
        c.beginPath(); c.ellipse(x, y, R + 2, (R + 2) * 0.8, 0, 0, Math.PI * 2); c.stroke(); c.restore(); // rastro do giro
      } else {
        const dir = (Math.sign(q.vx) || q.dir) as number, dz = q.vz ? -0.6 : 0; // kunai em diagonal pra baixo
        for (let i = 0; i < 9; i++) {
          const xx = x - dir * i, yy = Math.round(y - dz * i);
          c.fillStyle = CONT; c.fillRect(xx - 1, yy - 1, 3, 3);
          c.fillStyle = i < 4 ? '#e8eef8' : i < 7 ? '#4a3a5a' : ROXO; c.fillRect(xx, yy, 1, 1);
        }
      }
    },
  });
}

export const YUMI_CHAR: CharHooks = {
  tick(w, f, dt) {
    const S = yst(f);
    for (const p of liveProj(w)) if (p.by === f && (p.def.sprite === 'shurikenGigante' || p.def.sprite === 'kunai')) drawOwnProj(w, p);
    // Sombra: esquiva perfeita (zumbi no golpe a até 50) deixa um clone que dá 1 golpe; nó 2B: toda esquiva perto de zumbi
    const dodging = !!f.dodge;
    if (dodging && !S.dodge) {
      const perto = aliveZ(w).filter((z) => okZ(z) && Math.abs(z.x - f.x) < 50 + z.K.w / 2 && Math.abs(z.y - f.y) < 18);
      const perfeita = perto.some((z) => z.state === 'attack');
      if (perfeita || (escolha(f, 2) === 'b' && perto.length)) {
        S.dodgeT = 0.05;
        addClone(w, f, f.x, f.y, 1.1, { m: 0.8, cada: 0.2, golpes: 1 });
        w.fx('tag', perfeita ? 'SOMBRA!' : 'CLONE!', f.x, f.y - 96);
        logMv(w, perfeita ? 'e:yumiSombra' : 'e:yumiCloneEsq');
      }
    }
    S.dodge = dodging;
    if (S.dodgeT > 0) S.dodgeT = Math.max(0, S.dodgeT - dt);
  },
  moveTick(w, f, r: KRun) {
    // Shuriken gigante: nó 0A solta 2 (a 2ª um pouco abaixo), nó 0B vai e volta 2 vezes
    if (r.slot === 'charge' && !r.yChk && r.def.spawn?.length) {
      const fresh = freshProj(w, f, r.def.spawn[0].proj);
      if (!fresh.length) return;
      r.yChk = true;
      const e = escolha(f, 0);
      if (e === 'b') for (const p of fresh) p.trips = 2;
      if (e === 'a') {
        const p0 = fresh[0];
        const q = spawnProjAt(w, f, p0.def, p0.base, p0.x - f.face * 10, p0.y + 10, p0.dir, { z: p0.z - 4 });
        q.vx = p0.vx * 0.85;
        logMv(w, 'e:yumiShuriken2');
      }
    }
  },
  onStrike(w, f, _z, _dmg, _r, src) {
    // desafio: acertos na volta da shuriken gigante
    const p = projNow.p;
    if (src === 'proj' && p && p.back && p.def.sprite === 'shurikenGigante') { cnt(f, 'shurikenVolta'); logMv(w, 'e:yumiShurikenVolta'); }
  },
  /** pulo duplo devolve 1 golpe aéreo */
  airRefill() { return 1; },
};

