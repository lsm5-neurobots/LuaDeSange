/* SAMURAI — fonte de arte (editável). Build: npm run art */
/* Kenji Ronin (rig próprio sobre RECRUTA_BASE, mesmas medidas ax/G/top/w dos recrutas): ex-sushiman do bairro japonês que
   virou ronin na noite da Lua. Silhueta: rabo de cavalo alto, faixa na testa com uma LUA vermelha no lugar do sol (pontas
   voando atrás), ombreiras de TAMPA DE PANELA DE PRESSÃO (com o pino!), peitoral de bambu amarrado com corda por cima do
   quimono cru, mangas presas, faixa da cintura vinho com a KATANA NA BAINHA atravessada, hakama índigo surrada e chinelo
   de dedo verde e amarelo. 4 tons por material (luz quente → sombra roxa). Contrato: frame(skin, anim, fi[, step]).

   O coração do kit é o SAQUE: a lâmina mora na bainha e volta pra ela no fim de cada sequência.
   Geometria da bainha (SAYA) no espaço do tronco do esqueleto (sk.T, sem escala): boca na cintura, eixo pra frente e
   pra cima. grip(pose, sq) põe a mão da frente NO CABO por IK (a pose calcula aFs/aFe/bA): sq = quanto da lâmina já saiu
   da bainha (0 = só o cabo fora). O desenho corta a lâmina na boca da bainha, então sacar e guardar (noto) é só variar sq.
   Campos extras de pose (kit em kits/kenji.js):
     sq      = lâmina saindo/entrando na bainha (com inhand:1 e a pose do grip; a lâmina aponta pra dentro da bainha)
     inhand:0 = katana guardada (só o cabo pra fora da bainha) · two:1 = duas mãos no cabo (grip2 atrás da mão da frente)
     gleam:1|2 brilho na lâmina (ou na boca da bainha quando guardada) · noto:1 "clique" da guarda na boca da bainha
     rastro:1..3 riscos de velocidade atrás do corpo (saque relâmpago) · aura:1..3 ki subindo em volta do corpo
     petalas:1..4 pétalas cortantes girando em volta · pcut:0..1 quanto da lâmina virou pétala (0 = inteira, 1 = só o cabo)
     arco:1..3 meia-lua gigante do corte supremo à frente · chispa:1|2 faísca de aparar na lâmina · vacuo:1|2 ar sendo puxado
     olho:1 brilho no olho (abriu os olhos) */
