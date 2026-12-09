// Diferença (ms) entre o relógio do SERVIDOR (Firestore request.time) e o Date.now() deste aparelho.
// Medida ao entrar na conta e de tempos em tempos (services/firebaseRemoto → medirRelogio). Sem Firebase (dev:local,
// offline, testes) fica 0 e o jogo usa o relógio local. Hoje só a energia (game/energia.ts) usa o tempo do servidor.
let offset = 0;
let medido = false;

export function offsetServidor(): number { return offset; }
/** true depois de pelo menos uma medição com o servidor nesta sessão. */
export function relogioMedido(): boolean { return medido; }
export function definirOffsetServidor(ms: number): void {
  if (!Number.isFinite(ms)) return;
  offset = ms;
  medido = true;
}
export function esquecerOffsetServidor(): void { offset = 0; medido = false; }
