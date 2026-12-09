// Motor de encontros dos mapas redesenhados (MapDef.rota — contrato em data/maps/encontros.ts).
// Com `rota`: a expedição é a sequência de arenas da rota (5–7 + chefe), cada uma com um tipo de encontro
// (horda, defender, sobreviver, ninhos, perseguicao, perigo, elite, chefe), perigos ambientais, gimmick do mapa,
// banner de entrada + objetivo no HUD. Entre arenas, corredor curto (≤ VAO_ROTA px de câmera) com 1 surpresa;
// trecho maior é pulado com um corte rápido de tela. Salas secretas no caminho. Sem `rota`: comportamento antigo
// (só as métricas dos desafios são medidas aqui).
//
// Ganchos chamados pelo director/engine/render: buildRota, startEncontro, tickEncontros, encSegura, encFim,
// pularTrecho, drawEncontros, encPrompt, objetivoHud, naRota, metricasDe.
import { ZOMBIES } from '../../data/zombies';
import { planoCorredores, VAO_ROTA, type CorredorDef } from '../../data/maps/escaramucas';
import { rollArenaLoot } from '../pickups';
import { startEscaramuca } from '../director';
import { aliveZ, type Arena, type Fighter, type World } from '../world';
import { gimmickDe, type GimmickCtx } from '../gimmicks';
import {
  anunciar, arteProp, caixa, encOf, novoEnc, novoProp, syncProps, tirarProp, golpesNoProp,
  type EncWorld, type CorredorRun, type ObjetivoHud, type Prop, type RunArena, type SecretaRun, type TipoDef,
} from './estado';
import { horda } from './horda';
import { defender } from './defender';
import { sobreviver, fugirSumir } from './sobreviver';
import { ninhos } from './ninhos';
import { perseguicao } from './perseguicao';
import { perigo } from './perigo';
import { elite } from './elite';
import { chefe } from './chefe';
import { iniciarPerigos, tickPerigos, drawPerigos, fimPerigos, tickArma, drawArma, promptArma, quebrarComItem, curaSquad } from './perigos';
import { tickElites, drawElites } from './eliteMod';
import { spawnLista, zumbisDaArena } from './ondas';
import { montarSecretas, tickSecretas, promptSecreta, mostrarBau, perderSala, setIniciarLutaSecreta } from './secretas';
import { tickMetricas, metricasDe } from './metricas';
import { gimmicksDaArena, type TipoEncontro } from '../../data/maps/encontros';

export { metricasDe } from './metricas';
export { aplicarElite, ELITE } from './eliteMod';
export { PAPEL_ZUMBI, papeisDe, comPapel } from '../../data/maps/encontros';

/** Caminho longo entre arenas: uma surpresa a mais a cada tantos px de câmera. */
const CADA_SURPRESA = 420;
/** px andando depois da arena (antes da corrida) e antes da próxima arena (depois da corrida) */
const ANDA_ANTES = 460, ANDA_DEPOIS = 820;
/** quanto a costura pode andar pra cair na divisa das regiões */
const FOLGA_COSTURA = 420;

export const TIPOS: Record<TipoEncontro, TipoDef> = { horda, defender, sobreviver, ninhos, perseguicao, perigo, elite, chefe };
const tipoDe = (R: RunArena): TipoDef => TIPOS[R.tipo] ?? horda;

/** Gimmicks cujo cenário é fixo na tela (piso do bonde/da canoa desenhado em coordenadas de tela): câmera travada. */
const CAM_FIXA_GIM = new Set(['lapa_bonde', 'amazonia_canoa']);
/** Câmera travada da arena em curso (engine.fightCam): x da câmera ou null (câmera de luta normal). */
export function camFixa(w: World): number | null {
  const R = w.enc?.run;
  return R && !R.acabou && R.camFixa != null ? R.camFixa : null;
}

