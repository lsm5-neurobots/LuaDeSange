# DESIGN — Mapas curtos e densos (Lua de Sangue)

Pedido (2026-11-26): "os mapas estão grandes, com poucos desafios de verdade, repetitivo e monótono". Referência: Marvel
Cosmic Invasion (fases curtas, cada tela com uma ideia nova).

- **Contrato:** `src/data/maps/encontros.ts` (`Arena`, `Onda`, `Perigo`, `EliteMod`, `Desafio`, `SalaSecreta`, `MapaRedesenho`, `PAPEL_ZUMBI`). `Arena.gimmick` aceita um id ou uma **lista** de ids
  (todos rodam juntos, na ordem da lista; `gimmicksDaArena` lê os dois formatos). Hoje cada arena usa um só.
- **Dados:** os campos `rota`, `areasRota`, `ideia`, `desafios` e `secretas` em `src/data/maps/<mapa>.ts`. O `ondas` antigo continua lá
  só por compatibilidade: quando o mapa tem `rota`, ela substitui `ondas`.
- **Motor:** `src/expedition/encontros/**` (tipos e perigos) e `src/expedition/gimmicks/**` (a ideia de cada mapa).
- **Balanceamento:** `src/data/balance.ts` (ESCALA, LOOT_MAPA, ELITE_MUL) e o simulador `tools/balanceSim.ts`, que já entende rota.

---

## 1. Princípios

1. **Duração.** Uma expedição completa leva de 3 a 5 min de luta, mais ~1 min de vasculhar e baú: são **6 arenas + chefe**
   em **7 áreas** do cenário (`areasRota`), e as outras áreas ficam de fora. Entre uma arena e outra a caminhada é curta,
   sem escaramuças nem trechos vazios. No simulador, uma vitória dura 5–7 min (ele conta todo tempo morto).
2. **Ritmo de tensão e alívio.** A arena 1 é leve e ensina. Da 2 à 4 a pressão cresce, e o mini-chefe (`elite`) é o
   primeiro pico, entre a 2ª e a 4ª arena. A 5 dá um respiro com um objetivo diferente (ninhos ou perseguição), a 6 é o
   segundo pico (sobreviver, defender ou o gimmick no máximo) e o chefe fecha. Depois de toda arena há 1–2 s de calma,
   com loot magnético e baú/vasculhar por perto.
3. **Nunca dois tipos iguais seguidos.** Cada mapa usa 6 tipos diferentes nas 6 arenas antes do chefe (`horda`, `perigo`,
   `defender`, `sobreviver`, `ninhos`, `perseguicao`, `elite`).
4. **Toda arena traz uma coisa nova:** um zumbi novo, um perigo novo ou a escalada de um que já apareceu (o trio passa de
   novo, mas agora com um gerador para defender; a maré volta no cais do chefe).
5. **Uma ideia por mapa (gimmick).** O gimmick aparece cedo (arena 1–4), volta mais forte numa segunda arena e às vezes no
   chefe. O cenário fere **zumbis e squad**: o jogador precisa atrair a horda para o perigo.
6. **Curva de papéis.** Toda onda mistura papéis (`PAPEL_ZUMBI`) para obrigar golpes variados:
   - **escudo/tanque** (Blindado, Açaizeiro, Garimpeiro, Baiana): pedem agarrão, golpe por trás ou lançador;
   - **cuspidor/ranged** (Cuspidor, Peixeiro, Barqueiro, Garçom, Seringueiro): pedem avanço ou projétil;
   - **explosivo** (Barrigudo): pede distância ou arremesso no grupo;
   - **agarrador** (Rastejante, Estalador, Peão, Açaizeiro): pede atenção ao chão e esquiva;
   - **rápido** (Corredor, Saltador, Frevista, Malandro, Queixada, Tuiuiú, Ariranha, Piranha): pede juggle e golpe de área;
   - **suporte** (Gritador, Percussionista, Seresteiro, Grafiteiro, Bugio): é o alvo prioritário.

   Arena 1: 2 papéis. Arenas 2–3: 3 papéis. A partir da 4: 4 papéis, mais um elite.
7. **Elites (`Onda.elite`) só da 3ª arena em diante**, no máximo uma por onda. O mod é aplicado ao 1º zumbi comum da onda.
   Os números ficam em `balance.ts → ELITE_MUL`, que espelha `expedition/encontros/eliteMod.ts`. O elite solta
   `LootMapa.avulso × 0,6` em fichas.
