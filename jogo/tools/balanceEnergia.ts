// CLI do calendário com energia (tools/balanceSim.ts → correrEnergia). Dias de calendário até vencer cada mapa.
//   npx vite-node tools/balanceEnergia.ts                → 12 sementes, 40 dias, perfis 2 e 3 sessões, com e sem recarga
//   npx vite-node tools/balanceEnergia.ts -- 16 50       → 16 sementes, 50 dias
//   ENERGIA='{"ENERGIA_CUSTO":{"olinda":8}}' ...         → testa outros números sem editar o jogo
import * as B from '../src/data/balance';
import { correrEnergia, ORDEM, abrev, med, type OpcoesEnergia } from './balanceSim';

const args = process.argv.slice(2).filter((a) => a !== '--');
if (process.env.ENERGIA) for (const [k, v] of Object.entries(JSON.parse(process.env.ENERGIA))) {
  const alvo = (B as Record<string, unknown>)[k];
  if (alvo && typeof alvo === 'object') Object.assign(alvo, v);
  else console.warn(`(ENERGIA: ${k} é constante; edite balance.ts para testar)`);
}
const SEEDS = +(args[0] ?? 12), DIAS = +(args[1] ?? 40);
const q = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN; };
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(0) : '—');

const PERFIS: { nome: string; o: Omit<OpcoesEnergia, 'dias'> }[] = [
  { nome: '3 sessões (8h, 13h, 20h) · sem recarga', o: { sessoes: [8, 13, 20], sessaoMaxMin: 90, pagador: false } },
  { nome: '2 sessões (12h, 21h) · sem recarga', o: { sessoes: [12, 21], sessaoMaxMin: 120, pagador: false } },
  { nome: '3 sessões · recarga com fichas sempre que falta', o: { sessoes: [8, 13, 20], sessaoMaxMin: 90, pagador: true } },
];
console.log(`\nENERGIA: máx ${B.ENERGIA_MAX} · 1 ponto/${B.ENERGIA_REGEN_MIN} min (cheia em ${(B.ENERGIA_MAX * B.ENERGIA_REGEN_MIN / 60).toFixed(0)} h) · bônus inicial +${B.ENERGIA_BONUS_INICIAL} · custo ${ORDEM.map((m) => abrev[m] + ' ' + B.ENERGIA_CUSTO[m]).join(', ')} · devolve ${B.ENERGIA_DEVOLVE_FALHA * 100}% na falha`);
console.log(`Recarga: +${B.ENERGIA_RECARGA_PONTOS} por ${B.ENERGIA_RECARGA_PRECO.join('/')} fichas × (1 + ${B.ENERGIA_RECARGA_MAPA}·mapas vencidos), ${B.ENERGIA_RECARGA_LIMITE}/dia · ${SEEDS} sementes · ${DIAS} dias\n`);
for (const p of PERFIS) {
  const runs = Array.from({ length: SEEDS }, (_, i) => correrEnergia(1000 + i * 7919, { ...p.o, dias: DIAS }));
  console.log(`### ${p.nome}`);
  console.log('| mapa | venceram | dia med | dia p10 | dia p90 | expedição med |');
  console.log('|---|---|---|---|---|---|');
  for (const id of ORDEM) {
    const ok = runs.map((r) => r.chefeDia[id]).filter((x): x is number => x != null);
    const all = runs.map((r) => r.chefeDia[id] ?? Infinity);
    const ex = runs.map((r) => r.chefeExp[id]).filter((x): x is number => x != null);
    console.log(`| ${abrev[id]} | ${ok.length}/${runs.length} | ${f1(q(all, 0.5))} | ${f1(q(all, 0.1))} | ${f1(q(all, 0.9))} | ${f1(q(ex, 0.5))} |`);
  }
  const exp1 = runs.map((r) => r.expDia[0]), expN = runs.map((r) => med(r.expDia.slice(1, 8)));
  const min1 = runs.map((r) => r.minDia[0]), minN = runs.map((r) => med(r.minDia.slice(1, 8)));
  const comp = runs.map((r) => r.comprou / Math.max(1, r.voltas)), sal = runs.flatMap((r) => r.saldo);
  console.log(`Dia 1: ${f1(med(exp1))} expedições (${f1(med(min1))} min) · área máx no MZ ${runs.map((r) => r.dia1Area).join(',')} · viu o chefe do MZ no dia 1: ${runs.filter((r) => r.dia1Chefe).length}/${runs.length}`);
  console.log(`Dias 2–8: ${f1(med(expN))} expedições/dia (${f1(med(minN))} min/dia) · barra cheia parada: ${f1(med(runs.map((r) => r.horasCheia / DIAS)))} h/dia`);
  console.log(`Hub com compra: ${f1(q(comp, 0.5) * 100)}% · fichas no bolso ao sair do Hub: med ${f1(q(sal, 0.5))} · p90 ${f1(q(sal, 0.9))}${p.o.pagador ? ` · até o PA: ${f1(med(runs.map((r) => r.recargas)))} recargas, ${f1(med(runs.map((r) => r.fichasRecarga)))} fichas (${f1(med(runs.map((r) => (100 * r.fichasRecarga) / Math.max(1, r.ganho))))}% das fichas ganhas)` : ''}\n`);
}
