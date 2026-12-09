/* BIU_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Biu Faísca (rig SERRALHEIRO, hub/serralheiro.js). DESIGN-ELENCO.md 2.10 e src/data/elenco/biu.ts.
   Silhueta: tanque baixo e largo, pés plantados, a marreta conduz o corpo (peso puxa o follow-through e ele demora a
   recolher). Ritmo "TUM… TUM… TUM": antecipação longa e pesada, ativo curto, recuperação longa com squash no impacto.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto com squash (vsy<1) e
   estrela, follow-through passando do ponto, costas (vw:1) com as alças em X do avental nos giros.
   Campos extras de pose lidos pelo frame() do SERRALHEIRO:
     tl:'mac' maçarico na mão no lugar da marreta · inhand:0 + toolBehind:1 = marreta pendurada na alça do avental
     masc:1 óculos de solda abaixados (máscara) · flame:1|2 chama curta no bico do maçarico · solda:1|2 faíscas de solda
     spark:1|2 fagulhas da marreta (já existia) · forja:1..3 cabeça da marreta em brasa (Forja Rubra)
   Campos de anim (motor): hits/hitsx (iguais a biu.ts), z, move, grab/hold/release/toss, loop, fxAt {quadro:'biu_*'|kind do FX}
   = FX grande do fx.js solto naquele quadro (ancorado em _tip/_hip/chão). Todas kf:1. */