8. **Zumbis.** Só entram ids que existem em `src/data/zombies.ts`, e a progressão de cada mapa é mantida (a estreia
   continua no mesmo mapa). Quem aparece em vários mapas usa sempre o mesmo id e nome (Blindado, Barqueiro, Piranha e o
   Vendedor de Fitas como substituto). Mapas com arte pendente usam `onda()`/`z1()` com substituto do mesmo porte.
9. **Chefe.** A arena do chefe continua com a missão do recrutamento (`recrutaChanceChefe`), sem mudança.
10. **Desafios (3 por mapa).** São opcionais e pagam o prêmio **só na 1ª vez** (por save). Cada mapa tem um desafio de
    gimmick, um de habilidade (combo, sem dano, elite sem dano ou tempo) e um de squad ou exploração (sem cair, recruta
    vivo ou salas secretas).
11. **Salas secretas (2 por mapa).** A entrada fica no cenário e é aberta pelo golpe-assinatura de um personagem
    específico (`abre.char`). Salas de mapas antigos pedem personagens de mapas novos: assim o jogador tem motivo para
    voltar com o elenco maior. O baú é único por save, e algumas salas têm uma horda curta antes.

### Tipos de encontro (resumo do contrato)

| tipo | objetivo | tempo médio |
|---|---|---|
| `horda` | matar todas as ondas | 25–35 s |
| `perigo` | horda numa arena com perigo/gimmick | 35–45 s |
| `defender` | proteger um alvo com vida (barricada, sobrevivente ou gerador); perde a arena se ele cair | 40–50 s |
| `sobreviver` | aguentar `dur` s com no máximo `maxVivos` zumbis vivos | `dur` (30–40 s) |
| `ninhos` | quebrar N focos que geram zumbis | 35–45 s |
| `perseguicao` | derrubar o ladrão antes de `tempo` s (prêmio: fichas, fragmento ou projeto) | 20–25 s |
| `elite` | mini-chefe com golpe legível e escolta | 45–60 s |
| `chefe` | chefe + missão do recruta | 60–90 s |

### Gimmicks (ids registrados em `src/expedition/gimmicks`)

Cada gimmick conta usos com `g.usar()` (vira `gimmickUsos`, a métrica do desafio `usarGimmick`). Câmera fixa (trava no ponto
da arena): arenas com o perigo `plataformaMovel` ou com `lapa_bonde`/`amazonia_canoa` (mz6, la6, am3).

