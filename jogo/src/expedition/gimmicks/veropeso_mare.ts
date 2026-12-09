// Gimmick do Ver-o-Peso: a maré da baía do Guajará sobe em ciclos e engole a parte de baixo da rua.
//  · Ciclo: vazante → AVISO (1,2 s: faixa azul na área que vai alagar, setas e a linha até onde a água chega) → sobe →
//    cheia (6 s) → desce. Níveis alternam (meia maré / maré alta).
//  · Na água: lutadores e zumbis ficam LENTOS e tomam dano leve (a cada 1 s; a água não derruba ninguém).
//  · Zumbi arremessado/mandado longe que cai na água AFUNDA (abate na hora, respingo). É o jeito de usar a maré a favor.
//  · Caixotes de peixe boiando: quem está em cima não fica lento nem toma dano; 2 golpes quebram (fichas ou cura).
// Conta 1 uso por zumbi afundado. Arte: GIM_VEROPESO (art-src/map/ver-o-peso.js): vp_agua, vp_espuma, vp_caixote,
// vp_caixoteQuebra, vp_splash, vp_seta.
// Substitui o perigo genérico 'mare' desta arena (o gimmick é a versão completa; sem isso subiriam duas águas).
import { registerGimmick, type GimmickCtx } from './registro';
import { alvosF, alvosZ, avisoFaixa, caixa, dica, encOf, golpesNoProp, lentoF, lentoZ, novoProp, tirarProp, type Prop } from '../encontros/estado';
import { quebrarComItem } from '../encontros/perigos';
import { damageZ, killZ } from '../combat';
import { YMAX, rnd, type Fighter, type World, type Zombie } from '../world';
import { gDraw, gFx, gFxDraw, gFxTick, gN, gWarmQueue, gWarmStep, type GFx } from './_gimart';

/** linha d'água com a maré baixa (fora da área jogável) · níveis da cheia (alternam) */
const BAIXA = YMAX + 12, NIVEIS = [184, 174];
const T_BAIXA = 6, T_AVISO = 1.2, T_SOBE = 1.6, T_CHEIA = 6, T_DESCE = 2;
/** lentidão na água · dano leve (fração da vida máx. por segundo; zumbis) */
const LENTO = 0.45, DANO_F = 0.012, DANO_Z = 0.03;
const N_CX = 3, REPOE_CX = 10;
/** largura lógica de um segmento da faixa d'água (128 un. da arte) */
const SEG = 64;

type Fase = 'baixa' | 'aviso' | 'sobe' | 'cheia' | 'desce';
interface Cx { p: Prop; base: number; ph: number }
interface St { fase: Fase; t: number; linha: number; alvo: number; nv: number; dmgT: number; cx: Cx[]; repoe: number; fx: GFx[]; q?: [string, number, any?][] }
const S = (g: GimmickCtx) => g.st as unknown as St;

const naAgua = (st: St, y: number) => y > st.linha + 1;
function emCima(st: St, f: Fighter): boolean { return st.cx.some((k) => Math.abs(f.x - k.p.x) < 11 && Math.abs(f.y - k.p.y) < 6); }

function novoCx(w: World, g: GimmickCtx, x: number, y: number): Cx {
  const st = S(g), k: Cx = { p: null as unknown as Prop, base: x, ph: rnd() * 6 };
  k.p = novoProp(w, 'vp_caixote', 'caixote', x, y, 12, 2, (c, cam, p) => {
    const boia = naAgua(st, p.y), bob = boia ? Math.round(Math.sin(w.clock * 2.4 + k.ph) * 1.5) : 0;
    const fi = p.hp < p.maxhp ? 2 : boia ? Math.floor(w.clock * 2 + k.ph) % 2 : 0, sx = p.x - cam;
    if (!gDraw(c, w, 'vp_caixote', fi, sx, p.y + bob + (boia ? 4 : 0), 1)) caixa(c, sx - 9, p.y - 17 + bob, 18, 17, '#a87038', '#d8a468');
    if (boia) { c.fillStyle = 'rgba(46,122,144,.6)'; c.fillRect(Math.round(sx - 13), Math.round(p.y - 2), 26, 5); gDraw(c, w, 'vp_espuma', Math.floor(w.clock * 6) % 3, sx, p.y + 1, 1, { alpha: 0.9 }); }
  });
  k.p.onBreak = () => { gFx(st.fx, 'vp_caixoteQuebra', k.p.x, k.p.y, 16); quebrarComItem(w, k.p); tirarProp(w, k.p); st.cx.splice(st.cx.indexOf(k), 1); };
  st.cx.push(k);
  return k;
}