// ---------------- montagem da rota ----------------
/** Monta as arenas da rota (substitui buildArenas quando MapDef.rota existe). */
export function buildRota(w: World): void {
  const R = w.map.rota ?? [], AR = w.MAP.AREAS as any[];
  const E: EncWorld = novoEnc(true);
  w.enc = E;
  const byId = (id: string, i: number) => AR.find((a) => a.id === id) ?? AR[Math.min(i, AR.length - 1)];
  const porArea: Record<string, number> = {};
  w.arenas = R.map((d, ri) => {
    const A = byId(d.area, ri), rel = d.pos ?? 0.5;
    const cam = Math.max(A.x0, Math.min(A.x1 - w.W, Math.round(A.x0 + rel * A.len - w.W / 2)));
    const k = (porArea[A.id] = (porArea[A.id] ?? -1) + 1);
    return { cam, area: A, k, list: zumbisDaArena(d), def: d, ri } as Arena;
  });
  // ordem da rota = ordem de jogo (sem reordenar por câmera); escaramuças antigas desligadas
  w.escs = []; w.ei = 0; w.esc = null;
  // entre arenas, sem fade: o squad anda ANDA_ANTES px (termina o que sobrou na tela), cruza a COSTURA (o meio do caminho é
  // cortado; o cenário do destino já aparece à direita dela) e anda ANDA_DEPOIS px até a arena, com surpresas no caminho.
  // A costura vai pra divisa das regiões quando cabe, pra troca de cenário ficar natural.
  const plano = planoCorredores(w.map);
  const KINDS: CorredorDef['surpresa'][] = ['emboscada', 'quebravel', 'emboscada', 'item'];
  for (let i = 0; i + 1 < w.arenas.length; i++) {
    const cur = w.arenas[i], nx = w.arenas[i + 1], len = nx.cam - cur.cam;
    const c: CorredorRun = { def: plano[i] ?? null, de: cur.cam, ate: nx.cam, feito: false };
    if (len > ANDA_ANTES + ANDA_DEPOIS + 120) {
      let X = cur.cam + ANDA_ANTES, Y = nx.cam - ANDA_DEPOIS;
      if (cur.area !== nx.area) {
        const bx = cur.area.x0 + cur.area.len, by = nx.area.x0;
        if (bx >= cur.cam + w.W + 60 && bx <= X + FOLGA_COSTURA) X = bx;
        if (by <= Y && by >= Y - FOLGA_COSTURA && by - X >= 60) Y = by;
      }
      c.de = Y; c.corte = { X, D: Y - X, feito: false };
    }
    const n = Math.floor((c.ate - c.de - VAO_ROTA) / CADA_SURPRESA);
    if (n > 0) {
      const pool = [...(nx.def?.ondas ?? []), ...(cur.def?.ondas ?? [])].flatMap((o) => o.zumbis).filter((k) => ZOMBIES[k] && !ZOMBIES[k].boss);
      c.extras = Array.from({ length: n }, (_, k) => {
        let surpresa = KINDS[(k + i) % KINDS.length];
        if (surpresa === 'emboscada' && !pool.length) surpresa = 'quebravel';
        const list = surpresa === 'emboscada' ? Array.from({ length: 2 + ((k + i) % 2) + (i >= 3 ? 1 : 0) }, (_, z) => pool[(i * 7 + k * 5 + z * 3) % pool.length]) : [];
        return { at: 0.3 + (0.6 * (k + 0.5)) / n, def: { i, areaId: nx.area.id, surpresa, list }, feito: false };
      });
    }
    E.corr.push(c);
  }
  montarSecretas(w, E);
}

/** x está num trecho que o squad percorre (arena ou corredor)? Usado pra filtrar vasculhar/baús nos mapas com rota. */
export function naRota(w: World, x: number): boolean {
  const E = w.enc;
  if (!E?.rota) return true;
  if (w.arenas.some((a) => x >= a.cam + 10 && x <= a.cam + w.W - 10)) return true;
  return E.corr.some((c, i) => (x >= c.de + 30 && x <= c.ate + w.W - 30) || (!!c.corte && x >= (w.arenas[i]?.cam ?? 0) + 30 && x <= c.corte.X - 30));
}

// ---------------- arena ----------------
function novaRun(w: World, def: RunArena['def'], A: Arena | null): RunArena {
  return { def, tipo: def.tipo, arena: A, t: 0, onda: 0, espera: def.ondas.length ? def.ondas[0].atraso ?? 0 : -1, st: {}, dano0: encOf(w).met.dano, perigos: [], gims: [], camFixa: null };
}