| id | mapa | o que faz | conta como uso | arenas |
|---|---|---|---|---|
| `marco_zero_carros` | Marco Zero | carros batidos em chamas: golpe do squad ou zumbi arremessado neles acende (aviso de 1 s) e explodem em área, ferindo zumbis (muito) e squad (pouco), encadeando em carros e postes vizinhos; postes de concreto tombam numa faixa avisada e derrubam quem estiver nela | cada carro que explode e cada poste que tomba | mz1, mz4 |
| `olinda_ladeira` | Olinda | barris pintados e zumbis foliões descem a ladeira rolando numa faixa avisada 1 s antes e derrubam squad e zumbis; golpear o rolante o devolve mais rápido, e aí ele só derruba zumbis | cada rolante que derruba ao menos um zumbi | ol2, ol6 |
| `olinda_bonecos` | Olinda | bonecos gigantes caídos viram arma: J perto de um pega, e cada J é um giro largo (6 golpes, depois o boneco se desmancha); sem boneco na rua, outro tomba após 12 s com faixa avisada e derruba quem estiver embaixo | cada golpe de boneco que acerta zumbi | ol4, olc |
| `pelourinho_trio` | Pelourinho | um trio elétrico desgovernado cruza a arena numa faixa avisada 1 s antes (luz e grave) e varre tudo; caixas de som caídas (e as que despencam do trio) são chutadas e deslizam derrubando zumbis | cada passagem do trio que acerta zumbi e cada caixa chutada que acerta zumbi | pe4, pe6 |
| `veropeso_mare` | Ver-o-Peso | a maré sobe em ciclos (aviso, sobe, cheia de 6 s, desce) e encolhe o chão pela faixa de baixo; na água todos ficam lentos e tomam dano leve; caixotes de peixe boiando protegem e dão fichas ou cura. **Assume o perigo `mare`** da arena (não sobem duas águas) | cada zumbi que afunda na água (arremessado ou derrubado) | vp4, vp5, vpc |
| `lapa_bonde` | Lapa | a luta é em cima do bonde em movimento (borda derruba, via `plataformaMovel`); um fio da catenária passa numa faixa avisada e eletrocuta quem estiver no chão (pular ou esquivar passa); zumbis entram pendurados no estribo ou saltando dos postes. **Assume o perigo `poste`**. Câmera fixa | zumbi eletrocutado e zumbi golpeado no estribo que cai do bonde | la6 |
| `amazonia_canoa` | Amazônia | luta numa balsa descendo o rio: as pontas são água aberta; zumbis chegam em canoas e pulam para a balsa; o balanço periódico vem do perigo `plataformaMovel`; troncos à deriva varrem uma faixa avisada. Câmera fixa | zumbi que cai no rio e se afoga e zumbi derrubado por tronco | am3 |
| `amazonia_lama` | Amazônia | poças de lama deixam lento quem pisa e mudam de lugar a cada tanto (borbulham 1 s antes); zumbi que cai na lama atola ~2,5 s, fácil de agarrar. Reaproveita as poças do perigo `lama` quando a arena o tem | cada zumbi que atola | am4, am6 |
| `pantanal_enchente` | Pantanal | ondas de enchente periódicas, avisadas 1 s antes, empurram e derrubam quem está no chão; quem fica em lugar alto (montinho, cupinzeiro, pallet) ou no ar está a salvo. **Assume o perigo `enchente`** | cada zumbi derrubado pela onda | pa3, pa6, pac |
| `pantanal_oncas` | Pantanal | uma onça-pintada neutra entra (olhos no mato por 1 s), ronda e caça o alvo mais próximo, zumbi ou squad (zumbi ferido atrai mais); bote telegrafado, foge após ~14 s ou ao levar golpe do squad e volta depois. **Assume o perigo `predador`** | cada zumbi atingido pelo bote | pa5 |

Perigos genéricos (o motor já resolve sem gimmick): `carroBomba`, `poste`, `barril`, `armaCenario`, `rolante`, `veiculo`,
`plataformaMovel` (travessia do MZ, bonde, canoa), `lama` (Amazônia), `predador` (onças do Pantanal), `mare`, `enchente`, `fogo`.
Quando um gimmick "assume" um perigo, a versão do gimmick substitui a genérica na mesma arena. Por isso `rolante` (ol2/ol6),
`veiculo` (pe4/pe6) e `armaCenario` (ol4/olc) saíram das listas de perigos: os gimmicks de Olinda e Pelourinho já cobrem isso.

---

## 2. Mapas

Notação das ondas: `[…]` é uma onda. ★mod = onda com elite (o mod vai no 1º zumbi comum).

### 2.1 Marco Zero (nível 1) — "Recife em chamas"
**Ideia:** carros batidos pegam fogo e explodem quando golpeados (em zumbis também) e postes de luz caem em faixas avisadas.
Use o cenário contra a horda. **Duração estimada:** ~3,5 min de luta (5 min no simulador).
**Áreas:** ponte · alfândega · bomjesus · arsenal · marco · travessia · molhe.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| mz1 | ponte | perigo | Carros em chamas! | [errante×2, corredor] · [errante, rastejante, corredor, errante] | carroBomba · `marco_zero_carros` | carro explode na horda |
| mz2 | alfândega | defender | Segure a barricada! (vida 600) | [errante×2, rastejante, cuspidor] (dir) · [corredor×2, errante, cuspidor] | — | estreia do cuspidor; defender |
| mz3 | bomjesus | perseguição | Pega o ladrão! (corredor, 20 s, fichas) | [errante, rastejante, cuspidor, corredor] ★veloz | — | 1º elite |
| mz4 | arsenal | elite | Brutamonte na praça | escolta [errante, corredor, cuspidor, rastejante] → **Brutamonte** | poste · `marco_zero_carros` | atraia a investida para o carro ou o poste |
| mz5 | marco | ninhos | Tampe os bueiros! (3 × vida 260, pool errante/rastejante/corredor) | [barrigudo, gritador, errante, cuspidor] ★blindado | — | estreia de barrigudo e gritador |
| mz6 | travessia | sobreviver | Aguente até atracar! (30 s, máx. 5) | [corredor×3] + pool corredor/errante/barrigudo/cuspidor | plataformaMovel (câmera fixa) | luta no barco |
| mzc | molhe | chefe | O Açougueiro | Açougueiro | barril | missão do recruta (Kauã → Graça) |

