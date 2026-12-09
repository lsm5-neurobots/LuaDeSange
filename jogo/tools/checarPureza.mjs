// Checagem de pureza (SEGURANCA.md, fase 0): src/data/** e src/game/** sao o pacote de regras que vai rodar no servidor
// (Cloud Functions, Node puro). Aqui nao pode haver DOM, window/document/localStorage/location/navigator, Math.random,
// nem import de services/, ui/, art/, catalog/ ou dos modulos de navegador do core.
// Uso: `npm run pureza` (sai com 1 se houver violacao fora da ALLOWLIST; `--tudo` lista tambem as pendencias).
// Tambem roda no Vitest (tests/pureza.test.ts).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PASTAS = ['src/data', 'src/game'];

/** Tokens proibidos no codigo (comentarios removidos antes). */
const REGRAS_TOKEN = [
  ['math-random', /\bMath\.random\b/, 'Math.random (as regras recebem um rng)'],
  ['window', /\bwindow\b/, 'window'],
  ['document', /\bdocument\b/, 'document'],
  ['localStorage', /\b(localStorage|sessionStorage|indexedDB)\b/, 'localStorage/sessionStorage/indexedDB'],
  ['location', /\blocation\b/, 'location (URL do navegador)'],
  ['navigator', /\bnavigator\b/, 'navigator'],
  ['import-meta', /\bimport\.meta\b/, 'import.meta (ambiente do Vite)'],
];

/** Imports proibidos (so os de valor; `import type` nao entra no bundle). [regex do alvo, nome da regra, motivo] */
const IMPORTS_PROIBIDOS = [
  [/(^|\/)services\//, 'import:services', 'import de services/ (Firebase, rede, localStorage)'],
  [/(^|\/)ui\//, 'import:ui', 'import de ui/'],
  [/(^|\/)art\//, 'import:art', 'import de art/'],
  [/(^|\/)catalog\//, 'import:catalog', 'import de catalog/'],
  [/(^|\/)core\/(dom|settings|router|perf|events|debug)(\.ts)?$/, 'import:core-browser', 'import de modulo de navegador do core/'],
  [/(^|\/)expedition\//, 'import:expedition', 'import de valor de expedition/ (so `import type` e aceito)'],
  [/^firebase(\/|$)/, 'import:firebase', 'import do SDK do Firebase'],
];

/**
 * ALLOWLIST: violacoes que EXISTEM HOJE e sao "pendencias da fase 1". Chave: `arquivo|regra`. Serve para travar
 * violacoes NOVAS (qualquer coisa fora desta lista falha). Ao consertar um item, apague a linha: a checagem tambem
 * falha se a allowlist tiver entrada que nao bate mais com nada (para nao apodrecer).
 */
export const ALLOWLIST = {
  // --- estado/servico por natureza (a fase 0 completa divide state.ts em game/save.ts puro + services/estado.ts) ---
  'src/game/state.ts|import:services': 'G/mutate/save usam services/api; vira services/estado.ts no split do state.ts',
  'src/game/state.ts|import:core-browser': 'idem (core/events)',
  // --- relogio e energia: relogio do dispositivo/servidor e debug por URL ---
  'src/game/energia.ts|import:services': 'offsetServidor de services/relogioServidor: o servidor passa o relogio por argumento (fase 1)',
  'src/game/energia.ts|location': 'energiaIsentaAqui/?energia=cheia: debug por URL; sair do pacote e sumir do build de producao (fase 1)',
  'src/game/energia.ts|window': 'idem (win.__HX_BOT)',
  'src/game/energia.ts|navigator': 'idem (navigator.webdriver isenta energia: porta de trapaca a fechar)',
  'src/game/energia.ts|import:core-browser': 'DEBUG (core/debug) fecha a isencao/URL no build de producao; sai do pacote junto com energiaIsentaAqui (fase 1)',
  // --- debug por URL ja protegido por DEBUG (core/debug), mas ainda dentro de game/ ---
  'src/game/presenca.ts|import:core-browser': 'semSorteio (?todos) usa DEBUG; mover para fora do pacote (fase 1)',
  'src/game/presenca.ts|location': 'idem',
  'src/game/team.ts|import:core-browser': 'debugEncounter (?encontro/?missao/?nota) usa DEBUG; mover para fora do pacote (fase 1)',
  'src/game/team.ts|location': 'idem',
  // --- Math.random ---
  'src/game/market.ts|math-random': 'id de arma gerado com Math.random: receber rng/id do chamador (fase 1)',
  'src/game/weapons.ts|math-random': 'newId() com Math.random + Date.now: idem (fase 1)',
};

function arquivos(dir) {
  const out = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...arquivos(p));
    else if (/\.(ts|mjs|js)$/.test(nome)) out.push(p);
  }
  return out;
}

/** Remove comentarios mantendo as quebras de linha (numeros de linha continuam certos). */
function semComentarios(src) {
  let out = '', i = 0, str = null;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (str) {
      out += c;
      if (c === '\\') { out += d ?? ''; i += 2; continue; }
      if (c === str) str = null;
      i++; continue;
    }
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; }
      i += 2; continue;
    }
    if (c === '"' || c === "'" || c === '`') str = c;
    out += c; i++;
  }
  return out;
}