function iniciarRun(w: World, R: RunArena, emb: boolean): void {
  const E = encOf(w), T = tipoDe(R), def = R.def;
  E.run = R;
  // arena 'perigo' sem perigo nem gimmick: padrão barril + fogo (com gimmick, o gimmick É o perigo — ex.: olinda_ladeira, pelourinho_trio)
  if (def.tipo === 'perigo' && !def.perigos?.length && !gimmicksDaArena(def).length) R.def = { ...def, perigos: ['barril', 'fogo'] };
  if (def.tipo !== 'chefe') {
    w.phase = 'fight';
    const n = T.nZumbis?.(R) ?? Math.max(1, def.ondas.reduce((a, o) => a + o.zumbis.length, 0));
    rollArenaLoot(w, n, emb ? 0.5 : 1);
  }
  if (def.tipo !== 'chefe') anunciar(w, def.titulo, T.sub, ''); // o chefe anuncia depois da fala do recruta (chefe.ts)
  w.setIA(def.titulo);
  iniciarPerigos(w, R);
  const ids = gimmicksDaArena(R.def);
  R.camFixa = R.arena && (R.def.perigos?.includes('plataformaMovel') || ids.some((id) => CAM_FIXA_GIM.has(id))) ? w.cam : null;
  for (const id of ids) {
    const G = gimmickDe(id);
    if (!G) { w.log(`(gimmick <b>${id}</b> ainda não registrado)`); continue; }
    const g: GimmickCtx = { id, arena: R.def, t: 0, st: {}, x0: w.cam, x1: w.cam + w.W, usar: (n = 1) => { encOf(w).met.gimmickUsos += n; } };
    R.gims.push(g); G.start?.(w, g);
  }
  T.start(w, R);
}

/** Começa a arena da rota (chamado por director.startArena quando Arena.def existe). */
export function startEncontro(w: World, A: Arena): void {
  const def = A.def!;
  iniciarRun(w, novaRun(w, def, A), false);
  w.log(`${A.area.n}·${A.area.short} · <b>${def.titulo}</b> (${def.tipo})`);
}

/** Luta curta dentro da sala secreta (vira emboscada: não conta arena). */
function lutaSecreta(w: World, S: SecretaRun): void {
  const a = S.def.arena!;
  const R = novaRun(w, { ...a, id: S.def.id, area: S.def.area }, null);
  R.secreta = S;
  w.emb = true;
  w.fs.forEach((f) => { if (!f.down) f.state = 'guard'; });
  iniciarRun(w, R, true);
}
setIniciarLutaSecreta(lutaSecreta);

function soltarOnda(w: World, R: RunArena): void {
  const O = R.def.ondas[R.onda++];
  if (!O) return;
  const T = tipoDe(R);
  const zs = spawnLista(w, O.zumbis, { lado: O.lado, elite: O.elite, cada: (z, i) => T.cada?.(w, R, z, i) });
  if (zs.length) w.log(`onda ${R.onda}/${R.def.ondas.length}: ${zs.map((z) => z.K.nome).join(', ')}`);
}

function encerrarRun(w: World, R: RunArena): void {
  if (R.acabou) return;
  R.acabou = true;
  tipoDe(R).end?.(w, R);
  fimPerigos(w, R);
  // ordem inversa do start: quem embrulhou algo por último (ex.: w.manualJ) desembrulha primeiro
  for (let i = R.gims.length - 1; i >= 0; i--) gimmickDe(R.gims[i].id)?.end?.(w, R.gims[i]);
  R.gims = []; R.camFixa = null;
  for (const z of w.zs) if (z.ctrl && z.ctrl !== fugirSumir && !z.escapa) z.ctrl = null;
}

/** Arena perdida (ex.: alvo do defender caiu). Na sala secreta, só perde a sala. */
function falhar(w: World, R: RunArena, msg: string): void {
  const E = encOf(w);
  encerrarRun(w, R);
  E.run = null;
  w.log(`<b>${msg}</b>`);
  if (R.secreta) {
    perderSala(w, R.secreta);
    for (const z of aliveZ(w)) if (!z.boss) z.ctrl = fugirSumir;
    return;
  }
  anunciar(w, msg.toUpperCase(), 'ARENA PERDIDA · RECUANDO', 'fail');
  w.recuo = true; w.phase = 'failed'; w.phaseT = 3.5;
  w.banner('ARENA PERDIDA', 3.5, 'fail');
}

