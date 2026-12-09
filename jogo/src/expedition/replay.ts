// Infra de verificação da expedição (prompt padrão CI): determinismo, roteiro de comandos, passo fixo e gravador.
// Tudo é desligado por padrão; só liga com parâmetros de URL (ou window.__HX_* injetado pelos scripts de captura):
//
//   ?seed=N        Math.random vira mulberry32 semeado (no montar da expedição e de novo quando a luta começa).
//                  Mesmo seed + mesmo save + mesmo roteiro + mesmo preset = mesma partida (com ?fixed).
//   ?fixed=1       passo fixo: dt = 1/60 exato por quadro, 1 passo por rAF (gravar jogando em "tempo real").
//   ?fixed=step    passo fixo sob comando: nada anda sozinho; window.__cap.step(n) avança n quadros (captura).
//   ?rec=1         grava as teclas (por quadro de simulação); window.__hx.dump() devolve o roteiro JSON.
//   ?inicio=N      arena inicial (cfg.inicio).   ?enc=1  mantém os encontros (padrão com seed: desligados, têm timer de parede).
//   window.__HX_ROTEIRO = {evs:[{f,k,d}]}  toca o roteiro (eventos de teclado sintéticos no mesmo caminho do teclado real).
//   window.__HX_BOT = (w, f, api) => void  piloto automático chamado antes de cada passo (api.key(k, down)); com ?rec grava.
//
// Em passo fixo, o relógio da entrada (toque duplo, carga, J+K), o clima/raio do render, o relógio do mundo e os setTimeout
// criados dentro do laço andam no tempo virtual; com ?fixed=step as animações CSS do HUD também (avançadas quadro a quadro).
import { makeRng } from '../core/rng';
import { DEBUG } from '../core/debug';
import { setClockOffset } from '../game/worldClock';
import type { ExpeditionConfig } from './types';
import type { World } from './world';

// ---------------- núcleo puro (testável em Node) ----------------
export interface RoteiroEv { /** quadro de simulação (60 por segundo) */ f: number; /** KeyboardEvent.key */ k: string; /** 1 = apertou, 0 = soltou */ d: 0 | 1 }
export interface Roteiro {
  v: 1;
  nome?: string;
  seed: number;
  mapId?: string;
  inicio?: number;
  preset?: string;
  relogio?: number;
  clima?: string;
  /** quadros de simulação cobertos */
  frames: number;
  evs: RoteiroEv[];
  /** hash do estado no fim (conferência de determinismo) */
  hashFim?: string;
  notas?: string;
}

export const FIXED_DT = 1 / 60;
export const FRAME_MS = 1000 / 60;

/** Toca eventos em ordem: due(f) devolve os eventos do quadro f (avança o cursor). Sem alocação além do slice do roteiro. */
export class ReplayCursor {
  private i = 0;
  constructor(readonly evs: readonly RoteiroEv[]) {}
  /** chama cb para cada evento com ev.f <= f ainda não tocado */
  due(f: number, cb: (e: RoteiroEv) => void): void {
    const E = this.evs;
    while (this.i < E.length && E[this.i].f <= f) cb(E[this.i++]);
  }
  get done(): boolean { return this.i >= this.evs.length; }
  reset(): void { this.i = 0; }
}

/** Gravador: só bordas (ignora repeat). */
export class Recorder {
  readonly evs: RoteiroEv[] = [];
  private down = new Set<string>();
  push(f: number, k: string, d: boolean): void {
    const key = k.length === 1 ? k.toLowerCase() : k;
    if (d) { if (this.down.has(key)) return; this.down.add(key); }
    else { if (!this.down.has(key)) return; this.down.delete(key); }
    this.evs.push({ f, k: key, d: d ? 1 : 0 });
  }
  clear(): void { this.evs.length = 0; this.down.clear(); }
}

/** Semeia Math.random (todo o motor usa Math.random direto ou world.rnd/core.rng, que chamam Math.random). */
export function seedRandom(seed: number): void {
  Math.random = makeRng(seed >>> 0);
}

