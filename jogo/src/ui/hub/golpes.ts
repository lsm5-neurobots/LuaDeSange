// Aba Golpes do Hub: o KIT INTEIRO do personagem em foco, na taxonomia do Cosmic Invasion (Basic, Charge, Sprinting,
// Unique J+L, Air, Launch, Specials U/I + Supremo O, agarrão, esquiva, assist H), cada golpe com prévia animada usando as
// animações do próprio personagem (reserva: a anim base, enquanto a arte não chega), comando, Focus e os nós de variante
// A/B (troca livre; passar o mouse num lado toca a prévia com a variante). O canvas da prévia vive fora do innerHTML do
// painel (é recolocado a cada redesenho) e só anima com a aba aberta e o canvas visível.
import './golpes.css';
import { esc } from '../../core/dom';
import { G, type GameState } from '../../game/state';
import { precoHtml } from '../widgets/preco';
import { ELENCO, type CharId, type Effect, type KitDef, type MoveDef, type Slot } from '../../data/elenco';
import { resolveKit } from '../../data/elenco/resolve';
import { ESPECIAL_DANO_NV, ESPECIAL_CD_NV, ESPECIAL_NV_MAX, especialCusto } from '../../data/balance';
import { charDoSave,
  especiaisDe, escolherNo, kitDe, liberarNo, noBloqueio, nosDe, upEspecial, type EspecialEstado, type NoEstado, type SpSlot,
} from '../../game/elenco';
import { toast } from '../widgets/toast';
import { GolpePreview } from './golpePreview';
import { COR_SLOT, demoDe } from './kitDemo';
import { acaoElenco, stageArt, focoChar, nomeChar, sv0 } from './elencoStore';
import type { ActorArt } from '../../art/sprites';

const num = (v: number) => (Math.round(v * 100) / 100).toLocaleString('pt-BR');

let sel: string | null = null; // id do golpe escolhido (por personagem)
let selChar: CharId | null = null;
let hover: string | null = null; // id de prévia em hover (golpe ou golpe|n<i><a|b>)
let prev: GolpePreview | null = null;
let paneEl: HTMLElement | null = null;
const bound = new WeakSet<HTMLElement>();

// ---------------------------------------------------------------- comandos
const PAD: Record<string, string> = { J: 'X', K: 'A', L: 'B', U: 'Y', I: 'RB', O: 'LB', H: 'RT' };
const KEYS = new Set(['J', 'K', 'L', 'U', 'I', 'O', 'H']);
/** Tokens do MoveDef.cmd → teclas/botões. '~' segura o anterior; palavras (andar, tonto, no ar) viram texto. */
export function cmdHtml(toks: readonly string[], pad = false): string {
  const out: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t === '~') continue;
    const hold = toks[i + 1] === '~';
    if (t === '+') { out.push('<i class="gp-op">+</i>'); continue; }
    if (t === '>') { out.push('<i class="gp-op">›</i>'); continue; }
    const dir = /^[←→↑↓]+$/.test(t);
    if (KEYS.has(t)) {
      const k = pad ? PAD[t] : t;
      out.push(`<kbd class="${pad ? `gp-pb gp-pb-${k}` : 'gp-k'}${hold ? ' hold' : ''}">${k}</kbd>${hold ? '<i class="gp-op hold">segure</i>' : ''}`);
    } else if (dir) out.push(`<kbd class="gp-k dir">${t}</kbd>`);
    else out.push(`<i class="gp-op gk-word">${esc(t)}</i>`);
  }
  return `<span class="gp-cmd">${out.join('')}</span>`;
}
const PAD_IC = '<svg class="gp-padic" viewBox="0 0 16 10" width="22" height="14" aria-hidden="true" shape-rendering="crispEdges"><path d="M3 0h10v1h1v1h1v3h1v4h-1v1h-3v-1h-1v-1H5v1H4v1H1v-1H0V5h1V2h1V1h1z"/><path fill="#120a20" d="M3 3h1v1h1v1H4v1H3V5H2V4h1zM11 3h1v1h-1zM13 4h1v1h-1zM12 5h1v1h-1z"/></svg>';
const KB_IC = '<svg class="gp-padic" viewBox="0 0 16 10" width="22" height="14" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 1h16v8H0z"/><path fill="#120a20" d="M2 3h2v1H2zM5 3h2v1H5zM8 3h2v1H8zM11 3h3v1h-3zM2 5h3v1H2zM6 5h2v1H6zM9 5h2v1H9zM12 5h2v1h-2zM4 7h8v1H4z"/></svg>';

