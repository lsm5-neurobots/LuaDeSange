// Pré-aquecimento da arte da expedição: gera antes (tela de carregamento) e em segundo plano (orçamento por quadro)
// os mesmos quadros que o render vai pedir — mesmas chamadas e chaves das factories, então só enche os caches.
import type { CharId, KitDef, MoveDef } from '../data/elenco/types';
import { ELENCO } from '../data/elenco';
import { holdAnim, resolveAnim } from './kit';
import { animsOf } from './moveset';
import { withHubK } from '../art/legacy';
import { itemIconURL } from '../art/items';
import { RESOURCES } from '../data/resources';
import { frameStore, HIT } from '../art/frameStore';
import { settings } from '../core/settings';
import { ZOMBIES, type ZombieId } from '../data/zombies';
import { LOOP, RS, SK, type Fighter, type World } from './world';
import type { ActorArt } from '../art/sprites';

/**
 * k = chave única · g = grupo pra estimar custo · c = palpite de custo (ms) enquanto o grupo não tem medida ·
 * again = depois de trazer o quadro do disco ainda precisa rodar (ex.: ícone feito a partir do quadro) ·
 * pr = já sondado no cache persistente (1) / volta do disco falhou, gerar (2) · t = nível de prioridade na fila
 */
export interface WarmJob { k: string; g: string; run: () => void; c?: number; again?: boolean; pr?: number; t?: number }

/** Meta do banco de tempo do segundo plano (ms por quadro): a média fica ≥ ~35 fps enquanto há o que gerar. */
export const BANK_MS = 28;
/**
 * Job maior que a fatia normal só roda se o quadro (JS) não passar disto — sobra ~9 ms pro navegador pintar/compor
 * sem estourar 33 ms (era 28). Mais baixo que isso piora: o job grande não roda antes e o render gera na hora (pico pior).
 */
export const HEAVY_CAP = 24;
/** Política comum (expedição e abrigo): pode rodar um job pesado de custo c com e ms já gastos no quadro? */
export const heavyOk = (bank: number, e: number, c: number) => bank >= c && (e + c <= HEAVY_CAP || e > 12); // quadro já pesado (máquina lenta): vale o banco, a média segue na meta

/** Níveis de prioridade da fila (0 = pedido agora pelo render; 3 = um dia, se sobrar tempo). */
export const T_NOW = 0, T_SOON = 1, T_NEXT = 2, T_LATER = 3;
const NT = 4;

/**
 * Fila de geração com estimativa de custo por grupo (factory) e 4 níveis de prioridade — roda dentro de um orçamento em ms.
 * Antes era uma fila única de ~27 mil jobs (Alto): o que o render ia pedir logo ficava atrás das arenas distantes, e a
 * varredura de sondagem andava a fila inteira a cada quadro (2,5 ms de "idle" constante sem gerar nada).
 */
export class Warmer {
  private qs: WarmJob[][] = Array.from({ length: NT }, () => []);
  /** chave → nível em que o job está na fila (só os que ainda não rodaram) */
  private where = new Map<string, number>();
  private est = new Map<string, number>();
  /** jobs na fila ainda não sondados no cache persistente (0 = pula a varredura) */
  private unprobed = 0;
  total = 0;
  done = 0;
  /** ms gastos por grupo (diagnóstico) */
  readonly spent = new Map<string, { n: number; ms: number }>();

