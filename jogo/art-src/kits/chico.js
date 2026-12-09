/* CHICO_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Seu Chico (rig AGRI, hub/agri.js). DESIGN-ELENCO.md 2.12 e src/data/elenco/chico.ts.
   Silhueta: velho sertanejo firme, chapéu de couro, base larga e plantada; a enxada de cabo longo manda — golpes
   longos e varridos, sempre com o peso do corpo atrás da ferramenta (ele trabalha a terra, não luta de mão).
   Ritmo: pesado e espaçado (antecipação longa e clara, ativo curto, follow-through que passa do ponto e volta devagar).
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto esticado (vsy>1) ou
   socado no chão (vsy<1), quadro de costas (vw:1) nos giros grandes, squash no apoio.
   Campos extras de pose lidos pelo frame() do AGRI:
     tool: 0 enxada · 1 foice (giant:1 = foice lunar gigante; lua:1 = lâmina/rastro vermelho-lua) ·
           2 mãos livres (enxada presa nas costas) · 3 espantalho nas mãos (estaca em pé, pé da estaca 30 abaixo da mão)
     pump:1 jerimum na mão da frente · seed:1..3 punhado de milho abrindo em leque · scare:2 espantalho fincado à frente
     op:1 mão da frente aberta · fx:1..4 terra/raiz brotando na ponta (dirtFX do rig) · impact:1|2 estrela na ponta
   Campos de anim (motor): hits/hitsx (iguais a chico.ts), z (altura px lógicos), move (px/s), grab/hold/release/toss,
     fxAt {quadro: 'chico_*'} = FX grande do fx.js que o motor solta naquele quadro; spawnAt = quadro em que a mão solta o
     projétil (jerimum/milho: o motor usa o spawn do chico.ts com sprite chico_jerimum / chico_pipoca). Todas kf:1. */
