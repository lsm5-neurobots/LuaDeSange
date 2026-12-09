// Salas secretas (MapDef.secretas): entrada (parede rachada / porta / grade) no caminho. Abre sozinha quando o
// personagem certo (abre.char) do squad chega perto, ou quando alguém acerta nela o golpe/gancho certo (abre.gancho =
// id do golpe do kit, slot do kit ou id do especial). Elenco errado perto: a dica curta aparece. Dentro: luta curta
// opcional (abre.arena) e o baú secreto. O PRÊMIO do baú é pago em game/desafios.ts (aplicarDesafios): aqui só o id da
// sala entra em metricas.secretas e o baú abre na tela.
import { RS, aliveF, type Fighter, type World } from '../world';
import {
  alcanca, anunciar, arteProp, caixa, dica, encOf, exclama, golpeIds, golpeando, novoProp, tirarProp, type EncWorld, type Prop, type SecretaRun,
} from './estado';

const VERBO = 'abrir baú';

function desenhaEntrada(c: CanvasRenderingContext2D, w: World, cam: number, S: SecretaRun, p: Prop): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y), vis = S.def.visual ?? 'parede';
  const aberta = S.estado !== 'fechada', tr = S.tremT > 0 ? Math.round(Math.sin(w.clock * 60) * 1.5) : 0;
  if (arteProp(c, w, `secreta_${vis}`, aberta ? 1 : 0, x + tr, y, 1, { estado: aberta ? 'aberta' : 'fechada' })) return;
  if (aberta) { caixa(c, x - 13, y - 40, 26, 40, '#0b0610'); c.fillStyle = 'rgba(255,210,63,.25)'; c.fillRect(x - 11, y - 38, 22, 36); return; }
  if (vis === 'porta') {
    caixa(c, x - 12 + tr, y - 40, 24, 40, '#5a3a28', '#7a5a38'); c.fillStyle = '#ffd23f'; c.fillRect(x + 6 + tr, y - 20, 2, 3);
  } else if (vis === 'grade') {
    caixa(c, x - 13 + tr, y - 40, 26, 40, '#1a1420');
    c.fillStyle = '#8a8494'; for (let k = 0; k < 5; k++) c.fillRect(x - 11 + tr + k * 5, y - 40, 2, 40); c.fillRect(x - 13 + tr, y - 30, 26, 2);
  } else {
    caixa(c, x - 14 + tr, y - 40, 28, 40, '#6a5a60', '#8a7a80');
    c.fillStyle = '#170b1c'; // rachaduras
    c.fillRect(x - 6 + tr, y - 34, 1, 8); c.fillRect(x - 5 + tr, y - 26, 4, 1); c.fillRect(x - 2 + tr, y - 26, 1, 10); c.fillRect(x + 3 + tr, y - 18, 6, 1); c.fillRect(x + 6 + tr, y - 30, 1, 12);
  }
}

function desenhaBau(c: CanvasRenderingContext2D, w: World, cam: number, S: SecretaRun, p: Prop): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y), est = S.estado === 'bau' ? 'fechado' : 'abrindo', f = S.estado === 'bau' ? 0 : Math.min(4, Math.floor(S.t * 5));
  const B = w.A.BAU as any;
  let ok = false;
  if (B?.frame) try { const cv = B.frame('raro', est, f, 5), an = B.ANCHOR('raro'); c.drawImage(cv, x - an.ax / RS, y - an.gy / RS, cv.width / RS, cv.height / RS); ok = true; } catch { ok = false; }
  if (!ok && !arteProp(c, w, 'bauSecreto', f, x, y, 1, { estado: est })) {
    caixa(c, x - 12, y - 14, 24, 14, '#7a4a20', '#a06a30'); c.fillStyle = '#ffd23f'; c.fillRect(x - 12, y - 9, 24, 2); c.fillRect(x - 2, y - 11, 4, 5);
    if (S.estado !== 'bau') caixa(c, x - 12, y - 22, 24, 6, '#a06a30', '#ffd23f');
  }
  if (S.estado === 'bau') exclama(c, w, p.x, y - 28, cam);
}

/** Coloca as entradas no caminho da rota (se a posição dos dados cair num trecho pulado, vai pro corredor da área). */
export function montarSecretas(w: World, E: EncWorld): void {
  const AR = w.MAP.AREAS as any[];
  for (const s of w.map.secretas ?? []) {
    const A = AR.find((a) => a.id === s.area);
    let x: number | null = A ? A.x0 + s.pos * A.len : null;
    const dentro = (xx: number) => E.corr.some((c) => xx >= c.de + 60 && xx <= c.ate + w.W - 40);
    if (x == null || !dentro(x)) {
      let ci = E.corr.findIndex((c) => c.def?.areaId === s.area);
      if (ci < 0) ci = w.arenas.findIndex((a, i) => i < E.corr.length && a.area.id === s.area);
      if (ci < 0) ci = Math.max(0, Math.min(E.corr.length - 1, Math.floor(E.corr.length / 2)));
      const c = E.corr[ci];
      if (!c) continue;
      x = c.de + (c.ate + w.W - c.de) * 0.55;
    }
    const S: SecretaRun = { def: s, x, y: 150, estado: 'fechada', dicaT: 0, t: 0, tremT: 0, prop: null };
    const p = novoProp(w, 'secreta', `secreta_${s.visual ?? 'parede'}`, x, 149, 16, 1e9, (c, cam, pp) => desenhaEntrada(c, w, cam, S, pp));
    p.soZumbi = true;
    S.prop = p;
    E.sec.push(S);
  }
}

