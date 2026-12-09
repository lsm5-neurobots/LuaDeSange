/* TONHO_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Tonho Machado (rig LENHADOR, hub/lenhador.js). DESIGN-ELENCO.md 2.11 e src/data/elenco/tonho.ts.
   Silhueta: grandalhão selvagem que gira; o machado de duas mãos leva o corpo inteiro e ele deixa o giro passar do
   ponto (vira de costas — vw:1, suspensório em X — e de quina, vsx<0.6). Ritmo lento-lento-RÁPIDO.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto com squash (vsy<1) e
   lascas, follow-through girando, stretch (vsy>1) na subida.
   Campos extras de pose lidos pelo frame() do LENHADOR:
     tl:'serra' motosserra na mão no lugar do machado · inhand:0 + toolBehind:1 = machado atravessado nas costas
     solto:1 (com inhand:0) = machado fora do corpo (voando: FX tonho_machado) · tora:1 tora deitada no pé (pra chutar)
     chip:1|2 lascas de madeira na lâmina · serra:1|2 fumaça do motor + tremida · furia:1|2 vapor vermelho da fúria
   Campos de anim (motor): hits/hitsx (iguais a tonho.ts), z, move, grab/hold/release/toss, loop, fxAt {quadro:'tonho_*'|kind}. Todas kf:1. */