**Desafios:** Churrasco de Errante (exploda 3 carros ou derrube postes, 40 fichas; alvo 3) · Frevo de mão (combo 15, 35 fichas) ·
Antes do barco sair (vença em até 4 min, 30 fichas + 1 fragmento).
**Salas secretas:**
- **Alfândega, armazém emparedado:** abre com **Socorro** (Pelourinho); a picareta derruba a taipa. Tem uma horda curta
  (rastejantes) e o baú dá 60 fichas + projeto.
- **Arsenal, porta da Torre Malakoff soldada:** abre com **Biu** (Lapa), no maçarico. O baú dá 80 fichas + 1 fragmento.

### 2.2 Olinda (nível 6) — "Ladeira abaixo"
**Ideia:** em Olinda tudo é ladeira. Barris, carrinhos de tapioca e zumbis descem rolando numa faixa avisada e derrubam
quem estiver nela, zumbi ou squad. Os bonecos gigantes do carnaval, caídos na rua, viram armas pegáveis.
**Duração:** ~4 min. **Áreas:** carmo · misericórdia · alto da sé · quatro cantos · ribeira · bonfim · bonecos.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| ol1 | carmo | horda | Bloco dos mortos | [errante×2, corredor, gritador] · [frevista, errante, cuspidor, corredor] | — | gritador e frevista |
| ol2 | misericórdia | perigo | Lá vem ladeira abaixo! | [saltador×2, errante, corredor] (cima) · [barrigudo, rastejante, errante, cuspidor] | `olinda_ladeira` | faixa rolante |
| ol3 | alto da sé | defender | Proteja a tapioqueira! (vida 700) | [corredor×2, saltador, frevista, errante] · [barrigudo, cuspidor×2, errante, rastejante] ★veloz | — | defender com saltadores |
| ol4 | quatro cantos | elite | A Chorona nos Quatro Cantos | escolta [frevista, errante, saltador, cuspidor, gritador] → **Chorona** | `olinda_bonecos` | boneco gigante como arma |
| ol5 | ribeira | ninhos | Derrube os estandartes! (3 × 320) | [barrigudo, rastejante, cuspidor, gritador, errante] ★regenera | — | estandartes geram foliões |
| ol6 | bonfim | perseguição | O folião levou a sombrinha de ouro! (frevista, 22 s, projeto) | [corredor×2, saltador, barrigudo] · [gritador, saltador, cuspidor, frevista, errante] ★furioso | `olinda_ladeira` | perseguição ladeira abaixo |
| olc | bonecos | chefe | Boneco da Meia-Noite | Meia-Noite | `olinda_bonecos` | boneco contra boneco |

**Desafios:** Bloco do Homem da Meia-Noite (acerte a horda 8 vezes com o boneco gigante ou a ladeira, 55 fichas) · Sem lágrimas (Chorona sem dano, 50 fichas +
1 fragmento) · De pé na ladeira (ninguém cai, 60 fichas).
**Salas secretas:**
- **Misericórdia, janela alta do casarão:** abre com **Cida** (Ver-o-Peso); o gancho puxa a escada de corda. O baú dá
  90 fichas + 1 fragmento.
- **Ribeira, depósito do Mercado:** abre com **Tonho** (Amazônia); o machado racha a porta maciça. Tem uma horda de
  foliões e o baú dá 80 fichas + projeto.

