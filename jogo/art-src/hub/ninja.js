/* NINJA — fonte de arte (editável). Build: npm run art */
/* Yumi Kage (rig próprio sobre RECRUTA_BASE, mesmas medidas ax/G/top/w dos recrutas): nipo-brasileira, entregadora de moto
   de dia, ninja de noite nos telhados de Santa Teresa. Silhueta: roupa preta justa com acabamento roxo, cachecol roxo longo
   esvoaçando atrás (o maior movimento secundário do elenco), máscara cobrindo nariz e boca, bandana com placa de metal
   e uma lua crescente gravada, rabo de cavalo alto, faixa (obi) roxa com shuriken presa, coldre de kunai na coxa,
   ataduras no antebraço e na canela, tênis de corrida. 4 tons por material (luz quente → sombra roxa).
   Contrato: frame(skin, anim, fi[, step[, modelo]]) — igual à Dandara; frameM/armaIcon vêm do RECRUTA_BASE.
   Campos extras de pose (kit em kits/yumi.js):
     prop  = mão da frente: (nada = kunai do modelo) | 'shuriken' (shuriken gigante) | 'nada' (mão vazia: selo, raio, esfera)
     spin  = giro da shuriken gigante (0..3)            · kB:1 kunai na mão de trás (o modelo kunai_dupla já põe sempre)
     cw    = vento no cachecol/rabo/bandana (0 pendurado … 3 esticado pra trás) · cph = fase da ondulação · cup:1 no ar (sobe)
     raio:1..3 Mão de Trovão (estalos azuis na mão; 3 = raios até o cotovelo e o chão) · rastro:1|2 raio deixado pra trás
     esfera:1..4 Esfera Espiral na mão (cresce; 4 = gigante com lâminas de lua em volta) · estouro:1|2 a esfera estoura à frente (gx)
     fumo:1..4 fumaça do "puf" (1 pé · 2 nuvem · 3 cobre o corpo · 4 restos) · selo:1|2 selo de mão (2 = brilho roxo)
     chakra:1|2 aura roxa subindo · sombras:1|2 três nuvens escuras onde nascem os clones · vulto:1|2 rastro de velocidade */