/** A luta ainda não acabou mesmo sem zumbis vivos? (ondas pendentes, timer, ninhos, ladrão, gimmick) */
export function encSegura(w: World): boolean {
  const R = w.enc?.run;
  if (!R || R.acabou) return false;
  if (R.espera >= 0) return true;
  if (R.onda < R.def.ondas.length) { R.espera = R.def.ondas[R.onda].atraso ?? 0.6; return true; }
  if (tipoDe(R).segura?.(w, R)) return true;
  for (const g of R.gims) if (gimmickDe(g.id)?.segura?.(w, g)) return true;
  return false;
}

/** Luta limpa (director): fecha a arena da rota ou a sala secreta. emb = emboscada/escaramuça/sala. */
export function encFim(w: World, emb: boolean): void {
  const E = w.enc, R = E?.run;
  if (!E || !R) return;
  if (emb && !R.secreta) return; // emboscada solta no meio de uma arena não fecha a arena
  encerrarRun(w, R);
  E.run = null;
  if (R.secreta) { if (R.secreta.estado === 'luta') mostrarBau(w, R.secreta); return; }
  if (E.met.dano <= R.dano0 + 0.5) { E.met.perfeitas++; w.fx('tag', 'ARENA PERFEITA!', w.cam + w.W / 2, 110); }
}

// ---------------- corredor e corte de tela ----------------
/** Fim do GO: se a próxima arena está longe, corta a tela (fade) para o começo do corredor. true = segura o GO. */
export function pularTrecho(w: World): boolean {
  const E = w.enc;
  if (!E?.rota) return false;
  if (E.pulo) return true;
  // sem corte de tela: o corredor começa onde a arena acabou e o squad anda até a próxima (o fade antigo
  // teleportava o squad e cortava luta que ainda estava na tela)
  return false;
}

function tickPulo(w: World, E: EncWorld, dt: number): void {
  const P = E.pulo!;
  P.t += dt;
  w.fade = P.t < 0.3 ? P.t / 0.3 : Math.max(0, 1 - (P.t - 0.42) / 0.3);
  if (P.t >= 0.32 && !P.mid) {
    P.mid = true;
    const c = E.corr[P.ai], cur = w.arenas[P.ai], nx = w.arenas[P.ai + 1];
    cur.cam = c.de; w.cam = c.de; // o "piso" da câmera passa a ser o começo do corredor
    w.fs.forEach((f, i) => { f.x = w.cam + 90 - i * 24; f.y = 176 + (i % 2) * 14; f.state = 'idle'; });
    w.items = []; w.pools = []; w.warns = []; w.proj = w.proj.filter((p) => p.kind === 'bullet');
    w.zs = w.zs.filter((z) => !z.dead);
    for (const p of [...E.props]) if ((p.kind === 'caixote' || p.kind === 'kitCura') && Math.abs(p.x - w.cam) > w.W * 2) tirarProp(w, p);
    if (nx && nx.area !== cur.area) w.banner(String(nx.area.short ?? '').toUpperCase(), 1.2, 'area');
  }
  if (P.t >= 0.75) { E.pulo = null; w.fade = 0; w.phaseT = 0; }
}

