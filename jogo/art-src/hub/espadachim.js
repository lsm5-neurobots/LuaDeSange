/* ESPADACHIM — fonte de arte (editável). Build: npm run art */
/* Rafa Lâmina (rig próprio sobre RECRUTA_BASE): cosplayer de anime que achou um espadão de verdade na Lua de Sangue.
   Silhueta: sobretudo preto comprido rasgado na barra (abas soltas que abrem na passada e no giro), cachecol vermelho
   comprido voando atrás, cabelo espetado com pontas vermelhas, luva sem dedo, bandagem no antebraço, coturno de fivela.
   Espadão de lâmina larga quase do tamanho dele (pega com bandagem), empunhado com as duas mãos ou apoiado no ombro.
   Quadro maior que o dos outros recrutas (FW 272 / FH 204 / AX 118) porque o espadão passa da cabeça e da frente.
   Contrato: frame(skin, anim, fi[, step[, modelo]]) igual à fogueteira; frameM/armaIcon vêm do RECRUTA_BASE.
   Campos extras de pose (kit em kits/rafa.js):
     brilho:1..3  espadão aceso de vermelho (Corte Lunar carregando; 3 = lâmina pingando luz)
     corte:1..3   lua crescente vermelha saindo da lâmina no quadro do golpe (a onda que corre a faixa é do motor)
     big:1|2      rastro largo do espadão por cima do rastro comum (1 claro, 2 carmim) — usa `sa` como início do arco
     laminas:1..4 duas lâminas de energia girando em volta (fase do giro; Tornado de Três Lâminas)
     aura:1..3    aura vermelha e preta subindo do corpo (Despertar Carmim) · venda:1 faixa preta nos olhos (despertado)
     vento:n      cachecol/aba do casaco esvoaçando a mais (giro, corrida, salto)
     fincada:1    espadão cravado no chão à frente (mãos livres: inhand 0) · gx = distância (padrão 26)
     solto:1      espadão fora do corpo (não desenha nas costas) */
