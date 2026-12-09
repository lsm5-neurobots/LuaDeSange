// Estado do motor de encontros (mapas redesenhados: MapDef.rota) + utilitários compartilhados pelos tipos, perigos,
// gimmicks e salas secretas. Nada aqui aloca por quadro fora dos disparos.
import type { Arena as ArenaDef, EliteMod, Perigo, SalaSecreta, TipoEncontro } from '../../data/maps/encontros';
import type { CorredorDef } from '../../data/maps/escaramucas';
import { damageZ, knock } from '../combat';
import { hurtF } from '../fighter';
import { RS, YMAX, YMIN, aliveF, rnd, type Arena, type ExtraActor, type Fighter, type World, type Zombie } from '../world';

/** Objetivo mostrado no HUD (src/ui/expedition/objetivo.ts). */
export interface ObjetivoHud {
  texto: string;
  /** 0..1 (vida do alvo, tempo, progresso) */
  barra?: number;
  barraCor?: string;
  /** segundos restantes (timer) */
  tempo?: number;
  /** pisca (alvo quase caindo, tempo acabando) */
  alerta?: boolean;
}

/** Prop do encontro: desenhado na ordem de profundidade (ExtraActor) e, se `hp`, quebrável pelos golpes do squad. */
export interface Prop extends ExtraActor {
  kind: string;
  /** nome do perigo/objeto para a arte por mapa (`${mapa}_${arte}` na FX) */
  arte: string;
  hp: number; maxhp: number;
  /** só zumbis ferem (alvo do 'defender'): golpes do squad passam reto */
  soZumbi?: boolean;
  dead: boolean;
  t: number;
  flash: number;
  /** cooldown de acerto por lutador (slot → s) */
  cd: number[];
  st: Record<string, any>;
  onHit?(w: World, p: Prop, f: Fighter | null): void;
  onBreak?(w: World, p: Prop, f: Fighter | null): void;
}

export interface PerigoRun { tipo: Perigo; t: number; cd: number; st: Record<string, any>; cfg: { n?: number; intervalo?: number; dano?: number } }

export interface RunArena {
  def: ArenaDef;
  tipo: TipoEncontro;
  /** arena do mundo (null na sala secreta) */
  arena: Arena | null;
  /** sala secreta em curso (luta opcional dentro dela) */
  secreta?: SecretaRun;
  t: number;
  /** próxima onda a nascer · espera (s) até ela (-1 = nada agendado) */
  onda: number; espera: number;
  /** estado do tipo */
  st: Record<string, any>;
  /** dano recebido no início (arena perfeita) */
  dano0: number;
  perigos: PerigoRun[];
  /** gimmicks ativos da arena (Arena.gimmick pode listar vários), na ordem da lista */
  gims: import('../gimmicks').GimmickCtx[];
  /** câmera travada nesta arena (cenário fixo na tela: plataforma em movimento, bonde, canoa); null = câmera de luta */
  camFixa?: number | null;
  acabou?: boolean;
}

export interface SecretaRun { def: SalaSecreta; x: number; y: number; estado: 'fechada' | 'luta' | 'bau' | 'abrindo' | 'feita' | 'perdida'; dicaT: number; t: number; tremT: number; prop: Prop | null }

export interface CorredorRun {
  def: CorredorDef | null; de: number; ate: number; feito: boolean;
  /** caminho longo: mais surpresas espalhadas (at = fração do corredor) */
  extras?: { at: number; def: CorredorDef; feito: boolean }[];
  /** caminho longo é CORTADO: quando a câmera chega em X o mundo pula D px (X → X+D). Antes disso o cenário do destino já
   *  aparece à direita da costura (render), então o squad anda direto e a região muda no fundo, sem fade nem corrida. */
  corte?: { X: number; D: number; feito: boolean };
}

export interface Metricas {
  quedas: number; dano: number; perfeitas: number; gimmickUsos: number; eliteSemDano: number; secretas: string[]; perigoAbates: number; elites: number;
}

export interface EncWorld {
  /** mapa com rota (true) ou só métricas (false) */
  rota: boolean;
  run: RunArena | null;
  props: Prop[];
  corr: CorredorRun[];
  sec: SecretaRun[];
  met: Metricas;
  /** corte de tela entre arenas distantes (fade) */
  pulo: { t: number; ai: number; mid: boolean } | null;
  puloFeito: number;
  /** banner de entrada da arena (UI lê; n muda a cada anúncio) */
  titulo: { texto: string; sub: string; n: number; cls: string };
  /** dica curta (sala secreta, arma de cenário) */
  dica: { texto: string; t: number } | null;
  /** arma de cenário na mão do líder */
  arma: { nome: string; arte: string; usos: number; max: number; f: Fighter; key: any } | null;
  /** métricas: vida/queda anteriores por lutador */
  hpPrev: number[]; downPrev: boolean[];
}

