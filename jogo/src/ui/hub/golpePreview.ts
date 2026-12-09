// Prévia animada de golpe (aba Golpes do Hub): o personagem em foco executa o golpe em loop num mini palco,
// com um zumbi Errante de alvo reagindo (tranco, voo, quique, tontura) e o FX de impacto da expedição.
// Pixel nítido: quadros gerados na escala da expedição (K = SK = 1,25, as mesmas chaves de cache do jogo) e desenhados
// 1:1 num canvas ampliado em passo inteiro pelo CSS. Só anima quando a aba está aberta e o canvas está na tela.
import { EXP, withHubK } from '../../art/legacy';
import { anchor, type ActorArt } from '../../art/sprites';
import { GOLPES, type GolpeId, type MoveId } from '../../data/golpes';

/** Escala dos quadros (a mesma da expedição: expedition/world.ts SK). */
const SK = 1.25;
/** px do canvas por unidade lógica da expedição (expedition/world.ts RS) */
const RS = 2.5;
const H_INT = 228;
const GRAV = 1150;
const OUT = '#170b1c';

function withExpK<T>(k: number, fn: () => T): T {
  const pix = EXP().PIX, old = pix.getK();
  pix.setK(k);
  try { return fn(); } finally { pix.setK(old); }
}
const fxArt = (): any => (EXP() as any).FX;
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export type React = 'hit' | 'heavy' | 'fling' | 'launch' | 'juggle' | 'spike' | 'knock' | 'stun' | 'push' | 'grab' | 'throw';

export interface Step {
  /** anims candidatas (a 1ª que o rig tiver; senão 'combo') */
  a: string[];
  /** quadros de acerto do golpe (MoveDef.hits[].f) — valem só se a 1ª anim existir no rig; senão os da arte */
  hitF?: number[];
  /** reação do zumbi em cada hit (na ordem dos quadros de hit); a última se repete */
  react?: React[];
  /** px andados durante a anim (senão usa a trilha move da anim) */
  dx?: number;
  fi0?: number;
  /** repete a anim por esse tempo (s) */
  loopFor?: number;
  /** pulo com física: 'up' = até o topo, 'down' = até tocar o chão */
  air?: 'up' | 'down' | 'jump';
  /** pausa depois (s), segurando o último quadro */
  hold?: number;
  /** i-frames (pisca) durante o passo */
  ifr?: boolean;
  /** fala no balão quando começa */
  shout?: string;
}

export interface Demo {
  steps: Step[];
  /** nome/cor do golpe (prévia do kit): grito e cor do FX */
  nome?: string;
  cor?: string;
  /** posição do herói (fração da largura) */
  hx?: number;
  /** distância do zumbi alvo ao herói (px) */
  zd?: number;
  /** 2º zumbi: distância ao herói (negativo = à esquerda) */
  z2?: number;
  /** zumbi já começa tonto (agarrão) */
  dizzy?: boolean;
  /** zumbi ataca no começo (esquiva) */
  zAttack?: boolean;
  special?: GolpeId;
  tail?: number;
}

const DEMOS: Record<MoveId, Demo> = {
  combo: { steps: [
    { a: ['atkH'], react: ['hit'] }, { a: ['atkK'], react: ['hit'] }, { a: ['atkS'], react: ['heavy'] },
    { a: ['atkV', 'atkFin', 'comboB'], react: ['fling'], shout: 'MANDOU LONGE!' },
  ] },
  carga: { steps: [{ a: ['chargeHold', 'guard'], loopFor: 0.75, shout: 'CARREGANDO' }, { a: ['chargeRel', 'atkV', 'atkFin'], react: ['fling'], shout: 'CARREGADO!' }] },
  lancador: { steps: [{ a: ['launcher'], react: ['launch'], shout: 'LANÇADOR!' }, { a: ['airCombo'], react: ['juggle'], fi0: 1 }], tail: 1.1 },
  aereo: { hx: 0.24, steps: [{ a: ['jumpUp', 'jump'], air: 'jump', dx: 40 }, { a: ['airAtk', 'jumpKick'], react: ['heavy'], dx: 18 }, { a: ['jumpFall', 'jump'], air: 'down' }, { a: ['land'] }] },
  mergulho: { hx: 0.22, steps: [{ a: ['jumpUp', 'jump'], air: 'jump', dx: 30 }, { a: ['dive', 'jumpKick'], react: ['spike'], shout: 'MERGULHO!' }] },
  investida: { hx: 0.07, zd: 150, steps: [{ a: ['run', 'walk'], loopFor: 0.42, dx: 70 }, { a: ['dash'], react: ['knock'], shout: 'INVESTIDA!' }] },
  agarrao: { dizzy: true, zd: 128, steps: [{ a: ['walk'], loopFor: 0.45, dx: 70 }, { a: ['grab'], react: ['hit'], shout: 'AGARROU!' }, { a: ['throw'], react: ['throw'], shout: 'ARREMESSO!' }] },
  esquiva: { zAttack: true, zd: 92, steps: [{ a: ['guard', 'idle'], loopFor: 0.42 }, { a: ['backstep', 'roll'], dx: -46, ifr: true, shout: 'ESQUIVOU!' }, { a: ['guard', 'idle'], loopFor: 0.5 }] },
};

/** [dispara, fim] em s: igual a expedition/golpes.ts TIMES. */
const SP_T: Record<GolpeId, [number, number]> = {
  meia_lua: [0.16, 0.5], grito_frevo: [0.2, 0.62], benzedura: [0.3, 0.7], mao_trovao: [0.22, 0.6],
  tiro_laser: [0.32, 0.66], corte_lunar: [0.2, 0.55], baque_virado: [0.3, 0.7], esfera_espiral: [0.55, 0.9],
};
const SP_DEMO: Record<GolpeId, Partial<Demo>> = {
  meia_lua: { hx: 0.5, zd: 84, z2: -84 }, grito_frevo: { hx: 0.5, zd: 96, z2: -96 }, benzedura: { hx: 0.4, zd: 120 },
  mao_trovao: { hx: 0.18, zd: 150 }, tiro_laser: { hx: 0.16, zd: 120, z2: 190 }, corte_lunar: { hx: 0.14, zd: 110, z2: 175 },
  baque_virado: { hx: 0.5, zd: 96, z2: -96 }, esfera_espiral: { hx: 0.26, zd: 108 },
};

