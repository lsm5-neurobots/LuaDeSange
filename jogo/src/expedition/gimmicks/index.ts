// Registro de gimmicks: a ideia própria de cada mapa (Arena.gimmick = id). O motor de encontros (expedition/encontros)
// chama start ao entrar na arena, tick a cada passo, draw nas camadas 'chao' (antes dos atores) e 'topo' (depois), end
// quando a arena acaba (limpa, falhou ou recuo). Um arquivo por mapa nesta pasta: `registerGimmick('olinda_boneco', {...})`.
// Os arquivos desta pasta são carregados sozinhos (import.meta.glob abaixo) — não precisa importar em lugar nenhum.
//
// Ferramentas prontas para os gimmicks (expedition/encontros/estado.ts): golpeando/alcanca/golpeIds (golpes do squad),
// feriF/feriZ/explosao (dano em squad e zumbis), lentoF/lentoZ, novoProp/tirarProp/golpesNoProp (objetos quebráveis
// desenhados na ordem de profundidade), arteProp (arte por mapa `${mapa}_${nome}` na FX, com reserva procedural),
// avisoFaixa/avisoCirculo/exclama/setaBorda (telegraph), dica/anunciar (HUD). Conte cada uso do gimmick com g.usar():
// vira MetricasExpedicao.gimmickUsos (desafio 'usarGimmick').
export * from './registro';
import { registerGimmick } from './registro';

// ---------------- exemplo: sino de alerta ----------------
// Um sino no meio da arena; golpear o sino atordoa todos os zumbis da tela por 1,5 s (recarrega em 8 s).
// Serve de modelo: estado em g.st, prop quebrável/golpeável, telegraph, uso contado.
import { golpesNoProp, novoProp, tirarProp, caixa, exclama, type Prop } from '../encontros/estado';

registerGimmick('exemplo_sino', {
  start(w, g) {
    const p = novoProp(w, 'sino', 'sino', (g.x0 + g.x1) / 2, 150, 10, 1e9, (c, cam, pp) => {
      const x = Math.round(pp.x - cam), pronto = (g.st.cd ?? 0) <= 0;
      caixa(c, x - 1, pp.y - 46, 2, 40, '#5e5e78');
      caixa(c, x - 7, pp.y - 52, 14, 10, pronto ? '#ffd23f' : '#8a7a40', '#fff4a0');
      if (pronto) exclama(c, w, pp.x, pp.y - 60, cam);
    });
    g.st.p = p; g.st.cd = 0;
  },
  tick(w, g, dt) {
    const p = g.st.p as Prop;
    g.st.cd = Math.max(0, (g.st.cd ?? 0) - dt);
    if (golpesNoProp(w, p, dt) && g.st.cd <= 0) {
      g.st.cd = 8; g.usar();
      w.fx('burst', 'DÉM!', p.x, p.y - 60); w.shake = 0.2;
      for (const z of w.zs) if (!z.dead && !z.boss && z.x > w.cam - 10 && z.x < w.cam + w.W + 10) z.stun = Math.max(z.stun, 1.5);
    }
  },
  end(w, g) { if (g.st.p) tirarProp(w, g.st.p); },
  hud(_w, g) { return (g.st.cd ?? 0) <= 0 ? 'Golpeie o sino!' : null; },
});

// carrega os gimmicks dos mapas (um arquivo por mapa nesta pasta)
import.meta.glob(['./*.ts', '!./index.ts'], { eager: true });
