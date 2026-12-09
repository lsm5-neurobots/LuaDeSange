# DESIGN — Elenco, golpes e armas (Lua de Sangue)

Status: especificação (2026-11-26). Nenhum código mudou ainda. Este documento é a fonte para os agentes de dados, motor, arte, UI, IA e testes.
Meta do usuário: o jogador volta para **testar golpes novos e personagens novos**, cada um com **golpes e animações próprias**, como no Marvel Cosmic Invasion (MCI). Usamos o MCI como referência de game feel e de taxonomia, sem copiar personagem, nome ou arte.

> **Decisões do usuário (2026-11-26, prevalecem sobre o resto do texto):** (1) não existe herói principal: o Herói é só o personagem **inicial**, com o mesmo status de qualquer outro (kit, skins, níveis); qualquer um pode ser líder ou parceiro; o save usa `CharId` uniforme. (2) Os ofícios ficam: cada ofício é um personagem de nome fixo e kit único, e **cada um tem 3–4 skins** selecionáveis na aba Visual do personagem em foco. (3) Recrutamento **só derrotando o chefe**: o recruta aparece no mapa (no meio ou perto do chefe, com diálogo) com a missão "mate o chefe"; se o chefe morrer, rola uma **chance** calculada pelo desempenho na luta (ao vivo no HUD e detalhada no resultado), com **pity**. Encontros por sorteio de recrutas acabam (pets continuam). Detalhes em 4.1 e na seção 7. (4) **Personalização só na criação do personagem inicial** (onboarding, `heroEditor`), com aviso de que depois não dá para mudar de graça. Re-personalizar e skins serão **pagos** (loja futura, sem pagamento implementado ainda): por enquanto cada personagem tem só o visual inicial; skins completas (mudam o personagem por inteiro) ficam para a loja. Skins não são prêmio de maestria/desafio. (5) **Jogo como serviço:** recrutas e pets novos serão lançados ao longo do tempo, alguns pagos. A arquitetura precisa aceitar personagem/pet novo só adicionando arquivos (dados em `src/data/elenco/<char>.ts` + rig/kit em `art-src/kits/<char>.js`, registrados num índice), sem mexer no motor/UI; `UnlockDef` aceita fontes `chefe | loja | evento` (loja/evento sem pagamento implementado ainda); bundles de arte por personagem carregados sob demanda. (7) **Por enquanto tudo de graça** (usuário, 2026-11-26): sem provedor de pagamento; re-personalizar é grátis na aba Visual; nada é vendido por dinheiro real. A loja paga abaixo fica só como plano futuro. (6) **Loja com dinheiro real (futuro):** skins e recrutas exclusivos pagos (R$). Compras pagas NÃO podem morar no save gravado pelo cliente (hoje o cliente escreve `users/{uid}` sozinho): direitos pagos ficam numa coleção separada `entitlements/{uid}` só leitura para o cliente, escrita por servidor (webhook do provedor de pagamento → Cloud Function/servidor), e o jogo libera conteúdo pago lendo dela. Fichas/Fragmento continuam grátis e no save.

Unidades: alcance e velocidade em **unidades lógicas do mundo** (384×216; a tela 960×540 = ×2,5), as mesmas de `hitsx.reach`. Tempos em ms: `ant/ativo/rec` = antecipação / quadros ativos / recuperação. Dano `m` = multiplicador do dano base do lutador (um golpe básico ≈ 1,0).

---

## 1. Levantamento do que existe hoje (e o que impede cada personagem de ser único)

| Peça | Arquivo | Como está |
|---|---|---|
| Recrutas | `src/data/recruits.ts` | 8 ofícios (vigia, serralheiro, pedreira, lenhador, catadora, agricultor, capoeirista, enfermeira). Só vigia e capoeirista têm papel de combate; os outros 6 dão **bônus de economia** (−15% Oficina, +fichas...). Nome sorteado de uma lista e skin sorteada: o personagem não tem identidade. |
| Notas | `src/data/grades.ts` | E..S multiplicam vida e dano (0,85–1,4). Todo recrutado chega com E e **a nota nunca muda** (a fusão saiu com o abrigo). |
| Pets | `recruits.ts` PETS | 6 pets com bônus passivo. Ficam como estão (fora deste escopo). |
| Especiais | `src/data/golpes.ts` + `src/expedition/golpes.ts` | 8 golpes **globais** (Meia-Lua, Grito de Frevo, Benzedura, Mão de Trovão, Tiro Laser, Corte Lunar, Baque Virado, Esfera Espiral). Qualquer membro equipa qualquer um. O motor tem um `switch` por id com efeito procedural; o corpo usa uma pose genérica. 3 slots (U/I/O) liberados por nível; 30 de Focus. |
| Moveset básico | `golpes.ts` MOVES + `src/expedition/fighter.ts` (`driveManual`, `startStrike`) | Igual para todos: combo de 4 (`atkH/atkK/atkS` + fin), carga (`chargeRel`), lançador, aéreo, mergulho, investida, agarrão, esquiva. Escolhido por **listas fixas de nome de anim** (`BASIC_ANIMS`, `FIN_ANIMS`...). |
| Arte do kit | `art-src/shared/moveset.js` `kit()` | **Um único kit de poses** aplicado a todos os rigs humanos (HEROI, RECRUTA_BASE, AGRI, ENFE, CAPO, VIGIA). Muda só o nome do golpe, o `slow` e se a ferramenta é de duas mãos. Pulo, aéreo, lançador, agarrão, arremesso, giro e mergulho são o mesmo desenho em todo mundo. |
| Assinaturas | `moveset.js` `sigs()`/`SIG` | 2–3 por rig, mas montadas a partir de **12 moldes compartilhados** (`groundSlam` aparece em serralheiro, pedreira e lenhador; `lowSweep` em herói, vigia e catadora; `pullHook` em pedreira e catadora). Só o capoeirista tem golpes desenhados à mão (`au`, `martelo`). |
| Uso das assinaturas | `src/expedition/moveset.ts` `chooseClose` | Só a **IA** usa (`kind:'sig'`). O líder no manual **não tem tecla** para o golpe assinatura: o Unique do MCI não existe para o jogador. |
| Efeitos do golpe | `moveset.ts` `HitX`/`meleeHitX`, `ci.ts` `manualFx` | `HitX` já é quase data-driven (launch, fling, stun, pull, wave, around, both, spike...). Mas o efeito do golpe do líder vem de um `switch` em `f.mfx` (`basic/fin/charge/sprint/launch/dive/air/throw`), igual para todos. |
| Armas | `src/data/weapons.ts`, `src/game/weapons.ts`, `balance.ts` | 3 famílias (bastão melee, pistola projétil, laser feixe) × 4 raridades × força ★1–10. Para recrutas a família **não bate com a arte** (a enfermeira desenha a maleta, mas pode estar de laser). É a única coisa que diferencia o jogo de um personagem para outro, e é só número + tipo de IA. |
| Obtenção | `src/game/encounters.ts` | Encontro aleatório no mapa (qualquer ofício, em qualquer mapa) → missão → chance pelo desempenho. Dá para ter 3 catadoras iguais. Não há "onde achar o personagem X". |
| Hub | `src/ui/hub/golpes.ts`, `golpePreview.ts` | A aba Golpes já tem prévia animada (palco + Errante reagindo) para `MoveId`/`GolpeId`. É a base que vamos reaproveitar. |
| Cache | `art-src/shared/vigia.js` (`pcache` > 900 descarta), `src/expedition/warm.ts`, `src/art/frameStore.ts` | O Vigia é um rig à parte com cache de **900 poses, e já usa 869**: restrição dura, não cabe animação nova nele. Os outros rigs usam `PIX.cache()` + IndexedDB (teto 200 MB) e o aquecedor gera em segundo plano. `fighterJobs` já filtra por família de arma. |

**O que impede hoje cada personagem de ser único:**
1. Um kit de poses só para todos: as animações do moveset são as mesmas, mudam só nome e velocidade.
2. Assinaturas feitas de moldes repetidos, e o jogador não tem tecla para elas.
3. Especiais globais e intercambiáveis: nenhum personagem tem um Special só dele.
4. O motor escolhe golpe por listas fixas de nomes de anim e aplica o efeito por um `switch` global (`manualFx`). Não existe "o kit do personagem X".
5. A arma é o diferencial principal, e é numérica. Recruta = ofício genérico com bônus de economia, nome aleatório e nota fixa.
6. Recrutas vêm de sorteio: não há caça, nem meta de desbloqueio, nem razão para jogar com um personagem específico.
7. O Vigia não comporta animação nova (869/900).

---

## 2. Elenco (10 jogáveis)

### 2.1 Regras gerais do kit (todos seguem)

| Categoria MCI | Comando (teclado / gamepad) | Regra |
|---|---|---|
| Basic | J, J, J… / X | 3–5 golpes com **ritmo próprio**. A janela de emenda é por golpe (`chain`), não 0,5 s fixo. O último golpe tem efeito forte. |
| Charge | segurar J ≥ 0,35 s e soltar (nível 2 a partir de 0,9 s, se o kit tiver) | Golpe forte, manda longe ou faz algo próprio. |
| Sprinting | ←← / →→ e J correndo | Investida própria. |
| **Unique** | **J+L juntos** (janela de 100 ms, igual ao J+K) / X+B | Golpe assinatura, com recarga própria (`cd`), **sem Focus**. Escolhemos J+L porque ↑+J brigaria com andar em profundidade (W/↑ move no eixo y). |
| Air | K, depois J no ar (cadeia de até 3) · ↓+J no ar = mergulho | Cadeia aérea própria. |
| Launch | J+K | Lança ~1,5 corpo e abre o juggle. |
| Agarrão | andar contra um zumbi tonto (ou J com direção nele) → J golpeia, →J / ←J / ↑J / ↓J arremessa | Cada personagem tem golpe no agarrado e ao menos 2 arremessos. |
| Esquiva | L | Própria de cada um (rolamento, aú, teleporte, bloqueio...). |
| Specials | U / I (30 Focus) · O (60 Focus, "Supremo") / Y, RB, LB | **3 exclusivos por personagem**. U no nv 1, I no nv 4, O no nv 8. Invencível durante o ativo. |
| Assist | **H** (toque) / RT | O parceiro IA entra com o golpe de assistência dele (recarga 10 s). |
| Troca | **segurar H 0,4 s** / segurar RT | Líder e parceiro trocam de controle (recarga 6 s). Quem entra faz o golpe de entrada (o Assist). |
| Passiva | — | 1 por personagem. |

Atributos base em estrelas (1–5): Vida, Força, Velocidade, Alcance, Focus (ganho por acerto). Em `data/elenco` ficam como multiplicadores: ★3 = 1,0; cada ★ vale ±12% (vida, força), ±8% (velocidade), ±15% (ganho de Focus). O alcance é informativo, porque já está nos `reach`.

### 2.2 Visão do elenco

| # | Personagem | Rig (arte) | Arquétipo | Vida/For/Vel/Alc/Foc | Onde aparece |
|---|---|---|---|---|---|
| 1 | **Herói** (inicial; nome escolhido pelo jogador) | `heroi.js` | Equilibrado / híbrido (3 armas) | 3/3/3/3/3 | início (personagem inicial) |
| 2 | **Kauã Gingado**, capoeirista | `capo.js` | Aéreo / acrobata | 2/3/5/3/4 | Marco Zero, chefe (ordem 1; aparece no meio) |
| 3 | **Graça**, enfermeira | `enfe.js` | Suporte (cura e dá Focus ao parceiro) | 3/2/3/3/5 | Marco Zero, chefe (ordem 2; perto do chefe) |
| 4 | **Seu Damião**, vigia | `vigia.js` | Defensor / contra-ataque | 4/3/2/3/3 | Olinda, chefe (ordem 1; no meio) |
| 5 | **Dandara Fogueteira** (nova) | `recruta_base.js` + cfg nova | Projétil / zoner (fogos de São João) | 2/3/4/5/4 | Olinda, chefe (ordem 2; perto do chefe) |
| 6 | **Dona Socorro**, pedreira | `pedreira.js` | Área / controle de chão | 4/4/2/4/3 | Pelourinho, chefe |
| 7 | **Cida Gancho**, catadora | `cata.js` | Agarradora / arremessos | 3/3/4/4/3 | Ver-o-Peso, chefe |
| 8 | **Biu Faísca**, serralheiro | `serralheiro.js` | Bruiser tanque (super armadura) | 5/5/1/3/2 | Lapa, chefe |
| 9 | **Tonho Machado**, lenhador | `lenhador.js` | Berserker giratório | 4/4/3/4/2 | Amazônia, chefe |
| 10 | **Seu Chico**, agricultor | `agri.js` | Alcance / zoner de arco | 3/3/2/5/3 | Pantanal, chefe |

