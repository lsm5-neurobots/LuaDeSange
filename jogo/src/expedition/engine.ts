// Engine da expedição: monta o palco + HUD no host, roda o loop com velocidade/pausa e entrega o resultado.
import { initPlan, planLeftover, updatePlan, querRecuar } from './plan';
import { h } from '../core/dom';
import { DEBUG } from '../core/debug';
import { EXP } from '../art/legacy';
import { MAPS } from '../data/maps';
import { lootMapa } from '../data/balance';
import { ZOMBIES, type ZombieId } from '../data/zombies';
import type { ExpeditionConfig, ExpeditionResult } from './types';
import { buildArenas, buildSpots, director, manualSpot, startArena, updateProj } from './director';
import { makeFighter, updateBullets, updateFighter, fighterFrame } from './fighter';
import { initRecruta, recrutaFim, tickRecruta } from './recruta';
import { golpeHud, primeManualGolpes } from './golpes';
import { golpeSlots } from '../data/golpes';
import { attachPad, bindManual, manualKeysHtml, mountTouchPad } from './manual';
import { FOCUS_COST, FOCUS_START, tickCI } from './ci';
import { updateZombie } from './ai';
import { statusSpeed, tickStatus } from './status';
import { updateKitProj } from './proj';
import { makeRenderer } from './render';
import { ambienteHud, initAmbiente, tickAmbiente } from './ambiente';
import { golpeImg, itemImg } from '../art/items';
import { updatePickups } from './pickups';
import { makeEncounters } from './encounters';
import { camFixa, encPrompt, metricasDe, objetivoHud } from './encontros';
import { mountObjetivo } from '../ui/expedition/objetivo';
import { curArena, RS, SK, type World, type ZKind } from './world';
import { ELENCO, isCharId } from '../data/elenco';
import { ciOf } from './ci';
import { agora, skyDia } from '../game/worldClock';
import { Warmer, IdleBank, ambientJobs, T_SOON, T_NEXT, expeditionJobs, fighterJobs, arenaJobs, arenaWarm, arenaKinds, furyJobs, zombieJobs } from './warm';
import { petArt, portrait } from '../art/sprites';
import { openDialog } from '../ui/expedition/dialog';
import { probe, settings } from '../core/settings';
import { perf } from '../core/perf';
import { hxPinClock, hxBegin, hxDt, hxNow, hxPostFrame, hxPreStep, hxRaf, hxSimStart } from './replay'; // verificação: seed/roteiro/passo fixo (desligado sem ?seed/?fixed/?rec)

export interface ExpeditionHandle { destroy(): void; retreat(): void; setSpeed(s: number): void; togglePause(): boolean; log(): string[]; world: World }

/**
 * Câmera da luta (crítica item 1): em arena/escaramuça/WARNING a tela não fica cravada no ponto de trava — enquadra o
 * centro de massa da briga (líder pesa 3, parceiro 1, cada zumbi ativo 1, chefe 2), com lead pra onde o líder olha,
 * suavização e limites: nunca volta antes do trecho já aberto (piso da arena) nem passa da próxima arena; o líder fica
 * sempre a 70+ un. das bordas. Determinística (só estado do mundo), sem alocação. Arena com cenário fixo na tela
 * (encontros.camFixa: perigo 'plataformaMovel' ou gimmick lapa_bonde/amazonia_canoa) trava a câmera no ponto da arena.
 */
let camLock: number | null = null;
export const FIGHT_CAM_SLACK = 150;
export function fightCam(w: World, dt: number): void {
  if (w.phase !== 'fight' && w.phase !== 'warning') { camLock = null; return; }
  // arena com cenário fixo na tela (plataforma em movimento, bonde da Lapa, canoa da Amazônia): câmera travada
  const fixa = camFixa(w);
  if (fixa != null) { camLock = fixa; w.cam = fixa; return; }
  if (camLock == null) camLock = w.cam;
  let lead = w.fs[0];
  for (const f of w.fs) if (!f.down) { lead = f; break; }
  if (!lead) return;
  let sx = lead.x * 3, n = 3;
  for (const f of w.fs) if (f !== lead && !f.down && Math.abs(f.x - lead.x) < 260) { sx += f.x; n++; }
  for (const z of w.zs) {
    if (z.dead || Math.abs(z.x - lead.x) > 230) continue;
    if (z.x < w.cam - 30 || z.x > w.cam + w.W + 30) continue; // ainda entrando de longe: não puxa a câmera
    const k = z.boss ? 2 : 1; sx += z.x * k; n += k;
  }
  let want = sx / n + lead.face * 14 - w.W / 2;
  want = Math.max(lead.x - w.W + 70, Math.min(lead.x - 70, want));
  const floor = w.arenas[w.ai]?.cam ?? 0, next = w.arenas[w.ai + 1]?.cam ?? Infinity;
  const A0 = w.MAP.AREAS?.[0], AZ = w.MAP.AREAS?.[w.MAP.AREAS.length - 1];
  const lo = Math.max(A0 ? A0.x0 : 0, Math.min(camLock, Math.max(floor, camLock - 60)));
  const hi = Math.min(camLock + FIGHT_CAM_SLACK, next - 1, AZ ? AZ.x1 - w.W : Infinity);
  want = Math.max(lo, Math.min(Math.max(lo, hi), want));
  const d = want - w.cam;
  if (Math.abs(d) < 0.05) { w.cam = want; return; }
  w.cam += Math.sign(d) * Math.min(Math.abs(d) * Math.min(1, dt * 3.2), 170 * dt);
}

