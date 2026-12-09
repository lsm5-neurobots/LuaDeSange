/* RAFA_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Rafa Lâmina (rig ESPADACHIM, hub/espadachim.js) e src/data/elenco/rafa.ts.
   Silhueta: o espadão manda no corpo. Todo golpe tem antecipação longa de quina (tw<0, vsx<1, o espadão vai lá atrás),
   1–2 quadros de rastro largo (smear + big), impacto esticado ou esmagado no chão e follow-through que passa do ponto
   (o peso da lâmina puxa o tronco). Ritmo: pesado e largo; o 3º golpe pula e racha o chão.
   Campos de pose do rig: brilho/corte/big/laminas/aura/venda/vento/fincada/solto (ver hub/espadachim.js).
   Campos de anim (motor): hits/hitsx (quadros = rafa.ts), z, move, kind, grab/hold/release/toss, loop, fxAt. Todas kf:1.
   A onda do Corte Lunar que corre a faixa, o tornado e a aura do Despertar (8 s) são do motor (expedition/kits/rafa.ts);
   a arte só mostra a lua nascendo na lâmina (corte:1..3) e a aura no quadro do especial. fxAt:{} = o especial cuida do
   próprio visual (o motor não solta o FX genérico por cima). */
const RAFA_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const LUNGE={lFh:58,lFk:12,lBh:-38,lBk:-44};                     // passada larga do golpe
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};                 // ajoelhado
    const OMBRO={two:0,aFs:22,aFe:146,bA:246,aBs:-6,aBe:34};          // espadão de volta no ombro
    const ALTO={two:1,aFs:172,aFe:196,bA:204};                         // espadão erguido com as duas mãos
    return {
      /* ---------- BASIC: três cortes pesados ---------- */
      // CORTE LARGO: o espadão vem de trás do ombro, varre na frente e passa do ponto
      rCorte1:{nome:'Corte largo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,reach:54}},move:[0,40,60,20,0],dur:i=>[90,50,50,90,100][i],pose:A([
        {two:1,tw:-0.8,vsx:0.86,lean:-8,hx:-3,head:-2,aFs:158,aFe:210,bA:250,lFh:32,lBh:-28,brow:1,mouth:1},
        {two:1,tw:0.3,lean:10,hx:4,aFs:112,aFe:122,bA:140,smear:2,sa:250,lFh:44,lFk:6,lBh:-32,lBk:-38,mouth:2},
        Object.assign({two:1,tw:1,vsy:1.04,lean:26,hx:12,head:-6,aFs:82,aFe:70,bA:62,smear:3,sa:244,big:1,impact:2,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,tw:1,vsx:0.92,lean:24,hx:12,aFs:52,aFe:20,bA:10,smear:1,sa:120,mouth:1},LUNGE),
        {two:1,lean:10,hx:5,aFs:60,aFe:100,bA:124,lFh:40,lFk:4,lBh:-30,lBk:-40}])},
      // CORTE DE VOLTA: sobe de baixo-trás pra cima-frente (diagonal), termina com o espadão no alto
      rCorte2:{nome:'Corte de volta',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1.1,reach:54}},move:[0,30,50,20,0],dur:i=>[80,50,50,90,90][i],pose:A([
        {two:1,tw:-0.8,vsx:0.86,lean:12,hx:-2,head:2,aFs:-30,aFe:-42,bA:-62,lFh:40,lFk:0,lBh:-28,lBk:-50,brow:1,mouth:1},
        {two:1,tw:0.3,lean:6,hx:4,aFs:40,aFe:52,bA:74,smear:2,sa:-60,lFh:48,lFk:6,lBh:-32,lBk:-40,mouth:2},
        Object.assign({two:1,tw:1,vsy:1.05,lean:-8,hx:10,head:-10,aFs:122,aFe:142,bA:160,smear:3,sa:-52,big:1,impact:2,vento:1,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,tw:1,vsx:0.92,lean:-12,hx:10,aFs:150,aFe:170,bA:192,smear:1,sa:70,vento:1,mouth:1},LUNGE),
        {two:1,lean:-6,hx:6,aFs:138,aFe:164,bA:184,lFh:44,lFk:4,lBh:-30,lBk:-40,brow:1}])},
      // RACHA-CRÂNIO: pulinho com o espadão lá em cima e desce rachando o chão (finalizador)
      rCorte3:{nome:'Racha-crânio',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.9,heavy:1,knock:1,reach:58}},move:[0,70,90,40,0,0],dur:i=>[110,70,50,60,140,130][i],pose:A([
        {two:1,tw:-0.6,vsx:0.88,vsy:0.94,lean:-14,hx:-2,head:-6,aFs:170,aFe:204,bA:232,lFh:46,lFk:-8,lBh:-24,lBk:-62,brow:2,mouth:1},
        {two:1,nowide:1,plant:0,lift:7,vsy:1.06,lean:-16,head:-8,aFs:180,aFe:214,bA:250,lFh:64,lFk:-6,lBh:-6,lBk:-60,vento:1.5,brow:2,mouth:2},
        {two:1,nowide:1,plant:0,lift:3,tw:0.4,lean:14,hx:6,aFs:122,aFe:120,bA:118,smear:2,sa:250,lFh:60,lFk:6,lBh:-20,lBk:-50,vento:1.5,mouth:2},
        Object.assign({two:1,tw:1,vsy:0.9,lean:40,hx:14,head:-8,aFs:72,aFe:40,bA:22,smear:3,sa:236,big:1,impact:2,mouth:2,brow:2},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        Object.assign({two:1,tw:1,vsx:0.94,lean:38,hx:14,aFs:66,aFe:34,bA:16,smear:1,sa:150,mouth:1,brow:1},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        {two:1,lean:12,hx:6,aFs:40,aFe:108,bA:160,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3}])},

      /* ---------- CHARGE: ERGUE O ESPADÃO (segura lá em cima, a lâmina acende) E DESCE ---------- */
      rErgueHold:{nome:'Espadão erguido',n:3,kf:1,loop:1,dur:()=>90,pose:A([
        Object.assign({},ALTO,{brilho:1,vsy:0.96,lean:-6,lFh:50,lFk:-6,lBh:-30,lBk:-62,brow:2,mouth:2}),
        Object.assign({},ALTO,{brilho:2,vsy:0.95,lean:-7,aFs:174,lFh:50,lFk:-7,lBh:-30,lBk:-63,brow:2,mouth:2,vento:0.6}),
        Object.assign({},ALTO,{brilho:1,vsy:0.96,lean:-5,aFs:171,aFe:197,lFh:50,lFk:-6,lBh:-30,lBk:-62,brow:2,mouth:1})])},
      rErgueRel:{nome:'Queda do espadão',n:6,kf:1,hits:{3:1},hitsx:{3:{m:2.4,heavy:1,knock:1,reach:60}},move:[0,30,80,20,0,0],dur:i=>[60,50,50,60,140,120][i],pose:A([
        Object.assign({},ALTO,{brilho:2,tw:-0.8,vsx:0.86,lean:-12,aFs:176,aFe:204,bA:216,lFh:50,lFk:-6,lBh:-30,lBk:-62,brow:2,mouth:2}),
        {two:1,brilho:2,tw:0.3,lean:10,hx:4,aFs:140,aFe:150,bA:150,smear:2,sa:220,lFh:52,lFk:4,lBh:-34,lBk:-46,mouth:2},
        Object.assign({two:1,brilho:1,tw:0.8,lean:24,hx:8,aFs:100,aFe:90,bA:80,smear:3,sa:216,big:2,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,tw:1,vsy:0.9,lean:40,hx:14,head:-8,aFs:68,aFe:36,bA:14,smear:2,sa:170,big:1,impact:2,mouth:2,brow:2},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        Object.assign({two:1,tw:1,vsx:0.94,lean:36,hx:14,aFs:64,aFe:32,bA:12,mouth:1,brow:1},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        {two:1,lean:12,hx:6,aFs:40,aFe:108,bA:160,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3}])},

      /* ---------- SPRINT: INVESTIDA CORTANTE (vem arrastando o espadão e corta passando) ---------- */
      rInvestida:{nome:'Investida cortante',n:5,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:1.4,heavy:1,knock:1,reach:58}},move:[200,240,160,60,0],dur:i=>[60,50,50,90,100][i],pose:A([
        {two:0,nowide:1,plant:0,lift:2,lean:26,head:-8,aFs:-40,aFe:-24,bA:-50,aBs:40,aBe:90,lFh:60,lFk:-10,lBh:-40,lBk:-90,vento:2.4,brow:1,mouth:1},
        {two:1,tw:-0.6,vsx:0.88,lean:22,hx:2,aFs:10,aFe:24,bA:40,smear:2,sa:-50,lFh:60,lFk:8,lBh:-40,lBk:-60,vento:2.4,mouth:2},
        Object.assign({two:1,tw:1,vsy:1.03,lean:30,hx:12,head:-6,aFs:96,aFe:90,bA:92,smear:3,sa:-40,big:1,impact:2,vento:2,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,tw:1,vsx:0.92,lean:18,hx:12,aFs:120,aFe:132,bA:152,smear:1,sa:40,vento:1.4,mouth:1},LUNGE),
        {two:1,lean:10,hx:6,aFs:70,aFe:110,bA:150,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3}])},

      /* ---------- UNIQUE: ESTOCADA QUE ATRAVESSA (encolhe, mira e passa pelo meio da fila) ---------- */
      rEstocada:{nome:'Estocada que atravessa',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1.2,pierce:9,reach:80}},dur:i=>[80,90,50,70,100,120][i],pose:A([
        {two:1,tw:-0.8,vsx:0.86,lean:-6,hx:-6,head:-2,aFs:-18,aFe:70,bA:92,lFh:40,lFk:0,lBh:-30,lBk:-44,brow:1,mouth:1},
        {two:1,tw:-0.6,vsx:0.88,vsy:0.92,lean:12,hx:-4,head:4,aFs:-30,aFe:80,bA:90,lFh:66,lFk:-16,lBh:-24,lBk:-78,brow:2},
        {two:1,nowide:1,plant:0,lift:2,tw:0.6,lean:34,hx:14,head:-8,aFs:82,aFe:88,bA:90,lFh:72,lFk:20,lBh:-50,lBk:-62,vento:2.4,mouth:2,brow:2},
        {two:1,nowide:1,tw:1,vsy:1.04,lean:38,hx:18,head:-10,aFs:88,aFe:90,bA:90,impact:2,lFh:76,lFk:22,lBh:-52,lBk:-60,vento:2.8,mouth:2,brow:1},
        {two:1,nowide:1,tw:1,vsx:0.92,lean:30,hx:18,aFs:84,aFe:92,bA:94,lFh:72,lFk:18,lBh:-50,lBk:-58,vento:1.6,mouth:1},
        {two:1,lean:10,hx:8,aFs:40,aFe:110,bA:150,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3,brow:1}])},

      /* ---------- AIR: CORTE AÉREO (encolhido, o espadão roda de cima pra baixo) ---------- */
      rAereo:{nome:'Corte aéreo',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,air:1,reach:56}},dur:i=>[60,40,60,90,110][i],pose:A([
        {two:1,nowide:1,plant:0,tw:-0.8,vsx:0.86,lean:-8,aFs:162,aFe:204,bA:232,lFh:96,lFk:10,lBh:30,lBk:-50,vento:1.4,brow:1,mouth:1},
        {two:1,nowide:1,plant:0,tw:0.3,lean:6,aFs:120,aFe:122,bA:130,smear:2,sa:240,lFh:92,lFk:10,lBh:26,lBk:-52,vento:1.4,mouth:2},
        {two:1,nowide:1,plant:0,tw:1,vsy:1.05,lean:22,head:-6,aFs:72,aFe:52,bA:40,smear:3,sa:232,big:1,impact:2,lFh:84,lFk:0,lBh:16,lBk:-60,vento:1.4,mouth:2,brow:1},
        {two:1,nowide:1,plant:0,tw:1,vsx:0.92,lean:20,aFs:42,aFe:12,bA:2,smear:1,sa:130,lFh:88,lFk:4,lBh:20,lBk:-58,vento:1.2,mouth:1},
        {two:1,nowide:1,plant:0,lean:6,aFs:72,aFe:122,bA:160,lFh:96,lFk:10,lBh:30,lBk:-50,vento:1}])},

      /* ---------- MERGULHO: ESPADÃO CRAVADO (cai com a ponta pra baixo e crava no chão) ---------- */
      rCrava:{nome:'Espadão cravado',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.5,heavy:1,knock:1,around:42,slam:1}},z:[24,20,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        {two:1,nowide:1,plant:0,vsy:1.08,lean:-6,head:-8,aFs:162,aFe:176,bA:180,lFh:44,lFk:0,lBh:-10,lBk:-34,vento:1.5,brow:1,mouth:1},
        {two:1,nowide:1,plant:0,tw:-0.5,vsx:0.9,lean:12,aFs:170,aFe:168,bA:24,lFh:96,lFk:30,lBh:50,lBk:-20,vento:1.5,mouth:2,brow:1},
        {two:1,nowide:1,plant:0,tw:0.6,vsy:1.08,lean:24,head:-6,aFs:110,aFe:76,bA:30,lFh:70,lFk:0,lBh:20,lBk:-40,vento:2,mouth:2,brow:1},
        Object.assign({},KN,{two:1,tw:1,vsy:0.86,lean:36,hx:6,head:-10,aFs:72,aFe:32,bA:30,impact:2,mouth:2,brow:2}),
        Object.assign({},OMBRO,{vsy:1.03,lean:8,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3,brow:1})])},

      /* ---------- LAUNCH: CORTE LUA ALTA (agacha e sobe cortando de baixo, sai do chão junto) ---------- */
      rLanca:{nome:'Corte lua alta',n:6,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1.1,launch:1,hi:1,reach:50}},move:[0,20,30,10,0,0],dur:i=>[80,50,50,120,100,110][i],pose:A([
        {two:1,tw:-0.8,vsx:0.86,vsy:0.88,lean:30,head:4,aFs:-30,aFe:-50,bA:-40,lFh:66,lFk:-24,lBh:-6,lBk:-80,brow:1},
        {two:1,tw:0.3,vsy:0.92,lean:16,hx:4,aFs:40,aFe:52,bA:72,smear:2,sa:-40,lFh:62,lFk:-10,lBh:-16,lBk:-70,mouth:2,brow:1},
        {two:1,nowide:1,plant:0,lift:4,tw:0.7,lean:-6,hx:6,aFs:122,aFe:140,bA:160,smear:3,sa:-30,big:1,lFh:40,lFk:4,lBh:-24,lBk:-40,vento:1,mouth:2},
        {two:1,nowide:1,plant:0,lift:9,tw:1,vsy:1.1,lean:-12,hx:6,head:-14,aFs:168,aFe:176,bA:180,impact:2,lFh:20,lFk:4,lBh:-20,lBk:-30,vento:1.6,mouth:2,brow:1},
        {two:1,nowide:1,plant:0,lift:3,tw:0.8,vsx:0.92,lean:-12,hx:6,aFs:176,aFe:192,bA:198,smear:1,sa:120,lFh:30,lFk:6,lBh:-14,lBk:-36,vento:1.2,mouth:3,brow:3},
        Object.assign({},OMBRO,{lean:8,hx:3,mouth:3})])},

      /* ---------- AGARRÃO: PELA GOLA (mão de trás agarra, a da frente bate com o pomo do espadão) ---------- */
      rAgarra:{nome:'Pela gola + pomo na cara',n:6,kf:1,kind:'grab',grab:1,hits:{3:1},hitsx:{3:{m:0.5,held:1}},hold:[[24,0],[22,0],[20,0],[19,1],[20,0],[22,0]],move:[50,20,0,0,0,0],dur:i=>[70,90,90,60,110,120][i],pose:A([
        Object.assign({},OMBRO,{lean:18,hx:6,aBs:72,aBe:86,lFh:50,lFk:6,lBh:-34,lBk:-40,mouth:1,brow:1}),
        Object.assign({},OMBRO,{vsy:0.95,lean:20,hx:8,aBs:84,aBe:94,lFh:50,lFk:8,lBh:-36,brow:2}),
        {two:0,tw:-0.6,vsx:0.88,lean:14,hx:6,aFs:-22,aFe:56,bA:250,aBs:86,aBe:96,lFh:48,lFk:6,lBh:-34,brow:2,mouth:1},
        {two:0,tw:0.6,vsy:1.03,lean:24,hx:8,head:-6,aFs:82,aFe:92,bA:270,aBs:80,aBe:100,lFh:54,lFk:8,lBh:-36,lBk:-44,mouth:2,brow:2},
        {two:0,lean:18,hx:8,aFs:52,aFe:76,bA:244,aBs:84,aBe:96,lFh:50,lFk:6,lBh:-34,mouth:1,brow:1},
        Object.assign({},OMBRO,{lean:16,hx:6,aBs:84,aBe:94,lFh:48,lFk:6,lBh:-34,mouth:3,brow:3})])},
      // CORTE DE SAÍDA (→J): empurra com a mão de trás, arma de quina e manda longe com um corte largo
      rCorteSaida:{nome:'Corte de saída',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.8,reach:40}},hold:[[22,0],[28,0],[36,0],[46,0],[52,0],[52,0]],release:3,toss:{vx:230,vz:70},move:[0,-10,0,40,10,0],dur:i=>[80,80,70,50,110,140][i],pose:A([
        Object.assign({},OMBRO,{lean:16,hx:6,aBs:84,aBe:94,lFh:48,lBh:-34,mouth:1,brow:1}),
        Object.assign({},OMBRO,{tw:0.4,lean:22,hx:8,aBs:92,aBe:90,smear:0,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2,brow:2}),
        {two:1,tw:-0.8,vsx:0.86,lean:-6,hx:-2,aFs:158,aFe:210,bA:250,lFh:34,lBh:-28,brow:2,mouth:1},
        Object.assign({two:1,tw:1,vsy:1.04,lean:26,hx:12,head:-6,aFs:90,aFe:84,bA:82,smear:3,sa:250,big:1,impact:2,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,tw:1,vsx:0.92,lean:22,hx:12,aFs:58,aFe:24,bA:12,smear:1,sa:120,mouth:1},LUNGE),
        Object.assign({},OMBRO,{lean:8,hx:6,mouth:3,brow:3})])},
      // POR CIMA DO OMBRO (←J): a mão de trás levanta o zumbi, gira de costas e joga pra trás; o espadão fica baixo
      rJogaTras:{nome:'Por cima do ombro',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.7,reach:30,both:1}},hold:[[22,0],[14,12],[2,30],[-12,34],[-30,24],[-40,18]],release:4,toss:{vx:-210,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        {two:0,lean:18,hx:6,aFs:-30,aFe:-16,bA:-54,aBs:84,aBe:94,lFh:48,lBh:-34,mouth:1,brow:1},
        {two:0,vsy:0.9,lean:26,hx:4,aFs:-34,aFe:-20,bA:-58,aBs:136,aBe:158,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2},
        {two:0,tw:-1,vsx:0.8,lean:0,aFs:-30,aFe:-12,bA:-50,aBs:166,aBe:180,lFh:40,lBh:-30,brow:2,mouth:2},
        {two:0,vw:1,vsx:0.86,lean:-10,aFs:-24,aFe:-6,bA:-44,aBs:176,aBe:196,lFh:36,lBh:-28,mouth:2,vento:1.2},
        {two:0,vw:1,vsy:1.06,lean:-24,head:-8,aFs:-20,aFe:0,bA:-40,aBs:200,aBe:222,impact:1,lFh:30,lBh:-34,lBk:-50,mouth:2,brow:1,vento:1.6},
        Object.assign({},OMBRO,{tw:-0.6,vsx:0.88,lean:4,mouth:3,brow:3})])},

      /* ---------- ESQUIVA: PASSO DE SOMBRA (abaixa e desliza rente, o casaco e o cachecol estiram) ---------- */
      rPasso:{nome:'Passo de sombra',n:4,kf:1,kind:'dodge',dur:i=>[50,110,90,90][i],pose:A([
        {two:0,tw:-0.6,vsx:0.84,vsy:0.88,lean:26,aFs:-30,aFe:-12,bA:-50,aBs:30,aBe:80,lFh:62,lFk:-20,lBh:-16,lBk:-74,vento:1.6,brow:1,mouth:2},
        {two:0,nowide:1,plant:0,lift:2,vsx:0.72,vsy:0.86,lean:34,head:6,aFs:-36,aFe:-20,bA:-56,aBs:40,aBe:100,lFh:82,lFk:28,lBh:-58,lBk:-82,vento:3,blink:1},
        {two:0,vsy:0.9,lean:24,hx:4,aFs:-24,aFe:-4,bA:-40,aBs:20,aBe:70,lFh:62,lFk:-12,lBh:-22,lBk:-70,vento:2,brow:1},
        Object.assign({},OMBRO,{lean:8,vento:1})])},

      /* ---------- SPECIAL U: CORTE LUNAR (ergue, a lâmina acende de vermelho, desce e solta a lua crescente) ---------- */
      spCorteLunar:{nome:'Corte Lunar',n:8,kf:1,fxAt:{},dur:i=>[110,120,110,110,50,90,140,170][i],pose:A([
        {two:1,tw:-0.6,vsx:0.88,lean:-4,hx:-2,aFs:120,aFe:150,bA:176,lFh:36,lBh:-30,brow:1},
        Object.assign({},ALTO,{brilho:1,lean:-10,lFh:42,lFk:0,lBh:-36,lBk:-50,brow:1,mouth:1}),
        Object.assign({},ALTO,{brilho:2,vsy:0.96,lean:-12,lFh:46,lFk:-4,lBh:-34,lBk:-56,vento:1,brow:2,mouth:2}),
        Object.assign({},ALTO,{brilho:3,vsy:0.94,lean:-14,aFs:176,aFe:202,bA:208,lFh:48,lFk:-6,lBh:-34,lBk:-58,vento:1.4,brow:2,mouth:2}),
        Object.assign({two:1,brilho:2,tw:0.8,lean:20,hx:8,aFs:110,aFe:100,bA:96,smear:3,sa:206,big:2,mouth:2,brow:1},LUNGE),
        Object.assign({two:1,corte:1,tw:1,vsy:0.94,lean:38,hx:14,head:-8,aFs:64,aFe:36,bA:24,big:2,sa:200,impact:2,mouth:2,brow:2},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        Object.assign({two:1,corte:2,tw:1,vsx:0.94,lean:34,hx:14,aFs:60,aFe:32,bA:20,mouth:2,brow:1},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        {two:1,corte:3,lean:16,hx:8,aFs:48,aFe:96,bA:130,lFh:40,lFk:4,lBh:-30,lBk:-40,mouth:3,brow:1}])},

      /* ---------- SPECIAL I: TORNADO DE TRÊS LÂMINAS (gira com o espadão e duas lâminas de energia; termina subindo) ----------
         O motor repete os quadros 1–4 (giro) durante o ativo e toca 5–7 no fim. */
      spTornado:{nome:'Tornado de Três Lâminas',n:8,kf:1,fxAt:{},dur:i=>[150,60,60,60,60,120,110,160][i],pose:A([
        {two:1,tw:-0.9,vsx:0.84,lean:6,hx:-4,aFs:-40,aFe:-70,bA:-88,lFh:50,lFk:-6,lBh:-30,lBk:-60,brow:2,mouth:1},
        {two:1,laminas:1,tw:1,vsy:1.02,lean:12,aFs:92,aFe:90,bA:90,smear:2,sa:-80,big:2,lFh:44,lFk:4,lBh:-34,lBk:-40,vento:2.2,mouth:2,brow:2},
        {two:1,laminas:2,vsx:0.62,lean:10,aFs:92,aFe:90,bA:90,lFh:40,lFk:4,lBh:-34,lBk:-40,vento:2.4,mouth:2,brow:2},
        {two:1,laminas:3,vw:1,lean:12,aFs:92,aFe:90,bA:90,smear:2,sa:-80,big:2,lFh:44,lFk:4,lBh:-34,lBk:-40,vento:2.2},
        {two:1,laminas:4,vsx:0.62,lean:10,aFs:92,aFe:90,bA:90,lFh:40,lFk:4,lBh:-34,lBk:-40,vento:2.4,mouth:2,brow:2},
        {two:1,laminas:1,tw:-0.6,vsx:0.86,vsy:0.92,lean:24,hx:2,aFs:-20,aFe:-40,bA:-30,lFh:62,lFk:-14,lBh:-20,lBk:-72,vento:1.6,mouth:2,brow:2},
        {two:1,laminas:2,nowide:1,plant:0,lift:8,tw:1,vsy:1.1,lean:-12,head:-12,hx:6,aFs:166,aFe:176,bA:182,smear:3,sa:-30,big:2,impact:2,lFh:20,lFk:4,lBh:-20,lBk:-30,vento:2,mouth:2,brow:1},
        Object.assign({},OMBRO,{lean:8,hx:4,mouth:3,brow:3,vento:0.8})])},

      /* ---------- SPECIAL O: DESPERTAR CARMIM (ajoelha, a aura sobe, a faixa cobre os olhos, ergue e racha o chão) ---------- */
      spDespertar:{nome:'Despertar Carmim',n:8,kf:1,fxAt:{},dur:i=>[140,140,130,130,110,70,160,200][i],pose:A([
        Object.assign({},KN,{two:1,tw:-0.4,vsx:0.92,lean:16,head:10,aFs:58,aFe:22,bA:14,brow:2}),
        Object.assign({},KN,{two:1,aura:1,lean:18,head:14,aFs:56,aFe:20,bA:12,blink:1,brow:2}),
        {two:1,aura:2,venda:1,vsy:1.02,lean:4,head:-4,aFs:70,aFe:40,bA:30,lFh:36,lFk:2,lBh:-30,lBk:-42,vento:1.6,mouth:0,brow:2},
        Object.assign({},ALTO,{aura:3,venda:1,brilho:1,vsy:1.04,lean:-10,head:-8,lFh:44,lFk:-2,lBh:-34,lBk:-52,vento:2.4,mouth:2,brow:2}),
        Object.assign({},ALTO,{aura:3,venda:1,brilho:3,vsy:0.94,lean:-14,aFs:176,aFe:202,bA:210,lFh:48,lFk:-6,lBh:-34,lBk:-58,vento:2.8,mouth:2,brow:2}),
        Object.assign({two:1,aura:3,venda:1,brilho:2,tw:1,vsy:0.9,lean:38,hx:12,head:-8,aFs:68,aFe:38,bA:20,smear:3,sa:206,big:2,impact:2,vento:2.6,mouth:2,brow:2},{lFh:66,lFk:14,lBh:-40,lBk:-52}),
        Object.assign({},OMBRO,{aura:2,venda:1,lean:8,hx:6,vento:1.8,mouth:3,brow:1}),
        Object.assign({},OMBRO,{aura:1,venda:1,lean:6,hx:4,vento:1.2,mouth:0,brow:1})])},
    };
  }
  return {anims};
})();
