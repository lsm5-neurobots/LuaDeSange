/* SOCORRO_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo de Dona Socorro (rig PEDREIRA, hub/pedreira.js). DESIGN-ELENCO.md 2.8 e src/data/elenco/socorro.ts.
   Silhueta: baixa, larga e PESADA; a picareta de duas mãos conduz o corpo e sempre termina NO CHÃO (squash forte,
   pedra voando). Ritmo de obra: lento-lento-curto-BUM (antecipação longa, ativo curto, recuperação longa).
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto com squash (vsy<1) ou
   esticada (vsy>1), follow-through passando do ponto; giros mostram as costas (vw:1, colete por trás).
   Campos extras de pose lidos pelo PEDREIRA (hub/pedreira.js):
     rocks:1|2 (pedras/argamassa no chão na ponta da picareta) · spark:1..3 (faíscas da picareta arrastada no chão)
     inhand:0 → a picareta vai pendurada nas costas (mãos livres: carregar zumbi, erguer muro)
   Campos de anim (motor): hits/hitsx (iguais a socorro.ts), z (altura), move (px/s), squash, kind,
     grab/hold/release/toss (agarrão), loop (carga), fxAt {quadro:'socorro_*'} = FX grande do fx.js que o motor solta
     naquele quadro e toca até o fim; fxDx {quadro: px lógicos pra frente}; ancoragem: FX de chão no pé (_hip.x, chão),
     os outros na ponta (_tip). Todas kf:1. */
