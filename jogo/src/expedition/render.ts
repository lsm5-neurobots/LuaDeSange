// Render da expedição: céu, cenário em camadas, poças/avisos, entidades ordenadas por y, projéteis, feixes, partículas.
import { makeCanvas } from '../core/dom';
import { anchor, petArt, type ActorArt } from '../art/sprites';
import { withHubK } from '../art/legacy';
import { fighterFrame, fAnim } from './fighter';
import { settings } from '../core/settings';
import { drawGolpes } from './golpes';
import { kitDrawables, type KDraw } from './proj';
import { drawStatus } from './status';
import { drawEncontros } from './encontros';
import { frameStore } from '../art/frameStore';
import { hxNow } from './replay';
import { perf } from '../core/perf';
import { T_NOW, T_SOON, fromFrame, spawnJobs, zombieJobs, type Warmer, type WarmJob } from './warm';
import { LOOP, RS, SK, animFrac, corpseT, spawnFx, type Fighter, type Pickup, type Vfx, type World, type Zombie } from './world';

const TINT: Record<string, string | null> = { manha: null, tarde: 'rgba(255,184,96,.08)', anoitecer: 'rgba(110,30,90,.3)', noite: 'rgba(16,12,58,.56)', lua: 'rgba(78,6,20,.5)' };
const CTINT: Record<string, string | null> = { manha: 'rgba(255,206,214,.04)', tarde: 'rgba(255,190,100,.06)', anoitecer: 'rgba(120,30,90,.12)', noite: 'rgba(16,12,58,.10)', lua: 'rgba(78,6,20,.09)' }; // por cima dos atores: leve (personagens não ficam apagados/roxos)
/** postes e janelas só acendem no escuro (anoitecer, noite e Lua de Sangue) */
/** sombra no chão por altura (no chão / subindo / alto) */
const SHADOW = ['rgba(8,3,14,.55)', 'rgba(8,3,14,.42)', 'rgba(8,3,14,.3)'];
const DARK: Record<string, number> = { manha: 0, tarde: 0, anoitecer: 0.6, noite: 1, lua: 1 };

export interface Renderer { draw(dt: number): void; zFrame(z: Zombie): any }