### 2.3 Pelourinho (nível 11) — "Atrás do trio"
**Ideia:** carnaval eterno. Um trio elétrico desgovernado atravessa a arena numa faixa avisada e varre tudo: puxe a horda
para a faixa e saia na hora. O Percussionista bate o ritmo, então mate-o primeiro.
**Duração:** ~4 min. **Áreas:** farol · modelo · plano · largo · terreiro · tomé · elevador.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| pe1 | farol | horda | Farol da Barra | [errante, turista, corredor, baiana] · [errante, corredor, cuspidor, corredor, errante] | — | turista (flash) e baiana (dendê) |
| pe2 | modelo | perseguição | O turista levou a câmera! (turista, 22 s, fichas) | [errante, corredor, cuspidor, barrigudo, gritador] | — | o ladrão foge de quem chega perto |
| pe3 | plano | sobreviver | Segure até o Plano subir! (35 s, máx. 6) | [baiana, estalador, corredor, errante] ★blindado + pool estalador/errante/corredor/saltador/baiana | — | estreia do Estalador (ande devagar) |
| pe4 | largo | perigo | O trio elétrico vem aí! | [baiana, percussionista, corredor×2, estalador] · [barrigudo, errante, estalador, cuspidor, saltador] ★furioso | `pelourinho_trio` | trio e percussionista |
| pe5 | terreiro | elite | O Vendedor de Fitas | escolta [baiana, estalador, corredor, percussionista, saltador] → **Vendedor de Fitas** (substituto: Chorona) | — | mini-chefe |
| pe6 | tomé | defender | Proteja o gerador do Elevador! (vida 900) | [turista, corredor, estalador×2, percussionista, saltador] · [gritador, saltador, barrigudo, percussionista, cuspidor, baiana] ★regenera | `pelourinho_trio` | o trio passa com um alvo para defender |
| pec | elevador | chefe | O Ascensorista | Ascensorista (substituto: Meia-Noite) | — | recruta Socorro |

**Desafios:** Atrás do trio (acerte a horda 6 vezes com o trio elétrico ou as caixas de som, 70 fichas; alvo 6) · Axé limpo (2 arenas sem dano, 60 fichas + 1 fragmento) ·
Ninguém fica pra trás (recruta vivo no chefe, 75 fichas).
**Salas secretas:**
- **Largo, casarão azul:** abre com **Biu** (Lapa); a marreta arranca o portão soldado. Tem uma horda (ensaio de
  percussionistas) e o baú dá 110 fichas + projeto.
- **Terreiro, canteiro atrás da igreja:** abre com **Seu Chico** (Pantanal); a enxada desenterra. O baú dá 90 fichas + 1 fragmento.

### 2.4 Ver-o-Peso (nível 14) — "A maré"
**Ideia:** a maré da baía do Guajará sobe em ciclos. A água avança pela faixa de baixo e encolhe o chão: quem fica na
água anda lento, e o Barqueiro e o lodo ganham força. Lute no seco, empurre a horda para a água e aproveite a maré baixa.
**Duração:** ~4 min. **Áreas:** açaí · ervas · ferro · doca · barcos · presépio · cais.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| vp1 | açaí | horda | Feira do Açaí | [açaizeiro, rastejante, cuspidor, errante, corredor] · [corredor, errante, saltador, açaizeiro, peixeiro] | — | açaizeiro (costas protegidas: agarre ou lance) |
| vp2 | ervas | elite | A Erveira | escolta [peixeiro, cuspidor, rastejante, errante, saltador] → **Erveira** (substituto: Chorona) | — | interrompa o chá |
| vp3 | ferro | ninhos | Quebre os paneiros podres! (3 × 380) | [peixeiro, corredor×2, cuspidor, açaizeiro] ★blindado | — | ninhos no Mercado de Ferro |
| vp4 | doca | perigo | A maré está subindo! | [corredor, peixeiro, barqueiro, cuspidor, barqueiro] · [cuspidor, rastejante, barqueiro, saltador, corredor, errante] ★veloz | maré · `veropeso_mare` | maré e barqueiro |
| vp5 | barcos | defender | Proteja o barqueiro vivo! (vida 1000) | [saltador, barqueiro, saltador, rastejante, corredor, peixeiro] · [corredor×2, cuspidor, barqueiro, rastejante, açaizeiro] ★regenera | maré · `veropeso_mare` | defender com a maré subindo |
| vp6 | presépio | sobreviver | A tropa de choque cerca o Forte! (40 s, máx. 6) | [blindado, peixeiro, barqueiro, corredor, cuspidor] ★furioso + pool blindado/corredor/saltador/cuspidor/errante/peixeiro | — | estreia do Blindado |
| vpc | cais | chefe | O Estivador | Estivador (substituto: Açougueiro) | maré · `veropeso_mare` | maré no chefe; recruta Cida |

