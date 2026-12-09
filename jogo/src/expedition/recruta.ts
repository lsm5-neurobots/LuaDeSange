// Recrutamento pelo chefe (DESIGN-ELENCO.md; data/balance.ts recrutaChanceChefe): o recruta pendente do mapa aparece no
// cenário (meio do mapa ou na arena do chefe) com a missão "mate o chefe" e luta junto como convidado (Fighter.guest:
// não segura a expedição de pé, não é assist nem troca). Durante a luta com o chefe o motor mede o desempenho
// (w.recruta, lido pelo HUD) e, se o chefe morrer com o recruta em campo, rola a chance no fim (ExpeditionResult.recruta).
import { recrutaChanceChefe, type RecrutaDesempenho } from '../data/balance';
import { ZOMBIES } from '../data/zombies';
import { ciOf } from './ci';
import { rnd, type Fighter, type World } from './world';
import type { RecrutaFim } from './types';

interface RecrutaRt {
  f: Fighter | null;
  /** índice da arena onde ele entra */
  arena: number;
  t0: number;
  hp: number;
  down: Set<Fighter>;
  logs: Record<string, number>;
  fim: boolean;
}
const rt = (w: World): RecrutaRt | null => ((w as any).recrutaRt ?? null) as RecrutaRt | null;

const chefeArena = (w: World): number => {
  const i = w.arenas.findIndex((a) => a.list.some((k) => ZOMBIES[k]?.boss === 'chefe'));
  return i < 0 ? w.arenas.length - 1 : i;
};

/** Liga o recrutamento se a config trouxer recruta pendente. */
export function initRecruta(w: World): void {
  const R = w.cfg.recruta;
  if (!R) return;
  const ca = chefeArena(w);
  const arena = R.onde === 'meio' ? Math.min(ca, Math.floor(ca / 2)) : ca;
  (w as any).recrutaRt = { f: null, arena, t0: 0, hp: 0, down: new Set(), logs: {}, fim: false } satisfies RecrutaRt;
  const d: RecrutaDesempenho = { vidaRecruta: 1, vidaSquad: 1, tempoChefe: 0, comboMax: 0, quedas: 0, danoRecebido: 0, golpesVariados: 0, recrutaCaiu: false, lua: !!w.cfg.lua, falhas: R.falhas };
  w.recruta = { charId: R.charId, mapa: w.cfg.mapId, ativo: false, vida: 1, desempenho: d };
}

const squad = (w: World) => w.fs.filter((f) => !f.guest);
const chefeVivo = (w: World) => !!w.boss && !w.boss.dead && ZOMBIES[w.boss.kind]?.boss === 'chefe';

/** Fala de chegada do recruta (1ª pessoa), antes do chefe. Sem fala própria, a genérica. */
const CHEGADA: Record<string, string> = {
  tico: 'ALERTA. Ameaça de grande porte detectada. Protocolo novo: proteger humanos. TICO-9 luta com vocês.',
  kenji: 'Esse monstro desonrou o meu bairro. Minha lâmina fica do lado de vocês até ele cair.',
  rafa: 'Finalmente um chefe de verdade! Deixa o primeiro corte comigo.',
  mare: 'Ahoy! Esse bicho afundou minha barca. Quem me ajudar a derrubar ele ganha uma capitã no bando.',
  yumi: 'Vim pelos telhados, ele tá logo ali. Eu distraio, vocês batem. Combinado?',
  jaci: 'Daqui eu acerto ele de longe. Segurem ele perto de vocês e deixem a mira comigo.',
  ze: 'Sol a pino, poeira no chão e um monstro no caminho. Meus revólveres tão com vocês.',
  kaua: 'Ê, camarada! Esse aí eu derrubo no gingado. Bora junto?',
  graca: 'Tô de plantão. Vocês batem, eu seguro todo mundo de pé.',
  damiao: 'Área isolada! Vou com vocês até o fim dessa ocorrência.',
  dandara: 'Trouxe fogos de sobra. Esse chefe vai ver estrela!',
  socorro: 'Picareta afiada e braço descansado. Me deixa quebrar esse aí.',
  cida: 'Esse bicho levou minha carga. Agora é pessoal.',
  biu: 'Martelo na mão. Aguenta firme que eu entro na briga.',
  tonho: 'Derrubo árvore todo dia. Esse aí cai mais fácil.',
  chico: 'Na roça a gente não foge de bicho grande. Vamos nessa.',
};

