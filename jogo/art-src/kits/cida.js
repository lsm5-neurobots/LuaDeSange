/* CIDA_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo de Cida Gancho (rig CATA, hub/cata.js). DESIGN-ELENCO.md 2.9 e src/data/elenco/cida.ts.
   Silhueta: ágil, baixa e "agarradora" — o corpo sempre puxa (inclina pra trás no puxão), a mão de trás livre
   segura, laça, ensaca. O gancho de bengala (uma mão, longo) cutuca rápido e fisga. Ritmo: tique-tique-tique-PUXA
   (antecipação curta, ativo curto, recuperação média; o golpe forte é o puxão/arremesso, não a pancada).
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto esticado, follow-through;
   giros e arremessos mostram as COSTAS (vw:1: o saco de ráfia passa pra frente do tronco), squash no apoio.
   Campos extras de pose lidos pelo CATA (hub/cata.js):
     laco:1|2 (laço de arame girando acima da mão de trás) · saco:1 (saco de lixo dobrado na mão da frente) ·
     saco:2 (saco aberto, boca pra frente) · saco:3 (saco aberto erguido nas duas mãos) · sacoB:1|2 (saco de ráfia cheio
     na mão de trás; 2 = boca aberta despejando) · rede:1 (rede enrolada nas mãos) · rede:2 (rede abrindo, girando) ·
     lata:1 (latinha na mão de trás) · inhand:0 (gancho preso no cinto: mãos livres)
   Campos de anim (motor): hits/hitsx (iguais a cida.ts), z, move, squash, kind, grab/hold/release/toss, loop,
     fxAt {quadro:'cida_*'} (FX do fx.js, toca do quadro até o fim), fxDx {quadro: px lógicos pra frente},
     fxAnc {quadro:'tip'|'hand'|'handB'|'hip'|'ground'} (onde ancorar; padrão: chão → pé, outros → _tip). Todas kf:1. */
