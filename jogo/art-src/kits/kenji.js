/* KENJI_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo do Kenji Ronin (rig SAMURAI, hub/samurai.js). Ficha em RECRUTAS-NOVOS.md e src/data/elenco/kenji.ts.
   Silhueta: postura baixa de saque, o corpo inteiro "puxa" a lâmina da bainha e a devolve no fim (noto com clique).
   Ritmo: espera parado (a mão no cabo, o brilho na boca da bainha) → explode num quadro → guarda devagar, de olhos fechados.
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro (smear), impacto esticado (vsy>1),
   follow-through passando do ponto, squash (vsy<1) no apoio.
   H.grip(pose, sq) = pose com a mão da frente no cabo por IK (sq = quanto da lâmina já saiu); H.BK = mão de trás na boca
   da bainha. Campos do rig: sq/inhand/two/gleam/noto/rastro/aura/petalas/pcut/arco/chispa/vacuo/olho (ver hub/samurai.js).
   Campos de anim (motor): hits/hitsx (quadros = kenji.ts), z, move, kind, grab/hold/release/toss, loop. Todas kf:1.
   Os efeitos grandes dos especiais (escuridão da tela, meia-lua gigante, pétalas em volta, cortes atrasados) são do motor
   (src/expedition/kits/kenji.ts); a arte só leva o que fica no corpo. */
