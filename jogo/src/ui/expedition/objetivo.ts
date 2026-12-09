// HUD dos encontros (mapas com rota): banner de entrada da arena no estilo Cosmic Invasion (faixa inclinada que entra
// pela esquerda com o título e o tipo) + linha de objetivo no topo (texto, barra de vida do alvo / tempo / progresso)
// + dica curta (sala secreta, arma do cenário). Lê expedition/encontros.objetivoHud(w) e só escreve no DOM quando muda.
import './objetivo.css';
import type { ObjetivoView } from '../../expedition/encontros';

export interface ObjetivoUi { update(v: ObjetivoView | null): void; destroy(): void }

export function mountObjetivo(stage: HTMLElement): ObjetivoUi {
  const ban = document.createElement('div');
  ban.className = 'xp-encban'; ban.setAttribute('aria-live', 'polite');
  ban.innerHTML = '<small></small><b></b>';
  const obj = document.createElement('div');
  obj.className = 'xp-obj'; obj.setAttribute('aria-live', 'off');
  obj.innerHTML = '<span class="t"></span><em class="tm"></em><div class="bar"><i></i></div><span class="x"></span>';
  const dica = document.createElement('div');
  dica.className = 'xp-encdica'; dica.setAttribute('aria-live', 'polite');
  stage.append(ban, obj, dica);
  const $ = (el: Element, s: string) => el.querySelector(s) as HTMLElement;
  let lastN = 0, hideT: ReturnType<typeof setTimeout> | null = null;
  const memo = new Map<HTMLElement, string>();
  const put = (el: HTMLElement, k: string, v: string) => { if (memo.get(el) === k + v) return; memo.set(el, k + v); if (k === 't') el.textContent = v; else if (k === 'w') el.style.width = v; else if (k === 'c') el.style.background = v; else el.className = v; };
  return {
    update(v) {
      if (!v) { put(obj, 'cls', 'xp-obj'); put(dica, 'cls', 'xp-encdica'); return; }
      const T = v.titulo;
      if (T.n !== lastN && T.texto) {
        lastN = T.n;
        $(ban, 'small').textContent = T.sub; $(ban, 'b').textContent = T.texto;
        ban.className = 'xp-encban ' + T.cls; void ban.offsetWidth; ban.classList.add('on');
        if (hideT) clearTimeout(hideT);
        hideT = setTimeout(() => ban.classList.remove('on'), 2100);
      }
      const o = v.obj;
      if (o && (o.texto || o.extra)) {
        put(obj, 'cls', 'xp-obj on' + (o.alerta ? ' alerta' : '') + (o.barra != null ? ' tem-bar' : ''));
        put($(obj, '.t'), 't', o.texto);
        put($(obj, '.tm'), 't', o.tempo != null ? `${Math.ceil(o.tempo)}s` : '');
        if (o.barra != null) { put($(obj, '.bar i'), 'w', (Math.max(0, Math.min(1, o.barra)) * 100).toFixed(1) + '%'); put($(obj, '.bar i'), 'c', o.barraCor ?? '#ffd23f'); }
        put($(obj, '.x'), 't', o.extra ?? '');
      } else put(obj, 'cls', 'xp-obj');
      if (v.dica) { put(dica, 't', v.dica); put(dica, 'cls', 'xp-encdica on'); } else put(dica, 'cls', 'xp-encdica');
    },
    destroy() { if (hideT) clearTimeout(hideT); ban.remove(); obj.remove(); dica.remove(); },
  };
}
