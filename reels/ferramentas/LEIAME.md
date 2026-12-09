# Pipeline dos reels

1. Servidor em save local (sem Firebase): `VITE_FIREBASE_API_KEY= VITE_FIREBASE_AUTH_DOMAIN= VITE_FIREBASE_PROJECT_ID= npx vite --port 5199` em `jogo/`.
2. `npm i playwright@1.49.1 msedge-tts@2.1.1` numa pasta de trabalho, copie estes scripts pra lá.
3. `OUT=<pasta>/clips node record.mjs` grava as cenas (screencast CDP 1920×1080 → jpg + stamps). `save.mjs` injeta um save pronto (squad 2 + pet; `lua:true` dispara o ataque da Lua de Sangue).
4. `python tomp4.py clips/<cena> clips/<cena>.mp4` por cena.
5. `node tts.mjs <pasta>/vo/antonio pt-BR-AntonioNeural` (Edge TTS neural pt-BR; também pt-BR-FranciscaNeural).
6. `python code_typing.py build/code <arquivo.ts> 102` (cena do código).
7. `python segments.py <pasta>` → cortes 1080×1920 (jogo no meio, fundo desfocado) e `build/base.mp4`.
8. `python overlay.py <pasta> antonio saida.mp4` → títulos (Bungee) + legendas (Pixelify Sans) nas cores do jogo + narração.
Fontes: Bungee e Pixelify Sans (Google Fonts, OFL) em `<pasta>/fonts/`.
