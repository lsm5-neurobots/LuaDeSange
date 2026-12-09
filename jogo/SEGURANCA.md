# Segurança do jogo: o que vai para o servidor

> Documento de design (2026-11-26). Nada aqui está implementado. Pedido do usuário: "deixe o jogo seguro, com as
> informações e mecânicas importantes no servidor, API ou banco, para que ele seja seguro com o browser".
> Começa **depois** que os agentes atuais terminarem: motor de kits, Hub do elenco, energia e campanha (ver seção 6).
> **Decisão do usuário (2026-11-26):** sem provedor de pagamento por enquanto; tudo de graça. Nesta fase não há loja,
> webhook nem cobrança. `entitlements` fica só como ponto de extensão futuro (seção 5).
> Reaproveita o commit `2ad320d` (callables `sync/act/startExpedition/resolveExpedition`, `game/autoridade.ts`,
> `services/intent.ts`, `tools/provaEmulador.mjs`), removido no pivô para o beat 'em up manual.

**Resumo em uma frase:** o save `users/{uid}` passa a ser **só leitura** para o cliente. Toda mudança de progresso
vira um **pedido tipado** (intent) para uma Cloud Function, que roda as **mesmas regras puras** de `src/game/*` e
`src/data/*` dentro de uma transação, com o relógio do servidor. A expedição continua no browser, mas o servidor dá a
seed, cobra a energia, recalcula as recompensas a partir de um resumo validado e rola o recrutamento.

---

## 1. Modelo de ameaça

### 1.1 O que o jogador consegue fazer hoje pelo browser

| # | Ataque | Como, hoje | Efeito | Dificuldade |
|---|---|---|---|---|
| A1 | **Editar o save no Firestore** | No console: pega o `db` do SDK (ou importa `firebase/firestore`) e chama `setDoc(doc(db,'users',uid), {...})`. As rules (`firestore.rules`) só checam **forma**: `res.fichas is number && >= 0`, `elenco` com chaves válidas | Fichas/Fragmento infinitos, todos os personagens, nível e maestria máximos, armas ★10 | Trivial |
| A2 | **Chamar funções no console** | `window.__lds.state` (exposto em `src/main.ts:57`) dá `mutate`, `save`, `G()`. Ex.: `__lds.state.mutate(s => s.res.fichas = 1e9)` | O mesmo que A1, com o próprio jogo gravando | Trivial |
| A3 | **Editar o localStorage** | `lds_save_v1` no modo offline (`src/services/api.ts`) | Igual a A1, só no modo local | Trivial (aceitável: offline é do jogador) |
| A4 | **Acelerar ou mudar o relógio** | `worldClock.agora()` = `Date.now()` do aparelho + offset de debug. A **Lua de Sangue** depende da hora **local** (18:00 às 23:59) e dá loot ×1,3 e XP ×1,2 (`LUA_LOOT_MUL`, `LUA_XP_MUL`). A energia nova usa o offset medido no Firestore, mas quem grava ainda é o cliente | Lua de Sangue sempre ligada; energia ou recarga diária burladas se a regra deixar brecha | Fácil |
| A5 | **Forjar o resultado da expedição** | `applyExpedition(s, r)` roda no cliente (`src/ui/screens/expedition.ts:170`) com um `ExpeditionResult` montado pelo motor. Basta chamar `applyExpedition` com `loot`, `abatesPorTipo`, `sucesso`, `encontros` inventados | Loot, XP, vitória de mapa (projeto garantido), conquistas e contadores falsos | Fácil |
| A6 | **Forjar o recrutamento** | A chance é calculada no cliente (`recrutaChanceChefe` em `ui/expedition/recrutaHud.ts`) e a rolagem também (`rollRecruit` em `expedition/encounters.ts:211`, `Math.random`) | Personagem garantido; pity zerado à vontade | Fácil |
| A7 | **Duplicar compras** | Não há id de pedido. Hoje o cliente é a autoridade, então "duplicar" é só editar. Quando houver servidor, duplo clique e reenvio da rede viram compra dupla se não houver idempotência | Cobrança ou concessão em dobro | Médio |
| A8 | **Posse de conteúdo** | Não há loja (tudo grátis por enquanto). Mas `possui()` em `game/elenco.ts` lê o save, que o cliente grava; e `definirDireitos()` chamado no console libera tudo **na tela** | Personagens, skins e pets sem ter conquistado | Trivial |
| A9 | **Multi-conta** | Conta nova por e-mail ou Google é grátis | Sem troca entre contas, o ganho é pequeno. Pesa em ranking, evento e indicação | Fácil |
| A10 | **Bots** | O próprio jogo traz piloto automático e roteiro: `window.__HX_BOT`, `window.__HX_ROTEIRO`, `?seed`, `?fixed`, `?rec` (`expedition/replay.ts`), e velocidade 2×/4×/8× com `?debug` | Farm automático; partidas "perfeitas" | Fácil (e não dá para eliminar, ver seção 8) |
| A11 | **Velocidade e passo do motor** | `handle.setSpeed()` e o laço no cliente. Um jogador pode rodar a luta a 8× | Farm mais rápido por hora | Fácil |
| A12 | **Apagar a conta e recomeçar** | `clearSave` faz `deleteDoc` | Reinicia o pity, a 1ª expedição grátis e o bônus inicial de energia | Fácil |

### 1.2 Inventário das mutações de estado

Todas passam por `mutate()` (`src/game/state.ts:281`), que chama `save()` (`state.ts:263`), que chama `api.writeSave()`.
Com sessão, isso vira `agendarGravacao()` em `src/services/firebaseRemoto.ts`, um `setDoc` do documento inteiro com
debounce de 400 ms. As ações do elenco passam por `acaoElenco()` (`src/ui/hub/elencoStore.ts:18`), que é um `mutate`.