export type PreviewId = `mv:${MoveId}` | `sp:${GolpeId}`;

interface Hero { x: number; z: number; vz: number; anim: string; fi: number; acc: number; si: number; st: number; hitN: number; done: boolean; blink: boolean; air: boolean }
interface Zom {
  x: number; home: number; z: number; vx: number; vz: number; anim: string; fi: number; acc: number; face: 1 | -1;
  st: 'idle' | 'hurt' | 'air' | 'down' | 'getup' | 'grab' | 'stun' | 'attack' | 'walk'; t: number; far: boolean; bounced: boolean; flash: number; stunT: number;
}
interface Fx { kind: string; x: number; y: number; t: number; fps: number; face: 1 | -1; opts?: any; add?: boolean }
interface Pt { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string; s: number; g?: number }
interface Eff { t: number; d: number; draw: (g: CanvasRenderingContext2D, e: Eff) => void; upd?: (dt: number, e: Eff) => void; x: number }

export class GolpePreview {
  readonly el: HTMLDivElement;
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private shoutEl: HTMLSpanElement;
  private W = 300; private H = H_INT; private scale = 1;
  private art: ActorArt | null = null; private artKey = '';
  private id: PreviewId | null = null;
  private demo: Demo | null = null;
  private hero!: Hero;
  private zs: Zom[] = [];
  private fx: Fx[] = []; private pts: Pt[] = []; private effs: Eff[] = [];
  private t = 0; private endT = 0; private stop = 0; private shake = 0; private freeze = 0;
  private spFired = false;
  private hf = new Map<string, HTMLCanvasElement>();
  private zf = new Map<string, HTMLCanvasElement>();
  private ff = new Map<string, { cv: HTMLCanvasElement; ax: number; ay: number }>();
  private ro: ResizeObserver; private io: IntersectionObserver | null = null;
  visible = true;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'gp-cvwrap';
    this.cv = document.createElement('canvas');
    this.cv.className = 'gp-cv';
    this.cv.setAttribute('aria-hidden', 'true');
    this.g = this.cv.getContext('2d')!;
    this.shoutEl = document.createElement('span');
    this.shoutEl.className = 'gp-shout';
    this.el.append(this.cv, this.shoutEl);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver((es) => { for (const e of es) this.visible = e.isIntersecting; });
      this.io.observe(this.el);
    }
  }

  dispose(): void { this.ro.disconnect(); this.io?.disconnect(); this.hf.clear(); this.zf.clear(); this.ff.clear(); this.el.remove(); }

  private resize(): void {
    const w = Math.max(1, this.el.clientWidth);
    this.scale = w >= 560 ? 2 : 1;
    const W = Math.max(200, Math.floor(w / this.scale));
    if (W === this.W && this.cv.width === W) return;
    this.W = W; this.H = H_INT;
    this.cv.width = W; this.cv.height = this.H;
    this.cv.style.width = W * this.scale + 'px';
    this.cv.style.height = this.H * this.scale + 'px';
    this.g.imageSmoothingEnabled = false;
    if (this.id) this.reset();
  }

  setActor(art: ActorArt | null, key: string): void {
    if (key === this.artKey) return;
    this.art = art; this.artKey = key; this.hf.clear();
    if (this.id) this.reset();
  }

  /** Prévia de um golpe do kit (demo montada pela UI a partir do MoveDef). `key` identifica o golpe. */
  playDemo(key: string, demo: Demo): void {
    if (key === this.id) return;
    this.id = key as PreviewId;
    this.demo = demo;
    this.reset();
  }

  play(id: PreviewId): void {
    if (id === this.id) return;
    this.id = id;
    if (id.startsWith('sp:')) {
      const sp = id.slice(3) as GolpeId;
      this.demo = { steps: [{ a: ['special'], hold: 0 }], special: sp, tail: 1.0, ...SP_DEMO[sp] };
    } else this.demo = DEMOS[id.slice(3) as MoveId];
    this.reset();
  }

  // ---------------------------------------------------------------- simulação
  private has(a: string) { return !!this.art?.F.ANIMS[a]; }
  private pick(names: string[]): string {
    for (const n of names) if (this.has(n)) return n;
    return this.has('combo') ? 'combo' : 'idle';
  }
  private A(anim: string) { return this.art?.F.ANIMS[anim]; }
  private ground() { return this.H - 20; }

  private reset(): void {
    const d = this.demo;
    if (!d) return;
    const hx = Math.round(this.W * (d.hx ?? 0.3));
    this.hero = { x: hx, z: 0, vz: 0, anim: 'idle', fi: 0, acc: 0, si: -1, st: 0, hitN: 0, done: false, blink: false, air: false };
    const mkZ = (x: number, face: 1 | -1): Zom => ({ x, home: x, z: 0, vx: 0, vz: 0, anim: 'idle', fi: Math.floor(Math.random() * 6), acc: 0, face, st: 'idle', t: 0, far: false, bounced: false, flash: 0, stunT: 0 });
    this.zs = [mkZ(hx + (d.zd ?? 100), -1)];
    if (d.z2 != null) this.zs.push(mkZ(hx + d.z2, d.z2 < 0 ? 1 : -1));
    if (d.dizzy) { this.zs[0].st = 'stun'; this.zs[0].stunT = 99; this.zs[0].t = 1; this.zs[0].anim = 'idle'; }
    if (d.zAttack) { const z = this.zs[0]; z.st = 'attack'; z.anim = 'attack'; z.fi = 0; z.t = 0; }
    this.fx = []; this.pts = []; this.effs = [];
    this.t = 0; this.endT = 0; this.stop = 0; this.shake = 0; this.freeze = 0; this.spFired = false;
    this.shoutEl.classList.remove('on');
    this.nextStep();
  }

  private shout(txt: string, cor = '#ffd23f'): void {
    const s = this.shoutEl;
    s.textContent = txt; s.style.setProperty('--sc', cor);
    s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
  }

  private nextStep(): void {
    const h = this.hero, d = this.demo!;
    h.si++;
    const S = d.steps[h.si];
    if (!S) { h.done = true; h.blink = false; this.endT = this.t; return; }
    h.anim = this.pick(S.a); h.fi = Math.min(S.fi0 ?? 0, (this.A(h.anim)?.n ?? 1) - 1); h.acc = 0; h.st = 0; h.hitN = 0; h.blink = !!S.ifr;
    if (S.air === 'jump') { h.vz = 560; h.air = true; }
    if (S.shout) this.shout(S.shout, d.cor ?? (d.special ? GOLPES[d.special].cor : undefined));
    if (d.special && h.si === 0) this.shout(d.nome ? d.nome.toUpperCase() + '!' : GOLPES[d.special].grito, d.cor ?? GOLPES[d.special].cor);
    if (h.anim === 'grab' && this.zs[0]) this.react(this.zs[0], 'grab', 1);
    this.onFrame();
  }

  private onFrame(): void {
    const h = this.hero, A = this.A(h.anim), S = this.demo!.steps[h.si];
    if (!A || !S?.react) return;
    const own = S.hitF && S.hitF.length && h.anim === S.a[0];
    const artHits = (A.hits && Object.keys(A.hits).length) || (A.hitsx && Object.keys(A.hitsx).length);
    const hit = own ? S.hitF!.includes(h.fi)
      : artHits ? (A.hits && A.hits[h.fi] != null) || (A.hitsx && A.hitsx[h.fi] != null)
      : h.fi === Math.floor(A.n / 2); // anim de reserva sem marcação: acerta no meio
    if (!hit) return;
    const r = S.react[Math.min(h.hitN, S.react.length - 1)];
    h.hitN++;
    const z = this.zs[0];
    this.react(z, r, 1);
  }

  private hitFx(z: Zom, big: boolean, cor?: string): void {
    const y = this.ground() - z.z - 58;
    this.fx.push({ kind: big ? 'impactBig' : 'impact', x: z.x - z.face * -4, y, t: 0, fps: 22, face: 1, opts: cor ? { cor } : undefined, add: !!cor });
    if (big) this.fx.push({ kind: 'hitspark', x: z.x, y, t: 0, fps: 24, face: 1, add: true });
    z.flash = 0.08;
  }

  private react(z: Zom, r: React, dir: 1 | -1, cor?: string): void {
    const motion = !reduced();
    if (z.st === 'grab' && r === 'hit') { this.hitFx(z, false, cor); this.freeze = 0.04; return; } // joelhada: segue agarrado
    switch (r) {
      case 'hit': if (z.st === 'air') { this.react(z, 'juggle', dir, cor); return; } this.setZ(z, 'hurt', 'hurt'); z.x += dir * 8; this.hitFx(z, false, cor); this.freeze = 0.045; break;
      case 'push': this.setZ(z, 'hurt', 'hurt'); z.x += dir * 44; this.hitFx(z, true, cor); this.freeze = 0.05; break;
      case 'heavy': if (z.st === 'air') { this.react(z, 'juggle', dir, cor); return; } this.setZ(z, 'hurt', z.anim === 'hurt' ? 'hurtB' : 'hurt'); z.x += dir * 20; this.hitFx(z, true, cor); this.freeze = 0.07; if (motion) this.shake = 0.1; break;
      case 'fling': this.air(z, dir * 470, 330, true); this.hitFx(z, true, cor); this.freeze = 0.1; if (motion) this.shake = 0.22;
        this.fx.push({ kind: 'speedLines', x: z.x + dir * 20, y: this.ground() - 50, t: 0, fps: 18, face: dir, add: true }); break;
      case 'launch': this.air(z, dir * 26, 470, false); this.hitFx(z, true, cor); this.freeze = 0.08; if (motion) this.shake = 0.12; break;
      case 'juggle': if (z.st !== 'air') { this.react(z, 'hit', dir, cor); return; } z.vz = Math.max(z.vz, 250); z.vx = dir * 22; this.hitFx(z, false, cor); this.freeze = 0.04; break;
      case 'spike': if (z.st === 'air') z.vz = -420; else this.air(z, dir * 50, 380, false); this.hitFx(z, true, cor); this.freeze = 0.09; if (motion) this.shake = 0.18;
        this.fx.push({ kind: 'dust', x: z.x - 10, y: this.ground(), t: 0, fps: 22, face: -1 }, { kind: 'dust', x: z.x + 10, y: this.ground(), t: 0, fps: 22, face: 1 }); break;
      case 'knock': this.setZ(z, 'down', 'fall'); z.vx = dir * 160; this.hitFx(z, true, cor); this.freeze = 0.08; if (motion) this.shake = 0.18; break;
      case 'stun': this.setZ(z, 'stun', 'hurt'); z.stunT = 1.6; this.hitFx(z, false, cor); break;
      case 'grab': this.setZ(z, 'grab', this.zHas('grabbed') ? 'grabbed' : 'hurt'); break;
      case 'throw': this.air(z, dir * 620, 350, true); z.st = 'air'; this.freeze = 0.06; if (motion) this.shake = 0.14; break;
    }
  }

  private zArt() { return EXP().ERR; }
  private zHas(a: string) { return !!this.zArt().ANIMS[a]; }
  private setZ(z: Zom, st: Zom['st'], anim: string): void {
    z.st = st; z.t = 0;
    const a = this.zHas(anim) ? anim : 'hurt';
    z.anim = a; z.fi = 0; z.acc = 0;
  }
  private air(z: Zom, vx: number, vz: number, far: boolean): void {
    z.st = 'air'; z.vx = vx; z.vz = vz; z.z = Math.max(z.z, 2); z.far = far; z.bounced = false;
    z.anim = this.zHas('tumble') ? 'tumble' : 'hurt'; z.fi = 0; z.acc = 0;
  }

  private stepHero(dt: number): void {
    const h = this.hero, d = this.demo!;
    if (h.done) { this.stepIdle(dt); return; }
    const S = d.steps[h.si], A = this.A(h.anim);
    h.st += dt;
    // física do pulo
    if (h.air) {
      h.vz -= GRAV * 1.25 * dt; h.z += h.vz * dt;
      if (h.z <= 0) { h.z = 0; h.vz = 0; h.air = false; }
    }
    if (!A) { this.nextStep(); return; }
    const total = Array.from({ length: A.n }, (_, i) => A.dur(i) || 80).reduce((a, b) => a + b, 0) / 1000;
    if (S.dx) h.x += (S.dx / (S.loopFor ?? total)) * dt;
    else if (A.move && !S.air) h.x += ((A.move[h.fi] ?? 0) * RS * dt) * 0.85;
    if (A.z && !h.air && !S.air) {
      const f = Math.min(1, h.acc / (A.dur(h.fi) || 80)), z0 = A.z[h.fi] ?? 0, z1 = A.z[Math.min(h.fi + 1, A.n - 1)] ?? z0;
      h.z = Math.max(0, (z0 + (z1 - z0) * f) * RS * 0.9);
    }
    // segura o zumbi agarrado na mão (trilha hold)
    const z = this.zs[0];
    if (z && z.st === 'grab' && A.hold) {
      const p = A.hold[Math.min(h.fi, A.hold.length - 1)] as number[];
      z.x = h.x + p[0] * RS; z.z = p[1] * RS;
      if (A.release != null && h.fi >= A.release) this.react(z, 'throw', 1);
    }
    // fim do passo por física
    if (S.air === 'jump' && h.vz <= 60) { this.nextStep(); return; }
    if (S.air === 'down' && !h.air) { this.nextStep(); return; }
    h.acc += dt * 1000;
    let du = A.dur(h.fi) || 80;
    while (h.acc >= du) {
      h.acc -= du;
      if (h.fi + 1 >= A.n) {
        if (S.air || (S.loopFor != null && h.st < S.loopFor) || A.n === 1 && S.loopFor) { h.fi = 0; }
        else if (S.hold && h.st < total + S.hold) { h.acc = 0; break; }
        else if (d.special && h.si === 0 && this.t < SP_T[d.special][1]) { h.acc = 0; break; } // especial: segura a pose até o fim
        else { this.nextStep(); return; }
      } else h.fi++;
      this.onFrame();
      du = A.dur(h.fi) || 80;
    }
    if (S.loopFor != null && h.st >= S.loopFor && !S.air) this.nextStep();
  }

  private stepIdle(dt: number): void {
    const h = this.hero, an = this.has('guard') ? 'guard' : 'idle';
    if (h.air) { h.vz -= GRAV * 1.25 * dt; h.z = Math.max(0, h.z + h.vz * dt); if (h.z === 0) h.air = false; }
    else if (h.z > 0) h.z = Math.max(0, h.z - 300 * dt);
    if (h.anim !== an) { h.anim = an; h.fi = 0; h.acc = 0; }
    const A = this.A(an);
    if (!A) return;
    h.acc += dt * 1000;
    let du = A.dur(h.fi) || 120;
    while (h.acc >= du) { h.acc -= du; h.fi = (h.fi + 1) % A.n; du = A.dur(h.fi) || 120; }
  }

  /** volta pro lugar, sem colar no herói (que pode ter avançado) */
  private homeOf(z: Zom): number {
    const h = this.hero.x;
    return z.home >= h ? Math.max(z.home, h + 88) : Math.min(z.home, h - 88);
  }
  private stepZ(z: Zom, dt: number): void {
    const F = this.zArt(), G = this.ground();
    z.flash = Math.max(0, z.flash - dt);
    z.t += dt;
    if (z.st === 'air') {
      z.vz -= GRAV * dt; z.z += z.vz * dt; z.x += z.vx * dt;
      if (z.x > this.W - 18) { z.x = this.W - 18; z.vx = -Math.abs(z.vx) * 0.15; this.fx.push({ kind: 'impact', x: z.x + 6, y: G - z.z - 40, t: 0, fps: 22, face: -1 }); }
      if (z.x < 18) { z.x = 18; z.vx = Math.abs(z.vx) * 0.15; }
      if (this.zHas('airUp') && this.zHas('airDown') && !z.far) { const want = z.vz > 0 ? 'airUp' : 'airDown'; if (z.anim !== want) { z.anim = want; z.fi = 0; } }
      if (z.z <= 0) {
        z.z = 0;
        if (!z.bounced && (z.far || z.vz < -380)) {
          z.bounced = true; z.vz = Math.min(220, -z.vz * 0.36); z.vx *= 0.45; z.z = 1;
          this.fx.push({ kind: 'bounceDust', x: z.x, y: G, t: 0, fps: 20, face: 1 });
          if (!reduced()) this.shake = Math.max(this.shake, 0.08);
        } else { z.vx = 0; this.setZ(z, 'down', 'fall'); z.fi = Math.max(0, (F.ANIMS.fall?.n ?? 6) - 3); this.fx.push({ kind: 'dust', x: z.x, y: G, t: 0, fps: 22, face: 1 }); }
      }
    } else if (z.st === 'down') {
      z.x += z.vx * dt; z.vx *= Math.pow(0.02, dt);
      if (z.t > 0.95) this.setZ(z, 'getup', 'getup');
    } else if (z.st === 'stun') {
      if (z.t > 0.25 && z.anim === 'hurt') { z.anim = 'idle'; z.fi = 0; }
      if (z.t > z.stunT) { z.st = 'idle'; z.t = 0; }
    } else if (z.st === 'attack') {
      if (z.t < 0.5) z.x -= 40 * dt;
    } else if (z.st === 'walk') {
      const d = z.home - z.x;
      z.face = d > 0 ? 1 : -1;
      z.x += Math.sign(d) * Math.min(Math.abs(d), 120 * dt);
      if (Math.abs(d) < 1) { z.x = z.home; z.st = 'idle'; z.anim = 'idle'; z.face = z.home > this.hero.x ? -1 : 1; }
    } else if (z.st === 'idle' && this.hero.done && this.t - this.endT > 0.3 && Math.abs(z.x - this.homeOf(z)) > 2) {
      z.home = this.homeOf(z); z.st = 'walk'; z.anim = this.zHas('walk') ? 'walk' : 'idle'; z.fi = 0; }
    // quadros
    const A = F.ANIMS[z.anim];
    if (!A) return;
    const loop = z.anim === 'idle' || z.anim === 'walk' || z.anim === 'tumble' || z.anim === 'grabbed';
    z.acc += dt * 1000;
    let du = A.dur(z.fi) || 100;
    while (z.acc >= du) {
      z.acc -= du;
      if (z.fi + 1 >= A.n) {
        if (loop) z.fi = 0;
        else if (z.st === 'hurt') { z.st = 'idle'; z.anim = 'idle'; z.fi = 0; }
        else if (z.st === 'getup') { z.st = 'idle'; z.anim = 'idle'; z.fi = 0; }
        else if (z.st === 'attack') { z.st = 'walk'; z.anim = this.zHas('walk') ? 'walk' : 'idle'; z.fi = 0; }
        else { z.acc = 0; break; } // segura o último quadro (caído)
      } else z.fi++;
      du = F.ANIMS[z.anim]?.dur(z.fi) || 100;
    }
  }

  // ---------------------------------------------------------------- especiais (FX procedurais na mesma linguagem do jogo)
  private stepSpecial(dt: number): void {
    const d = this.demo!, sp = d.special;
    if (!sp) return;
    const [fireAt] = SP_T[sp], h = this.hero, z = this.zs[0], G = this.ground(), cor = GOLPES[sp].cor;
    const handX = h.x + 46, handY = G - h.z - 92;
    if (!this.spFired) {
      if (sp === 'mao_trovao' && this.t > 0.02) { const tx = z.x - 44; h.x += Math.sign(tx - h.x) * Math.min(Math.abs(tx - h.x), 420 * RS * dt); if (Math.random() < 0.8) this.spark(h.x - Math.random() * 30, G - 50 - Math.random() * 70, -60, (Math.random() - 0.5) * 60, 0.15, Math.random() < 0.5 ? '#7af0ff' : '#fff'); }
      if (sp === 'esfera_espiral' && this.t > fireAt - 0.16) { const tx = z.x - 60; h.x += Math.sign(tx - h.x) * Math.min(Math.abs(tx - h.x), 300 * RS * dt); }
      if (sp === 'tiro_laser' && Math.random() < 0.8) this.spark(handX + Math.random() * 10, handY + 10 + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 60, -40 - Math.random() * 60, 0.2, Math.random() < 0.5 ? '#ff4a5a' : '#ffd0d4');
      if (sp === 'esfera_espiral' && !this.effs.some((e) => e.x === -1)) this.effs.push(this.orbEff());
      if (this.t >= fireAt) { this.spFired = true; this.fire(sp, cor); }
    }
  }

  private spark(x: number, y: number, vx: number, vy: number, life: number, c: string, s = 2, g = 0): void {
    if (this.pts.length < 140) this.pts.push({ x, y, vx, vy, t: 0, life, c, s, g });
  }

  private fire(sp: GolpeId, cor: string): void {
    const h = this.hero, G = this.ground(), motion = !reduced();
    const both = (fn: (z: Zom, dir: 1 | -1) => void) => this.zs.forEach((z) => fn(z, z.x >= h.x ? 1 : -1));
    switch (sp) {
      case 'meia_lua':
        both((z, dir) => this.react(z, 'push', dir, cor));
        this.effs.push(this.spinEff());
        this.fx.push({ kind: 'dust', x: h.x - 24, y: G, t: 0, fps: 22, face: -1 }, { kind: 'dust', x: h.x + 24, y: G, t: 0, fps: 22, face: 1 });
        if (motion) this.shake = 0.12; break;
      case 'grito_frevo': {
        both((z) => this.react(z, 'stun', 1, cor));
        this.effs.push(this.ringEff(h.x + 20, G - 160, '#ff5fa8'));
        const C = ['#ff5fa8', '#ffd23f', '#3ad0ff', '#7dff6a', '#ff7a1e', '#ffffff'];
        for (let i = 0; i < 40; i++) this.spark(h.x + (Math.random() - 0.5) * 40, G - 150, (Math.random() - 0.5) * 520, -150 - Math.random() * 280, 1.1, C[i % C.length], 3, 700);
        break;
      }
      case 'benzedura':
        this.fx.push({ kind: 'heal', x: h.x, y: G, t: 0, fps: 16, face: 1, add: true });
        for (let i = 0; i < 22; i++) this.spark(h.x + (Math.random() - 0.5) * 90, G - 40 - Math.random() * 100, (Math.random() - 0.5) * 80, -90 - Math.random() * 110, 0.9, i % 2 ? '#7dff9a' : '#2f9a52', 3);
        this.shout('+VIDA', '#7dff9a'); break;
      case 'mao_trovao': {
        const z = this.zs[0];
        this.react(z, 'stun', 1, '#7af0ff');
        this.fx.push({ kind: 'impactBig', x: z.x, y: G - 70, t: 0, fps: 22, face: 1, opts: { cor: '#7af0ff' }, add: true });
        this.effs.push(this.boltEff(z.x, G - 70));
        this.freeze = 0.09; if (motion) this.shake = 0.22; break;
      }
      case 'tiro_laser': {
        const x0 = h.x + 50, y = G - 100;
        this.effs.push(this.beamEff(x0, y));
        this.zs.forEach((z) => { if (z.x > x0 - 10) { this.react(z, 'heavy', 1); this.fx.push({ kind: 'laserHit', x: z.x, y, t: 0, fps: 24, face: 1, opts: { cor: '#ff4a5a' }, add: true }); } });
        this.fx.push({ kind: 'muzzle', x: x0, y, t: 0, fps: 24, face: 1, add: true });
        if (motion) this.shake = 0.2; break;
      }
      case 'corte_lunar': this.effs.push(this.crescentEff(h.x + 44)); if (motion) this.shake = 0.12; break;
      case 'baque_virado':
        this.effs.push(this.shockEff(h.x));
        for (const d of [-1, 1] as const) { this.fx.push({ kind: 'dust', x: h.x + d * 34, y: G, t: 0, fps: 22, face: d }, { kind: 'rockBreak', x: h.x + d * 16, y: G - 8, t: 0, fps: 22, face: d }); }
        if (motion) this.shake = 0.3; this.freeze = 0.06; break;
      case 'esfera_espiral': {
        this.effs = this.effs.filter((e) => e.x !== -1);
        const z = this.zs[0], cx = z.x, cy = G - 70;
        this.react(z, 'knock', 1, '#b98cff');
        this.effs.push(this.ringEff(cx, cy, '#b98cff', 0.36, 95));
        for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2; this.spark(cx, cy, Math.cos(a) * (150 + Math.random() * 220), Math.sin(a) * 170 - 70, 0.5, ['#b98cff', '#e8dcff', '#6a3ad8'][i % 3], 3, 400); }
        this.freeze = 0.1; if (motion) this.shake = 0.3; break;
      }
    }
  }

  // efeitos desenhados direto no canvas, pixel a pixel
  private spinEff(): Eff {
    return { t: 0, d: 0.32, x: 0, draw: (g, e) => {
      const h = this.hero, G = this.ground(), RX = 100, RY = 30, k = Math.min(1, e.t / 0.24), span = k * Math.PI * 2, a0 = Math.PI * 0.5;
      const al = 1 - Math.max(0, e.t - 0.22) / 0.1;
      g.globalAlpha = Math.max(0, al);
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * span, tail = 1 - a / Math.max(0.01, span);
        const x = Math.round(h.x + Math.cos(a0 + a) * RX), y = Math.round(G - 72 + Math.sin(a0 + a) * RY);
        g.fillStyle = OUT; g.fillRect(x - 2, y - 2, 5, 5);
        g.fillStyle = tail < 0.25 ? '#ffffff' : tail < 0.6 ? '#fff2a8' : '#ffd23f'; g.fillRect(x - 1, y - 1, 3, 3);
      }
      g.globalAlpha = 1;
    } };
  }
  private ringEff(x: number, y: number, cor: string, d = 0.5, R = 150): Eff {
    return { t: 0, d, x: 0, draw: (g, e) => {
      const k = e.t / e.d, r = Math.round(10 + k * R), ry = Math.round(r * 0.55);
      g.globalAlpha = 1 - k;
      for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * ry); g.fillStyle = OUT; g.fillRect(px - 2, py - 2, 4, 4); g.fillStyle = cor; g.fillRect(px - 1, py - 1, 2, 2); }
      g.globalAlpha = 1;
    } };
  }
  private boltEff(x: number, y: number): Eff {
    const seeds = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + Math.random() * 0.6, L: 55 + Math.random() * 50, s: Math.floor(Math.random() * 1000) }));
    return { t: 0, d: 0.34, x: 0, draw: (g, e) => {
      const fl = Math.floor(e.t * 30);
      for (const b of seeds) {
        let px = x, py = y, r = 0, k = b.s + fl;
        while (r < b.L) {
          r += 12; k = (k * 9301 + 49297) % 233280;
          const j = (k / 233280 - 0.5) * 22, nx = x + Math.cos(b.a) * r - Math.sin(b.a) * j, ny = y + (Math.sin(b.a) * r + Math.cos(b.a) * j) * 0.7;
          this.line(g, px, py, nx, ny, OUT, 5); this.line(g, px, py, nx, ny, '#7af0ff', 3); this.line(g, px, py, nx, ny, '#ffffff', 1);
          px = nx; py = ny;
        }
      }
    } };
  }
  private beamEff(x0: number, y: number): Eff {
    return { t: 0, d: 0.34, x: 0, draw: (g, e) => {
      const k = e.t / e.d, x1 = this.W, w = Math.max(2, Math.round(16 * (1 - k)));
      g.fillStyle = OUT; g.fillRect(x0, y - w / 2 - 2, x1 - x0, w + 4);
      g.fillStyle = '#ff4a5a'; g.fillRect(x0, y - w / 2, x1 - x0, w);
      g.fillStyle = '#fff0f2'; g.fillRect(x0, y - Math.max(1, Math.round(w / 4)), x1 - x0, Math.max(2, Math.round(w / 2)));
    } };
  }
  private crescentEff(x0: number): Eff {
    const hit = new Set<Zom>();
    const e: Eff = { t: 0, d: 0.75, x: x0, draw: (g, ee) => {
      const G = this.ground(), R = 64, H = 150, x = Math.round(ee.x), top = G - 10 - H, fi = Math.floor(ee.t * 24) % 3;
      for (let yy = 0; yy < H; yy++) {
        const dy = (yy - H / 2) / (H / 2 / R);
        const outer = Math.sqrt(Math.max(0, R * R - dy * dy)), inner = Math.sqrt(Math.max(0, (R - 2) * (R - 2) - dy * dy)) - 22 - fi * 2;
        if (outer <= 0) continue;
        const xa = Math.round(x + Math.max(0, inner) - R * 0.6), xb = Math.round(x + outer - R * 0.6);
        if (xb <= xa) continue;
        g.fillStyle = OUT; g.fillRect(xa - 1, top + yy, xb - xa + 2, 1);
        g.fillStyle = '#c8323a'; g.fillRect(xa, top + yy, xb - xa, 1);
        g.fillStyle = '#ff5a6a'; g.fillRect(xa + Math.round((xb - xa) * 0.35), top + yy, Math.ceil((xb - xa) * 0.65), 1);
        g.fillStyle = '#fff2f4'; g.fillRect(xb - 3, top + yy, 2, 1);
      }
    }, upd: (dt, ee) => {
      ee.x += 330 * RS * dt;
      if (Math.random() < 0.7) this.spark(ee.x - 20, this.ground() - 30 - Math.random() * 90, -60, -30 - Math.random() * 60, 0.15, Math.random() < 0.5 ? '#ff5a6a' : '#ffd0d8');
      for (const z of this.zs) if (!hit.has(z) && Math.abs(z.x - ee.x) < 30) { hit.add(z); this.react(z, 'launch', 1, '#ff3b55'); }
    } };
    return e;
  }
  private shockEff(x: number): Eff {
    const hit = new Set<Zom>();
    return { t: 0, d: 0.5, x: 0, draw: (g, e) => {
      const k = e.t / e.d, r = Math.round(20 + k * 290 * 0.6), ry = Math.max(6, Math.round(r * 0.22)), G = this.ground();
      g.globalAlpha = 1 - k * 0.8;
      for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, px = Math.round(x + Math.cos(a) * r), py = Math.round(G + Math.sin(a) * ry); g.fillStyle = '#a85a20'; g.fillRect(px - 3, py - 2, 6, 4); g.fillStyle = '#ffc070'; g.fillRect(px - 2, py - 1, 4, 2); }
      g.globalAlpha = 1;
    }, upd: (_dt, e) => {
      const r = 20 + (e.t / e.d) * 290 * 0.6;
      for (const z of this.zs) if (!hit.has(z) && Math.abs(z.x - x) < r) { hit.add(z); this.react(z, 'knock', z.x >= x ? 1 : -1, '#ffa040'); }
    } };
  }
  private orbEff(): Eff {
    return { t: 0, d: 2, x: -1, draw: (g, e) => {
      const h = this.hero, G = this.ground(), r = Math.round(Math.min(22, 7 + e.t * 30)), cx = Math.round(h.x + 46), cy = Math.round(G - h.z - 96);
      for (let yy = -r - 2; yy <= r + 2; yy++) for (let xx = -r - 2; xx <= r + 2; xx++) {
        const d = Math.hypot(xx, yy);
        if (d > r + 1.5) continue;
        if (d > r) { g.fillStyle = OUT; g.fillRect(cx + xx, cy + yy, 1, 1); continue; }
        const a = Math.atan2(yy, xx), arm = Math.sin(a * 3 + d * 0.35 - e.t * 14);
        g.fillStyle = d < r * 0.35 ? '#ffffff' : arm > 0.55 ? '#e8dcff' : d > r - 2 ? '#3b2c63' : d > r * 0.75 ? '#7a4ae0' : '#b98cff';
        g.fillRect(cx + xx, cy + yy, 1, 1);
      }
      if (Math.random() < 0.5) this.spark(cx + (Math.random() - 0.5) * 50, cy + (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.3, '#e8dcff');
    } };
  }
  private line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, w: number): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    g.fillStyle = col;
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; g.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w); }
  }

  // ---------------------------------------------------------------- laço
  update(dt: number): void {
    if (!this.demo || !this.art) return;
    if (this.freeze > 0) { this.freeze -= dt; return; } // hitstop
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.stepSpecial(dt);
    this.stepHero(dt);
    for (const z of this.zs) this.stepZ(z, dt);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => Math.floor(f.t * f.fps) < (fxArt()?.N[f.kind] ?? 1));
    for (const p of this.pts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; }
    this.pts = this.pts.filter((p) => p.t < p.life);
    for (const e of this.effs) { e.t += dt; e.upd?.(dt, e); }
    this.effs = this.effs.filter((e) => e.t < e.d);
    // fim do ciclo: todo mundo parado → recomeça
    const d = this.demo, calm = this.zs.every((z) => (z.st === 'idle' && Math.abs(z.x - z.home) < 3) || z.st === 'stun');
    if (this.hero.done && this.t - this.endT > (d.tail ?? 0.6) && (calm || this.t - this.endT > 3.2)) this.reset();
  }

  private heroFrame(anim: string, fi: number): HTMLCanvasElement {
    const k = anim + '|' + fi;
    let c = this.hf.get(k);
    if (!c) { c = withHubK(SK, () => this.art!.frame(anim, fi)); this.hf.set(k, c); }
    return c;
  }
  private zFrame(anim: string, fi: number): HTMLCanvasElement {
    const k = anim + '|' + fi;
    let c = this.zf.get(k);
    if (!c) { const F = this.zArt(); c = withExpK(SK, () => F.frame('comum', anim, fi, 5)); this.zf.set(k, c!); }
    return c!;
  }
  private fxFrame(kind: string, fi: number, opts?: any) {
    const k = kind + '|' + fi + '|' + (opts?.cor ?? '');
    let c = this.ff.get(k);
    if (!c) {
      const FX = fxArt();
      c = withExpK(SK, () => { const cv = FX.frame(kind, fi, opts), a = FX.ANCHOR(kind, opts); return { cv, ax: a.ax, ay: a.ay }; });
      this.ff.set(k, c!);
    }
    return c!;
  }

  private shadow(x: number, z: number, w: number): void {
    const g = this.g, G = this.ground(), k = Math.max(0.35, 1 - z / 220), rw = Math.round(w * k), rh = Math.max(2, Math.round(5 * k));
    g.fillStyle = 'rgba(8,2,14,.55)';
    for (let y = -rh; y <= rh; y++) { const ww = Math.round(rw * Math.sqrt(1 - (y * y) / (rh * rh + 0.01))); g.fillRect(Math.round(x - ww), G + y, ww * 2, 1); }
  }

  private drawFloor(): void {
    const g = this.g, G = this.ground(), W = this.W, H = this.H;
    g.fillStyle = '#1a0f2c'; g.fillRect(0, G - 26, W, H - G + 26);
    g.fillStyle = '#2a1846'; g.fillRect(0, G - 27, W, 2);
    g.fillStyle = '#231438';
    for (let x = -40; x < W + 40; x += 48) { for (let y = 0; y < H - G + 26; y++) g.fillRect(Math.round(x + y * 0.9 - (G - 26) * 0), G - 26 + y, 1, 1); }
    g.fillStyle = 'rgba(255,46,77,.18)'; g.fillRect(0, G + 12, W, 1);
  }

  draw(): void {
    if (!this.visible) return;
    const g = this.g, W = this.W, H = this.H, G = this.ground();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!this.demo || !this.art) return;
    const sh = this.shake > 0 ? Math.round((Math.random() - 0.5) * 4 * Math.min(1, this.shake * 8)) : 0;
    g.setTransform(1, 0, 0, 1, sh, 0);
    this.drawFloor();
    const h = this.hero, F = this.zArt();
    this.shadow(h.x, h.z, 26);
    for (const z of this.zs) this.shadow(z.x, z.z, 24);
    // efeitos de chão primeiro
    for (const e of this.effs) if (this.demo.special === 'baque_virado' || this.demo.special === 'meia_lua') e.draw(g, e);
    // zumbis
    for (const z of this.zs) {
      const cv = this.zFrame(z.anim, z.fi), a = anchor(F, cv);
      g.save();
      g.translate(Math.round(z.x), Math.round(G - z.z));
      if (z.face < 0) g.scale(-1, 1);
      if (z.flash > 0) g.filter = 'brightness(2.4) saturate(.4)';
      g.drawImage(cv, -Math.round(a.ax), -Math.round(a.gy));
      g.restore();
      if (z.st === 'stun') this.drawStars(z.x, G - z.z - 128, z.t);
    }
    // herói
    {
      const cv = this.heroFrame(h.anim, h.fi), a = anchor(this.art.F, cv);
      g.save();
      if (h.blink && Math.floor(this.t * 20) % 2) g.globalAlpha = 0.45;
      g.translate(Math.round(h.x), Math.round(G - h.z));
      g.drawImage(cv, -Math.round(a.ax), -Math.round(a.gy));
      g.restore();
      // carregando: brilho em volta
      if (h.anim === 'chargeHold' || (this.demo.steps[h.si]?.a[0] === 'chargeHold' && !h.done)) {
        if (Math.random() < 0.8) this.spark(h.x + (Math.random() - 0.5) * 56, G - 50 - Math.random() * 100, (Math.random() - 0.5) * 70, -80 - Math.random() * 90, 0.25, Math.random() < 0.5 ? '#ffd23f' : '#fff4c0', 2);
      }
    }
    for (const e of this.effs) if (!(this.demo.special === 'baque_virado' || this.demo.special === 'meia_lua')) e.draw(g, e);
    // FX de impacto (arte da expedição)
    const FX = fxArt();
    if (FX) for (const f of this.fx) {
      const fi = Math.floor(f.t * f.fps), n = FX.N[f.kind] || 1;
      if (fi >= n) continue;
      const { cv, ax, ay } = this.fxFrame(f.kind, fi, f.opts);
      g.save(); if (f.add) g.globalCompositeOperation = 'lighter';
      g.translate(Math.round(f.x), Math.round(f.y)); if (f.face < 0) g.scale(-1, 1);
      g.drawImage(cv, -ax, -ay); g.restore();
    }
    for (const p of this.pts) { const s = p.s; g.globalAlpha = Math.min(1, 2 * (1 - p.t / p.life)); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
    g.globalAlpha = 1;
  }

  private drawStars(x: number, y: number, t: number): void {
    const g = this.g;
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3, px = Math.round(x + Math.cos(a) * 18), py = Math.round(y + Math.sin(a) * 5);
      g.fillStyle = OUT; g.fillRect(px - 3, py - 1, 7, 3); g.fillRect(px - 1, py - 3, 3, 7);
      g.fillStyle = '#ffd23f'; g.fillRect(px - 2, py, 5, 1); g.fillRect(px, py - 2, 1, 5);
    }
  }
}

