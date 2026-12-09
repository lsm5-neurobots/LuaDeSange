// Perigos ambientais genéricos (Perigo no contrato). Regras comuns:
//  · todo perigo que fere tem AVISO antes (faixa/círculo/seta/"!" pulsando) — telegraph legível;
//  · fere squad E zumbis (o jogador atrai zumbis pro fogo, explode o carro no meio deles...);
//  · arte por mapa: arteProp(`${mapa}_${perigo}`) na FX com opts { estado, t }; sem arte, desenho procedural simples.
// Cada perigo: start (monta objetos), tick (relógio e efeitos), draw (camadas 'chao' e 'topo'), end (limpa props).
import type { Perigo } from '../../data/maps/encontros';
import { killZ, launch } from '../combat';
import { stunF, meleeBase } from '../fighter';
import { lootMapa } from '../../data/balance';
import { dropItem } from '../pickups';
import { clampY, rnd, YMAX, YMIN, type Fighter, type World, type Zombie } from '../world';
import { applyStatus, hasSt } from '../status';
import {
  alvosF, alvosZ, arteProp, avisoCirculo, avisoFaixa, caixa, dica, encOf, exclama, explosao, feriF, feriZ, golpeando, golpesNoProp,
  lentoF, lentoZ, novoProp, randX, randY, setaBorda, tirarProp, type PerigoRun, type Prop, type RunArena,
} from './estado';
import { damageZ, knock } from '../combat';

interface PerigoDef {
  start?(w: World, P: PerigoRun, R: RunArena): void;
  tick?(w: World, P: PerigoRun, dt: number): void;
  draw?(c: CanvasRenderingContext2D, w: World, P: PerigoRun, cam: number, camada: 'chao' | 'topo'): void;
  end?(w: World, P: PerigoRun): void;
  /** texto curto pro objetivo do HUD */
  nome: string;
}

/** Zumbi num pulo controlado por gimmick (gimmicks/_mapgim startHop: z.air.gimHop) — o gimmick posiciona, o perigo não mexe. */
const gimHop = (z: Zombie): boolean => !!z.air?.gimHop;
const iv = (P: PerigoRun, d: number) => P.cfg.intervalo ?? d;
const dn = (P: PerigoRun, d: number) => P.cfg.dano ?? d;
const fi = (w: World, fps = 10) => Math.floor(w.clock * fps);

// ---------------- faixa que dispara (fogo, poste) ----------------
interface Faixa { x0: number; x1: number; y: number; h: number; aviso: number; ativo: number; t: number; feitos?: Set<any> }

/** Faixa mirada perto de um lutador (o perigo persegue o squad, mas avisa). */
function faixaPerto(w: World, larg: number, h: number): Faixa {
  const F = alvosF(w), f = F.length ? F[Math.floor(rnd() * F.length)] : null;
  const cx = f ? f.x + (rnd() - 0.5) * 60 : w.cam + w.W / 2, y = f ? clampY(f.y + (rnd() - 0.5) * 16) : randY();
  const x0 = Math.max(w.cam + 4, Math.min(w.cam + w.W - 4 - larg, cx - larg / 2));
  return { x0, x1: x0 + larg, y, h, aviso: 0, ativo: 0, t: 0 };
}
const naFaixa = (L: Faixa, x: number, y: number) => x >= L.x0 && x <= L.x1 && Math.abs(y - L.y) < L.h / 2 + 2;