Cobertura: luta no ar (Kauã), projétil (Dandara, Seu Chico), agarrão (Cida), área e controle (Socorro), suporte (Graça), tanque (Biu), contra-ataque (Damião), dano contínuo (Tonho), versátil (Herói).
Os ofícios de economia viram **passivas de equipe** (valem com o personagem como líder ou parceiro): Cida +15% fichas, Tonho +10% fichas, Biu −15% Oficina, Socorro −15% forja, Seu Chico −15% mercado. Os valores atuais de `BONUS_RECRUTA` continuam.

> Na tabela de cada kit, a coluna "Anim" diz o que já existe e pode ser **reaproveitado** (R) e o que é **novo** (N). R* = reaproveitado com poses retocadas.

---

### 2.3 HERÓI: "o Sobrevivente" (equilibrado / híbrido)
É o único que troca de **família de arma** (bastão / pistola / laser). Cada família muda a Basic, a Charge e o Unique. É o personagem de aprender o jogo.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX (poses-chave) | Por que é divertido |
|---|---|---|---|---|---|---|---|
| Basic (bastão) | J×4 | 80/40/110 por golpe; fin 110/50/180 | 46–52 | 1·1·1,1·1,8 | 4º manda longe (`far:fin`) | R `atkH, atkV, atkS, atkFin` | Ritmo regular de 4 tempos, a base para comparar com os outros |
| Basic (pistola) | J×4 | 70/30/100 | 40 / tiro 120 | 0,8·0,8·0,9·1,6 | coronhada ×3 + tiro à queima-roupa que empurra | R `atk*` + `shoot` | Melee curto que termina em tiro |
| Basic (laser) | J×4 | 80/40/120 | 50 | 0,9·0,9·1·1,7 | lâmina curta ×3 + corte em X que atravessa | R* `atk*` | Corta a fila no 4º |
| Charge | segurar J | carga ≥0,35 / 0,9 s; 90/50/200 | 58 | 2,4 / 3,2 | bastão: Rebatida (`far:charge`); pistola: tiro perfurante; laser: feixe que atravessa a tela | R `chargeHold`, `chargeRel`, `homeRun` | O "home run" do MCI, com 2 níveis de carga |
| Sprinting | →→ J | 60/70/110 | 40 | 1,4 | ombrada que atravessa e derruba (`knock`, `pierce`) | R `shoulderCharge` | Abre caminho |
| Unique | J+L (cd 5 s) | 90/40×3/120 | 50–60 | 0,7×3 | bastão: Estocadas triplas (atordoa 0,8 s); pistola: chute + tiro (`kickShot`); laser: Lâmina de plasma (`bladeSlash`, onda curta) | R `sigEstocadas/sigChuteTiro/sigLamina` | A arma escolhida muda o golpe assinatura |
| Air | K → J, J | 60/40/90 cada | 50 | 0,95·1,1 | 2 golpes; o 2º empurra o juggle (`heavy`) | R `airAtk` | — |
| Mergulho | ↓+J no ar | 100/60/180 | around 48 | 1,8 | crava e faz quicar (`spike`, `slam`) | R `dive` | — |
| Launch | J+K | 90/40/140 | 46 | 1,1 | lançador (`launchUp`) | R `launcher` | — |
| Agarrão | andar no tonto → J×2 | 80/–/110 | 30 | 0,6·0,75 | joelhadas; →J boliche, ←J suplex para trás | R `grab, throw` + N `throwBack` (6 q) | Boliche |
| Esquiva | L | 0,22 s invencível | 58 de deslocamento | — | rolamento | R `roll` | — |
| Special U | 30 Focus | 120/200/180 | linha 210 | 2,4 | **Corte Lunar**: onda vermelha pela faixa, lança | R FX de `golpes.ts` + N `spCorte` (8 q) | Prepara juggle em grupo |
| Special I | 30 Focus | 100/150/160 | dash 92 | 2,6 | **Mão de Trovão**: investida elétrica, atordoa 1,3 s | R FX + N `spTrovao` (8 q) | Fecha distância |
| Special O | 60 Focus | 300/250/220 | around 70 | 3,6 | **Esfera Espiral Lunar**: junta a esfera, estoura, derruba em volta | R FX + N `spEsfera` (10 q) | O Supremo cinematográfico |
| Assist | H | — | — | 1,2 | entra com Corte Lunar curto (meia onda) | R | — |
| Passiva | — | — | — | — | **Marcado pela Lua**: +20% Focus por acerto; na Lua de Sangue cada finalizador cura 2% da vida | — | Recompensa jogar de noite |

---

### 2.4 KAUÃ GINGADO: capoeirista (aéreo / acrobata)
Único com **pulo duplo** e com cadeia aérea de 3 golpes. Joga a luta para o alto.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que é divertido |
|---|---|---|---|---|---|---|---|
| Basic "Ginga" | J×5 | ritmo lento-rápido-rápido-lento-FINAL: 110/40/90 · 60/30/70 · 60/30/70 · 100/40/110 · 90/50/180 | 48–58 | 0,8·0,7·0,7·1·1,8 | armada, queixada, ponteira, meia-lua de frente, **martelo rodado** (manda longe) | R `martelo` + N `gArmada, gQueixada, gPonteira, gMeiaLua` (6 q cada) | Ritmo de berimbau: dá vontade de acertar a cadência |
| Charge | segurar J | 0,35 s; 80/50/170 | 54 | 2,2 | **Benção** (chute de sola): manda longe; nível 2 atravessa 2 alvos | N `bencao` (7 q) | — |
| Sprinting | →→ J | 40/180 (deslizando)/120 | 70 de deslize | 1,1 | **Rasteira correndo**: derruba a fila e passa por baixo de projéteis (invencível a projéteis) | N `rasteiraRun` (6 q) | Atravessa cuspes |
| Unique | J+L (cd 4 s) | 70/80/110 | 48, passa para trás do alvo | 1,3 | **Aú**: estrela por cima do zumbi, chute lá de cima e cai **do outro lado** (invencível de 70 a 230 ms) | R `au` | Troca de lado: foge do cerco atacando |
| Air | K → J, J, J | 50/30/70 · 50/30/70 · 70/40/110 | 50 | 0,8·0,8·1,3 | chapéu de couro, armada no ar, **parafuso** (o 3º crava: `spike`) | N `airChapeu, airArmada, airParafuso` (5 q cada) | Juggle longo |
| Pulo duplo | K no ar | 0,25 s | +40 de altura | — | **Mortal**: segundo pulo, recarrega 1 golpe aéreo | N `mortal` (5 q) | Prolonga o juggle |
| Mergulho | ↓+J | 80/60/160 | around 40 | 1,5 | **Pisão de calcanhar**: quica e relança fraco (dá para continuar o juggle) | N `pisao` (6 q) | Mergulho que não termina o combo |
| Launch | J+K | 80/40/120 | 50 | 1,1 | **Meia-lua de compasso** para cima (`launch`, `hi`) | N `compasso` (7 q) | — |
| Agarrão | andar no tonto / **também no ar** | 70/–/110 | 30 | 0,5×3 | **Tesoura**: prende com as pernas; →J joga longe, ↓J tesoura no chão (derruba e quica); no ar: tesoura aérea que crava | N `tesoura, tesouraAr` (7 q cada) | Único agarrão aéreo |
| Esquiva | L | 0,3 s invencível, sem deslocamento | — | — | **Cocorinha**; J até 150 ms depois = **Rabo de arraia** (contra-ataque, m 1,6, manda longe) | N `cocorinha` (4 q), `raboArraia` (6 q) | Esquiva de reflexo que recompensa |
| Special U | 30 | 100/600/150 | atravessa a tela | 0,6×6 | **Roda de Capoeira**: sequência de aús atravessando a faixa, 6 acertos | R `au` em laço + FX de rastro | — |
| Special I | 30 | 150/1500/100 | around 90 | 0,4 | **Berimbau Chamando**: o som deixa os zumbis em volta **flutuando** 1,5 s (juggle de graça para ele e para o parceiro) | N `berimbau` (6 q) + FX de ondas sonoras | Combo em dupla |
| Special O | 60 | 200/700/250 | around 80 | 0,5×5 + 2,5 | **Parafuso Lunar**: sobe em espiral levando todos em volta e crava todos no chão | N `spParafuso` (10 q) | Supremo aéreo |
| Assist | H | — | 48 | 1,1 | entra de Aú por cima do alvo do líder | R | — |
| Passiva | — | — | — | — | **Ginga**: cada golpe no ar reduz em 10% a própria gravidade (até 40%); combo ≥ 20 dá +10% de velocidade | — | Fica no ar quem joga bem |

---

### 2.5 GRAÇA: enfermeira (suporte)
Cura, enche o Focus do parceiro, seda zumbis para o parceiro bater. É a única que esquiva **em profundidade**.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que é divertido |
|---|---|---|---|---|---|---|---|
| Basic | J×3 | 100/40/120 · 90/40/120 · 110/50/170 | 46·46·60 | 0,9·1·1,3 | maletada lateral, maletada por cima, **injeção** (estocada longa: aplica `sedado` por 4 s, o alvo leva +25% de dano) | R `atkH, atkV, atkS` | Lento e preciso: marca alvo |
| Charge | segurar J | 0,35 / 0,9 s; 80/60/200 | cone de 50 | 1,2 / 1,6 | **Desfibrilador**: choque frontal, atordoa 1,2 / 1,8 s; no nível 2, se o parceiro estiver caído no cone, ele levanta | N `desfibHold` (4 q, laço), `desfibRel` (6 q) + FX de raio | Ataque e reanimação no mesmo botão |
| Sprinting | →→ J | 60/400/150 | 80 | 0,8 + 1,4 | **Maca desgovernada**: empurra a maca; zumbis atingidos vão junto e batem no fim | N `maca` (6 q) + prop maca (overlay) | Carrega a fila inteira |
| Unique | J+L (cd 6 s) | 140/40/200 | 60 | 1,1 | **Injeção sedativa**: atordoa 2,2 s e seda | R `sigSedativo` | Abre agarrão e combo para o parceiro |
| Air | K → J | 60/40/110 | 50 | 1 | seringa de cima, seda | R* `airAtk` | — |
| Mergulho | ↓+J | 90/60/170 | around 44 | 1,4 | maleta no chão, derruba | R `dive` | — |
| Launch | J+K | 90/40/150 | 46 | 1,1 | maletada de baixo | R `atkFin` | — |
| Agarrão | andar no tonto | 70/–/110 | 30 | 0,4 | **Imobilização**: enquanto ela segura, **todo golpe do parceiro nesse zumbi é crítico** (×1,5); ↑J joga para o alto, →J empurra | N `imobiliza` (6 q) | Agarrão feito para jogar em dupla |
| Esquiva | L | 0,22 s invencível | 40 no eixo **y** | — | **Passo lateral**: sobe ou desce na faixa (segue ↑/↓; sem direção, vai para longe do inimigo mais perto) | N `sidestep` (4 q) | Esquiva diferente de todas |
| Special U | 30 | 200/–/150 | squad | — | **Benzedura**: cura 25% + 6%/nv do squad | R FX `benzedura` + N `spBenze` (8 q) | — |
| Special I | 30 | 120/–/120 | parceiro | — | **Adrenalina**: aplica no parceiro +40 Focus e +30% de velocidade e dano por 6 s (sozinha: metade em si mesma) | N `spAdren` (6 q) | Liga o Supremo do parceiro |
| Special O | 60 | 300/–/200 | tela | — | **Plantão Lunar**: a vida recuperável (faixa clara) do squad volta inteira; parceiro caído revive com 40% | N `spPlantao` (10 q) | Vira a luta perdida |
| Assist | H | — | parceiro | — | arremessa um kit: cura 8% do líder | N `assistKit` (5 q) | Assist que salva |
| Passiva | — | — | — | — | **Triagem**: 50% do Focus que ela ganha vai também para o parceiro; parceiro caído perto dela levanta 2× mais rápido | — | Faz o parceiro jogar melhor |