| Local (chamada) | Regra pura | O que muda | Risco |
|---|---|---|---|
| `firebaseRemoto.ts` `agendarGravacao` / `sairConta` (`setDoc` do save inteiro) | — | **Tudo** | **Crítico**: é a porta real. Qualquer campo |
| `state.ts:263` `save()` + `main.ts:57` `window.__lds` | — | Tudo | **Crítico** |
| `ui/screens/expedition.ts:170` `applyExpedition(s, r)` | `game/rewards.ts` | `res`, XP/nível, `projetos`, armas, `vencidos`, `vitorias`, `derrotados`, `stats.luasVencidas`, recrutas, pets, `dia`, `expedicoes`, `melhorArea` | **Crítico** |
| `expedition/encounters.ts:211` `rollRecruit` + `recrutaHud` `recrutaChanceChefe` | `game/encounters.ts`, `data/balance.ts` | `elenco[novo]`, `recrutaPity` | **Crítico** |
| `ui/screens/expedition.ts:45` `takeItems` + `ultimoMapa` | `game/market.ts` | Itens da mochila; `ultimoMapa` | Média (devolução de itens via `itensSobra` é forjável) |
| Energia (sendo feita em `game/energia.ts`; rules com `request.time`) | `game/energia.ts` | `energia {v,t,rd,rn}` | **Alta**: as rules só checam que o tempo explica a energia, não que a partida foi paga |
| `ui/hub/tabs.ts:402` `buy` | `game/market.ts` | `res`, itens | **Alta** |
| `tabs.ts:403` `comprarPlanta` | `game/elenco.ts` | `res`, modelos | **Alta** |
| `tabs.ts:386-387` `evoluirArma`, `forjarArma` | `game/elenco.ts` | `res`, `arma.tier/nv` | **Alta** |
| `tabs.ts:388-389` `equiparModelo`, `liberarModelo` | `game/elenco.ts` | modelo | Média |
| `tabs.ts:383-384` `gastarPontoChar`, `resetarPontosChar` | `game/elenco.ts` | atributos, `res` (reset custa) | **Alta** |
| `tabs.ts:385` `resgatarDesafio` | `game/elenco.ts` | maestria, prêmio | **Alta** |
| `ui/hub/golpes.ts:264,271` `upEspecial`, `liberarNo`, `escolherNo` | `game/elenco.ts` | `res`, nós e especiais | **Alta** |
| `ui/hub/conquistas.ts:120,124` `claimConquista`, `claimTodas` | `game/conquistas.ts` | `res` (até 200 fichas + 3 fragmentos por nível) | **Alta** |
| `tabs.ts:390-392`, `ui/screens/hub.ts:168` `definirLider`, `definirParceiro` | `game/elenco.ts` | `lider`, `parceiro` | Baixa (o servidor precisa só checar posse) |
| `tabs.ts:397` `petAtivo` | — | pet escolhido | Baixa (checar posse) |
| `ui/screens/create.ts:96` criação do personagem inicial | — | `hero` (aparência), `lider` | Média: a aparência só pode ser escolhida uma vez (decisão 4 do DESIGN-ELENCO) |
| Skins: `comprarSkin`, `equiparSkin`, `definirTom` (`game/elenco.ts`) | `game/elenco.ts` | skins | **Alta** quando forem pagas |
| `state.ts:287` `resetGame` → `clearSave` | — | apaga o save | Média (A12) |
| localStorage de UI: `lds.hub.foco`, aba do Hub, dicas do HUD, "novo recruta visto", `core/settings.ts` | — | preferências | Nenhum |

---

## 2. Fronteira cliente/servidor

Regra geral: **tudo que entra na economia, no progresso ou na posse é do servidor**. O cliente pede e mostra.

| Dado ou mecânica | Autoridade | Como fica | Observação |
|---|---|---|---|
| Saldo de Fichas e Fragmento lunar (`res`) | **Servidor** | Só muda dentro de uma intent ou de `concluirExpedicao` | Toda variação vai para o log de transações |
| Compras: Oficina, Golpes, Mercado, plantas | **Servidor** | Intents `mercado.comprar`, `arma.evoluir`, `arma.forjar`, `planta.comprar`, `especial.subir`, `no.liberar` | Preço recalculado no servidor (`precoDe`, `forjaInfo`, `evoluirInfo`); o preço que o cliente manda é ignorado |
| Forja e evolução de arma | **Servidor** | Idem | Bônus de recruta (serralheiro, pedreira) calculado no servidor |
| Atributos, níveis, XP, maestria | **Servidor** | XP só sai de `concluirExpedicao`; pontos por intent | Nível derivado do XP, nunca enviado |
| Desbloqueio de personagem e rolagem de recrutamento | **Servidor** | Chance e rolagem em `concluirExpedicao`, com pity no servidor | O HUD mostra a chance **estimada**; o resultado vem do servidor |
| Energia e recargas | **Servidor** | Cobrada em `iniciarExpedicao`; devolução em `concluirExpedicao`; recarga por intent `energia.recarregar` | Regeneração calculada com `Date.now()` do servidor na transação |
| Lua de Sangue | **Servidor** | Decidida em `iniciarExpedicao` pela hora do servidor no fuso do jogador | O fuso fica gravado no save e só muda 1 vez a cada 7 dias |
| Conquistas, lembranças e desafios | **Servidor** | `checkConquistas`/`checkLembrancas` rodam no fim da expedição; `resgatar` por intent | Os contadores (`derrotados`, `vitorias`, `stats`) só mudam no servidor |
| Entitlements (futuro: conteúdo pago) | **Servidor** | Nesta fase não existe: tudo é grátis e a posse sai do save (que já é do servidor). Ponto de extensão na seção 5 | — |
| Itens da mochila e devolução | **Servidor** | `iniciarExpedicao` retira; `concluirExpedicao` devolve no máximo o que saiu | `itensSobra` limitado ao que foi retirado |
| Líder, parceiro, pet ativo, skin ou modelo equipado | **Servidor** (validação leve) | Intents baratas, só checam posse | Podem ser otimistas no cliente |
| Ranking (não existe hoje) | **Servidor** | Escrito só por `concluirExpedicao`, e só se a partida passar na re-simulação | Ver 4(c) |
| Conta apagada | **Servidor** | Intent `conta.apagar` que marca o uid; o recomeço não devolve bônus de energia nem 1ª expedição grátis no mesmo Auth uid | Contra A12 |