const r3 = (x: number) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : 0);
/** Impressão digital do estado da luta (posições, vida, estados, abates, arena, fase, mochila). FNV-1a 32 bits em hex. */
export function worldHash(w: Pick<World, 'clock' | 'fs' | 'zs' | 'kills' | 'ai' | 'phase' | 'bag' | 'cam'>): string {
  let s = `${r3(w.clock)}|${w.ai}|${w.phase}|${w.kills}|${r3(w.cam)}|`;
  for (const f of w.fs) s += `F${r3(f.x)},${r3(f.y)},${r3(f.z || 0)},${r3(f.hp)},${r3(f.sp)},${f.state},${f.anim},${f.fi};`;
  for (const z of w.zs) s += `Z${z.uid},${z.kind},${r3(z.x)},${r3(z.y)},${r3(z.z || 0)},${r3(z.hp)},${z.state},${z.dead ? 1 : 0};`;
  s += JSON.stringify(w.bag);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// ---------------- opções (URL + injeção) ----------------
const hasWin = DEBUG && typeof window !== 'undefined' && typeof location !== 'undefined';
const Q = hasWin ? new URLSearchParams(location.search) : new URLSearchParams();
const W_ = (hasWin ? window : {}) as any;
const seedQ = Q.get('seed');
export const HX = {
  seed: seedQ != null && seedQ !== '' && Number.isFinite(+seedQ) ? (+seedQ >>> 0) : null as number | null,
  fixed: (Q.get('fixed') === 'step' ? 'step' : Q.get('fixed') === '1' ? 'auto' : null) as 'step' | 'auto' | null,
  rec: Q.get('rec') === '1',
  inicio: Q.get('inicio') != null && Number.isFinite(+Q.get('inicio')!) ? +Q.get('inicio')! : null as number | null,
  enc: Q.get('enc') === '1',
  relogio: (() => { const r = Q.get('relogio'); if (!r) return null; const t = /^\d+$/.test(r) ? Number(r) : Date.parse(r); return Number.isFinite(t) ? t : null; })(),
};
export const hxOn = () => HX.seed != null || !!HX.fixed || HX.rec || !!(DEBUG ? W_.__HX_ROTEIRO : undefined) || !!(DEBUG ? W_.__HX_BOT : undefined);

// ---------------- relógio e agendador ----------------
let simF = 0, simOn = false, vt = 0, inLoop = false, auto = HX.fixed === 'auto', rendered = 0, stopped = false;
let pending: ((now: number) => void) | null = null;
/** Agora (ms) para a entrada do manual e o clima: virtual no passo fixo. */
export function hxNow(): number { return HX.fixed ? simF * FRAME_MS : performance.now(); }
/** dt bruto (ms) do quadro: 1000/60 exato no passo fixo. */
export function hxDt(raw: number): number { return HX.fixed ? FRAME_MS : raw; }

/** requestAnimationFrame da expedição (no passo fixo, guarda o callback pro __cap.step ou pro rAF do modo auto). */
export function hxRaf(cb: (now: number) => void): void {
  if (!HX.fixed) { requestAnimationFrame(cb); return; }
  pending = cb;
  if (auto) requestAnimationFrame(() => { if (auto) runOne(); });
}

// setTimeout criado DENTRO do laço vai pra fila virtual (números/efeitos do HUD, rajada da pistola, avisos)
const nativeST = hasWin ? window.setTimeout.bind(window) : (setTimeout as any);
const nativeCT = hasWin ? window.clearTimeout.bind(window) : (clearTimeout as any);
const vTimers = new Map<number, { due: number; fn: () => void }>();
let vId = 2_000_000_000;
if (hasWin && HX.fixed) {
  (window as any).setTimeout = ((fn: any, ms?: number, ...a: any[]) => {
    if (!inLoop || typeof fn !== 'function') return nativeST(fn, ms, ...a);
    const id = ++vId;
    vTimers.set(id, { due: vt + (ms ?? 0), fn: () => fn(...a) });
    return id;
  }) as any;
  (window as any).clearTimeout = ((id: any) => { if (vTimers.has(id)) vTimers.delete(id); else nativeCT(id); }) as any;
}
function fireTimers(): void {
  if (!vTimers.size) return;
  for (const [id, t] of [...vTimers]) if (t.due <= vt) { vTimers.delete(id); try { t.fn(); } catch (e) { console.error(e); } }
}
/** Animações CSS/transições do HUD no tempo virtual (só no ?fixed=step). */
const animT = new WeakMap<Animation, number>();
function syncAnims(): void {
  if (HX.fixed !== 'step' || typeof document === 'undefined' || !document.getAnimations) return;
  for (const a of document.getAnimations()) {
    let t = animT.get(a);
    if (t == null) { t = 0; a.pause(); } else t += FRAME_MS;
    animT.set(a, t);
    try { a.currentTime = t; } catch { /* ignora */ }
  }
}
function runOne(): boolean {
  const cb = pending;
  if (!cb) return false;
  pending = null;
  vt += FRAME_MS;
  inLoop = true;
  try { fireTimers(); cb(performance.now()); } finally { inLoop = false; } // dt vem do hxDt; o `now` real serve aos orçamentos de tempo
  syncAnims();
  return true;
}

// ---------------- estado da expedição corrente ----------------
let cur: World | null = null, cursor: ReplayCursor | null = null;
const keyQ: [string, boolean][] = [];
const rec = new Recorder();
let lastHash = '';
const botApi = {
  key(k: string, down: boolean) { keyEv(k, down); },
  get frame() { return simF; },
};
function keyEv(k: string, down: boolean): void {
  if (typeof document === 'undefined') return;
  const t = (document.activeElement as HTMLElement | null) ?? document.body;
  t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true }));
}
if (DEBUG && hasWin) {
  const onKey = (e: KeyboardEvent) => { if (!e.repeat && (HX.rec || (DEBUG ? W_.__HX_BOT : undefined) || (DEBUG ? W_.__HX_ROTEIRO : undefined)) && cur && simOn) rec.push(curFrame(), e.key, e.type === 'keydown'); };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
}
/** Quadro de simulação atual: contador exato no passo fixo; no tempo real, relógio do mundo × 60. */
function curFrame(): number { return HX.fixed ? simF : cur ? Math.floor(cur.clock * 60 + 1e-6) : 0; }