**Desafios:** Maré cheia (8 abates na água, 80 fichas) · Garrafada no vazio (Erveira sem dano, 70 fichas + 1 fragmento) ·
Antes da maré virar (vença em até 4 min 30 s, 90 fichas).
**Salas secretas:**
- **Barcos, barco de carga amarrado:** abre com **Tonho** (Amazônia), que corta as amarras. Tem uma horda nos porões e o
  baú dá 130 fichas + projeto.
- **Ervas, alçapão sob as raízes:** abre com **Seu Chico** (Pantanal), que limpa o mato com a enxada. O baú dá 110 fichas + 1 fragmento.

### 2.5 Lapa (nível 18) — "O bonde"
**Ideia:** o bonde de Santa Teresa voltou a rodar sozinho. Na subida, o squad luta **em cima** do bonde em movimento: a
borda derruba e fere, e os zumbis saltam dos postes para dentro. O Maquinista traz o bonde de volta na luta do chefe.
**Duração:** ~4,5 min. **Áreas:** central · lavradio · selarón · circo · boêmia · santa teresa · arcos.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| la1 | central | horda | Central do Brasil | [errante, malandro, corredor, cuspidor, errante] · [blindado, errante, corredor, garçom, errante] | — | malandro (ginga) e garçom |
| la2 | lavradio | perseguição | O malandro levou a carteira! (malandro, 22 s, projeto) | [malandro, grafiteiro, cuspidor, corredor, garçom] | — | grafiteiro |
| la3 | selarón | ninhos | Apague os glifos da escadaria! (3 × 420) | [blindado, grafiteiro, saltador, cuspidor, malandro] ★veloz | — | os glifos do grafiteiro são os ninhos |
| la4 | circo | elite | A Passista no Circo Voador | escolta [malandro, corredor, blindado, seresteiro, saltador] → **Passista** (substituto: Vendedor de Fitas) | — | seresteiro (sono) |
| la5 | boêmia | defender | Segure a porta do boteco! (vida 1100) | [malandro×2, blindado, garçom, cuspidor, seresteiro] · [garçom, blindado, malandro, saltador, cuspidor, grafiteiro] ★regenera | — | defender com escudos |
| la6 | santa teresa | perigo | Em cima do bonde! | [blindado, malandro, saltador, corredor, cuspidor, seresteiro] (cima) · [saltador×2, malandro, blindado, malandro, corredor] ★furioso | plataformaMovel, poste · `lapa_bonde` (câmera fixa) | luta em cima do bonde |
| lac | arcos | chefe | O Maquinista do Bonde | Maquinista (substituto: Ascensorista) | — | recruta Biu |

**Desafios:** Desce no ponto (jogue 6 zumbis para fora do bonde ou no fio, 90 fichas; alvo 6) · Roda de samba (combo 30, 80 fichas +
1 fragmento) · Conhece a Lapa de cor (as 2 salas secretas, 100 fichas + 1 fragmento).
**Salas secretas:**
- **Santa Teresa, telhado do casarão:** abre com **Seu Chico** (Pantanal), que sobe com a vara de salto. O baú dá 150 fichas + 1 fragmento.
- **Lavradio, antiquário pregado:** abre com **Tonho** (Amazônia), no machado. Tem uma horda (gafieira escondida) e o baú
  dá 140 fichas + projeto.