  private ran = new Set<string>();
  /**
   * Enfileira (sem repetir) no nível `tier` (padrão: `front` → T_NOW, senão T_LATER). `front`: vai pra frente do nível.
   * Job que já está na fila num nível pior sobe pro novo nível. Devolve quantos novos (ou promovidos) vão rodar.
   */
  add(jobs: WarmJob[], front = false, tier = front ? T_NOW : T_LATER): number {
    const fresh: WarmJob[] = [], moved = new Set<string>(), batch = new Set<string>();
    for (const j of jobs) {
      if (this.ran.has(j.k) || batch.has(j.k)) continue;
      const at = this.where.get(j.k);
      if (at !== undefined) { if (at < tier || (at === tier && !front)) continue; moved.add(j.k); }
      batch.add(j.k);
      fresh.push(j);
    }
    if (!fresh.length) return 0;
    if (moved.size) for (let t = 0; t < NT; t++) {
      const q = this.qs[t];
      let k = 0;
      for (let i = 0; i < q.length; i++) { const j = q[i]; if (moved.has(j.k)) { if (!j.pr) this.unprobed--; } else q[k++] = j; }
      q.length = k;
    }
    for (const j of fresh) { this.where.set(j.k, tier); j.t = tier; if (!j.pr) this.unprobed++; }
    this.total += fresh.length - moved.size;
    this.qs[tier] = front ? fresh.concat(this.qs[tier]) : this.qs[tier].concat(fresh);
    return fresh.length;
  }
  /** jobs na fila (todos os níveis) + esperando o disco */
  get pending(): number { let n = this.waitN; for (const q of this.qs) n += q.length; return n; }
  /** jobs na fila até o nível `tier` (inclusive) */
  pendingUpTo(tier: number): number { let n = 0; for (let t = 0; t <= tier; t++) n += this.qs[t].length; return n; }
  /** já gerado (ou trazido do disco)? */
  has(k: string): boolean { return this.ran.has(k); }
  /** jobs esperando o quadro voltar do disco (chave do cache persistente → jobs) */
  private wait = new Map<string, WarmJob[]>();
  private waitN = 0;
  /** Busca no disco o lote sondado; o que não voltar volta pra fila (na frente do seu nível) pra ser gerado. */
  private fetchBatch(keys: string[]): void {
    void frameStore.fetch(keys).then((ok) => {
      const back: WarmJob[][] = Array.from({ length: NT }, () => []);
      for (const k of keys) {
        const js = this.wait.get(k);
        if (!js) continue;
        this.wait.delete(k); this.waitN -= js.length;
        for (const j of js) {
          if (ok.has(k) && !j.again) { this.done++; continue; }
          j.pr = 2; this.ran.delete(j.k); back[j.t ?? T_LATER].push(j);
        }
      }
      for (let t = 0; t < NT; t++) if (back[t].length) { for (const j of back[t]) this.where.set(j.k, t); this.qs[t] = back[t].concat(this.qs[t]); }
    });
  }
  /** custo médio por quadro gerado até aqui (ms) — mede a máquina */
  avgCost(): number { let n = 0, ms = 0; for (const [g, v] of this.spent) if (/^(z:|f:|vigia)/.test(g)) { n += v.n; ms += v.ms; } return n ? ms / n : 0; }
  private cost(j: WarmJob): number { return this.est.get(j.g) ?? j.c ?? this.famCost(j.g) ?? 6; }
  /** nível do próximo job (NT se vazia até `max`) */
  headTier(max = NT - 1): number { for (let t = 0; t <= max; t++) if (this.qs[t].length) return t; return NT; }
  /** custo estimado do próximo job (ms), 0 se a fila está vazia */
  nextCost(max = NT - 1): number { const t = this.headTier(max); return t < NT ? this.cost(this.qs[t][0]) : 0; }
  /** Traz pra frente do nível o 1º job (entre os próximos 24 do mesmo nível) já sondado cujo custo cabe em `room` ms. */
  private pullCheap(t: number, room: number): boolean {
    if (room <= 0.5) return false;
    const q = this.qs[t];
    for (let i = 1; i < Math.min(q.length, 25); i++) {
      const j = q[i];
      if (!j.pr && frameStore.on) continue; // ainda não sondado: a varredura do próximo quadro cuida
      if (this.cost(j) <= room) { q.splice(i, 1); q.unshift(j); return true; }
    }
    return false;
  }
  /** grupo ainda sem medida: média dos grupos da mesma família (z:, f:, hub:…) — o palpite fixo subestimava e dava pico */
  private famCost(g: string): number | undefined {
    const i = g.indexOf(':');
    if (i < 0) return undefined;
    const p = g.slice(0, i + 1);
    let n = 0, s = 0;
    for (const [k, v] of this.est) if (k.startsWith(p)) { n++; s += v; }
    return n ? s / n : undefined;
  }
  /**
   * Roda jobs (do nível mais urgente pro menos) enquanto couber em `ms`. `heavy` = folga acumulada (banco de tempo): se o
   * próximo job é maior que `ms` mas cabe na folga, roda só ele (pico controlado; a média continua dentro da meta).
   * `maxTier`: só jobs até esse nível.
   */
  run(ms: number, heavy = 0, maxTier = NT - 1): number {
    const t0 = performance.now();
    let first = true;
    const fk: string[] = [];
    const park = (h: WarmJob, r: string) => {
      this.ran.add(h.k); this.where.delete(h.k);
      const js = this.wait.get(r);
      if (js) js.push(h); else { this.wait.set(r, [h]); fk.push(r); }
      this.waitN++;
      if (fk.length >= 48) this.fetchBatch(fk.splice(0));
    };
    // varredura (só enquanto há jobs não sondados): sonda também além da cabeça — um job grande parado na frente
    // (sem orçamento pra gerar) não pode segurar o que só precisa vir do disco
    if (frameStore.on && this.unprobed > 0) {
      const lim = t0 + Math.max(0.5, ms * 0.4);
      scan: for (let t = 0; t < NT; t++) {
        const q = this.qs[t];
        for (let i = 0, c = 0; i < q.length;) {
          const h = q[i];
          if (h.pr) { i++; continue; }
          if ((++c & 7) === 0 && performance.now() > lim) break scan;
          h.pr = 1; this.unprobed--;
          const r = frameStore.probe(h.run);
          if (r === HIT) { q.splice(i, 1); this.where.delete(h.k); this.ran.add(h.k); this.done++; }
          else if (typeof r === 'string') { q.splice(i, 1); park(h, r); }
          else i++;
        }
      }
    }
    let probed = 0;
    for (;;) {
      const t = this.headTier(maxTier);
      if (t >= NT) break;
      const q = this.qs[t], h = q[0];
      // cache persistente: sonda antes de gerar (barato). Já na memória = pronto; no disco = busca em lote.
      if (!h.pr && frameStore.on) {
        if (probed++ > 0 && performance.now() - t0 > ms) break;
        h.pr = 1; this.unprobed--;
        const r = frameStore.probe(h.run);
        if (r === HIT) { q.shift(); this.where.delete(h.k); this.ran.add(h.k); this.done++; continue; }
        if (typeof r === 'string') { q.shift(); park(h, r); continue; }
      }
      const spent = performance.now() - t0, c = this.cost(h);
      if (spent + c > ms && !(first && c <= heavy)) {
        // cabeça grande demais pra esta fatia (ex.: quadro de chefe): não segura a fila — puxa um job barato de logo atrás
        if (!this.pullCheap(t, ms - spent)) break;
        continue;
      }
      const j = q.shift()!, s = performance.now();
      this.ran.add(j.k); this.where.delete(j.k);
      try { j.run(); } catch { /* quadro inválido: ignora */ }
      const d = performance.now() - s;
      { const e0 = this.est.get(j.g); this.est.set(j.g, e0 === undefined || d > e0 ? d : e0 * 0.9 + d * 0.1); } // sobe na hora, desce devagar: subestimar = pico
      const st = this.spent.get(j.g) ?? { n: 0, ms: 0 }; st.n++; st.ms += d; this.spent.set(j.g, st);
      this.done++;
      first = false;
      if (c > ms) break;
    }
    if (fk.length) this.fetchBatch(fk);
    return performance.now() - t0;
  }
  clear(): void { for (const q of this.qs) q.length = 0; this.where.clear(); this.unprobed = 0; }
}