const SAMURAI=(function(){
  const {P2,lerp}=PIX;
  const KLEN=46;                       // ponta da lâmina a partir da pega (len do tool: smear e âncora _tip)
  const D2R=Math.PI/180, R2D=180/Math.PI;
  const SAYA={mx:4, my:-4.6, ang:-30, L:44};   // boca da bainha (espaço T do tronco) · ângulo do eixo do cabo (graus canvas) · comprimento
  const UX=Math.cos(SAYA.ang*D2R), UY=Math.sin(SAYA.ang*D2R);
  const ARM={U:14.8,E:13.8}, SHF=-14*0.5+1.2; // braço do rig (body.U/E) e ombro da frente já em 3/4 (recruta_base: shF*sh+shO)
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v));

  /* ---------- IK da mão da frente no cabo (usado nas poses do kit) ---------- */
  function grip(o,sq){
    sq=Math.max(0,sq||0);
    const lean=o.lean||0, ro=o.rot||0, tw=o.tw||0, br=o.br||0, a=(lean+ro)*D2R, c=Math.cos(a), s=Math.sin(a);
    const sx=SHF*(1-tw)-1.5*tw, sy=-29.8-br*0.8;
    const gx=SAYA.mx+UX*(5+sq), gy=SAYA.my+UY*(5+sq), dx=gx-sx, dy=gy-sy;
    const vx=dx*c-dy*s, vy=dx*s+dy*c, U=ARM.U, E=ARM.E;
    const d0=Math.hypot(vx,vy), d=Math.max(Math.abs(U-E)+0.5,Math.min(U+E-0.3,d0)), base=Math.atan2(vy,vx);
    const A=Math.acos(cl((U*U+d*d-E*E)/(2*U*d),-1,1));
    const e1={x:Math.cos(base-A)*U,y:Math.sin(base-A)*U}, e2={x:Math.cos(base+A)*U,y:Math.sin(base+A)*U}, e=e1.y>e2.y?e1:e2;
    const wx=Math.cos(base)*d, wy=Math.sin(base)*d;
    const aFs=Math.atan2(e.x,e.y)*R2D+ro, aFe=Math.atan2(wx-e.x,wy-e.y)*R2D+ro;
    const bx=-UX*c+UY*s, by=-UX*s-UY*c, th=Math.atan2(by,bx)*R2D;  // lâmina apontando pra dentro da bainha
    return Object.assign({},o,{aFs,aFe,bA:90-th+ro,sq,inhand:1,two:0});
  }
  // pontos da bainha no mundo (a partir do esqueleto)
  function sayaGeo(sk){
    const m=sk.T(SAYA.mx,SAYA.my), co=Math.cos(sk.a), si=Math.sin(sk.a);
    const u={x:UX*co-UY*si, y:UX*si+UY*co};          // eixo do cabo (pra fora)
    const n={x:-u.y, y:u.x};                          // normal (lado de baixo da bainha)
    return {m,u,n,ang:Math.atan2(u.y,u.x)};
  }

  /* ---------- modelos de arma (ELENCO kenji.arma.modelos; P.modelo, '' = padrão) ----------
     cozinha = faca de sushi do tamanho de uma katana (cabo de madeira, virola de chifre, sem guarda) · bambu = espada de
     bambu verde com nós (cabo de corda, guarda de madeira) · faisca = aço azulado com fio ciano e faíscas · lunar = lâmina
     carmim com fio branco brilhando e guarda dourada de lua crescente */
  const MOD=P=>(P&&P.modelo)||'cozinha';
  // linha central da lâmina (curvatura: a ponta sobe pro lado do dorso) e largura
  const BL0=7, BL1=KLEN;
  function bladePts(mod,cut){
    const curv=mod==='cozinha'?0.9:mod==='bambu'?0.4:2.1, x1=Math.min(BL1,cut), top=[], bot=[], N=12;
    const w0=mod==='bambu'?3.6:mod==='cozinha'?3.6:3.2, w1=mod==='bambu'?3.2:2.4;
    for(let k=0;k<=N;k++){ const x=BL0+(x1-BL0)*k/N, t=(x-BL0)/(BL1-BL0), c=-curv*t*t, w=w0+(w1-w0)*t;
      let e=c+w/2; const sp=c-w/2;
      if(x>BL1-5 && mod!=='bambu'){ const q=(x-(BL1-5))/5; e=e-(w)*q*q*(mod==='cozinha'?0.9:0.85); } // kissaki: o fio sobe até o dorso
      top.push([x,sp]); bot.push([x,e]); }
    return {top,bot,x1,curv,end:x1>=BL1-0.01};
  }
  function drawBlade(p,M,mod,cut,P){
    if(cut<=BL0+0.2) return;
    const g=bladePts(mod,cut), T=g.top, Bt=g.bot;
    const S=mod==='bambu'?M.bambooG:mod==='faisca'?M.steelB:mod==='lunar'?M.lunarBlade:M.steel;
    const H=mod==='faisca'?M.cyan:mod==='lunar'?M.petal:M.steel;
    const outline=T.concat(Bt.slice().reverse()); if(g.end) outline.splice(T.length,0,[BL1+0.6,T[T.length-1][1]+0.2]);
    p.F(S[3]); p.poly(outline.map(([x,y])=>[x,y+(y>T[0][1]?0.5:-0.5)]));
    p.F(S[1]); p.poly(outline);
    // dorso (shinogi-ji) mais escuro
    const mid=T.map(([x,y],k)=>[x,(y+Bt[k][1])/2-0.2]);
    p.F(S[2]); p.poly(T.concat(mid.slice().reverse()));
    p.F(S[3]); p.poly(T.concat(T.map(([x,y])=>[x,y+0.5]).reverse()));
    if(mod==='bambu'){ // nós do bambu e a ponta cortada
      for(let x=BL0+8;x<g.x1-2;x+=9){ const t=(x-BL0)/(BL1-BL0), c=-g.curv*t*t; p.F(S[3]); p.rect(x-0.5,c-2,1.2,4); p.F(S[0]); p.rect(x+0.7,c-1.6,0.6,3.2); }
      p.F(S[0]); p.poly(Bt.map(([x,y])=>[x,y-0.9]).concat(Bt.slice().reverse()));
      if(g.end){ p.F(S[2]); p.poly([[BL1-2,-g.curv-1.6],[BL1+0.6,-g.curv-1.4],[BL1-1,-g.curv+1.6]]); }
      return;
    }
    // fio (ha) brilhante + linha da têmpera (hamon ondulado; na faca de cozinha, o chanfro reto)
    p.F(H[0]); p.poly(Bt.map(([x,y])=>[x,y-0.8]).concat(Bt.slice().reverse()));
    if(mod==='cozinha'){ p.F(S[0]); p.poly(mid.map(([x,y])=>[x,y+0.4]).concat(mid.map(([x,y])=>[x,y+0.9]).reverse()));
      // marca do ferreiro perto da pega
      if(g.x1>13){ p.F(S[3]); p.rect(9.4,-0.6,0.6,1.6); p.rect(10.4,-0.9,0.6,0.6); p.rect(10.4,0.2,0.6,0.7); p.rect(11.4,-0.6,0.5,1.4); } }
    else { p.F(H[1]); for(let k=0;k<Bt.length-1;k++){ const [x,y]=Bt[k], wv=(k%2?0.5:1.1); p.rect(x,y-1.2-wv,(g.x1-BL0)/12+0.2,0.7); } }
    if(g.end){ p.F(S[3]); const yk=T[T.length-1][1]; p.rect(BL1-5.2,yk+0.2,0.5,2.2); p.F(H[0]); p.rect(BL1-3,yk+0.3,1.6,0.6); }
    p.F(S[0]); p.rect(BL0+3,T[0][1]+0.5,Math.max(0,(g.x1-BL0)*0.45),0.5);
    if(mod==='faisca' && P && P.inhand){ // faíscas correndo no fio
      const sd=((P.lean|0)+(P.aFs|0))&7; p.F(M.cyan[0]);
      [[0.3,1],[0.55,-1],[0.8,1]].forEach(([t,s],k)=>{ if(g.x1<BL0+(BL1-BL0)*t) return; const x=BL0+(BL1-BL0)*t+((sd+k*3)%4), y=Bt[Math.round(t*12)][1]+s*1.4;
        p.rect(x-0.4,y-1.8,0.8,3.6); p.rect(x-1.8,y-0.4,3.6,0.8); p.F(M.cyan[1]); p.rect(x+1.6,y+1.2,0.8,0.8); p.F(M.cyan[0]); });
    }
    if(mod==='lunar' && g.end){ p.F(M.petal[0]); p.rect(BL1-1.2,T[T.length-1][1]-0.4,1.6,1); }
  }
  // cabo + guarda + habaki (local: +x = direção da lâmina, origem = mão da frente)
  function drawHilt(p,M,mod){
    if(mod==='cozinha'){ // cabo de madeira (octogonal) e virola de chifre, sem guarda
      p.F(M.wood[3]); p.cap(P2(-12.6,0),P2(2.6,0),3.8,3.8); p.F(M.wood[1]); p.cap(P2(-12.2,-0.2),P2(2.4,-0.2),3,3); p.F(M.wood[2]); p.rect(-12.4,0.5,14.8,1.2); p.F(M.wood[0]); p.rect(-11,-1.4,12,0.6);
      p.F(M.wood[2]); [-9,-5,-1].forEach(x=>p.rect(x,-1.6,0.4,3.2));
      p.F(M.horn[3]); p.rect(2.2,-2.2,4.8,4.4); p.F(M.horn[1]); p.rect(2.4,-1.9,4.4,3.6); p.F(M.horn[0]); p.rect(2.8,-1.6,3.4,0.6); p.F(M.horn[2]); p.rect(2.4,1,4.4,0.7);
      return;
    }
    if(mod==='bambu'){ // cabo enrolado de corda e guarda de madeira redonda
      p.F(M.rope[3]); p.cap(P2(-12.6,0),P2(3.2,0),3.8,3.8); p.F(M.rope[1]); p.cap(P2(-12.2,-0.2),P2(3,-0.2),3,3);
      p.F(M.rope[2]); for(let x=-11.6;x<3;x+=1.6) p.poly([[x,-1.6],[x+0.8,-1.6],[x+0.2,1.6],[x-0.6,1.6]]);
      p.F(M.bambooG[2]); p.rect(-13.2,-1.8,1.2,3.6);
      p.F(M.wood[3]); p.ell(4.6,0,1.6,5.2); p.F(M.wood[1]); p.ell(4.4,-0.2,1.1,4.6); p.F(M.wood[0]); p.rect(4,-3.6,0.6,2.4);
      p.F(M.bambooG[3]); p.rect(5.6,-1.8,1.6,3.6);
      return;
    }
    const ITO=mod==='faisca'?M.laca:mod==='lunar'?M.carmim:M.ito, DIA=mod==='faisca'?M.cyan:mod==='lunar'?M.gold:M.same, TS=mod==='lunar'?M.gold:mod==='faisca'?M.iron:M.iron;
    // tsuka com a trama em losango
    p.F(DIA[2]); p.cap(P2(-12,0),P2(3.4,0),3.8,3.8); p.F(DIA[1]); p.cap(P2(-11.8,-0.2),P2(3.2,-0.2),3,3);
    p.F(ITO[1]); for(let x=-11.4;x<3;x+=2.6){ p.poly([[x,-1.9],[x+1.3,0],[x,1.9],[x+1.3,1.9],[x+2.6,0],[x+1.3,-1.9]]); }
    p.F(ITO[3]); p.rect(-11.8,1.2,15,0.7); p.F(ITO[0]); for(let x=-10.6;x<3;x+=2.6) p.rect(x,-1.7,0.6,0.5);
    p.F(M.gold[2]); p.rect(-13,-2,1.6,4); p.F(M.gold[1]); p.rect(-12.8,-1.8,1,3); p.F(M.gold[0]); p.rect(-12.8,-1.8,1,0.6); // kashira
    p.F(M.gold[1]); p.rect(-6,-2.2,1.4,1); // menuki
    // tsuba (de perfil: disco fino)
    if(mod==='lunar'){ p.F(TS[3]); p.ell(4.4,0,1.8,5.6); p.F(TS[1]); p.ell(4.2,-0.2,1.3,5); p.F(M.carmim[2]); p.ell(4.6,1.6,1,2.6); p.F(TS[0]); p.rect(3.8,-4.6,0.6,2.6); }
    else { p.F(TS[3]); p.ell(4.4,0,1.7,5.2); p.F(TS[1]); p.ell(4.2,-0.2,1.2,4.6); p.F(TS[0]); p.rect(3.8,-4,0.6,2.2); if(mod==='faisca'){ p.F(M.cyan[1]); p.rect(3.9,0.6,0.7,1.6); p.rect(4.3,2,0.6,1); } }
    // habaki
    p.F(M.gold[3]); p.rect(5.6,-2.2,1.8,4.4); p.F(M.gold[1]); p.rect(5.8,-2,1.4,3.8); p.F(M.gold[0]); p.rect(5.8,-2,1.4,0.7);
  }
  function drawKatana(p,M,mod,cut,P){ drawBlade(p,M,mod,cut,P); drawHilt(p,M,mod); }
  // boca da bainha (koiguchi) desenhada por cima do corte da lâmina (local da katana: no x da boca)
  function koiguchi(p,M,mod,x){ const S=sayaMat(M,mod);
    p.F(S.ring[3]); p.rect(x-0.4,-3,2.2,6); p.F(S.ring[1]); p.rect(x-0.2,-2.7,1.8,5.4); p.F(S.ring[0]); p.rect(x-0.2,-2.7,1.8,0.8); }
  function sayaMat(M,mod){ return mod==='bambu'?{body:M.bambooG,ring:M.wood,cord:M.rope}:mod==='faisca'?{body:M.laca,ring:M.iron,cord:M.cyan}:mod==='lunar'?{body:M.carmim,ring:M.gold,cord:M.gold}:{body:M.wood,ring:M.horn,cord:M.rope}; }

  // bainha atravessada na faixa da cintura (mundo); o cabo NÃO é desenhado aqui
  function drawSaya(p,M,sk,P){
    const mod=MOD(P), S=sayaMat(M,mod), g=sayaGeo(sk), L=SAYA.L, N=10, curv=mod==='bambu'?0.6:1.6;
    const pt=(t,o)=>({x:g.m.x-g.u.x*L*t+g.n.x*(o+curv*Math.sin(Math.PI*t)), y:g.m.y-g.u.y*L*t+g.n.y*(o+curv*Math.sin(Math.PI*t))});
    const band=(o0,o1,t0,t1)=>{ const a=[], b=[]; for(let k=0;k<=N;k++){ const t=t0+(t1-t0)*k/N; a.push(pt(t,o0)); b.push(pt(t,o1)); } return a.concat(b.reverse()).map(q=>[q.x,q.y]); };
    const B=S.body;
    p.F(B[3]); p.poly(band(-2.5,2.5,-0.01,1.01));
    p.F(B[1]); p.poly(band(-2,2,0,1));
    p.F(B[2]); p.poly(band(0.6,2,0,1));
    p.F(B[3]); p.poly(band(1.5,2,0.02,1));
    p.F(B[0]); p.poly(band(-1.7,-0.9,0.06,0.8));
    if(mod==='bambu'){ for(let t=0.2;t<0.96;t+=0.22){ p.F(B[3]); p.poly(band(-2.2,2.2,t,t+0.018)); p.F(B[0]); p.poly(band(-2,-0.6,t+0.022,t+0.035)); } }
    if(mod==='lunar'){ const c=pt(0.55,-0.2); p.F(M.gold[1]); p.ell(c.x,c.y,1.8,1.8); p.F(B[1]); p.ell(c.x+0.7,c.y-0.5,1.5,1.5); }
    if(mod==='faisca'){ p.F(M.cyan[2]); [0.35,0.62].forEach(t=>p.poly(band(-0.4,0.2,t,t+0.12))); }
    // kojiri (ponteira) e koiguchi (boca)
    p.F(S.ring[3]); p.poly(band(-2.6,2.6,0.95,1.02)); p.F(S.ring[1]); p.poly(band(-2.2,2,0.955,1.01));
    p.F(S.ring[3]); p.poly(band(-2.7,2.7,-0.02,0.05)); p.F(S.ring[1]); p.poly(band(-2.3,2.2,-0.015,0.04)); p.F(S.ring[0]); p.poly(band(-2.2,-1.2,-0.015,0.04));
    // kurikata + sageo (cordão) amarrado na faixa e pendurado
    const k=pt(0.16,-2.4); p.F(S.ring[2]); p.ell(k.x,k.y,1.3,1); p.F(S.ring[0]); p.rect(k.x-0.6,k.y-0.8,0.8,0.5);
    const C=S.cord, sw=cl((P.lean||0)*0.05,-1.5,1.5);
    const k2={x:k.x+2-sw,y:k.y+5.4}, k3={x:k.x-2.4-sw*2,y:k.y+8.6}, k4={x:k.x-5.6-sw*2.4,y:k.y+6.6};
    p.F(C[3]); p.cap(k,k2,1.5,1.5); p.cap(k2,k3,1.5,1.5); p.cap(k3,k4,1.4,1.2);
    p.F(C[1]); p.cap(k,k2,0.8,0.8); p.cap(k2,k3,0.8,0.8); p.cap(k3,k4,0.7,0.6);
  }

  // katana guardada (inhand:0): cabo saindo da boca da bainha
  function toolRest(p,M,sk,P){ const g=sayaGeo(sk), b={x:g.m.x+g.u.x*5,y:g.m.y+g.u.y*5}, ang=Math.atan2(-g.u.y,-g.u.x), mod=MOD(P);
    p.xf(ang,b.x,b.y); drawKatana(p,M,mod,5,P); koiguchi(p,M,mod,5); p.id(); }

  let ICO={x:0,y:0};
  const katana={nome:'Katana',len:KLEN,twoHand:true,grip2:-8.4,draw(p,M,b,ang,P){
    const mod=MOD(P);
    if(P.icon){ p.xf(ang,b.x+4,b.y-2); drawKatana(p,M,mod,99,P); p.id(); return; }
    const cut=P.sq!==undefined?5+P.sq:99;
    // pétalas: a lâmina se desfaz da ponta pro cabo
    const pc=P.pcut?BL1-(BL1-BL0)*cl(P.pcut,0,1):99;
    p.xf(ang,b.x,b.y); drawKatana(p,M,mod,Math.min(cut,pc),P);
    if(P.sq!==undefined && cut<BL1+2) koiguchi(p,M,mod,cut);
    p.id(); }};

  const B=RECRUTA_BASE.make({
    rim:'#a9c8f0', trail:'#e4f2ff',
    skins:{media:{nome:'Pele média',hex:'#c8946a'}, clara:{nome:'Pele clara',hex:'#ecc39a'}, escura:{nome:'Pele escura',hex:'#86583a'}},
    body:{U:ARM.U,E:ARM.E,wT:19.4,wK:15.6,wA:13.6,fist:1.5,foot:7.8},
    comboName:'Cortes rápidos', strikes:{names:{atkH:'Corte lateral',atkV:'Corte de cima',atkS:'Estocada',atkSpin:'Giro da katana',atkFin:'Corte de baixo'}}, specialName:'Especial: saque',
    top:'top', noBelt:true, leg:{pants:'pants',shoe:'chinelo',sole:'sole',strap:'strap',
      extra:(p,M,hip,knee,ankle,front,{wK,wA})=>{ // hakama: pregas e barra larga
        const PR=M.pants, PX=M.pantsX;
        [0.3,0.62].forEach(t=>{ const q=lerp(hip,knee,t); p.F(PR[2]); p.cap({x:q.x-wK*0.3,y:q.y-1},{x:q.x+wK*0.1,y:q.y+3},0.9,0.7); });
        const h0=lerp(knee,ankle,0.74), h1=lerp(knee,ankle,1.02);
        p.F(PR[3]); p.cap(h0,h1,wA+3.2,wA+6.2); p.F(PR[1]); p.cap(h0,lerp(h0,h1,0.92),wA+2.4,wA+5.2); p.F(PX[2]); p.cap(lerp(h0,h1,0.5),lerp(h0,h1,0.92),wA+1.2,wA+4);
        p.F(PR[2]); p.cap(lerp(h0,h1,0.2),lerp(h0,h1,0.95),1,1.2); if(front){ p.F(PX[0]); p.cap(lerp(h0,h1,0.1),lerp(h0,h1,0.5),0.6,0.6); }
        p.F(PR[3]); const e=lerp(h0,h1,0.95); p.rect(e.x-wA*0.5,e.y+1.6,wA,0.8); }},
    arm:{style:'rolled',to:0.6,glove:'wrap',gloveFrom:0.74,cuff:1.6,extra:(p,M,sh,el,wr,front)=>{
      // ombreira: tampa de panela de pressão (alumínio, alça preta e o pino vermelho)
      const ang=Math.atan2(el.y-sh.y,el.x-sh.x), c=lerp(sh,el,0.12), T=M.tampa, CB=M.cabo;
      p.xf(ang,c.x,c.y);
      p.F(T[3]); p.ell(1,0,8.6,front?7:6.4); p.F(T[2]); p.ell(1,-0.3,8,6.2); p.F(T[1]); p.ell(0.6,-0.8,7,5.2); p.F(T[2]); p.ell(0.4,-0.6,4.4,3.2); p.F(T[1]); p.ell(0.2,-0.9,3.6,2.6);
      p.F(T[0]); p.ell(-2,-3,3,1.3); p.rect(2,-4.6,3,0.7);
      p.F(T[3]); for(let k=-3;k<=3;k++){ const a=k*0.32; p.rect(1+Math.cos(a)*7.6-0.4,Math.sin(a)*5.8-0.4,0.8,0.8); }
      if(front){ p.F(CB[3]); p.cap(P2(-7.4,1.6),P2(-11,2.6),2.6,2.4); p.F(CB[1]); p.cap(P2(-7.4,1.2),P2(-10.8,2.2),1.8,1.6); p.F(CB[0]); p.rect(-10.4,1.4,2,0.5);
        p.F(M.pino[3]); p.ell(0.6,-1,1.9,1.9); p.F(M.pino[1]); p.ell(0.4,-1.3,1.4,1.4); p.F(M.pino[0]); p.rect(-0.2,-2.2,0.8,0.6); p.F(CB[2]); p.rect(0.1,-3.6,0.8,1.4); }
      p.id(); }},
    mats:()=>({
      top:'#ddd2b8', under:'#2c2a38', pants:'#33407a', wrap:'#ece4d2', hair:'#1a141e', strap:'#22a24e',
      eri:['#8a90b8','#3c4068','#242644','#10121e'], obi:['#e86a74','#a8202e','#6a0e1c','#34040c'],
      bamboo:['#f6efa8','#cabe60','#86863a','#3c3e18'], bambooG:['#d0f4a8','#6eb84c','#3c7432','#183618'], rope:['#fff2cc','#d6b67c','#907248','#4a3a22'],
      tampa:['#ffffff','#c6ccd8','#7c8498','#383c4e'], cabo:['#80808e','#30303c','#1a1a22','#0a0a10'], pino:['#ffa494','#e0302a','#8a1610','#440806'],
      faixa:['#ffffff','#efe9de','#aca6aa','#5c5866'], lua:['#ffb8b8','#e8203a','#9a0e24','#4a0412'],
      sole:['#fff4a4','#f2c230','#a8801a','#5a420a'],
      steel:['#ffffff','#d2dae6','#8892aa','#3c4458'], steelB:['#eef8ff','#a8c2e4','#5e7aa6','#26345a'], lunarBlade:['#fff0f4','#ff7894','#c02448','#5a0a1e'],
      ito:['#7a7ea6','#2c3050','#16182e','#080a14'], same:['#ffffff','#ece8dc','#b0aaa0','#6a6660'], gold:['#fff2a8','#e0b040','#9a7418','#4a380c'],
      iron:['#a4a8ba','#4c5064','#2a2c3a','#14141e'], wood:['#fcf2d8','#e0caa0','#a88e64','#5e4c30'], horn:['#6e6476','#2a2632','#16141c','#08070c'],
      laca:['#6c708a','#24262e','#14141c','#08080c'], cyan:['#eaffff','#7af0ff','#2ab0d8','#105070'], carmim:['#ffd0d8','#e0304a','#941430','#480616'],
      petal:['#fff2f8','#ffaacc','#e2588e','#8a1e4a'], aura:['#ffffff','#fff0b4','#ffc84e','#c8742a'], ki:['#ffffff','#d6ecff','#86b8ff','#3a5ab8'],
    }),
    torso:(p,M,sk,P,{clip,body})=>{
      const E=M.eri, BB=M.bamboo, RP=M.rope;
      // decote em V do quimono (camiseta escura por baixo) e a gola cruzada
      p.F(M.under[1]); p.poly([[-1.4,-33],[6.6,-33],[3.6,-21.6]]); p.F(M.under[2]); p.poly([[-1.4,-33],[1.6,-33],[3.6,-21.6]]);
      p.F(E[2]); p.poly([[6,-33.8],[8.8,-33.4],[5.4,-21],[3.6,-22.4]]);
      p.F(E[1]); p.poly([[-4,-33.8],[-1.2,-33.8],[6.8,-20.4],[4.6,-18.8]]); p.F(E[0]); p.poly([[-3.4,-33.8],[-2.4,-33.8],[5.8,-20.6],[5,-20]]); p.F(E[3]); p.poly([[-4,-33.8],[-3.4,-33.8],[4.6,-18.8],[4,-19]]);
      // peitoral de bambu amarrado (ripas verticais), recortado no tronco
      clip(body,()=>{
        const tops=[-24.2,-25,-24.6,-25.4,-24.8,-25.2,-24.4,-25,-24.6];
        for(let k=0;k<9;k++){ const x=-11+k*2.6, t=tops[k], lit=k>=5, sh=k<=2;
          p.F(BB[3]); p.rect(x,t,2.6,18.6); p.F(sh?BB[2]:BB[1]); p.rect(x+0.3,t+0.3,2,18); p.F(lit?BB[0]:BB[1]); p.rect(x+1.4,t+0.6,0.8,17); p.F(BB[2]); p.rect(x+0.3,t+0.3,0.6,18);
          const nd=-15.6+((k*5)%3)*0.8; p.F(BB[3]); p.rect(x+0.3,nd,2,0.7); p.F(BB[0]); p.rect(x+0.3,nd-0.7,2,0.5);
          p.F(BB[3]); p.poly([[x,t],[x+2.6,t-0.8],[x+2.6,t+0.2],[x,t+0.8]]); }
        // amarração de corda
        [-22,-10.4].forEach(y=>{ p.F(RP[3]); p.rect(-12,y-0.4,26,2.6); p.F(RP[1]); p.rect(-12,y,26,1.8); p.F(RP[2]); for(let x=-11.6;x<14;x+=1.8) p.poly([[x,y],[x+0.9,y],[x+0.3,y+1.8],[x-0.6,y+1.8]]); p.F(RP[0]); p.rect(2,y,9,0.5); });
        p.F(BB[3]); p.rect(-12,-6.6,26,0.9);
      });
      // alças de corda nos ombros
      p.F(RP[3]); p.cap({x:-8.6,y:-24},{x:-5.4,y:-32.6},2.2,2); p.cap({x:9,y:-24},{x:9.6,y:-32.4},2.2,2);
      p.F(RP[1]); p.cap({x:-8.4,y:-24},{x:-5.2,y:-32.4},1.2,1.1); p.cap({x:9.2,y:-24},{x:9.8,y:-32.2},1.2,1.1);
      // faixa da cintura (obi) vinho com o cordão branco
      const O=M.obi; p.F(O[3]); p.poly([[-11.2,-6.4],[10.8,-6.4],[11,1],[-11.4,1]]); p.F(O[1]); p.poly([[-11,-6],[10.6,-6],[10.8,0.6],[-11.2,0.6]]);
      p.F(O[2]); p.poly([[-11,-6],[-4,-6],[-3.6,0.6],[-11.2,0.6]]); p.F(O[3]); p.poly([[-11,-6],[-8,-6],[-7.8,0.6],[-11.2,0.6]]); p.F(O[0]); p.rect(-2,-6,11,0.8); p.F(O[2]); p.rect(-11,-0.4,21.8,0.8);
      p.F(M.faixa[2]); p.rect(-11.2,-3.2,22,1); p.F(M.faixa[1]); p.rect(-4,-3.2,15,0.6);
    },
    backTorso:(p,M)=>{ // costas: alças de corda em X e o laço da faixa
      const RP=M.rope, O=M.obi; p.F(RP[2]); p.poly([[-9,-32],[-6.6,-32],[9,-8],[6.6,-8]]); p.poly([[6.6,-32],[9,-32],[-6.6,-8],[-9,-8]]); p.F(RP[1]); p.poly([[-8.4,-32],[-7.4,-32],[8.2,-8],[7.2,-8]]);
      p.F(O[3]); p.poly([[-11,-6.4],[11,-6.4],[11,1],[-11,1]]); p.F(O[1]); p.poly([[-10.6,-6],[10.6,-6],[10.6,0.6],[-10.6,0.6]]);
      p.F(O[2]); p.poly([[-4,-8],[4,-8],[6,-1],[2,2],[-2,2],[-6,-1]]); p.F(O[1]); p.poly([[-3.4,-7.4],[3.4,-7.4],[4.8,-1.4],[-4.8,-1.4]]); p.F(O[0]); p.rect(-2.4,-7,4,0.8); },
    overLegs:(p,M,sk,P)=>{ // avental pregueado da hakama por cima das coxas + a bainha atravessada (mundo)
      const R=M.pants, X=M.pantsX, hy=12.6;
      const sil=[[-11.4,0.4],[11,0.4],[14.2,hy-2],[13.4,hy],[-13.6,hy],[-14.4,hy-2]];
      p.F(R[3]); p.poly(sil.map(([x,y])=>[x+(x>0?0.6:-0.6),y+0.6])); p.F(R[1]); p.poly(sil);
      p.F(X[2]); p.poly([[-11.4,0.4],[-2,0.4],[-3,hy],[-13.6,hy],[-14.4,hy-2]]); p.F(R[2]); p.poly([[-11.4,0.4],[-6.6,0.4],[-8.8,hy],[-13.6,hy],[-14.4,hy-2]]);
      p.F(X[1]); p.poly([[3,0.4],[11,0.4],[14.2,hy-2],[8,hy-1]]); p.F(R[0]); p.poly([[6.4,0.6],[10.4,0.6],[12.6,hy-4],[10,hy-4]]);
      p.F(R[3]); [-8.4,-3.4,1.6,6.6].forEach(x=>p.poly([[x,0.6],[x+0.8,0.6],[x*1.22+0.8,hy-0.4],[x*1.22,hy-0.4]]));
      p.F(R[3]); p.rect(-13.4,hy-0.6,26.8,0.9);
      // himo (cordões da hakama) pendurados na frente
      p.F(M.faixa[2]); p.cap(P2(8.4,0.8),P2(9.6,7.4),1.2,1); p.cap(P2(10,0.8),P2(11.6,6.2),1.2,1); p.F(M.faixa[1]); p.cap(P2(8.4,0.8),P2(9.4,6.8),0.6,0.6);
      p.id(); drawSaya(p,M,sk,P);
    },
    head:{brow:2.2, backStyle:'curto',
      back:(p,M,P)=>{ // rabo de cavalo alto, balança com a inclinação e o tranco
        const t=(P.flash?-3:0)+(P.mouth===2?-1.4:0)+cl((P.lean||0)*-0.1,-5,5)+(P.plant===0?-2:0), H=M.hair;
        p.F(M.faixa[2]); p.ell(-6.4,-23.4,2.6,2.2);
        const pts=[[-8.6,-23.4,3.4],[-11.4,-21,3.6],[-13.6,-17.4,3.4],[-15,-13.2,3],[-15.8,-9,2.6],[-16,-5,2],[-15.6,-1.6,1.4]];
        pts.forEach(([x,y,r],k)=>{ const xx=x+t*k*0.5, yy=y-Math.abs(t)*k*0.12; p.F(H[3]); p.ell(xx-0.4,yy+0.6,r+0.6,r*0.9+0.6); });
        pts.forEach(([x,y,r],k)=>{ const xx=x+t*k*0.5, yy=y-Math.abs(t)*k*0.12; p.F(H[1]); p.ell(xx,yy,r,r*0.9); p.F(H[2]); p.ell(xx-0.6,yy+r*0.4,r*0.7,r*0.4); p.F(H[0]); p.rect(xx-r*0.2,yy-r*0.6,r*0.6,0.6); });
        p.F(M.faixa[1]); p.rect(-9.4,-24.6,1.4,2.8); p.F(M.faixa[3]); p.rect(-9.4,-22.2,1.4,0.5); },
      hair:(p,M)=>{ const H=M.hair;
        p.F(H[1]); p.poly([[-8.4,-11],[-8.8,-18],[-6,-23.4],[-0.6,-25.6],[5.4,-25.4],[10,-22.6],[12.2,-18.6],[10.4,-19],[8.2,-17.6],[5,-19],[1.4,-18.2],[-1.6,-15.6],[-3.6,-11.4],[-5.4,-8.6]]);
        p.F(H[2]); p.poly([[-8.4,-11],[-8.8,-18],[-6.6,-21],[-4.6,-15],[-5.4,-8.6]]); p.F(H[3]); p.rect(-8.4,-14,1.2,4);
        p.F(H[0]); p.poly([[0,-24.6],[5,-24.6],[7.6,-23],[3,-23.2]]); p.rect(-4.4,-22.4,3,0.7);
        // mechas soltas na testa (ronin)
        p.F(H[1]); p.poly([[8.6,-18.4],[11,-18.8],[10.2,-13.6]]); p.poly([[6,-18.6],[8,-18.6],[7.6,-15]]); p.F(H[2]); p.rect(9.6,-17,0.6,2.6);
        p.F(H[1]); p.poly([[-3,-12.6],[-1.6,-15],[-2.2,-8.6],[-3.6,-9]]); },
      beard:(p,M)=>{ // barba por fazer
        p.F(M.skin[2]); p.poly([[1.6,-6.6],[5.6,-2],[9.8,-0.6],[12,-2.6],[11.6,-1],[8,0.8],[3.6,-0.8],[0.6,-4.6]]);
        p.F(M.hair[2]); [[3,-4],[4.6,-2.6],[6.4,-1.6],[8.4,-1],[10.4,-1.4],[2,-5.6],[5.6,-3.6],[7.6,-2.4],[9.6,-2.2]].forEach(([x,y])=>p.rect(x,y,0.6,0.6)); },
      hat:(p,M,P,{dome})=>{ // hachimaki branca com a lua vermelha; pontas do nó voando pra trás
        const F_=M.faixa, sw=cl(((P.lean||0)+(P.rot||0)*0.3)/30,-1,1), up=P.plant===0?3:0, fl=P.flash?2:0;
        [[0,0],[1,1]].forEach(([k])=>{ const o={x:-8.6,y:-20.4+k*1.2}, m={x:-15-k*2-sw*2-fl,y:-19+k*3-up+sw*2}, e={x:-20-k*2.4-sw*4-fl*2,y:-14+k*4.4-up*2+sw*3};
          p.F(F_[3]); p.cap(o,m,2.4,2.2); p.cap(m,e,2.2,1.4); p.F(F_[1]); p.cap({x:o.x,y:o.y-0.3},{x:m.x,y:m.y-0.3},1.5,1.3); p.cap({x:m.x,y:m.y-0.3},{x:e.x,y:e.y-0.3},1.3,0.8); });
        p.F(F_[3]); p.poly([[-9,-22.6],[12.6,-21.6],[12.8,-17.6],[-9.2,-18.4]]);
        p.F(F_[1]); p.poly([[-8.8,-22.2],[12.4,-21.2],[12.4,-18],[-9,-18.8]]);
        p.F(F_[2]); p.poly([[-8.8,-22.2],[-2,-21.9],[-2.2,-18.6],[-9,-18.8]]); p.F(F_[0]); p.rect(2,-21.6,9,0.7);
        p.F(F_[3]); p.ell(-8.8,-20.4,2.2,2.2); p.F(F_[1]); p.ell(-8.6,-20.6,1.6,1.6);
        // lua vermelha (crescente) no lugar do sol
        p.F(M.lua[3]); p.ell(8,-19.9,2.6,2.6); p.F(M.lua[1]); p.ell(7.9,-20,2.2,2.2); p.F(M.lua[0]); p.rect(6.8,-21.4,0.8,0.8); p.F(F_[1]); p.ell(9.1,-20.5,1.6,1.7); }},
    tools:{katana}, toolFor:()=>'katana', toolRest,
    fx:(p,M,sk,P,{star})=>{
      const wF=sk.wrF, a=sk.bDir, hip=sk.hip, S=M.steel;
      const sparkle=(c,r,C)=>{ p.F(C[1]); p.poly([[c.x-r,c.y],[c.x,c.y-r*0.22],[c.x+r,c.y],[c.x,c.y+r*0.22]]); p.poly([[c.x,c.y-r],[c.x+r*0.22,c.y],[c.x,c.y+r],[c.x-r*0.22,c.y]]); p.F(C[0]); p.ell(c.x,c.y,r*0.26,r*0.26); };
      // brilho: na lâmina (sacada) ou na boca da bainha (guardada / sacando)
      if(P.gleam){ const g=sayaGeo(sk), c=P.inhand&&P.sq===undefined?loc(wF,a,26+P.gleam*6,-1):{x:g.m.x+g.u.x*1.4,y:g.m.y+g.u.y*1.4}; sparkle(c,P.gleam>=2?9:6,[S[0],'#ffffff']); }
      if(P.noto){ const g=sayaGeo(sk), c={x:g.m.x+g.u.x*2,y:g.m.y+g.u.y*2}; star(p,c,5,M.gold[1],M.gold[0]); p.F(M.gold[0]); [[-6,-4],[5,-6],[7,3]].forEach(([dx,dy])=>p.rect(c.x+dx,c.y+dy,1.2,1.2)); }
      if(P.chispa){ const c=loc(wF,a,16,-1); star(p,c,P.chispa>=2?12:8,M.aura[2],M.aura[0]); p.F(M.aura[1]);
        for(let k=0;k<7;k++){ const an=-2.6+k*0.55, L=10+(k%3)*4; p.cap({x:c.x+Math.cos(an)*6,y:c.y+Math.sin(an)*6},{x:c.x+Math.cos(an)*L,y:c.y+Math.sin(an)*L},1.2,0.4); } }
      // riscos de velocidade (saque relâmpago)
      if(P.rastro){ const n=P.rastro, len=24+n*16, C=[M.ki[0],M.ki[1],S[1],M.ki[2]];
        [[-34,2.4],[-24,1.6],[-14,2],[-4,1.4],[6,1.8],[14,1.2]].forEach(([dy,w],k)=>{ const x0=hip.x-8-(k%2)*4, L=len*(0.6+((k*37)%5)*0.1); p.F(C[k%4]); p.cap({x:x0,y:hip.y+dy},{x:x0-L,y:hip.y+dy},w,0.3); });
        if(n>=2){ p.F('#ffffff'); p.cap({x:hip.x+6,y:hip.y-20},{x:hip.x-len-20,y:hip.y-20},1,0.2); } }
      // ki subindo (postura)
      if(P.aura){ const n=P.aura, C=n>=3?M.lua:M.ki;
        for(let k=0;k<4+n*2;k++){ const x=hip.x-24+((k*17+n*9)%48), h=6+((k*29+n*11)%22)+n*3, y0=152-((k*23+n*5)%40), w=0.8+(k%3)*0.4, sw=((k+n)%2?1.6:-1.6);
          p.F(C[2+(k%2)]); p.poly([[x-w,y0],[x+w,y0],[x+sw+w*0.4,y0-h*0.6],[x+sw*0.4,y0-h],[x+sw-w*0.4,y0-h*0.6]]); p.F(C[1]); p.rect(x-0.3,y0-h*0.5,0.6,h*0.4); }
        if(n>=2){ p.F(C[1]); p.ell(hip.x,153,26,2.2); p.F(C[0]); p.ell(hip.x,153,16,1.2); } }
      // ar sendo puxado (vácuo antes do corte supremo)
      if(P.vacuo){ const n=P.vacuo; p.F(M.ki[1]);
        for(let k=0;k<8;k++){ const an=k/8*Math.PI*2+n*0.3, r0=52-n*8, r1=r0-12, c={x:hip.x+8,y:hip.y-18};
          p.cap({x:c.x+Math.cos(an)*r0,y:c.y+Math.sin(an)*r0*0.6},{x:c.x+Math.cos(an+0.25)*r1,y:c.y+Math.sin(an+0.25)*r1*0.6},1.4,0.4); } }
      // pétalas cortantes
      if(P.petalas){ const n=P.petalas, C=[M.petal,M.petal,M.lua], cx=hip.x+2, cy=hip.y-16;
        for(let k=0;k<6+n*4;k++){ const an=k*2.399+n*0.7, rr=18+((k*7)%5)*4+n*3, x=cx+Math.cos(an)*rr, y=cy+Math.sin(an)*rr*0.55+((k*11)%9)-4, ro=an*1.7, cc=C[k%3];
          const ux=Math.cos(ro)*3.8, uy=Math.sin(ro)*3.8, vx=-Math.sin(ro)*1.9, vy=Math.cos(ro)*1.9;
          p.F(cc[2]); p.poly([[x-ux,y-uy],[x+vx,y+vy],[x+ux,y+uy],[x-vx,y-vy]]); p.F(cc[1]); p.poly([[x-ux*0.7,y-uy*0.7],[x+vx*0.6,y+vy*0.6],[x+ux*0.4,y+uy*0.4]]); p.F(cc[0]); p.rect(x-0.4,y-0.4,0.8,0.8); } }
      // meia-lua gigante do corte supremo
      if(P.arco){ const n=P.arco, c=sk.shF, R=34+n*12, w=6+n*3, a0=n===1?150:n===2?170:190, a1=n===1?40:n===2?20:0, N=18;
        const band=(r0,r1)=>{ const o=[]; for(let k=0;k<=N;k++){ const t=(a0+(a1-a0)*k/N)*D2R, ww=Math.sin(Math.PI*k/N); o.push([c.x+Math.sin(t)*(r0+(r1-r0)*0), c.y+Math.cos(t)*(r0)]); }
          for(let k=N;k>=0;k--){ const t=(a0+(a1-a0)*k/N)*D2R, ww=Math.sin(Math.PI*k/N); o.push([c.x+Math.sin(t)*(r0+(r1-r0)*ww), c.y+Math.cos(t)*(r0+(r1-r0)*ww)]); } return o; };
        p.F(M.lua[2]); p.poly(band(R+2,R+w+3)); p.F(M.lua[1]); p.poly(band(R+1,R+w+1.4)); p.F(M.ki[1]); p.poly(band(R,R+w*0.8)); p.F('#ffffff'); p.poly(band(R+0.6,R+w*0.45));
        if(n>=3){ [[0.3,6],[0.55,8],[0.8,5]].forEach(([t,r])=>{ const an=(a0+(a1-a0)*t)*D2R; sparkle({x:c.x+Math.sin(an)*(R+w),y:c.y+Math.cos(an)*(R+w)},r,[M.lua[0],'#ffffff']); }); } }
      if(P.olho){ const e=sk.H(8.4,-14.4); sparkle(e,5,[M.lua[0],'#ffffff']); }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[110,80,60,120,120,160][i],pose:i=>G([
      grip({lean:18,tw:-0.5,vsx:0.9,hx:-2,lFh:62,lFk:6,lBh:-36,lBk:-60,brow:1,backTarget:[SAYA.mx-1.6,SAYA.my+1.2],gleam:1},0),
      grip({lean:22,hx:2,lFh:66,lFk:8,lBh:-38,lBk:-62,brow:1,mouth:1,backTarget:[SAYA.mx-1.6,SAYA.my+1.2]},20),
      {lean:26,hx:10,tw:0.6,aFs:80,aFe:88,bA:92,smear:2,sa:30,rastro:2,lFh:70,lFk:10,lBh:-40,lBk:-60,mouth:2,brow:1},
      {lean:24,hx:12,tw:1,aFs:96,aFe:104,bA:120,smear:3,sa:40,impact:2,rastro:1,lFh:70,lFk:10,lBh:-40,lBk:-60,mouth:2,brow:1},
      grip({lean:8,hx:6,lFh:40,lBh:-30,brow:1,backTarget:[SAYA.mx-1.6,SAYA.my+1.2]},24),
      Object.assign(grip({lean:6,hx:4,lFh:36,lBh:-28,blink:1,backTarget:[SAYA.mx-1.6,SAYA.my+1.2]},0),{noto:1})][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      const BK=[SAYA.mx-1.6,SAYA.my+1.2];
      // katana guardada na locomoção e nas reações (o saque é do kit)
      ['walk','run','hurt','hurtB','hurtC','hurtPush','launched','fall','getup','jump','jumpUp','jumpFall','land','roll','backstep','taunt','acender','dash','grab','throw']
        .forEach(n=>{ const a=A[n]; if(!a) return; const f=a.pose; a.pose=(i,w)=>Object.assign(f(i,w),{inhand:0}); });
      // parado: mão de trás segurando a bainha, mão da frente solta; respira e o rabo de cavalo balança
      A.idle.nome='Parado (mão na bainha)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_({lean:5+1.2*s,br:s,hx:1*S(p/2),head:1.2*S(p-0.7),lFh:28,lFk:4+2*s,lBh:-24,lBk:-26+2*s,aFs:-6+2*s,aFe:14+3*s,bA:0,inhand:0,backTarget:BK,blink:i===5?1:0}); };
      // guarda: postura de saque (mão da frente no cabo, polegar empurrando a guarda)
      A.guard.nome='Guarda (postura de saque)';
      A.guard.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_(grip({lean:14+1.2*s,br:s,hx:1,head:-2+s,lFh:58,lFk:6+1.6*s,lBh:-36,lBk:-50+1.6*s,brow:1,backTarget:BK,blink:i===6?1:0},0)); };
      A.walk.pose=(f=>i=>Object.assign(f(i),{inhand:0,backTarget:BK,aFs:-4+10*S(i/8*Math.PI*2),aFe:20+8*S(i/8*Math.PI*2)}))(A.walk.pose);
      const v0=A.victory.pose; A.victory.nome='Vitória (guarda a katana)';
      A.victory.pose=i=>i<4?Object.assign(v0(i),{inhand:0}):K_(grip({lean:2,hx:0,head:-4,lFh:22,lFk:2,lBh:-18,lBk:-20,backTarget:BK,mouth:i>=6?3:0,brow:3,blink:i===7?1:0,noto:i===6?1:0},[20,12,4,0][i-4]));
      if(typeof KENJI_KIT!=='undefined') Object.assign(A,KENJI_KIT.anims(H.G,Object.assign({},H,{grip,SAYA,BK})));
    },
    anchors:(cv,sk,sc)=>{ const g=sayaGeo(sk); cv._saya=sc(g.m); },
    FX:{special:{hits:[3],word:'ZAN!'}, combo:{words:['TCHIN!','ZÁS!','ZAN!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',top:'Quimono',pants:'Hakama',obi:'Faixa da cintura',bamboo:'Peitoral de bambu',tampa:'Ombreira (tampa de panela)',faixa:'Faixa da testa',wood:'Bainha',strap:'Chinelo'},
  });
  return Object.assign({},B,{KLEN,SAYA,grip,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
