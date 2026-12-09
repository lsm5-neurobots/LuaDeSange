/* DANDARA_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo da Dandara Fogueteira (rig FOGUETEIRA, hub/fogueteira.js). DESIGN-ELENCO.md 2.7 e src/data/elenco/dandara.ts.
   Silhueta: leve e saltitante, o corpo inteiro "acende" o golpe (mão vai à bolsa/colete → acende → solta → protege o rosto).
   Ritmo: perto ela é rápida e fraca (chute e cotovelo de 40 ms ativos); longe ela prepara (pavio chiando) e solta seco.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1, costas do colete aparecendo), 1–2 quadros de rastro (smear),
   impacto esticado (vsy>1), follow-through passando do ponto, squash (vsy<1) no apoio; giro com quadro de costas (vw:1).
   Campos de pose do rig: prop/propB/lit/pmini/bz/chao/gx/roda/rh/boom/estalo/fum/rojoes/corda/spark/balao/chuva/saia/lua (ver hub/fogueteira.js).
   Campos de anim (motor): hits/hitsx (quadros = dandara.ts), z, move, kind, grab/hold/release/toss, loop,
     fxAt {quadro:'dandara_*'} = FX grande do fx.js que o motor solta naquele quadro. Todas kf:1.
   Projéteis (rojão, buscapé, bomba, estrelinha, fogos, anel) NÃO estão assados: o motor solta no quadro `spawn` do MoveDef,
   ancorado em _tip (ponta do prop na mão da frente) e desenha com FX dandara_<sprite>. */