**Pode continuar no cliente** (sem valor econômico):

| Dado | Onde |
|---|---|
| Preferências: volume, controles, idioma, dicas vistas | `localStorage` (`core/settings.ts`, `hud.ts`) |
| Preset gráfico e cache de quadros | `core/settings.ts`, IndexedDB (`frameStore`) |
| Último mapa visto, aba do Hub, personagem em foco, "novo recruta visto" | `localStorage` (`lds.hub.foco` etc.). `ultimoMapa` sai do save e vira preferência local |
| Estado da luta em andamento (posições, vida, combo) | Memória do motor |
| Opcional: preferências entre aparelhos | `prefs/{uid}`, gravável pelo dono, sem nada que valha moeda |

---

## 3. Arquitetura recomendada com Firebase

### 3.1 Visão geral

```
browser (Vite/TS)                         Cloud Functions v2 (southamerica-east1)          Firestore
──────────────────                        ─────────────────────────────────────          ─────────
lê users/{uid} (onSnapshot)  ◄──────────────────────────────────────────────────────────  users/{uid}        (save; cliente: get)
servidor.acao({id, tipo, ...})  ──► acao        ─┐                                         sessoes/{sid}      (só Admin)
servidor.iniciar({mapa,...})    ──► iniciarExpedicao ├─ transação: lê save → regras puras ─► transacoes/{uid}/log/{id} (só Admin)
servidor.concluir({sid,resumo}) ──► concluirExpedicao┘   (jogo/src/regras) → grava        idem/{uid}_{pedido} (só Admin, TTL)
                                                                                           suspeitas/{id}     (só Admin)
                                  resimular (fila/Cloud Tasks, opcional) ─────────────────► sessoes/{sid}.verificada
```

### 3.2 Funções

Recomendo **três callables** (mais `sync`), não uma função por ação: o Hub tem cerca de 20 ações baratas e muito
parecidas, e um despachante tipado concentra autenticação, App Check, rate limit, idempotência e transação num lugar
só. A expedição fica separada porque tem regras e limites próprios.

| Função | Tipo | Entrada | Saída |
|---|---|---|---|
| `acao` | `onCall` | `{ pedidoId: uuid, rev: int, intent: Intent }` | `{ ok, erro?, save, efeitos? }` |
| `iniciarExpedicao` | `onCall` | `{ pedidoId, mapa, lider, parceiro, itens }` | `{ sid, token, seed, lua, config, expiraEm, save }` |
| `concluirExpedicao` | `onCall` | `{ pedidoId, sid, token, resumo, log? }` | `{ resumo: RewardSummary, recrutamento, save }` |
| `sync` (opcional) | `onCall` | `{}` | normaliza e migra o save; aplica a regeneração de energia para exibição |

Opções comuns (`OPT` do commit antigo, ajustado): `region: 'southamerica-east1'`, `enforceAppCheck: true` em produção
(desligado no emulador), `cors` restrito ao domínio do jogo, `memory: '256MiB'`, `timeoutSeconds: 10`,
`minInstances: 0` no começo (ver custo na seção 6).

### 3.3 Intents tipadas do Hub

Uma união discriminada em `jogo/src/regras/intents.ts`, validada com **zod** (ou valibot, menor) no servidor. Cada
intent chama a regra pura que já existe:

| `intent.tipo` | Payload | Regra pura que já existe |
|---|---|---|
| `mercado.comprar` | `{ item }` | `market.buy` |
| `pet.ativar` | `{ pet \| null }` | checa posse, `s.petAtivo` |
| `conquista.resgatar` / `conquista.resgatarTodas` | `{ id }` / `{}` | `claimConquista`, `claimTodas` |
| `ponto.gastar` / `ponto.resetar` | `{ char, attr }` / `{ char }` | `gastarPontoChar`, `resetarPontosChar` |
| `desafio.resgatar` | `{ char, desafio }` | `resgatarDesafio` |
| `arma.evoluir` / `arma.forjar` | `{ char }` | `evoluirArma`, `forjarArma` |
| `modelo.liberar` / `modelo.equipar` | `{ char, modelo }` | `liberarModelo`, `equiparModelo` |
| `planta.comprar` | `{ char, modelo }` | `comprarPlanta` |
| `especial.subir` | `{ char, move }` | `upEspecial` |
| `no.liberar` / `no.escolher` | `{ char, i, lado }` | `liberarNo`, `escolherNo` |
| `equipe.lider` / `equipe.parceiro` | `{ char }` / `{ char \| null }` | `definirLider`, `definirParceiro` |
| `skin.equipar` / `tom.definir` | `{ char, skin }` / `{ char, tom }` | `equiparSkin`, `definirTom` (posse via save) |
| `energia.recarregar` | `{}` | `game/energia.ts` (preço e limite diário no dia local do fuso gravado) |
| `personagem.criar` | `{ nome, aparencia }` | só aceita se `hero` ainda não existe (re-personalizar fica para o futuro) |
| `conta.apagar` | `{ confirma: true }` | apaga o save e mantém `contas/{uid}` com as flags de bônus já usados |

O servidor **nunca** aceita do cliente: preço, saldo, nível, XP, chance, resultado de rolagem, hora, "venci".

### 3.4 Firestore

| Caminho | Cliente | Admin SDK | Conteúdo |
|---|---|---|---|
| `users/{uid}` | `get` do dono (e `onSnapshot`); **sem escrita** | lê e grava em transação | SaveV4 + `rev` + `meta` (rate limit, fuso, flags) |
| `sessoes/{sid}` | nada (ou `get` do dono para depurar) | `iniciar`/`concluir` | uid, mapa, líder, parceiro, seed, `inicioServidor`, `expiraEm`, energia cobrada, itens retirados, status `aberta`/`concluida`/`expirada`, resumo, veredito |
| `transacoes/{uid}/log/{id}` | nada (ou `get` do dono, para um "extrato") | toda intent | `{ t, tipo, delta: Bag, antes, depois, pedidoId, sid? }` |
| `idem/{uid}_{pedidoId}` | nada | toda intent | resposta já dada; TTL de 24 h (política de TTL do Firestore no campo `expira`) |
| `suspeitas/{id}` | nada | `concluir`/`resimular` | motivo, sid, uid, números |
| `contas/{uid}` | nada | `conta.apagar`, criação | bônus já usados, data de criação do Auth |
| `prefs/{uid}` (opcional) | dono grava, forma validada | — | preferências |
| `ranking/{mapa}/top/{uid}` (futuro) | leitura pública | `concluir`/`resimular` | melhor tempo e pontuação |