/** Animações comuns de zumbi: vão antes dos golpes raros (claw2, headbutt, grabLow…) na fila de segundo plano. */
const COMMON = ['idle', 'walk', 'attack', 'hurt', 'hurtB', 'death', 'fall', 'getup', 'tumble', 'grabbed', 'alert', 'crawl', 'flee'];

/** ordem de prioridade das animações (o resto vem depois, na ordem da factory) */
const FIRST = ['idle', 'walk', 'run', 'intro', 'attack', 'hurt', 'hurtB', 'death', 'fall', 'getup', 'combo', 'guard'];
const orderAnims = (names: string[]) => [...FIRST.filter((a) => names.includes(a)), ...names.filter((a) => !FIRST.includes(a))];

export function zombieForms(w: World, k: ZombieId): string[] {
  if (ZOMBIES[k].boss) return ['normal', 'furia'];
  // a 1ª forma é a que entra no pré-aquecimento essencial; as outras vão em segundo plano (data/balance.FORMA_CHANCE)
  return w.mode === 'lua' ? ['enluarado', 'comum', 'plenilunar'] : ['comum', 'enluarado', 'plenilunar'];
}

/** Quadros de zumbi exatamente como render.zFrame pede (2 sub-quadros de tween). */
export function zombieJobs(w: World, k: ZombieId, forms: string[], only?: string[]): WarmJob[] {
  const K = w.zk[k];
  if (!K) return [];
  const F = K.F, T = w.A.TWEEN, out: WarmJob[] = [];
  const anims = orderAnims(Object.keys(F.ANIMS)).filter((a) => !only || only.includes(a));
  const frs = settings.q.tween ? [0, 0.5] : [0]; // Desempenho: só poses-chave (render.zFrame faz o mesmo)
  for (const form of forms) for (const an of anims) for (let fi = 0; fi < F.ANIMS[an].n; fi++) for (const fr of frs) {
    if (!F.framePose && fr) continue;
    out.push({
      k: `z|${k}|${form}|${an}|${fi}|${fr}`, g: 'z:' + k,
      run: () => {
        if (F.framePose) { const P = T.poseAt(F, an, fi, fr, !!LOOP[an]); F.framePose(form, an, P, an + fi + '.' + fr); }
        else F.frame(form, an, fi, 5);
      },
    });
  }
  return out;
}

