// Entrada do modo manual: só existe enquanto a expedição manual está montada.
// O destroy da expedição tira os listeners. Teclado, gamepad (Gamepad API) e pad de toque alimentam o mesmo estado.
//
// Mapeamento (estilo Marvel Cosmic Invasion):
//   WASD/setas andar · toque duplo ← ou → = correr
//   J ataque (combo de 4: o 4º manda longe) · segurar J ≥ 0,35 s e soltar = golpe carregado
//   K pulo · no ar: J ataque aéreo (juggle se tem zumbi no ar), ↓+J mergulho
//   J+K juntos (ou J logo depois de K / K logo depois de J, até 0,1 s) = lançador
//   correndo + J = investida (atravessa e derruba) · andar contra zumbi tonto, ou J + direção nele = agarrão; J/K = arremesso
//   L esquiva (própria do personagem) · J+L juntos = Unique (golpe assinatura, recarga própria)
//   U/I (30 Focus) · O (60 Focus, Supremo) · H toque = assist do parceiro · segurar H 0,4 s = troca líder/parceiro
//   Gamepad: A pulo · X ataque · B esquiva · X+B Unique · Y/RB/LB especiais U/I/O · RT assist (segurar = troca) · X+A lançador
import type { World } from './world';
import { esc } from '../core/dom';

export type ManualAct = 'j' | 'k' | 'l' | 'u' | 'i' | 'o' | 'h';

/** Segurar o ataque por esse tempo (s) e soltar = golpe carregado. */
export const CHARGE_T = 0.35;
/** Janela (ms) do toque duplo na direção (correr) e do J+K juntos (lançador). */
export const DOUBLE_TAP_MS = 260;
export const CHORD_MS = 100;
/** Depois de soltar a corrida, por quanto tempo (ms) o J ainda sai como investida. */
export const RUN_GRACE_MS = 150;
/** Segurar H por esse tempo (s) = troca líder/parceiro; soltar antes = assist. */
export const SWAP_HOLD = 0.4;

export interface ManualPad {
  destroy(): void;
  /** -1..1; zero com modal, diálogo, puzzle ou campo de texto focado */
  axes(): { x: number; y: number };
  /** um press (não o repeat). Some se a tela não pode receber o golpe. */
  take(a: ManualAct): boolean;
  /** tem tecla de golpe ainda não lida (não consome) */
  pressed(): boolean;
  /** descarta presses ainda não lidos (vasculhar, baú, modal) */
  flush(): void;
  /** tecla de golpe segurada agora */
  held(a: ManualAct): boolean;
  /** foi apertada há menos de `ms` (lida ou não) — J+K juntos */
  recent(a: ManualAct, ms: number): boolean;
  /** segundos que o J está segurado (0 = solto) */
  chargeT(): number;
  /** soltou o J depois de segurar ≥ CHARGE_T: devolve true uma vez (golpe carregado) */
  takeCharge(): boolean;
  /** soltura carregada esperando (não consome) */
  charged(): boolean;
  /** correndo (toque duplo): -1, 0 ou 1 */
  run(): -1 | 0 | 1;
  /** alimenta uma tecla sintética (pad de toque / gamepad) */
  feed(key: string, down: boolean): void;
  /** duração (s) da última soltura carregada (nível 2 da carga) */
  chargeDur(): number;
  /** H: 'tap' (soltou antes de SWAP_HOLD) = assist · 'hold' (segurou SWAP_HOLD) = troca. Uma vez por evento. */
  takeH(): 'tap' | 'hold' | null;
  /** segundos que a tecla está segurada (0 = solta) */
  heldT(a: ManualAct): number;
}

type Steer = 'l' | 'r' | 'u' | 'd';

function steerOf(key: string): Steer | null {
  switch (key.toLowerCase()) {
    case 'a': case 'arrowleft': return 'l';
    case 'd': case 'arrowright': return 'r';
    case 'w': case 'arrowup': return 'u';
    case 's': case 'arrowdown': return 'd';
    default: return null;
  }
}

function actOf(key: string): ManualAct | null {
  switch (key.toLowerCase()) {
    case 'j': return 'j';
    case 'k': return 'k';
    case 'l': return 'l';
    case 'u': return 'u';
    case 'i': return 'i';
    case 'o': return 'o';
    case 'h': return 'h';
    default: return null;
  }
}

/** Modal, fala, escolha, puzzle ou digitação: o boneco não anda e o golpe não sai. */
export function manualBlocked(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.modal, .xdlg, .xchoice, .xroll')) return true;
  const t = document.activeElement;
  if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return true;
  return false;
}

const PADS = new WeakMap<World, ManualPad>();
export const padOf = (w: World) => PADS.get(w);
export function attachPad(w: World, p: ManualPad): void { PADS.set(w, p); }

/**
 * Estado puro da entrada (sem DOM): testável. `now` em ms.
 * bindManual liga isso no teclado/gamepad; o pad de toque usa feed().
 */