// ---------------------------------------------------------------- taxonomia
const SLOT_NOME: Record<Slot, string> = {
  basic: 'Basic', charge: 'Charge', sprint: 'Sprinting', unique: 'Unique', air: 'Air', dive: 'Mergulho', launch: 'Launch', doubleJump: 'Pulo duplo',
  grabTake: 'Agarrão', grabPummel: 'Golpe no agarrado', throw: 'Arremesso', dodge: 'Esquiva', spU: 'Special U', spI: 'Special I', spO: 'Supremo O',
  assist: 'Assist', extra: 'Emenda',
};
const FX_NOME: Partial<Record<Effect, string>> = {
  push: 'empurra', knock: 'derruba', launch: 'lança', launchHi: 'lança alto', juggle: 'juggle', spike: 'crava', bounce: 'quica', farFin: 'manda longe',
  farCharge: 'manda longe', farSprint: 'manda longe', wallSplat: 'esmaga na borda', behind: 'troca de lado', stun: 'atordoa', pull: 'puxa', float: 'flutua',
  sedate: 'seda', burn: 'queima', slow: 'deixa lento', trap: 'prende', bury: 'enterra', bag: 'ensaca', miss: 'ofusca', crit: 'crítico', heal: 'cura',
  focus: 'dá Focus', revive: 'reanima', grabInto: 'vira agarrão',
};
interface Grupo { id: string; nome: string; sub: string; cmd: readonly string[]; moves: MoveDef[] }
function grupos(k: KitDef): Grupo[] {
  const g = k.grab, thr = (['f', 'b', 'u', 'd'] as const).flatMap((d) => (g.throws[d] ? [g.throws[d]!] : []));
  const out: Grupo[] = [
    { id: 'basic', nome: 'Basic', sub: `${k.basic.length} golpes em cadeia`, cmd: ['J', 'J', 'J'], moves: k.basic },
    { id: 'charge', nome: 'Charge', sub: 'segure e solte', cmd: k.charge.cmd, moves: [k.charge] },
    { id: 'sprint', nome: 'Sprinting', sub: 'correndo', cmd: k.sprint.cmd, moves: [k.sprint] },
    { id: 'unique', nome: 'Unique', sub: `golpe assinatura${k.unique.cd ? ` · recarga ${num(k.unique.cd)} s` : ''}`, cmd: k.unique.cmd, moves: [k.unique] },
    { id: 'air', nome: 'Air', sub: 'no ar', cmd: ['K', 'J'], moves: [...k.air, k.dive, ...(k.doubleJump ? [k.doubleJump] : [])] },
    { id: 'launch', nome: 'Launch', sub: 'abre o juggle', cmd: k.launch.cmd, moves: [k.launch] },
    { id: 'sp', nome: 'Specials', sub: 'U · I 30 Focus · O 60 Focus', cmd: ['U', 'I', 'O'], moves: [...k.specials] },
    { id: 'grab', nome: 'Agarrão', sub: `${thr.length} arremesso${thr.length === 1 ? '' : 's'}`, cmd: g.take.cmd, moves: [g.take, ...(g.takeAir ? [g.takeAir] : []), g.pummel, ...thr] },
    { id: 'dodge', nome: 'Esquiva', sub: (k.extras?.length ? 'e emendas' : 'própria'), cmd: k.dodge.cmd, moves: [k.dodge, ...(k.extras ?? [])] },
    { id: 'assist', nome: 'Assist', sub: 'o parceiro entra com isto', cmd: k.assist.cmd, moves: [k.assist] },
  ];
  return out;
}
const todos = (k: KitDef) => grupos(k).flatMap((g) => g.moves);

