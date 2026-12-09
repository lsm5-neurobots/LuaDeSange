// Abas do painel direito do Hub. Tudo age sobre o PERSONAGEM EM FOCO do seletor (focoChar), lendo o save v4
// (`s.elenco`, líder/parceiro como CharId). Ações escrevem via acaoElenco (game/elenco.ts). Ninguém é "principal":
// a aparência do inicial é escolhida na criação e pode ser refeita de graça na aba Visual.
import './elenco.css';
import { esc } from '../../core/dom';
import { emit } from '../../core/events';
import { G, mutate, liderChar, parceiroChar, type CharSave, type GameState, type HeroCfg } from '../../game/state';
import { precoHtml } from '../widgets/preco';
import { buy, buyBlock, itemCount, marketList, precoDe } from '../../game/market';
import { conqProntas, temLembranca } from '../../game/conquistas';
import { charDoSave,
  ATTR_CHARS, ATTR_MAX, fonteChar, bonusEquipe, comprarPlanta, definirLider, definirParceiro, desafiosDe, duplaDef, equiparModelo,
  evoluirArma, evoluirInfo, fichaChar, forjaInfo, forjarArma, gastarPontoChar, liberarModelo, maestriaInfo, modelosDe, nomeArma,
  plantasAVenda, pontosChar, recrutaInfo, resetarPontosChar, resetPontosCusto, resgatarDesafio, xpInfo, FAMILIA_DO_PESO,
  type AttrChar,
} from '../../game/elenco';
import { CHAR_IDS, CHAR_INICIAL, ELENCO, MAESTRIA, type CharId, type ModeloDef } from '../../data/elenco';
import { FORCA_BASE, TIER_INFO, forcaMaxDe } from '../../data/weapons';
import { ITEM_MK, type ItemMk } from '../../data/market';
import { PETS } from '../../data/recruits';
import { gradeOf, petMul } from '../../data/grades';
import { LEMBRANCAS } from '../../data/lembrancas';
import { CONQUISTAS } from '../../data/conquistas';
import { MAPS } from '../../data/maps';
import { ATTR_EFEITO } from '../../data/balance';
import { itemImg, menuIconURL, weaponImg } from '../../art/items';
import { gradeBadge } from '../widgets/grade';
import { toast } from '../widgets/toast';
import { petImgUrl, stars } from './live';
import { heroDefault, heroOptsHtml, heroRandom } from './heroEditor';
import { openModal } from '../widgets/modal';
import { openConquistas } from './conquistas';
import { openBestiary } from './bestiary';
import { golpesAct, golpesHtml } from './golpes';
import { acaoElenco, armaModeloURL, charImg, focoChar, nomeChar, setFoco, sv0 } from './elencoStore';

export type TabId = 'ficha' | 'arsenal' | 'golpes' | 'visual' | 'equipe' | 'mercado' | 'diario';
export const TABS: { id: TabId; nome: string; icon: string }[] = [
  { id: 'ficha', nome: 'Ficha', icon: 'recrutas' },
  { id: 'arsenal', nome: 'Arsenal', icon: 'weapons' },
  { id: 'golpes', nome: 'Golpes', icon: 'golpes' },
  { id: 'visual', nome: 'Visual', icon: 'drawer' },
  { id: 'equipe', nome: 'Equipe', icon: 'pets' },
  { id: 'mercado', nome: 'Mercado', icon: 'market' },
  { id: 'diario', nome: 'Diário', icon: 'bestiary' },
];

const num = (v: number) => (Math.round(v * 100) / 100).toLocaleString('pt-BR');
const pct = (v: number) => Math.round(v * 100) + '%';
export const mapaNome = (id: string) => MAPS[id]?.nome ?? id;
const STAR_K: { k: keyof (typeof ELENCO)['heroi']['stars']; nome: string; cor: string }[] = [
  { k: 'vida', nome: 'Vida', cor: '#5fe07a' }, { k: 'forca', nome: 'Força', cor: '#ff6a3d' }, { k: 'vel', nome: 'Velocidade', cor: '#3ed4ff' },
  { k: 'alc', nome: 'Alcance', cor: '#ffd23f' }, { k: 'focus', nome: 'Focus', cor: '#b98cff' },
];
const RANK_COR = ['#c07a3a', '#c8d0dc', '#ffd23f', '#ff3b55', '#ff2e4d'];

/** Selinho de alerta na aba (pontos livres, desafios a resgatar, prêmios no diário). */
export function tabBadge(s: GameState, t: TabId): string {
  const c = focoChar(s), cs = charDoSave(s, c);
  if (t === 'ficha' && cs) { const n = pontosChar(cs).livres + desafiosDe(c, cs).filter((d) => d.estado === 'feito').length; return n ? String(n) : ''; }
  if (t === 'diario') { const n = conqProntas(s).length; return n ? String(n) : ''; }
  return '';
}

