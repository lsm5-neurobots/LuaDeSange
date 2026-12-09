// Porta única dos ganchos de depuração/teste (window.__lds, ?debug, __HX_*, ?perf, ?relogio, ?todos, ...).
// Só liga no dev server (import.meta.env.DEV) ou num build de teste explícito (`npm run build:teste`, que seta
// VITE_LDS_DEBUG=1). No build de produção a constante vira `false` e o minificador remove os ganchos (ver SEGURANCA.md, A2/A10).
export const DEBUG: boolean = import.meta.env.DEV || import.meta.env.VITE_LDS_DEBUG === '1';
