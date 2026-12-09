/* JACI_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo da Jaci Flecha (rig ARQUEIRA, hub/arqueira.js). RECRUTAS-NOVOS.md e src/data/elenco/jaci.ts.
   Silhueta: o ato de atirar tem de ler de longe — tira da aljava → encaixa → puxa (o arco verga, a mão de trás vai até
   o queixo/orelha, cotovelo alto) → solta (a corda vibra, o arco dá um tranco pra frente, a mão de trás passa da orelha).
   Perto ela é seca e rápida (cotovelo, chute de canela); de longe ela segura e solta.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro (smear), impacto esticado (vsy>1),
   follow-through passando do ponto, squash (vsy<1) no apoio; mortal com o corpo girando.
   Campos de pose do rig: pull/arrow/qa/qan/twang/mira/glow/perf/subida/chuva/lua/luzMao/luz/aura/flashL/thud/nobow.
   Campos de anim (motor): hits/hitsx (quadros = jaci.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   As flechas NÃO estão assadas: o motor solta no quadro `spawn` do MoveDef, ancorado em _tip (à frente da pega, na
   direção da mira) e o expedition/kits/jaci.ts desenha a flecha voando. */
const JACI_KIT=(function(){
  // aim(deg, pull, lean, extras): braço do arco quase reto apontando `deg` (90 = frente, 150 = pro alto), mão de trás
  // (backTarget, no espaço do tronco) exatamente na linha da flecha atrás da pega. pull<0 = distância fixa (soltou).
  const SHF=-3.3, SHY=-29.8, UA=13, EA=12;
  function aim(deg,pl,lean,o){ o=o||{}; const tw=o.tw||0, sx0=SHF*(1-tw)-1.5*tw, l=(lean||0)*Math.PI/180, c=Math.cos(l), s=Math.sin(l), r=d=>d*Math.PI/180;
    const lift=o.lift!==undefined?o.lift:deg<120?11:4, fs=deg+5+lift, fe=deg-3+lift, sx=sx0*c-SHY*s, sy=sx0*s+SHY*c, ex=sx+Math.sin(r(fs))*UA, ey=sy+Math.cos(r(fs))*UA, gx=ex+Math.sin(r(fe))*EA, gy=ey+Math.cos(r(fe))*EA;
    const L=pl<0?-pl:3.6+15*pl, nx=gx-Math.sin(r(deg))*L, ny=gy-Math.cos(r(deg))*L;
    const q=Object.assign({lean:lean||0,aFs:fs,aFe:fe,bA:deg,pull:Math.max(0,pl),arrow:1,backTarget:[nx*c+ny*s,-nx*s+ny*c]},o); delete q.lift; return q; }
  // soltou: corda reta, sem flecha, mão de trás voando pra trás da orelha
  const rel=(deg,lean,o)=>aim(deg,-26,lean,Object.assign({arrow:0,twang:1},o));
  const X=(...os)=>Object.assign({},...os);

  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const ST={lFh:30,lFk:4,lBh:-28,lBk:-40};                      // base de tiro: pés afastados de lado
    const GD=(o)=>aim(84,0.2,8,X({hx:1,lift:2},ST,o||{}));                // volta pra guarda: flecha encaixada, corda meio puxada
    const QA=(o)=>X({qa:1,backTarget:[-12,-41],arrow:0},o);        // mão de trás na boca da aljava
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};              // ajoelhada
    const CURL={lean:64,head:24,lFh:124,lFk:20,lBh:112,lBk:6,aFs:96,aFe:150,bA:150,aBs:80,aBe:140,plant:0,nowide:1};
    return {
      /* ---------- BASIC: cotovelada, chute de canela e tiro curto à queima-roupa ---------- */
      // COTOVELADA: de quina, o cotovelo do braço do arco entra girando o tronco (o arco fica de pé colado no peito)
      jCotovelo:{nome:'Cotovelada',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.7,reach:38}},move:[0,30,40,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {tw:-0.9,vsx:0.84,lean:0,hx:-3,aFs:30,aFe:170,bA:92,aBs:60,aBe:120,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.3,vsx:0.9,lean:14,hx:6,aFs:80,aFe:-80,bA:90,smear:2,sa:20,aBs:20,aBe:80,lFh:44,lFk:6,lBh:-32,lBk:-38,mouth:2},
        {tw:1,vsy:1.04,lean:22,hx:10,head:-8,aFs:94,aFe:-84,bA:92,smear:3,sa:40,impact:1,aBs:-40,aBe:0,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:18,hx:10,aFs:112,aFe:-60,bA:96,smear:1,sa:70,aBs:-30,aBe:10,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:1},
        GD({hx:4})])},
      // CHUTE de canela com o tênis: recolhe o joelho de quina, estica seco, a sola aparece; o arco vai pra trás de contrapeso
      jChute:{nome:'Chute',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,reach:42}},move:[0,20,30,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {nowide:1,tw:-0.8,vsx:0.86,lean:4,hx:-2,lFh:92,lFk:-12,lBh:-26,lBk:-34,aFs:40,aFe:70,bA:90,aBs:30,aBe:100,brow:1,mouth:1},
        {nowide:1,tw:0.3,lean:-10,hx:2,lFh:96,lFk:56,kick:'F',smear:2,sa:10,lBh:-20,lBk:-28,aFs:20,aFe:50,bA:90,aBs:10,aBe:60,mouth:2},
        {nowide:1,tw:1,vsy:1.05,lean:-22,hx:6,head:-4,lFh:92,lFk:92,kick:'F',smear:3,sa:30,impact:2,lBh:-18,lBk:-24,aFs:4,aFe:30,bA:88,aBs:-40,aBe:0,mouth:2,brow:1},
        {nowide:1,tw:1,vsx:0.92,lean:-14,hx:6,lFh:100,lFk:68,kick:'F',smear:1,sa:90,lBh:-20,lBk:-28,aFs:14,aFe:44,bA:90,aBs:-20,aBe:30,mouth:1},
        GD({lFh:40,lFk:4,lBh:-30,lBk:-40})])},
      // TIRO CURTO: puxa rápido e solta colado no zumbi; o coice joga ela um passo pra trás e a mão já volta à aljava
      jTiro:{nome:'Tiro curto',n:6,kf:1,move:[0,0,-40,-70,-20,0],dur:i=>[60,50,40,90,90,110][i],pose:A([
        aim(88,0.45,-2,X({tw:-0.5,vsx:0.9,brow:1,mouth:1},ST)),
        aim(90,1,-6,X({tw:-0.2,brow:2,mouth:1,mira:1},ST)),
        rel(90,-12,X({twang:2,hx:-4,vsy:1.04,mouth:2,brow:2},ST)),
        rel(92,-8,{hx:-6,mouth:3,brow:1,lFh:24,lFk:2,lBh:-34,lBk:-46}),
        QA({lean:2,hx:-4,aFs:60,aFe:84,bA:90,lFh:28,lBh:-30,lBk:-42,brow:1}),
        GD()])},

      /* ---------- CHARGE: PUXAR A CORDA (segura: o arco verga, a ponta junta brilho; solta com tranco) ---------- */
      puxaHold:{nome:'Puxar a corda',n:3,kf:1,loop:1,dur:()=>90,pose:A([
        aim(92,1,-6,X({tw:-0.3,vsx:0.92,brow:2,mouth:1,mira:1,hx:-1},ST)),
        aim(92,1,-7,X({tw:-0.3,vsx:0.92,brow:2,mouth:1,mira:2,hx:-1.4},ST)),
        aim(92,1,-6,X({tw:-0.3,vsx:0.92,brow:2,mouth:2,mira:3,hx:-0.6},ST))])},
      puxaSolta:{nome:'Soltar a flecha',n:5,kf:1,move:[0,-40,-20,0,0],dur:i=>[50,50,90,100,110][i],pose:A([
        aim(92,1,-7,X({tw:-0.4,vsx:0.9,vsy:0.97,brow:2,mouth:2,mira:3},ST)),
        rel(92,-14,X({twang:2,hx:-5,vsy:1.05,mouth:2,brow:2,tw:0.3},ST)),
        rel(94,-10,{hx:-6,mouth:3,brow:1,lFh:28,lBh:-32,lBk:-44}),
        X({lean:-2,hx:-3,aFs:70,aFe:84,bA:90,aBs:20,aBe:70,mouth:3},ST),
        GD()])},

      /* ---------- SPRINT: DESLIZE ATIRANDO (cai de lado no chão, desliza e solta uma flecha rasteira) ---------- */
      deslize:{nome:'Deslize atirando',n:5,kf:1,kind:'dash',move:[170,210,170,90,0],dur:i=>[60,60,60,100,110][i],pose:A([
        {nowide:1,plant:0,lift:2,lean:24,head:-8,lFh:60,lFk:-10,lBh:-40,lBk:-90,aFs:40,aFe:70,bA:90,aBs:60,aBe:110,mouth:1,brow:1},
        aim(92,0.8,-26,{nowide:1,vsy:0.9,hx:4,head:16,lFh:84,lFk:88,lBh:24,lBk:-50,brow:2,mouth:1}),
        rel(92,-28,{nowide:1,twang:2,vsy:0.9,hx:4,head:16,lFh:86,lFk:90,lBh:26,lBk:-52,mouth:2,brow:2}),
        rel(94,-20,{nowide:1,vsy:0.92,hx:6,head:12,lFh:82,lFk:84,lBh:22,lBk:-56,mouth:3}),
        GD()])},

      /* ---------- UNIQUE: PULO PRA TRÁS ATIRANDO (agacha, salta de costas, puxa no ar, solta no alto, pousa agachada) ---------- */
      saltoTras:{nome:'Pulo pra trás atirando',n:6,kf:1,move:[0,-200,-220,-160,-80,0],dur:i=>[70,80,90,80,90,120][i],pose:A([
        aim(86,0.3,8,{nowide:1,vsy:0.88,hx:2,lFh:56,lFk:-24,lBh:-6,lBk:-74,brow:1,mouth:1}),
        aim(88,0.7,-10,{nowide:1,plant:0,lift:12,hx:-4,vsy:1.06,lFh:70,lFk:-10,lBh:20,lBk:-40,brow:2,mouth:1}),
        aim(82,1,-16,{nowide:1,plant:0,lift:22,hx:-4,lFh:96,lFk:0,lBh:50,lBk:-20,brow:2,mouth:2,mira:2}),
        rel(82,-18,{nowide:1,plant:0,lift:20,twang:2,hx:-4,lFh:90,lFk:10,lBh:46,lBk:-10,mouth:2,brow:2}),
        rel(86,-6,{nowide:1,plant:0,lift:8,hx:-2,lFh:40,lFk:10,lBh:-10,lBk:-30,mouth:3}),
        GD({vsy:0.92,lFh:50,lFk:-14,lBh:-14,lBk:-70,nowide:1})])},

      /* ---------- AIR: FLECHA DO ALTO (puxa no pulo e atira na diagonal pra baixo) ---------- */
      airFlecha:{nome:'Flecha do alto',n:5,kf:1,dur:i=>[60,60,50,90,110][i],pose:A([
        aim(70,0.4,0,{nowide:1,plant:0,tw:-0.5,vsx:0.9,lFh:100,lFk:10,lBh:30,lBk:-60,brow:1,mouth:1}),
        aim(58,1,6,{nowide:1,plant:0,lFh:96,lFk:10,lBh:26,lBk:-60,brow:2,mouth:1,mira:1}),
        rel(58,4,{nowide:1,plant:0,twang:2,vsy:1.04,lFh:84,lFk:0,lBh:16,lBk:-66,mouth:2,brow:2}),
        rel(62,0,{nowide:1,plant:0,lFh:88,lFk:4,lBh:20,lBk:-60,mouth:1}),
        {nowide:1,plant:0,lean:4,aFs:70,aFe:90,bA:90,aBs:40,aBe:100,lFh:96,lFk:10,lBh:30,lBk:-50}])},

      /* ---------- MERGULHO: POUSO COM O ARCO (desce de joelho e crava a ponta do arco no chão) ---------- */
      pisaoArco:{nome:'Pouso com o arco',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.3,heavy:1,knock:1,around:36,reach:36,slam:1}},z:[24,20,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        {nowide:1,plant:0,vsy:1.06,lean:-10,head:-8,aFs:170,aFe:176,bA:180,aBs:160,aBe:176,lFh:40,lFk:0,lBh:-10,lBk:-30,brow:1,mouth:1},
        {nowide:1,plant:0,tw:-0.5,vsx:0.9,lean:20,aFs:150,aFe:120,bA:170,smear:2,sa:200,aBs:120,aBe:100,lFh:100,lFk:30,lBh:50,lBk:-20,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.06,lean:30,head:-6,aFs:90,aFe:60,bA:96,smear:3,sa:170,aBs:70,aBe:40,lFh:70,lFk:0,lBh:20,lBk:-40,mouth:2,brow:1},
        X(KN,{tw:1,vsy:0.84,lean:36,hx:6,head:-10,aFs:60,aFe:40,bA:90,aBs:40,aBe:10,impact:2,thud:1,mouth:2,brow:2}),
        GD({vsy:1.04,mouth:3,brow:3})])},

      /* ---------- LAUNCH: CHUTE PRA LUA (meia-lua de baixo pra cima, a perna passa da cabeça) ---------- */
      chuteLua:{nome:'Chute pra lua',n:6,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1,launch:1,hi:1,reach:44}},move:[0,10,20,10,0,0],dur:i=>[80,50,50,120,100,110][i],pose:A([
        {nowide:1,tw:-0.9,vsx:0.84,vsy:0.88,lean:16,head:2,lFh:40,lFk:-30,lBh:-14,lBk:-60,aFs:30,aFe:60,bA:90,aBs:20,aBe:80,brow:1},
        {nowide:1,tw:0.2,lean:-4,lFh:92,lFk:80,kick:'F',smear:2,sa:20,lBh:-10,lBk:-20,aFs:10,aFe:40,bA:88,aBs:-10,aBe:30,mouth:2,brow:1},
        {nowide:1,tw:0.6,lean:-16,head:-8,lFh:124,lFk:128,kick:'F',smear:3,sa:60,lBh:-6,lBk:-14,aFs:0,aFe:24,bA:88,aBs:-30,aBe:10,mouth:2},
        {nowide:1,tw:1,vsy:1.08,lean:-26,head:-14,lift:4,plant:0,lFh:150,lFk:160,kick:'F',smear:3,sa:100,impact:2,lBh:-4,lBk:-10,aFs:-4,aFe:20,bA:88,aBs:-40,aBe:0,mouth:2,brow:1},
        {nowide:1,tw:0.8,vsx:0.92,lean:-14,lFh:100,lFk:60,kick:'F',smear:1,sa:150,lBh:-10,lBk:-20,aFs:20,aFe:50,bA:90,aBs:0,aBe:40,mouth:3},
        GD()])},

      /* ---------- AGARRÃO: SEGURA FIRME (pega pela gola com a mão de trás e dá joelhada) ---------- */
      segura:{nome:'Segura firme',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.5,held:1}},hold:[[24,0],[22,0],[20,0],[20,0],[19,1],[20,0],[22,0]],move:[50,20,0,0,0,0,0],dur:i=>[70,90,90,90,110,90,120][i],pose:A([
        {lean:18,hx:6,aFs:60,aFe:80,bA:90,aBs:70,aBe:96,lFh:50,lFk:6,lBh:-34,lBk:-40,mouth:1,brow:1},
        {vsy:0.95,lean:16,hx:6,aFs:40,aFe:70,bA:90,backTarget:[22,-26],lFh:48,lFk:6,lBh:-34,brow:2},
        {tw:0.3,lean:14,hx:6,aFs:40,aFe:70,bA:90,backTarget:[21,-26],lFh:48,lFk:6,lBh:-34,brow:2,mouth:1},
        {tw:-0.4,vsx:0.92,lean:10,hx:4,aFs:30,aFe:60,bA:90,backTarget:[21,-27],lFh:60,lFk:-30,lBh:-30,lBk:-40,brow:1},
        {tw:0.6,vsy:0.94,lean:4,hx:6,aFs:30,aFe:60,bA:90,backTarget:[20,-26],lFh:108,lFk:10,lBh:-26,lBk:-34,impact:1,kick:'F',mouth:2,brow:2},
        {tw:-0.2,lean:10,hx:5,aFs:34,aFe:64,bA:90,backTarget:[21,-27],lFh:50,lFk:6,lBh:-34,brow:1},
        {lean:12,hx:6,aFs:40,aFe:70,bA:90,backTarget:[22,-26],lFh:48,lFk:6,lBh:-34,mouth:3,brow:3}])},
      // EMPURRA E ATIRA (→J): empurra com o arco atravessado, puxa rápido e acerta o zumbi ainda voando
      tiroColado:{nome:'Empurra e atira',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.6,reach:30}},hold:[[24,0],[20,0],[26,0],[34,0],[40,0],[40,0]],release:3,toss:{vx:190,vz:50},move:[0,-10,50,0,-30,0],dur:i=>[80,80,40,100,70,150][i],pose:A([
        {lean:16,hx:6,aFs:40,aFe:70,bA:90,backTarget:[22,-26],lFh:48,lBh:-34,mouth:1,brow:1},
        {tw:-0.7,vsx:0.86,lean:-6,hx:-2,aFs:40,aFe:130,bA:40,aBs:44,aBe:126,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.4,lean:20,hx:8,aFs:86,aFe:96,bA:6,aBs:82,aBe:94,smear:2,sa:120,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2},
        {tw:1,vsy:1.04,lean:30,hx:14,head:-10,aFs:92,aFe:90,bA:0,aBs:88,aBe:88,impact:2,lFh:70,lFk:14,lBh:-50,lBk:-54,mouth:2,brow:1},
        aim(90,1,-6,X({hx:4,brow:2,mouth:1},ST)),
        rel(90,-12,X({twang:2,hx:-2,mouth:3,brow:2},ST))])},
      // JOGA POR CIMA (←J): põe o zumbi no ombro, gira de costas e arremessa por cima da cabeça
      passaCima:{nome:'Joga por cima',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.7,reach:30,both:1}},hold:[[24,0],[16,10],[4,30],[-10,34],[-30,26],[-40,20]],release:4,toss:{vx:-200,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        {lean:18,hx:6,aFs:40,aFe:70,bA:90,backTarget:[22,-26],lFh:48,lBh:-34,mouth:1,brow:1},
        {vsy:0.9,lean:26,hx:4,aFs:140,aFe:160,bA:170,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2},
        {tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,bA:186,aBs:160,aBe:176,lFh:40,lBh:-30,brow:2,mouth:2},
        {vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,bA:200,aBs:170,aBe:190,lFh:36,lBh:-28,smear:2,sa:150,mouth:2},
        {vw:1,vsy:1.06,lean:-24,head:-8,aFs:204,aFe:224,bA:224,aBs:196,aBe:216,smear:3,sa:170,impact:1,lFh:30,lBh:-34,lBk:-50,mouth:2,brow:1},
        GD({tw:-0.6,vsx:0.88,mouth:3,brow:3})])},

      /* ---------- ESQUIVA: MORTAL PRA TRÁS (encolhe, gira de costas no ar e cai agachada) ---------- */
      mortal:{nome:'Mortal pra trás',n:5,kf:1,kind:'dodge',dur:i=>[50,70,70,70,100][i],pose:A([
        {nowide:1,vsy:0.86,lean:14,hx:2,aFs:20,aFe:60,bA:90,aBs:10,aBe:60,lFh:56,lFk:-24,lBh:-6,lBk:-74,brow:1,mouth:1},
        X(CURL,{rot:-90,lift:14,hx:-2,brow:1}),
        X(CURL,{rot:-180,lift:20,hx:-4,blink:1}),
        X(CURL,{rot:-280,lift:10,hx:-6,lean:50,brow:1}),
        GD({vsy:0.9,lFh:50,lFk:-14,lBh:-14,lBk:-70,nowide:1,mouth:3})])},

      /* ---------- SPECIAL U: FLECHA PERFURANTE (urucum em espiral na ponta; o disparo rasga a faixa inteira) ---------- */
      spPerfurante:{nome:'Flecha Perfurante',n:7,kf:1,dur:i=>[110,120,140,170,70,150,170][i],pose:A([
        QA({lean:4,aFs:50,aFe:76,bA:90,lFh:40,lBh:-34,lBk:-44,brow:1}),
        aim(94,0.3,-2,{lFh:44,lFk:6,lBh:-40,lBk:-50,brow:2}),
        aim(94,1,-6,{tw:-0.3,vsx:0.92,glow:1,lFh:46,lFk:6,lBh:-42,lBk:-52,brow:2,mouth:1}),
        aim(94,1,-8,{tw:-0.4,vsx:0.9,vsy:0.96,glow:2,hx:-2,lFh:48,lFk:8,lBh:-44,lBk:-54,brow:2,mouth:2}),
        rel(94,-16,{twang:2,perf:1,hx:-7,vsy:1.05,tw:0.4,lFh:40,lFk:4,lBh:-46,lBk:-58,mouth:2,brow:2}),
        rel(96,-10,{perf:2,hx:-8,lFh:36,lBh:-44,lBk:-56,mouth:3,brow:1}),
        GD()])},

      /* ---------- SPECIAL I: CHUVA DE FLECHAS (três flechas de uma vez pro alto, duas vezes; elas caem lá na frente) ---------- */
      spChuva:{nome:'Chuva de Flechas',n:8,kf:1,dur:i=>[100,110,130,70,90,70,160,150][i],pose:A([
        QA({qan:3,lean:2,aFs:60,aFe:96,bA:110,lFh:34,lBh:-30,lBk:-40,brow:1}),
        aim(150,0.4,-8,{arrow:3,head:-14,lFh:30,lFk:4,lBh:-34,lBk:-46,brow:1}),
        aim(152,1,-12,{arrow:3,head:-18,vsy:0.96,lFh:32,lFk:6,lBh:-36,lBk:-48,brow:2,mouth:1}),
        rel(152,-14,{subida:1,twang:2,head:-20,vsy:1.06,lFh:30,lBh:-36,lBk:-50,mouth:2,brow:2}),
        aim(148,0.8,-10,{arrow:3,head:-16,lFh:30,lBh:-34,lBk:-46,brow:2,mouth:1}),
        rel(150,-12,{subida:2,twang:2,head:-18,lFh:30,lBh:-34,lBk:-48,mouth:2,brow:2}),
        {lean:6,hx:2,head:4,aFs:70,aFe:84,bA:90,aBs:110,aBe:116,lFh:34,lBh:-30,lBk:-40,mouth:3,brow:3,chuva:1},
        GD()])},

      /* ---------- SPECIAL O: FLECHA SAGRADA DA LUA (a lua aparece, ela tira a luz do céu, encaixa e solta o feixe) ---------- */
      spSagrada:{nome:'Flecha Sagrada da Lua',n:10,kf:1,dur:i=>[140,160,140,180,170,80,150,140,140,180][i],pose:A([
        {lua:1,blink:1,lean:0,aFs:70,aFe:92,bA:92,aBs:20,aBe:60,lFh:34,lBh:-30,lBk:-40,brow:1},
        {lua:2,luzMao:1,lean:-6,head:-16,aFs:70,aFe:92,bA:92,aBs:168,aBe:176,lFh:34,lBh:-30,lBk:-40,brow:1,mouth:1},
        aim(94,0.4,-4,{luz:1,lua:2,arrow:0,lFh:40,lFk:4,lBh:-36,lBk:-46,brow:2}),
        aim(94,1,-8,{luz:2,lua:3,arrow:0,aura:1,tw:-0.3,vsx:0.92,lFh:44,lFk:6,lBh:-40,lBk:-50,brow:2,mouth:1}),
        aim(94,1,-10,{luz:3,lua:3,arrow:0,aura:2,tw:-0.4,vsx:0.9,vsy:0.96,hx:-2,lFh:46,lFk:8,lBh:-42,lBk:-52,brow:2,mouth:2}),
        rel(94,-18,{flashL:1,twang:2,aura:2,hx:-8,vsy:1.06,tw:0.4,lFh:40,lFk:4,lBh:-46,lBk:-58,mouth:2,brow:2}),
        rel(96,-12,{flashL:2,aura:1,hx:-8,lFh:36,lBh:-44,lBk:-56,mouth:3,brow:1}),
        {lean:-4,hx:-4,aFs:80,aFe:90,bA:90,aBs:30,aBe:80,lFh:36,lBh:-34,lBk:-46,mouth:3,brow:3},
        {lean:2,hx:-2,aFs:40,aFe:60,bA:90,aBs:10,aBe:50,lFh:34,lBh:-32,lBk:-44,blink:1},
        GD()])},
    };
  }
  return {anims,aim,rel};
})();