const TONHO_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const LOW={lFh:64,lFk:-24,lBh:-10,lBk:-76};
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};
    const SPIN={nowide:1,plant:0,lift:3,lean:4,lFh:34,lFk:8,lBh:-24,lBk:-34,mouth:2,brow:1};
    const GRIP={inhand:0,toolBehind:1,two:0};
    const S=(o)=>Object.assign({tl:'serra'},o);
    return {
      /* ---------- BASIC: lento-lento-RÁPIDO ---------- */
      // MACHADADA LARGA: arma de quina, varre na cintura (pega ±20 em y) e o giro passa do ponto até virar de costas
      tMachLarga:{nome:'Machadada larga',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.2,reach:56,yTol:20}},move:[0,20,40,30,10,0],dur:i=>[120,40,40,90,110,110][i],pose:A([
        {tw:-1,vsx:0.82,lean:-8,hx:-4,head:-2,aFs:-40,aFe:-120,bA:250,lFh:40,lFk:-6,lBh:-30,lBk:-56,brow:1,mouth:1},
        {tw:-0.2,vsx:0.88,lean:8,hx:3,aFs:30,aFe:20,bA:200,smear:2,sa:262,lFh:50,lFk:4,lBh:-34,lBk:-56,mouth:2,brow:1},
        {tw:0.5,vsx:0.92,lean:20,hx:9,aFs:70,aFe:80,bA:140,smear:3,sa:262,lFh:60,lFk:8,lBh:-42,lBk:-54,mouth:2,brow:1},
        {tw:1,vsy:0.96,lean:30,hx:16,head:-12,aFs:88,aFe:94,bA:96,smear:3,sa:210,impact:2,chip:1,lFh:66,lFk:10,lBh:-46,lBk:-54,mouth:2,brow:1},
        {vw:1,vsx:0.84,lean:24,hx:16,head:-4,aFs:76,aFe:56,bA:20,smear:1,sa:96,lFh:66,lFk:10,lBh:-46,lBk:-54,mouth:1,brow:1},
        {tw:0.3,lean:10,hx:8,aFs:20,aFe:60,bA:60,lFh:50,lFk:6,lBh:-34,lBk:-48,mouth:1}])},
      // MACHADADA POR CIMA: sobe esticado com o machado atrás da cabeça e racha pra baixo (squash + lascas)
      tMachCima:{nome:'Machadada por cima',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.2,reach:56,yTol:20}},move:[0,0,30,20,0,0],dur:i=>[90,80,40,100,110,110][i],pose:A([
        {vsy:1.06,lean:-12,head:-8,lift:2,aFs:170,aFe:200,bA:230,lFh:30,lFk:0,lBh:-20,lBk:-30,brow:1,mouth:1},
        {tw:-0.8,vsx:0.86,vsy:1.08,lean:-18,head:-10,lift:4,plant:0,aFs:180,aFe:216,bA:254,lFh:34,lFk:-4,lBh:-18,lBk:-34,brow:1,mouth:3},
        {tw:0.5,lean:18,hx:6,aFs:120,aFe:110,bA:110,smear:3,sa:254,lFh:50,lFk:4,lBh:-30,lBk:-50,mouth:2,brow:1},
        {tw:1,vsy:0.88,lean:42,hx:14,head:-14,aFs:68,aFe:44,bA:12,smear:2,sa:170,impact:2,chip:2,lFh:76,lFk:-16,lBh:-16,lBk:-80,mouth:2,brow:1},
        {tw:0.9,vsy:0.92,lean:40,hx:14,head:-10,aFs:64,aFe:42,bA:14,chip:1,lFh:74,lFk:-14,lBh:-18,lBk:-78,mouth:1,brow:1},
        {tw:0.3,lean:14,hx:8,aFs:20,aFe:60,bA:60,lFh:54,lFk:-4,lBh:-28,lBk:-60,mouth:1}])},
      // MACHADADA RÁPIDA: arma curto, gira de costas num estalo e o revés derruba (o ritmo acelera aqui)
      machadaRapida:{nome:'Machadada rápida',n:6,kf:1,hits:{2:1},hitsx:{2:{m:1.6,heavy:1,knock:1,reach:56,yTol:20}},move:[20,60,40,10,0,0],dur:i=>[40,30,40,90,90,100][i],pose:A([
        {tw:-0.6,vsx:0.86,lean:4,hx:-2,aFs:120,aFe:150,bA:190,lFh:44,lFk:0,lBh:-30,lBk:-50,brow:1,mouth:1},
        {vw:1,vsx:0.7,lean:12,hx:4,aFs:100,aFe:120,bA:160,smear:2,sa:190,lFh:56,lFk:6,lBh:-38,lBk:-54,mouth:2,brow:1},
        {tw:1,vsy:0.95,lean:30,hx:16,head:-12,aFs:86,aFe:80,bA:60,smear:3,sa:200,impact:2,chip:1,lFh:68,lFk:10,lBh:-46,lBk:-54,mouth:2,brow:1},
        {tw:1,vsx:0.8,lean:34,hx:16,head:-10,aFs:40,aFe:0,bA:-50,smear:1,sa:60,lFh:70,lFk:10,lBh:-48,lBk:-56,mouth:1,brow:1},
        {tw:0.6,lean:22,hx:12,aFs:30,aFe:40,bA:20,lFh:60,lFk:8,lBh:-40,lBk:-52,mouth:1},
        {tw:0.2,lean:10,hx:6,aFs:20,aFe:60,bA:60,lFh:48,lFk:4,lBh:-32,lBk:-46}])},
      /* ---------- CHARGE: RACHA-TORA ---------- */
      tCargaHold:{nome:'Racha-tora: carregando',n:4,kf:1,loop:1,dur:()=>70,pose:A([
        Object.assign({},LOW,{tw:-1,vsx:0.86,vsy:0.92,lean:-6,hx:-3,aFs:170,aFe:210,bA:250,furia:1,brow:2,mouth:2}),
        Object.assign({},LOW,{tw:-1,vsx:0.85,vsy:0.91,lean:-5,hx:-2,aFs:172,aFe:212,bA:252,brow:2,mouth:3}),
        Object.assign({},LOW,{tw:-1,vsx:0.86,vsy:0.92,lean:-6,hx:-4,aFs:170,aFe:210,bA:250,furia:2,brow:2,mouth:2}),
        Object.assign({},LOW,{tw:-1,vsx:0.85,vsy:0.91,lean:-5,hx:-2,aFs:172,aFe:213,bA:252,brow:2,mouth:3})])},
      // solta: pula pesado, crava o machado e a rachadura corre pela faixa (lança)
      tRacha:{nome:'Racha-tora',n:8,kf:1,hits:{4:1},hitsx:{4:{m:1.6,launch:1,wave:1,reach:160}},fxAt:{4:'tonho_racha'},z:[0,8,14,6,0,0,0,0],dur:i=>[60,60,80,40,110,120,100,120][i],pose:A([
        {tw:-0.6,vsx:0.88,lean:-4,aFs:170,aFe:200,bA:230,lFh:44,lFk:-6,lBh:-30,lBk:-56,mouth:2,brow:1},
        {nowide:1,plant:0,vsy:1.1,lean:-10,head:-10,aFs:178,aFe:214,bA:250,lFh:24,lFk:-6,lBh:-22,lBk:-34,mouth:3,brow:1},
        {nowide:1,plant:0,tw:-0.9,vsx:0.84,vsy:1.06,lean:-18,head:-12,aFs:182,aFe:220,bA:262,lFh:70,lFk:10,lBh:10,lBk:-50,mouth:3,brow:1},
        {nowide:1,plant:0,tw:0.5,lean:18,hx:6,aFs:124,aFe:112,bA:110,smear:3,sa:262,lFh:66,lFk:-6,lBh:-6,lBk:-60,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:46,hx:16,head:-16,aFs:66,aFe:42,bA:4,smear:2,sa:180,impact:2,chip:2,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.9,vsy:0.9,lean:44,hx:16,head:-12,aFs:62,aFe:40,bA:8,chip:1,mouth:2,brow:1}),
        Object.assign({},LOW,{tw:0.4,vsy:1.04,lean:6,hx:10,head:-6,aFs:120,aFe:150,bA:170,mouth:3,brow:1}),
        {tw:0.2,lean:8,hx:4,aFs:20,aFe:60,bA:60,lFh:44,lFk:2,lBh:-30,lBk:-42,mouth:1}])},
      /* ---------- SPRINT: TORA ROLANDO (chuta a tora pela faixa) ---------- */
      toraChute:{nome:'Tora rolando',n:5,kf:1,kind:'dash',fxAt:{2:'impactCI'},dur:i=>[90,50,80,100,110][i],pose:A([
        {tora:1,nowide:1,tw:-0.6,vsx:0.88,lean:14,hx:-4,aFs:10,aFe:50,bA:40,lFh:40,lFk:-6,lBh:-50,lBk:-110,brow:1,mouth:1},
        {tora:1,nowide:1,tw:0.2,lean:0,hx:-2,aFs:20,aFe:60,bA:50,lFh:70,lFk:40,kick:'F',smear:2,sa:-40,lBh:-20,lBk:-32,mouth:2,brow:1},
        {nowide:1,tw:0.9,vsy:1.04,lean:-18,hx:4,aFs:40,aFe:80,bA:70,lFh:96,lFk:94,kick:'F',smear:3,sa:-20,impact:2,lBh:-16,lBk:-26,mouth:2,brow:1},
        {nowide:1,tw:1,lean:-14,hx:6,aFs:30,aFe:70,bA:60,lFh:92,lFk:80,kick:'F',smear:1,sa:40,lBh:-14,lBk:-24,mouth:3,brow:1},
        {tw:0.3,lean:8,hx:4,aFs:10,aFe:60,bA:58,lFh:44,lFk:2,lBh:-30,lBk:-42,mouth:3}])},
      /* ---------- UNIQUE: MACHADADA GIRATÓRIA (tornado que anda, laço) ---------- */
      tGiro:{nome:'Machadada giratória',n:6,kf:1,loop:1,kind:'area',hits:{3:1},hitsx:{3:{m:0.35,around:46}},fxAt:{0:'tonho_giro'},dur:()=>55,pose:A([
        Object.assign({},SPIN,{tw:1,aFs:90,aFe:92,bA:92,smear:3,sa:200,lean:6}),
        Object.assign({},SPIN,{vsx:0.55,tw:0.2,aFs:84,aFe:86,bA:86,smear:2,sa:150,lift:5}),
        Object.assign({},SPIN,{vw:1,vsx:0.92,aFs:90,aFe:92,bA:92,smear:3,sa:200,lean:6}),
        Object.assign({},SPIN,{vw:1,vsx:0.55,aFs:84,aFe:86,bA:86,smear:2,sa:150,lift:5}),
        Object.assign({},SPIN,{tw:0.5,vsx:0.86,aFs:92,aFe:96,bA:100,smear:3,sa:220,lean:8}),
        Object.assign({},SPIN,{tw:1,aFs:88,aFe:90,bA:90,smear:2,sa:180,lift:4,impact:1})])},
      /* ---------- AIR: MACHADO VOADOR (arremessa na diagonal; o FX tonho_machado volta) ---------- */
      airMachado:{nome:'Machado voador',n:5,kf:1,dur:i=>[70,40,90,100,110][i],pose:A([
        {nowide:1,plant:0,two:0,tw:-1,vsx:0.84,lean:-12,head:-6,aFs:176,aFe:220,bA:260,aBs:80,aBe:120,lFh:100,lFk:20,lBh:40,lBk:-50,brow:1,mouth:1},
        {nowide:1,plant:0,two:0,tw:0.4,lean:10,aFs:130,aFe:120,bA:110,smear:3,sa:260,aBs:-20,aBe:20,lFh:86,lFk:6,lBh:26,lBk:-54,mouth:2,brow:1},
        Object.assign({},GRIP,{solto:1,nowide:1,plant:0,tw:1,vsy:1.04,lean:24,hx:4,head:-10,aFs:84,aFe:70,aBs:-40,aBe:-10,lFh:70,lFk:-14,lBh:6,lBk:-70,mouth:2,brow:1}),
        Object.assign({},GRIP,{solto:1,nowide:1,plant:0,tw:0.8,lean:20,aFs:50,aFe:30,aBs:-30,aBe:0,lFh:76,lFk:-6,lBh:10,lBk:-62,mouth:3}),
        Object.assign({},GRIP,{solto:1,nowide:1,plant:0,lean:6,aFs:70,aFe:110,aBs:40,aBe:90,lFh:90,lFk:10,lBh:30,lBk:-50,mouth:3,brow:3})])},
      /* ---------- MERGULHO: CAIR DE TORA (cambalhota no ar e crava) ---------- */
      tCairTora:{nome:'Cair de tora',n:7,kf:1,kind:'dive',hits:{4:1},hitsx:{4:{m:1.8,heavy:1,spike:1,around:50,slam:1}},fxAt:{4:'bounceDust'},z:[0,14,34,22,0,0,0],move:[0,60,70,60,0,0,0],dur:i=>[90,70,100,50,110,180,120][i],pose:A([
        Object.assign({},LOW,{vsy:0.86,lean:26,head:-6,aFs:-30,aFe:-20,bA:200,brow:1}),
        {nowide:1,plant:0,vsy:1.1,lean:-8,head:-12,lFh:24,lFk:-8,lBh:-20,lBk:-30,aFs:156,aFe:176,bA:206,mouth:1,brow:1},
        {nowide:1,plant:0,vw:1,rot:-140,vsx:0.86,lean:30,head:14,lFh:124,lFk:24,lBh:114,lBk:14,aFs:110,aFe:170,bA:210,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,lean:22,hx:6,lFh:80,lFk:-6,lBh:20,lBk:-50,aFs:110,aFe:110,bA:110,smear:3,sa:256,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.82,lean:48,hx:16,head:-16,aFs:66,aFe:42,bA:2,smear:2,sa:170,impact:2,chip:2,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.9,vsy:0.9,lean:44,hx:16,head:-12,aFs:62,aFe:40,bA:8,chip:1,mouth:1,brow:1}),
        Object.assign({},LOW,{lean:14,hx:8,aFs:20,aFe:60,bA:60,mouth:1})])},
      /* ---------- LAUNCH: MACHADADA DE BAIXO ---------- */
      tMachBaixo:{nome:'Machadada de baixo',n:6,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1.2,launch:1,reach:50}},move:[0,30,40,0,0,0],dur:i=>[100,40,60,110,110,120][i],pose:A([
        Object.assign({},LOW,{tw:-0.9,vsx:0.86,vsy:0.88,lean:26,head:4,hx:-2,aFs:-10,aFe:-30,bA:-150,brow:1}),
        {tw:-0.1,vsy:0.94,lean:14,aFs:20,aFe:10,bA:-50,smear:2,sa:-150,lFh:56,lFk:-14,lBh:-16,lBk:-62,mouth:1,brow:1},
        {nowide:1,tw:1,vsy:1.12,lean:-12,head:-14,hx:6,lift:8,plant:0,aFs:150,aFe:172,bA:182,smear:3,sa:-60,impact:2,chip:1,lFh:24,lFk:2,lBh:-30,lBk:-36,mouth:2,brow:1},
        {nowide:1,tw:0.8,vsx:0.92,vsy:1.04,lean:-14,lift:5,plant:0,aFs:166,aFe:196,bA:214,lFh:22,lFk:2,lBh:-32,lBk:-38,mouth:1},
        Object.assign({},LOW,{vsy:0.9,lean:14,hx:4,aFs:60,aFe:100,bA:120,mouth:1}),
        {tw:0.2,lean:8,hx:2,aFs:20,aFe:60,bA:60,lFh:44,lFk:2,lBh:-30,lBk:-42}])},
      /* ---------- AGARRÃO: GIRA-GIRA (pega pela perna e gira; o corpo do zumbi acerta em volta) ---------- */
      giraGira:{nome:'Gira-gira',n:8,kf:1,kind:'grab',grab:1,hits:{2:1,4:2,6:3},hitsx:{2:{m:0.4,around:44},4:{m:0.4,around:44},6:{m:0.4,around:44}},hold:[[22,0],[24,10],[36,16],[0,18],[-36,16],[0,18],[36,16],[0,18]],move:[40,0,0,0,0,0,0,0],dur:i=>[90,90,70,60,70,60,70,60][i],pose:A([
        Object.assign({},LOW,GRIP,{lean:30,hx:6,aFs:56,aFe:36,aBs:52,aBe:32,mouth:1,brow:1}),
        Object.assign({},GRIP,{vsy:1.04,lean:-6,hx:2,aFs:90,aFe:110,aBs:86,aBe:106,lFh:44,lFk:-4,lBh:-30,lBk:-50,mouth:2,brow:2}),
        Object.assign({},GRIP,SPIN,{tw:1,lean:-14,aFs:92,aFe:96,aBs:88,aBe:92,lift:2}),
        Object.assign({},GRIP,SPIN,{vsx:0.55,lean:-12,aFs:86,aFe:90,aBs:82,aBe:86,lift:4}),
        Object.assign({},GRIP,SPIN,{vw:1,vsx:0.92,lean:-14,aFs:92,aFe:96,aBs:88,aBe:92,lift:2}),
        Object.assign({},GRIP,SPIN,{vw:1,vsx:0.55,lean:-12,aFs:86,aFe:90,aBs:82,aBe:86,lift:4}),
        Object.assign({},GRIP,SPIN,{tw:1,lean:-14,aFs:92,aFe:96,aBs:88,aBe:92,lift:2,mouth:3}),
        Object.assign({},GRIP,SPIN,{vsx:0.55,lean:-12,aFs:86,aFe:90,aBs:82,aBe:86,lift:4,mouth:3})])},
      // SOLTA LONGE (→J): última volta de costas, solta o zumbi lá na frente e cambaleia tonto
      tSoltaLonge:{nome:'Solta longe',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:1.4,knock:1,fling:1,reach:30}},hold:[[-36,16],[0,18],[30,18],[42,16],[42,16],[42,16]],release:3,toss:{vx:260,vz:70},dur:i=>[70,60,50,110,140,130][i],pose:A([
        Object.assign({},GRIP,SPIN,{vw:1,vsx:0.92,lean:-14,aFs:92,aFe:96,aBs:88,aBe:92}),
        Object.assign({},GRIP,SPIN,{vsx:0.55,lean:-16,aFs:86,aFe:90,aBs:82,aBe:86,lift:5}),
        Object.assign({},GRIP,{tw:0.6,lean:-6,hx:4,aFs:100,aFe:110,aBs:96,aBe:106,smear:0,lFh:50,lFk:4,lBh:-34,lBk:-50,mouth:2,brow:1}),
        Object.assign({},GRIP,{tw:1,vsy:1.04,lean:26,hx:12,head:-10,aFs:96,aFe:88,aBs:92,aBe:84,lFh:70,lFk:10,lBh:-48,lBk:-56,mouth:2,brow:1}),
        Object.assign({},GRIP,{tw:0.6,lean:-8,hx:8,head:10,aFs:30,aFe:60,aBs:-20,aBe:20,lFh:30,lFk:20,lBh:-40,lBk:-50,mouth:3,brow:2,blink:1}),
        Object.assign({},GRIP,{lean:6,hx:4,aFs:20,aFe:50,aBs:10,aBe:40,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3})])},
      // POR CIMA (←J): ergue o zumbi pela perna por cima da cabeça e racha ele no chão atrás, como um machado
      tPorCima:{nome:'Por cima',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:1.5,heavy:1,knock:1,both:1,reach:30}},hold:[[22,0],[16,20],[0,50],[-22,40],[-38,0],[-38,0],[-38,0]],release:4,toss:{vx:-120,vz:20},dur:i=>[90,100,90,60,120,140,130][i],pose:A([
        Object.assign({},LOW,GRIP,{lean:26,hx:6,aFs:70,aFe:60,aBs:66,aBe:56,mouth:1,brow:1}),
        Object.assign({},GRIP,{vsy:1.02,lean:4,aFs:130,aFe:160,aBs:126,aBe:156,lFh:44,lFk:-4,lBh:-30,lBk:-50,mouth:2,brow:2}),
        Object.assign({},GRIP,{vsy:1.08,lean:-14,head:-12,aFs:176,aFe:190,aBs:172,aBe:186,lFh:36,lFk:0,lBh:-24,lBk:-40,mouth:3,brow:1}),
        Object.assign({},GRIP,{tw:-1,vsx:0.84,vsy:1.04,lean:-26,head:-14,hx:-4,aFs:210,aFe:236,aBs:204,aBe:230,smear:0,lFh:40,lFk:-6,lBh:-22,lBk:-50,mouth:2,brow:1}),
        Object.assign({},GRIP,{tw:-1,vsx:0.86,vsy:0.88,lean:-36,hx:-8,head:-16,aFs:240,aFe:262,aBs:234,aBe:256,lFh:44,lFk:-24,lBh:-8,lBk:-72,mouth:2,brow:1}),
        Object.assign({},GRIP,{tw:-0.3,vsy:0.94,lean:-10,hx:-4,aFs:120,aFe:170,aBs:110,aBe:160,lFh:44,lFk:-10,lBh:-20,lBk:-60,mouth:3,brow:1}),
        Object.assign({},LOW,GRIP,{lean:10,aFs:20,aFe:50,aBs:10,aBe:40,mouth:3,brow:3})])},
      /* ---------- ESQUIVA: PASSO DE MATO (pulinho pra trás agachado, machado na frente) ---------- */
      tPassoMato:{nome:'Passo de mato',n:4,kf:1,kind:'dodge',dur:i=>[40,90,70,90][i],pose:A([
        Object.assign({},LOW,{tw:-0.6,vsx:0.86,vsy:0.88,lean:20,aFs:2,aFe:60,bA:58,brow:1}),
        {nowide:1,plant:0,lift:8,vsy:1.06,lean:-10,head:-4,hx:-4,aFs:10,aFe:70,bA:66,lFh:50,lFk:-20,lBh:-10,lBk:-60,mouth:1,brow:1},
        Object.assign({},LOW,{vsy:0.88,lean:18,hx:-2,aFs:4,aFe:60,bA:58,brow:1}),
        {lean:8,aFs:2,aFe:60,bA:58,lFh:44,lFk:2,lBh:-30,lBk:-42}])},
      /* ---------- SPECIAL U: "MADEIRA!" (2 machadadas no tronco, grita com a mão na boca, a árvore cai pela faixa) ---------- */
      spMadeira:{nome:'"MADEIRA!"',n:8,kf:1,hits:{5:1},hitsx:{5:{m:3,heavy:1,knock:1,reach:240}},fxAt:{1:'tonho_arvore'},dur:i=>[150,110,120,110,160,200,180,160][i],pose:A([
        {tw:-1,vsx:0.82,lean:-8,hx:-4,aFs:-40,aFe:-120,bA:250,lFh:40,lFk:-6,lBh:-30,lBk:-56,brow:1,mouth:1},
        {tw:1,vsy:0.96,lean:30,hx:14,head:-12,aFs:88,aFe:94,bA:96,smear:3,sa:250,impact:2,chip:2,lFh:66,lFk:10,lBh:-46,lBk:-54,mouth:2,brow:1},
        {tw:-1,vsx:0.82,lean:-6,hx:-2,aFs:-36,aFe:-116,bA:246,lFh:44,lFk:-4,lBh:-30,lBk:-54,brow:1,mouth:3},
        {tw:1,vsy:0.95,lean:32,hx:15,head:-12,aFs:88,aFe:92,bA:94,smear:3,sa:246,impact:2,chip:2,lFh:66,lFk:10,lBh:-46,lBk:-54,mouth:2,brow:1},
        {two:0,vsy:1.06,lean:-8,head:-12,hx:4,aFs:10,aFe:0,bA:-10,aBs:120,aBe:206,lFh:44,lFk:0,lBh:-28,lBk:-40,mouth:2,brow:1},
        {two:0,tw:0.8,lean:10,hx:6,head:-4,aFs:10,aFe:0,bA:-10,aBs:92,aBe:96,lFh:54,lFk:4,lBh:-34,lBk:-48,mouth:3,brow:3},
        {vsy:1.03,lean:-4,hx:4,aFs:34,aFe:150,bA:236,toolBehind:1,aBs:-10,aBe:20,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3},
        {lean:6,aFs:2,aFe:60,bA:58,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3,blink:2}])},
      /* ---------- SPECIAL I: FÚRIA DO MATO (encolhe, ruge pro céu com o machado no alto, aura vermelha) ---------- */
      spFuria:{nome:'Fúria do Mato',n:6,kf:1,fxAt:{1:'tonho_furia'},dur:i=>[140,180,120,180,160,140][i],pose:A([
        Object.assign({},LOW,{vsy:0.86,lean:24,head:6,aFs:10,aFe:40,bA:40,brow:2,mouth:3}),
        {vsy:1.08,lean:-10,head:-18,aFs:170,aFe:182,bA:184,lFh:44,lFk:-4,lBh:-30,lBk:-50,furia:2,mouth:2,brow:1},
        {vsy:1.04,lean:-6,head:-14,aFs:160,aFe:176,bA:180,lFh:44,lFk:-4,lBh:-30,lBk:-50,furia:1,mouth:2,brow:1},
        {two:0,vsy:1.06,lean:-12,head:-18,aFs:140,aFe:156,bA:200,aBs:140,aBe:170,lFh:50,lFk:-8,lBh:-32,lBk:-56,furia:2,mouth:2,brow:1},
        {two:0,vsy:1.04,lean:-10,head:-16,aFs:142,aFe:158,bA:204,aBs:138,aBe:166,lFh:50,lFk:-8,lBh:-32,lBk:-56,furia:2,mouth:2,brow:1},
        Object.assign({},LOW,{lean:10,aFs:2,aFe:60,bA:58,furia:1,mouth:3,brow:2})])},
      /* ---------- SPECIAL O: MOTOSSERRA (puxa a cordinha, levanta roncando, serra andando e finaliza mandando longe) ---------- */
      spSerra:{nome:'Motosserra',n:10,kf:1,hits:{4:1,8:2},hitsx:{4:{m:0.3,reach:50},8:{m:2.4,heavy:1,knock:1,fling:1,reach:50}},fxAt:{4:'tonho_serragem',8:'impactBig'},move:[0,0,0,40,40,40,40,0,40,0],dur:i=>[140,110,160,90,90,90,90,90,60,200][i],pose:A([
        S({two:0,lean:18,hx:-2,head:4,aFs:30,aFe:60,bA:80,aBs:40,aBe:20,lFh:46,lFk:-8,lBh:-30,lBk:-56,brow:1}),
        S({two:0,tw:-0.6,vsx:0.88,lean:6,head:-4,aFs:36,aFe:66,bA:86,aBs:-60,aBe:-150,lFh:44,lFk:-4,lBh:-30,lBk:-52,serra:1,mouth:2,brow:1}),
        S({vsy:1.06,lean:-10,head:-14,aFs:150,aFe:170,bA:170,lFh:44,lFk:-4,lBh:-30,lBk:-50,serra:2,mouth:2,brow:1}),
        S({tw:0.5,lean:20,hx:8,aFs:84,aFe:90,bA:96,lFh:60,lFk:6,lBh:-40,lBk:-54,serra:2,smear:1,sa:170,mouth:2,brow:1}),
        S({tw:1,lean:26,hx:12,head:-8,aFs:86,aFe:92,bA:98,lFh:66,lFk:8,lBh:-46,lBk:-54,serra:2,impact:1,chip:1,mouth:2,brow:1}),
        S({tw:1,lean:24,hx:13,head:-6,aFs:84,aFe:90,bA:94,lFh:40,lFk:-20,lBh:-20,lBk:-80,serra:1,chip:2,mouth:3,brow:1}),
        S({tw:1,lean:26,hx:12,head:-8,aFs:86,aFe:93,bA:100,lFh:66,lFk:8,lBh:-46,lBk:-54,serra:2,impact:1,chip:1,mouth:2,brow:1}),
        S({tw:-0.9,vsx:0.86,vsy:1.06,lean:-16,head:-12,lift:3,aFs:176,aFe:210,bA:240,lFh:36,lFk:-4,lBh:-20,lBk:-36,serra:2,mouth:3,brow:1}),
        S({tw:1,vsy:0.92,lean:36,hx:16,head:-14,aFs:80,aFe:60,bA:30,smear:3,sa:240,impact:2,chip:2,lFh:72,lFk:10,lBh:-48,lBk:-56,serra:2,mouth:2,brow:1}),
        S({two:0,vsy:1.04,lean:-6,hx:8,head:-14,aFs:140,aFe:160,bA:150,aBs:20,aBe:60,lFh:44,lFk:2,lBh:-30,lBk:-44,serra:1,mouth:3,brow:3})])},
    };
  }
  return {anims};
})();