---

### 2.6 SEU DAMIÃO: vigia (defensor / contra-ataque)
**Restrição dura: zero quadro novo no rig do Vigia (869/900).** O kit dele é feito só de animações que já existem. Para liberar folga, as anims que eram do abrigo (`acender`) saem do aquecimento do Vigia.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim (R = existente) | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×4 | 90/40/120 | 50 | 1·1·1,1·1,8 | cassetete; o 4º manda longe | R `combo`/`comboB` | — |
| Charge | segurar J | 0,35 s; 100/40/180 | 62 | 2,2 | **Cassetetada no joelho**: derruba e atordoa 1 s quem levanta | R `sigJoelho` | — |
| Sprinting | →→ J | 60/70/110 | 40 | 1,4 | **Ombrada de plantão** (com `armor`) | R `sigOmbro` | — |
| Unique | J+L (cd 3 s) | postura 500 ms | — | 1,9 | **Guarda**: se apanhar durante a postura, anula o dano e contra-ataca na hora (`fin`, "PARADO!", hitstop 0,1 s). Errar a leitura = 300 ms vulnerável | R `guard` + R `chargeRel` (fin) | Leitura de ataque, jogo de reflexo |
| Air | K → J | — | 50 | 1 | aéreo existente | R `air` | — |
| Mergulho | ↓+J | — | — | 1,6 | R `dive` | R | — |
| Launch | J+K | — | 46 | 1,1 | R `launcher` | R | — |
| Agarrão | andar no tonto | — | — | 0,6 | joelhadas; →J arremesso | R `grab, throw` | — |
| Esquiva | L | 0,22 s | 58 | — | rolamento | R `roll` | — |
| Special U | 30 | — | around 90 | 0,5 | **Apito**: atordoa tudo em volta 1,8 s | R `special` | — |
| Special I | 30 | — | linha 200 | 0,3 | **Lanterna**: ofusca a faixa; os zumbis atingidos erram o próximo ataque (estado `miss`, leva dano dobrado) | R `special` + FX overlay de cone de luz | — |
| Special O | 60 | — | tela | — | **Toque de recolher**: 3 apitos; todos os zumbis da tela ficam 50% mais lentos por 5 s | R `special` ×3 | — |
| Assist | H | — | 40 | 1,4 | entra de ombrada | R | — |
| Passiva | — | — | — | — | **Couro grosso**: −15% de dano recebido; contra-ataque perfeito dá 15 de Focus | — | — |

> Se o Vigia ganhar animações novas, isso depende da fase 4 (migrar o Vigia para o pipeline genérico, seção 5.4).

---

### 2.7 DANDARA FOGUETEIRA (nova, projétil / zoner: fogos de São João)
Rig: `recruta_base.js` com cfg nova (`art-src/hub/fogueteira.js`): chapéu de palha de quadrilha, bolsa de fogos a tiracolo. Melee fraco (−20%); o jogo dela é distância e armadilha.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×3 | 60/30/80 ·60/30/80 · 90/40/150 | 40·40·50 | 0,7·0,7·1,1 | chute, cotovelada, **estalo** (bombinha no chão: empurra em área pequena, around 30) | N `fChute, fCotovelo, fEstalo` (5 q cada) | Afasta o inimigo para voltar a atirar |
| Charge | segurar J (↑/↓ mira a faixa) | 0,35 / 0,9 s; 60/–/160 | projétil 220 | 1,8 / 1,2×3 | **Rojão**: foguete reto que explode no 1º alvo (around 26, derruba); nível 2 = 3 rojões em leque | N `rojaoHold` (3 q), `rojaoRel` (6 q) + proj `rojao` | Charge de longe, com mira |
| Sprinting | →→ J | 50/60/100 | proj. no chão | 0,5×4 | **Buscapé**: solta um buscapé que persegue zumbis em zigue-zague por 2 s | N `buscape` (5 q) + proj `buscape` (persegue) | Projétil que caça sozinho |
| Unique | J+L (cd 5 s; J+L de novo detona) | 80/–/120 | armadilha | 2,2 | **Bomba de São João**: planta bomba com pavio (3 s ou detonação manual); around 44, lança | N `plantar` (6 q) + proj `armadilha` | Armadilha e controle do espaço |
| Air | K → J | 60/–/110 | 3 proj. diagonais | 0,6×3 | **Chuvinha**: estrelinhas para baixo em diagonal | N `airChuvinha` (5 q) | Ataque aéreo à distância |
| Mergulho | ↓+J | 70/–/150 | around 40 | 1,3 | **Pouso de traque**: explode ao tocar o chão | N `traquePouso` (5 q) | — |
| Launch | J+K | 80/–/140 | 44 | 1 | **Traque de rodinha**: a roda sobe girando embaixo do zumbi e o lança | N `rodinha` (6 q) + FX | — |
| Agarrão | andar no tonto | 70/–/120 | 30 | — | **Amarra uma bomba** no zumbi e empurra (→J): ele explode em 1,5 s (around 40, m 2) | N `amarra` (7 q) | Arremesso que vira bomba |
| Esquiva | L | 0,25 s invencível | teleporte 50 | — | **Fumaça colorida**: some numa nuvem e reaparece 50 à frente (ou atrás, com ←) | N `fumaca` (4 q) + FX nuvem | Teleporte curto |
| Special U | 30 | 120/900/120 | 5 alvos marcados | 1,2×5 | **Fogos de artifício**: 5 foguetes sobem e caem nos zumbis mais próximos | N `spFogos` (8 q) | — |
| Special I | 30 | 100/5000/– | around 40 em volta dela | 0,3/tick | **Quadrilha!**: anel de fogos girando em volta dela por 5 s (dá dano por contato; ela pode andar e atacar) | N `spQuadrilha` (6 q) + FX anel | Zona de proteção móvel |
| Special O | 60 | 300/3000/200 | tela | 0,5×12 | **Balão de São João**: o balão sobe e despeja chuva de fogos na tela inteira | N `spBalao` (10 q) | Supremo de tela cheia |
| Assist | H | — | proj. 220 | 1,4 | um rojão do canto da tela | R `rojaoRel` | — |
| Passiva | — | — | — | — | **Pavio curto**: explosão dela que pega ≥ 3 zumbis devolve 10 de Focus | — | Recompensa juntar a multidão |

---

### 2.8 DONA SOCORRO: pedreira (área / controle de chão)
É a única que **bate em zumbi caído** (golpe no chão / OTG).

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×4 | 100/40/130 ×3; fin 120/50/200 | 52·52·56·50 | 1·1·1,1·1,6 | picaretada, picaretada por cima, empurrão de cabo, **pilão curto** (onda de 60) | R* `atk*` + R `sigOnda` (fin) | — |
| Charge | segurar J | 0,35 / 0,9 s; 110/50/200 | onda pela faixa | 1,6 / 1,6×3 | **Pilão**: onda de choque que corre a faixa e lança; nível 2 = ondas para frente **e** para trás | R `sigOnda` (`wave`) | Limpa a faixa |
| Sprinting | →→ J | 60/300/150 | 70 | 0,4×3 + 1,4 | **Picareta arrastada**: arrasta faiscando e levanta no fim (`launch`) | N `arrasta` (6 q) | Sprint que lança |
| Unique | J+L (cd 4 s) | 90/50/120 | **78** | 0,7 + 1,2 | **Gancho de picareta**: puxa de longe e emenda uma pancada | R `sigGancho` (`pull`) | Puxa o cuspidor |
| Air | K → J | 70/40/120 | 48 | 1,1 | picaretada aérea para baixo | R* `airAtk` | — |
| Mergulho | ↓+J | 100/60/200 | around 48 | 1,7 | crava e **racha o chão**: zona de 3 s que deixa os zumbis lentos (−40%) | R* `dive` + FX rachadura | Controle de área |
| Launch | J+K | 100/40/150 | 46 | 1,2 | **Alavanca**: enfia a picareta embaixo e lança alto | N `alavanca` (6 q) | — |
| Agarrão | andar no tonto | 80/–/130 | 30 | 0,6 | **Saco de cimento**: põe no ombro; →J arremesso em parábola longa que explode poeira em área ao cair (around 40, derruba) | N `ombro` (6 q), `arremessoCimento` (7 q) | Arremesso em área |
| Esquiva | L | 0,2 s | 45 | — | rolamento curto e pesado | R `roll` | — |
| Special U | 30 | 150/5000/– | muro na frente | — | **Muro de Taipa**: ergue um muro que bloqueia zumbis e projéteis; ao quebrar (ou com U de novo), os tijolos voam como projéteis (0,8×5) | N `spMuro` (8 q) + prop muro | Zoner defensivo |
| Special I | 30 | 200/600/150 | tela (só no chão) | 1,4 | **Terremoto**: 3 ondas concêntricas derrubam todo zumbi que estiver no chão | N `spTerremoto` (8 q) | — |
| Special O | 60 | 300/1500/200 | 6 pontos marcados | 2×6 | **Desabamento**: blocos caem do céu nos zumbis mais perto; zumbi no ar é cravado | N `spDesaba` (10 q) | — |
| Assist | H | — | onda | 1,2 | entra com uma onda de pilão | R | — |
| Passiva | — | — | — | — | **Pé no chão**: bate em zumbi caído (+15% de dano neles); o caído não ganha a invencibilidade de levantar | — | Pressão sem trégua |

---

### 2.9 CIDA GANCHO: catadora (agarradora / arremessos)

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×4 | 60/30/80 ×3; fin 90/50/170 | 56 | 0,6×3 · 1,3 | cutucadas rápidas de vergalhão ×3 + **gancho**: puxa e joga **para trás dela** | R `sigEstocadas` (picado em 3) + N `ganchoTras` (7 q) | Joga o inimigo no parceiro |
| Charge | segurar J | 0,35 s; 80/50/150 | **100** | 0,8 | **Fisgada**: puxa de longe e **entra direto no agarrão** | R `sigFisgada` | Carga que vira agarrão |
| Sprinting | →→ J | 60/500/120 | 60 | 0,6 + 1,8 | **Carrinho de supermercado**: corre empurrando o carrinho; até 2 zumbis atingidos caem dentro; no fim ela solta o carrinho, que vira projétil (boliche) | N `carrinho` (6 q) + prop carrinho | A investida mais engraçada do jogo |
| Unique | J+L (cd 5 s) | 90/–/120 | 120 | 0,4 | **Laço de arame**: prende 1 zumbi longe, puxa e já agarra | N `laco` (7 q) + FX corda | Agarrão de longe |
| Air | K → J perto de zumbi no ar | 60/–/120 | 40 | 1,5 | **Suplex aéreo**: agarra no ar e crava | N `suplexAr` (7 q) | — |
| Mergulho | ↓+J | 90/60/160 | around 40 | 1,4 | R `dive` | R | — |
| Launch | J+K | 80/40/130 | 50 | 1,1 | gancho para cima | R* `launcher` | — |
| **Agarrão** | andar no tonto, ou J com direção | 60/–/100 | 30 | 0,5×3 | golpe no agarrado: 3 cutucadas. **4 arremessos**: →J boliche · ←J suplex por cima (cai atrás) · ↑J joga para o alto (juggle livre) · ↓J **Ensacar** (o zumbi fica preso num saco de lixo por 3 s e vira objeto: qualquer golpe do squad chuta o saco como projétil) | N `grabCida` (6 q), `suplex` (8 q), `jogaCima` (6 q), `ensaca` (8 q) | O kit de agarrão mais rico do jogo |
| Esquiva | L | 0,22 s | 58 | — | **Rolamento de coleta**: se passar por cima de um item/latinha, pega; o próximo J arremessa (proj. 0,8) | R `roll` + N `arremessoLata` (5 q) | — |
| Special U | 30 | 100/400/120 | leque | 0,5×8 | **Chuva de latinhas** | N `spLatas` (7 q) | — |
| Special I | 30 | 120/–/120 | área 80 à frente | — | **Rede de pesca**: prende até 4 zumbis por 3 s; todos ficam agarráveis/arremessáveis | N `spRede` (7 q) + prop rede | Monta o boliche perfeito |
| Special O | 60 | 300/1200/200 | tela | 1,5 + 2,5 | **Montanha de reciclagem**: puxa todos os zumbis da tela para o centro, bate um no outro e explode o lixo | N `spMontanha` (10 q) | — |
| Assist | H | — | 100 | 0,6 | fisgada no alvo do líder (puxa para ele) | R | Entrega o zumbi na mão do líder |
| Passiva | — | — | — | — | **Olho de catadora**: agarra zumbi com < 50% da vida mesmo sem estar tonto; +15% fichas | — | — |

