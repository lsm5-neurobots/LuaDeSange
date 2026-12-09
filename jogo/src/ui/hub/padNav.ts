// Controle no Hub (padrão Xbox): d-pad/analógico anda entre os botões (foco espacial), A aperta, B fecha o modal,
// LB/RB trocam o personagem em foco, LT/RT trocam de aba, Start abre a Expedição. Chamado pelo loop do Hub.
import { navFrom } from './golpes';

export interface PadAcoes { ciclo(d: 1 | -1): void; aba(d: 1 | -1): void; expedicao(): void }

const SEL = 'button:not(:disabled), input:not(:disabled), [data-gnav]:not(:disabled)';
const BTN = { A: 0, B: 1, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

let antes: boolean[] = [];
let rep = 0, dirAnt: 'l' | 'r' | 'u' | 'd' | null = null;

function pad(): Gamepad | null {
  try { return [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected) ?? null; } catch { return null; }
}

/** Uma passada (chame a cada quadro com o dt em segundos). */
export function padTick(dt: number, root: HTMLElement, a: PadAcoes): void {
  const g = pad();
  if (!g) { antes = []; return; }
  const now = g.buttons.map((b) => b.pressed || b.value > 0.5);
  const down = (i: number) => !!now[i] && !antes[i];
  const modal = document.querySelector<HTMLElement>('.modal');
  const alvo = modal ?? root;
  // direção: d-pad ou analógico, com repetição
  const ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0;
  const d = now[BTN.LEFT] || ax < -0.55 ? 'l' : now[BTN.RIGHT] || ax > 0.55 ? 'r' : now[BTN.UP] || ay < -0.55 ? 'u' : now[BTN.DOWN] || ay > 0.55 ? 'd' : null;
  if (d) {
    rep -= dt;
    if (d !== dirAnt || rep <= 0) {
      const at = document.activeElement as HTMLElement | null;
      navFrom(alvo, at && alvo.contains(at) ? at : null, d, SEL);
      (document.activeElement as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      rep = d === dirAnt ? 0.12 : 0.35;
    }
  }
  dirAnt = d;
  if (down(BTN.A)) { const at = document.activeElement as HTMLElement | null; if (at && alvo.contains(at) && at !== document.body) at.click(); }
  if (down(BTN.B) && modal) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  if (!modal) {
    if (down(BTN.LB)) a.ciclo(-1);
    if (down(BTN.RB)) a.ciclo(1);
    if (down(BTN.LT)) a.aba(-1);
    if (down(BTN.RT)) a.aba(1);
    if (down(BTN.START)) a.expedicao();
  }
  antes = now;
}
