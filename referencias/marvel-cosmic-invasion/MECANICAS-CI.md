# Mecânicas do Marvel Cosmic Invasion — análise dos vídeos (2026-11-26)

Fonte: `videos/` (v1 combos 3:40 · v2 moveset de todos os personagens 13:29 · v3 tutorial + fase 1, 10 min · v4 combos avançados, 8 min).
Folhas de quadros em `quadros/` (`quadros_vN_XX.png` = 20 quadros espaçados; `seq_*.png` = sequências a 5 fps).
Uso: inspiração de game feel e taxonomia. Nada de personagem, logo ou arte da Marvel no nosso jogo.

## Taxonomia de golpes (o v2 rotula cada um na tela)
| Categoria | O que é | Visto em |
|---|---|---|
| **Basic Attack** | 1 botão, 3–5 golpes em cadeia; o último empurra/derruba | todos |
| **Charge Attack** | segura o ataque e solta: golpe forte, quebra guarda, manda longe (ex.: soco carregado, tiro grande) | todos |
| **Sprinting Attack** | toque duplo na direção = correr; ataque correndo = investida que atravessa/derruba vários | todos |
| **Unique Attack** | golpe assinatura do personagem (rede, garras giratórias, granada) | todos |
| **Air Attack** | ataque no ar; alguns emendam vários golpes no ar; alguns descem em mergulho | todos |
| **Launch Attack** | joga o inimigo pra cima (~1,5 corpo); o herói pula atrás e faz *juggle* | todos |
| **Special Attack** | consome a barra **Focus**; tela/área grande, invencível | todos |
| (Assist) | segurar botão + ataque chama o parceiro pra um golpe rápido | tutorial v3 |

## Regras de combate (tutorial v3 e observação)
- **Combo contínuo**: apertar o ataque várias vezes encadeia; contador **xN** grande no HUD (chega a x80+), some se ficar ~2 s sem acertar.
- **Vida recuperável**: o dano recebido deixa uma faixa clara na barra; acertar inimigos recupera parte dela ("fight back to recover").
- **Focus**: barra que enche batendo; gasta no Special; o tutorial avisa "consome Focus, recupere lutando".
- **Pulo** é botão próprio; toque duplo no pulo = voo (só personagens que voam).
- **Números de dano** pequenos sobre cada acerto (10, 20, 40...); críticos maiores.

## Física e game feel
- **Mandar longe**: golpe final/carregado lança o inimigo em arco longo (quase a tela toda), girando; ele quica no chão 1×, rola e fica caído.
- **Corpo voando acerta outros**: inimigo arremessado/lançado derruba quem estiver no caminho (efeito boliche) — muito usado.
- **Juggle**: inimigo no ar pode ser golpeado de novo e fica no ar (gravidade reduzida durante o juggle, com limite de golpes); mergulho final crava no chão com quique.
- **Borda da tela**: inimigo lançado contra a borda bate e volta um pouco.
- **Hitstop** curto (2–4 quadros) em cada acerto, maior no golpe final; **tremida** de tela em golpes pesados/quedas.
- **Flash** branco/vermelho no inimigo atingido, **estrela de impacto** grande (amarela) + linhas de velocidade; poeira em quedas.
- Inimigos caídos empilham; levantam com pequena invencibilidade.

## Leitura 2.5D (o "quase 3D")
- Faixa de chão em profundidade (y), sombra elíptica chapada mostra a altura (z) no ar.
- Personagens em **3/4**: ao girar/golpear mostram costas, ombro do outro lado, sola do pé; giros mostram o corpo de frente e de costas em quadros diferentes (não espelham o sprite).
- Pulos altos (o personagem sobe 1–1,5 corpo), pose de voo diferente na subida e na descida.
- Inimigos no ar têm poses próprias (subindo, girando de cabeça pra baixo, caindo de costas) em vez de girar o sprite inteiro.
- Squash & stretch na decolagem/aterrissagem; *smear* nos golpes rápidos.