// =================== peças ===================
export function starsRow(n: number, cor: string): string {
  return `<span class="el-stars" style="--sc:${cor}" aria-label="${n} de 5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}
export function rankBadge(rank: number, sm = false): string {
  return `<span class="el-rank r${rank}${sm ? ' sm' : ''}" style="--rc:${RANK_COR[rank]}">${MAESTRIA[rank].nome}</span>`;
}
function bar(frac: number, cls = ''): string { return `<span class="el-bar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></i></span>`; }
const cardChar = (s: GameState, id: CharId | null, papel: string) => {
  if (!id) return `<div class="el-duo-c vazio"><span class="el-duo-ic">—</span><span><small class="lbl">${papel}</small><b>Sozinho</b></span></div>`;
  const cs = charDoSave(s, id);
  return `<button class="el-duo-c" type="button" data-act="foco" data-id="${id}" title="Ver ${esc(nomeChar(id, cs))}"><img class="px" src="${charImg(id, 48, { cs, skin: cs?.skin })}" alt="" width="48" height="48">
    <span><small class="lbl">${papel}</small><b>${esc(nomeChar(id, cs))}</b><small>nv ${cs?.lv ?? 1} · ${esc(ELENCO[id].arquetipo)}</small></span></button>`;
};
/** Dupla atual + afinidade + bônus de equipe. */
export function duplaHtml(s: GameState): string {
  const L = liderChar(s), P = parceiroChar(s), d = duplaDef(L, P), bon = bonusEquipe(P ? [L, P] : [L]);
  return `<div class="el-duo">${cardChar(s, L, 'Líder · você')}<span class="el-duo-x" aria-hidden="true">+</span>${cardChar(s, P, 'Parceiro · IA')}</div>
    <div class="el-duo-bon">${d ? `<div class="el-afin"><span class="gp-kind">Dupla</span><b>${esc(d.nome)}</b><p>${esc(d.desc)}</p></div>` : `<p class="hb-hint">Sem afinidade especial. Duplas com afinidade: ${pares(L)}</p>`}
      ${bon.length ? `<ul class="el-bon">${bon.map((b) => `<li><b>${esc(ELENCO[b.char].nome.split(' ')[0])}</b> ${esc(b.txt)}</li>`).join('')}</ul>` : ''}</div>`;
}
function pares(c: CharId): string {
  const ps = CHAR_IDS.filter((o) => duplaDef(c, o)).map((o) => `${ELENCO[o].nome.split(' ')[0]} (${duplaDef(c, o)!.nome})`);
  return ps.length ? esc(ps.join(', ')) : 'nenhuma para este personagem.';
}

// =================== FICHA ===================
/** Sub-aba da Ficha (estado só de UI). */
type FichaSub = 'perfil' | 'progresso' | 'atributos' | 'desafios';
let fichaSub: FichaSub = 'perfil';
function fichaHtml(s: GameState): string {
  const c = focoChar(s), def = ELENCO[c], cs = charDoSave(s, c);
  const st = STAR_K.map((x) => `<div class="el-st"><span>${x.nome}</span>${starsRow(def.stars[x.k], x.cor)}</div>`).join('');
  const topo = `<section class="hb-sec el-perfil">
      <header class="hb-sec-h"><h3>Perfil</h3><span class="lbl">${esc(def.oficio)}</span></header>
      <p class="el-resumo">${esc(def.resumo)}</p>
      <div class="el-sts">${st}</div>
      <p class="el-pas"><span class="gp-kind">Passiva</span><span><b>${esc(def.kit.passive.nome)}</b> ${esc(def.kit.passive.desc)}</span></p>
    </section>`;
  if (!cs) return bloqueadoHtml(s, c) + topo + desafiosHtml(s, c, undefined);
  const f = fichaChar(c, cs), xp = xpInfo(cs), ma = maestriaInfo(cs), pts = pontosChar(cs);
  const ranks = MAESTRIA.map((m) => `<li class="${m.rank <= ma.rank ? 'on' : ''}${m.rank === ma.rank ? ' cur' : ''}" style="--rc:${RANK_COR[m.rank]}" title="${m.nome}: vida e dano ×${num(m.mul)}">${m.nome}</li>`).join('');
  const attr = (a: AttrChar) => {
    const v = cs.attrs[a] ?? 0, nome = { forca: 'Força', vida: 'Vida', agilidade: 'Agilidade' }[a];
    const pp = a === 'forca' ? `+${Math.round(ATTR_EFEITO.forca * 100)}% dano` : a === 'vida' ? `+${Math.round(ATTR_EFEITO.vida * 100)}% vida` : `+${Math.round(ATTR_EFEITO.agiEsquiva * 100)}% esquiva`;
    return `<div class="el-attr" style="--ac:var(--a-${a})"><b>${nome}</b><span class="el-attr-v">${v}<small>/${ATTR_MAX}</small></span><small>${pp}</small>
      <button class="hb-plus sm" type="button" data-act="ponto" data-id="${a}" data-gnav ${pts.livres > 0 && v < ATTR_MAX ? '' : 'disabled'} aria-label="Gastar 1 ponto em ${nome}">+</button></div>`;
  };
  const prontos = desafiosDe(c, cs).filter((d) => d.estado === 'feito').length;
  const subs: [FichaSub, string, number][] = [['perfil', 'Perfil', 0], ['progresso', 'Progresso', 0], ['atributos', 'Atributos', pts.livres], ['desafios', 'Desafios', prontos]];
  const nav = `<nav class="el-subs" role="tablist">${subs.map(([id, nm, n]) => `<button type="button" class="el-sub" role="tab" data-act="fsub" data-id="${id}" data-gnav aria-selected="${fichaSub === id}">${nm}${n ? `<i class="hb-dot">${n}</i>` : ''}</button>`).join('')}</nav>`;
  if (fichaSub === 'desafios') return nav + desafiosHtml(s, c, cs);
  if (fichaSub === 'perfil') return `${nav}${topo}
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Dupla atual</h3><span class="lbl">líder + parceiro</span></header>
      ${duplaHtml(s)}
    </section>`;
  if (fichaSub === 'progresso') return `${nav}
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Progresso</h3></header>
      <div class="el-prog">
        <span class="el-pr-k">Nível <b>${xp.lv}</b></span>${bar(xp.frac, 'xp')}<small>${Math.floor(xp.xp)}/${xp.prox} XP</small>
        <span class="el-pr-k">Maestria</span>${bar(ma.frac, 'ma')}<small>${ma.prox ? `${ma.xp}/${ma.prox.xp}` : 'máx.'}</small>
      </div>
      <ol class="el-ranks">${ranks}</ol>
      <small class="hb-hint">${ma.prox ? `Próximo: <b>${ma.prox.nome}</b> (${esc(ma.prox.premio)}). ` : 'Maestria Lunar: o topo. '}Cada acerto dá maestria; golpe do kit ainda não usado na expedição vale o dobro.</small>
    </section>`;
  return `${nav}
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Atributos</h3><span class="hb-pts${pts.livres ? ' on' : ''}"><b>${pts.livres}</b> ponto${pts.livres === 1 ? '' : 's'} livre${pts.livres === 1 ? '' : 's'}</span></header>
      <dl class="el-res">
        <div><dt>Vida</dt><dd>${f.vida}</dd></div>
        <div><dt>Dano</dt><dd>×${num(f.dano)}</dd></div>
        <div><dt>Velocidade</dt><dd>×${num(f.vel)}</dd></div>
        <div><dt>Focus</dt><dd>×${num(f.focus)}</dd></div>
      </dl>
      <div class="el-attrs">${ATTR_CHARS.map(attr).join('')}</div>
      ${pts.gastos ? `<footer class="hb-sec-f"><small>Cada nível dá 1 ponto.</small><span class="hb-reset">${precoHtml(resetPontosCusto(cs), s.res)}<button class="btn ghost sm" type="button" data-act="reset" data-gnav>Redistribuir</button></span></footer>` : '<small class="hb-hint">Cada nível dá 1 ponto para gastar aqui.</small>'}
    </section>`;
}

function desafiosHtml(s: GameState, c: CharId, cs: CharSave | undefined): string {
  const TIER = ['Fácil', 'Médio', 'Difícil'];
  const rows = desafiosDe(c, cs).map((d) => `<li class="el-des t${d.def.tier} ${d.estado}">
      <span class="el-des-t">${TIER[d.def.tier]}</span>
      <div class="el-des-m"><b>${esc(d.def.nome)}</b>${bar(d.prog / d.def.meta, 'des')}<small>${d.prog}/${d.def.meta} · prêmio ${precoHtml(d.premio)} + ${d.xp} maestria</small></div>
      ${d.estado === 'feito' && cs ? `<button class="btn sm" type="button" data-act="resg" data-id="${d.def.id}" data-gnav>Resgatar</button>` : d.estado === 'resgatado' ? '<span class="el-ok">✓</span>' : ''}
    </li>`).join('');
  const feitos = desafiosDe(c, cs).filter((d) => d.estado !== 'andando').length;
  return `<section class="hb-sec"><header class="hb-sec-h"><h3>Desafios</h3><span class="lbl">${feitos}/6</span></header><ul class="el-dess">${rows}</ul></section>`;
}

/** Selo dos bloqueados sem fonte de jogo (nenhum chefe libera): "Em breve". Tudo é de graça por enquanto (sem loja). */
export function seloFonte(c: CharId): { txt: string; cls: string } | null {
  if (fonteChar(c) === 'inicial') return null;
  const u = ELENCO[c].unlock as { mapa?: string };
  return u.mapa ? null : { txt: 'Em breve', cls: 'breve' };
}
/** Cartão do personagem ainda não recrutado: silhueta, onde achar, chance e pity (ou o selo de loja/evento). */
export function bloqueadoHtml(s: GameState, c: CharId): string {
  const r = recrutaInfo(sv0(s), c), sf = seloFonte(c);
  if (!r && sf) return `<section class="hb-sec el-lock">
    <div class="el-lock-sil"><img class="px" src="${charImg(c, 96, { sil: true })}" alt="" width="96" height="96"><span>?</span></div>
    <div class="el-lock-tx"><span class="el-fonte ${sf.cls}">${sf.txt}</span><h3>${esc(ELENCO[c].nome)}</h3>
      <p>Chega numa atualização futura.</p></div></section>`;
  if (!r) return '';
  const venc = (s.vencidos ?? []).includes(r.mapa);
  return `<section class="hb-sec el-lock">
    <div class="el-lock-sil"><img class="px" src="${charImg(c, 96, { sil: true })}" alt="" width="96" height="96"><span>?</span></div>
    <div class="el-lock-tx">
      <span class="gp-kind lock">Bloqueado</span>
      <h3>Vença o chefe de ${esc(mapaNome(r.mapa))}</h3>
      <p>${esc(r.dica)}</p>
      ${r.antes ? `<p class="hb-hint">Aparece depois que ${esc(ELENCO[r.antes].nome)} entrar no elenco.</p>` : r.pendente ? `<p class="hb-hint">Na próxima luta contra o chefe ${r.onde === 'meio' ? 'ele aparece no meio do mapa pedindo ajuda' : 'aparece perto do chefe'}: proteja e vença.</p>` : ''}
      <div class="el-chance">
        <div><small class="lbl">Chance base</small><b>${pct(r.chanceBase)}</b></div>
        <div><small class="lbl">Pity</small><b>${r.garantido ? 'garantido' : r.falhas ? `+${pct(r.pityPts)}` : '0'}</b><small>${r.falhas}/3 falhas</small></div>
        <div><small class="lbl">Desempenho</small><b>até +75%</b><small>vida, tempo, combo, sem queda…</small></div>
      </div>
      ${venc ? '' : `<small class="hb-hint">${esc(mapaNome(r.mapa))} ainda não foi vencido.</small>`}
    </div></section>`;
}

// =================== ARSENAL ===================
/** Ícone do modelo de arma: o mesmo desenho que o personagem leva para a expedição. */
function armaIcon(c: CharId, cs: CharSave | undefined, modelo?: string, px = 48): string {
  const mod = modelo ?? cs?.arma.modelo ?? ELENCO[c].arma.modelos[0].id;
  if (c === CHAR_INICIAL) return weaponImg(HERO_FAM[mod] ?? 'bastao', cs?.arma.tier ?? 'comum', px);
  const u = armaModeloURL(c, mod, px * 2);
  return u ? `<img class="ico" src="${u}" width="${px}" height="${px}" alt="">` : weaponImg(FAMILIA_DO_PESO[ELENCO[c].arma.peso], cs?.arma.tier ?? 'comum', px);
}
/** Modelo do Herói → família de arte (taco, pistola, laser, facão). */
const HERO_FAM: Record<string, string> = { bastao: 'bastao', pistola: 'pistola', laser: 'laser', facao_lunar: 'facao' };
const ELEM: Record<string, { nome: string; cor: string; desc: string }> = {
  faisca: { nome: 'Faísca', cor: '#7af0ff', desc: 'atordoa 0,4 s no fim da cadeia' },
  brasa: { nome: 'Brasa', cor: '#ff7a1e', desc: 'queima 2%/s por 3 s' },
  lunar: { nome: 'Lunar', cor: '#ff2e4d', desc: 'rouba 2% de vida; na Lua de Sangue +2 Focus' },
  peso: { nome: 'Peso', cor: '#c8b6e6', desc: '+25% de distância no mandar longe' },
};
function comoLiberar(m: ModeloDef): string {
  if (!m.planta) return 'padrão';
  return m.planta.lunar ? `planta lunar: chefe a partir de ${mapaNome(m.planta.mapa)} (25%) ou maestria Lunar` : `planta: baú de ${mapaNome(m.planta.mapa)} ou Mercado depois de vencê-lo`;
}

function arsenalHtml(s: GameState): string {
  const c = focoChar(s), def = ELENCO[c], cs = charDoSave(s, c), sv = sv0(s);
  if (!cs) return bloqueadoHtml(s, c) + modelosHtml(s, c, true);
  const t = TIER_INFO[cs.arma.tier], ev = evoluirInfo(sv, c), fo = forjaInfo(sv, c), fmax = forcaMaxDe(cs.arma.tier);
  const mod = def.arma.modelos.find((m) => m.id === cs.arma.modelo)!;
  const f = fichaChar(c, cs);
  const peso = { leve: 'leve', media: 'média', pesada: 'pesada' }[def.arma.peso];
  const evo = ev ? `<div class="hb-up"><button class="btn sm${ev.bloqueio ? ' ghost' : ''}" type="button" data-act="upw" data-gnav ${ev.bloqueio ? 'disabled' : ''}>Evoluir para ${TIER_INFO[ev.prox].nome}</button>
      <small class="hb-cost">${precoHtml(ev.custo, s.res)}<span class="preco${ev.tem >= ev.projetos ? '' : ' falta'}">${itemImg('projeto', 14)}<b>${ev.tem}/${ev.projetos}</b></span></small>
      ${ev.bloqueio === 'projeto' ? '<small class="why">Faltam projetos (baús e 1ª vitória num mapa com este líder)</small>' : ''}</div>` : '<small class="lbl">Raridade máxima</small>';
  const forja = fo ? `<div class="hb-up"><button class="btn sm ghost${fo.lunar ? ' lun' : ''}" type="button" data-act="forja" data-gnav ${fo.bloqueio ? 'disabled' : ''}>${fo.lunar ? 'Forja lunar' : 'Forjar'} ★${fo.nv + 1}</button>
      <small class="hb-cost">${precoHtml(fo.custo, s.res)}</small>${fo.bloqueio === 'lunar' ? '<small class="why">Evolua para lunar para passar do ★5</small>' : ''}</div>` : '';
  return `<section class="hb-sec">
      <div class="hb-wbig" style="--tc:${t.cor}">
        <div class="hb-wbig-ic">${armaIcon(c, cs, undefined, 96)}</div>
        <div class="hb-wbig-tx"><small class="lbl">Arma assinatura · ${t.nome} · peso ${peso}</small><b style="color:${t.cor}">${esc(nomeArma(c, cs))}</b>
          <div class="hb-wbig-st"><span>Dano da arma <b>×${num(f.armaMul)}</b></span>${stars(cs.arma.nv, fmax > FORCA_BASE ? fmax : FORCA_BASE)}</div>
          <p>Modelo <b>${esc(mod.nome)}</b>: ${esc(mod.desc)}${mod.elem ? ` <span class="el-elem" style="--ec:${ELEM[mod.elem].cor}">${ELEM[mod.elem].nome}</span>` : ''}</p></div>
        <div class="hb-wbig-acts">${evo}${forja}</div>
      </div>
      <small class="hb-hint">Raridade (comum → lunar) multiplica o dano e gasta projetos do personagem; a forja dá ★ de força. Projetos: ${cs.projetos}.</small>
    </section>
    ${modelosHtml(s, c, false)}`;
}

function modelosHtml(s: GameState, c: CharId, lock: boolean): string {
  const cs = charDoSave(s, c);
  const cards = modelosDe(sv0(s), c).map((mi) => {
    const m = mi.def, e = m.elem ? ELEM[m.elem] : null;
    const btn = lock ? '' : mi.estado === 'equipado' ? '<span class="el-eq">EQUIPADO</span>'
      : mi.estado === 'liberado' ? `<button class="btn sm" type="button" data-act="modelo" data-id="${m.id}" data-gnav>Equipar</button>`
      : mi.estado === 'comprar' ? `<button class="btn sm" type="button" data-act="modlib" data-id="${m.id}" data-gnav ${Object.entries(mi.custo).every(([k, v]) => (s.res[k as 'fichas'] ?? 0) >= (v ?? 0)) ? '' : 'disabled'}>Liberar</button>`
      : '<span class="el-falta">falta a planta</span>';
    return `<article class="el-mod ${mi.estado}${m.nivel === 3 ? ' lun' : ''}" style="--ec:${e?.cor ?? '#c8b6e6'}">
      <span class="el-mod-ic">${armaIcon(c, cs, m.id, 44)}<i>${m.nivel + 1}</i></span>
      <div class="el-mod-tx"><b>${esc(m.nome)}</b><p>${esc(m.desc)}</p>
        <div class="el-mod-tags">${e ? `<span class="el-elem" style="--ec:${e.cor}" title="${esc(e.desc)}">${e.nome}</span>` : ''}${m.patch || m.kit ? '<span class="el-tag">muda o kit</span>' : ''}</div>
        <small class="el-como">${mi.estado === 'equipado' || mi.estado === 'liberado' ? 'liberado · trocar é grátis' : esc(comoLiberar(m))}${mi.temPlanta ? ' · <b>planta na mão</b>' : ''}</small>
        ${(mi.estado === 'comprar' || mi.estado === 'semPlanta') && m.nivel > 0 ? `<small class="hb-cost">${mi.precisaPlanta ? `${itemImg('projeto', 14)} planta + ` : ''}${precoHtml(mi.custo, s.res)}</small>` : ''}
      </div>${btn}</article>`;
  }).join('');
  return `<section class="hb-sec"><header class="hb-sec-h"><h3>Modelos</h3><span class="lbl">cada modelo muda o kit: elemento, alcance ou efeito</span></header><div class="el-mods">${cards}</div></section>`;
}

// =================== VISUAL ===================
// Cada personagem tem o visual padrão; o inicial pode re-personalizar de graça (editor da criação). Skins: só quando existirem.
function visualHtml(s: GameState): string {
  const c = focoChar(s), def = ELENCO[c], cs = charDoSave(s, c);
  const sk = def.skins.find((k) => k.id === cs?.skin) ?? def.skins[0];
  const inicial = c === CHAR_INICIAL;
  return `${cs ? '' : bloqueadoHtml(s, c)}<section class="hb-sec">
      <header class="hb-sec-h"><h3>Visual</h3><span class="lbl">${inicial ? 'a aparência do seu personagem' : 'visual padrão'}</span></header>
      <div class="el-vbox">
        <div class="el-vprev gp-stage"><span class="gp-badge">Prévia</span><span class="el-vname">${esc(inicial ? nomeChar(c, cs) : sk.nome)}</span></div>
        <div class="el-vinfo">
          <b class="el-vtit">${esc(inicial ? 'Seu personagem' : sk.nome)}</b>
          <p>${esc(inicial ? 'Mude cabelo, roupa, cores e nome quando quiser.' : sk.paleta)}</p>
          ${inicial && cs ? '<div class="el-loja-bs"><button class="btn" type="button" data-act="repers" data-gnav>Re-personalizar</button></div>' : ''}
        </div>
      </div>
    </section>`;
}

/** Editor de aparência do inicial (o mesmo da criação), grátis. Salva visual + nome no save do elenco. */
function abrirEditor(): void {
  const cs0 = G().elenco[CHAR_INICIAL];
  if (!cs0) return;
  let cfg = { ...(heroDefault(cs0.apelido ?? '') as Record<string, string>), ...(cs0.visual ?? {}), nome: cs0.apelido ?? '' } as HeroCfg;
  const img = () => { try { return charImg(CHAR_INICIAL, 128, { cs: { ...cs0, visual: { ...(cfg as unknown as Record<string, string>) }, apelido: cfg.nome } }); } catch { return ''; } };
  const m = openModal({
    kicker: 'Visual', title: 'Re-personalizar', wide: true,
    html: `<div class="el-ed">
        <div class="el-ed-prev"><img class="px" src="${img()}" alt="" width="128" height="128"></div>
        <div class="el-ed-opts">
          <label class="he-g"><span class="lbl">Nome</span><input type="text" data-ed="nome" maxlength="16" value="${esc(cfg.nome)}" autocomplete="off"></label>
          <div class="he-opts">${heroOptsHtml(cfg)}</div>
        </div>
      </div>
      <div class="el-ed-bs"><button class="btn ghost" type="button" data-ed="rand">Aleatório</button><button class="btn" type="button" data-ed="ok">Salvar visual</button></div>`,
  });
  m.el.classList.add('el-edm');
  const opts = m.el.querySelector<HTMLElement>('.he-opts')!, pv = m.el.querySelector<HTMLImageElement>('.el-ed-prev img')!;
  const nomeEl = m.el.querySelector<HTMLInputElement>('[data-ed="nome"]')!;
  const sync = () => { opts.innerHTML = heroOptsHtml(cfg); pv.src = img(); };
  m.el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const hk = t.closest<HTMLElement>('[data-hk]');
    if (hk) { cfg = { ...cfg, [hk.dataset.hk!]: hk.dataset.hv! } as HeroCfg; sync(); return; }
    const b = t.closest<HTMLElement>('[data-ed]');
    if (b?.dataset.ed === 'rand') { cfg = heroRandom(nomeEl.value.trim() || cfg.nome); sync(); }
    else if (b?.dataset.ed === 'ok') {
      const nome = (nomeEl.value || '').trim().slice(0, 16) || cs0.apelido || 'Sobrevivente';
      const { nome: _n, ...vis } = cfg as unknown as Record<string, string>;
      acaoElenco((sv) => { const cs = sv.elenco[CHAR_INICIAL]; if (cs) { cs.visual = vis; cs.apelido = nome; } });
      m.close();
      toast('Visual salvo');
    }
  });
}