/** Quadros de um lutador como fighterFrame pede. */
export function fighterJobs(w: World, f: Fighter, only?: string[]): WarmJob[] {
  const out: WarmJob[] = [];
  if (f.rig === 'vigia') {
    const V = w.A.VIGIA, T = w.A.TWEEN, skin = f.m.skin ?? 'media', tier = f.fam === 'bastao' ? f.tier : 'comum', modelo = f.m.modelo ?? '';
    const frs = settings.q.tween ? Array.from({ length: T.Q }, (_, i) => i / T.Q) : [0];
    for (const an of orderAnims(Object.keys(V.ANIMS)).filter((a) => !only || only.includes(a))) for (let fi = 0; fi < V.ANIMS[an].n; fi++) for (const fr of (V.ANIMS[an].kf ? [0] : frs)) {
      out.push({ k: `v|${skin}|${tier}|${modelo}|${an}|${fi}|${fr}`, g: 'vigia', run: () => { const P = { ...T.poseAt(V, an, fi, fr, !!LOOP[an]), modelo }; V.framePose!(skin, tier, P, 5, an + fi + '.' + fr); } });
    }
    return out;
  }
  const art = f.art!, AN = art.F.ANIMS;
  // só o que esta arma usa: assinatura de outra família (fam) e poses de tiro de outra arma (gunKind) ficam de fora
  const usa = (a: string) => (!AN[a].fam || AN[a].fam === f.fam) && (!AN[a].gunKind || AN[a].gunKind === f.fam);
  for (const an of orderAnims(Object.keys(AN)).filter((a) => (!only || only.includes(a)) && usa(a))) for (let fi = 0; fi < AN[an].n; fi++) {
    out.push({ k: `f|${f.m.id}|${f.fam}|${f.tier}|${an}|${fi}`, g: 'f:' + f.m.id, run: () => { withHubK(SK, () => art.frame(an, fi)); } });
  }
  return out;
}

/**
 * Anims que o KIT do lutador usa (já resolvidas pro rig: a do golpe ou a base substituta), em 3 níveis:
 * basic (base + Basic, entra na carga), moves (o resto do kit, logo depois) e sp (especiais, assist, vitória).
 */