---

### 2.10 BIU FAÍSCA: serralheiro (bruiser tanque)
Lento, com **super armadura** nos golpes pesados. No lugar de esquivar, ele **segura o golpe**.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×3 ("TUM… TUM… TUM") | 140/50/160 · 140/50/160 · 160/60/220 | 52 | 1,4·1,4·2 | marretada lateral, marretada por cima, **Bigorna** (lança alto) | R* `atkH, atkV` + R `sigBigorna` | Poucos golpes, cada um pesa |
| Charge | segurar J (com armadura durante a carga) | 0,35 / 0,9 s; 120/50/220 | around 56 | 2,2 / 3 | **Marretada de faísca**: nível 2 atordoa tudo em volta 1,6 s | R `sigFaisca` (`spark`) | Carrega no meio da horda sem cair |
| Sprinting | →→ J | 120/500/200 | 50 | 0,3/tick + 1,6 | **Trator**: ombrada lenta e inquebrável; empurra a fila inteira junta; na borda da tela, esmaga (`wallSplat`, m 2) | N `trator` (6 q) | Empurrar a horda contra a parede |
| Unique | J+L segurado (calor: 2 s; recarrega em 4 s) | 100/contínuo/150 | cone de 44 | 0,25/tick | **Maçarico**: chama contínua à frente; aplica `queima` (dano por tempo, 3 s) | N `macarico` (4 q em laço) + FX chama | Golpe "segura e derrete" |
| Air | K → J | 90/60/180 | 48 | 1,6 | **Marreta caindo**: 1 golpe só, pesado | R* `airAtk` | — |
| Mergulho | ↓+J | 120/60/240 | around 60 | 2 | **Martelada sísmica**: onda em volta, derruba | R `dive` + FX | — |
| Launch | J+K | 140/50/180 | 48 | 1,6 | Bigorna | R `sigBigorna` | — |
| Agarrão | andar no tonto (**pega também os grandes**: brutamonte, blindado; chefe não) | 90/–/140 | 32 | 0,9×2 | **Prensa** (esmaga 2×); →J **Arremesso de bigorna** (vx 290, m 2,2) | N `prensa` (6 q), `arremBigorna` (7 q) | Arremessar o brutamonte |
| Esquiva | L | 400 ms | 0 | — | **Aguenta**: bloqueia (−80% de dano, nenhum empurrão, sem invencibilidade); soltar J durante o bloqueio = contra-marretada (m 1,4) | N `bloqueio` (3 q) | Tanque de verdade |
| Special U | 30 | 150/–/150 | around 100 | 0,6 | **Chuva de faíscas**: atordoa 2 s em área | N `spFaiscas` (8 q) | — |
| Special I | 30 | 200/5000/– | grade na frente | — | **Portão de ferro**: solda uma grade que bloqueia zumbis e projéteis por 5 s; zumbi que bate nela fica atordoado | N `spPortao` (8 q) + prop grade | Divide a arena |
| Special O | 60 | 300/8000/– | — | ×1,5 | **Forja Rubra**: marreta incandescente por 8 s; todo golpe queima e manda longe | N `spForja` (8 q) + overlay de brasa na ferramenta | Modo fúria |
| Assist | H | — | around 56 | 1,6 | entra com a marretada de faísca | R | — |
| Passiva | — | — | — | — | **Armadura de oficina**: super armadura (golpe leve não interrompe) em todo golpe com m ≥ 1,4; −15% Oficina | — | — |

---

### 2.11 TONHO MACHADO: lenhador (berserker giratório)

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×3 (lento-lento-RÁPIDO) | 120/50/120 · 120/50/120 · 60/40/170 | 56, arco largo (pega ±20 em y) | 1,2·1,2·1,6 | machadadas largas; o 3º derruba (`knock`) | R* `atkH, atkV` + N `machadaRapida` (6 q) | — |
| Charge | segurar J | 0,35 / 0,9 s; 120/50/200 | rachadura de 160 | 1,6 / 2,2 | **Racha-tora**: a rachadura corre pela faixa e lança | R `sigRacha` (`crack`) + `wave` | — |
| Sprinting | →→ J | 80/–/140 | proj. no chão | 1,3 | **Tora rolando**: chuta uma tora pela faixa, que derruba quem pegar | N `toraChute` (5 q) + proj `tora` (chão, pierce) | — |
| Unique | segurar J+L (até 2 s; recarrega em 5 s) | 90/contínuo/200 | around 46 | 0,35/tick | **Machadada giratória**: tornado que **anda** enquanto gira (move a 0,6× da velocidade) | R `sigGiro` em laço | Atravessa a horda girando |
| Air | K → J | 70/–/120 | bumerangue 140 | 1 + 1 | **Machado voador**: arremessa na diagonal; volta e acerta de novo | N `airMachado` (5 q) + proj `bumerangue` | Ataque aéreo de alcance |
| Mergulho | ↓+J | 100/60/200 | around 50 | 1,8 | **Cair de tora**: crava | R `dive` | — |
| Launch | J+K | 100/40/150 | 50 | 1,2 | machadada de baixo | R* `launcher` | — |
| Agarrão | andar no tonto | 80/–/130 | 30 | 0,4/volta | **Gira-gira**: pega pela perna e gira (o corpo do zumbi acerta em volta, around 44); →J solta longe | N `giraGira` (8 q) | Arma viva |
| Esquiva | L | 0,2 s | 50 | — | passo de mato | R `backstep` | — |
| Special U | 30 | 200/200/200 | linha 240 | 3 | **"MADEIRA!"**: um poste/árvore cai na faixa, derruba tudo | N `spMadeira` (8 q) + prop tronco | — |
| Special I | 30 | 100/6000/– | — | — | **Fúria do Mato**: por 6 s, +25% de velocidade de ataque e 3% de roubo de vida | N `spFuria` (6 q) + overlay aura | — |
| Special O | 60 | 200/3000/250 | 50 | 0,3×12 + 2,4 | **Motosserra**: serra contínua (ele anda com ela) e finaliza mandando longe | N `spSerra` (10 q) | Supremo brutal |
| Assist | H | — | proj. | 1,3 | rola uma tora | R | — |
| Passiva | — | — | — | — | **Sangue quente**: +5% de dano a cada 10 de combo (máx. +25%), zera ao apanhar; +10% fichas | — | Recompensa não apanhar |

---

### 2.12 SEU CHICO: agricultor (alcance / zoner de arco)
O maior alcance do jogo. Fraco colado.

| Golpe | Comando | ant/ativo/rec | Alcance | m | Efeito | Anim / FX | Por que |
|---|---|---|---|---|---|---|---|
| Basic | J×4 | 110/40/130 ×3; fin 120/50/190 | **64·60·72·58** | 0,9·0,9·1·1,5 | varrida, enxadada por cima, cutucada de cabo, enxadada de baixo (lança) | R `atkH, atkV, atkS, atkFin` (já existem) | Brincar de espaçamento |
| Charge | segurar J | 0,35 s; 100/3×40/180 | 64, avança 40 | 0,9×3 | **Capina**: três enxadadas avançando | R `sigCapina` | — |
| Sprinting | →→ J | 60/400/150 | 60 | 0,5 | **Arado**: arrasta a enxada abrindo um sulco; quem pisa no sulco (3 s) tropeça (`knock`) | N `arado` (6 q) + FX sulco | Armadilha de sprint |
| Unique | J+L (2 cargas, 4 s cada) | 80/–/130 | arco de 160 | 1,8 | **Jerimum!**: arremessa uma abóbora em parábola que explode (around 32, derruba) | N `jerimum` (6 q) + proj `arco` | Granada de feira |
| Air | K → J | 70/40/120 | 50, diagonal para baixo | 1,1 | enxadada aérea para baixo (pega rastejante) | N `airEnxada` (5 q) | — |
| Mergulho | ↓+J | 100/60/190 | around 46 | 1,6 | R `dive` | R | — |
| Launch | J+K | 100/50/150 | 50 | 1,3 | **Terra pra cima** | R `sigTerra` | — |
| Agarrão | andar no tonto | 90/–/130 | 30 | 0,6 | **Plantar**: enterra o zumbi até a cintura por 3 s (não ataca, leva +20% de dano); →J arremesso simples | N `plantar` (7 q) | Planta e colhe |
| Esquiva | L | 0,25 s | **80 para trás** | — | **Salto de vara** com o cabo da enxada | N `saltoVara` (5 q) | Recupera a distância |
| Special U | 30 | 150/1000/120 | área 90 à frente | 0,5×8 | **Chuva de milho**: as sementes viram pipoca explosiva | N `spMilho` (7 q) | — |
| Special I | 30 | 150/6000/– | espantalho | 2,5 no fim | **Espantalho**: atrai os zumbis (aggro) por 6 s e explode no fim | N `spEspantalho` (6 q) + prop | Isca para o parceiro |
| Special O | 60 | 300/300/250 | faixa inteira | 3,2 | **Colheita**: foice gigante em meia-lua manda todo mundo longe | N `spColheita` (10 q) | — |
| Assist | H | — | arco | 1,5 | joga um jerimum | R | — |
| Passiva | — | — | — | — | **Distância certa**: acerto nos últimos 30% do alcance dá +25% de dano; −15% mercado | — | Habilidade de espaçamento |

---

## 3. Armas: arma assinatura de cada personagem

Princípio: **a arma complementa o kit, não o substitui**. Acabam o inventário de armas soltas e a família desencontrada da arte. Cada personagem tem **uma ferramenta assinatura** com três eixos:

| Eixo | O que muda | Progressão | Custo |
|---|---|---|---|
| **Raridade** (comum → incomum → raro → lunar) | multiplicador de dano (`TIER_INFO.mult`: 1 / 1,35 / 1,75 / 2,3) e a arte da ferramenta (`tier` na chave do quadro, como hoje) | projetos **do personagem** + fichas | `ARMA_BASE[peso] × ARMA_TIER_MUL[i]`; lunar + `ARMA_LUNAR_FRAG` |
| **Força ★1–10** | `forcaMult` (inalterado) | Oficina | `forcaCusto` (inalterado; `FORJA_FAM` passa a ser por classe de peso) |
| **Modelo** (4 por personagem) | **propriedade do kit**: elemento, alcance ou efeito extra | planta do modelo (drop em mapa específico ou mercado depois de vista) + fichas | ver abaixo |

Classes de peso (substituem as famílias em `balance.ts`): **leve** (Kauã, Graça, Dandara, Cida) = antigo bastão 20 / FORJA 0,8 · **média** (Herói-bastão, Damião, Seu Chico, Socorro) = antigo pistola 40 / 1,0 · **pesada** (Biu, Tonho, Herói-laser) = antigo laser 65 / 1,3. O Herói-pistola fica em média.

**Elementos** (status no zumbi, motor em `status.ts`): Faísca = atordoa 0,4 s no fim da cadeia · Brasa = queima (2%/s por 3 s) · Lunar = rouba 2% de vida; na Lua de Sangue também dá +2 de Focus por acerto · Peso = +25% de distância no mandar longe e boliche mais forte.

Modelos (o 1º é o padrão):