### 2.6 Floresta Amazônica (nível 22) — "Canoa e lama"
**Ideia:** rio e mata. No Encontro das Águas, o squad luta numa canoa que desce o rio: a borda é água com piranhas e os
Barqueiros abordam pelos lados. Na mata, a lama do igarapé e do garimpo deixa todo mundo lento: lute na terra firme e
puxe a horda para a lama.
**Duração:** ~4,5 min. **Áreas:** porto · teatro · encontro · igarapé · samaúma · garimpo · várzea.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| am1 | porto | horda | Porto flutuante | [errante, barqueiro, corredor, rastejante, seringueiro] · [barqueiro, errante, corredor, cuspidor, seringueiro] | — | seringueiro (látex) |
| am2 | teatro | defender | Proteja quem se escondeu no Teatro! (vida 1200) | [errante, corredor, saltador, cuspidor, seringueiro] · [seringueiro, corredor, garimpeiro, errante, saltador] | — | garimpeiro |
| am3 | encontro | perigo | A canoa no Encontro das Águas | [barqueiro, piranha, barqueiro, corredor, cuspidor] · [barqueiro, saltador, piranha×2, corredor] ★veloz | plataformaMovel · `amazonia_canoa` (câmera fixa) | canoa e piranha |
| am4 | igarapé | ninhos | Quebre as tocas das piranhas! (3 × 480) | [seringueiro, saltador, cuspidor, errante, piranha] ★regenera | lama · `amazonia_lama` | lama lenta; zumbi atola |
| am5 | samaúma | elite | A Onça-Pintada | escolta [bugio, seringueiro, corredor, saltador, bugio] → **Onça** (substituto: Passista) | — | bugio |
| am6 | garimpo | perseguição | O garimpeiro levou o ouro! (garimpeiro, 25 s, fragmento) | [garimpeiro×2, errante, corredor, cuspidor] · [garimpeiro, seringueiro, saltador, rastejante, bugio, cuspidor] ★blindado | lama · `amazonia_lama` | o ladrão cava e some |
| amc | várzea | chefe | A Cobra-Grande | Cobra-Grande (substituto: Maquinista) | lama | recruta Tonho |

**Desafios:** Rema, rema (jogue 8 zumbis no rio ou atole na lama, 100 fichas) · Pele de onça (Onça sem dano, 90 fichas + 1 fragmento) ·
Pé no seco (3 arenas sem dano, 110 fichas + 1 fragmento).
**Salas secretas:**
- **Igarapé, palafita do outro lado:** abre com **Seu Chico** (Pantanal), que cruza com a vara de salto. O baú dá 170 fichas + 1 fragmento.
- **Garimpo, cofre gradeado:** abre com **Biu** (Lapa), na marreta. Tem uma horda (boca da mina) e o baú dá 160 fichas + projeto.

### 2.7 Pantanal (nível 26) — "Cheia e onças"
**Ideia:** o Pantanal na cheia. Ondas de enchente varrem a arena em intervalos avisados e derrubam quem não estiver no
alto ou guardando. Onças-pintadas vivas rondam e atacam **qualquer um** perto, zumbi ou squad: atraia a onça para a horda.
**Duração:** ~5 min. **Áreas:** transpantaneira · curral · campo alagado · cordilheira · ninhal · ponte quebrada · rio.

| # | área | tipo | título | ondas | perigos / gimmick | novidade |
|---|---|---|---|---|---|---|
| pa1 | transpantaneira | horda | Transpantaneira | [errante, peão, corredor, queixada, errante] · [corredor, errante, peão, tuiuiú, queixada] | — | peão (laço) e queixada |
| pa2 | curral | defender | Segure a porteira do curral! (vida 1300) | [peão×2, blindado, queixada×2] · [queixada×3, peão, corredor, tuiuiú] | — | o bando de queixadas investe na porteira |
| pa3 | campo alagado | perigo | A enchente vem aí! | [tuiuiú, queixada, errante, ariranha, peão] · [ariranha, tuiuiú, piranha, blindado, peão, errante] ★veloz | enchente · `pantanal_enchente` | enchente e ariranha |
| pa4 | cordilheira | elite | O Tamanduá-Bandeira | escolta [queixada, peão, tuiuiú, blindado, corredor] → **Tamanduá** (substituto: Passista) | — | abraço de garras |
| pa5 | ninhal | sobreviver | Noite no ninhal: as onças rondam (40 s, máx. 7) | [tuiuiú×2, peão, ariranha, blindado] ★furioso + pool tuiuiú/peão/ariranha/queixada/blindado | predador · `pantanal_oncas` | onças neutras |
| pa6 | ponte quebrada | ninhos | Tocas de ariranha na ponte! (3 × 560) | [blindado, peão, ariranha, queixada, corredor, tuiuiú] ★regenera | enchente · `pantanal_enchente` | enchente e ninhos juntos |
| pac | rio | chefe | O Rei Jacaré | Rei Jacaré (substituto: Maquinista) | enchente · `pantanal_enchente` | recruta Seu Chico |

**Desafios:** Lei da mata (deixe as onças e a enchente derrubarem 10 zumbis, 120 fichas) · Comitiva inteira (ninguém cai, 130 fichas +
1 fragmento) · Pantaneiro de verdade (as 2 salas secretas, 150 fichas + 2 fragmentos).
**Salas secretas:**
- **Cordilheira, corixo fundo:** abre com **Tonho** (Amazônia), que derruba o tronco e faz a ponte. Tem uma horda
  (acampamento da comitiva) e o baú dá 190 fichas + projeto.
