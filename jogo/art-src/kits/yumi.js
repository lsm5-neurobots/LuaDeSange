/* YUMI_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo da Yumi Kage (rig NINJA, hub/ninja.js). RECRUTAS-NOVOS.md (ficha) e src/data/elenco/yumi.ts.
   Silhueta: baixa, inclinada pra frente, sempre pronta pra sumir; o cachecol conta a velocidade (cw 3 = esticado).
   Ritmo: a kunai é a mais rápida do elenco (ativos de 30 ms); os especiais têm selo de mão antes (antecipação longa) e
   explodem seco. Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro (smear), impacto
   esticado (vsy>1), follow-through passando do ponto, squash (vsy<1) no apoio; giro com quadro de costas (vw:1).
   Campos de pose do rig: prop/spin/kB/cw/cph/cup/raio/rastro/esfera/efc/estouro/gx/fumo/selo/chakra/sombras/vulto (ver hub/ninja.js).
   Campos de anim (motor): hits/hitsx (quadros = yumi.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   A shuriken gigante, as kunais da chuva, o tronco da troca, os clones e o estouro grande são do motor
   (expedition/kits/yumi.ts); aqui só o que sai do corpo dela. */
const YUMI_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const GD={lean:16,hx:2,aFs:44,aFe:116,bA:98,aBs:66,aBe:126};          // volta pra guarda (kunai à frente)
    const SEAL={prop:'nada',aFs:30,aFe:150,bA:150,backTarget:[9,-27]};      // selo de mão na frente do peito
    const AIR={plant:0,nowide:1};
    const SH=(o)=>Object.assign({prop:'shuriken',tw:-0.6,vsx:0.9,lean:-8,hx:-3,aFs:166,aFe:228,bA:228,aBs:70,aBe:96,lFh:30,lFk:4,lBh:-32,lBk:-42,brow:1,cw:1.6},o);
    return {
      /* ---------- BASIC: kunai muito rápida (4 golpes) ---------- */
      // CORTE: de quina, a kunai cruza na horizontal
      yCorte1:{nome:'Corte de kunai',n:4,kf:1,hits:{1:1},hitsx:{1:{m:0.6,reach:38}},move:[10,40,10,0],dur:i=>[40,30,60,70][i],pose:A([
        {tw:-0.7,vsx:0.88,lean:8,hx:-2,aFs:20,aFe:150,bA:200,aBs:50,aBe:100,brow:1},
        {tw:0.8,lean:22,hx:8,aFs:84,aFe:90,bA:96,smear:2,sa:200,impact:1,aBs:-20,aBe:20,lFh:50,lFk:10,lBh:-34,lBk:-40,cw:2},
        {tw:1,vsx:0.94,lean:20,hx:9,aFs:110,aFe:60,bA:30,smear:1,sa:150,aBs:-30,aBe:10,lFh:50,lFk:10,lBh:-34,lBk:-40,cw:2},
        Object.assign({},GD)])},
      // CORTE DE VOLTA: a kunai sobe de costas da mão
      yCorte2:{nome:'Corte de volta',n:4,kf:1,hits:{1:1},hitsx:{1:{m:0.6,reach:38}},move:[10,40,10,0],dur:i=>[40,30,60,70][i],pose:A([
        {tw:0.6,lean:16,hx:4,aFs:120,aFe:40,bA:10,aBs:40,aBe:90,brow:1},
        {tw:-0.4,vsy:1.04,lean:6,hx:8,aFs:150,aFe:200,bA:220,smear:2,sa:30,impact:1,aBs:20,aBe:60,lFh:46,lFk:8,cw:2},
        {tw:-0.6,lean:2,hx:8,aFs:160,aFe:220,bA:240,smear:1,sa:90,aBs:20,aBe:60,lFh:46,lFk:8,cw:2},
        Object.assign({},GD)])},
      // ESTOCADA: recolhe de quina e espeta reto, o corpo inteiro vai junto
      yEstocada:{nome:'Estocada',n:4,kf:1,hits:{2:1},hitsx:{2:{m:0.7,reach:44}},move:[0,30,60,0],dur:i=>[50,30,40,80][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:4,hx:-4,aFs:40,aFe:60,bA:80,aBs:80,aBe:100,lFh:30,lBh:-30,brow:1},
        {tw:0.4,lean:18,hx:4,aFs:80,aFe:86,bA:88,aBs:20,aBe:60,lFh:44,lFk:6,lBh:-36},
        {tw:1,vsx:1.04,lean:28,hx:14,head:-6,aFs:90,aFe:90,bA:90,smear:2,sa:80,impact:2,aBs:-30,aBe:0,lFh:60,lFk:12,lBh:-40,lBk:-46,cw:2.6},
        Object.assign({},GD)])},
      // CHUTE GIRATÓRIO (finalizador): gira de costas e o calcanhar entra alto
      yChuteGiro:{nome:'Chute giratório',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.3,knock:1,reach:46}},move:[0,10,30,30,10,0],dur:i=>[60,50,40,50,80,100][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:6,aFs:30,aFe:100,bA:120,aBs:40,aBe:90,lFh:40,lFk:0,brow:1},
        {vw:1,vsx:0.8,lean:-4,aFs:60,aFe:120,bA:130,aBs:60,aBe:110,lFh:30,lFk:10,lBh:-20,lBk:-30,cw:2.4},
        {nowide:1,tw:0.6,lean:-14,hx:4,lFh:100,lFk:70,kick:'F',smear:2,sa:20,aFs:-20,aFe:30,bA:60,aBs:-30,aBe:10,lBh:-14,lBk:-20,cw:2.8},
        {nowide:1,tw:1,vsy:1.05,lean:-24,hx:8,lFh:104,lFk:96,kick:'F',smear:3,sa:40,impact:2,aFs:-30,aFe:10,bA:40,aBs:-40,aBe:0,lBh:-14,lBk:-20,cw:3},
        {nowide:1,tw:1,vsx:0.92,lean:-12,hx:8,lFh:80,lFk:50,kick:'F',smear:1,sa:110,aFs:0,aFe:40,bA:60,aBs:-20,aBe:20,lBh:-16,lBk:-24,cw:2.4},
        Object.assign({},GD)])},

      /* ---------- CHARGE: SHURIKEN GIGANTE (gira acima da cabeça; solta e ela vai e volta) ---------- */
      yShurHold:{nome:'Shuriken gigante: girando',n:3,kf:1,loop:1,dur:()=>70,pose:A([
        SH({spin:0}), SH({spin:1,lean:-9,aFs:168}), SH({spin:2,aFs:165,aFe:226,brow:2})])},
      yShurRel:{nome:'Shuriken gigante: lança',n:5,kf:1,move:[0,20,10,0,0],dur:i=>[50,40,60,90,100][i],pose:A([
        SH({spin:3,tw:-1,vsx:0.84,vsy:0.96,lean:-12,hx:-5,aFs:176,aFe:244,bA:244}),
        SH({spin:1,tw:0.4,vsx:1,lean:10,hx:4,aFs:120,aFe:130,bA:120,vulto:1,lFh:44,lFk:8,lBh:-36}),
        {prop:'nada',tw:1,vsy:1.04,lean:26,hx:10,head:-6,aFs:92,aFe:84,bA:84,smear:1,sa:150,aBs:-30,aBe:0,lFh:58,lFk:12,lBh:-40,lBk:-46,cw:2.6},
        {prop:'nada',tw:0.8,vsx:0.94,lean:18,hx:8,aFs:80,aFe:60,bA:60,aBs:-10,aBe:30,lFh:52,lFk:10,lBh:-38},
        Object.assign({},GD)])},

      /* ---------- SPRINT: CORTE RELÂMPAGO (corre de braços pra trás, corta passando) ---------- */
      yDisparada:{nome:'Corte relâmpago',n:5,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:1,knock:1,reach:44}},move:[160,260,200,80,0],dur:i=>[50,60,50,90,100][i],pose:A([
        {nowide:1,tw:-0.4,vsy:0.9,lean:34,head:-10,lFh:70,lFk:-10,lBh:-30,lBk:-90,aFs:-40,aFe:-20,bA:-10,aBs:-50,aBe:-30,brow:1,cw:3},
        {nowide:1,plant:0,lift:3,lean:44,head:-16,lFh:80,lFk:10,lBh:-40,lBk:-100,aFs:-60,aFe:-40,bA:-30,aBs:-70,aBe:-50,vulto:2,cw:3},
        {nowide:1,tw:1,vsy:1.04,lean:30,hx:8,head:-10,aFs:100,aFe:80,bA:70,smear:3,sa:-30,impact:2,aBs:-50,aBe:-30,lFh:76,lFk:20,lBh:-36,lBk:-80,vulto:1,cw:3},
        {nowide:1,tw:0.8,vsy:0.88,lean:20,hx:8,aFs:120,aFe:50,bA:20,smear:1,sa:60,aBs:-30,aBe:10,lFh:84,lFk:70,lBh:4,lBk:-96,cw:3},
        Object.assign({},GD)])},

      /* ---------- UNIQUE: TROCA DE LUGAR (selo, "puf", reaparece atrás do alvo e corta) ----------
         o tronco que fica no lugar dela e a viagem até as costas do zumbi são do motor (self.moveTo 'behindTarget') */
      yTroca:{nome:'Troca de lugar',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.2,reach:40,both:1}},dur:i=>[60,80,70,40,90,110][i],pose:A([
        Object.assign({},SEAL,{selo:2,tw:-0.4,vsx:0.9,lean:6,brow:1}),
        Object.assign({},SEAL,{fumo:3,vsx:0.92,vsy:0.86,lean:20,head:6,blink:1,cw:2.4}),
        {fumo:4,nowide:1,tw:-0.9,vsx:0.84,vsy:0.92,lean:34,head:-6,hx:-2,aFs:10,aFe:170,bA:230,aBs:70,aBe:110,lFh:84,lFk:-10,lBh:-8,lBk:-90,brow:1,cw:2.4},
        {tw:1,vsy:1.06,lean:26,hx:10,head:-8,aFs:96,aFe:80,bA:60,smear:3,sa:220,impact:2,aBs:-40,aBe:0,lFh:56,lFk:12,lBh:-38,lBk:-46,cw:2.6},
        {tw:0.8,vsx:0.94,lean:20,hx:10,aFs:120,aFe:50,bA:20,smear:1,sa:120,aBs:-20,aBe:20,lFh:54,lFk:10,lBh:-36},
        Object.assign({},GD,{hx:4})])},

      /* ---------- AIR: CORTE AÉREO + CHUVA DE KUNAI ---------- */
      yAirCorte:{nome:'Corte aéreo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,air:1,reach:44}},dur:i=>[50,30,60,80,100][i],pose:A([
        Object.assign({},AIR,{tw:-0.9,vsx:0.84,lean:-6,aFs:150,aFe:210,bA:230,aBs:60,aBe:110,lFh:90,lFk:10,lBh:30,lBk:-50,brow:1}),
        Object.assign({},AIR,{tw:0.3,lean:6,aFs:120,aFe:110,bA:110,smear:2,sa:220,aBs:20,aBe:70,lFh:96,lFk:10,lBh:26,lBk:-56}),
        Object.assign({},AIR,{tw:1,vsy:1.05,lean:22,head:-6,aFs:70,aFe:50,bA:40,smear:3,sa:200,impact:1,aBs:-30,aBe:10,lFh:84,lFk:0,lBh:16,lBk:-66,cw:2.6}),
        Object.assign({},AIR,{tw:1,vsx:0.92,lean:16,aFs:40,aFe:20,bA:10,smear:1,sa:120,aBs:-20,aBe:20,lFh:88,lFk:4,lBh:20,lBk:-60}),
        Object.assign({},AIR,{lean:6,aFs:60,aFe:110,bA:100,aBs:40,aBe:100,lFh:96,lFk:10,lBh:30,lBk:-50})])},
      yAirKunai:{nome:'Chuva de kunai',n:5,kf:1,dur:i=>[60,40,70,90,100][i],pose:A([
        Object.assign({},AIR,{tw:-0.8,vsx:0.86,lean:-14,head:-8,aFs:170,aFe:200,bA:200,aBs:150,aBe:190,kB:1,lFh:60,lFk:-20,lBh:10,lBk:-60,brow:1}),
        Object.assign({},AIR,{tw:0.2,lean:10,aFs:150,aFe:150,bA:150,aBs:150,aBe:160,kB:1,smear:2,sa:200,lFh:70,lFk:-10,lBh:16,lBk:-60,mouth:1}),
        Object.assign({},AIR,{prop:'nada',tw:1,vsy:1.06,lean:30,head:4,aFs:60,aFe:40,bA:40,aBs:50,aBe:30,lFh:80,lFk:0,lBh:20,lBk:-60,vulto:1,cw:2.6}),
        Object.assign({},AIR,{prop:'nada',tw:0.8,vsx:0.92,lean:24,aFs:50,aFe:30,bA:30,aBs:40,aBe:20,lFh:84,lFk:4,lBh:20,lBk:-60}),
        Object.assign({},AIR,{lean:8,aFs:60,aFe:110,bA:100,aBs:40,aBe:100,lFh:96,lFk:10,lBh:30,lBk:-50})])},

      /* ---------- MERGULHO: QUEDA DA LUA (cambalhota e crava a kunai no chão) ---------- */
      yMergulho:{nome:'Queda da lua',n:6,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.3,heavy:1,knock:1,around:40,reach:40,slam:1}},z:[24,20,10,0,0,0],move:[30,50,40,0,0,0],dur:i=>[60,60,40,140,110,110][i],pose:A([
        Object.assign({},AIR,{rot:60,lean:30,head:10,lFh:120,lFk:10,lBh:110,lBk:0,aFs:120,aFe:160,bA:200,aBs:100,aBe:150,brow:1,cw:2.6,cup:0.6}),
        Object.assign({},AIR,{rot:150,lean:20,head:10,lFh:124,lFk:14,lBh:112,lBk:4,aFs:110,aFe:150,bA:180,aBs:90,aBe:140,cw:2.6,cup:0.4}),
        Object.assign({},AIR,{tw:0.6,vsy:1.08,lean:30,head:-8,aFs:170,aFe:190,bA:200,smear:2,sa:180,aBs:150,aBe:170,lFh:60,lFk:-10,lBh:10,lBk:-40,cw:2.8,cup:-0.6}),
        {nowide:1,tw:1,vsy:0.84,lean:44,hx:8,head:-10,lFh:90,lFk:-14,lBh:6,lBk:-96,aFs:20,aFe:4,bA:0,aBs:40,aBe:60,impact:2,brow:2,cw:1},
        {nowide:1,vsy:0.94,lean:30,hx:6,lFh:88,lFk:-12,lBh:6,lBk:-94,aFs:30,aFe:40,bA:20,aBs:40,aBe:80,cw:1},
        Object.assign({},GD,{vsy:1.03})])},

      /* ---------- LAUNCH: CHUTE DA LUA CRESCENTE (chute em meia-lua que sobe junto) ---------- */
      yLua:{nome:'Chute da lua crescente',n:6,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1,launch:1,hi:1,reach:44}},move:[0,20,20,0,0,0],dur:i=>[80,40,60,110,100,110][i],pose:A([
        {nowide:1,tw:-0.8,vsx:0.86,vsy:0.86,lean:30,head:4,lFh:70,lFk:-20,lBh:-10,lBk:-80,aFs:20,aFe:60,bA:80,aBs:30,aBe:80,brow:1},
        {nowide:1,plant:0,lift:4,tw:0.2,lean:-6,lFh:60,lFk:40,kick:'F',smear:2,sa:10,lBh:-20,lBk:-50,aFs:40,aFe:90,bA:100,aBs:-20,aBe:20,cw:2.4},
        {nowide:1,plant:0,lift:10,tw:1,vsy:1.1,lean:-26,head:-12,lFh:150,lFk:150,kick:'F',smear:3,sa:40,impact:2,lBh:-10,lBk:-30,aFs:-30,aFe:10,bA:40,aBs:-50,aBe:-10,cw:3,cup:0.8},
        {nowide:1,plant:0,lift:14,tw:0.8,vsx:0.9,lean:-20,head:-10,lFh:120,lFk:100,kick:'F',smear:1,sa:130,lBh:0,lBk:-30,aFs:-10,aFe:40,bA:60,aBs:-30,aBe:20,cw:2.6,cup:1},
        {nowide:1,vsy:0.86,lean:24,lFh:70,lFk:-10,lBh:-20,lBk:-70,aFs:30,aFe:90,bA:100,aBs:40,aBe:100,cw:1.4},
        Object.assign({},GD)])},

      /* ---------- PULO DUPLO: mortal pra frente no ar, o cachecol desenha o círculo ---------- */
      yPuloDuplo:{nome:'Pulo duplo',n:4,kf:1,kind:'jump',dur:i=>[50,50,60,80][i],pose:A([
        Object.assign({},AIR,{vsy:0.9,rot:70,lean:20,head:10,lFh:124,lFk:10,lBh:112,lBk:0,aFs:110,aFe:150,bA:180,aBs:100,aBe:140,brow:1,cw:2.6,cup:1}),
        Object.assign({},AIR,{rot:180,lean:20,head:10,lFh:130,lFk:12,lBh:120,lBk:2,aFs:110,aFe:150,bA:180,aBs:100,aBe:140,cw:2.8,cup:0.6}),
        Object.assign({},AIR,{rot:290,lean:16,head:8,lFh:120,lFk:14,lBh:100,lBk:0,aFs:120,aFe:160,bA:190,aBs:110,aBe:150,cw:2.8,cup:0}),
        Object.assign({},AIR,{vsy:1.05,lean:6,lFh:70,lFk:-10,lBh:20,lBk:-60,aFs:60,aFe:120,bA:110,aBs:50,aBe:110,cw:2.2,cup:0.6})])},

      /* ---------- AGARRÃO: PEGA PELA GOLA + CABO DA KUNAI ---------- */
      yAgarra:{nome:'Pega pela gola',n:6,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.4,held:1}},hold:[[24,0],[22,0],[20,0],[20,0],[19,1],[20,0]],move:[50,20,0,0,0,0],dur:i=>[60,80,80,60,100,100][i],pose:A([
        {lean:20,hx:6,aFs:84,aFe:90,bA:92,aBs:70,aBe:96,lFh:50,lFk:6,lBh:-34,lBk:-40,brow:1,cw:2},
        {tw:0.3,vsy:0.95,lean:18,hx:8,aFs:60,aFe:120,bA:200,aBs:84,aBe:92,lFh:50,lFk:8,lBh:-36,brow:2},
        {tw:-0.6,vsx:0.88,lean:10,hx:6,aFs:150,aFe:220,bA:250,aBs:84,aBe:92,lFh:48,lFk:6,lBh:-34,brow:1},
        {tw:-0.4,lean:12,hx:6,aFs:140,aFe:210,bA:240,aBs:84,aBe:92,lFh:48,lFk:6,lBh:-34,brow:1},
        {tw:0.7,vsy:1.04,lean:24,hx:8,head:-6,aFs:80,aFe:60,bA:30,smear:2,sa:200,impact:1,aBs:84,aBe:92,lFh:52,lFk:8,lBh:-36,brow:2},
        {tw:0.4,lean:18,hx:8,aFs:60,aFe:120,bA:200,aBs:84,aBe:92,lFh:50,lFk:8,lBh:-36,brow:1}])},
      // QUEDA DA SOMBRA (→J): salta por cima dele e o arremessa pra frente de cabeça
      yArremesso:{nome:'Queda da sombra',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.8,reach:30}},hold:[[24,0],[18,12],[6,30],[20,20],[36,0],[40,0]],release:3,toss:{vx:190,vz:80},move:[0,20,40,30,0,0],dur:i=>[70,80,60,100,100,140][i],pose:A([
        {vsy:0.88,lean:24,hx:4,aFs:120,aFe:140,bA:200,aBs:110,aBe:130,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:1},
        Object.assign({},AIR,{lift:12,rot:40,lean:10,aFs:160,aFe:170,bA:200,aBs:150,aBe:166,lFh:110,lFk:20,lBh:90,lBk:0,cw:2.6,cup:1}),
        Object.assign({},AIR,{lift:18,rot:150,vw:1,vsx:0.86,lean:0,aFs:170,aFe:180,bA:200,aBs:160,aBe:176,lFh:120,lFk:20,lBh:100,lBk:0,smear:2,sa:150,cw:2.8,cup:0.4}),
        {tw:1,vsy:1.06,lean:30,hx:14,head:-10,aFs:100,aFe:90,bA:90,aBs:96,aBe:88,impact:2,lFh:66,lFk:14,lBh:-46,lBk:-52,cw:2.6},
        {tw:0.8,vsx:0.92,lean:22,hx:14,aFs:96,aFe:84,bA:84,aBs:90,aBe:80,lFh:60,lFk:12,lBh:-44,lBk:-50},
        Object.assign({},GD,{hx:6})])},
      // JOGA PRA TRÁS (←J): passa o zumbi por cima do ombro e joga pra trás
      yJogaTras:{nome:'Joga pra trás',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.8,reach:30,both:1}},hold:[[24,0],[16,8],[4,28],[-10,30],[-26,14],[-30,0]],release:4,toss:{vx:-180,vz:110},dur:i=>[80,90,70,70,110,130][i],pose:A([
        {lean:18,hx:6,aFs:84,aFe:94,bA:200,aBs:80,aBe:92,lFh:48,lBh:-34,brow:1},
        {vsy:0.9,lean:26,hx:4,aFs:140,aFe:160,bA:200,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2},
        {tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,bA:200,aBs:160,aBe:176,lFh:40,lBh:-30,brow:2},
        {vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,bA:210,aBs:170,aBe:190,lFh:36,lBh:-28,smear:2,sa:150,cw:2.4},
        {vw:1,vsy:1.06,lean:-24,head:-8,aFs:204,aFe:224,bA:230,aBs:196,aBe:216,smear:3,sa:170,impact:1,lFh:30,lBh:-34,lBk:-50,cw:2.8},
        Object.assign({},GD,{tw:-0.6,vsx:0.88,lean:8})])},

      /* ---------- ESQUIVA: VULTO (encolhe, vira um borrão e para de guarda) ---------- */
      yEsquiva:{nome:'Vulto',n:4,kf:1,kind:'dodge',dur:i=>[40,90,90,90][i],pose:A([
        {nowide:1,tw:-0.6,vsx:0.86,vsy:0.86,lean:30,aFs:20,aFe:80,bA:100,aBs:30,aBe:90,lFh:70,lFk:-14,lBh:-20,lBk:-80,brow:1,cw:2.4},
        {nowide:1,plant:0,lift:2,vsx:0.62,vsy:0.92,lean:46,head:-12,aFs:-50,aFe:-30,bA:-20,aBs:-60,aBe:-40,lFh:80,lFk:10,lBh:-40,lBk:-100,vulto:2,blink:1,cw:3},
        {nowide:1,vsx:0.86,vsy:0.94,lean:30,aFs:30,aFe:100,bA:110,aBs:40,aBe:110,lFh:80,lFk:60,lBh:-6,lBk:-96,vulto:1,cw:2.6},
        Object.assign({},GD,{cw:1.6})])},

      /* ---------- SPECIAL U: MÃO DE TROVÃO (selo, a mão estala em raios, atravessa o alvo e atordoa) ---------- */
      yTrovao:{nome:'Mão de Trovão',n:8,kf:1,hits:{5:1},hitsx:{5:{m:0.8,stun:1.2,around:34}},dur:i=>[70,70,60,80,80,90,110,140][i],pose:A([
        Object.assign({},SEAL,{selo:2,tw:-0.4,vsx:0.9,lean:6,brow:1}),
        {prop:'nada',raio:1,nowide:1,tw:-0.8,vsx:0.86,lean:24,hx:-2,head:-4,aFs:10,aFe:40,bA:40,aBs:-20,aBe:150,backTarget:[8,-10],lFh:70,lFk:-14,lBh:-10,lBk:-86,brow:2,cw:2},
        {prop:'nada',raio:2,nowide:1,tw:-0.6,vsy:0.9,lean:30,hx:-4,head:-6,aFs:-10,aFe:20,bA:20,aBs:-20,aBe:150,backTarget:[6,-10],lFh:80,lFk:-16,lBh:-6,lBk:-94,brow:2,chakra:1,cw:2.4},
        {prop:'nada',raio:3,rastro:1,nowide:1,plant:0,lift:2,tw:0.6,lean:42,hx:6,head:-14,aFs:90,aFe:90,bA:90,aBs:-60,aBe:-40,lFh:84,lFk:10,lBh:-40,lBk:-100,vulto:2,cw:3},
        {prop:'nada',raio:3,rastro:2,nowide:1,plant:0,lift:2,tw:1,vsy:1.05,lean:44,hx:10,head:-14,aFs:94,aFe:92,bA:92,aBs:-60,aBe:-40,lFh:90,lFk:20,lBh:-40,lBk:-100,vulto:2,cw:3},
        {prop:'nada',raio:2,rastro:2,nowide:1,tw:1,vsx:0.92,vsy:0.88,lean:26,hx:10,head:-6,aFs:110,aFe:90,bA:90,impact:2,aBs:-40,aBe:-10,lFh:90,lFk:76,lBh:6,lBk:-96,cw:3},
        {prop:'nada',raio:1,rastro:1,nowide:1,tw:0.6,lean:20,hx:8,aFs:90,aFe:120,bA:120,aBs:-20,aBe:20,lFh:84,lFk:60,lBh:0,lBk:-90,cw:2},
        Object.assign({},GD,{hx:4})])},

      /* ---------- SPECIAL I: CLONES DE SOMBRA (selo, três "pufs" escuros, aponta o alvo) ----------
         os clones que lutam 4 s são desenhados pelo motor com o próprio quadro dela em tinta escura */
      yClones:{nome:'Clones de Sombra',n:6,kf:1,dur:i=>[120,110,120,110,110,140][i],pose:A([
        Object.assign({},SEAL,{selo:1,tw:-0.4,vsx:0.9,lean:4,brow:1}),
        Object.assign({},SEAL,{selo:2,chakra:2,vsy:1.04,lean:-2,head:-6,brow:2,cw:2}),
        Object.assign({},SEAL,{selo:2,chakra:1,sombras:1,vsy:0.94,lean:8,brow:2,cw:2.4}),
        {sombras:2,tw:0.4,lean:14,hx:4,head:-4,aFs:90,aFe:96,bA:100,aBs:-30,aBe:20,lFh:48,lFk:8,lBh:-34,brow:1,cw:2},
        {tw:0.6,vsy:1.03,lean:18,hx:4,aFs:70,aFe:130,bA:200,aBs:60,aBe:110,kB:1,lFh:50,lFk:8,lBh:-36,brow:1},
        Object.assign({},GD)])},

      /* ---------- SPECIAL O: ESFERA ESPIRAL GIGANTE (junta a esfera girando na mão e estoura numa área grande) ---------- */
      yEsfera:{nome:'Esfera Espiral Gigante',n:10,kf:1,hits:{7:1},hitsx:{7:{m:3,heavy:1,knock:1,around:100}},move:[0,0,0,0,0,40,80,20,0,0],dur:i=>[110,110,110,120,120,70,60,180,140,160][i],pose:A([
        Object.assign({},SEAL,{selo:1,tw:-0.4,vsx:0.9,lean:4,brow:1}),
        {prop:'nada',esfera:1,efc:'up',lean:-4,head:-4,aFs:60,aFe:150,bA:150,aBs:66,aBe:150,backTarget:[12,-20],lFh:32,lBh:-30,brow:1,cw:1.6},
        {prop:'nada',esfera:2,efc:'up',vsy:1.02,lean:-6,head:-6,aFs:64,aFe:156,bA:156,aBs:70,aBe:156,backTarget:[13,-22],chakra:1,lFh:30,lBh:-30,brow:2,cw:2},
        {prop:'nada',esfera:3,efc:'up',vsy:1.04,lean:-8,head:-8,aFs:70,aFe:160,bA:160,aBs:76,aBe:160,backTarget:[14,-24],chakra:2,lFh:30,lBh:-32,brow:2,cw:2.4},
        {prop:'nada',esfera:4,efc:'up',tw:-0.8,vsx:0.86,vsy:1.06,lean:-14,hx:-4,head:-10,aFs:110,aFe:190,bA:190,aBs:-20,aBe:40,chakra:2,lFh:26,lFk:4,lBh:-34,lBk:-44,brow:2,cw:2.6},
        {prop:'nada',esfera:4,nowide:1,plant:0,lift:3,tw:0.4,lean:30,hx:4,head:-12,aFs:84,aFe:90,bA:90,aBs:-60,aBe:-40,lFh:84,lFk:10,lBh:-40,lBk:-100,vulto:1,cw:3},
        {prop:'nada',esfera:4,nowide:1,tw:1,vsy:1.06,lean:40,hx:10,head:-14,aFs:92,aFe:92,bA:92,aBs:-60,aBe:-40,lFh:84,lFk:20,lBh:-36,lBk:-90,vulto:2,cw:3},
        {prop:'nada',estouro:2,gx:46,nowide:1,tw:1,vsx:0.92,vsy:0.86,lean:36,hx:10,head:-10,aFs:96,aFe:90,bA:90,impact:2,aBs:-50,aBe:-20,lFh:86,lFk:60,lBh:0,lBk:-96,cw:3},
        {prop:'nada',estouro:1,gx:52,nowide:1,tw:0.8,lean:22,hx:8,aFs:100,aFe:120,bA:120,aBs:-20,aBe:20,lFh:84,lFk:56,lBh:0,lBk:-90,cw:2.4},
        Object.assign({},GD)])},
    };
  }
  return {anims};
})();
