/* TICO_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do TICO-9 (rig ROBO, hub/robo.js). RECRUTAS-NOVOS.md (ficha TICO-9) e src/data/elenco/tico.ts.
   Silhueta: pesado e plantado (o robô não saltita); todo golpe tem um "clank" de pistão: antecipação de quina (tw<0, vsx<1),
   1–2 quadros de rastro (smear), impacto esticado (vsy>1), squash no apoio (vsy<1), recuo do canhão (lean pra trás + hx<0).
   O visor muda de expressão em cada fase (led): foco na carga, brava no golpe, feliz no fim, mira nos alvos.
   Campos de pose do rig: canhao/carga/cargaM/tiro/feixe/semPunho/burst/jato/jatoUp/ombro/misseis/led/giro/poeira (ver hub/robo.js).
   Campos de anim (motor): hits (quadros = tico.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   Projéteis, punho foguete em voo, feixe do Canhão Fotônico e mísseis caindo NÃO estão assados: o motor (expedition/kits/tico.ts)
   desenha no canvas a partir de _tip (boca do cano) e _pod (casulo dos ombros). */
const TICO_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const GD={lean:8,hx:2,aFs:58,aFe:112,aBs:44,aBe:120};             // volta pra guarda (punhos fechados na frente)
    const CAN={canhao:1,inhand:0};                                     // braço da frente vira canhão
    const AIM={aFs:84,aFe:90,aBs:72,aBe:96};                           // canhão apontado reto, mão de trás apoiando por baixo
    const SEM=(n)=>({semPunho:n,inhand:0});
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};                 // ajoelhado (pouso do pisão)
    return {
      /* ---------- BASIC: socos de pistão (o 3º converte o braço e dá um tiro curto) ---------- */
      tJab:{nome:'Soco de pistão',n:4,kf:1,hits:{1:1},move:[0,24,8,0],dur:i=>[80,50,90,100][i],pose:A([
        {tw:-0.7,vsx:0.86,lean:2,hx:-3,aFs:30,aFe:130,aBs:56,aBe:116,lFh:30,lBh:-26,led:'brava'},
        {tw:0.7,vsy:1.04,lean:16,hx:7,head:-6,aFs:86,aFe:90,smear:2,sa:30,impact:1,aBs:30,aBe:110,lFh:52,lFk:8,lBh:-34,lBk:-40,led:'brava'},
        {tw:0.4,vsx:0.94,lean:12,hx:6,aFs:80,aFe:94,aBs:36,aBe:112,lFh:50,lFk:8,lBh:-32,lBk:-40,led:'brava'},
        Object.assign({},GD)])},
      tMartelo:{nome:'Martelo de punho',n:4,kf:1,hits:{1:1},move:[0,20,6,0],dur:i=>[110,50,110,110][i],pose:A([
        {tw:-0.6,vsx:0.86,vsy:1.04,lean:-8,hx:-2,head:-6,aFs:168,aFe:200,aBs:120,aBe:160,lFh:28,lBh:-24,led:'brava'},
        {tw:0.8,vsy:0.92,lean:26,hx:8,head:-10,aFs:100,aFe:52,smear:3,sa:200,impact:2,aBs:-20,aBe:30,lFh:54,lFk:10,lBh:-34,lBk:-44,led:'brava'},
        {tw:0.6,vsy:0.96,lean:22,hx:8,aFs:92,aFe:48,smear:1,sa:120,aBs:-10,aBe:40,lFh:54,lFk:10,lBh:-34,lBk:-44,led:'foco'},
        Object.assign({},GD)])},
      tTiro:{nome:'Tiro curto',n:5,kf:1,hits:{2:1},move:[0,0,-40,-10,0],dur:i=>[90,60,50,110,120][i],pose:A([
        Object.assign({},CAN,{tw:-0.5,vsx:0.9,lean:4,hx:-1,aFs:66,aFe:84,aBs:70,aBe:100,carga:1,led:'foco'}),
        Object.assign({},CAN,AIM,{tw:0.2,lean:8,hx:2,carga:3,lFh:44,lFk:6,lBh:-30,lBk:-40,led:'mira'}),
        Object.assign({},CAN,{tiro:2,tw:0.6,vsx:1.04,lean:-12,hx:-4,head:-6,aFs:94,aFe:100,aBs:60,aBe:100,lFh:30,lBh:-36,lBk:-50,led:'brava'}),
        Object.assign({},CAN,{tiro:1,lean:-6,hx:-4,aFs:90,aFe:96,aBs:62,aBe:100,lFh:30,lBh:-34,lBk:-48,led:'brava'}),
        Object.assign({},CAN,GD,{aFs:70,aFe:92,led:'feliz'})])},

      /* ---------- CHARGE: CANHÃO CARREGADO (segura: energia engrossando na boca; solta com coice) ---------- */
      canhaoHold:{nome:'Canhão: carregando',n:3,kf:1,loop:1,dur:()=>80,pose:A([
        Object.assign({},CAN,AIM,{carga:2,lean:4,hx:-1,lFh:40,lBh:-34,lBk:-44,led:'foco'}),
        Object.assign({},CAN,AIM,{carga:3,vsy:0.98,lean:5,hx:-1,lFh:40,lBh:-34,lBk:-44,led:'foco'}),
        Object.assign({},CAN,AIM,{carga:4,lean:4,hx:-1,aFs:85,lFh:40,lBh:-34,lBk:-44,led:'mira'})])},
      canhaoRel:{nome:'Canhão: dispara',n:5,kf:1,move:[0,-90,-40,0,0],dur:i=>[60,60,90,100,110][i],pose:A([
        Object.assign({},CAN,AIM,{carga:4,tw:-0.6,vsx:0.86,vsy:0.96,lean:2,hx:-2,led:'mira'}),
        Object.assign({},CAN,{tiro:2,tw:0.6,vsx:1.06,lean:-18,hx:-7,head:-10,aFs:98,aFe:106,aBs:66,aBe:104,lFh:26,lFk:2,lBh:-38,lBk:-54,led:'brava'}),
        Object.assign({},CAN,{tiro:1,tw:0.9,vsx:0.94,lean:-12,hx:-7,head:-6,aFs:96,aFe:102,aBs:62,aBe:104,lFh:26,lBh:-38,lBk:-52,led:'brava'}),
        Object.assign({},CAN,{lean:0,hx:-4,aFs:86,aFe:92,aBs:50,aBe:110,led:'ok'}),
        Object.assign({},CAN,GD,{aFs:70,aFe:92,led:'feliz'})])},

      /* ---------- SPRINT: INVESTIDA DE PROPULSOR (ombrada com a mochila cuspindo fogo) ---------- */
      investida:{nome:'Investida de propulsor',n:5,kf:1,kind:'dash',hits:{1:1,2:2},move:[90,260,220,60,0],dur:i=>[70,60,70,100,110][i],pose:A([
        {jato:1,tw:-0.6,vsx:0.88,vsy:0.94,lean:18,hx:-2,aFs:20,aFe:110,aBs:30,aBe:120,lFh:40,lFk:-10,lBh:-30,lBk:-70,led:'foco'},
        {jato:3,nowide:1,plant:0,lift:2,tw:0.2,lean:34,hx:6,head:-6,aFs:40,aFe:130,aBs:20,aBe:110,smear:2,sa:-40,lFh:60,lFk:-10,lBh:-40,lBk:-90,led:'brava'},
        {jato:3,nowide:1,plant:0,lift:2,tw:0.4,vsy:1.04,lean:36,hx:8,head:-8,aFs:46,aFe:132,aBs:16,aBe:104,impact:2,lFh:64,lFk:-6,lBh:-40,lBk:-92,led:'brava'},
        {jato:1,tw:0.2,vsy:0.94,lean:16,hx:6,aFs:40,aFe:110,aBs:30,aBe:110,lFh:52,lFk:8,lBh:-34,lBk:-46,led:'foco'},
        Object.assign({},GD)])},

      /* ---------- UNIQUE: PUNHO FOGUETE (o antebraço voa com chama, acerta e volta pro encaixe) ---------- */
      punhoFoguete:{nome:'Punho Foguete',n:7,kf:1,move:[0,30,0,0,0,-20,0],dur:i=>[90,60,80,170,170,100,110][i],pose:A([
        {tw:-0.9,vsx:0.84,lean:-4,hx:-3,head:2,aFs:-30,aFe:40,aBs:70,aBe:100,lFh:34,lBh:-30,lBk:-42,led:'foco'},
        {tw:0.5,vsy:1.04,lean:14,hx:6,head:-6,aFs:86,aFe:90,smear:2,sa:-20,aBs:30,aBe:110,lFh:52,lFk:8,lBh:-34,lBk:-44,led:'brava'},
        Object.assign({},SEM(1),{burst:1,tw:0.8,vsy:1.06,lean:18,hx:6,head:-8,aFs:88,aFe:90,aBs:20,aBe:100,lFh:54,lFk:8,lBh:-36,lBk:-46,led:'brava'}),
        Object.assign({},SEM(1),{tw:0.6,lean:12,hx:5,aFs:86,aFe:90,aBs:-20,aBe:40,lFh:50,lFk:6,lBh:-34,lBk:-44,led:'mira'}),
        Object.assign({},SEM(1),{tw:0.6,lean:10,hx:5,aFs:84,aFe:90,aBs:-24,aBe:36,lFh:50,lFk:6,lBh:-34,lBk:-44,led:'mira'}),
        {tw:-0.4,vsx:0.9,vsy:0.96,lean:2,hx:3,aFs:70,aFe:96,impact:1,aBs:-10,aBe:50,lFh:44,lFk:4,lBh:-30,lBk:-40,led:'feliz'},
        Object.assign({},GD,{led:'feliz'})])},

      /* ---------- AIR: LASER EM MERGULHO (canhão apontado pra baixo na diagonal) ---------- */
      airLaser:{nome:'Laser em mergulho',n:4,kf:1,dur:i=>[70,60,90,110][i],pose:A([
        Object.assign({},CAN,{nowide:1,plant:0,carga:2,tw:-0.7,vsx:0.86,lean:-4,aFs:70,aFe:76,aBs:60,aBe:90,lFh:90,lFk:10,lBh:30,lBk:-50,led:'mira'}),
        Object.assign({},CAN,{nowide:1,plant:0,tiro:2,tw:0.5,vsy:1.04,lean:10,aFs:48,aFe:44,aBs:40,aBe:70,lFh:84,lFk:4,lBh:26,lBk:-56,led:'brava'}),
        Object.assign({},CAN,{nowide:1,plant:0,tiro:1,tw:0.8,lean:8,aFs:50,aFe:46,aBs:40,aBe:70,lFh:84,lFk:4,lBh:26,lBk:-56,led:'brava'}),
        Object.assign({},CAN,{nowide:1,plant:0,lean:2,aFs:60,aFe:80,aBs:40,aBe:100,lFh:90,lFk:10,lBh:30,lBk:-50,led:'ok'})])},

      /* ---------- MERGULHO: PISÃO DE PISTÃO (propulsor empurra pra baixo e crava os dois pés) ---------- */
      pisao:{nome:'Pisão de pistão',n:5,kf:1,kind:'dive',hits:{3:1},z:[24,20,10,0,0],move:[30,40,30,0,0],dur:i=>[70,60,40,160,140][i],pose:A([
        {nowide:1,plant:0,tw:-0.5,vsx:0.9,lean:-6,head:-6,aFs:150,aFe:170,aBs:140,aBe:160,lFh:96,lFk:10,lBh:60,lBk:-10,led:'foco'},
        {nowide:1,plant:0,jato:2,jatoUp:1,vsy:1.06,lean:4,aFs:160,aFe:176,aBs:150,aBe:170,lFh:50,lFk:10,lBh:20,lBk:0,led:'brava'},
        {nowide:1,plant:0,jato:3,jatoUp:1,vsy:1.1,lean:6,head:-4,aFs:166,aFe:180,aBs:156,aBe:176,lFh:14,lFk:4,lBh:-8,lBk:-4,led:'brava'},
        Object.assign({},KN,{poeira:2,tw:1,vsy:0.84,lean:30,hx:4,head:-8,aFs:60,aFe:20,aBs:50,aBe:10,impact:2,led:'brava'}),
        Object.assign({},GD,{poeira:1,vsy:1.04,led:'feliz'})])},

      /* ---------- LAUNCH: GANCHO HIDRÁULICO (agacha e sobe com o pistão do braço estendendo) ---------- */
      gancho:{nome:'Gancho hidráulico',n:5,kf:1,kind:'launcher',hits:{2:1},move:[0,16,10,0,0],dur:i=>[90,50,60,120,120][i],pose:A([
        {tw:-0.8,vsx:0.86,vsy:0.88,lean:26,head:4,aFs:10,aFe:60,aBs:40,aBe:100,lFh:62,lFk:-20,lBh:-10,lBk:-80,led:'foco'},
        {jato:1,tw:0.3,vsy:1.06,lean:6,hx:4,head:-10,aFs:130,aFe:160,smear:2,sa:30,aBs:20,aBe:80,lFh:44,lFk:4,lBh:-26,lBk:-44,led:'brava'},
        {jato:2,nowide:1,plant:0,lift:6,tw:0.9,vsy:1.1,lean:-8,hx:6,head:-14,aFs:168,aFe:178,smear:3,sa:80,impact:2,aBs:10,aBe:60,lFh:30,lFk:6,lBh:-20,lBk:-36,led:'brava'},
        {nowide:1,plant:0,lift:3,tw:0.7,vsx:0.94,lean:-6,hx:5,aFs:164,aFe:176,aBs:10,aBe:60,lFh:34,lFk:4,lBh:-20,lBk:-36,led:'feliz'},
        Object.assign({},GD)])},

      /* ---------- AGARRÃO: GARRA DE VIGIA (prende com as duas mãos; no agarrado dá cabeçada de visor) ---------- */
      agarra:{nome:'Garra de vigia',n:6,kf:1,kind:'grab',grab:1,hits:{3:1},hold:[[24,0],[22,0],[20,0],[18,0],[20,0],[22,0]],move:[40,10,0,0,0,0],dur:i=>[70,90,90,80,110,120][i],pose:A([
        {lean:16,hx:5,aFs:84,aFe:90,aBs:80,aBe:94,lFh:48,lFk:6,lBh:-32,lBk:-40,led:'mira'},
        {vsy:0.96,lean:18,hx:6,aFs:76,aFe:112,aBs:72,aBe:116,lFh:48,lFk:6,lBh:-34,lBk:-42,led:'brava'},
        {tw:-0.5,vsx:0.9,lean:6,hx:4,head:8,aFs:72,aFe:114,aBs:70,aBe:118,lFh:46,lFk:6,lBh:-34,led:'brava'},
        {tw:0.6,vsy:1.04,lean:26,hx:8,head:-16,aFs:78,aFe:110,aBs:74,aBe:116,impact:1,lFh:52,lFk:8,lBh:-36,lBk:-46,led:'dor'},
        {tw:0.2,lean:16,hx:6,aFs:76,aFe:112,aBs:72,aBe:116,lFh:48,lFk:6,lBh:-34,led:'brava'},
        {lean:16,hx:5,aFs:76,aFe:112,aBs:72,aBe:116,lFh:48,lFk:6,lBh:-34,led:'ok'}])},
      // ARREMESSO A JATO (→J): ergue o zumbi acima da cabeça e arremessa pra frente com o propulsor
      arremesso:{nome:'Arremesso a jato',n:6,kf:1,kind:'throw',hits:{3:1},hold:[[24,0],[16,22],[4,46],[22,40],[40,20],[40,10]],release:3,toss:{vx:210,vz:60},move:[0,0,0,40,10,0],dur:i=>[80,100,90,50,110,140][i],pose:A([
        {vsy:0.92,lean:24,hx:5,aFs:90,aFe:110,aBs:86,aBe:112,lFh:50,lFk:-6,lBh:-30,lBk:-56,led:'foco'},
        {vsy:1.04,lean:6,head:-8,aFs:150,aFe:166,aBs:146,aBe:164,lFh:36,lBh:-28,lBk:-40,led:'foco'},
        {tw:-0.7,vsx:0.86,vsy:1.06,lean:-10,head:-12,aFs:176,aFe:190,aBs:172,aBe:186,lFh:30,lBh:-30,lBk:-44,led:'brava'},
        {jato:3,tw:0.7,vsy:1.04,lean:28,hx:10,head:-6,aFs:110,aFe:96,aBs:104,aBe:94,smear:3,sa:190,impact:1,lFh:60,lFk:10,lBh:-40,lBk:-50,led:'brava'},
        {jato:1,tw:0.6,vsx:0.94,lean:24,hx:10,aFs:96,aFe:80,aBs:90,aBe:78,lFh:58,lFk:10,lBh:-38,lBk:-48,led:'feliz'},
        Object.assign({},GD,{led:'feliz'})])},
      // SUPLEX DE ESTEIRA (←J): gira de costas pra câmera e crava o zumbi atrás
      suplex:{nome:'Suplex de fábrica',n:6,kf:1,kind:'throw',hits:{4:1},hold:[[24,0],[16,14],[2,34],[-12,36],[-30,24],[-40,16]],release:4,toss:{vx:-200,vz:110},dur:i=>[80,100,70,70,110,140][i],pose:A([
        {lean:18,hx:6,aFs:84,aFe:100,aBs:80,aBe:100,lFh:48,lBh:-34,led:'mira'},
        {vsy:0.9,lean:24,hx:4,aFs:140,aFe:160,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,led:'foco'},
        {tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,aBs:160,aBe:176,lFh:40,lBh:-30,led:'brava'},
        {vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,aBs:170,aBe:190,lFh:36,lBh:-28,smear:2,sa:150},
        {vw:1,vsy:0.92,lean:-26,head:-8,aFs:204,aFe:224,aBs:196,aBe:216,smear:3,sa:170,impact:2,lFh:30,lBh:-34,lBk:-50},
        Object.assign({},GD,{tw:-0.5,vsx:0.9,led:'feliz'})])},

      /* ---------- ESQUIVA: PROPULSOR (dash curto com chama) ---------- */
      propulsor:{nome:'Propulsor',n:4,kf:1,kind:'dodge',dur:i=>[50,110,90,90][i],pose:A([
        {jato:2,tw:-0.6,vsx:0.86,vsy:0.88,lean:22,aFs:30,aFe:100,aBs:30,aBe:110,lFh:44,lFk:-10,lBh:-16,lBk:-60,led:'foco'},
        {jato:3,nowide:1,plant:0,lift:3,vsx:0.9,lean:30,hx:4,head:-4,aFs:20,aFe:120,aBs:10,aBe:110,lFh:64,lFk:-6,lBh:-30,lBk:-80,smear:1,sa:-60,led:'susto'},
        {jato:1,vsy:1.04,lean:14,hx:2,aFs:40,aFe:110,aBs:30,aBe:110,lFh:44,lFk:4,lBh:-30,lBk:-44,led:'ok'},
        Object.assign({},GD)])},

      /* ---------- SPECIAL U: PUNHO FOGUETE DUPLO (os dois antebraços voam juntos) ---------- */
      spPunhoDuplo:{nome:'Punho Foguete Duplo',n:8,kf:1,move:[0,30,0,0,0,0,-20,0],dur:i=>[120,70,80,160,160,160,120,140][i],pose:A([
        {tw:-0.9,vsx:0.84,vsy:0.96,lean:-6,hx:-3,aFs:-24,aFe:40,aBs:-34,aBe:30,lFh:34,lBh:-32,lBk:-46,led:'foco'},
        {tw:0.4,vsy:1.04,lean:14,hx:6,head:-6,aFs:86,aFe:90,aBs:82,aBe:88,smear:2,sa:-30,lFh:54,lFk:8,lBh:-36,lBk:-46,led:'brava'},
        Object.assign({},SEM(2),{burst:1,tw:0.8,vsy:1.06,lean:18,hx:6,head:-8,aFs:88,aFe:90,aBs:84,aBe:88,lFh:56,lFk:8,lBh:-38,lBk:-48,led:'brava'}),
        Object.assign({},SEM(2),{tw:0.6,lean:12,hx:5,aFs:86,aFe:90,aBs:82,aBe:88,lFh:52,lFk:6,lBh:-36,lBk:-46,led:'mira'}),
        Object.assign({},SEM(2),{tw:0.6,lean:10,hx:5,aFs:84,aFe:90,aBs:80,aBe:88,lFh:52,lFk:6,lBh:-36,lBk:-46,led:'mira'}),
        Object.assign({},SEM(2),{tw:0.6,lean:10,hx:5,aFs:84,aFe:90,aBs:80,aBe:88,lFh:52,lFk:6,lBh:-36,lBk:-46,led:'foco'}),
        {tw:-0.4,vsx:0.9,vsy:0.96,lean:2,hx:3,aFs:70,aFe:100,aBs:64,aBe:104,impact:1,lFh:44,lFk:4,lBh:-30,lBk:-40,led:'feliz'},
        Object.assign({},GD,{led:'feliz'})])},

      /* ---------- SPECIAL I: CANHÃO FOTÔNICO (junta energia nas mãos ao lado do quadril, empurra pra frente, feixe largo) ---------- */
      spCanhao:{nome:'Canhão Fotônico',n:9,kf:1,move:[0,0,0,0,-20,-30,-20,-20,0],dur:i=>[120,120,120,120,80,340,340,340,240][i],pose:A([
        {cargaM:1,tw:-0.7,vsx:0.86,lean:-6,hx:-3,head:6,aFs:-50,aFe:40,aBs:-40,aBe:46,lFh:40,lFk:6,lBh:-36,lBk:-50,led:'foco'},
        {cargaM:2,tw:-0.8,vsx:0.84,vsy:0.98,lean:-8,hx:-4,head:6,aFs:-54,aFe:36,aBs:-44,aBe:44,lFh:42,lFk:6,lBh:-38,lBk:-52,led:'foco'},
        {cargaM:3,tw:-0.9,vsx:0.84,vsy:0.96,lean:-10,hx:-4,head:8,aFs:-56,aFe:34,aBs:-46,aBe:42,lFh:44,lFk:6,lBh:-40,lBk:-54,led:'mira'},
        {cargaM:4,tw:-1,vsx:0.82,vsy:0.96,lean:-12,hx:-5,head:8,aFs:-58,aFe:32,aBs:-48,aBe:40,lFh:46,lFk:6,lBh:-40,lBk:-56,led:'foco'},
        Object.assign({},CAN,{carga:4,tw:0.6,vsy:1.04,lean:16,hx:6,head:-6,aFs:84,aFe:90,aBs:80,aBe:92,smear:2,sa:-30,lFh:56,lFk:10,lBh:-40,lBk:-50,led:'brava'}),
        Object.assign({},CAN,{feixe:2,tw:1,vsx:1.04,lean:-4,hx:2,head:-4,aFs:86,aFe:90,aBs:80,aBe:92,lFh:56,lFk:10,lBh:-42,lBk:-56,led:'brava'}),
        Object.assign({},CAN,{feixe:3,tw:1,vsy:1.02,lean:-6,hx:1,head:-6,aFs:86,aFe:90,aBs:80,aBe:92,lFh:56,lFk:10,lBh:-42,lBk:-56,led:'brava'}),
        Object.assign({},CAN,{feixe:2,tw:1,lean:-5,hx:1,head:-4,aFs:86,aFe:90,aBs:80,aBe:92,lFh:56,lFk:10,lBh:-42,lBk:-56,led:'foco'}),
        Object.assign({},CAN,{feixe:1,tw:0.4,lean:0,hx:0,aFs:80,aFe:94,aBs:50,aBe:110,lFh:44,lBh:-34,lBk:-44,led:'feliz'})])},

      /* ---------- SPECIAL O: SOBRECARGA: CHUVA DE MÍSSEIS (abre os ombros, mira e despeja) ---------- */
      spMisseis:{nome:'Sobrecarga: Chuva de Mísseis',n:9,kf:1,dur:i=>[120,110,110,110,110,110,110,120,160][i],pose:A([
        {vsy:0.92,lean:14,hx:-2,head:4,aFs:20,aFe:80,aBs:16,aBe:84,lFh:50,lFk:-6,lBh:-36,lBk:-66,led:'foco'},
        {ombro:1,vsy:1.02,lean:-2,head:-6,aFs:10,aFe:50,aBs:4,aBe:46,lFh:40,lBh:-34,lBk:-48,led:'susto'},
        {ombro:2,vsy:1.04,lean:-6,head:-10,aFs:6,aFe:40,aBs:0,aBe:40,lFh:40,lBh:-34,lBk:-48,led:'mira'},
        {ombro:2,misseis:1,vsy:0.94,lean:6,head:-4,aFs:16,aFe:60,aBs:10,aBe:56,lFh:44,lFk:4,lBh:-36,lBk:-52,led:'brava'},
        {ombro:2,misseis:2,vsy:0.96,lean:4,head:-6,aFs:14,aFe:56,aBs:8,aBe:52,lFh:44,lFk:4,lBh:-36,lBk:-52,led:'brava'},
        {ombro:2,misseis:3,vsy:0.94,lean:6,head:-4,aFs:16,aFe:60,aBs:10,aBe:56,lFh:44,lFk:4,lBh:-36,lBk:-52,led:'mira'},
        {ombro:2,misseis:2,lean:4,head:-8,aFs:14,aFe:56,aBs:8,aBe:52,lFh:44,lFk:4,lBh:-36,lBk:-52,led:'mira'},
        {ombro:1,misseis:3,lean:2,head:-4,aFs:30,aFe:90,aBs:20,aBe:96,lFh:40,lBh:-32,lBk:-44,led:'feliz'},
        Object.assign({},GD,{led:'feliz'})])},
    };
  }
  return {anims};
})();