export const novoEnc = (rota: boolean): EncWorld => ({
  rota, run: null, props: [], corr: [], sec: [],
  met: { quedas: 0, dano: 0, perfeitas: 0, gimmickUsos: 0, eliteSemDano: 0, secretas: [], perigoAbates: 0, elites: 0 },
  pulo: null, puloFeito: -1, titulo: { texto: '', sub: '', n: 0, cls: '' }, dica: null, arma: null, hpPrev: [], downPrev: [],
});

/** Garante o estado (mapas sem rota também medem as métricas). */
export const encOf = (w: World): EncWorld => (w.enc ??= novoEnc(false));

// ---------------- geometria da arena ----------------
/** A arena em curso é em cima de plataforma em movimento (perigo 'plataformaMovel'): faixa de y restrita. */
export function emPlataforma(w: World): boolean {
  const R = w.enc?.run;
  return !!R && !R.acabou && !!R.def.perigos?.includes('plataformaMovel');
}
/** Faixa de y em que os zumbis nascem numa plataforma em movimento (dentro das bordas do perigo). */
export const PLAT_Y0 = 155, PLAT_Y1 = 199;
export const vx0 = (w: World) => w.cam;
export const vx1 = (w: World) => w.cam + w.W;
export const randY = (m = 6) => YMIN + m + rnd() * (YMAX - YMIN - 2 * m);
export const randX = (w: World, m = 30) => w.cam + m + rnd() * (w.W - 2 * m);

// ---------------- golpes do squad em objetos ----------------
const ATK = new Set(['combo', 'golpe', 'special', 'charge', 'kgrab', 'shot']);
/** O lutador está no meio de um golpe (qualquer rig, kit ou legado). */
export const golpeando = (f: Fighter): boolean => !f.down && ATK.has(f.state);
/** id do golpe em curso (kit: id do MoveDef e slot; especial: id do golpe) — para os ganchos das salas secretas. */
export function golpeIds(f: Fighter): string[] {
  const out: string[] = [];
  const mv = f.mv as any; if (mv?.def?.id) out.push(mv.def.id); if (mv?.slot) out.push(mv.slot);
  const gr = f.gr as any; if (gr?.id) out.push(gr.id);
  return out;
}
/** O golpe do lutador alcança o ponto (x, y)? */
export function alcanca(f: Fighter, x: number, y: number, w0 = 10, reach = 46): boolean {
  const dx = (x - f.x) * f.face, dy = Math.abs(y - f.y);
  return dx > -8 - w0 / 2 && dx < reach + w0 / 2 && dy < 18;
}

/** Golpes do squad acertam o prop (1 acerto por lutador a cada 0,32 s). Devolve true se acertou alguém. */
export function golpesNoProp(w: World, p: Prop, dt: number): boolean {
  let hit = false;
  for (let i = 0; i < p.cd.length; i++) if (p.cd[i] > 0) p.cd[i] -= dt;
  if (p.dead || p.soZumbi || p.hp <= 0) return false;
  for (const f of w.fs) {
    if (!golpeando(f) || !alcanca(f, p.x, p.y, p.w0 * 2)) continue;
    const s = f.slot ?? 0;
    if ((p.cd[s] ?? 0) > 0) continue;
    p.cd[s] = 0.32; hit = true;
    ferirProp(w, p, 1, f);
  }
  return hit;
}

export function ferirProp(w: World, p: Prop, n: number, f: Fighter | null): void {
  if (p.dead) return;
  p.hp -= n; p.flash = 0.12;
  w.shake = Math.max(w.shake, 0.05);
  p.onHit?.(w, p, f);
  if (p.hp <= 0) { p.dead = true; p.onBreak?.(w, p, f); }
}

// ---------------- dano dos perigos (squad e zumbis: o jogador usa o perigo a favor) ----------------
/** Fere o lutador numa fração da vida máxima. */
export function feriF(w: World, f: Fighter, frac: number, o?: { push?: number; heavy?: boolean }): void {
  if (f.down) return;
  hurtF(w, f, Math.max(1, f.maxhp * frac), o);
}
/** Fere o zumbi numa fração da vida máxima (chefe leva 1/4) e conta abate de perigo. dir = derruba pra esse lado. */
export function feriZ(w: World, z: Zombie, frac: number, dir = 0): void {
  if (z.dead || z.artHide) return;
  const dmg = Math.max(2, z.maxhp * frac * (z.boss ? 0.25 : 1));
  damageZ(w, z, dmg, 3, null);
  if (z.dead || z.hp <= 0) { encOf(w).met.perigoAbates++; return; }
  if (dir && !z.boss && !z.air && z.state !== 'down') knock(w, z, dir);
}
/** Todos os alvos vivos de um perigo (lutadores e zumbis). */
export function alvosZ(w: World): Zombie[] { return w.zs.filter((z) => !z.dead && !z.artHide && z.state !== 'grabbed'); }
export const alvosF = (w: World): Fighter[] => aliveF(w);

