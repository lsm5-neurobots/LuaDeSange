// CLI do simulador de progressão (regras e jogador típico em tools/balanceSim.ts; só expedições, sem idle).
//   npx vite-node tools/balance.ts                 → 6 sementes, 16 dias, tabela dia a dia (mediana) + dia de cada chefe
//   npx vite-node tools/balance.ts -- 16 16 json   → 16 sementes, 16 dias, imprime também o JSON (gráfico do doc)
//   ESC='{"marco_zero":{"fim":60}}' npx vite-node tools/balance.ts   → testa outra escala sem editar o jogo
//   MANUAL_K=0.9 / 1.5 → jogador fraco / bom (multiplica a vida efetiva do líder; padrão 1,15)
import { ESCALA } from '../src/data/balance';
import type { ResId } from '../src/data/resources';
import { correr, med, abrev, ORDEM, DIA_S, type Corrida, type Linha } from './balanceSim';

const args = process.argv.slice(2).filter((a) => a !== '--');
if (process.env.ESC) for (const [k, v] of Object.entries(JSON.parse(process.env.ESC))) Object.assign(ESCALA[k], v);
// arma "mediana": ordena por raridade e estrelas (não por texto)
const armaRank = (a: string) => 'bpl'.indexOf(a[0]) * 0 + 'cirl'.indexOf(a[1]) * 100 + +a.slice(2);
const armaMed = (xs: string[]) => [...xs].sort((x, y) => armaRank(x) - armaRank(y))[Math.floor(xs.length / 2)];
const SEEDS = +(args[0] ?? 6), DIAS = +(args[1] ?? 16), JSON_OUT = args.includes('json');

// ---------------- saída ----------------
const runs: Corrida[] = [];
for (let i = 0; i < SEEDS; i++) runs.push(correr(1000 + i * 7919, DIAS));

