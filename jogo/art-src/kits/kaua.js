/* KAUA_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Kauã Gingado (rig CAPO, hub/capo.js). DESIGN-ELENCO.md 2.4 e src/data/elenco/kaua.ts.
   Silhueta: baixa e larga, perna manda, mão aberta, cabeça pra baixo nos giros; ritmo de berimbau
   (lento-rápido-rápido-lento-FINAL). Padrão Cosmic Invasion: antecipação (de quina, tw<0 / vsx<1), 1–2 quadros
   de rastro, impacto esticado (vsy>1) com sola do pé, follow-through passando do ponto, squash (vsy<1) no apoio.
   Campos extras de pose lidos pelo frame() do CAPO:
     prop:'berimbau' (bb = ângulo absoluto da verga, 180 = em pé) · som:1..3 (ondinhas na cabaça)
     spin:1 (anel horizontal em volta do corpo: parafuso/roda) · spin:2 (círculo vertical: mortal) · sp0/sp1 (arco do anel, graus)
     lua:1 (rastro vermelho-lua nos especiais)
   Campos de anim (motor): hits/hitsx (iguais a kaua.ts), z (altura px lógicos), move (px/s), grab/hold/release/toss,
     fxAt {quadro: 'kaua_*'} = FX grande do fx.js que o motor solta naquele quadro (ancorado em _tip/_hip). Todas kf:1. */
