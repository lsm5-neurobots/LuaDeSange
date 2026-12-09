// Boot: carrega arte e save, registra telas, abre a landing.
import './ui/styles.css';
import './ui/widgets/toast';
import { artReady, initArt } from './art/legacy';
import { initFrameStore, frameStore } from './art/frameStore';
import { preloadIcons } from './art/items';
import { go, register } from './core/router';
import { loadGame } from './game/state';
import { consumirRedirectGoogle, temSessao } from './services/authEstado';
import { prepararRede } from './services/rede';
import { landingScreen } from './ui/screens/landing';
import { loginScreen } from './ui/screens/login';
import { createScreen } from './ui/screens/create';
import { hubScreen } from './ui/screens/hub';
import { expeditionScreen } from './ui/screens/expedition';
import { initDebugClock } from './game/worldClock';
import { DEBUG } from './core/debug';

// debug/E2E (só no dev): ?relogio=<ms|ISO> · ?hora=HH (mundo) · ?horalocal=HH / ?lua=1|0 (Lua de Sangue 18–24h) · ?clima=chuva|tempestade|neblina|nublado|limpo
if (DEBUG) initDebugClock(location.search);

async function boot() {
  try { await prepararRede(); }
  catch (e) {
    document.getElementById('app')!.innerHTML = `<p style="padding:24px">Não consegui falar com o Firebase. Confira o .env e se os emuladores estão no ar.<br><code>${String(e instanceof Error ? e.message : e)}</code></p>`;
    return;
  }
  if (!artReady()) {
    document.getElementById('app')!.innerHTML = '<p style="padding:24px">Não consegui carregar a arte (public/art). Rode <code>npm run art</code>.</p>';
    return;
  }
  initArt();
  await Promise.all([loadGame(), initFrameStore()]); // cache persistente de quadros (opcional; sem storage segue sem)
  await Promise.race([preloadIcons(), new Promise((r) => setTimeout(r, 1500))]); // ícones já feitos
  // telas em escala padrão dos sprites (a expedição usa a própria, em alta resolução)
  const std = <T,>(f: () => T) => () => { initArt(); return f(); };
  register('landing', std(landingScreen));
  register('login', loginScreen);
  register('create', std(createScreen));
  register('hub', std(hubScreen));
  register('expedition', expeditionScreen);
  const voltouDoGoogle = consumirRedirectGoogle();
  if (voltouDoGoogle && temSessao()) {
    const { irParaJogo } = await import('./services/sessao');
    irParaJogo();
    return;
  }
  go(voltouDoGoogle ? 'login' : 'landing');
}

void boot();

// ganchos de teste/depuração (só dev ou build de teste: ver core/debug.ts)
import * as state from './game/state';
import * as router from './core/router';
import * as team from './game/team';
import * as clock from './game/worldClock';
if (DEBUG) (window as any).__lds = { state, router, team, clock, frameStore };