// ---------------- definições ----------------
const DEF: Record<Perigo, PerigoDef> = {
  fogo: {
    nome: 'fogo',
    start(_w, P) { P.st.L = [] as Faixa[]; P.cd = 2.5; },
    tick(w, P, dt) {
      const L = P.st.L as Faixa[];
      if ((P.cd -= dt) <= 0) { P.cd = iv(P, 6); const f = faixaPerto(w, 110 + rnd() * 60, 14); f.aviso = 1.3; f.ativo = 3.5; L.push(f); }
      for (const f of L) {
        if (f.aviso > 0) { f.aviso -= dt; if (f.aviso <= 0) w.fx('tag', 'FOGO!', (f.x0 + f.x1) / 2, f.y - 30); continue; }
        f.ativo -= dt; f.t += dt;
        if (f.t >= 0.5) {
          f.t -= 0.5;
          for (const F of alvosF(w)) if (naFaixa(f, F.x, F.y)) feriF(w, F, dn(P, 0.05));
          for (const z of alvosZ(w)) if (naFaixa(f, z.x, z.y)) { if (!hasSt(z, 'burn')) applyStatus(w, z, 'burn', 2.5, null, 0.04); feriZ(w, z, 0.06); }
        }
      }
      P.st.L = L.filter((f) => f.ativo > 0);
    },
    draw(c, w, P, cam, camada) {
      if (camada !== 'chao') return;
      for (const f of P.st.L as Faixa[]) {
        if (f.aviso > 0) { avisoFaixa(c, w, f.x0, f.x1, f.y, f.h, cam, '255,120,30'); continue; }
        for (let x = f.x0; x < f.x1; x += 9) {
          const k = Math.floor(x / 9);
          if (arteProp(c, w, 'fogo', fi(w, 12) + k, x - cam, f.y + 4, 1, { estado: 'ativo' })) continue;
          const h = 7 + ((fi(w, 12) + k * 3) % 4) * 2;
          c.fillStyle = '#170b1c'; c.fillRect(Math.round(x - cam) - 4, Math.round(f.y - h) - 1, 9, h + 3);
          c.fillStyle = '#ff5a1e'; c.fillRect(Math.round(x - cam) - 3, Math.round(f.y - h), 7, h + 1);
          c.fillStyle = '#ffd23f'; c.fillRect(Math.round(x - cam) - 1, Math.round(f.y - h * 0.6), 3, Math.round(h * 0.6));
        }
      }
    },
  },

  mare: {
    nome: 'maré',
    start(_w, P) { P.st.fase = 'calmo'; P.st.t = iv(P, 12) - 6; P.st.nivel = 0; },
    tick(w, P, dt) {
      const S = P.st, H = 26;
      S.t -= dt;
      if (S.t <= 0) {
        if (S.fase === 'calmo') { S.fase = 'aviso'; S.t = 1.6; w.fx('tag', 'A MARÉ ESTÁ SUBINDO!', w.cam + w.W / 2, YMAX - 50); }
        else if (S.fase === 'aviso') { S.fase = 'sobe'; S.t = 1.5; }
        else if (S.fase === 'sobe') { S.fase = 'cheia'; S.t = 3.5; }
        else if (S.fase === 'cheia') { S.fase = 'desce'; S.t = 1.5; }
        else { S.fase = 'calmo'; S.t = Math.max(3, iv(P, 12) - 8); }
      }
      S.nivel = S.fase === 'sobe' ? H * (1 - S.t / 1.5) : S.fase === 'cheia' ? H : S.fase === 'desce' ? H * (S.t / 1.5) : 0;
      if (S.nivel <= 1) return;
      const linha = YMAX - S.nivel;
      for (const f of alvosF(w)) if (f.y > linha) { lentoF(f, 0.5); f.y = Math.max(linha, f.y - 40 * dt); }
      for (const z of alvosZ(w)) if (z.y > linha) { lentoZ(z, 0.5); if (!z.boss) z.y = Math.max(linha, z.y - 30 * dt); }
    },
    draw(c, w, P, cam, camada) {
      if (camada !== 'chao') return;
      const S = P.st;
      if (S.fase === 'aviso') { avisoFaixa(c, w, cam, cam + w.W, YMAX - 13, 26, cam, '60,140,255'); return; }
      if (S.nivel <= 1) return;
      const y = Math.round(YMAX - S.nivel);
      if (arteProp(c, w, 'mare', fi(w, 8), 0, y, 1, { estado: S.fase, nivel: S.nivel, w: w.W })) return;
      c.fillStyle = 'rgba(40,110,200,.45)'; c.fillRect(0, y, w.W, w.H - y);
      c.fillStyle = 'rgba(190,230,255,.8)';
      for (let x = -((w.clock * 20) % 12); x < w.W; x += 12) c.fillRect(Math.round(x), y + (Math.floor(x / 12) % 2), 7, 1);
    },
  },

  carroBomba: {
    nome: 'carro em chamas',
    start(w, P) {
      const n = P.cfg.n ?? 1;
      P.st.ps = [] as Prop[];
      for (let i = 0; i < n; i++) {
        const p = novoProp(w, 'carroBomba', 'carroBomba', w.cam + w.W * (n === 1 ? 0.62 : 0.3 + (0.45 * i) / Math.max(1, n - 1)), 156 + (i % 2) * 30, 26, 5, (c, cam, pp) => {
          const x = pp.x - cam, est = pp.st.boom ? 'destrocos' : pp.st.armado ? 'aviso' : 'ativo';
          if (!arteProp(c, w, 'carroBomba', fi(w), x, pp.y, 1, { estado: est })) {
            caixa(c, x - 24, pp.y - 20, 48, 16, pp.st.boom ? '#3a3040' : '#8a2a2a', pp.st.boom ? undefined : '#c84a3a');
            caixa(c, x - 14, pp.y - 30, 28, 10, pp.st.boom ? '#2a2030' : '#5a1a2a');
            c.fillStyle = '#170b1c'; c.fillRect(Math.round(x - 18), Math.round(pp.y - 5), 8, 5); c.fillRect(Math.round(x + 10), Math.round(pp.y - 5), 8, 5);
            const dmg = 1 - Math.max(0, pp.hp) / pp.maxhp; // estrago: fumaça → chama crescendo; inteiro não pega fogo
            if (!pp.st.boom && dmg > 0) { c.fillStyle = 'rgba(20,10,24,.5)'; for (let k = 0; k < Math.ceil(dmg * 4); k++) c.fillRect(Math.round(x - 20 + k * 11), Math.round(pp.y - 17 + (k % 2) * 4), 6, 3); }
            if (!pp.st.boom && dmg >= 0.4) for (let k = 0; k < 3; k++) { const h = Math.round((2 + ((fi(w, 12) + k) % 3) * 3) * Math.min(1.6, dmg * 1.6)); c.fillStyle = k % 2 ? '#ffd23f' : '#ff5a1e'; c.fillRect(Math.round(x - 10 + k * 8), Math.round(pp.y - 30 - h), 4, h); }
          }
          if (pp.flash > 0) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(Math.round(x - 24), Math.round(pp.y - 30), 48, 26); }
          if (pp.st.armado && !pp.st.boom) exclama(c, w, pp.x, pp.y - 46, cam, '#ff5a1e');
        });
        p.onBreak = (_w, pp) => { pp.st.armado = true; pp.st.aviso = 1.1; pp.dead = false; pp.hp = 0; };
        P.st.ps.push(p);
      }
    },
    tick(w, P, dt) {
      for (const p of P.st.ps as Prop[]) {
        if (p.flash > 0) p.flash -= dt;
        if (p.st.boom) continue;
        if (!p.st.armado) {
          golpesNoProp(w, p, dt);
          for (const z of w.zs) if (z.air?.thrown && Math.abs(z.x - p.x) < 24 && Math.abs(z.y - p.y) < 14) { p.st.armado = true; p.st.aviso = 0.6; }
          continue;
        }
        p.st.aviso -= dt;
        if (p.st.aviso <= 0) { p.st.boom = true; explosao(w, p.x, p.y, 62, dn(P, 0.22), 0.65); }
      }
    },
    draw(c, w, P, cam, camada) { if (camada === 'chao') for (const p of P.st.ps as Prop[]) if (p.st.armado && !p.st.boom) avisoCirculo(c, w, p.x, p.y, 62, cam, '255,90,30'); },
    end(_w, P) { for (const p of P.st.ps as Prop[]) { if (p.st.armado) p.st.boom = true; p.soZumbi = true; } }, // fica no cenário (inerte)
  },

  poste: {
    nome: 'postes caindo',
    start(_w, P) { P.st.L = [] as Faixa[]; P.cd = 3; },
    tick(w, P, dt) {
      const L = P.st.L as Faixa[];
      if ((P.cd -= dt) <= 0) { P.cd = iv(P, 7); const f = faixaPerto(w, 130, 14); f.aviso = 1.4; f.ativo = 2.2; f.t = 0; L.push(f); }
      for (const f of L) {
        if (f.aviso > 0) { f.aviso -= dt; if (f.aviso <= 0) { // impacto
          w.shake = Math.max(w.shake, 0.3); w.fx('burst', 'CRASH!', (f.x0 + f.x1) / 2, f.y - 30);
          for (const F of alvosF(w)) if (naFaixa(f, F.x, F.y)) feriF(w, F, dn(P, 0.16), { heavy: true });
          for (const z of alvosZ(w)) if (naFaixa(f, z.x, z.y)) feriZ(w, z, 0.55, z.x < (f.x0 + f.x1) / 2 ? -1 : 1);
        } continue; }
        f.ativo -= dt;
      }
      P.st.L = L.filter((f) => f.aviso > 0 || f.ativo > 0);
    },
    draw(c, w, P, cam, camada) {
      for (const f of P.st.L as Faixa[]) {
        if (camada === 'chao' && f.aviso > 0) { avisoFaixa(c, w, f.x0, f.x1, f.y, f.h, cam); continue; }
        if (camada !== 'topo') continue;
        if (f.aviso > 0) { // poste tombando: ângulo cresce no fim do aviso
          const k = Math.max(0, 1 - f.aviso / 0.45);
          if (k <= 0) continue;
          const ang = (Math.PI / 2) * k, bx = f.x0 - cam, len = f.x1 - f.x0;
          c.save(); c.translate(bx, f.y); c.rotate(-Math.PI / 2 + ang);
          if (!arteProp(c, w, 'poste', 0, 0, 0, 1, { estado: 'caindo' })) { caixa(c, 0, -2, len, 4, '#5e5e78'); caixa(c, len - 8, -5, 10, 10, '#ffd23f'); }
          c.restore();
        } else if (!arteProp(c, w, 'poste', 1, f.x0 - cam, f.y, 1, { estado: 'caido' })) { caixa(c, f.x0 - cam, f.y - 3, f.x1 - f.x0, 4, '#4a4a60'); }
      }
    },
  },

  barril: {
    nome: 'barris',
    start(w, P) {
      const n = P.cfg.n ?? 3;
      P.st.ps = [] as Prop[];
      for (let i = 0; i < n; i++) {
        const p = novoProp(w, 'barril', 'barril', w.cam + w.W * (0.18 + (0.66 * (i + 0.5)) / n), 152 + ((i * 23) % 46), 8, 2, (c, cam, pp) => {
          const x = pp.x - cam;
          if (pp.dead) { if (!arteProp(c, w, 'barril', 1, x, pp.y, 1, { estado: 'quebrado' })) caixa(c, x - 8, pp.y - 4, 16, 4, '#5a3a20'); return; }
          if (!arteProp(c, w, 'barril', 0, x, pp.y, 1, { estado: 'inteiro' })) { caixa(c, x - 7, pp.y - 18, 14, 18, '#8a5a30', '#b07a40'); c.fillStyle = '#3a2a20'; c.fillRect(Math.round(x - 7), Math.round(pp.y - 12), 14, 1); c.fillRect(Math.round(x - 7), Math.round(pp.y - 5), 14, 1); }
          if (pp.flash > 0) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(Math.round(x - 7), Math.round(pp.y - 18), 14, 18); }
        });
        p.onBreak = (ww, pp) => quebrarComItem(ww, pp);
        P.st.ps.push(p);
      }
    },
    tick(w, P, dt) { for (const p of P.st.ps as Prop[]) { if (p.flash > 0) p.flash -= dt; golpesNoProp(w, p, dt); } },
    end(_w, P) { for (const p of P.st.ps as Prop[]) p.soZumbi = true; }, // fica no cenário (inerte)
  },

  armaCenario: {
    nome: 'arma do cenário',
    start(w, P) {
      const n = P.cfg.n ?? 1;
      P.st.ps = [] as Prop[];
      for (let i = 0; i < n; i++) P.st.ps.push(armaNoChao(w, w.cam + w.W * (0.45 + 0.25 * i), 176 + (i % 2) * 14, P.cfg.dano));
      dica(w, 'Pegue o objeto (J) e use como arma!', 3);
    },
    tick(w, P, dt) { for (const p of P.st.ps as Prop[]) p.t += dt; },
    end(w, P) { for (const p of P.st.ps as Prop[]) tirarProp(w, p); },
  },

  rolante: {
    nome: 'ladeira',
    start(_w, P) { P.st.L = []; P.cd = 2.5; },
    tick(w, P, dt) {
      const L = P.st.L as any[];
      if ((P.cd -= dt) <= 0) { P.cd = iv(P, 5); const dir = rnd() < 0.5 ? 1 : -1, F = alvosF(w); const y = F.length ? clampY(F[Math.floor(rnd() * F.length)].y) : randY(); L.push({ dir, y, x: dir > 0 ? w.cam - 16 : w.cam + w.W + 16, aviso: 1.1, feitos: new Set() }); }
      for (const o of L) {
        if (o.aviso > 0) { o.aviso -= dt; continue; }
        o.x += o.dir * 210 * dt;
        for (const F of alvosF(w)) if (!o.feitos.has(F) && Math.abs(F.x - o.x) < 12 && Math.abs(F.y - o.y) < 10) { o.feitos.add(F); feriF(w, F, dn(P, 0.1), { push: o.dir * 22 }); }
        for (const z of alvosZ(w)) if (!o.feitos.has(z) && Math.abs(z.x - o.x) < 12 && Math.abs(z.y - o.y) < 10) { o.feitos.add(z); feriZ(w, z, 0.35); if (!z.dead && !z.boss) launch(z, o.dir, 140); }
      }
      P.st.L = L.filter((o) => o.x > w.cam - 40 && o.x < w.cam + w.W + 40);
    },
    draw(c, w, P, cam, camada) {
      for (const o of P.st.L as any[]) {
        if (o.aviso > 0) { if (camada === 'chao') { avisoFaixa(c, w, w.cam, w.cam + w.W, o.y, 14, cam, '255,170,40'); setaBorda(c, w, o.y - 10, o.dir); } continue; }
        if (camada !== 'topo') continue;
        const x = o.x - cam, a = (o.x / 7) * o.dir;
        if (arteProp(c, w, 'rolante', Math.floor(o.x / 6), x, o.y, o.dir, { estado: 'rolando' })) continue;
        c.fillStyle = '#170b1c'; c.beginPath(); c.arc(Math.round(x), Math.round(o.y - 9), 10, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#8a5a30'; c.beginPath(); c.arc(Math.round(x), Math.round(o.y - 9), 9, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#3a2a20'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + Math.cos(a) * 8, o.y - 9 + Math.sin(a) * 8); c.lineTo(x - Math.cos(a) * 8, o.y - 9 - Math.sin(a) * 8); c.stroke();
      }
    },
  },

  veiculo: {
    nome: 'veículo',
    start(_w, P) { P.st.L = []; P.cd = 4; },
    tick(w, P, dt) {
      const L = P.st.L as any[];
      if ((P.cd -= dt) <= 0) {
        P.cd = iv(P, 9); const dir = rnd() < 0.5 ? 1 : -1, F = alvosF(w);
        const y = F.length ? clampY(F[Math.floor(rnd() * F.length)].y) : randY(12);
        L.push({ dir, y: Math.max(YMIN + 11, Math.min(YMAX - 11, y)), x: dir > 0 ? w.cam - 60 : w.cam + w.W + 60, aviso: 1.7, feitos: new Set() });
        w.fx('tag', 'SAIA DA FAIXA!', w.cam + w.W / 2, y - 50);
      }
      for (const o of L) {
        if (o.aviso > 0) { o.aviso -= dt; continue; }
        o.x += o.dir * 380 * dt;
        for (const F of alvosF(w)) if (!o.feitos.has(F) && Math.abs(F.x - o.x) < 34 && Math.abs(F.y - o.y) < 13) { o.feitos.add(F); feriF(w, F, dn(P, 0.2), { heavy: true, push: o.dir * 30 }); }
        for (const z of alvosZ(w)) if (!o.feitos.has(z) && Math.abs(z.x - o.x) < 34 && Math.abs(z.y - o.y) < 13) { o.feitos.add(z); feriZ(w, z, 0.75); if (!z.dead && !z.boss) launch(z, o.dir, 210); }
      }
      P.st.L = L.filter((o) => o.aviso > 0 || (o.x > w.cam - 90 && o.x < w.cam + w.W + 90));
    },
    draw(c, w, P, cam, camada) {
      for (const o of P.st.L as any[]) {
        if (o.aviso > 0) { if (camada === 'chao') { avisoFaixa(c, w, w.cam, w.cam + w.W, o.y, 24, cam); setaBorda(c, w, o.y - 14, o.dir); } continue; }
        if (camada !== 'topo') continue;
        const x = o.x - cam;
        if (arteProp(c, w, 'veiculo', fi(w, 14), x, o.y, o.dir, { estado: 'passando' })) continue;
        caixa(c, x - 34, o.y - 34, 68, 28, '#c8a030', '#ffe070');
        caixa(c, x - 26, o.y - 46, 40, 12, '#a8802a');
        c.fillStyle = '#9ad8ff'; c.fillRect(Math.round(x - 22), Math.round(o.y - 44), 14, 8); c.fillRect(Math.round(x - 4), Math.round(o.y - 44), 14, 8);
        c.fillStyle = '#170b1c'; c.fillRect(Math.round(x - 26), Math.round(o.y - 7), 12, 7); c.fillRect(Math.round(x + 14), Math.round(o.y - 7), 12, 7);
        c.fillStyle = '#fff4a0'; c.fillRect(Math.round(x + o.dir * 32) - 2, Math.round(o.y - 26), 4, 4);
      }
    },
  },

  plataformaMovel: {
    nome: 'veículo em movimento',
    start(_w, P) { P.st.y0 = YMIN + 9; P.st.y1 = YMAX - 7; P.cd = 4; P.st.dir = 1; P.st.aviso = 0; P.st.empurra = 0; },
    tick(w, P, dt) {
      const S = P.st;
      if (S.aviso > 0) { S.aviso -= dt; if (S.aviso <= 0) { S.empurra = 0.7; w.shake = Math.max(w.shake, 0.25); } }
      else if (S.empurra > 0) {
        S.empurra -= dt;
        for (const f of alvosF(w)) f.y += S.dir * 70 * dt;
        for (const z of alvosZ(w)) if (!z.boss && !gimHop(z)) z.y += S.dir * 80 * dt;
        if (S.empurra <= 0) S.dir = -S.dir;
      } else if ((P.cd -= dt) <= 0) { P.cd = iv(P, 6); S.aviso = 1.3; w.fx('tag', S.dir > 0 ? 'SEGURA! (pra frente)' : 'SEGURA! (pra trás)', w.cam + w.W / 2, 120); }
      // borda: quem é empurrado pra fora da faixa (solavanco, golpe forte) cai; andando, a borda segura
      const solav = S.empurra > 0;
      for (const f of alvosF(w)) if (f.y < S.y0 - 1 || f.y > S.y1 + 1) {
        if (solav || f.state === 'hurt' || f.state === 'kd') { f.y = (S.y0 + S.y1) / 2; feriF(w, f, dn(P, 0.12)); stunF(w, f, 0.5, 'CAIU!'); }
        else f.y = Math.max(S.y0, Math.min(S.y1, f.y));
      }
      for (const z of alvosZ(w)) {
        if (z.boss || z.state === 'air' || gimHop(z) || (z.y >= S.y0 - 1 && z.y <= S.y1 + 1)) continue;
        const naTela = z.x > w.cam + 10 && z.x < w.cam + w.W - 10;
        if (naTela && (solav || z.state === 'down' || z.state === 'hurt')) { w.fx('tag', 'CAIU!', z.x, z.y - 40); encOf(w).met.perigoAbates++; killZ(w, z, null); }
        else z.y = Math.max(S.y0, Math.min(S.y1, z.y));
      }
    },
    draw(c, w, P, cam, camada) {
      if (camada !== 'chao') return;
      const S = P.st;
      if (!arteProp(c, w, 'plataformaMovel', fi(w, 12), 0, S.y0, 1, { estado: S.aviso > 0 ? 'aviso' : 'ativo', y0: S.y0, y1: S.y1, w: w.W })) {
        // borda listrada nas duas beiradas + linhas de velocidade passando
        for (const y of [S.y0, S.y1]) for (let x = -((w.clock * 120) % 16); x < w.W; x += 16) { c.fillStyle = '#ffd23f'; c.fillRect(Math.round(x), Math.round(y) - 1, 8, 2); c.fillStyle = '#170b1c'; c.fillRect(Math.round(x) + 8, Math.round(y) - 1, 8, 2); }
        c.fillStyle = 'rgba(255,255,255,.25)';
        for (let k = 0; k < 6; k++) { const x = w.W - ((w.clock * 260 + k * 71) % (w.W + 40)); c.fillRect(Math.round(x), Math.round(S.y0 + 6 + k * 7), 22, 1); }
      }
      if (S.aviso > 0) avisoFaixa(c, w, cam, cam + w.W, S.dir > 0 ? S.y1 - 5 : S.y0 + 5, 10, cam);
    },
  },

  lama: {
    nome: 'lama',
    start(w, P) {
      const n = P.cfg.n ?? 2;
      P.st.Z = Array.from({ length: n }, (_, i) => ({ x: w.cam + w.W * (0.25 + (0.55 * (i + 0.5)) / n) + (rnd() - 0.5) * 30, y: 160 + ((i * 29) % 36), rx: 40 + rnd() * 16, ry: 9 }));
    },
    tick(w, P) {
      const dentro = (o: any, x: number, y: number) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 < 1;
      for (const o of P.st.Z) {
        for (const f of alvosF(w)) if (dentro(o, f.x, f.y)) lentoF(f, 0.5);
        for (const z of alvosZ(w)) if (dentro(o, z.x, z.y)) lentoZ(z, 0.5);
      }
    },
    draw(c, w, P, cam, camada) {
      if (camada !== 'chao') return;
      for (const o of P.st.Z) {
        const x = Math.round(o.x - cam);
        if (arteProp(c, w, 'lama', fi(w, 6), x, o.y, 1, { estado: 'ativo', rx: o.rx })) continue;
        c.fillStyle = '#170b1c'; c.beginPath(); c.ellipse(x, o.y, o.rx + 1, o.ry + 1, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#5a3e22'; c.beginPath(); c.ellipse(x, o.y, o.rx, o.ry, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#7a5a32';
        for (let k = 0; k < 4; k++) { const ph = (w.clock * 1.3 + k * 0.7) % 1; c.fillRect(Math.round(x - o.rx * 0.6 + k * o.rx * 0.4), Math.round(o.y - 2 - ph * 2), 2, 2); }
      }
    },
  },

  enchente: {
    nome: 'enchente',
    start(_w, P) { P.st.L = []; P.cd = 4; },
    tick(w, P, dt) {
      const L = P.st.L as any[];
      if ((P.cd -= dt) <= 0) { P.cd = iv(P, 8); const dir = rnd() < 0.5 ? 1 : -1; L.push({ dir, x: dir > 0 ? w.cam - 20 : w.cam + w.W + 20, aviso: 1.6, feitos: new Set() }); w.fx('tag', 'ENCHENTE!', w.cam + w.W / 2, 120); }
      for (const o of L) {
        if (o.aviso > 0) { o.aviso -= dt; continue; }
        o.x += o.dir * 260 * dt;
        for (const f of alvosF(w)) if (!o.feitos.has(f) && Math.abs(f.x - o.x) < 16) { o.feitos.add(f); feriF(w, f, dn(P, 0.04)); f.x = Math.max(w.cam + 20, Math.min(w.cam + w.W - 30, f.x + o.dir * 50)); stunF(w, f, 0.4, 'ARRASTADO!'); }
        for (const z of alvosZ(w)) if (!o.feitos.has(z) && Math.abs(z.x - o.x) < 16) { o.feitos.add(z); if (!z.boss) { z.x += o.dir * 50; feriZ(w, z, 0.15, o.dir); } }
      }
      P.st.L = L.filter((o) => o.aviso > 0 || (o.x > w.cam - 40 && o.x < w.cam + w.W + 40));
    },
    draw(c, w, P, cam, camada) {
      for (const o of P.st.L as any[]) {
        if (o.aviso > 0) { if (camada === 'topo') { setaBorda(c, w, 160, o.dir); setaBorda(c, w, 190, o.dir); } continue; }
        if (camada !== 'chao') continue;
        const x = Math.round(o.x - cam);
        if (arteProp(c, w, 'enchente', fi(w, 12), x, YMAX, o.dir, { estado: 'onda' })) continue;
        c.fillStyle = 'rgba(40,110,200,.55)'; c.fillRect(x - 16, YMIN - 8, 32, YMAX - YMIN + 16);
        c.fillStyle = 'rgba(200,235,255,.85)'; c.fillRect(x + o.dir * 14 - 1, YMIN - 8, 3, YMAX - YMIN + 16);
      }
    },
  },

  predador: {
    nome: 'fera solta',
    start(w, P) {
      const n = P.cfg.n ?? 1;
      P.st.A = Array.from({ length: n }, (_, i) => ({ x: w.cam + w.W * (0.3 + 0.4 * i), y: 160, face: 1, st: 'ronda', t: 2, tx: 0, ty: 0, alvo: null as any, x0: 0, y0: 0 }));
    },
    tick(w, P, dt) {
      for (const a of P.st.A) {
        a.t -= dt;
        if (a.st === 'ronda') {
          if (a.t <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 4) { a.tx = randX(w, 40); a.ty = randY(8); a.t = 2 + rnd() * 2; }
          const d = Math.hypot(a.tx - a.x, a.ty - a.y) || 1;
          a.x += ((a.tx - a.x) / d) * 30 * dt; a.y += ((a.ty - a.y) / d) * 18 * dt; a.face = a.tx >= a.x ? 1 : -1;
          // alguém perto (zumbi ou squad): mira
          let best: Fighter | Zombie | null = null, bd = 58;
          for (const f of alvosF(w)) { const dd = Math.hypot(f.x - a.x, (f.y - a.y) * 2); if (dd < bd) { bd = dd; best = f; } }
          for (const z of alvosZ(w)) { const dd = Math.hypot(z.x - a.x, (z.y - a.y) * 2); if (dd < bd) { bd = dd; best = z; } }
          if (best && a.cd0 !== true) { a.st = 'mira'; a.t = 0.85; a.alvo = best; a.tx = best.x; a.ty = best.y; a.face = best.x >= a.x ? 1 : -1; }
        } else if (a.st === 'mira') {
          if (a.alvo && !a.alvo.dead && !a.alvo.down) { a.tx = a.alvo.x; a.ty = a.alvo.y; }
          if (a.t <= 0) { a.st = 'bote'; a.t = 0.35; a.x0 = a.x; a.y0 = a.y; }
        } else if (a.st === 'bote') {
          const k = 1 - Math.max(0, a.t) / 0.35;
          a.x = a.x0 + (a.tx - a.x0) * k; a.y = a.y0 + (a.ty - a.y0) * k;
          if (a.t <= 0) {
            w.shake = Math.max(w.shake, 0.15); w.fx('burst', 'NHAC!', a.x, a.y - 30);
            for (const f of alvosF(w)) if (Math.hypot(f.x - a.x, (f.y - a.y) * 2) < 24) feriF(w, f, dn(P, 0.18), { heavy: true });
            for (const z of alvosZ(w)) if (Math.hypot(z.x - a.x, (z.y - a.y) * 2) < 24) feriZ(w, z, 0.6, a.face);
            a.st = 'descanso'; a.t = 3;
          }
        } else if (a.t <= 0) { a.st = 'ronda'; a.t = 1; }
        a.x = Math.max(w.cam + 16, Math.min(w.cam + w.W - 16, a.x)); a.y = clampY(a.y);
      }
    },
    draw(c, w, P, cam, camada) {
      for (const a of P.st.A) {
        if (camada === 'chao') { if (a.st === 'mira') avisoCirculo(c, w, a.tx, a.ty, 22, cam); continue; }
        const x = a.x - cam, z = a.st === 'bote' ? Math.sin((1 - a.t / 0.35) * Math.PI) * 18 : 0, y = a.y - z;
        if (!arteProp(c, w, 'predador', fi(w, a.st === 'ronda' ? 8 : 14), x, y, a.face, { estado: a.st })) {
          c.fillStyle = 'rgba(8,3,14,.45)'; c.beginPath(); c.ellipse(Math.round(x), Math.round(a.y), 18, 4, 0, 0, Math.PI * 2); c.fill();
          const low = a.st === 'mira' ? 3 : 0;
          caixa(c, x - 16, y - 16 + low, 32, 11, '#d89a30', '#f0c060');
          caixa(c, x + a.face * 14 - 6, y - 21 + low, 12, 10, '#d89a30');
          c.fillStyle = '#170b1c'; for (let k = 0; k < 4; k++) c.fillRect(Math.round(x - 12 + k * 7), Math.round(y - 13 + low), 2, 2);
          c.fillStyle = '#ffe14a'; c.fillRect(Math.round(x + a.face * 17) - 1, Math.round(y - 18 + low), 2, 2);
        }
        if (a.st === 'mira') exclama(c, w, a.x, a.y - 34, cam);
      }
    },
  },
};

export const nomePerigo = (p: Perigo): string => DEF[p]?.nome ?? p;

// ---------------- quebráveis com item (barril, caixote do corredor) ----------------
export function quebrarComItem(w: World, p: Prop): void {
  w.fx('burst', 'CRACK!', p.x, p.y - 20);
  for (let i = 0; i < 8; i++) w.sparks.push({ x: p.x, y: p.y - 8, vx: (rnd() - 0.5) * 100, vy: -30 - rnd() * 60, t: 0, c: '#b07a40' });
  if (rnd() < 0.6 || p.st.so === 'fichas') {
    const q = Math.max(1, Math.round(lootMapa(w.map.id).avulso * (p.st.mult ?? 0.3)));
    w.bag.fichas = (w.bag.fichas ?? 0) + q; dropItem(w, 'fichas', q, p.x, p.y, 1.2);
  } else curaSquad(w, 0.15, p.x, p.y);
}

export function curaSquad(w: World, frac: number, x: number, y: number): void {
  for (const f of w.fs) if (!f.down) f.hp = Math.min(f.maxhp, f.hp + f.maxhp * frac);
  w.fx('tag', '+VIDA', x, y - 40);
  for (let i = 0; i < 6; i++) w.sparks.push({ x: x + (rnd() - 0.5) * 16, y: y - 10, vx: 0, vy: -40, t: 0, c: '#6dff8a' });
}

// ---------------- arma de cenário ----------------
export const ARMA_USOS = 8;
/** Objeto no chão que o líder pega com J (ou anda por cima, sem manual) e usa como arma por ARMA_USOS golpes. */
export function armaNoChao(w: World, x: number, y: number, dano?: number): Prop {
  const p = novoProp(w, 'armaCenario', 'armaCenario', x, y, 10, 1, (c, cam, pp) => {
    if (pp.st.pega) return;
    const sx = pp.x - cam, bob = Math.round(Math.sin(w.clock * 4) * 1.5);
    if (!arteProp(c, w, 'armaCenario', 0, sx, pp.y, 1, { estado: 'chao' })) { caixa(c, sx - 14, pp.y - 6, 28, 5, '#c8a070', '#f0d0a0'); caixa(c, sx + 10, pp.y - 10, 7, 9, '#a07040'); }
    c.fillStyle = '#ffd23f'; c.fillRect(Math.round(sx) - 1, Math.round(pp.y - 22 + bob), 3, 6);
  });
  p.soZumbi = true; p.st.dano = dano;
  return p;
}

/** J perto da arma no chão: pega. Devolve o verbo (sem commit) ou null. */
export function promptArma(w: World, f: Fighter, commit: boolean): string | null {
  const E = encOf(w);
  if (E.arma || f.down || f !== w.fs[0]) return null;
  const p = E.props.find((q) => q.kind === 'armaCenario' && !q.st.pega && Math.abs(q.x - f.x) < 26 && Math.abs(q.y - f.y) < 16);
  if (!p) return null;
  if (commit) pegarArma(w, f, p);
  return 'pegar';
}
function pegarArma(w: World, f: Fighter, p: Prop): void {
  const E = encOf(w);
  p.st.pega = true; tirarProp(w, p);
  E.arma = { nome: 'arma', arte: p.arte, usos: ARMA_USOS, max: ARMA_USOS, f, key: null };
  (E.arma as any).dano = p.st.dano;
  w.fx('tag', 'PEGOU!', f.x, f.y - 90); dica(w, `Arma do cenário: ${ARMA_USOS} golpes fortes`, 2);
}

/** A cada golpe novo do líder com a arma: acerto extra com alcance e dano maiores; quebra no fim dos usos. */
export function tickArma(w: World): void {
  const E = encOf(w), A = E.arma;
  if (!A) {
    if (!w.cfg.manual) { const f = w.fs[0]; if (f && !f.down) promptArma(w, f, true); } // squad automático: anda por cima e pega
    return;
  }
  const f = A.f;
  if (f.down || f !== w.fs[0]) { E.arma = null; w.fx('tag', 'LARGOU', f.x, f.y - 80); return; }
  const key = golpeando(f) ? (f.mv ?? f.gr ?? f.anim) : null;
  if (key && key !== A.key) {
    A.key = key;
    const base = meleeBase(w, f) * ((A as any).dano ?? 1.6);
    let any = false;
    for (const z of alvosZ(w)) {
      const dx = (z.x - f.x) * f.face;
      if (dx > -6 && dx < 66 + z.K.w / 2 && Math.abs(z.y - f.y) < 20) { any = true; damageZ(w, z, base, 3, f); if (!z.dead && !z.boss && !z.air && z.state !== 'down') knock(w, z, f.face); }
    }
    if (any) { w.fx('burst', 'POW!', f.x + f.face * 40, f.y - 50); w.shake = Math.max(w.shake, 0.12); }
    A.usos--; E.met.gimmickUsos++;
    if (A.usos <= 0) { E.arma = null; w.fx('burst', 'QUEBROU!', f.x, f.y - 70); }
  } else if (!key) A.key = null;
}
export function drawArma(c: CanvasRenderingContext2D, w: World, cam: number): void {
  const A = encOf(w).arma; if (!A) return;
  const f = A.f, x = f.x - cam + f.face * 12, y = f.y - (f.z || 0) - 46;
  if (!arteProp(c, w, A.arte, golpeando(f) ? 2 : 1, x, y, f.face, { estado: golpeando(f) ? 'golpe' : 'mao' })) {
    c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(golpeando(f) ? f.face * 0.9 : -f.face * 0.5);
    caixa(c, -3, -22, 6, 24, '#c8a070', '#f0d0a0'); caixa(c, -6, -28, 12, 8, '#a07040'); c.restore();
  }
  c.fillStyle = '#170b1c'; c.fillRect(Math.round(f.x - cam) - 9, Math.round(f.y - 104), 18, 3);
  c.fillStyle = '#ffd23f'; c.fillRect(Math.round(f.x - cam) - 8, Math.round(f.y - 103), Math.round(16 * A.usos / A.max), 1);
}

// ---------------- execução ----------------
export function iniciarPerigos(w: World, R: RunArena): void {
  for (const tipo of R.def.perigos ?? []) {
    const P: PerigoRun = { tipo, t: 0, cd: 0, st: {}, cfg: R.def.perigoCfg?.[tipo] ?? {} };
    DEF[tipo]?.start?.(w, P, R);
    R.perigos.push(P);
  }
}
export function tickPerigos(w: World, R: RunArena, dt: number): void { for (const P of R.perigos) { P.t += dt; DEF[P.tipo]?.tick?.(w, P, dt); } }
export function drawPerigos(c: CanvasRenderingContext2D, w: World, R: RunArena, cam: number, camada: 'chao' | 'topo'): void { for (const P of R.perigos) DEF[P.tipo]?.draw?.(c, w, P, cam, camada); }
export function fimPerigos(w: World, R: RunArena): void { for (const P of R.perigos) DEF[P.tipo]?.end?.(w, P); R.perigos.length = 0; }