export function kitAnims(w: World, f: Fighter): { basic: string[]; moves: string[]; sp: string[] } | null {
  const K = f.m.kit as KitDef | undefined;
  if (!K) return null;
  const res = (m: MoveDef, i = 0, last = false) => resolveAnim(w, f, m, i, last).an;
  const base = f.rig === 'vigia' ? ['idle', 'run', 'guard', 'advance', 'walk', 'hurt'] : ['idle', 'walk', 'run', 'guard', 'hurt'];
  const basic = [...base, ...K.basic.map((m, i) => res(m, i, i === K.basic.length - 1))];
  const g = K.grab, moves = [
    K.charge, K.sprint, K.unique, ...K.air, K.dive, K.launch, ...(K.doubleJump ? [K.doubleJump] : []), g.take, ...(g.takeAir ? [g.takeAir] : []), g.pummel,
    ...Object.values(g.throws).filter((m): m is MoveDef => !!m), K.dodge, ...(K.extras ?? []),
  ].map((m) => res(m));
  moves.push(holdAnim(w, f, K.charge), 'jumpUp', 'jumpDown', 'jumpFall', 'jumpKick', 'land', 'hurtB', 'hurtC', 'hurtPush', 'launched', 'fall', 'getup');
  const sp = [...K.specials.map((m) => res(m)), res(K.assist), 'victory'];
  // o resto do catálogo de anims do personagem (laços de segurar, anims que os ganchos tocam): entra por último
  const cat = f.m.charId ? ELENCO[f.m.charId as CharId]?.anims : undefined;
  if (cat) sp.push(...Object.keys(cat));
  const has = animsOf(w, f), uniq = (l: string[], skip: Set<string>) => [...new Set(l)].filter((a) => has[a] && !skip.has(a) && a !== 'acender');
  const b = uniq(basic, new Set()), mv = uniq(moves, new Set(b)), s2 = uniq(sp, new Set([...b, ...mv]));
  return { basic: b, moves: mv, sp: s2 };
}

export function petJobs(art: ActorArt, id: string): WarmJob[] {
  const out: WarmJob[] = [];
  for (const an of ['idle', 'walk', 'fly']) {
    const A = art.F.ANIMS[an];
    if (!A) continue;
    for (let fi = 0; fi < A.n; fi++) out.push({ k: `p|${id}|${an}|${fi}`, g: 'pet', run: () => { withHubK(SK, () => art.frame(an, fi)); } });
  }
  return out;
}

/** Objetos vasculháveis, baús, itens e FX sem opções (baratos, mas cada um custa uma composição). */
export function propJobs(w: World, x0: number, x1: number): WarmJob[] {
  const out: WarmJob[] = [];
  const O = w.A.OBJ, B = w.A.BAU;
  for (const sp of w.spots) {
    if (sp.x < x0 || sp.x > x1) continue;
    if (sp.t === 'obj' && O) for (const st of ['fechado', 'vasculhando', 'vasculhado']) for (let fi = 0; fi < 4; fi++) out.push({ k: `o|${sp.kind}|${st}|${fi}`, g: 'obj', run: () => O.frame(sp.kind, st, fi, 5) });
    if (sp.t === 'bau' && B) {
      for (let fi = 0; fi < 5; fi++) out.push({ k: `b|${sp.tipo}|abrindo|${fi}`, g: 'bau', run: () => B.frame(sp.tipo, 'abrindo', fi, 5) });
      for (let fi = 0; fi < 3; fi++) out.push({ k: `b|${sp.tipo}|trancado|${fi}`, g: 'bau', run: () => B.frame(sp.tipo, 'trancado', fi, 5) });
    }
  }
  return out;
}