export function makeInput(now: () => number = () => performance.now(), blocked: () => boolean = manualBlocked) {
  const held = new Set<Steer>();
  const acts = new Set<ManualAct>();
  const pending = new Set<ManualAct>();
  const at: Partial<Record<ManualAct, number>> = {};
  let hDown = 0, hFired = false, hTap = false, lastChargeDur = 0;
  const downAt: Partial<Record<ManualAct, number>> = {};
  let jDown = 0, chargeReady = false, run: -1 | 0 | 1 = 0, lastRun: -1 | 0 | 1 = 0, runEnd = -1e9, lastTap: { s: Steer; t: number } | null = null;
  const drop = () => { held.clear(); acts.clear(); pending.clear(); jDown = 0; chargeReady = false; run = 0; hDown = 0; hFired = false; hTap = false; };
  function down(key: string): boolean {
    if (blocked()) { pending.clear(); return false; }
    const s = steerOf(key);
    if (s) {
      if (!held.has(s) && (s === 'l' || s === 'r')) {
        const t = now();
        if (lastTap && lastTap.s === s && t - lastTap.t < DOUBLE_TAP_MS) run = s === 'r' ? 1 : -1;
        lastTap = { s, t };
      }
      held.add(s);
      return true;
    }
    const a = actOf(key);
    if (!a) return false;
    if (acts.has(a)) return true; // repeat do teclado
    acts.add(a); at[a] = now(); downAt[a] = now();
    if (a === 'h') { hDown = now(); hFired = false; return true; } // H não entra na fila de golpes (toque × segurar)
    pending.add(a);
    if (a === 'j') { jDown = now(); chargeReady = false; }
    return true;
  }
  function up(key: string): void {
    const s = steerOf(key);
    if (s) {
      held.delete(s);
      if ((s === 'r' && run === 1) || (s === 'l' && run === -1)) { lastRun = run; runEnd = now(); run = 0; } // folga: J logo depois de soltar ainda é investida
      return;
    }
    const a = actOf(key);
    if (!a) return;
    acts.delete(a);
    if (a === 'h') { if (hDown && !hFired && !blocked()) hTap = true; hDown = 0; hFired = false; return; }
    if (a === 'j' && jDown) { const d = (now() - jDown) / 1000; if (d >= CHARGE_T && !blocked()) { chargeReady = true; lastChargeDur = d; } jDown = 0; }
  }
  const pad: ManualPad = {
    destroy: drop,
    axes() {
      if (blocked()) { pending.clear(); return { x: 0, y: 0 }; }
      const x = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0);
      const y = (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0);
      return { x, y };
    },
    take(a) {
      if (blocked()) { pending.clear(); return false; }
      if (!pending.has(a)) return false;
      pending.delete(a);
      return true;
    },
    pressed() {
      if (blocked()) { pending.clear(); return false; }
      return pending.size > 0 || chargeReady;
    },
    flush() { pending.clear(); chargeReady = false; hTap = false; },
    held: (a) => acts.has(a),
    recent: (a, ms) => at[a] != null && now() - at[a]! <= ms,
    chargeT: () => (jDown ? (now() - jDown) / 1000 : 0),
    takeCharge() { if (!chargeReady || blocked()) return false; chargeReady = false; pending.delete('j'); return true; },
    charged: () => chargeReady,
    run: () => (run !== 0 && held.has(run > 0 ? 'r' : 'l') ? run : now() - runEnd < RUN_GRACE_MS ? lastRun : 0),
    feed(key, isDown) { if (isDown) down(key); else up(key); },
    chargeDur: () => lastChargeDur,
    takeH() {
      if (blocked()) { hTap = false; return null; }
      if (hTap) { hTap = false; return 'tap'; }
      if (hDown && !hFired && (now() - hDown) / 1000 >= SWAP_HOLD) { hFired = true; return 'hold'; }
      return null;
    },
    heldT: (a) => (acts.has(a) && downAt[a] != null ? (now() - downAt[a]!) / 1000 : 0),
  };
  return { pad, down, up, drop };
}

/** Botões do gamepad padrão → tecla do teclado (mesmo caminho do teclado). */
const GP_BTN: [number, string][] = [[0, 'k'], [2, 'j'], [1, 'l'], [3, 'u'], [5, 'i'], [4, 'o'], [7, 'h'], [12, 'arrowup'], [13, 'arrowdown'], [14, 'arrowleft'], [15, 'arrowright']];

