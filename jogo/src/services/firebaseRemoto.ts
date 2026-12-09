// Auth (e-mail/senha ou Google) e o save do jogador em users/{uid}. O cliente grava o próprio save (rules checam dono e forma).
// Com Firebase configurado não entra anônimo: sem usuário, a tela de login assume a sessão.
import { getApp, getApps, initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, getRedirectResult,
  GoogleAuthProvider, onAuthStateChanged, setPersistence, signInWithEmailAndPassword, signInWithPopup,
  signInWithRedirect, signOut, type Auth, type User,
} from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { definirOffsetServidor, esquecerOffsetServidor, relogioMedido } from './relogioServidor';
import {
  cancelarRedirectGoogle, codigoAuth, definirConta, definirSessao, guardarErroAuth, marcarRedirectGoogle, mensagemAuth,
} from './authEstado';
import { definirModoRemoto, instalarApi, type Account, type Api } from './api';

const env = import.meta.env;
const EMULADOR = env.VITE_FIREBASE_EMULATORS === '1';

let auth: Auth;
let db: Firestore;
let uid = '';
let gravando: Promise<void> = Promise.resolve();
let pendente: unknown = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let relogioTimer: ReturnType<typeof setInterval> | null = null;
/** Mede o relógio do servidor de novo a cada tanto (deriva do relógio do aparelho). */
const RELOGIO_PERIODO_MS = 10 * 60_000;

const apiSemSessao: Api = {
  async account(): Promise<Account> { return { id: '', nome: 'Sobrevivente', anonimo: false }; },
  async loadSave() { return null; },
  async writeSave() { /* sem sessão não grava o save local por cima da conta */ },
  async clearSave() { /* sem sessão não há save remoto */ },
};

function cfg() {
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || undefined,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
  };
}

function exigirAuth(): Auth {
  if (!auth) throw new Error('Firebase não está ligado.');
  return auth;
}

/** Grava o save no Firestore em fila (1 escrita por vez, a mais nova vence; junta rajadas de 400 ms). */
function agendarGravacao(id: string, data: unknown): void {
  pendente = JSON.parse(JSON.stringify(data));
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    const dados = pendente as Record<string, unknown>;
    pendente = null;
    gravando = gravando.then(async () => {
      if (uid !== id) return;
      await setDoc(doc(db, 'users', id), comTempoServidor(dados));
      if (!relogioMedido()) void medirRelogio(id); // conta nova: o doc acabou de nascer, já dá para medir
    }).catch((e) => {
      console.warn('[save] não gravou no Firestore', e);
      // energia recusada pelas rules (relógio do aparelho fora): mede o servidor de novo para a próxima gravação acertar
      if ((e as { code?: string })?.code === 'permission-denied') void medirRelogio(id);
    });
  }, 400);
}

/** A energia vai com `t` = serverTimestamp(): as rules conferem com request.time (o save já foi rebaseado em save()). */
function comTempoServidor(dados: Record<string, unknown>): Record<string, unknown> {
  const e = dados.energia as Record<string, unknown> | undefined;
  return e && typeof e === 'object' ? { ...dados, energia: { ...e, t: serverTimestamp() } } : dados;
}

/**
 * Offset servidor − aparelho: grava `relogio` = serverTimestamp() no próprio doc (merge, não toca no save) e lê de
 * volta. Só com o doc existente (as rules validam o doc inteiro). Erros deixam o offset anterior.
 */
async function medirRelogio(id: string): Promise<void> {
  const ref = doc(db, 'users', id);
  try {
    await gravando;
    const snap0 = await getDoc(ref);
    if (!snap0.exists() || uid !== id) return;
    const t0 = Date.now();
    await setDoc(ref, { relogio: serverTimestamp() }, { merge: true });
    const t1 = Date.now();
    const snap = await getDoc(ref);
    const ts = snap.get('relogio') as { toMillis?: () => number } | undefined;
    if (uid === id && ts?.toMillis) definirOffsetServidor(ts.toMillis() - (t0 + t1) / 2);
  } catch (e) {
    console.warn('[relogio] não mediu o servidor', e);
  }
}
function ligarRelogio(id: string): void {
  if (relogioTimer) clearInterval(relogioTimer);
  relogioTimer = setInterval(() => { if (uid === id) void medirRelogio(id); }, RELOGIO_PERIODO_MS);
}
function desligarRelogio(): void {
  if (relogioTimer) clearInterval(relogioTimer);
  relogioTimer = null;
  esquecerOffsetServidor();
}

/** Descarta escrita pendente (ao sair da conta). */
function soltarGravacao(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  pendente = null;
}

function nomeDe(user: User): string {
  const email = user.email?.split('@')[0]?.trim();
  return user.displayName?.trim() || email || 'Sobrevivente';
}