export function fxItemJobs(w: World): WarmJob[] {
  const out: WarmJob[] = [];
  const FX = (w.A as any).FX, I = w.A.ITEMS;
  // todos os FX sem opções obrigatórias (a lista fixa antiga deixava de fora os novos: impactCI, speedLines, bodyTrail…)
  const SKIP = new Set(['warnCircle', 'warnLane', 'laserBeam', 'acid', 'acidSplash']);
  if (FX) for (const kind of Object.keys(FX.N ?? {}).filter((k) => !SKIP.has(k))) {
    const n = FX.N[kind] || 0;
    for (let fi = 0; fi < n; fi++) out.push({ k: `fx|${kind}|${fi}`, g: 'fx', run: () => FX.frame(kind, fi, undefined) });
  }
  if (I) for (const id of ['fichas', 'fragmento_lunar', 'projeto']) for (let fi = 0; fi < I.N; fi++) out.push({ k: `i|${id}|${fi}`, g: 'item', run: () => I.frame(id, fi, 5) });
  // ícones da mochila no HUD (engine: itemImg(k, 18) = 36 px; painel de pausa: 24 = 48 px): o 1º gerado na luta custava 30–50 ms
  for (const id of [...Object.keys(RESOURCES), 'projeto'] as Parameters<typeof itemIconURL>[0][]) for (const px of [36, 48]) out.push({ k: `ic|${id}|${px}`, g: 'icone', c: 12, again: true, run: () => { itemIconURL(id, px); } });
  return out;
}

/** Golpes/reações do squad que a luta usa toda hora (o parceiro IA também tem o moveset do jogador). */
const SQUAD_HOT = ['idle', 'walk', 'run', 'guard', 'advance', 'combo', 'hurt', 'hurtB', 'hurtC', 'atkH', 'atkV', 'atkS', 'atkK', 'atkSpin', 'atkFin', 'comboB',
  'roll', 'backstep', 'jump', 'jumpUp', 'jumpFall', 'land', 'air', 'airAtk', 'jumpKick', 'dash', 'dive', 'launcher', 'airCombo', 'grab', 'throw',
  'areaSpin', 'special', 'taunt', 'fall', 'getup', 'shoot', 'shoot2', 'burst', 'whip', 'charge', 'fire', 'chargeHold', 'chargeRel'];

/**
 * Monta a fila da expedição a partir da arena inicial, em níveis.
 * essencial: o que aparece nos primeiros segundos (squad parado/correndo/combo, zumbis da 1ª arena chegando, FX).
 * estendido (a carga espera um pouco por ele): golpes do squad e reações/ataques comuns da 1ª arena.
 * soon (T_SOON): resto do squad, 1ª arena e escaramuças até a 2ª na 1ª forma (todas as animações comuns).
 * next (T_NEXT): demais formas (enluarado/plenilunar) e golpes raros dessas arenas; a 2ª arena na 1ª forma.
 * resto (T_LATER): objetos, itens e as arenas seguintes, em ordem.
 */
export function expeditionJobs(w: World, pet: { art: ActorArt; id: string } | null): { essential: WarmJob[]; extended: WarmJob[]; soon: WarmJob[]; next: WarmJob[]; rest: WarmJob[] } {
  const essential: WarmJob[] = [], extended: WarmJob[] = [], rest: WarmJob[] = [];
  // elenco: só líder e parceiro, só o que o kit usa (base + Basic na carga; resto do kit logo; especiais depois)
  const ka = w.fs.map((f) => kitAnims(w, f));
  w.fs.forEach((f, i) => { if (ka[i]) essential.push(...fighterJobs(w, f, ka[i]!.basic)); else essential.push(...fighterJobs(w, f, f.rig === 'vigia' ? ['idle', 'run', 'guard', 'advance', 'combo', 'hurt'] : ['idle', 'walk', 'run', 'guard', 'combo', 'hurt'])); });
  if (w.cfg.manual && w.fs[0] && ka[0]) essential.push(...fighterJobs(w, w.fs[0], ka[0].moves));
  else if (w.cfg.manual && w.fs[0]) essential.push(...fighterJobs(w, w.fs[0], ['atkH', 'atkV', 'atkS', 'atkK', 'atkSpin', 'roll', 'backstep', 'jump', 'jumpKick', 'dash', 'dive', 'launcher', 'atkFin', 'grab', 'throw', 'areaSpin', 'shoot', 'shoot2', 'burst', 'whip', 'charge', 'fire']));
  if (pet) essential.push(...petJobs(pet.art, pet.id));
  const kinds0 = arenaKinds(w, w.ai);
  for (const k of kinds0) essential.push(...zombieJobs(w, k, zombieForms(w, k).slice(0, 1), ZOMBIES[k].boss ? ['intro', 'idle', 'walk'] : ['walk', 'idle', 'attack', 'hurt']));
  essential.push(...fxItemJobs(w)); // FX e itens: baratos (~1 ms) e aparecem já no 1º golpe/abate
  w.fs.forEach((f, i) => extended.push(...fighterJobs(w, f, ka[i] ? (i === 0 ? ka[i]!.sp : ka[i]!.moves) : SQUAD_HOT)));
  for (const k of kinds0) if (!ZOMBIES[k].boss) extended.push(...zombieJobs(w, k, zombieForms(w, k).slice(0, 1), ['death', 'hurtB', 'fall', 'getup']));
  const soon: WarmJob[] = [...arenaWarm(w, w.ai).soon, ...arenaWarm(w, w.ai + 1).soon];
  const next: WarmJob[] = [...arenaWarm(w, w.ai).next];
  w.fs.forEach((f, i) => next.push(...(ka[i] ? fighterJobs(w, f, ka[i]!.sp) : fighterJobs(w, f).filter((j) => !j.k.includes('|acender|'))))); // poses raras do squad (vitória, assinaturas)
  rest.push(...propJobs(w, w.cam - 40, w.cam + w.W + 120));
  for (let i = w.ai + 1; i < w.arenas.length; i++) rest.push(...arenaJobs(w, i, false));
  return { essential, extended, soon, next, rest };
}