const SOCORRO_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-16,lBh:4,lBk:-100,nowide:1};            // joelho no chão (golpe enterrado)
    const RUN=[{lFh:60,lFk:-10,lBh:-30,lBk:-82},{lFh:-18,lFk:-70,lBh:52,lBk:-6,lift:3},{lFh:64,lFk:-6,lBh:-28,lBk:-86},{lFh:-14,lFk:-66,lBh:48,lBk:-10,lift:2}];
    const SH={inhand:0,two:0,aFs:146,aFe:204,aBs:136,aBe:198,lean:0,lFh:34,lFk:2,lBh:-30,lBk:-40}; // zumbi no ombro
    return {
      /* ---------- BASIC: lento-lento-curto-BUM ---------- */
      // 1 PICARETADA: arco lateral largo, as duas mãos, o peso todo vai junto
      sPicH:{nome:'Picaretada',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1,reach:52,otg:1}},move:[0,0,30,30,10,0],dur:i=>[110,60,40,110,110,120][i],pose:A([
        {tw:-0.9,vsx:0.86,lean:-10,hx:-5,head:-4,aFs:-34,aFe:-70,bA:226,lFh:36,lFk:0,lBh:-28,lBk:-50,brow:1,mouth:1},
        {tw:0.3,lean:10,hx:4,aFs:40,aFe:60,bA:150,smear:2,sa:232,lFh:58,lFk:6,lBh:-40,lBk:-56,mouth:2,brow:1},
        {tw:0.8,lean:24,hx:10,aFs:80,aFe:88,bA:96,smear:3,sa:226,lFh:70,lFk:12,lBh:-48,lBk:-56,mouth:2,brow:1},
        {tw:1,vsy:0.94,lean:34,hx:15,head:-12,aFs:86,aFe:74,bA:48,impact:2,smear:1,sa:150,lFh:76,lFk:16,lBh:-52,lBk:-58,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:30,hx:15,aFs:44,aFe:14,bA:-26,smear:1,sa:70,lFh:76,lFk:16,lBh:-52,lBk:-58,mouth:1},
        {lean:12,hx:6,aFs:60,aFe:84,bA:124,mouth:1}])},
      // 2 PICARETADA POR CIMA: sobe na ponta do pé de quina e ENTERRA a picareta (pega caído, levanta pedra)
      sPicV:{nome:'Picaretada por cima',n:7,kf:1,hits:{4:1},hitsx:{4:{m:1,reach:52,otg:1}},move:[0,0,0,20,20,0,0],dur:i=>[90,90,60,40,130,110,120][i],pose:A([
        {vsy:1.04,lean:-6,aFs:120,aFe:150,bA:200,lFh:30,lFk:0,lBh:-30,lBk:-40,brow:1},
        {tw:-0.6,vsx:0.88,vsy:1.08,lean:-16,head:-8,aFs:170,aFe:200,bA:240,lFh:24,lFk:-2,lBh:-26,lBk:-36,mouth:1,brow:1},
        {tw:-0.75,vsx:0.86,vsy:1.06,lean:-20,head:-10,aFs:176,aFe:208,bA:252,lift:2,plant:0,lFh:22,lFk:-4,lBh:-24,lBk:-34,mouth:1,brow:1},
        {tw:0.5,lean:22,hx:8,aFs:112,aFe:100,bA:120,smear:3,sa:252,lFh:60,lFk:-4,lBh:-20,lBk:-70,mouth:2},
        Object.assign({tw:1,vsy:0.84,lean:48,hx:14,head:-14,aFs:58,aFe:30,bA:14,impact:2,rocks:1,mouth:2,brow:1},KN),
        Object.assign({tw:0.9,vsy:0.92,lean:44,hx:14,head:-10,aFs:56,aFe:30,bA:14,rocks:2,mouth:1,brow:1},KN),
        {lean:16,hx:6,aFs:70,aFe:90,bA:140,lFh:60,lFk:-10,lBh:-20,lBk:-70,mouth:1}])},
      // 3 EMPURRÃO DE CABO: curto e seco — o cabo atravessado na horizontal, estoca com o corpo
      sCabo:{nome:'Empurrão de cabo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.1,reach:56,otg:1}},move:[0,60,40,10,0],dur:i=>[70,40,90,90,100][i],pose:A([
        {tw:-0.6,vsx:0.88,lean:-6,hx:-6,aFs:30,aFe:66,bA:100,lFh:36,lFk:0,lBh:-34,lBk:-48,brow:1},
        {tw:0.4,lean:18,hx:8,aFs:72,aFe:88,bA:96,smear:1,sa:110,lFh:72,lFk:14,lBh:-52,lBk:-58,mouth:2},
        {tw:0.9,vsy:1.04,lean:30,hx:18,head:-10,aFs:88,aFe:92,bA:94,impact:1,lFh:84,lFk:18,lBh:-58,lBk:-62,mouth:2,brow:1},
        {tw:0.8,vsx:0.94,lean:26,hx:16,aFs:84,aFe:90,bA:96,lFh:82,lFk:18,lBh:-56,lBk:-60,mouth:1},
        {lean:8,hx:6,aFs:60,aFe:84,bA:120}])},
      // 4 PILÃO CURTO (fin): ergue a picareta na vertical como um pilão e soca o chão (onda curta de 60)
      sPilao:{nome:'Pilão curto',n:8,kf:1,hits:{4:1},hitsx:{4:{m:1.6,knock:1,reach:60,wave:1,otg:1}},fxAt:{4:'socorro_pilao'},fxDx:{4:22},move:[0,0,0,10,10,0,0,0],dur:i=>[110,90,70,40,140,110,110,120][i],pose:A([
        {vsy:0.9,lean:18,hx:2,aFs:60,aFe:124,bA:8,lFh:62,lFk:-20,lBh:-10,lBk:-80,brow:1},
        {vsy:1.1,lean:-6,head:-10,aFs:162,aFe:176,bA:4,lift:3,plant:0,lFh:24,lFk:-4,lBh:-22,lBk:-32,mouth:1,brow:1},
        {tw:-0.5,vsx:0.9,vsy:1.08,lean:-8,head:-12,aFs:172,aFe:184,bA:2,lift:5,plant:0,lFh:20,lFk:-6,lBh:-20,lBk:-30,mouth:1,brow:1},
        {vsy:1.1,lean:12,hx:4,aFs:120,aFe:126,bA:2,lFh:50,lFk:-6,lBh:-14,lBk:-60,mouth:2},
        Object.assign({vsy:0.8,lean:34,hx:8,head:-12,aFs:62,aFe:56,bA:2,impact:2,rocks:2,mouth:2,brow:1},KN),
        Object.assign({vsy:0.9,lean:30,hx:8,head:-8,aFs:60,aFe:56,bA:4,rocks:1,mouth:1,brow:1},KN),
        {lean:14,hx:4,aFs:70,aFe:110,bA:24,lFh:56,lFk:-12,lBh:-16,lBk:-70},
        {}])},
      /* ---------- CHARGE: PILÃO (segura e solta) ---------- */
      sPilaoHold:{nome:'Pilão: carregando',n:4,kf:1,loop:1,dur:()=>70,pose:i=>G(Object.assign({tw:-1,vsx:0.86,lean:-10,head:-6,aFs:170,aFe:202,bA:232,lFh:58,lFk:-16,lBh:-20,lBk:-80,brow:1,mouth:2},
        [{hx:-3,vsy:0.97},{hx:-5,vsy:0.95,mouth:1,rocks:1},{hx:-3,vsy:0.97},{hx:-5,vsy:0.95,mouth:1}][i]))},
      // solta: pula um palmo com a picareta lá atrás e cai com o corpo todo — a onda corre a faixa
      sPilaoForte:{nome:'Pilão (onda)',n:8,kf:1,hits:{4:1},hitsx:{4:{m:1.6,launch:1,reach:200,wave:1,otg:1}},fxAt:{4:'socorro_onda'},fxDx:{4:18},z:[4,14,18,8,0,0,0,0],move:[20,40,40,20,0,0,0,0],squash:[1.06,1.1,1,1.04,0.8,0.9,1,1],dur:i=>[50,70,70,40,160,120,110,120][i],pose:A([
        {tw:-0.4,vsy:1.08,lean:-14,aFs:176,aFe:210,bA:250,plant:0,lFh:30,lFk:-10,lBh:-20,lBk:-40,mouth:2,brow:1},
        {nowide:1,plant:0,vsy:1.1,lean:-10,head:-8,aFs:178,aFe:214,bA:236,lFh:96,lFk:4,lBh:30,lBk:-60,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.5,lean:6,aFs:150,aFe:150,bA:150,smear:3,sa:244,lFh:100,lFk:8,lBh:40,lBk:-56,mouth:2,brow:1},
        {nowide:1,plant:0,tw:1,lean:30,hx:8,aFs:94,aFe:72,bA:60,smear:3,sa:226,lFh:70,lFk:-10,lBh:10,lBk:-70,mouth:2,brow:1},
        Object.assign({tw:1,vsy:0.8,lean:50,hx:16,head:-14,aFs:60,aFe:30,bA:6,impact:2,rocks:2,mouth:2,brow:1},KN),
        Object.assign({tw:0.9,vsy:0.88,lean:46,hx:16,head:-10,aFs:58,aFe:30,bA:8,rocks:2,mouth:1,brow:1},KN),
        {lean:20,hx:10,aFs:70,aFe:90,bA:120,lFh:60,lFk:-10,lBh:-20,lBk:-70,mouth:1},
        {}])},
      /* ---------- SPRINT: PICARETA ARRASTADA (faísca no chão, levanta no fim) ---------- */
      arrasta:{nome:'Picareta arrastada',n:6,kf:1,kind:'dash',hits:{2:1,4:2},hitsx:{2:{m:0.4,reach:70,tick:0.1},4:{m:1.4,launch:1,reach:70}},move:[180,220,220,120,40,0],squash:[1,1.04,0.98,0.94,1.1,1],dur:i=>[80,80,80,60,60,140][i],pose:A([
        Object.assign({nowide:1,plant:0,two:0,lean:28,head:-10,aFs:-34,aFe:-44,bA:-118,aBs:60,aBe:112,spark:1,brow:1,mouth:1},RUN[0]),
        Object.assign({nowide:1,plant:0,two:0,lean:30,head:-10,aFs:-30,aFe:-40,bA:-114,aBs:-30,aBe:10,spark:2,brow:1,mouth:2},RUN[1]),
        Object.assign({nowide:1,plant:0,two:0,lean:28,head:-10,aFs:-36,aFe:-46,bA:-120,aBs:70,aBe:120,spark:3,brow:1,mouth:2},RUN[2]),
        {nowide:1,tw:-0.8,vsx:0.86,vsy:0.94,lean:22,hx:2,aFs:-40,aFe:-62,bA:-132,lFh:72,lFk:12,lBh:-40,lBk:-62,spark:2,brow:1,mouth:1},
        {nowide:1,tw:0.6,vsy:1.1,lean:-8,head:-10,hx:8,aFs:120,aFe:150,bA:160,smear:3,sa:20,impact:2,lift:3,plant:0,lFh:40,lFk:0,lBh:-30,lBk:-40,mouth:2,brow:1},
        {nowide:1,tw:1,vsx:0.92,lean:-14,head:-12,hx:8,aFs:168,aFe:186,bA:200,smear:1,sa:120,lFh:34,lFk:0,lBh:-30,lBk:-40,mouth:3,brow:1}])},
      /* ---------- UNIQUE: GANCHO DE PICARETA (puxa de longe e emenda a pancada) ---------- */
      sGancho:{nome:'Gancho de picareta',n:8,kf:1,hits:{3:1,6:2},hitsx:{3:{m:0.7,pull:1,reach:78},6:{m:1.2,heavy:1,knock:1,reach:40}},fxAt:{2:'speedLines'},move:[0,60,40,-60,-20,20,20,0],dur:i=>[90,40,60,120,80,40,120,120][i],pose:A([
        {tw:-0.9,vsx:0.86,lean:-12,hx:-6,two:0,aFs:-14,aFe:-44,bA:232,aBs:60,aBe:100,lFh:30,lFk:0,lBh:-30,lBk:-50,brow:1,mouth:1},
        {tw:0.4,lean:22,hx:12,two:0,aFs:90,aFe:96,bA:116,smear:2,sa:232,aBs:-20,aBe:10,lFh:84,lFk:20,lBh:-56,lBk:-60,mouth:2},
        {tw:1,lean:38,hx:24,head:-8,two:0,aFs:96,aFe:96,bA:98,smear:1,sa:150,aBs:-50,aBe:-30,lFh:92,lFk:26,lBh:-62,lBk:-62,mouth:2,brow:1},
        {tw:0.6,vsy:0.94,lean:-16,hx:2,aFs:62,aFe:40,bA:96,impact:1,lFh:36,lFk:-4,lBh:-44,lBk:-74,mouth:2,brow:2},
        {tw:-0.6,vsx:0.88,vsy:1.05,lean:-12,hx:2,aFs:170,aFe:200,bA:232,lFh:40,lFk:0,lBh:-30,lBk:-50,mouth:1,brow:1},
        {tw:0.5,lean:24,hx:8,aFs:102,aFe:92,bA:96,smear:3,sa:240,lFh:64,lFk:6,lBh:-40,lBk:-60,mouth:2},
        {tw:1,vsy:0.88,lean:40,hx:12,head:-12,aFs:70,aFe:46,bA:20,impact:2,rocks:1,lFh:80,lFk:-10,lBh:-20,lBk:-84,mouth:2,brow:1},
        {lean:14,hx:6,aFs:70,aFe:90,bA:130,mouth:1}])},
      /* ---------- AIR: PICARETADA AÉREA (encolhe e racha pra baixo) ---------- */
      sAirPic:{nome:'Picaretada aérea',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.1,air:1,spike:1,heavy:1,reach:48}},dur:i=>[70,40,120,100,110][i],pose:A([
        {nowide:1,plant:0,tw:-0.8,vsx:0.86,vsy:1.06,lean:-14,head:-6,aFs:176,aFe:210,bA:252,lFh:104,lFk:12,lBh:52,lBk:-40,brow:1,mouth:1},
        {nowide:1,plant:0,tw:0.4,lean:12,aFs:130,aFe:120,bA:130,smear:3,sa:252,lFh:92,lFk:2,lBh:40,lBk:-50,mouth:2},
        {nowide:1,plant:0,tw:1,vsy:0.92,lean:38,head:-12,aFs:60,aFe:28,bA:-8,impact:2,smear:1,sa:160,lFh:70,lFk:-22,lBh:10,lBk:-72,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.8,lean:32,aFs:50,aFe:20,bA:-20,lFh:72,lFk:-16,lBh:12,lBk:-66,mouth:1},
        {nowide:1,plant:0,lean:6,aFs:100,aFe:130,bA:160,lFh:96,lFk:10,lBh:40,lBk:-50}])},
      /* ---------- MERGULHO: RACHA O CHÃO (vira de costas no ar e crava; rachadura que deixa lento) ---------- */
      sRacha:{nome:'Racha o chão',n:8,kf:1,kind:'dive',hits:{5:1},hitsx:{5:{m:1.7,heavy:1,spike:1,around:48,slam:1,otg:1}},fxAt:{5:'socorro_racha'},fxDx:{5:16},z:[0,14,30,34,16,0,0,0],move:[0,60,70,60,40,0,0,0],squash:[0.84,1.12,1,1.04,1.1,0.78,0.9,1],dur:i=>[100,70,90,90,50,170,120,120][i],pose:A([
        {vsy:0.84,lean:26,head:-6,aFs:-20,aFe:-30,bA:210,lFh:70,lFk:-30,lBh:-6,lBk:-80,brow:1},
        {nowide:1,plant:0,vsy:1.12,lean:-8,head:-12,aFs:160,aFe:178,bA:200,lFh:20,lFk:-10,lBh:-20,lBk:-30,mouth:1,brow:1},
        {nowide:1,plant:0,vw:1,vsx:0.8,lean:-10,aFs:176,aFe:206,bA:240,lFh:110,lFk:10,lBh:60,lBk:-30,mouth:1},
        {nowide:1,plant:0,tw:-0.8,vsx:0.86,vsy:1.06,lean:-16,head:-8,aFs:178,aFe:214,bA:252,lFh:100,lFk:14,lBh:50,lBk:-40,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.1,lean:22,aFs:110,aFe:100,bA:110,smear:3,sa:252,lFh:60,lFk:-10,lBh:10,lBk:-60,mouth:2,brow:1},
        Object.assign({tw:1,vsy:0.78,lean:50,hx:14,head:-14,aFs:56,aFe:26,bA:4,impact:2,rocks:2,mouth:2,brow:1},KN),
        Object.assign({tw:0.9,vsy:0.9,lean:46,hx:14,head:-10,aFs:56,aFe:26,bA:4,rocks:1,mouth:1,brow:1},KN),
        {}])},
      /* ---------- LAUNCH: ALAVANCA (enfia embaixo, as mãos descem e a ponta sobe) ---------- */
      alavanca:{nome:'Alavanca',n:6,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1.2,launch:1,hi:1,reach:46,otg:1}},move:[0,30,20,0,0,0],squash:[0.86,0.84,0.94,1.1,1.04,1],dur:i=>[100,80,40,130,110,120][i],pose:A([
        {tw:-0.6,vsx:0.9,vsy:0.86,lean:34,head:4,aFs:30,aFe:0,bA:50,lFh:66,lFk:-24,lBh:-10,lBk:-80,brow:1},
        {vsy:0.84,lean:42,hx:8,head:6,aFs:44,aFe:24,bA:72,lFh:80,lFk:-20,lBh:-8,lBk:-90,mouth:1,brow:1},
        {tw:0.3,vsy:0.94,lean:22,hx:8,aFs:20,aFe:-4,bA:112,smear:2,sa:70,lFh:60,lFk:-10,lBh:-16,lBk:-70,mouth:2},
        {tw:0.9,vsy:1.1,lean:-10,hx:6,head:-12,aFs:-8,aFe:-30,bA:150,smear:3,sa:72,impact:2,rocks:1,lFh:40,lFk:0,lBh:-30,lBk:-44,mouth:2,brow:1},
        {tw:1,vsx:0.94,vsy:1.04,lean:-14,hx:6,head:-14,aFs:-20,aFe:-40,bA:166,lFh:36,lFk:0,lBh:-30,lBk:-44,mouth:1,brow:1},
        {lean:6,hx:4,aFs:60,aFe:90,bA:130}])},
      /* ---------- AGARRÃO: SACO DE CIMENTO (põe o zumbi no ombro e sacode) ---------- */
      ombro:{nome:'Saco de cimento (no ombro)',n:6,kf:1,kind:'grab',grab:0,hits:{3:1},hitsx:{3:{m:0.6,held:1}},hold:[[22,0],[18,6],[6,30],[-2,36],[2,40],[0,36]],dur:i=>[80,110,90,110,110,140][i],pose:A([
        {inhand:0,two:0,lean:30,hx:6,aFs:82,aFe:92,aBs:72,aBe:86,lFh:70,lFk:-10,lBh:-20,lBk:-80,brow:1,mouth:1},
        {inhand:0,two:0,vsy:0.88,lean:36,hx:4,aFs:62,aFe:120,aBs:58,aBe:112,lFh:76,lFk:-20,lBh:-16,lBk:-86,mouth:2,brow:1},
        {inhand:0,two:0,vsy:1.08,lean:-10,head:-8,aFs:150,aFe:170,aBs:140,aBe:168,lFh:30,lFk:0,lBh:-30,lBk:-40,mouth:2,brow:1},
        Object.assign({},SH,{vsy:0.94,lean:-4,hx:-2,mouth:2,brow:2}),
        Object.assign({},SH,{vsy:1.03,lean:4,hx:2,head:4,mouth:1,brow:1}),
        Object.assign({},SH,{mouth:3,brow:1})])},
      // ARREMESSO DE CIMENTO (→J): enverga de quina pra trás e solta em parábola longa (explode em poeira ao cair)
      arremessoCimento:{nome:'Arremesso de cimento',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:1.4,knock:1}},hold:[[0,36],[-6,38],[-10,36],[6,46],[30,44],[30,44],[30,44]],release:4,toss:{vx:160,vz:120},move:[0,0,-10,30,30,0,0],dur:i=>[80,90,80,50,90,130,120][i],pose:A([
        Object.assign({},SH),
        Object.assign({},SH,{tw:-0.8,vsx:0.86,lean:-18,hx:-4,aFs:160,aFe:212,aBs:150,aBe:210,lFh:30,lBh:-40,brow:1}),
        Object.assign({},SH,{tw:-1,vsx:0.84,vsy:0.94,lean:-26,hx:-6,aFs:168,aFe:220,aBs:156,aBe:216,lFh:36,lFk:-6,lBh:-40,lBk:-60,mouth:1,brow:1}),
        Object.assign({},SH,{tw:0.4,vsy:1.1,lean:8,hx:4,aFs:172,aFe:172,aBs:162,aBe:164,lFh:60,lFk:4,lBh:-40,lBk:-56,mouth:2,brow:1}),
        Object.assign({},SH,{tw:1,lean:30,hx:12,aFs:112,aFe:100,aBs:102,aBe:92,lFh:80,lFk:14,lBh:-52,lBk:-58,mouth:2,brow:1}),
        Object.assign({},SH,{tw:1,vsx:0.92,lean:36,hx:14,aFs:62,aFe:50,aBs:52,aBe:40,lFh:82,lFk:16,lBh:-54,lBk:-60,mouth:3}),
        {lean:10,hx:6}])},
      // DESPEJO (←J): tomba o corpo pra trás de costas pra câmera e despeja o zumbi atrás dela
      despejo:{nome:'Despejo pra trás',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:1.2,knock:1}},hold:[[0,36],[6,30],[-8,44],[-30,30],[-40,8],[-40,0]],release:3,toss:{vx:-140,vz:90},dur:i=>[80,90,80,120,110,120][i],pose:A([
        Object.assign({},SH),
        Object.assign({},SH,{vsy:0.9,lean:20,hx:2,aFs:130,aFe:190,aBs:122,aBe:186,lFh:56,lFk:-14,lBh:-20,lBk:-76,brow:1}),
        Object.assign({},SH,{vw:1,vsx:0.86,vsy:1.08,lean:-18,aFs:180,aFe:220,aBs:170,aBe:214,lFh:40,lFk:0,lBh:-30,lBk:-50,mouth:2}),
        Object.assign({},SH,{vw:1,vsx:0.9,lean:-30,head:-10,aFs:210,aFe:226,aBs:200,aBe:220,lFh:44,lFk:4,lBh:-30,lBk:-56,mouth:2,brow:1}),
        {tw:-0.6,vsx:0.9,lean:-6,inhand:0,two:0,aFs:40,aFe:80,aBs:30,aBe:70,mouth:3,brow:1},
        {lean:6}])},
      /* ---------- ESQUIVA: ROLAMENTO PESADO (curto, cai ajoelhada com squash) ---------- */
      sRola:{nome:'Rolamento pesado',n:5,kf:1,kind:'dodge',move:[120,150,130,60,0],dur:i=>[60,60,60,70,130][i],pose:i=>{ const C={plant:0,two:0,lean:62,head:22,lFh:120,lFk:18,lBh:108,lBk:6,aFs:96,aFe:150,bA:96,aBs:80,aBe:140,brow:1};
        return G([{lean:40,head:10,hx:-2,vsy:0.92,lFh:60,lFk:-20,lBh:-10,lBk:-70,aFs:50,aFe:96,bA:110,brow:1,mouth:1},
          Object.assign({},C,{rot:110,hx:2}),Object.assign({},C,{rot:230,hx:6,vw:1}),Object.assign({},C,{rot:330,hx:10,lean:50}),
          Object.assign({vsy:0.84,lean:30,hx:12,head:-4,aFs:40,aFe:80,bA:120,brow:1,mouth:1},KN)][i]); }},
      /* ---------- SPECIAL U: MURO DE TAIPA (soca o chão, ergue o muro com as mãos) ---------- */
      spMuro:{nome:'Muro de Taipa',n:8,kf:1,fxAt:{3:'socorro_muro'},fxDx:{3:40},dur:i=>[120,90,90,110,110,140,140,220][i],pose:A([
        {vsy:1.06,lean:-8,head:-8,aFs:150,aFe:180,bA:200,lFh:30,lFk:0,lBh:-26,lBk:-36,mouth:3,brow:1},
        Object.assign({vsy:0.86,lean:30,hx:6,aFs:60,aFe:44,bA:2,impact:1,rocks:1,mouth:2,brow:1},KN),
        Object.assign({inhand:0,two:0,vsy:0.9,lean:52,hx:8,head:6,aFs:44,aFe:12,aBs:40,aBe:10,mouth:1,brow:1},KN),
        Object.assign({inhand:0,two:0,vsy:0.86,lean:40,hx:6,aFs:70,aFe:110,aBs:62,aBe:102,mouth:2,brow:1},KN),
        {inhand:0,two:0,vsy:1.04,lean:10,hx:4,aFs:130,aFe:160,aBs:120,aBe:152,lFh:56,lFk:-14,lBh:-20,lBk:-74,mouth:2,brow:1},
        {inhand:0,two:0,vsy:1.1,lean:-6,head:-10,aFs:170,aFe:180,aBs:166,aBe:178,lFh:30,lFk:0,lBh:-26,lBk:-36,mouth:2,brow:1},
        {inhand:0,two:0,tw:0.6,lean:16,hx:6,aFs:100,aFe:96,aBs:94,aBe:90,lFh:60,lFk:8,lBh:-40,lBk:-56,mouth:2,brow:1},
        {inhand:0,two:0,lean:2,aFs:24,aFe:110,aBs:20,aBe:116,lFh:30,lFk:2,lBh:-26,lBk:-34,mouth:3,brow:3}])},
      /* ---------- SPECIAL I: TERREMOTO (salto de costas, cai com tudo e pisa duas vezes: 3 ondas) ---------- */
      spTerremoto:{nome:'Terremoto',n:8,kf:1,hits:{4:1},hitsx:{4:{m:1.4,knock:1,around:400,otg:1,slam:1}},fxAt:{4:'socorro_terremoto'},z:[0,12,26,18,0,0,0,0],squash:[0.82,1.14,1,1.08,0.76,1.04,0.86,1],dur:i=>[140,80,110,60,200,110,130,140][i],pose:A([
        {vsy:0.82,lean:28,head:-6,aFs:-20,aFe:-30,bA:214,lFh:72,lFk:-30,lBh:-6,lBk:-84,brow:1,mouth:2},
        {nowide:1,plant:0,vsy:1.14,lean:-8,head:-14,aFs:170,aFe:184,bA:200,lFh:20,lFk:-10,lBh:-20,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,vw:1,vsx:0.82,lean:-12,aFs:178,aFe:212,bA:246,lFh:112,lFk:12,lBh:62,lBk:-30,mouth:2},
        {nowide:1,plant:0,tw:0.6,vsy:1.08,lean:26,aFs:110,aFe:96,bA:100,smear:3,sa:252,lFh:62,lFk:-10,lBh:12,lBk:-62,mouth:2,brow:1},
        Object.assign({tw:1,vsy:0.76,lean:52,hx:12,head:-14,aFs:56,aFe:24,bA:2,impact:2,rocks:2,mouth:2,brow:1},KN),
        {nowide:1,vsy:1.04,lean:14,hx:8,aFs:60,aFe:96,bA:30,lFh:110,lFk:30,lBh:-24,lBk:-40,mouth:2,brow:1},
        {vsy:0.86,lean:24,hx:10,aFs:56,aFe:90,bA:20,rocks:2,lFh:70,lFk:-14,lBh:-30,lBk:-80,mouth:2,brow:2},
        {lean:10,hx:6,aFs:60,aFe:90,bA:120,mouth:3,brow:3}])},
      /* ---------- SPECIAL O: DESABAMENTO (chama o céu com a picareta, soca 3 vezes, os blocos caem) ---------- */
      spDesaba:{nome:'Desabamento',n:10,kf:1,fxAt:{4:'socorro_pilao',6:'socorro_pilao'},fxDx:{4:18,6:18},squash:[0.86,1.1,1.06,1,0.8,1.04,0.82,1,1,1],dur:i=>[160,140,180,50,140,60,140,180,200,260][i],pose:A([
        {tw:-0.6,vsx:0.88,vsy:0.86,lean:22,head:-4,aFs:20,aFe:40,bA:200,lFh:60,lFk:-20,lBh:-10,lBk:-80,brow:1},
        {vsy:1.1,lean:-12,head:-18,aFs:176,aFe:180,bA:182,lFh:30,lFk:0,lBh:-26,lBk:-36,mouth:3,brow:1},
        {vsy:1.06,lean:-14,hx:1,head:-20,aFs:178,aFe:182,bA:186,lFh:30,lFk:0,lBh:-26,lBk:-36,mouth:3,brow:3},
        {tw:0.6,lean:20,hx:6,aFs:110,aFe:100,bA:110,smear:3,sa:200,lFh:60,lFk:-6,lBh:-20,lBk:-70,mouth:2,brow:1},
        Object.assign({tw:1,vsy:0.8,lean:48,hx:12,head:-12,aFs:58,aFe:30,bA:6,impact:2,rocks:2,mouth:2,brow:1},KN),
        {tw:-0.7,vsx:0.88,vsy:1.04,lean:-10,hx:4,aFs:170,aFe:204,bA:236,lFh:56,lFk:-14,lBh:-20,lBk:-74,mouth:2,brow:1},
        Object.assign({tw:1,vsy:0.82,lean:48,hx:14,head:-12,aFs:58,aFe:30,bA:6,impact:2,rocks:2,mouth:2,brow:1},KN),
        {lean:-14,hx:6,head:-20,aFs:100,aFe:140,bA:150,lFh:40,lFk:0,lBh:-30,lBk:-44,mouth:1,brow:1},
        {lean:-4,hx:4,head:-6,aFs:40,aFe:168,bA:250,lFh:30,lFk:2,lBh:-26,lBk:-34,mouth:3,brow:3,blink:1},
        {lean:-2,hx:4,head:-4,aFs:40,aFe:170,bA:252,lFh:30,lFk:2,lBh:-26,lBk:-34,mouth:3,brow:3}])},
    };
  }
  return {anims};
})();
