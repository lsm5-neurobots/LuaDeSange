/* MARE_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo da Capitã Maré (rig PIRATA, hub/pirata.js). RECRUTAS-NOVOS.md e src/data/elenco/mare.ts.
   Silhueta: duelista de convés — alfanje rápido na frente, garrucha atrás que entra no fim; quando pesa, a âncora sai das costas.
   Ritmo: talho-revés-estocada curtos e secos, o 4º é o tiro à queima-roupa (pausa de mira → BANG → fumaça).
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro (smear), impacto esticado (vsy>1),
   follow-through passando do ponto, squash no apoio, giro com quadro de costas (vw:1); a casaca voa (aba).
   Campos de pose do rig: prop/propB/anc/ancA/mira/gunA/fogo/fum/fogoC/pavio/giro/agua/olho/aba (ver hub/pirata.js).
   Campos de anim (motor): hits/hitsx (quadros = mare.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   O que vai longe NÃO está assado: a âncora arremessada (carga), a âncora girando (Âncora Giratória), a bala do Canhonaço e a
   Boiuna são desenhadas pelo motor (src/expedition/kits/mare.ts) a partir da mão (_hand) / ponta (_tip, que vira a boca da
   garrucha quando mira:1). */
const MARE_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};              // ajoelhada (joelho de trás no chão)
    const GD={lean:10,hx:2,aFs:62,aFe:98,bA:122,aBs:28,aBe:84};      // volta pra guarda (alfanje erguido, garrucha à frente do peito)
    const AIR={nowide:1,plant:0};
    const HOLD=(o)=>Object.assign({propB:0,lean:10,hx:4,aBs:72,aBe:68,aFs:50,aFe:100,bA:130,lFh:46,lFk:6,lBh:-34,lBk:-40},o); // segurando pela gola
    return {
      /* ---------- BASIC: alfanje (talho, revés, estocada) + garrucha à queima-roupa ---------- */
      mTalho:{nome:'Talho',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,reach:48}},move:[0,24,30,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:-6,hx:-2,aFs:20,aFe:150,bA:232,aBs:56,aBe:100,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.3,lean:12,hx:3,aFs:80,aFe:76,bA:70,smear:2,sa:232,aBs:30,aBe:70,lFh:44,lFk:6,lBh:-32,mouth:2},
        {tw:1,vsy:1.04,lean:22,hx:7,head:-6,aFs:96,aFe:80,bA:44,smear:3,sa:210,impact:1,aBs:-30,aBe:10,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:16,hx:7,aFs:70,aFe:20,bA:-14,smear:1,sa:120,aBs:-20,aBe:20,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:1},
        Object.assign({},GD)])},
      mReves:{nome:'Revés',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,reach:48}},move:[0,20,30,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {tw:-0.6,vsx:0.88,lean:8,hx:-1,aFs:40,aFe:-14,bA:-40,aBs:40,aBe:90,lFh:34,lBh:-28,brow:1,mouth:1},
        {tw:0.3,lean:4,hx:3,aFs:90,aFe:120,bA:150,smear:2,sa:-30,aBs:20,aBe:60,lFh:44,lFk:6,lBh:-32,mouth:2},
        {tw:1,vsy:1.05,lean:-4,hx:6,head:-8,aFs:132,aFe:160,bA:194,smear:3,sa:-10,impact:1,aBs:-30,aBe:0,lFh:50,lFk:8,lBh:-34,lBk:-40,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:-6,hx:6,aFs:142,aFe:176,bA:212,smear:1,sa:60,aBs:-20,aBe:20,lFh:50,lFk:8,lBh:-34,lBk:-40,mouth:1},
        Object.assign({},GD)])},
      mEstoca:{nome:'Estocada',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.9,reach:54}},move:[0,40,60,10,0],dur:i=>[80,40,50,90,90][i],pose:A([
        {tw:-0.7,vsx:0.86,lean:-4,hx:-4,aFs:30,aFe:62,bA:92,aBs:50,aBe:110,lFh:28,lBh:-24,brow:2,mouth:1},
        {tw:0.4,lean:22,hx:8,aFs:84,aFe:90,bA:92,aBs:10,aBe:50,lFh:56,lFk:8,lBh:-40,lBk:-46,mouth:2,brow:1,aba:-0.6},
        {tw:1,vsx:1.06,lean:32,hx:15,head:-8,aFs:92,aFe:92,bA:92,impact:2,aBs:-34,aBe:-10,lFh:68,lFk:14,lBh:-48,lBk:-52,mouth:2,brow:1,aba:-1},
        {tw:0.8,vsx:0.94,lean:26,hx:13,aFs:88,aFe:94,bA:96,aBs:-24,aBe:0,lFh:64,lFk:12,lBh:-46,lBk:-50,mouth:1},
        Object.assign({},GD)])},
      // QUEIMA-ROUPA: chega junto, o alfanje vai pra baixo e a garrucha entra na cara (manda longe)
      mQueima:{nome:'Queima-roupa',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.8,heavy:1,fling:1,reach:60}},move:[0,30,10,-40,-10,0],dur:i=>[90,70,60,60,130,150][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:4,hx:-2,aFs:10,aFe:-30,bA:-60,aBs:30,aBe:60,lFh:30,lBh:-26,brow:1,mouth:1},
        {mira:1,tw:-0.2,lean:16,hx:6,aFs:-6,aFe:10,bA:-30,aBs:80,aBe:86,lFh:46,lFk:6,lBh:-36,lBk:-40,brow:2},
        {mira:1,tw:0.4,lean:18,hx:7,aFs:-8,aFe:8,bA:-30,aBs:86,aBe:90,lFh:48,lFk:6,lBh:-36,lBk:-42,brow:2,mouth:2},
        {mira:1,fogo:2,tw:0.8,vsy:1.05,lean:6,hx:2,head:-4,aFs:-8,aFe:8,bA:-30,aBs:98,aBe:124,lFh:40,lFk:4,lBh:-36,lBk:-46,mouth:2,brow:2,aba:-0.6},
        {mira:1,fogo:1,fum:1,lean:0,hx:0,aFs:0,aFe:20,bA:-20,aBs:100,aBe:146,mouth:3,brow:3},
        Object.assign({},GD,{fum:2,mouth:3})])},

      /* ---------- CHARGE: ÂNCORA DE CORRENTE (gira do lado, joga por cima e puxa) ---------- */
      ancoraHold:{nome:'Âncora: girando do lado',n:3,kf:1,loop:1,dur:()=>90,pose:A([
        {prop:'corrente',anc:[6,12],ancA:84,lean:4,hx:-1,aFs:28,aFe:46,aBs:30,aBe:84,lFh:34,lBh:-30,brow:1},
        {prop:'corrente',anc:[-8,10],ancA:118,lean:2,aFs:20,aFe:34,aBs:30,aBe:84,lFh:34,lBh:-30,brow:2},
        {prop:'corrente',anc:[14,8],ancA:52,lean:6,aFs:34,aFe:58,aBs:30,aBe:84,lFh:34,lBh:-30,brow:1,mouth:1}])},
      ancoraRel:{nome:'Âncora: arremessa e puxa',n:6,kf:1,move:[0,10,20,0,-30,0],dur:i=>[80,60,60,90,110,110][i],pose:A([
        {prop:'corrente',anc:[-18,-6],ancA:196,tw:-1,vsx:0.86,lean:-8,hx:-3,aFs:196,aFe:226,aBs:40,aBe:90,lFh:28,lBh:-30,brow:1,mouth:1},
        {prop:'corrente',anc:[8,-22],ancA:-70,tw:-0.2,lean:6,aFs:166,aFe:150,bA:150,smear:2,sa:220,aBs:30,aBe:80,lFh:40,lFk:4,lBh:-34,mouth:2},
        {prop:'corrente',tw:1,vsy:1.04,lean:24,hx:8,head:-6,aFs:96,aFe:90,bA:90,aBs:-20,aBe:20,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2,brow:1,aba:-1},
        {prop:'corrente',tw:0.8,lean:20,hx:8,aFs:92,aFe:88,bA:88,aBs:-20,aBe:20,lFh:54,lFk:10,lBh:-40,lBk:-46,mouth:2,brow:2},
        {prop:'corrente',tw:-0.6,vsx:0.9,lean:-14,hx:-4,head:4,aFs:34,aFe:-16,bA:-10,aBs:40,aBe:90,lFh:26,lFk:2,lBh:-40,lBk:-58,mouth:2,brow:2,aba:0.8},
        Object.assign({},GD,{mouth:3})])},

      /* ---------- SPRINT: ABORDAGEM (pulo de convés com corte de cima) ---------- */
      abordagem:{nome:'Abordagem',n:6,kf:1,kind:'dash',hits:{3:1},hitsx:{3:{m:1.4,heavy:1,knock:1,reach:54}},move:[150,230,210,120,30,0],dur:i=>[60,70,60,60,100,110][i],pose:A([
        {nowide:1,tw:-0.6,vsx:0.88,lean:28,head:-6,hx:-2,lFh:50,lFk:-10,lBh:-30,lBk:-80,aFs:150,aFe:210,bA:240,aBs:40,aBe:80,brow:1,mouth:1,aba:-1},
        Object.assign({},AIR,{lift:10,lean:10,lFh:90,lFk:10,lBh:10,lBk:-60,aFs:170,aFe:196,bA:212,aBs:60,aBe:110,mouth:2,brow:1,aba:-1}),
        Object.assign({},AIR,{lift:6,tw:0.4,lean:24,aFs:130,aFe:110,bA:120,smear:2,sa:212,lFh:70,lFk:0,lBh:-10,lBk:-70,aBs:20,aBe:60,mouth:2,aba:-1}),
        {nowide:1,tw:1,vsy:0.92,lean:34,hx:8,head:-8,aFs:84,aFe:40,bA:20,smear:3,sa:190,impact:2,lFh:66,lFk:12,lBh:-44,lBk:-50,aBs:-20,aBe:20,mouth:2,brow:1,aba:-0.6},
        {nowide:1,tw:1,vsx:0.92,lean:26,hx:8,aFs:60,aFe:10,bA:-20,smear:1,sa:120,lFh:60,lFk:10,lBh:-40,lBk:-48,aBs:-10,aBe:30},
        Object.assign({},GD)])},

      /* ---------- UNIQUE: TIRO DE GARRUCHA (de lado, braço esticado, BANG, sopra a fumaça) ---------- */
      garrucha:{nome:'Tiro de garrucha',n:6,kf:1,move:[0,0,0,-30,0,0],dur:i=>[90,90,60,110,160,120][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:-4,hx:-2,aFs:10,aFe:-20,bA:-40,aBs:40,aBe:60,lFh:30,lBh:-26,brow:1,mouth:1},
        {mira:1,tw:-0.3,lean:6,hx:4,aFs:-10,aFe:-30,bA:-60,aBs:88,aBe:90,lFh:44,lFk:4,lBh:-42,lBk:-46,brow:2,mouth:2},
        {mira:1,fogo:2,vsy:1.04,lean:0,hx:2,aFs:-10,aFe:-30,bA:-60,aBs:96,aBe:116,lFh:42,lFk:4,lBh:-42,lBk:-48,brow:2,mouth:2,aba:-0.6},
        {mira:1,fogo:1,fum:1,lean:-6,hx:-2,head:-4,aFs:-6,aFe:-24,bA:-50,aBs:104,aBe:142,lFh:36,lBh:-40,lBk:-50,mouth:3},
        {fum:2,lean:2,head:-4,aFs:20,aFe:60,bA:90,aBs:40,aBe:162,gunA:40,lFh:32,lBh:-28,mouth:3,brow:3},
        Object.assign({},GD,{mouth:3})])},

      /* ---------- AIR: CORTE DE GÁVEA ---------- */
      airTalho:{nome:'Corte de gávea',n:5,kf:1,dur:i=>[60,40,80,90,110][i],pose:A([
        Object.assign({},AIR,{tw:-0.8,vsx:0.86,lean:-6,aFs:170,aFe:210,bA:232,aBs:60,aBe:100,lFh:90,lFk:10,lBh:20,lBk:-60,brow:1,mouth:1}),
        Object.assign({},AIR,{tw:0.3,lean:6,aFs:130,aFe:110,bA:120,smear:2,sa:222,aBs:30,aBe:80,lFh:92,lFk:6,lBh:20,lBk:-60,mouth:2}),
        Object.assign({},AIR,{tw:1,vsy:1.05,lean:20,head:-6,aFs:80,aFe:40,bA:20,smear:3,sa:200,impact:1,aBs:-20,aBe:20,lFh:80,lFk:0,lBh:10,lBk:-66,mouth:2,brow:1}),
        Object.assign({},AIR,{tw:1,vsx:0.92,lean:16,aFs:50,aFe:10,bA:-20,smear:1,sa:120,aBs:-10,aBe:30,lFh:86,lFk:4,lBh:16,lBk:-60}),
        Object.assign({},AIR,{lean:4,aFs:70,aFe:100,bA:130,aBs:30,aBe:84,lFh:92,lFk:10,lBh:26,lBk:-50})])},

      /* ---------- MERGULHO: ÂNCORA CAI (as duas mãos na haste, crava no chão) ---------- */
      ancoraQueda:{nome:'Âncora cai',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.5,heavy:1,knock:1,around:44,slam:1}},z:[26,22,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        Object.assign({},AIR,{prop:'ancora',propB:0,vsy:1.08,lean:-10,head:-8,aFs:170,aFe:176,bA:182,aBs:164,aBe:178,lFh:40,lFk:0,lBh:-10,lBk:-30,brow:1,mouth:1}),
        Object.assign({},AIR,{prop:'ancora',propB:0,tw:-0.5,vsx:0.9,lean:16,aFs:124,aFe:122,bA:132,smear:2,sa:190,aBs:116,aBe:116,lFh:100,lFk:30,lBh:50,lBk:-20,mouth:2,brow:1}),
        Object.assign({},AIR,{prop:'ancora',propB:0,tw:0.6,vsy:1.06,lean:30,head:-6,aFs:84,aFe:62,bA:52,smear:3,sa:150,aBs:80,aBe:62,lFh:70,lFk:0,lBh:20,lBk:-40,mouth:2,brow:1}),
        Object.assign({},KN,{prop:'ancora',propB:0,tw:1,vsy:0.84,lean:40,hx:6,head:-10,aFs:58,aFe:28,bA:18,aBs:54,aBe:30,impact:2,mouth:2,brow:2,aba:-0.6}),
        {prop:'ancora',propB:0,vsy:1.04,lean:10,hx:2,aFs:40,aFe:60,bA:60,aBs:36,aBe:60,lFh:40,lBh:-30,mouth:3,brow:3}])},

      /* ---------- LAUNCH: REVÉS PRA CIMA (de baixo, sai do chão) ---------- */
      mLanca:{nome:'Revés pra cima',n:6,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1.1,launch:1,hi:1,reach:48}},move:[0,20,20,0,0,0],dur:i=>[80,50,60,110,100,110][i],pose:A([
        {tw:-0.9,vsx:0.84,vsy:0.9,lean:26,head:2,aFs:10,aFe:-30,bA:-60,aBs:30,aBe:60,lFh:60,lFk:-20,lBh:-6,lBk:-80,brow:1},
        {tw:0.3,lean:14,aFs:70,aFe:110,bA:150,smear:2,sa:-40,aBs:20,aBe:60,lFh:50,lFk:-6,lBh:-20,lBk:-60,mouth:2},
        Object.assign({},AIR,{tw:1,vsy:1.1,lift:4,lean:-10,head:-12,hx:4,aFs:160,aFe:176,bA:192,smear:3,sa:0,impact:2,aBs:30,aBe:80,lFh:20,lFk:4,lBh:-24,lBk:-34,mouth:2,brow:1,aba:0.8}),
        Object.assign({},AIR,{tw:0.8,vsx:0.92,lift:2,lean:-12,aFs:172,aFe:186,bA:208,smear:1,sa:100,aBs:20,aBe:70,lFh:26,lFk:6,lBh:-18,lBk:-36,mouth:3,brow:3}),
        {lean:-4,aFs:140,aFe:170,bA:192,aBs:20,aBe:70,mouth:3},
        Object.assign({},GD)])},

      /* ---------- AGARRÃO: PEGA PELA GOLA (mão da garrucha na gola) + pomo do alfanje na cara ---------- */
      mAgarra:{nome:'Pega pela gola',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.4,held:1}},hold:[[24,0],[21,0],[20,0],[20,0],[18,1],[20,0],[21,0]],move:[50,20,0,0,0,0,0],dur:i=>[70,90,90,90,110,90,120][i],pose:A([
        HOLD({lean:18,hx:6,aBs:86,aBe:92,aFs:40,aFe:80,bA:110,lFh:50,mouth:1,brow:1}),
        HOLD({vsy:0.95,lean:14,hx:6,aBs:78,aBe:72,brow:2,mouth:3}),
        HOLD({brow:1,mouth:3}),
        HOLD({tw:-0.6,vsx:0.88,lean:4,aFs:150,aFe:196,bA:252,brow:2,mouth:1}),
        HOLD({tw:0.8,vsy:0.94,lean:18,hx:6,aFs:84,aFe:76,bA:256,impact:1,mouth:2,brow:2}),
        HOLD({lean:12,aFs:70,aFe:100,bA:200,mouth:3}),
        HOLD({aFs:50,aFe:100,bA:130,mouth:3,brow:3})])},
      // PRANCHA! (→J): solta a gola e chuta o zumbi pra frente
      mPrancha:{nome:'Anda na prancha!',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.6,reach:30}},hold:[[20,0],[20,0],[22,0],[30,0],[40,0],[40,0]],release:3,toss:{vx:200,vz:60},move:[0,0,10,20,0,0],dur:i=>[80,90,60,90,110,140][i],pose:A([
        HOLD({mouth:1}),
        HOLD({nowide:1,tw:-0.6,vsx:0.88,lean:-6,hx:-2,lFh:30,lFk:0,lBh:-24,lBk:-40,aBs:60,aBe:50,aFs:30,aFe:110,bA:160,brow:1,mouth:1}),
        {propB:0,nowide:1,lean:-12,lFh:96,lFk:-10,lBh:-16,lBk:-30,aBs:40,aBe:30,aFs:40,aFe:120,bA:170,brow:2,mouth:2},
        {propB:0,nowide:1,tw:1,vsy:1.04,lean:-24,hx:4,lFh:96,lFk:92,kick:'F',smear:3,sa:30,impact:2,lBh:-18,lBk:-24,aFs:60,aFe:140,bA:180,aBs:-10,aBe:20,mouth:2,brow:1,aba:0.8},
        {propB:0,nowide:1,tw:0.8,vsx:0.92,lean:-14,lFh:90,lFk:60,kick:'F',smear:1,sa:90,lBh:-20,lBk:-28,aFs:40,aFe:110,bA:160,aBs:0,aBe:40,mouth:3},
        Object.assign({},GD,{mouth:3,brow:3})])},
      // POR CIMA DA AMURADA (←J): põe no ombro, gira de costas e joga por cima
      mAmurada:{nome:'Por cima da amurada',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.6,reach:30,both:1}},hold:[[20,0],[14,10],[4,30],[-10,34],[-30,26],[-40,20]],release:4,toss:{vx:-200,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        HOLD({mouth:1,brow:1}),
        HOLD({vsy:0.9,lean:24,hx:4,aFs:130,aFe:160,bA:230,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2}),
        HOLD({tw:-1,vsx:0.8,lean:0,hx:0,aFs:170,aFe:182,bA:250,aBs:160,aBe:176,lFh:40,lFk:4,lBh:-30,lBk:-40,brow:2,mouth:2}),
        HOLD({vw:1,vsx:0.86,lean:-10,hx:0,aFs:176,aFe:200,bA:270,aBs:170,aBe:190,lFh:36,lFk:4,lBh:-28,lBk:-40,aba:-1,mouth:2}),
        HOLD({vw:1,vsy:1.06,lean:-24,head:-8,hx:0,aFs:204,aFe:224,bA:300,aBs:196,aBe:216,impact:1,lFh:30,lFk:4,lBh:-34,lBk:-50,mouth:2,brow:1}),
        Object.assign({},GD,{tw:-0.4,vsx:0.9,mouth:3,brow:3})])},

      /* ---------- SPECIAL U: CANHONAÇO (canhão de mão no ombro, pavio, BUM com coice) ---------- */
      spCanhao:{nome:'Canhonaço',n:8,kf:1,move:[0,0,0,0,-120,-60,-20,0],dur:i=>[110,110,120,140,80,120,140,160][i],pose:A([
        {prop:'canhao',propB:0,backTarget:[12,-8],tw:-0.8,vsx:0.86,lean:14,hx:-2,aFs:20,aFe:40,bA:50,lFh:30,lBh:-24,brow:1,mouth:1},
        {prop:'canhao',propB:0,backTarget:[14,-14],lean:4,aFs:50,aFe:80,bA:80,lFh:36,lBh:-30,brow:1},
        {prop:'canhao',propB:0,backTarget:[16,-20],lean:8,hx:2,aFs:66,aFe:92,bA:92,lFh:44,lFk:6,lBh:-40,lBk:-46,brow:2,mouth:2},
        {prop:'canhao',propB:0,backTarget:[16,-20],pavio:1,tw:-0.3,vsx:0.92,lean:10,hx:2,aFs:66,aFe:92,bA:92,lFh:44,lFk:6,lBh:-40,lBk:-46,brow:2,mouth:1},
        {prop:'canhao',propB:0,backTarget:[12,-22],fogoC:2,tw:0.6,vsy:1.06,lean:-16,hx:-8,head:-8,aFs:76,aFe:104,bA:108,lFh:30,lFk:0,lBh:-40,lBk:-56,mouth:2,brow:2,aba:-1},
        {prop:'canhao',propB:0,backTarget:[12,-22],fogoC:1,fum:2,lean:-12,hx:-10,head:-6,aFs:84,aFe:116,bA:122,lFh:30,lFk:0,lBh:-40,lBk:-56,mouth:2,brow:2,aba:-0.6},
        {prop:'canhao',propB:0,backTarget:[14,-18],fum:3,lean:-2,hx:-6,aFs:70,aFe:100,bA:100,lFh:36,lBh:-34,mouth:3,brow:3},
        {prop:'canhao',propB:0,backTarget:[12,-8],lean:6,hx:-2,aFs:30,aFe:50,bA:60,lFh:30,lBh:-26,mouth:3}])},

      /* ---------- SPECIAL I: ÂNCORA GIRATÓRIA (solta a âncora, gira na corrente em volta, puxa) ----------
         2..5 = giro (o motor repete esses quadros enquanto dura e desenha a âncora girando) · 6 = o puxão final */
      spAncora:{nome:'Âncora Giratória',n:8,kf:1,dur:i=>[110,90,70,70,70,70,140,150][i],pose:A([
        {prop:'corrente',anc:[6,14],ancA:80,tw:-0.8,vsx:0.86,lean:6,aFs:30,aFe:60,aBs:30,aBe:84,lFh:30,lBh:-26,brow:1,mouth:1},
        {prop:'corrente',anc:[-22,-2],ancA:186,tw:-0.4,lean:-4,aFs:-30,aFe:-56,aBs:40,aBe:90,lFh:36,lFk:4,lBh:-34,lBk:-40,mouth:2,brow:1,aba:0.6},
        {prop:'corrente',giro:1,tw:1,lean:4,aFs:90,aFe:90,bA:90,aBs:40,aBe:80,lFh:40,lFk:4,lBh:-36,lBk:-40,mouth:2,brow:1,aba:-1},
        {prop:'corrente',giro:2,vw:1,vsx:0.84,lean:2,aFs:100,aFe:100,bA:100,aBs:60,aBe:90,lFh:40,lFk:4,lBh:-36,lBk:-40,mouth:2,aba:1},
        {prop:'corrente',giro:1,tw:-1,vsx:0.86,lean:0,aFs:80,aFe:80,bA:80,aBs:40,aBe:84,lFh:40,lFk:4,lBh:-36,lBk:-40,mouth:2,aba:-1},
        {prop:'corrente',giro:2,tw:0.6,lean:4,aFs:96,aFe:96,bA:96,aBs:40,aBe:84,lFh:40,lFk:4,lBh:-36,lBk:-40,mouth:3,brow:1,aba:1},
        {prop:'corrente',anc:[14,12],ancA:40,tw:-0.6,vsx:0.88,lean:-16,hx:-4,head:2,aFs:30,aFe:-20,bA:0,aBs:40,aBe:90,lFh:26,lFk:2,lBh:-40,lBk:-56,mouth:2,brow:2},
        Object.assign({},GD,{mouth:3,brow:3})])},

      /* ---------- SPECIAL O: CHAMADO DA BOIUNA (ergue o alfanje pra lua, bate na água, aponta: a cobra-grande atravessa) ----------
         4..6 = apontando (o motor segura esses quadros enquanto a Boiuna passa) */
      spBoiuna:{nome:'Chamado da Boiuna',n:10,kf:1,dur:i=>[140,120,120,160,110,110,120,160,140,160][i],pose:A([
        {tw:-0.6,vsx:0.9,lean:-4,head:-10,aFs:166,aFe:176,bA:180,aBs:-20,aBe:20,lFh:30,lBh:-26,mouth:2,brow:2},
        {agua:1,vsy:1.04,lean:-6,head:-14,aFs:170,aFe:178,bA:184,aBs:-24,aBe:30,lFh:30,lBh:-26,mouth:2,brow:3},
        Object.assign({},KN,{agua:2,lean:30,head:6,aFs:70,aFe:30,bA:10,smear:2,sa:184,aBs:40,aBe:80,mouth:1,brow:1}),
        Object.assign({},KN,{agua:3,olho:1,lean:24,head:-4,aFs:60,aFe:24,bA:4,aBs:40,aBe:84,mouth:2,brow:2}),
        {agua:2,lean:8,hx:2,aFs:90,aFe:92,bA:92,aBs:30,aBe:70,lFh:46,lFk:6,lBh:-40,lBk:-46,mouth:2,brow:2,aba:-1},
        {agua:1,lean:10,hx:2,aFs:92,aFe:94,bA:94,aBs:30,aBe:70,lFh:46,lFk:6,lBh:-40,lBk:-46,mouth:2,brow:2,aba:-0.6},
        {lean:8,hx:2,aFs:88,aFe:90,bA:90,aBs:30,aBe:70,lFh:46,lFk:6,lBh:-40,lBk:-46,mouth:3,brow:3,aba:-0.8},
        {lean:-6,head:-10,aFs:150,aFe:200,bA:222,aBs:-10,aBe:10,lFh:30,lBh:-26,mouth:3,brow:3},
        {lean:-4,head:-8,aFs:40,aFe:160,bA:214,aBs:-10,aBe:10,lFh:28,lBh:-26,mouth:3,blink:1},
        Object.assign({},GD,{mouth:3})])},
    };
  }
  return {anims};
})();