const BIU_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const LOW={lFh:66,lFk:-26,lBh:-10,lBk:-78};          // base agachada e larga (tanque)
    const SH={aFs:34,aFe:150,bA:236,toolBehind:1};       // marreta descansando no ombro
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};    // ajoelhado
    const BLK={tw:0.2,vsy:0.94,lean:16,hx:-2,aFs:58,aFe:150,bA:184,aBs:64,aBe:146,lFh:44,lFk:-16,lBh:-22,lBk:-70,brow:2,mouth:2};
    const M=(o)=>Object.assign({tl:'mac',two:0,masc:1},o); // maçarico na mão, máscara abaixada
    return {
      /* ---------- BASIC: TUM… TUM… TUM ---------- */
      // MARRETADA LATERAL: arrasta a marreta lá de trás (de quina, costas pra câmera), varre na altura da cintura e o peso leva ele junto
      bMarLat:{nome:'Marretada lateral',n:7,kf:1,hits:{4:1},hitsx:{4:{m:1.4,heavy:1,reach:52}},fxAt:{4:'biu_faisca'},move:[0,0,20,60,40,10,0],dur:i=>[80,60,40,30,70,110,130][i],pose:A([
        {tw:-0.9,vsx:0.86,lean:-6,hx:-3,head:-2,aFs:-30,aFe:-110,bA:236,aBs:-20,aBe:-90,lFh:40,lFk:-6,lBh:-30,lBk:-56,brow:1},
        {tw:-1,vsx:0.8,vsy:1.04,lean:-14,hx:-6,head:-4,aFs:-56,aFe:-140,bA:262,aBs:-46,aBe:-120,lFh:36,lFk:-8,lBh:-26,lBk:-50,brow:1,mouth:1},
        {tw:-0.3,vsx:0.88,lean:6,hx:2,aFs:10,aFe:-20,bA:250,smear:2,sa:262,aBs:10,aBe:-10,lFh:50,lFk:4,lBh:-34,lBk:-56,mouth:2,brow:1},
        {tw:0.5,vsx:0.92,lean:20,hx:9,aFs:62,aFe:70,bA:150,smear:3,sa:262,aBs:50,aBe:60,lFh:60,lFk:8,lBh:-42,lBk:-54,mouth:2,brow:1},
        {tw:1,vsy:0.95,lean:30,hx:15,head:-12,aFs:86,aFe:92,bA:96,smear:3,sa:220,impact:2,aBs:-50,aBe:-20,lFh:66,lFk:10,lBh:-46,lBk:-54,mouth:2,brow:1},
        {tw:1,vsx:0.88,lean:34,hx:16,head:-10,aFs:56,aFe:20,bA:-26,smear:1,sa:96,aBs:-56,aBe:-30,lFh:68,lFk:10,lBh:-48,lBk:-56,mouth:1,brow:1},
        {tw:0.3,lean:14,hx:8,aFs:40,aFe:70,bA:120,aBs:40,aBe:110,lFh:52,lFk:6,lBh:-36,lBk:-50,mouth:1}])},
      // MARRETADA POR CIMA: sobe na ponta do pé com a marreta lá atrás da cabeça, segura no alto e crava no chão (squash + fagulha)
      bMarCima:{nome:'Marretada por cima',n:7,kf:1,hits:{4:1},hitsx:{4:{m:1.4,heavy:1,reach:52}},fxAt:{4:'biu_faisca'},move:[0,0,10,40,20,0,0],dur:i=>[90,70,60,30,90,120,120][i],pose:A([
        Object.assign({},LOW,{vsy:0.92,lean:20,aFs:40,aFe:20,bA:150,aBs:40,aBe:30,brow:1}),
        {vsy:1.06,lean:-10,head:-8,lift:2,aFs:166,aFe:190,bA:220,aBs:160,aBe:186,lFh:30,lFk:0,lBh:-20,lBk:-30,brow:1,mouth:1},
        {tw:-0.8,vsx:0.86,vsy:1.08,lean:-18,head:-10,lift:4,plant:0,aFs:178,aFe:214,bA:250,aBs:172,aBe:206,lFh:34,lFk:-4,lBh:-18,lBk:-34,brow:1,mouth:3},
        {tw:0.5,lean:18,hx:6,aFs:120,aFe:110,bA:110,smear:3,sa:250,aBs:110,aBe:100,lFh:50,lFk:4,lBh:-30,lBk:-50,mouth:2,brow:1},
        {tw:1,vsy:0.86,lean:44,hx:14,head:-14,aFs:66,aFe:42,bA:8,smear:2,sa:170,impact:2,spark:2,aBs:58,aBe:36,lFh:76,lFk:-16,lBh:-16,lBk:-80,mouth:2,brow:1},
        {tw:0.9,vsy:0.92,lean:42,hx:14,head:-10,aFs:62,aFe:40,bA:10,spark:1,aBs:56,aBe:34,lFh:74,lFk:-14,lBh:-18,lBk:-78,mouth:1,brow:1},
        {tw:0.3,lean:18,hx:8,aFs:40,aFe:70,bA:110,aBs:40,aBe:100,lFh:54,lFk:-4,lBh:-28,lBk:-60,mouth:1}])},
      // BIGORNA (3º da cadeia e lançador): afunda até o chão, sobe esticando o corpo todo e a marreta aponta pro céu
      bBigorna:{nome:'Bigorna',n:8,kf:1,kind:'launcher',hits:{4:1},hitsx:{4:{m:2,heavy:1,launch:1,hi:1,reach:52}},fxAt:{4:'biu_faisca'},move:[0,0,20,40,20,0,0,0],dur:i=>[100,70,40,40,90,110,90,120][i],pose:A([
        Object.assign({},LOW,{vsy:0.88,lean:28,head:4,hx:-2,aFs:-10,aFe:-30,bA:-120,aBs:0,aBe:-20,brow:1}),
        Object.assign({},LOW,{tw:-1,vsx:0.84,vsy:0.84,lean:34,head:6,hx:-4,aFs:-30,aFe:-50,bA:-150,aBs:-20,aBe:-40,lFh:74,lFk:-32,lBh:-4,lBk:-88,brow:1,mouth:1}),
        {tw:-0.2,vsx:0.9,vsy:0.92,lean:18,aFs:30,aFe:20,bA:-50,smear:2,sa:-150,aBs:24,aBe:14,lFh:60,lFk:-16,lBh:-16,lBk:-66,mouth:2,brow:1},
        {nowide:1,tw:0.5,vsy:1.04,lean:0,hx:4,aFs:110,aFe:126,bA:120,smear:3,sa:-110,aBs:100,aBe:118,lFh:46,lFk:4,lBh:-26,lBk:-44,mouth:2,brow:1},
        {nowide:1,tw:1,vsy:1.12,lean:-12,head:-14,hx:6,lift:8,plant:0,aFs:162,aFe:176,bA:184,smear:3,sa:-40,impact:2,aBs:154,aBe:172,lFh:24,lFk:2,lBh:-24,lBk:-34,mouth:2,brow:1},
        {nowide:1,tw:0.9,vsx:0.92,vsy:1.06,lean:-16,hx:6,lift:6,plant:0,aFs:172,aFe:200,bA:222,aBs:166,aBe:196,lFh:30,lFk:0,lBh:-20,lBk:-36,mouth:1},
        Object.assign({},LOW,{vsy:0.88,lean:16,hx:4,aFs:34,aFe:150,bA:236,toolBehind:1,aBs:20,aBe:60,mouth:1,brow:1}),
        Object.assign({},SH,{lean:6,hx:2,lFh:40,lFk:2,lBh:-28,lBk:-40})])},
      /* ---------- CHARGE: MARRETADA DE FAÍSCA ---------- */
      // carregando: agachado de quina, arrasta a cabeça da marreta no chão (fagulha) e treme (laço)
      bCargaHold:{nome:'Faísca: carregando',n:4,kf:1,loop:1,dur:()=>70,pose:A([
        Object.assign({},LOW,{tw:-1,vsx:0.86,vsy:0.9,lean:22,head:-4,hx:-4,aFs:-40,aFe:-50,bA:-56,aBs:-30,aBe:-44,spark:1,brow:2,mouth:2}),
        Object.assign({},LOW,{tw:-1,vsx:0.85,vsy:0.89,lean:23,head:-5,hx:-3,aFs:-42,aFe:-52,bA:-58,aBs:-32,aBe:-46,brow:2,mouth:3}),
        Object.assign({},LOW,{tw:-1,vsx:0.86,vsy:0.9,lean:22,head:-4,hx:-5,aFs:-40,aFe:-50,bA:-54,aBs:-30,aBe:-44,spark:2,brow:2,mouth:2}),
        Object.assign({},LOW,{tw:-1,vsx:0.85,vsy:0.89,lean:24,head:-5,hx:-3,aFs:-42,aFe:-53,bA:-58,aBs:-32,aBe:-46,brow:2,mouth:3})])},
      // solta: arranca a marreta do chão por trás, pula pesado com ela no alto e crava no meio da horda (onda de faíscas)
      bFaisca:{nome:'Marretada de faísca',n:8,kf:1,kind:'area',hits:{4:1},hitsx:{4:{m:2.2,heavy:1,knock:1,around:56,stun:1.6}},fxAt:{4:'biu_onda'},z:[0,6,10,4,0,0,0,0],dur:i=>[70,70,80,40,110,120,110,120][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:4,hx:-2,aFs:-80,aFe:-140,bA:250,aBs:-70,aBe:-130,lFh:44,lFk:-6,lBh:-30,lBk:-56,mouth:2,brow:1,smear:1,sa:-56},
        {nowide:1,vsy:1.1,lean:-10,head:-10,plant:0,aFs:170,aFe:196,bA:226,aBs:164,aBe:190,lFh:20,lFk:-4,lBh:-22,lBk:-34,mouth:3,brow:1},
        {nowide:1,tw:-0.7,vsx:0.86,vsy:1.06,lean:-18,head:-12,plant:0,aFs:180,aFe:216,bA:254,aBs:174,aBe:208,lFh:60,lFk:6,lBh:4,lBk:-50,mouth:3,brow:1},
        {nowide:1,tw:0.5,lean:18,hx:6,plant:0,aFs:124,aFe:112,bA:110,smear:3,sa:254,aBs:116,aBe:104,lFh:66,lFk:-6,lBh:-6,lBk:-60,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:46,hx:16,head:-16,aFs:66,aFe:42,bA:4,smear:2,sa:180,impact:2,spark:2,aBs:58,aBe:34,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.9,vsy:0.9,lean:44,hx:16,head:-12,aFs:62,aFe:40,bA:8,spark:2,aBs:56,aBe:34,mouth:2,brow:1}),
        Object.assign({},LOW,{tw:0.4,lean:24,hx:10,aFs:44,aFe:60,bA:100,aBs:40,aBe:90,mouth:1,brow:1}),
        Object.assign({},SH,{lean:8,hx:4,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:1})])},
      /* ---------- SPRINT: TRATOR (ombrada lenta e inquebrável, empurra a fila) ---------- */
      trator:{nome:'Trator',n:6,kf:1,kind:'dash',hits:{2:1,5:2},hitsx:{2:{m:0.3,reach:50,push:1},5:{m:1.6,heavy:1,knock:1,reach:50}},fxAt:{1:'dustRun',3:'dustRun',5:'biu_faisca'},move:[60,110,120,110,120,80],dur:i=>[120,120,120,120,120,200][i],pose:A([
        Object.assign({},SH,{tw:-0.8,vsx:0.84,vsy:0.92,lean:26,head:-6,hx:-2,aBs:60,aBe:130,lFh:60,lFk:-20,lBh:-20,lBk:-70,brow:2,mouth:2}),
        Object.assign({},SH,{tw:0.3,vsy:0.94,lean:32,head:-10,hx:4,aBs:80,aBe:150,lFh:74,lFk:4,lBh:-40,lBk:-60,nowide:1,brow:2,mouth:2}),
        Object.assign({},SH,{tw:0.4,vsy:0.92,lean:34,head:-10,hx:6,aBs:84,aBe:154,lFh:30,lFk:-30,lBh:-6,lBk:-90,nowide:1,brow:2,mouth:2}),
        Object.assign({},SH,{tw:0.3,vsy:0.94,lean:32,head:-10,hx:4,aBs:80,aBe:150,lFh:74,lFk:4,lBh:-40,lBk:-60,nowide:1,brow:2,mouth:2}),
        Object.assign({},SH,{tw:0.4,vsy:0.92,lean:34,head:-10,hx:6,aBs:84,aBe:154,lFh:30,lFk:-30,lBh:-6,lBk:-90,nowide:1,brow:2,mouth:2}),
        Object.assign({},SH,{tw:1,vsy:1.04,lean:40,head:-14,hx:16,aBs:92,aBe:96,lFh:80,lFk:14,lBh:-54,lBk:-58,brow:1,mouth:2})])},
      /* ---------- UNIQUE: MAÇARICO (laço enquanto segura J+L) ---------- */
      macarico:{nome:'Maçarico',n:4,kf:1,loop:1,hits:{1:1},hitsx:{1:{m:0.25,reach:44,burn:3}},fxAt:{0:'biu_chama'},dur:()=>80,pose:A([
        M({tw:0.6,lean:12,hx:4,aFs:82,aFe:92,bA:96,aBs:40,aBe:-10,lFh:56,lFk:6,lBh:-36,lBk:-52,flame:1,brow:2}),
        M({tw:0.6,lean:13,hx:5,aFs:84,aFe:94,bA:94,aBs:42,aBe:-8,lFh:56,lFk:6,lBh:-36,lBk:-52,flame:2,brow:2,mouth:1}),
        M({tw:0.6,lean:12,hx:4,aFs:82,aFe:90,bA:98,aBs:40,aBe:-10,lFh:56,lFk:6,lBh:-36,lBk:-52,flame:1,brow:2}),
        M({tw:0.6,lean:13,hx:5,aFs:84,aFe:94,bA:92,aBs:42,aBe:-8,lFh:56,lFk:6,lBh:-36,lBk:-52,flame:2,brow:2,mouth:1})])},
      /* ---------- AIR: MARRETA CAINDO (1 golpe só, pesado) ---------- */
      bMarretaCai:{nome:'Marreta caindo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.6,heavy:1,air:1,spike:1,reach:48}},fxAt:{2:'biu_faisca'},dur:i=>[90,40,90,110,120][i],pose:A([
        {nowide:1,plant:0,tw:-0.9,vsx:0.86,vsy:1.06,lean:-14,head:-8,lFh:100,lFk:20,lBh:40,lBk:-50,aFs:176,aFe:214,bA:250,aBs:170,aBe:206,brow:1,mouth:3},
        {nowide:1,plant:0,tw:0.4,lean:10,lFh:86,lFk:6,lBh:26,lBk:-54,aFs:130,aFe:130,bA:130,smear:3,sa:250,aBs:120,aBe:120,mouth:2,brow:1},
        {nowide:1,plant:0,tw:1,vsy:0.94,lean:32,hx:6,head:-14,lFh:70,lFk:-14,lBh:6,lBk:-70,aFs:72,aFe:44,bA:6,smear:2,sa:170,impact:2,spark:1,aBs:64,aBe:38,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.8,vsx:0.92,lean:30,hx:6,lFh:72,lFk:-10,lBh:8,lBk:-64,aFs:40,aFe:0,bA:-40,aBs:36,aBe:-4,mouth:1,brow:1},
        {nowide:1,plant:0,lean:6,lFh:90,lFk:10,lBh:30,lBk:-50,aFs:90,aFe:120,bA:150,aBs:80,aBe:110}])},
      /* ---------- MERGULHO: MARTELADA SÍSMICA (vira de costas no alto, cai de joelho e a onda corre em volta) ---------- */
      bSismica:{nome:'Martelada sísmica',n:7,kf:1,kind:'dive',hits:{4:1},hitsx:{4:{m:2,heavy:1,knock:1,around:60,slam:1}},fxAt:{4:'biu_onda'},z:[0,14,30,18,0,0,0],move:[0,50,60,50,0,0,0],dur:i=>[110,80,110,50,120,200,130][i],pose:A([
        Object.assign({},LOW,{vsy:0.86,lean:26,head:-6,aFs:-30,aFe:-20,bA:200,aBs:-20,aBe:10,brow:1}),
        {nowide:1,plant:0,vsy:1.1,lean:-8,head:-12,lFh:24,lFk:-8,lBh:-20,lBk:-30,aFs:156,aFe:176,bA:206,aBs:146,aBe:172,mouth:1,brow:1},
        {nowide:1,plant:0,vw:1,vsx:0.84,lean:-12,head:-6,lFh:100,lFk:14,lBh:60,lBk:-30,aFs:178,aFe:220,bA:256,aBs:172,aBe:212,mouth:3,brow:1},
        {nowide:1,plant:0,tw:0.6,lean:22,hx:6,lFh:80,lFk:-6,lBh:20,lBk:-50,aFs:110,aFe:110,bA:110,smear:3,sa:256,aBs:100,aBe:100,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.82,lean:48,hx:16,head:-16,aFs:66,aFe:42,bA:2,smear:2,sa:170,impact:2,spark:2,aBs:58,aBe:34,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.9,vsy:0.9,lean:44,hx:16,head:-12,aFs:62,aFe:40,bA:8,spark:1,aBs:56,aBe:34,mouth:1,brow:1}),
        Object.assign({},LOW,{lean:16,hx:8,aFs:40,aFe:70,bA:110,aBs:40,aBe:100,mouth:1})])},
      /* ---------- AGARRÃO: PRENSA (segura pela gola com a mão de trás e esmaga 2× com a marreta numa mão) ---------- */
      prensa:{nome:'Prensa',n:6,kf:1,kind:'grab',grab:1,hits:{2:1,4:2},hitsx:{2:{m:0.9,held:1},4:{m:0.9,held:1}},hold:[[24,0],[22,0],[22,-2],[22,0],[22,-2],[22,0]],move:[40,0,0,0,0,0],dur:i=>[90,110,120,110,120,140][i],pose:A([
        {two:0,lean:18,hx:6,aFs:80,aFe:96,bA:150,aBs:84,aBe:96,lFh:50,lFk:8,lBh:-36,lBk:-48,mouth:1,brow:1},
        {two:0,tw:-0.6,vsx:0.88,vsy:1.04,lean:-6,hx:2,aFs:160,aFe:196,bA:226,aBs:86,aBe:92,lFh:44,lFk:4,lBh:-30,lBk:-46,mouth:3,brow:2},
        {two:0,tw:0.8,vsy:0.9,lean:30,hx:8,head:-10,aFs:84,aFe:62,bA:26,smear:3,sa:226,impact:2,aBs:90,aBe:80,lFh:64,lFk:-6,lBh:-28,lBk:-66,mouth:2,brow:1},
        {two:0,tw:-0.6,vsx:0.88,vsy:1.04,lean:-4,hx:2,aFs:164,aFe:200,bA:232,aBs:86,aBe:92,lFh:44,lFk:4,lBh:-30,lBk:-46,mouth:3,brow:2},
        {two:0,tw:0.9,vsy:0.88,lean:32,hx:8,head:-12,aFs:84,aFe:60,bA:22,smear:3,sa:232,impact:2,spark:1,aBs:90,aBe:80,lFh:66,lFk:-8,lBh:-28,lBk:-68,mouth:2,brow:1},
        {two:0,lean:18,hx:6,aFs:60,aFe:90,bA:130,aBs:86,aBe:94,lFh:50,lFk:6,lBh:-34,lBk:-48,mouth:1,brow:2}])},
      // ARREMESSO DE BIGORNA (→J): pendura a marreta no avental, ergue o zumbi acima da cabeça e arremessa reto (vx 290)
      arremBigorna:{nome:'Arremesso de bigorna',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:2.2,heavy:1,knock:1,fling:1,reach:32}},hold:[[22,0],[18,10],[6,40],[-2,56],[24,44],[34,30],[34,30]],release:4,toss:{vx:290,vz:60},dur:i=>[100,100,110,60,90,120,130][i],pose:A([
        Object.assign({},LOW,{inhand:0,toolBehind:1,two:0,vsy:0.88,lean:30,hx:6,aFs:80,aFe:100,aBs:76,aBe:96,brow:1,mouth:1}),
        {inhand:0,toolBehind:1,two:0,vsy:0.96,lean:6,hx:2,aFs:120,aFe:160,aBs:116,aBe:156,lFh:50,lFk:-6,lBh:-24,lBk:-56,mouth:2,brow:2},
        {inhand:0,toolBehind:1,two:0,tw:-0.6,vsx:0.86,vsy:1.08,lean:-14,head:-10,hx:-2,aFs:170,aFe:180,aBs:166,aBe:178,lFh:40,lFk:0,lBh:-24,lBk:-40,mouth:3,brow:1},
        {inhand:0,toolBehind:1,two:0,tw:-0.8,vsx:0.84,vsy:1.06,lean:-20,head:-12,hx:-4,aFs:178,aFe:200,aBs:174,aBe:196,lFh:44,lFk:0,lBh:-26,lBk:-44,mouth:3,brow:1},
        {inhand:0,toolBehind:1,two:0,tw:1,vsy:0.94,lean:32,hx:12,head:-12,aFs:96,aFe:86,aBs:92,aBe:82,lFh:72,lFk:10,lBh:-48,lBk:-56,impact:2,mouth:2,brow:1},
        {inhand:0,toolBehind:1,two:0,tw:0.8,vsx:0.92,lean:30,hx:14,aFs:70,aFe:50,aBs:66,aBe:46,lFh:72,lFk:10,lBh:-48,lBk:-56,mouth:1},
        Object.assign({},LOW,{inhand:0,toolBehind:1,two:0,lean:12,hx:8,aFs:30,aFe:60,aBs:24,aBe:50,mouth:3,brow:3})])},
      // ARREMESSO PRAS COSTAS (←J): bota o zumbi no ombro (vira de costas) e despeja ele lá atrás com o corpo todo
      arremCostas:{nome:'Saco de cimento',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:1.8,heavy:1,knock:1,both:1,reach:32}},hold:[[22,0],[14,14],[2,40],[-10,46],[-34,8],[-36,0],[-36,0]],release:4,toss:{vx:-210,vz:70},dur:i=>[100,110,100,90,110,140,130][i],pose:A([
        Object.assign({},LOW,{inhand:0,toolBehind:1,two:0,vsy:0.88,lean:30,hx:6,aFs:80,aFe:100,aBs:76,aBe:96,brow:1,mouth:1}),
        {inhand:0,toolBehind:1,two:0,vsy:0.94,lean:14,hx:2,aFs:130,aFe:170,aBs:110,aBe:150,lFh:50,lFk:-6,lBh:-24,lBk:-56,mouth:2,brow:2},
        {inhand:0,toolBehind:1,two:0,vw:1,vsx:0.82,vsy:1.04,lean:6,head:-4,aFs:150,aFe:200,aBs:140,aBe:190,lFh:40,lFk:0,lBh:-24,lBk:-40,mouth:2,brow:1},
        {inhand:0,toolBehind:1,two:0,vw:1,vsx:0.9,vsy:1.06,lean:-20,head:-12,hx:-4,aFs:176,aFe:220,aBs:168,aBe:210,lFh:36,lFk:0,lBh:-30,lBk:-44,mouth:3,brow:1},
        {inhand:0,toolBehind:1,two:0,tw:-1,vsx:0.84,vsy:0.9,lean:-30,hx:-8,head:-16,aFs:210,aFe:250,aBs:200,aBe:240,lFh:40,lFk:-20,lBh:-10,lBk:-70,mouth:2,brow:1},
        {inhand:0,toolBehind:1,two:0,tw:-0.4,vsy:0.94,lean:-10,hx:-4,aFs:120,aFe:170,aBs:110,aBe:160,lFh:44,lFk:-10,lBh:-20,lBk:-60,mouth:1,brow:1},
        Object.assign({},LOW,{inhand:0,toolBehind:1,two:0,lean:10,hx:0,aFs:30,aFe:60,aBs:24,aBe:50,mouth:3,brow:3})])},
      /* ---------- ESQUIVA: AGUENTA (bloqueio com o cabo da marreta, pés cravados) ---------- */
      bloqueio:{nome:'Aguenta (bloqueio)',n:3,kf:1,kind:'dodge',dur:i=>[60,170,170][i],pose:A([
        Object.assign({},BLK,{tw:-0.4,vsx:0.9,vsy:0.96,lean:10,aFs:50,aFe:130,bA:170,brow:1,mouth:1}),
        Object.assign({},BLK,{}),
        Object.assign({},BLK,{vsy:0.91,hx:-4,lean:13,spark:1,blink:1})])},
      // CONTRA-MARRETADA: do bloqueio, empurra o cabo pra cima e despenca a marreta curta
      bContra:{nome:'Contra-marretada',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.4,heavy:1,knock:1,reach:52}},fxAt:{3:'biu_faisca'},move:[0,0,40,30,0,0],dur:i=>[60,70,40,100,110,120][i],pose:A([
        Object.assign({},BLK,{tw:-0.6,vsx:0.88,aFs:90,aFe:170,bA:200}),
        {tw:-0.7,vsx:0.86,vsy:1.06,lean:-12,head:-8,aFs:170,aFe:204,bA:234,aBs:164,aBe:198,lFh:44,lFk:2,lBh:-30,lBk:-48,mouth:3,brow:1},
        {tw:0.5,lean:20,hx:8,aFs:116,aFe:106,bA:110,smear:3,sa:234,aBs:108,aBe:98,lFh:60,lFk:4,lBh:-40,lBk:-54,mouth:2,brow:1},
        {tw:1,vsy:0.88,lean:40,hx:14,head:-14,aFs:68,aFe:46,bA:14,smear:2,sa:170,impact:2,spark:1,aBs:60,aBe:38,lFh:72,lFk:-12,lBh:-20,lBk:-76,mouth:2,brow:1},
        {tw:0.9,vsy:0.94,lean:38,hx:14,aFs:62,aFe:42,bA:14,aBs:56,aBe:36,lFh:70,lFk:-10,lBh:-22,lBk:-74,mouth:1},
        {tw:0.3,lean:16,hx:8,aFs:40,aFe:70,bA:110,aBs:40,aBe:100,lFh:52,lFk:-4,lBh:-28,lBk:-58}])},
      /* ---------- SPECIAL U: CHUVA DE FAÍSCAS (abaixa a máscara, gira a marreta de costas e crava: chove faísca) ---------- */
      spFaiscas:{nome:'Chuva de faíscas',n:8,kf:1,kind:'area',hits:{4:1},hitsx:{4:{m:0.6,around:100,stun:2}},fxAt:{4:'biu_chuva'},dur:i=>[140,110,90,50,120,180,160,150][i],pose:A([
        Object.assign({},SH,{lean:4,head:-6,aBs:150,aBe:196,lFh:40,lFk:2,lBh:-28,lBk:-40,brow:1}),
        {masc:1,vsy:1.06,lean:-8,head:-6,aFs:168,aFe:190,bA:200,aBs:160,aBe:186,lFh:34,lFk:0,lBh:-24,lBk:-36,mouth:3,brow:1},
        {masc:1,vw:1,vsx:0.84,vsy:1.06,lean:-10,head:-6,lift:3,aFs:176,aFe:220,bA:270,aBs:170,aBe:210,smear:2,sa:200,lFh:38,lFk:0,lBh:-22,lBk:-36,mouth:2},
        {masc:1,tw:0.5,lean:18,hx:6,aFs:124,aFe:112,bA:110,smear:3,sa:270,aBs:116,aBe:104,lFh:56,lFk:4,lBh:-34,lBk:-54,mouth:2,brow:1},
        Object.assign({},KN,{masc:1,tw:1,vsy:0.84,lean:46,hx:16,head:-14,aFs:66,aFe:42,bA:4,impact:2,spark:2,aBs:58,aBe:34,mouth:2,brow:1}),
        Object.assign({},KN,{masc:1,tw:0.8,vsy:1.02,lean:4,hx:10,head:-18,aFs:70,aFe:44,bA:10,spark:2,aBs:150,aBe:200,mouth:3,brow:3}),
        {masc:1,tw:0.6,lean:2,hx:6,head:-14,aFs:40,aFe:70,bA:110,aBs:150,aBe:200,lFh:50,lFk:-8,lBh:-28,lBk:-60,mouth:3,brow:3},
        Object.assign({},SH,{lean:6,hx:2,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3})])},
      /* ---------- SPECIAL I: PORTÃO DE FERRO (ajoelha, solda a grade que sobe do chão, testa com a marreta: TINK) ---------- */
      spPortao:{nome:'Portão de ferro',n:8,kf:1,fxAt:{1:'biu_portao'},dur:i=>[120,140,110,110,110,110,120,160][i],pose:A([
        {masc:1,lean:6,head:-4,aFs:40,aFe:70,bA:110,aBs:150,aBe:196,lFh:40,lFk:2,lBh:-28,lBk:-40,brow:1},
        Object.assign({},KN,M({tw:0.4,vsy:0.94,lean:20,hx:6,aFs:70,aFe:70,bA:80,aBs:60,aBe:40,flame:1,brow:2})),
        Object.assign({},KN,M({tw:0.4,lean:18,hx:6,head:-6,aFs:84,aFe:100,bA:110,aBs:60,aBe:40,solda:1,brow:2})),
        Object.assign({},KN,M({tw:0.4,lean:14,hx:6,head:-10,aFs:100,aFe:126,bA:140,aBs:60,aBe:40,solda:2,brow:2,mouth:1})),
        M({tw:0.5,lean:6,hx:6,head:-12,aFs:120,aFe:150,bA:160,aBs:40,aBe:10,lFh:44,lFk:-6,lBh:-28,lBk:-56,solda:1,brow:2}),
        M({tw:0.5,lean:2,hx:6,head:-16,aFs:140,aFe:166,bA:170,aBs:40,aBe:10,lFh:40,lFk:0,lBh:-28,lBk:-50,solda:2,brow:2,mouth:1}),
        {tw:1,lean:24,hx:10,aFs:96,aFe:90,bA:70,smear:2,sa:200,impact:1,spark:1,aBs:-20,aBe:20,lFh:60,lFk:6,lBh:-40,lBk:-52,mouth:2,brow:1},
        Object.assign({},SH,{lean:4,hx:4,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3,blink:2})])},
      /* ---------- SPECIAL O: FORJA RUBRA (esquenta a marreta até ficar rubra, ruge e crava no chão) ---------- */
      spForja:{nome:'Forja Rubra',n:8,kf:1,fxAt:{1:'biu_brasa',5:'biu_onda'},dur:i=>[140,150,150,130,50,150,170,160][i],pose:A([
        Object.assign({},LOW,{lean:14,head:-4,aFs:60,aFe:150,bA:180,aBs:66,aBe:146,brow:1}),
        {masc:1,vsy:0.96,lean:6,head:-2,aFs:56,aFe:146,bA:180,aBs:62,aBe:142,lFh:44,lFk:-6,lBh:-24,lBk:-56,forja:1,brow:2,mouth:2},
        {masc:1,vsy:0.94,lean:10,head:0,aFs:58,aFe:148,bA:182,aBs:64,aBe:144,lFh:46,lFk:-8,lBh:-26,lBk:-58,forja:2,brow:2,mouth:3},
        {masc:1,tw:-0.8,vsx:0.86,vsy:1.08,lean:-16,head:-14,lift:4,plant:0,aFs:178,aFe:214,bA:250,aBs:172,aBe:206,lFh:34,lFk:-4,lBh:-18,lBk:-34,forja:3,mouth:2,brow:1},
        {masc:1,tw:0.5,lean:18,hx:6,aFs:124,aFe:112,bA:110,smear:3,sa:250,aBs:116,aBe:104,lFh:56,lFk:4,lBh:-34,lBk:-54,forja:3,mouth:2,brow:1},
        Object.assign({},KN,{masc:1,tw:1,vsy:0.84,lean:46,hx:16,head:-14,aFs:66,aFe:42,bA:4,impact:2,spark:2,aBs:58,aBe:34,forja:3,mouth:2,brow:1}),
        {tw:0.4,vsy:1.06,lean:-6,hx:6,head:-16,aFs:150,aFe:180,bA:190,aBs:120,aBe:170,two:0,lFh:50,lFk:-8,lBh:-30,lBk:-60,forja:3,mouth:2,brow:1},
        Object.assign({},SH,{lean:6,hx:2,lFh:40,lFk:2,lBh:-28,lBk:-40,forja:3,mouth:3,brow:3})])},
      /* ---------- ASSIST: ENTRADA PESADA (cai do alto com a marreta e crava: marretada de faísca curta) ---------- */
      biuEntra:{nome:'Assist: entrada pesada',n:6,kf:1,kind:'area',hits:{2:1},hitsx:{2:{m:1.6,heavy:1,knock:1,around:56,stun:1}},fxAt:{2:'biu_onda'},z:[34,18,0,0,0,0],dur:i=>[90,50,120,180,120,140][i],pose:A([
        {nowide:1,plant:0,tw:-0.7,vsx:0.86,vsy:1.08,lean:-14,head:-10,lFh:70,lFk:10,lBh:10,lBk:-50,aFs:178,aFe:214,bA:250,aBs:172,aBe:206,mouth:3,brow:1},
        {nowide:1,plant:0,tw:0.5,lean:20,hx:6,lFh:60,lFk:-6,lBh:-6,lBk:-60,aFs:124,aFe:112,bA:110,smear:3,sa:250,aBs:116,aBe:104,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.82,lean:46,hx:16,head:-14,aFs:66,aFe:42,bA:4,smear:2,sa:170,impact:2,spark:2,aBs:58,aBe:34,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.9,vsy:0.9,lean:42,hx:16,head:-10,aFs:62,aFe:40,bA:8,spark:1,aBs:56,aBe:34,mouth:1,brow:1}),
        Object.assign({},LOW,{lean:16,hx:8,aFs:40,aFe:70,bA:110,aBs:40,aBe:100,mouth:1}),
        Object.assign({},SH,{lean:6,hx:2,lFh:40,lFk:2,lBh:-28,lBk:-40,mouth:3,brow:3})])},
    };
  }
  return {anims};
})();