| Personagem | Modelo 1 (padrão) | Modelo 2 | Modelo 3 | Modelo 4 (lunar, pede fragmentos) |
|---|---|---|---|---|
| Herói | Bastão (kit bastão) | Pistola (kit pistola) | Laser (kit laser) | Facão Lunar: Basic do bastão + elemento Lunar |
| Kauã | Pés descalços | Tornozeleira de guizos: Faísca nos chutes aéreos | Corda de berimbau: Air +1 golpe (cadeia de 4) | Abadá Lunar: Lunar + Mortal duplo (2 pulos extra) |
| Graça | Maleta | Maleta de choque: injeção vira Faísca | Seringa longa: alcance da injeção 60 → 80 | Kit Lunar: Benzedura também dá +15 Focus |
| Damião | Cassetete | Cassetete de choque: Faísca | Lanterna tática: Guarda dura 700 ms | Cassetete Lunar: contra-ataque cura 5% |
| Dandara | Bolsa de bombinhas | Fogos de Caruaru: explosões +30% de raio | Pólvora molhada: projéteis atravessam 1 alvo | Pólvora Lunar: Brasa em todas as explosões |
| Socorro | Picareta | Marreta de pedra: Peso | Picareta longa: gancho 78 → 100 | Picareta Lunar: as ondas viram 2 |
| Cida | Vergalhão | Gancho de açougue: Brasa (sangramento) | Arame farpado: laço prende 2 | Gancho Lunar: arremessos dão Lunar |
| Biu | Marreta | Marreta de forja: Brasa | Marreta dupla: armadura também em golpes m ≥ 1 | Marreta Lunar: Forja Rubra dura 12 s |
| Tonho | Machado | Machado de duas lâminas: giro around 46 → 56 | Machado de cabo longo: Basic +8 de alcance | Machado Lunar: Sangue quente vai a +40% |
| Seu Chico | Enxada | Foice: Brasa no Basic | Ancinho: Basic pega ±20 em y | Enxada Lunar: Jerimum com 3 cargas |

Economia (encaixa em `balance.ts` ECONOMIA, sem moeda nova):
- **Modelo 2 e 3**: 1 planta do modelo + fichas 45 / 65 (são os preços atuais de `planta_bastao`/`planta_pistola` em `MERCADO_PRECO`). A planta cai no baú do mapa onde o personagem foi resgatado (chance = `LOOT_MAPA.projeto`) e depois fica à venda no Mercado por 95 fichas.
- **Modelo 4 (lunar)**: planta lunar (drop de chefe a partir do mapa do resgate, 25%) + 120 fichas + 3 fragmentos.
- **Raridade**: projetos do personagem (`PROJETOS_POR_TIER` 0/1/2/4). A 1ª vitória de cada mapa dá 1 projeto do **líder** (antes era da família da arma do líder).
- **Armas achadas na expedição** (`ExpeditionResult.armas`) acabam; viram "sucata" = 10 fichas cada, ou projeto do líder com 15% de chance.
- Trocar de modelo no Hub é **grátis**: o jogador experimenta.

---

## 4. Progressão e retenção

### 4.1 Desbloqueio de personagens (revisado pelo usuário)
- **Só pelo chefe.** Cada mapa tem 1–2 recrutas (`unlock.mapa` + `ordem`); a ordem dos mapas (Marco Zero → Olinda → Pelourinho → Ver-o-Peso → Lapa → Amazônia → Pantanal) define a ordem de desbloqueio. Enquanto houver recruta pendente no mapa, ele **aparece** (no meio do mapa ou perto do chefe, `unlock.onde`) com diálogo (`unlock.fala`) e a missão **"mate o chefe"**, e acompanha o squad lutando junto.
- **Chance pelo desempenho.** Se o chefe morrer, rola a chance de recrutar (`recrutaChanceChefe` em `balance.ts`): base 30% + vida restante do recruta (até 15) + vida do squad (10) + tempo para vencer o chefe (10; ≤ 60 s cheio, ≥ 120 s zero) + maior combo/juggle no chefe (10; 20 = cheio) + sem quedas (10; 1 queda = metade) + pouco dano recebido (10) + golpes variados do kit (10; 8 = cheio) + Lua de Sangue (+10) − recruta caiu (−25) + pity; limite 10–95%. A % aparece **ao vivo no HUD** durante a missão (subindo/descendo, reaproveitando a ideia de `recruitChance`/`missionPerf` de `encounters.ts`) e **no resultado com cada fator** (`fatores[]`). Chefe não morreu = não rola.
- **Pity**: cada vitória sobre o chefe que falha a rolagem soma +15% na próxima (`save.recrutaPity[mapa]`); depois de 3 falhas, a próxima vitória é **garantida**. Recrutou → zera.
- Um recruta por vitória: o 2º recruta do mapa só aparece depois do 1º entrar.
- Quem ainda não foi achado aparece na aba **Elenco** como silhueta com a dica (`unlock.dica`).
- Encontros aleatórios continuam só para **pets** (e sobreviventes não jogáveis que dão fichas/itens). Recruta sorteado/repetido não existe: cada personagem é único, com nome fixo.
- Quem chega entra no nível `max(1, maior nível do elenco − 3)`.

### 4.2 Níveis, especiais e variantes
- **Nível por personagem** (XP `15·lv²`, igual a hoje). Líder e parceiro ganham 100% do XP da expedição.
- Specials: U no nv 1, I no nv 4, O no nv 8. Cada especial sobe do nv 1 ao 5 (+25% de dano por nível, −6% de recarga para os que têm recarga); custa `GOLPE_PRECO` por personagem: U 16, I 28, O 44 fichas × n; fragmentos a partir do nv 4 (fórmula atual de `golpeCusto`).
- **Variantes de golpe (árvore curta)**: 6 nós por personagem, liberados nos níveis 2, 3, 5, 6, 7 e 9. Cada nó é uma escolha **A ou B** que muda um golpe do kit. A troca é livre no Hub. Liberar um nó custa 20 / 30 / 45 / 60 / 80 / 100 fichas (o 5º e o 6º somam +1 fragmento). Exemplos (3 por personagem; os outros 3 ficam com o agente de dados, no mesmo padrão):

| Personagem | Nó | A | B |
|---|---|---|---|
| Herói | Charge | Rebatida: +30% de distância | Rebatida: atordoa em volta ao bater no chão |
| Herói | Launch | lança mais alto (+30%) | lançador que já puxa o pulo junto |
| Herói | Corte Lunar | 2 ondas | onda que atravessa a tela inteira |
| Kauã | Aú | 2 aús seguidos | Aú que deixa um rastro que atordoa |
| Kauã | Martelo (fin) | manda longe | lança (para emendar no ar) |
| Kauã | Esquiva | janela do rabo de arraia +100 ms | rabo de arraia lança |
| Graça | Injeção | sedado +40% de dano | sedado dura 7 s |
| Graça | Adrenalina | +60 Focus | dura 10 s |
| Graça | Imobilização | crítico ×1,8 | ela também cura 1% por golpe do parceiro |
| Damião | Guarda | contra-ataque manda longe | contra-ataque atordoa todo mundo em volta |
| Damião | Apito | raio +30% | tontura +0,8 s |
| Damião | Ombrada | atravessa 2× | termina em lançador |
| Dandara | Rojão | 3 rojões no nível 1 | rojão gruda e explode 2× |
| Dandara | Bomba | 2 bombas ao mesmo tempo | a bomba puxa os zumbis antes de explodir |
| Dandara | Fumaça | teleporte 80 | a fumaça cega (`miss`) |
| Socorro | Pilão | onda +50% de alcance | onda lança alto (juggle) |
| Socorro | Gancho | puxa 2 alvos | puxa e lança |
| Socorro | Muro | muro +5 s | muro explode em tijolos ao subir |
| Cida | Carrinho | cabem 4 zumbis | o carrinho explode no fim |
| Cida | Ensacar | saco dura 5 s | o saco chutado explode |
| Cida | Laço | alcance 160 | laço puxa e arremessa direto |
| Biu | Maçarico | cone maior | queima dobrada |
| Biu | Trator | mais rápido | esmagamento na borda ×2 |
| Biu | Aguenta | bloqueio −95% de dano | contra-marretada atordoa |
| Tonho | Giro | dura 3 s | puxa os zumbis para o centro |
| Tonho | Machado voador | 2 machados | volta 2× |
| Tonho | Madeira | 2 troncos | o tronco fica no chão como obstáculo |
| Seu Chico | Jerimum | explode 2× (abóbora quica) | abóbora vira 4 sementes explosivas |
| Seu Chico | Plantar | 5 s | o zumbi plantado explode ao ser colhido (→J) |
| Seu Chico | Espantalho | atrai 2× mais longe | explode 2× mais forte |

### 4.3 Maestria (substitui a nota E..S)
- A nota aleatória fixa acaba. Cada personagem tem **Maestria**: Bronze → Prata → Ouro → Rubi → **Lunar** (5 ranks). O multiplicador de vida e dano reaproveita os números das notas (0,85 / 1 / 1,1 / 1,22 / 1,4); isso tira `nota` do save.
- **XP de maestria** = 1 por acerto, ×2 para um golpe do kit **ainda não usado nesta expedição** (puxa variedade), + prêmios dos desafios.
- Cada rank dá: skin (paleta nova; a arte já tem `skins`), título, provocação/pose de vitória, e no rank Lunar a planta do modelo 4.

### 4.4 Desafios por personagem
6 por personagem (3 fáceis, 2 médios, 1 difícil). Prêmio: XP de maestria + fichas (`CONQ_PREMIO` 0/1/2). Ficam no painel do personagem e no Diário. Exemplos:

| Personagem | Fácil | Médio | Difícil |
|---|---|---|---|
| Herói | vencer o Marco Zero com as 3 armas | 30 mandados longe numa expedição | combo x60 |
| Kauã | 10 juggles de 5+ golpes | passar 20 s seguidos sem tocar o chão numa arena | vencer um chefe sem pisar (só golpes aéreos dão dano) |
| Graça | curar 1.000 de vida | 20 críticos do parceiro em zumbi imobilizado | vencer um mapa sem o parceiro cair |
| Damião | 15 contra-ataques | 5 contra-ataques num chefe | arena sem levar dano |
| Dandara | 1 explosão com 5 zumbis | 50 abates por explosão | chefe só com projéteis |
| Socorro | 30 golpes em caídos | uma onda que lança 4 de uma vez | Terremoto com 8 zumbis |
| Cida | 10 arremessos que acertam 2+ | carrinho com 2 zumbis contra a borda | arremessar o mini boss do Ver-o-Peso |
| Biu | arremessar 10 brutamontes | aguentar 30 golpes no bloqueio | vencer a Lapa sem usar a esquiva/bloqueio |
| Tonho | giro com 6 acertos | Sangue quente no máximo por 30 s | Motosserra com 6 abates |
| Seu Chico | 50 acertos na ponta do alcance | 3 zumbis plantados ao mesmo tempo | arena sem tomar dano corpo a corpo |

### 4.5 Sinergias de dupla (líder + parceiro)
- **Assist (H)**: o golpe de assistência do parceiro. Assist acertado **durante um juggle do líder** conta no combo e dá +50% de dano no acerto ("Combo em equipe!").
- **Troca (segurar H)**: o líder vira o parceiro. Quem entra faz o Assist como golpe de entrada. Troca durante o juggle mantém o combo (como o tag do MCI).
- **Afinidade**: pares com bônus passivo quando vão juntos (aparece no Hub, aba Equipe):

| Dupla | Nome | Efeito |
|---|---|---|
| Kauã + Graça | Roda e Reza | Berimbau Chamando também cura 5% do squad |
| Cida + Biu | Ferro-velho | zumbi arremessado pela Cida contra a grade do Biu explode (m 2) |
| Socorro + Dandara | Obra e Festa | Muro de Taipa quebrado por explosão vira chuva de tijolos dobrada |
| Herói + Socorro | Mutirão | Rebatida em zumbi derrubado pela onda de pilão manda 30% mais longe (substitui "Herói + qualquer um": o inicial não tem bônus especial) |
| Damião + Graça | Plantão | contra-ataque do Damião dá 10 de Focus para a Graça |
| Tonho + Seu Chico | Roça | o Espantalho atrai para dentro do giro do Tonho (o giro puxa 2×) |
| Kauã + Dandara | São João | Fogos de artifício pegam zumbis no ar com crítico |
| Cida + Graça | Imobiliza e Ensaca | zumbi imobilizado pela Graça pode ser ensacado pela Cida à distância |