// ---------------- ganchos chamados pela tela/engine ----------------
/** Tela da expedição, antes do montar: semeia (sorteio de presença) e ajusta o config. */
export function hxSeedConfig(): void { if (HX.seed != null) seedRandom(HX.seed); }
export function hxConfig(cfg: ExpeditionConfig): ExpeditionConfig {
  if (!hxOn()) return cfg;
  const R = (DEBUG ? W_.__HX_ROTEIRO : undefined) as Roteiro | undefined;
  const ini = HX.inicio ?? R?.inicio;
  if (ini != null) cfg.inicio = ini;
  if (!HX.enc) cfg.encontros = [];
  return cfg;
}
/** Engine montou o mundo. */
export function hxBegin(w: World): void {
  cur = w; simF = 0; simOn = false; rendered = 0; stopped = false; lastHash = '';
  rec.clear();
  const R = (DEBUG ? W_.__HX_ROTEIRO : undefined) as Roteiro | undefined;
  cursor = R?.evs ? new ReplayCursor(R.evs) : null;
  pinClock(); // relógio fixo já no montar: o céu/luz (initAmbiente) nasce com a mesma hora do quadro 0 (sem corte dia→noite)
}
/** Carga terminou: a luta começa agora (quadro 0). Re-semeia pra não depender do que a carga sorteou. */
export function hxSimStart(w: World): void {
  if (cur !== w) hxBegin(w);
  if (simOn) { pinClock(); return; } // carga no meio da luta (chefe/elite na rota curta): o quadro não volta a 0
  simOn = true; simF = 0;
  if (HX.seed != null) seedRandom((HX.seed ^ 0x9e3779b9) >>> 0);
  pinClock();
}
/** Passo fixo com ?relogio: o relógio do mundo já no instante do quadro 0 (antes do ambiente montar o céu/clima — senão
 *  a carga usava outra hora e o céu/clima da hora certa eram gerados no meio da luta, no 1º segundo). */