/** Velocidade extra / lentidão do zumbi por um instante (sem a etiqueta "LENTO" piscando a cada quadro). */
export function lentoZ(z: Zombie, k: number, dur = 0.25): void {
  const m = (z.st ??= {}) as Record<string, any>;
  const s = m.slow; if (s && s.t < s.dur && (s.k ?? 0) >= k) { s.dur = Math.max(s.dur, s.t + dur); return; }
  m.slow = { t: 0, dur, k };
}
export function lentoF(f: Fighter, k: number, dur = 0.25): void {
  f.slowK = f.slowT > 0 ? Math.max(f.slowK ?? 0, k) : k;
  f.slowT = Math.max(f.slowT ?? 0, dur);
}

// ---------------- arte: gancho por mapa com desenho procedural de reserva ----------------
/**
 * Desenha o quadro da arte do perigo/prop se existir na FX: tenta `${mapa}_${nome}` e depois `${nome}`.
 * Devolve false quando não há arte (o chamador desenha o procedural). opts vai pra FX.frame (estado, t, cor...).
 */
export function arteProp(c: CanvasRenderingContext2D, w: World, nome: string, fi: number, x: number, y: number, face = 1, opts?: any, alpha = 1): boolean {
  const FX = (w.A as any).FX;
  if (!FX?.N) return false;
  const k = FX.N[`${w.map.id}_${nome}`] ? `${w.map.id}_${nome}` : FX.N[nome] ? nome : null;
  if (!k) return false;
  try {
    const n = FX.N[k] || 1, cv = FX.frame(k, ((fi % n) + n) % n, opts), a = FX.ANCHOR(k, opts);
    c.save(); c.globalAlpha = alpha; c.translate(x, y); if (face < 0) c.scale(-1, 1);
    c.drawImage(cv, -a.ax / RS, -a.ay / RS, cv.width / RS, cv.height / RS); c.restore();
    return true;
  } catch { return false; }
}

/** Retângulo com contorno escuro (estilo chapado do jogo). */
export function caixa(c: CanvasRenderingContext2D, x: number, y: number, w0: number, h: number, cor: string, topo?: string): void {
  c.fillStyle = '#170b1c'; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, Math.round(w0) + 2, Math.round(h) + 2);
  c.fillStyle = cor; c.fillRect(Math.round(x), Math.round(y), Math.round(w0), Math.round(h));
  if (topo) { c.fillStyle = topo; c.fillRect(Math.round(x), Math.round(y), Math.round(w0), Math.max(1, Math.round(h * 0.18))); }
}
/** Faixa de aviso (telegraph) pulsando: retângulo vermelho no chão entre x0..x1, centrada em y, altura h. */
export function avisoFaixa(c: CanvasRenderingContext2D, w: World, x0: number, x1: number, y: number, h: number, cam: number, cor = '255,40,60'): void {
  const p = 0.3 + 0.25 * Math.sin(w.clock * 18);
  const a = Math.round(Math.min(x0, x1) - cam), b = Math.round(Math.max(x0, x1) - cam);
  c.fillStyle = `rgba(${cor},${p * 0.55})`; c.fillRect(a, Math.round(y - h / 2), b - a, Math.round(h));
  c.fillStyle = `rgba(${cor},${0.5 + p})`; c.fillRect(a, Math.round(y - h / 2), b - a, 1); c.fillRect(a, Math.round(y + h / 2) - 1, b - a, 1);
}
/** Círculo de aviso no chão. */
export function avisoCirculo(c: CanvasRenderingContext2D, w: World, x: number, y: number, r: number, cam: number, cor = '255,40,60'): void {
  const p = 0.3 + 0.25 * Math.sin(w.clock * 18);
  c.fillStyle = `rgba(${cor},${p * 0.45})`; c.strokeStyle = `rgba(${cor},${0.5 + p})`; c.lineWidth = 1;
  c.beginPath(); c.ellipse(Math.round(x - cam), Math.round(y), r, r * 0.42, 0, 0, Math.PI * 2); c.fill(); c.stroke();
}
/** "!" grande piscando (aviso de golpe/perigo). */
export function exclama(c: CanvasRenderingContext2D, w: World, x: number, y: number, cam: number, cor = '#ffd23f'): void {
  if (Math.floor(w.clock * 10) % 2) return;
  const sx = Math.round(x - cam), sy = Math.round(y);
  c.fillStyle = '#170b1c'; c.fillRect(sx - 3, sy - 13, 6, 11); c.fillRect(sx - 3, sy, 6, 5);
  c.fillStyle = cor; c.fillRect(sx - 2, sy - 12, 4, 9); c.fillRect(sx - 2, sy + 1, 4, 3);
}
/** Seta de aviso na borda da tela (veículo/enchente chegando). dir = pra onde a coisa anda. */
export function setaBorda(c: CanvasRenderingContext2D, w: World, y: number, dir: 1 | -1): void {
  if (Math.floor(w.clock * 8) % 2) return;
  const x = dir > 0 ? 8 : w.W - 8;
  c.fillStyle = '#170b1c'; c.beginPath(); c.moveTo(x + dir * 9, y); c.lineTo(x - dir * 4, y - 8); c.lineTo(x - dir * 4, y + 8); c.closePath(); c.fill();
  c.fillStyle = '#ff3b4e'; c.beginPath(); c.moveTo(x + dir * 7, y); c.lineTo(x - dir * 3, y - 6); c.lineTo(x - dir * 3, y + 6); c.closePath(); c.fill();
}

