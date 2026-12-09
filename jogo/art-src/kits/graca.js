/* GRACA_KIT — fonte de arte (editável). Build: npm run art */
/* Kit exclusivo da Graça (rig ENFE, hub/enfe.js). DESIGN-ELENCO.md 2.5 e src/data/elenco/graca.ts.
   Silhueta: em pé, compacta, precisa; a ferramenta conduz o corpo (maleta pesada puxa o follow-through, seringa em
   esgrima, pás do desfibrilador com as duas mãos). Ritmo: lento e preciso (antecipação longa, ativo curto, recuperação longa).
   Padrão Cosmic Invasion: antecipação de quina (tw<0, vsx<1), 1–2 quadros de rastro, impacto esticado (vsy>1),
   follow-through passando do ponto, squash (vsy<1) no apoio.
   Campos extras de pose lidos pelo frame() da ENFE:
     tool: 0 maleta na mão · 1 injeção gigante · 2 pás do desfibrilador (duas mãos, cabo entre elas) ·
           3 mãos livres (maleta presa nas costas) · 4 caneta de adrenalina · 5 mãos vazias (a maleta foi arremessada)
     op:1 mão aberta · zap:1..3 faísca nas pás · maca:1|2 maca na frente (2 = empurrada pra longe)
     kitDown:1 maleta aberta no chão (lid 0/1 tampa, glow 1..3 luz) · fx:2..6 cura subindo · lunar:1 cura vermelho-lua
   Campos de anim (motor): hits/hitsx (iguais a graca.ts), z, move, grab/hold/release/toss, fxAt {quadro:'graca_*'}. Todas kf:1. */