function afundar(w: World, g: GimmickCtx, z: Zombie): void {
  const st = S(g), by = (z.air as any)?.by ?? null;
  gFx(st.fx, 'vp_splash', z.x, z.y, 16);
  w.fx('tag', 'AFUNDOU!', z.x, z.y - 50);
  for (let i = 0; i < 10; i++) w.sparks.push({ x: z.x + (rnd() - 0.5) * 16, y: z.y - 6, vx: (rnd() - 0.5) * 90, vy: -60 - rnd() * 70, t: 0, c: i % 2 ? '#e8fff8' : '#7ac8cc' });
  z.air = null; z.z = 0;
  killZ(w, z, by);
  z.artHide = true; // some na água (sem corpo)
  encOf(w).met.perigoAbates++;
  g.usar();
}

registerGimmick('veropeso_mare', {
  start(w, g) {
    const R = encOf(w).run;
    if (R) R.perigos = R.perigos.filter((p) => p.tipo !== 'mare');
    const st = S(g);
    Object.assign(st, { fase: 'baixa', t: 3, linha: BAIXA, alvo: NIVEIS[0], nv: 0, dmgT: 0, cx: [], repoe: 0, fx: [] });
    const L = g.x1 - g.x0;
    for (let i = 0; i < N_CX; i++) novoCx(w, g, g.x0 + L * (0.22 + i * 0.28), 192 + (i % 2) * 8);
    st.q = gWarmQueue(w, [['vp_agua'], ['vp_espuma'], ['vp_caixote'], ['vp_splash'], ['vp_caixoteQuebra'], ['vp_seta']]);
    dica(w, 'A maré sobe! Arremesse zumbis na água — eles afundam', 3);
  },

  tick(w, g, dt) {
    const st = S(g);
    gWarmStep(w, st.q);
    gFxTick(w, st.fx, dt);
    st.t -= dt;
    switch (st.fase) {
      case 'baixa': if (st.t <= 0) { st.fase = 'aviso'; st.t = T_AVISO; st.alvo = NIVEIS[st.nv++ % NIVEIS.length]; w.fx('tag', 'A MARÉ VAI SUBIR!', w.cam + w.W / 2, st.alvo - 30); } break;
      case 'aviso': if (st.t <= 0) { st.fase = 'sobe'; st.t = T_SOBE; } break;
      case 'sobe': { const k = 1 - Math.max(0, st.t) / T_SOBE; st.linha = BAIXA + (st.alvo - BAIXA) * (1 - (1 - k) * (1 - k)); if (st.t <= 0) { st.linha = st.alvo; st.fase = 'cheia'; st.t = T_CHEIA; } break; }
      case 'cheia': if (st.t <= 0) { st.fase = 'desce'; st.t = T_DESCE; } break;
      case 'desce': { const k = 1 - Math.max(0, st.t) / T_DESCE; st.linha = st.alvo + (BAIXA - st.alvo) * k * k; if (st.t <= 0) { st.linha = BAIXA; st.fase = 'baixa'; st.t = T_BAIXA; } break; }
    }
    // caixotes: golpes, boiar à deriva, repor
    for (const k of [...st.cx]) {
      golpesNoProp(w, k.p, dt);
      if (naAgua(st, k.p.y)) k.p.x = k.base + Math.sin(w.clock * 0.6 + k.ph) * 10;
    }
    if (st.cx.length < N_CX && (st.repoe -= dt) <= 0) { st.repoe = REPOE_CX; const e = rnd() < 0.5; novoCx(w, g, e ? w.cam + 20 : w.cam + w.W - 20, 190 + rnd() * 12); }
    else if (st.cx.length >= N_CX) st.repoe = REPOE_CX;
    if (st.linha >= YMAX + 2) return; // sem água na área jogável
    // na água: lento + dano leve (sem derrubar)
    st.dmgT -= dt;
    const dano = st.dmgT <= 0; if (dano) st.dmgT = 1;
    for (const f of alvosF(w)) {
      if (!naAgua(st, f.y) || emCima(st, f) || (f.jz ?? 0) > 6) continue;
      lentoF(f, LENTO, 0.2);
      if (dano && f.hp > 1) { const d = Math.max(1, Math.round(f.maxhp * DANO_F)); f.hp = Math.max(1, f.hp - d); w.fx('hurt', '-' + d, f.x, f.y - 80); }
    }
    for (const z of alvosZ(w)) {
      if (!naAgua(st, z.y)) continue;
      const a = z.air as any;
      if (a && !z.boss && (a.thrown || a.far || Math.abs(a.vx) > 60) && (z.z || 0) <= 4 && a.vz < 0) { afundar(w, g, z); continue; }
      if (a) continue;
      lentoZ(z, LENTO, 0.2);
      if (dano) damageZ(w, z, Math.max(1, z.maxhp * DANO_Z * (z.boss ? 0.25 : 1)), 1, null);
    }
  },

  draw(c, w, g, cam, camada) {
    const st = S(g);
    if (camada === 'chao') {
      if (st.fase === 'aviso') { // área que vai alagar + linha-alvo com setas
        avisoFaixa(c, w, w.cam, w.cam + w.W, (st.alvo + YMAX + 4) / 2, YMAX + 4 - st.alvo, cam, '60,170,255');
        const fi = Math.floor(w.clock * 6) % 2;
        for (let x = 24; x < w.W; x += 56) gDraw(c, w, 'vp_seta', fi, x, st.alvo - 6 + (fi ? -1 : 0), 1);
        c.fillStyle = 'rgba(232,255,248,.8)'; for (let x = (Math.floor(w.clock * 30) % 12); x < w.W; x += 12) c.fillRect(x, Math.round(st.alvo), 7, 1);
      }
      if (st.linha < w.H) { // a faixa d'água (camadas de espuma, corpo, fundo)
        const y = Math.round(st.linha), fi = Math.floor(w.clock * 6) % 4, off = ((cam * 0.92 + w.clock * 8) % SEG + SEG) % SEG;
        if (gN(w, 'vp_agua')) {
          for (let x = -off; x < w.W; x += SEG) gDraw(c, w, 'vp_agua', fi, x, y, 1);
          c.fillStyle = '#143a52'; c.globalAlpha = 0.92; c.fillRect(0, y + 26, w.W, w.H - y); c.globalAlpha = 1;
        } else { c.fillStyle = 'rgba(46,122,144,.84)'; c.fillRect(0, y, w.W, w.H - y); c.fillStyle = '#e8fff8'; c.fillRect(0, y, w.W, 1); }
      }
      return;
    }
    if (st.linha < YMAX + 2) { // pés dentro d'água: lâmina translúcida + anel de espuma por cima dos atores
      const fi = Math.floor(w.clock * 6) % 3;
      const pe = (x: number, y: number, r: number) => { const sx = x - cam; c.fillStyle = 'rgba(46,122,144,.55)'; c.fillRect(Math.round(sx - r), Math.round(y - 4), r * 2, 6); gDraw(c, w, 'vp_espuma', fi, sx, y + 1, 1, { sc: r / 11 }); };
      for (const f of w.fs) if (!f.down && naAgua(st, f.y) && !emCima(st, f) && (f.jz ?? 0) <= 6) pe(f.x, f.y, 11);
      for (const z of w.zs) if (!z.dead && !z.artHide && !z.air && naAgua(st, z.y)) pe(z.x, z.y, Math.max(10, Math.min(24, (z.K.w ?? 20) * 0.5)));
    }
    gFxDraw(c, w, st.fx, cam);
  },

  end(w, g) {
    const st = S(g);
    for (const k of st.cx ?? []) tirarProp(w, k.p);
    st.cx = []; st.fx = []; st.linha = BAIXA;
  },

  hud(_w, g) {
    const st = S(g);
    if (st.fase === 'aviso') return 'A maré vai subir: saia da parte de baixo!';
    if (st.fase === 'sobe' || st.fase === 'cheia') return 'Maré cheia: arremesse zumbis na água';
    return null;
  },
});
