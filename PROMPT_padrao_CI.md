# Prompt — Lua de Sangue no patamar de Marvel Cosmic Invasion (web, navegador)

Leve o beat 'em up **Lua de Sangue** (pasta `jogo/`) ao patamar de imagem e de game feel de um beat 'em up de ponta de 2026, no nível de Marvel Cosmic Invasion, rodando no navegador. O alvo desta rodada é **o primeiro mapa completo (Marco Zero)**: tela de título → Hub → expedição manual no Marco Zero, do início ao chefe → resultado → Hub.

## PRIORIDADES (nesta ordem, quando entrarem em conflito)
1. Game feel do combate (resposta do controle, impacto, inimigos voando, leitura da luta)
2. Qualidade visual da pixel art (densidade, luz, animação 2.5D)
3. Taxa de quadros estável na máquina-alvo
4. Tempo de carga e tamanho da entrega

## RESTRIÇÕES
- **Sem engine de jogo e sem biblioteca gráfica ou de física**: nada de Phaser, PixiJS, Kaboom, Matter.js ou parecidos. O motor é o nosso (`src/expedition/`), renderizado em **Canvas 2D** na resolução lógica de 960×540, ampliada em passo inteiro e com pixel nítido. WebGL ou WebGPU só se entrarem como camada opcional de pós-processamento, com o Canvas 2D sempre funcionando sozinho.
- **Arte toda procedural**: personagens, zumbis, cenário, objetos, efeitos, ícones e logo saem do código em `art-src/`, pelo pipeline PIX (`npm run art` gera `public/art/`). Nenhum PNG, spritesheet, áudio ou fonte bitmap de terceiros. A única exceção é a fonte web já usada pela UI.
- **Não quebrar contratos**: nomes de animação, de FX e as factories descritos em `jogo/ART_DIRECTION.md`. Golpe ou pose nova entra como animação nova, com fallback no motor.
- **Zero alocação por quadro no laço da expedição**: nada de criar objetos, arrays ou closures dentro de update/render. Pools para partículas, números de dano, projéteis e FX. O cache de quadros (IndexedDB via `PIX.cache`/`frameStore`) continua dentro dos limites; o Vigia já está em 869 de 900.
- **Originalidade**: as referências em `referencias/marvel-cosmic-invasion/` (imagens, `videos/` e `quadros/`) valem só como patamar de imagem e de game feel: luz, densidade de pixel, número de tons por material, poses, impacto, ritmo. Não reproduza personagem, cenário, interface, logo ou golpe assinatura de nenhum jogo. Todo o design é nosso: Recife, zumbis brasileiros, sobreviventes.
- **As referências não entram no jogo** nem no build.
- **A entrega é o build do Vite** (`npm run build` → `jogo/dist/`). Ele roda offline sem Firebase (`npm run dev:local` / `.env.offline`) e também com login quando o `.env` está preenchido. Informe o tamanho do `dist/` e o tempo até a primeira tela jogável (cache frio e cache quente).

## ALVO (máquina do desenvolvedor)
- Notebook Windows 11: Intel Core i7-1165G7, Intel Iris Xe + NVIDIA GeForce MX350, 16 GB de RAM, tela 1920×1080 a 60 Hz, Google Chrome atual (`C:\Program Files\Google\Chrome\Application\chrome.exe`).
- Janela em tela cheia, 1920×1080, preset gráfico **Alto**.
- **Tempo de quadro de CPU + GPU de até 10 ms na média, percentil 99 até 16,7 ms e nenhum quadro acima de 33 ms** durante a expedição roteirizada de 90 s, com a pior arena do Marco Zero na tela: 8+ zumbis, parceiro, pet, chuva e FX. Nenhum engasgo na troca de arena nem na entrada do chefe; a pré-geração de quadros fica nas telas de carga (`warm.ts`).
- O preset **Desempenho** tem que manter 60 fps estáveis no Iris Xe sem a GPU dedicada.

## CENA (o que tem que estar na tela)
**Personagens e zumbis (2.5D de verdade)**
- Herói e recrutas em 3/4, com ~130 px de altura em 960×540. Giros mostram costas, ombro de trás, quina do tronco e sola do pé em quadros desenhados, não só o sprite espelhado. Antecipação, follow-through, squash e stretch, smear de 1–2 quadros nos golpes rápidos.
- Animações mínimas por ator: as da tabela do `ART_DIRECTION.md`, mais pulo (subida, descida, aterrissagem), golpe no ar, carga (segurar e soltar), corrida, agarrão e arremesso.
- Zumbis no ar com poses próprias (subindo, girando de cabeça pra baixo, caindo de costas, quique). Formas comum, enluarado e plenilunar legíveis só pela paleta.
- Chefe e mini boss com intro (tela de WARNING), telegrafia de ataque, fúria e morte longa.

**Combate (game feel CI, ver `referencias/marvel-cosmic-invasion/MECANICAS-CI.md`)**
- Taxonomia de golpes: Basic (combo de 4), Charge, Sprinting, Air, Launch + juggle, agarrão e arremesso, Special com a barra Focus, esquiva.
- Inimigos mandados longe em arco, girando, quicando no chão e na borda da tela, e derrubando quem estiver no caminho (efeito boliche).
- Hitstop proporcional ao peso do golpe, clarão no acerto, estrela de impacto grande, tremida em golpes pesados e quedas, poeira.
- HUD: contador de combo xN, números de dano, vida recuperável (faixa clara que volta batendo), barra Focus, retrato e vida do parceiro.
- A IA do parceiro luta junto de forma legível: não rouba a cena e protege o líder quando ele está travado num baú.