/** Ao chegar na arena do chefe: o recruta entra antes do WARNING e fala com o líder (o mundo pausa na conversa).
 *  Devolve true se abriu a conversa; depois chama `depois`. */
export function recrutaAntesDoChefe(w: World, depois: () => void): boolean {
  const S = rt(w), R = w.cfg.recruta;
  if (!S || !R || S.f || S.fim || w.ai < S.arena || !w.addFighter) return false;
  const L = w.fs[0];
  if (!w.addFighter(R.membro, w.cam + w.W * 0.62, L ? L.y : 178, { guest: true })) return false;
  const f = (S.f = w.fs[w.fs.length - 1]);
  f.face = -1;
  w.banner(f.m.nome.toUpperCase() + ' APARECEU!', 1.6, 'go');
  if (!w.dialogo || !L) { depois(); return true; }
  w.dialogo([
    { quem: f, texto: CHEGADA[R.charId] ?? 'Esse chefe tá vindo aí. Deixa eu lutar com vocês!' },
    { quem: L, texto: 'Então cola com a gente. Derruba esse chefe junto e você entra no squad.' },
  ], 'Recruta', depois);
  return true;
}

/** A cada passo: entra em campo na arena certa, mede o desempenho enquanto o chefe está vivo. */
export function tickRecruta(w: World): void {
  const S = rt(w), R = w.cfg.recruta, V = w.recruta;
  if (!S || !R || !V || S.fim) return;
  if (!S.f && w.ai >= S.arena && w.phase === 'fight' && !w.pzOpen) recrutaAntesDoChefe(w, () => {});
  const f = S.f;
  if (!f) return;
  V.vida = f.down ? 0 : f.hp / Math.max(1, f.maxhp);
  if (!V.ativo) {
    if (!chefeVivo(w)) return;
    V.ativo = true; S.t0 = w.clock;
    S.hp = squad(w).reduce((a, o) => a + (o.down ? 0 : o.hp), 0);
    S.logs = { ...((w as any).mvLog ?? {}) };
  }
  const d = V.desempenho, sq = squad(w);
  d.tempoChefe = w.clock - S.t0;
  d.vidaRecruta = V.vida;
  if (f.down) d.recrutaCaiu = true;
  const max = sq.reduce((a, o) => a + o.maxhp, 0) || 1, hp = sq.reduce((a, o) => a + (o.down ? 0 : o.hp), 0);
  d.vidaSquad = hp / max;
  if (hp < S.hp) d.danoRecebido += (S.hp - hp) / max; // só perda (cura não desconta)
  S.hp = hp;
  for (const o of sq) if (o.down && !S.down.has(o)) { S.down.add(o); d.quedas++; }
  d.comboMax = Math.max(d.comboMax, ciOf(w).combo ?? 0);
  const log: Record<string, number> = (w as any).mvLog ?? {};
  d.golpesVariados = Object.keys(log).filter((k) => /^m:[a-z]+\./.test(k) && log[k] > (S.logs[k] ?? 0)).length;
  if (w.chefe) S.fim = true; // chefe caiu: congela o desempenho (o HUD continua mostrando)
}

/** Rolagem no fim: só quando o chefe morreu com o recruta em campo. */
export function recrutaFim(w: World): RecrutaFim | undefined {
  const S = rt(w), V = w.recruta;
  if (!S || !V || !S.f || !w.chefe) return undefined;
  const c = recrutaChanceChefe(V.desempenho), rolagem = rnd();
  return {
    charId: V.charId, mapa: V.mapa, chance: c.chance, rolagem, ok: c.garantido || rolagem < c.chance, garantido: c.garantido,
    falhas: V.desempenho.falhas, fatores: c.fatores,
  };
}
