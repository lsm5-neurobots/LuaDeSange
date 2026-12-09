// Criação do personagem: mesmo palco do Hub (herói grande à esquerda) e o editor de aparência à direita.
import './hub.css';
import './create.css';
import type { Screen } from '../../core/router';
import { go } from '../../core/router';
import { startLoop, type Loop } from '../../core/loop';
import { h, esc } from '../../core/dom';
import { heroArt } from '../../art/sprites';
import { G, addLog, mutate, startNewGame, type HeroCfg } from '../../game/state';
import { HubStage } from '../hub/stage';
import { hubBackdropURL } from '../hub/backdrop';
import { heroDefault, heroOptsHtml, heroRandom } from '../hub/heroEditor';

export function createScreen(): Screen {
  let loop: Loop | null = null, stage: HubStage | null = null;

  return {
    mount(root) {
      try { G(); } catch { startNewGame(); }
      let cfg: HeroCfg = heroDefault('Sobrevivente');

      const el = h(`<section class="hub cr" aria-label="Criação do personagem">
        <div class="hb-bg" style="background-image:url(${hubBackdropURL()})" aria-hidden="true"></div>
        <div class="hb-vig" aria-hidden="true"></div>
        <header class="hb-top"><div class="hb-logo">LUA DE <b>SANGUE</b></div></header>
        <main class="hb-main">
          <section class="hb-left">
            <div class="hb-id"><div class="hb-kick"><span class="hb-you">Noite 1</span>Seu personagem</div>
              <h1 class="hb-name" id="crName">Sobrevivente</h1></div>
            <div class="hb-stagebox"><div class="hb-glow" aria-hidden="true"></div></div>
            <div></div>
          </section>
          <section class="hb-right">
            <div class="hb-tabs"><span class="hb-tab" aria-selected="true"><span>Quem vai sair?</span></span></div>
            <div class="hb-pane"><div class="hb-panein">
              <div class="cr-aviso" role="note"><b>Capriche!</b><span>Esse é o seu personagem na noite. Dá para mudar o visual depois, na aba Visual do Hub.</span></div>
              <section class="hb-sec">
                <label class="he-g"><span class="lbl">Nome</span><input type="text" id="nome" maxlength="16" value="Sobrevivente" autocomplete="off"></label>
                <div class="he-opts" id="opts"></div>
              </section>
            </div></div>
            <footer class="hb-foot">
              <button class="btn ghost" type="button" id="rand">Aleatório</button>
              <button class="hb-cta" type="button" id="enter"><span class="hb-cta-k">Começar</span><span class="hb-cta-sub">Dá para mudar o visual depois</span></button>
            </footer>
          </section>
        </main>
      </section>`);
      root.appendChild(el);

      const st = new HubStage(el.querySelector('.hb-stagebox') as HTMLElement);
      stage = st;
      const nome = el.querySelector<HTMLInputElement>('#nome')!, opts = el.querySelector('#opts')!, title = el.querySelector('#crName')!;
      const sync = () => {
        opts.innerHTML = heroOptsHtml(cfg);
        st.setCast({ lead: heroArt(cfg), partner: null, pet: null, key: { lead: JSON.stringify(cfg), partner: '', pet: '' } });
      };
      sync();

      nome.addEventListener('input', () => { title.textContent = nome.value.trim() || 'Sobrevivente'; });
      opts.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-hk]');
        if (!b) return;
        cfg = { ...cfg, [b.dataset.hk!]: b.dataset.hv! };
        sync();
      });
      el.querySelector('#rand')!.addEventListener('click', () => { cfg = heroRandom(cfg.nome); sync(); });
      el.querySelector('#enter')!.addEventListener('click', () => criar((nome.value || 'Sobrevivente').trim().slice(0, 16) || 'Sobrevivente'));
      const criar = (n: string) => {
        mutate((s) => {
          s.hero = { ...cfg, nome: n };
          s.heroLv = 1; s.heroXp = 0;
          s.lider = 'hero';
          addLog(s, `<b>${esc(n)}</b> saiu do esconderijo. A primeira noite começou.`);
        });
        go('hub');
      };

      loop = startLoop((dt) => { st.update(dt); st.draw(); });
    },
    unmount() { loop?.stop(); loop = null; stage?.dispose(); stage = null; },
  };
}