// =================== EQUIPE ===================
function equipeHtml(s: GameState): string {
  const L = liderChar(s), P = parceiroChar(s), lib = CHAR_IDS.filter((c) => charDoSave(s, c));
  const card = (c: CharId, papel: 'lider' | 'parc') => {
    const cs = charDoSave(s, c)!, on = papel === 'lider' ? L === c : P === c, d = papel === 'parc' ? duplaDef(L, c) : null;
    return `<button class="hb-mc" type="button" data-act="${papel === 'lider' ? 'lider' : 'parc'}" data-id="${c}" data-gnav aria-pressed="${on}">
      <span class="hb-mc-img"><img class="px" src="${charImg(c, 72, { cs, skin: cs.skin })}" alt="">${rankBadge(maestriaInfo(cs).rank, true)}</span>
      <b>${esc(nomeChar(c, cs))}</b><small>nv ${cs.lv} · ${esc(ELENCO[c].arquetipo)}</small>${d ? `<small class="hb-bon">♥ ${esc(d.nome)}</small>` : ''}${on ? `<span class="hb-mc-tag">${papel === 'lider' ? 'LÍDER' : 'IA'}</span>` : ''}</button>`;
  };
  const solo = `<button class="hb-mc solo" type="button" data-act="parc" data-id="" data-gnav aria-pressed="${!P}"><span class="hb-mc-none">1</span><b>Sozinho</b><small>Só você e o pet</small></button>`;
  const pets = s.pets.map((p) => {
    const on = s.petAtivo === p.id;
    return `<button class="hb-mc pet" type="button" data-act="pet" data-id="${p.id}" data-gnav aria-pressed="${on}"><span class="hb-mc-img"><img class="px" src="${petImgUrl(p.tipo, p.variante, 72)}" alt="">${gradeBadge(p, 'corner')}</span><b>${esc(p.nome)}</b><small>${PETS[p.tipo].nome}</small><small class="hb-bon">${esc(PETS[p.tipo].bonus)}${petMul(gradeOf(p)) !== 1 ? ` ×${num(petMul(gradeOf(p)))}` : ''}</small></button>`;
  }).join('');
  const semPet = `<button class="hb-mc solo" type="button" data-act="pet" data-id="" data-gnav aria-pressed="${!s.petAtivo}"><span class="hb-mc-none">—</span><b>Sem pet</b><small>Nenhum bônus</small></button>`;
  const vazioPet = !s.pets.length
    ? `<div class="hb-emptycard"><span class="hb-ec-ic"><img src="${menuIconURL('pets', 48)}" alt=""></span><div><b>Ache um pet</b><p>Bichos perdidos aparecem nos mapas. Salve um e ele dá bônus para a equipe toda.</p></div></div>` : '';
  const proximos = CHAR_IDS.filter((c) => !charDoSave(s, c)).map((c) => recrutaInfo(sv0(s), c)).filter((r) => r?.pendente);
  return `<section class="hb-sec">
      <header class="hb-sec-h"><h3>Dupla</h3><span class="lbl">você controla o líder; a IA, o parceiro</span></header>
      ${duplaHtml(s)}
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Líder</h3><span class="lbl">${lib.length} no elenco</span></header>
      <div class="hb-mcs">${lib.map((c) => card(c, 'lider')).join('')}</div>
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Parceiro</h3><span class="lbl">a IA controla · H chama o assist</span></header>
      <div class="hb-mcs">${solo}${lib.filter((c) => c !== L).map((c) => card(c, 'parc')).join('')}</div>
      ${lib.length < 2 ? '<p class="hb-hint">Ninguém para chamar ainda: vença o chefe de um mapa com o recruta por perto para ele entrar no elenco.</p>' : ''}
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Pet</h3><span class="lbl">bônus na expedição</span></header>
      <div class="hb-mcs">${semPet}${pets}</div>${vazioPet}
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Recrutar</h3><span class="lbl">só vencendo o chefe</span></header>
      <p class="hb-hint">Recrutas novos não vêm do Hub: cada um espera no mapa dele e entra se você vencer o chefe (chance pelo desempenho, com pity).</p>
      ${proximos.length ? `<ul class="el-prox">${proximos.map((r) => `<li><b>${esc(mapaNome(r!.mapa))}</b> · chance base ${pct(r!.chanceBase)}${r!.falhas ? ` (pity ${r!.falhas}/3)` : ''}</li>`).join('')}</ul>` : ''}
    </section>`;
}