// ---------------------------------------------------------------- quem demonstra
function actor(s: GameState): { id: CharId; art: ActorArt | null; key: string } {
  const id = focoChar(s), cs = charDoSave(s, id);
  try { const r = stageArt(id, cs); return { id, art: r.art, key: r.key }; } catch { return { id, art: null, key: 'none' }; }
}
function kitAtual(s: GameState, id: CharId): KitDef { return kitDe(id, charDoSave(s, id)); }
function curSel(s: GameState): string {
  const id = focoChar(s), k = kitAtual(s, id);
  if (selChar !== id || !sel || !todos(k).some((m) => m.id === sel)) { sel = k.unique.id; selChar = id; hover = null; }
  return sel;
}
/** Golpe (com variante opcional `id|n<i><a|b>`) resolvido no kit atual. */
function moveDe(s: GameState, pid: string): { m: MoveDef; k: KitDef; no?: { i: number; o: 'a' | 'b' } } | null {
  const id = focoChar(s), cs = charDoSave(s, id);
  const [mid, v] = pid.split('|');
  let k = kitAtual(s, id), no: { i: number; o: 'a' | 'b' } | undefined;
  if (v) {
    const i = +v.slice(1, -1), o = v.slice(-1) as 'a' | 'b';
    k = resolveKit(ELENCO[id], cs?.arma.modelo, { ...(cs?.nos ?? {}), [i]: o });
    no = { i, o };
  }
  const m = todos(k).find((x) => x.id === mid);
  return m ? { m, k, no } : null;
}

