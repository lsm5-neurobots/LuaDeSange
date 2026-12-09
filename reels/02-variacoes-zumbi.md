# Reels 02 — "Zumbi shiny"

**Formato:** 9:16 · **Duração alvo:** ~30 s · **Narração:** voz masculina (pt-BR-AntonioNeural), ritmo rápido e animado
**Estilo:** o mesmo do reels 01 (títulos em Bungee, legendas em Pixelify Sans, cores do jogo, fundo desfocado). Nenhum nome de mapa. **Um zumbi só, o Cuspidor**, do começo ao fim (nada de horda nem de zumbi regional). No final, o primeiro chefe, **O Açougueiro**, aparece nas sombras pra deixar o suspense.

## O que o jogo faz (conferido no código)

| | Comum | Enluarado | Plenilunar |
|---|---|---|---|
| Quando aparece | sempre | só em noite de Lua de Sangue (45% dos zumbis) | só em noite de Lua de Sangue (25%) |
| Visual | padrão | paleta nova, brilho prateado/ciano | paleta dourada/laranja **+ forma nova** (pústulas extras, garras de osso…) |
| Força | base | **+30% de vida** | **+60% de vida, +50% de dano** e golpes turbinados (Cuspidor cospe 3, Baiana joga 2 panelas…) |
| Bestiário | carta própria | carta própria com contador de abates | carta própria com contador de abates |

Extras: noite de Lua de Sangue dá **+50% de loot**. Conquistas "Sob a Lua" (50/500 enluarados) e "Lua Cheia" (10/100 plenilunares). Chefes e mini chefes não têm essas formas (eles têm a "Fúria", que fica pra outro reels).

---

## Roteiro

| # | Tempo | Narração (VO) | Texto na tela | Imagem |
|---|-------|---------------|---------------|--------|
| 1 | 0–3 s | "Você acha que **só Pokémon tem shiny**?" | `SÓ POKÉMON` / **`TEM SHINY?`** | Fundo preto, o Cuspidor comum entra em silhueta |
| 2 | 3–5 s | "No Lua de Sangue, **os zumbis também têm!**" | `OS ZUMBIS` / **`TAMBÉM TÊM!`** | Flash: o Cuspidor troca de cor na hora |
| 3 | 5–9 s | "Todo zumbi pode vir em três formas: comum, enluarado… e **plenilunar**." | `COMUM` → `ENLUARADO` → **`PLENILUNAR`** (um por vez, no ritmo da fala) | As 3 formas do Cuspidor lado a lado, acendendo uma de cada vez |
| 4 | 9–13 s | "O enluarado é **raro**: ganha cores novas e um brilho prateado." | **`RARO`** (prata) + chip `+30% VIDA` | Cuspidor enluarado em loop, zoom no brilho |
| 5 | 13–18 s | "O plenilunar é **épico**: muda a cor e até a **forma** do corpo." | **`ÉPICO`** (dourado) → `MUDA A FORMA` | Comum → plenilunar em corte seco, mostrando as pústulas novas |
| 6 | 18–22 s | "E não é só visual: ele vem com mais vida, bate mais forte e **turbina os golpes**." | `+60% VIDA` · `+50% DANO` (pulando na tela) | Cuspidor plenilunar cuspindo 3 vezes contra o squad |
| 7 | 22–24 s | "E eles só aparecem nas **noites de Lua de Sangue**." | `SÓ NA` / **`LUA DE SANGUE`** (vermelho) | Céu vermelho na expedição, só o Cuspidor plenilunar em quadro |
| 8 | 24–27 s | "Matou? Fica registrado no seu **bestiário**, pra você se exibir." | `MATOU?` → **`VAI PRO BESTIÁRIO`** | Carta plenilunar do Cuspidor no bestiário, contador de abates subindo |
| 9 | 27–30 s | "E os chefes?… Esses têm uma forma só deles." | `E OS CHEFES?` | Tela escurece. O Açougueiro surge nas sombras: só o contorno e o cutelo brilhando |
| 10 | 30–33 s | "Quer ver? Comenta aí." | **`QUER VER?`** + `comenta aí` | Meio segundo do Açougueiro iluminado pela lua vermelha → corte seco pro preto |

## Narração corrida (pra gerar a voz)

> Você acha que só Pokémon tem shiny?
> No Lua de Sangue, os zumbis também têm!
> Todo zumbi pode vir em três formas: comum, enluarado… e plenilunar.
> O enluarado é raro: ganha cores novas e um brilho prateado.
> O plenilunar é épico: muda a cor e até a forma do corpo.
> E não é só visual: ele vem com mais vida, bate mais forte e turbina os golpes.
> E eles só aparecem nas noites de Lua de Sangue.
> Matou? Fica registrado no seu bestiário, pra você se exibir.
> E os chefes?… Esses têm uma forma só deles.
> Quer ver? Comenta aí.

~95 palavras, uns 32 s com a voz a +14%. A "forma só deles" é a **Fúria** dos chefes: fica de gancho pro reels 03.

## Legenda do post

Você achava que só Pokémon tinha shiny? 🌕🧟
No Lua de Sangue todo zumbi pode vir enluarado (raro) ou plenilunar (épico, muda até a forma), e só nas noites de Lua de Sangue.
E os chefes… quer ver a forma deles? 👇

#gamedev #indiedev #vibecoding #jogoindie #zumbi #idlegame #jogobrasileiro #shiny

## O que gravar

- [ ] As 3 formas do Cuspidor paradas e em loop (folha de animação em `jogo/public/tools/sheet.html`)
- [ ] Expedição em noite de Lua de Sangue com só o Cuspidor plenilunar em quadro, HUD do mapa cortado
- [ ] Cuspidor plenilunar soltando os 3 cuspes contra o squad
- [ ] Bestiário aberto na carta plenilunar do Cuspidor com contador (save com `derrotadosForma` preenchido)
- [ ] O Açougueiro em idle/entrada, escurecido até virar silhueta (só contorno + cutelo), e meio segundo iluminado no fim