const KENJI_KIT=(function(){
  function anims(G,H){
    const {grip,BK}=H;
    const A=(arr)=>i=>G(arr[i]);
    const IA=(o,sq)=>grip(Object.assign({backTarget:BK},o),sq);                 // mão no cabo, mão de trás na bainha
    const NOTO=(o)=>Object.assign(IA(o,0),{noto:1});                           // clique da guarda batendo na boca
    const SEIGAN={aFs:44,aFe:78,bA:112,two:1};                                 // guarda média com as duas mãos
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1};                          // ajoelhado
    const CR={nowide:1,lFh:78,lFk:10,lBh:-44,lBk:-84};                         // agachado de saque
    return {
      /* ---------- BASIC: três cortes rápidos (o último guarda a katana) ---------- */
      // SAQUE LATERAL: arranca da bainha e corta na altura da cintura numa passada só
      kCorte1:{nome:'Saque lateral',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,reach:50}},move:[0,30,40,10,0],dur:i=>[70,40,50,80,100][i],pose:A([
        IA({lean:16,tw:-0.6,vsx:0.88,hx:-2,lFh:52,lFk:4,lBh:-34,lBk:-52,brow:1,mouth:1,gleam:1},0),
        IA({lean:20,tw:-0.2,hx:2,lFh:58,lFk:6,lBh:-36,lBk:-54,brow:1,mouth:1},22),
        {lean:22,hx:8,tw:1,vsy:1.04,aFs:78,aFe:88,bA:96,smear:3,sa:-20,impact:1,lFh:66,lFk:10,lBh:-38,lBk:-46,mouth:2,brow:1,backTarget:BK},
        {lean:18,hx:8,tw:0.8,vsx:0.94,aFs:100,aFe:122,bA:150,smear:1,sa:60,lFh:66,lFk:10,lBh:-38,lBk:-46,mouth:1,backTarget:BK},
        Object.assign({lean:12,hx:6,lFh:56,lFk:6,lBh:-34,lBk:-44,brow:1},SEIGAN)])},
      // CORTE DE CIMA: ergue com as duas mãos (de quina) e desce na diagonal
      kCorte2:{nome:'Corte de cima',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,reach:52}},move:[0,20,40,10,0],dur:i=>[80,40,50,80,100][i],pose:A([
        {tw:-0.5,vsx:0.9,lean:-6,hx:-2,head:-6,aFs:150,aFe:196,bA:240,two:1,lFh:40,lFk:0,lBh:-30,lBk:-44,brow:1,mouth:1},
        {lean:8,hx:4,aFs:128,aFe:130,bA:170,two:1,smear:2,sa:240,lFh:56,lFk:6,lBh:-34,lBk:-46,mouth:2},
        {tw:1,vsy:1.05,lean:28,hx:10,head:-6,aFs:66,aFe:56,bA:40,two:1,smear:3,sa:220,impact:1,lFh:70,lFk:12,lBh:-40,lBk:-48,mouth:2,brow:1},
        {tw:0.8,vsx:0.94,lean:30,hx:10,aFs:40,aFe:24,bA:8,two:1,smear:1,sa:100,lFh:70,lFk:12,lBh:-40,lBk:-48,mouth:1},
        Object.assign({lean:12,hx:6,lFh:56,lFk:6,lBh:-34,lBk:-44,brow:1},SEIGAN)])},
      // CORTE DE BAIXO + GUARDA: sobe rasgando, sacode o sangue da lâmina (chiburi) e guarda com o clique
      kCorte3:{nome:'Corte de baixo',n:7,kf:1,hits:{2:1},hitsx:{2:{m:1.8,heavy:1,reach:54}},move:[0,20,30,0,0,0,0],dur:i=>[80,40,60,110,90,90,170][i],pose:A([
        {tw:-0.7,vsx:0.86,lean:18,hx:-2,aFs:16,aFe:6,bA:-40,two:1,lFh:60,lFk:6,lBh:-40,lBk:-70,brow:1,mouth:1},
        {tw:0.2,lean:6,hx:4,aFs:80,aFe:110,bA:130,two:1,smear:2,sa:-30,lFh:56,lFk:6,lBh:-36,lBk:-50,mouth:2},
        {tw:1,vsy:1.06,lean:-14,hx:8,head:-10,lift:3,aFs:156,aFe:172,bA:190,two:1,smear:3,sa:20,impact:2,lFh:50,lFk:-6,lBh:-30,lBk:-60,mouth:2,brow:1},
        {tw:0.4,lean:6,hx:6,aFs:60,aFe:40,bA:16,smear:1,sa:160,lFh:50,lFk:6,lBh:-32,lBk:-44,brow:1,backTarget:BK},
        IA({lean:8,hx:6,lFh:46,lFk:4,lBh:-30,lBk:-42,brow:1},30),
        IA({lean:6,hx:5,lFh:42,lFk:4,lBh:-28,lBk:-40,brow:1},10),
        NOTO({lean:4,hx:4,lFh:38,lFk:2,lBh:-26,lBk:-36,blink:1,brow:3})])},

      /* ---------- CHARGE: POSTURA DE SAQUE (segura agachado, o ki sobe) → SAQUE QUE ATRAVESSA ---------- */
      kPostura:{nome:'Postura de saque',n:3,kf:1,loop:1,dur:()=>90,pose:A([
        IA(Object.assign({},CR,{lean:26,hx:-2,head:4,brow:1,aura:1}),0),
        IA(Object.assign({},CR,{lean:27,hx:-2,head:4,lFk:11,brow:2,aura:2}),0),
        IA(Object.assign({},CR,{lean:26,hx:-2,head:5,brow:2,aura:1,gleam:1}),0)])},
      kSaque:{nome:'Saque que atravessa',n:6,kf:1,hits:{2:1},hitsx:{2:{m:2,heavy:1,reach:70}},move:[0,200,260,60,0,0],dur:i=>[60,40,60,100,90,150][i],pose:A([
        IA({nowide:1,lean:30,hx:-2,head:4,lFh:80,lFk:10,lBh:-44,lBk:-86,brow:2,gleam:2},0),
        IA({nowide:1,lean:34,hx:4,lFh:84,lFk:14,lBh:-50,lBk:-80,brow:2,mouth:2,rastro:2},24),
        {nowide:1,lean:30,hx:14,tw:1,vsy:1.04,aFs:84,aFe:90,bA:94,smear:3,sa:-10,impact:2,rastro:3,lFh:88,lFk:16,lBh:-56,lBk:-76,mouth:2,brow:1,backTarget:BK},
        {nowide:1,lean:24,hx:14,tw:0.8,vsx:0.92,aFs:110,aFe:130,bA:160,smear:1,sa:90,rastro:1,lFh:84,lFk:14,lBh:-52,lBk:-74,mouth:1,backTarget:BK},
        IA({lean:12,hx:10,lFh:60,lFk:6,lBh:-38,lBk:-52,brow:1},26),
        NOTO({lean:8,hx:8,lFh:52,lFk:4,lBh:-34,lBk:-46,blink:1,brow:3})])},

      /* ---------- SPRINT: ESTOCADA CORRENDO (saca correndo e enfia a ponta) ---------- */
      kInvestida:{nome:'Estocada correndo',n:5,kf:1,kind:'dash',hits:{2:1},hitsx:{2:{m:1.4,knock:1,reach:56}},move:[200,240,160,60,0],dur:i=>[60,60,70,90,120][i],pose:A([
        IA({nowide:1,plant:0,lean:26,head:-8,lFh:60,lFk:-10,lBh:-30,lBk:-90,brow:1,mouth:1,rastro:1},16),
        {nowide:1,lean:22,hx:4,aFs:50,aFe:84,bA:92,two:1,lFh:70,lFk:4,lBh:-40,lBk:-70,brow:1,mouth:1,rastro:2},
        {nowide:1,tw:1,vsy:1.04,lean:30,hx:12,aFs:86,aFe:90,bA:90,two:1,impact:2,rastro:2,lFh:84,lFk:14,lBh:-52,lBk:-70,mouth:2,brow:1},
        IA({lean:14,hx:10,lFh:60,lFk:6,lBh:-38,lBk:-52,brow:1},22),
        NOTO({lean:8,hx:8,lFh:50,lFk:4,lBh:-32,lBk:-44,brow:3})])},

      /* ---------- UNIQUE: IAI RELÂMPAGO (atravessa, aparece atrás guardando; o corte acerta no clique) ---------- */
      kIai:{nome:'Iai Relâmpago',n:7,kf:1,hits:{6:1},hitsx:{6:{m:1.9,heavy:1,reach:60,both:1}},dur:i=>[80,60,100,120,110,90,180][i],pose:A([
        IA(Object.assign({},CR,{lean:28,hx:-2,head:4,brow:2,gleam:1}),0),
        IA({nowide:1,plant:0,lift:2,lean:38,hx:8,lFh:90,lFk:20,lBh:-60,lBk:-80,brow:2,mouth:2,rastro:3},26),
        {nowide:1,lean:30,hx:14,tw:1,aFs:84,aFe:92,bA:98,smear:3,sa:-20,rastro:3,lFh:90,lFk:18,lBh:-58,lBk:-76,mouth:2,brow:1,backTarget:BK},
        IA({lean:4,hx:4,head:-4,lFh:40,lFk:2,lBh:-28,lBk:-40,blink:1,brow:3},30),
        IA({lean:4,hx:4,head:-4,lFh:38,lFk:2,lBh:-26,lBk:-38,blink:1,brow:3},16),
        IA({lean:4,hx:4,head:-4,lFh:38,lFk:2,lBh:-26,lBk:-38,blink:1,brow:3},6),
        NOTO({lean:2,hx:4,head:-6,lFh:36,lFk:2,lBh:-26,lBk:-36,brow:3})])},

      /* ---------- AIR: CORTE NO AR (ergue e desce na diagonal com as pernas encolhidas) ---------- */
      kAereo:{nome:'Corte no ar',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,reach:50,air:1}},dur:i=>[60,40,80,90,110][i],pose:A([
        {nowide:1,plant:0,tw:-0.8,vsx:0.86,lean:-8,aFs:160,aFe:200,bA:230,two:1,lFh:96,lFk:10,lBh:30,lBk:-50,brow:1,mouth:1},
        {nowide:1,plant:0,lean:8,aFs:120,aFe:120,bA:150,two:1,smear:2,sa:230,lFh:92,lFk:10,lBh:24,lBk:-56,mouth:2},
        {nowide:1,plant:0,tw:1,vsy:1.05,lean:24,head:-6,aFs:64,aFe:50,bA:36,two:1,smear:3,sa:210,impact:1,lFh:84,lFk:0,lBh:16,lBk:-66,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.8,lean:18,aFs:40,aFe:24,bA:10,two:1,smear:1,sa:120,lFh:88,lFk:4,lBh:20,lBk:-60,mouth:1},
        Object.assign({nowide:1,plant:0,lean:6,lFh:96,lFk:10,lBh:30,lBk:-50},SEIGAN)])},

      /* ---------- MERGULHO: ESTOCADA DE CIMA (crava a ponta no chão ao pousar) ---------- */
      kMergulho:{nome:'Estocada de cima',n:5,kf:1,kind:'dive',hits:{3:1},hitsx:{3:{m:1.6,heavy:1,knock:1,around:40,slam:1}},z:[24,20,10,0,0],move:[30,50,40,0,0],dur:i=>[70,60,40,150,140][i],pose:A([
        {nowide:1,plant:0,vsy:1.06,lean:-6,head:-8,aFs:170,aFe:180,bA:180,two:1,lFh:40,lFk:0,lBh:-10,lBk:-30,brow:1,mouth:1},
        {nowide:1,plant:0,lean:16,aFs:110,aFe:110,bA:10,two:1,smear:2,sa:170,lFh:100,lFk:30,lBh:50,lBk:-20,mouth:2,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.06,lean:26,aFs:90,aFe:70,bA:0,two:1,lFh:70,lFk:0,lBh:20,lBk:-40,mouth:2,brow:1},
        Object.assign({},KN,{tw:1,vsy:0.86,lean:40,hx:6,head:-10,aFs:60,aFe:20,bA:0,two:1,impact:2,mouth:2,brow:2}),
        NOTO({lean:10,hx:4,lFh:50,lFk:4,lBh:-32,lBk:-46,brow:3})])},

      /* ---------- LAUNCH: CORTE QUE LEVANTA (de baixo pra cima, sai do chão junto) ---------- */
      kLancador:{nome:'Corte que levanta',n:5,kf:1,kind:'launcher',hits:{2:1},hitsx:{2:{m:1.1,launch:1,hi:1,reach:48}},move:[0,10,20,0,0],dur:i=>[80,50,70,120,120][i],pose:A([
        {tw:-0.8,vsx:0.86,vsy:0.9,lean:28,head:4,aFs:10,aFe:-10,bA:-60,two:1,lFh:70,lFk:-20,lBh:-10,lBk:-80,brow:1},
        {tw:0.4,lean:14,aFs:80,aFe:110,bA:130,two:1,smear:2,sa:-40,lFh:60,lFk:0,lBh:-30,lBk:-50,mouth:2,brow:1},
        {tw:1,vsy:1.1,lean:-12,head:-14,hx:6,plant:0,lift:6,aFs:168,aFe:178,bA:182,two:1,smear:3,sa:40,impact:2,lFh:30,lFk:4,lBh:-20,lBk:-30,mouth:2,brow:1},
        {tw:0.8,vsx:0.92,lean:-10,hx:6,plant:0,lift:3,aFs:176,aFe:190,bA:200,two:1,lFh:30,lFk:6,lBh:-14,lBk:-36,mouth:3,brow:3},
        Object.assign({lean:10,hx:4,lFh:50,lFk:4,lBh:-32,lBk:-44,brow:1},SEIGAN)])},

      /* ---------- AGARRÃO: PELA GOLA + CABO NO QUEIXO (a katana não sai da bainha) ---------- */
      kAgarra:{nome:'Agarra pela gola',n:6,kf:1,kind:'grab',grab:1,hits:{4:1},hitsx:{4:{m:0.5,held:1}},hold:[[24,0],[22,0],[20,0],[20,0],[19,1],[20,0]],move:[40,20,0,0,0,0],dur:i=>[70,90,90,90,110,120][i],pose:A([
        {inhand:0,lean:18,hx:6,aFs:84,aFe:90,aBs:70,aBe:84,lFh:50,lFk:6,lBh:-34,lBk:-40,mouth:1,brow:1},
        {inhand:0,vsy:0.95,lean:20,hx:8,aFs:20,aFe:40,aBs:84,aBe:96,lFh:50,lFk:8,lBh:-36,brow:2},
        grip({tw:-0.5,vsx:0.9,lean:12,hx:4,aBs:84,aBe:96,lFh:48,lFk:6,lBh:-34,brow:1},0),
        grip({lean:16,hx:6,aBs:86,aBe:96,lFh:50,lFk:6,lBh:-34,brow:2,mouth:1},4),
        grip({tw:0.6,vsy:0.94,lean:24,hx:8,aBs:86,aBe:94,lFh:54,lFk:8,lBh:-36,mouth:2,brow:2},12),
        grip({lean:16,hx:6,aBs:84,aBe:96,lFh:50,lFk:6,lBh:-34,brow:1},2)])},
      // CHUTE E SAQUE (→J): chuta pra longe e corta o zumbi voando, guarda na hora
      kArremesso:{nome:'Chute e saque',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.8,reach:30}},hold:[[24,0],[20,0],[26,0],[34,0],[44,0],[44,0]],release:3,toss:{vx:200,vz:60},move:[0,-10,20,0,0,0],dur:i=>[80,90,40,110,90,160][i],pose:A([
        {inhand:0,lean:18,hx:6,aFs:30,aFe:50,aBs:84,aBe:96,lFh:48,lBh:-34,brow:1},
        {inhand:0,nowide:1,tw:-0.8,vsx:0.86,lean:4,hx:-2,lFh:92,lFk:-12,lBh:-26,lBk:-34,aFs:40,aFe:80,brow:1,mouth:1,backTarget:BK},
        {inhand:0,nowide:1,tw:0.3,lean:-10,hx:2,lFh:96,lFk:56,kick:'F',smear:2,sa:10,lBh:-20,lBk:-28,aFs:30,aFe:60,mouth:2,backTarget:BK},
        {inhand:0,nowide:1,tw:1,vsy:1.05,lean:-22,hx:6,head:-4,lFh:92,lFk:92,kick:'F',smear:3,sa:30,impact:2,lBh:-18,lBk:-24,aFs:-10,aFe:20,mouth:2,brow:1,backTarget:BK},
        {lean:22,hx:10,tw:1,aFs:84,aFe:92,bA:100,smear:3,sa:-20,rastro:1,lFh:66,lFk:10,lBh:-40,lBk:-50,mouth:2,brow:1,backTarget:BK},
        NOTO({lean:10,hx:8,lFh:52,lFk:4,lBh:-34,lBk:-46,blink:1,brow:3})])},
      // ARREMESSO DE OMBRO (←J): põe o zumbi nas costas e joga por cima
      kJogaTras:{nome:'Arremesso de ombro',n:6,kf:1,kind:'throw',hits:{4:1},hitsx:{4:{m:0.8,reach:30,both:1}},hold:[[24,0],[16,10],[4,30],[-10,34],[-30,26],[-40,20]],release:4,toss:{vx:-200,vz:120},dur:i=>[80,100,70,70,110,130][i],pose:A([
        {inhand:0,lean:18,hx:6,aFs:84,aFe:94,aBs:80,aBe:92,lFh:48,lBh:-34,mouth:1,brow:1},
        {inhand:0,vsy:0.9,lean:26,hx:4,aFs:140,aFe:160,aBs:130,aBe:150,lFh:56,lFk:-6,lBh:-30,lBk:-56,brow:2,mouth:2},
        {inhand:0,tw:-1,vsx:0.8,lean:0,aFs:170,aFe:182,aBs:160,aBe:176,lFh:40,lBh:-30,brow:2,mouth:2},
        {inhand:0,vw:1,vsx:0.86,lean:-10,aFs:176,aFe:200,aBs:170,aBe:190,lFh:36,lBh:-28,mouth:2},
        {inhand:0,vw:1,vsy:1.06,lean:-24,head:-8,aFs:204,aFe:224,aBs:196,aBe:216,lFh:30,lBh:-34,lBk:-50,mouth:2,brow:1},
        IA({lean:8,hx:2,lFh:44,lFk:4,lBh:-30,lBk:-42,brow:3,gleam:1},0)])},

      /* ---------- ESQUIVA: APARAR (saca meio palmo e faz um telhado com a lâmina; o golpe escorrega) ---------- */
      kAparar:{nome:'Aparar',n:4,kf:1,kind:'dodge',dur:i=>[50,150,170,110][i],pose:A([
        IA({lean:6,hx:-2,tw:-0.3,lFh:50,lFk:4,lBh:-36,lBk:-50,brow:2,mouth:1},18),
        {lean:-6,hx:-3,head:6,aFs:150,aFe:112,bA:104,two:1,lFh:46,lFk:4,lBh:-38,lBk:-54,brow:2,mouth:2,gleam:1},
        {lean:-5,hx:-3,head:6,aFs:148,aFe:110,bA:102,two:1,lFh:46,lFk:4,lBh:-38,lBk:-54,brow:2,mouth:1,gleam:2},
        IA({lean:6,hx:0,lFh:46,lFk:4,lBh:-32,lBk:-46,brow:1},14)])},
      // CONTRA-ATAQUE: do telhado direto pro corte diagonal (o "crítico garantido" da passiva é do motor)
      kContra:{nome:'Contra-ataque',n:5,kf:1,hits:{2:1},hitsx:{2:{m:2,heavy:1,reach:56}},move:[20,30,40,0,0],dur:i=>[50,40,70,120,160][i],pose:A([
        {tw:-0.4,lean:-6,hx:0,aFs:156,aFe:180,bA:230,two:1,lFh:46,lFk:4,lBh:-36,lBk:-54,brow:2,mouth:1,chispa:1},
        {lean:14,hx:6,aFs:120,aFe:116,bA:150,two:1,smear:2,sa:230,lFh:60,lFk:6,lBh:-38,lBk:-50,mouth:2,brow:2},
        {tw:1,vsy:1.06,lean:30,hx:12,head:-6,aFs:60,aFe:44,bA:24,two:1,smear:3,sa:210,impact:2,lFh:74,lFk:12,lBh:-42,lBk:-50,mouth:2,brow:2},
        IA({lean:12,hx:10,lFh:60,lFk:6,lBh:-38,lBk:-52,brow:1},26),
        NOTO({lean:8,hx:8,lFh:52,lFk:4,lBh:-34,lBk:-46,blink:1,brow:3})])},

      /* ---------- SPECIAL U: IAI RELÂMPAGO EM LINHA (abre o olho, cruza a faixa num risco; os cortes chegam no clique) ---------- */
      kSpIai:{nome:'Iai Relâmpago em Linha',n:8,kf:1,dur:i=>[70,60,90,90,120,150,140,200][i],pose:A([
        IA(Object.assign({},CR,{lean:24,hx:-2,head:4,lFh:76,lBk:-82,brow:2,gleam:2,aura:1}),0),
        IA(Object.assign({},CR,{lean:30,hx:-3,head:6,lFh:82,lFk:12,lBh:-46,lBk:-88,brow:2,aura:2,olho:1}),0),
        IA({nowide:1,plant:0,lift:2,lean:40,hx:8,lFh:92,lFk:20,lBh:-62,lBk:-80,brow:2,mouth:2,rastro:3},30),
        {nowide:1,lean:32,hx:14,tw:1,aFs:84,aFe:92,bA:98,smear:3,sa:-20,rastro:3,lFh:92,lFk:18,lBh:-58,lBk:-76,mouth:2,brow:1,backTarget:BK},
        {nowide:1,lean:16,hx:10,tw:0.6,aFs:40,aFe:20,bA:-70,lFh:64,lFk:8,lBh:-40,lBk:-60,brow:1,backTarget:BK},
        IA({lean:4,hx:4,head:-4,lFh:40,lFk:2,lBh:-28,lBk:-40,blink:1,brow:3},28),
        IA({lean:4,hx:4,head:-4,lFh:38,lFk:2,lBh:-26,lBk:-38,blink:1,brow:3},10),
        NOTO({lean:2,hx:4,head:-6,lFh:36,lFk:2,lBh:-26,lBk:-36,brow:3})])},

      /* ---------- SPECIAL I: MIL PÉTALAS (a lâmina se desfaz em pétalas cortantes que giram em volta) ---------- */
      kSpPetalas:{nome:'Mil Pétalas',n:7,kf:1,hits:{3:1},hitsx:{3:{m:0.6,around:44}},dur:i=>[100,120,110,140,140,130,180][i],pose:A([
        IA({lean:8,hx:0,lFh:40,lFk:4,lBh:-30,lBk:-40,brow:1},22),
        {lean:2,aFs:100,aFe:160,bA:180,lFh:30,lFk:2,lBh:-24,lBk:-30,brow:1,gleam:2,backTarget:BK},
        {lean:0,aFs:100,aFe:160,bA:180,pcut:0.45,petalas:1,lFh:30,lFk:2,lBh:-24,lBk:-30,brow:1,mouth:1,backTarget:BK},
        {lean:-4,tw:1,vsy:1.04,aFs:130,aFe:170,bA:190,pcut:1,petalas:3,lFh:30,lBh:-24,mouth:2,brow:2,aBs:-60,aBe:-30},
        {lean:-2,tw:-0.6,vsx:0.86,aFs:110,aFe:150,bA:170,pcut:1,petalas:4,lFh:30,lBh:-24,mouth:3,brow:2,aBs:-50,aBe:-20},
        {lean:2,aFs:90,aFe:120,bA:140,pcut:0.5,petalas:2,lFh:30,lBh:-24,brow:1,backTarget:BK},
        Object.assign(NOTO({lean:4,hx:2,lFh:34,lFk:2,lBh:-26,lBk:-34,blink:1,brow:3}),{petalas:1})])},

      /* ---------- SPECIAL O: VOO DO DRAGÃO CELESTE (fecha os olhos, o ar é puxado, um passo e a meia-lua gigante) ---------- */
      kSpDragao:{nome:'Voo do Dragão Celeste',n:10,kf:1,hits:{6:1},hitsx:{6:{m:3,heavy:1,launch:1,around:400}},dur:i=>[140,110,80,60,50,60,120,140,140,200][i],pose:A([
        IA({lean:10,hx:0,lFh:40,lFk:4,lBh:-30,lBk:-44,blink:1,brow:3,aura:1},0),
        IA(Object.assign({},CR,{lean:24,hx:-2,head:4,lFh:76,blink:1,brow:3,aura:2,vacuo:1}),0),
        IA(Object.assign({},CR,{lean:28,hx:-3,head:4,lFh:80,lFk:12,lBh:-46,lBk:-86,brow:2,aura:3,olho:1,vacuo:2,gleam:2}),0),
        IA({nowide:1,plant:0,lift:2,lean:40,hx:10,lFh:94,lFk:22,lBh:-62,lBk:-80,brow:2,mouth:2,rastro:3},26),
        {nowide:1,lean:30,hx:16,tw:1,aFs:96,aFe:110,bA:120,smear:3,sa:-30,arco:1,rastro:2,lFh:90,lFk:18,lBh:-58,lBk:-76,mouth:2,brow:2,backTarget:BK},
        {nowide:1,lean:6,hx:16,tw:1,vsy:1.06,head:-8,aFs:150,aFe:166,bA:180,smear:3,sa:40,arco:2,lFh:70,lFk:8,lBh:-44,lBk:-60,mouth:2,brow:2,backTarget:BK},
        {nowide:1,lean:-8,hx:16,tw:0.8,head:-12,aFs:176,aFe:196,bA:210,arco:3,impact:2,lFh:60,lFk:4,lBh:-40,lBk:-56,mouth:2,brow:2,backTarget:BK},
        Object.assign({},KN,{lean:30,hx:14,aFs:30,aFe:10,bA:-70,brow:1,backTarget:BK}),
        IA(Object.assign({},KN,{lean:24,hx:12,lFh:84,lFk:-10,lBh:4,lBk:-92,blink:1,brow:3}),20),
        NOTO({lean:6,hx:10,lFh:40,lFk:2,lBh:-28,lBk:-38,brow:3})])},
    };
  }
  return {anims};
})();