/** `now` = relógio da entrada (ms): o engine passa o do replay.ts (virtual no passo fixo, performance.now no jogo normal). */
export function bindManual(now?: () => number): ManualPad {
  const inp = makeInput(now);
  const onKey = (e: KeyboardEvent) => {
    if (e.type === 'keyup') { inp.up(e.key); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // espaço não golpeia; só não deixa a página rolar nem apertar o botão focado
    if (e.key === ' ') { e.preventDefault(); return; }
    if (steerOf(e.key) || actOf(e.key)) {
      if (e.repeat) { e.preventDefault(); return; }
      if (inp.down(e.key)) e.preventDefault();
    }
  };
  const onVis = () => { if (document.hidden) inp.drop(); };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  window.addEventListener('blur', inp.drop);
  document.addEventListener('visibilitychange', onVis);
  // gamepad: lido 1× por quadro (no axes), só nas bordas (apertou/soltou)
  const gpPrev = new Map<string, boolean>();
  let gpT = 0;
  const pollGp = () => {
    const t = performance.now();
    if (t - gpT < 8) return; gpT = t;
    const gps = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    const gp = gps ? Array.from(gps).find((g) => g && g.connected) : null;
    if (!gp) { if (gpPrev.size) { for (const [k, v] of gpPrev) if (v) inp.up(k); gpPrev.clear(); } return; }
    const now = new Map<string, boolean>();
    for (const [i, k] of GP_BTN) now.set(k, !!gp.buttons[i]?.pressed || now.get(k) === true);
    const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
    if (ax < -0.45) now.set('arrowleft', true);
    if (ax > 0.45) now.set('arrowright', true);
    if (ay < -0.45) now.set('arrowup', true);
    if (ay > 0.45) now.set('arrowdown', true);
    for (const [k, v] of now) { const p = gpPrev.get(k) ?? false; if (v && !p) inp.down(k); else if (!v && p) inp.up(k); gpPrev.set(k, v); }
  };
  const base = inp.pad;
  return {
    ...base,
    axes() { pollGp(); return base.axes(); },
    destroy() {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      window.removeEventListener('blur', inp.drop);
      document.removeEventListener('visibilitychange', onVis);
      inp.drop();
    },
  };
}

/**
 * Pad de toque (só em tela de toque): direcional à esquerda, J/K/L/lançador e U/I/O à direita.
 * Cada botão vira tecla sintética (toque duplo no ← → também corre).
 */
export function mountTouchPad(host: HTMLElement, pad: ManualPad): () => void {
  if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return () => {};
  const el = document.createElement('div');
  el.className = 'xp-touch';
  el.innerHTML = `<div class="xt-dir">${[['arrowup', '▲', 'u'], ['arrowleft', '◀', 'l'], ['arrowright', '▶', 'r'], ['arrowdown', '▼', 'd']].map(([k, t, c]) => `<button type="button" class="${c}" data-k="${k}" aria-label="${k}">${t}</button>`).join('')}</div>
    <div class="xt-act"><button type="button" class="j" data-k="j">J</button><button type="button" class="k" data-k="k">PULO</button><button type="button" class="l" data-k="l">ESQ</button><button type="button" class="jk" data-k="j+k">LANÇA</button>
    <button type="button" class="jl" data-k="j+l">ÚNICO</button><button type="button" class="h" data-k="h">H</button>
    <button type="button" class="s" data-k="u">U</button><button type="button" class="s" data-k="i">I</button><button type="button" class="s" data-k="o">O</button></div>`;
  host.appendChild(el);
  const keysOf = (b: HTMLElement) => (b.dataset.k ?? '').split('+');
  const on = (e: PointerEvent) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b) return;
    e.preventDefault();
    const d = e.type === 'pointerdown';
    if (d) b.setPointerCapture?.(e.pointerId);
    b.classList.toggle('on', d);
    for (const k of keysOf(b)) pad.feed(k, d);
  };
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, on as EventListener);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => el.remove();
}

const SPEC = ['U', 'I', 'O'] as const;

/** Faixa curta da luta. Some no automático (o engine nem cria o elemento). */
export function manualKeysHtml(
  slots: { nome: string; pronto: number }[],
  interact: string | null,
  cap: number,
  focus = 100,
  cost = 0,
  kit = false,
): string {
  const j = interact
    ? `<span class="hot"><kbd>J</kbd> ${esc(interact)}</span>`
    : `<span><kbd>J</kbd> ataque (segura: carregado)</span>`;
  const on = slots.slice(0, SPEC.length).map((g, i) => {
    const c = (g as { cost?: number }).cost ?? cost;
    const cls = g.pronto >= 1 && focus >= c ? '' : 'wait';
    return `<span class="${cls}"><kbd>${SPEC[i]}</kbd> ${esc(g.nome)}</span>`;
  }).join('');
  const vazio = slots.length < cap
    ? `<span class="wait">${slots.length ? 'slot vazio: equipa em Golpes, no Hub' : 'equipa em Golpes, no Hub'}</span>`
    : '';
  const dupla = kit ? '<span><kbd>J</kbd>+<kbd>L</kbd> único</span><span><kbd>H</kbd> assist (segura: troca)</span>' : '';
  return `<span><kbd>WASD</kbd> andar · 2× correr</span>${j}<span><kbd>K</kbd> pulo (↓+J mergulho)</span><span><kbd>J</kbd>+<kbd>K</kbd> lançador</span><span><kbd>L</kbd> esquiva</span>${dupla}${on}${kit ? '' : vazio}`;
}