export function makeRenderer(w: World, g: CanvasRenderingContext2D): Renderer {
  // camadas em alta resolução (RS×); todo o desenho usa unidades lógicas via transform
  const [bgCv, BG] = makeCanvas(w.W * RS, w.H * RS), [chCv, CH] = makeCanvas(w.W * RS, w.H * RS), [fgCv, FG] = makeCanvas(w.W * RS, w.H * RS);
  const LG = (c: CanvasRenderingContext2D) => c.setTransform(RS, 0, 0, RS, 0, 0);
  /** escala de geração de um frame de zumbi (factories antigas "assam" a própria escala em KB) */
  const zs = (z: Zombie) => (z.K.F.KB ?? SK) / RS;
  const T = w.A.TWEEN, MAP = w.MAP, GORE = w.A.GORE;
  let pet: { art: ActorArt; x: number; y: number; fi: number; acc: number; face: 1 | -1; anim?: string } | null = null;
  if (w.cfg.pet) pet = { art: petArt(w.cfg.pet.tipo, w.cfg.pet.variante), x: w.cam + 60, y: 196, fi: 0, acc: 0, face: 1 };
  /** lista de desenho reaproveitada (sem fechar uma função nova por zumbi a cada quadro) */
  const slots: { y: number; x: number; w0: number; z: number; k: number; i: number }[] = [];
  const gv: Vfx[] = [], av: Vfx[] = [];
  let nearF: Fighter = w.fs[0];
  const compact = <T,>(a: T[], ok: (t: T) => boolean) => { let j = 0; for (let i = 0; i < a.length; i++) if (ok(a[i])) a[j++] = a[i]; a.length = j; };
  /** Virada (direita ↔ esquerda): espelho instantâneo como no MCI (nada de achatar o sprite). Pra o tronco/cabeça
   *  inclinados não "pularem" 2× a inclinação no quadro da virada, o x de desenho é compensado pela diferença do centro de
   *  massa do tronco (antes × depois do espelho) e a compensação volta a zero em ~3 quadros (TURN).
   *  flipX devolve o espelho (= face) e deixa em turnOff o deslocamento x (unidades lógicas) deste quadro.
   *  Só desenho: posição, hitbox e quadros não mudam. */
  const TURN = 0.05, turns = new WeakMap<object, { lf: number; tf: number; off: number; lcv: any; lax: number }>();
  let turnOff = 0;
  /** centro de massa x do tronco (60% de cima da silhueta), em px do canvas — 1× por canvas, só nas viradas */
  const massC = new WeakMap<object, number>();
  let mcCv: HTMLCanvasElement | null = null, mcG: CanvasRenderingContext2D | null = null;
  const NO_READBACK = true;
  function massX(cv: any): number {
    if (!cv) return 0;
    const k = massC.get(cv);
    if (k !== undefined) return k;
    // desempenho: o compose (pix.js) já grava o centro de massa em cv._mx; ler o canvas de volta (getImageData de um
    // canvas na GPU) travava 20–60 ms em cada virada. Sem _mx: centro do quadro, sem leitura.
    if (typeof cv._mx === 'number') { massC.set(cv, cv._mx); return cv._mx; }
    if (NO_READBACK) { const c = (cv.width | 0) / 2; massC.set(cv, c); return c; }
    const W0 = cv.width | 0, H0 = cv.height | 0;
    let r = W0 / 2;
    try {
      if (!mcCv) { mcCv = document.createElement('canvas'); mcG = mcCv.getContext('2d', { willReadFrequently: true }); }
      if (mcCv.width < W0) mcCv.width = W0; if (mcCv.height < H0) mcCv.height = H0;
      mcG!.clearRect(0, 0, W0, H0); mcG!.drawImage(cv, 0, 0);
      const D = mcG!.getImageData(0, 0, W0, H0).data;
      let y0 = -1, y1 = -1;
      for (let y = 0; y < H0 && y0 < 0; y++) for (let x = 0; x < W0; x += 2) if (D[(y * W0 + x) * 4 + 3] > 128) { y0 = y; break; }
      for (let y = H0 - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < W0; x += 2) if (D[(y * W0 + x) * 4 + 3] > 128) { y1 = y; break; }
      if (y0 >= 0) {
        const ye = y0 + Math.max(1, Math.round((y1 - y0) * 0.6));
        let sx = 0, n = 0;
        for (let y = y0; y < ye; y += 2) for (let x = 0; x < W0; x++) if (D[(y * W0 + x) * 4 + 3] > 128) { sx += x; n++; }
        if (n) r = sx / n;
      }
    } catch { /* bitmap sem leitura: centro do quadro */ }
    massC.set(cv, r);
    return r;
  }
  function flipX(e: { face: number }, cv?: any, ax = 0): number {
    let s = turns.get(e);
    if (!s) { s = { lf: e.face, tf: -9, off: 0, lcv: cv, lax: ax }; turns.set(e, s); }
    if (s.lf !== e.face) {
      // tronco antes (quadro anterior, espelho antigo) e depois (quadro atual, espelho novo), relativos à âncora
      const before = s.lf * (massX(s.lcv) / RS - s.lax), after = e.face * (massX(cv) / RS - ax);
      s.off = cv && s.lcv ? Math.max(-40, Math.min(40, before - after)) : 0;
      s.lf = e.face; s.tf = w.clock;
    }
    s.lcv = cv; s.lax = ax;
    const t = (w.clock - s.tf) / TURN;
    turnOff = t >= 0 && t < 1 ? s.off * (1 - t) : 0;
    return e.face;
  }

  /** quadro que faltou: segura o anterior por até HOLD quadros enquanto o segundo plano gera (warm.ts T_NOW) */
  const HOLD = 10, seenZ = new WeakSet<object>(), wanted = new Set<string>();
  /** pede jobs ao pré-aquecimento uma vez por chave (só aloca na 1ª vez de cada tipo/forma/animação) */
  function wantZ(key: string, jobs: () => WarmJob[], tier: number): void {
    const wm = (w as any).warm as Warmer | undefined;
    if (!wm || wanted.has(key)) return;
    wanted.add(key);
    wm.add(jobs(), true, tier);
  }

  /** Clarão branco da arte (pose com flash:1 — lançado, quique...): no máximo 2 quadros de tela seguidos; depois mostra o
   *  quadro seguinte da animação (já gerado), pra o zumbi não virar um buraco branco durante o hitstop (crítica item 9). */
  function flashCut(z: Zombie, F: any, fr: number): boolean {
    const A = F.ANIMS[z.anim] as any;
    if (!A || A.n < 2) return false;
    let fl: boolean[] | undefined = A._fl;
    if (!fl) { fl = A._fl = []; for (let i = 0; i < A.n; i++) { let v = false; try { v = typeof F.poseOf === 'function' && !!F.poseOf(z.anim, i)?.flash; } catch { v = false; } fl!.push(v); } }
    const j = fr >= 0.5 ? (z.fi + 1 < A.n ? z.fi + 1 : LOOP[z.anim] ? 0 : z.fi) : z.fi;
    if (!fl![j]) { z._flN = 0; return false; }
    z._flN = (z._flN ?? 0) + 1;
    return z._flN > 2;
  }

  function zFrame(z: Zombie) {
    // zumbis: 2 sub-quadros de tween (metade do custo de geração; diferença visual mínima)
    // Desempenho: só as poses-chave (sem sub-quadro) — metade dos quadros a gerar
    const F = z.K.F, fr = settings.q.tween ? Math.floor(animFrac(z, F.ANIMS[z.anim]) * 2) / 2 : 0, loop = !!LOOP[z.anim];
    const FP = F.framePose;
    // forma da arte: sufixo pedido pela IA ('<forma>~<sfx>'), ex.: açaizeiro com paneiro quebrado = '~vazio', seresteiro sem violão / garçom sem bandeja = '~sem'
    const zx = z as Zombie & { broken?: boolean; formSfx?: string };
    const fm = zx.formSfx ? z.form + '~' + zx.formSfx : zx.broken && z.kind === 'acaizeiro' ? z.form + '~vazio' : z.form;
    const cut = flashCut(z, F, fr), fiD = cut ? Math.min(z.fi + 1, F.ANIMS[z.anim].n - 1) : z.fi, frD = cut ? 0 : fr;
    const gen = FP && F.ANIMS[z.anim]
      ? () => FP.call(F,fm, z.anim, T.poseAt(F, z.anim, fiD, frD, loop), z.anim + fiD + '.' + frD)
      : () => F.frame(fm, z.anim, fiD, 5);
    // quadro salvo no disco (cache persistente) que ainda não chegou: segura o anterior um instante em vez de gerar
    const zz = z as Zombie & { _cv?: any; _hold?: number };
    if (!seenZ.has(z)) { seenZ.add(z); wantZ(z.kind + '|' + fm, () => spawnJobs(w, z.kind, fm).soon, T_SOON); } // entrou: kit da forma sobe na fila
    const pk = frameStore.peek(gen);
    if (pk && pk !== 'wait') { zz._hold = 0; return (zz._cv = pk.v); }
    if (pk === 'wait' && zz._cv) return zz._cv;
    // faltou na memória: segura o quadro anterior (até HOLD quadros) e pede a animação na frente da fila — o segundo
    // plano gera dentro do teto do quadro, em vez do render gerar na hora (era o pico de 20–60 ms no meio da luta)
    if (pk === null && frameStore.on && zz._cv && (zz._hold ?? 0) < HOLD) {
      zz._hold = (zz._hold ?? 0) + 1;
      wantZ(z.kind + '|' + fm + '|' + z.anim, () => fromFrame(zombieJobs(w, z.kind, [fm], [z.anim]), z.fi), T_NOW);
      return zz._cv;
    }
    zz._hold = 0;
    if (!perf.on) return (zz._cv = gen());
    const t0 = performance.now(), v = gen(); perf.add(2, performance.now() - t0);
    return (zz._cv = v);
  }

  function drawApart(c: CanvasRenderingContext2D, e: Zombie, cv: any, ax: number, G: number, sx: number, alpha: number) {
    const t = Math.min(0.9, e.deadT), dir = e.deathDir || 1, h = cv.height / RS, bands = [[0, 0.36], [0.36, 0.68], [0.68, 1]], vel = [[38, 110], [16, 60], [4, 0]];
    bands.forEach((b, i) => {
      const y0 = Math.round(h * b[0]), hh = Math.max(1, Math.round(h * (b[1] - b[0])));
      const dx = vel[i][0] * dir * t, dz = Math.max(-(G - (y0 + hh)), vel[i][1] * t - 260 * t * t), rot = i === 2 ? 0 : (i === 0 ? 2.2 : 1) * t * dir;
      c.save(); c.globalAlpha = alpha; c.translate(sx + dx, Math.round(e.y - dz)); c.rotate(rot); if (e.face < 0) c.scale(-1, 1);
      c.drawImage(cv, 0, y0 * RS, cv.width, hh * RS, -ax, -G + y0, cv.width / RS, hh); c.restore();
    });
  }

  function drawZombie(c: CanvasRenderingContext2D, e: Zombie, dt: number) {
    const cv = zFrame(e), ax = e.K.ax * zs(e), G = e.K.G * zs(e), sx = Math.round(e.x - w.cam);
    let alpha = 1, ang = 0, ox = 0, sxs = 1, sys = 1;
    const oy = -(e.z || 0), prone = e.kind === 'rastejante';
    if (e.dead) { const ct = corpseT(e); alpha = ct < 1 ? 1 : Math.max(0, 1 - (ct - 1) / 0.6); if (alpha <= 0) return; }
    const near = nearF;
    if (e.react) {
      e.react.t += dt;
      const p = Math.min(1, e.react.t / e.react.dur), s = Math.sin(p * Math.PI), dir = Math.sign(e.x - near.x) || 1;
      if (e.react.k === 'back') { ang = -0.34 * s * e.face; ox = Math.round(dir * 4 * s); }
      else if (e.react.k === 'gut') { ang = 0.3 * s * e.face; sys = 1 - 0.1 * s; sxs = 1 + 0.06 * s; }
      else if (e.react.k === 'spin') sxs = Math.cos(p * Math.PI * 2) || 0.01;
      else { ang = -0.1 * s * e.face; ox = Math.round(dir * 2 * s); }
      if (p >= 1) e.react = null;
      if (e.boss) { ang *= 0.3; ox = Math.round(ox * 1.5); } // sprite grande: recuo curto, sem tombar
    }
    if (e.air) ang = e.anim === 'airUp' || e.anim === 'airDown' || e.anim === 'bounce' || (e.anim === 'tumble' && e.K.F.ANIMS.airUp) ? 0 // pose própria no ar (arte nova): não gira o sprite
      : e.air.thrown ? -e.face * e.air.spin * 11 : -e.face * Math.min(e.anim === 'tumble' ? 1 : 1.5, e.air.spin * 3.4); // arremessado gira; lançado tomba
    const animated = e.anim === 'fall' || e.anim === 'getup';
    if (e.down && !animated) { const t = e.down.t, r = t < 0.28 ? T.ease(t / 0.28) : t < 1.1 ? 1 : Math.max(0, 1 - T.ease((t - 1.1) / 0.45)); ang = r * (prone ? 0.25 : Math.PI / 2) * -e.face; }
    else if (e.dead && e.anim === 'death') { /* morte animada pela arte */ }
    else if (e.dead && !e.boss && e.kind !== 'barrigudo') {
      const r = T.ease(Math.min(1, e.deadT / 0.32)), dk = e.deathK || 'back';
      if (dk === 'apart') { drawApart(c, e, cv, ax, G, sx, alpha); return; }
      ang = r * (prone ? 0.25 : Math.PI / 2) * (dk === 'face' ? e.face : -e.face);
    }
    if (e.esc) { sxs *= e.esc; sys *= e.esc; } // elite gigante (encontros/eliteMod): escala em volta do pé
    const fx = flipX(e, cv, ax), tox = turnOff;
    const draw = (comp: GlobalCompositeOperation | null, a: number) => {
      c.save(); if (comp) c.globalCompositeOperation = comp; c.globalAlpha = a; c.translate(Math.round(sx + ox + tox), Math.round(e.y + oy));
      if (ang) c.rotate(ang); if (sxs !== 1 || sys !== 1) c.scale(sxs, sys); if (fx !== 1) c.scale(fx, 1);
      c.drawImage(cv, -ax, -G, cv.width / RS, cv.height / RS); c.restore();
    };
    draw(null, alpha);
    if (e.flash > 0) { e.flash -= 0.016; draw('lighter', 0.55); }
  }

  function drawFighter(c: CanvasRenderingContext2D, f: Fighter) {
    const fr0 = fighterFrame(w, f), cv = fr0.cv, ax = fr0.ax / RS, G = fr0.G / RS, sx = Math.round(f.x - w.cam), A = fAnim(w, f), fr = animFrac(f, A);
    let ang = 0, sxs = 1, sys = 1;
    if (A) { // pulo (z), achatar/esticar e giro vindos da anim — qualquer rig (moveset: chute voador, mergulho, juggle...)
      if (A.squash) { sys = T.track(A.squash, f.fi, fr, 1); sxs = 1 + (1 - sys) * 0.7; }
      if (A.spin) ang = T.track(A.spin, f.fi, fr, 0) * Math.PI / 180 * f.face;
      f.z = f.jmp ? f.jz : A.z ? T.track(A.z, f.fi, fr, 0) : 0; // pulo do jogador: z da física
    }
    if (f.down && !f.downAnim) { f.downT = Math.min(1, (f.downT || 0) + 0.04); ang = -f.face * Math.PI / 2 * T.ease(f.downT); }
    const fx = flipX(f, cv, ax), fy = Math.round(f.y - (f.z || 0)), fxx = Math.round(sx + turnOff);
    { const d = (f._ds ??= { x: 0, y: 0, fx: 1, ang: 0, sxs: 1, sys: 1, cv: null, ax: 0, G: 0 }); d.x = fxx; d.y = fy; d.fx = fx; d.ang = ang; d.sxs = sxs; d.sys = sys; d.cv = cv; d.ax = ax; d.G = G; }
    c.save(); c.translate(fxx, fy); if (ang) c.rotate(ang); if (sxs !== 1 || sys !== 1) c.scale(sxs, sys); if (fx !== 1) c.scale(fx, 1);
    if (f.state === 'charge') { c.globalAlpha = 1; }
    c.drawImage(cv, -ax, -G, cv.width / RS, cv.height / RS); c.restore();
    // sem barra de vida sobre os lutadores: o HUD já mostra (crítica rodada 1, item 17)
  }
  /** Silhueta do lutador por cima de quem o encobre (chefe/mini boss na frente dele): contorno chapado translúcido. */
  let silCv: HTMLCanvasElement | null = null, silG: CanvasRenderingContext2D | null = null;
  function drawSilhouette(c: CanvasRenderingContext2D, f: Fighter, col: string) {
    const d = f._ds; if (!d || !d.cv) return;
    const cv = d.cv, W0 = cv.width | 0, H0 = cv.height | 0;
    if (!silCv) { silCv = document.createElement('canvas'); silCv.width = 256; silCv.height = 256; silG = silCv.getContext('2d'); }
    if (silCv.width < W0 || silCv.height < H0) { silCv.width = Math.max(silCv.width, W0); silCv.height = Math.max(silCv.height, H0); }
    const S = silG!;
    S.globalCompositeOperation = 'source-over'; S.clearRect(0, 0, W0, H0); S.drawImage(cv, 0, 0);
    S.globalCompositeOperation = 'source-in'; S.fillStyle = col; S.fillRect(0, 0, W0, H0); S.globalCompositeOperation = 'source-over';
    c.save(); c.globalAlpha = 0.5; c.translate(d.x, d.y); if (d.ang) c.rotate(d.ang); if (d.sxs !== 1 || d.sys !== 1) c.scale(d.sxs, d.sys); if (d.fx !== 1) c.scale(d.fx, 1);
    c.drawImage(silCv, 0, 0, W0, H0, -d.ax, -d.G, W0 / RS, H0 / RS); c.restore();
  }

  function drawSpots(c: CanvasRenderingContext2D) {
    const O = w.A.OBJ, B = w.A.BAU;
    for (const sp of w.spots) {
      const sx = Math.round(sp.x - w.cam);
      if (sx < -80 || sx > w.W + 80) continue;
      let cv: any = null, an: any = null;
      try {
        if (sp.t === 'obj' && O) { cv = O.frame(sp.kind, sp.state, Math.floor((sp.anim || 0) * 8) % 4, 5); an = O.ANCHOR(sp.kind); }
        if (sp.t === 'bau' && B) {
          const f = sp.state === 'abrindo' ? Math.min(4, Math.floor((sp.anim || 0) * 5)) : sp.state === 'trancado' ? ((sp.anim || 0) < 0.6 ? Math.floor((sp.anim || 0) * 10) % 3 : 0) : 0;
          cv = B.frame(sp.tipo, sp.state, f, 5); an = B.ANCHOR(sp.tipo);
        }
      } catch { cv = null; }
      if (cv) c.drawImage(cv, sx - (an ? an.ax : cv.width / 2) / RS, sp.y - (an ? an.gy : cv.height) / RS, cv.width / RS, cv.height / RS);
      if (sp.state === 'vasculhando' && sp.tm) {
        const pr = Math.min(1, (sp.anim || 0) / sp.tm), top = Math.round(sp.y - 52);
        c.strokeStyle = '#170b1c'; c.lineWidth = 3; c.beginPath(); c.arc(sx, top, 6, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#3ed4ff'; c.lineWidth = 2; c.beginPath(); c.arc(sx, top, 6, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2); c.stroke();
      }
      if (!sp.done && w.phase !== 'fight') { c.fillStyle = sp.t === 'bau' ? '#ffd23f' : '#3ed4ff'; c.fillRect(sx - 1, sp.y - 34 + Math.round(Math.sin(w.clock * 5) * 2), 3, 6); }
    }
  }

  const petFrame = (art: ActorArt, an: string, fi: number) => withHubK(SK, () => art.frame(an, fi));
  const ITEMS = w.A.ITEMS;
  const FX = (w.A as any).FX;
  /** Desenha um quadro da arte FX em (x, y) lógicos já relativos à câmera; opções e espelhamento. */
  function fxAt(c: CanvasRenderingContext2D, kind: string, fi: number, x: number, y: number, face = 1, opts?: any, alpha = 1, add = false, sc = 1) {
    if (!FX) return false;
    const n = FX.N[kind] || 1, cv = FX.frame(kind, Math.max(0, Math.min(n - 1, fi)), opts), a = FX.ANCHOR(kind, opts);
    c.save(); if (add) c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha;
    c.translate(x, y); if (face < 0) c.scale(-1, 1); if (sc !== 1) c.scale(sc, sc);
    c.drawImage(cv, -a.ax / RS, -a.ay / RS, cv.width / RS, cv.height / RS); c.restore();
    return true;
  }
  function drawVfx(c: CanvasRenderingContext2D, list: Vfx[], cam: number, dt: number) {
    const minor = !settings.q.vfx2; // Desempenho/Equilibrado: poeira não aparece
    for (const v of list) { v.t += dt; const fi = Math.floor(v.t * v.fps); if (minor && (v.kind === 'dust' || v.kind === 'dustRun')) continue; if (FX && fi < (FX.N[v.kind] || 1)) fxAt(c, v.kind, fi, v.x - cam, v.y, v.face, v.opts, 1, v.add, v.sc ?? 1); }
  }
  let runDust = 0, wxT = 0;
  function drawItem(c: CanvasRenderingContext2D, it: Pickup, cam: number) {
    const bob = it.state === 'rest' ? Math.sin(it.t * 9) * 1.2 : 0, x = it.x - cam, y = it.y - it.z - bob;
    if (ITEMS) {
      const cv = ITEMS.frame(it.id, Math.floor(it.fi) % ITEMS.N, 5), a = ITEMS.ANCHOR(it.id);
      c.drawImage(cv, Math.round((x - a.ax / RS) * RS) / RS, Math.round((y - a.gy / RS) * RS) / RS, cv.width / RS, cv.height / RS);
    } else { c.fillStyle = '#170b1c'; c.fillRect(Math.round(x) - 4, Math.round(y) - 8, 8, 8); c.fillStyle = '#ffd23f'; c.fillRect(Math.round(x) - 3, Math.round(y) - 7, 6, 6); }
  }
  function updatePet(dt: number) {
    if (!pet) return;
    const lead = w.fs.find((f) => !f.down) ?? w.fs[0];
    const tx = lead.x - lead.face * 26, dx = tx - pet.x;
    if (Math.abs(dx) > w.W * 2) { pet.x = tx; return; } // corte de caminho (costura): o pet vem junto
    const moving = Math.abs(dx) > 6;
    if (moving) { pet.x += Math.sign(dx) * Math.min(Math.abs(dx), (Math.abs(dx) > 60 ? 90 : 50) * dt); pet.face = dx > 0 ? 1 : -1; }
    pet.y += (Math.min(206, lead.y + 14) - pet.y) * Math.min(1, dt * 2);
    const an = moving ? (pet.art.has('walk') ? 'walk' : pet.art.has('fly') ? 'fly' : 'idle') : 'idle';
    const A = pet.art.F.ANIMS[an];
    pet.acc += dt * 1000;
    if (A) { let d = A.dur(pet.fi % A.n); while (pet.acc >= d) { pet.acc -= d; pet.fi++; d = A.dur(pet.fi % A.n); } }
    pet.anim = an;
  }

  return {
    zFrame,
    draw(dt: number) {
      // tremor (crítica item 10): oscilação suave e determinística (sem Math.random), amplitude proporcional ao que resta de
      // w.shake (decai sozinho), no máx. ~1,6 un. (8 px em 1080p); 15 Hz = nada de ir e voltar o máximo em quadros seguidos
      const cam = Math.round(w.cam), shA = w.shake > 0 ? Math.min(1.6, w.shake * 7) : 0;
      const shkPx = shA ? Math.round(shA * RS * Math.sin(w.clock * 94.2)) : 0, shyPx = shA ? Math.round(shA * 0.5 * RS * Math.sin(w.clock * 69.1 + 1.3)) : 0, shk = shkPx / RS;
      const MRS = MAP.RS || 1; // cenário pode vir em resolução própria
      LG(g); LG(BG); LG(CH); LG(FG);
      const Q = settings.q; // preset gráfico (só enfeite: clima, sangue, brilho, poeira, sombras, céu animado)
      // costura do corte de caminho na tela: à esquerda o cenário daqui, à direita o do destino (cam + D)
      const K = w.phase === 'walk' ? w.enc?.corr[w.ai]?.corte : undefined, cx = K && !K.feito ? Math.round(K.X - cam) : -1;
      const costura = cx > 0 && cx < w.W ? { cx, D: K!.D } : null;
      const split = (C: CanvasRenderingContext2D, fn: (cm: number) => void) => {
        if (!costura) { fn(cam); return; }
        C.save(); C.beginPath(); C.rect(0, 0, costura.cx, w.H); C.clip(); fn(cam); C.restore();
        C.save(); C.beginPath(); C.rect(costura.cx, 0, w.W - costura.cx, w.H); C.clip(); fn(cam + costura.D); C.restore();
      };
      MAP.drawSky(g, w.mode, cam - (w.cortado ?? 0), Q.skyAnim ? w.clock : 0);
      const rnow = hxNow() / 1000, rdt = Math.max(0, Math.min(0.1, rnow - (wxT || rnow))); wxT = rnow; // clima anda em tempo real (não acelera no 8×); virtual no passo fixo. Nunca negativo: relógio que volta (quadro do passo fixo zerado) dava dt<0 e o flash do relâmpago CRESCIA (tela lavada de branco por segundos)
      if (w.wx) { w.wx.update(rdt); if (Q.clima) w.wx.sky(g, cam, rnow); } // update sempre: raio/clima mexem no jogo
      BG.clearRect(0, 0, w.W, w.H);
      split(BG, (cm) => { if (MAP.drawMid) MAP.drawMid(BG, cm); /* cenário em blocos (mundo largo demais pra um canvas só) */ else BG.drawImage(MAP.mid, cm * MRS, 0, w.W * MRS, w.H * MRS, 0, 0, w.W, w.H); });
      if (Q.gore >= 2) GORE.drawWall(BG, cam, w.W);
      if (Q.gore >= 1) GORE.drawGround(BG, cam, w.W);
      const TN: Record<string, string | null> = MAP.TINT ?? TINT; // o cenário novo já vem com a noite pintada
      if (TN[w.mode]) { BG.globalCompositeOperation = 'source-atop'; BG.fillStyle = TN[w.mode]!; BG.fillRect(0, 0, w.W, w.H); BG.globalCompositeOperation = 'source-over'; }
      if (w.wx && Q.clima >= 2) w.wx.ground(BG, cam, rnow); // chão molhado, poças com reflexo e respingos (antes dos personagens)
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bgCv, shkPx, shyPx); LG(g);
      g.save(); g.globalCompositeOperation = 'lighter';
      if (Q.glow && (DARK[w.mode] ?? 1)) for (const win of MAP.WINDOWS) { const x = win.x - (costura && win.x - cam >= costura.cx ? cam + costura.D : cam) + shk; if (x < -20 || x > w.W + 20 || !win.lit) continue; g.fillStyle = w.mode === 'lua' ? 'rgba(255,90,60,.25)' : 'rgba(255,214,120,.25)'; g.fillRect(x, win.y + shyPx / RS, win.w, win.h); }
      g.restore();
      if (MAP.drawLights && Q.glow) split(g, (cm) => MAP.drawLights(g, cm, w.mode, w.clock)); // halos aditivos de postes, lâmpadas e neon

      CH.clearRect(0, 0, w.W, w.H);
      const TR = MAP.AID?.travessia;
      if (TR && cam + w.W / 2 > TR.x0 - 40 && cam + w.W / 2 < TR.x1 + 40) {
        const bx = 40, by = 196, bob = Math.round(Math.sin(w.clock * 2) * 1.5);
        CH.fillStyle = '#170b1c'; CH.fillRect(bx - 1, by - 22 + bob, 306, 34); CH.fillStyle = '#c89a6a'; CH.fillRect(bx, by - 21 + bob, 304, 10);
        CH.fillStyle = '#3a8ae8'; CH.fillRect(bx + 4, by - 11 + bob, 296, 20); CH.fillStyle = '#f2f2f2'; CH.fillRect(bx + 4, by + 6 + bob, 296, 3);
      }
      for (const p of w.pools) {
        const a = Math.max(0, 1 - p.t / 3.2), x = Math.round(p.x - cam);
        if (!fxAt(CH, 'acidSplash', Math.floor(p.t * 12), p.x - cam, p.y, 1, { cor: p.c }, a)) { CH.globalAlpha = a; CH.fillStyle = '#170b1c'; CH.fillRect(x - 17, p.y - 1, 34, 4); CH.fillStyle = p.c; CH.fillRect(x - 16, p.y - 1, 32, 3); CH.globalAlpha = 1; }
        if (Q.vfx2 && Math.random() < 0.2) w.sparks.push({ x: p.x + (Math.random() - 0.5) * 26, y: p.y - 1, vx: 0, vy: -12, t: 0.3, c: p.c });
      }
      for (const t of w.warns) {
        const pulse = 0.35 + 0.25 * Math.sin(w.clock * 18);
        const wf = Math.floor(w.clock * 12);
        if (FX && t.kind === 'circle') { fxAt(CH, 'warnCircle', wf % 4, t.x! - cam, t.y, 1, { r: t.r! * RS / SK }); continue; }
        if (FX && t.kind === 'lane') { const x0 = Math.min(t.x0!, t.x1!) - cam, x1 = Math.max(t.x0!, t.x1!) - cam; fxAt(CH, 'warnLane', wf % 4, x0, t.y, 1, { w: (x1 - x0) * RS / SK }); continue; }
        if (t.kind === 'circle') { CH.strokeStyle = (t.c || 'rgba(255,40,60,') + (0.5 + pulse) + ')'; CH.fillStyle = (t.c || 'rgba(255,40,60,') + pulse * 0.45 + ')'; CH.beginPath(); CH.ellipse(Math.round(t.x! - cam), t.y, t.r!, t.r! * 0.4, 0, 0, Math.PI * 2); CH.fill(); CH.stroke(); }
        if (t.kind === 'lane') { const x0 = Math.min(t.x0!, t.x1!) - cam, x1 = Math.max(t.x0!, t.x1!) - cam; CH.fillStyle = 'rgba(255,40,60,' + pulse * 0.5 + ')'; CH.fillRect(Math.round(x0), t.y - 6, Math.round(x1 - x0), 12); CH.fillStyle = 'rgba(255,90,90,' + (0.5 + pulse) + ')'; CH.fillRect(Math.round(x0), t.y - 6, Math.round(x1 - x0), 1); CH.fillRect(Math.round(x0), t.y + 5, Math.round(x1 - x0), 1); }
      }
      drawSpots(CH);
      if (w.enc) drawEncontros(CH, w, cam, 'chao'); // encontros: perigos no chão, auras de elite, avisos
      gv.length = 0; av.length = 0;
      for (let i = 0; i < w.vfx.length; i++) { const v = w.vfx[i]; if (v.ground) gv.push(v); else av.push(v); }
      drawVfx(CH, gv, cam, dt);
      // kit: zonas/props/projéteis no chão (rachadura, sulco) antes dos atores; o resto entra na ordem de profundidade
      const kd: KDraw[] = kitDrawables(w);
      for (let i = 0; i < kd.length; i++) if (kd[i].flat) kd[i].draw(CH, cam);
      runDust += dt;
      if (runDust > 0.16 && Q.vfx2) { runDust = 0; for (const f of w.fs) if (!f.down && (f.anim === 'run' || f.anim === 'dash')) spawnFx(w, 'dustRun', f.x - f.face * 4, f.y, f.face); }
      updatePet(dt);
      nearF = w.fs.find((f) => !f.down) ?? w.fs[0];
      const vis = (x: number) => x > cam - 56 && x < cam + w.W + 56;
      let n = 0;
      const put = (y: number, x: number, w0: number, z: number, k: number, i: number) => {
        const s = slots[n] ?? (slots[n] = { y, x, w0, z, k, i });
        s.y = y; s.x = x; s.w0 = w0; s.z = z; s.k = k; s.i = i; n++;
      };
      for (let i = 0; i < w.fs.length; i++) { const f = w.fs[i]; if (vis(f.x)) put(f.y, f.x, 13, f.z || 0, 1, i); }
      for (let i = 0; i < w.zs.length; i++) { const z = w.zs[i]; if (z.dead && corpseT(z) > 1.6) continue; if (z.artHide) continue; if (vis(z.x)) put(z.y, z.x, z.boss ? 36 : z.kind === 'rastejante' ? 26 : 12, z.z || 0, 2, i); }
      for (let i = 0; i < w.items.length; i++) { const it = w.items[i]; if (vis(it.x)) put(it.y, it.x, 5, it.z, 3, i); }
      if (pet && vis(pet.x)) put(pet.y, pet.x, 8, 0, 4, 0);
      const actors = w.actors ?? [];
      for (let i = 0; i < actors.length; i++) { const X = actors[i]; if (!X.hide && vis(X.x)) put(X.y, X.x, X.w0, 0, 5, i); }
      for (let i = 0; i < kd.length; i++) { const d = kd[i]; if (!d.flat && d.x > cam - 160 && d.x < cam + w.W + 160) put(d.y, d.x, d.w0, d.w0 ? 30 : 0, 6, i); }
      for (let i = 1; i < n; i++) { const s = slots[i]; let j = i; while (j > 0 && slots[j - 1].y > s.y) { slots[j] = slots[j - 1]; j--; } slots[j] = s; }
      // sombra elíptica chapada sob TODO ator (em todo preset: é leitura de jogo, não enfeite), encolhe e clareia com a altura z
      for (let i = 0; i < n; i++) {
        const e = slots[i];
        if (e.k === 6 && !e.w0) continue; // zona/prop do kit: sem sombra (projétil no ar tem)
        const h = Math.min(1, Math.max(0, e.z) / 110), rx = Math.max(3, e.w0 * 1.15 * (1 - 0.55 * h));
        CH.fillStyle = h > 0.45 ? SHADOW[2] : h > 0.15 ? SHADOW[1] : SHADOW[0];
        CH.beginPath(); CH.ellipse(Math.round(e.x - cam), Math.round(e.y) + 0.5, rx, Math.max(1.6, rx * 0.28), 0, 0, Math.PI * 2); CH.fill();
      }
      for (let i = 0; i < n; i++) {
        const e = slots[i];
        if (e.k === 1) drawFighter(CH, w.fs[e.i]);
        else if (e.k === 2) drawZombie(CH, w.zs[e.i], dt);
        else if (e.k === 3) drawItem(CH, w.items[e.i], cam);
        else if (e.k === 4 && pet) { const P = pet, cv = petFrame(P.art, P.anim ?? 'idle', P.fi), a = anchor(P.art.F, cv); CH.save(); CH.translate(Math.round(P.x - cam), Math.round(P.y - (P.art.has('fly') && P.anim === 'fly' ? 18 : 0))); const pf = flipX(P, cv, a.ax / RS); if (turnOff) CH.translate(Math.round(turnOff), 0); if (pf !== 1) CH.scale(pf, 1); CH.drawImage(cv, -a.ax / RS, -a.gy / RS, cv.width / RS, cv.height / RS); CH.restore(); }
        else if (e.k === 5) actors[e.i].draw(CH, cam);
        else if (e.k === 6) kd[e.i].draw(CH, cam);
      }
      // líder/parceiro encobertos por chefe/mini boss desenhado na frente: silhueta translúcida por cima (crítica item 2)
      for (let i = 0; i < w.fs.length; i++) {
        const f = w.fs[i];
        if (!vis(f.x)) continue;
        for (let k = 0; k < w.zs.length; k++) {
          const z = w.zs[k];
          if (!z.boss || z.dead || z.y < f.y || z.y - f.y > 60) continue;
          if (Math.abs(z.x - f.x) < (z.K.w || 40) * 0.5 + 14) { drawSilhouette(CH, f, f.slot ? '#6fdc7a' : '#7af0ff'); break; }
        }
      }
      if (Q.gore >= 1) GORE.drawAir(CH, cam);
      // projéteis
      for (const p of w.proj) {
        const x = Math.round(p.x - cam), y = Math.round(p.y);
        if (FX && p.kind === 'bullet') { fxAt(CH, 'bullet', Math.floor(w.clock * 20) % 2, p.x - cam, p.y, p.vx! > 0 ? 1 : -1, undefined, 1, true); continue; }
        if (FX && p.kind === 'hook') {
          const ox = p.owner.x + p.owner.face * 30 - cam, oy = p.owner.y - 90, dx = (p.x - cam) - ox, dy = p.y - oy, d = Math.hypot(dx, dy), step = 7;
          for (let s = step / 2; s < d - 6; s += step) fxAt(CH, 'chain', 0, ox + dx * s / d, oy + dy * s / d, dx >= 0 ? 1 : -1);
          fxAt(CH, 'hook', 0, p.x - cam, p.y, dx >= 0 ? 1 : -1); continue;
        }
        if (FX && p.kind === 'rock') { fxAt(CH, 'rock', Math.floor(p.t * 16) % 4, p.x - cam, p.y); continue; }
        if (FX && p.kind === 'acid') { fxAt(CH, 'acid', Math.floor(p.t * 16) % 4, p.x - cam, p.y, p.x1 >= p.x0 ? 1 : -1, { cor: p.c }); continue; }
        if (p.kind === 'bullet') { CH.fillStyle = '#fff4c0'; CH.fillRect(x - 4, y, 8, 1); CH.fillStyle = '#ffd23f'; CH.fillRect(x - (p.vx! > 0 ? 8 : -4), y, 4, 1); continue; }
        if (p.kind === 'hook') { CH.strokeStyle = '#5e5e78'; CH.lineWidth = 2; CH.beginPath(); CH.moveTo(Math.round(p.owner.x + p.owner.face * 30 - cam), p.owner.y - 90); CH.lineTo(x, y); CH.stroke(); CH.fillStyle = '#c8ccd8'; CH.fillRect(x - 3, y - 3, 6, 6); continue; }
        if (p.kind === 'rock') { CH.fillStyle = '#170b1c'; CH.fillRect(x - 7, y - 6, 14, 12); CH.fillStyle = '#8a8494'; CH.fillRect(x - 6, y - 5, 12, 10); CH.fillStyle = '#b4aeb8'; CH.fillRect(x - 6, y - 5, 12, 2); continue; }
        CH.fillStyle = '#170b1c'; CH.fillRect(x - 3, y - 3, 6, 6); CH.fillStyle = p.c!; CH.fillRect(x - 2, y - 2, 4, 4);
      }
      // feixes de laser
      for (const b of w.beams) {
        b.t += dt;
        const a = Math.max(0, 1 - b.t / b.d), x0 = Math.round(Math.min(b.x0, b.x1) - cam), x1 = Math.round(Math.max(b.x0, b.x1) - cam), hh = b.wide ? 10 : 4;
        if (FX) { const seg = FX.frame('laserBeam', 0, { cor: b.c, wide: b.wide }).width / RS, fi = Math.floor(b.t * 30) % 3; for (let sx = x0; sx < x1; sx += seg) fxAt(CH, 'laserBeam', fi, sx, b.y, 1, { cor: b.c, wide: b.wide }, a, true); continue; }
        CH.save(); CH.globalCompositeOperation = 'lighter'; CH.globalAlpha = a;
        CH.fillStyle = b.c; CH.fillRect(x0, Math.round(b.y - hh), x1 - x0, hh * 2);
        CH.fillStyle = '#ffffff'; CH.fillRect(x0, Math.round(b.y - 1), x1 - x0, 2);
        CH.restore();
      }
      compact(w.beams, (b) => b.t < b.d);
      drawGolpes(CH, w, cam); // golpes especiais (onda, raios, esfera...)
      drawStatus(CH, w, cam);
      if (w.enc) drawEncontros(CH, w, cam, 'topo'); // encontros: veículos/postes, "!" de elite, arma do cenário // estados nos zumbis (sedado, queimando...); projéteis/zonas do kit já foram na ordem de profundidade
      if (CTINT[w.mode]) { CH.globalCompositeOperation = 'source-atop'; CH.fillStyle = CTINT[w.mode]!; CH.fillRect(0, 0, w.W, w.H); CH.globalCompositeOperation = 'source-over'; }
      // barras e marcadores dos zumbis
      for (const z of w.zs) {
        if (z.dead || z.boss) continue;
        const x = Math.round(z.x - cam);
        if (x < -48 || x > w.W + 48) continue;
        const top = Math.round(z.y - z.K.top * zs(z));
        if (FX && z.stun > 0 && !z.down) { fxAt(CH, 'stun', Math.floor(w.clock * 12) % 6, x, top - 6); }
        else if (z.stun > 0 && !z.down) for (let k = 0; k < 3; k++) { const a = w.clock * 6 + k * 2.1; CH.fillStyle = '#ffd23f'; CH.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(top - 6 + Math.sin(a) * 3), 2, 2); }
        // barra pequena só por ~1,5 s depois de apanhar (crítica item 17); z.barT é ligado no damageZ
        if (z.barT > 0) { z.barT -= dt; if (z.hp < z.maxhp) { CH.globalAlpha = Math.min(1, z.barT / 0.3); CH.fillStyle = '#000'; CH.fillRect(x - 8, top - 10, 16, 3); CH.fillStyle = '#3a0c18'; CH.fillRect(x - 7, top - 9, 14, 1); CH.fillStyle = z.form === 'plenilunar' ? '#ff6a42' : z.form === 'enluarado' ? '#c8a0ff' : '#ff4a5a'; CH.fillRect(x - 7, top - 9, Math.max(0, Math.round(14 * z.hp / z.maxhp)), 1); CH.globalAlpha = 1; } }
      }
      if (FX && w.boss && w.boss.state === 'dazed') { const z = w.boss; fxAt(CH, 'stun', Math.floor(w.clock * 12) % 6, z.x - cam, z.y - z.K.top * zs(z)); }
      else if (w.boss && w.boss.state === 'dazed') { const z = w.boss, x = Math.round(z.x - cam), top = Math.round(z.y - z.K.top * zs(z)); for (let k = 0; k < 4; k++) { const a = w.clock * 6 + k * 1.6; CH.fillStyle = '#ffd23f'; CH.fillRect(Math.round(x + Math.cos(a) * 16), Math.round(top + Math.sin(a) * 4), 3, 3); } }
      for (const f of w.fs) if (FX && f.state === 'stun' && !f.down) fxAt(CH, 'stun', Math.floor(w.clock * 12) % 6, f.x - cam, f.y - 62);
      for (const f of w.fs) if (!FX && f.state === 'stun' && !f.down) { const x = Math.round(f.x - cam), top = Math.round(f.y - 84); for (let k = 0; k < 3; k++) { const a = w.clock * 7 + k * 2.1; CH.fillStyle = '#ffd23f'; CH.fillRect(Math.round(x + Math.cos(a) * 10), Math.round(top + Math.sin(a) * 3), 2, 2); } }
      for (const r of w.rings) if (FX) { r.t += dt; fxAt(CH, 'whistle', Math.floor(r.t * 9), r.x - cam, r.y + 60, 1, undefined, 1, true); }
      if (!FX) for (const r of w.rings) { r.t += dt; for (let k = 0; k < 3; k++) { const rr = r.t * 200 - k * 14; if (rr < 4) continue; CH.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.9 - r.t * 1.3) + ')'; CH.lineWidth = 1; CH.beginPath(); CH.ellipse(r.x - cam, r.y + 60, rr, rr * 0.5, 0, 0, Math.PI * 2); CH.stroke(); } }
      compact(w.rings, (r) => r.t < 0.7);
      if (!Q.sparks) w.sparks.length = 0;
      for (const p of w.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; CH.fillStyle = p.c; CH.globalAlpha = Math.max(0, 1 - p.t * 1.6); CH.fillRect(Math.round(p.x - cam), Math.round(p.y), 2, 2); CH.globalAlpha = 1; }
      compact(w.sparks, (p) => p.t < 0.6);
      drawVfx(CH, av, cam, dt);
      compact(w.vfx, (v) => Math.floor(v.t * v.fps) < (FX?.N[v.kind] || 1));
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(chCv, shkPx, shyPx); LG(g);
      FG.clearRect(0, 0, w.W, w.H); split(FG, (cm) => MAP.drawFG(FG, cm));
      if (TN[w.mode]) { FG.globalCompositeOperation = 'source-atop'; FG.fillStyle = TN[w.mode]!; FG.fillRect(0, 0, w.W, w.H); FG.globalCompositeOperation = 'source-over'; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fgCv, shkPx, shyPx); LG(g);
      // WARNING: pisca vermelho na tela inteira
      if (w.wx && Q.clima) w.wx.front(g, cam, rnow); // chuva, neblina, véu das nuvens e relâmpago
      if (w.phase === 'warning') { g.fillStyle = `rgba(255,20,40,${0.12 + 0.12 * Math.max(0, Math.sin(w.clock * 14))})`; g.fillRect(0, 0, w.W, w.H); }
      if (w.fade > 0) { g.fillStyle = 'rgba(0,0,0,' + w.fade + ')'; g.fillRect(0, 0, w.W, w.H); }
    },
  };
}
