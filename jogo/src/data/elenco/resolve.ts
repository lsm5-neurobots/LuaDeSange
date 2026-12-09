// Resolve o kit efetivo de um personagem: kit base + modelo de arma (kit/patch) + variantes A/B escolhidas.
// Função pura (o motor da fase 1 guarda o resultado em `kitOf(f)`).
import type { CharDef, KitDef, MoveDef } from './types';

export type Escolhas = Partial<Record<number, 'a' | 'b' | null>>;

/** Todos os golpes de um kit (ordem estável). */
export function movesOf(k: KitDef): MoveDef[] {
  const g = k.grab;
  return [
    ...k.basic, k.charge, k.sprint, k.unique, ...k.air, k.dive, k.launch, ...(k.doubleJump ? [k.doubleJump] : []),
    g.take, ...(g.takeAir ? [g.takeAir] : []), g.pummel, ...(['f', 'b', 'u', 'd'] as const).flatMap((d) => (g.throws[d] ? [g.throws[d]!] : [])),
    k.dodge, ...k.specials, k.assist, ...(k.extras ?? []),
  ];
}

function mapKit(k: KitDef, fn: (m: MoveDef) => MoveDef): KitDef {
  const t = k.grab.throws;
  return {
    ...k,
    basic: k.basic.map(fn), charge: fn(k.charge), sprint: fn(k.sprint), unique: fn(k.unique), air: k.air.map(fn),
    dive: fn(k.dive), launch: fn(k.launch), doubleJump: k.doubleJump && fn(k.doubleJump),
    grab: {
      take: fn(k.grab.take), takeAir: k.grab.takeAir && fn(k.grab.takeAir), pummel: fn(k.grab.pummel),
      throws: { f: t.f && fn(t.f), b: t.b && fn(t.b), u: t.u && fn(t.u), d: t.d && fn(t.d) },
    },
    dodge: fn(k.dodge), specials: k.specials.map(fn) as KitDef['specials'], assist: fn(k.assist), extras: k.extras?.map(fn),
  };
}

export function resolveKit(def: CharDef, modeloId?: string, escolhas: Escolhas = {}): KitDef {
  const modelo = def.arma.modelos.find((m) => m.id === modeloId) ?? def.arma.modelos[0];
  const base: KitDef = { ...def.kit, ...(modelo.kit ?? {}) };
  return mapKit(base, (m) => {
    let out = m;
    const p = modelo.patch?.[m.id];
    if (p) out = { ...out, ...p };
    def.nos.forEach((no, i) => {
      const e = escolhas[i];
      if (no.alvo === m.id && e) { const v = m.variants?.[`n${i}${e}`]; if (v) out = { ...out, ...v }; }
    });
    return out;
  });
}