console.log(`\nJogador típico · ${SEEDS} sementes · ${DIAS} dias · mediana por dia (área = melhor área alcançada; ${'>'}total = venceu)\n`);
console.log(`dia | fronteira: área típica | P(mil) | nv  | recr (nv) | arma  | golpes | ofic | ${ORDEM.map((id) => abrev[id].padStart(3)).join(' ')} | venc | exped | fichas  frag`);
for (let d = 0; d < DIAS; d++) {
  const L = runs.map((r) => r.linhas[d]);
  const m = (f: (l: Linha) => number) => med(L.map(f));
  const ar = ORDEM.map((id) => String(m((l) => l.area[id] ?? 0)).padStart(3)).join(' ');
  const arma = armaMed(L.map((l) => l.arma));
  console.log(`${String(d + 1).padStart(3)} | ${L.map((l) => l.fr).sort()[Math.floor(L.length / 2)]}: ${String(m((l) => l.tipica)).padStart(2)}               | ${String(m((l) => l.P)).padStart(6)} | ${String(m((l) => l.lv)).padStart(3)} | ${String(m((l) => l.recs)).padStart(4)} (${String(m((l) => l.recLv)).padStart(2)}) | ${arma.padEnd(5)} | ${String(m((l) => l.golpes)).padStart(6)} | ${String(m((l) => l.oficina)).padStart(4)} | ${ar} | ${String(m((l) => l.vencidos)).padStart(4)} | ${String(m((l) => l.exped)).padStart(5)} | ${(['fichas', 'fragmento_lunar'] as ResId[]).map((k) => String(Math.round(m((l) => l.res[k] ?? 0))).padStart(6)).join(' ')}`);
}
console.log('\nDia (tempo de jogo ÷ DIA_S) e nº da expedição em que venceu cada chefe, por semente:');
for (const id of ORDEM) {
  const xs = runs.map((r) => r.chefe[id]);
  const ok = xs.filter((x): x is number => x != null);
  const ex = runs.map((r) => r.chefeExp[id]).filter((x): x is number => x != null);
  console.log(`  ${abrev[id]}: ${xs.map((x) => (x == null ? '—' : x.toFixed(2))).join('  ')}   · mediana ${ok.length ? med(ok).toFixed(2) : '—'} (${ok.length}/${xs.length}) · expedição mediana ${ex.length ? med(ex) : '—'}`);
}
// resumo por chefe: mediana e p90 (p90 conta quem não venceu como infinito)
const q = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN; };
const f = (x: number, d = 0) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '—');
console.log(`
Resumo por chefe (${SEEDS} sementes · ${(DIAS * DIA_S / 3600).toFixed(0)} h de jogo simuladas):`);
console.log('| chefe | venceram | exped. med | exped. p90 | horas med | horas p90 | nv herói | fichas ganhas | fichas gastas | % gasto | fragmentos |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const id of ORDEM) {
  const ok = runs.filter((r) => r.chefeExp[id] != null);
  const p90 = (xs: number[]) => (ok.length < runs.length * 0.9 ? NaN : q([...xs, ...Array(runs.length - ok.length).fill(Infinity)], 0.9));
  const g = (k: 'chefeH' | 'chefeLv' | 'chefeGanho' | 'chefeGasto' | 'chefeFrag') => ok.map((r) => r[k][id]);
  const ex = ok.map((r) => r.chefeExp[id]!), gan = q(g('chefeGanho'), 0.5), gas = q(g('chefeGasto'), 0.5);
  console.log(`| ${abrev[id]} | ${ok.length}/${runs.length} | ${f(q(ex, 0.5))} | ${f(p90(ex))} | ${f(q(g('chefeH'), 0.5), 1)} | ${f(p90(g('chefeH')), 1)} | ${f(q(g('chefeLv'), 0.5))} | ${f(gan)} | ${f(gas)} | ${f((gas / gan) * 100)}% | ${f(q(g('chefeFrag'), 0.5))} |`);
}
const comp = runs.map((r) => r.comprou / Math.max(1, r.voltas)), sal = runs.flatMap((r) => r.saldo);
console.log(`Voltas ao Hub com compra: ${f(q(comp, 0.5) * 100)}% (pior semente ${f(Math.min(...comp) * 100)}%) · fichas no bolso ao sair do Hub: med ${f(q(sal, 0.5))} · p90 ${f(q(sal, 0.9))}`);
const rr = runs.filter((r) => r.raroExp != null);
console.log(`Arma rara no líder: ${rr.length}/${runs.length} · expedição med ${f(q(rr.map((r) => r.raroExp!), 0.5))} · mapas vencidos quando chegou: med ${f(q(rr.map((r) => r.raroVenc!), 0.5))}`);
console.log(`1ª expedição alcançou a área: ${runs.map((r) => r.primeira).join(', ')}`);
if (JSON_OUT) {
  const out = {
    seeds: SEEDS, dias: DIAS,
    linhas: Array.from({ length: DIAS }, (_, d) => {
      const L = runs.map((r) => r.linhas[d]), m = (f: (l: Linha) => number) => med(L.map(f));
      return { dia: d + 1, P: m((l) => l.P), tipica: m((l) => l.tipica), fr: L.map((l) => l.fr).sort()[Math.floor(L.length / 2)], lv: m((l) => l.lv), recLv: m((l) => l.recLv), recs: m((l) => l.recs), golpes: m((l) => l.golpes), oficina: m((l) => l.oficina), area: Object.fromEntries(ORDEM.map((id) => [id, m((l) => l.area[id] ?? 0)])), vencidos: m((l) => l.vencidos), arma: armaMed(L.map((l) => l.arma)) };
    }),
    chefe: Object.fromEntries(ORDEM.map((id) => [id, runs.map((r) => r.chefe[id])])),
    chefeExp: Object.fromEntries(ORDEM.map((id) => [id, runs.map((r) => r.chefeExp[id])])),
    primeira: runs.map((r) => r.primeira),
  };
  console.log('JSON ' + JSON.stringify(out));
}