// =================== MERCADO ===================
function mercadoHtml(s: GameState): string {
  const list = marketList(s).filter((m) => m.cat === 'consumiveis');
  const inv = (Object.keys(ITEM_MK) as ItemMk[]).filter((k) => itemCount(s, k) > 0)
    .map((k) => `<span class="hb-inv" style="--c:${ITEM_MK[k].cor}">${itemImg(k, 20)}${esc(ITEM_MK[k].nome)} <b>×${itemCount(s, k)}</b></span>`).join('') || '<span class="hb-empty">Mochila vazia</span>';
  const cards = list.map((m) => {
    const bl = buyBlock(s, m.id);
    return `<article class="hb-mk" style="--c:${m.cor}">
      <span class="hb-mk-ic">${itemImg(m.id as ItemMk, 44)}</span>
      <div class="hb-mk-tx"><b>${esc(m.nome)}</b><small>${esc(m.desc)}</small><small class="hb-meta hb-cost">${precoHtml(precoDe(s, m), s.res)}<span class="hb-tem">tem ${itemCount(s, m.id as ItemMk)}</span></small></div>
      <button class="btn sm" type="button" data-act="buy" data-id="${m.id}" data-gnav ${bl ? 'disabled' : ''}>Comprar</button>
    </article>`;
  }).join('');
  const plantas = plantasAVenda(sv0(s)).map((p) => {
    const can = Object.entries(p.preco).every(([k, v]) => (s.res[k as 'fichas'] ?? 0) >= (v ?? 0));
    return `<article class="hb-mk" style="--c:#c8b6e6">
      <span class="hb-mk-ic"><img class="px" src="${charImg(p.id, 44, { cs: charDoSave(s, p.id) })}" alt="" width="44" height="44"></span>
      <div class="hb-mk-tx"><b>Planta: ${esc(p.modelo.nome)}</b><small>${esc(nomeChar(p.id, charDoSave(s, p.id)))} · ${esc(p.modelo.desc)}</small><small class="hb-meta hb-cost">${precoHtml(p.preco, s.res)}</small></div>
      <button class="btn sm" type="button" data-act="planta" data-id="${p.id}" data-m="${p.modelo.id}" data-gnav ${can ? '' : 'disabled'}>Comprar</button>
    </article>`;
  }).join('');
  return `<section class="hb-sec">
      <header class="hb-sec-h"><h3>Mochila</h3><span class="lbl">vai junto na próxima expedição</span></header>
      <div class="hb-invs">${inv}</div>
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Consumíveis</h3></header>
      <div class="hb-mks">${cards || '<p class="hb-empty">Nada à venda.</p>'}</div>
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Plantas de modelo</h3><span class="lbl">libere o modelo no Arsenal</span></header>
      <div class="hb-mks">${plantas || '<p class="hb-empty">Vença o mapa de cada personagem para a planta dos modelos aparecer aqui.</p>'}</div>
    </section>`;
}