const NINJA=(function(){
  const {P2,lerp}=PIX;
  const PROPLEN=19;
  const D2R=Math.PI/180;
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const SC=(pts,s)=>pts.map(([x,y])=>[x*s,y*s]);
  const MOD=P=>(P&&P.modelo)||'kunai';

  /* ---------- tecido que balança (cachecol, rabo de cavalo, pontas da bandana): corrente de segmentos ----------
     o = ponto de saída (espaço atual) · len = comprimento · base = ângulo (rad, 0 = +x, PI/2 = pra baixo, PI = pra trás)
     P.cw (vento) estica pra trás, P.cup (no ar) levanta, P.cph faz a onda correr da raiz até a ponta */
  function chain(o,len,n,P,k,base){
    const wind=P.cw!==undefined?P.cw:1, ph=P.cph||0, up=P.cup||0, pts=[{x:o.x,y:o.y}];
    let x=o.x, y=o.y; const seg=len/n;
    for(let j=1;j<=n;j++){
      const t=j/n, droop=(3-Math.min(3,wind))/3*0.42*t;                 // pouco vento: a ponta cai
      const wave=Math.sin(ph*1.15+j*0.85+k*1.9)*(0.1+0.16*t)*(0.55+wind*0.3);
      const a=base+wave+droop*(Math.PI/2-base)-up*0.5*t;
      x+=Math.cos(a)*seg; y+=Math.sin(a)*seg; pts.push({x,y});
    }
    return pts;
  }
  function cloth(p,C,pts,w0,w1,lite){
    const n=pts.length-1, W=j=>w0+(w1-w0)*j/n;
    p.F(C[3]); for(let j=0;j<n;j++) p.cap(pts[j],pts[j+1],W(j)+0.7,W(j+1)+0.7);
    p.F(C[1]); for(let j=0;j<n;j++) p.cap(pts[j],pts[j+1],W(j),W(j+1));
    p.F(C[2]); for(let j=0;j<n;j++) p.cap({x:pts[j].x,y:pts[j].y+W(j)*0.45},{x:pts[j+1].x,y:pts[j+1].y+W(j+1)*0.45},W(j)*0.5,W(j+1)*0.5);
    if(lite){ p.F(C[0]); for(let j=0;j<Math.ceil(n*0.6);j++) p.cap({x:pts[j].x,y:pts[j].y-W(j)*0.45},{x:pts[j+1].x,y:pts[j+1].y-W(j+1)*0.45},W(j)*0.24,W(j+1)*0.24); }
  }
  const windAng=(P,lo,hi)=>{ const wnd=Math.min(3,P.cw!==undefined?P.cw:1); return (lo+(hi-lo)*wnd/3)*D2R; };

  /* ---------- armas (espaço local: +x = direção da mão, origem = punho; s = escala) ---------- */
  function kunai(p,M,s,lunar){
    const BL=lunar?M.lunarB:M.steel, WR=lunar?M.lunarW:M.wrap, RG=lunar?M.moon:M.steel;
    if(lunar){ p.F(M.lunarG[2]); p.poly(SC([[3.6,-4],[10,-5.2],[19,0],[10,5.2],[3.6,4]],s)); }
    // argola do cabo (lunar: lua crescente)
    if(lunar){ p.F(RG[3]); p.ell(-5.6*s,0,2.6*s,2.6*s); p.F(RG[1]); p.ell(-5.6*s,0,2.1*s,2.1*s); p.F(WR[2]); p.ell(-4.6*s,-0.6*s,1.7*s,1.7*s); }
    else { p.F(RG[3]); p.ell(-5.4*s,0,2.3*s,2.3*s); p.F(RG[1]); p.ell(-5.4*s,0,1.7*s,1.7*s); p.F(RG[3]); p.ell(-5.4*s,0,0.8*s,0.8*s); p.F(RG[0]); p.rect(-6.4*s,-1.6*s,0.8*s,0.6*s); }
    // cabo com fita
    p.F(WR[3]); p.rect(-3.8*s,-1.2*s,8*s,2.4*s); p.F(WR[1]); p.rect(-3.8*s,-1.2*s,8*s,1.4*s); p.F(WR[2]);
    [-3,-0.8,1.4,3.6].forEach(x=>p.poly(SC([[x,-1.2],[x+0.8,-1.2],[x+0.2,1.2],[x-0.6,1.2]],s)));
    // guarda
    p.F(BL[3]); p.rect(4*s,-1.7*s,1.2*s,3.4*s);
    // lâmina de folha: metade de cima na luz, de baixo na sombra, fio e brilho
    p.F(BL[3]); p.poly(SC([[5,-1.8],[9.6,-3.2],[16.6,0],[9.6,3.2],[5,1.8]],s));
    p.F(BL[1]); p.poly(SC([[5.3,-1.4],[9.6,-2.6],[15.8,-0.1],[9.6,0.1],[5.3,0.1]],s));
    p.F(BL[2]); p.poly(SC([[5.3,0.1],[9.6,0.1],[15.8,0],[9.6,2.6],[5.3,1.4]],s));
    p.F(BL[0]); p.rect(5.6*s,-0.4*s,8.2*s,0.6*s); p.rect(11.6*s,-1.6*s,1*s,0.6*s);
    if(lunar){ p.F(M.moon[0]); p.rect(7*s,-1.4*s,0.8*s,0.8*s); }
  }
  function kusa(p,M,s,P,icon){ // kusarigama: cabo de madeira, foice no alto, corrente com peso; faíscas azuis
    const W=M.wood, ST=M.steel, Z=M.zap, ph=(P&&P.cph)||0;
    // corrente pendurada atrás do punho até o peso
    const L=[[-5,0.6],[-7,1.8],[-9,3.4],[-10.8,5.4],[-12.4,7.6],[-13.6,10]];
    L.forEach(([x,y],k)=>{ p.F(ST[3]); p.ell(x*s,y*s,(k%2?1.4:1)*s,(k%2?1:1.4)*s); p.F(ST[1]); p.ell(x*s,y*s,(k%2?0.8:0.5)*s,(k%2?0.5:0.8)*s); });
    p.F(ST[3]); p.ell(-14.6*s,12.6*s,2.6*s,2.6*s); p.F(ST[2]); p.ell(-14.6*s,12.6*s,2*s,2*s); p.F(ST[0]); p.rect(-15.6*s,11.2*s,1*s,0.8*s);
    // cabo
    p.F(W[3]); p.rect(-4.2*s,-1.3*s,13*s,2.6*s); p.F(W[1]); p.rect(-4.2*s,-1.3*s,13*s,1.4*s); p.F(W[0]); p.rect(-3*s,-1.2*s,6*s,0.5*s);
    p.F(M.wrap[2]); [-3,-1,1].forEach(x=>p.rect(x*s,-1.3*s,0.8*s,2.6*s));
    p.F(ST[2]); p.rect(8.2*s,-1.6*s,1.6*s,3.2*s);
    // foice (lâmina curva saindo pra cima/frente)
    p.F(ST[3]); p.poly(SC([[8,-1.4],[8.4,-6.4],[10.4,-10.6],[14.6,-13.4],[19.4,-13.6],[15.4,-11],[12.4,-7.6],[10.6,-1.4]],s));
    p.F(ST[1]); p.poly(SC([[8.8,-1.6],[9.2,-6.2],[11,-10],[14.8,-12.6],[17.6,-12.8],[14.4,-10.6],[11.8,-7.2],[10,-1.6]],s));
    p.F(ST[0]); p.poly(SC([[11.2,-10.2],[14.8,-12.6],[17.6,-12.8],[14.6,-11.6]],s));
    // faíscas no fio (pisca pela fase)
    p.F(Z[2]); const sp=icon?[0,1,2]:[(ph)%3,(ph+1)%3];
    sp.forEach(k=>{ const q=[[16,-14.6],[12.6,-12.6],[10.4,-8.8]][k]; p.cap(P2(q[0]*s,q[1]*s),P2((q[0]+1.6)*s,(q[1]-2)*s),0.6*s,0.4*s); p.cap(P2((q[0]+1.6)*s,(q[1]-2)*s),P2((q[0]+0.4)*s,(q[1]-3.6)*s),0.5*s,0.3*s); });
    p.F(Z[0]); sp.forEach(k=>{ const q=[[16,-14.6],[12.6,-12.6],[10.4,-8.8]][k]; p.rect((q[0]+1)*s,(q[1]-1.6)*s,0.8*s,0.8*s); });
  }
  function shuriken(p,M,cx,r,spin){ // shuriken gigante de 4 pontas largas (espaço atual)
    const S=M.steel, a0=(spin||0)*22*D2R, pt=(a,rr)=>[cx+Math.cos(a)*rr, Math.sin(a)*rr];
    const blade=(a,dr)=>[pt(a-0.62,r*0.44+dr),pt(a-0.04,r+dr),pt(a+0.3,r*0.56+dr),pt(a+0.86,r*0.44+dr)];
    p.F(S[3]); p.ell(cx,0,r*0.56,r*0.56); for(let k=0;k<4;k++) p.poly(blade(a0+k*Math.PI/2,1));
    p.F(S[1]); p.ell(cx,0,r*0.48,r*0.48); for(let k=0;k<4;k++) p.poly(blade(a0+k*Math.PI/2,0));
    p.F(S[2]); for(let k=0;k<4;k++){ const a=a0+k*Math.PI/2; p.poly([pt(a-0.02,r*0.92),pt(a+0.28,r*0.56),pt(a+0.8,r*0.42),pt(a+0.1,r*0.46)]); }
    p.F(S[0]); for(let k=0;k<4;k++){ const a=a0+k*Math.PI/2; p.poly([pt(a-0.5,r*0.46),pt(a-0.06,r*0.88),pt(a-0.12,r*0.5)]); }
    p.F(M.roxo[3]); p.ell(cx,0,r*0.3,r*0.3); p.F(M.roxo[1]); p.ell(cx,0,r*0.22,r*0.22); p.F(M.roxo[0]); p.rect(cx-r*0.12,-r*0.16,r*0.1,r*0.08); p.F(S[3]); p.ell(cx,0,r*0.09,r*0.09);
  }

  // ícone do Arsenal: o modelo inteiro, de pé na diagonal (p já sem transform; base do ícone em ICO)
  function iconDraw(p,M,mod,b){
    const I={x:b.x+14,y:b.y-4}, put=(a,cx,cy)=>p.xf(a,I.x+cx,I.y+cy);
    p.id(); p.F(M.shadow[1]); p.ell(I.x,I.y+0.8,13,2.2);
    if(mod==='kunai_dupla'){ const s=1.3;
      put(-0.9,-4.5,-9); kunai(p,M,s,false); put(-(Math.PI-0.9),4.5,-9); kunai(p,M,s,false);
      // fita roxa amarrando as duas no cruzamento
      p.id(); p.F(M.roxo[3]); p.ell(I.x,I.y-14.7,3.2,2.4); p.F(M.roxo[1]); p.ell(I.x,I.y-15.1,2.4,1.6);
      p.F(M.roxo[2]); p.cap(P2(I.x+1,I.y-13.8),P2(I.x+4,I.y-7),1,0.6); p.cap(P2(I.x-1,I.y-13.8),P2(I.x-3.4,I.y-8),1,0.6); }
    else if(mod==='kusarigama'){ put(-0.55,-6,-14); kusa(p,M,1.3,{},true); }
    else if(mod==='kunai_lunar'){ put(-0.9,-5.2,-8.5); kunai(p,M,1.5,true);
      p.id(); p.F(M.lunarG[1]); [[9,-30],[-9,-20],[11,-8]].forEach(([x,y])=>{ p.rect(I.x+x-0.4,I.y+y-1.6,0.8,3.2); p.rect(I.x+x-1.6,I.y+y-0.4,3.2,0.8); }); }
    else { put(-0.9,-5.2,-8.5); kunai(p,M,1.5,false); }
    p.id();
  }

  const tool={nome:'Kunai',len:PROPLEN,draw(p,M,b,ang,P){
    const mod=MOD(P);
    if(P.icon){ iconDraw(p,M,mod,b); return; }
    if(P.prop==='nada') return;
    p.xf(ang,b.x,b.y);
    if(P.prop==='shuriken') shuriken(p,M,9,14,P.spin);
    else if(mod==='kusarigama') kusa(p,M,1,P,false);
    else kunai(p,M,1.25,mod==='kunai_lunar');
    p.id(); }};

  const B=RECRUTA_BASE.make({
    id:'ninja', f:1, rim:'#c8a8ff', trail:'#b890ff',
    skins:{media:{nome:'Pele média',hex:'#c6936a'}, clara:{nome:'Pele clara',hex:'#e8bf98'}, escura:{nome:'Pele escura',hex:'#7e5034'}},
    body:{tsx:1.16,shF:-8.8,shB:8.4,wU:9.2,wE:7.8,wW:6.2,wT:14.4,wK:10.8,wA:8,fist:1.16,L1:21,L2:20.6},
    guard:{aFs:44,aFe:116,bA:98,aBs:66,aBe:126,lean:16,head:-2},
    comboName:'Combo de kunai', strikes:{names:{atkH:'Corte de kunai',atkV:'Corte por cima',atkS:'Estocada',atkSpin:'Giro de cachecol',atkFin:'Chute alto'}}, specialName:'Especial: kunai voadora',
    top:'top', noBelt:1, leg:{pants:'pants',boot:'boot',sole:'sole',lace:'lace',toe:'toe',
      extra:(p,M,hip,knee,ankle,front)=>{ // ataduras na canela + coldre de kunai na coxa da frente
        [0.52,0.64,0.76].forEach((t,k)=>{ const q=lerp(knee,ankle,t), q2=lerp(knee,ankle,t+0.06); p.F(M.bandage[k%2?2:1]); p.cap({x:q.x-4.6,y:q.y-0.6},{x:q2.x+4.4,y:q2.y+0.8},1,1); });
        if(!front) return;
        const q=lerp(hip,knee,0.42), a=Math.atan2(knee.y-hip.y,knee.x-hip.x); p.xf(a,q.x,q.y);
        p.F(M.strap[3]); p.rect(-2.4,-7,1.6,14); p.rect(3.6,-7,1.6,14); p.F(M.strap[1]); p.rect(-2.2,-7,1,14); p.rect(3.8,-7,1,14);
        p.F(M.holster[3]); p.rect(-4,-3.6,10,7.2); p.F(M.holster[1]); p.rect(-3.6,-3.2,9.2,5.6); p.F(M.holster[0]); p.rect(-3.6,-3.2,9.2,1); p.F(M.roxo[1]); p.rect(-3.6,1.6,9.2,0.9);
        p.F(M.steel[3]); p.ell(-5.6,-1.4,1.6,1.6); p.ell(-5.6,1.4,1.6,1.6); p.F(M.steel[1]); p.ell(-5.6,-1.4,1,1); p.ell(-5.6,1.4,1,1);
        p.id(); }},
    arm:{style:'long',glove:'glove',gloveFrom:0.62,cuff:2.2,extra:(p,M,sh,el,wr,front)=>{ // ataduras roxas no antebraço
      [0.3,0.42].forEach(t=>{ const q=lerp(el,wr,t), q2=lerp(el,wr,t+0.07), o={x:q2.x-q.x,y:q2.y-q.y}, L=Math.hypot(o.x,o.y)||1, nx=-o.y/L*4.6, ny=o.x/L*4.6;
        p.F(M.roxo[2]); p.cap({x:q.x+nx,y:q.y+ny},{x:q2.x-nx,y:q2.y-ny},1.1,1.1); p.F(M.roxo[1]); p.cap({x:q.x+nx,y:q.y+ny-0.3},{x:q2.x-nx,y:q2.y-ny-0.3},0.6,0.6); }); }},
    mats:()=>({
      top:'#3a3350', pants:'#332d48', glove:'#2a2240', boot:'#4a2e6e', toe:['#f4f0ff','#c8c0dc','#7a7290','#3a344a'],
      sole:['#ffffff','#d8d4e4','#8a86a0','#46425a'], lace:['#f4e8ff','#c8a8f0','#7a5aa8','#3a2a5a'],
      hair:'#1a1430', mask:'#2c2640', plate:['#ffffff','#c8ccd8','#7a8098','#3a3e52'],
      roxo:['#e8c8ff','#9a4ae0','#5e2498','#2c0c52'], scarf:['#f0c8ff','#a848ec','#62249e','#2c0c52'],
      steel:['#ffffff','#c4c8d8','#7a7e98','#34364a'], wrap:['#c890ff','#6a3aa8','#3e1e6a','#1c0a34'],
      wood:['#e0b888','#a87848','#6a4626','#34200e'], bandage:['#f8f2ea','#d8ccbc','#9a8c7c','#4a4038'],
      strap:['#8a7aa0','#4a3e60','#2c2440','#140e22'], holster:['#6a5a80','#3e3256','#262036','#100c1a'],
      moon:['#fffbec','#f2e0b0','#bca064','#5c4628'], lunarB:['#ffe0e0','#ff5a6a','#a8203a','#4a0818'], lunarW:['#ffb0c0','#b02a4a','#6a1028','#300410'],
      lunarG:['#ffe8ec','#ff8a9a','#ff3a5a','#8a1030'],
      zap:['#ffffff','#bff6ff','#3ac8ff','#1e4ab8'], esf:['#ffffff','#cce8ff','#6a8cff','#3a2ab0'],
      fumo:['#f4eefa','#c4b8d4','#86789c','#4c3e64'], ch:['#f4dcff','#c890ff','#8a4ad8','#4a1a8a'],
      sombra:['#6a5a8a','#3a2c58','#221838','#0e0a1a'], shadow:['#5a4a60','#2a1e30','#1a1220','#0c0810'],
      iris:['#b090e0','#5a3a8a','#2c1a4a','#140a24'],
    }),
    torso:(p,M)=>{
      const R=M.roxo, T=M.top, TX=M.topX;
      // gola trespassada (estilo quimono justo): lapela de lá por baixo, de cá por cima, com acabamento roxo
      p.F(T[3]); p.poly([[-2.8,-30.8],[3.6,-30.8],[-1,-22],[-3.6,-24]]);
      p.F(M.sombra[2]); p.poly([[-1.6,-30.6],[3,-30.6],[0.4,-25.4]]); // malha por baixo
      p.F(M.sombra[1]); [[-0.8,-29.8],[1.2,-29.8],[0.2,-27.8]].forEach(([x,y])=>{ p.rect(x,y,0.6,0.6); });
      p.F(R[3]); p.poly([[3.8,-31],[5.6,-30.6],[-1.6,-14.6],[-3.8,-15.2]]);
      p.F(R[1]); p.poly([[4,-30.8],[5,-30.6],[-2,-15],[-3.2,-15.4]]); p.F(R[0]); p.poly([[4.2,-30.6],[4.8,-30.4],[1.2,-22.6],[0.6,-22.8]]);
      p.F(T[2]); p.poly([[-3.8,-15.2],[-1.6,-14.6],[-2,-6],[-4.2,-6]]);
      // costura roxa lateral (cintura)
      p.F(R[2]); p.poly([[8.6,-18],[9.2,-17.8],[8,-6],[7.4,-6]]);
      // faixa (obi) roxa com laço do lado de cá e as pontas caídas
      p.F(R[3]); p.poly([[-10.4,-7.4],[10,-7.4],[10.4,-0.8],[-10.8,-0.8]]);
      p.F(R[1]); p.poly([[-10.2,-7],[9.8,-7],[10.1,-1.4],[-10.5,-1.4]]);
      p.F(R[2]); p.poly([[-10.2,-7],[-3,-7],[-3.2,-1.4],[-10.5,-1.4]]); p.rect(-10.5,-3,20.6,1.6);
      p.F(R[0]); p.rect(-2,-7,11.4,0.8);
      p.F(R[3]); p.ell(6.4,-4.2,2.8,2.4); p.F(R[1]); p.ell(4.4,-4.6,2.6,1.8); p.ell(8.6,-4.8,2.4,1.8); p.F(R[0]); p.rect(3.4,-5.6,1.6,0.6); p.F(R[2]); p.ell(6.4,-4.2,1.2,1.2);
      p.F(R[2]); p.poly([[5.6,-3],[7,-3],[6.2,5.6],[4.6,5]]); p.poly([[7,-3],[8.2,-3],[9.6,4.4],[8.2,4.8]]); p.F(R[1]); p.rect(5.2,-2.6,1,6.6); p.rect(8,-2.6,0.9,5.8);
      // shuriken presa na faixa (lado de lá)
      p.F(M.steel[3]); p.poly([[-6.4,-7.6],[-5.4,-4.8],[-2.6,-4],[-5.4,-3.2],[-6.4,-0.4],[-7.4,-3.2],[-10.2,-4],[-7.4,-4.8]]);
      p.F(M.steel[1]); p.poly([[-6.4,-6.8],[-5.8,-4.6],[-3.6,-4],[-5.8,-3.4],[-6.4,-1.2],[-7,-3.4],[-9.2,-4],[-7,-4.6]]); p.F(M.steel[3]); p.ell(-6.4,-4,0.7,0.7);
      p.F(TX[0]); p.rect(6,-28.8,2.6,0.8);
    },
    backTorso:(p,M)=>{ const R=M.roxo;
      // costas: costura roxa em Y, faixa e o laço visto de trás
      p.F(R[2]); p.poly([[-0.6,-29],[0.6,-29],[0.6,-8],[-0.6,-8]]); p.poly([[-8,-28],[-7,-28.6],[0,-20],[-0.8,-19]]); p.poly([[8,-28],[7,-28.6],[0,-20],[0.8,-19]]);
      p.F(R[3]); p.poly([[-11,-7.4],[11,-7.4],[11.2,-0.8],[-11.2,-0.8]]); p.F(R[1]); p.poly([[-10.8,-7],[10.8,-7],[11,-1.4],[-11,-1.4]]); p.F(R[0]); p.rect(-10,-7,20,0.8);
      p.F(R[3]); p.ell(0,-4.2,3.4,2.6); p.F(R[1]); p.ell(-2.6,-4.6,2.8,1.8); p.ell(2.6,-4.6,2.8,1.8); p.F(R[2]); p.ell(0,-4.2,1.4,1.4);
      p.F(R[2]); p.poly([[-1.4,-3],[0,-3],[-1.6,6],[-3,5.4]]); p.poly([[0,-3],[1.4,-3],[3,5.4],[1.6,6]]); },
    behind:(p,M,sk,P)=>{
      p.id();
      // cachecol: duas pontas longas saindo da nuca e voando pra trás (vento cw, onda cph, no ar cup)
      const o=sk.T(-2.4,-31.4), base=windAng(P,124,178);
      const t1=chain(o,58,10,P,0,base), t2=chain({x:o.x+1.2,y:o.y+1.6},46,9,P,1,base+0.16);
      cloth(p,M.scarf,t2,3.6,2,false); cloth(p,M.scarf,t1,4.4,2.4,true);
      [t1,t2].forEach((t,k)=>{ const e=t[t.length-1], d=t[t.length-2], a=Math.atan2(e.y-d.y,e.x-d.x); p.F(M.roxo[3]);
        for(let j=-1;j<=1;j++){ const q={x:e.x+Math.cos(a+j*0.5)*2.6,y:e.y+Math.sin(a+j*0.5)*2.6}; p.cap(e,q,0.7-k*0.1,0.4); } });
      // kunai na mão de trás (modelo dupla ou pose kB)
      if((MOD(P)==='kunai_dupla'||P.kB) && P.prop!=='shuriken' && !P.selo){ const a=Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x)+(P.kBa||0)*D2R; p.xf(a,sk.wrB.x,sk.wrB.y); kunai(p,M,1,false); p.id(); }
    },
    head:{brow:1.4, backStyle:'longo',
      back:(p,M,P)=>{ const H=M.hair;
        // rabo de cavalo alto preso atrás, voando com o vento
        const tail=chain({x:-6.6,y:-21.4},26,6,P,2,windAng(P,104,168));
        cloth(p,H,tail,4.6,1.4,true);
        p.F(H[1]); p.ell(-4.6,-15,6,8); p.F(H[2]); p.ell(-5.6,-11.4,4.4,5); p.F(H[0]); p.ell(-6.6,-19,1.6,1);
        // pontas da bandana atrás do nó
        const b1=chain({x:-8,y:-20.4},12,4,P,3,windAng(P,110,172)), b2=chain({x:-8,y:-19.6},9,3,P,4,windAng(P,120,180));
        cloth(p,M.roxo,b2,1.4,1,false); cloth(p,M.roxo,b1,1.6,1.1,true);
        p.F(M.roxo[3]); p.ell(-8,-20,1.8,1.6); p.F(M.roxo[1]); p.ell(-8.2,-20.4,1.1,0.9);
        p.F(M.wrap[2]); p.rect(-7.6,-23.4,2.6,3); // prendedor do rabo
      },
      hair:(p,M)=>{ const H=M.hair;
        // calota de cabelo acima da bandana + mecha na frente da orelha
        p.F(H[1]); p.poly([[-8,-18],[-8.4,-22],[-5,-25.4],[1,-26.6],[7,-25.6],[11,-22.6],[12.4,-20],[4,-21],[-4,-19.6]]);
        p.F(H[2]); p.poly([[-8,-18],[-8.4,-22],[-6.4,-24.2],[-4.8,-19.8]]); p.F(H[0]); p.poly([[0,-26],[5.6,-25.6],[8.4,-23.4],[3.4,-24]]);
        p.F(H[1]); p.poly([[-2.6,-20],[0.8,-20],[1.4,-12],[-0.4,-9.6],[-1.8,-13]]); p.F(H[2]); p.poly([[-1.8,-13],[-0.4,-9.6],[0.2,-12],[-1,-19]]);
      },
      hat:(p,M,P)=>{ const R=M.roxo, PL=M.plate, MK=M.mask, MX=M.maskX, BK=P.vw>=0.5;
        // gola do cachecol enrolada no pescoço
        p.F(M.scarf[3]); p.ell(1.2,1.6,8.4,4.6); p.F(M.scarf[1]); p.ell(1.2,1.2,7.6,3.8); p.F(M.scarf[2]); p.ell(0.2,2.4,6.4,2.2); p.F(M.scarf[0]); p.ell(4,-0.4,3,1);
        p.F(M.scarf[2]); p.cap(P2(-5,0.6),P2(6.6,2.6),0.6,0.6);
        if(!BK){ // máscara cobrindo nariz e boca (dobra no nariz, sombra no maxilar)
          p.F(MK[3]); p.poly([[-2.6,-10.8],[4,-11.4],[10,-12.2],[12.6,-12.8],[15.4,-9.4],[14.8,-7.4],[13.2,-3.4],[10.8,-0.6],[6.6,1],[1.2,1],[-2.6,-3],[-3.4,-8]]);
          p.F(MK[1]); p.poly([[-2,-10.4],[4,-10.8],[10,-11.6],[12.4,-12.2],[14.8,-9.2],[14.2,-7.4],[12.6,-3.6],[10.4,-1],[6.4,0.4],[1.4,0.4],[-2,-3.2],[-2.8,-8]]);
          p.F(MX[2]); p.poly([[-2.8,-8],[-2,-10.4],[2,-10.6],[2.4,-4],[1.4,0.4],[-2,-3.2]]); p.F(MK[2]); p.poly([[1.4,0.4],[6.4,0.4],[10.4,-1],[12.6,-3.6],[9,-3],[4,-2]]);
          p.F(MX[1]); p.poly([[9.4,-11.4],[12.4,-12.2],[14.6,-9.4],[11.6,-8.6]]); p.F(MK[0]); p.rect(11.2,-11.4,2,0.8);
          p.F(MK[2]); p.cap(P2(5,-9.6),P2(11.6,-8.2),0.5,0.5); p.cap(P2(4.6,-6),P2(10.6,-4.8),0.5,0.5);
          p.F(R[1]); p.rect(-2.4,-10.6,12.6,0.8); // borda roxa
        }
        // bandana: faixa roxa + placa de metal com a lua crescente gravada
        p.F(R[3]); p.poly([[-8.4,-17.8],[-7.6,-21.8],[0,-23.4],[8,-23.2],[12.6,-21.6],[13,-18.6],[8,-19.4],[0,-19.6],[-7.4,-16.6]]);
        p.F(R[1]); p.poly([[-8,-18.2],[-7.2,-21.2],[0,-22.8],[8,-22.6],[12.2,-21.2],[12.4,-19.2],[8,-19.9],[0,-20.2],[-7.2,-17.4]]);
        p.F(R[0]); p.poly([[0,-22.8],[6,-22.7],[5,-22],[0,-22.1]]);
        if(!BK){
          p.F(PL[3]); p.poly([[3.2,-23.8],[11.8,-23.2],[12.4,-18.4],[3.6,-18.8]]);
          p.F(PL[1]); p.poly([[3.8,-23.2],[11.2,-22.7],[11.7,-19],[4.1,-19.4]]); p.F(PL[0]); p.poly([[3.8,-23.2],[11.2,-22.7],[11.1,-22],[3.8,-22.4]]); p.F(PL[2]); p.rect(4.1,-20.2,7.6,0.8);
          // lua crescente gravada (sulco escuro + borda de luz)
          p.F(PL[3]); p.ell(7.8,-21,2.3,1.75); p.F(PL[1]); p.ell(8.7,-21.4,1.9,1.5); p.F(PL[0]); p.rect(6,-21.8,0.6,0.6);
          p.F(PL[3]); [[4.6,-22.4],[10.8,-22],[4.8,-19.8],[11,-19.6]].forEach(([x,y])=>p.rect(x,y,0.6,0.6));
        }
      }},
    tools:{kunai:tool}, toolFor:()=>'kunai',
    // por cima de tudo (sem sombreamento): selo, raio, esfera, estouro, fumaça, aura, sombras, vulto
    fx:(p,M,sk,P,{star})=>{
      const wF=sk.wrF, wB=sk.wrB, a=sk.bDir, h=sk.hip, gy=154, ph=P.cph||0, Z=M.zap, E=M.esf;
      const rnd=(k,s)=>{ const v=Math.sin(k*12.9898+s*78.233)*43758.5453; return v-Math.floor(v); };
      const bolt=(from,ang,len,n,seed,w)=>{ let q=from; for(let j=0;j<n;j++){ const t=ang+(rnd(j,seed)-0.5)*1.4, l=len/n*(0.7+rnd(j+7,seed)*0.6), e={x:q.x+Math.cos(t)*l,y:q.y+Math.sin(t)*l};
        p.F(Z[2]); p.cap(q,e,w,w*0.8); p.F(Z[0]); p.cap(q,e,w*0.4,w*0.3); q=e; } return q; };
      // vulto: rastro de velocidade (linhas roxas e cópias apagadas atrás)
      if(P.vulto){ const n=P.vulto>=2?6:4; for(let k=0;k<n;k++){ const y=h.y-30+k*9+(k%2)*2, x0=h.x-10-(k%3)*4, L=16+P.vulto*10+(k%2)*8;
        p.F(k%2?M.ch[2]:M.ch[3]); p.cap({x:x0,y},{x:x0-L,y},1.4,0.4); }
        p.F(M.ch[1]); p.cap({x:h.x-12,y:h.y-20},{x:h.x-40,y:h.y-20},0.8,0.3); }
      // selo de mão (brilho roxo entre as mãos)
      if(P.selo){ const m=lerp(wF,wB,0.5); star(p,m,P.selo>=2?9:5,M.ch[2],M.ch[0]);
        if(P.selo>=2){ p.F(M.ch[1]); for(let k=0;k<6;k++){ const an=(k*60+ph*17)*D2R; p.cap({x:m.x+Math.cos(an)*6,y:m.y+Math.sin(an)*6},{x:m.x+Math.cos(an)*10,y:m.y+Math.sin(an)*10},0.8,0.3); } } }
      // aura roxa subindo
      if(P.chakra){ const C=M.ch; [-17,-13,-9,9,13,17].forEach((dx,k)=>{ const x=h.x+dx+2, y0=h.y+6-(k%2)*8, top=h.y-30-((k*7+ph*11)%12)-P.chakra*8;
        p.F(k%2?C[2]:C[1]); p.cap({x,y:y0},{x:x+Math.sin(k+ph)*2.4+(dx<0?-2:2),y:top},1,0.3); p.F(C[0]); p.rect(x-0.4,top+2,0.8,0.8); }); }
      // Mão de Trovão: estalos na mão
      if(P.raio){ const r=P.raio, c=loc(wF,a,4,0);
        p.F(Z[3]); p.ell(c.x,c.y,6+r*2.4,5+r*2); star(p,c,7+r*3,Z[2],Z[0]);
        for(let k=0;k<3+r*2;k++) bolt(c,(k*67+ph*41)%360*D2R,8+r*5,3,k+ph*3,1.1);
        if(r>=3){ bolt(c,Math.atan2(sk.elF.y-c.y,sk.elF.x-c.x),Math.hypot(sk.elF.x-c.x,sk.elF.y-c.y)+4,4,ph+11,1);
          bolt({x:c.x,y:c.y+4},Math.PI/2+0.3,gy-c.y-2,4,ph+17,1); star(p,{x:c.x+2,y:gy-2},6,Z[2],Z[0]); } }
      // rastro de raio (atravessou o alvo)
      if(P.rastro){ const y=h.y-24, L=P.rastro>=2?70:44; let q={x:h.x-4,y}; p.F(Z[3]);
        for(let j=0;j<6;j++){ const e={x:q.x-L/6,y:y+(rnd(j,ph+P.rastro)-0.5)*10}; p.F(Z[2]); p.cap(q,e,1.6,1.2); p.F(Z[0]); p.cap(q,e,0.6,0.5); q=e; }
        for(let k=0;k<4;k++) star(p,{x:h.x-10-k*L/4,y:y+(rnd(k,9)-0.5)*14},3,Z[2],Z[0]); }
      // Esfera Espiral na mão (cresce; 4 = gigante com lâminas de lua girando em volta)
      if(P.esfera){ const r=[0,5,8,11,15][P.esfera], c=P.efc==='up'?{x:wF.x+2,y:wF.y-r-3}:loc(wF,a,r+3,0), rot=ph*0.9;
        p.F(E[3]); p.ell(c.x,c.y,r+2.4,r+2.4); p.F(E[2]); p.ell(c.x,c.y,r,r); p.F(E[1]); p.ell(c.x-r*0.15,c.y-r*0.15,r*0.66,r*0.66);
        for(let s=0;s<3;s++){ let q=null; for(let j=0;j<=8;j++){ const t=j/8, an=rot+s*2.09+t*3.2, rr=r*(0.2+t*0.72), e={x:c.x+Math.cos(an)*rr,y:c.y+Math.sin(an)*rr};
          if(q){ p.F(E[3]); p.cap(q,e,0.9,0.7); } q=e; } }
        p.F(E[0]); p.ell(c.x-r*0.18,c.y-r*0.2,r*0.3,r*0.3);
        for(let k=0;k<5;k++){ const an=rot*1.4+k*1.26; p.F(E[0]); p.rect(c.x+Math.cos(an)*(r+3)-0.6,c.y+Math.sin(an)*(r+3)-0.6,1.2,1.2); }
        if(P.esfera>=4){ for(let k=0;k<4;k++){ const an=rot*0.7+k*Math.PI/2, cx=c.x+Math.cos(an)*(r+7), cy=c.y+Math.sin(an)*(r+4)*0.6; p.F(M.moon[2]); p.ell(cx,cy,4.4,1.8,an); p.F(M.moon[0]); p.ell(cx+Math.cos(an)*0.8,cy+Math.sin(an)*0.5,3.4,1,an); } } }
      // estouro da esfera (área grande à frente)
      if(P.estouro){ const R=P.estouro>=2?44:30, c={x:h.x+(P.gx!==undefined?P.gx:40),y:gy-R*0.6};
        p.F(E[3]); p.ell(c.x,c.y,R,R*0.86); p.F(E[2]); p.ell(c.x,c.y,R*0.8,R*0.7); p.F(E[1]); p.ell(c.x,c.y,R*0.52,R*0.46);
        for(let s=0;s<4;s++){ let q=null; for(let j=0;j<=10;j++){ const t=j/10, an=ph+s*1.57+t*4, rr=R*(0.14+t*0.84), e={x:c.x+Math.cos(an)*rr,y:c.y+Math.sin(an)*rr*0.86}; if(q){ p.F(E[0]); p.cap(q,e,1.4,0.8); } q=e; } }
        star(p,c,R*0.5,E[1],E[0]); p.F(M.fumo[1]); p.ell(c.x,gy-1,R*1.05,4); p.F(M.fumo[0]); p.ell(c.x-R*0.3,gy-2,R*0.5,2); }
      // fumaça do "puf" (troca de lugar, clones, esquiva)
      if(P.fumo){ const f=P.fumo, base=f===1?[[0,10,5],[-7,12,4],[7,12,4]]:f===2?[[0,-6,10],[-10,2,8],[10,0,8],[0,10,7]]:f===3?[[0,-22,17],[-15,-8,15],[15,-10,15],[0,6,16],[-8,-38,12],[10,-36,11],[-12,18,11],[12,18,11]]:[[-14,-20,4],[12,-10,5],[-10,8,4],[14,10,3]];
        const C=M.fumo; base.forEach(([dx,dy,r])=>{ const x=h.x+dx, y=h.y+dy; p.F(C[3]); p.ell(x+0.6,y+r*0.2,r,r*0.86); p.F(C[2]); p.ell(x,y,r*0.9,r*0.78); p.F(C[1]); p.ell(x-r*0.2,y-r*0.22,r*0.62,r*0.52); p.F(C[0]); p.ell(x-r*0.34,y-r*0.38,r*0.26,r*0.22); });
        if(f===2||f===3){ p.F(M.ch[1]); [[-18,-30],[16,-24],[-6,-46],[20,4]].forEach(([dx,dy])=>{ p.rect(h.x+dx-0.4,h.y+dy-1.6,0.8,3.2); p.rect(h.x+dx-1.6,h.y+dy-0.4,3.2,0.8); }); } }
      // sombras: as três nuvens escuras onde os clones aparecem
      if(P.sombras){ const C=M.sombra, k=P.sombras;
        [[-40,0],[38,-2],[-62,-3]].forEach(([dx,dy],j)=>{ const x=h.x+dx, by=gy-1+dy, hh=k>=2?58:30, top=by-hh;
          // fumaça escura no pé + silhueta subindo (cabeça, ombros, corpo) com o olho roxo aceso
          p.F(C[3]); p.ell(x,by-2,12,4); p.F(C[2]); p.ell(x-2,by-3,8,2.6);
          p.F(C[3]); p.poly([[x-7,by-3],[x-9,top+20],[x-6,top+12],[x+6,top+12],[x+9,top+20],[x+7,by-3]]);
          p.F(C[2]); p.poly([[x-5,by-4],[x-7,top+20],[x-4,top+14],[x+3,top+14],[x+4,by-4]]);
          p.F(C[3]); p.ell(x+1,top+6,6,6.6); p.F(C[1]); p.ell(x,top+5,4.4,4.8); p.F(C[0]); p.ell(x-1.4,top+3.4,1.6,1.4);
          p.F(C[1]); p.rect(x-4,top+16,2,hh-24);
          if(k>=2){ p.F(M.ch[0]); p.rect(x+2.4,top+5,1.6,0.9); p.F(M.ch[1]); p.cap({x:x-6,y:top+5},{x:x-16,y:top+8},1.4,0.4); } }); }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[90,70,60,120,100,120][i],pose:i=>G([
      {tw:-0.8,vsx:0.86,lean:4,hx:-3,aFs:150,aFe:200,bA:210,aBs:60,aBe:110,brow:1},
      {tw:-0.4,lean:0,aFs:166,aFe:214,bA:230,aBs:40,aBe:90,brow:1},
      {tw:0.6,lean:18,hx:6,aFs:90,aFe:80,bA:80,smear:2,sa:200,aBs:-20,aBe:20,lFh:48,lFk:8,lBh:-34},
      {tw:1,vsy:1.04,lean:24,hx:8,prop:'nada',aFs:94,aFe:90,bA:90,aBs:-30,aBe:10,lFh:50,lFk:10,lBh:-36,vulto:1},
      {tw:0.8,lean:16,hx:6,prop:'nada',aFs:100,aFe:110,bA:110,aBs:-10,aBe:30},{}][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      A.idle.nome='Parada (pronta pra pular)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_({lean:10+1.2*s,br:s,hx:1*S(p/2),head:-1+1.2*S(p-0.7),lFh:32,lFk:2+2*s,lBh:-26,lBk:-34+2*s,aFs:30+2*s,aFe:100+3*s,bA:70,aBs:40+2*s,aBe:120+3*s,blink:i===5?1:0}); };
      const v0=A.victory.pose; A.victory.pose=(i,w)=>Object.assign(v0(i,w),i>=4?{selo:i>=6?2:1}:{});
      if(typeof YUMI_KIT!=='undefined') Object.assign(A,YUMI_KIT.anims(H.G,H));
      // vento do cachecol por anim (o kit pode mandar cw/cup no quadro); cph = quadro (a onda corre pelo tecido)
      const WIND={idle:1,walk:1.5,run:3,guard:1.2,jumpUp:2.2,jumpFall:2.2,jump:2.2,land:1,dash:3,roll:2.4,backstep:2.2,hurt:2,hurtB:2,hurtPush:2.4,launched:3,fall:2.4,getup:1.2,victory:1.4,jumpKick:2.6,dive:2.8,airCombo:2.4,airAtk:2.2};
      const UP={jumpUp:1,jumpFall:-0.4,jump:0.6,launched:0.8,jumpKick:0.6,airCombo:0.6,airAtk:0.6,dive:-0.6};
      Object.keys(A).forEach(k=>{ const a=A[k], p0=a.pose, wd=WIND[k]!==undefined?WIND[k]:1.8, cu=UP[k]||0; a.pose=(i,w)=>Object.assign({cw:wd,cph:i,cup:cu},p0(i,w)); });
    },
    anchors:(cv,sk,sc)=>{ cv._scarf=sc(sk.T(-2.4,-31.4)); },
    FX:{special:{hits:[3],word:'SHIIN!'}, combo:{words:['SHK!','TSK!','PÁ!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',top:'Roupa ninja',pants:'Calça justa',boot:'Tênis de corrida',glove:'Luva',scarf:'Cachecol',mask:'Máscara',roxo:'Faixa roxa',plate:'Placa da bandana'},
  });
  // contrato igual ao da Dandara: frame(skin, anim, fi[, step[, modelo]]); frameM/armaIcon vêm do RECRUTA_BASE
  return Object.assign({},B,{PROPLEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