Rules finais (resumo):

```
match /users/{uid}        { allow get: if isOwner(uid); allow list, write: if false; }
match /prefs/{uid}        { allow get, write: if isOwner(uid) && isValidPrefs(request.resource.data); }
match /ranking/{m}/top/{u} { allow read: if true; allow write: if false; }
match /{document=**}      { allow read, write: if false; }
```

A validação de forma do save em `isValidUserSave` e a checagem de energia por `request.time` deixam de ser necessárias
(o cliente não grava mais). Elas valem só durante a transição.

### 3.5 Proteções em toda chamada

| Proteção | Como |
|---|---|
| Autenticação | `req.auth.uid` obrigatório; conta anônima recusada (como hoje) |
| App Check | reCAPTCHA v3 já está ligado no cliente (`VITE_FIREBASE_APPCHECK_SITE_KEY`); no servidor, `enforceAppCheck: true`. Para `concluirExpedicao`, considerar `consumeAppCheckToken` (token de uso único) |
| Validação | zod na entrada; tamanhos máximos (resumo < 8 KB, log de entradas < 256 KB comprimido) |
| Rate limit | Por uid, no próprio `users/{uid}.meta.rl` dentro da transação (janela de 10 s, até 20 intents; 1 expedição aberta por vez). Por IP (`req.rawRequest.ip`) em memória da instância como segunda barreira contra abuso de criação de contas |
| Transação | `runTransaction`: lê o save, aplica a regra, grava save + log + idem juntos |
| Idempotência | `pedidoId` (uuid gerado no clique). Se `idem/{uid}_{pedidoId}` existe, devolve a mesma resposta sem reaplicar. Resolve duplo clique, reenvio do SDK e A7 |
| Concorrência | `rev` no pedido: se o save mudou (outra aba), a intent ainda é reaplicada sobre o estado atual (as regras checam saldo), e a resposta traz o save novo |
| Tempo | Só `Date.now()` do servidor. O cliente recebe `agoraServidor` em toda resposta e guarda o offset para exibir contagens |
| Erros | `HttpsError('failed-precondition', 'Faltam fichas')` com mensagem pronta para o toast |

### 3.6 Como o cliente aplica a resposta

| Tipo de ação | Estratégia | UI |
|---|---|---|
| Baratas e reversíveis (líder, parceiro, pet, skin equipada, modelo equipado) | **Otimista**: aplica a regra pura local, envia, e substitui pelo `save` da resposta. Em erro, reverte para o snapshot anterior e mostra toast | Instantâneo |
| Gastam moeda (comprar, forjar, evoluir, pontos, resgatar) | **Espera curta**: botão em "carregando", resposta típica de 150 a 400 ms (morna) ou 1 a 3 s (fria) | Spinner no botão; trava contra duplo clique (mesmo `pedidoId`) |
| Expedição | Espera: `iniciar` antes do carregamento do mapa (sobrepõe ao carregamento dos sprites); `concluir` antes da tela de resultado (a tela já anima por cerca de 1 s) | "Contando o espólio..." |

Implementação: `state.mutate()` deixa de gravar. Entra `servidor.acao(intent)` em `src/services/servidor.ts`, que chama
a callable e faz `replaceState(resp.save)` (já existe em `state.ts:272`). O `onSnapshot` de `users/{uid}` mantém
outras abas em dia.

### 3.7 Firebase Functions ou API própria

| Critério | Cloud Functions v2 (callable) | API própria (Node/Express em VM, Cloud Run ou Render) |
|---|---|---|
| Auth | `req.auth` já verificado; App Check nativo | Verificar o ID token com Admin SDK em middleware; App Check manual |
| Banco | Firestore com Admin SDK, transações | Igual (Admin SDK) ou Postgres; mais um serviço para operar |
| Custo inicial | Blaze; free tier cobre um jogo pequeno (seção 6) | VM ou Cloud Run sempre ligado: US$ 5 a 20/mês mesmo sem jogadores |
| Cold start | 1 a 3 s na primeira chamada (mitigável com `minInstances: 1`) | Nenhum se sempre ligado |
| Emulador local | Suite oficial (Auth, Firestore, Functions) | Roda local com `node`, mas Auth/Firestore ainda precisam de emulador |
| Código compartilhado | esbuild empacota `jogo/src/regras` (já provado no commit `2ad320d`) | Igual |
| WebSocket ou tempo real | Não (não precisamos: combate é local) | Possível (só faria sentido para multiplayer) |
| Operação | Zero servidor para cuidar | Deploy, TLS, logs, escala, patches |

**Recomendação: Cloud Functions v2 callables.** O projeto já usa Firebase Auth e Firestore, o código antigo já
funcionou assim, e não há necessidade de conexão contínua. API própria só compensa se um dia houver multiplayer em
tempo real ou se o custo das Functions passar de algumas dezenas de dólares por mês. Como a lógica fica num pacote
puro, migrar depois é trocar o adaptador.

### 3.8 Lógica compartilhada: estrutura de pastas

Hoje `src/game/*` e `src/data/*` são quase puros: os únicos imports externos são `core/rng`, tipos de
`expedition/types`, e `state.ts` importa `services/api` e `core/events`. Basta separar o que tem efeito.