const KAUA_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const GI={op:1,lean:12,lFh:40,lFk:6,lBh:-36,lBk:-46,aFs:40,aFe:150,aBs:-10,aBe:30}; // volta pra ginga (braço cobrindo o rosto)
    return {
      /* ---------- BASIC: ritmo de berimbau ---------- */
      // 1 (lento) ARMADA: cruza o pé, gira de costas pra câmera e a perna de trás varre alta por fora
      gArmada:{nome:'Armada',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.8,reach:50}},move:[0,20,30,20,0,0],dur:i=>[110,70,40,90,90,100][i],pose:A([
        {tw:-1,vsx:0.82,vsy:0.95,lean:8,hx:-2,head:-4,lFh:28,lFk:12,lBh:-24,lBk:-40,aFs:-20,aFe:40,aBs:10,aBe:70,op:1,brow:1},
        {vw:1,vsx:0.7,lean:-8,lift:2,plant:0,lFh:12,lFk:4,lBh:-70,lBk:-86,aFs:100,aFe:120,aBs:-60,aBe:-40,op:1,mouth:1,brow:1},
        {tw:-0.4,vsx:0.86,lean:-14,hx:4,lFh:12,lFk:6,lBh:-112,lBk:-118,kick:'B',smear:2,sa:-40,aFs:60,aFe:100,aBs:-80,aBe:-50,op:1,mouth:2},
        {tw:0.6,vsy:1.06,lean:-36,hx:6,head:6,lFh:12,lFk:6,lBh:118,lBk:116,kick:'B',smear:3,sa:-150,impact:2,aFs:-40,aFe:-10,aBs:60,aBe:90,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:-18,hx:8,lFh:16,lFk:6,lBh:58,lBk:36,kick:'B',smear:1,sa:150,aFs:-10,aFe:30,aBs:40,aBe:90,op:1,mouth:1},
        GI])},
      // 2 (rápido) QUEIXADA: joelho cruza por dentro e a perna da frente abre pra fora num arco curto
      gQueixada:{nome:'Queixada',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.7,reach:48}},move:[0,30,20,10,0,0],dur:i=>[60,40,30,70,70,80][i],pose:A([
        {tw:-0.7,vsx:0.86,lean:6,lFh:76,lFk:-30,lBh:-30,lBk:-44,aFs:60,aFe:160,aBs:20,aBe:110,op:1,brow:1},
        {tw:-0.3,vsx:0.9,lean:-10,lift:2,plant:0,lFh:112,lFk:40,lBh:-24,lBk:-36,aFs:30,aFe:120,aBs:-30,aBe:20,op:1,mouth:1},
        {lean:-24,hx:4,lFh:132,lFk:110,kick:'F',smear:2,sa:40,lBh:-20,lBk:-30,aFs:-10,aFe:60,aBs:-60,aBe:-30,op:1,mouth:2},
        {tw:0.7,vsy:1.05,lean:-34,hx:6,head:4,lFh:128,lFk:144,kick:'F',smear:3,sa:60,impact:2,lBh:-16,lBk:-26,aFs:-40,aFe:0,aBs:-70,aBe:-40,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:-14,hx:6,lFh:78,lFk:58,kick:'F',smear:1,sa:150,lBh:-24,lBk:-34,aFs:20,aFe:90,aBs:-30,aBe:10,op:1,mouth:1},
        GI])},
      // 3 (rápido) PONTEIRA: joelho sobe e o peito do pé estica reto na frente (sola aparece)
      gPonteira:{nome:'Ponteira',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.7,reach:52}},move:[0,20,40,20,0,0],dur:i=>[60,40,30,70,70,80][i],pose:A([
        {vsy:0.95,lean:4,lFh:104,lFk:6,lBh:-30,lBk:-44,aFs:70,aFe:150,aBs:40,aBe:120,op:1,brow:1},
        {lean:-6,lift:2,plant:0,lFh:106,lFk:30,lBh:-22,lBk:-34,aFs:60,aFe:140,aBs:20,aBe:100,op:1,mouth:1,brow:1},
        {tw:0.4,lean:-16,hx:4,lFh:98,lFk:72,kick:'F',smear:2,sa:30,lBh:-16,lBk:-28,aFs:30,aFe:110,aBs:-20,aBe:40,op:1,mouth:2},
        {tw:0.9,vsy:1.05,lean:-24,hx:8,lFh:94,lFk:98,kick:'F',smear:3,sa:40,impact:2,lBh:-12,lBk:-24,aFs:-20,aFe:40,aBs:-50,aBe:-20,op:1,mouth:2,brow:1},
        {tw:0.6,lean:-8,hx:8,lFh:108,lFk:20,lBh:-20,lBk:-32,aFs:30,aFe:120,aBs:0,aBe:60,op:1,mouth:1},
        GI])},
      // 4 (lento) MEIA-LUA DE FRENTE: perna esticada sobe por dentro, passa por cima (de quina) e desce por fora
      gMeiaLua:{nome:'Meia-lua de frente',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1,reach:56}},move:[0,10,20,20,0,0],dur:i=>[100,60,40,110,90,110][i],pose:A([
        {tw:-0.6,vsx:0.86,vsy:0.95,lean:10,hx:-2,lFh:22,lFk:22,lBh:-34,lBk:-48,aFs:30,aFe:130,aBs:40,aBe:140,op:1,brow:1},
        {tw:-0.2,lean:-8,lFh:112,lFk:112,kick:'F',smear:2,sa:30,lBh:-24,lBk:-34,aFs:-10,aFe:60,aBs:-40,aBe:0,op:1,mouth:1},
        {vsx:0.8,vsy:1.06,lean:-26,lFh:172,lFk:172,kick:'F',smear:3,sa:60,lBh:-16,lBk:-26,aFs:-40,aFe:10,aBs:-70,aBe:-40,op:1,mouth:2},
        {tw:0.8,vsy:1.04,lean:-30,hx:4,lFh:128,lFk:130,kick:'F',smear:3,sa:200,impact:2,lBh:-18,lBk:-28,aFs:-30,aFe:20,aBs:-60,aBe:-30,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:-10,hx:4,lFh:68,lFk:66,kick:'F',smear:1,sa:150,lBh:-28,lBk:-40,aFs:20,aFe:100,aBs:-20,aBe:30,op:1,mouth:1},
        GI])},
      /* ---------- CHARGE: BENÇÃO (sola do pé no peito, manda longe) ---------- */
      bencao:{nome:'Benção',n:7,kf:1,hits:{3:1},hitsx:{3:{m:2.2,heavy:1,fling:1,knock:1,reach:54}},move:[20,120,160,60,10,0,0],dur:i=>[60,40,40,140,120,100,110][i],pose:A([
        {tw:-0.8,vsx:0.86,vsy:0.9,lean:12,hx:-4,lFh:116,lFk:-4,lBh:-30,lBk:-50,aFs:70,aFe:140,aBs:40,aBe:110,op:1,brow:1,mouth:1},
        {tw:0,lean:-8,hx:2,lFh:104,lFk:56,kick:'F',smear:2,sa:10,lBh:-26,lBk:-40,aFs:30,aFe:100,aBs:0,aBe:60,op:1,mouth:2,brow:1},
        {tw:0.6,lean:-20,hx:8,lFh:96,lFk:88,kick:'F',smear:3,sa:20,lBh:-24,lBk:-36,aFs:-20,aFe:40,aBs:-40,aBe:0,op:1,mouth:2,brow:1},
        {tw:1,vsy:1.08,lean:-30,hx:14,head:-4,lFh:92,lFk:94,kick:'F',smear:3,sa:30,impact:2,lBh:-26,lBk:-34,aFs:-60,aFe:-40,aBs:-74,aBe:-54,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:-26,hx:16,lFh:94,lFk:96,kick:'F',lBh:-26,lBk:-34,aFs:-50,aFe:-20,aBs:-66,aBe:-40,op:1,mouth:1,brow:1},
        {tw:0.5,lean:-4,hx:12,lFh:84,lFk:10,lBh:-30,lBk:-40,aFs:20,aFe:110,aBs:0,aBe:60,op:1,mouth:1},
        GI])},
      /* ---------- SPRINT: RASTEIRA CORRENDO (escorrega rente ao chão, passa por baixo de cuspe) ---------- */
      rasteiraRun:{nome:'Rasteira correndo',n:6,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:1.1,knock:1,reach:30}},move:[200,260,240,180,60,0],dur:i=>[40,60,120,80,90,110][i],pose:A([
        {plant:0,lean:28,head:-10,lift:2,lFh:60,lFk:-10,lBh:-40,lBk:-90,aFs:-30,aFe:20,aBs:60,aBe:110,op:1,brow:1,mouth:1},
        {tw:-0.5,vsy:0.9,lean:20,head:-6,lFh:86,lFk:70,kick:'F',lBh:30,lBk:-110,aFs:40,aFe:60,aBs:-20,aBe:-10,op:1,mouth:2,brow:1},
        {vsy:0.92,lean:-46,head:30,hx:4,lFh:90,lFk:92,kick:'F',smear:3,sa:20,lBh:60,lBk:-60,aFs:60,aFe:120,aBs:-40,aBe:-20,op:1,mouth:2,brow:1},
        {vsy:0.92,lean:-44,head:28,hx:8,lFh:88,lFk:90,kick:'F',smear:2,sa:40,lBh:64,lBk:-60,aFs:70,aFe:130,aBs:-40,aBe:-20,op:1,mouth:1,brow:1},
        {lean:30,head:-4,hx:6,lFh:92,lFk:-12,lBh:8,lBk:-100,aFs:20,aFe:60,aBs:-10,aBe:-20,op:1,brow:1},
        GI])},
      /* ---------- AIR: cadeia de 3 ---------- */
      // CHAPÉU DE COURO: gancho alto com a perna de trás por cima da cabeça do zumbi
      airChapeu:{nome:'Chapéu de couro',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,air:1,juggle:1,reach:50}},dur:i=>[50,40,70,80,80][i],pose:A([
        {plant:0,tw:-0.9,vsx:0.84,lean:10,lFh:110,lFk:10,lBh:60,lBk:-40,aFs:150,aFe:170,aBs:110,aBe:150,op:1,brow:1,mouth:1},
        {plant:0,tw:-0.3,lean:-14,lFh:70,lFk:20,lBh:150,lBk:170,kick:'B',smear:2,sa:-20,aFs:60,aFe:120,aBs:-30,aBe:10,op:1,mouth:2},
        {plant:0,tw:0.8,vsy:1.05,lean:-30,lFh:60,lFk:30,lBh:112,lBk:114,kick:'B',smear:3,sa:-10,impact:2,aFs:-30,aFe:20,aBs:-60,aBe:-30,op:1,mouth:2,brow:1},
        {plant:0,tw:1,vsx:0.9,lean:-12,lFh:70,lFk:20,lBh:54,lBk:30,kick:'B',smear:1,sa:150,aFs:10,aFe:80,aBs:-20,aBe:30,op:1,mouth:1},
        {plant:0,lean:8,lFh:110,lFk:14,lBh:70,lBk:-30,aFs:80,aFe:140,aBs:40,aBe:110,op:1}])},
      // ARMADA NO AR: gira de costas no ar e estica a perna da frente varrendo de trás pra frente
      airArmada:{nome:'Armada no ar',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,air:1,juggle:1,reach:50}},dur:i=>[50,40,70,80,80][i],pose:A([
        {plant:0,vw:1,vsx:0.68,lean:6,lFh:120,lFk:20,lBh:100,lBk:0,aFs:120,aFe:140,aBs:-60,aBe:-30,op:1,brow:1},
        {plant:0,vw:1,vsx:0.82,lean:-10,lFh:40,lFk:30,lBh:110,lBk:20,aFs:150,aFe:170,aBs:-80,aBe:-40,op:1,smear:2,sa:-120,kick:'F',mouth:2},
        {plant:0,tw:0.8,vsy:1.05,lean:-26,lFh:104,lFk:106,kick:'F',smear:3,sa:-100,impact:2,lBh:20,lBk:-50,aFs:-40,aFe:0,aBs:-70,aBe:-40,op:1,mouth:2,brow:1},
        {plant:0,tw:1,vsx:0.9,lean:-14,lFh:120,lFk:150,kick:'F',smear:1,sa:100,lBh:30,lBk:-40,aFs:0,aFe:60,aBs:-40,aBe:10,op:1,mouth:1},
        {plant:0,lean:6,lFh:110,lFk:14,lBh:70,lBk:-30,aFs:80,aFe:140,aBs:40,aBe:110,op:1}])},
      // PARAFUSO: saca-rolha no ar (de costas, de quina) e a perna desce de cima cravando (spike)
      airParafuso:{nome:'Parafuso',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.3,air:1,spike:1,heavy:1,reach:50}},fxAt:{2:'impactCI'},dur:i=>[70,40,90,110,110][i],pose:A([
        {plant:0,vw:1,vsx:0.6,vsy:1.06,rot:-14,lean:0,lFh:20,lFk:10,lBh:-10,lBk:-20,aFs:170,aFe:180,aBs:160,aBe:176,op:1,spin:1,sp0:200,sp1:340,brow:1,mouth:1},
        {plant:0,vsx:0.8,rot:10,lean:-20,lFh:40,lFk:30,lBh:170,lBk:176,kick:'B',smear:2,sa:110,aFs:120,aFe:160,aBs:-40,aBe:0,op:1,spin:1,sp0:0,sp1:160,mouth:2},
        {plant:0,tw:1,vsy:1.06,rot:14,lean:8,lFh:30,lFk:20,lBh:78,lBk:48,kick:'B',smear:3,sa:190,impact:2,aFs:-20,aFe:40,aBs:-50,aBe:-20,op:1,mouth:2,brow:1},
        {plant:0,tw:0.8,vsx:0.9,rot:6,lean:16,lFh:40,lFk:20,lBh:40,lBk:10,kick:'B',aFs:20,aFe:80,aBs:-20,aBe:30,op:1,mouth:1},
        {plant:0,lean:8,lFh:100,lFk:10,lBh:60,lBk:-30,aFs:80,aFe:140,aBs:40,aBe:110,op:1}])},
      /* ---------- PULO DUPLO: MORTAL (mortal de costas encolhido, abre em cima) ---------- */
      mortal:{nome:'Mortal (pulo duplo)',n:5,kf:1,kind:'jump',hits:{2:1},hitsx:{2:{m:0.6,air:1,juggle:1,around:30}},z:[0,10,18,22,20],dur:i=>[50,50,50,50,60][i],pose:A([
        {plant:0,vsy:0.9,rot:-40,lean:10,lFh:130,lFk:20,lBh:118,lBk:6,aFs:150,aFe:170,aBs:140,aBe:160,op:1,brow:1,mouth:1,spin:2,sp0:300,sp1:360},
        {plant:0,rot:-130,lean:20,head:10,lFh:140,lFk:14,lBh:130,lBk:4,aFs:110,aFe:150,aBs:100,aBe:140,op:0,spin:2,sp0:230,sp1:330,mouth:1},
        {plant:0,rot:-220,lean:20,head:10,lFh:136,lFk:12,lBh:126,lBk:2,aFs:110,aFe:150,aBs:100,aBe:140,op:0,spin:2,sp0:140,sp1:240,mouth:2,kick:'F'},
        {plant:0,vsy:1.06,rot:-305,lean:0,lFh:60,lFk:40,lBh:20,lBk:-10,aFs:150,aFe:170,aBs:130,aBe:160,op:1,spin:2,sp0:60,sp1:150,mouth:1},
        {plant:0,vsy:1.04,rot:-350,lean:-4,lFh:30,lFk:20,lBh:-20,lBk:-30,aFs:120,aFe:150,aBs:-60,aBe:-30,op:1,mouth:3,brow:3}])},
      /* ---------- MERGULHO: PISÃO DE CALCANHAR (perna sobe reta, desce de calcanhar, quica) ---------- */
      pisao:{nome:'Pisão de calcanhar',n:6,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.5,heavy:1,around:40,reach:40,slam:1}},fxAt:{3:'bounceDust'},z:[26,30,14,0,6,0],move:[40,30,40,0,0,0],dur:i=>[70,60,40,120,90,110][i],pose:A([
        {plant:0,lean:-4,lFh:140,lFk:6,lBh:20,lBk:-40,aFs:150,aFe:170,aBs:120,aBe:150,op:1,brow:1,mouth:1},
        {plant:0,vsy:1.1,lean:-18,lFh:172,lFk:174,kick:'F',lBh:0,lBk:-10,aFs:100,aFe:140,aBs:-60,aBe:-20,op:1,brow:1,mouth:2},
        {plant:0,tw:0.6,vsy:1.06,lean:-4,lFh:100,lFk:104,kick:'F',smear:3,sa:180,lBh:-6,lBk:-20,aFs:60,aFe:120,aBs:-40,aBe:0,op:1,mouth:2,brow:1},
        {tw:1,vsy:0.86,lean:24,head:-8,lFh:40,lFk:24,kick:'F',impact:2,lBh:-60,lBk:-120,aFs:-30,aFe:10,aBs:20,aBe:60,op:1,mouth:2,brow:1},
        {plant:0,lift:6,vsy:1.04,lean:6,lFh:60,lFk:10,lBh:-30,lBk:-60,aFs:60,aFe:140,aBs:20,aBe:100,op:1,mouth:1},
        GI])},
      /* ---------- LAUNCH: MEIA-LUA DE COMPASSO pra cima (mão no chão, a perna termina apontando pro céu) ---------- */
      compasso:{nome:'Meia-lua de compasso',n:7,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1.1,launch:1,hi:1,reach:50}},move:[0,10,20,10,0,0,0],dur:i=>[80,60,40,120,90,100,110][i],pose:A([
        {vsy:0.9,lean:46,hx:2,head:10,lFh:44,lFk:10,lBh:-40,lBk:-54,aFs:20,aFe:6,aBs:6,aBe:-4,op:1,brow:1},
        {tw:-0.9,vsx:0.8,lean:64,head:16,hx:4,lFh:42,lFk:10,lBh:-104,lBk:-118,aFs:10,aFe:2,aBs:-2,aBe:-8,op:1,mouth:1,brow:1},
        {vw:1,vsx:0.86,lean:68,head:16,hx:6,lFh:40,lFk:10,lBh:-160,lBk:-170,kick:'B',smear:2,sa:-100,aFs:10,aFe:2,aBs:-2,aBe:-8,op:1,mouth:2},
        {tw:0.6,vsy:1.06,lean:96,head:30,hx:8,lFh:38,lFk:10,lBh:150,lBk:152,kick:'B',smear:3,sa:-110,impact:2,aFs:14,aFe:4,aBs:-4,aBe:-10,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:62,head:16,hx:8,lFh:40,lFk:10,lBh:104,lBk:92,kick:'B',smear:1,sa:170,aFs:30,aFe:50,aBs:10,aBe:20,op:1,mouth:1},
        {lean:24,hx:8,lFh:44,lFk:8,lBh:-10,lBk:-50,aFs:40,aFe:130,aBs:20,aBe:100,op:1},
        GI])},
      /* ---------- AGARRÃO: TESOURA (prende com as pernas) + aperto ---------- */
      tesoura:{nome:'Tesoura (agarrão)',n:7,kf:1,kind:'grab',grab:1,hits:{2:1,4:2,6:3},hitsx:{2:{m:0.5,held:1},4:{m:0.5,held:1},6:{m:0.5,held:1}},hold:[[30,0],[28,0],[26,2],[28,0],[26,2],[28,0],[24,3]],move:[60,30,0,0,0,0,0],dur:i=>[70,90,90,80,90,80,110][i],pose:A([
        {plant:0,lift:6,lean:30,head:-6,lFh:110,lFk:100,lBh:60,lBk:70,aFs:20,aFe:0,aBs:10,aBe:-6,op:1,mouth:1,brow:1},
        {vsy:0.92,lean:-60,head:20,hx:-4,lFh:100,lFk:96,lBh:80,lBk:86,kick:'F',aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:2,brow:1,impact:1},
        {lean:-58,head:18,hx:-4,lFh:100,lFk:96,lBh:80,lBk:86,kick:'F',aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:2,brow:2,impact:1},
        {lean:-62,head:22,hx:-4,lFh:114,lFk:106,lBh:68,lBk:74,aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:1,brow:1},
        {lean:-58,head:18,hx:-4,lFh:100,lFk:96,lBh:80,lBk:86,kick:'F',aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:2,brow:2,impact:1},
        {lean:-62,head:22,hx:-4,lFh:114,lFk:106,lBh:68,lBk:74,aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:1,brow:1},
        {tw:-0.6,vsx:0.86,lean:-50,head:14,hx:-2,rot:-10,lFh:96,lFk:90,lBh:84,lBk:92,kick:'F',aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:2,brow:2,impact:2}])},
      // TESOURA AÉREA: fecha as pernas no zumbi no ar, gira por cima dele e crava no chão
      tesouraAr:{nome:'Tesoura aérea',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:1.5,air:1,spike:1,heavy:1,reach:30}},fxAt:{4:'impactCI'},z:[30,32,30,22,0,0,0],hold:[[26,0],[24,0],[14,10],[0,16],[16,0],[18,0],[22,0]],dur:i=>[60,70,60,50,140,100,110][i],pose:A([
        {plant:0,lean:20,lFh:120,lFk:110,lBh:60,lBk:80,aFs:100,aFe:140,aBs:60,aBe:110,op:1,mouth:1,brow:1},
        {plant:0,vsy:0.94,lean:-20,lFh:100,lFk:96,lBh:90,lBk:94,aFs:150,aFe:170,aBs:130,aBe:160,op:1,mouth:2,brow:1},
        {plant:0,rot:60,lean:0,lFh:96,lFk:90,lBh:88,lBk:92,aFs:170,aFe:176,aBs:160,aBe:170,op:1,mouth:2,spin:2,sp0:-20,sp1:60},
        {plant:0,vw:1,vsx:0.8,vsy:1.08,rot:150,lean:0,lFh:90,lFk:84,lBh:84,lBk:88,aFs:176,aFe:180,aBs:170,aBe:178,op:1,mouth:2,spin:2,sp0:40,sp1:150},
        {tw:1,vsy:0.84,lean:30,head:-8,hx:6,lFh:84,lFk:-20,lBh:10,lBk:-110,aFs:60,aFe:20,aBs:30,aBe:0,op:1,mouth:2,brow:1,impact:2},
        {vsy:0.94,lean:26,head:-6,hx:6,lFh:84,lFk:-16,lBh:6,lBk:-104,aFs:50,aFe:40,aBs:20,aBe:10,op:1,mouth:1,brow:1},
        GI])},
      // TESOURA SOLTA (arremesso pra frente): torce o quadril, vira de bruços e solta o zumbi longe com as duas pernas
      tesouraSolta:{nome:'Tesoura solta',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:1.2,knock:1,fling:1,reach:30}},hold:[[28,0],[26,4],[18,12],[34,10],[40,6],[40,6]],release:3,toss:{vx:200,vz:90},dur:i=>[80,70,50,110,100,110][i],pose:A([
        {lean:-60,head:20,hx:-4,lFh:94,lFk:92,lBh:86,lBk:90,aFs:-40,aFe:-30,aBs:-50,aBe:-36,op:1,mouth:1,brow:2},
        {tw:-1,vsx:0.8,lean:-40,head:12,rot:-20,lFh:130,lFk:120,lBh:110,lBk:116,aFs:-30,aFe:-20,aBs:-40,aBe:-30,op:1,mouth:2,brow:1},
        {vw:1,vsx:0.84,lean:50,head:14,lFh:150,lFk:160,kick:'F',smear:2,sa:200,lBh:140,lBk:150,aFs:10,aFe:0,aBs:0,aBe:-10,op:1,mouth:2},
        {tw:0.8,vsy:1.06,lean:56,head:16,hx:4,lFh:110,lFk:112,kick:'F',smear:3,sa:190,impact:2,lBh:96,lBk:98,aFs:14,aFe:4,aBs:-4,aBe:-10,op:1,mouth:2,brow:1},
        {lean:34,head:6,hx:6,lFh:60,lFk:-10,lBh:-20,lBk:-90,aFs:20,aFe:40,aBs:10,aBe:20,op:1,mouth:1},
        GI])},
      /* ---------- ESQUIVA: COCORINHA (agacha nos calcanhares, antebraço protege a cabeça) + RABO DE ARRAIA ---------- */
      cocorinha:{nome:'Cocorinha',n:4,kf:1,kind:'dodge',dur:i=>[50,110,110,90][i],pose:A([
        {vsy:0.9,lean:24,head:6,lFh:100,lFk:-20,lBh:30,lBk:-100,aFs:120,aFe:200,aBs:40,aBe:10,op:1,brow:1,mouth:1},
        {vsy:0.86,lean:30,head:10,hx:-2,lFh:118,lFk:-34,lBh:50,lBk:-124,aFs:140,aFe:216,aBs:20,aBe:-4,op:1,brow:2},
        {vsy:0.88,lean:28,head:8,hx:-2,lFh:116,lFk:-32,lBh:48,lBk:-120,aFs:136,aFe:212,aBs:24,aBe:0,op:1,brow:1,blink:1},
        {vsy:0.95,lean:20,head:2,lFh:90,lFk:-14,lBh:10,lBk:-90,aFs:90,aFe:170,aBs:30,aBe:60,op:1,brow:1}])},
      // RABO DE ARRAIA: da cocorinha, mãos no chão, gira de costas e o calcanhar de trás varre na horizontal
      raboArraia:{nome:'Rabo de arraia',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.6,heavy:1,knock:1,fling:1,reach:50}},move:[0,10,20,20,0,0],dur:i=>[40,40,40,140,100,110][i],pose:A([
        {tw:-1,vsx:0.8,vsy:0.88,lean:56,head:14,lFh:110,lFk:-20,lBh:30,lBk:-110,aFs:10,aFe:0,aBs:0,aBe:-10,op:1,brow:1},
        {vw:1,vsx:0.76,lean:76,head:20,lFh:60,lFk:10,lBh:-100,lBk:-110,aFs:8,aFe:0,aBs:-4,aBe:-10,op:1,mouth:1,smear:1,sa:-40,kick:'B'},
        {vw:1,vsx:0.9,lean:80,head:22,hx:2,lFh:50,lFk:10,lBh:-160,lBk:-164,kick:'B',smear:2,sa:-80,aFs:8,aFe:0,aBs:-4,aBe:-10,op:1,mouth:2},
        {tw:0.8,vsy:1.05,lean:112,head:30,hx:4,lFh:46,lFk:10,lBh:100,lBk:98,kick:'B',smear:3,sa:-150,impact:2,aFs:10,aFe:0,aBs:-4,aBe:-10,op:1,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:84,head:20,hx:6,lFh:44,lFk:10,lBh:56,lBk:30,kick:'B',smear:1,sa:150,aFs:20,aFe:10,aBs:6,aBe:-4,op:1,mouth:1},
        GI])},
      /* ---------- SPECIAL I: BERIMBAU CHAMANDO (tira o berimbau das costas e toca; o som faz os zumbis flutuarem) ---------- */
      berimbau:{nome:'Berimbau Chamando',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.4,around:90,float:1.5}},fxAt:{3:'kaua_onda',4:'kaua_onda'},dur:i=>[90,70,60,360,360,300][i],pose:A([
        {prop:'berimbau',bb:150,tw:-0.6,vsx:0.88,lean:6,lFh:30,lFk:6,lBh:-30,lBk:-40,aFs:150,aFe:130,aBs:-30,aBe:10,op:0,brow:1,mouth:1},
        {prop:'berimbau',bb:178,lean:-4,lFh:44,lFk:4,lBh:-40,lBk:-48,aFs:50,aFe:140,aBs:-20,aBe:-60,op:0,brow:1,mouth:3},
        {prop:'berimbau',bb:176,tw:-0.4,lean:-6,lFh:46,lFk:4,lBh:-42,lBk:-50,aFs:52,aFe:142,aBs:-40,aBe:-100,op:0,brow:1,mouth:1},
        {prop:'berimbau',bb:174,tw:0.4,vsy:1.04,lean:2,lFh:48,lFk:4,lBh:-42,lBk:-50,aFs:52,aFe:140,aBs:40,aBe:100,op:0,som:3,mouth:3,brow:3,impact:1},
        {prop:'berimbau',bb:180,vsy:0.97,lean:8,hx:2,lFh:56,lFk:-4,lBh:-34,lBk:-56,aFs:50,aFe:144,aBs:20,aBe:60,op:0,som:2,mouth:4,brow:3},
        {prop:'berimbau',bb:176,lean:4,lFh:50,lFk:2,lBh:-40,lBk:-50,aFs:52,aFe:140,aBs:44,aBe:110,op:0,som:3,mouth:3,brow:3,blink:2}])},
      /* ---------- SPECIAL O: PARAFUSO LUNAR (sobe em espiral levando todos e crava no chão) ---------- */
      spParafuso:{nome:'Parafuso Lunar',n:10,kf:1,hits:{3:1,8:2},hitsx:{3:{m:0.5,launch:1,around:80},8:{m:2.5,heavy:1,spike:1,around:80,slam:1}},fxAt:{2:'kaua_espiral',8:'impactBig'},
        z:[0,12,34,54,66,70,64,40,0,0],dur:i=>[120,60,70,70,70,90,70,40,180,140][i],pose:A([
        {vsy:0.82,tw:-0.8,vsx:0.86,lean:30,head:-6,lFh:96,lFk:-30,lBh:20,lBk:-110,aFs:-20,aFe:-10,aBs:-30,aBe:-20,op:1,brow:1,mouth:1},
        {plant:0,vsy:1.14,lean:-6,head:-10,lFh:14,lFk:8,lBh:-10,lBk:-14,aFs:176,aFe:180,aBs:168,aBe:178,op:1,mouth:2,brow:1,lua:1,spin:1,sp0:180,sp1:300},
        {plant:0,vw:1,vsx:0.66,vsy:1.08,lean:0,lFh:20,lFk:10,lBh:110,lBk:116,kick:'B',aFs:120,aFe:150,aBs:150,aBe:170,op:1,mouth:2,lua:1,spin:1,sp0:240,sp1:420},
        {plant:0,tw:0.8,vsy:1.04,lean:-20,lFh:100,lFk:102,kick:'F',smear:3,sa:-80,impact:2,lBh:20,lBk:-20,aFs:-30,aFe:20,aBs:120,aBe:160,op:1,mouth:2,brow:1,lua:1,spin:1,sp0:0,sp1:200},
        {plant:0,vw:1,vsx:0.7,lean:-10,lFh:30,lFk:20,lBh:112,lBk:118,kick:'B',smear:2,sa:-60,aFs:150,aFe:170,aBs:110,aBe:150,op:1,mouth:2,lua:1,spin:1,sp0:120,sp1:330},
        {plant:0,rot:-20,lean:10,lFh:130,lFk:20,lBh:110,lBk:0,aFs:160,aFe:178,aBs:150,aBe:172,op:0,mouth:2,brow:1,lua:1},
        {plant:0,rot:150,vsy:1.06,lean:0,lFh:20,lFk:30,lBh:-10,lBk:0,aFs:170,aFe:176,aBs:160,aBe:172,op:1,mouth:2,lua:1,spin:2,sp0:-30,sp1:150},
        {plant:0,vw:1,vsx:0.74,vsy:1.14,rot:180,lean:0,lFh:10,lFk:6,lBh:-6,lBk:-4,aFs:178,aFe:180,aBs:176,aBe:180,op:1,mouth:2,lua:1,spin:1,sp0:0,sp1:330},
        {tw:1,vsy:0.82,lean:34,head:-10,hx:4,lFh:84,lFk:-24,kick:'F',lBh:10,lBk:-118,aFs:66,aFe:30,aBs:-30,aBe:-60,op:0,mouth:2,brow:2,impact:2,lua:1},
        {vsy:0.96,lean:16,head:-4,hx:4,lFh:60,lFk:-6,lBh:-24,lBk:-70,aFs:60,aFe:150,aBs:-10,aBe:30,op:1,mouth:3,brow:3}])},
    };
  }
  return {anims};
})();