function kitCura(w: World, x: number, y: number): Prop {
  const p = novoProp(w, 'kitCura', 'kitCura', x, y, 7, 1, (c, cam, pp) => {
    const sx = pp.x - cam, bob = Math.round(Math.sin(w.clock * 5) * 1.5);
    if (arteProp(c, w, 'kitCura', Math.floor(w.clock * 8), sx, pp.y - bob, 1)) return;
    caixa(c, sx - 6, pp.y - 11 - bob, 12, 9, '#f2f2f2'); c.fillStyle = '#e03a3a'; c.fillRect(Math.round(sx) - 1, pp.y - 10 - bob, 2, 7); c.fillRect(Math.round(sx) - 3, pp.y - 8 - bob, 6, 2);
  });
  p.soZumbi = true;
  return p;
}
function caixote(w: World, x: number, y: number): Prop {
  const p = novoProp(w, 'caixote', 'caixote', x, y, 10, 3, (c, cam, pp) => {
    const sx = pp.x - cam;
    if (pp.dead) return;
    if (!arteProp(c, w, 'caixote', 3 - pp.hp, sx, pp.y, 1, { estado: pp.hp < pp.maxhp ? 'rachado' : 'inteiro' })) {
      caixa(c, sx - 10, pp.y - 18, 20, 18, '#9a6a38', '#c08a50'); c.fillStyle = '#5a3a20'; c.fillRect(Math.round(sx) - 10, pp.y - 10, 20, 1); c.fillRect(Math.round(sx) - 1, pp.y - 18, 2, 18);
    }
    if (pp.flash > 0) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(Math.round(sx) - 10, pp.y - 18, 20, 18); }
  });
  p.st.so = 'fichas'; p.st.mult = 0.5;
  p.onBreak = (ww, pp) => { quebrarComItem(ww, pp); tirarProp(ww, pp); };
  return p;
}

function tickCorredor(w: World, E: EncWorld, dt: number): void {
  for (let i = E.props.length - 1; i >= 0; i--) { // de trás pra frente: quebrar/pegar tira o prop da lista
    const p = E.props[i];
    if (!p) continue;
    if (p.flash > 0) p.flash -= dt;
    if (p.kind === 'caixote') golpesNoProp(w, p, dt);
    else if (p.kind === 'kitCura') {
      for (const f of w.fs) if (!f.down && Math.abs(f.x - p.x) < 14 && Math.abs(f.y - p.y) < 12) { curaSquad(w, 0.2, p.x, p.y); tirarProp(w, p); break; }
    }
  }
  if (w.phase !== 'walk' || E.pulo) return;
  const c = E.corr[w.ai];
  if (!c) return;
  const len = c.ate - c.de;
  for (const x of c.extras ?? []) {
    if (x.feito || w.cam < c.de + len * x.at) continue;
    x.feito = true;
    if (surpresa(w, x.def)) return;
  }
  if (c.feito || !c.def) return;
  if (len < 60) { c.feito = true; return; }
  if (w.cam < c.de + len * 0.2) return;
  c.feito = true;
  surpresa(w, c.def);
}

/** Solta a surpresa do corredor; true se virou luta. */
function surpresa(w: World, d: CorredorDef): boolean {
  if (d.surpresa === 'emboscada') return startEscaramuca(w, { cam: w.cam, areaId: d.areaId, ai: w.ai, i: d.i, list: d.list });
  if (d.surpresa === 'item') kitCura(w, w.cam + w.W * 0.85, 182);
  else caixote(w, w.cam + w.W * 0.85, 164);
  return false;
}

/** Costura do corredor longo (director, fase walk): a câmera chegou em X → o mundo pula D px. Na hora do pulo a costura
 *  está na borda esquerda da tela, então a tela já mostra só o cenário do destino: nada pisca. */
export function tickCorte(w: World): void {
  const c = w.enc?.corr[w.ai], K = c?.corte;
  if (!c || !K || K.feito || w.cam < K.X - 0.5) return;
  K.feito = true;
  const D = K.D;
  w.cam += D; w.cortado = (w.cortado ?? 0) + D;
  for (const f of w.fs) f.x += D;
  for (const z of w.zs) if (!z.dead) z.x += D;
  for (const it of w.items) it.x += D;
  for (const p of w.proj) p.x += D;
  for (const p of w.sparks) p.x += D;
  for (const v of w.vfx) v.x += D;
  const cur = w.arenas[w.ai], nx = w.arenas[w.ai + 1];
  if (cur) cur.cam = w.cam; // piso da câmera: não volta pra antes da costura
  if (nx && cur && nx.area !== cur.area) w.banner(String(nx.area.short ?? '').toUpperCase(), 1.2, 'area');
}