### 4.6 Por que o jogador volta (o ciclo)
1. Vê a silhueta e a dica de onde está o próximo personagem → **vai àquele mapa**.
2. Resgata → **experimenta um kit novo** (cada um joga diferente de verdade: aéreo, armadilha, agarrão...).
3. Desafios e maestria pedem **golpes diferentes** (XP dobrado para golpe ainda não usado).
4. Variantes A/B e modelos de arma **mudam golpes conhecidos** → voltar para testar.
5. As duplas pedem **combinações de personagens** → trocar o parceiro.
6. Raridade e forja dão o "volto mais forte" numérico (o ciclo de fichas de hoje).

---

## 5. Arquitetura técnica

### 5.1 Modelo de dados (`src/data/elenco/`)
```ts
// src/data/elenco/types.ts
export type CharId = 'heroi'|'kaua'|'graca'|'damiao'|'dandara'|'socorro'|'cida'|'biu'|'tonho'|'chico';
export type Slot = 'basic'|'charge'|'sprint'|'unique'|'air'|'dive'|'launch'|'grab'|'dodge'|'spU'|'spI'|'spO'|'assist';
export type Effect = 'push'|'knock'|'launch'|'launchHi'|'juggle'|'spike'|'farFin'|'farCharge'|'farSprint'|'stun'|'pull'|'float'|'sedate'|'burn'|'slow'|'trap'|'bury'|'bag'|'miss';
export interface HitEv { f: number; m: number; reach?: number; around?: number; yTol?: number; both?: boolean; air?: boolean;
  fx: Effect[]; stun?: number; heavy?: boolean; pierce?: number; otg?: boolean; elem?: boolean /* aplica o elemento do modelo */ }
export interface ProjDef { kind: 'reto'|'arco'|'chao'|'persegue'|'bumerangue'|'armadilha'|'orbita'; vx: number; vz?: number; g?: number;
  life: number; pierce?: number; r: number; m: number; fx: Effect[]; explode?: { r: number; m: number; fx: Effect[] }; sprite: string }
export interface MoveDef {
  id: string; slot: Slot; nome: string; desc: string; tags: string[];
  anim: string;                       // nome da anim no rig (art-src) — a arte manda nos tempos (durs) e no deslocamento (move/z)
  cmd: string[];                      // tokens de comando pra UI ('J','+','L' / 'J~')
  hits?: HitEv[]; spawn?: { f: number; proj: ProjDef }[]; hook?: string;   // hook = função de código em kits/<char>.ts (muro, rede, balão...)
  self?: { armor?: [number, number]; ifr?: [number, number]; heal?: number; focus?: number; moveTo?: 'behindTarget' };
  chain?: { next?: string; win: [number, number] };   // janela de emenda do Basic (ms depois do início)
  cancel?: { into: Slot[]; from: number };            // a partir do quadro f pode cancelar em pulo/esquiva/unique
  hold?: { min: number; lvl2?: number; loopAnim?: string; maxT?: number };  // carga/segurar
  cd?: number; focus?: number; charges?: number;
  ai: { use: ('perto'|'linha'|'cercado'|'noAr'|'tonto'|'longe'|'aliadoFerido'|'chefe'|'juggleLider')[]; w: number; range: [number, number] };
  variants?: Record<string, Partial<MoveDef>>;        // id do nó+opção → patch ('n2a', 'n2b')
}
export interface KitDef { basic: MoveDef[]; charge: MoveDef; sprint: MoveDef; unique: MoveDef; air: MoveDef[]; dive: MoveDef; launch: MoveDef;
  grab: { take: MoveDef; pummel: MoveDef; throws: Partial<Record<'f'|'b'|'u'|'d', MoveDef>> }; dodge: MoveDef; doubleJump?: MoveDef;
  specials: [MoveDef, MoveDef, MoveDef]; assist: MoveDef; passive: string }
export interface CharDef { id: CharId; nome: string; oficio: string; genero: 'm'|'f'; rig: string; arquetipo: string;
  stars: { vida: number; forca: number; vel: number; alc: number; focus: number };
  peso: 'leve'|'media'|'pesada'; kit: KitDef | Record<string /* modelo */, KitDef>; // Herói: kit por modelo (bastão/pistola/laser)
  modelos: { id: string; nome: string; elem?: 'faisca'|'brasa'|'lunar'|'peso'; patch?: Record<string, Partial<MoveDef>>; planta: { mapa: string; lunar?: boolean } }[];
  nos: { nv: number; alvo: string; a: string; b: string }[]; passivaEquipe?: Partial<typeof BONUS_RECRUTA>;
  unlock: { mapa: string; gatilho: 'primeira'|'miniBoss'|'vitoria'|'arena'; arena?: number; dica: string };
  desafios: { id: string; nome: string; meta: number; stat: string; tier: 0|1|2 }[]; budget: number /* quadros exclusivos */ }
```
Um arquivo por personagem (`src/data/elenco/kaua.ts`...) e `index.ts` com `ELENCO: Record<CharId, CharDef>`. Os textos do Hub vêm daqui (some `GOLPE_UI`/`MOVES` globais).

### 5.2 Motor data-driven
| Arquivo | Papel |
|---|---|
| `src/expedition/kit.ts` (novo) | `kitOf(f)` (aplica modelo e variantes ao KitDef e guarda o resultado); `resolveInput(w,f,pad)` → `MoveDef` na ordem: verbo do mundo > esquiva > soltura de carga > J+L (unique) > J+K (launch) > corrida+J (sprint) > agarrão > no ar (air[i] / dive / pulo duplo) > basic[i] pela janela `chain`; `startMove(w,f,mv)` (põe `f.mv = {def,t,hitSet}` e a anim); `moveFrame(w,f,fi)` dispara `hits`/`spawn`/`hook`/`self` no quadro. Substitui `startStrike`, as listas `BASIC_ANIMS/FIN_ANIMS/CHARGE_ANIMS` e o `driveManual` de golpes. |
| `src/expedition/moveset.ts` | `meleeHitX` passa a receber `HitEv` (o `HitX` atual vira um subconjunto). Agarrão, arremesso, ondas e `thrownHits` ficam. |
| `src/expedition/ci.ts` | `manualFx` (o `switch` em `mfx`) sai: o efeito vem de `HitEv.fx` (`farFin` → `flingFar('fin')`...). Física, HUD e Focus ficam. Focus por personagem (`stars.focus`), também no parceiro. |
| `src/expedition/proj.ts` (novo) | projéteis genéricos (`ProjDef`): reto, arco, chão, persegue, bumerangue, armadilha, órbita. `shoot`/`fireBeam` de `fighter.ts` viram projéteis do kit do Herói. |
| `src/expedition/status.ts` (novo) | estados no zumbi: sedado, queima, lento, preso (rede/laço), enterrado, ensacado, flutuando, miss. Desenho por overlay. |
| `src/expedition/kits/<char>.ts` (novo) | só os `hook`s exóticos (muro, grade, rede, balão, espantalho, carrinho com zumbis dentro, maca). O resto é dado. |
| `src/expedition/golpes.ts` | vira a biblioteca de FX dos especiais (corte, trovão, esfera, benzedura reaproveitados); a decisão sai daqui e vai para `squadAi.ts`. |
| `src/expedition/manual.ts` | novos atos: `h` (assist/troca: toque × segurar 0,4 s), acorde J+L (`recent('l', CHORD_MS)`), segurar J+L (unique contínuo), K no ar (pulo duplo), ↓/←/↑/→ + J no agarrado. Gamepad: X+B, RT. |
| `src/expedition/fighter.ts` | `makeFighter` lê o `CharDef` (rig, stars, peso); `driveManual` chama `resolveInput`; o resto (dano, reação, pulo) fica. |
| Replay | todo sorteio usa `rnd()` semeado; input de H e J+L entra no log do `replay.ts`. |

### 5.3 IA do parceiro (`src/expedition/squadAi.ts`, novo)
- A cada 0,2 s calcula os sinais: `perto`, `linha` (≥ 2 na faixa), `cercado`, `noAr` (alvo no ar), `tonto`, `longe`, `aliadoFerido` (< 55%), `chefe`, `juggleLider` (o líder está fazendo juggle), `focus ≥ custo`.
- Pontuação de cada `MoveDef` do kit = `ai.w × (sinais que batem com ai.use) × alcance ok × recarga ok`, sem repetir o mesmo golpe 3× (regra atual de `pick`). Emenda de verdade: basic → launch → air[...] quando o alvo sobe, igual ao `chainAfter`.
- O parceiro gasta o próprio Focus nos especiais (o líder não paga por ele). A Graça prioriza Adrenalina quando o líder tem ≥ 30 de Focus e um O disponível.
- O Assist (H) força o parceiro a usar `kit.assist` no alvo do líder, mesmo no meio de outro golpe (cancela).
- Personalidade por arquétipo (distância preferida: Seu Chico e Dandara ficam a 60–120; Biu e Tonho colam).
- `chooseClose`/`chooseApproach` atuais saem, e os testes de `moveset.test.ts` migram para `squadAi.test.ts`.

### 5.4 Arte: animação única sem estourar o cache
- **Base compartilhada por esqueleto** (`moveset.js` `kit()` reduzido a locomoção e reação): idle, walk, run, guard, jumpUp/jumpFall/land, hurt, hurtPush, launched, fall, getup, victory. São ~60 quadros por rig, gerados no corpo de cada rig (corpo diferente = quadro diferente), mas **sem trabalho de animação novo**.
- **Ataques exclusivos** em cada rig (`capo.js`, `enfe.js`...), declarados como hoje (`n`, `dur`, `move`, `z`, `kf:1`, `hitsx` opcional; o motor passa a ler o `MoveDef`). Orçamento de **≤ 150 quadros exclusivos** por personagem (o kit típico das tabelas dá 110–140). Todo golpe novo usa `kf:1` (só poses-chave).
- **Overlays em tempo de execução, não assados**: elemento do modelo (faísca/brasa/lunar), auras (Fúria, Forja Rubra), props grandes (muro, grade, rede, carrinho, maca, balão, tronco) e projéteis. A arte exporta por quadro um trilho `tip` ([x,y] da ponta da ferramenta) e `hand`, e o motor ancora ali. Assim o modelo e a variante **não multiplicam quadros**.
- **Modelo na chave**: a paleta e a forma da ferramenta do modelo entram na chave do quadro (`f|char|modelo|tier|anim|fi`), mas **só o modelo equipado** é aquecido.
- **Aquecimento** (`warm.ts`): só o **líder e o parceiro escolhidos**. T_NOW: idle, walk, run, guard, basic[], jump (~50 q por personagem); T_SOON: charge, sprint, unique, launch, air, dive, dodge, grab; T_NEXT: specials, assist, vitória. O IndexedDB (`frameStore`) persiste entre sessões. A troca (H) já tem os dois aquecidos.
- **Hub**: a prévia gera só o golpe selecionado (o `GolpePreview` atual, na escala SK = 1,25, com as mesmas chaves da expedição) e preaquece o kit do personagem em foco no ocioso.
- **Vigia ≤ 900**: zero anim nova. Tirar `acender` e as poses de abrigo do `fighterJobs` do Vigia. O kit 2.6 só usa anims existentes. Fase 4 (opcional): portar o Vigia para o pipeline genérico (`PIX.cache` + frameStore como os outros) e liberar o teto.
- O orçamento é verificado em teste (seção 6): quadros exclusivos por personagem ≤ `budget`; Vigia ≤ 900.

### 5.5 UI do Hub
- **Elenco** (aba nova ou dentro de Equipe): grade de 10 cartas (retrato, arquétipo em 1 linha, maestria, nível); bloqueados como silhueta com a dica do mapa. Escolher líder / parceiro; mostra a afinidade da dupla.
- **Golpes** (reescrita de `ui/hub/golpes.ts`): kit do personagem em foco agrupado pela taxonomia (Basic, Charge, Sprinting, Unique, Air, Launch, Agarrão, Esquiva, Specials, Assist, Passiva), com chips de tecla (`cmd`), tags e prévia animada (`GolpePreview` com `PreviewId = 'char.move'`, reação do Errante lida de `HitEv.fx`). Nós A/B lado a lado, e a prévia troca ao passar o mouse. Upar especiais.
- **Arsenal**: a arma assinatura (raridade, força, 4 modelos com efeito e onde achar a planta).
- **Desafios/Maestria**: no painel do personagem e no Diário.