/** Tipos de zumbi de uma arena, incluindo os que entram chamados (grito, mini boss, Chorona). */
export function arenaKinds(w: World, i: number): ZombieId[] {
  const A = w.arenas[i];
  if (!A) return [];
  const s = new Set<ZombieId>(A.list);
  for (const k of A.list) { if (k === 'gritador' || ZOMBIES[k].boss === 'mini') s.add('errante'); if (k === 'chorona') s.add('rastejante'); if (k === 'passista' || k === 'vendedorfitas') s.add('malandro'); }
  return [...s];
}

/** Tipos das escaramuças no caminho entre a arena i e a seguinte (data/maps/escaramucas.ts). */
export function escKinds(w: World, i: number): ZombieId[] {
  const s = new Set<ZombieId>();
  const c0 = w.arenas[i]?.cam ?? -Infinity, c1 = w.arenas[i + 1]?.cam ?? Infinity;
  for (const e of w.escs ?? []) if (e.cam > c0 && e.cam < c1) for (const k of e.list) if (w.zk[k] && !ZOMBIES[k].boss) s.add(k);
  return [...s];
}

/**
 * Arena i + escaramuças depois dela (sem chefes: esses vêm pela carga do WARNING).
 * soon = 1ª forma, animações comuns · next = demais formas (comuns) e depois todos os golpes raros de todas as formas.
 */
export function arenaWarm(w: World, i: number): { soon: WarmJob[]; next: WarmJob[] } {
  const soon: WarmJob[] = [], next: WarmJob[] = [];
  if (!w.arenas[i]) return { soon, next };
  const ks = [...new Set([...arenaKinds(w, i), ...escKinds(w, i)])].filter((k) => !ZOMBIES[k].boss);
  for (const k of ks) soon.push(...zombieJobs(w, k, zombieForms(w, k).slice(0, 1), COMMON));
  for (const k of ks) next.push(...zombieJobs(w, k, zombieForms(w, k), COMMON));
  for (const k of ks) next.push(...zombieJobs(w, k, zombieForms(w, k)));
  next.push(...propJobs(w, w.arenas[i].cam - 40, w.arenas[i].cam + w.W + 40));
  return { soon, next };
}

/** Zumbi que acabou de entrar (tipo + forma já sorteados): comuns já, o resto logo depois. */
export function spawnJobs(w: World, k: ZombieId, form: string): { now: WarmJob[]; soon: WarmJob[] } {
  return { now: zombieJobs(w, k, [form], ['walk', 'idle', 'attack', 'hurt', 'hurtB', 'death', 'fall', 'getup']), soon: zombieJobs(w, k, [form]) };
}

/**
 * Jobs de uma arena. Chefes/mini bosses (quadros grandes, ~1 MB cada) só entram com `bosses` — o motor pede
 * quando a rota chega na arena anterior, pra não segurar memória à toa.
 */