```
LuadeSangue/
├─ jogo/
│  ├─ src/
│  │  ├─ data/                  (puro: balance.ts, elenco/**, maps, zombies, market...)   ← compartilhado
│  │  ├─ game/                  (puro: economy, elenco, rewards, market, conquistas, energia, encounters...) ← compartilhado
│  │  │  └─ state.ts            → divide em  game/save.ts (puro: tipos, novoSave, normalizarSave, migrate, paraSave)
│  │  │                                      e  services/estado.ts (G, mutate, replaceState, eventos, api)
│  │  ├─ regras/                (NOVO, puro, compartilhado)
│  │  │  ├─ intents.ts          união Intent + schemas zod
│  │  │  ├─ aplicar.ts          aplicarIntent(sv, intent, ctx{agora, rng, direitos}) → {ok, erro, delta}
│  │  │  ├─ expedicao.ts        prepararExpedicao(...), concluirExpedicao(sv, sessao, resumo, ctx)
│  │  │  ├─ plausibilidade.ts   tetos por mapa/área/nível (seção 4)
│  │  │  └─ recrutamento.ts     chance + rolagem + pity (usa recrutaChanceChefe)
│  │  ├─ services/
│  │  │  ├─ servidor.ts         (NOVO) interface Servidor + adaptador callable
│  │  │  └─ servidorLocal.ts    (NOVO) mesmo contrato, em memória + localStorage, usando regras/*
│  │  └─ expedition/            (cliente; o núcleo de simulação só vira compartilhado na fase 5)
│  └─ tests/regras/*.test.ts    (NOVO) uma suíte por intent, roda em Node puro
└─ functions/
   ├─ package.json              firebase-admin, firebase-functions, zod, esbuild
   ├─ src/index.ts              exports: acao, iniciarExpedicao, concluirExpedicao, sync, expirarSessoes, resimular
   ├─ src/base.ts               uid, App Check, rate limit, idempotência, transação, log
   └─ test/*.test.ts            contra o emulador
```

Importação: o esbuild das Functions resolve `../../jogo/src/regras/...` como no commit antigo (`--bundle
--platform=node`). Uma checagem no CI (script `tools/checarPureza.mjs` ou regra do ESLint `no-restricted-imports`)
garante que `data/`, `game/` e `regras/` nunca importem `ui/`, `art/`, `services/`, `core/dom`, `core/settings`, nem
usem `window`, `document` ou `localStorage`. Se um dia houver mais consumidores, promover para workspace npm
(`packages/regras`); não é necessário agora.

Detalhe: `Math.random` dentro das regras é proibido. Todas recebem `rng` (já é o padrão de `rollRecruit`,
`applyExpedition`, `rolarPresenca`); o servidor passa `makeRng(seed)` ou `crypto.randomInt`.

---

## 4. Expedição: o ponto difícil

O combate é tempo real no browser e vai continuar assim. Não dá para o servidor "ver" a luta. A defesa é em camadas.

### (a) `iniciarExpedicao`

Transação:

1. Checa: sem outra sessão `aberta` (ou expira a anterior), mapa liberado, líder e parceiro possuídos (pelo save),
   itens na mochila.
2. Regenera a energia até `agora` e cobra `ENERGIA_CUSTO[mapa]` (1ª expedição grátis só se `contas/{uid}` não usou).
3. Retira os itens (`takeItems`) e guarda em `sessoes/{sid}.itens`.
4. Gera `seed = crypto.randomInt(2**31)`, decide `lua` pela hora do servidor no fuso gravado, calcula o `config` do
   time (`buildExpedition`) com os atributos do save, e grava a sessão: `{ uid, mapa, lider, parceiro, seed, lua,
   inicioServidor, expiraEm: inicio + 45 min, status: 'aberta', energiaCobrada, itens }`.
5. Devolve `sid`, `token` (HMAC-SHA256 de `sid|uid|seed|expiraEm` com segredo do Secret Manager; impede reaproveitar
   sessão de outra conta mesmo se o sid vazar), `seed`, `lua`, `config`.

O cliente semeia o motor com essa seed (`seedRandom`, como o `?seed` de `replay.ts` já faz) e grava as entradas com o
`Recorder`, que já existe.

### (b) `concluirExpedicao`

Entrada: `{ sid, token, resumo, log? }`, com

```ts
interface ResumoExpedicao {
  areaAlcancada: number; arenasLimpas: number; sucesso: boolean; recuou: boolean;
  abatesPorTipo: Partial<Record<ZombieId, number>>; abatesPorForma?: Record<string, number>;
  chefeVencido: boolean; miniBoss: boolean; baus: number; vasculhados: number;
  duracaoMs: number;            // relógio do motor (quadros × 1000/60)
  quadros: number;              // contagem de quadros de simulação
  vidaFinal: number; danoRecebido: number; danoCausadoMax: number; comboMax: number;
  kitsUsados: number; itensSobra: Partial<Record<ItemMk, number>>;
  recrutamento?: RecrutaDesempenho;   // fatores da luta com o chefe (o que o HUD mostra)
  hashFim?: string;             // worldHash no fim
}
```

O servidor, em transação:

1. Confere token, dono, `status === 'aberta'`, não expirada. Marca `concluida` **na mesma transação** (uma sessão
   por token: o segundo envio cai na idempotência ou em `failed-precondition`).
2. Roda as checagens de plausibilidade (tabela abaixo). Falha grave → recompensa zero, energia não devolvida, registro
   em `suspeitas`. Falha leve → recompensa limitada ao teto, registro em `suspeitas`.
3. **Recalcula** tudo com as regras compartilhadas: loot (`lootMapa` × arenas limpas, com o sorteio 0,6 a 1,4 feito
   pelo rng do servidor derivado da seed, `PERDA_AO_CAIR`, `LUA_LOOT_MUL`), XP (`xpAbate` por abate),
   projeto da 1ª vitória, armas e projetos de baú (rng do servidor), conquistas e lembranças, devolução de energia
   (`ENERGIA_DEVOLVE_FALHA`), itens que sobram (no máximo os retirados). O `ExpeditionResult.loot` do cliente é
   ignorado; o contador durante a luta vira só estimativa.
4. Rola o recrutamento: `recrutaChanceChefe(resumo.recrutamento)` com cada fator **limitado** ao que o resumo
   sustenta (ex.: fator de "sem cair" só se `vidaFinal > 0`; fator de tempo usa `duracaoMs` validado), pity lido do
   save, rolagem com `crypto.randomInt`. Só se `chefeVencido`.