**Cenário (Marco Zero)**
- Belt-scroller de 12 áreas com faixa de chão em profundidade, parallax em 3+ camadas, fachadas com detalhe na escala nova, objetos vasculháveis e baús com puzzle.
- Noite com Lua de Sangue: luz de recorte (rim) da lua nos personagens, postes com halo, poças refletindo a lua e as luzes, chuva e neblina por clima, transição dia/noite pelo relógio.
- Sombras elípticas chapadas sob os pés que mostram a altura no pulo.

**Telas**
- Tela de título de console (logo, splash, menu navegável), Hub com o personagem em foco à esquerda e as abas à direita, resultado da expedição. Tudo em pixel art coerente com o jogo e responsivo até celular em pé (sem rolagem horizontal, com pad de toque na expedição).

## CONTROLES
WASD ou setas movem · toque duplo ←/→ corre · J ataca (segurar = carga) · K pula (J no ar = golpe aéreo, ↓+J = mergulho) · J+K lança · L esquiva · U/I/O especiais · J perto de objeto vasculha ou abre baú · Esc desiste do puzzle ou pausa. Gamepad: A pula, X ataca, B esquiva, Y/RB/LB especiais. Toque: pad virtual.

## VERIFICAÇÃO
- **Crítico visual**: um subagente separado, novo a cada rodada, que vê SÓ os seus renders e as imagens de `referencias/marvel-cosmic-invasion/` (prints e `quadros/`), nunca o seu código nem o seu raciocínio. Ele recebe a lista de arquivos e a escala de severidade abaixo, e mais nada: nenhuma explicação sua sobre o que é de propósito.
  - **Material dele:**
    - 8 telas fixas, capturadas em 1920×1080 no Chrome com aceleração de GPU: título, menu, Hub, arena com 6+ zumbis, launch + juggle no ar, zumbi mandado longe girando, entrada do chefe, resultado.
    - A expedição roteirizada de 90 s, pilotada por comandos gravados e capturada quadro a quadro com passo fixo de 1/60 s. Dela, um quadro a cada meio segundo e três rajadas de 8 quadros consecutivos (combo, juggle e chefe), para pegar cintilação, pixel tremido ou meio-pixel, sprite surgindo do nada, faixas, corte errado no cache e golpe sem impacto.
  - **O que ele faz:** compara lado a lado com as referências e devolve defeitos concretos, em ordem de prioridade.
  - **Escala:**
    - "grave" = o que qualquer pessoa nota em 1 segundo como imagem ou combate que não é de beat 'em up de ponta;
    - "médio" = se nota olhando com atenção;
    - "menor" = só aparece na comparação lado a lado.
  - Itere até ele não apontar nada acima de "menor".
- **Desempenho**: log de tempo de quadro (`performance.now` por etapa: update, render, compose) da expedição roteirizada de 90 s rodando em tempo real, com a janela visível e em foco no Chrome. Use também o trace do DevTools para a GPU. Informe média, percentil 99 e máximo, nos presets Alto e Desempenho.
- **Controles e regras**: testes automatizados (Vitest para a lógica; E2E no Chrome para a entrada) que apertam cada tecla e conferem o efeito:
  - **Movimento e golpes:** anda, corre, combo de 4 com o finalizador mandando longe, carga, pulo + golpe aéreo, mergulho, lançador + juggle, agarrão + arremesso derrubando outro, esquiva com invencibilidade, especial gastando Focus.
  - **Baú:** abrir trava o herói, os zumbis atacam, errar não encerra, desistir deixa trancado.
  - **Expedição roteirizada:** chega ao chefe e vence sem intervenção, com seed fixa.
- `npx tsc --noEmit -p .` e `npx vitest run` verdes.

**PRONTO QUANDO:** as três verificações passarem. Entregue:
- o build em `jogo/dist/`, com o tamanho e o tempo de carga;
- o relatório de desempenho;
- a revisão final do crítico;
- o vídeo da expedição roteirizada em `jogo/prints/expedicao-90s.mp4` (1920×1080, 60 fps).

## AMBIENTE
- **Sistema:** Windows 11. O shell é PowerShell (Git Bash também existe).
- **Ferramentas:**
  - Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe`;
  - `ffmpeg` em `C:\ffmpeg\bin`, `node` no PATH;
  - `uvx --python 3.12` para ferramentas Python (yt-dlp, Playwright);
  - `playwright-core` com Chromium em cache;
  - driver CDP mínimo já usado antes nos testes.
- **Servidor:** suba o dev local pelo preview `jogo-local-5175` (sem Firebase).
- **Renders:** Chrome sem janela; janela visível só nas medições de desempenho.
- **Onde guardar:** scripts, renders, logs e pacotes do crítico em `jogo/trabalho/`, fora do build e ignorado pelo git.
- **Orquestração:** agentes em paralelo, com dono exclusivo de cada arquivo. Opus para arte e motor, Sonnet para dados, UI e testes, Haiku para trabalho braçal.
