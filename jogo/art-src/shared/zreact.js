/* ZREACT — fonte de arte (editável). Build: npm run art */
/* Reações físicas e golpes extras dos zumbis comuns, escritos como DESVIO da pose de descanso (REST) de cada
   rig — assim o mesmo molde serve pro Errante, Corredor, Gritador, Saltador... e respeita a anatomia de cada um
   (só mexe nas juntas que o rig tem). Usado pelo motor (src/expedition/ai/index.ts e moveset.ts):
     airUp   = lançado subindo (corpo esticado/arqueado pra trás) · 4 quadros
     tumble  = girando no ar em loop (8 quadros: de frente → de quina → de COSTAS → de cabeça pra baixo → de frente;
               usa a vista 2.5D do PIX.compose: vw=1 costas, vsx = largura do quadro "de quina")
     airDown = caindo de costas/de lado · 3 quadros
     bounce  = quique no chão (impacto achatado → sobe um pouco → assenta) · 4 quadros, z = altura do quique
     grabbed = agarrado pela gola, pés balançando, unhando o lutador
     swipe/flop/flip/lunge = moldes de golpe (hit = quadro do dano, reach = alcance, z = altura por quadro) */
const ZREACT=(function(){
  const T={
    // lançado subindo: o golpe estica o corpo, cabeça e braços jogados pra trás, pernas atrasadas (stretch)
    airUp:{n:4,dur:i=>[60,80,90,110][i],f:[
      {flash:1,rot:-8,lean:-24,hunch:-18,head:-12,jaw:24,hx:-4,aFs:120,aFe:150,aBs:100,aBe:130,lFh:-8,lFk:-4,lBh:-20,lBk:-34,vsy:1.08},
      {rot:-18,lean:-30,hunch:-24,head:-18,jaw:28,hx:-5,aFs:150,aFe:176,aBs:136,aBe:164,lFh:-14,lFk:-10,lBh:-26,lBk:-46,vsy:1.1},
      {rot:-30,lean:-32,hunch:-26,head:-20,jaw:22,hx:-5,aFs:166,aFe:196,aBs:152,aBe:186,lFh:-6,lFk:-20,lBh:-24,lBk:-56,vsy:1.04},
      {rot:-44,lean:-24,hunch:-18,head:-14,jaw:26,hx:-4,aFs:150,aFe:176,aBs:170,aBe:200,lFh:14,lFk:-30,lBh:-10,lBk:-60,vsx:0.86}]},
    // girando no ar: o ângulo VISUAL avança ~45° por quadro; os quadros de costas (vw, espelhados) usam o rot
    // contado de novo (espelhar inverte o sentido) e a troca frente↔costas cai de cabeça pra baixo / em pé, onde o
    // sub-quadro do tween (poseAt) não dá salto. Alterna corpo encolhido e aberto.
    tumble:{n:8,dur:()=>60,loop:1,f:[
      {rot:-20,lean:-20,hunch:-14,head:-14,jaw:22,aFs:150,aFe:170,aBs:120,aBe:150,lFh:40,lFk:-30,lBh:10,lBk:-50},
      {rot:-65,lean:10,hunch:16,head:10,jaw:16,aFs:70,aFe:20,aBs:60,aBe:10,lFh:80,lFk:-70,lBh:60,lBk:-80,vsx:0.82},
      {rot:-110,lean:4,hunch:6,head:4,jaw:30,aFs:110,aFe:150,aBs:40,aBe:90,lFh:40,lFk:-10,lBh:-10,lBk:-40,vsx:0.62},
      {rot:-160,vsx:0.9,lean:-16,hunch:-12,head:-12,jaw:20,aFs:160,aFe:190,aBs:130,aBe:160,lFh:30,lFk:-10,lBh:0,lBk:-40},
      {rot:-155,vw:1,lean:12,hunch:18,head:12,jaw:14,aFs:60,aFe:10,aBs:50,aBe:0,lFh:84,lFk:-76,lBh:64,lBk:-84},
      {rot:-110,vw:1,lean:2,hunch:4,head:0,jaw:30,aFs:120,aFe:150,aBs:60,aBe:100,lFh:30,lFk:-6,lBh:-14,lBk:-40,vsx:0.62},
      {rot:-65,vw:1,lean:-18,hunch:-12,head:-14,jaw:26,aFs:170,aFe:196,aBs:140,aBe:170,lFh:36,lFk:-20,lBh:4,lBk:-44,vsx:0.84},
      {rot:-20,vw:1,lean:6,hunch:10,head:6,jaw:18,aFs:90,aFe:50,aBs:70,aBe:30,lFh:70,lFk:-60,lBh:44,lBk:-70}]},
    // caindo: de costas pro chão, braços e pernas pra cima (o corpo "procura" o chão)
    airDown:{n:3,dur:i=>[90,90,110][i],f:[
      {rot:-62,lean:-8,hunch:-6,head:-10,jaw:26,aFs:160,aFe:186,aBs:136,aBe:166,lFh:50,lFk:10,lBh:30,lBk:-10},
      {rot:-76,lean:-4,hunch:-4,head:-14,jaw:30,aFs:170,aFe:200,aBs:150,aBe:180,lFh:56,lFk:20,lBh:36,lBk:0,vsx:0.94},
      {rot:-86,lean:0,hunch:-2,head:-16,jaw:34,aFs:176,aFe:210,aBs:160,aBe:190,lFh:60,lFk:30,lBh:40,lBk:10}]},
    // quique: bate achatado (flash), sobe um pouco com tudo solto, cai e assenta
    bounce:{n:4,z:[0,7,3,0],dur:i=>[70,110,90,120][i],f:[
      {flash:1,rot:-90,lean:4,hunch:-20,head:-4,jaw:36,aFs:-110,aFe:-130,aBs:-96,aBe:-120,lFh:30,lFk:20,lBh:16,lBk:6,vsy:0.78,vsx:1.1},
      {rot:-72,lean:-10,hunch:-6,head:-18,jaw:28,aFs:150,aFe:180,aBs:130,aBe:160,lFh:56,lFk:40,lBh:40,lBk:24,vsy:1.06},
      {rot:-84,lean:-4,hunch:-10,head:-12,jaw:30,aFs:-140,aFe:-160,aBs:-120,aBe:-140,lFh:44,lFk:24,lBh:28,lBk:10},
      {rot:-90,lean:0,hunch:-16,head:-8,jaw:34,aFs:-120,aFe:-140,aBs:-106,aBe:-126,lFh:36,lFk:12,lBh:22,lBk:2,vsy:0.94}]},
    grabbed:{n:4,dur:()=>110,loop:1,f:[
      {lean:-10,hunch:-8,head:10,jaw:16,aFs:60,aFe:70,aBs:40,aBe:60,lFh:-6,lFk:-2,lBh:8,lBk:10},
      {lean:-14,hunch:-10,head:14,jaw:6,aFs:80,aFe:50,aBs:70,aBe:90,lFh:6,lFk:10,lBh:-4,lBk:0},
      {lean:-12,hunch:-8,head:6,jaw:22,aFs:50,aFe:90,aBs:60,aBe:40,lFh:-4,lFk:4,lBh:10,lBk:14},
      {lean:-16,hunch:-12,head:16,jaw:10,aFs:90,aFe:60,aBs:50,aBe:80,lFh:8,lFk:12,lBh:-2,lBk:4}]},
    // tapa de revés: arma o braço lá atrás e varre em diagonal
    swipe:{n:7,hit:3,reach:38,dur:i=>[150,140,50,90,130,130,140][i],f:[
      {lean:-8,hunch:-6,head:8,jaw:10,aFs:100,aFe:140,aBs:-10,hx:-3},
      {lean:-14,hunch:-8,head:12,jaw:18,aFs:150,aFe:170,aBs:-20,aBe:-10,hx:-4},
      {lean:18,hunch:6,head:-6,jaw:22,aFs:60,aFe:40,smear:1,hx:6,lFh:8,lBh:-6},
      {lean:26,hunch:10,head:-10,jaw:24,aFs:20,aFe:-10,smear:1,hx:10,lFh:12,lBh:-10},
      {lean:24,hunch:10,head:-8,jaw:12,aFs:-20,aFe:-30,hx:10,lFh:12,lBh:-10},
      {lean:10,hunch:4,jaw:6,hx:4},
      {}]},
    // peixinho / barrigada voadora: pula e cai de cara em cima do lutador (área), levanta devagar
    flop:{n:8,hit:5,reach:40,z:[0,6,18,14,6,0,0,0],dur:i=>[180,90,90,80,70,60,260,200][i],f:[
      {lean:10,hunch:6,head:-4,jaw:10,lFh:20,lFk:-20,lBh:10,lBk:-20,aFs:-20,aBs:-20,hx:-2},
      {lean:-10,head:10,jaw:24,aFs:140,aFe:150,aBs:140,aBe:150,lFh:-10,lFk:-10,lBh:-10,lBk:-10},
      {rot:30,lean:20,jaw:30,aFs:160,aFe:170,aBs:160,aBe:170,lFh:-20,lBh:-30},
      {rot:60,lean:10,jaw:30,aFs:100,aFe:110,aBs:100,aBe:110,lFh:-26,lBh:-36},
      {rot:80,jaw:30,aFs:80,aFe:80,aBs:80,aBe:80,lFh:-30,lBh:-40,hx:6},
      {rot:88,jaw:40,flash:1,aFs:70,aFe:60,aBs:70,aBe:60,lFh:-30,lBh:-40,hx:8},
      {rot:40,lean:30,hunch:10,jaw:20,aFs:20,aFe:10,aBs:20,aBe:10,lFh:30,lFk:-20,hx:6},
      {}]},
    // mortal pra trás com chute: as pernas de mola passam por cima e descem no alvo
    flip:{n:8,hit:4,reach:42,z:[0,10,26,30,20,6,0,0],dur:i=>[170,80,70,60,70,90,160,160][i],f:[
      {lean:12,hunch:8,head:-6,jaw:8,aFs:-20,aBs:-20},
      {rot:-60,lean:-6,head:10,jaw:16,aFs:80,aBs:80},
      {rot:-140,head:10,jaw:20,aFs:120,aBs:120,lFh:20,lBh:20},
      {rot:-220,head:8,jaw:24,aFs:120,aBs:120,lFh:30,lBh:30,smear:1},
      {rot:-300,head:4,jaw:28,aFs:60,aBs:60,lFh:10,lBh:10,smear:1},
      {rot:-350,lean:10,jaw:16,aFs:20,aBs:20},
      {lean:16,hunch:10,jaw:10},
      {}]},
    // bote de mordida: recua o pescoço e estica tudo pra frente
    lunge:{n:7,hit:3,reach:36,dur:i=>[160,150,50,140,130,130,140][i],f:[
      {lean:-10,head:10,jaw:20,hx:-2},
      {lean:-16,head:14,jaw:30,hx:-4,aFs:20,aBs:20},
      {lean:30,hunch:14,head:-14,jaw:34,hx:8,aFs:60,aFe:50,aBs:50,aBe:40,smear:1,lFh:10,lBh:-10},
      {lean:34,hunch:16,head:-18,jaw:0,hx:10,aFs:70,aFe:40,aBs:60,aBe:30,lFh:12,lBh:-12},
      {lean:28,hunch:12,head:-12,jaw:10,hx:8,aFs:40,aBs:30},
      {lean:10,hunch:4,jaw:8,hx:3},
      {}]},
  };
  const ABS={flash:1,smear:1,vw:1,vsx:1,vsy:1}; // vw/vsx/vsy = vista 2.5D (PIX.compose), passam direto pro rig
  function pose(REST,d){ const o={}; for(const k in d){ if(!(k in REST)&&!ABS[k]) continue; o[k]=ABS[k]?d[k]:REST[k]+d[k]; } return o; }
  // add(ANIMS, REST, {tumble:1, grabbed:1, moves:{nomeDaAnim:['molde','Nome',{extras}]}})
  function add(ANIMS,REST,o){
    o=o||{}; const mk=(id,nome,ex)=>{ const t=T[id]; const a=Object.assign({nome,n:t.n,dur:t.dur,pose:i=>pose(REST,t.f[i])},t.hit!=null?{hit:t.hit,reach:t.reach}:{},t.z?{z:t.z}:{},ex||{}); return a; };
    if(o.tumble!==false){ ANIMS.tumble=mk('tumble','Voando (girando)'); if(!ANIMS.airUp) ANIMS.airUp=mk('airUp','No ar: subindo'); if(!ANIMS.airDown) ANIMS.airDown=mk('airDown','No ar: caindo'); if(!ANIMS.bounce) ANIMS.bounce=mk('bounce','Quique no chão'); }
    if(o.grabbed!==false) ANIMS.grabbed=mk('grabbed','Agarrado (esperneia)');
    Object.entries(o.moves||{}).forEach(([k,[id,nome,ex]])=>{ if(!ANIMS[k]) ANIMS[k]=mk(id,nome,ex); });
    return ANIMS;
  }
  return {add,T};
})();