// ---------------- passo ----------------
/** Passo do motor (director, todo quadro de simulação, qualquer fase). */
export function tickEncontros(w: World, dt: number): void {
  const E = encOf(w);
  tickMetricas(w);
  if (!E.rota && !E.run && !E.props.length) return; // mapa antigo: só métricas
  syncProps(w);
  for (const p of E.props) p.t += dt;
  if (E.dica) { E.dica.t -= dt; if (E.dica.t <= 0) E.dica = null; }
  if (E.pulo) tickPulo(w, E, dt);
  tickElites(w, dt);
  tickArma(w);
  const R = E.run;
  if (R && !R.acabou) {
    R.t += dt;
    for (const g of R.gims) g.t = R.t;
    if (w.phase === 'fight') {
      if (R.espera >= 0) { R.espera -= dt; if (R.espera <= 0) { R.espera = -1; soltarOnda(w, R); } }
      else if (R.onda < R.def.ondas.length && !aliveZ(w).length) R.espera = R.def.ondas[R.onda].atraso ?? 0.6;
    }
    if (w.phase === 'fight' || w.phase === 'warning') {
      tipoDe(R).tick?.(w, R, dt);
      tickPerigos(w, R, dt);
      for (const g of R.gims) gimmickDe(g.id)?.tick?.(w, g, dt);
    }
    if (R.st.falha && !R.acabou) falhar(w, R, R.st.falha);
  }
  if (E.rota) tickCorredor(w, E, dt);
  tickSecretas(w, dt);
}

// ---------------- desenho ----------------
/** Camadas: 'chao' (depois do cenário, antes dos atores) e 'topo' (depois dos atores). Chamado pelo render. */
export function drawEncontros(c: CanvasRenderingContext2D, w: World, cam: number, camada: 'chao' | 'topo'): void {
  const E = w.enc;
  if (!E) return;
  const R = E.run;
  if (camada === 'chao' && R?.secreta) { c.fillStyle = 'rgba(12,4,22,.38)'; c.fillRect(0, 0, w.W, w.H); }
  if (R && !R.acabou) {
    // no chão o gimmick vem primeiro (piso opaco do bonde/balsa) e avisos de tipo/perigo ficam por cima
    if (camada === 'chao') for (const g of R.gims) gimmickDe(g.id)?.draw?.(c, w, g, cam, camada);
    tipoDe(R).draw?.(c, w, R, cam, camada);
    drawPerigos(c, w, R, cam, camada);
    if (camada === 'topo') for (const g of R.gims) gimmickDe(g.id)?.draw?.(c, w, g, cam, camada);
  }
  drawElites(c, w, cam, camada);
  if (camada === 'topo') drawArma(c, w, cam);
}

// ---------------- J do manual e HUD ----------------
/** Interações do J (pegar arma do cenário, abrir baú secreto). */
export function encPrompt(w: World, f: Fighter, commit: boolean): string | null {
  if (!w.enc) return null;
  return promptArma(w, f, commit) ?? promptSecreta(w, f, commit);
}

export interface ObjetivoView { titulo: EncWorld['titulo']; obj: (ObjetivoHud & { extra?: string }) | null; dica: string | null }
/** Estado do HUD de objetivo (src/ui/expedition/objetivo.ts). */
export function objetivoHud(w: World): ObjetivoView | null {
  const E = w.enc;
  if (!E) return null;
  const R = E.run;
  let obj: ObjetivoView['obj'] = null;
  if (R && !R.acabou && (w.phase === 'fight' || w.phase === 'warning')) {
    obj = { ...tipoDe(R).hud(w, R) };
    const ex = R.gims.map((g) => gimmickDe(g.id)?.hud?.(w, g)).filter((t): t is string => !!t);
    if (ex.length) obj.extra = ex.join(' · ');
  }
  if (E.arma) obj = { ...(obj ?? { texto: '' }), extra: `${obj?.extra ? obj.extra + ' · ' : ''}arma: ${E.arma.usos} golpes` };
  return { titulo: E.titulo, obj, dica: E.dica?.texto ?? null };
}

/** Lista de tipos por arena (rota do HUD). */
export const tipoDaArena = (A: Arena): TipoEncontro | null => A.def?.tipo ?? (A.list.some((k) => ZOMBIES[k]?.boss === 'chefe') ? 'chefe' : null);