// =================== DIÁRIO ===================
function diarioHtml(s: GameState): string {
  const pr = conqProntas(s).length, feitas = CONQUISTAS.filter((c) => s.conquistas?.[c.id]).length;
  const lb = LEMBRANCAS.filter((l) => temLembranca(s, l.id)).length;
  const zs = Object.keys(s.derrotados ?? {}).filter((k) => (s.derrotados[k] ?? 0) > 0).length;
  const des = CHAR_IDS.filter((c) => charDoSave(s, c)).reduce((a, c) => a + desafiosDe(c, charDoSave(s, c)).filter((d) => d.estado !== 'andando').length, 0);
  const tile = (act: string, icon: string, nome: string, sub: string, badge = '') =>
    `<button class="hb-dt" type="button" data-act="${act}" data-gnav><img src="${menuIconURL(icon, 56)}" alt="" width="56" height="56"><span><b>${nome}</b><small>${sub}</small></span>${badge ? `<i class="hb-dot">${badge}</i>` : ''}</button>`;
  const log = s.log.length ? s.log.slice(0, 14).map((l) => `<li>${l.html}</li>`).join('') : '<li class="hb-empty">Nada aconteceu ainda. Sua história começa na primeira expedição.</li>';
  return `<section class="hb-sec">
      <div class="hb-dts">
        ${tile('conq', 'conquistas', 'Conquistas', `${feitas} de ${CONQUISTAS.length}`, pr ? String(pr) : '')}
        ${tile('best', 'bestiary', 'Bestiário', `${zs} zumbi${zs === 1 ? '' : 's'} registrado${zs === 1 ? '' : 's'}`)}
        ${tile('lemb', 'lb_galo', 'Lembranças', `${lb} de ${LEMBRANCAS.length}`)}
        ${tile('tab', 'recrutas', 'Desafios do elenco', `${des} cumpridos · veja na Ficha`)}
      </div>
    </section>
    <section class="hb-sec">
      <header class="hb-sec-h"><h3>Registro</h3><span class="lbl">${s.expedicoes} expediç${s.expedicoes === 1 ? 'ão' : 'ões'} · ${s.vitorias} vitória${s.vitorias === 1 ? '' : 's'}</span></header>
      <ul class="hb-log">${log}</ul>
    </section>`;
}