// ---------------- props ----------------
export function novoProp(w: World, kind: string, arte: string, x: number, y: number, w0: number, hp: number, draw: (c: CanvasRenderingContext2D, cam: number, p: Prop) => void): Prop {
  const p: Prop = {
    kind, arte, x, y, w0, hp, maxhp: hp, dead: false, t: 0, flash: 0, cd: [0, 0, 0, 0], st: {},
    draw(c, cam) { draw(c, cam, p); },
  };
  encOf(w).props.push(p);
  (w.actors ??= []).push(p);
  return p;
}
export function tirarProp(w: World, p: Prop): void {
  const E = encOf(w), i = E.props.indexOf(p); if (i >= 0) E.props.splice(i, 1);
  if (w.actors) { const j = w.actors.indexOf(p); if (j >= 0) w.actors.splice(j, 1); }
}
/** O encounters.ts reatribui w.actors quando monta: recoloca os props vivos que sumiram da lista. */
export function syncProps(w: World): void {
  const E = w.enc; if (!E || !E.props.length) return;
  const A = (w.actors ??= []);
  for (const p of E.props) if (A.indexOf(p) < 0) A.push(p);
}

export function anunciar(w: World, texto: string, sub: string, cls = ''): void {
  const E = encOf(w);
  E.titulo = { texto, sub, n: E.titulo.n + 1, cls };
}
export function dica(w: World, texto: string, t = 3): void { encOf(w).dica = { texto, t }; }

/** Explosão em área (carro-bomba, barril, elite explosivo): fere squad e zumbis, encadeia em carros-bomba. */
export function explosao(w: World, x: number, y: number, r: number, fracF: number, fracZ: number): void {
  w.shake = Math.max(w.shake, 0.35);
  w.fx('burst', 'BUM!', x, y - 40);
  for (let i = 0; i < 18; i++) w.sparks.push({ x, y: y - 8, vx: (rnd() - 0.5) * 180, vy: -40 - rnd() * 90, t: 0, c: i % 3 ? '#ff7a1e' : '#ffd23f' });
  const den = (ax: number, ay: number) => Math.hypot(ax - x, (ay - y) * 2.2);
  for (const f of alvosF(w)) if (den(f.x, f.y) < r) feriF(w, f, fracF, { heavy: true, push: 24 * Math.sign(f.x - x || 1) });
  for (const z of alvosZ(w)) if (den(z.x, z.y) < r) feriZ(w, z, fracZ, Math.sign(z.x - x) || 1);
  for (const p of encOf(w).props) if (!p.dead && p.kind === 'carroBomba' && den(p.x, p.y) < r + 10 && !p.st.boom) { p.st.aviso = Math.min(p.st.aviso ?? 0.35, 0.35); p.st.armado = true; }
}

export type { ArenaDef, EliteMod };

/** Um tipo de encontro (um módulo por tipo nesta pasta). As ondas da arena (Arena.ondas) são soltas pelo index. */
export interface TipoDef {
  /** subtítulo do banner de entrada */
  sub: string;
  start(w: World, R: RunArena): void;
  tick?(w: World, R: RunArena, dt: number): void;
  /** true = a arena ainda não acabou mesmo sem zumbis vivos */
  segura?(w: World, R: RunArena): boolean;
  draw?(c: CanvasRenderingContext2D, w: World, R: RunArena, cam: number, camada: 'chao' | 'topo'): void;
  hud(w: World, R: RunArena): ObjetivoHud;
  end?(w: World, R: RunArena): void;
  /** estimativa de zumbis da arena (divide o loot da arena pelos abates) */
  nZumbis?(R: RunArena): number;
  /** cada zumbi das ondas da arena ao nascer (ex.: defender marca metade para mirar no alvo) */
  cada?(w: World, R: RunArena, z: Zombie, i: number): void;
}
