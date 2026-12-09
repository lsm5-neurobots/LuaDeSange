// Tela da expedição (sempre manual: você controla o líder; a IA, o parceiro e o pet) + modal de resultado.
import './expedition.css';
import '../expedition/dialog.css';
import type { Screen } from '../../core/router';
import { go } from '../../core/router';
import { esc } from '../../core/dom';
import { startExpedition, type ExpeditionHandle } from '../../expedition/engine';
import { hxConfig, hxSeedConfig } from '../../expedition/replay';
import type { ExpeditionConfig, ExpeditionResult } from '../../expedition/types';
import type { ExpeditionPlan } from '../../expedition/plan';
import { G, mutate, startNewGame, hasGame } from '../../game/state';
import { gastar as gastarEnergia, devolver as devolverEnergia, podeExpedir, energiaIsentaAqui, relogioEnergia } from '../../game/energia';
import { abrirSemEnergia } from '../hub/energia';
import { toast } from '../widgets/toast';
import { buildExpedition } from '../../game/team';
import { applyExpedition, type RewardSummary } from '../../game/rewards';
import { premioTexto } from '../../game/desafios';
import { itemCount, takeItems } from '../../game/market';
import { missionText, pct } from '../../game/encounters';
import { MAPS, DEFAULT_MAP } from '../../data/maps';
import { WEAPONS, type WeaponFamily } from '../../data/weapons';
import { ZOMBIES, type ZombieId } from '../../data/zombies';
import { RESOURCES, type ResId } from '../../data/resources';
import { RECRUITS, PETS } from '../../data/recruits';
import type { ItemMk } from '../../data/market';
import type { Grade } from '../../data/grades';
import { recruitArt, petArt } from '../../art/sprites';
import { itemImg, weaponImg } from '../../art/items';
import { openModal, type ModalHandle } from '../widgets/modal';
import { mountHud, type HudHandle } from '../expedition/hud';
import { mountRecrutaHud, recrutaFimHtml, type RecrutaFim } from '../expedition/recrutaHud';
import { gradeBadge } from '../widgets/grade';
import { tightPortrait } from '../hub/live';
import { DEBUG } from '../../core/debug';

/** Os botões 2×/4×/8× só existem com ?debug (testes/medições). */
const SPEED_DEV = DEBUG && typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

/**
 * Monta a expedição a partir do Hub: time do Hub (`buildExpedition`) + mochila. Leva até 3 kits
 * e 1 de cada bônus (adrenalina/colete); o que sobrar volta no fim (applyExpedition devolve `itensSobra`).
 */
function montar(mapId: string): ExpeditionConfig {
  const s0 = G();
  const config = buildExpedition(s0, mapId);
  const want: Partial<Record<ItemMk, number>> = {};
  if (itemCount(s0, 'kit_cura')) want.kit_cura = Math.min(3, itemCount(s0, 'kit_cura'));
  for (const b of ['adrenalina', 'colete'] as ItemMk[]) if (itemCount(s0, b)) want[b] = 1;
  let got: Partial<Record<ItemMk, number>> = {};
  mutate((st) => { st.ultimoMapa = mapId; got = takeItems(st, want); });
  if (got.adrenalina) config.bonus.dano *= 1.15;
  if (got.colete) config.bonus.vida *= 1.15;
  const plano: ExpeditionPlan = { recrutar: true, usarKits: true, kitLimiar: 0.35, isca: 0, itens: got, recuarVida: 0 };
  config.plano = plano;
  config.manual = true;
  return config;
}

/** Conta os números com data-count (de data-from ou 0) em ~1,1 s, com tique de moeda no fim. */
function contarFichas(root: HTMLElement): void {
  const els = [...root.querySelectorAll<HTMLElement>('[data-count]')];
  if (!els.length) return;
  const reduz = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now(), dur = reduz ? 0 : 1100;
  const step = (now: number) => {
    const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3);
    for (const el of els) {
      const from = +(el.dataset.from ?? 0), to = +(el.dataset.count ?? 0), v = Math.round(from + (to - from) * e);
      el.textContent = (el.dataset.from ? '' : '+') + v.toLocaleString('pt-BR');
    }
    if (k < 1 && root.isConnected) requestAnimationFrame(step);
    else root.querySelector('.lt-fichas')?.classList.add('done');
  };
  requestAnimationFrame(step);
}