### 5.6 Save (v4, sem migração: save fora do formato = jogo novo)
```ts
interface CharSave { lv: number; xp: number; maestria: { xp: number; rank: 0|1|2|3|4 }; attrs: MemberAttrs; skin: string;
  esp: Partial<Record<string /* move id */, number>>;        // nível dos especiais
  nos: Record<number /* índice do nó */, 'a'|'b'|null>;      // variantes liberadas/escolhidas (null = liberado, sem escolha)
  arma: { modelo: string; modelos: string[]; tier: Tier; nv: number }; // Herói: arma por modelo → armas: Record<modelo, {tier,nv}>
  projetos: number; plantas: string[]; desafios: Record<string, number | 'feito' | 'resgatado'> }
GameState v4: + elenco: Partial<Record<CharId, CharSave>>  // presença = desbloqueado
              lider: CharId; parceiro: CharId | null
              − recs, golpes, armas, equip, projetos, projetosQtd, heroLv, heroXp (vão pra elenco.heroi)
```
`firestore.rules` precisa da forma nova (dono dos arquivos de serviço).

---

## 6. Plano de implementação

Regra: cada fase tem **donos exclusivos de arquivos**; ninguém edita arquivo de outro dono na mesma fase. Modelos: opus para arte e motor; sonnet para dados, UI simples, docs e testes; haiku para tarefas braçais (planilhas de frames, prints).

### Fase 0: contrato (1 agente opus, curto)
- Donos: `src/data/elenco/types.ts`, `src/data/elenco/index.ts` (stubs), `src/game/state.ts` (v4), `src/expedition/types.ts` (`TeamMember` com `charId`).
- Pronto: `npm run typecheck` passa; `tests/elenco.schema.test.ts` valida os stubs.

### Fase 1: vertical slice com 3 personagens completos (Herói, Kauã, Graça), em paralelo

| Trilha | Dono (arquivos exclusivos) | Entrega |
|---|---|---|
| A Motor (opus) | `expedition/kit.ts`, `proj.ts`, `status.ts`, `fighter.ts`, `ci.ts`, `moveset.ts`, `manual.ts`, `golpes.ts`, `kits/graca.ts` | resolveInput, startMove, HitEv, projéteis, estados, J+L, H assist/troca, pulo duplo, arremessos por direção |
| B Arte Herói (opus) | `art-src/shared/heroi.js`, `art-src/shared/moveset.js` (separa base e kit) | anims N do 2.3 (spCorte, spTrovao, spEsfera, throwBack), trilhos tip/hand |
| C Arte Kauã (opus) | `art-src/hub/capo.js` | ~22 anims N do 2.4 |
| D Arte Graça (opus) | `art-src/hub/enfe.js` | anims N do 2.5 + prop maca (overlay) |
| E Dados (sonnet) | `src/data/elenco/heroi.ts`, `kaua.ts`, `graca.ts`, `src/data/balance.ts` (seção ELENCO) | MoveDef completos, modelos, nós, desafios, preços |
| F UI Hub (sonnet → opus na prévia) | `ui/hub/golpes.ts`, `golpePreview.ts`, `ui/hub/elenco.ts` (novo), `ui/hub/arsenal*` | aba Elenco, Golpes por taxonomia, A/B, modelos |
| G IA (opus) | `expedition/squadAi.ts` | parceiro usando o kit, assist |
| H Testes (sonnet) | `tests/kit.*.test.ts`, `trabalho/e2e/kit-*.mjs` | ver abaixo |
| I Aquecimento (opus, depois de A) | `expedition/warm.ts` | jobs por CharDef, prioridades, só líder e parceiro |

Critério de pronto da fase 1: os 3 personagens jogáveis de ponta a ponta (Hub → expedição Marco Zero → resultado), cada golpe das tabelas 2.3–2.5 funcionando com o teclado, prévia no Hub, IA usando o kit, 60 fps no preset padrão, nenhum quadro faltando depois do aquecimento, e o print de cada golpe em `jogo/prints/elenco/<char>/`.

### Fase 2: os outros 7 personagens (em paralelo, um agente opus de arte e um sonnet de dados por personagem)
- Donos: `art-src/hub/<rig>.js` + `src/data/elenco/<char>.ts` + `src/expedition/kits/<char>.ts` por personagem. Dandara = `art-src/hub/fogueteira.js` (novo, sobre `recruta_base`) + registro em `src/art/sprites.ts` (dono: trilha da Dandara).
- Damião: só dados e hooks (zero arte nova) + tirar `acender` do aquecimento (dono: trilha I).
- Motor (trilha A) fica de plantão para efeitos que faltarem (`wallSplat`, `float`, `bag`).

### Fase 3: progressão
- Donos: `game/encounters.ts` (resgate com roteiro), `game/elenco.ts` (novo: XP, maestria, nós, modelos, desafios), `game/weapons.ts` (arma assinatura), `data/market.ts`, `game/rewards.ts`, `data/conquistas.ts`, `tools/balanceSim.ts` (simular a economia nova: modelos, nós e especiais por personagem cabendo em 1–3 compras por volta ao Hub).
- Afinidades de dupla e Troca no motor (trilha A).

### Fase 4: polimento
- Vigia no pipeline genérico (opcional), balanceamento por personagem com o simulador e jogada humana, sons e telas de desbloqueio.

### Testes e critérios
**Vitest (`npm test`)**
- `elenco.schema.test.ts`: todo `MoveDef.anim` existe no rig (manifesto de anims gerado pelo `npm run art`); `HitEv.f < n`; o kit cobre todos os slots da taxonomia; 3 especiais; custo de Focus 30/30/60; `budget` ≤ 150 quadros exclusivos; Vigia ≤ 900 entradas de pose.
- `kit.input.test.ts`: acordes J+L e J+K dentro de 100 ms, soltura de carga nível 1 e 2, H toque × segurar, pulo duplo só no Kauã, arremesso por direção.
- `kit.effects.test.ts` (mundo de mentira, como o `ci.test.ts`): cada `Effect` (sedate, burn, float, bury, bag, trap, miss, wallSplat, otg) aplica e expira; armadura não interrompe; invencibilidade da esquiva; `moveTo:'behindTarget'` do Aú.
- `squadAi.test.ts`: num cenário roteado, o parceiro usa cada `ai.use` (no ar → air, cercado → giro, aliado ferido → Benzedura); nunca 3 iguais seguidos; assist cancela.
- `elenco.progressao.test.ts`: custos dos nós, modelos e especiais; maestria → multiplicador; nível de chegada = maior − 3; desbloqueio com roteiro garantido até o resgate.
- `replay.test.ts`: expedição com H e J+L reproduz igual.

**E2E (puppeteer, `trabalho/e2e/kit-<char>.mjs` sobre `trabalho/scripts/lib/common.mjs`, contra `vite preview`)**
- Para **cada golpe**: entrar na expedição com `?inicio=` numa arena de Errantes, alimentar a tecla pelo `pad.feed`, verificar em `w.mvLog` `m:<char>.<move>` e o efeito esperado (`e:lancador`, `e:longe:charge`, `e:sedado`...), print em tira (`prints/elenco/<char>/<move>.png`).
- Por personagem: 3 min com o parceiro IA. Todo golpe com `ai.w > 0` usado ao menos 1×, sem `pk === 'wait'` acima de 4 quadros seguidos no líder depois do aquecimento, fps ≥ 55.

**Definição de pronto de um personagem**: tabela do kit 100% implementada · schema e E2E verdes · prévia de todos os golpes no Hub · desafios e modelos com dados · orçamento de quadros respeitado · revisão visual comparando com os quadros do MCI (`quadros_v2_*`: antecipação clara, smear de 1 quadro, impacto esticado).

---

## 7. Contrato fase 0 — implementado (2026-11-26)

Entrada das trilhas de arte, motor, UI, IA e progressão. `npx tsc --noEmit -p .` e `npx vitest run` verdes (exceto `passista.test.ts`, intermitente e de outra trilha).

### 7.1 Arquivos
| Caminho | O que é |
|---|---|
| `src/data/elenco/types.ts` | `CharId`, `CHAR_IDS`, `CHAR_INICIAL`, `Slot`, `Effect`/`EFFECTS`, `HitEv`, `ProjDef`/`ProjKind`, `AiHint`/`AiSinal`, `Ctx`, `MoveDef`, `KitDef`, `ModeloDef`, `WeaponSigDef`, `NoDef`, `DesafioDef`, `SkinDef`/`SkinUnlock`, `UnlockDef`, `AnimDef`, `Stars`, `CharDef`, `MaestriaDef`, `DuplaDef` |
| `src/data/elenco/build.ts` | atalhos `mv`, `hit`, `ai`, `cadeia` (liga `chain.next`), `CMD` (comandos padrão), `SP_FOCUS` |
| `src/data/elenco/shared.ts` | `BASE_COMPARTILHADA`, catálogo `R` de anims existentes, `VIGIA_ANIMS_EXISTENTES` (teto 900), `MAESTRIA`, `DUPLAS` |
| `src/data/elenco/<char>.ts` | `heroi kaua graca damiao dandara socorro cida biu tonho chico`: kit completo, arma (4 modelos), 6 nós A/B, 6 desafios (3/2/1), 4 skins, recrutamento, catálogo de anims, `budget` |
| `src/data/elenco/index.ts` | `ELENCO`, `ORDEM_MAPAS`, `recrutasDoMapa(mapa)`, `isCharId` |
| `src/data/elenco/resolve.ts` | `movesOf(kit)`, `resolveKit(def, modelo?, escolhas?)` (kit + `kit`/`patch` do modelo + `variants['n<i>a|b']`) |
| `src/data/elenco/validate.ts` | `validarChar`, `validarElenco`, `quadrosDoKit`, `BUDGET_MAX = 150`, `NOS_NIVEIS` |
| `src/data/balance.ts` (fim, seção ELENCO) | recrutamento (`recrutaChanceChefe`, `RECRUTA_PESOS`, `RECRUTA_*`, pity), `PESO_ARMA`, `MODELO_PRECO`, `PLANTA_*`, `SUCATA_*`, `ESPECIAL_*`/`especialCusto`, `NO_NIVEIS`/`NO_PRECO`, `MAESTRIA_XP_*`, `ESTRELA_PASSO`/`estrelaMul`, `ASSIST_CD`, `TROCA_*`, `ACORDE_MS`, `CARGA_*` |
| `src/game/state.ts` | save **v4**: `SaveV4`, `CharSave`, `ArmaSave`, `LegadoSave`, `GameState = SaveV4 + LegadoView`, `novoSave`, `normalizarSave`, `migrate` (só v4; resto = jogo novo), `snapshot`, `liderChar`/`parceiroChar` |
| `src/game/elenco.ts` | `novoCharSave`, `normalizarChar`/`normalizarElenco`, `especiaisDoNivel`, `nivelChegada`, `recrutaDoChefe`, `maestriaMul`, `rankDoXp` |
| `src/game/elencoCompat.ts` | **camada de compatibilidade**: `paraSave(GameState) → SaveV4`, `comLegado(SaveV4) → GameState`, `TIPO_CHAR`/`CHAR_TIPO`, `idLegado` |
| `firestore.rules` | forma do v4 (`elenco` com chaves CharId, `lider`/`parceiro` CharId, `recrutaPity`, `legado`; recusa `recs/armas/equip/heroLv/golpes` no topo). Sem deploy. |
| `tests/elenco.schema.test.ts`, `tests/elenco.save.test.ts`, `tests/migracao.test.ts` (reescrito p/ v4) | schema, orçamento, Vigia, recrutamento, maestria, duplas, CharSave, chance/pity, save v4 |