- **Ninhal, ninho mais alto:** abre com **Seu Chico** (o recruta deste mapa; volta depois de vencer o Rei Jacaré). O baú
  dá 200 fichas + 2 fragmentos.

### Quem abre salas secretas (motivo para voltar)

| personagem (mapa do recrutamento) | salas |
|---|---|
| Socorro (Pelourinho) | MZ alfândega |
| Cida (Ver-o-Peso) | OL misericórdia |
| Biu (Lapa) | MZ arsenal · PE largo · AM garimpo |
| Tonho (Amazônia) | OL ribeira · VP barcos · LA lavradio · PA cordilheira |
| Seu Chico (Pantanal) | PE terreiro · VP ervas · LA santa teresa · AM igarapé · PA ninhal |

Os golpes que abrem as salas já existem no kit de cada personagem (DESIGN-ELENCO.md): `muro`/picareta (Socorro),
`ganchoTras` (Cida), marreta/maçarico (Biu), machado (Tonho), enxada/`saltoVara` (Seu Chico).

---

## 3. Balanceamento (rota curta)

- **Curva de ameaça:** `ameaca(mapa, ai)` vai de `ini` na 1ª Arena da rota a `fim` no chefe. `ai` é o **índice da Arena na
  rota**, e todas as ondas da arena usam o mesmo `ai` (`nArenas = rota.length`).
- **Loot:** `LootMapa.porArena` passou a ser o loot de **uma Arena da rota inteira** (sorteado ao começar a arena e dividido
  entre todos os abates dela), não mais de uma onda. Valores: MZ 30 · OL 45 · PE 52 · VP 60 · LA 68 · AM 75 · PA 82
  (antes, por onda: 5–12). Drops avulsos (elite ×0,6, barril ×0,3, ladrão) usam o novo `LootMapa.avulso`, que mantém a
  escala antiga (5–12). Se usassem `porArena`, sairiam ~6× maiores.
- **XP** (`ESCALA.xp`), compensando a queda de ~140 para ~55 abates por expedição: MZ 1,8 · OL 3,2 · PE 5 · VP 7,2 ·
  LA 9,5 · AM 12,5 · PA 16 (antes 1 · 1,6 · 2,4 · 3,4 · 4,6 · 6 · 7,6).
- **Curvas** que mudaram: MZ ini 0,35/fim 60 · OL fim 56 · VP fim 310 · LA 95/400 · AM fim 850 · PA fim 880.
- **Energia:** custos mantidos (MZ 15 … PA 36). Como o número de expedições por mapa não mudou, o calendário também não
  mudou, mas o jogador passa a jogar ~16–20 min por dia em vez de ~55.
- **Desafios e salas secretas:** prêmio único por save, e o simulador não os conta. Somando tudo, os 7 mapas dão
  ~3.400 fichas (1.700 de desafios + 1.750 de baús secretos) e 19 fragmentos. Isso equivale a ~25% das fichas que o
  jogador típico ganha até o Pantanal, mas só entra uma vez por save e as salas exigem o personagem certo.

Simulador (`npx vite-node tools/balance.ts -- 16 40`, jogador típico, mediana da expedição da 1ª vitória):

| mapa | antes (expedições) | depois (expedições) | horas de jogo antes → depois |
|---|---|---|---|
| Marco Zero | 12 | 12 | 2,7 → 0,8 |
| Olinda | 16 | 15 | 3,9 → 1,0 |
| Pelourinho | 22 | 21 | 5,0 → 1,4 |
| Ver-o-Peso | 30 | 29 | 7,0 → 2,0 |
| Lapa | 37 | 34 | 9,1 → 2,4 |
| Amazônia | 42 | 40 | 10,3 → 2,9 |
| Pantanal | 49 | 46 | 12,4 → 3,3 |

Calendário com energia (`tools/balanceEnergia.ts -- 12 40`, dia mediano da vitória no Pantanal): 3 sessões por dia, dia
14 → 13; 2 sessões, 18 → 16; quem compra toda recarga, 10 → 12. Em nenhum perfil o jogo termina no mesmo dia.