export function arenaJobs(w: World, i: number, bosses: boolean): WarmJob[] {
  const A = w.arenas[i], out: WarmJob[] = [];
  if (!A) return out;
  for (const k of arenaKinds(w, i)) {
    if (ZOMBIES[k].boss && !bosses) continue;
    const forms = zombieForms(w, k), only = ZOMBIES[k].boss ? undefined : COMMON;
    out.push(...zombieJobs(w, k, forms.slice(0, 1), only));
    if (!ZOMBIES[k].boss) out.push(...zombieJobs(w, k, forms, only), ...zombieJobs(w, k, forms));
  }
  out.push(...propJobs(w, A.cam - 40, A.cam + w.W + 40));
  return out;
}

/** Forma de fúria do chefe (só quando a luta começa). */
export function furyJobs(w: World, k: ZombieId): WarmJob[] {
  return ZOMBIES[k].boss ? zombieJobs(w, k, ['furia']) : [];
}

/**
 * Orçamento do segundo plano na expedição (quadro a quadro, sem alocação). Meta (máquina-alvo): trabalho do quadro
 * ≤ 10 ms na média e p99 ≤ 16,7 ms. Cada quadro ganha RATE ms de crédito (teto CAP); um job só roda se cabe no crédito
 * E se o quadro não passa de TARGET ms. Pedido do render (T_NOW: quadro que faltou e está sendo segurado) ignora o crédito
 * e vai até URGENT ms — é o mesmo custo que o render pagaria gerando na hora, só que sem passar do teto.
 */
export const IDLE_RATE = 4, IDLE_CAP = 16, IDLE_TARGET = 15.5, IDLE_URGENT = 16;
export class IdleBank {
  bank = 0;
  /** roda o que couber; devolve ms gastos */
  run(warm: Warmer, frameStart: number): number {
    this.bank = Math.min(IDLE_CAP, this.bank + IDLE_RATE);
    if (!warm.pending) return 0;
    let spent = 0, e = performance.now() - frameStart;
    if (warm.headTier() === T_NOW && IDLE_URGENT - e > 1) { const d = warm.run(IDLE_URGENT - e, 0, T_NOW); spent += d; e += d; }
    const room = Math.min(IDLE_TARGET - e, this.bank - spent);
    if (room > 0.8) spent += warm.run(room, 0);
    this.bank -= spent;
    return spent;
  }
}

/**
 * Céu e clima de uma fase do dia (o dia do mundo anda durante a corrida: DN-01). Sem isso, a virada de fase gerava no
 * render o céu (faixas de prédios/nuvens) e as camadas de clima do tom novo — ~100 ms num quadro só. São 2 jobs
 * grandes (não dá pra fatiar sem mexer na arte); o motor pede ~40 s antes da virada, no fim da fila de segundo plano.
 */
export function ambientJobs(w: World, mode: string): WarmJob[] {
  const MAP = w.MAP, C = (w.A as any).CLIMA, out: WarmJob[] = [];
  if (MAP.drawSky) out.push({ k: 'sky|' + mode + '|' + Math.round(w.cam / 200), g: 'sky', c: 40, run: () => {
    const c = document.createElement('canvas'); c.width = w.W * RS; c.height = w.H * RS;
    const g = c.getContext('2d')!; g.setTransform(RS, 0, 0, RS, 0, 0); MAP.drawSky(g, mode, w.cam, 0); c.width = 1;
  } });
  if (C?.prewarm) out.push({ k: 'clima|' + mode, g: 'clima', c: 40, run: () => C.prewarm(mode, w.W * RS, w.H * RS, Math.round(w.BASE * RS)) });
  return out;
}

/** Gira a lista de jobs de UMA animação pra começar no quadro `fi` (o que o render vai pedir agora vem primeiro). */
export function fromFrame(jobs: WarmJob[], fi: number): WarmJob[] {
  const i = jobs.findIndex((j) => { const p = j.k.split('|'); return +p[j.k[0] === 'f' ? 5 : 4] >= fi; });
  return i > 0 ? jobs.slice(i).concat(jobs.slice(0, i)) : jobs;
}