async function assumir(user: User): Promise<void> {
  if (user.isAnonymous) return;
  if (uid === user.uid) return;
  soltarGravacao();
  const id = user.uid;
  uid = id;
  const nome = nomeDe(user);
  instalarApi({
    async account(): Promise<Account> { return { id, nome, anonimo: false }; },
    async loadSave() {
      const snap = await getDoc(doc(db, 'users', id));
      if (snap.exists()) await medirRelogio(id); // a energia do save carregado já usa o relógio do servidor
      return snap.exists() ? snap.data() : null;
    },
    async writeSave(data) { agendarGravacao(id, data); },
    async clearSave() {
      soltarGravacao();
      await gravando;
      await deleteDoc(doc(db, 'users', id));
    },
  });
  definirSessao(true);
  definirConta({ email: user.email ?? '', nome, google: user.providerData.some((p) => p.providerId === 'google.com') });
  definirModoRemoto(true);
  ligarRelogio(id);
}

function semSessao(): void {
  soltarGravacao();
  desligarRelogio();
  uid = '';
  definirSessao(false);
  definirModoRemoto(false);
  instalarApi(apiSemSessao);
}

export async function ligarFirebase(): Promise<void> {
  const app = getApps().length ? getApp() : initializeApp(cfg());
  auth = getAuth(app);
  auth.languageCode = 'pt';
  db = getFirestore(app);

  if (EMULADOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  } else if (env.VITE_FIREBASE_APPCHECK_SITE_KEY) {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(env.VITE_FIREBASE_APPCHECK_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  }

  try { await setPersistence(auth, browserLocalPersistence); } catch { /* o SDK fica na persistência padrão */ }

  let redirectUser: User | null = null;
  try {
    const redirect = await getRedirectResult(auth);
    redirectUser = redirect?.user ?? null;
    if (redirectUser) guardarErroAuth(null);
  } catch (e) {
    guardarErroAuth(mensagemAuth(e));
  }

  const primeiro = await new Promise<User | null>((resolve, reject) => {
    const off = onAuthStateChanged(auth, (user) => { off(); resolve(user); }, reject);
  });

  const atual = (redirectUser && !redirectUser.isAnonymous ? redirectUser : null)
    ?? (primeiro && !primeiro.isAnonymous ? primeiro : null);

  if (atual && await contaAindaExiste(atual)) await assumir(atual);
  else semSessao();
}

/** A sessão guardada no aparelho pode ser de uma conta apagada ou desativada no Firebase: confere no servidor antes de entrar. */
async function contaAindaExiste(user: User): Promise<boolean> {
  try {
    await user.reload();
    return true;
  } catch (e) {
    const code = codigoAuth(e);
    const morta = code === 'auth/user-not-found' || code === 'auth/user-disabled'
      || code === 'auth/user-token-expired' || code === 'auth/invalid-user-token';
    if (!morta) return true; // sem rede: segue com a sessão guardada
    try { await signOut(exigirAuth()); } catch { /* a sessão já não vale */ }
    return false;
  }
}

/** Sessão anônima antiga não é conta. Sai antes do login real para não misturar o uid. */
async function sairAnonimo(): Promise<void> {
  if (auth?.currentUser?.isAnonymous) {
    try { await signOut(auth); } catch { /* o sign-in seguinte troca o usuário */ }
  }
}

export async function entrarComEmail(email: string, senha: string): Promise<void> {
  const a = exigirAuth();
  await sairAnonimo();
  const cred = await signInWithEmailAndPassword(a, email.trim(), senha);
  await assumir(cred.user);
}

export async function registrarComEmail(email: string, senha: string): Promise<void> {
  const a = exigirAuth();
  await sairAnonimo();
  const cred = await createUserWithEmailAndPassword(a, email.trim(), senha);
  await assumir(cred.user);
}

export async function entrarComGoogle(): Promise<'popup' | 'redirect'> {
  const a = exigirAuth();
  await sairAnonimo();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(a, provider);
    await assumir(cred.user);
    return 'popup';
  } catch (e) {
    const code = codigoAuth(e);
    if (code !== 'auth/popup-blocked' && code !== 'auth/operation-not-supported-in-this-environment') throw e;
    marcarRedirectGoogle();
    try {
      await signInWithRedirect(a, provider);
    } catch (err) {
      cancelarRedirectGoogle();
      throw err;
    }
    return 'redirect';
  }
}

/** Encerra a sessão no Firebase. Espera a última gravação antes do signOut. */
export async function sairConta(): Promise<void> {
  if (timer && pendente && uid) {
    const id = uid, dados = pendente as Record<string, unknown>;
    soltarGravacao();
    gravando = gravando.then(() => setDoc(doc(db, 'users', id), comTempoServidor(dados))).catch(() => {});
  }
  try { await gravando; } catch { /* segue saindo */ }
  uid = '';
  desligarRelogio();
  try {
    if (auth) await signOut(auth);
  } finally {
    definirSessao(false);
    definirModoRemoto(false);
    instalarApi(apiSemSessao);
  }
}
