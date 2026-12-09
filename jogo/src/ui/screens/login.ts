// Entrar ou registrar (e-mail/senha ou Google) antes do jogo, só quando o Firebase está configurado.
import './login.css';
import type { Screen } from '../../core/router';
import { go } from '../../core/router';
import { h } from '../../core/dom';
import { hasGame, startNewGame } from '../../game/state';
import { authExigida, consumirErroAuth, mensagemAuth, temSessao } from '../../services/authEstado';
import { entrarComEmail, entrarComGoogle, registrarComEmail } from '../../services/firebaseRemoto';
import { seguirAposAuth } from '../../services/sessao';

type Modo = 'entrar' | 'registrar';

function validar(email: string, senha: string, registrar: boolean): string | null {
  if (!email) return 'Digite o e-mail.';
  if (!email.includes('@') || email.startsWith('@') || email.endsWith('@')) return 'E-mail inválido.';
  if (!senha) return 'Digite a senha.';
  if (registrar && senha.length < 6) return 'Senha fraca. Use pelo menos 6 caracteres.';
  return null;
}

export function loginScreen(): Screen {
  let vivo = true;
  let modo: Modo = 'entrar';
  let ocupado = false;

  function seguirLocal(): void {
    if (hasGame()) go('hub');
    else { startNewGame(); go('create'); }
  }

  return {
    mount(root) {
      if (!authExigida()) { seguirLocal(); return; }
      const erroInicial = consumirErroAuth();
      if (temSessao()) {
        root.replaceChildren(h(`<section class="screen login" aria-label="Entrar"><p class="login-espera">Entrando…</p></section>`));
        void seguirAposAuth().catch((e) => {
          if (!vivo) return;
          desenhar(root, mensagemAuth(e));
        });
        return;
      }
      desenhar(root, erroInicial);
    },
    unmount() { vivo = false; },
  };

  function desenhar(root: HTMLElement, erro: string | null): void {
    root.replaceChildren(h(`<section class="screen login" aria-label="Entrar">
      <div class="login-card">
        <p class="eyebrow">Lua de Sangue</p>
        <h1 id="loginTitulo">Entrar</h1>
        <p class="lead" id="loginLead">Entre para guardar seu progresso.</p>
        <div class="login-modos" role="tablist" aria-label="Entrar ou registrar">
          <button type="button" id="modoEntrar" role="tab" aria-selected="true">Entrar</button>
          <button type="button" id="modoRegistrar" role="tab" aria-selected="false">Registrar</button>
        </div>
        <form class="login-form" id="loginForm" novalidate>
          <div class="login-field">
            <label class="lbl" for="loginEmail">E-mail</label>
            <input id="loginEmail" name="email" type="email" inputmode="email" autocomplete="username" spellcheck="false" required>
          </div>
          <div class="login-field">
            <label class="lbl" for="loginSenha">Senha</label>
            <input id="loginSenha" name="password" type="password" autocomplete="current-password" required>
          </div>
          <p class="login-erro" id="loginErro" role="alert" hidden></p>
          <button class="btn big" type="submit" id="loginEnviar">Entrar</button>
        </form>
        <p class="login-ou">ou</p>
        <button class="login-google" type="button" id="loginGoogle"><svg class="login-g" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span id="loginGoogleTx">Continuar com o Google</span></button>
        <p class="login-nota">Conta nova do Google também entra por aqui.</p>
        <button class="login-voltar" type="button" id="loginVoltar">Voltar</button>
      </div>
    </section>`));

    const titulo = root.querySelector<HTMLElement>('#loginTitulo')!;
    const lead = root.querySelector<HTMLElement>('#loginLead')!;
    const form = root.querySelector<HTMLFormElement>('#loginForm')!;
    const email = root.querySelector<HTMLInputElement>('#loginEmail')!;
    const senha = root.querySelector<HTMLInputElement>('#loginSenha')!;
    const enviar = root.querySelector<HTMLButtonElement>('#loginEnviar')!;
    const google = root.querySelector<HTMLButtonElement>('#loginGoogle')!;
    const googleTx = root.querySelector<HTMLElement>('#loginGoogleTx')!;
    const erroEl = root.querySelector<HTMLElement>('#loginErro')!;
    const tabEntrar = root.querySelector<HTMLButtonElement>('#modoEntrar')!;
    const tabRegistrar = root.querySelector<HTMLButtonElement>('#modoRegistrar')!;

    const mostrar = (msg: string | null) => {
      erroEl.hidden = !msg;
      erroEl.textContent = msg ?? '';
    };
    const travar = (on: boolean) => {
      ocupado = on;
      enviar.disabled = on;
      google.disabled = on;
      tabEntrar.disabled = on;
      tabRegistrar.disabled = on;
      email.disabled = on;
      senha.disabled = on;
    };
    const pintarModo = () => {
      const registrar = modo === 'registrar';
      tabEntrar.setAttribute('aria-selected', String(!registrar));
      tabRegistrar.setAttribute('aria-selected', String(registrar));
      titulo.textContent = registrar ? 'Criar conta' : 'Entrar';
      lead.textContent = registrar
        ? 'E-mail e senha novos. Seu progresso fica nesta conta.'
        : 'Entre para guardar seu progresso.';
      enviar.textContent = registrar ? 'Criar conta' : 'Entrar';
      senha.autocomplete = registrar ? 'new-password' : 'current-password';
      email.autocomplete = registrar ? 'email' : 'username';
    };

    mostrar(erro);
    pintarModo();
    email.focus();

    tabEntrar.addEventListener('click', () => { if (ocupado) return; modo = 'entrar'; mostrar(null); pintarModo(); });
    tabRegistrar.addEventListener('click', () => { if (ocupado) return; modo = 'registrar'; mostrar(null); pintarModo(); });
    root.querySelector('#loginVoltar')!.addEventListener('click', () => { if (!ocupado) go('landing'); });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (ocupado || !vivo) return;
      const end = email.value.trim();
      const problema = validar(end, senha.value, modo === 'registrar');
      if (problema) { mostrar(problema); return; }
      mostrar(null);
      travar(true);
      enviar.textContent = modo === 'registrar' ? 'Criando conta…' : 'Entrando…';
      void (async () => {
        try {
          if (modo === 'registrar') await registrarComEmail(end, senha.value);
          else await entrarComEmail(end, senha.value);
        } catch (e) {
          if (!vivo) return;
          mostrar(mensagemAuth(e));
          travar(false);
          pintarModo();
          return;
        }
        try {
          await seguirAposAuth();
        } catch {
          if (!vivo) return;
          mostrar('Entrei, mas não consegui buscar o seu progresso.');
          travar(false);
          pintarModo();
        }
      })();
    });

    google.addEventListener('click', () => {
      if (ocupado || !vivo) return;
      mostrar(null);
      travar(true);
      googleTx.textContent = 'Abrindo o Google…';
      void (async () => {
        try {
          const via = await entrarComGoogle();
          if (via === 'redirect' || !vivo) return;
        } catch (e) {
          if (!vivo) return;
          mostrar(mensagemAuth(e));
          travar(false);
          googleTx.textContent = 'Continuar com o Google';
          return;
        }
        try {
          await seguirAposAuth();
        } catch {
          if (!vivo) return;
          mostrar('Entrei, mas não consegui buscar o seu progresso.');
          travar(false);
          googleTx.textContent = 'Continuar com o Google';
        }
      })();
    });
  }
}