const GRACA_KIT=(function(){
  function anims(G){
    const A=(arr)=>i=>G(arr[i]);
    const KN={lFh:90,lFk:-14,lBh:6,lBk:-96,nowide:1}; // ajoelhada
    const HOLD=(o)=>Object.assign({tool:2,tw:-0.7,vsx:0.88,lean:-4,hx:-2,lFh:30,lBh:-26,brow:1},o);
    return {
      /* ---------- BASIC ---------- */
      // MALETADA LATERAL: pêndulo — a maleta pendurada atrás passa rente ao chão e sobe no queixo (a maleta puxa ela)
      maletaLat:{nome:'Maletada lateral',n:6,kf:1,hits:{3:1},hitsx:{3:{m:0.9,reach:46}},move:[0,10,40,30,10,0],dur:i=>[100,60,40,110,110,120][i],pose:A([
        {tw:-0.8,vsx:0.86,lean:-6,hx:-3,aFs:-30,aFe:-20,bA:-40,aBs:40,aBe:100,lFh:24,lFk:2,lBh:-22,lBk:-32,brow:1},
        {tw:-0.2,lean:6,aFs:10,aFe:20,bA:10,smear:2,sa:-40,aBs:20,aBe:70,lFh:36,lBh:-26,mouth:1,brow:1},
        {tw:0.5,lean:10,hx:6,aFs:60,aFe:70,bA:70,smear:3,sa:-30,aBs:-20,aBe:20,lFh:46,lFk:8,lBh:-30,mouth:2,brow:1},
        {tw:1,vsy:1.05,lean:-4,hx:10,head:-6,aFs:104,aFe:112,bA:116,smear:3,sa:0,impact:1,aBs:-50,aBe:-20,lFh:50,lFk:10,lBh:-34,lBk:-40,mouth:2,brow:1},
        {tw:1,vsx:0.9,lean:-10,hx:12,aFs:150,aFe:166,bA:176,smear:1,sa:60,aBs:-40,aBe:-10,lFh:52,lFk:8,lBh:-36,lBk:-42,mouth:1},
        {lean:8,hx:4,aFs:60,aFe:110,bA:150,aBs:40,aBe:100}])},
      // MALETADA POR CIMA: maleta nas duas mãos acima da cabeça (na ponta do pé) e esmaga no chão (squash)
      maletaCima:{nome:'Maletada por cima',n:6,kf:1,hits:{3:1},hitsx:{3:{m:1,reach:46}},fxAt:{3:'bounceDust'},move:[0,0,30,20,0,0],dur:i=>[90,80,40,120,110,120][i],pose:A([
        {vsy:1.05,lean:-12,head:-8,aFs:166,aFe:178,bA:186,aBs:160,aBe:176,lFh:24,lFk:0,lBh:-20,lBk:-28,brow:1,mouth:1},
        {tw:-0.6,vsx:0.88,vsy:1.06,lean:-18,head:-10,aFs:176,aFe:196,bA:210,aBs:170,aBe:190,lFh:22,lBh:-18,brow:1,mouth:1},
        {tw:0.5,lean:18,hx:6,aFs:120,aFe:110,bA:90,smear:3,sa:210,aBs:114,aBe:104,lFh:44,lFk:6,lBh:-30,mouth:2},
        {tw:1,vsy:0.88,lean:42,hx:12,head:-12,aFs:60,aFe:36,bA:2,smear:2,sa:150,impact:2,aBs:56,aBe:34,lFh:70,lFk:-14,lBh:-20,lBk:-70,mouth:2,brow:1},
        {tw:0.8,vsy:0.94,lean:38,hx:12,aFs:56,aFe:40,bA:24,aBs:50,aBe:36,lFh:66,lFk:-10,lBh:-22,lBk:-66,mouth:1},
        {lean:16,hx:6,aFs:40,aFe:100,bA:150,aBs:40,aBe:100}])},
      // INJEÇÃO: troca pra seringa gigante e entra em estocada de esgrima (braço de trás pra cima), aperta o êmbolo
      injecao:{nome:'Injeção (seda)',n:7,kf:1,hits:{3:1},hitsx:{3:{m:1.3,reach:60,sedate:4}},move:[0,-20,160,40,0,-20,0],dur:i=>[110,90,40,150,120,110,120][i],pose:A([
        {tool:1,tw:-0.8,vsx:0.86,lean:-6,hx:-2,aFs:-10,aFe:96,bA:92,aBs:-40,aBe:-10,lFh:24,lBh:-20,brow:1,mouth:1},
        {tool:1,tw:-0.5,lean:-10,hx:-4,aFs:-30,aFe:90,bA:92,aBs:-130,aBe:-170,lFh:20,lFk:0,lBh:-18,lBk:-30,brow:1},
        {tool:1,tw:0.5,lean:18,hx:12,aFs:80,aFe:90,bA:91,smear:1,sa:100,aBs:-110,aBe:-150,lFh:70,lFk:16,lBh:-50,lBk:-56,mouth:2,brow:1},
        {tool:1,tw:1,lean:28,hx:22,head:-10,aFs:92,aFe:92,bA:92,impact:1,fx:1,aBs:-100,aBe:-130,lFh:80,lFk:24,lBh:-56,lBk:-58,mouth:2,brow:1},
        {tool:1,tw:1,lean:26,hx:22,head:-8,aFs:94,aFe:92,bA:94,aBs:80,aBe:96,lFh:80,lFk:24,lBh:-56,lBk:-58,mouth:1,brow:1},
        {tool:1,tw:0.4,lean:8,hx:12,aFs:40,aFe:100,bA:110,aBs:-20,aBe:20,lFh:50,lBh:-36,mouth:3},
        {}])},
      /* ---------- LAUNCH: MALETADA DE BAIXO (agacha, sobe com o corpo todo e a maleta aponta pro céu) ---------- */
      maletaLanca:{nome:'Maletada de baixo (lança)',n:7,kf:1,kind:'launcher',hits:{3:1},hitsx:{3:{m:1.1,launch:1,reach:46}},move:[0,0,40,20,0,0,0],dur:i=>[90,70,40,120,110,110,120][i],pose:A([
        {vsy:0.86,lean:30,head:4,aFs:20,aFe:-10,bA:-10,aBs:20,aBe:-6,lFh:66,lFk:-30,lBh:-6,lBk:-80,brow:1},
        {tw:-0.6,vsx:0.88,vsy:0.84,lean:36,aFs:10,aFe:-20,bA:-30,aBs:10,aBe:-16,lFh:76,lFk:-36,lBh:0,lBk:-92,brow:1,mouth:1},
        {nowide:1,tw:0.4,vsy:1.04,lean:6,hx:4,aFs:80,aFe:90,bA:100,smear:2,sa:-30,aBs:70,aBe:84,lFh:50,lFk:0,lBh:-24,lBk:-40,mouth:2},
        {nowide:1,plant:0,lift:6,tw:1,vsy:1.12,lean:-12,head:-12,hx:6,aFs:168,aFe:176,bA:182,smear:3,sa:-10,impact:2,aBs:160,aBe:172,lFh:20,lFk:4,lBh:-20,lBk:-30,mouth:2,brow:1},
        {nowide:1,plant:0,lift:8,tw:0.8,vsx:0.92,lean:-14,aFs:176,aFe:190,bA:200,aBs:168,aBe:186,lFh:40,lFk:10,lBh:-10,lBk:-40,mouth:1},
        {vsy:0.9,lean:20,aFs:60,aFe:80,bA:120,aBs:40,aBe:80,lFh:56,lFk:-14,lBh:-12,lBk:-66},
        {}])},
      /* ---------- AIR: SERINGA DE CIMA (estoca na diagonal pra baixo, seda) ---------- */
      airSeringa:{nome:'Seringa de cima',n:5,kf:1,hits:{2:1},hitsx:{2:{m:1,air:1,reach:50,sedate:3}},dur:i=>[60,40,90,90,110][i],pose:A([
        {nowide:1,plant:0,tool:1,tw:-0.9,vsx:0.86,lean:-12,head:-6,aFs:160,aFe:200,bA:220,aBs:60,aBe:110,lFh:100,lFk:10,lBh:20,lBk:-60,brow:1,mouth:1},
        {nowide:1,plant:0,tool:1,tw:0.3,lean:10,aFs:100,aFe:80,bA:80,smear:2,sa:220,aBs:-10,aBe:30,lFh:90,lFk:6,lBh:16,lBk:-60,mouth:2},
        {nowide:1,plant:0,tool:1,tw:1,vsy:1.05,lean:24,hx:4,head:-10,aFs:60,aFe:46,bA:44,impact:1,fx:1,aBs:-40,aBe:-10,lFh:80,lFk:-6,lBh:10,lBk:-70,mouth:2,brow:1},
        {nowide:1,plant:0,tool:1,tw:0.8,lean:20,aFs:56,aFe:44,bA:44,aBs:-30,aBe:0,lFh:84,lFk:0,lBh:16,lBk:-60,mouth:1},
        {nowide:1,plant:0,lean:4,aFs:60,aFe:110,bA:150,lFh:96,lFk:10,lBh:30,lBk:-50}])},
      /* ---------- MERGULHO: MALETA NO CHÃO (sobe com a maleta acima da cabeça e cai ajoelhada cravando) ---------- */
      maletaChao:{nome:'Maleta no chão',n:7,kf:1,kind:'dive',hits:{4:1},hitsx:{4:{m:1.4,heavy:1,knock:1,around:44,reach:44,slam:1}},fxAt:{4:'bounceDust'},z:[0,14,32,36,12,0,0],move:[0,60,70,60,20,0,0],dur:i=>[90,70,90,50,160,110,120][i],pose:A([
        {vsy:0.86,lean:24,aFs:30,aFe:60,bA:120,aBs:20,aBe:60,lFh:66,lFk:-30,lBh:-6,lBk:-80,brow:1},
        {nowide:1,plant:0,vsy:1.1,lean:-10,head:-8,aFs:170,aFe:180,bA:190,aBs:160,aBe:176,lFh:20,lFk:0,lBh:-20,lBk:-26,mouth:1,brow:1},
        {nowide:1,plant:0,tw:-0.6,vsx:0.88,lean:-16,aFs:176,aFe:200,bA:214,aBs:170,aBe:194,lFh:110,lFk:20,lBh:70,lBk:-30,mouth:1,brow:1},
        {nowide:1,plant:0,tw:0.6,vsy:1.06,lean:20,hx:6,aFs:110,aFe:96,bA:80,smear:3,sa:214,aBs:104,aBe:90,lFh:80,lFk:10,lBh:30,lBk:-40,mouth:2},
        Object.assign({},KN,{tw:1,vsy:0.84,lean:44,hx:12,head:-12,aFs:64,aFe:40,bA:0,impact:2,aBs:58,aBe:36,mouth:2,brow:1}),
        Object.assign({},KN,{tw:0.8,vsy:0.94,lean:38,hx:12,head:-8,aFs:60,aFe:44,bA:6,aBs:54,aBe:40,mouth:1}),
        {lean:16,hx:6,aFs:40,aFe:100,bA:150,aBs:40,aBe:100}])},
      /* ---------- AGARRÃO: IMOBILIZAÇÃO (chave de braço; o parceiro bate com crítico) ---------- */
      imobiliza:{nome:'Imobilização',n:6,kf:1,kind:'grab',grab:1,hits:{3:1},hitsx:{3:{m:0.4,held:1}},hold:[[24,0],[20,0],[20,0],[19,1],[20,0],[20,0]],move:[40,20,0,0,0,0],dur:i=>[80,100,120,90,120,140][i],pose:A([
        {tool:3,op:1,lean:16,hx:6,aFs:80,aFe:90,aBs:70,aBe:90,lFh:44,lBh:-34,mouth:1,brow:1},
        {tool:3,vsy:0.95,lean:22,hx:10,aFs:70,aFe:150,aBs:96,aBe:70,lFh:50,lFk:8,lBh:-36,brow:2,mouth:1},
        {tool:3,lean:20,hx:10,aFs:68,aFe:154,aBs:94,aBe:66,lFh:50,lFk:8,lBh:-36,brow:2},
        {tool:3,tw:0.4,vsy:0.94,lean:26,hx:11,aFs:62,aFe:162,aBs:100,aBe:60,lFh:52,lFk:10,lBh:-38,brow:2,mouth:2,impact:1},
        {tool:3,lean:20,hx:10,head:-10,aFs:68,aFe:154,aBs:94,aBe:66,lFh:50,lFk:8,lBh:-36,brow:1,mouth:1},
        {tool:3,lean:20,hx:10,head:-4,aFs:68,aFe:154,aBs:94,aBe:66,lFh:50,lFk:8,lBh:-36,brow:2,blink:1}])},
      // EMPURRÃO (→J): mãos abertas no peito do zumbi, empurra com o corpo todo
      empurrao:{nome:'Empurrão',n:6,kf:1,kind:'throw',hits:{3:1},hitsx:{3:{m:0.9,knock:1,reach:30}},hold:[[20,0],[16,0],[22,0],[30,0],[34,0],[34,0]],release:3,toss:{vx:190,vz:40},move:[0,-10,60,30,0,0],dur:i=>[80,90,40,120,110,120][i],pose:A([
        {tool:3,op:1,lean:14,hx:4,aFs:80,aFe:96,aBs:78,aBe:94,lFh:38,lBh:-30,mouth:1,brow:1},
        {tool:3,op:1,tw:-0.6,vsx:0.88,lean:-8,hx:-2,aFs:40,aFe:140,aBs:44,aBe:136,lFh:30,lBh:-26,brow:1,mouth:1},
        {tool:3,op:1,tw:0.5,lean:20,hx:8,aFs:84,aFe:96,aBs:80,aBe:94,smear:1,sa:120,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2},
        {tool:3,op:1,tw:1,vsy:1.04,lean:32,hx:16,head:-10,aFs:92,aFe:90,aBs:88,aBe:88,impact:2,lFh:70,lFk:14,lBh:-50,lBk:-54,mouth:2,brow:1},
        {tool:3,op:1,tw:0.8,lean:26,hx:16,aFs:90,aFe:84,aBs:86,aBe:80,lFh:66,lFk:12,lBh:-48,lBk:-52,mouth:3},
        {}])},
      // PARA O ALTO (↑J): agacha embaixo do zumbi e o ergue com os braços esticados (lança alto)
      jogaCima:{nome:'Para o alto',n:6,kf:1,kind:'throw',hits:{2:1},hitsx:{2:{m:0.8,launch:1,hi:1,reach:30}},hold:[[16,0],[16,-2],[14,22],[14,40],[14,40],[14,40]],release:2,toss:{vx:30,vz:260},dur:i=>[90,100,60,140,110,120][i],pose:A([
        {tool:3,op:1,vsy:0.88,lean:30,hx:6,aFs:70,aFe:110,aBs:66,aBe:104,lFh:66,lFk:-24,lBh:-6,lBk:-80,brow:1,mouth:1},
        {tool:3,op:1,vsy:0.84,lean:34,hx:6,aFs:60,aFe:120,aBs:56,aBe:116,lFh:74,lFk:-30,lBh:0,lBk:-90,brow:2,mouth:2},
        {tool:3,op:1,nowide:1,vsy:1.1,lean:-8,head:-14,hx:6,aFs:170,aFe:176,aBs:166,aBe:174,smear:2,sa:60,impact:2,lFh:20,lFk:4,lBh:-22,lBk:-30,mouth:2,brow:1},
        {tool:3,op:1,nowide:1,vsy:1.04,lean:-12,head:-16,hx:6,aFs:176,aFe:182,aBs:172,aBe:180,lFh:20,lFk:2,lBh:-22,lBk:-30,mouth:3},
        {tool:3,op:1,lean:4,aFs:120,aFe:150,aBs:110,aBe:140,mouth:3,brow:3},
        {}])},
      /* ---------- CHARGE: DESFIBRILADOR (esfrega as pás, "afasta!", choque com as duas mãos) ---------- */
      desfibHold:{nome:'Desfibrilador: carregando',n:4,kf:1,loop:1,dur:()=>70,pose:A([
        HOLD({aFs:60,aFe:150,aBs:66,aBe:146,zap:1,mouth:1}),
        HOLD({aFs:40,aFe:120,aBs:84,aBe:172,zap:2,lean:-5}),
        HOLD({aFs:62,aFe:152,aBs:64,aBe:144,zap:1,mouth:2}),
        HOLD({aFs:42,aFe:122,aBs:82,aBe:170,zap:2,lean:-6})])},
      desfibRel:{nome:'Desfibrilador: choque',n:6,kf:1,hits:{2:1},hitsx:{2:{m:1.2,reach:50,stun:1.2}},fxAt:{2:'graca_raio'},move:[0,60,40,-30,0,0],dur:i=>[80,40,160,120,110,120][i],pose:A([
        {tool:2,tw:-1,vsx:0.86,vsy:1.04,lean:-14,head:-8,hx:-4,aFs:150,aFe:180,aBs:160,aBe:190,lFh:24,lBh:-22,zap:2,mouth:2,brow:1},
        {tool:2,tw:0.4,lean:14,hx:8,aFs:96,aFe:100,aBs:100,aBe:104,smear:2,sa:200,lFh:56,lFk:10,lBh:-40,lBk:-46,mouth:2,zap:1},
        {tool:2,tw:1,vsy:1.04,lean:28,hx:16,head:-10,aFs:92,aFe:92,aBs:86,aBe:88,impact:2,zap:3,lFh:70,lFk:14,lBh:-50,lBk:-54,mouth:2,brow:1},
        {tool:2,tw:0.8,vsy:0.92,lean:-8,hx:8,head:-6,aFs:70,aFe:110,aBs:66,aBe:104,lFh:50,lBh:-36,mouth:4,brow:2,zap:1},
        {tool:2,lean:6,hx:6,aFs:40,aFe:80,aBs:30,aBe:70,mouth:1},
        {tool:2,aFs:30,aFe:90,aBs:40,aBe:100}])},
      /* ---------- SPRINT: MACA DESGOVERNADA ---------- */
      maca:{nome:'Maca desgovernada',n:6,kf:1,kind:'dash',hits:{2:1,5:2},hitsx:{2:{m:0.8,reach:30},5:{m:1.4,knock:1,reach:30}},move:[120,220,240,220,240,60],dur:i=>[80,70,70,70,70,160][i],pose:A([
        {maca:1,tool:3,lean:20,aFs:70,aFe:80,aBs:66,aBe:76,lFh:50,lFk:0,lBh:-30,lBk:-60,brow:1,mouth:1},
        {maca:1,tool:3,nowide:1,plant:0,lean:30,head:-10,lift:2,aFs:84,aFe:90,aBs:80,aBe:86,lFh:60,lFk:-10,lBh:-40,lBk:-90,mouth:2,brow:1},
        {maca:1,tool:3,nowide:1,plant:0,lean:32,head:-10,lift:3,aFs:84,aFe:90,aBs:80,aBe:86,lFh:-20,lFk:-70,lBh:50,lBk:-4,mouth:2,brow:1},
        {maca:1,tool:3,nowide:1,plant:0,lean:30,head:-10,lift:1,aFs:84,aFe:90,aBs:80,aBe:86,lFh:60,lFk:-10,lBh:-40,lBk:-90,mouth:2,brow:1},
        {maca:1,tool:3,nowide:1,plant:0,lean:32,head:-10,lift:3,aFs:84,aFe:90,aBs:80,aBe:86,lFh:-20,lFk:-70,lBh:50,lBk:-4,mouth:2,brow:1},
        {maca:2,tool:3,op:1,tw:1,vsy:1.04,lean:34,hx:12,aFs:92,aFe:90,aBs:88,aBe:88,lFh:70,lFk:14,lBh:-50,lBk:-54,mouth:2,brow:1}])},
      /* ---------- ESQUIVA: PASSO LATERAL (pulinho de lado na faixa de profundidade) ---------- */
      sidestep:{nome:'Passo lateral',n:4,kf:1,kind:'dodge',dur:i=>[50,110,70,90][i],pose:A([
        {vsy:0.88,tw:-0.6,vsx:0.82,lean:14,aFs:34,aFe:104,bA:156,lFh:44,lFk:-20,lBh:-10,lBk:-70,brow:1},
        {nowide:1,plant:0,lift:8,vsx:0.66,vsy:1.06,lean:4,head:-8,aFs:20,aFe:70,bA:120,aBs:-30,aBe:10,lFh:20,lFk:-30,lBh:-10,lBk:-50,mouth:1,brow:1},
        {vsy:0.86,vsx:0.84,tw:0.4,lean:16,lFh:50,lFk:-18,lBh:-14,lBk:-72,aFs:40,aFe:100,bA:150,brow:1},
        {}])},
      /* ---------- SPECIAL U: BENZEDURA (ajoelha, junta as mãos, ergue e a cura sobe) ---------- */
      spBenze:{nome:'Benzedura',n:8,kf:1,fxAt:{3:'graca_cruz'},dur:i=>[110,130,120,140,140,140,120,160][i],pose:A([
        {tool:3,op:1,lean:10,aFs:60,aFe:120,aBs:56,aBe:116,lFh:40,lBh:-30,brow:1},
        Object.assign({},KN,{tool:3,op:1,blink:2,vsy:0.96,lean:16,head:6,aFs:40,aFe:150,aBs:36,aBe:146}),
        Object.assign({},KN,{tool:3,op:1,blink:2,lean:14,head:8,aFs:44,aFe:156,aBs:40,aBe:152,fx:2}),
        Object.assign({},KN,{tool:3,op:1,vsy:1.04,lean:-6,head:-12,aFs:150,aFe:166,aBs:140,aBe:160,fx:3,mouth:3,brow:3}),
        Object.assign({},KN,{tool:3,op:1,vsy:1.04,lean:-6,head:-12,aFs:154,aFe:170,aBs:144,aBe:164,fx:4,mouth:3,brow:3}),
        Object.assign({},KN,{tool:3,op:1,lean:-4,head:-10,aFs:150,aFe:166,aBs:140,aBe:160,fx:5,mouth:3,brow:3,blink:2}),
        {tool:3,op:1,lean:4,aFs:100,aFe:140,aBs:90,aBe:130,fx:6,mouth:3,brow:1},
        {mouth:3,brow:3}])},
      /* ---------- SPECIAL I: ADRENALINA (ergue a caneta, "click", arremessa pro parceiro, joinha) ---------- */
      spAdren:{nome:'Adrenalina',n:6,kf:1,fxAt:{3:'graca_seringa'},dur:i=>[100,140,80,60,120,180][i],pose:A([
        {tool:4,lean:4,head:6,aFs:30,aFe:100,bA:180,aBs:20,aBe:60,mouth:1,brow:1},
        {tool:4,vsy:1.04,lean:-6,head:-8,aFs:150,aFe:170,bA:180,aBs:-20,aBe:20,mouth:3,brow:3,impact:1},
        {tool:4,tw:-1,vsx:0.86,lean:-14,hx:-4,aFs:170,aFe:220,bA:230,aBs:80,aBe:100,lFh:26,lBh:-22,mouth:2,brow:1},
        {tool:3,op:1,tw:0.6,lean:24,hx:10,aFs:100,aFe:96,smear:3,sa:230,aBs:-30,aBe:0,lFh:60,lFk:10,lBh:-40,lBk:-50,mouth:2,brow:1},
        {tool:3,op:1,tw:1,vsx:0.92,lean:28,hx:12,aFs:96,aFe:80,aBs:-40,aBe:-10,lFh:64,lFk:12,lBh:-44,lBk:-52,mouth:3},
        {tool:3,lean:2,aFs:60,aFe:170,aBs:20,aBe:60,mouth:3,brow:3,blink:2}])},
      /* ---------- SPECIAL O: PLANTÃO LUNAR (abre a maleta no chão, a luz sobe e cura todo mundo) ---------- */
      spPlantao:{nome:'Plantão Lunar',n:10,kf:1,fxAt:{4:'graca_cruz'},dur:i=>[110,120,120,110,140,140,140,140,130,200][i],pose:A([
        {lean:20,hx:4,aFs:60,aFe:30,bA:10,aBs:30,aBe:60,lFh:60,lFk:-20,lBh:-10,lBk:-70,brow:1,mouth:1},
        Object.assign({},KN,{tool:3,op:1,kitDown:1,lid:0,vsy:0.92,lean:30,head:6,aFs:50,aFe:30,aBs:44,aBe:24,mouth:1,brow:1}),
        Object.assign({},KN,{tool:3,op:1,kitDown:1,lid:1,glow:1,lean:20,head:-4,aFs:70,aFe:110,aBs:60,aBe:100,mouth:4,brow:3}),
        {tool:3,op:1,kitDown:1,lid:1,glow:2,lean:-4,head:-10,aFs:120,aFe:150,aBs:110,aBe:140,lFh:44,lFk:-6,lBh:-24,lBk:-50,mouth:3,brow:3},
        {tool:3,op:1,kitDown:1,lid:1,glow:3,fx:2,lunar:1,vsy:1.06,lean:-10,head:-14,aFs:140,aFe:160,aBs:150,aBe:170,lFh:30,lBh:-24,mouth:3,brow:3},
        {tool:3,op:1,kitDown:1,lid:1,glow:3,fx:3,lunar:1,vsy:1.06,lean:-10,head:-14,aFs:142,aFe:164,aBs:152,aBe:172,lFh:30,lBh:-24,mouth:3,brow:3},
        {tool:3,op:1,kitDown:1,lid:1,glow:3,fx:4,lunar:1,vsy:1.04,lean:-8,head:-12,aFs:140,aFe:160,aBs:150,aBe:170,lFh:30,lBh:-24,mouth:3,brow:3,blink:2},
        {tool:3,op:1,kitDown:1,lid:1,glow:2,fx:5,lunar:1,lean:-6,head:-10,aFs:136,aFe:158,aBs:146,aBe:166,lFh:30,lBh:-24,mouth:3,brow:3},
        {tool:3,op:1,kitDown:1,lid:1,glow:1,fx:6,lunar:1,lean:0,aFs:100,aFe:130,aBs:90,aBe:120,lFh:34,lBh:-26,mouth:3},
        {tool:3,kitDown:1,lid:0,lean:2,aFs:40,aFe:170,aBs:20,aBe:60,mouth:3,brow:3}])},
      /* ---------- ASSIST: KIT DE CURA (arremessa a maleta por baixo pro líder) ---------- */
      assistKit:{nome:'Assist: kit de cura',n:5,kf:1,fxAt:{2:'graca_kit'},dur:i=>[100,50,90,120,160][i],pose:A([
        {tool:0,tw:-1,vsx:0.86,lean:-10,hx:-4,aFs:-30,aFe:-40,bA:-60,aBs:60,aBe:100,lFh:24,lBh:-20,brow:1,mouth:1},
        {tool:0,tw:0.3,lean:10,hx:4,aFs:60,aFe:90,bA:110,smear:3,sa:-50,aBs:20,aBe:60,lFh:50,lFk:8,lBh:-36,lBk:-44,mouth:2,brow:1},
        {tool:5,op:1,tw:1,vsy:1.04,lean:6,hx:6,aFs:130,aFe:140,aBs:0,aBe:40,lFh:50,lFk:8,lBh:-38,lBk:-46,mouth:3},
        {tool:5,op:1,tw:0.8,lean:4,hx:6,aFs:150,aFe:160,aBs:-10,aBe:30,mouth:3,brow:3},
        {tool:5,op:1,lean:2,aFs:160,aFe:176,aBs:20,aBe:60,mouth:3,brow:3,blink:2}])},
    };
  }
  return {anims};
})();