const DANDARA_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};              // ajoelhada (joelho de trás no chão)
    const GD={prop:'bomba',lean:8,hx:3,aFs:62,aFe:112,bA:130};       // volta pra guarda com a bomba na mão
    const EAR={aFs:146,aFe:262,bA:262,aBs:140,aBe:256};              // mãos tapando os ouvidos ("vai estourar!")
    const RH=(o)=>Object.assign({prop:'rojao',propB:'isqueiro',tw:-0.5,vsx:0.9,lean:-4,hx:-2,aFs:84,aFe:94,bA:94,aBs:74,aBe:66,lFh:30,lFk:4,lBh:-30,lBk:-40,brow:1,mouth:1},o);
    return {
      /* ---------- BASIC (perto, fraco e rápido) ---------- */
      // CHUTE de bico com a botina: recolhe o joelho (de quina), estica seco, a sola aparece
      fChute:{nome:'Chute',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.7,reach:40}},move:[0,20,30,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {nowide:1,tw:-0.8,vsx:0.86,lean:4,hx:-2,lFh:92,lFk:-12,lBh:-26,lBk:-34,aFs:56,aFe:124,bA:140,aBs:30,aBe:100,brow:1,mouth:1},
        {nowide:1,tw:0.3,lean:-10,hx:2,lFh:96,lFk:56,kick:'F',smear:2,sa:10,lBh:-20,lBk:-28,aFs:40,aFe:100,bA:110,aBs:10,aBe:60,mouth:2},
        {nowide:1,tw:1,vsy:1.05,lean:-22,hx:6,head:-4,lFh:92,lFk:92,kick:'F',smear:3,sa:30,impact:2,lBh:-18,lBk:-24,aFs:-20,aFe:20,bA:30,aBs:-40,aBe:0,mouth:2,brow:1},
        {nowide:1,tw:1,vsx:0.92,lean:-14,hx:6,lFh:100,lFk:68,kick:'F',smear:1,sa:90,lBh:-20,lBk:-28,aFs:10,aFe:60,bA:80,aBs:-20,aBe:30,mouth:1},
        Object.assign({},GD,{lFh:40,lFk:4,lBh:-30,lBk:-40})])},
      // COTOVELADA rodada: arma de quina, o cotovelo da frente entra girando o tronco (a ponta do golpe é o cotovelo)
      fCotovelo:{nome:'Cotovelada',n:5,kf:1,hits:{2:1},hitsx:{2:{m:0.7,reach:40}},move:[0,30,40,10,0],dur:i=>[70,40,40,80,90][i],pose:A([
        {tw:-0.9,vsx:0.84,lean:0,hx:-3,aFs:30,aFe:170,bA:300,aBs:60,aBe:120,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.3,vsx:0.9,lean:14,hx:6,aFs:80,aFe:-80,bA:100,smear:2,sa:20,aBs:20,aBe:80,lFh:44,lFk:6,lBh:-32,lBk:-38,mouth:2},
        {tw:1,vsy:1.04,lean:22,hx:10,head:-8,aFs:94,aFe:-84,bA:96,smear:3,sa:40,impact:1,aBs:-40,aBe:0,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:18,hx:10,aFs:112,aFe:-60,bA:120,smear:1,sa:70,aBs:-30,aBe:10,lFh:54,lFk:10,lBh:-36,lBk:-42,mouth:1},
        Object.assign({},GD,{hx:4})])},
      // ESTALO: tira uma bombinha do colete e crava no chão entre os pés do zumbi; recua tapando o rosto
      fEstalo:{nome:'Estalo',n:5,kf:1,hits:{3:1},hitsx:{3:{m:1.1,around:30,knock:1}},fxAt:{3:'dandara_estalo'},move:[0,0,10,-30,0],dur:i=>[90,50,40,150,110][i],pose:A([
        {prop:'bomba',pmini:1,tw:-0.7,vsx:0.88,vsy:1.04,lean:-10,head:-6,aFs:160,aFe:192,bA:200,aBs:40,aBe:90,lFh:28,lBh:-22,brow:1,mouth:1},
        {prop:'bomba',pmini:1,lit:1,tw:0.3,lean:18,hx:4,aFs:90,aFe:40,bA:20,smear:2,sa:200,aBs:-20,aBe:30,lFh:44,lFk:6,lBh:-30,mouth:2},
        {chao:'estalo',gx:22,tw:1,vsy:0.9,lean:34,hx:6,aFs:40,aFe:10,bA:0,smear:1,sa:150,aBs:-30,aBe:10,lFh:60,lFk:-10,lBh:-16,lBk:-60,mouth:2,brow:1},
        {estalo:2,gx:22,tw:0.6,vsy:1.02,lean:-10,hx:2,head:-10,aFs:120,aFe:164,bA:170,aBs:100,aBe:150,mouth:2,brow:2},
        Object.assign({},GD,{mouth:3,brow:3})])},

      /* ---------- CHARGE: ROJÃO (segura com o isqueiro chiando no pavio; solta com coice) ---------- */
      rojaoHold:{nome:'Rojão: acendendo',n:3,kf:1,loop:1,dur:()=>80,pose:A([
        RH({lit:1}),
        RH({lit:2,lean:-5,aFs:85,mouth:2}),
        RH({lit:3,aFs:83,aFe:95,brow:2})])},
      rojaoRel:{nome:'Rojão: solta',n:6,kf:1,move:[0,0,-80,-40,0,0],dur:i=>[60,40,60,90,90,100][i],pose:A([
        RH({lit:3,tw:-1,vsx:0.86,vsy:0.96,lean:-8,propB:0,aBs:40,aBe:90}),
        RH({lit:4,propB:0,vsy:1.04,lean:-12,head:-6,aBs:30,aBe:100,brow:2,mouth:2}),
        {boom:2,tw:0.6,vsx:1.04,lean:-20,hx:-6,head:-12,aFs:100,aFe:110,bA:104,aBs:20,aBe:80,lFh:24,lFk:0,lBh:-36,lBk:-50,mouth:2,brow:2},
        {boom:1,tw:1,vsx:0.92,lean:-14,hx:-8,head:-8,aFs:124,aFe:154,bA:160,aBs:10,aBe:70,lFh:24,lBh:-36,lBk:-50,mouth:3,brow:3},
        {lean:0,hx:-4,aFs:90,aFe:120,bA:130,aBs:20,aBe:80,mouth:3},
        Object.assign({},GD)])},

      /* ---------- SPRINT: BUSCAPÉ (escorrega de joelho e solta o buscapé rente ao chão) ---------- */
      buscape:{nome:'Buscapé',n:5,kf:1,kind:'dash',move:[180,220,160,80,0],dur:i=>[50,60,60,90,100][i],pose:A([
        {nowide:1,plant:0,lift:2,prop:'buscape',lit:2,lean:24,head:-8,lFh:60,lFk:-10,lBh:-40,lBk:-90,aFs:-30,aFe:10,bA:20,aBs:60,aBe:110,mouth:1,brow:1},
        {nowide:1,prop:'buscape',lit:3,tw:-0.4,vsy:0.88,lean:10,lFh:84,lFk:74,lBh:10,lBk:-100,aFs:40,aFe:60,bA:70,smear:2,sa:-30,aBs:20,aBe:60,mouth:2,brow:1},
        {nowide:1,tw:1,vsy:0.86,lean:20,hx:8,lFh:86,lFk:80,lBh:14,lBk:-104,aFs:80,aFe:84,bA:86,smear:3,sa:10,spark:1,aBs:-20,aBe:20,mouth:2},
        {nowide:1,tw:0.8,vsy:0.88,lean:14,hx:8,lFh:84,lFk:76,lBh:12,lBk:-100,aFs:90,aFe:118,bA:120,aBs:-10,aBe:40,mouth:3,brow:3},
        Object.assign({},GD)])},

      /* ---------- UNIQUE: BOMBA DE SÃO JOÃO (ajoelha, planta, acende e pula pra trás) ---------- */
      plantar:{nome:'Bomba de São João',n:6,kf:1,move:[0,0,0,0,-90,-30],dur:i=>[80,90,90,120,90,120][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:10,hx:-2,aFs:-40,aFe:-14,bA:-20,aBs:20,aBe:80,lFh:30,lBh:-24,brow:1,mouth:1},
        Object.assign({},KN,{prop:'bomba',vsy:0.92,lean:30,head:6,aFs:60,aFe:40,bA:60,aBs:40,aBe:90,brow:1}),
        Object.assign({},KN,{chao:'bomba',gx:26,lean:36,head:8,aFs:72,aFe:20,bA:10,aBs:44,aBe:80,mouth:1,brow:1}),
        Object.assign({},KN,{chao:'bomba',gx:26,lit:1,propB:'isqueiro',lean:32,head:6,aFs:40,aFe:84,bA:120,aBs:64,aBe:40,mouth:3,brow:3}),
        {nowide:1,plant:0,lift:5,lean:-10,hx:-6,head:-6,aFs:120,aFe:160,bA:170,aBs:80,aBe:140,lFh:40,lFk:-20,lBh:-20,lBk:-60,mouth:3,brow:3},
        {lean:4,hx:-2,aFs:90,aFe:96,bA:100,aBs:-20,aBe:40,mouth:3,brow:3}])},

      /* ---------- AIR: CHUVINHA (estrelinha varrendo pra baixo na diagonal) ---------- */
      airChuvinha:{nome:'Chuvinha',n:5,kf:1,dur:i=>[60,40,80,90,110][i],pose:A([
        {nowide:1,plant:0,prop:'estrela',lit:2,tw:-0.9,vsx:0.84,lean:-8,aFs:170,aFe:200,bA:210,aBs:60,aBe:110,lFh:100,lFk:10,lBh:30,lBk:-60,brow:1,mouth:1},
        {nowide:1,plant:0,prop:'estrela',lit:3,tw:0.3,lean:6,aFs:120,aFe:110,bA:110,smear:2,sa:200,aBs:20,aBe:70,lFh:96,lFk:10,lBh:26,lBk:-60,mouth:2},
        {nowide:1,plant:0,prop:'estrela',lit:4,tw:1,vsy:1.05,lean:22,head:-6,aFs:60,aFe:50,bA:46,smear:3,sa:190,aBs:-30,aBe:10,lFh:84,lFk:0,lBh:16,lBk:-66,mouth:2,brow:1},
        {nowide:1,plant:0,prop:'estrela',lit:2,tw:1,vsx:0.92,lean:18,aFs:40,aFe:30,bA:30,smear:1,sa:120,aBs:-20,aBe:20,lFh:88,lFk:4,lBh:20,lBk:-60,mouth:1},
        {nowide:1,plant:0,prop:'estrela',lit:1,lean:4,aFs:80,aFe:130,bA:140,aBs:40,aBe:100,lFh:96,lFk:10,lBh:30,lBk:-50}])},

      /* ---------- MERGULHO: POUSO DE TRAQUE (bomba acima da cabeça, crava no chão ao pousar) ---------- */
      traquePouso:{nome:'Pouso de traque',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.3,heavy:1,knock:1,around:40,reach:40,slam:1}},fxAt:{3:'dandara_explosao'},z:[24,20,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        {nowide:1,plant:0,prop:'bomba',lit:2,vsy:1.08,lean:-10,head:-8,aFs:170,aFe:182,bA:182,aBs:160,aBe:176,lFh:40,lFk:0,lBh:-10,lBk:-30,brow:1,mouth:1},
        {nowide:1,plant:0,prop:'bomba',lit:3,tw:-0.5,vsx:0.9,lean:20,aFs:110,aFe:70,bA:40,smear:2,sa:180,aBs:100,aBe:60,lFh:100,lFk:30,lBh:50,lBk:-20,mouth:2,brow:1},
        {nowide:1,plant:0,prop:'bomba',lit:4,tw:0.6,vsy:1.06,lean:34,head:-6,aFs:60,aFe:20,bA:0,smear:3,sa:140,aBs:56,aBe:16,lFh:70,lFk:0,lBh:20,lBk:-40,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:40,hx:6,head:-10,aFs:40,aFe:4,bA:0,aBs:36,aBe:0,impact:2,mouth:2,brow:2}),
        Object.assign({},GD,{vsy:1.04,mouth:3,brow:3})])},

      /* ---------- LAUNCH: TRAQUE DE RODINHA (rasteira de mão: a roda gira no chão e sobe embaixo do zumbi) ---------- */
      rodinha:{nome:'Traque de rodinha',n:6,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1,launch:1,hi:1,reach:44}},fxAt:{3:'dandara_rodinha'},move:[0,10,20,10,0,0],dur:i=>[80,60,60,120,100,110][i],pose:A([
        {prop:'rodinha',lit:1,tw:-0.9,vsx:0.84,vsy:0.86,lean:30,head:4,aFs:-20,aFe:-40,bA:-60,aBs:20,aBe:-6,lFh:66,lFk:-24,lBh:-6,lBk:-80,brow:1},
        {chao:'roda',gx:20,spin:1,tw:0.4,vsy:0.9,lean:34,aFs:70,aFe:80,bA:90,smear:2,sa:-20,aBs:10,aBe:-16,lFh:70,lFk:-28,lBh:-4,lBk:-84,mouth:2,brow:1},
        {chao:'roda',gx:30,spin:2,nowide:1,tw:0.6,lean:8,hx:4,aFs:120,aFe:150,bA:160,aBs:60,aBe:90,lFh:50,lFk:0,lBh:-24,lBk:-40,mouth:2},
        {roda:1,gx:30,rh:30,nowide:1,plant:0,lift:4,tw:1,vsy:1.1,lean:-10,head:-14,hx:6,aFs:168,aFe:176,bA:180,impact:2,aBs:150,aBe:170,lFh:20,lFk:4,lBh:-20,lBk:-30,mouth:2,brow:1},
        {roda:2,gx:30,rh:56,nowide:1,plant:0,lift:2,tw:0.8,vsx:0.92,lean:-12,hx:6,aFs:176,aFe:190,bA:196,smear:1,sa:120,aBs:160,aBe:180,lFh:30,lFk:6,lBh:-14,lBk:-36,mouth:3,brow:3},
        Object.assign({},GD,{mouth:3})])},

      /* ---------- AGARRÃO: AMARRA UMA BOMBA (pega, encosta a bomba, dá a volta com o pavio, aperta o nó, acende) ---------- */
      amarra:{nome:'Amarra uma bomba',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.4,held:1}},hold:[[24,0],[22,0],[20,0],[20,0],[19,1],[20,0],[22,0]],move:[50,20,0,0,0,0,0],dur:i=>[70,90,90,90,110,90,120][i],pose:A([
        {lean:18,hx:6,aFs:84,aFe:90,bA:92,aBs:60,aBe:90,lFh:50,lFk:6,lBh:-34,lBk:-40,mouth:1,brow:1},
        {propB:'bomba',vsy:0.95,lean:20,hx:8,aFs:82,aFe:110,bA:110,aBs:20,aBe:140,lFh:50,lFk:8,lBh:-36,brow:2},
        {prop:'bomba',tw:0.4,lean:22,hx:8,aFs:86,aFe:92,bA:94,aBs:80,aBe:96,lFh:52,lFk:8,lBh:-36,brow:2,mouth:1},
        {corda:1,tw:-0.5,vsx:0.9,lean:16,hx:6,aFs:120,aFe:160,bA:170,aBs:50,aBe:60,lFh:48,lFk:6,lBh:-34,brow:1},
        {corda:2,tw:0.6,vsy:0.94,lean:-6,hx:6,aFs:60,aFe:30,bA:30,aBs:110,aBe:170,impact:1,lFh:44,lFk:6,lBh:-36,lBk:-44,mouth:2,brow:2},
        {corda:1,tw:-0.4,vsx:0.92,lean:16,hx:6,aFs:116,aFe:150,bA:160,aBs:56,aBe:70,lFh:48,lFk:6,lBh:-34,brow:1},
        {propB:'isqueiro',spark:1,lean:14,hx:6,aFs:70,aFe:100,bA:110,aBs:80,aBe:110,lFh:48,lFk:6,lBh:-34,mouth:3,brow:3}])},
      // EMPURRA A BOMBA VIVA (→J): de quina, empurra o zumbi aceso com as duas mãos e tapa os ouvidos
      empurraBomba:{nome:'Empurra a bomba viva',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.6,reach:30}},hold:[[24,0],[20,0],[26,0],[34,0],[40,0],[40,0]],release:3,toss:{vx:190,vz:50},move:[0,-10,60,30,0,0],dur:i=>[80,90,40,110,100,160][i],pose:A([
        {spark:1,lean:20,hx:6,aFs:84,aFe:94,bA:96,aBs:80,aBe:92,lFh:48,lBh:-34,mouth:1,brow:1},
        {tw:-0.7,vsx:0.86,lean:-6,hx:-2,aFs:40,aFe:130,bA:140,aBs:44,aBe:126,lFh:30,lBh:-26,brow:1,mouth:1},
        {tw:0.4,lean:20,hx:8,aFs:86,aFe:96,bA:98,aBs:82,aBe:94,smear:2,sa:120,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2},
        {tw:1,vsy:1.04,lean:32,hx:16,head:-10,aFs:92,aFe:90,bA:90,aBs:88,aBe:88,impact:2,lFh:70,lFk:14,lBh:-50,lBk:-54,mouth:2,brow:1},
        {tw:0.8,vsx:0.92,lean:26,hx:16,aFs:90,aFe:84,bA:84,aBs:86,aBe:80,lFh:66,lFk:12,lBh:-48,lBk:-52,mouth:3},
        Object.assign({},EAR,{vsy:0.96,lean:-4,hx:6,lFh:40,lBh:-30,blink:1,mouth:3,brow:3})])},
      // JOGA PRA TRÁS (←J): põe o zumbi no ombro, gira de costas pra câmera e arremessa por cima da cabeça
      jogaTras:{nome:'Joga pra trás',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.6,reach:30,both:1}},hold:[[24,0],[16,10],[4,30],[-10,34],[-30,26],[-40,20]],release:4,toss:{vx:-200,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        {spark:1,lean:18,hx:6,aFs:84,aFe:94,bA:96,aBs:80,aBe:92,lFh:48,lBh:-34,mouth:1,brow:1},
        {vsy:0.9,lean:26,hx:4,aFs:140,aFe:160,bA:170,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2},
        {tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,bA:190,aBs:160,aBe:176,lFh:40,lBh:-30,brow:2,mouth:2},
        {vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,bA:210,aBs:170,aBe:190,lFh:36,lBh:-28,smear:2,sa:150,mouth:2},
        {vw:1,vsy:1.06,lean:-24,head:-8,aFs:204,aFe:224,bA:230,aBs:196,aBe:216,smear:3,sa:170,impact:1,lFh:30,lBh:-34,lBk:-50,mouth:2,brow:1},
        Object.assign({},EAR,{tw:-0.6,vsx:0.88,lean:4,blink:1,mouth:3,brow:3})])},

      /* ---------- ESQUIVA: FUMAÇA COLORIDA (estoura a bomba de fumaça no pé, some, reaparece com "tcharam") ---------- */
      fumaca:{nome:'Fumaça colorida',n:4,kf:1,kind:'dodge',fxAt:{1:'dandara_fumaca'},dur:i=>[50,110,90,90][i],pose:A([
        {fum:1,tw:-0.6,vsx:0.84,vsy:0.86,lean:20,aFs:40,aFe:10,bA:0,aBs:30,aBe:80,lFh:44,lFk:-10,lBh:-16,lBk:-60,brow:1,mouth:2},
        {fum:3,nowide:1,vsx:0.6,vsy:0.8,lean:30,head:8,aFs:60,aFe:120,aBs:60,aBe:120,lFh:80,lFk:-20,lBh:10,lBk:-90,blink:1},
        {fum:2,vsx:0.9,vsy:1.06,lean:-4,head:-6,aFs:130,aFe:160,bA:170,aBs:120,aBe:150,lFh:30,lBh:-24,mouth:3,brow:3},
        Object.assign({},GD,{fum:4})])},

      /* ---------- SPECIAL U: FOGOS DE ARTIFÍCIO (bateria no chão, acende, tapa o ouvido, os foguetes sobem) ---------- */
      spFogos:{nome:'Fogos de artifício',n:8,kf:1,dur:i=>[110,130,120,120,120,120,140,160][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:8,hx:-2,aFs:-20,aFe:20,bA:30,aBs:-30,aBe:10,lFh:30,lBh:-24,brow:1,mouth:1},
        Object.assign({},KN,{chao:'caixa',gx:24,vsy:0.92,lean:34,head:6,aFs:60,aFe:30,bA:20,aBs:56,aBe:26,brow:1}),
        Object.assign({},KN,{chao:'caixa',gx:24,lit:1,propB:'isqueiro',lean:30,head:4,aFs:40,aFe:100,bA:120,aBs:70,aBe:40,mouth:3,brow:3}),
        Object.assign({},EAR,{chao:'caixa',gx:24,lit:3,vsy:0.96,lean:-6,hx:-6,lFh:30,lBh:-24,blink:1,mouth:3,brow:3}),
        {chao:'caixa',gx:24,rojoes:1,vsy:1.04,lean:-10,hx:-4,head:-14,aFs:160,aFe:170,bA:176,aBs:30,aBe:120,lFh:30,lBh:-26,mouth:2,brow:3},
        {chao:'caixa',gx:24,rojoes:2,nowide:1,plant:0,lift:6,lean:-8,hx:-4,head:-12,aFs:170,aFe:180,bA:184,aBs:166,aBe:176,lFh:40,lFk:-30,lBh:-20,lBk:-60,mouth:3,brow:3},
        {chao:'caixa',gx:24,rojoes:3,tw:0.4,lean:10,hx:-2,head:-4,aFs:96,aFe:100,bA:104,aBs:20,aBe:70,lFh:40,lBh:-30,mouth:3,brow:1},
        Object.assign({},GD,{mouth:3})])},

      /* ---------- SPECIAL I: QUADRILHA! (duas estrelinhas, rodopio de quadrilha com a saia aberta; o anel de fogos nasce no 3) ---------- */
      spQuadrilha:{nome:'Quadrilha!',n:6,kf:1,fxAt:{3:'dandara_anel'},dur:i=>[100,100,90,140,110,160][i],pose:A([
        {prop:'estrela',propB:'estrela',lit:1,lean:4,aFs:60,aFe:130,bA:150,aBs:56,aBe:140,lFh:30,lBh:-24,brow:1,mouth:1},
        {prop:'estrela',propB:'estrela',lit:2,saia:1,tw:-0.6,vsx:0.86,lean:-2,aFs:120,aFe:150,bA:160,aBs:120,aBe:150,lFh:30,lBh:-26,mouth:3,brow:1},
        {prop:'estrela',propB:'estrela',lit:3,saia:2,vw:1,vsx:0.8,lean:2,aFs:92,aFe:92,bA:92,smear:2,sa:-40,aBs:-88,aBe:-88,lFh:26,lFk:10,lBh:-30,lBk:-30,mouth:3},
        {prop:'estrela',propB:'estrela',lit:4,saia:2,tw:1,vsy:1.06,lean:-6,head:-8,aFs:160,aFe:170,bA:176,smear:3,sa:40,aBs:150,aBe:170,lFh:30,lBh:-24,mouth:3,brow:3},
        {prop:'estrela',propB:'estrela',lit:3,saia:1,tw:-1,vsx:0.84,lean:-4,aFs:130,aFe:150,bA:160,smear:1,sa:120,aBs:140,aBe:160,lFh:30,lBh:-24,mouth:3},
        {prop:'estrela',lit:2,lean:2,aFs:150,aFe:170,bA:176,aBs:-24,aBe:40,lFh:26,lBh:-26,mouth:3,brow:3}])},

      /* ---------- SPECIAL O: BALÃO DE SÃO JOÃO (abre, acende a bucha, solta; o balão some no céu e despeja fogos) ---------- */
      spBalao:{nome:'Balão de São João',n:10,kf:1,dur:i=>[130,120,120,120,110,140,160,140,140,200][i],pose:A([
        Object.assign({},KN,{balao:1,lean:20,head:4,aFs:60,aFe:100,aBs:56,aBe:96,brow:1}),
        {balao:2,vsy:1.02,lean:-4,head:-8,aFs:140,aFe:160,aBs:136,aBe:156,lFh:28,lBh:-24,brow:1,mouth:1},
        {balao:3,propB:'isqueiro',lean:-4,head:-12,aFs:160,aFe:172,aBs:150,aBe:170,lFh:28,lBh:-24,mouth:1,brow:1},
        {balao:3,vsy:1.08,lean:-8,head:-14,aFs:170,aFe:176,aBs:166,aBe:174,lFh:26,lBh:-22,mouth:3,brow:3},
        {balao:4,nowide:1,plant:0,lift:3,vsy:1.1,lean:-10,head:-16,aFs:176,aFe:186,aBs:170,aBe:182,lFh:30,lFk:-10,lBh:-20,lBk:-40,mouth:2,brow:3},
        {balao:5,lua:1,lean:-12,head:-18,aFs:40,aFe:150,aBs:44,aBe:150,lFh:28,lBh:-24,mouth:3,brow:3},
        {balao:6,lua:1,lean:-10,head:-16,aFs:170,aFe:176,bA:180,aBs:30,aBe:150,lFh:30,lBh:-26,mouth:2,brow:3},
        {chuva:1,saia:1,tw:-0.6,vsx:0.88,lean:4,aFs:120,aFe:160,aBs:100,aBe:150,lFh:30,lBh:-24,mouth:3,brow:3},
        {chuva:2,saia:1,tw:0.6,lean:6,aFs:150,aFe:170,aBs:60,aBe:110,lFh:30,lBh:-24,mouth:3,blink:1},
        {lean:-2,aFs:126,aFe:206,aBs:-20,aBe:40,lFh:28,lBh:-26,mouth:3,brow:3}])},
    };
  }
  return {anims};
})();
