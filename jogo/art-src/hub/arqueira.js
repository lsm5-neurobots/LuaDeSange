/* ARQUEIRA — fonte de arte (editável). Build: npm run art */
/* Jaci Flecha (rig próprio sobre RECRUTA_BASE, f:1, mesmas medidas ax/G/top/w dos recrutas): ribeirinha do Amazonas e
   campeã de arco da escola. Jaci = lua em tupi. Silhueta: rabo de cavalo alto e comprido, arco longo maior que o tronco,
   aljava de taboca atravessada nas costas (penas saindo por cima do ombro), regata verde do time com a lua bordada,
   bermuda de tactel azul com listra, tênis gasto, braçadeira de couro no braço do arco. Pintura de urucum feita com
   respeito: dois traços finos na bochecha e duas faixas no braço. Colar de sementes (tento vermelho, açaí e jarina).
   4 tons por material (luz quente → sombra roxa). Contrato: frame(skin, anim, fi[, step[, modelo]]) — igual à Dandara.
   O ARCO fica na mão da frente; a mão de trás puxa a corda. O arco é desenhado de lado à mira (corda atrás da pega).
   Campos extras de pose (kit em kits/jaci.js):
     pull  = 0..1 quanto a corda está puxada (>0: a corda vai até a mão de trás; o arco verga e se alinha com a flecha)
     arrow = flechas encaixadas (1; 3 = leque da Chuva)       · qa:1 mão de trás tirando flecha da aljava (qan = quantas)
     twang:1|2 corda vibrando depois de soltar (2 = brilho do disparo) · mira:1..3 brilho juntando na ponta (carga)
     glow:1|2 espiral de urucum na ponta (Perfurante)          · perf:1|2 onda de choque e rastro do disparo perfurante
     subida:1|2 rastros das flechas subindo (Chuva)            · chuva:1 flechinhas caindo lá na frente
     lua:1..3 lua crescente acima dela (raios de luz no 2/3)   · luzMao:1 flecha de luz se formando na mão erguida
     luz:1..3 flecha de luz lunar encaixada (Sagrada)          · aura:1|2 brilho lunar subindo em volta do corpo
     flashL:1|2 clarão e feixe da Flecha Sagrada               · thud:1 ponta do arco batendo no chão
     nobow:1 não desenha o arco */