function abrir(w: World, S: SecretaRun, f: Fighter | null, como: string): void {
  S.estado = 'luta';
  w.shake = Math.max(w.shake, 0.3);
  w.fx('burst', 'ABRIU!', S.x, S.y - 50);
  w.log(`Sala secreta aberta${f ? ` por <b>${f.m.nome}</b>` : ''} (${como})`);
  anunciar(w, 'SALA SECRETA!', S.def.arena ? 'LIMPE A SALA' : 'ACHOU UM BAÚ', 'go');
  if (S.def.arena) iniciarLutaSecreta(w, S);
  else mostrarBau(w, S);
}

let iniciarLutaSecreta: (w: World, S: SecretaRun) => void = () => {};
/** O index injeta o início da luta da sala (evita import circular). */
export function setIniciarLutaSecreta(fn: (w: World, S: SecretaRun) => void): void { iniciarLutaSecreta = fn; }

export function mostrarBau(w: World, S: SecretaRun): void {
  S.estado = 'bau'; S.t = 0;
  const p = novoProp(w, 'bauSecreto', 'bauSecreto', S.x + 26, 166, 12, 1e9, (c, cam, pp) => desenhaBau(c, w, cam, S, pp));
  p.soZumbi = true; p.st.S = S;
}

/** Luta da sala perdida (alvo caiu): sem baú. */
export function perderSala(w: World, S: SecretaRun): void { S.estado = 'perdida'; anunciar(w, 'SALA PERDIDA', 'O BAÚ SUMIU', 'fail'); }

function bauPerto(w: World, f: { x: number; y: number }): Prop | null {
  return encOf(w).props.find((p) => p.kind === 'bauSecreto' && p.st.S.estado === 'bau' && Math.abs(p.x - f.x) < 28 && Math.abs(p.y - f.y) < 22) ?? null;
}
function abrirBau(w: World, p: Prop): void {
  const S = p.st.S as SecretaRun, E = encOf(w);
  S.estado = 'abrindo'; S.t = 0;
  if (!E.met.secretas.includes(S.def.id)) E.met.secretas.push(S.def.id);
  w.fx('burst', 'BAÚ SECRETO!', p.x, p.y - 40);
  w.log(`Baú secreto <b>${S.def.id}</b> aberto (prêmio no fim da expedição)`);
}

/** J perto do baú secreto (manual). */
export function promptSecreta(w: World, f: Fighter, commit: boolean): string | null {
  if (f.down || f !== w.fs[0] || w.phase !== 'walk') return null;
  const p = bauPerto(w, f);
  if (!p) return null;
  if (commit) abrirBau(w, p);
  return VERBO;
}

export function tickSecretas(w: World, dt: number): void {
  const E = encOf(w);
  for (const S of E.sec) {
    S.t += dt;
    if (S.tremT > 0) S.tremT -= dt;
    if (S.dicaT > 0) S.dicaT -= dt;
    if (S.estado === 'abrindo' && S.t > 1) { S.estado = 'feita'; anunciar(w, 'BAÚ SECRETO!', 'PRÊMIO NO FIM DA EXPEDIÇÃO', 'go'); }
    if (S.estado === 'bau' && !w.cfg.manual && w.phase === 'walk') { const L = w.fs[0]; const p = L && !L.down ? bauPerto(w, L) : null; if (p) abrirBau(w, p); }
    if (S.estado !== 'fechada' || w.phase !== 'walk') continue;
    if (S.x < w.cam - 40 || S.x > w.cam + w.W + 40) continue;
    const ab = S.def.abre;
    let perto = false;
    // o personagem certo no squad abre quando o squad chega na entrada (líder ou parceiro: a IA vem atrás do líder e o
    // corredor acaba quando o líder entra na arena, então exigir o parceiro colado deixava a sala passar fechada)
    const dono = ab.char ? aliveF(w).find((f) => !f.guest && f.m.charId === ab.char) ?? null : null;
    for (const f of aliveF(w)) {
      if (f.guest) continue;
      const dx = Math.abs(f.x - S.x);
      if (dx < 50) perto = true;
      if (dono && dx < 50) { w.fx('bubble', 'Deixa comigo!', dono.x, dono.y - 90); abrir(w, S, dono, 'personagem'); break; }
      if (ab.gancho && dx < 120 && golpeando(f) && golpeIds(f).includes(ab.gancho)) { abrir(w, S, f, 'golpe'); break; }
      if (golpeando(f) && alcanca(f, S.x, f.y, 16, 50) && S.tremT <= 0) { S.tremT = 0.35; w.fx('tag', 'TUM', S.x, S.y - 46); if (S.dicaT <= 0) { S.dicaT = 6; dica(w, ab.dica, 3.5); } }
    }
    if (S.estado === 'fechada' && perto && S.dicaT <= 0) { S.dicaT = 8; dica(w, ab.dica, 3.5); }
  }
}

/** Some com os props das salas (fim da expedição). */
export function limparSecretas(w: World): void { for (const S of encOf(w).sec) if (S.prop) tirarProp(w, S.prop); }