5. Grava save, log de transação e veredito na sessão. Devolve `RewardSummary` e o save.

Uma sessão `aberta` que expira é fechada por um job agendado (`onSchedule` a cada hora) como derrota sem loot.

**Checagens de plausibilidade**

| Checagem | Regra | Dado |
|---|---|---|
| Duração no relógio do servidor | `agoraServidor − inicioServidor ≥ duracaoMs / velocidadeMax − folga`, e `≤ expiraEm` | Impede concluir instantaneamente e usar 8× (velocidade máxima em produção = 1×; `?debug` some no build) |
| Quadros × tempo | `quadros ≈ duracaoMs × 60 / 1000` (± 2%) | Passo fixo de 1/60 s (`FIXED_DT`) |
| Tempo mínimo por área | `duracaoMs ≥ Σ tMin[área]` até `areaAlcancada` (tabela medida com o bot nas rotas: andar + limpar arenas) | Dado novo em `data/maps/*`, gerado por `tools/balance.ts` |
| Abates possíveis | Para cada tipo, `abates ≤ máximo de spawns daquele tipo nas arenas 1..N` dado o mapa e a `seed` (a `presenca` e o diretor são determinísticos pela seed) | `rolarPresenca(map, makeRng(seed))`, `planEncounters` |
| Abates mínimos | Arena limpa exige os abates da onda; `arenasLimpas ≤ Σ arenas das áreas alcançadas` | `MapDef` |
| Chefe | `chefeVencido ⇒ sucesso ∧ areaAlcancada === totalAreas ∧ abatesPorTipo[chefe] === 1` | |
| Teto de dano | `danoCausadoMax ≤ tetoDano(nível, atributos, arma tier/★, especiais) × 1,1` | `fichaChar`, kits |
| Vida | `vidaFinal ≤ vidaMax(config)`; `danoRecebido ≥ 0`; `kitsUsados ≤ itens retirados` | |
| Combo | `comboMax ≤ abates × K` (K medido) | |
| Baús e vasculhar | `≤ pontos de baú/vasculhar do mapa até a área` | `MapDef` |
| Ritmo diário | Expedições concluídas por dia ≤ o que a energia permite (já é garantido pela cobrança) | |
| Hash | Se `log` veio, guarda para (c) | |

**O que (a) + (b) impedem e o que não impedem**

| Impede | Não impede |
|---|---|
| Editar saldo, nível, posse (A1, A2) | Um jogador que joga de verdade com ajuda (bot de entradas, macro, roteiro) dentro dos tetos |
| Inventar loot, XP, vitória de mapa (A5): o servidor recalcula | Mentir "um pouco" dentro do plausível: dizer que matou todos os spawns possíveis quando fugiu de alguns, ou que venceu o chefe que não venceu se os números baterem |
| Rolar o recrutamento até dar certo (A6) | Inflar os fatores de desempenho do recrutamento até o teto do plausível |
| Lua de Sangue pelo relógio (A4) | Jogar sempre no melhor horário real (isso é legítimo) |
| Expedição sem pagar energia; reaproveitar sessão; concluir duas vezes (A7) | |
| Farm acelerado (A11): duração mínima no relógio do servidor | |

Como as recompensas são limitadas pela energia e recalculadas no servidor, o ganho máximo de quem mente "no plausível"
é a recompensa de uma vitória perfeita por partida paga. Esse é o teto do dano econômico.

### (c) Re-simulação do log de entradas (opcional, assíncrona)

Ideia: o cliente envia o `Roteiro` (`{seed, frames, evs[]}`, cerca de 2 a 20 KB comprimido por partida); uma função
roda o motor em Node com a mesma seed e entradas e compara o resultado (`worldHash`, abates, chefe) com o resumo. Se
bater, a partida é **provada**. Usos: sempre na luta com chefe quando houver ranking, por amostragem (ex.: 5%), e
sempre que (b) marcar suspeita. Divergência → `suspeitas`, revisão, e a recompensa daquela sessão pode ser revertida
(já está no log de transações).

**Viabilidade com o replay atual: hoje não roda headless.** O determinismo existe e é testado
(`tests/replay.test.ts` com um mundo de mentira; `trabalho/scripts/determinismo.mjs` no Chrome via Puppeteer), mas o
motor real está acoplado ao browser:

| Bloqueio | Onde | O que fazer |
|---|---|---|
| O laço e o mundo nascem junto com o canvas e o DOM | `expedition/engine.ts` (`cv.getContext('2d')`, `document.createElement` em `w.fx`, banner, HUD) | Separar `criarMundo(cfg, seed)` + `passo(w, entradas, dt)` puros; o render e os efeitos de DOM viram observadores |
| **RNG único compartilhado com o visual** | `seedRandom` troca `Math.random` global; o próprio `w.fx` consome `Math.random()` (`kind === 'burst' && Math.random() < 0.5`), e o gore e as partículas dependem de `settings.q.*` (`combat.ts:39`, `fighter.ts:96`). Por isso o `Roteiro` precisa do mesmo **preset** gráfico | Dois fluxos: `w.rnd` (simulação, semeado) e `Math.random` (só visual). Sem isso, o resultado depende do preset e de quantos efeitos foram desenhados |
| Tempo das animações vem da arte | `world.ts` usa `ArtExp`/`Factory` (`F.ANIMS[...].dur`) e o kit lê frames | Extrair as tabelas de duração para dados (`data/anims.ts` gerado no `npm run art`) |
| Encontros usam diálogo de UI e relógio de parede | `expedition/encounters.ts` (`openDialog`, `showChoice`, `document.hidden`) | Decisões viram eventos no roteiro; timers em tempo virtual (com `?seed` hoje os encontros já são desligados) |
| Entrada | `manual.ts` liga `window`/`document`, mas `makeInput` já é puro (o teste usa) | Só usar `makeInput` no núcleo |
| Global por processo | `Math.random` é do processo inteiro | Uma simulação por worker (`worker_threads`), ou resolver com o item do RNG |
| Custo | 3 a 5 min de luta = 10 a 18 mil quadros; estimativa de 1 a 4 s de CPU em Node sem render | 2nd gen com 1 vCPU: centavos por mil simulações. Aceitável por amostragem ou só no chefe |