export function hxPinClock(): void { if (HX.fixed && HX.relogio != null) setClockOffset(HX.relogio - Date.now()); }
function pinClock(): void { if (HX.fixed && HX.relogio != null) setClockOffset(HX.relogio + simF * FRAME_MS - Date.now()); }
/** Antes do passo de simulação do quadro: toca roteiro/bot. sim = o mundo vai andar neste quadro. */
export function hxPreStep(w: World, sim: boolean): void {
  if (!simOn || cur !== w) return;
  if (!sim) return;
  pinClock();
  const f = curFrame();
  if (keyQ.length) { for (const [k, d] of keyQ) keyEv(k, d); keyQ.length = 0; }
  if (cursor) cursor.due(f, (e) => keyEv(e.k, !!e.d));
  const bot = (DEBUG ? W_.__HX_BOT : undefined);
  if (typeof bot === 'function') { try { bot(w, f, botApi); } catch (e) { console.error('[hx bot]', e); } }
}
/** Depois do render do quadro. sim = o mundo andou neste quadro. */
export function hxPostFrame(w: World, sim: boolean): void {
  if (!simOn || cur !== w) return;
  rendered++;
  if (sim) simF++;
  if (w.phase === 'done' && !stopped) {
    stopped = true; lastHash = worldHash(w);
    if (DEBUG && HX.rec) console.info('[hx] roteiro gravado (__hx.dump()):', JSON.stringify(dump()));
  }
}

function dump(): Roteiro {
  return {
    v: 1, seed: HX.seed ?? 0, mapId: cur?.cfg.mapId, inicio: cur?.cfg.inicio, relogio: HX.relogio ?? undefined,
    frames: simF, evs: rec.evs.slice(), hashFim: cur ? worldHash(cur) : undefined,
  };
}

if (DEBUG && hasWin) {
  W_.__hx = {
    HX, dump, hash: () => (cur ? worldHash(cur) : ''),
    /** tecla sintética; no passo fixo entra na fila e sai no próximo quadro, DENTRO do laço (timers virtuais, igual ao roteiro) */
    key: (k: string, d: boolean | number) => { if (HX.fixed && simOn) keyQ.push([k, !!d]); else keyEv(k, !!d); }, get frame() { return simF; }, get world() { return cur; },
    get simOn() { return simOn; }, get lastHash() { return lastHash; },
    /** salva o roteiro gravado como arquivo (gravação jogando à mão) */
    save(nome = 'roteiro') {
      const b = new Blob([JSON.stringify(dump(), null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome + '.json'; a.click();
    },
  };
  W_.__cap = {
    get fixed() { return HX.fixed; }, get frame() { return simF; }, get rendered() { return rendered; }, get simOn() { return simOn; },
    get waiting() { return !!pending; }, get ended() { return stopped; },
    /** solta as animações CSS pausadas pelo passo fixo (tela de resultado, depois que a expedição acaba) */
    playAnims() { if (typeof document !== 'undefined' && document.getAnimations) for (const a of document.getAnimations()) { if (a.playState === 'paused') a.play(); } },
    /** para o modo auto (vira passo sob comando) */
    hold() { auto = false; },
    /** volta a 1 passo por rAF */
    run() { if (!HX.fixed) return; auto = true; if (pending) requestAnimationFrame(() => { if (auto) runOne(); }); },
    /** avança n quadros renderizados (pula telas de carga). Resolve com o quadro atual. */
    async step(n = 1): Promise<number> {
      const target = rendered + n;
      let guard = 0;
      let idle = 0;
      while (rendered < target && guard++ < n * 4 + 200000) {
        if (!pending) { if (stopped || ++idle > 400) break; await new Promise((r) => nativeST(r, 0)); continue; }
        idle = 0;
        const r0 = rendered;
        runOne();
        if (rendered === r0) await new Promise((r) => nativeST(r, 0)); // carga/WARNING de chefe: deixa IndexedDB/promessas andarem
        else if (guard % 30 === 0) await Promise.resolve();
      }
      return simF;
    },
    /** roda a carga até a luta começar */
    async ready(timeoutMs = 120000): Promise<boolean> {
      const t0 = performance.now();
      while (!simOn && performance.now() - t0 < timeoutMs) {
        if (pending) runOne();
        await new Promise((r) => nativeST(r, 0));
      }
      return simOn;
    },
  };
}