const ESPADACHIM=(function(){
  const {P2,lerp,lp}=PIX;
  const SB=1.26, LEN=Math.round(16+54*SB); // da pega até a ponta (lâmina esticada SB: quase do tamanho dele)
  const rad=a=>a*Math.PI/180;
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const MOD=P=>(P&&P.modelo)||'enferrujado';

  /* ---------- espadão (espaço local: +x = da pega pra ponta, origem = punho da frente, +y = lado do gume) ----------
     enferrujado (padrão) = aço cinza com ferrugem e dentes no gume, pega de bandagem encardida, guarda de ferro chata
     cosplay  = prop de EVA pintado de prata, reforçado com tira de aço rebitada no gume e fita prata; espuma aparecendo na quina
     faisca   = lâmina escura com canal brilhando, bobina de cobre na base e faísca correndo; pilha de bateria na guarda
     lua_rubra= lâmina carmim com fio rosa vivo, meia-lua vazada perto da ponta, pega preta e vermelha, gema no pomo */
  const BL=[[16,-6.2],[61,-6.2],[70,-6.2],[61.5,6.2],[16,6.2]]; // lâmina larga de ponta chanfrada (gume curto do lado +y)
  const grow=(pts,g)=>pts.map(([x,y])=>[x+(x<20?-g:g),y+(y<0?-g:g)]);
  function pega(p,M,W,Wd,stripe){ // pomo, cabo enrolado, guarda
    p.F(Wd[3]); p.cap(P2(-6.8,0),P2(13,0),5.8,5.8);
    p.F(W[1]); p.cap(P2(-6,0),P2(12.4,0),4.4,4.4);
    p.F(W[2]); p.rect(-6,0.6,18.4,1.6); p.F(W[0]); p.rect(-5,-2,16,0.7);
    p.F(stripe); for(let x=-5;x<12;x+=2.6) p.poly([[x,-2.2],[x+1.1,-2.2],[x+0.1,2.2],[x-1,2.2]]);
  }
  function guarda(p,G){ // guarda chata e larga (ricasso quadrado)
    p.F(G[3]); p.rect(11.6,-8.6,5,17.2); p.F(G[1]); p.rect(12.2,-8,3.8,16); p.F(G[0]); p.rect(12.2,-8,3.8,1.4); p.rect(12.2,-8,1,16); p.F(G[2]); p.rect(12.2,5.2,3.8,2.8);
  }
  function laminaBase(p,S,SX){ // volume da lâmina em 4 tons: fio de cima (luz), corpo, bisel do gume (sombra), fio vivo
    p.F(S[3]); p.poly(grow(BL,0.9));
    p.F(S[1]); p.poly(BL);
    p.F(SX[1]); p.poly([[16,-6.2],[70,-6.2],[67,-3.4],[16,-3.4]]);
    p.F(S[0]); p.poly([[18,-6.2],[66,-6.2],[64.4,-5],[18,-5]]);
    p.F(S[2]); p.poly([[16,2.2],[64.6,2.2],[61.5,6.2],[16,6.2]]);
    p.F(SX[2]); p.poly([[16,4.4],[62.8,4.4],[61.5,6.2],[16,6.2]]);
    p.F(SX[0]); p.poly([[17,5.2],[62,5.2],[61.5,6.2],[17,6.2]]); // fio vivo do gume
    p.F(S[0]); p.poly([[63.6,-5.8],[69.4,-5.8],[62.2,5.4],[61.6,4.6]]); // chanfro da ponta pega luz
  }
  // caneta que estica só a lâmina (x>16) — todo o desenho da lâmina é escrito no comprimento base e esticado aqui
  const XS=x=>x<=16?x:16+(x-16)*SB;
  function stretch(p){ return {F:p.F,circle:(c,r)=>p.circle({x:XS(c.x),y:c.y},r),poly:pts=>p.poly(pts.map(([x,y])=>[XS(x),y])),
    rect:(x,y,w,h)=>{ const a=XS(x), b=XS(x+w); p.rect(a,y,b-a,h); },ell:(x,y,rx,ry,r)=>p.ell(XS(x),y,rx,ry,r),cap:(a,b,wa,wb)=>p.cap({x:XS(a.x),y:a.y},{x:XS(b.x),y:b.y},wa,wb)}; }
  function espadao(p0,M,P){
    const mod=MOD(P), p=stretch(p0);
    if(mod==='cosplay'){
      pega(p,M,M.tapeS,M.tapeS,M.paint[2]); guarda(p,M.paint);
      laminaBase(p,M.paint,M.paintX);
      // tira de aço rebitada no gume (o reforço) + rebites
      p.F(M.steel[3]); p.rect(17,3,45.4,3.6); p.F(M.steel[1]); p.rect(17,3.4,45,2.4); p.F(M.steel[0]); p.rect(17,5.2,44.6,0.8);
      p.F(M.rivet[1]); for(let x=20;x<60;x+=7) p.ell(x,4.4,0.9,0.9); p.F(M.rivet[0]); for(let x=20;x<60;x+=7) p.rect(x-0.6,3.6,0.6,0.6);
      // emblema pintado de lua e linhas de anime + fita prata atravessada + espuma aparecendo na quina lascada
      p.F(M.coatIn[1]); p.ell(28,-1.6,3.2,3.2); p.F(M.paint[1]); p.ell(29.4,-2.4,2.6,2.6);
      p.F(M.paint[3]); p.rect(36,-1.2,18,0.8); p.rect(38,0.8,12,0.6);
      p.F(M.tapeS[2]); p.poly([[44,-6.6],[48,-6.6],[50,6.6],[46,6.6]]); p.F(M.tapeS[0]); p.poly([[44.4,-6.6],[45.6,-6.6],[47.4,6.6],[46.4,6.6]]);
      p.F(M.foam[1]); p.poly([[60,-6.2],[66,-6.2],[64.6,-3.6],[61.6,-3]]); p.F(M.foam[2]); p.rect(61.6,-4.4,2,1);
      return;
    }
    if(mod==='faisca'){
      pega(p,M,M.glove,M.glove,M.copper[2]); guarda(p,M.iron);
      laminaBase(p,M.dark,M.darkX);
      // canal brilhando no meio da lâmina
      p.F(M.volt[3]); p.rect(19,-1.8,40,3.4); p.F(M.volt[2]); p.rect(19.6,-1.2,38.8,2.2); p.F(M.volt[1]); p.rect(20,-0.6,38,1); p.F(M.volt[0]); p.rect(26,-0.4,6,0.6); p.rect(44,-0.4,5,0.6);
      // bobina de cobre na base + pilha amarrada na guarda
      p.F(M.copper[3]); p.rect(16.6,-6.8,6.2,13.6); for(let x=17;x<22.6;x+=1.4){ p.F(M.copper[1]); p.rect(x,-6.6,0.9,13.2); p.F(M.copper[0]); p.rect(x,-6.6,0.9,1.4); }
      p.F(M.batt[3]); p.rect(8.6,-11.6,7.2,4.4); p.F(M.batt[1]); p.rect(9,-11.2,6.4,3.6); p.F(M.volt[1]); p.rect(12,-12.4,1.4,1); p.F(M.batt[0]); p.rect(9,-11.2,6.4,0.8);
      // faísca correndo no fio (muda com o quadro)
      const ph=((P.lean|0)+(P.aFe|0))%3;
      p.F(M.volt[0]); [[30+ph*5,5.6],[46+ph*4,6],[58-ph*3,5.2]].forEach(([x,y])=>{ p.poly([[x,y],[x+2,y+1.6],[x+0.8,y+1.4],[x+2.4,y+3.4],[x-0.4,y+1.4],[x+0.8,y+1.4]]); });
      return;
    }
    if(mod==='lua_rubra'){
      pega(p,M,M.luaH,M.luaH,M.lua[2]); guarda(p,M.luaH);
      p.F(M.luaX[1]); p.poly(grow(BL,1.8)); // brilho de sangue em volta
      laminaBase(p,M.lua,M.luaX);
      // meia-lua vazada perto da ponta (mostra o halo por dentro)
      p.F(M.lua[3]); p.ell(52,-0.6,4.4,4.4); p.F(M.luaX[1]); p.ell(52,-0.6,3.6,3.6); p.F(M.lua[1]); p.ell(53.8,-1.4,3.2,3.2);
      // veios brilhando e gema de sangue na guarda
      p.F(M.lua[0]); p.rect(20,-1,24,0.7); p.rect(24,1.2,14,0.6);
      p.F(M.luaX[0]); p.ell(14.2,0,1.8,1.8); p.F(M.lua[0]); p.rect(13.6,-0.8,0.8,0.8);
      p.F(M.luaX[0]); p.rect(71,-7,1,1); p.rect(40,-8.2,1,1); p.rect(57,8,1,1);
      return;
    }
    // enferrujado (padrão)
    pega(p,M,M.bandage,M.bandage,M.bandage[2]); guarda(p,M.iron);
    laminaBase(p,M.steel,M.steelX);
    // dois furos de prender (o "cosplay" de anime virou de verdade), ferrugem, dentes no gume
    p.F(M.steel[3]); p.ell(22,-0.6,1.6,1.6); p.ell(27,-0.6,1.6,1.6); p.F(M.steelX[0]); p.rect(21.4,0.4,1.2,0.6); p.rect(26.4,0.4,1.2,0.6);
    p.F(M.rust[1]); p.ell(34,-2.6,3.4,1.6); p.ell(50,1.2,2.6,1.4); p.rect(40,3,3,1.4); p.F(M.rust[2]); p.ell(35,-2.2,1.6,0.8); p.rect(18,1.4,3,1.6);
    p.F(M.rust[0]); p.rect(33,-3.6,1.6,0.6);
    p.F(M.steel[3]); [[30,6.4],[44,6.4],[55,6.2]].forEach(([x,y])=>p.poly([[x-1.4,y],[x+1.4,y],[x,y-1.8]]));
  }
  // halo vermelho em volta da lâmina (brilho:1..3) — por cima, sem sombreamento
  function brilhoLamina(p0,M,b,ang,n,P){ p0.xf(ang,b.x,b.y); const p=stretch(p0);
    const R=M.aura, g=1+n*0.9;
    p.F(R[3]); p.poly(grow(BL,g+1.4)); p.F(R[2]); p.poly(grow(BL,g));
    espadao(p0,M,P); // a lâmina por cima do halo, com o fio e o canal acesos de vermelho
    p.F(R[1]); p.poly([[17,4.2],[62.8,4.2],[61.5,6.4],[17,6.4]]); p.rect(17,-6.6,52,1.2);
    p.F(R[n>=2?0:1]); p.rect(20,-1,40,1.4); if(n>=2){ p.F(R[1]); p.rect(20,-2.2,40,1.2); p.rect(20,0.4,40,1.2); }
    if(n>=3){ p.F(R[1]); [[30,8],[44,9.6],[57,8.4]].forEach(([x,y],k)=>{ p.cap(P2(x,y),P2(x-1,y+3+k),1.6,0.6); }); }
    p0.id(); }

  const tool={nome:'Espadão',len:LEN,twoHand:true,grip2:8,draw(p,M,b,ang,P){ p.xf(ang,b.x,b.y); espadao(p,M,P||{}); p.id(); }};
  // mãos livres: espadão atravessado nas costas, ou cravado no chão à frente (fincada:1)
  function toolRest(p,M,sk,P){ if(P.solto) return;
    if(P.fincada){ const x=sk.hip.x+(P.gx!==undefined?P.gx:26), gy=GROUND; p.xf(-Math.PI/2+0.06,x,gy+10); espadao(p,M,P); p.id();
      p.F(M.mud[2]); p.ell(x+0.6,gy+0.6,7,1.6); p.F(M.mud[1]); p.rect(x-6,gy-1,3,1); p.rect(x+4,gy-0.6,2,0.8); return; }
    p.xf(sk.a-2.3,sk.hip.x+6,sk.hip.y-4); espadao(p,M,P); p.id(); }

  /* ---------- rastro largo (big:1|2), mesmo arco do rastro do rig mas mais largo e mais comprido ---------- */
  function bigSmear(p,M,sk,P){
    const tip=lp(sk.wrF,P.aFe+P.bat-sk.ro,LEN+4), sh=sk.shF, cur=Math.atan2(tip.x-sh.x,tip.y-sh.y)*180/Math.PI, r1=Math.hypot(tip.x-sh.x,tip.y-sh.y)+5, sa=P.sa||0;
    const C=P.big>=2?M.aura:M.smearB, wide=34, n=16;
    const bd=(rr0,rr1,col)=>{ const pts=[]; for(let k=0;k<=n;k++){ const a=sa+(cur-sa)*k/n; pts.push([sh.x+Math.sin(rad(a))*rr1, sh.y+Math.cos(rad(a))*rr1]); }
      for(let k=n;k>=0;k--){ const a=sa+(cur-sa)*k/n, t=k/n, rr=rr1-(rr1-rr0)*t*t; pts.push([sh.x+Math.sin(rad(a))*rr, sh.y+Math.cos(rad(a))*rr]); } p.F(col); p.poly(pts); };
    bd(r1-wide,r1+3,C[3]); bd(r1-wide+5,r1+1.4,C[2]); bd(r1-wide*0.6,r1,C[1]); bd(r1-6,r1-1,C[0]);
  }
  // lua crescente vermelha saindo da lâmina (corte:1..3; 1 nasce no fio, 2 solta, 3 já à frente) — espaço do mundo
  function crescente(p,M,cx,cy,H,dir){ // lua crescente de pé, barriga pra frente (pontas encostam em cx, cy±H/2)
    const R=M.aura, D=M.auraD, half=H/2, Ro=H*0.4;
    const arc=(r,hy)=>{ const o=[]; for(let k=0;k<=16;k++){ const t=-Math.PI/2+Math.PI*k/16; o.push([cx+Math.cos(t)*r*dir, cy+Math.sin(t)*half*hy]); } return o; };
    const lua=(ro,ri,col,hy)=>{ p.F(col); p.poly(arc(ro,hy||1).concat(arc(ri,(hy||1)*0.96).reverse())); };
    // fumaça preta atrás (rastro), depois as camadas da lua: borda escura → vermelho → rosa → fio branco na barriga
    p.F(D[2]); [[-0.5,-0.55,3.4],[-0.8,0.1,4],[-0.55,0.62,3]].forEach(([fx,fy,r])=>p.ell(cx+fx*Ro*dir,cy+fy*half,r,r*0.8));
    lua(Ro+2.2,Ro*0.24,D[3]); lua(Ro+1,Ro*0.32,R[3]); lua(Ro,Ro*0.46,R[2]); lua(Ro*0.94,Ro*0.66,R[1],0.97); lua(Ro*0.9,Ro*0.8,R[0],0.92);
    p.F(D[3]); [[-0.3,-0.8],[-0.4,0.75],[-0.2,0]].forEach(([fx,fy])=>p.rect(cx+fx*Ro*dir-1.2,cy+fy*half-1.2,2.4,2.4));
  }

  // aura do Despertar: línguas de fogo vermelhas e pretas subindo em volta da silhueta (atrás do tronco)
  function auraFogo(p,M,sk,n){ const h=sk.hip, A=M.aura, D=M.auraD, N=8+n*2;
    for(let k=0;k<N;k++){ const u=k/(N-1), x=h.x-30+u*60, base=h.y+38-Math.abs(u-0.5)*10, tall=(58+n*18)*(1-Math.abs(u-0.5)*0.9)+((k*13)%3)*8, wd=7+((k*5)%3), C=k%3===1?D:A, ph=k*1.7+n;
      const at=t=>({x:x+Math.sin(ph+t*3.4)*3.4*t-(u-0.5)*10*t, y:base-t*tall});
      const tube=(col,k0,mul)=>{ p.F(col); for(let j=0;j<6;j++){ const t0=j/6, t1=(j+1)/6, a=at(t0), b=at(t1); p.cap(a,b,wd*2*(1-t0*0.9)*mul+k0,wd*2*(1-t1*0.9)*mul+k0); } };
      tube(C[3],1.6,1); tube(C===D?D[1]:A[2],0,0.6); p.F(C===D?D[0]:A[1]); const q0=at(0), q1=at(0.3); p.cap(q0,q1,wd*0.5,wd*0.3); }
  }
  const GROUND=196;
  const B=RECRUTA_BASE.make({
    FW:272, FH:204, GROUND, AX:118, rim:'#ffb0b8', trail:'#ff7a8a', twoGuard:true, comboSlow:1.08,
    body:{L1:21.6,L2:21,U:14.4,E:13.6,wU:12.8,wE:11,wW:8.4,wT:16.8,wK:12.6,wA:9.6,fist:1.5,neck:8.2,head:1.12},
    // guarda: espadão deitado no ombro (mão da frente na pega, de trás solta perto do quadril)
    guard:{aFs:22,aFe:146,bA:246,aBs:-6,aBe:34,two:0,lean:8},
    comboName:'Combo de espadão', strikes:{names:{atkH:'Corte lateral',atkV:'Corte de cima',atkS:'Estocada curta',atkSpin:'Giro do espadão',atkFin:'Corte de baixo (lança)'}}, specialName:'Especial: Corte Lunar',
    top:'coat', leg:{pants:'pants',boot:'boot',sole:'sole',lace:'buckle',mud:'mud'},
    arm:{style:'long',sleeve:'coat',glove:'glove',gloveFrom:0.8,cuff:2,extra:(p,M,sh,el,wr,front)=>{ if(!front) return; // bandagem no antebraço da frente + rasgo da manga
      [0.5,0.6].forEach(t=>{ const q=lerp(el,wr,t), o=lerp(el,wr,t+0.06); p.F(M.bandage[1]); p.cap(q,o,9.8,9.6); p.F(M.bandage[2]); p.cap(lerp(q,o,0.7),o,9.6,9.4); });
      const r=lerp(sh,el,0.5); p.F(M.coat[3]); p.poly([[r.x-1.6,r.y-1],[r.x+1.8,r.y-0.4],[r.x+0.4,r.y+2.4]]); }},
    mats:()=>({
      coat:'#2e2b3a', shirt:'#7a1a2a', pants:'#3c3848', boot:'#2c2428', glove:'#26222c', hair:'#1e1a24',
      sole:['#6a5a5a','#3a2e30','#22181c','#100a0e'], mud:['#a88a64','#6e5638','#46361e','#241a0e'],
      buckle:['#fff4d0','#c8b890','#7a6a4a','#3a3020'],
      coatIn:['#ff9aa4','#c8243a','#7a1024','#3a0612'], strap:['#7a5a40','#4a3424','#2e1e14','#160e08'],
      scarf:['#ff9a9a','#e2283c','#8e1428','#440818'],
      hairTip:['#ff8a8a','#d8303a','#8a1424','#40080e'],
      bandage:['#fffbe8','#e6dabe','#a8987a','#5a4e3a'],
      steel:['#f4f8fc','#a8b0bc','#5a6272','#262a36'], steelX:['#ffffff','#cdd4de','#626078','#14121c'],
      rust:['#e0905a','#b05a2a','#6e3418','#36180a'], iron:['#c8ccd4','#6a6e7a','#3a3c48','#1a1a24'],
      paint:['#f4f6ff','#bcc8e0','#7280a0','#363e5c'], paintX:['#ffffff','#dde4f4','#6a7090','#181c30'], foam:['#fff4c8','#ecc890','#a88a5a','#5a4a2a'],
      tapeS:['#ffffff','#c8ccd4','#8a8ea0','#4a4e60'], rivet:['#fffbe8','#b8b0a0','#6a6458','#2e2a24'],
      dark:['#a0a6ba','#4a5064','#2a2e3e','#14161e'], darkX:['#d8e0f0','#6a7088','#2e2c44','#0c0a14'],
      copper:['#ffd8a8','#d8803a','#8a4a1a','#42200a'], volt:['#ffffff','#fff7a0','#7af0ff','#2a7ab0'], batt:['#ffe8a0','#e0a020','#8a5a10','#3a2406'],
      lua:['#ffd0d4','#e0243a','#8a0e20','#3a0410'], luaX:['#fff0f0','#ff5a6e','#5a0818','#1a0006'], luaH:['#6a1a2a','#2e0a14','#18040a','#0a0004'],
      aura:['#fff0f2','#ff5a6e','#c81e3a','#5a0818'], auraD:['#6a5a70','#2a1e30','#140c1a','#060308'],
      smearB:['#ffffff','#ffe6ea','#ffaab6','#c8506a'],
    }),
    // sobretudo: forro vermelho na abertura, lapela larga, fivelas e alça do espadão atravessada no peito
    torso:(p,M,sk,P)=>{ const C=M.coat, CX=M.coatX, IN=M.coatIn, S=M.strap;
      // camisa vinho na abertura do casaco
      p.F(M.shirt[1]); p.poly([[-1.6,-31.6],[4.6,-31.6],[3.4,-6],[-0.4,-6]]); p.F(M.shirt[2]); p.poly([[-1.6,-31.6],[0.8,-31.6],[0.6,-6],[-0.4,-6]]);
      // forro vermelho aparecendo na borda das duas folhas
      p.F(IN[2]); p.poly([[-2.4,-31],[-1,-31],[-1.2,4],[-2.8,4]]); p.F(IN[1]); p.poly([[4.4,-31],[6,-31],[5.6,4],[4,4]]);
      // lapelas grandes viradas
      p.F(C[3]); p.poly([[-3.4,-33],[-8,-29.6],[-5,-20],[-1.4,-25]]); p.F(C[2]); p.poly([[-3,-32.4],[-7,-29.4],[-5,-21.6],[-1.8,-25.4]]);
      p.F(CX[1]); p.poly([[5,-33.4],[11,-30],[7.6,-20],[4.4,-25]]); p.F(C[0]); p.poly([[5.6,-32.8],[10,-30],[8.6,-26],[6,-27]]);
      // fivelas do casaco
      p.F(M.buckle[2]); [-16,-10].forEach(y=>{ p.rect(4.6,y,3.2,2.2); }); p.F(M.buckle[0]); [-16,-10].forEach(y=>p.rect(4.6,y,3.2,0.7));
      // alça de couro do espadão atravessada (ombro de trás → quadril da frente)
      const a={x:-7.6,y:-31.4}, b={x:10.4,y:-3.4}, dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy), nx=-dy/L, ny=dx/L;
      p.F(S[3]); p.cap(a,b,4.4,4.4); p.F(S[1]); p.cap({x:a.x+nx*0.4,y:a.y+ny*0.4},{x:b.x+nx*0.4,y:b.y+ny*0.4},3.2,3.2); p.F(S[0]); p.cap({x:a.x+nx*1.2,y:a.y+ny*1.2},{x:b.x+nx*1.2,y:b.y+ny*1.2},0.7,0.7);
      p.F(M.buckle[1]); const q={x:a.x+dx*0.42,y:a.y+dy*0.42}; p.rect(q.x-2,q.y-2,4,4); p.F(S[3]); p.rect(q.x-0.8,q.y-0.8,1.6,1.6);
      // cachecol enrolado no pescoço (a ponta que voa é desenhada atrás)
      const W=M.scarf; p.F(W[3]); p.poly([[-5,-35.6],[7,-35.6],[8,-30],[-5.6,-30.4]]); p.F(W[1]); p.poly([[-4.4,-35],[6.4,-35],[7.2,-31],[-5,-31.2]]);
      p.F(W[2]); p.poly([[-4.4,-35],[-0.6,-35],[-1,-31.2],[-5,-31.2]]); p.F(W[0]); p.rect(1,-34.6,4.4,0.8); p.F(W[2]); p.rect(-3,-33,9,0.6);
      // ponta da frente caindo no peito
      p.F(W[3]); p.poly([[3.4,-31],[7.4,-31],[8,-22],[6.4,-20.6],[3,-22]]); p.F(W[1]); p.poly([[3.8,-30.6],[7,-30.6],[7.4,-22.4],[6.2,-21.4],[3.6,-22.6]]); p.F(W[0]); p.rect(5,-30,1,6); p.F(W[2]); p.rect(3.6,-23.4,4,0.8);
    },
    backTorso:(p,M)=>{ const C=M.coat, S=M.strap; // costas: costura central, alça em X do espadão
      p.F(C[2]); p.rect(-0.4,-31,0.8,30); p.F(M.coatX[1]); p.poly([[-10,-30],[-3,-31],[-4,-20],[-10.4,-22]]);
      p.F(S[3]); p.cap({x:7.6,y:-31.4},{x:-10.4,y:-3.4},4.4,4.4); p.F(S[1]); p.cap({x:7.4,y:-31},{x:-10,y:-3.6},3.2,3.2);
      p.F(M.scarf[1]); p.poly([[-5,-35.6],[7,-35.6],[8,-30],[-5.6,-30.4]]); },
    // abas do sobretudo (do quadril até a canela), rasgadas na barra; abrem com a passada e esvoaçam no giro
    overLegs:(p,M,sk,P)=>{ const C=M.coat, CX=M.coatX, IN=M.coatIn;
      const v=Math.max(-1,Math.min(2,(P.vento||0)+Math.abs(P.rot||0)/90+((P.plant===0)?0.5:0)));
      const fF=Math.max(-6,Math.min(16,((P.lFh||0)-20)*0.22)), fB=Math.max(-16,Math.min(6,((P.lBh||0)+20)*0.24))-v*4, L=32-v*3, hem=(x0,x1,y,seed)=>{ const o=[]; const n=6; for(let k=0;k<=n;k++){ const t=k/n; o.push([x0+(x1-x0)*t, y+((k+seed)%2?2.6:-0.4)+(k===3?1.6:0)]); } return o; };
      // aba de trás (abre pra trás no passo/giro), forro vermelho por dentro
      const back=[[-10.6,-0.6],[0,-0.6]].concat(hem(-1+fB*0.4,-14+fB,L,1));
      p.F(IN[2]); p.poly([[-10.6,-0.6],[-1,-0.6],[-1+fB*0.4,L],[-14+fB,L]]);
      p.F(C[3]); p.poly(back.map(([x,y])=>[x-0.6,y+0.6])); p.F(C[2]); p.poly(back); p.F(CX[2]); p.poly([[-10.6,-0.6],[-6,-0.6],[-9+fB*0.7,L-1],[-14+fB,L-1]]);
      // aba da frente
      const fr=[[0.4,-0.6],[10.6,-0.6]].concat(hem(14+fF,1.6+fF*0.4,L-1,0));
      p.F(IN[1]); p.poly([[1.6,-0.6],[3.4,-0.6],[3+fF*0.4,L-2],[1.2+fF*0.4,L-2]]);
      p.F(C[3]); p.poly(fr.map(([x,y])=>[x+0.6,y+0.6])); p.F(C[1]); p.poly(fr);
      p.F(CX[1]); p.poly([[6,-0.6],[10.6,-0.6],[14+fF,L-3],[9+fF*0.8,L-3]]); p.F(C[0]); p.poly([[8.4,-0.4],[10.4,-0.4],[12+fF*0.7,10],[10.4+fF*0.6,10]]);
      p.F(C[2]); p.poly([[2,-0.6],[4,-0.6],[3.6+fF*0.4,L-2],[2.2+fF*0.4,L-2]]);
      // rasgos na barra
      p.F(C[3]); [[5+fF*0.5,L-4],[-6+fB*0.6,L-3]].forEach(([x,y])=>p.poly([[x-1.4,y+3],[x+1.4,y+3],[x+0.2,y-3]]));
      p.F(C[3]); p.rect(-10.8,-0.8,21.6,1); },
    // cachecol vermelho comprido voando atrás (mais vento = mais horizontal, ondula com o quadro)
    behind:(p,M,sk,P)=>{ if(P.aura) auraFogo(p,M,sk,P.aura); const W=M.scarf, n=sk.neck, v=Math.max(0,Math.min(3,1+(P.vento||0)*0.8+Math.max(0,(P.lean||0)-10)/14+(P.plant===0?0.8:0)+Math.abs(P.rot||0)/120)), ph=((P.lFh|0)+(P.aFe|0)*0.5+(P.lean|0)*2)*0.07;
      const pts=[]; let x=n.x-3, y=n.y+3; pts.push({x,y});
      for(let k=1;k<=6;k++){ x+=-2.6-v*2.2+Math.sin(ph+k*1.3)*(0.8+v*0.3); y+=5.2-v*1.55+Math.sin(ph*1.3+k*1.7)*(0.6+v*0.5); pts.push({x,y}); }
      const wd=k=>6.4-k*0.55;
      for(let k=0;k<pts.length-1;k++){ const a=pts[k], b=pts[k+1], wa=wd(k), wb=wd(k+1); p.F(W[3]); p.cap(a,b,wa+1.4,wb+1.4); }
      for(let k=0;k<pts.length-1;k++){ const a=pts[k], b=pts[k+1], wa=wd(k), wb=wd(k+1); p.F(k%2?W[2]:W[1]); p.cap(a,b,wa,wb); p.F(W[0]); p.cap({x:a.x,y:a.y-wa*0.28},{x:b.x,y:b.y-wb*0.28},1,0.8); }
      const e=pts[pts.length-1]; p.F(W[2]); [[-2,2],[0,3],[2,2.4]].forEach(([dx,dy])=>p.cap(e,{x:e.x-2+dx,y:e.y+dy},1.4,0.6)); // franja
    },
    head:{brow:2.2, backStyle:'curto',
      back:(p,M)=>{ const H=M.hair, T=M.hairTip; // espetos de trás (pontas vermelhas)
        [[-6,-22,-14,-30],[-8,-16,-19,-20],[-8,-10,-18,-10],[-6,-5,-14,-1]].forEach(([x0,y0,x1,y1])=>{ p.F(H[2]); p.poly([[x0+3,y0-3],[x0+2,y0+4],[x1,y1]]); p.F(T[2]); p.poly([[lerp({x:x0,y:y0},{x:x1,y:y1},0.7).x+1.4,lerp({x:x0,y:y0},{x:x1,y:y1},0.7).y-1],[lerp({x:x0,y:y0},{x:x1,y:y1},0.7).x,lerp({x:x0,y:y0},{x:x1,y:y1},0.7).y+1.6],[x1,y1]]); });
        p.F(H[1]); p.ell(-4,-15,7,8.6); },
      hair:(p,M,P)=>{ const H=M.hair, T=M.hairTip, up=P.plant===0?1.4:0, wind=Math.max(-2,Math.min(3,(P.lean||0)*-0.05+(P.vento||0)));
        // massa por cima da cabeça
        p.F(H[3]); p.poly([[-8.6,-12],[-7,-23],[0,-27.6],[9,-25.6],[13,-20],[12.4,-16],[4,-19],[-3,-17.4],[-6,-9]]);
        p.F(H[1]); p.poly([[-8,-13],[-6.4,-22.4],[0,-26.8],[8.6,-25],[12.2,-20.2],[11.6,-17],[4,-19.6],[-3,-18],[-5.6,-10]]);
        // espetos (pra cima/trás, pontas vermelhas)
        const sp=[[0,-26,-4,-37-up,0],[5,-25.6,4-wind,-38-up,1],[9.4,-23.4,13-wind,-33-up,0],[-4.6,-23,-11-wind,-32-up,1],[-7.4,-17,-16-wind,-22,0],[11.6,-19,18-wind*0.5,-22,1]];
        sp.forEach(([x0,y0,x1,y1,s])=>{ const m=lerp({x:x0,y:y0},{x:x1,y:y1},0.62);
          p.F(H[3]); p.poly([[x0-3.4,y0+1.2],[x0+3.4,y0+0.6],[x1,y1]]); p.F(s?H[2]:H[1]); p.poly([[x0-2.6,y0+0.6],[x0+2.6,y0+0.2],[x1,y1]]);
          p.F(T[1]); p.poly([[m.x-1.5,m.y+0.4],[m.x+1.5,m.y],[x1,y1]]); p.F(T[0]); p.rect(m.x-0.4,m.y-0.4,0.8,1.2); });
        // franja caindo na testa
        p.F(H[1]); p.poly([[6,-21],[13.6,-18.4],[12.4,-12.6],[10,-16.4],[8,-13.4],[6.6,-17]]); p.F(H[2]); p.poly([[10,-16.4],[12.4,-12.6],[11.6,-16.6]]); p.F(T[1]); p.poly([[12.6,-14.4],[13.4,-16],[12.4,-12.6]]);
        p.F(H[0]); p.rect(2,-24.6,4,0.8); p.rect(-3,-23,2,0.7);
        // costeleta
        p.F(H[1]); p.poly([[-1.6,-15],[1.4,-15.4],[0.6,-9],[-1,-9.4]]); },
      // faixa preta nos olhos quando desperta (venda:1), pontas voando atrás
      hat:(p,M,P)=>{ if(!P.venda) return; const D=M.auraD, R=M.aura;
        p.F(D[3]); p.poly([[-7.6,-17.6],[14.6,-17.2],[14.8,-11.2],[-7.4,-11.4]]); p.F(D[2]); p.poly([[-7,-17],[14,-16.6],[14.2,-12],[-7,-12.2]]);
        p.F(D[1]); p.rect(2,-16.4,11,1.2); p.F(R[2]); p.rect(-7,-12.8,21.2,0.8);
        p.F(D[3]); p.poly([[-7.4,-16.4],[-17,-19.6],[-18,-14.6],[-7.4,-12.4]]); p.poly([[-7.4,-14.4],[-15.6,-9.6],[-12.4,-7.6],[-7,-12]]);
        p.F(D[2]); p.poly([[-8,-15.8],[-16,-18.6],[-16.6,-15.4],[-8,-13.4]]); p.F(R[1]); p.rect(-16.4,-17.6,1.2,1.2); }},
    tools:{espadao:tool}, toolFor:()=>'espadao', toolRest,
    front:(p,M,sk,P)=>{},
    // por cima de tudo: brilho da lâmina, rastro largo, lua crescente, lâminas de energia, aura
    fx:(p,M,sk,P,{star})=>{
      const ang=sk.bDir, w=sk.wrF;
      if(P.aura){ const h=sk.hip, A=M.aura, n=P.aura; p.F(A[0]); [[-14,-46],[16,-52],[6,-66],[-18,-30],[20,-26]].forEach(([dx,dy],k)=>{ if((k+n)%2) p.rect(h.x+dx,h.y+dy-n*3,1.6,1.6); }); }
      if(P.brilho) brilhoLamina(p,M,w,ang,P.brilho,P);
      if(P.big) bigSmear(p,M,sk,P);
      if(P.corte){ const tip=lp(w,P.aFe+P.bat-sk.ro,LEN*0.7), H=P.corte===1?44:P.corte===2?70:82, dx=P.corte===1?2:P.corte===2?12:24;
        crescente(p,M,tip.x+dx,Math.min(tip.y,GROUND-H*0.5-2),H,1); if(P.corte>=2) star(p,{x:tip.x+dx*0.4,y:Math.min(tip.y,GROUND-34)},10,M.aura[1],M.aura[0]); }
      if(P.laminas){ const c={x:sk.hip.x,y:sk.hip.y-24}, ph=P.laminas*Math.PI/2+0.5, R=M.aura;
        for(let k=0;k<2;k++){ const a=ph+k*Math.PI, rx=44, ry=13, x=c.x+Math.cos(a)*rx, y=c.y+Math.sin(a)*ry, back=Math.sin(a)<0, d=Math.sin(a)>0?1:-1;
          // rastro do giro (pontos pelo caminho)
          p.F(R[back?3:2]); for(let s2=1;s2<7;s2++){ const b2=a-s2*0.22; p.rect(c.x+Math.cos(b2)*rx-1.2,c.y+Math.sin(b2)*ry-1.2,2.4,2.4); }
          // lâmina de energia: fantasma do espadão, deitada na tangente do giro (apagada quando passa por trás)
          p.xf(Math.atan2(Math.cos(a)*ry,-Math.sin(a)*rx),x,y); const L=[[-26,-4.6],[18,-4.6],[26,-4.6],[18,4.6],[-26,4.6]];
          p.F(back?R[3]:R[2]); p.poly(L.map(([u,v])=>[u+(u<0?-1.4:1.4),v*1.4])); p.F(back?R[2]:R[1]); p.poly(L); if(!back){ p.F(R[0]); p.rect(-22,-1.2,40,2); p.F('#ffffff'); p.rect(-16,-0.6,22,0.8); }
          p.id(); } }
    },
    special:({G})=>({n:6,hits:{4:1},dur:i=>[140,120,110,60,120,180][i],pose:i=>G([
      {two:1,tw:-0.6,vsx:0.88,lean:-6,aFs:150,aFe:176,bA:190,lFh:30,lBh:-28,brow:1},
      {two:1,brilho:1,lean:-10,aFs:170,aFe:190,bA:196,lFh:30,lBh:-28,brow:2,mouth:1},
      {two:1,brilho:3,lean:-12,aFs:176,aFe:196,bA:200,lFh:32,lBh:-28,brow:2,mouth:2},
      {two:1,brilho:2,tw:0.8,lean:24,hx:8,aFs:100,aFe:80,bA:70,smear:3,sa:200,big:2,lFh:56,lFk:10,lBh:-34,lBk:-40,mouth:2,brow:1},
      {two:1,corte:2,tw:1,vsy:1.04,lean:34,hx:12,aFs:60,aFe:40,bA:30,smear:2,sa:180,impact:2,lFh:60,lFk:12,lBh:-36,lBk:-42,mouth:2,brow:1},
      {two:1,corte:3,lean:20,hx:10,aFs:50,aFe:40,bA:36,lFh:56,lFk:10,lBh:-34,lBk:-40,mouth:3,brow:1}][i])}),
    anims:(A,H)=>{ const {K_,S,th,sh}=H;
      // parada: espadão no ombro, peso no pé de trás, cachecol respirando
      A.idle.nome='Parado (espadão no ombro)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_({lean:6+1.2*s,br:s,hx:1.2*S(p/2),head:1.2*S(p-0.7)-2,lFh:28,lFk:4+2*s,lBh:-24,lBk:-26+2*s,aFs:20+2*s,aFe:146+2*s,bA:246+1.5*s,aBs:-8+2*s,aBe:30+3*s,two:0,vento:0.4+0.3*s,blink:i===5?1:0}); };
      A.walk.pose=i=>{ const p=i/8*Math.PI*2;
        return K_({plant:0,lFh:th(p,0),lFk:sh(p,0),lBh:th(p,Math.PI),lBk:sh(p,Math.PI),lean:4+1.4*S(2*p),head:S(2*p-0.6)-2,aFs:20+3*S(2*p),aFe:146+3*S(2*p),bA:246+2*S(2*p),aBs:-6+20*S(p),aBe:10+22*S(p),two:0,vento:0.6}); };
      // corrida: espadão arrastando atrás, baixo (lâmina pra trás e pra baixo)
      const r0=A.run.pose; A.run.pose=i=>Object.assign(r0(i),{aFs:-34,aFe:-20,bat:-44,two:0,vento:2});
      const v0=A.victory.pose; A.victory.pose=i=>{ const P=v0(i); if(i>=4) Object.assign(P,{aFs:22,aFe:146,bat:246-146,two:0,aBs:150,aBe:170}); return P; };
      if(typeof RAFA_KIT!=='undefined') Object.assign(A,RAFA_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ cv._chao=sc({x:sk.hip.x+40,y:GROUND}); },
    FX:{special:{hits:[4],word:'CORTE LUNAR!'}, combo:{words:['TCHAN!','SHING!','KRAAK!']}},
    NAMES:{skin:'Pele',hair:'Cabelo espetado',coat:'Sobretudo',scarf:'Cachecol',pants:'Calça',boot:'Coturno',glove:'Luva sem dedo',strap:'Alça do espadão'},
  });
  return Object.assign({},B,{LEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