Esforço estimado: refatoração média-grande do motor (1 a 2 semanas de agente opus), com o `determinismo.mjs` e um
novo teste "mesmo roteiro → mesmo hash no Chrome e no Node" como critério. **Recomendação:** fazer (a) e (b) primeiro;
(c) só quando houver ranking ou evento competitivo. Separar o RNG de
simulação do visual vale a pena antes disso, porque também melhora o `determinismo.mjs` (deixa de depender do preset).

O que (c) acrescenta: prova que as entradas geram aquele resultado, o que derruba os resumos inventados que passam no
plausível. O que (c) não impede: entradas geradas por um bot (o bot produz um roteiro válido). Ver seção 8.

---

## 5. Conteúdo pago: só ponto de extensão (fora desta fase)

Decisão do usuário: **sem provedor de pagamento por enquanto, tudo de graça.** Nada de loja, checkout, webhook ou
coleção de compras nesta fase. Personagens, skins e pets são liberados pelo jogo (chefe, desafios) e a posse mora no
save, que passa a ser escrito só pelo servidor, então já fica protegida.

O que fica preparado, sem custo:

| Ponto de extensão | Hoje | Quando houver loja |
|---|---|---|
| `possui()` / `definirDireitos()` em `game/elenco.ts` | Direitos sempre vazios | Lê `entitlements/{uid}` (cliente só lê) |
| `UnlockDef` com fonte `loja` (DESIGN-ELENCO, decisão 5) | Não usada | Liberação via entitlement |
| Regra de ouro | — | **O cliente nunca grava compra nem posse**: só uma função do servidor, chamada pelo provedor e com assinatura verificada, grava `entitlements/{uid}`, com idempotência pelo id do pagamento |

O provedor e o fluxo de webhook serão desenhados quando o usuário decidir abrir a loja.

---

## 6. Plano de implementação em fases

**Pré-requisito:** os agentes atuais terminam e congelam o contrato: SaveV4 final (com `energia`), `game/energia.ts`,
Hub do elenco (`elencoStore` e `tabs.ts`), kits e campanha. Antes disso, só a fase 0 pode andar sem conflito.

| Fase | Entrega | Arquivos (dono) | Testes de aceite |
|---|---|---|---|
| **0. Preparar** (pode já) | Checagem de pureza; `game/state.ts` dividido em `game/save.ts` (puro) + `services/estado.ts`; nenhum `Math.random` em `game/`/`data/`; remover `window.__lds` e `?debug`/`__HX_*` do build de produção (só com `import.meta.env.DEV`) | `tools/checarPureza.mjs`, `src/game/save.ts`, `src/main.ts` (sonnet) | `npm test` verde; build de produção sem `__lds` (grep no `dist/`) |
| **1. Regras e servidor local** | `regras/intents.ts`, `regras/aplicar.ts`, `regras/expedicao.ts`, `regras/plausibilidade.ts`, `regras/recrutamento.ts`; interface `Servidor`; `servidorLocal.ts` (em memória + localStorage, mesmo contrato); o Hub chama `servidor.acao` em vez de `mutate` | `src/regras/**` (opus), `src/services/servidor*.ts` (opus), `ui/hub/*.ts`, `ui/screens/expedition.ts` (sonnet) | `tests/regras/<intent>.test.ts` para cada intent: sucesso, saldo insuficiente, posse ausente, payload inválido, idempotência (mesmo `pedidoId` 2× = 1 efeito); `concluirExpedicao` com resumo forjado (loot inventado ignorado, abates acima do teto, duração curta, sessão reusada); `dev:local` jogável do começo ao recrutamento |
| **2. Functions + emulador + rules fechadas** | `functions/` com `acao`, `iniciarExpedicao`, `concluirExpedicao`, `sync`; rules finais; `firebase.json` com emulador de Functions (porta 5001); script `npm run dev:emu` | `functions/**` (opus), `firestore.rules`, `firebase.json` (sonnet) | **Testes das rules** com `@firebase/rules-unit-testing`: dono lê `users/{uid}`, outro não; **escrita direta do cliente negada** em `users`, `sessoes`, `transacoes`, `idem`. **Prova** `tools/provaServidor.mjs` (herdeira de `provaEmulador.mjs`): cria conta no emulador, tenta `setDoc` com fichas 1e9 (espera `permission-denied`), compra pela callable, repete o `pedidoId` (1 efeito), conclui expedição forjada (recompensa recalculada) |
| **3. Cliente remoto** | `servidor.ts` com callables, `onSnapshot` do save, otimista nas ações baratas, espera curta nas de moeda, seed do servidor no motor, envio do resumo | `src/services/servidor.ts`, `firebaseRemoto.ts` (sem `setDoc`), `ui/screens/expedition.ts` (sonnet) | **E2E com login no emulador** (Puppeteer, como `trabalho/scripts/lib/common.mjs`): registra e-mail, cria personagem, compra kit, joga uma expedição curta com roteiro gravado, confere saldo e XP vindos do servidor; testa duplo clique na forja (1 cobrança) e rede caindo no meio |
| **4. Migração e produção** | `sync` migra saves antigos (ver decisão 4); App Check obrigatório; alertas de orçamento; job de sessões expiradas; painel simples de `suspeitas` | `functions/src/migrar.ts` (sonnet), console Firebase (usuário) | Migração testada com saves reais exportados (sem dados pessoais); deploy em projeto de staging antes do principal |
| **5. Re-simulação (opcional)** | Núcleo de simulação sem DOM, RNG separado do visual, durações de animação como dados, `resimular` em fila | `src/expedition/**` (opus), `functions/src/resimular.ts` | Mesmo roteiro → mesmo `worldHash` no Chrome e no Node em 3 mapas; `determinismo.mjs` independente do preset |

### Modo offline `npm run dev:local`

Precisa continuar funcionando sem internet e sem Firebase. Duas opções, ambas suportadas:

