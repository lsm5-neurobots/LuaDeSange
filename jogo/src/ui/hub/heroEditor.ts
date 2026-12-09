// Editor de aparência do herói (corpo, pele, cabelo, roupa...), gerado de HEROI.OPT / HEROI.CAT.
// Usado na criação do personagem e na aba Visual do Hub.
import { esc } from '../../core/dom';
import { HUB } from '../../art/legacy';
import type { HeroCfg } from '../../game/state';

type Group = { key: string; label: string; kind: 'seg' | 'sw'; src: 'OPT' | 'CAT'; from: string };
export const HERO_GROUPS: Group[] = [
  { key: 'corpo', label: 'Corpo', kind: 'seg', src: 'OPT', from: 'corpo' },
  { key: 'pele', label: 'Tom de pele', kind: 'sw', src: 'CAT', from: 'pele' },
  { key: 'cabelo', label: 'Cabelo', kind: 'seg', src: 'OPT', from: 'cabelo' },
  { key: 'cabeloCor', label: 'Cor do cabelo', kind: 'sw', src: 'CAT', from: 'cabeloCor' },
  { key: 'barba', label: 'Barba', kind: 'seg', src: 'OPT', from: 'barba' },
  { key: 'sobr', label: 'Sobrancelha', kind: 'seg', src: 'OPT', from: 'sobr' },
  { key: 'olhos', label: 'Olhos', kind: 'sw', src: 'CAT', from: 'olhos' },
  { key: 'top', label: 'Parte de cima', kind: 'seg', src: 'OPT', from: 'top' },
  { key: 'topCor', label: 'Cor da roupa', kind: 'sw', src: 'CAT', from: 'roupa' },
  { key: 'calca', label: 'Parte de baixo', kind: 'seg', src: 'OPT', from: 'calca' },
  { key: 'calcaCor', label: 'Cor da calça', kind: 'sw', src: 'CAT', from: 'calcaCor' },
  { key: 'tenis', label: 'Tênis', kind: 'sw', src: 'CAT', from: 'tenis' },
  { key: 'acc', label: 'Acessório', kind: 'seg', src: 'OPT', from: 'acc' },
  { key: 'accCor', label: 'Cor do acessório', kind: 'sw', src: 'CAT', from: 'accCor' },
];

/** HTML das opções. Cada botão: data-hk=<chave> data-hv=<valor>, aria-pressed conforme `cfg`. */
export function heroOptsHtml(cfg: HeroCfg): string {
  const H = HUB().HEROI;
  return HERO_GROUPS.map((gr) => {
    const data = H[gr.src][gr.from] as Record<string, string> | string[] | undefined;
    if (!data) return '';
    const entries: [string, string][] = Array.isArray(data) ? data.map((v) => [v, v]) : Object.entries(data);
    const btns = entries.map(([k, v]) => {
      const on = cfg[gr.key] === k;
      return gr.kind === 'seg'
        ? `<button type="button" class="he-seg" data-hk="${gr.key}" data-hv="${esc(k)}" aria-pressed="${on}">${esc(String(v))}</button>`
        : `<button type="button" class="he-sw" data-hk="${gr.key}" data-hv="${esc(k)}" style="--sw:${esc(k)}" aria-label="${gr.label} ${esc(k)}" aria-pressed="${on}"></button>`;
    }).join('');
    return `<div class="he-g"><span class="lbl">${gr.label}</span><div class="he-${gr.kind}s">${btns}</div></div>`;
  }).join('');
}

/** Aparência aleatória (mantém o nome). */
export const heroRandom = (nome: string): HeroCfg => ({ ...HUB().HEROI.random(), nome });
export const heroDefault = (nome: string): HeroCfg => ({ ...HUB().HEROI.DEFAULT, nome });