const RE_IMPORT = /^\s*(?:import|export)\s+(type\s+)?[^'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s+()['"]([^'"]+)['"]/;

/** Retorna todas as violacoes (ja marcadas `permitida` quando estao na ALLOWLIST). */
export function varrer(raiz = RAIZ) {
  const achados = [];
  for (const pasta of PASTAS) {
    for (const f of arquivos(join(raiz, pasta))) {
      const rel = relative(raiz, f).replaceAll('\\', '/');
      const linhas = semComentarios(readFileSync(f, 'utf8')).split('\n');
      linhas.forEach((ln, i) => {
        const m = ln.match(RE_IMPORT);
        if (m && !m[1]) {
          const alvo = m[2] ?? m[4];
          const bad = IMPORTS_PROIBIDOS.find(([re]) => re.test(alvo));
          if (bad) achados.push({ arquivo: rel, linha: i + 1, regra: bad[1], motivo: `${bad[2]} (${alvo})` });
        }
        for (const [regra, re, motivo] of REGRAS_TOKEN) {
          if (re.test(ln)) achados.push({ arquivo: rel, linha: i + 1, regra, motivo });
        }
      });
    }
  }
  for (const a of achados) a.permitida = Object.prototype.hasOwnProperty.call(ALLOWLIST, `${a.arquivo}|${a.regra}`);
  return achados;
}

/** Entradas da ALLOWLIST que nao correspondem mais a nenhuma violacao (podem ser apagadas). */
export function allowlistObsoleta(achados) {
  const vivas = new Set(achados.map((a) => `${a.arquivo}|${a.regra}`));
  return Object.keys(ALLOWLIST).filter((k) => !vivas.has(k));
}

export function resumo(raiz = RAIZ) {
  const achados = varrer(raiz);
  return { achados, novas: achados.filter((a) => !a.permitida), obsoletas: allowlistObsoleta(achados) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { achados, novas, obsoletas } = resumo();
  if (process.argv.includes('--tudo')) {
    for (const a of achados) console.log(`${a.permitida ? 'pendente' : 'NOVA    '} ${a.arquivo}:${a.linha} [${a.regra}] ${a.motivo}`);
  }
  for (const a of novas) console.error(`VIOLACAO ${a.arquivo}:${a.linha} [${a.regra}] ${a.motivo}`);
  for (const k of obsoletas) console.error(`ALLOWLIST obsoleta (apague): ${k}`);
  console.log(`pureza: ${achados.length} achados, ${achados.length - novas.length} na allowlist (pendencias da fase 1), ${novas.length} novas, ${obsoletas.length} obsoletas`);
  process.exit(novas.length || obsoletas.length ? 1 : 0);
}