const CIDA_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const RUN=[{lFh:60,lFk:-10,lBh:-30,lBk:-82},{lFh:-18,lFk:-70,lBh:52,lBk:-6,lift:3},{lFh:64,lFk:-6,lBh:-28,lBk:-86},{lFh:-14,lFk:-66,lBh:48,lBk:-10,lift:2}];
    const CL={inhand:0,aFs:104,aFe:186,aBs:96,aBe:178};                     // abraço (agarra com os dois braços)
    const GR={aFs:84,aFe:104,bA:84,aBs:70,aBe:96,lean:12,hx:2,lFh:46,lFk:4,lBh:-30,lBk:-44}; // segurando o zumbi pela gola com o gancho
    const RDY={lean:10,hx:2,aFs:80,aFe:92,bA:110,aBs:84,aBe:96,mouth:1,brow:1}; // pronta pra agarrar
    return {
      /* ---------- BASIC: tique-tique-tique-PUXA ---------- */
      // 1 CUTUCADA BAIXA: estoca curta na canela, o corpo quase não sai do lugar
      cJab1:{nome:'Cutucada',n:4,kf:1,hits:{2:1},hitsx:{2:{m:0.6,reach:56}},move:[0,40,20,0],dur:i=>[60,30,70,90][i],pose:A([
        {tw:-0.7,vsx:0.88,lean:6,hx:-4,aFs:30,aFe:56,bA:70,aBs:60,aBe:110,lFh:40,lFk:0,brow:1},
        {tw:0.4,lean:20,hx:6,aFs:80,aFe:84,bA:80,smear:1,sa:60,aBs:50,aBe:100,lFh:66,lFk:10,lBh:-46,lBk:-56,mouth:1,brow:1},
        {tw:1,vsy:1.03,lean:28,hx:13,head:-6,aFs:88,aFe:86,bA:78,impact:1,aBs:20,aBe:70,lFh:76,lFk:14,lBh:-52,lBk:-58,mouth:2,brow:1},
        {lean:16,hx:6,aFs:60,aFe:80,bA:104,aBs:60,aBe:110,lFh:56,lFk:6,mouth:1}])},
      // 2 CUTUCADA ALTA: agacha e estoca subindo no queixo
      cJab2:{nome:'Cutucada alta',n:4,kf:1,hits:{2:1},hitsx:{2:{m:0.6,reach:56}},move:[0,30,20,0],dur:i=>[60,30,70,90][i],pose:A([
        {vsy:0.92,lean:16,hx:-2,aFs:16,aFe:30,bA:50,aBs:70,aBe:120,lFh:56,lFk:-14,lBh:-20,lBk:-74,brow:1},
        {tw:0.5,lean:10,hx:6,aFs:96,aFe:106,bA:108,smear:1,sa:50,aBs:40,aBe:90,lFh:60,lFk:4,mouth:1,brow:1},
        {tw:1,vsy:1.06,lean:4,hx:12,head:-10,aFs:118,aFe:120,bA:122,impact:1,aBs:0,aBe:40,lFh:64,lFk:10,lBh:-48,lBk:-54,mouth:2,brow:1},
        {lean:8,hx:6,aFs:80,aFe:100,bA:120,aBs:50,aBe:100,mouth:1}])},
      // 3 CUTUCADA GIRADA: gira de costas (o saco passa na frente) e estoca de revés
      cJab3:{nome:'Cutucada girada',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.6,reach:56}},move:[0,60,40,10,0],dur:i=>[60,40,80,70,100][i],pose:A([
        {tw:-1,vsx:0.84,lean:-4,hx:-2,head:-4,aFs:-24,aFe:20,bA:50,aBs:80,aBe:130,lFh:36,lFk:0,brow:1},
        {vw:1,vsx:0.8,lean:10,hx:6,aFs:60,aFe:76,bA:80,smear:2,sa:-30,aBs:40,aBe:90,lFh:56,lFk:4,mouth:1},
        {tw:1,lean:30,hx:16,head:-8,aFs:92,aFe:90,bA:88,impact:2,smear:1,sa:20,aBs:-30,aBe:10,lFh:84,lFk:20,lBh:-56,lBk:-60,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:26,hx:16,aFs:90,aFe:88,bA:90,aBs:-20,aBe:20,lFh:82,lFk:18,lBh:-56,lBk:-60,mouth:1},
        {lean:10,hx:8,aFs:60,aFe:80,bA:110,lFh:56,lFk:6}])},
      // 4 GANCHO PRA TRÁS (fin): fisga o pescoço, puxa, gira de costas e arremessa o zumbi PRA TRÁS dela (no parceiro)
      ganchoTras:{nome:'Gancho para trás',n:7,kf:1,hits:{3:1},hitsx:{3:{m:1.3,pull:1,behind:1,reach:56}},hold:[[40,0],[40,0],[26,4],[0,24],[-30,14],[-40,0],[-40,0]],move:[0,40,-20,-10,0,0,0],dur:i=>[90,40,90,60,90,110,140][i],pose:A([
        {tw:-0.6,vsx:0.88,lean:-6,hx:-2,aFs:116,aFe:136,bA:146,aBs:50,aBe:96,lFh:40,lFk:2,brow:1,mouth:1},
        {tw:0.6,lean:26,hx:12,aFs:96,aFe:78,bA:56,smear:2,sa:150,aBs:20,aBe:70,lFh:76,lFk:14,lBh:-50,lBk:-56,mouth:2,brow:1},
        {vsy:0.92,lean:-16,hx:4,aFs:78,aFe:54,bA:66,aBs:70,aBe:60,lFh:40,lFk:-6,lBh:-40,lBk:-74,mouth:2,brow:2},
        {vw:1,vsx:0.82,vsy:1.04,lean:-18,aFs:170,aFe:190,bA:200,smear:3,sa:-300,aBs:150,aBe:170,lFh:44,lFk:0,lBh:-30,lBk:-50,mouth:2,brow:1},
        {tw:-0.8,vsx:0.86,lean:-24,hx:-6,aFs:228,aFe:246,bA:256,smear:1,sa:-160,aBs:200,aBe:220,lFh:30,lFk:0,lBh:-44,lBk:-60,mouth:2,brow:1},
        {tw:-0.5,lean:-8,hx:-4,aFs:-30,aFe:-16,bA:-40,aBs:20,aBe:60,lFh:34,lFk:2,lBh:-36,lBk:-50,mouth:3},
        {}])},
      /* ---------- CHARGE: FISGADA (gira o gancho e lança o arame de longe; entra no agarrão) ---------- */
      cFisgaHold:{nome:'Fisgada: carregando',n:3,kf:1,loop:1,dur:()=>70,pose:i=>G(Object.assign({tw:-0.9,vsx:0.88,lean:10,head:-4,aFs:-40,aFe:-70,aBs:76,aBe:96,lFh:60,lFk:-20,lBh:-20,lBk:-84,brow:1,mouth:2},
        [{bA:230,hx:-3},{bA:270,hx:-4},{bA:310,hx:-3}][i]))},
      fisgada:{nome:'Fisgada',n:7,kf:1,hits:{3:1},hitsx:{3:{m:0.8,pull:1,reach:100}},fxAt:{2:'cida_fisga'},move:[20,40,0,-40,-30,0,0],dur:i=>[40,40,80,120,90,110,110][i],pose:A([
        {tw:-0.4,lean:4,aFs:40,aFe:60,bA:210,smear:2,sa:-110,aBs:70,aBe:100,lFh:46,lFk:2,mouth:2,brow:1},
        {tw:0.8,lean:26,hx:14,aFs:96,aFe:94,bA:94,smear:3,sa:220,aBs:-30,aBe:0,lFh:80,lFk:16,lBh:-54,lBk:-58,mouth:2,brow:1},
        {tw:1,lean:30,hx:18,head:-6,aFs:96,aFe:96,bA:92,aBs:-40,aBe:-10,lFh:84,lFk:18,lBh:-56,lBk:-60,mouth:1,brow:1},
        {vsy:0.92,lean:-16,hx:6,aFs:72,aFe:44,bA:70,aBs:86,aBe:74,lFh:44,lFk:-6,lBh:-40,lBk:-74,mouth:2,brow:2},
        {vsy:0.96,lean:-22,hx:-2,aFs:50,aFe:20,bA:40,aBs:60,aBe:30,lFh:36,lFk:-6,lBh:-44,lBk:-78,mouth:2,brow:2},
        Object.assign({},RDY),
        {}])},
      /* ---------- SPRINT: CARRINHO DE SUPERMERCADO (empurra correndo; solta no fim e o carrinho vira boliche) ---------- */
      carrinho:{nome:'Carrinho de supermercado',n:6,kf:1,kind:'dash',hits:{2:1,5:2},hitsx:{2:{m:0.6,reach:30,tick:0.2},5:{m:1.8,knock:1,reach:30}},fxAt:{0:'cida_carrinho'},fxDx:{0:52},move:[200,240,240,240,160,40],squash:[1,1.03,0.98,1.03,1.08,1],dur:i=>[80,80,80,80,70,160][i],pose:A([
        Object.assign({nowide:1,plant:0,inhand:0,lean:34,head:-6,aFs:84,aFe:86,aBs:78,aBe:82,brow:1,mouth:2},RUN[0]),
        Object.assign({nowide:1,plant:0,inhand:0,lean:36,head:-6,aFs:84,aFe:86,aBs:78,aBe:82,brow:1,mouth:3},RUN[1]),
        Object.assign({nowide:1,plant:0,inhand:0,lean:34,head:-6,aFs:86,aFe:88,aBs:80,aBe:84,brow:1,mouth:2},RUN[2]),
        Object.assign({nowide:1,plant:0,inhand:0,lean:36,head:-6,aFs:84,aFe:86,aBs:78,aBe:82,brow:1,mouth:3},RUN[3]),
        {nowide:1,inhand:0,tw:0.8,vsy:1.06,lean:44,hx:12,head:-10,aFs:96,aFe:94,aBs:92,aBe:90,lFh:90,lFk:20,lBh:-60,lBk:-62,mouth:2,brow:1},
        {nowide:1,inhand:0,tw:1,vsx:0.94,lean:24,hx:16,aFs:100,aFe:110,aBs:-20,aBe:30,lFh:70,lFk:10,lBh:-50,lBk:-56,mouth:3,brow:3}])},
      /* ---------- UNIQUE: LAÇO DE ARAME (gira acima da cabeça, laça de longe, puxa e já agarra) ---------- */
      laco:{nome:'Laço de arame',n:7,kf:1,hits:{4:1},hitsx:{4:{m:0.4,pull:1,reach:120}},fxAt:{3:'cida_laco'},fxAnc:{3:'handB'},move:[0,0,0,30,-40,-30,0],dur:i=>[90,70,70,60,130,100,110][i],pose:A([
        {tw:-0.3,lean:-4,aFs:20,aFe:40,bA:20,aBs:150,aBe:172,laco:1,lFh:40,lFk:0,brow:1,mouth:1},
        {tw:0.2,lean:-6,aFs:20,aFe:40,bA:20,aBs:160,aBe:180,laco:2,lFh:40,lFk:0,brow:1,mouth:1},
        {tw:-0.8,vsx:0.86,lean:-12,hx:-4,aFs:30,aFe:50,bA:30,aBs:150,aBe:206,laco:1,lFh:36,lFk:-2,lBh:-34,lBk:-56,brow:1,mouth:2},
        {tw:0.9,lean:24,hx:10,aFs:10,aFe:30,bA:10,aBs:100,aBe:96,lFh:76,lFk:14,lBh:-52,lBk:-58,mouth:2,brow:1},
        {vsy:0.92,lean:-18,hx:-2,aFs:60,aFe:30,bA:40,aBs:62,aBe:30,lFh:40,lFk:-6,lBh:-42,lBk:-76,mouth:2,brow:2},
        {vsy:0.96,lean:-24,hx:-6,aFs:40,aFe:10,bA:20,aBs:40,aBe:0,lFh:34,lFk:-6,lBh:-46,lBk:-80,mouth:2,brow:2},
        Object.assign({},RDY)])},
      /* ---------- AIR: SUPLEX AÉREO (agarra no ar, gira por cima e crava) ---------- */
      suplexAr:{nome:'Suplex aéreo',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:1.5,air:1,spike:1,heavy:1,reach:40}},fxAt:{4:'impactCI'},fxAnc:{4:'head'},z:[30,32,34,26,0,0,0],hold:[[24,0],[14,4],[4,18],[-8,20],[-16,-4],[-16,0],[-16,0]],squash:[1,1,1.06,1,0.8,0.92,1],dur:i=>[60,70,60,50,150,110,120][i],pose:A([
        {nowide:1,plant:0,inhand:0,lean:20,aFs:100,aFe:110,aBs:96,aBe:104,lFh:100,lFk:10,lBh:50,lBk:-40,brow:1,mouth:2},
        Object.assign({nowide:1,plant:0,lean:-6,lFh:96,lFk:20,lBh:40,lBk:-40,mouth:2,brow:1},CL),
        Object.assign({nowide:1,plant:0,vsy:1.06,lean:-40,head:-14,lFh:60,lFk:10,lBh:10,lBk:-40,mouth:2,brow:1},CL,{aFs:160,aFe:220,aBs:150,aBe:214}),
        Object.assign({nowide:1,plant:0,vw:1,vsx:0.82,lean:-80,head:-20,lFh:50,lFk:40,lBh:0,lBk:10,mouth:2},CL,{aFs:200,aFe:240,aBs:190,aBe:236}),
        Object.assign({nowide:1,vsy:0.8,lean:-96,head:-20,hx:-6,lFh:40,lFk:-30,lBh:-20,lBk:-60,mouth:2,brow:2},CL,{aFs:220,aFe:250,aBs:214,aBe:246}),
        {nowide:1,inhand:0,vsy:0.92,lean:34,hx:2,head:6,aFs:40,aFe:20,aBs:30,aBe:10,lFh:90,lFk:-16,lBh:4,lBk:-100,mouth:1,brow:1},
        {}])},
      /* ---------- MERGULHO: GANCHO CRAVADO (cai de cima com o gancho e crava no chão) ---------- */
      cMergulho:{nome:'Gancho cravado',n:6,kf:1,kind:'dive',hits:{4:1},hitsx:{4:{m:1.4,knock:1,around:40,slam:1}},fxAt:{4:'bounceDust'},z:[0,14,28,18,0,0],move:[0,70,70,50,0,0],squash:[0.86,1.12,1,1.1,0.82,1],dur:i=>[80,60,80,50,150,120][i],pose:A([
        {vsy:0.86,lean:24,aFs:-10,aFe:-20,bA:200,aBs:40,aBe:90,lFh:66,lFk:-26,lBh:-6,lBk:-80,brow:1},
        {nowide:1,plant:0,vsy:1.12,lean:-8,head:-12,aFs:160,aFe:176,bA:190,aBs:140,aBe:170,lFh:20,lFk:-10,lBh:-20,lBk:-30,mouth:1,brow:1},
        {nowide:1,plant:0,tw:-0.8,vsx:0.86,lean:-6,aFs:176,aFe:204,bA:236,aBs:120,aBe:160,lFh:110,lFk:10,lBh:60,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.1,lean:24,aFs:110,aFe:90,bA:80,smear:3,sa:240,aBs:60,aBe:100,lFh:60,lFk:-10,lBh:10,lBk:-60,mouth:2,brow:1},
        {nowide:1,tw:1,vsy:0.82,lean:46,hx:12,head:-12,aFs:60,aFe:24,bA:10,impact:2,aBs:-20,aBe:20,lFh:90,lFk:-16,lBh:4,lBk:-100,mouth:2,brow:1},
        {lean:16,hx:6,aFs:60,aFe:80,bA:110,lFh:56,lFk:-10,lBh:-20,lBk:-70,mouth:1}])},
      /* ---------- LAUNCH: GANCHO PRA CIMA (fisga embaixo do queixo e levanta na ponta do pé) ---------- */
      cLanca:{nome:'Gancho para cima',n:6,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1.1,launch:1,reach:50}},move:[0,30,30,0,0,0],squash:[0.86,1,1.12,1.04,1,1],dur:i=>[90,40,120,110,110,120][i],pose:A([
        {tw:-0.7,vsx:0.88,vsy:0.86,lean:30,head:4,aFs:-10,aFe:-24,bA:-60,aBs:40,aBe:90,lFh:66,lFk:-26,lBh:-6,lBk:-82,brow:1},
        {tw:0.4,lean:12,aFs:80,aFe:100,bA:120,smear:2,sa:-20,aBs:20,aBe:60,lFh:44,lFk:-6,lBh:-20,lBk:-50,mouth:1},
        {nowide:1,tw:1,vsy:1.12,lift:6,plant:0,lean:-14,head:-12,hx:4,aFs:160,aFe:176,bA:176,impact:2,smear:3,sa:20,aBs:-30,aBe:0,lFh:24,lFk:2,lBh:-32,lBk:-36,mouth:2,brow:1},
        {nowide:1,tw:1,vsx:0.92,lift:4,plant:0,lean:-16,aFs:170,aFe:190,bA:204,aBs:-20,aBe:10,lFh:20,lFk:2,lBh:-34,lBk:-38,mouth:1},
        {lean:-2,aFs:100,aFe:130,bA:150},
        {}])},
      /* ---------- AGARRÃO: GANCHO NA GOLA + 3 golpes (joelhada, soco de trás, cabeçada) ---------- */
      grabCida:{nome:'Agarrão (gancho na gola)',n:6,kf:1,kind:'grab',grab:0,hits:{1:1,3:2,5:3},hitsx:{1:{m:0.5,held:1},3:{m:0.5,held:1},5:{m:0.5,held:1}},hold:[[24,0],[24,2],[24,0],[26,0],[24,0],[22,0]],dur:i=>[70,90,80,90,80,110][i],pose:A([
        Object.assign({},GR,{brow:1,mouth:1}),
        Object.assign({},GR,{nowide:1,plant:0,lean:4,lFh:104,lFk:30,lBh:-20,lBk:-30,vsy:1.04,mouth:2,brow:1}),
        Object.assign({},GR,{brow:1}),
        Object.assign({},GR,{tw:0.7,lean:22,hx:6,aBs:94,aBe:90,mouth:2,brow:2}),
        Object.assign({},GR,{brow:1,mouth:1}),
        Object.assign({},GR,{tw:-0.3,vsy:0.96,lean:30,hx:8,head:12,mouth:2,brow:2})])},
      /* ---------- 4 ARREMESSOS ---------- */
      // →J BOLICHE: gira de costas carregando e rola o zumbi rente ao chão (atravessa a fila)
      cBoliche:{nome:'Boliche',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:1.2,knock:1,fling:1}},hold:[[24,0],[-10,6],[-22,10],[8,4],[34,2],[34,2],[34,2]],release:4,toss:{vx:220,vz:20},move:[0,0,0,40,40,0,0],dur:i=>[70,90,70,50,100,120,120][i],pose:A([
        Object.assign({},GR,{inhand:0,aBs:76,aBe:100,brow:1}),
        {inhand:0,tw:-1,vsx:0.84,lean:-6,hx:-2,aFs:-20,aFe:10,aBs:-30,aBe:0,lFh:40,lFk:0,lBh:-30,lBk:-50,mouth:2,brow:1},
        {inhand:0,vw:1,vsx:0.8,lean:10,aFs:-50,aFe:-30,aBs:-60,aBe:-40,lFh:50,lFk:0,lBh:-40,lBk:-60,mouth:2},
        {inhand:0,tw:0.4,vsy:0.92,lean:40,hx:8,aFs:40,aFe:50,aBs:30,aBe:40,lFh:84,lFk:10,lBh:-50,lBk:-70,mouth:2,brow:1},
        {nowide:1,inhand:0,tw:1,vsy:0.9,lean:50,hx:18,head:-6,aFs:84,aFe:86,aBs:74,aBe:80,lFh:100,lFk:34,lBh:-70,lBk:-80,mouth:2,brow:1},
        {nowide:1,inhand:0,tw:1,vsx:0.92,lean:40,hx:18,aFs:120,aFe:140,aBs:100,aBe:120,lFh:100,lFk:34,lBh:-80,lBk:-60,mouth:3,brow:3},
        {}])},
      // ←J SUPLEX POR CIMA: abraça, agacha, ergue e faz a ponte pra trás (zumbi cai atrás)
      suplex:{nome:'Suplex por cima',n:8,kf:1,kind:'throw',hits:{5:1},hitsx:{5:{m:1.4,behind:1,knock:1}},fxAt:{5:'bounceDust'},fxDx:{5:-30},hold:[[20,0],[16,-4],[10,16],[-4,32],[-20,24],[-30,0],[-30,0],[-30,0]],release:5,toss:{vx:-60,vz:10},squash:[1,0.84,1.1,1,1,0.86,0.94,1],dur:i=>[80,90,70,70,60,160,130,120][i],pose:A([
        Object.assign({lean:20,hx:4,lFh:50,lFk:4,lBh:-30,lBk:-44,mouth:1,brow:1},CL),
        Object.assign({vsy:0.84,lean:32,hx:4,lFh:76,lFk:-20,lBh:-10,lBk:-84,mouth:2,brow:1},CL),
        Object.assign({vsy:1.1,lean:-8,head:-8,lFh:30,lFk:0,lBh:-30,lBk:-40,mouth:2,brow:1},CL,{aFs:140,aFe:200,aBs:130,aBe:196}),
        Object.assign({tw:-0.8,vsx:0.86,lean:-44,head:-20,lFh:40,lFk:4,lBh:-26,lBk:-44,mouth:2,brow:1},CL,{aFs:190,aFe:226,aBs:180,aBe:220}),
        Object.assign({vw:1,vsx:0.84,lean:-70,head:-24,lFh:46,lFk:8,lBh:-20,lBk:-44,mouth:2},CL,{aFs:216,aFe:240,aBs:208,aBe:236}),
        Object.assign({vsy:0.86,lean:-100,head:-24,hx:-4,lFh:56,lFk:0,lBh:-10,lBk:-56,mouth:2,brow:2},CL,{aFs:234,aFe:252,aBs:228,aBe:250}),
        {inhand:0,vsy:0.94,lean:34,head:4,hx:2,aFs:40,aFe:20,aBs:30,aBe:10,lFh:90,lFk:-16,lBh:4,lBk:-100,mouth:1,brow:1},
        {}])},
      // ↑J JOGA PRO ALTO: agacha fundo e arremessa reto pra cima (juggle livre)
      jogaCima:{nome:'Joga para o alto',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.8,launch:1,hi:1}},hold:[[20,0],[16,-2],[10,10],[6,44],[6,44],[6,44]],release:3,toss:{vx:0,vz:260},squash:[1,0.8,1.06,1.14,1.04,1],dur:i=>[70,110,60,110,110,120][i],pose:A([
        Object.assign({lean:18,hx:4,lFh:50,lFk:4,lBh:-30,lBk:-44,mouth:1,brow:1},CL),
        Object.assign({vsy:0.8,lean:34,hx:4,lFh:80,lFk:-24,lBh:-8,lBk:-88,mouth:2,brow:1},CL,{aFs:80,aFe:150,aBs:74,aBe:144}),
        Object.assign({vsy:1.06,lean:8,lFh:50,lFk:-6,lBh:-24,lBk:-56,mouth:2,brow:1},CL,{aFs:140,aFe:170,aBs:132,aBe:166}),
        {nowide:1,inhand:0,vsy:1.14,lift:6,plant:0,lean:-8,head:-16,aFs:174,aFe:178,aBs:170,aBe:176,lFh:20,lFk:-4,lBh:-26,lBk:-34,mouth:2,brow:1},
        {inhand:0,lean:-10,head:-18,aFs:150,aFe:166,aBs:140,aBe:160,lFh:30,lFk:0,lBh:-26,lBk:-36,mouth:3,brow:1},
        {}])},
      // ↓J ENSACAR: tira o saco de lixo, enfia o zumbi por cima e dá o nó (o saco vira objeto chutável)
      ensaca:{nome:'Ensacar',n:8,kf:1,kind:'throw',hits:{5:1},hitsx:{5:{m:0.5,bag:3}},fxAt:{3:'cida_saco'},fxDx:{3:22},hold:[[22,0],[22,0],[22,0],[22,0],[22,0],[22,0],[22,0],[22,0]],release:5,dur:i=>[80,70,90,120,90,120,130,120][i],pose:A([
        {inhand:0,tw:-0.7,vsx:0.88,lean:-4,aFs:196,aFe:236,aBs:70,aBe:100,saco:1,lFh:40,lFk:2,brow:1,mouth:1},
        {inhand:0,tw:0.3,lean:8,aFs:140,aFe:150,aBs:60,aBe:90,saco:2,lFh:46,lFk:4,mouth:2,brow:1},
        {inhand:0,vsy:1.06,lean:10,head:-6,aFs:132,aFe:118,aBs:126,aBe:112,saco:3,lFh:46,lFk:4,mouth:2,brow:1},
        {inhand:0,tw:0.6,vsy:0.9,lean:38,hx:6,aFs:62,aFe:40,aBs:56,aBe:36,lFh:76,lFk:-14,lBh:-12,lBk:-84,mouth:2,brow:1},
        {inhand:0,tw:0.4,lean:30,hx:6,aFs:70,aFe:80,aBs:80,aBe:60,lFh:70,lFk:-10,lBh:-16,lBk:-80,mouth:1,brow:2},
        {inhand:0,vsy:1.04,lean:-6,hx:4,aFs:112,aFe:150,aBs:102,aBe:150,lFh:50,lFk:0,lBh:-30,lBk:-56,mouth:3,brow:1},
        {inhand:0,lean:4,aFs:40,aFe:100,aBs:40,aBe:112,lFh:40,lFk:2,mouth:3,brow:3},
        {}])},
      /* ---------- ESQUIVA: ROLAMENTO DE COLETA (rola baixo e cata a latinha do chão) ---------- */
      cRolaColeta:{nome:'Rolamento de coleta',n:5,kf:1,kind:'dodge',move:[150,200,180,80,0],dur:i=>[50,60,60,70,110][i],pose:i=>{ const C={plant:0,lean:66,head:24,lFh:126,lFk:22,lBh:114,lBk:8,aFs:96,aFe:150,bA:96,aBs:80,aBe:140,brow:1};
        return G([{lean:40,head:10,hx:-2,vsy:0.9,lFh:60,lFk:-20,lBh:-10,lBk:-70,aFs:50,aFe:96,bA:110,aBs:60,aBe:100,brow:1,mouth:1},
          Object.assign({},C,{rot:140,hx:4}),Object.assign({},C,{rot:270,hx:8,vw:1}),
          {nowide:1,vsy:0.86,lean:44,hx:12,head:6,aFs:60,aFe:80,bA:110,aBs:24,aBe:10,lata:1,lFh:96,lFk:-14,lBh:4,lBk:-100,brow:1,mouth:1},
          {lean:8,hx:12,aFs:70,aFe:90,bA:120,aBs:110,aBe:170,lata:1,mouth:3,brow:3}][i]); }},
      // ARREMESSO DE LATA (depois de coletar): arremesso de lado com a mão de trás
      arremessoLata:{nome:'Arremesso de lata',n:5,kf:1,fxAt:{2:'cida_lata'},fxAnc:{2:'handB'},dur:i=>[70,50,90,90,100][i],pose:A([
        {tw:-0.7,vsx:0.88,lean:-8,hx:-2,aFs:40,aFe:70,bA:100,aBs:200,aBe:236,lata:1,lFh:36,lFk:0,brow:1},
        {tw:0.2,lean:6,aFs:50,aFe:70,bA:100,aBs:150,aBe:156,lata:1,lFh:50,lFk:4,mouth:1,brow:1},
        {tw:1,lean:24,hx:8,aFs:20,aFe:40,bA:60,aBs:94,aBe:88,lFh:72,lFk:12,lBh:-50,lBk:-56,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:26,hx:8,aFs:20,aFe:40,bA:60,aBs:40,aBe:20,lFh:72,lFk:12,lBh:-50,lBk:-56,mouth:1},
        {}])},
      /* ---------- SPECIAL U: CHUVA DE LATINHAS (gira o saco de ráfia e despeja num leque) ---------- */
      spLatas:{nome:'Chuva de latinhas',n:7,kf:1,fxAt:{3:'cida_latas'},fxAnc:{3:'handB'},dur:i=>[100,80,80,120,110,110,120][i],pose:A([
        {tw:-0.9,vsx:0.86,lean:-6,aFs:30,aFe:60,bA:60,aBs:-120,aBe:-150,sacoB:1,lFh:40,lFk:0,brow:1,mouth:1},
        {vw:1,vsx:0.8,lean:6,aFs:30,aFe:50,bA:50,aBs:-60,aBe:-40,sacoB:1,lFh:50,lFk:0,mouth:2},
        {tw:0.4,lean:16,hx:6,aFs:20,aFe:40,bA:40,aBs:150,aBe:170,sacoB:1,lFh:60,lFk:6,lBh:-40,lBk:-56,mouth:2,brow:1},
        {tw:1,vsy:1.04,lean:28,hx:12,aFs:10,aFe:30,bA:30,aBs:110,aBe:100,sacoB:2,lFh:76,lFk:14,lBh:-52,lBk:-58,mouth:3,brow:1},
        {tw:1,lean:26,hx:14,aFs:10,aFe:30,bA:30,aBs:104,aBe:90,sacoB:2,lFh:76,lFk:14,lBh:-52,lBk:-58,mouth:3,brow:3},
        {tw:1,lean:28,hx:12,aFs:10,aFe:30,bA:30,aBs:112,aBe:104,sacoB:2,lFh:76,lFk:14,lBh:-52,lBk:-58,mouth:3,brow:3},
        {}])},
      /* ---------- SPECIAL I: REDE DE PESCA (gira de costas e tarrafeia: prende até 4) ---------- */
      spRede:{nome:'Rede de pesca',n:7,kf:1,hits:{3:1},hitsx:{3:{m:0,trap:3,reach:80}},fxAt:{3:'cida_rede'},fxDx:{3:50},dur:i=>[110,80,80,140,110,130,120][i],pose:A([
        {inhand:0,tw:-0.6,vsx:0.88,vsy:0.94,lean:14,aFs:40,aFe:60,aBs:36,aBe:56,rede:1,lFh:56,lFk:-14,lBh:-20,lBk:-74,brow:1,mouth:1},
        {inhand:0,vw:1,vsx:0.8,lean:4,aFs:100,aFe:110,aBs:-60,aBe:-60,rede:2,lFh:50,lFk:0,lBh:-30,lBk:-50,mouth:2},
        {inhand:0,tw:-0.4,lean:-8,aFs:170,aFe:190,aBs:160,aBe:186,rede:2,lFh:40,lFk:0,lBh:-30,lBk:-50,mouth:2,brow:1},
        {inhand:0,tw:1,vsy:1.04,lean:26,hx:12,aFs:100,aFe:96,aBs:94,aBe:90,lFh:80,lFk:16,lBh:-54,lBk:-58,mouth:2,brow:1},
        {inhand:0,tw:1,vsx:0.92,lean:30,hx:12,aFs:60,aFe:50,aBs:56,aBe:46,lFh:80,lFk:16,lBh:-54,lBk:-58,mouth:1},
        {inhand:0,lean:6,hx:6,aFs:30,aFe:120,aBs:24,aBe:116,lFh:40,lFk:2,mouth:3,brow:3},
        {}])},
      /* ---------- SPECIAL O: MONTANHA DE RECICLAGEM (gira o gancho, fisga a tela toda, empilha e explode) ---------- */
      spMontanha:{nome:'Montanha de reciclagem',n:10,kf:1,hits:{4:1,8:2},hitsx:{4:{m:1.5,pull:1,around:400},8:{m:2.5,heavy:1,knock:1,around:60}},fxAt:{3:'cida_fisga',4:'cida_montanha'},fxDx:{4:90},z:[0,0,0,0,0,0,14,10,0,0],squash:[1.1,1,1,1,0.92,0.9,1.12,1.06,0.78,1],dur:i=>[160,70,70,90,180,140,90,50,200,240][i],pose:A([
        {vsy:1.1,lean:-10,head:-14,aFs:176,aFe:180,bA:184,aBs:150,aBe:170,lFh:36,lFk:0,lBh:-30,lBk:-40,mouth:3,brow:1},
        {tw:0.5,lean:-6,aFs:170,aFe:200,bA:270,smear:3,sa:-240,aBs:120,aBe:150,lFh:40,lFk:0,lBh:-30,lBk:-44,mouth:2,brow:1},
        {vw:1,vsx:0.84,lean:-4,aFs:170,aFe:160,bA:100,smear:3,sa:-40,aBs:120,aBe:150,lFh:40,lFk:0,lBh:-30,lBk:-44,mouth:2},
        {tw:1,lean:24,hx:12,aFs:96,aFe:94,bA:92,smear:2,sa:200,aBs:-30,aBe:0,lFh:80,lFk:16,lBh:-54,lBk:-58,mouth:2,brow:1},
        {vsy:0.92,lean:-20,hx:4,aFs:72,aFe:44,bA:70,aBs:84,aBe:72,lFh:40,lFk:-6,lBh:-42,lBk:-76,mouth:2,brow:2},
        {vsy:0.9,lean:-28,hx:-2,aFs:50,aFe:20,bA:40,aBs:60,aBe:30,lFh:34,lFk:-8,lBh:-46,lBk:-82,mouth:2,brow:2},
        {nowide:1,plant:0,vsy:1.12,lean:-8,head:-12,aFs:176,aFe:200,bA:220,aBs:160,aBe:180,lFh:90,lFk:0,lBh:30,lBk:-60,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,lean:26,aFs:110,aFe:90,bA:80,smear:3,sa:240,aBs:60,aBe:100,lFh:60,lFk:-10,lBh:10,lBk:-60,mouth:2,brow:1},
        {nowide:1,tw:1,vsy:0.78,lean:46,hx:12,head:-12,aFs:60,aFe:24,bA:10,impact:2,aBs:-20,aBe:20,lFh:90,lFk:-16,lBh:4,lBk:-100,mouth:2,brow:1},
        {lean:0,hx:4,aFs:120,aFe:150,bA:170,aBs:24,aBe:116,lFh:36,lFk:2,lBh:-26,lBk:-34,mouth:3,brow:3}])},
    };
  }
  return {anims};
})();