export function tabHtml(t: TabId): string {
  const s = G();
  switch (t) {
    case 'ficha': return fichaHtml(s);
    case 'arsenal': return arsenalHtml(s);
    case 'golpes': return golpesHtml(s);
    case 'visual': return visualHtml(s);
    case 'equipe': return equipeHtml(s);
    case 'mercado': return mercadoHtml(s);
    case 'diario': return diarioHtml(s);
  }
}

/** Ações das abas. Devolve true se tratou. `goTab` troca de aba (atalhos dentro do painel). */
export function tabAct(el: HTMLElement, goTab: (t: TabId) => void): boolean {
  const a = el.dataset.act, id = el.dataset.id ?? '', c = focoChar();
  const nome = (x: CharId) => nomeChar(x, charDoSave(G(), x));
  if (golpesAct(el)) return true;
  switch (a) {
    case 'tab': goTab((id || 'ficha') as TabId); return true;
    case 'fsub': fichaSub = id as FichaSub; redraw(); return true;
    case 'foco': setFoco(id as CharId); return true;
    case 'ponto': { const ok = acaoElenco((sv) => gastarPontoChar(sv, c, id as AttrChar)); toast(ok ? 'Ponto gasto' : 'Sem pontos livres'); return true; }
    case 'reset': { const ok = acaoElenco((sv) => resetarPontosChar(sv, c)); toast(ok ? 'Pontos devolvidos. Distribua de novo.' : 'Faltam fichas para redistribuir'); return true; }
    case 'resg': { const ok = acaoElenco((sv) => resgatarDesafio(sv, c, id)); toast(ok ? 'Prêmio resgatado! +maestria' : 'Ainda não'); return true; }
    case 'upw': { const ok = acaoElenco((sv) => evoluirArma(sv, c)); toast(ok ? `Evoluiu: ${nomeArma(c, charDoSave(G(), c)!)}` : 'Não dá para evoluir agora'); return true; }
    case 'forja': { const ok = acaoElenco((sv) => forjarArma(sv, c)); toast(ok ? `Força ★${charDoSave(G(), c)!.arma.nv}` : 'Não dá para forjar agora'); return true; }
    case 'modelo': { const ok = acaoElenco((sv) => equiparModelo(sv, c, id)); toast(ok ? `Modelo: ${ELENCO[c].arma.modelos.find((m) => m.id === id)?.nome}` : 'Modelo bloqueado'); return true; }
    case 'modlib': { const ok = acaoElenco((sv) => liberarModelo(sv, c, id) && equiparModelo(sv, c, id)); toast(ok ? `Liberou ${ELENCO[c].arma.modelos.find((m) => m.id === id)?.nome}!` : 'Não dá para liberar agora'); return true; }
    case 'lider': { const ok = acaoElenco((sv) => definirLider(sv, id as CharId)); if (ok) toast(`${nome(id as CharId)} lidera`); return true; }
    case 'parc': {
      const ok = acaoElenco((sv) => definirParceiro(sv, (id || null) as CharId | null));
      toast(!ok ? 'Não dá' : id ? `${nome(id as CharId)} vai com você` : 'Você vai sem parceiro');
      return true;
    }
    case 'pet': {
      mutate((s) => { s.petAtivo = id || null; });
      const p = G().pets.find((x) => x.id === id);
      toast(p ? `${p.nome} vai junto` : 'Sem pet nesta saída');
      return true;
    }
    case 'buy': { let ok = false; mutate((s) => { ok = buy(s, id); }); toast(ok ? 'Comprado! Vai na mochila.' : 'Faltam fichas'); return true; }
    case 'planta': { const m = el.dataset.m!; const ok = acaoElenco((sv) => comprarPlanta(sv, id as CharId, m)); toast(ok ? 'Planta comprada: libere o modelo no Arsenal.' : 'Faltam fichas'); return true; }
    case 'repers': abrirEditor(); return true;
    case 'conq': openConquistas('conq'); return true;
    case 'lemb': openConquistas('lemb'); return true;
    case 'best': openBestiary(); return true;
  }
  return false;
}

/** Campos de texto do painel (nenhum hoje: a aparência do inicial só se escolhe na criação). */
export function tabChange(_el: HTMLInputElement): void { /* sem campos */ }

/** Redesenha sem gravar (estado só de UI). */
export const redraw = () => emit('state:changed');