/** Miniatura do golpe básico: quadro de impacto do líder, recortado e ampliado em passo inteiro. */
const thumbCache = new Map<string, string>();
const THUMB: Record<MoveId, [string[], number]> = {
  combo: [['atkH', 'combo'], 3], carga: [['chargeRel', 'atkV', 'combo'], 2], lancador: [['launcher', 'combo'], 2], aereo: [['airAtk', 'jumpKick', 'combo'], 2],
  mergulho: [['dive', 'jumpKick', 'combo'], 5], investida: [['dash', 'combo'], 4], agarrao: [['grab', 'combo'], 3], esquiva: [['backstep', 'roll', 'idle'], 2],
};
export function moveThumb(art: ActorArt, key: string, id: MoveId, size = 56): string {
  const k = key + '|' + id + '@' + size;
  const hit = thumbCache.get(k);
  if (hit) return hit;
  const [names, fi0] = THUMB[id], an = names.find((n) => art.has(n)) ?? 'idle';
  const src = withHubK(SK, () => art.frame(an, fi0)), w = src.width, h = src.height;
  let u = '';
  try {
    const d = src.getContext('2d')!.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    if (x1 >= 0) {
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, fit = Math.min((size * 0.94) / bh, (size * 0.94) / bw), s = fit >= 1 ? Math.floor(fit) : fit;
      const dw = Math.round(bw * s), dh = Math.round(bh * s);
      g.drawImage(src, x0, y0, bw, bh, Math.round((size - dw) / 2), Math.round(size - dh - size * 0.03), dw, dh);
    }
    u = c.toDataURL();
  } catch { u = ''; }
  if (thumbCache.size > 64) thumbCache.clear();
  thumbCache.set(k, u);
  return u;
}