const CHICO_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1}; // ajoelhado (cravou a ferramenta)
    const CR={lFh:66,lFk:-24,lBh:-6,lBk:-80};          // agachado firme
    const RA={nowide:1,plant:0,lift:2,lFh:60,lFk:-10,lBh:-40,lBk:-90}, RB={nowide:1,plant:0,lift:3,lFh:-20,lFk:-70,lBh:50,lBk:-4}; // passadas de corrida
    const TUCK={nowide:1,plant:0,lFh:100,lFk:10,lBh:20,lBk:-60};
    const HOLD=(o)=>Object.assign({tw:-0.6,vsx:0.88,lean:-6,hx:-2,aFs:150,aFe:190,bA:226,lFh:34,lFk:4,lBh:-30,lBk:-40,brow:2},o);
    return {
      /* ---------- BASIC (J×4): varrida · enxadada · cutucada · enxadada de baixo ---------- */
      // 1 VARRIDA LONGA: enxada lá atrás, rente ao chão, varre pra frente na altura da canela e passa do ponto
      cVarrida:{nome:'Varrida longa',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.9,reach:64}},move:[0,20,40,30,10,0],dur:i=>[110,50,40,110,100,120][i],pose:A([
        {tw:-0.9,vsx:0.86,lean:-4,hx:-4,aFs:-40,aFe:-14,bA:-84,lFh:30,lFk:4,lBh:-28,lBk:-40,brow:1,mouth:1},
        {tw:-0.2,lean:12,hx:2,aFs:14,aFe:30,bA:-6,smear:2,sa:-90,lFh:44,lFk:6,lBh:-34,lBk:-44,brow:1},
        {tw:0.5,lean:26,hx:8,aFs:56,aFe:66,bA:58,smear:3,sa:-70,lFh:60,lFk:10,lBh:-42,lBk:-50,mouth:2,brow:1},
        {tw:1,vsy:1.04,lean:32,hx:14,head:-8,aFs:76,aFe:84,bA:88,smear:3,sa:-20,impact:1,lFh:68,lFk:12,lBh:-48,lBk:-54,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:20,hx:13,aFs:120,aFe:142,bA:152,smear:1,sa:80,lFh:64,lFk:12,lBh:-46,lBk:-52,mouth:1},
        {lean:12,hx:4,aFs:60,aFe:84,bA:140}])},
      // 2 ENXADADA POR CIMA: na ponta do pé com a enxada acima da cabeça, desce e crava (squash, terra voa)
      cEnxadada:{nome:'Enxadada por cima',n:6,kf:1,hits:{4:1},hitsx:{4:{m:0.9,reach:60}},move:[0,0,20,40,10,0],dur:i=>[100,70,40,40,130,120][i],pose:A([
        {vsy:1.05,lean:-12,head:-8,aFs:160,aFe:190,bA:220,lFh:22,lFk:0,lBh:-18,lBk:-26,brow:1,mouth:1},
        {tw:-0.7,vsx:0.86,vsy:1.07,lean:-18,head:-10,aFs:172,aFe:204,bA:238,lFh:20,lFk:0,lBh:-16,lBk:-24,brow:1,mouth:1},
        {tw:0.3,lean:14,hx:6,aFs:132,aFe:124,bA:122,smear:3,sa:238,lFh:40,lFk:6,lBh:-30,lBk:-40,mouth:2},
        {tw:0.8,lean:30,hx:11,aFs:98,aFe:82,bA:74,smear:3,sa:180,lFh:60,lFk:8,lBh:-40,lBk:-52,mouth:2,brow:1},
        {tw:1,vsy:0.88,lean:42,hx:14,head:-12,aFs:80,aFe:60,bA:40,impact:2,fx:1,lFh:72,lFk:-10,lBh:-26,lBk:-70,mouth:2,brow:1},
        {tw:0.6,vsy:0.95,lean:24,hx:8,aFs:60,aFe:80,bA:110,fx:2,lFh:56,lFk:-4,lBh:-30,lBk:-60}])},
      // 3 CUTUCADA DE CABO: puxa a enxada pra trás de quina e estoca reta, corpo todo esticado (o maior alcance do combo)
      cCutucada:{nome:'Cutucada de cabo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,reach:72}},move:[0,60,160,0,-30],dur:i=>[110,40,40,140,120][i],pose:A([
        {tw:-0.9,vsx:0.84,lean:-6,hx:-6,aFs:36,aFe:70,bA:96,lFh:30,lFk:2,lBh:-24,lBk:-34,brow:1,mouth:1},
        {tw:0.4,lean:20,hx:10,aFs:84,aFe:90,bA:92,smear:1,sa:100,lFh:70,lFk:16,lBh:-50,lBk:-56,mouth:2,brow:1},
        {tw:1,vsy:1.03,lean:30,hx:22,head:-10,aFs:92,aFe:92,bA:92,impact:1,lFh:84,lFk:24,lBh:-58,lBk:-60,mouth:2,brow:1},
        {tw:1,vsx:0.94,lean:26,hx:20,head:-6,aFs:90,aFe:94,bA:100,lFh:82,lFk:22,lBh:-56,lBk:-58,mouth:1},
        {lean:10,hx:8,aFs:60,aFe:84,bA:130}])},
      // 4 ENXADADA DE BAIXO (lança): agacha raspando a lâmina no chão e sobe o corpo inteiro, enxada aponta pro céu
      cLevanta:{nome:'Enxadada de baixo (lança)',n:7,kf:1,hits:{4:1},hitsx:{4:{m:1.5,launch:1,reach:58}},move:[0,0,30,40,20,0,0],dur:i=>[80,60,60,40,130,120,140][i],pose:A([
        Object.assign({},CR,{vsy:0.88,lean:30,aFs:40,aFe:30,bA:20,brow:1}),
        Object.assign({},CR,{tw:-0.8,vsx:0.86,vsy:0.84,lean:36,aFs:10,aFe:-10,bA:-40,lFh:76,lFk:-30,lBh:0,lBk:-90,brow:1,mouth:1}),
        Object.assign({},CR,{vsy:0.92,lean:26,aFs:40,aFe:40,bA:20,smear:2,sa:-60,fx:1,mouth:2}),
        {nowide:1,tw:0.5,vsy:1.04,lean:6,hx:4,aFs:100,aFe:110,bA:120,smear:3,sa:0,lFh:50,lFk:0,lBh:-24,lBk:-40,mouth:2},
        {nowide:1,plant:0,lift:6,tw:1,vsy:1.12,lean:-14,head:-12,hx:6,aFs:166,aFe:176,bA:184,smear:3,sa:60,impact:2,lFh:24,lFk:4,lBh:-20,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,lift:4,tw:0.8,vsx:0.92,lean:-18,aFs:176,aFe:196,bA:214,lFh:36,lFk:8,lBh:-14,lBk:-36,mouth:1},
        {vsy:0.92,lean:16,hx:2,aFs:60,aFe:84,bA:140,lFh:50,lFk:-10,lBh:-16,lBk:-60}])},
      /* ---------- CHARGE: CAPINA (segura: enxada atrás do ombro tremendo; solta: três enxadadas avançando) ---------- */
      cCapinaHold:{nome:'Capina: carregando',n:4,kf:1,loop:1,dur:()=>80,pose:A([
        HOLD({mouth:1}), HOLD({aFs:152,aFe:193,bA:230,lean:-7,hx:-3,mouth:2}), HOLD({aFs:149,aFe:189,bA:225,mouth:1}), HOLD({aFs:153,aFe:194,bA:231,lean:-8,hx:-3,mouth:2})])},
      cCapina:{nome:'Capina (três enxadadas)',n:10,kf:1,hits:{2:1,5:2,8:3},hitsx:{2:{m:0.9,reach:64},5:{m:0.9,reach:64},8:{m:0.9,knock:1,reach:64}},move:[0,60,20,80,60,20,80,60,20,0],dur:i=>[80,50,90,80,50,90,80,50,140,140][i],pose:A([
        {vsy:1.04,lean:-12,aFs:166,aFe:196,bA:230,lFh:30,lFk:2,lBh:-26,lBk:-36,brow:1,mouth:1},
        {tw:0.4,lean:18,hx:6,aFs:112,aFe:102,bA:100,smear:3,sa:230,lFh:50,lFk:8,lBh:-36,lBk:-46,mouth:2},
        {tw:1,vsy:0.9,lean:38,hx:12,head:-10,aFs:78,aFe:58,bA:36,impact:1,fx:1,lFh:64,lFk:-6,lBh:-30,lBk:-64,mouth:2,brow:1},
        {tw:-0.5,vsx:0.9,vsy:1.03,lean:-8,hx:8,aFs:160,aFe:190,bA:224,lFh:20,lFk:0,lBh:-40,lBk:-50,brow:1,mouth:1},
        {tw:0.4,lean:20,hx:10,aFs:110,aFe:100,bA:98,smear:3,sa:224,lFh:56,lFk:8,lBh:-30,lBk:-46,mouth:2},
        {tw:1,vsy:0.9,lean:40,hx:14,head:-10,aFs:76,aFe:56,bA:34,impact:1,fx:2,lFh:66,lFk:-8,lBh:-28,lBk:-66,mouth:2,brow:1},
        {tw:-1,vsx:0.8,vsy:1.06,lean:-16,hx:6,head:-8,aFs:172,aFe:206,bA:240,lFh:30,lFk:0,lBh:-34,lBk:-44,brow:2,mouth:2},
        {tw:0.5,lean:22,hx:10,aFs:116,aFe:104,bA:100,smear:3,sa:240,lFh:58,lFk:8,lBh:-36,lBk:-48,mouth:2},
        Object.assign({},KN,{tw:1,vsy:0.86,lean:44,hx:14,head:-12,aFs:72,aFe:50,bA:24,impact:2,fx:3,mouth:2,brow:1}),
        {lean:16,hx:6,aFs:60,aFe:84,bA:130,fx:4}])},
      /* ---------- SPRINT: ARADO (crava a lâmina e corre empurrando, abrindo um sulco; no fim arranca jogando terra) ---------- */
      arado:{nome:'Arado',n:6,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:0.5,knock:1,reach:60}},fxAt:{1:'chico_sulco'},move:[60,220,240,220,240,80],dur:i=>[60,80,80,80,80,150][i],pose:A([
        {tw:-0.7,vsx:0.86,vsy:1.04,lean:10,aFs:150,aFe:190,bA:220,lFh:40,lFk:4,lBh:-30,lBk:-50,brow:1,mouth:1},
        Object.assign({},RA,{lean:34,head:-10,aFs:70,aFe:50,bA:36,impact:1,fx:1,mouth:2,brow:1}),
        Object.assign({},RB,{lean:36,head:-10,aFs:68,aFe:48,bA:34,fx:2,mouth:2,brow:1}),
        Object.assign({},RA,{lean:34,head:-10,aFs:70,aFe:50,bA:36,fx:3,mouth:2,brow:1}),
        Object.assign({},RB,{lean:36,head:-10,aFs:68,aFe:48,bA:34,fx:2,mouth:2,brow:1}),
        {tw:1,vsy:1.05,lean:8,hx:6,aFs:124,aFe:150,bA:172,smear:2,sa:40,fx:4,lFh:56,lFk:10,lBh:-40,lBk:-50,mouth:2}])},
      /* ---------- UNIQUE: JERIMUM! (enxada nas costas, pega a abóbora, arremesso por cima em parábola) ---------- */
      jerimum:{nome:'Jerimum!',n:6,kf:1,spawnAt:3,dur:i=>[80,90,40,60,110,130][i],pose:A([
        {tool:2,two:0,pump:1,lean:8,head:4,aFs:30,aFe:70,aBs:20,aBe:60,lFh:26,lBh:-24,brow:1,mouth:1},
        {tool:2,two:0,pump:1,tw:-1,vsx:0.84,vsy:1.04,lean:-16,hx:-4,head:-6,aFs:200,aFe:232,aBs:80,aBe:96,lFh:22,lFk:2,lBh:-32,lBk:-40,brow:1,mouth:1},
        {tool:2,two:0,pump:1,tw:0.3,lean:10,hx:4,aFs:150,aFe:150,aBs:40,aBe:70,smear:2,sa:220,lFh:44,lFk:6,lBh:-38,lBk:-46,mouth:2},
        {tool:2,two:0,op:1,tw:1,vsy:1.04,lean:26,hx:10,head:-8,aFs:110,aFe:120,aBs:-20,aBe:10,smear:3,sa:190,lFh:62,lFk:12,lBh:-46,lBk:-50,mouth:2,brow:1},
        {tool:2,two:0,op:1,tw:1,vsx:0.92,lean:30,hx:12,aFs:60,aFe:50,aBs:-40,aBe:-10,lFh:64,lFk:12,lBh:-48,lBk:-52,mouth:3},
        {tool:2,two:0,lean:8,hx:4,aFs:40,aFe:90,aBs:30,aBe:70,mouth:3,brow:3}])},
      /* ---------- AIR: ENXADADA AÉREA (diagonal pra baixo, pega rastejante) ---------- */
      airEnxada:{nome:'Enxadada aérea',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.1,air:1,spike:1,reach:50}},dur:i=>[60,40,90,90,110][i],pose:A([
        Object.assign({},TUCK,{tw:-0.9,vsx:0.86,lean:-14,head:-6,aFs:170,aFe:200,bA:236,brow:1,mouth:1}),
        Object.assign({},TUCK,{tw:0.3,lean:10,aFs:120,aFe:110,bA:100,smear:3,sa:236,mouth:2}),
        Object.assign({},TUCK,{tw:1,vsy:1.06,lean:30,hx:6,head:-10,aFs:70,aFe:50,bA:20,impact:1,lFh:80,lFk:-6,lBh:10,lBk:-70,mouth:2,brow:1}),
        Object.assign({},TUCK,{tw:0.8,lean:24,aFs:66,aFe:46,bA:16,lFh:84,lFk:0,lBh:16,lBk:-60,mouth:1}),
        Object.assign({},TUCK,{lean:4,aFs:90,aFe:120,bA:160,lFh:96,lBh:30,lBk:-50})])},
      /* ---------- MERGULHO: FINCADA (sobe com a enxada em pé, cai ajoelhado e crava; a terra racha e brota raiz) ---------- */
      cFincada:{nome:'Fincada',n:7,kf:1,kind:'dive',hits:{5:1},hitsx:{5:{m:1.6,heavy:1,knock:1,around:46,reach:46,slam:1}},fxAt:{5:'chico_raiz'},z:[0,14,30,34,16,0,0],move:[0,40,50,40,20,0,0],dur:i=>[90,70,90,50,40,170,140][i],pose:A([
        Object.assign({},CR,{vsy:0.86,lean:24,aFs:60,aFe:90,bA:150,brow:1}),
        {nowide:1,plant:0,vsy:1.1,lean:-10,head:-8,aFs:170,aFe:186,bA:200,lFh:20,lFk:0,lBh:-20,lBk:-26,mouth:1,brow:1},
        {nowide:1,plant:0,tw:-0.6,vsx:0.88,lean:-16,aFs:176,aFe:206,bA:236,lFh:110,lFk:20,lBh:70,lBk:-30,mouth:1,brow:1},
        {nowide:1,plant:0,tw:0.5,vsy:1.06,lean:20,hx:6,aFs:120,aFe:110,bA:100,smear:3,sa:236,lFh:80,lFk:10,lBh:30,lBk:-40,mouth:2},
        {nowide:1,plant:0,tw:0.8,lean:34,hx:8,aFs:84,aFe:70,bA:50,smear:2,sa:140,lFh:70,lFk:0,lBh:0,lBk:-50,mouth:2},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:44,hx:12,head:-12,aFs:70,aFe:50,bA:14,impact:2,fx:3,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.8,vsy:0.94,lean:36,hx:12,head:-6,aFs:66,aFe:50,bA:16,fx:4,mouth:1})])},
      /* ---------- LAUNCH: TERRA PRA CIMA (finca a lâmina, faz alavanca e arranca um torrão pro alto) ---------- */
      cTerra:{nome:'Terra pra cima',n:7,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1.3,launch:1,reach:50}},fxAt:{3:'chico_raiz'},move:[0,30,0,10,0,0,0],dur:i=>[90,60,60,40,130,110,120][i],pose:A([
        {tw:-0.8,vsx:0.86,vsy:1.04,lean:6,aFs:140,aFe:170,bA:200,lFh:30,lFk:2,lBh:-26,lBk:-36,brow:1,mouth:1},
        {tw:0.6,lean:36,hx:10,aFs:80,aFe:60,bA:36,impact:1,fx:1,lFh:64,lFk:10,lBh:-40,lBk:-50,mouth:2,brow:1},
        {tw:0.8,vsy:0.88,lean:30,hx:8,aFs:60,aFe:30,bA:20,fx:2,lFh:70,lFk:-14,lBh:-24,lBk:-72,mouth:2,brow:2},
        {nowide:1,tw:1,vsy:1.1,lean:-16,hx:2,head:-12,aFs:140,aFe:160,bA:200,smear:3,sa:30,impact:2,fx:4,lFh:30,lFk:4,lBh:-30,lBk:-40,mouth:2,brow:1},
        {nowide:1,tw:0.8,vsx:0.92,lean:-20,aFs:166,aFe:190,bA:222,fx:4,lFh:30,lFk:4,lBh:-30,lBk:-40,mouth:1},
        {lean:0,aFs:120,aFe:140,bA:170,lFh:40,lBh:-34},
        {lean:10,hx:2,aFs:60,aFe:84,bA:140}])},
      /* ---------- AGARRÃO: PLANTAR (engancha o pescoço com a enxada e soca o zumbi na terra até a cintura) ---------- */
      plantarZumbi:{nome:'Plantar',n:7,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.6,held:1}},fxAt:{4:'chico_raiz'},hold:[[28,0],[22,0],[20,4],[20,2],[20,0],[20,0],[20,0]],move:[40,10,0,0,0,0,0],dur:i=>[80,100,110,50,130,120,150][i],pose:A([
        {tw:0.4,lean:18,hx:6,aFs:100,aFe:110,bA:112,lFh:50,lFk:8,lBh:-36,lBk:-46,mouth:1,brow:1},
        {tw:-0.5,vsx:0.9,lean:-4,aFs:80,aFe:122,bA:150,lFh:36,lFk:4,lBh:-30,lBk:-40,brow:2,mouth:1},
        {vsy:1.05,lean:-6,head:-8,aFs:150,aFe:170,bA:96,lFh:30,lFk:2,lBh:-28,lBk:-36,brow:2,mouth:2},
        {tw:0.4,lean:24,hx:6,aFs:110,aFe:100,bA:92,smear:2,sa:150,lFh:56,lFk:6,lBh:-34,lBk:-50,mouth:2},
        {tw:1,vsy:0.86,lean:42,hx:10,head:-10,aFs:76,aFe:70,bA:92,impact:2,fx:2,lFh:76,lFk:-20,lBh:-20,lBk:-80,mouth:2,brow:2},
        {tw:0.8,vsy:0.92,lean:36,hx:10,aFs:72,aFe:66,bA:90,fx:3,lFh:74,lFk:-18,lBh:-22,lBk:-78,mouth:1,brow:2},
        {lean:-4,aFs:60,aFe:90,bA:160,fx:4,mouth:3,brow:3}])},
      // SOCA (golpe no plantado): pancadinha seca de enxada na cabeça de quem está enterrado
      cSoca:{nome:'Soca a terra',n:5,kf:1,kind:'grab',hits:{2:1},hitsx:{2:{m:0.6,held:1}},hold:[[20,0],[20,0],[20,0],[20,0],[20,0]],dur:i=>[90,40,60,100,110][i],pose:A([
        {tw:-0.6,vsx:0.88,lean:-6,aFs:140,aFe:170,bA:200,brow:2,mouth:1},
        {tw:0.4,lean:14,hx:4,aFs:110,aFe:100,bA:110,smear:2,sa:200,mouth:2},
        {tw:1,vsy:0.9,lean:30,hx:8,aFs:84,aFe:70,bA:60,impact:1,fx:1,mouth:2,brow:1},
        {tw:0.8,lean:26,hx:8,aFs:80,aFe:70,bA:64,brow:2},
        {lean:10,aFs:60,aFe:84,bA:130}])},
      // →J ARREMESSO DE VARA: engancha por trás e cata-pulta o zumbi pra frente por baixo
      cArremesso:{nome:'Arremesso de vara',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:1,knock:1,reach:30}},hold:[[22,0],[-12,6],[18,22],[40,40],[44,42],[44,42]],release:3,toss:{vx:220,vz:90},move:[0,-10,40,30,0,0],dur:i=>[80,100,40,120,110,120][i],pose:A([
        {lean:20,hx:4,aFs:60,aFe:40,bA:40,lFh:50,lFk:6,lBh:-36,lBk:-46,brow:1,mouth:1},
        {tw:-0.8,vsx:0.86,vsy:0.92,lean:-10,hx:-4,aFs:-20,aFe:-40,bA:-60,lFh:30,lFk:-4,lBh:-30,lBk:-56,brow:2,mouth:2},
        {tw:0.4,lean:12,hx:6,aFs:60,aFe:80,bA:90,smear:3,sa:-60,lFh:52,lFk:8,lBh:-40,lBk:-50,mouth:2},
        {tw:1,vsy:1.06,lean:20,hx:10,head:-8,aFs:130,aFe:150,bA:160,smear:3,sa:60,impact:1,lFh:66,lFk:12,lBh:-48,lBk:-54,mouth:2,brow:1},
        {tw:1,vsx:0.92,lean:16,hx:10,aFs:150,aFe:172,bA:196,lFh:64,lFk:12,lBh:-46,lBk:-52,mouth:3},
        {lean:8,hx:4,aFs:60,aFe:84,bA:140}])},
      // ←J POR CIMA DO OMBRO: espeta como fardo de capim, ergue acima da cabeça, vira de costas e joga pra trás
      cPorCima:{nome:'Por cima do ombro',n:7,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:1.2,knock:1,reach:30}},hold:[[22,0],[18,4],[10,30],[-4,48],[-22,40],[-32,30],[-32,30]],release:4,toss:{vx:-200,vz:110},dur:i=>[80,110,90,80,50,130,130][i],pose:A([
        {vsy:0.92,lean:22,hx:4,aFs:70,aFe:50,bA:50,lFh:56,lFk:-4,lBh:-30,lBk:-60,brow:1,mouth:1},
        {vsy:0.86,lean:30,hx:4,aFs:60,aFe:40,bA:60,lFh:66,lFk:-20,lBh:-20,lBk:-76,brow:2,mouth:2},
        {tw:0.2,vsy:1.04,lean:0,aFs:140,aFe:160,bA:170,lFh:40,lFk:2,lBh:-30,lBk:-44,brow:2,mouth:2},
        {tw:-0.5,vsx:0.9,vsy:1.08,lean:-20,head:-14,aFs:176,aFe:196,bA:214,lFh:30,lFk:2,lBh:-28,lBk:-40,mouth:2,brow:1},
        {vw:1,vsx:0.86,lean:-26,head:-10,aFs:190,aFe:220,bA:250,smear:3,sa:170,lFh:34,lFk:4,lBh:-30,lBk:-44,mouth:2},
        {vw:1,vsx:0.92,lean:-10,aFs:150,aFe:180,bA:220,lFh:36,lBh:-30},
        {lean:8,aFs:60,aFe:84,bA:140}])},
      /* ---------- ESQUIVA: SALTO DE VARA (finca a enxada na frente e salta pra trás pendurado no cabo) ---------- */
      saltoVara:{nome:'Salto de vara',n:6,kf:1,kind:'dodge',z:[0,10,24,26,8,0],dur:i=>[50,60,70,60,90,100][i],pose:A([
        Object.assign({},CR,{vsy:0.88,lean:20,aFs:100,aFe:90,bA:30,brow:1,mouth:1}),
        {nowide:1,plant:0,vsy:1.08,lean:-14,head:-8,aFs:150,aFe:160,bA:30,lFh:30,lFk:20,lBh:-40,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,rot:-24,tw:-0.6,vsx:0.88,lean:-20,head:-6,aFs:160,aFe:170,bA:44,lFh:-50,lFk:-80,lBh:-64,lBk:-96,mouth:2},
        {nowide:1,plant:0,rot:-10,lean:-8,aFs:120,aFe:150,bA:170,smear:2,sa:40,lFh:100,lFk:20,lBh:80,lBk:-10,mouth:1},
        Object.assign({},CR,{vsy:0.86,lean:24,aFs:60,aFe:80,bA:140,brow:1}),
        {lean:10,aFs:58,aFe:82,bA:144}])},
      /* ---------- SPECIAL U: CHUVA DE MILHO (punhado do bolso em leque; estala os dedos e vira pipoca) ---------- */
      spMilho:{nome:'Chuva de milho',n:7,kf:1,fxAt:{3:'chico_milho'},spawnAt:3,dur:i=>[150,120,60,80,140,160,180][i],pose:A([
        {tool:2,two:0,lean:10,head:6,aFs:-10,aFe:30,aBs:20,aBe:60,lFh:26,lBh:-24,brow:1},
        {tool:2,two:0,tw:-1,vsx:0.84,lean:-14,hx:-4,head:-4,aFs:200,aFe:222,aBs:70,aBe:90,lFh:22,lFk:2,lBh:-32,lBk:-40,brow:1,mouth:1},
        {tool:2,two:0,tw:0.4,lean:14,hx:4,aFs:140,aFe:132,aBs:40,aBe:70,smear:2,sa:220,seed:1,lFh:44,lBh:-38,mouth:2},
        {tool:2,two:0,op:1,tw:1,lean:24,hx:8,aFs:110,aFe:112,aBs:-20,aBe:10,smear:3,sa:180,seed:2,lFh:60,lFk:10,lBh:-44,lBk:-50,mouth:2,brow:1},
        {tool:2,two:0,op:1,tw:1,vsx:0.94,lean:20,hx:8,aFs:100,aFe:96,aBs:-30,aBe:0,seed:3,lFh:60,lFk:10,lBh:-44,lBk:-50,mouth:1},
        {tool:2,two:0,op:1,vsy:1.06,lean:-6,head:-8,aFs:150,aFe:162,aBs:150,aBe:160,lFh:30,lBh:-28,mouth:3,brow:3},
        {tool:2,two:0,lean:4,aFs:40,aFe:160,aBs:20,aBe:60,mouth:3,brow:3,blink:2}])},
      /* ---------- SPECIAL I: ESPANTALHO (ergue o espantalho e finca na frente; bate a poeira das mãos) ---------- */
      spEspantalho:{nome:'Espantalho',n:6,kf:1,fxAt:{2:'bounceDust'},dur:i=>[150,140,60,140,130,160][i],pose:A([
        {tool:3,lean:8,aFs:70,aFe:110,bA:180,lFh:30,lBh:-28,brow:1,mouth:1},
        {tool:3,tw:-0.6,vsx:0.88,vsy:1.06,lean:-10,head:-10,aFs:160,aFe:170,bA:180,lFh:24,lFk:2,lBh:-22,lBk:-30,brow:1,mouth:2},
        Object.assign({},CR,{tool:3,tw:0.6,vsy:0.88,lean:26,hx:8,head:-8,aFs:84,aFe:74,bA:180,impact:2,fx:2,mouth:2,brow:1}),
        {tool:2,two:0,scare:2,op:1,lean:20,hx:4,aFs:70,aFe:80,aBs:60,aBe:80,fx:3,mouth:1},
        {tool:2,two:0,scare:2,op:1,lean:4,aFs:50,aFe:140,aBs:40,aBe:120,mouth:3},
        {tool:2,two:0,scare:2,op:1,lean:-4,aFs:90,aFe:90,aBs:-10,aBe:40,mouth:3,brow:3}])},
      /* ---------- SPECIAL O: COLHEITA (ergue a foice lunar pra lua, gira de costas e corta a faixa inteira em meia-lua) ---------- */
      spColheita:{nome:'Colheita',n:10,kf:1,hits:{6:1},hitsx:{6:{m:3.2,heavy:1,both:1,reach:384}},fxAt:{6:'chico_foice'},dur:i=>[140,120,90,70,50,40,60,140,120,240][i],pose:A([
        {tool:1,giant:1,lua:1,vsy:1.06,lean:-6,head:-14,aFs:150,aFe:160,bA:140,lFh:26,lBh:-24,mouth:3,brow:3},
        {tool:1,giant:1,lua:1,vsy:1.08,lean:-8,head:-16,aFs:156,aFe:166,bA:146,impact:1,lFh:26,lBh:-24,mouth:2,brow:1},
        {tool:1,giant:1,lua:1,tw:-1,vsx:0.8,lean:-10,hx:-4,aFs:200,aFe:230,bA:260,lFh:50,lFk:4,lBh:-40,lBk:-50,brow:1,mouth:1},
        {tool:1,giant:1,lua:1,vw:1,vsx:0.8,lean:10,aFs:-50,aFe:-30,bA:-80,lFh:56,lFk:6,lBh:-44,lBk:-54,brow:1},
        {tool:1,giant:1,lua:1,tw:-0.3,lean:20,hx:4,aFs:20,aFe:40,bA:10,smear:3,sa:-90,lFh:60,lFk:8,lBh:-46,lBk:-54,mouth:2},
        {tool:1,giant:1,lua:1,tw:0.5,lean:30,hx:10,aFs:70,aFe:80,bA:80,smear:3,sa:-40,lFh:70,lFk:12,lBh:-50,lBk:-56,mouth:2,brow:1},
        {tool:1,giant:1,lua:1,tw:1,vsy:1.05,lean:34,hx:16,head:-10,aFs:110,aFe:120,bA:130,smear:3,sa:0,impact:2,lFh:76,lFk:16,lBh:-54,lBk:-58,mouth:2,brow:1},
        {tool:1,giant:1,lua:1,tw:1,vsx:0.9,lean:20,hx:14,aFs:160,aFe:180,bA:210,smear:2,sa:100,lFh:72,lFk:14,lBh:-52,lBk:-56,mouth:2},
        {tool:1,giant:1,lua:1,vw:1,vsx:0.8,lean:0,hx:8,aFs:180,aFe:200,bA:240,lFh:50,lFk:6,lBh:-40,lBk:-50,mouth:1},
        {tool:1,giant:1,lua:1,two:0,lean:-6,aFs:24,aFe:150,bA:-120,aBs:-20,aBe:30,lFh:26,lBh:-24,mouth:3,brow:3}])},
      /* ---------- ASSIST: JERIMUM POR BAIXO (entra correndo e rola a abóbora por baixo, em arco baixo) ---------- */
      cAssist:{nome:'Assist: jerimum',n:5,kf:1,spawnAt:2,move:[160,80,0,0,0],dur:i=>[90,60,50,120,160][i],pose:A([
        Object.assign({},RA,{tool:2,two:0,pump:1,lean:24,head:-8,aFs:-40,aFe:-20,aBs:60,aBe:90,mouth:1,brow:1}),
        Object.assign({},CR,{tool:2,two:0,pump:1,tw:-0.4,vsx:0.9,vsy:0.92,lean:20,aFs:-14,aFe:6,aBs:40,aBe:80,mouth:2,brow:1}),
        {tool:2,two:0,op:1,tw:0.8,vsy:1.05,lean:4,aFs:120,aFe:140,aBs:-10,aBe:20,smear:3,sa:-20,lFh:50,lFk:8,lBh:-40,lBk:-46,mouth:2},
        {tool:2,two:0,op:1,lean:-4,head:-10,aFs:150,aFe:160,aBs:-20,aBe:10,lFh:40,lBh:-34,mouth:3,brow:3},
        {lean:10,aFs:60,aFe:84,bA:140,mouth:3,brow:3}])},
    };
  }
  return {anims};
})();