| Modo | Como | Uso |
|---|---|---|
| `dev:local` (padrão de desenvolvimento) | `.env.offline` instala `servidorLocal`: mesma interface `Servidor`, mesmas `regras/*`, estado em memória persistido no localStorage, relógio local, seed com `crypto.getRandomValues`. Só o transporte muda | Arte, motor, balanceamento, testes rápidos. Não é seguro (nem precisa: é local) |
| `dev:emu` (novo) | `firebase emulators:start --only auth,firestore,functions` + Vite com `VITE_FIREBASE_EMULATORS=1` | Testar o caminho real: rules, callables, idempotência, E2E. Requer Java instalado para o emulador do Firestore; não requer Blaze |

Como as duas usam `regras/*`, um bug de regra aparece igual nas duas, e os testes de `tests/regras` cobrem ambas.

### Custo e plano Blaze

- **Deploy de Cloud Functions exige o plano Blaze** (pago conforme o uso, com cartão cadastrado). O emulador local não
  exige. O Blaze mantém as cotas gratuitas do Spark.
- Cotas gratuitas mensais aproximadas (conferir na página de preços do Firebase antes de decidir): Functions 2ª
  geração cerca de 2 milhões de invocações e uma cota de vCPU-s e GiB-s; Firestore 50 mil leituras, 20 mil escritas e
  20 mil exclusões **por dia**.
- Estimativa para **1.000 jogadores ativos por dia**, 3 sessões, cerca de 10 chamadas por sessão: cerca de 900 mil
  invocações/mês (dentro da cota). Cada chamada lê 1 a 2 documentos e grava 3 (save, log, idem): cerca de 90 mil
  escritas/dia, acima da cota diária, algo como US$ 3 a 6/mês de Firestore. Total esperado: **poucos dólares por mês**.
- Custos que aparecem mesmo sem jogadores: Artifact Registry e Cloud Build do deploy (centavos), e `minInstances: 1`
  se ligado para cortar o cold start (alguns dólares por mês por função). Começar com 0.
- Configurar **alerta de orçamento** no Google Cloud (ex.: US$ 10) antes do primeiro deploy.
- Para reduzir escritas: o log de transações pode ir no mesmo documento do save como lista curta e ser exportado em
  lote, ou guardar só as intents de moeda.

---

## 7. Decisões que o usuário precisa tomar

> **Decidido pelo usuário (2026-11-26):** (1) Firebase Cloud Functions. (2) Re-simulação: não agora; só separar o RNG da simulação do visual. (3) Não existem saves antigos: save fora do formato = jogo novo (sem migração). (4) Servidor decide o loot; o HUD mostra estimativa. Pagamento: nenhum provedor por enquanto, tudo grátis.

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| 1 | Onde roda o servidor | **Firebase Cloud Functions** (Blaze) ou API própria (Node/Express) | Functions |
| 2 | Re-simulação das partidas | Não fazer / só no chefe e no ranking / amostragem | Não fazer agora; preparar o RNG separado; ligar quando houver ranking ou evento |
| 3 | Saves que já existem (gravados pelo cliente, podem estar inflados) | Anistia (aceita como está) / saneamento (limita saldo e níveis ao plausível por expedições jogadas) / zerar | Saneamento leve com aviso, se houver jogadores externos; anistia se só há testadores |
| 4 | Loot durante a luta | O contador do HUD é estimativa e o servidor decide o final / o servidor aceita o loot do cliente limitado a um teto | Servidor decide (mais simples de garantir) |

---

## 8. Riscos e o que não dá para garantir num jogo de browser

| Risco | Por quê | Mitigação possível |
|---|---|---|
| **Bots que jogam de verdade** | O código do motor está no browser; um bot lê o estado ou a tela e aperta teclas. O próprio jogo traz `__HX_BOT`. A re-simulação prova as entradas, não que um humano as digitou | Energia limita o ganho por dia; sem troca entre contas, o farm não tem para onde ir; ranking só com re-simulação e revisão manual dos tops; tirar os ganchos de bot do build de produção (eleva o esforço, não impede) |
| **Mentira dentro do plausível** | Sem (c), um resumo "perfeito mas possível" passa | Tetos apertados; (c) por amostragem; o teto do dano é uma vitória perfeita por partida paga |
| **Macros e auto-clicker** | Indistinguíveis de bom jogador | Aceitar |
| **Ler o código e os números** | Tudo que vai para o cliente é público: tabelas de balance, chance de recrutamento, spawns | Aceitar; não depender de segredo no cliente. A seed do servidor permite ao cliente prever spawns daquela partida, o que é inofensivo |
| **Multi-conta** | Conta grátis por e-mail; Google ajuda pouco | Sem troca, presente nem indicação com prêmio, o ganho é nulo. Se houver ranking ou evento: verificação de e-mail obrigatória, limite por IP e App Check |
| **App Check burlado** | reCAPTCHA v3 é atestação, não prova; dá para extrair token de um browser real | É uma camada de custo, não de garantia. Rate limit por uid continua valendo |
| **Disponibilidade** | Com o servidor como autoridade, sem rede não se joga logado. Cold start de 1 a 3 s | Mensagem clara, nova tentativa automática com o mesmo `pedidoId`; `minInstances` se incomodar; `dev:local` continua offline |
| **Divergência cliente × servidor** | Se as regras do cliente (otimista) e do servidor divergirem, a tela pisca | Mesmo pacote `regras/*` nos dois lados; versão das regras no pedido; o servidor recusa cliente velho (`failed-precondition: atualize`) |
| **Fuso para a Lua de Sangue** | O fuso informado pelo cliente pode ser trocado | Gravar no primeiro login e limitar troca a 1 por semana; o ganho máximo é jogar a Lua num horário diferente |
| **Custo descontrolado por abuso** | Chamadas em massa custam | App Check, rate limit, alerta e limite de orçamento, `maxInstances` por função |

O objetivo realista: **ninguém consegue se dar fichas, personagens, níveis, personagens ou energia editando o browser**, e quem
trapaceia no combate fica limitado a jogar "perfeito" dentro do que a energia permite. Garantia total contra bots num
jogo de browser não existe.
