// Dia, clima e Lua de Sangue na expedição: lê o relógio local do mundo (worldClock), troca o céu/luz do cenário e
// liga as camadas de clima (art-src/shared/clima.js). Lua de Sangue (LUA-01) é decidida UMA vez, na partida
// (cfg.lua = expedição iniciada entre 18h e 0h locais): o mapa inteiro fica em modo 'lua' até o fim, sem trocar no meio;
// fora dela o céu segue o ciclo do dia normal (e nunca vira 'lua' no meio da corrida).
import {
  CLIMA_EFEITO, CLIMA_NOME, LUA_HORA_INICIO, PHASE_NOME, agora, ambienteAt, fmtCountdown, fmtWorldHour, luaDeSangueStatus, type Ambiente,
} from '../game/worldClock';
import { FORMA_CHANCE, LUA_LOOT_MUL, LUA_XP_MUL } from '../data/balance';
import { RS, type World } from './world';

/** Monta o ambiente na criação do mundo (antes do pré-aquecimento dos tiles). */
export function initAmbiente(w: World): void {
  const amb = ambienteAt(agora(), w.cfg.mapId);
  w.amb = amb;
  w.mode = w.cfg.lua ? 'lua' : amb.ceu;
  if (w.cfg.lua) {
    const L = FORMA_CHANCE.lua, pc = (v: number) => Math.round(v * 100) + '%';
    w.log(`<b>Lua de Sangue</b> (expedição iniciada entre ${LUA_HORA_INICIO}h e 0h): enluarados ${pc(L.enluarado)} · plenilunares ${pc(L.plenilunar)}, `
      + `chefes entram em fúria mais cedo · +${pc(LUA_XP_MUL - 1)} XP e +${pc(LUA_LOOT_MUL - 1)} loot.`);
  }
  w.MAP.setLight?.(w.mode, true);
  const C = (w.A as any).CLIMA;
  if (C) {
    const wx = C.make({ W: w.W * RS, H: w.H * RS, RS, HZ: Math.round(w.BASE * RS), Y0: Math.round(150 * RS), Y1: Math.round(212 * RS) });
    wx.set(amb.clima, w.mode, true);
    wx.onBolt = (px: number) => onBolt(w, px);
    w.wx = wx;
    C.prewarm?.(w.mode, w.W * RS, w.H * RS, Math.round(w.BASE * RS));
  }
  w.alcCuspe = CLIMA_EFEITO[amb.clima].alcanceCuspe;
}

/** Relâmpago (CLM-08 + CLM-15): trovão treme a tela e atordoa até 2 zumbis comuns perto do raio. */
function onBolt(w: World, px: number): void {
  w.shake = Math.max(w.shake, 0.18);
  const wx = w.cam + px / RS + 80 / RS;
  let n = 0;
  for (const z of w.zs) {
    if (n >= 2 || z.dead || z.boss || Math.abs(z.x - wx) > 70) continue;
    z.stun = Math.max(z.stun, 0.8); n++;
  }
  if (n) w.log(`Um raio caiu perto: ${n} zumbi${n > 1 ? 's' : ''} atordoado${n > 1 ? 's' : ''}`);
}

let acc = 0;
/** Chamado a cada quadro com o dt REAL (s): de segundo em segundo confere o relógio (fase do dia e clima). */
export function tickAmbiente(w: World, dt: number): void {
  acc += dt;
  if (acc < 1) return;
  acc = 0;
  const amb = ambienteAt(agora(), w.cfg.mapId), prev = w.amb;
  w.amb = amb;
  if (!w.cfg.lua && amb.ceu !== w.mode) { // troca de fase do dia (a Lua de Sangue não nasce no meio: LUA-01)
    w.mode = amb.ceu;
    w.MAP.setLight?.(w.mode);
  }
  if (w.wx && (!prev || prev.clima !== amb.clima || w.wx.clima !== amb.clima || w.wxMode !== w.mode)) {
    w.wx.set(amb.clima, w.mode);
    w.wxMode = w.mode;
    w.alcCuspe = CLIMA_EFEITO[amb.clima].alcanceCuspe;
    if (prev && prev.clima !== amb.clima && CLIMA_EFEITO[amb.clima].texto) w.log('Clima: ' + CLIMA_EFEITO[amb.clima].texto);
  }
}

/** Chip do HUD da expedição: hora, período, clima e Lua de Sangue (desta corrida, ou quando a próxima nasce). */
export function ambienteHud(w: World): { html: string; lua: boolean; warn: boolean } {
  const now = agora(), amb: Ambiente = w.amb ?? ambienteAt(now, w.cfg.mapId), st = luaDeSangueStatus(now);
  if (w.cfg.lua) {
    return { html: `<span class="xp-hora">Noite de Lua de Sangue · ${CLIMA_NOME[amb.clima]}</span><span class="xp-lua"><b>LUA DE SANGUE</b> · mais variações</span>`, lua: true, warn: false };
  }
  const moon = st.ativa ? `Lua de Sangue <b>no céu</b> · próxima expedição` : `Lua de Sangue às ${LUA_HORA_INICIO}h · <b>${fmtCountdown(st.faltaMs)}</b>`;
  return { html: `<span class="xp-hora">${fmtWorldHour(now)} · ${PHASE_NOME[amb.fase]} · ${CLIMA_NOME[amb.clima]}</span><span class="xp-lua">${moon}</span>`, lua: false, warn: st.ativa || st.faltaMs < 10 * 60_000 };
}
