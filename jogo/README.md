# Lua de Sangue — MVP

Beat 'em up 2.5D de zumbis em pixel art. Tela de título → login → criar herói → **Hub** (personagem em foco, ficha/atributos, arsenal, golpes, visual, equipe, mercado) → expedição **manual** (você controla o líder; a IA, o parceiro e o pet) → resultado → Hub. Lua de Sangue é só um modificador do mapa (zumbis mais fortes, loot maior).

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173  (com Firebase do .env: pede login)
npm run dev:local  # http://localhost:5174  sem Firebase, save no localStorage
npm run build      # typecheck + build em dist/
npm test           # regras de jogo (Vitest)
npm run art        # monta public/art/*.js a partir de art-src/ (um arquivo por factory de arte)
```

## Estrutura

```
art-src/           fonte da arte procedural: shared/ (PIX, herói, Vigia, armas), zombies/, objects/, map/, hub/
public/art/        pacotes gerados por tools/build-art.mjs (ART_EXP / ART_HUB) — não editar à mão
public/tools/      sheet.html (folha de animação) e map.html (prévia do cenário) para conferir arte
ART_DIRECTION.md   especificação de arte (960×540, ~130 px por personagem, contrato das factories)
src/core/          router de telas, loop, eventos, rng, dom
src/art/           ponte tipada com a arte (legacy.ts) e atores (sprites.ts)
src/data/          conteúdo: recursos, armas, recrutas, zumbis, mapas, balanço (fórmulas de vida/dano/atributos)
src/game/          regras puras (sem DOM): estado/save (v2), atributos, armas, golpes, mercado, recompensas, time, relógio da Lua
src/expedition/    motor do beat 'em up: world, fighter, combat, director, render, engine, ai/
src/services/      persistência: localStorage sem login; com login, o cliente grava users/{uid} no Firestore (rules em ../firestore.rules)
src/ui/            telas (landing, login, create, hub, expedition), abas do Hub em ui/hub/, widgets
tests/             testes das regras
```

## Como adicionar

- **Zumbi:** entrada em `src/data/zombies.ts` (stats, `art`, `ai`, `mapa`) + comportamento em `src/expedition/ai/<nome>.ts` registrado em `ai/index.ts`. A arte precisa existir em `ART_EXP`.
- **Mapa:** arquivo em `src/data/maps/` com `ondas` por área + registro em `maps/index.ts`. O cenário vem de `ART_EXP.MAP` (para um mapa novo, portar o cenário pro pacote de arte).
- **Arma:** família em `src/data/weapons.ts` (`tipo` melee/ranged/beam, dano, alcance, cadência) e receita em `recipe()`. O comportamento por tipo está em `expedition/fighter.ts`.
- **Login/conta:** Firebase Auth (e-mail e Google) em `src/services/firebaseRemoto.ts`. Sem Cloud Functions: o save é do jogador.

## Notas

- Tela cheia imersiva: Hub e expedição ocupam a viewport; HUD e menus flutuam por cima. Em celular em pé a cena cabe na largura.
- Dificuldade escala com o dia (`combat.ts`: `diff`), nível e atributos do lutador (`data/balance.ts`: `vidaMaxLutador`, `danoMulLutador`, usados por `fighter.ts` e pela ficha) e forma lunar dos zumbis.