// ---------------------------------------------------------------- pedaços de HTML
function dano(m: MoveDef): string {
  const hs = m.hits ?? [];
  if (!hs.length) return '';
  const tot = hs.reduce((a, h) => a + h.m * (h.tick ? 3 : 1), 0);
  return `<span class="gp-st"><b>×${num(tot)}</b> dano${hs.some((h) => h.tick) ? ' (contínuo)' : hs.length > 1 ? ` (${hs.length} acertos)` : ''}</span>`;
}
function alcance(m: MoveDef): string {
  const hs = m.hits ?? [];
  const r = Math.max(0, ...hs.map((h) => h.reach ?? 0)), a = Math.max(0, ...hs.map((h) => h.around ?? 0));
  const p = m.spawn?.[0]?.proj;
  const t = a ? `em volta ${a}` : r ? `alcance ${r}` : p ? `projétil ${p.kind}` : '';
  return t ? `<span class="gp-st"><b>${t}</b></span>` : '';
}
function efeitos(m: MoveDef): string {
  const fx = [...new Set((m.hits ?? []).flatMap((h) => h.fx).concat((m.spawn ?? []).flatMap((s) => s.proj.fx)))];
  const extra: string[] = [];
  if (m.self?.ifr) extra.push('invencível');
  if (m.self?.armor) extra.push('super armadura');
  if (m.self?.ifrProj) extra.push('passa por projéteis');
  if (m.self?.moveTo === 'behindTarget') extra.push('cai do outro lado');
  if (m.hits?.some((h) => h.elem)) extra.push('elemento da arma');
  if (m.hits?.some((h) => h.otg)) extra.push('pega caído');
  const all = [...fx.map((f) => FX_NOME[f] ?? f), ...extra];
  return all.length ? `<div class="gp-tags">${[...new Set(all)].map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '';
}

function tile(c: CharId, m: MoveDef, cur: string, extra = '', n?: number): string {
  const cor = COR_SLOT[m.slot];
  return `<button class="gp-tile gk-tile" type="button" style="--gc:${cor}" data-act="gsel" data-pid="${m.id}" data-gnav aria-pressed="${cur === m.id}" title="${esc(m.nome)}">
    ${n != null ? `<span class="gk-n">${n}</span>` : ''}
    <span class="gp-tile-tx"><b>${esc(m.nome)}</b>${cmdHtml(m.cmd)}${extra}</span></button>`;
  void c;
}

function pips(n: number, max = ESPECIAL_NV_MAX): string {
  return `<span class="hb-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}
function spTile(c: CharId, e: EspecialEstado, cur: string, liberado: boolean): string {
  const st = !liberado ? '' : e.nv ? pips(e.nv) : `<small class="gp-lock">nv ${e.req}</small>`;
  const k = { spU: 'U', spI: 'I', spO: 'O' }[e.slot];
  return `<button class="gp-tile gk-tile sp${e.nv || !liberado ? '' : ' locked'}" type="button" style="--gc:${COR_SLOT[e.slot]}" data-act="gsel" data-pid="${e.move.id}" data-gnav aria-pressed="${cur === e.move.id}">
    <span class="gk-spk"><kbd class="gp-k big">${k}</kbd><small>${e.move.focus ?? ''}</small></span>
    <span class="gp-tile-tx"><b>${esc(e.move.nome)}</b>${st}</span></button>`;
  void c;
}

/** Nó de variante A/B (no painel de info ou na lista). */
function noHtml(s: GameState, c: CharId, n: NoEstado, compact = false): string {
  const sv = sv0(s), bl = noBloqueio(sv, c, n.i), liberadoChar = !!charDoSave(s, c);
  const lado = (o: 'a' | 'b') => {
    const on = n.escolha === o, txt = o === 'a' ? n.def.a : n.def.b;
    const can = liberadoChar && (n.comprado || !bl);
    return `<button class="gk-ab${on ? ' on' : ''}" type="button" data-act="${n.comprado ? 'gno' : 'gnolib'}" data-i="${n.i}" data-o="${o}" data-pid="${n.def.alvo}|n${n.i}${o}" data-gnav aria-pressed="${on}" ${can ? '' : 'disabled'}>
      <span class="gk-abk">${o.toUpperCase()}</span><span>${esc(txt)}</span></button>`;
  };
  const head = `<span class="gk-nv${n.nivelOk ? ' ok' : ''}">nv ${n.def.nv}</span><b>${esc(n.alvo?.nome ?? n.def.alvo)}</b>`;
  const foot = !liberadoChar ? '<small class="gp-why">recrute para liberar</small>'
    : n.comprado ? '<small class="gk-free">troca livre</small>'
    : bl === 'nivel' ? `<small class="gp-why">libera no nv ${n.def.nv}</small>`
    : `<span class="gk-cost"><small>liberar</small>${precoHtml(n.custo, s.res)}</span>`;
  return `<div class="gk-no${n.comprado ? ' own' : ''}${compact ? ' sm' : ''}"><div class="gk-no-h">${head}${foot}</div><div class="gk-abs">${lado('a')}${lado('b')}</div></div>`;
}

/** Ficha do golpe mostrado na prévia. */
function infoHtml(s: GameState, pid: string): string {
  const c = focoChar(s), r = moveDe(s, pid);
  if (!r) return '';
  const { m } = r, cor = COR_SLOT[m.slot], art = actor(s).art;
  const proprio = !!art?.has(m.anim);
  const sp = especiaisDe(sv0(s), c).find((e) => e.move.id === m.id);
  const no = nosDe(c, charDoSave(s, c)).find((n) => n.def.alvo === m.id);
  const focus = m.focus ? `<span class="gp-st focus"><i class="gp-focus" aria-hidden="true"></i><b>${m.focus}</b> Focus</span>` : '';
  const cd = m.cd ? `<span class="gp-st"><b>${num(m.cd)} s</b> recarga${m.charges ? ` · ${m.charges} cargas` : ''}</span>` : '';
  const tempo = m.ms ? `<span class="gp-st" title="antecipação / ativo / recuperação"><b>${m.ms.join('/')}</b> ms</span>` : '';
  const variante = r.no ? `<span class="gp-kind new">Variante ${r.no.o.toUpperCase()}</span>` : '';
  let spBox = '';
  if (sp) {
    const track = Array.from({ length: ESPECIAL_NV_MAX }, (_, i) => {
      const k = i + 1, st = k <= sp.nv ? 'on' : k === sp.nv + 1 ? 'next' : '';
      return `<li class="${st}"><b>nv ${k}</b><small>dano +${Math.round(ESPECIAL_DANO_NV * (k - 1) * 100)}%</small>${m.cd ? `<small>recarga −${Math.round(ESPECIAL_CD_NV * (k - 1) * 100)}%</small>` : ''}</li>`;
    }).join('');
    const why = sp.bloqueio === 'nivel' ? `libera no nv ${sp.req}` : sp.bloqueio === 'recursos' ? 'faltam fichas ou fragmentos' : sp.bloqueio === 'bloqueado' ? 'recrute para liberar' : '';
    const up = sp.nv >= ESPECIAL_NV_MAX ? '<span class="gp-cost"><b>Nível máximo</b></span>'
      : sp.nv === 0 ? `<span class="gp-cost"><em>${why || 'chega ao nível e libera grátis'}</em></span>`
      : `<button class="btn sm${sp.bloqueio ? ' ghost' : ''}" type="button" data-act="gup" data-g="${m.id}" ${sp.bloqueio ? 'disabled' : ''}>Upar para nv ${sp.nv + 1}</button>
         <span class="gp-cost"><small>custa</small>${precoHtml(especialCusto(sp.slot as SpSlot, sp.nv + 1), s.res, 16)}${why ? `<em>${why}</em>` : ''}</span>`;
    spBox = `<ol class="gp-track" aria-label="Níveis do especial">${track}</ol><div class="gp-acts">${up}</div>`;
  }
  return `<div class="gp-kick" style="--gc:${cor}"><span class="gp-kind">${SLOT_NOME[m.slot]}</span>${variante}
      <span class="gk-anim${proprio ? ' ok' : ''}">${proprio ? 'animação própria' : 'animação base · arte em produção'}</span></div>
    <h4 class="gp-name" style="--gc:${cor}">${esc(m.nome)}</h4>
    <div class="gp-stats">${focus}${dano(m)}${alcance(m)}${cd}${tempo}</div>
    <div class="gp-cmds">
      <div class="gp-cmdrow"><span class="gp-dev">${KB_IC}<small>Teclado</small></span>${cmdHtml(m.cmd)}</div>
      <div class="gp-cmdrow"><span class="gp-dev">${PAD_IC}<small>Controle</small></span>${cmdHtml(m.cmd, true)}</div>
    </div>
    ${m.desc ? `<p class="gp-desc">${esc(m.desc)}</p>` : ''}
    ${efeitos(m)}
    ${spBox}
    ${no ? `<div class="gk-noinfo"><small class="lbl">Variante</small>${noHtml(s, c, no, true)}</div>` : ''}`;
}

export function golpesHtml(s: GameState): string {
  const c = focoChar(s), def = ELENCO[c], cs = charDoSave(s, c), k = kitAtual(s, c), cur = curSel(s), shown = hover ?? cur;
  const r = moveDe(s, shown), cor = r ? COR_SLOT[r.m.slot] : 'var(--moon)';
  const esp = especiaisDe(sv0(s), c);
  const modelo = def.arma.modelos.find((m) => m.id === (cs?.arma.modelo ?? def.arma.modelos[0].id));
  const gs = grupos(k).map((g) => {
    const body = g.id === 'sp'
      ? esp.map((e) => spTile(c, e, cur, !!cs)).join('')
      : g.moves.map((m, i) => tile(c, m, cur, '', g.id === 'basic' || (g.id === 'air' && m.slot === 'air') ? i + 1 : undefined)).join('');
    return `<section class="gk-g" style="--gc:${COR_SLOT[g.moves[0].slot]}">
      <header class="gk-gh"><b>${g.nome}</b><small>${esc(g.sub)}</small>${cmdHtml(g.cmd)}</header>
      <div class="gk-tiles${g.id === 'basic' || g.id === 'air' ? ' chain' : ''}">${body}</div></section>`;
  }).join('');
  const nos = nosDe(c, cs).map((n) => noHtml(s, c, n)).join('');
  const comprados = nosDe(c, cs).filter((n) => n.comprado).length;
  return `<div class="gp gk">
    <div class="gp-view" style="--gc:${cor}">
      <div class="gp-stage" aria-label="Prévia animada do golpe">
        <span class="gp-badge">Prévia · ${esc(nomeChar(c, cs))}${cs ? '' : ' (não recrutado)'}</span>
      </div>
      <div class="gp-info" aria-live="polite">${r ? infoHtml(s, shown) : ''}</div>
    </div>
    <div class="gp-side">
      <section class="hb-sec">
        <header class="hb-sec-h"><h3>Kit de ${esc(nomeChar(c, cs))}</h3><span class="lbl">${esc(def.arquetipo)}${c === 'heroi' && modelo ? ` · modelo ${esc(modelo.nome)} (troque no Arsenal)` : ''}</span></header>
        <div class="gk-gs">${gs}</div>
        <div class="gk-passiva"><span class="gp-kind">Passiva</span><b>${esc(k.passive.nome)}</b><p>${esc(k.passive.desc)}</p></div>
      </section>
      <section class="hb-sec">
        <header class="hb-sec-h"><h3>Variantes A/B</h3><span class="lbl">${comprados}/6 liberadas · troca livre · passe o mouse para ver</span></header>
        <div class="gk-nos">${nos}</div>
      </section>
      <p class="gp-legend"><span>${cmdHtml(['←', '→'])} escolher</span><span>${PAD_IC} d-pad · ${cmdHtml(['K'], true)} confirma</span></p>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- ações
function select(pid: string): void { sel = pid.split('|')[0]; hover = null; syncView(); }

/** Ações da aba (chamado pelo tabAct). true = tratou. */
export function golpesAct(el: HTMLElement): boolean {
  const a = el.dataset.act, c = focoChar();
  if (a === 'gsel') {
    select(el.dataset.pid!);
    if (typeof matchMedia !== 'undefined' && matchMedia('(max-width: 1300px)').matches) paneEl?.querySelector('.gp-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  if (a === 'gup') {
    const g = el.dataset.g!;
    const ok = acaoElenco((sv) => upEspecial(sv, c, g));
    const n = charDoSave(G(), c)?.esp[g] ?? 0;
    toast(ok ? `${ELENCO[c].kit.specials.find((m) => m.id === g)?.nome}: nv ${n}` : 'Não dá para upar agora');
    return true;
  }
  if (a === 'gno' || a === 'gnolib') {
    const i = +el.dataset.i!, o = el.dataset.o as 'a' | 'b';
    const ok = acaoElenco((sv) => (a === 'gno' ? escolherNo(sv, c, i, o) : liberarNo(sv, c, i, o)));
    const no = ELENCO[c].nos[i];
    sel = no.alvo; hover = null;
    toast(ok ? `${a === 'gnolib' ? 'Liberou: ' : ''}${o.toUpperCase()} · ${o === 'a' ? no.a : no.b}` : 'Não dá para liberar agora');
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- prévia viva
const shownId = (): string => hover ?? curSel(G());

function playShown(): void {
  const s = G(), r = moveDe(s, shownId());
  if (!prev || !r) return;
  prev.playDemo(focoChar(s) + '.' + shownId(), demoDe(r.m, r.k, COR_SLOT[r.m.slot]));
}

/** Atualiza a ficha, a cor e os destaques sem redesenhar o painel (não perde foco nem hover). */
function syncView(): void {
  const pane = paneEl;
  if (!pane || !pane.isConnected) return;
  const s = G(), p = shownId(), r = moveDe(s, p);
  const view = pane.querySelector<HTMLElement>('.gp-view'), info = pane.querySelector<HTMLElement>('.gp-info');
  if (view && r) view.style.setProperty('--gc', COR_SLOT[r.m.slot]);
  const key = p + '|' + (sel ?? '');
  if (info && info.dataset.p !== key) { info.innerHTML = infoHtml(s, p); info.dataset.p = key; }
  pane.querySelectorAll<HTMLElement>('.gk-tile').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.pid === sel)));
  playShown();
}

/** Chamado depois de cada redesenho do painel com a aba Golpes aberta. */
export function golpesMount(pane: HTMLElement): void {
  paneEl = pane;
  const s = G(), host = pane.querySelector<HTMLElement>('.gp-stage');
  if (!host) return;
  prev ??= new GolpePreview();
  host.prepend(prev.el);
  const { art, key } = actor(s);
  prev.setActor(art, key);
  playShown();
  const info = pane.querySelector<HTMLElement>('.gp-info');
  if (info) info.dataset.p = shownId() + '|' + (sel ?? '');
  if (bound.has(pane)) return;
  bound.add(pane);
  // card de golpe: a prévia muda só no clique (gsel). Passar o mouse num lado A/B toca a prévia da variante.
  pane.addEventListener('pointerover', (e) => {
    if (!paneEl || !pane.querySelector('.gk')) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-pid]');
    if (!t || t.classList.contains('gk-tile')) return;
    const p = t.dataset.pid ?? null;
    if (p && p !== hover) { hover = p; syncView(); }
  });
  pane.addEventListener('pointerout', (e) => {
    if (!pane.querySelector('.gk')) return;
    const to = (e.relatedTarget as HTMLElement | null)?.closest?.('[data-pid]:not(.gk-tile)');
    if (!to && hover) { hover = null; syncView(); }
  });
  pane.addEventListener('focusin', (e) => {
    if (!pane.querySelector('.gk')) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-pid]');
    if (!t) return;
    if (t.classList.contains('gk-tile')) { if (t.dataset.pid !== sel) select(t.dataset.pid!); }
    else if (t.dataset.pid !== hover) { hover = t.dataset.pid!; syncView(); }
  });
  // setas andam entre os golpes (sem trocar o personagem em foco)
  pane.addEventListener('keydown', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-gnav]');
    if (!t || !pane.querySelector('.gk')) return;
    const d = e.key === 'ArrowRight' ? 'r' : e.key === 'ArrowLeft' ? 'l' : e.key === 'ArrowDown' ? 'd' : e.key === 'ArrowUp' ? 'u' : null;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    navFrom(pane, t, d);
  });
}

/** Foco espacial entre os elementos navegáveis `[data-gnav]` dentro de `root` (teclado e d-pad). */
export function navFrom(root: HTMLElement, from: HTMLElement | null, d: 'l' | 'r' | 'u' | 'd', sel = '[data-gnav]:not(:disabled)'): void {
  const all = [...root.querySelectorAll<HTMLElement>(sel)].filter((x) => x.offsetParent !== null);
  if (!all.length) return;
  if (!from || !all.includes(from)) { (all.find((x) => x.getAttribute('aria-pressed') === 'true') ?? all[0]).focus(); return; }
  const r0 = from.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best: HTMLElement | null = null, bs = 1e9;
  for (const el of all) {
    if (el === from) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
    const ok = d === 'r' ? dx > 4 && Math.abs(dy) < r0.height * 0.6 : d === 'l' ? dx < -4 && Math.abs(dy) < r0.height * 0.6 : d === 'd' ? dy > 4 : dy < -4;
    if (!ok) continue;
    const sc = d === 'l' || d === 'r' ? Math.abs(dx) + Math.abs(dy) * 3 : Math.abs(dy) + Math.abs(dx) * 0.6;
    if (sc < bs) { bs = sc; best = el; }
  }
  if (!best && (d === 'l' || d === 'r')) { const i = all.indexOf(from); best = all[(i + (d === 'r' ? 1 : -1) + all.length) % all.length]; }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest' });
}

/** Saiu da aba (ou do Hub): para e libera a prévia. */
export function golpesUnmount(): void {
  prev?.dispose(); prev = null; paneEl = null; hover = null;
}

/** Atalhos da aba no Hub: U/I/O mostram o especial. true = tratou. */
export function golpesKey(e: KeyboardEvent): boolean {
  const i = ['u', 'i', 'o'].indexOf(e.key.toLowerCase());
  if (i < 0) return false;
  e.preventDefault();
  select(ELENCO[focoChar()].kit.specials[i].id);
  return true;
}

/** Um passo do laço do Hub (só com a aba Golpes aberta). */
export function golpesTick(dt: number): void {
  if (!prev || !paneEl?.isConnected) return;
  if (document.hidden || !prev.visible) return;
  prev.update(dt);
  prev.draw();
}