### 7.2 Tipos finais (resumo; a fonte é o código)
- `MoveDef { id, slot, nome, desc, tags, anim, cmd, ms?[ant,ativo,rec], hits?: HitEv[], spawn?: {f, proj}[], hook?, self?{armor, ifr, ifrProj, heal, focus, moveTo, dx, dy, block}, chain?{next, win}, cancel?{into, from}, hold?{min, lvl2, loopAnim, maxT}, cd?, focus?, charges?, ai{use, w, range}, variants? }`.
- `HitEv { f, m, fx, reach?, around?, yTol?, both?, air?, stun?, dur?, heavy?, pierce?, otg?, elem?, tick? }` — `f` = índice do quadro na anim do golpe (validado `< q`).
- `KitDef { basic[3–5], charge, sprint, unique, air[1–4], dive, launch, doubleJump?, grab{take, takeAir?, pummel, throws{f,b,u,d}}, dodge, specials[U,I,O], assist, extras?, passive{nome, desc} }`. `extras` = golpes de emenda (Rabo de arraia, contra-ataque "PARADO!", detonar bomba, arremesso de lata, contra-marretada).
- Slots `doubleJump`, `grabTake`, `grabPummel`, `throw`, `extra` foram explicitados (o doc tinha só `grab`). Efeitos além do doc: `bounce`, `wallSplat`, `behind`, `crit`, `heal`, `focus`, `revive`, `grabInto`.
- Variantes: o nó `i` de `CharDef.nos` aponta `alvo` (id do golpe) e o patch fica em `MoveDef.variants['n<i>a' | 'n<i>b']`.
- `CharSave { lv, xp, maestria{xp, rank}, attrs, skin, skins, tom?, apelido?, visual?, esp, espEq, nos, arma{modelo, modelos, tier, nv, porModelo?}, projetos, plantas, desafios }`. `SaveV4 { …, inicial, elenco, lider: CharId, parceiro: CharId|null, recrutaPity, legado? }`.
- Contexto de comando (`chao`/`ar`/`agarrado`/`global`) vem do slot; o validador proíbe dois comandos iguais no mesmo contexto (cadeias de Basic/aéreo contam uma vez).

### 7.3 Animações por personagem (entrada da arte)
Orçamento = soma dos quadros **distintos** que o kit resolvido usa (R e N), fora a base; por modelo de arma (só o modelo equipado é aquecido). `*` = R retocada. N = a trilha de arte produz (todas `kf:1`).

| Personagem | Recrutamento | **Novas (N), quadros** | Reaproveitadas (R), quadros | Σ N | Quadros por modelo (≤ 150) |
|---|---|---|---|---|---|
| **Herói** `heroi` · rig `heroi` | inicial | `throwBack` 6, `spCorte` 8, `spTrovao` 8, `spEsfera` 10 | `atkH` 8, `atkV` 9, `atkS` 7, `atkFin` 9, `chargeHold` 4, `dash` 7, `airAtk` 5, `dive` 8, `launcher` 6, `grab` 7, `throw` 8, `roll` 6, `sigRebatida` 9, `sigEstocadas` 9, `sigChuteTiro` 9, `sigLamina` 8, `shoot` 6, `shoot2` 8, `charge` 6, `burst` 8 | 32 | bastao 134 · pistola 132 · laser 134 · facao_lunar 134 |
| **Kauã Gingado** `kaua` · rig `capo` | marco_zero #1 (meio) | `gArmada` 6, `gQueixada` 6, `gPonteira` 6, `gMeiaLua` 6, `bencao` 7, `rasteiraRun` 6, `airChapeu` 5, `airArmada` 5, `airParafuso` 5, `mortal` 5, `pisao` 6, `compasso` 7, `tesoura` 7, `tesouraAr` 7, `tesouraSolta` 6, `cocorinha` 4, `raboArraia` 6, `berimbau` 6, `spParafuso` 10 | `martelo` 7, `au` 8, `chargeHold` 4 | 116 | pes 135 · guizos 135 · corda 135 · abada_lunar 135 |
| **Graça** `graca` · rig `enfe` | marco_zero #2 (chefe) | `desfibHold` 4, `desfibRel` 6, `maca` 6, `imobiliza` 6, `sidestep` 4, `spBenze` 8, `spAdren` 6, `spPlantao` 10, `assistKit` 5 | `atkH` 8, `atkV` 9, `atkS` 7, `atkFin` 9, `sigSedativo` 8, `airAtk`* 5, `dive` 8, `throw` 8, `launcher` 6 | 55 | maleta 123 · choque 123 · seringa 123 · kit_lunar 123 |
| **Seu Damião** `damiao` · rig `vigia` | olinda #1 (meio) | — (zero anim nova) | `atkH` 8, `atkV` 9, `atkS` 7, `atkFin` 9, `sigJoelho` 8, `chargeHold` 4, `sigOmbro` 7, `comboB` 11, `air` 6, `dive` 8, `launcher` 6, `grab` 7, `throw` 8, `roll` 6, `special` 7 | 0 | cassetete 111 · choque 111 · lanterna 111 · cassetete_lunar 111 |
| **Dandara Fogueteira** `dandara` · rig `fogueteira` | olinda #2 (chefe) | `fChute` 5, `fCotovelo` 5, `fEstalo` 5, `rojaoHold` 3, `rojaoRel` 6, `buscape` 5, `plantar` 6, `airChuvinha` 5, `traquePouso` 5, `rodinha` 6, `amarra` 7, `fumaca` 4, `spFogos` 8, `spQuadrilha` 6, `spBalao` 10 | `throw` 8 | 86 | bombinhas 94 · caruaru 94 · polvora_molhada 94 · polvora_lunar 94 |
| **Dona Socorro** `socorro` · rig `pedreira` | pelourinho #1 (meio) | `arrasta` 6, `alavanca` 6, `ombro` 6, `arremessoCimento` 7, `spMuro` 8, `spTerremoto` 8, `spDesaba` 10 | `atkH`* 8, `atkV`* 9, `atkS`* 7, `sigOnda` 9, `sigGancho` 8, `chargeHold` 4, `airAtk`* 5, `dive`* 8, `roll` 6 | 51 | picareta 115 · marreta_pedra 115 · picareta_longa 115 · picareta_lunar 115 |
| **Cida Gancho** `cida` · rig `cata` | veropeso #1 (meio) | `ganchoTras` 7, `carrinho` 6, `laco` 7, `suplexAr` 7, `grabCida` 6, `suplex` 8, `jogaCima` 6, `ensaca` 8, `arremessoLata` 5, `spLatas` 7, `spRede` 7, `spMontanha` 10 | `sigEstocadas` 9, `sigFisgada` 8, `dive` 8, `launcher`* 6, `throw` 8, `roll` 6, `chargeHold` 4 | 84 | vergalhao 133 · acougue 133 · arame 133 · gancho_lunar 133 |
| **Biu Faísca** `biu` · rig `serralheiro` | lapa #1 (chefe) | `trator` 6, `macarico` 4, `prensa` 6, `arremBigorna` 7, `bloqueio` 3, `spFaiscas` 8, `spPortao` 8, `spForja` 8 | `atkH`* 8, `atkV`* 9, `sigBigorna` 8, `sigFaisca` 9, `chargeHold` 4, `airAtk`* 5, `dive` 8 | 50 | marreta 101 · forja 101 · dupla 101 · marreta_lunar 101 |
| **Tonho Machado** `tonho` · rig `lenhador` | amazonia #1 (meio) | `machadaRapida` 6, `toraChute` 5, `airMachado` 5, `giraGira` 8, `spMadeira` 8, `spFuria` 6, `spSerra` 10 | `atkH`* 8, `atkV`* 9, `sigRacha` 9, `sigGiro` 10, `chargeHold` 4, `dive` 8, `launcher`* 6, `throw` 8, `backstep` 5 | 48 | machado 115 · duas_laminas 115 · cabo_longo 115 · machado_lunar 115 |
| **Seu Chico** `chico` · rig `agri` | pantanal #1 (chefe) | `arado` 6, `jerimum` 6, `airEnxada` 5, `plantarZumbi` 7, `saltoVara` 5, `spMilho` 7, `spEspantalho` 6, `spColheita` 10 | `atkH` 8, `atkV` 9, `atkS` 7, `atkFin` 9, `sigCapina` 10, `chargeHold` 4, `dive` 8, `sigTerra` 8, `throw` 8 | 52 | enxada 123 · foice 123 · ancinho 123 · enxada_lunar 123 |

Base compartilhada (todos os rigs, fora do orçamento): `idle` 8, `walk` 8, `run` 8, `guard` 8, `jumpUp` 3, `jumpFall` 3, `land` 3, `hurt` 4, `hurtPush` 5, `launched` 7, `fall` 7, `getup` 6, `victory` 8 = 78 quadros.
Seu Damião: só anims que já existem no `vigia.js` (validado contra `VIGIA_ANIMS_EXISTENTES`); tirar `acender` do aquecimento dele (trilha I). Dandara: rig novo `art-src/hub/fogueteira.js` sobre `recruta_base` (só `throw` vem do kit compartilhado). Os quadros de R foram lidos de `moveset.js`/`strikes.js`/`vigia.js`/`heroi.js`/`capo.js` de hoje; a arte confirma em cada rig (quando `npm run art` gerar o manifesto de anims, o teste passa a comparar com ele).
Nomes de projétil/overlay (`ProjDef.sprite`): `tiro feixe rojao buscape bomba estrelinha fogos anelFogos latinha zumbiArremessado bloco tora machado jerimum pipoca`. Hooks (props/efeitos de código em `expedition/kits/<char>.ts`): `rodaLaco maca curaSquad adrenalina plantao kitCura guardaContra coneLuz tresApitos bombaViva balao detonar rachadura muro carrinho saco coleta rede grade forjaRubra tronco furia sulco espantalho`.

### 7.4 Compatibilidade (o que cada fase troca)
O save gravado é o v4 puro. Em memória o `GameState` ainda tem a visão antiga (`hero, heroLv, heroXp, recs, atributos, armas, equip, golpes, projetos, projetosQtd`, `lider`/`parceiro` como `'hero'`|CharId), derivada por `comLegado` e lida de volta por `paraSave` a cada `save()`. Regras da ponte: ofício antigo → personagem (`TIPO_CHAR`; dois do mesmo ofício viram um), nota → rank de maestria (só sobe), arma equipada → raridade/força da arma assinatura (no inicial a família vira o modelo), nível/XP sobem pelo maior; inventário da Oficina antiga, golpes globais e projetos por família ficam em `save.legado`. Dandara não tem ofício antigo: existe só em `s.elenco` (a UI antiga não a mostra). Um recruta sorteado no meio da sessão aparece com nome/id antigos até recarregar (no save já vira o personagem).
- **Fase 1 – motor (trilha A)**: `TeamMember` (`src/expedition/types.ts`) e `game/team.ts` passam a levar `charId` e o kit (`resolveKit`); trocar `nota` por `maestriaMul(rank)` × `estrelaMul`; ler `CharSave.arma` em vez de `equipped()`.
- **Fase 1 – UI (trilha F)**: Hub (Golpes, Ficha, Equipe, Arsenal, Visual com as 4 skins) lê/escreve `s.elenco[liderChar(s)]` e usa `liderChar/parceiroChar`; ao terminar, a UI não usa mais `s.recs`, `s.hero` (vira `elenco.heroi.apelido/visual`), `s.golpes`, `s.armas/equip`, `s.atributos`.
- **Fase 3 – progressão**: `game/encounters.ts` deixa de sortear recrutas (só pets); recrutamento pelo chefe com `recrutaDoChefe` + `recrutaChanceChefe` + `recrutaPity` (HUD ao vivo e resultado com `fatores`); `game/rewards.ts` (XP por personagem, projeto do líder, sucata), `game/weapons.ts` (arma assinatura por `PESO_ARMA`/`MODELO_PRECO`), `game/golpes.ts` (especiais exclusivos com `especialCusto`), `game/atributos.ts` (attrs em `CharSave`), `data/conquistas.ts` (desafios por personagem). Quando nenhum consumidor restar: apagar `LegadoView`, `LegadoSave`, `elencoCompat.ts`, `Recruit`/`WeaponItem`/`MemberGolpes` e as chaves `legado` das rules.
- **Trilha I (aquecimento)**: jobs por `CharDef.anims` + `BASE_COMPARTILHADA`, só líder e parceiro, só o modelo equipado.