export function expeditionScreen(): Screen {
  let handle: ExpeditionHandle | null = null, modal: ModalHandle | null = null, hud: HudHandle | null = null;
  let onVis: (() => void) | null = null, onKeyGate: ((e: KeyboardEvent) => void) | null = null;
  let offRecruta: (() => void) | null = null;

  function showResult(r: ExpeditionResult, sum: RewardSummary) {
    const kills = Object.entries(r.abatesPorTipo).map(([k, n]) => `<span>${ZOMBIES[k as ZombieId].nome} <b>×${n}</b></span>`).join('') || '<span>nenhum</span>';
    // fichas: contagem animada (0 → ganho; total antes → depois); fragmento lunar e XP ao lado
    const fGanho = sum.loot.fichas ?? 0, fAntes = sum.fichasAntes ?? Math.max(0, Math.floor(G().res.fichas ?? 0) - fGanho);
    const frag = sum.loot.fragmento_lunar ?? 0;
    const loot = `<div class="lt lt-fichas" title="${RESOURCES.fichas.desc}">${itemImg('fichas', 40)}<b data-count="${fGanho}">+0</b><span>fichas</span>
        <small class="lt-tot">total <b data-from="${fAntes}" data-count="${fAntes + fGanho}">${fAntes.toLocaleString('pt-BR')}</b></small>
        ${sum.bonusFichas ? `<small class="lt-bonus">+${sum.bonusFichas} da equipe</small>` : ''}</div>`
      + (frag ? `<div class="lt lt-frag">${itemImg('fragmento_lunar', 40)}<b>+${frag}</b><span>${frag === 1 ? 'fragmento lunar' : 'fragmentos lunares'}</span></div>` : '');
    const perdeu = !r.sucesso && !r.primeira && !r.recuou;
    const m = MAPS[r.mapId];
    const head = r.sucesso
      ? (() => { const bosses = [...new Set(Object.values(m?.ondas ?? {}).flat(2))].filter((k) => ZOMBIES[k as ZombieId]?.boss && (k !== 'brutamonte' && ZOMBIES[k as ZombieId].boss !== 'mini' || r.miniBoss)).map((k) => ZOMBIES[k as ZombieId].nome);
          return `<p class="xr-head ok">${esc(m?.nome ?? 'Mapa')} limpo! <b>${esc(bosses.join(' e '))}</b> ${bosses.length > 1 ? 'derrotados' : 'derrotado'}.</p>`; })()
      : r.primeira
        ? `<p class="xr-head ok">Primeira saída! Você recuou na área ${r.areaAlcancada}/${r.totalAreas} e trouxe <b>todo o loot</b>. Fique mais forte no Hub e volte pra ir mais longe.</p>`
        : r.recuou ? `<p class="xr-head ok">Você <b>recuou</b> na área ${r.areaAlcancada}/${r.totalAreas} e trouxe <b>todo o loot</b>.</p>`
        : `<p class="xr-head bad">A equipe caiu na área ${r.areaAlcancada}/${r.totalAreas} e voltou com metade do loot.</p>`;
    // progresso: só a área (a contagem de arenas limpas some quando a expedição começa no meio da rota, ex.: testes)
    const areaPct = Math.round((r.areaAlcancada / Math.max(1, r.totalAreas)) * 100);
    const segs = Array.from({ length: r.totalAreas }, (_, i) => `<i class="${i < r.areaAlcancada ? 'on' : ''}"></i>`).join('');
    const extras = [
      sum.projetoVitoria ? `<li class="moon">${itemImg('projeto', 24)}<span>1ª vitória no mapa: <b>projeto de ${esc(sum.projetoVitoria.toLowerCase())}</b> garantido · evolua a raridade no Arsenal</span></li>` : '',
      sum.projetosNovos.length ? `<li class="moon">${itemImg('projeto', 24)}<span>Projeto: <b>${sum.projetosNovos.join(', ')}</b> · use no Arsenal pra evoluir a raridade</span></li>` : '',
      sum.armasNovas?.length ? `<li class="moon"><span>Arma: <b>${sum.armasNovas.map((n) => { const f = (Object.keys(WEAPONS) as WeaponFamily[]).find((k) => n.startsWith(WEAPONS[k].nomes.comum) || n.startsWith(WEAPONS[k].nome)); return (f ? weaponImg(f, 'comum', 24) : '') + n; }).join(', ')}</b></span></li>` : '',
      sum.ups.length ? `<li class="up"><span>Subiu de nível: <b>${sum.ups.map(esc).join(' · ')}</b> · pontos novos na Ficha</span></li>` : '',
      sum.lembrancas?.length ? `<li class="up"><span>Lembrança: <b>${sum.lembrancas.map((l) => esc(l.nome)).join(', ')}</b></span></li>` : '',
      ...(sum.desafiosFeitos ?? []).map((d) => `<li class="desafio${d.novo ? '' : ' velho'}"><span>Desafio: <b>${esc(d.nome)}</b> · ${d.novo ? `<b>NOVO</b> ${esc(premioTexto(d.premio))}` : 'já cumprido'}</span></li>`),
      ...(sum.secretasAchadas ?? []).map((x) => `<li class="secreta${x.novo ? '' : ' velho'}"><span>Sala secreta${x.quem ? ` (${esc(x.quem)})` : ''} · ${x.novo ? `<b>NOVA</b> baú: ${esc(premioTexto(x.bau))}` : 'já achada'}</span></li>`),
      sum.conquistas?.length ? `<li class="trophy"><span>Conquista${sum.conquistas.length > 1 ? 's' : ''}: <b>${sum.conquistas.map(esc).join('</b>, <b>')}</b></span></li>` : '',
    ].join('');
    modal = openModal({
      kicker: r.lua ? 'Noite de Lua de Sangue' : `Expedição ${G().expedicoes}`,
      title: r.sucesso ? 'Expedição concluída' : r.primeira || r.recuou ? 'Recuou com o loot' : 'Expedição falhou',
      wide: true,
      closable: false,
      html: `${head}
        <div class="xr-stats">
          <div class="xr-stat xr-area"><span class="lbl">Área</span><b>${r.areaAlcancada}<small>/${r.totalAreas}</small></b><div class="xr-segs" role="img" aria-label="${areaPct}% da rota">${segs}</div></div>
          <div class="xr-stat"><span class="lbl">Tempo</span><b>${Math.floor(r.duracao / 60)}:${String(Math.round(r.duracao % 60)).padStart(2, '0')}</b></div>
          <div class="xr-stat"><span class="lbl">Abates</span><b>${r.abates}</b></div>
        </div>
        <div class="xr-killbox"><span class="lbl">Quem caiu</span><div class="xr-kills">${kills}</div></div>
        <span class="lbl">Loot${perdeu ? ' · caiu: metade ficou pra trás' : ''}${r.lua ? ' · Lua de Sangue: +loot' : ''}</span>
        <div class="xr-loot">${loot || '<div class="lt">nada</div>'}<div class="lt lt-xp"><b>+${sum.xp}</b><span>XP</span></div></div>
        ${extras ? `<ul class="xr-extras">${extras}</ul>` : ''}
        ${(r as ExpeditionResult & { recruta?: RecrutaFim }).recruta ? recrutaFimHtml((r as ExpeditionResult & { recruta: RecrutaFim }).recruta) : ''}
        <div class="xr-new"></div>
        <div class="xr-actions"><button class="btn ghost xr-again" type="button" data-again>Jogar de novo</button><button class="btn big xr-back" type="button" data-back>Voltar ao Hub</button></div>`,
    });
    modal.el.classList.add('xr-modal');
    contarFichas(modal.body);
    const nw = modal.body.querySelector('.xr-new')!;
    // carta do encontro: retrato grande numa moldura, selo da nota no canto
    const add = (cv: HTMLCanvasElement, nome: string, nota: Grade | undefined, tipo: string, sub: string, fim: string, ok = true, kind = 'rec') => {
      const d = document.createElement('div'); d.className = 'xr-guy' + (ok ? '' : ' bad');
      const f = document.createElement('div'); f.className = `xr-face xr-${kind}`; cv.className = 'px'; f.appendChild(cv);
      if (nota) f.insertAdjacentHTML('beforeend', gradeBadge(nota, 'corner lg'));
      d.appendChild(f);
      d.insertAdjacentHTML('beforeend', `<div class="xr-info"><b class="xr-name">${esc(nome)}</b><span class="xr-tipo">${tipo}</span>
        <p class="xr-sub">${sub}</p><p class="xr-fim">${fim}</p></div>`); nw.appendChild(d);
    };
    for (const o of sum.encontros ?? []) {
      const p = o.plan, rec = p.kind === 'rec';
      const art = rec ? recruitArt(p.recTipo!, p.skin ?? 'media') : petArt(p.petTipo!, p.variante ?? '');
      const tipo = rec ? RECRUITS[p.recTipo!].nome : PETS[p.petTipo!].nome;
      const fim = o.recusada ? 'missão recusada' : o.ok ? (rec ? 'entrou pra equipe' : 'virou seu pet') : 'foi embora';
      const bonus = o.ok ? `<span class="xr-bonus">${rec ? RECRUITS[p.recTipo!].bonus : PETS[p.petTipo!].bonus}</span>` : '';
      add(tightPortrait(art, 120), p.nome, p.nota, tipo, o.recusada ? `${missionText(p.missao)} · não aceita` : `${missionText(p.missao)} (${o.progresso}) · desempenho <b>${pct(o.desempenho)}</b> · chance <b>${pct(o.chance)}</b>`,
        `<b>${fim}</b>${bonus}`, o.ok, rec ? 'rec' : 'pet');
    }
    const fechar = () => { modal?.close(); modal = null; };
    modal.body.querySelector('[data-back]')!.addEventListener('click', () => { fechar(); go('hub'); });
    modal.body.querySelector('[data-again]')!.addEventListener('click', () => { fechar(); go('expedition', { mapId: r.mapId }); });
    (modal.body.querySelector('[data-back]') as HTMLElement).focus();
  }

  return {
    mount(root, params?: { config?: ExpeditionConfig; mapId?: string }) {
      if (!hasGame()) { startNewGame(); go('create'); return; }
      // energia: partir gasta (game/energia.ts). Config injetada e verificação (?seed/?fixed/E2E/?energia=cheia) não pagam.
      const mapE = params?.mapId && MAPS[params.mapId] ? params.mapId : DEFAULT_MAP;
      let custoE = 0;
      if (!params?.config && !energiaIsentaAqui()) {
        if (!podeExpedir(G(), mapE, relogioEnergia())) { go('hub'); abrirSemEnergia(mapE, () => go('expedition', { mapId: mapE })); return; }
        mutate((s) => { custoE = gastarEnergia(s, mapE, relogioEnergia()) ?? 0; });
      }
      hxSeedConfig(); // verificação (?seed): sorteio de presença determinístico
      const cfg = hxConfig(params?.config ?? montar(mapE));
      // Tela cheia: o palco cobre a viewport; o HUD de console (ui/expedition/hud) flutua por cima.
      root.innerHTML = `<section class="xps${cfg.lua ? ' lua' : ''}">
        <div class="xps-host"></div>
        ${SPEED_DEV ? `<div class="xps-dev seg" role="group" aria-label="Velocidade (só ?debug)">${[1, 2, 4, 8].map((s) => `<button type="button" data-s="${s}" aria-pressed="${s === 1}">${s}×</button>`).join('')}</div>` : ''}
      </section>`;
      const sec = root.querySelector('.xps') as HTMLElement;
      const host = root.querySelector('.xps-host') as HTMLElement;
      // teclado da pausa registrado ANTES do motor: com o menu aberto, nenhuma tecla chega ao pad do líder
      onKeyGate = (e: KeyboardEvent) => hud?.onKey(e);
      window.addEventListener('keydown', onKeyGate, true);
      handle = startExpedition(host, cfg, (r) => {
        hud?.setPause(false);
        let sum!: RewardSummary;
        let voltouE = 0;
        mutate((s) => { sum = applyExpedition(s, r); voltouE = devolverEnergia(s, custoE, r, relogioEnergia()); }); // mesma gravação (rules)
        if (voltouE > 0) setTimeout(() => toast(`+${Math.round(voltouE)} de energia devolvida`, 2600), 600);
        const dbg = DEBUG ? (window as any).__lds : undefined;
        if (dbg) dbg.lastExp = { clock: handle?.world.clock ?? 0, r };
        showResult(r, sum);
      });
      hud = mountHud(sec, handle, { onRetreat: () => handle?.retreat() });
      offRecruta = mountRecrutaHud(sec, handle.world);
      // aba escondida: abre a pausa (o jogador volta e escolhe continuar)
      onVis = () => { if (handle && document.hidden && !handle.world.paused && !modal) hud?.setPause(true); };
      document.addEventListener('visibilitychange', onVis);
      root.querySelectorAll<HTMLButtonElement>('[data-s]').forEach((b) => b.addEventListener('click', () => {
        handle?.setSpeed(+b.dataset.s!);
        root.querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      }));
    },
    unmount() {
      if (onVis) document.removeEventListener('visibilitychange', onVis);
      if (onKeyGate) window.removeEventListener('keydown', onKeyGate, true);
      onVis = null; onKeyGate = null;
      hud?.destroy(); hud = null;
      offRecruta?.(); offRecruta = null;
      handle?.destroy(); handle = null;
      modal?.close(); modal = null;
    },
  };
}