const ARQUEIRA=(function(){
  const {P2,lerp}=PIX;
  const PROPLEN=12, BL=31;
  // esqueleto do quadro em desenho: o behind roda antes da ferramenta e do front (o arco se alinha com a mão de trás)
  let SK=null;
  const MOD=P=>(P&&P.modelo)||'escola';
  const R=v=>Math.round(v||0);

  /* ---------- geometria do arco (espaço local: +x = mira, origem = pega; pontas atrás da pega) ---------- */
  function aimOf(b,ang,P,sk){ const s=sk||SK; if((P.pull||0)>0.02 && s && !P.icon){ const dx=b.x-s.wrB.x, dy=b.y-s.wrB.y; if(dx*dx+dy*dy>9) return Math.atan2(dy,dx); } return ang; }
  function geo(b,a,P,mod){ const pl=Math.max(0,Math.min(1,P.pull||0)), L=(mod==='pupunha'?BL+2:BL)*(1-0.09*pl), k=3.4+6.4*pl, c=Math.cos(a), s=Math.sin(a);
    const W=(lx,ly)=>({x:b.x+c*lx-s*ly, y:b.y+s*lx+c*ly});
    return {L,k,a,W,top:W(-k,-L),bot:W(-k,L),rest:W(-k,0),dir:{x:c,y:s},perp:{x:-s,y:c}}; }
  const strCol=(M,mod)=>mod==='faisca'?M.elec:mod==='jaci'?M.luaS:M.str;
  const feath=(M,mod)=>mod==='pupunha'?[M.fBk,M.fY]:mod==='faisca'?[M.fC,M.fW]:mod==='jaci'?[M.fW,M.luaR]:[M.fR,M.fW];
  // lua crescente (pontos), centro c, raio r, girada `ang` (0 = barriga pra +x)
  function crescent(c,r,ang){ const o=[], ca=Math.cos(ang), sa=Math.sin(ang), rot=(x,y)=>[c.x+x*ca-y*sa, c.y+x*sa+y*ca];
    for(let k=0;k<=10;k++){ const t=-1.823+3.646*k/10; o.push(rot(Math.cos(t)*r,Math.sin(t)*r)); }
    for(let k=0;k<=8;k++){ const t=1.318-2.636*k/8; o.push(rot(-0.5*r+Math.cos(t)*r,Math.sin(t)*r)); }
    return o; }

  function bowDraw(p,M,b,a,P,mod){
    const g=geo(b,a,P,mod), L=g.L, k=g.k, N=14;
    const C=mod==='pupunha'?M.woodD:mod==='faisca'?M.woodF:mod==='jaci'?M.silver:M.wood;
    const wG=mod==='pupunha'?5:4.4;
    const pt=t=>P2(-k*t*t, t*L), wd=t=>wG*(1-0.42*Math.abs(t));
    p.xf(a,b.x,b.y);
    if(!((P.pull||0)>0.02) || P.icon){ const S=strCol(M,mod); p.F(S[3]); p.cap(P2(-k,-L),P2(-k,L),1,1); p.F(S[1]); p.cap(P2(-k,-L+1),P2(-k,L-1),0.5,0.5); }
    const pass=(col,dw,ox,t0=-1,t1=1)=>{ p.F(col); const n=Math.max(2,Math.round(N*(t1-t0)/2)); for(let i=0;i<n;i++){ const u0=t0+(t1-t0)*i/n, u1=t0+(t1-t0)*(i+1)/n, a0=pt(u0), a1=pt(u1);
      p.cap(P2(a0.x+ox,a0.y),P2(a1.x+ox,a1.y),Math.max(0.5,wd(u0)+dw),Math.max(0.5,wd(u1)+dw)); } };
    pass(C[3],1.3,0); pass(C[1],0,0); pass(C[2],-wG*0.5,-wG*0.24); pass(C[0],-wG*0.72,wG*0.26,-0.85,0.85);
    if(mod==='escola'){ // entalhes geométricos (marcas em V) e fita azul e branca do time da escola no punho
      p.F(C[3]); [0.3,0.42,0.54,0.66,0.78].forEach(t=>[t,-t].forEach(u=>{ const q=pt(u); p.poly([[q.x-1,q.y-0.7],[q.x+0.9,q.y],[q.x-1,q.y+0.7],[q.x-0.4,q.y]]); }));
      p.F(C[0]); [0.36,0.6].forEach(t=>[t,-t].forEach(u=>{ const q=pt(u); p.rect(q.x+0.2,q.y-0.3,0.8,0.6); }));
      p.F(M.tape[3]); p.rect(-wG/2-1,-4.6,wG+2,9.2); p.F(M.tape[1]); p.rect(-wG/2-0.6,-4.2,wG+1.2,8.4);
      p.F(M.trim[1]); p.rect(-wG/2-0.6,-2.4,wG+1.2,1.2); p.rect(-wG/2-0.6,1.4,wG+1.2,1.2); p.F(M.tape[0]); p.rect(wG/2-0.6,-4.2,0.6,8.4);
    } else if(mod==='pupunha'){ // madeira preta da pupunheira com riscos claros, punho de fibra de tucum, penas penduradas
      p.F(C[0]); [0.28,0.4,0.52,0.64,0.76].forEach(t=>[t,-t].forEach(u=>{ const q=pt(u); p.rect(q.x-0.9,q.y-0.25,1.9,0.5); }));
      p.F(M.fibra[3]); p.rect(-wG/2-1,-5,wG+2,10); p.F(M.fibra[1]); p.rect(-wG/2-0.6,-4.6,wG+1.2,9.2);
      p.F(M.fibra[2]); for(let y=-4.2;y<4.4;y+=1.6) p.poly([[-wG/2-0.6,y],[wG/2+0.6,y+0.8],[wG/2+0.6,y+1.4],[-wG/2-0.6,y+0.6]]);
      // cordão com duas penas (vermelha e amarela) caindo da pega
      p.F(M.fibra[2]); p.cap(P2(-wG/2,4.4),P2(-5,10),0.7,0.6);
      p.F(M.fR[3]); p.poly([[-5.4,9.4],[-3.6,11],[-6.4,18.4],[-7.6,16.6]]); p.F(M.fR[1]); p.poly([[-5.2,10],[-4.2,11],[-6.4,17.2],[-7,16.4]]);
      p.F(M.fY[3]); p.poly([[-5,9.6],[-6.8,10.6],[-10.6,16.8],[-9,17.6]]); p.F(M.fY[1]); p.poly([[-5.4,10.2],[-6.4,10.8],[-9.6,16.4],[-9,16.8]]);
    } else if(mod==='faisca'){ // fio de cobre enrolado nos braços do arco e uma pilha presa com fita no punho
      p.F(M.copper[2]); for(let t=0.18;t<0.92;t+=0.09) [t,-t].forEach(u=>{ const q=pt(u), w=wd(u); p.poly([[q.x-w/2-0.3,q.y-0.9],[q.x+w/2+0.3,q.y+0.2],[q.x+w/2+0.3,q.y+0.9],[q.x-w/2-0.3,q.y-0.2]]); });
      p.F(M.copper[0]); for(let t=0.18;t<0.92;t+=0.18) [t,-t].forEach(u=>{ const q=pt(u); p.rect(q.x,q.y-0.5,0.8,0.5); });
      p.F(M.tapeK[3]); p.rect(-wG/2-1,-4.4,wG+2,8.8); p.F(M.tapeK[1]); p.rect(-wG/2-0.6,-4,wG+1.2,8);
      // pilha grande colada na barriga do arco (do lado da corda)
      p.F(M.bat[3]); p.rect(-wG/2-4.8,-3.2,4.2,8.4); p.F(M.bat[1]); p.rect(-wG/2-4.4,-2.8,3.4,7.6); p.F(M.bat[0]); p.rect(-wG/2-4.4,-2.8,1,7.6);
      p.F(M.copper[1]); p.rect(-wG/2-4.4,-2.8,3.4,1.6); p.F(M.metal[1]); p.rect(-wG/2-3.4,-4,1.4,1.2);
      p.F(M.copper[1]); p.cap(P2(-wG/2-2.6,-4),P2(-k+0.6,-9),0.6,0.5);
    } else if(mod==='jaci'){ // prata da lua com veio carmim nas costas do arco e lua no punho
      p.F(M.luaR[2]); for(let i=0;i<N;i++){ const u0=-0.86+1.72*i/N, u1=-0.86+1.72*(i+1)/N, a0=pt(u0), a1=pt(u1); p.cap(P2(a0.x+wG*0.32,a0.y),P2(a1.x+wG*0.32,a1.y),0.6,0.6); }
      p.F(M.luaR[3]); p.rect(-wG/2-1,-4.4,wG+2,8.8); p.F(M.luaR[1]); p.rect(-wG/2-0.6,-4,wG+1.2,8); p.F(M.luaR[0]); p.rect(wG/2-0.6,-4,0.6,8);
      p.F(M.moonY[2]); p.ell(wG/2+1.6,0,2.6,2.6); p.F(M.moonY[0]); p.poly(crescent(P2(wG/2+1.8,0),2.2,0));
    }
    // pontas: chifre (encaixe da corda) ou lua crescente no Arco de Jaci
    [-1,1].forEach(sg=>{ const q=pt(sg);
      if(mod==='jaci'){ p.F(M.silver[3]); p.poly(crescent(P2(q.x-0.6,q.y+sg*0.6),4.6,sg>0?Math.PI*0.62:-Math.PI*0.62)); p.F(M.moonY[1]); p.poly(crescent(P2(q.x-0.6,q.y+sg*0.6),3.6,sg>0?Math.PI*0.62:-Math.PI*0.62)); p.F(M.moonY[0]); p.rect(q.x-2,q.y+sg*2.6-0.4,1,0.8); }
      else { const H=M.horn; p.F(H[3]); p.ell(q.x,q.y+sg*0.8,1.7,2.4); p.F(H[1]); p.ell(q.x+0.2,q.y+sg*0.6,1.2,1.8); p.F(H[0]); p.rect(q.x+0.2,q.y+sg*0.2-0.6,0.6,1.2); } });
    p.id();
    return g;
  }
  // flecha de haste de taboca: rabo (penas) em o, ponta a `len` na direção ang
  function flecha(p,M,o,ang,len,mod){ const SH=M.taboca, FE=feath(M,mod), HD=mod==='jaci'?M.moonY:mod==='faisca'?M.copper:M.iron;
    p.xf(ang,o.x,o.y);
    p.F(SH[3]); p.rect(-1,-0.95,len-2,1.9); p.F(SH[1]); p.rect(-0.8,-0.75,len-2.4,1.2); p.F(SH[0]); p.rect(3,-0.75,len*0.45,0.5);
    p.F(SH[2]); for(let x=9;x<len-5;x+=7) p.rect(x,-0.95,0.7,1.9);
    p.F(FE[0][3]); p.poly([[-1.4,-0.2],[6,-0.4],[1,-3.2]]); p.F(FE[0][1]); p.poly([[-0.6,-0.6],[5.4,-0.6],[1.2,-2.6]]);
    p.F(FE[1][3]); p.poly([[-1.4,0.2],[6,0.4],[1,3.2]]); p.F(FE[1][1]); p.poly([[-0.6,0.6],[5.4,0.6],[1.2,2.6]]);
    p.F(M.strapS[2]); p.rect(len-4.6,-1.1,1.4,2.2);
    p.F(HD[3]); p.poly([[len-3.6,-2.1],[len+3.4,0],[len-3.6,2.1]]); p.F(HD[1]); p.poly([[len-3,-1.5],[len+2.4,-0.1],[len-3,0]]); p.F(HD[0]); p.rect(len-2.6,-1.3,1.6,0.5);
    p.id(); }
  // flecha de luz da lua (sem sombreamento): núcleo branco, corpo de luz e borda carmim (Lua de Sangue)
  function luzFlecha(p,M,o,ang,len,lv){ const S=M.luaS, RR=M.luaR, w=1+lv*0.7;
    p.xf(ang,o.x,o.y);
    p.F(RR[2]); p.cap(P2(0,0),P2(len,0),w+2.4,w+2.4); p.F(S[2]); p.cap(P2(0,0),P2(len,0),w+1.2,w+1.6); p.F(S[0]); p.cap(P2(1,0),P2(len,0),w*0.5,w*0.7);
    p.F(RR[1]); p.poly([[-2,0],[6,-0.6],[0,-4-lv]]); p.poly([[-2,0],[6,0.6],[0,4+lv]]); p.F(S[1]); p.poly([[-0.8,-0.4],[4.6,-0.6],[0.4,-2.8-lv]]); p.poly([[-0.8,0.4],[4.6,0.6],[0.4,2.8+lv]]);
    p.F(RR[1]); p.poly([[len-4,-3.4-lv],[len+6+lv*1.4,0],[len-4,3.4+lv],[len-1.6,0]]); p.F(S[1]); p.poly([[len-2.4,-2-lv*0.6],[len+4+lv,0],[len-2.4,2+lv*0.6],[len-0.6,0]]); p.F(S[0]); p.rect(len,-0.6,3,1.2);
    p.id(); }

  // ícone do Arsenal: arco inteiro com uma flecha encaixada, na diagonal
  function iconDraw(p,M,mod){ const b={x:40,y:42}, a=-0.76, g=bowDraw(p,M,b,a,{icon:1},mod);
    flecha(p,M,g.rest,a,30,mod);
    if(mod==='faisca'){ p.F(M.elec[1]); [g.top,g.bot].forEach((q,k)=>{ p.cap(q,{x:q.x+3,y:q.y-2+k*4},0.8,0.6); p.cap({x:q.x+3,y:q.y-2+k*4},{x:q.x+1,y:q.y-5+k*10},0.6,0.4); }); }
  }

  const tool={nome:'Arco',len:PROPLEN,draw(p,M,b,ang,P){
    const mod=MOD(P);
    if(P.icon){ iconDraw(p,M,mod); p.id(); return; }
    if(P.nobow) return;
    bowDraw(p,M,b,aimOf(b,ang,P),P,mod); }};

  // aim/rel (mesma conta do kits/jaci.js): braço do arco reto na mira `deg`, mão de trás na linha da flecha
  const SHF=-3.3, SHY=-29.8, UA=13, EA=12;
  function aim(deg,pl,lean,o){ o=o||{}; const tw=o.tw||0, sx0=SHF*(1-tw)-1.5*tw, l=(lean||0)*Math.PI/180, c=Math.cos(l), s=Math.sin(l), r=d=>d*Math.PI/180;
    const lift=o.lift!==undefined?o.lift:deg<120?11:4, fs=deg+5+lift, fe=deg-3+lift, sx=sx0*c-SHY*s, sy=sx0*s+SHY*c, ex=sx+Math.sin(r(fs))*UA, ey=sy+Math.cos(r(fs))*UA, gx=ex+Math.sin(r(fe))*EA, gy=ey+Math.cos(r(fe))*EA;
    const L=pl<0?-pl:3.6+15*pl, nx=gx-Math.sin(r(deg))*L, ny=gy-Math.cos(r(deg))*L;
    const q=Object.assign({lean:lean||0,aFs:fs,aFe:fe,bA:deg,pull:Math.max(0,pl),arrow:1,backTarget:[nx*c+ny*s,-nx*s+ny*c]},o); delete q.lift; return q; }
  const rel=(deg,lean,o)=>aim(deg,-26,lean,Object.assign({arrow:0,twang:1},o));

  const B=RECRUTA_BASE.make({
    f:1, rim:'#c8f0ff', trail:'#ffe0b0',
    skins:{media:{nome:'Pele média',hex:'#a5683e'}, escura:{nome:'Pele escura',hex:'#77482b'}, clara:{nome:'Pele clara',hex:'#d2a07a'}},
    body:{wU:9.8,wE:8.4,fist:1.2},
    comboName:'Combo de mão', strikes:{names:{atkH:'Tapa com o arco',atkV:'Arco por cima',atkS:'Cutucada de arco',atkSpin:'Giro com o arco',atkFin:'Chute de canela'}}, specialName:'Especial: flecha certeira',
    top:'top', noBelt:true,
    leg:{style:'bermuda',hem:0.98,pants:'pants',boot:'shoe',sole:'sole',lace:'lace',toe:'toecap',mud:'mud',
      extra:(p,M,hip,knee,ankle,front,{sideOff,wT})=>{ // listra branca do tactel na lateral da bermuda
        const hm=lerp(hip,knee,0.96), o=sideOff(hip,hm,wT*0.36,front?1:-1); p.F(M.trim[front?1:2]); p.cap({x:hip.x+o.x,y:hip.y+o.y},{x:hm.x+o.x,y:hm.y+o.y},1.5,1.5);
        if(front){ p.F(M.trim[0]); p.cap({x:hip.x+o.x*1.1,y:hip.y+o.y*1.1},{x:lerp(hip,hm,0.5).x+o.x*1.1,y:lerp(hip,hm,0.5).y+o.y*1.1},0.5,0.5); } }},
    arm:{style:'cap',extra:(p,M,sh,el,wr,front,P,{vol,wW})=>{
      // duas faixas finas de urucum no braço (pintura) — dos dois lados
      const U=M.urucum, o={x:el.x-sh.x,y:el.y-sh.y}, L=Math.hypot(o.x,o.y)||1, nx=-o.y/L*4.2, ny=o.x/L*4.2;
      [0.46,0.6].forEach(t=>{ const q=lerp(sh,el,t); p.F(U[front?1:2]); p.cap({x:q.x+nx,y:q.y+ny},{x:q.x-nx,y:q.y-ny},1,1); });
      // braçadeira de couro (protetor do arqueiro) no antebraço do arco
      if(front){ const g0=lerp(el,wr,0.38), g1=lerp(el,wr,0.84); vol(p,g0,g1,wW+2.8,wW+2.2,M.leather,M.leatherX,{l0:0.1,l1:0.8});
        p.F(M.leather[3]); [0.3,0.7].forEach(t=>{ const q=lerp(g0,g1,t); p.cap({x:q.x+nx*0.82,y:q.y+ny*0.82},{x:q.x-nx*0.82,y:q.y-ny*0.82},0.8,0.8); });
        p.F(M.buckle[1]); const q=lerp(g0,g1,0.5); p.rect(q.x-0.6,q.y-0.6,1.2,1.2); } }},
    mats:()=>({
      top:'#2c9a5c', trim:['#ffffff','#ece8dc','#a8a49a','#56544e'], pants:'#2a58b6',
      shoe:'#d4cebc', sole:['#f6f2e6','#bab4a2','#7a7466','#3a3630'], lace:['#fffbe8','#e0d8c0','#9a9078','#4a4434'], toecap:'#a29c8e', mud:['#b0946a','#76603c','#4a3a22','#261c10'],
      hair:'#15101a', leather:'#8a5230', strap:'#9a6a3a', strapS:['#f0d8a8','#c09a62','#7a5a32','#3e2c16'],
      urucum:['#ffb08a','#de4228','#9e1c12','#4e0a06'], buckle:['#fff4c0','#d8b860','#8a7030','#4a3a14'],
      seedR:['#ff9a8a','#d61e28','#881018','#40060a'], seedA:['#b088a8','#5c2a52','#38142e','#1a0814'], seedJ:['#fffbe8','#efe2bc','#b6a67e','#5a4e38'],
      // arco e flechas
      wood:['#f6dca4','#c9965a','#8a5a2e','#46280e'], woodD:['#8e6e60','#4a3028','#2a1a16','#140a08'], woodF:['#e4bc88','#aa7a4a','#6a4626','#341e0c'],
      silver:['#ffffff','#dcd8ec','#9c92ba','#4a4068'], horn:['#fff4dc','#d8c8a0','#9a8a64','#4a4030'],
      str:['#fffbe8','#e8e0c8','#a89c80','#5a5040'], elec:['#ffffff','#a8f4ff','#3ac8f0','#1a6a9a'],
      tape:['#c4e2ff','#3a7ad8','#1e4a9a','#0c2050'], tapeK:['#8a8a9a','#3a3a46','#24242e','#121218'],
      fibra:['#f6e8b4','#d4b464','#94782e','#4a3a14'], copper:['#ffd4a4','#da823a','#8c4a1e','#46200a'], bat:['#ffe9a0','#d8a020','#8a6010','#40300a'],
      iron:['#e8ecf4','#a4aabc','#5c6074','#2a2c3a'], taboca:['#f6f2b8','#cdc266','#8c8434','#464214'],
      fR:['#ffb4a4','#e8402a','#9a1e14','#4a0a08'], fW:['#ffffff','#ece8e0','#a8a49a','#5a5850'], fY:['#fff4a0','#f2c230','#a8801a','#5a420a'],
      fBk:['#7c7686','#3a3440','#221e28','#100e14'], fC:['#d4fbff','#46c8f0','#1e74a8','#0c3a5a'],
      luaS:['#ffffff','#fff0f6','#ffbcd4','#d0507a'], luaR:['#ffd4de','#ff5c7c','#b4203c','#5a0c22'], moonY:['#fffdf0','#f4e4b8','#c0a468','#5e482a'],
      glint:['#ffffff','#fff6c8','#ffd84a','#c88a10'],
    }),
    // regata: acabamento branco na cava e lua crescente bordada no peito (time de arco da escola)
    pattern:(p,M)=>{ const TR=M.trim; p.F(TR[2]); p.rect(-14,-3.2,30,0.8); },
    torso:(p,M,sk,P)=>{
      const S=M.skin, TR=M.trim, ST=M.strap, STX=M.strapX;
      // decote redondo da regata (pele) com viés branco
      p.F(S[1]); p.poly([[-2.8,-31],[5.4,-31],[4.8,-27.2],[1.8,-25.4],[-1.2,-26.4],[-2.6,-28.6]]);
      p.F(S[2]); p.poly([[-2.8,-31],[-0.6,-31],[-0.4,-27],[-1.2,-26.4],[-2.6,-28.6]]); p.F(S[0]); p.rect(2.4,-30.4,2,1);
      p.F(TR[1]); [[[-2.8,-28.6],[-1.2,-26.2]],[[-1.2,-26.2],[1.8,-25.2]],[[1.8,-25.2],[4.8,-27.2]],[[4.8,-27.2],[5.4,-30.6]]].forEach(([a,b])=>p.cap(P2(a[0],a[1]),P2(b[0],b[1]),0.9,0.9));
      p.F(TR[2]); p.cap(P2(9,-27.4),P2(10.6,-21.2),0.8,0.8);
      // lua crescente bordada no peito
      p.F(TR[1]); p.poly(crescent(P2(5.8,-18.6),2.8,Math.PI)); p.F(TR[0]); p.rect(4,-20,0.8,0.8);
      // alça da aljava: alça de tucum trançado do ombro da frente ao quadril de trás
      const a={x:6.6,y:-30.4}, b={x:-10.4,y:-3.6}, dx=b.x-a.x, dy=b.y-a.y, Ln=Math.hypot(dx,dy), nx=-dy/Ln, ny=dx/Ln;
      p.F(STX[2]); p.cap(a,b,3.8,3.8); p.F(ST[1]); p.cap({x:a.x+nx*0.3,y:a.y+ny*0.3},{x:b.x+nx*0.3,y:b.y+ny*0.3},2.8,2.8);
      p.F(ST[2]); for(let t=0.04;t<1;t+=0.075){ const q={x:a.x+dx*t,y:a.y+dy*t}; p.poly([[q.x+nx*1.3,q.y+ny*1.3],[q.x+dx/Ln*1.6,q.y+dy/Ln*1.6],[q.x-nx*1.3,q.y-ny*1.3]]); }
      p.F(ST[0]); p.cap({x:a.x+nx*1.1,y:a.y+ny*1.1},{x:b.x+nx*1.1,y:b.y+ny*1.1},0.5,0.5);
      // colar de sementes: tento vermelho, açaí e jarina entalhada no meio
      [[-2.2,-28.6],[-1.6,-27],[-0.6,-25.8],[0.6,-24.9],[3.6,-24.8],[4.8,-25.6],[5.6,-26.9],[6,-28.4]].forEach(([x,y],k)=>{ const C=k%2?M.seedA:M.seedR;
        p.F(C[3]); p.ell(x,y,1.05,1.05); p.F(C[1]); p.ell(x-0.1,y-0.1,0.8,0.8); p.F(C[0]); p.rect(x-0.45,y-0.55,0.45,0.45); if(!(k%2)){ p.F('#1c0a0e'); p.rect(x+0.1,y+0.05,0.5,0.5); } });
      p.F(M.seedJ[3]); p.ell(2.1,-23.6,1.7,2); p.F(M.seedJ[1]); p.ell(2,-23.8,1.3,1.6); p.F(M.seedJ[2]); p.rect(1.6,-23.6,1,0.4); p.rect(1.8,-22.8,0.6,0.4); p.F(M.seedJ[0]); p.rect(1.4,-24.8,0.6,0.6);
      // cordão da bermuda
      p.F(TR[1]); p.cap(P2(3.4,-1.4),P2(2.8,3.4),0.7,0.6); p.cap(P2(5.2,-1.4),P2(5.8,3.2),0.7,0.6); p.F(TR[2]); p.rect(2.4,3,1,0.8); p.rect(5.4,2.8,1,0.8);
    },
    // costas (vw / quina): alça no sentido contrário (a aljava vem por cima pelo behind)
    backTorso:(p,M)=>{ const ST=M.strap, STX=M.strapX; p.F(STX[2]); p.cap({x:-6.6,y:-30.4},{x:10.4,y:-3.6},3.8,3.8); p.F(ST[1]); p.cap({x:-6.2,y:-30.2},{x:10.8,y:-3.4},2.6,2.6); p.F(M.trim[1]); p.rect(-11,-2.8,22,0.8); },
    behind:(p,M,sk,P,{torsoXf})=>{
      SK=sk; const mod=MOD(P), T=M.taboca, FE=feath(M,mod), b=(P.br||0)*0.5;
      torsoXf(p,sk);
      const top={x:-21,y:-41+b}, bot={x:-6,y:-6+b}, dx=bot.x-top.x, dy=bot.y-top.y, Ln=Math.hypot(dx,dy), ux=dx/Ln, uy=dy/Ln, nx=-uy, ny=ux;
      // flechas saindo da boca (penas por cima do ombro); menos flechas enquanto ela tira uma
      const qa=R(P.qa), full=[[-28,-47.6],[-25.6,-50.4],[-22.6,-50.8],[-19.8,-49.2]], hs=qa===1?full.slice(0,4-Math.min(3,P.qan||1)):full;
      hs.forEach(([x,y],k)=>{ const q={x,y:y+b}, m={x:top.x+(k-1.5)*1.6,y:top.y+1}; p.F(T[3]); p.cap(m,q,1.6,1.6); p.F(T[1]); p.cap(m,q,0.9,0.9);
        const a=Math.atan2(q.y-m.y,q.x-m.x), c=Math.cos(a), s=Math.sin(a), F=FE[k%2];
        p.F(F[3]); p.poly([[q.x,q.y],[q.x-c*6-s*2.8,q.y-s*6+c*2.8],[q.x-c*5,q.y-s*5]]); p.poly([[q.x,q.y],[q.x-c*6+s*2.8,q.y-s*6-c*2.8],[q.x-c*5,q.y-s*5]]);
        p.F(F[1]); p.poly([[q.x-c*0.6,q.y-s*0.6],[q.x-c*5-s*2,q.y-s*5+c*2],[q.x-c*4.6,q.y-s*4.6]]); });
      // tubo de taboca: nós, boca aberta e fundo de couro
      p.F(T[3]); p.cap(top,bot,9.6,8.6); p.F(T[1]); p.cap(top,bot,8.2,7.2);
      p.F(T[2]); p.cap({x:top.x-nx*2,y:top.y-ny*2},{x:bot.x-nx*2,y:bot.y-ny*2},3,2.6); p.F(T[3]); p.cap({x:top.x-nx*2.9,y:top.y-ny*2.9},{x:bot.x-nx*2.6,y:bot.y-ny*2.6},1,1);
      p.F(T[0]); p.cap({x:top.x+nx*1.8+ux*3,y:top.y+ny*1.8+uy*3},{x:bot.x+nx*1.6-ux*6,y:bot.y+ny*1.6-uy*6},1.2,1);
      [0.22,0.47,0.72].forEach(t=>{ const q={x:top.x+dx*t,y:top.y+dy*t}; p.F(T[3]); p.cap({x:q.x+nx*3.6,y:q.y+ny*3.6},{x:q.x-nx*3.8,y:q.y-ny*3.8},1.3,1.3); p.F(T[0]); p.cap({x:q.x+nx*3+ux*0.9,y:q.y+ny*3+uy*0.9},{x:q.x+ux*0.9,y:q.y+uy*0.9},0.6,0.6); });
      p.F(T[3]); p.ell(top.x,top.y,4.6,2); p.F('#24180c'); p.ell(top.x,top.y,3.6,1.3);
      const lb={x:bot.x-ux*4,y:bot.y-uy*4}; p.F(M.leather[3]); p.cap(lb,bot,8.6,8); p.F(M.leather[1]); p.cap(lb,{x:bot.x-ux*0.6,y:bot.y-uy*0.6},7.4,6.6); p.F(M.leather[0]); p.rect(lb.x+nx*1.4-0.6,lb.y+ny*1.4,1.2,2.4);
      // presilhas da alça
      [0.12,0.86].forEach(t=>{ const q={x:top.x+dx*t,y:top.y+dy*t}; p.F(M.strapX[2]); p.cap({x:q.x+nx*4.4,y:q.y+ny*4.4},{x:q.x-nx*4.4,y:q.y-ny*4.4},2.2,2.2); p.F(M.strap[1]); p.cap({x:q.x+nx*4,y:q.y+ny*4},{x:q.x-nx*4,y:q.y-ny*4},1.4,1.4); });
      p.id();
      // mão de trás tirando flecha(s) da aljava (atrás do corpo): a ponta ainda dentro do tubo
      if(qa===1){ const n=Math.max(1,P.qan||1); for(let i=0;i<n;i++) flecha(p,M,{x:sk.wrB.x-1+i*1.4,y:sk.wrB.y-3+i},Math.PI*0.5+0.42-i*0.16,22,mod); }
    },
    head:{brow:1.4, backStyle:'longo',
      back:(p,M,P)=>{ const H=M.hair, t=(P.flash?-3:0)+Math.max(-4,Math.min(4,(P.lean||0)*-0.1)), up=(P.plant===0?4:0)+(P.aura?4+P.aura:0);
        // rabo de cavalo alto e comprido (balança com a inclinação, sobe no pulo e com a aura da lua)
        const o={x:-6.6,y:-22.4}, m={x:-12.8+t,y:-14.6-up}, e={x:-15.8+t*1.6,y:-3.4-up*1.6}, e2={x:-14.6+t*2.4,y:7.4-up*2.4};
        p.F(H[3]); p.cap(o,m,7.6,7); p.cap(m,e,7,5.6); p.cap(e,e2,5.6,2.4);
        p.F(H[1]); p.cap({x:o.x+0.4,y:o.y-0.3},{x:m.x+0.4,y:m.y-0.3},6.4,6); p.cap({x:m.x+0.4,y:m.y-0.3},{x:e.x+0.4,y:e.y-0.3},5.8,4.6); p.cap({x:e.x+0.3,y:e.y},{x:e2.x+0.3,y:e2.y},4.4,1.6);
        p.F(H[2]); p.cap({x:m.x-1.8,y:m.y+0.8},{x:e.x-1.6,y:e.y+0.6},2.4,1.8); p.cap({x:e.x-1.2,y:e.y},{x:e2.x-0.6,y:e2.y-1},1.6,0.8);
        p.F(H[0]); p.cap({x:o.x-0.4,y:o.y+1},{x:m.x+1,y:m.y+0.2},1,0.8); p.cap({x:m.x+1.4,y:m.y+1},{x:e.x+1.2,y:e.y-1},0.6,0.5);
        p.F(M.urucum[3]); p.ell(-6.6,-22,2.8,3); p.F(M.urucum[1]); p.ell(-6.4,-22.4,2,2.2); p.F(M.urucum[0]); p.rect(-6.6,-23.8,0.8,0.8); },
      hair:(p,M,P,{dome})=>{ const H=M.hair;
        p.F(H[1]); p.poly(dome(2.4,-15.2,11.4,11.8,25,206,18).concat([[-8.4,-6.8],[-6.2,-8.4],[-5,-15.4],[0,-19.6],[5,-21],[9.6,-21.2]]));
        p.F(H[2]); p.poly(dome(2.4,-15.2,11.4,11.8,128,206,8).concat([[-8.4,-6.8],[-6.2,-8.4],[-5.6,-14.4],[-3.4,-22.6]]));
        p.F(H[3]); p.poly([[-8.8,-11.4],[-8.4,-6.8],[-6.2,-8.4],[-6.8,-12.2]]);
        p.F(H[0]); p.poly([[-1.6,-25.8],[5,-26.6],[9,-24.6],[4,-24.4],[-1,-24]]); p.F(H[1]); p.rect(2,-25.6,0.8,1.6);
        // franja de lado (fios pontudos) e mecha atrás da orelha
        p.F(H[1]); p.poly([[4.4,-21.2],[9.2,-21.6],[7.6,-17.2]]); p.poly([[8.2,-21.4],[12.6,-20],[11,-16.8]]); p.poly([[11.2,-20.6],[13.4,-18.4],[12.6,-16.4]]);
        p.F(H[2]); p.poly([[7.4,-19.4],[8.4,-19],[7.6,-17.2]]); p.poly([[10.8,-18.4],[11.6,-18],[11,-16.8]]);
        p.F(H[1]); p.poly([[-5.4,-16],[-3.6,-15.6],[-4.6,-6.4],[-6.4,-7.4]]); p.F(H[2]); p.poly([[-6,-12],[-5.2,-12],[-5.6,-7],[-6.4,-7.4]]); },
      stache:(p,M)=>{ // pintura de urucum: dois traços finos na bochecha
        const U=M.urucum; p.F(U[2]); p.rect(2.8,-10.4,4.4,0.9); p.rect(3.4,-8.8,3.6,0.8); p.F(U[1]); p.rect(2.8,-10.4,4.4,0.5); p.rect(3.4,-8.8,3.6,0.45); }},
    tools:{arco:tool}, toolFor:()=>'arco',
    // por cima do braço da frente (sombreado): corda puxada até a mão de trás, flecha(s) encaixada(s), dedos na corda
    front:(p,M,sk,P)=>{ p.id(); if(P.nobow) return;
      const mod=MOD(P), b=sk.wrF, a=aimOf(b,sk.bDir,P,sk), g=geo(b,a,P,mod), S=strCol(M,mod), pulling=(P.pull||0)>0.02, nock=pulling?sk.wrB:g.rest;
      if(pulling){ p.F(S[3]); p.cap(g.top,nock,1.1,1.1); p.cap(nock,g.bot,1.1,1.1); p.F(S[1]); p.cap(g.top,nock,0.55,0.55); p.cap(nock,g.bot,0.55,0.55); }
      const n=R(P.arrow);
      if(n>0){ const dx=b.x-nock.x, dy=b.y-nock.y, D=Math.hypot(dx,dy)||1, base=Math.atan2(dy,dx), len=Math.max(24,D+9);
        for(let i=0;i<n;i++) flecha(p,M,nock,base+(i-(n-1)/2)*0.14,len-Math.abs(i-(n-1)/2)*2,mod); }
      if(pulling){ const K=M.skin, KX=M.skinX; p.F(K[3]); p.ell(nock.x+0.4,nock.y+0.2,2.7,2.5); p.F(K[1]); p.ell(nock.x+0.2,nock.y,2.2,2); p.F(KX[2]); p.rect(nock.x-1.4,nock.y+0.8,3,0.8); p.F(K[0]); p.rect(nock.x-0.8,nock.y-1.6,1.4,0.7); }
      if(R(P.qa)===2) flecha(p,M,{x:sk.wrB.x-7,y:sk.wrB.y+1},-0.16,26,mod);
    },
    // por cima de tudo (sem sombreamento): vibração da corda, mira, urucum, choque, lua, luz, clarão
    fx:(p,M,sk,P,{star})=>{
      const mod=MOD(P), b=sk.wrF, a=aimOf(b,sk.bDir,P,sk), g=geo(b,a,P,mod), S=strCol(M,mod), U=M.urucum, GL=M.glint, LS=M.luaS, LR=M.luaR, d=g.dir, pp=g.perp;
      const pulling=(P.pull||0)>0.02, nock=pulling?sk.wrB:g.rest, D=Math.hypot(b.x-nock.x,b.y-nock.y)||1, ad={x:(b.x-nock.x)/D,y:(b.y-nock.y)/D};
      const hd={x:nock.x+ad.x*(Math.max(24,D+9)+2),y:nock.y+ad.y*(Math.max(24,D+9)+2)};
      const at=(q,k,o=0)=>({x:q.x+d.x*k+pp.x*o,y:q.y+d.y*k+pp.y*o});
      // modelo: faíscas nas pontas (faísca) ou brilho lunar (Jaci)
      if(mod==='faisca' && !P.nobow){ const v=(R(P.lean)+R(P.hx))&3; p.F(M.elec[1]); [g.top,g.bot].forEach((q,k)=>{ if((v+k)%3===2) return; const s=k?1:-1, m1={x:q.x+pp.x*s*2.6-d.x*1.4+v*0.4,y:q.y+pp.y*s*2.6-d.y*1.4}, m2={x:q.x+pp.x*s*4.4+d.x*1.2,y:q.y+pp.y*s*4.4+d.y*1.2};
        p.cap(q,m1,0.8,0.6); p.cap(m1,m2,0.6,0.4); p.F(M.elec[0]); p.rect(q.x-0.5,q.y-0.5,1,1); p.F(M.elec[1]); }); }
      if(mod==='jaci' && !P.nobow){ p.F(LS[0]); [g.top,g.bot].forEach(q=>{ p.rect(q.x-0.5,q.y-1.6,1,3.2); p.rect(q.x-1.6,q.y-0.5,3.2,1); }); }
      // corda vibrando depois de soltar + vento do disparo
      if(P.twang && !P.nobow){ const g0=geo(b,a,{},mod), mid=lerp(g0.top,g0.bot,0.5); p.F(S[0]);
        [-1.4,1.4].forEach(o=>{ const m={x:mid.x+d.x*o,y:mid.y+d.y*o}; p.cap(g0.top,m,0.5,0.5); p.cap(m,g0.bot,0.5,0.5); });
        p.F(GL[1]); [-3.4,0,3.4].forEach(o=>p.cap(at(b,6,o),at(b,18+Math.abs(o)*-1+(P.twang>=2?8:0),o*1.3),0.9,0.3));
        if(P.twang>=2){ star(p,at(b,13),6,GL[2],GL[0]); } }
      // mira: brilho juntando na ponta da flecha (carga)
      if(P.mira && R(P.arrow)){ const m=P.mira; star(p,hd,2.4+m*1.4,m>=3?GL[2]:GL[1],GL[0]);
        p.F(GL[1]); for(let k=0;k<4;k++){ const an=k*Math.PI/2+0.6+m*0.3, r0=6+m*2, r1=3+m; p.cap({x:hd.x+Math.cos(an)*r0,y:hd.y+Math.sin(an)*r0},{x:hd.x+Math.cos(an)*r1,y:hd.y+Math.sin(an)*r1},0.9,0.4); } }
      // espiral de urucum na ponta (Perfurante)
      if(P.glow){ const gw=P.glow; star(p,hd,4+gw*2.4,U[1],GL[0]);
        for(let k=0;k<8;k++){ const t=k/8, an=t*Math.PI*4+gw, back=t*(10+gw*4), o=Math.sin(an)*(3+gw*1.2), q={x:hd.x-ad.x*back-ad.y*o,y:hd.y-ad.y*back+ad.x*o};
          p.F(k%2?U[1]:U[0]); p.rect(q.x-0.8,q.y-0.8,1.6+(k%3===0?0.6:0),1.6); }
        if(gw>=2){ p.F(U[2]); p.cap({x:hd.x-ad.x*4,y:hd.y-ad.y*4},{x:hd.x-ad.x*20,y:hd.y-ad.y*20},2.4,0.6); } }
      // disparo perfurante: anéis de choque e rastro longo de urucum
      if(P.perf){ const f2=P.perf, ring=(k,ry)=>{ for(let i=0;i<20;i++){ const t=i/20*Math.PI*2, q=at(b,k+Math.cos(t)*2.4,Math.sin(t)*ry); p.rect(q.x-0.7,q.y-0.7,1.4,1.4); } };
        p.F(U[1]); ring(14+f2*6,6+f2*3); p.F(U[0]); ring(26+f2*10,4+f2*2);
        p.F(U[2]); p.cap(at(b,10+f2*8),at(b,96),f2>=2?2:4,0.6); p.F(GL[0]); p.cap(at(b,12+f2*8),at(b,80),f2>=2?0.8:1.6,0.3); }
      // flechas subindo (Chuva)
      if(P.subida){ for(let k=0;k<3;k++){ const s0=at(b,12+k*5,(k-1)*4), s1=at(b,44+P.subida*26-k*6,(k-1)*7);
        p.F(GL[2]); p.cap(s0,s1,1.4,0.4); p.F(GL[0]); p.cap(lerp(s0,s1,0.6),s1,0.7,0.3); p.F(M.iron[1]); p.poly([[s1.x+d.x*3,s1.y+d.y*3],[s1.x+pp.x*1.6,s1.y+pp.y*1.6],[s1.x-pp.x*1.6,s1.y-pp.y*1.6]]); } }
      if(P.chuva){ for(let k=0;k<5;k++){ const x=b.x+22+k*13, y=12+((k*37)%40); p.F(M.taboca[2]); p.cap({x,y:y-9},{x,y},0.9,0.9); p.F(M.iron[1]); p.poly([[x-1.4,y],[x+1.4,y],[x,y+3]]); p.F(M.fR[1]); p.rect(x-1.2,y-10,2.4,2); } }
      // ponta do arco batendo no chão
      if(P.thud){ star(p,{x:g.bot.x,y:g.bot.y+1},9,GL[2],GL[0]); p.F(M.mud[1]); [[-8,-3],[6,-4],[-4,-7],[9,-1]].forEach(([x,y])=>p.rect(g.bot.x+x,g.bot.y+y,1.6,1.4)); }
      // lua crescente acima dela, com raios descendo até a mão/flecha
      if(P.lua){ const lv=P.lua, mc={x:sk.neck.x+20,y:Math.max(13,sk.neck.y-48)}, r=6+lv*2, MY=M.moonY;
        // raios de luz em leque descendo até a mão/flecha (atrás da lua)
        if(lv>=2){ const tg=P.luzMao?{x:sk.wrB.x,y:sk.wrB.y-4}:P.luz?lerp(nock,hd,0.5):b;
          [[-4,1.6,LS[2]],[4,1.6,LS[2]],[0,2.2,LS[1]],[0,0.8,LS[0]]].forEach(([o,w,cc])=>{ p.F(cc); p.cap({x:mc.x+o*0.6,y:mc.y+r*0.4},{x:tg.x+o,y:tg.y},w,w*0.5); });
          for(let k=0;k<4;k++){ const q=lerp(mc,tg,0.2+k*0.2); p.F(LS[0]); p.rect(q.x+((k%2)?3:-3)-0.5,q.y-1.4,1,2.8); p.rect(q.x+((k%2)?3:-3)-1.4,q.y-0.5,2.8,1); } }
        // halo de pontinhos carmim (Lua de Sangue) e a lua crescente clara por cima
        p.F(LR[1]); for(let k=0;k<14;k++){ const an=k/14*Math.PI*2+lv*0.2; p.rect(mc.x+Math.cos(an)*(r+4)-0.6,mc.y+Math.sin(an)*(r+4)-0.6,1.2,1.2); }
        p.F(MY[3]); p.poly(crescent(mc,r+1,-0.45)); p.F(MY[1]); p.poly(crescent(mc,r,-0.45)); p.F(MY[0]); p.poly(crescent({x:mc.x+r*0.12,y:mc.y-r*0.1},r*0.72,-0.45)); p.F('#ffffff'); p.poly(crescent({x:mc.x+r*0.3,y:mc.y-r*0.2},r*0.4,-0.45));
        p.F(LS[0]); [[-r-7,-4],[r+6,5],[-r-3,r+4],[r+3,-r-3]].forEach(([x,y])=>{ p.rect(mc.x+x-0.5,mc.y+y-1.8,1,3.6); p.rect(mc.x+x-1.8,mc.y+y-0.5,3.6,1); }); }
      if(P.luzMao){ luzFlecha(p,M,{x:sk.wrB.x+1,y:sk.wrB.y+12},-Math.PI/2,30,2); star(p,{x:sk.wrB.x+1,y:sk.wrB.y-20},6,LR[1],LS[0]); }
      if(P.luz){ const lv=P.luz; luzFlecha(p,M,nock,Math.atan2(ad.y,ad.x),Math.max(24,D+9)+4+lv*3,lv);
        if(lv>=3){ p.F(LS[0]); for(let k=0;k<6;k++){ const t=(k+0.5)/6, q={x:nock.x+ad.x*t*(D+14)-ad.y*((k%2)?4:-4),y:nock.y+ad.y*t*(D+14)+ad.x*((k%2)?4:-4)}; p.rect(q.x-0.5,q.y-1.4,1,2.8); p.rect(q.x-1.4,q.y-0.5,2.8,1); } } }
      // aura lunar subindo em volta do corpo
      if(P.aura){ const h=sk.hip; for(let k=0;k<10+P.aura*4;k++){ const x=h.x-18+((k*29+P.aura*11)%40), y=h.y+20-((k*23+P.aura*17)%78); p.F(k%3?LS[1]:LR[1]); p.rect(x,y,1.2,k%4?1.2:2.4); } }
      // clarão e feixe da Flecha Sagrada
      if(P.flashL){ const f2=P.flashL, s0=at(b,f2>=2?18:8);
        p.F(LR[2]); p.cap(s0,at(b,200),f2>=2?6:12,f2>=2?4:8); p.F(LS[1]); p.cap(s0,at(b,200),f2>=2?3:7,f2>=2?2:5); p.F(LS[0]); p.cap(s0,at(b,200),f2>=2?1:3,f2>=2?0.8:2);
        star(p,at(b,10),f2>=2?9:16,LR[1],LS[0]); }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[90,110,140,70,140,160][i],pose:i=>G([
      {qa:1,backTarget:[-12,-41],lean:4,aFs:50,aFe:76,bA:90,lFh:40,lBh:-34,lBk:-44,brow:1},
      aim(92,0.4,-2,{lFh:40,lFk:4,lBh:-34,lBk:-44,brow:1}),
      aim(92,1,-6,{lFh:42,lFk:6,lBh:-36,lBk:-46,brow:2,mouth:1,mira:2}),
      rel(92,-14,{twang:2,hx:-5,vsy:1.05,lFh:40,lBh:-36,lBk:-48,mouth:2,brow:2}),
      rel(94,-8,{hx:-6,lFh:36,lBh:-34,lBk:-46,mouth:3}),
      aim(84,0.2,8,{lift:2,hx:1,lFh:30,lFk:4,lBh:-28,lBk:-40})][i])}),
    anims:(A,H)=>{ const {K_,S,G}=H;
      // parada: arco longo de pé na mão, ponta de baixo quase no chão; o rabo de cavalo respira junto
      A.idle.nome='Parada (arco na mão)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_({lean:3+1.2*s,br:s,hx:1*S(p/2),head:1.2*S(p-0.7),lFh:24,lFk:4+2*s,lBh:-20,lBk:-22+2*s,aFs:24+2*s,aFe:44+2*s,bA:96+2*s,aBs:-18+2*s,aBe:26+3*s,blink:i===5?1:0}); };
      // guarda: flecha encaixada, corda meio puxada, mira baixa
      A.guard.pose=i=>{ const p=i/8*Math.PI*2, s=S(p); return G(aim(82,0.2+0.05*s,8+1.2*s,{lift:2,hx:1,lFh:30,lFk:4+1.6*s,lBh:-28,lBk:-40+1.6*s,head:-2+s,brow:1,blink:i===6?1:0})); };
      // locomoção e pulo: o arco fica de pé na mão (não gira como taco)
      ['walk','run','jump','jumpUp','jumpFall','land'].forEach(n=>{ const an=A[n]; if(!an) return; const p0=an.pose;
        an.pose=(i,w)=>{ const o=Object.assign({},p0(i,w)), fe=o.aFe!==undefined?o.aFe:14; o.bat=90+(fe-90)*0.2-fe; return o; }; });
      if(typeof JACI_KIT!=='undefined') Object.assign(A,JACI_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ cv._quiver=sc(sk.T(-11,-40)); },
    FX:{special:{hits:[3],word:'FIUU!'}, combo:{words:['PÁ!','TUM!','TCHAC!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',top:'Regata do time',pants:'Bermuda de tactel',shoe:'Tênis',leather:'Braçadeira de couro',strap:'Alça de tucum',urucum:'Pintura de urucum'},
  });
  // contrato igual ao da Dandara: frame(skin, anim, fi[, step[, modelo]]) — frameM/armaIcon vêm do RECRUTA_BASE
  return Object.assign({},B,{PROPLEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
