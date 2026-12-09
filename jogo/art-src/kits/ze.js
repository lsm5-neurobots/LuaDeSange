/* ZE_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Zé Gatilho (rig PISTOLEIRO, hub/pistoleiro.js). RECRUTAS-NOVOS.md e src/data/elenco/ze.ts.
   Silhueta: pistoleiro de duas armas, base larga e baixa, braços que estalam pra frente; cada tiro tem coice (o cano
   sobe e o corpo recua), cada pausa termina com fumacinha no cano ou um giro do revólver no dedo.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro (smear), impacto esticado (vsy>1),
   follow-through passando do ponto, squash (vsy<1) no apoio; o rolamento usa rot.
   Campos de pose do rig: gr/grB/noF/noB/bB/fan/boom/boomB/trac/tracB/glow/fumo/fumoB/caps/ping/sol/brilho/aba/poeira/leque (ver hub/pistoleiro.js).
   Campos de anim (motor): hits/hitsx (quadros = ze.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   As balas dos especiais (leque, ricochete, Sol a Pino) NÃO estão assadas: o motor (expedition/kits/ze.ts) desenha. */
const ZE_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};                 // ajoelhado (joelho de trás no chão)
    const GD={aFs:58,aFe:90,bA:90,aBs:66,aBe:84,lean:8};              // volta pra guarda (dois canos pra frente)
    const AGR={aBs:84,aBe:94,noB:1,lean:16,hx:8,lFh:50,lFk:8,lBh:-36,lBk:-40}; // segura o colarinho com a mão de trás
    const CURL={lean:64,head:24,lFh:124,lFk:20,lBh:112,lBk:6,aFs:96,aFe:150,bA:150,aBs:80,aBe:140,plant:0,nowide:1,brow:1};
    const SHOT=(o)=>Object.assign({tw:0.4,lean:4,hx:2,aFs:40,aFe:90,bA:90,aBs:52,aBe:150,fan:2,backTarget:[17,-26],boom:2,trac:60,lFh:56,lFk:8,lBh:-40,lBk:-44,mouth:2,brow:2},o);
    const AIM=(o)=>Object.assign({tw:0.6,lean:8,hx:4,aFs:84,aFe:88,bA:88,aBs:80,aBe:86,bB:86,lFh:54,lFk:10,lBh:-36,lBk:-42,brow:2,mouth:0},o);
    return {
      /* ---------- BASIC: coronhada e tiros alternando as mãos ---------- */
      // CORONHADA: ergue o revólver de quina e desce o cabo/cano no zumbi
      zCoronha:{nome:'Coronhada',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.8,reach:36}},move:[0,20,30,10,0],dur:i=>[80,40,40,80,90][i],pose:A([
        {tw:-0.7,vsx:0.88,lean:-6,hx:-2,aFs:150,aFe:200,bA:250,aBs:40,aBe:96,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.3,lean:10,hx:4,aFs:110,aFe:110,bA:150,smear:2,sa:230,aBs:36,aBe:90,lFh:44,lFk:6,lBh:-32,mouth:2},
        {tw:1,vsy:1.04,lean:22,hx:9,head:-6,aFs:70,aFe:40,bA:60,smear:3,sa:210,impact:2,aBs:20,aBe:70,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:18,hx:9,aFs:50,aFe:20,bA:36,smear:1,sa:140,aBs:24,aBe:76,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:1},
        Object.assign({},GD,{hx:4})])},
      // TIRO DE DIREITA: estala o braço da frente, bang, o cano sobe no coice
      zTiroF:{nome:'Tiro de direita',n:4,kf:1,hits:{1:1},hitsx:{1:{m:0.6,reach:120}},dur:i=>[60,60,90,110][i],pose:A([
        {tw:-0.3,lean:4,aFs:80,aFe:88,bA:88,aBs:30,aBe:80,lFh:40,lBh:-30,brow:1,mouth:1},
        {tw:0.6,vsx:1.04,lean:2,hx:2,aFs:86,aFe:90,bA:90,boom:2,trac:60,aBs:30,aBe:80,lFh:44,lBh:-32,mouth:2,brow:2},
        {lean:-4,hx:-1,aFs:98,aFe:118,bA:124,fumo:1,aBs:34,aBe:84,lFh:40,lBh:-30,mouth:1},
        Object.assign({},GD,{fumo:2})])},
      // TIRO DE ESQUERDA: recolhe a da frente e atira com a de trás, de quina
      zTiroB:{nome:'Tiro de esquerda',n:4,kf:1,hits:{1:1},hitsx:{1:{m:0.6,reach:120}},dur:i=>[60,60,90,110][i],pose:A([
        {tw:0.2,lean:2,aFs:30,aFe:120,bA:130,aBs:76,aBe:86,bB:86,lFh:40,lBh:-30,brow:1,mouth:1},
        {tw:-0.3,vsx:1.04,lean:6,hx:3,aFs:24,aFe:126,bA:140,aBs:86,aBe:90,bB:90,boomB:2,tracB:60,lFh:46,lBh:-34,mouth:2,brow:2},
        {lean:0,aFs:28,aFe:124,bA:136,aBs:96,aBe:116,bB:122,fumoB:1,lFh:42,lBh:-30,mouth:1},
        Object.assign({},GD,{fumoB:2})])},
      // PAR DE BALAS (finalizador): cruza os revólveres no peito e abre atirando com os dois, duas vezes
      zDuplo:{nome:'Par de balas',n:6,kf:1,hits:{2:1,3:2},hitsx:{2:{m:0.7,reach:130},3:{m:0.9,reach:130}},move:[0,10,0,0,-30,0],dur:i=>[90,40,60,60,110,120][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:-4,aFs:40,aFe:150,bA:200,aBs:40,aBe:150,bB:200,lFh:30,lBh:-26,brow:1,mouth:1},
        AIM({tw:0.4,aFs:80,aFe:84,bA:84,aBs:78,aBe:82,bB:82,smear:2,sa:170,lFh:50,lFk:8,lBh:-36}),
        AIM({tw:1,vsx:1.05,lean:10,hx:6,aFs:88,aFe:90,bA:90,aBs:84,aBe:88,bB:88,boom:2,boomB:2,trac:70,tracB:70,mouth:2}),
        AIM({tw:1,vsy:1.04,lean:12,hx:6,aFs:88,aFe:86,bA:86,aBs:84,aBe:92,bB:92,boom:2,boomB:2,trac:80,tracB:80,mouth:2}),
        {lean:-2,hx:2,aFs:100,aFe:124,bA:130,aBs:96,aBe:120,bB:126,fumo:1,fumoB:1,lFh:44,lBh:-32,mouth:3},
        Object.assign({},GD,{fumo:2,fumoB:2,mouth:3})])},

      /* ---------- CHARGE: TIRO CARREGADO (as duas mãos num revólver, a boca do cano junta brilho; solta com coice) ---------- */
      zCargaHold:{nome:'Tiro carregado: mirando',n:3,kf:1,loop:1,dur:()=>90,pose:A([
        {noB:1,glow:1,tw:-0.4,vsx:0.92,lean:-4,hx:-2,aFs:84,aFe:90,bA:90,aBs:72,aBe:82,lFh:48,lFk:8,lBh:-40,lBk:-46,brow:2},
        {noB:1,glow:2,tw:-0.4,vsx:0.92,lean:-5,hx:-2,aFs:85,aFe:91,bA:91,aBs:73,aBe:83,lFh:48,lFk:8,lBh:-40,lBk:-46,brow:2,mouth:1},
        {noB:1,glow:3,tw:-0.4,vsx:0.92,lean:-4,hx:-2,aFs:83,aFe:89,bA:89,aBs:71,aBe:81,lFh:48,lFk:8,lBh:-40,lBk:-46,brow:2}])},
      zCargaRel:{nome:'Tiro carregado: solta',n:6,kf:1,hits:{2:1},hitsx:{2:{m:1.5,reach:160}},move:[0,0,-90,-40,0,0],dur:i=>[60,40,70,100,100,110][i],pose:A([
        {noB:1,glow:3,tw:-0.7,vsx:0.86,vsy:0.96,lean:-6,hx:-2,aFs:84,aFe:90,bA:90,aBs:72,aBe:82,lFh:48,lFk:8,lBh:-40,lBk:-46,brow:2,mouth:1},
        {noB:1,glow:3,vsy:0.94,lean:-2,aFs:86,aFe:90,bA:90,aBs:74,aBe:84,lFh:52,lFk:10,lBh:-42,lBk:-48,brow:2,mouth:1},
        {noB:1,boom:3,trac:90,tw:0.6,vsx:1.06,lean:-14,hx:-6,head:-10,aFs:90,aFe:92,bA:92,aBs:78,aBe:86,lFh:34,lFk:2,lBh:-28,lBk:-38,mouth:2,brow:2},
        {noB:1,fumo:1,tw:1,vsx:0.92,lean:-18,hx:-8,head:-8,aFs:128,aFe:160,bA:166,aBs:110,aBe:150,lFh:32,lBh:-28,lBk:-38,mouth:3,brow:3},
        {fumo:2,lean:-6,hx:-4,aFs:90,aFe:120,bA:130,aBs:30,aBe:80,mouth:3},
        Object.assign({},GD,{fumo:3})])},

      /* ---------- SPRINT: ESPORADA (corre e solta a bota com espora no peito do zumbi) ---------- */
      zEspora:{nome:'Esporada',n:5,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:1,reach:40}},move:[160,220,140,40,0],dur:i=>[60,50,70,90,100][i],pose:A([
        {nowide:1,plant:0,lift:2,lean:20,head:-6,lFh:60,lFk:-10,lBh:-40,lBk:-90,aFs:30,aFe:90,bA:90,aBs:60,aBe:110,mouth:1,brow:1},
        {nowide:1,tw:-0.5,vsx:0.9,lean:-4,hx:-2,lFh:96,lFk:40,lBh:-20,lBk:-30,kick:'F',smear:2,sa:10,aFs:60,aFe:120,bA:130,aBs:50,aBe:120,mouth:2},
        {nowide:1,tw:1,vsy:1.05,lean:-20,hx:6,head:-4,lFh:94,lFk:94,kick:'F',smear:3,sa:30,impact:2,poeira:1,aFs:-10,aFe:30,bA:60,aBs:150,aBe:180,mouth:2,brow:1},
        {nowide:1,tw:1,vsx:0.92,lean:-14,hx:6,lFh:100,lFk:70,kick:'F',smear:1,sa:90,lBh:-20,lBk:-28,aFs:10,aFe:60,bA:80,aBs:120,aBe:160,mouth:1},
        Object.assign({},GD,{lFh:40,lFk:4,lBh:-30,lBk:-40})])},

      /* ---------- UNIQUE: ROLAMENTO ATIRANDO (rola pra frente, sai ajoelhado e atira com as duas) ---------- */
      zRola:{nome:'Rolamento atirando',n:7,kf:1,hits:{4:1,5:2},hitsx:{4:{m:0.8,reach:120},5:{m:0.8,reach:120}},move:[40,150,170,120,0,0,0],dur:i=>[70,60,60,60,110,110,130][i],pose:A([
        {nowide:1,vsy:0.9,lean:32,head:6,hx:-2,lFh:80,lFk:-10,lBh:-10,lBk:-90,aFs:60,aFe:100,bA:100,aBs:50,aBe:100,brow:1},
        Object.assign({},CURL,{rot:90,hx:0,poeira:1}), Object.assign({},CURL,{rot:190,hx:4}), Object.assign({},CURL,{rot:290,hx:8}),
        Object.assign({},KN,{lean:4,hx:6,aFs:86,aFe:90,bA:90,boom:2,trac:70,aBs:40,aBe:100,poeira:2,mouth:2,brow:2}),
        Object.assign({},KN,{tw:-0.3,lean:6,hx:6,aFs:66,aFe:98,bA:100,aBs:84,aBe:90,bB:90,boomB:2,tracB:70,fumo:1,mouth:2,brow:2}),
        Object.assign({},GD,{fumo:2,fumoB:1})])},

      /* ---------- AIR: TIRO DO ALTO (no pulo, os dois canos apontam pra baixo na diagonal) ---------- */
      zAirTiro:{nome:'Tiro do alto',n:4,kf:1,hits:{1:1,2:2},hitsx:{1:{m:0.6,reach:90},2:{m:0.6,reach:90}},dur:i=>[60,70,70,110][i],pose:A([
        {nowide:1,plant:0,tw:-0.4,vsx:0.9,lean:-6,aFs:60,aFe:50,bA:50,aBs:56,aBe:48,bB:48,lFh:90,lFk:20,lBh:30,lBk:-50,brow:1,mouth:1},
        {nowide:1,plant:0,tw:0.5,lean:4,aFs:62,aFe:52,bA:52,boom:2,trac:50,aBs:56,aBe:48,bB:48,lFh:92,lFk:16,lBh:30,lBk:-50,mouth:2,brow:2},
        {nowide:1,plant:0,tw:-0.2,lean:6,aFs:66,aFe:60,bA:60,aBs:58,aBe:50,bB:50,boomB:2,tracB:50,lFh:94,lFk:14,lBh:32,lBk:-50,mouth:2,brow:2},
        {nowide:1,plant:0,lean:2,aFs:80,aFe:100,bA:110,fumo:1,aBs:60,aBe:90,bB:96,lFh:96,lFk:10,lBh:30,lBk:-50,mouth:3}])},

      /* ---------- MERGULHO: POUSO DE ESPORA (desce com as duas botas e crava a espora no chão) ---------- */
      zPouso:{nome:'Pouso de espora',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.3,heavy:1,knock:1,around:36,slam:1}},z:[24,20,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        {nowide:1,plant:0,vsy:1.06,lean:-10,head:-8,aFs:160,aFe:170,bA:170,aBs:150,aBe:170,bB:170,lFh:40,lFk:0,lBh:-10,lBk:-30,brow:1,mouth:1},
        {nowide:1,plant:0,tw:-0.5,vsx:0.9,lean:20,aFs:120,aFe:80,bA:60,aBs:110,aBe:70,bB:60,smear:2,sa:180,lFh:100,lFk:30,lBh:50,lBk:-20,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.06,lean:10,head:-4,aFs:100,aFe:60,bA:50,aBs:90,aBe:50,bB:40,lFh:20,lFk:10,lBh:30,lBk:-30,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:30,hx:6,head:-8,aFs:40,aFe:20,bA:10,aBs:30,aBe:10,bB:10,impact:2,poeira:2,mouth:2,brow:2}),
        Object.assign({},GD,{vsy:1.04,mouth:3,brow:3})])},

      /* ---------- LAUNCH: CORONHADA PRA CIMA (agacha e sobe o revólver no queixo do zumbi) ---------- */
      zSobe:{nome:'Coronhada pra cima',n:5,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1,launch:1,hi:1,reach:40}},move:[0,20,10,0,0],dur:i=>[80,50,60,120,110][i],pose:A([
        {tw:-0.8,vsx:0.86,vsy:0.88,lean:24,head:4,aFs:20,aFe:-20,bA:-30,aBs:20,aBe:60,lFh:66,lFk:-24,lBh:-6,lBk:-80,brow:1},
        {tw:0.5,lean:4,hx:4,aFs:110,aFe:150,bA:170,smear:2,sa:20,aBs:10,aBe:60,lFh:50,lFk:0,lBh:-24,lBk:-40,mouth:2},
        {nowide:1,plant:0,lift:4,tw:1,vsy:1.1,lean:-12,head:-14,hx:6,aFs:168,aFe:176,bA:180,smear:3,sa:60,impact:2,aBs:-20,aBe:30,lFh:20,lFk:4,lBh:-20,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,lift:2,tw:0.8,vsx:0.92,lean:-12,hx:6,aFs:176,aFe:186,bA:190,smear:1,sa:120,aBs:-10,aBe:40,lFh:30,lFk:6,lBh:-14,lBk:-36,mouth:3,brow:3},
        Object.assign({},GD,{mouth:3})])},

      /* ---------- AGARRÃO: PEGA PELO COLARINHO (a de trás agarra, a da frente desce a coronhada) ---------- */
      zAgarra:{nome:'Pega pelo colarinho',n:5,kf:1,kind:'grab',grab:1,hits:{3:1},hitsx:{3:{m:0.4,held:1}},hold:[[24,0],[20,0],[20,0],[19,1],[20,0]],move:[50,20,0,0,0],dur:i=>[70,90,100,90,120][i],pose:A([
        Object.assign({},AGR,{aBs:86,aBe:88,lean:18,hx:6,aFs:40,aFe:100,bA:100,mouth:1,brow:1}),
        Object.assign({},AGR,{vsy:0.95,aFs:60,aFe:120,bA:150,brow:2}),
        Object.assign({},AGR,{tw:-0.4,vsx:0.92,aFs:140,aFe:190,bA:240,brow:2,mouth:1}),
        Object.assign({},AGR,{tw:0.6,vsy:0.95,aFs:90,aFe:60,bA:80,smear:2,sa:220,impact:1,mouth:2,brow:2}),
        Object.assign({},AGR,{aFs:60,aFe:110,bA:130,mouth:0,brow:1})])},
      // CHUTE E TIRO (→J): chuta o zumbi longe, saca a de trás e atira nele ainda no ar
      zChutaTiro:{nome:'Chute e tiro',n:6,kf:1,kind:'throw',hits:{2:1},hitsx:{2:{m:0.6,reach:30}},hold:[[24,0],[22,0],[30,0],[40,0],[40,0],[40,0]],release:2,toss:{vx:200,vz:70},move:[0,0,10,0,0,0],dur:i=>[80,70,60,80,90,140][i],pose:A([
        Object.assign({},AGR,{aFs:60,aFe:110,bA:130,brow:1}),
        Object.assign({},AGR,{nowide:1,tw:-0.5,vsx:0.9,lean:-4,hx:2,lFh:96,lFk:40,lBh:-20,lBk:-30,kick:'F',smear:2,sa:10,aFs:60,aFe:120,bA:130,mouth:1}),
        {nowide:1,noB:1,tw:1,vsy:1.05,lean:-20,hx:6,head:-4,lFh:94,lFk:94,lBh:-20,lBk:-28,kick:'F',smear:3,sa:30,impact:2,aFs:-10,aFe:30,bA:60,aBs:150,aBe:180,mouth:2,brow:1},
        AIM({lean:4,mouth:1}),
        AIM({tw:1,vsx:1.05,boom:2,boomB:2,trac:90,tracB:90,mouth:2}),
        Object.assign({},GD,{fumo:2,fumoB:2,mouth:3})])},
      // POR CIMA DO OMBRO (←J): guarda os revólveres, põe o zumbi no ombro, gira de costas e joga por cima da cabeça
      zJogaTras:{nome:'Por cima do ombro',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.6,reach:30,both:1}},hold:[[24,0],[16,10],[4,30],[-10,34],[-30,26],[-40,20]],release:4,toss:{vx:-200,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        Object.assign({},AGR,{noF:1,aFs:84,aFe:94,bA:96,lean:18,hx:6,mouth:1,brow:1}),
        {noF:1,noB:1,vsy:0.9,lean:26,hx:4,aFs:140,aFe:160,bA:170,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2},
        {noF:1,noB:1,tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,bA:190,aBs:160,aBe:176,lFh:40,lBh:-30,brow:2,mouth:2},
        {noF:1,noB:1,vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,bA:210,aBs:170,aBe:190,lFh:36,lBh:-28,smear:2,sa:150,mouth:2},
        {noF:1,noB:1,vw:1,vsy:1.06,lean:-24,head:-8,aFs:204,aFe:224,bA:230,aBs:196,aBe:216,smear:3,sa:170,impact:1,lFh:30,lBh:-34,lBk:-50,mouth:2,brow:1},
        Object.assign({},GD,{tw:-0.4,vsx:0.9,gr:-200,grB:-160,mouth:3})])},

      /* ---------- ESQUIVA: PULO PRA TRÁS (salta de costas com os canos pra cima e cai agachado) ---------- */
      zRecua:{nome:'Pulo pra trás',n:4,kf:1,kind:'dodge',dur:i=>[50,120,90,90][i],pose:A([
        {tw:-0.5,vsx:0.88,vsy:0.88,lean:14,aFs:60,aFe:100,bA:100,aBs:50,aBe:100,lFh:44,lFk:-10,lBh:-16,lBk:-60,brow:1,mouth:1},
        {nowide:1,plant:0,lift:8,lean:-14,head:-6,lFh:40,lFk:-20,lBh:-10,lBk:-50,aFs:110,aFe:140,bA:140,aBs:100,aBe:140,bB:140,brow:2,mouth:2},
        {vsy:0.9,lean:12,hx:-2,aFs:70,aFe:92,bA:92,aBs:60,aBe:92,lFh:50,lFk:-6,lBh:-20,lBk:-70,poeira:1,mouth:1},
        Object.assign({},GD)])},

      /* ---------- SPECIAL U: TAMBOR RELÂMPAGO (atira da cintura abanando o cão: 6 tiros em leque) ---------- */
      zTambor:{nome:'Tambor Relâmpago',n:9,kf:1,dur:i=>[150,100,100,100,100,100,100,160,160][i],pose:A([
        {tw:-0.5,vsx:0.9,lean:2,aFs:40,aFe:90,bA:90,aBs:60,aBe:130,fan:1,backTarget:[15,-31],lFh:56,lFk:8,lBh:-40,lBk:-44,brow:2,mouth:1},
        SHOT({aFe:84,bA:84}), SHOT({tw:0.2,aFe:92,bA:92,leque:1,caps:1}), SHOT({aFe:86,bA:86}),
        SHOT({tw:0.2,aFe:96,bA:96,caps:2}), SHOT({aFe:88,bA:88,leque:1}), SHOT({tw:0.6,vsx:1.05,aFe:90,bA:90,leque:2,caps:3,trac:80}),
        {lean:-2,aFs:60,aFe:130,bA:150,fumo:2,aBs:40,aBe:92,lFh:48,lBh:-36,mouth:3,brow:1},
        Object.assign({},GD,{gr:-240,mouth:3})])},

      /* ---------- SPECIAL I: BALA RICOCHETE (mira com calma, um tiro só, PING!, gira o revólver) ---------- */
      zRicochete:{nome:'Bala Ricochete',n:7,kf:1,dur:i=>[110,90,70,110,120,120,140][i],pose:A([
        {noB:1,tw:-0.2,lean:-2,head:-4,aFs:88,aFe:90,bA:90,aBs:66,aBe:76,lFh:44,lFk:6,lBh:-36,lBk:-42,brow:2},
        {noB:1,brilho:1,tw:-0.2,lean:-3,head:-5,aFs:88,aFe:90,bA:90,aBs:66,aBe:76,lFh:44,lFk:6,lBh:-36,lBk:-42,brow:2},
        {noB:1,boom:2,trac:90,tw:0.5,vsx:1.04,lean:-6,head:-6,aFs:90,aFe:90,bA:90,aBs:74,aBe:90,lFh:44,lFk:6,lBh:-38,lBk:-44,mouth:2,brow:2},
        {noB:1,ping:1,fumo:1,lean:-6,aFs:110,aFe:140,bA:150,aBs:40,aBe:92,lFh:42,lBh:-34,mouth:1},
        {fumo:2,head:-6,lean:2,aFs:70,aFe:120,bA:130,aBs:40,aBe:92,lFh:40,lBh:-30,mouth:3,brow:1},
        Object.assign({},GD,{gr:-180,mouth:3}),
        Object.assign({},GD,{gr:-350})])},

      /* ---------- SPECIAL O: SOL A PINO (baixa a aba, o sol estoura atrás, o olho brilha, saca e derruba um por um) ---------- */
      zSolPino:{nome:'Sol a Pino',n:10,kf:1,dur:i=>[130,120,90,60,110,110,110,110,110,110][i],pose:A([
        {aba:1,sol:1,noB:1,head:10,lean:2,aFs:10,aFe:20,bA:20,aBs:150,aBe:206,lFh:30,lBh:-24,blink:1},
        {aba:1,sol:2,noB:1,head:8,lean:2,aFs:10,aFe:20,bA:20,aBs:150,aBe:200,lFh:30,lBh:-24,blink:1},
        {sol:2,brilho:1,noF:1,noB:1,head:-2,lean:4,aFs:12,aFe:10,bA:10,aBs:-8,aBe:4,lFh:44,lFk:6,lBh:-36,lBk:-42,brow:2},
        AIM({sol:3,smear:2,sa:0,tw:0.4}),
        AIM({sol:2,aFe:88,bA:84,boom:2,trac:90}),
        AIM({sol:2,tw:-0.2,aBe:80,bB:78,boomB:2,tracB:90}),
        AIM({sol:2,tw:0.8,aFe:96,bA:100,boom:2,trac:90}),
        AIM({sol:2,tw:-0.4,aBe:100,bB:104,boomB:2,tracB:90}),
        AIM({sol:2,aFe:80,bA:74,boom:2,trac:90,fumoB:1}),
        AIM({sol:2,tw:-0.2,aBe:92,bB:92,boomB:2,tracB:90,fumo:1})])},
    };
  }
  return {anims};
})();
