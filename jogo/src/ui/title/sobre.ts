// Conteúdo do painel "Sobre o jogo" da tela de título: curto, sem idle e sem abrigo.
// Números e rota saem dos dados, então não desatualizam quando entra mapa novo.
import { esc } from '../../core/dom';
import { MAPS, type MapDef } from '../../data/maps';
import { luaDeSangueStatus } from '../../game/worldClock';
import { FORMA_CHANCE } from '../../data/balance';

/** onde fica cada mapa */
const LOCAL: Record<string, string> = { marco_zero: 'Recife', olinda: 'Olinda', pelourinho: 'Salvador', veropeso: 'Belém', lapa: 'Rio de Janeiro', amazonia: 'Manaus', pantanal: 'Mato Grosso' };

/** mapas na ordem em que liberam (cada um pede o anterior) */
export function rota(): MapDef[] {
  const all = Object.values(MAPS), out: MapDef[] = [];
  let cur = all.find((m) => !m.requer);
  while (cur && !out.includes(cur)) { out.push(cur); const id: string = cur.id; cur = all.find((m) => m.requer === id); }
  for (const m of all) if (!out.includes(m)) out.push(m);
  return out;
}

export function proximaLua(): string {
  const st = luaDeSangueStatus(), m = Math.max(1, Math.round(st.faltaMs / 60_000)), hh = Math.floor(m / 60), mm = m % 60;
  const t = `${hh ? hh + ' h ' : ''}${mm} min`;
  if (st.ativa) return `A Lua de Sangue está no céu <b>agora</b>: expedição iniciada até a meia-noite (faltam ${t}) é de Lua de Sangue.`;
  return `A Lua de Sangue nasce às <b>18h</b>: faltam <b>${t}</b>.`;
}

export function sobreHtml(): string {
  const R = rota();
  return `
  <section class="tp-sec">
    <h3>Como funciona</h3>
    <ol class="tp-steps">
      <li><b>Hub.</b> Escolha quem você controla, distribua os pontos de atributo, equipe arma e golpes, e leve um parceiro e um pet.</li>
      <li><b>Expedição.</b> Você anda e bate; a IA cuida do parceiro e do pet. Limpe as arenas, vasculhe, salve sobreviventes e derrube o mini boss e o chefe.</li>
      <li><b>Baús.</b> Não existe chave: você mexe na fechadura (puzzle) e fica preso ali enquanto os zumbis chegam e batem. Errar faz barulho e atrai mais. Resolva rápido ou desista (Esc) e o baú fica trancado.</li>
      <li><b>Volta.</b> XP, armas, recrutas e <b>fichas</b> (as fichas de orelhão viraram a moeda do fim do mundo). No Hub, gaste fichas em forja e raridade da arma, golpes e no mercado; chefes deixam <b>fragmentos lunares</b> para o que é lunar. A 1ª vitória em cada mapa garante um projeto de arma. Fique mais forte e libere o próximo mapa.</li>
    </ol>
  </section>
  <section class="tp-sec">
    <h3>A rota</h3>
    <ol class="tp-rota">${R.map((m, i) => `<li><span class="n">${i + 1}</span><b>${esc(m.nome)}</b><small>${LOCAL[m.id] ?? ''} · ${m.areas} áreas</small></li>`).join('')}</ol>
    <p>Cada mapa tem cenário, clima e zumbis próprios, um mini boss no caminho e um chefe no fim.</p>
  </section>
  <section class="tp-sec moon">
    <h3>Lua de Sangue</h3>
    <p>Toda noite, <b>das 18h à meia-noite</b> (no horário do seu aparelho), a lua fica vermelha. Expedição que <b>sai</b> nesse horário vira noite de Lua de Sangue do começo ao fim: muito mais zumbis <b>enluarados</b> e <b>plenilunares</b> (${Math.round(FORMA_CHANCE.lua.enluarado * 100)}% e ${Math.round(FORMA_CHANCE.lua.plenilunar * 100)}%, contra ${Math.round(FORMA_CHANCE.normal.enluarado * 100)}% e ${Math.round(FORMA_CHANCE.normal.plenilunar * 100)}% de dia), chefes que entram em fúria mais cedo, e mais XP e loot. Cada forma derrotada vira carta no Bestiário.</p>
    <p class="tp-next">${proximaLua()}</p>
  </section>
  <section class="tp-sec">
    <h3>Controles</h3>
    <ul class="tp-keys">
      <li><kbd>WASD</kbd><kbd>←↑↓→</kbd> andar</li>
      <li><kbd>J</kbd> golpe leve · <kbd>K</kbd> pesado</li>
      <li><kbd>L</kbd> esquiva</li>
      <li><kbd>U</kbd><kbd>I</kbd><kbd>O</kbd> golpes especiais</li>
    </ul>
  </section>`;
}