export function startExpedition(host: HTMLElement, cfg: ExpeditionConfig, onFinish: (r: ExpeditionResult) => void): ExpeditionHandle {
  camLock = null;
  const A = EXP(), map0 = MAPS[cfg.mapId], map = cfg.ondas ? { ...map0, ondas: cfg.ondas } : map0, MAP = (A as any)[map.art] ?? A.MAP;
  A.PIX.setK(SK);
  // MAP.build() (cenário, ~0,5 s) roda dentro da tela de carregamento, depois que ela aparece

  host.innerHTML = '';
  const root = h(`<div class="xp">
    <div class="xp-stage">
      <div class="xp-view"><canvas class="pix" width="${MAP.W * RS}" height="${MAP.H * RS}"></canvas><div class="xp-fx"></div></div>
      <div class="xp-hud">
        <div class="xp-team"></div>
        <div class="xp-wave"><b class="xp-area"></b><span class="xp-info"></span></div>
        <div class="xp-clock" aria-live="off"></div>
      </div>
      <div class="xp-bossbar"><span class="xp-bossname"></span><div class="bar"><i></i></div></div>
      <div class="xp-banner"></div>
      <div class="xp-golpe" aria-live="polite"></div>
      <div class="xp-warning" aria-live="assertive">
        <div class="xp-stripes"></div>
        <div class="xp-wtitle">WARNING</div>
        <div class="xp-wsub"></div>
        <div class="xp-stripes b"></div>
      </div>
      <div class="xp-ia"></div>
      ${cfg.manual ? '<div class="xp-combo" aria-live="off"><b></b><small>HITS</small></div>' : ''}
      ${cfg.manual ? '<div class="xp-keys" aria-label="Controles do modo manual"></div>' : ''}
      <div class="xp-pzdock"></div>
    </div>
    <div class="xp-route"></div>
    <div class="xp-bag"></div>
  </div>`);
  host.appendChild(root);
  const q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
  const cv = q<HTMLCanvasElement>('canvas'), g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const fxEl = q('.xp-fx'), bannerEl = q('.xp-banner'), warnEl = q('.xp-warning'), iaEl = q('.xp-ia');
  const logLines: string[] = [];

  const zk: Partial<Record<ZombieId, ZKind>> = {};
  for (const [id, d] of Object.entries(ZOMBIES)) if (d.art && (A as any)[d.art]) zk[id as ZombieId] = { ...d, id: id as ZombieId, F: (A as any)[d.art] };

  let bannerT = 0, fxSc = 1, fxScT = -1e9;

  let golpeHudT = 0;
  const w: World = {
    cfg, map, A, MAP, W: MAP.W, H: MAP.H, BASE: MAP.BASE, mode: cfg.lua ? 'lua' : 'noite', zk,
    cam: 0, clock: 0, phase: 'fight', phaseT: 0, hitstop: 0, shake: 0, fade: 0, speed: 1, paused: false, pzOpen: false,
    fs: [], zs: [], proj: [], pools: [], warns: [], rings: [], sparks: [], beams: [], items: [], vfx: [], spots: [], arenas: [], ai: 0, boss: null, pendingWave: null,
    kills: 0, killsBy: {}, bag: {}, projetos: [], bauPz: null, miniBoss: false, chefe: false, cleared: 0, maxArea: 1, uid: 0,
    fx(kind, text, wx, y) {
      if (kind === 'burst' && Math.random() < 0.5) return;
      const el = document.createElement('div');
      el.className = 'fx ' + kind;
      el.textContent = text;
      const now = performance.now(); if (now - fxScT > 500) { fxScT = now; fxSc = cv.clientWidth / w.W; } // ler clientWidth força layout: no máx. 2×/s
      const sc = fxSc;
      el.style.left = (wx - w.cam) * sc + 'px';
      el.style.top = y * sc + 'px';
      if (kind.startsWith('dmg')) { // números de dano legíveis na escala da tela (crítica item 27): ~28 px leve, ~38 px pesado em 1080p
        const big = kind.includes('big'), crit = kind.includes('crit');
        el.style.fontSize = Math.max(14, Math.round(sc * (crit ? 9 : big ? 7.5 : 5.6))) + 'px';
        if (!crit) el.style.color = big ? '#ffd23f' : '#ffffff';
        el.style.textShadow = '0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000';
        el.style.zIndex = '3';
      }
      fxEl.appendChild(el);
      setTimeout(() => el.remove(), 650);
    },
    log(t) { if (logLines[0] !== t) { logLines.unshift(t); logLines.length = Math.min(logLines.length, 40); } },
    banner(t, d, cls = '') {
      bannerEl.className = 'xp-banner on ' + cls; bannerEl.textContent = t; bannerT = d;
      // cartão de área (nome do lugar): curto, no terço de cima, sem cobrir a briga (crítica item 20)
      const area = cls.includes('area');
      bannerEl.style.top = area ? '8%' : ''; bannerEl.style.fontSize = area ? 'clamp(14px, 2.4vw, 28px)' : '';
    },
    warning(title, sub) {
      warnEl.querySelector('.xp-wsub')!.textContent = `${title} · ${sub}`;
      warnEl.classList.remove('on'); void warnEl.offsetWidth; warnEl.classList.add('on');
      setTimeout(() => warnEl.classList.remove('on'), 3100);
    },
    setIA(t) { if (iaEl.textContent !== t) iaEl.textContent = t; },
    golpeHud(quem, golpe, cor) { // faixa curta no topo: quem usou qual golpe (no máx. 1 a cada 2,5 s, senão em 8× fica fixa)
      const now = performance.now();
      if (now - golpeHudT < 2500) return;
      golpeHudT = now;
      const el = q('.xp-golpe');
      el.innerHTML = `<small>${quem}</small><b>${golpe}</b>`;
      el.style.setProperty('--gc', cor);
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    },
    openPuzzle(tipo, nome, o) {
      // painel compacto no canto da cena: o mundo segue rodando (zumbis chegando), nada de overlay escuro
      const dock = q(".xp-pzdock");
      dock.innerHTML = ""; dock.classList.add("on");
      let finished = false;
      const end = (ok: boolean) => { if (finished) return; finished = true; dock.classList.remove("on"); dock.innerHTML = ""; o.done(ok); };
      const PZ = A.PUZZLE, tipoPz: Record<string, string> = { comum: "fio", medico: "num", militar: "sym", raro: "sym" };
      let pz: { cancel(): void; hint(): boolean } | null = null;
      if (PZ) {
        try {
          pz = PZ.mount(dock, { tipo: tipoPz[tipo] || "fio", tempo: 0, bau: nome, auto: false, desistir: true, dock: true, teclado: true, dica: o.dica, dicaNome: o.dicaNome, onErr: o.onErr, onDone: (r: any) => end(!!r?.ok) });
        } catch (e) { console.warn(e); }
      }
      if (!pz) { // sem a arte do puzzle: só dá pra desistir
        dock.innerHTML = `<div class="xp-pzfb"><b>${nome}</b><button type="button">Desistir (Esc)</button></div>`;
        (dock.querySelector("button") as HTMLButtonElement).onclick = () => end(false);
      }
      return {
        cancel() { if (finished) return; finished = true; pz?.cancel(); dock.classList.remove("on"); dock.innerHTML = ""; },
        hint: () => pz?.hint() ?? false,
      };
    },
  };

  // squad
  A.GORE.clear();
  buildArenas(w);
  if (cfg.ausentes?.length) w.log(`Rastros: ${cfg.ausentes.length} tipo${cfg.ausentes.length > 1 ? 's' : ''} de zumbi deste mapa não ${cfg.ausentes.length > 1 ? 'apareceram' : 'apareceu'} nesta noite.`);
  initPlan(w);
  buildSpots(w);
  w.fs = cfg.team.map((m, i) => makeFighter(w, m, i));
  initRecruta(w);
  if (cfg.manual && w.fs[0]) { primeManualGolpes(w.fs[0]); w.fs[0].sp = FOCUS_START; }
  const manualPad = cfg.manual ? bindManual(hxNow) : null;
  if (manualPad) attachPad(w, manualPad);
  const dropTouch = manualPad ? mountTouchPad(q('.xp-stage'), manualPad) : () => {};
  { // contador de combo estilo CI: número grande que pula a cada acerto e some 2 s depois do último
    const ce = root.querySelector('.xp-combo') as HTMLElement | null, cb = ce?.querySelector('b') as HTMLElement | null;
    (w as any).comboHud = (n: number) => {
      if (!ce || !cb) return;
      if (n < 2) { ce.classList.remove('on', 'pop'); return; }
      cb.textContent = 'x' + n;
      ce.classList.toggle('hot', n >= 10); ce.classList.toggle('mega', n >= 25);
      ce.classList.add('on'); ce.classList.remove('pop'); void ce.offsetWidth; ce.classList.add('pop');
    };
  }
  w.ai = Math.max(0, Math.min(w.arenas.length - 1, cfg.inicio ?? 0));
  const first = w.arenas[w.ai];
  w.cam = first.cam;
  w.fs.forEach((f, i) => { f.x = w.cam + 110 - i * 26; f.y = 178 + (i ? 16 : 0); });
  w.spots.forEach((s) => { if (s.x < w.cam + w.W) s.done = true; });
  startArena(w);
  hxBegin(w); // verificação: fixa o relógio do roteiro ANTES do ambiente (senão o céu troca no 1º segundo)
  hxPinClock();
  initAmbiente(w); // dia, clima e Lua de Sangue pelo relógio do mundo (antes de pré-gerar os tiles)
  w.banner(cfg.lua ? 'LUA DE SANGUE' : map.nome.toUpperCase(), 1.3, cfg.lua ? 'fail area' : 'area');

  const renderer = makeRenderer(w, g);
  // ---- carregamento: gera antes o que aparece nos primeiros segundos; o resto vai em segundo plano ----
  const warm = new Warmer();
  (w as any).warm = warm; if (DEBUG) (window as any).__xpw = w; // diagnóstico/testes
  let loadEl!: HTMLElement, loadBar!: HTMLElement, loadMsg!: HTMLElement;
  const openLoad = (small: string, title: string, msg: string) => {
    loadEl = h(`<div class="xp-loading" role="status" aria-live="polite"><div class="xp-lbox">
      <small>${small}</small><b>${title}</b><div class="xp-lbar"><i></i></div><span class="xp-lmsg">${msg}</span></div></div>`);
    root.querySelector('.xp-stage')!.appendChild(loadEl);
    loadBar = loadEl.querySelector('i') as HTMLElement; loadMsg = loadEl.querySelector('.xp-lmsg') as HTMLElement;
  };
  openLoad(cfg.lua ? 'Noite de Lua de Sangue' : 'Expedição', map.nome, 'Preparando a rota…');
  probe.reset();
  const petW = cfg.pet ? { art: petArt(cfg.pet.tipo, cfg.pet.variante), id: cfg.pet.tipo + cfg.pet.variante } : null;
  // chefes: quadros de ~1 MB, ~30 ms cada mesmo em máquina boa — não dá pra gerar em segundo plano sem pico,
  // então a arena de chefe sempre carrega o kit da forma normal inteiro (aqui ou num "WARNING" de carga ao chegar nela)
  const bossKinds = (i: number) => arenaKinds(w, i).filter((k) => ZOMBIES[k].boss);
  const bossDone = new Set<number>();
  let loading = true, loadT0 = performance.now(), jobsRest: ReturnType<typeof expeditionJobs>['rest'] = [], jobsSoon: typeof jobsRest = [], jobsNext: typeof jobsRest = [], essN = 0, coreN = 0, loadBase = 0, mustAll = false, prep = 0;
  const PREP: [string, () => void][] = [
    ['Montando o cenário…', () => { if (!MAP._built) { MAP.build(); MAP._built = true; } }],
    ['Montando o cenário…', () => { MAP.warm?.(w.cam); }],
    ['Acordando os mortos…', () => {
      const j = expeditionJobs(w, petW), bk = bossKinds(w.ai);
      coreN = warm.add(j.essential, false, T_SOON); essN = coreN + warm.add(j.extended, false, T_SOON) + warm.add(bk.flatMap((k) => zombieJobs(w, k, ['normal'])), false, T_SOON);
      mustAll = bk.length > 0; bossDone.add(w.ai); jobsRest = j.rest; jobsSoon = j.soon; jobsNext = j.next;
    }],
  ];
  /** Chegou numa arena de chefe que ainda não foi gerada: tela de carga curta antes do WARNING. */
  function bossGate(): boolean {
    if (bossDone.has(w.ai)) return false;
    bossDone.add(w.ai);
    const bk = bossKinds(w.ai);
    if (!bk.length) return false;
    loadBase = warm.done; coreN = essN = warm.add(bk.flatMap((k) => zombieJobs(w, k, ['normal'])), true);
    if (!essN) return false;
    openLoad('WARNING', ZOMBIES[bk[0]].nome, 'O chefe está chegando…');
    loadT0 = performance.now(); mustAll = true; jobsRest = []; loading = true;
    return true;
  }
  function loadStep(): boolean { // true = terminou
    const t0 = performance.now();
    while (prep < PREP.length && performance.now() - t0 < 8) { loadMsg.textContent = PREP[prep][0]; PREP[prep++][1](); }
    if (prep < PREP.length) { loadBar.style.width = (prep / PREP.length) * 25 + '%'; return false; }
    warm.run(Math.max(2, 10 - (performance.now() - t0)), Infinity); // carregando: sempre pelo menos 1 quadro por fatia
    const got = warm.done - loadBase, p = essN ? Math.min(1, got / essN) : 1;
    loadBar.style.width = 25 + p * 75 + '%';
    // Fecha quando: tudo pronto; ou o núcleo (squad/zumbis chegando) pronto e já passou 2,5 s — máquina rápida segue
    // o resto em segundo plano sem picos; máquina lenta espera também os golpes/reações da 1ª arena (senão a 1ª luta
    // gera tudo na hora e despenca). Arena de chefe espera o kit do chefe. Teto de 20 s; o que faltar vai pra fila de segundo plano.
    const el = performance.now() - loadT0, coreDone = got >= coreN, fast = warm.avgCost() < 18; // ~10 ms por personagem numa máquina boa, ~40 ms numa lenta
    const wait = got < essN && warm.pending > 0 && el < 20000 && (!coreDone || mustAll || el < 9000 || !fast); // golpes do squad + reações da 1ª arena (estendido): até 9 s na máquina rápida (1ª sessão; depois vem do disco)
    if (wait) { loadMsg.textContent = mustAll && !jobsRest.length ? 'O chefe está chegando…' : coreDone ? 'Afiando as armas…' : 'Acordando os mortos…'; return false; }
    warm.add(jobsSoon, false, T_SOON); warm.add(jobsNext, false, T_NEXT); warm.add(jobsRest);
    loadEl.classList.add('off'); setTimeout(() => loadEl.remove(), 400);
    return true;
  }
  let warnedAi = -1, furyQ = false;
  /** Teto do quadro com folga: o trabalho de fundo para antes de 25 ms, para o intervalo ficar acima de 30 fps. */
  const FRAME_MS = 22;
  /** Segundo plano: no máximo uns milissegundos de sobra. Job que não cabe é pulado (warm.run puxa um mais barato). */
  const idleBank = new IdleBank();
  // virada de fase do dia chegando (~40 s): céu/clima do tom novo gerados fora da luta, 1 job por quadro (warm.ts ambientJobs)
  let ambT = 0; const ambDone = new Set<string>(), ambQ: ReturnType<typeof ambientJobs> = [];
  function idleWork(frameStart: number, _rawDt: number) {
    if (w.ai !== warnedAi) { // arena nova: ela e as escaramuças seguintes sobem na fila; a próxima vem logo atrás
      warnedAi = w.ai;
      const a = arenaWarm(w, w.ai), b = arenaWarm(w, w.ai + 1);
      warm.add(a.soon, false, T_SOON); warm.add(b.soon, false, T_SOON); warm.add(a.next, false, T_NEXT); warm.add(arenaJobs(w, w.ai + 1, true));
    }
    if (w.boss && !furyQ && w.boss.hp < w.boss.maxhp * 0.6) { furyQ = true; warm.add(furyJobs(w, w.boss.kind).filter((j) => /\|(idle|walk)\|/.test(j.k)), true); }
    let left = FRAME_MS - (performance.now() - frameStart);
    if (left < 2) return;
    if (MAP.idle) { const t = performance.now(), r = MAP.idle(Math.min(3, left - 1)); perf.add(4, performance.now() - t); if (r) return; }
    if (!cfg.lua && (ambT -= 1) <= 0) { ambT = 60; const m = skyDia(agora() + 40000); if (m !== w.mode && !ambDone.has(m)) { ambDone.add(m); ambQ.push(...ambientJobs(w, m)); } }
    if (ambQ.length && w.phase !== 'fight' && performance.now() - frameStart < 6) { const t = performance.now(); ambQ.shift()!.run(); perf.add(5, performance.now() - t); return; }
    idleBank.run(warm, frameStart); // crédito por quadro (warm.ts: IdleBank)
  }
  const enc = makeEncounters(w, q('.xp-stage')); // sobreviventes/pets no mapa: diálogo + missão + chance de recrutar
  w.manualJ = (f, commit) => encPrompt(w, f, commit) ?? enc.prompt(f, commit) ?? manualSpot(w, f, commit);
  const objUi = mountObjetivo(q('.xp-stage')); // banner de entrada da arena + objetivo (mapas com rota)
  const nAreas = w.map.rota?.length && w.map.areasRota?.length ? w.map.areasRota.length : MAP.AREAS.length;


  const teamEl = q('.xp-team');
  const renderTeam = () => {
    teamEl.innerHTML = w.fs.map((f, i) => `<div class="xp-card"><b>${f.m.nome}</b> <span>nv ${f.m.lv} · ${f.w.nome}</span>
    <div class="bar hp${i === 0 && cfg.manual ? ' lead' : ''}"><u data-rhp="${i}"></u><i data-hp="${i}"></i></div><div class="bar sp${i === 0 && cfg.manual ? ' focus' : ''}"><i data-sp="${i}"></i>${i === 0 && cfg.manual ? '<em>FOCUS</em>' : ''}</div>
    <div class="xp-gs">${golpeHud(f).map((g, k) => `<i data-g="${i}.${k}" style="--gc:${g.cor}" title="${g.nome}">${golpeImg(g.id, 28)}</i>`).join('')}</div></div>`).join('');
  };
  renderTeam();
  (w as any).teamChanged = () => renderTeam(); // troca líder ⇄ parceiro (segurar H)
  // recruta resgatado com vaga no squad: entra na hora, onde ele está, e passa a lutar (quadros gerados em segundo plano)
  w.addFighter = (m, x, y, o = {}) => {
    if ((!o.guest && w.fs.filter((f) => !f.guest).length >= 2) || w.fs.some((f) => f.m.id === m.id)) return false;
    const f = makeFighter(w, m, w.fs.length);
    f.x = x; f.y = y; f.face = 1;
    if (o.guest) f.guest = true;
    w.fs.push(f);
    warm.add(fighterJobs(w, f, f.rig === 'vigia' ? ['idle', 'run', 'guard', 'advance', 'combo', 'hurt'] : ['idle', 'walk', 'run', 'combo', 'guard', 'hurt']), true);
    warm.add(fighterJobs(w, f), false, T_SOON);
    renderTeam();
    w.fx('burst', o.guest ? 'JUNTOS!' : 'NO SQUAD!', x, y - 80);
    w.log(o.guest ? `<b>${m.nome}</b> luta junto: vença o chefe para recrutar.` : `<b>${m.nome}</b> entrou no squad e vai lutar junto até o fim da expedição.`);
    return true;
  };
  w.dialogo = (falas, kicker, onEnd) => {
    w.pzOpen = true;
    const L = falas.map((x) => ({ nome: x.quem.m.nome, cor: x.quem.guest ? '#ffb030' : '#ff4a5a', retrato: x.quem.art ? portrait(x.quem.art, 88) : null, texto: x.texto, lado: (x.quem.guest ? 'l' : 'r') as 'l' | 'r' }));
    openDialog(q('.xp-stage'), L, { kicker, paused: () => w.paused, pace: () => w.speed, onEnd: () => { w.pzOpen = false; onEnd(); } });
  };
  const routeEl = q('.xp-route');
  const buildRoute = () => {
    routeEl.innerHTML = w.arenas.map((a, i) => {
      const b = a.list.some((k) => ZOMBIES[k].boss === 'chefe'), mb = a.list.some((k) => ZOMBIES[k].boss === 'mini');
      return `<i class="${i < w.ai ? 'done' : i === w.ai ? 'now' : ''} ${mb ? 'mb' : ''} ${b ? 'b' : ''}" title="${a.def ? a.def.titulo + ' · ' : ''}${a.area.n} ${a.area.short} · arena ${a.k + 1}"${a.def ? ` data-tipo="${a.def.tipo}"` : ''}></i>`;
    }).join('');
  };
  buildRoute();
  let lastAi = -1;
  let t0 = performance.now();

  let hudT = 0;
  // HUD: só escreve no DOM quando o valor muda (evita estilo/layout a cada 100 ms)
  const memo = new WeakMap<Element, string>();
  const put = (el: HTMLElement, k: 'w' | 't' | 'h', v: string) => { const key = k + v; if (memo.get(el) === key) return; memo.set(el, key); if (k === 'w') el.style.width = v; else if (k === 't') el.textContent = v; else el.innerHTML = v; };
  function hud() {
    w.fs.forEach((f, i) => {
      put(teamEl.querySelector(`[data-hp="${i}"]`) as HTMLElement, 'w', ((f.hp / f.maxhp) * 100).toFixed(1) + '%');
      put(teamEl.querySelector(`[data-rhp="${i}"]`) as HTMLElement, 'w', (Math.min(1, (f.hp + (f.rhp ?? 0)) / f.maxhp) * 100).toFixed(1) + '%'); // vida recuperável (faixa clara)
      const sp = teamEl.querySelector(`[data-sp="${i}"]`) as HTMLElement;
      put(sp, 'w', f.sp.toFixed(1) + '%');
      sp.parentElement!.classList.toggle('full', f.sp >= 100);
      golpeHud(f).forEach((g, k) => {
        const el = teamEl.querySelector(`[data-g="${i}.${k}"]`) as HTMLElement | null;
        if (!el) return;
        el.style.setProperty('--p', String(g.pronto));
        el.classList.toggle('ok', g.pronto >= 1 && (i !== 0 || !cfg.manual || f.sp >= (g.cost ?? FOCUS_COST))); // líder: precisa de Focus (kit: 30/30/60)
        el.classList.toggle('now', f.state === 'golpe' && f.gr?.id === g.id);
      });
    });
    const ar = curArena(w);
    { const ix = ar.def ? (w.map.areasRota ?? []).indexOf(ar.area.id) : -1; put(q('.xp-area'), 't', `ÁREA ${ix >= 0 ? ix + 1 : ar.area.n}/${nAreas} · ${ar.area.short}`); }
    { const ah = ambienteHud(w), ce = q('.xp-clock'); put(ce, 'h', ah.html); ce.classList.toggle('lua', ah.lua); ce.classList.toggle('warn', ah.warn); }
    put(q('.xp-info'), 't', `arena ${w.ai + 1}/${w.arenas.length} · abates ${w.kills}`);
    const bag = Object.entries(w.bag).filter(([, v]) => v);
    put(q('.xp-bag'), 'h', (bag.length ? '<span class="lbl">Mochila</span> ' + bag.map(([k, v]) => `<span title="${k.replace('_', ' ')}">${itemImg(k as any, 18)}<b>×${v}</b></span>`).join(' ') : '<span class="lbl">Mochila vazia</span>')
      + (w.projetos.length ? ` <span class="proj">${itemImg('projeto', 18)}${w.projetos.join(', ')}</span>` : ''));
    const bb = q('.xp-bossbar');
    if (w.boss && !w.boss.dead) {
      bb.classList.add('on'); bb.classList.toggle('furia', !!w.boss.fury);
      put(q('.xp-bossname'), 't', w.boss.K.nome + (w.boss.fury ? ' · FÚRIA' : '') + (w.boss.state === 'dazed' ? ' · ATORDOADO' : w.boss.vuln ? ' · VULNERÁVEL' : ''));
      put(bb.querySelector('i') as HTMLElement, 'w', Math.max(0, (w.boss.hp / w.boss.maxhp) * 100).toFixed(1) + '%');
    } else bb.classList.remove('on');
    if (w.phase === 'go' || (w.phase === 'walk' && bannerT <= 0)) { if (bannerEl.className !== 'xp-banner on go') { bannerEl.className = 'xp-banner on go'; bannerEl.textContent = 'GO ➜'; } }
    else if (bannerT <= 0 && bannerEl.className !== 'xp-banner') bannerEl.className = 'xp-banner';
    if (w.ai !== lastAi) { lastAi = w.ai; buildRoute(); }
    if (cfg.manual && w.fs[0]) {
      const keys = q('.xp-keys');
      if (keys && w.bauPz) put(keys, 'h', '<span class="hot"><kbd>1</kbd>–<kbd>9</kbd> ou clique: puzzle do baú</span><span class="hot"><kbd>Esc</kbd> desistir</span><span>zumbis atacando: seja rápido!</span>');
      else if (keys) put(keys, 'h', manualKeysHtml(golpeHud(w.fs[0]), w.manualJ?.(w.fs[0], false) ?? null, w.fs[0].m.kit ? 3 : golpeSlots(w.fs[0].m.lv), w.fs[0].sp, FOCUS_COST, !!w.fs[0].m.kit));
    }
    enc.hud();
    objUi.update(objetivoHud(w));
  }

  /** Contadores de desafio que os kits gravam no lutador (`(f as any)[stat]`), por personagem do elenco. */
  function statsDoElenco(W: World, met?: { danoRecebido: number }): Record<string, Record<string, number>> {
    const out: Record<string, Record<string, number>> = {};
    for (const f of W.fs) {
      const id = String(f.m.charId ?? '');
      const def = id && isCharId(id) ? ELENCO[id] : null;
      if (!def) continue;
      const F = f as any, chefe = !!W.chefe;
      // desafios de chefe (valem 1 quando a vitória sobre o chefe cumpre a condição)
      const gerais: Record<string, number> = {
        comboMax: ciOf(W).best,
        chefeVeropeso: chefe && cfg.mapId === 'veropeso' ? 1 : 0,
        chefeSemDano: chefe && met?.danoRecebido === 0 ? 1 : 0,
        chefeSemEsquiva: chefe && !(W as any).mvLog?.[`m:${id}.${def.kit.dodge.id}`] ? 1 : 0,
        chefeSoProj: chefe && !F.golpesMelee ? 1 : 0,
      };
      for (const d of def.desafios) {
        const v = F[d.stat] ?? gerais[d.stat] ?? (W as any).mvLog?.[d.stat];
        if (typeof v === 'number' && v > 0) (out[id] ??= {})[d.stat] = v;
      }
    }
    return out;
  }
  let finished = false, recuou = false;
  function finish(sucesso: boolean) {
    if (finished) return;
    finished = true;
    alive = false;
    const r: ExpeditionResult = {
      mapId: cfg.mapId, sucesso, areaAlcancada: w.maxArea, totalAreas: nAreas, arenasLimpas: w.cleared, totalArenas: w.arenas.length,
      abates: w.kills, abatesPorTipo: { ...w.killsBy }, abatesPorForma: { ...(w.killsForm ?? {}) }, itensSobra: planLeftover(w), kitsUsados: w.kitsUsados ?? 0, loot: { ...w.bag }, projetos: [...w.projetos], armas: [...(w.armasAchadas ?? [])],
      miniBoss: w.miniBoss, chefe: w.chefe, lua: cfg.lua, primeira: cfg.primeira, recuou: !sucesso && recuou, duracao: (performance.now() - t0) / 1000, teamIds: cfg.team.map((m) => m.id), // quem entrou no caminho ganha o XP via encontros (entrou)
      encontros: enc.results(),
      metricas: metricasDe(w, (performance.now() - t0) / 1000),
    };
    const rec = recrutaFim(w);
    if (rec) r.recruta = rec;
    r.statsChar = statsDoElenco(w, r.metricas);
    if (sucesso) for (const [k, v] of Object.entries(lootMapa(cfg.mapId).vitoria)) r.loot[k as keyof typeof r.loot] = (r.loot[k as keyof typeof r.loot] ?? 0) + (v ?? 0);
    onFinish(r);
  }

  /** fase → número (etiqueta dos picos no ?perf=1) */
  const PH: Record<string, number> = { fight: 1, walk: 2, go: 3, warning: 4, victory: 5, failed: 6, done: 7, approach: 8, search: 9, chest: 10 };
  let alive = true, last = performance.now();
  const prof = { n: 0, sum: 0, worst: 0, workSum: 0, workWorst: 0, manual: !!cfg.manual, preset: '' };
  (w as any).prof = prof;
  function loop(now: number) {
    if (!alive) return;
    const rawDt = hxDt(now - last), dt = Math.min(0.05, rawDt / 1000);
    last = now;
    if (loading) {
      perf.skip(now);
      try { if (loadStep()) { loading = false; if (!w.clock) t0 = performance.now(); last = performance.now(); hxSimStart(w); } } catch (e) { console.error(e); loading = false; loadEl.remove(); hxSimStart(w); }
      hxRaf(loop);
      return;
    }
    if (bossGate()) { perf.skip(now); hxRaf(loop); return; }
    probe.frame(rawDt); // modo gráfico automático (fora das telas de carga)
    perf.begin(now);
    if (perf.on) perf.tag(w.ai * 100 + (PH[w.phase] ?? 99));
    const simNow = !w.paused && !w.pzOpen;
    try {
      hxPreStep(w, simNow);
      if (!w.paused && !w.pzOpen) {
        const steps = w.speed > 4 ? Math.ceil(w.speed / 4) : 1, sdt = (dt * w.speed) / steps;
        for (let i = 0; i < steps; i++) {
          w.clock += sdt;
          w.shake = Math.max(0, w.shake - sdt);
          tickCI(w, sdt); // combo some, vida recuperável escoa
          if (bannerT > 0) bannerT -= sdt;
          if (w.hitstop > 0) w.hitstop -= sdt;
          else {
            w.fs.forEach((f) => updateFighter(w, f, sdt));
            w.zs.forEach((z) => updateZombie(w, z, (z.st ? sdt * statusSpeed(z) : sdt) * (z.spdK ?? 1))); // spdK: elite veloz/furioso/preparando golpe (encontros/eliteMod)
            tickStatus(w, sdt); // sedado, queimando, lento, flutuando... (kit do elenco)
            updateKitProj(w, sdt);
            tickRecruta(w);
            updateBullets(w, sdt);
            updateProj(w, sdt);
            director(w, sdt);
            fightCam(w, sdt);
            updatePlan(w, sdt);
            updatePickups(w, sdt);
            enc.update(sdt);
          }
        }
      }
      perf.mark('update');
      renderer.draw(w.paused ? 0 : dt * w.speed);
      perf.mark('render');
      hxPostFrame(w, simNow);
      tickAmbiente(w, dt);
      hudT -= dt;
      if (hudT <= 0) { hudT = 0.1; hud(); } // HUD em DOM a 10 Hz
      perf.mark('hud');
      if (w.phase === 'done') { perf.end(w.zs.length); if (w.recuo) recuou = true; finish(w.chefe); return; } // recuo: arena perdida (encontros) guarda o loot
      if (!finished && querRecuar(w)) { recuou = true; w.log('<b>Recuo</b> (plano): vida do squad baixa e sem kits; voltando com o loot.'); finish(false); return; }
      if (!w.pzOpen) idleWork(now, rawDt);
      perf.mark('idle');
      perf.end(w.zs.length, w.sparks.length + w.vfx.length);
      const work = performance.now() - now;
      if (!w.paused && rawDt > 0 && rawDt < 200 && w.clock > 1.2) {
        prof.n++; prof.sum += rawDt; if (rawDt > prof.worst) prof.worst = rawDt;
        prof.workSum += work; if (work > prof.workWorst) prof.workWorst = work;
        prof.preset = settings.preset;
      }
    } catch (e) { console.error(e); }
    hxRaf(loop);
  }
  hxRaf(loop);
  void fighterFrame;

  return {
    world: w,
    destroy() { alive = false; objUi.destroy(); w.bauPz?.h?.cancel(); w.bauPz = null; manualPad?.destroy(); dropTouch(); warm.clear(); enc.destroy(); host.innerHTML = ''; },
    retreat() { if (!finished) { recuou = true; w.log('O squad recuou com o loot.'); finish(false); } },
    setSpeed(s) { w.speed = s; },
    togglePause() { w.paused = !w.paused; return w.paused; },
    log: () => logLines,
  };
}
