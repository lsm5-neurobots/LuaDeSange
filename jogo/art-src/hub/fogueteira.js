/* FOGUETEIRA — fonte de arte (editável). Build: npm run art */
/* Dandara Fogueteira (rig próprio sobre RECRUTA_BASE, mesmas medidas ax/G/top/w dos recrutas): pós-apocalipse junino.
   Silhueta: chapéu de palha de aba larga com fitas coloridas soltas atrás, saia de quadrilha xadrez encurtada por cima
   da calça remendada, colete de couro com bolsos de fogos, bandoleira de rojões atravessada, rolo de pavio na cintura,
   bolsa de fogos a tiracolo (rojões saindo), botina, luva de couro sem dedo, trança e brinco de argola; fuligem na bochecha.
   4 tons por material (luz quente → sombra roxa). Contrato: frame(skin, anim, fi[, step]) — igual à catadora.
   Campos extras de pose (kit em kits/dandara.js):
     prop  = o que a mão da frente segura: 'rojao' | 'bomba' | 'buscape' | 'estrela' (estrelinha) | 'rodinha'  · pmini:1 bomba pequena
     propB = mão de trás: 'isqueiro' | 'bomba' | 'estrela'          · lit:1..4 pavio/estrelinha acesa (faíscas)
     bz    = bomba jogada pra cima acima da mão (idle)               · chao = objeto no chão à frente: 'bomba' | 'caixa' | 'roda' | 'estalo'
     gx    = distância do objeto no chão (padrão 24)                 · roda:1..2 rodinha subindo (rh = altura)
     boom:1..2 saída do rojão (clarão na ponta + fumaça atrás)       · estalo:1..2 estouro da bombinha no chão
     fum:1..4 fumaça colorida (1 pé · 2 nuvem saindo · 3 cobre o corpo · 4 restos)
     rojoes:1..3 rastros da bateria subindo · corda:1|2 pavio entre as mãos (2 = esticado) · spark:1 faísca na mão da frente
     balao:1..6 balão de São João (1 dobrado · 2 abrindo · 3 cheio aceso · 4 subindo · 5 alto · 6 sumindo no topo)
     chuva:1|2 fagulhas caindo · saia:1|2 saia rodada (quadrilha) · lua:1 brilho vermelho-lua */
const FOGUETEIRA=(function(){
  const {P2,lerp,lp}=PIX;
  const PROPLEN=16;
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  // arco (pontos) pra gomos/discos
  const arc=(cx,cy,rx,ry,a0,a1,n)=>{ const o=[]; for(let k=0;k<=n;k++){ const t=(a0+(a1-a0)*k/n)*Math.PI/180; o.push([cx+Math.cos(t)*rx, cy+Math.sin(t)*ry]); } return o; };

  /* ---------- props na mão (espaço local: +x = direção da mão, origem = punho) ---------- */
  function propDraw(p,M,kind,P,back){
    if(kind==='rojao'){
      p.F(M.wood[3]); p.rect(-13,-0.9,15,1.8); p.F(M.wood[1]); p.rect(-13,-0.9,15,1); p.F(M.wood[0]); p.rect(-12,-0.9,8,0.5);
      p.F(M.red[3]); p.cap(P2(1,0),P2(12.6,0),3.6,3.6); p.F(M.red[1]); p.cap(P2(1.4,-0.3),P2(12.4,-0.3),2.8,2.8); p.F(M.red[2]); p.rect(1.4,0.5,11,1.3); p.F(M.red[0]); p.rect(2.4,-1.9,8.6,0.6);
      p.F(M.fY[1]); p.rect(6,-2.4,1.6,4.8); p.F(M.fY[2]); p.rect(6,0.6,1.6,1.8); p.F(M.fG[1]); p.rect(9.4,-2.4,0.9,4.8);
      p.F(M.red[3]); p.poly([[12.2,-2.6],[17.8,0],[12.2,2.6]]); p.F(M.fY[1]); p.poly([[12.6,-2],[16.8,-0.1],[12.6,0]]); p.F(M.fY[2]); p.poly([[12.6,0],[16.8,-0.1],[12.6,2]]); p.F(M.fY[0]); p.rect(13,-1.6,1.6,0.6);
      p.F(M.fuse[2]); p.cap(P2(1,-0.4),P2(-1,-2.8),0.9,0.8); p.F(M.fuse[1]); p.cap(P2(-1,-2.8),P2(-2.8,-3.4),0.8,0.7);
      return;
    }
    if(kind==='bomba'){ const r=P.pmini?3:4.6, c=5;
      p.F(M.iron[3]); p.ell(c,0,r+0.7,r+0.7); p.F(M.iron[1]); p.ell(c,-0.2,r,r); p.F(M.iron[2]); p.ell(c-r*0.12,r*0.42,r*0.86,r*0.5); p.F(M.iron[3]); p.ell(c-r*0.3,r*0.66,r*0.5,r*0.26); p.F(M.red[1]); p.rect(c-r*0.9,-r*0.25,r*1.8,r*0.5); p.F(M.fY[1]); p.rect(c-r*0.3,-r*0.25,r*0.6,r*0.5);
      p.F(M.iron[0]); p.ell(c+r*0.3,-r*0.45,r*0.42,r*0.3); p.F('#ffffff'); p.rect(c+r*0.3,-r*0.62,0.8,0.6);
      p.F(M.fuse[2]); p.rect(c-0.4,-r,0.8,r*2); p.rect(c-r,-0.6,r*2,0.8); p.F(M.fuse[1]); p.rect(c-0.4,-r,0.8,r*0.8);
      p.F(M.fuse[2]); p.cap(P2(c,-r),P2(c+1.4,-r-2.6),0.9,0.8); p.F(M.fuse[1]); p.cap(P2(c+1.4,-r-2.6),P2(c+2.6,-r-3.2),0.8,0.7);
      return;
    }
    if(kind==='buscape'){
      p.F(M.fG[3]); p.cap(P2(1,0),P2(10,0),3,2.8); p.F(M.fG[1]); p.cap(P2(1.2,-0.2),P2(9.8,-0.2),2.3,2.1); p.F(M.fG[2]); p.rect(1.2,0.4,8.6,0.9);
      p.F(M.fY[1]); [2.4,5,7.6].forEach(x=>p.poly([[x,-1.4],[x+1.2,-1.4],[x+0.2,1.4],[x-1,1.4]]));
      p.F(M.fuse[2]); p.cap(P2(1,0),P2(-1.6,-1),0.8,0.7);
      return;
    }
    if(kind==='estrela'){
      p.F(M.metal[2]); p.rect(-1,-0.5,18,1); p.F(M.metal[0]); p.rect(0,-0.5,7,0.4);
      p.F(M.iron[2]); p.cap(P2(8,0),P2(17,0),1.9,1.7); p.F(M.iron[1]); p.cap(P2(8,-0.2),P2(17,-0.2),1.2,1); p.F(M.iron[0]); p.rect(9,-0.8,5,0.4);
      return;
    }
    if(kind==='rodinha'){ const c=6, r=5.2, C=[M.red,M.fY,M.fG,M.fB];
      p.F(M.iron[3]); p.ell(c,0,r+0.8,r+0.8);
      for(let k=0;k<4;k++){ const a0=k*90+((P.spin||0)*30), pts=[[c,0]].concat(arc(c,0,r,r,a0,a0+90,5)); p.F(C[k][1]); p.poly(pts); p.F(C[k][2]); p.poly([[c,0]].concat(arc(c,0,r,r,a0+50,a0+90,3))); }
      p.F(M.fuse[1]); for(let k=0;k<4;k++){ const a=(k*90+20)*Math.PI/180; p.rect(c+Math.cos(a)*r-0.8,Math.sin(a)*r-0.8,1.6,1.6); }
      p.F(M.metal[1]); p.ell(c,0,1.3,1.3); p.F(M.metal[0]); p.rect(c-0.6,-0.8,0.8,0.6);
      return;
    }
  }
  // isqueiro em pé (espaço do mundo; a chama sempre pra cima)
  function isqueiro(p,M,w,lit){
    p.F(M.red[3]); p.rect(w.x-1.6,w.y-3.6,3.2,5.4); p.F(M.red[1]); p.rect(w.x-1.2,w.y-3.2,2.4,4.8); p.F(M.red[0]); p.rect(w.x-1.2,w.y-3.2,0.8,4);
    p.F(M.metal[2]); p.rect(w.x-1.6,w.y-5,3.2,1.6); p.F(M.metal[0]); p.rect(w.x-1.4,w.y-5,1.2,0.6);
    if(lit!==0){ p.F(M.flame[3]); p.poly([[w.x-1.6,w.y-5.4],[w.x+1.6,w.y-5.4],[w.x+0.8,w.y-9],[w.x,w.y-11.6],[w.x-1,w.y-8.6]]);
      p.F(M.flame[1]); p.poly([[w.x-0.8,w.y-5.6],[w.x+0.9,w.y-5.6],[w.x+0.3,w.y-8.6],[w.x-0.4,w.y-7.6]]); p.F(M.flame[0]); p.rect(w.x-0.3,w.y-6.6,0.7,1); }
  }
  // bomba grande no chão com pavio comprido serpenteando até a mão
  function bombaChao(p,M,x,y,lit){
    p.F(M.shadow[1]); p.ell(x,y+0.6,8,2);
    const r=5.6, c=y-r;
    p.F(M.iron[3]); p.ell(x,c,r+0.8,r+0.8); p.F(M.iron[1]); p.ell(x,c-0.2,r,r); p.F(M.iron[2]); p.ell(x-0.8,c+2.2,r*0.86,r*0.5); p.F(M.iron[3]); p.ell(x-1.6,c+3.6,r*0.5,r*0.26);
    p.F(M.iron[0]); p.ell(x+1.8,c-2.6,2.2,1.6); p.F('#ffffff'); p.rect(x+1.8,c-3.6,1,0.7);
    p.F(M.fuse[2]); p.rect(x-0.4,c-r,0.8,r*2); p.F(M.red[1]); p.rect(x-r+0.6,c-1.2,r*2-1.2,2.6); p.F(M.fY[1]); p.rect(x-1.4,c-1.2,2.8,2.6);
    p.F(M.fuse[2]); p.cap(P2(x,c-r),P2(x-2,c-r-3),1,0.9); p.cap(P2(x-2,c-r-3),P2(x-5,c-r-2),0.9,0.8); p.cap(P2(x-5,c-r-2),P2(x-9,y-1),0.8,0.8); p.cap(P2(x-9,y-1),P2(x-16,y-0.4),0.8,0.8);
    p.F(M.fuse[0]); p.rect(x-14,y-1,4,0.5);
  }
  function caixa(p,M,x,y,st){ // bateria de fogos: caixote de madeira com tubos
    p.F(M.shadow[1]); p.ell(x,y+0.6,13,2.4);
    p.F(M.wood[3]); p.rect(x-11,y-11,22,11); p.F(M.wood[1]); p.rect(x-10.4,y-10.4,20.8,9.6); p.F(M.wood[2]); p.rect(x-10.4,y-5.6,20.8,4.8); p.F(M.wood[0]); p.rect(x-10.4,y-10.4,20.8,1);
    p.F(M.wood[3]); p.rect(x-3.6,y-10.4,0.8,9.6); p.rect(x+3.6,y-10.4,0.8,9.6); p.F(M.metal[2]); [[-9,-9],[8,-9],[-9,-3],[8,-3]].forEach(([a,b])=>p.rect(x+a,y+b,1,1));
    p.F(M.red[1]); p.rect(x-8.4,y-8.2,4.4,3); p.F(M.fY[1]); p.rect(x-7.4,y-7.4,2.4,1.4);
    const C=[M.red,M.fY,M.fG,M.fB,M.red,M.fY];
    for(let k=0;k<6;k++){ const tx=x-9+k*3.6, fired=st>=2&&k%2===(st%2); p.F(C[k][3]); p.rect(tx-1.4,y-15,2.8,4.6); p.F(C[k][1]); p.rect(tx-1,y-14.6,2,4.2); p.F(C[k][0]); p.rect(tx-1,y-14.6,0.7,4);
      p.F(fired?M.iron[3]:M.iron[2]); p.ell(tx,y-15,1.2,0.6); }
    p.F(M.fuse[2]); p.cap(P2(x-11,y-6),P2(x-15,y-3),0.8,0.8); p.cap(P2(x-15,y-3),P2(x-19,y-0.6),0.8,0.8);
  }
  function roda(p,M,x,y,sp){ // traque de rodinha deitado girando
    p.F(M.shadow[1]); p.ell(x,y+0.6,7,1.6);
    const C=[M.red,M.fY,M.fG,M.fB];
    for(let k=0;k<4;k++){ const a0=k*90+sp*40; p.F(C[k][1]); p.poly([[x,y-2.6]].concat(arc(x,y-2.6,6,2.6,a0,a0+90,4))); }
    p.F(M.iron[3]); p.rect(x-6,y-2.8,12,0.6); p.F(M.metal[1]); p.ell(x,y-2.6,1.2,0.6);
  }

  /* ---------- modelos de arma (ELENCO dandara.arma.modelos; P.modelo, '' = padrão) ----------
     bombinhas = bolsa de pano com feixe de bombinhas · caruaru = bateria de rojões juninos com fitas
     polvora_molhada = barril/bolsa encharcados, azulados, pingando · polvora_lunar = pólvora carmim brilhante + lua crescente */
  const MOD=P=>(P&&P.modelo)||'bombinhas';
  // paleta dos fogos na mão por modelo (mesma geometria do propDraw, só troca os materiais)
  const pmemo=new WeakMap();
  function pm(M,mod){
    if(mod==='bombinhas') return M;
    let o=pmemo.get(M); if(!o){ o={}; pmemo.set(M,o); }
    if(o[mod]) return o[mod];
    const sw=mod==='caruaru'?{red:M.fG}:mod==='polvora_molhada'?{iron:M.ironW,red:M.redW,fuse:M.fuseW}:mod==='polvora_lunar'?{iron:M.ironL,red:M.lua,fuse:M.gold}:{};
    return (o[mod]=Object.assign({},M,sw));
  }
  // gotas pingando (espaço do mundo, sempre pra baixo)
  function gotas(p,M,c,seed){ const D=M.drip;
    [[0,3,1.1],[2.6,7.4,0.9],[-1.8,10.4,0.7]].forEach(([dx,dy,r],k)=>{ if((k+seed)%4===3) return; const x=c.x+dx, y=c.y+dy+((seed*3+k*5)%3);
      p.F(D[2]); p.poly([[x,y-r*2.4],[x+r,y],[x-r,y]]); p.ell(x,y,r,r); p.F(D[0]); p.rect(x-r*0.5,y-r*0.6,r*0.6,r*0.6); }); }
  // fitas de São João soltas (caruaru) a partir de o, caindo pra baixo/trás
  function fitas(p,M,o,dir,len){ [[M.fR,0],[M.fY,1],[M.fB,2],[M.fP,3]].forEach(([C,k])=>{ const m={x:o.x+dir*(2+k*1.4),y:o.y+len*0.45+k*0.6}, e={x:o.x+dir*(1+k*2.2)-dir*2,y:o.y+len+k*1.4};
    p.F(C[2]); p.cap(o,m,1.4,1.2); p.cap(m,e,1.2,0.6); p.F(C[1]); p.cap({x:o.x,y:o.y-0.3},{x:m.x,y:m.y-0.3},0.7,0.6); }); }
  // saco de pano franzido (ícone; espaço local: base no y=0, centrado em x=0)
  function saco(p,M,R,X,D,band){
    p.F(D[3]); p.poly([[-9.4,-20.6],[9.4,-20.6],[12,-12],[11.4,-3],[8.4,0.4],[-8.4,0.4],[-11.4,-3],[-12,-12]]);
    p.F(R[1]); p.poly([[-8.8,-20],[8.8,-20],[11.2,-12],[10.6,-3.4],[7.8,-0.4],[-7.8,-0.4],[-10.6,-3.4],[-11.2,-12]]);
    p.F(X[2]); p.poly([[-8.8,-20],[-3,-20],[-4,-0.4],[-7.8,-0.4],[-10.6,-3.4],[-11.2,-12]]); p.F(R[2]); p.poly([[-8.8,-20],[-6,-20],[-7.4,-0.4],[-10.6,-3.4],[-11.2,-12]]);
    p.F(X[1]); p.poly([[3,-19.6],[8.8,-20],[10.8,-12],[5,-11]]); p.F(R[0]); p.rect(5.4,-18.6,2.4,6.4);
    p.F(D[2]); [[-2,-18],[1.6,-18],[4.8,-17.6]].forEach(([x,y])=>p.poly([[x,y],[x+1,y],[x+0.4,y+6]])); // pregas do franzido
    // boca franzida + cordão
    p.F(D[1]); p.poly([[-9.6,-23],[9.6,-23],[8.6,-19],[-8.6,-19]]); p.F(R[2]); p.rect(-8.6,-20.4,17.2,0.8);
    p.F(band[2]); p.rect(-9.4,-19.8,18.8,1.4); p.F(band[1]); p.rect(-9.4,-19.8,18.8,0.7);
    p.F(band[2]); p.cap(P2(8.4,-19),P2(10.6,-13),0.9,0.8); p.cap(P2(8.4,-19),P2(12.4,-15),0.9,0.8); p.F(band[1]); p.ell(10.6,-12.6,1,1); p.ell(12.6,-14.6,1,1);
  }
  // ícone do Arsenal: o objeto do modelo inteiro, de pé (p já transladado pro centro da base)
  function iconDraw(p,M,mod){
    p.F(M.shadow[1]); p.ell(0,0.8,13,2.2);
    if(mod==='caruaru'){ // bateria de rojões de Caruaru: tubos coloridos amarrados num toco, cones de papel e fitas
      const C=[M.red,M.fY,M.fG,M.fB,M.fP], H=[20,25,29,24,19];
      for(let k=0;k<5;k++){ const x=-8.4+k*4.2, h=H[k], cc=C[k], top=-3-h, band=C[(k+2)%5];
        p.F(M.wood[2]); p.rect(x-0.4,top-4,0.8,2);
        p.F(cc[3]); p.rect(x-2.1,top,4.2,h); p.F(cc[1]); p.rect(x-1.7,top+0.4,3.4,h-0.4); p.F(cc[2]); p.rect(x+0.6,top+0.4,1.1,h-0.4); p.F(cc[0]); p.rect(x-1.7,top+0.4,0.8,h-1);
        p.F(band[1]); p.rect(x-2.1,top+h*0.3,4.2,1.6); p.rect(x-2.1,top+h*0.62,4.2,1.2); p.F(band[2]); p.rect(x-2.1,top+h*0.3+1,4.2,0.6);
        p.F(cc[3]); p.poly([[x-2.4,top+0.4],[x+2.4,top+0.4],[x,top-4.4]]); p.F(cc[0]); p.poly([[x-1.6,top],[x,top-3.4],[x-0.2,top]]); }
      // toco de madeira e amarração
      p.F(M.wood[3]); p.rect(-12,-4,24,4.4); p.F(M.wood[1]); p.rect(-11.6,-3.6,23.2,3.4); p.F(M.wood[0]); p.rect(-11.6,-3.6,23.2,0.8);
      p.F(M.strapX[2]); p.rect(-11,-13,22,2); p.F(M.strap[1]); p.rect(-11,-13,22,1.2); p.F(M.metal[1]); p.rect(-1,-13.2,2,2.2);
      fitas(p,M,{x:9.6,y:-12},1,14); fitas(p,M,{x:-9.8,y:-12},-1,12);
      // bandeirinhas no topo
      p.F(M.fuse[2]); p.rect(-11,-31.4,22,0.6); [[-9,M.fR],[-4.6,M.fY],[-0.2,M.fG],[4.2,M.fB],[8.6,M.fP]].forEach(([x,C])=>{ p.F(C[1]); p.poly([[x-1.8,-31],[x+1.8,-31],[x,-28]]); });
      p.F(M.fuse[2]); p.cap(P2(-12,-2),P2(-15,0),0.8,0.8); p.F(M.fuse[1]); p.cap(P2(-15,0),P2(-17,-1),0.7,0.6);
      return;
    }
    if(mod==='polvora_molhada'){ // barril de pólvora encharcado: madeira azulada, aros, lama de pólvora, poça e gotas
      const W=M.woodW, D=M.drip;
      p.F(D[2]); p.ell(1,0.6,14,2.6); p.F(D[1]); p.ell(-1.4,0.2,9,1.6); p.F(D[0]); p.rect(-5,-0.4,3,0.6);
      p.F(W[3]); p.poly([[-9.6,-25],[9.6,-25],[12,-13],[10,-0.4],[-10,-0.4],[-12,-13]]);
      p.F(W[1]); p.poly([[-9,-24.4],[9,-24.4],[11.4,-13],[9.4,-1],[-9.4,-1],[-11.4,-13]]);
      p.F(W[2]); p.poly([[-9,-24.4],[-3.6,-24.4],[-4.4,-1],[-9.4,-1],[-11.4,-13]]); p.F(W[3]); [-6,-1.6,2.8,7].forEach(x=>p.rect(x,-24,0.6,23));
      p.F(W[0]); p.poly([[4,-24],[7.4,-24],[9.6,-13],[8,-2],[6.4,-2],[7.6,-13]]);
      // aros de ferro molhado
      [[-22.6,9.6],[-13,11.4],[-3.6,9.8]].forEach(([y,hw])=>{ p.F(M.ironW[3]); p.rect(-hw,y-1,hw*2,2.2); p.F(M.ironW[1]); p.rect(-hw,y-1,hw*2,1.1); p.F(M.ironW[0]); p.rect(hw*0.4,y-1,hw*0.4,0.6); });
      // rótulo de papel encharcado, caindo (a bomba desenhada borrada)
      p.F(M.fuseW[3]); p.poly([[-5,-19],[3.6,-19.4],[4,-15],[2.6,-14],[3,-11],[-4.6,-11.4]]); p.F(M.fuseW[1]); p.poly([[-4.6,-18.6],[3.2,-19],[3.4,-15.4],[2.2,-14.2],[2.6,-11.8],[-4.2,-12]]);
      p.F(M.redW[2]); p.ell(-0.6,-15.4,2.4,2.4); p.F(M.redW[3]); p.rect(-1,-18.6,0.8,1.6);
      // tampa aberta com a pólvora virada lama
      p.F(W[3]); p.ell(0,-25,9.8,2.6); p.F(D[3]); p.ell(0,-25,8.4,1.9); p.F(M.iron[3]); p.ell(0.6,-25.2,6.6,1.3); p.F(D[1]); p.rect(-3,-25.8,3,0.6);
      // água escorrendo pelas laterais + gotas caindo
      p.F(D[1]); [[-8.4,-24,9],[-2.2,-24,14],[6.6,-24,7]].forEach(([x,y,h])=>{ p.rect(x,y,1,h); p.ell(x+0.5,y+h,0.9,1.2); });
      gotas(p,M,{x:12.4,y:-12},0); gotas(p,M,{x:-12.6,y:-10},1);
      // pavio murcho pendurado
      p.F(M.fuseW[2]); p.cap(P2(5,-25.6),P2(8,-27),0.9,0.8); p.cap(P2(8,-27),P2(10.6,-24),0.8,0.7); p.cap(P2(10.6,-24),P2(11,-19),0.7,0.6);
      return;
    }
    if(mod==='polvora_lunar'){ // bolsa escura com lua crescente, pólvora carmim brilhando e rojões carmim
      const L=M.lua;
      p.F(L[3]); p.ell(0,-24,12,8); p.F(L[2]); p.ell(0,-25,8,5);
      [[-5.4,-33,-0.18],[1,-36,0.05],[6.4,-31.6,0.24]].forEach(([x,y,a])=>{ p.xf(a,ICO.x+x,ICO.y+y); // rojões carmim (relativos à base do ícone)
        p.F(L[3]); p.rect(-1.8,0,3.6,12); p.F(L[1]); p.rect(-1.4,0.4,2.8,11.4); p.F(L[0]); p.rect(-1.4,0.4,0.8,10.6); p.F(M.gold[1]); p.rect(-1.8,4,3.6,1.2);
        p.F(L[3]); p.poly([[-2.2,0.4],[2.2,0.4],[0,-4]]); p.F(M.gold[2]); p.cap(P2(0,-4),P2(1.4,-6.6),0.7,0.6); });
      p.xf(0,ICO.x,ICO.y);
      saco(p,M,M.bagL,M.bagLX,M.bagLDk,M.gold);
      // pólvora carmim transbordando da boca
      p.F(L[2]); p.ell(0,-22.6,8.4,2.6); p.F(L[1]); p.ell(-0.6,-23.2,6.4,1.8); p.F(L[0]); [[-3,-23.6],[1.6,-23],[3.8,-23.8]].forEach(([x,y])=>p.rect(x,y,1,0.8));
      p.F(L[1]); p.poly([[7.6,-21],[9.6,-20.4],[9.2,-15],[8,-15.6]]); p.F(L[0]); p.rect(8.4,-19.4,0.6,2);
      // lua crescente bordada
      p.F(M.moon[2]); p.ell(-1,-9.6,5.4,5.4); p.F(M.moon[1]); p.ell(-1.2,-9.8,5,5); p.F(M.moon[0]); p.ell(-2.6,-11.4,1.6,1.4);
      p.F(M.bagL[1]); p.ell(1.2,-11,4.4,4.6);
      p.F(L[1]); [[5.6,-5.6],[6.6,-14],[-7.2,-15.6]].forEach(([x,y])=>{ p.rect(x-0.4,y-1.4,0.8,2.8); p.rect(x-1.4,y-0.4,2.8,0.8); });
      return;
    }
    // bombinhas (padrão): bolsa de pano com feixe de bombinhas e pavios saindo
    [[-6,-28],[-3,-30.4],[0,-29],[3,-31],[6,-27.4]].forEach(([x,y],k)=>{
      p.F(M.red[3]); p.rect(x-1.4,y,2.8,9); p.F(M.red[1]); p.rect(x-1,y+0.4,2,8.6); p.F(M.red[0]); p.rect(x-1,y+0.4,0.6,8); p.F(M.fY[1]); p.rect(x-1.4,y+2.4,2.8,1);
      p.F(M.fuse[2]); p.cap(P2(x,y),P2(x+(k%2?1.6:-1.4),y-2.6),0.8,0.7); p.F(M.fuse[1]); p.cap(P2(x+(k%2?1.6:-1.4),y-2.6),P2(x+(k%2?0.6:-0.2),y-4.6),0.7,0.6); });
    saco(p,M,M.bag,M.bagX,M.bagDk,M.fuse);
    p.F(M.fR[1]); p.rect(-10.8,-9,21.4,1.6); p.F(M.fY[1]); p.rect(-10.6,-7.4,21,1);
    p.F(M.patch[2]); p.rect(-7.4,-15,4.4,4); p.F(M.patch[1]); p.rect(-7,-14.6,3.6,3.2); p.F(M.stitch[2]); [-14.6,-11.8].forEach(y=>p.rect(-7.4,y,4.4,0.5));
    // bombinha solta no chão ao lado
    p.F(M.red[3]); p.rect(9,-2.2,6,2.4); p.F(M.red[1]); p.rect(9.2,-2,5.6,1.6); p.F(M.fuse[2]); p.cap(P2(15,-1),P2(17,-2.6),0.7,0.6);
  }
  let ICO={x:0,y:0};

  const tool={nome:'Fogos de São João',len:PROPLEN,draw(p,M,b,ang,P){
    const mod=MOD(P);
    if(P.icon){ ICO={x:b.x+14,y:b.y-4}; p.xf(0,ICO.x,ICO.y); iconDraw(p,M,mod); p.id(); return; }
    if(!P.prop) return;
    const PM=pm(M,mod);
    if(P.bz){ p.id(); const w={x:b.x+3,y:b.y-P.bz}; p.xf(-0.3,w.x,w.y); propDraw(p,PM,P.prop,P); p.id(); if(mod==='polvora_molhada') gotas(p,M,{x:w.x+5,y:w.y+3},P.bz|0); return; }
    p.xf(ang,b.x,b.y); propDraw(p,PM,P.prop,P); p.id();
    if(mod==='polvora_molhada') gotas(p,M,loc(b,ang,6,1),(P.lean|0)&3);
    else if(mod==='caruaru' && P.prop==='rojao') fitas(p,M,loc(b,ang,1.6,0),-Math.sign(Math.cos(ang))||-1,9); }};

  const B=RECRUTA_BASE.make({
    f:1, rim:'#ffc8a0', trail:'#ffd23f',
    skins:{media:{nome:'Pele média',hex:'#9c5e38'}, escura:{nome:'Pele escura',hex:'#6e4128'}, clara:{nome:'Pele clara',hex:'#d9a07a'}},
    body:{tsx:1.2,shF:-9.2,shB:8.8,wU:9.8,wE:8.4,wW:6.8,fist:1.24},
    comboName:'Combo de mão', strikes:{names:{atkH:'Tapa de luva',atkV:'Cotovelo por cima',atkS:'Cutucada de rojão',atkSpin:'Giro de saia',atkFin:'Chute de quadrilha'}}, specialName:'Especial: rojão aceso',
    top:'top', leg:{pants:'pants',patch:'patch',lace:'lace',boot:'boot',sole:'sole',mud:'mud'},
    arm:{style:'rolled',to:0.74,glove:'glove',gloveFrom:0.68,cuff:2.6,extra:(p,M,sh,el,wr,front)=>{ if(!front) return; // fita amarrada no braço da frente
      const q=lerp(sh,el,0.4), o={x:q.x-sh.x,y:q.y-sh.y}, L=Math.hypot(o.x,o.y)||1, nx=-o.y/L*5.4, ny=o.x/L*5.4;
      p.F(M.fR[2]); p.cap({x:q.x+nx,y:q.y+ny},{x:q.x-nx,y:q.y-ny},2.4,2.4); p.F(M.fR[1]); p.cap({x:q.x+nx,y:q.y+ny-0.4},{x:q.x-nx,y:q.y-ny-0.4},1.4,1.4);
      p.F(M.fR[1]); p.cap({x:q.x-nx,y:q.y-ny},{x:q.x-nx-2.6,y:q.y-ny+4.4},1.4,0.8); p.F(M.fY[1]); p.cap({x:q.x-nx,y:q.y-ny},{x:q.x-nx-0.6,y:q.y-ny+5},1.2,0.7); }},
    mats:()=>({
      top:'#c8343a', plaidDk:['#8a2030','#5a0e1e','#360614','#1c030a'], plaid:['#fff0b0','#f2c84a','#b08a2a','#5a420a'],
      vest:'#7a4c2a', vestDk:['#5a3820','#3a2412','#24160a','#120a04'], stitch:['#f8e4b0','#d8b878','#8a7040','#4a3a20'],
      pants:'#3a4868', patch:['#ffd890','#d8a040','#8a6020','#4a3410'], boot:'#5e3a24', sole:['#a08a70','#5a4a3a','#3a2e24','#1e1812'], lace:['#fff0c8','#d8c090','#8a7650','#4a3e28'], mud:['#a88a64','#6e5638','#46361e','#241a0e'],
      glove:'#4c3020', hair:'#1c110b', gold:['#fff0a0','#e3b23c','#9a7418','#4a380c'], soot:['#8a7a86','#5c4c58','#3a2e3a','#1e1820'],
      straw:['#fff2b4','#e2bc5e','#a07c34','#5a4220'], hatband:'#c8243a',
      fR:['#ff9a9a','#e8303a','#9a1a24','#4a0a12'], fY:['#fff4a0','#f2c230','#a8801a','#5a420a'], fG:['#b8ffbe','#34b848','#1e7a34','#0c3a18'], fB:['#b8dcff','#3a8ae8','#1e4aa0','#0c2050'],
      red:['#ff8a7a','#d8302a','#8a1a14','#480a08'], wood:['#ecc890','#b88a50','#7a5428','#3e2a12'], fuse:['#fff4d0','#d8c08a','#9a8050','#4e4028'],
      iron:['#a8aec0','#4a4e60','#2a2c3a','#14141e'], strap:'#6a4426', bag:'#b08250', bagDk:['#8a6034','#5e3e1e','#3a2610','#1c1206'],
      flame:['#ffffff','#fff07a','#ffa424','#ff5a1e'], shadow:['#5a4a60','#2a1e30','#1a1220','#0c0810'],
      smP:['#ffe0f0','#ff8ac8','#c84a96','#6a1a50'], smY:['#fffbe0','#ffe27a','#d8a828','#7a5a10'], smC:['#e0fff8','#7ae8e0','#2aa8b0','#10505a'],
      lua:['#ffe8e8','#ff6a6a','#b0203a','#5a0c22'],
      // modelos de arma: caruaru (roxo junino), pólvora molhada (azulado encharcado), pólvora lunar (bolsa escura + lua)
      fP:['#f0c4ff','#b04ad8','#702a94','#34104a'],
      drip:['#e4f6ff','#7ac4f2','#3a7ab8','#163a60'], woodW:['#a4bccc','#5e788e','#3c4e64','#1c2634'],
      ironW:['#b4cce4','#4a6682','#2a3c56','#141e2e'], redW:['#b0bede','#5e6e9c','#363f66','#181e36'], fuseW:['#d0d8e0','#7e8c9c','#4c5866','#242a34'],
      bagW:'#5e7c98', bagWDk:['#3e5a76','#28405a','#182a3e','#0a1420'],
      ironL:['#d08aa0','#5c2440','#38122c','#1a0814'], bagL:'#8e1f3a', bagLDk:['#6a1428','#4a0c1c','#2c0610','#140206'], moon:['#fffbec','#f2e0b0','#bca064','#5c4628'],
    }),
    // camisa xadrez de quadrilha (linhas por cima do volume, sem apagar a luz/sombra do molde)
    pattern:(p,M,sk,P,{back})=>{ const D=M.plaidDk, Y=M.plaid;
      p.F(D[2]); [-8.4,-2.6,3.4,9.2].forEach(x=>p.rect(x,-34,2.2,40)); [-27,-19.4,-11.8].forEach(y=>p.rect(-14,y,30,2.2));
      p.F(D[3]); [-8.4,-2.6,3.4,9.2].forEach(x=>[-27,-19.4,-11.8].forEach(y=>p.rect(x,y,2.2,2.2)));
      p.F(back?Y[2]:Y[1]); [-5.2,0.6,6.4].forEach(x=>p.rect(x,-34,0.6,40)); [-23,-15.4,-7.6].forEach(y=>p.rect(-14,y,30,0.6)); },
    patternBack:1,
    torso:(p,M,sk,P,{f})=>{
      const V=M.vest, VX=M.vestX, D=M.vestDk, ST=M.stitch;
      // colete: painel de lá (sombra) e de cá (luz), aberto no meio
      p.F(D[1]); p.poly([[-3,-30.8],[-8.6,-28.4],[-10.4,-24.4],[-9.6,-19],[-7.8,-13],[-8.2,-8],[-9.8,-2.6],[-2.4,-2.6],[-1.8,-14],[-2.4,-26]]);
      p.F(D[2]); p.poly([[-8.6,-28.4],[-10.4,-24.4],[-9.6,-19],[-7.8,-13],[-8.2,-8],[-9.8,-2.6],[-6.4,-2.6],[-5.6,-14],[-6.6,-26]]);
      p.F(D[0]); p.rect(-3.6,-29,0.8,26); p.F(ST[2]); for(let y=-28;y<-4;y+=2.4) p.rect(-3.4,y,0.6,1.2);
      p.F(V[1]); p.poly([[3.6,-30.8],[9,-27.6],[10.8,-23],[10.6,-18],[8.4,-13.4],[7.8,-9],[9.6,-2.6],[2.8,-2.6],[2.4,-14],[1.6,-25]]);
      p.F(VX[2]); p.poly([[2.8,-2.6],[2.4,-14],[1.6,-25],[3.4,-29.6],[4.4,-25],[4.6,-14],[5,-2.6]]);
      p.F(V[0]); p.poly([[5,-30.2],[9,-27.6],[10.6,-23.4],[8.6,-24],[6,-27.4]]); p.F(VX[0]); p.rect(7.4,-27.4,1.4,0.8);
      p.F(V[2]); p.poly([[7.8,-9],[9.6,-2.6],[6.6,-2.6],[6.4,-8]]); p.F(ST[1]); for(let y=-28;y<-4;y+=2.4) p.rect(2.2,y,0.6,1.2);
      // bolsos com fogos (bolso de cá: rojõezinhos e um buscapé; bolso de lá: bombinhas)
      p.F(M.red[3]); p.rect(5.2,-16.6,1.6,4.6); p.F(M.red[1]); p.rect(5.4,-16.4,1,4.2); p.F(M.fuse[1]); p.rect(5.8,-18.4,0.6,2);
      p.F(M.fG[3]); p.rect(7.2,-15.6,1.6,3.6); p.F(M.fG[1]); p.rect(7.4,-15.4,1,3.2); p.F(M.fY[1]); p.rect(7.4,-14.4,1,0.8);
      p.F(D[2]); p.rect(4.2,-12.6,5.6,5); p.F(V[2]); p.rect(4.4,-12.4,5.2,4.4); p.F(V[1]); p.rect(4.4,-12.4,5.2,1.2); p.F(ST[1]); p.rect(4.6,-10.8,4.8,0.5); p.F(M.metal[1]); p.rect(6.6,-12,1,0.9);
      p.F(M.red[1]); p.ell(-6.2,-11.4,1.4,1.4); p.F(M.fY[1]); p.ell(-4.6,-11.8,1.2,1.2); p.F(D[3]); p.rect(-8,-10.6,5,4.2); p.F(D[1]); p.rect(-7.8,-10.4,4.6,3.6); p.F(ST[2]); p.rect(-7.6,-9.2,4.2,0.5);
      // bandoleira de rojões: do ombro de cá até o quadril de lá
      const a={x:6.4,y:-30.6}, b={x:-10.4,y:-4.2}, dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy), ux=dx/L, uy=dy/L, nx=-uy, ny=ux;
      p.F(M.strapX[2]); p.cap(a,b,4.4,4.4); p.F(M.strap[1]); p.cap({x:a.x+nx*0.4,y:a.y+ny*0.4},{x:b.x+nx*0.4,y:b.y+ny*0.4},3.4,3.4); p.F(M.strap[0]); p.cap({x:a.x+nx*1.3,y:a.y+ny*1.3},{x:b.x+nx*1.3,y:b.y+ny*1.3},0.7,0.7);
      [0.16,0.36,0.56,0.76].forEach((t,k)=>{ const q={x:a.x+dx*t,y:a.y+dy*t}, C=k%2?M.fY:M.red;
        // rojão preso de pé na alça (vareta pra baixo)
        p.F(M.wood[2]); p.rect(q.x-0.4,q.y+1.6,0.9,6.4); p.F(C[3]); p.rect(q.x-1.5,q.y-4.4,3,6.4); p.F(C[1]); p.rect(q.x-1.1,q.y-4,2.2,5.8); p.F(C[0]); p.rect(q.x-1.1,q.y-4,0.7,5.4);
        p.F(C[3]); p.poly([[q.x-1.5,q.y-4.4],[q.x+1.5,q.y-4.4],[q.x,q.y-6.6]]); p.F(M.strap[2]); p.rect(q.x-2,q.y-0.8,4,1.2); });
      // rolo de pavio pendurado no quadril da frente
      p.F(M.fuse[3]); p.ell(8.2,2.4,3.6,3.2); p.F(M.fuse[1]); p.ell(8,2.2,3,2.6); p.F(M.fuse[2]); p.ell(8,2.2,1.6,1.3); p.F(M.fuse[0]); p.rect(6.6,0.2,2.6,0.6); p.F(M.fuse[2]); p.cap(P2(10,4.4),P2(10.8,8.6),0.8,0.7);
    },
    // costas (vw / quina): colete de couro inteiro, bandoleira no sentido contrário, bandeirinha remendada
    backTorso:(p,M)=>{ const D=M.vestDk, V=M.vest;
      p.F(D[1]); p.poly([[-11,-29],[11,-29],[12.6,-20],[10.4,-3.6],[-10.6,-3.6],[-12.6,-20]]); p.F(V[1]); p.poly([[-11,-29],[-1,-30],[-1.4,-3.6],[-10.6,-3.6],[-12.6,-20]]);
      p.F(V[0]); p.poly([[-10.4,-28.4],[-5,-29.4],[-6,-24],[-10.6,-22]]); p.F(D[2]); p.rect(-0.4,-29,0.8,25.4);
      p.F(M.fY[1]); p.poly([[-6,-20],[-1.6,-20],[-3.8,-15.4]]); p.F(M.fR[1]); p.poly([[-1.2,-20],[3.2,-20],[1,-15.4]]); p.F(M.fG[1]); p.poly([[3.6,-20],[8,-20],[5.8,-15.4]]); p.F(M.fuse[1]); p.rect(-7,-20.8,16,0.7);
      p.F(M.stitch[2]); for(let x=-6;x<8;x+=1.6) p.rect(x,-21.6,0.8,0.4);
      p.F(M.strapX[2]); p.cap({x:-6.4,y:-30.6},{x:10.4,y:-4.2},4.4,4.4); p.F(M.strap[1]); p.cap({x:-6,y:-30.4},{x:10.8,y:-4},3.2,3.2); p.F(M.strap[0]); p.cap({x:-6.8,y:-30.2},{x:10,y:-4},0.7,0.7); },
    // saia de quadrilha encurtada por cima da calça (no espaço do tronco; saia:1|2 roda)
    overLegs:(p,M,sk,P)=>{ const R=M.top, X=M.topX, D=M.plaidDk, Y=M.plaid, fl=(P.saia||0)*3.4, hy=11.6-(P.saia||0)*1.6;
      const sil=[[-10.8,-0.8],[10.4,-0.8],[14.2+fl,hy-2],[13.6+fl*1.2,hy],[-13.8-fl*1.2,hy],[-14.4-fl,hy-2]];
      p.F(R[3]); p.poly(sil.map(([x,y])=>[x+(x>0?0.6:-0.6),y+0.6])); p.F(R[1]); p.poly(sil);
      p.F(X[2]); p.poly([[-10.8,-0.8],[-2,-0.8],[-3,hy],[-13.8-fl*1.2,hy],[-14.4-fl,hy-2]]); p.F(R[2]); p.poly([[-10.8,-0.8],[-6.4,-0.8],[-8.6,hy],[-13.8-fl*1.2,hy],[-14.4-fl,hy-2]]);
      p.F(X[1]); p.poly([[3,-0.8],[10.4,-0.8],[14.2+fl,hy-2],[8,hy-1]]); p.F(R[0]); p.poly([[6,-0.6],[10,-0.6],[12.4+fl,hy-4],[9.6,hy-4]]);
      // xadrez das pregas
      p.F(D[2]); [-9.4,-3.6,2.4,8.2].forEach(x=>p.poly([[x,-0.6],[x+2,-0.6],[x*1.24+2+fl*Math.sign(x+0.1)*0.5,hy-0.6],[x*1.24+fl*Math.sign(x+0.1)*0.5,hy-0.6]])); p.rect(-13,4.4,26,1.8);
      p.F(Y[1]); [-6.4,-0.6,5.4].forEach(x=>p.poly([[x,-0.6],[x+0.6,-0.6],[x*1.24+0.6,hy-0.6],[x*1.24,hy-0.6]]));
      // babado da barra (meia-lua) e cós
      p.F(R[3]); for(let x=-13.4-fl;x<13.4+fl;x+=3.4) p.ell(x+1.7,hy+0.4,1.9,1.5); p.F(R[1]); for(let x=-13.4-fl;x<13.4+fl;x+=3.4) p.ell(x+1.7,hy-0.2,1.6,1.1);
      p.F(Y[1]); p.rect(-12.6-fl,hy-2.4,25.6+fl*2,0.7);
      p.F(R[3]); p.rect(-10.8,-0.8,21.2,0.8); },
    behind:(p,M,sk,P,{torsoXf})=>{
      // bolsa de fogos a tiracolo no quadril de trás; o que sai da boca e o pano mudam com o modelo de arma (P.modelo)
      const mod=MOD(P);
      torsoXf(p,sk); const b=Math.round((P.br||0)*0.6), wet=mod==='polvora_molhada', lun=mod==='polvora_lunar';
      const R=wet?M.bagW:lun?M.bagL:M.bag, X=wet?M.bagWX:lun?M.bagLX:M.bagX, D=wet?M.bagWDk:lun?M.bagLDk:M.bagDk;
      if(mod==='caruaru'){ // bateria de Caruaru: 4 rojões coloridos compridos, fitas saindo da bolsa
        p.F(M.wood[2]); p.rect(-18.4,-29+b,0.9,12); p.rect(-9.6,-29+b,0.9,12);
        [[-18.8,-36,M.red],[-15.8,-38,M.fY],[-12.8,-36.6,M.fB],[-9.8,-35,M.fP]].forEach(([x,y,C],k)=>{ const BD=[M.fG,M.fR,M.fY,M.fG][k];
          p.F(C[3]); p.rect(x-1.6,y+b,3.2,13); p.F(C[1]); p.rect(x-1.2,y+0.4+b,2.4,12.4); p.F(C[0]); p.rect(x-1.2,y+0.4+b,0.7,12); p.F(BD[1]); p.rect(x-1.6,y+4+b,3.2,1.2);
          p.F(C[3]); p.poly([[x-1.8,y+b],[x+1.8,y+b],[x,y-3+b]]); });
        fitas(p,M,{x:-20,y:-21+b},-1,13);
      } else if(lun){ // rojões carmim + pólvora brilhando na boca
        p.F(M.wood[2]); p.rect(-16.4,-30+b,0.9,14); p.rect(-11.4,-29+b,0.9,12);
        [[-16.8,-33,M.lua],[-12,-31,M.lua]].forEach(([x,y,C])=>{ p.F(C[3]); p.rect(x-1.6,y+b,3.2,9); p.F(C[1]); p.rect(x-1.2,y+0.4+b,2.4,8.4); p.F(C[0]); p.rect(x-1.2,y+0.4+b,0.7,8); p.F(M.gold[1]); p.rect(x-1.6,y+3+b,3.2,1);
          p.F(C[3]); p.poly([[x-1.6,y+b],[x+1.6,y+b],[x,y-2.6+b]]); });
        p.F(M.lua[2]); p.ell(-13,-23.6+b,7.6,2.4); p.F(M.lua[1]); p.ell(-13.4,-24+b,5.6,1.6); p.F(M.lua[0]); p.rect(-15,-24.6+b,1,0.7); p.rect(-11,-24.2+b,1,0.7);
      } else { // feixe de bombinhas (vermelhas; molhadas = azuladas) com pavios
        const C=wet?M.redW:M.red, FU=wet?M.fuseW:M.fuse;
        [[-18,-28.4],[-15.8,-29.8],[-13.6,-28.8],[-11.4,-30],[-9.2,-28.2]].forEach(([x,y],k)=>{ y+=b;
          p.F(C[3]); p.rect(x-1.1,y,2.2,6.4); p.F(C[1]); p.rect(x-0.8,y+0.3,1.6,6); p.F(C[0]); p.rect(x-0.8,y+0.3,0.5,5.4); p.F(M.fY[wet?2:1]); p.rect(x-1.1,y+2,2.2,0.7);
          p.F(FU[2]); if(wet) p.cap(P2(x,y),P2(x+(k%2?1.2:-1),y+1.6),0.6,0.5); else p.cap(P2(x,y),P2(x+(k%2?1.4:-1.2),y-2.6),0.6,0.5); });
      }
      p.F(D[3]); p.poly([[-20.4,-23+b],[-6,-24+b],[-5,-8+b],[-7,-2+b],[-19,-2+b],[-21.4,-8+b]]);
      p.F(R[1]); p.poly([[-19.8,-22.4+b],[-6.6,-23.4+b],[-5.6,-8.4+b],[-7.4,-2.8+b],[-18.6,-2.8+b],[-20.8,-8.4+b]]);
      p.F(X[2]); p.poly([[-19.8,-22.4+b],[-15,-22.8+b],[-15,-2.8+b],[-18.6,-2.8+b],[-20.8,-8.4+b]]); p.F(R[2]); p.poly([[-19.8,-22.4+b],[-17.6,-22.6+b],[-18,-2.8+b],[-20.8,-8.4+b]]);
      p.F(X[1]); p.poly([[-11,-23+b],[-6.6,-23.4+b],[-6,-14+b],[-10,-13.6+b]]); p.F(R[0]); p.rect(-9.6,-22.6+b,2.6,6);
      p.F(D[1]); p.poly([[-20.4,-23+b],[-6,-24+b],[-6.4,-18+b],[-20,-17+b]]); p.F(R[2]); p.rect(-20,-18.4+b,13.6,1); p.F(M.metal[1]); p.rect(-13.6,-18.2+b,1.6,1.8);
      if(mod==='caruaru'){ [M.fR,M.fY,M.fG,M.fB].forEach((C,k)=>{ p.F(C[1]); p.rect(-19.6,-13+k*1.2+b,13,0.9); }); }
      else if(wet){ // pano encharcado: mancha escura e água escorrendo pelo fundo
        p.F(D[1]); p.poly([[-19.6,-11+b],[-7,-12+b],[-6.8,-4+b],[-18.8,-3.4+b]]); p.F(M.drip[1]); [[-17.4,-14,8],[-12.6,-16,10],[-8.6,-13,6]].forEach(([x,y,h])=>p.rect(x,y+b,0.8,h));
        const tq=(P.br||0)>0?1:0; p.F(M.drip[2]); [[-16,0.6],[-10.6,2.4]].forEach(([x,y],k)=>{ const yy=y+b+(k===tq?1.6:0); p.poly([[x,yy-2],[x+0.8,yy],[x-0.8,yy]]); p.ell(x,yy,0.8,0.8); });
      } else if(lun){ // lua crescente bordada (borda do pano por cima recorta a meia-lua)
        p.F(M.moon[2]); p.ell(-13.4,-10.4+b,3.4,3.4); p.F(M.moon[1]); p.ell(-13.6,-10.6+b,3.1,3.1); p.F(R[1]); p.ell(-12,-11.4+b,2.8,2.9); p.F(M.lua[1]); p.rect(-9.2,-7+b,0.8,0.8);
      } else { p.F(M.fR[1]); p.rect(-19.6,-12+b,13,1.4); p.F(M.fY[1]); p.rect(-19.6,-10.6+b,13,0.8); }
      p.id();
      // o que a mão de trás segura (atrás do tronco), na paleta do modelo
      if(P.propB==='isqueiro') isqueiro(p,M,sk.wrB,1);
      else if(P.propB){ const a=Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x); p.xf(P.propB==='estrela'?a-0.3:a,sk.wrB.x,sk.wrB.y); propDraw(p,pm(M,mod),P.propB,P,1); p.id(); }
    },
    head:{brow:1.6, backStyle:'tranca',
      back:(p,M,P)=>{ const t=(P.flash?-3:0)+(P.mouth===2?-1.6:0)+Math.max(-4,Math.min(4,(P.lean||0)*-0.08)), H=M.hair;
        // volume crespo na nuca por baixo do chapéu + trança caindo nas costas
        p.F(H[2]); p.ell(-7.4,-14,6.6,7.4); p.F(H[1]); [[-8,-18,4.6],[-10.4,-13,4.4],[-9,-8,4],[-5,-16,4]].forEach(([x,y,r])=>p.ell(x,y,r,r*0.92)); p.F(H[0]); [[-9,-19.6],[-11.6,-14.6],[-7,-17.4]].forEach(([x,y])=>p.ell(x,y,1.4,0.9));
        for(let k=0;k<5;k++){ const x=-9+t*k*0.35-k*0.5, y=-5+k*3.6; p.F(H[1]); p.ell(x,y,2.6,2.2); p.F(H[2]); p.rect(x-2,y+0.6,3.8,0.9); p.F(H[0]); p.rect(x-1.2,y-1.4,1.4,0.7); }
        p.F(M.fR[1]); p.rect(-12+t*1.6,12.6,3.4,2); p.F(M.fR[2]); p.rect(-12+t*1.6,13.8,3.4,0.8); },
      hair:(p,M)=>{ const H=M.hair;
        p.F(H[1]); p.poly([[-8,-19],[-1.6,-19.4],[-0.6,-14],[-1.6,-10],[-5,-8.6],[-8.4,-12]]); p.F(H[2]); p.poly([[-8.4,-12],[-5,-8.6],[-3.4,-9.6],[-6.2,-13]]);
        p.F(H[1]); [[-1,-18.6,2.2],[1.8,-19.4,2],[4.8,-19.6,1.8]].forEach(([x,y,r])=>p.ell(x,y,r,r*0.8)); p.F(H[0]); p.rect(-5.4,-16.4,1.8,0.8); p.rect(1.2,-20.2,1.4,0.6);
        // brinco de argola
        p.F(M.gold[2]); p.ell(-3.2,-6.6,2.2,2.6); p.F(M.skin[2]); p.ell(-3.2,-6.4,1.2,1.6); p.F(M.gold[0]); p.rect(-5.2,-7.4,0.8,1.2); },
      stache:(p,M)=>{ // fuligem de pólvora na bochecha
        p.F(M.soot[1]); p.poly([[2.4,-10.2],[7.4,-10.8],[7.8,-9.6],[3,-9]]); p.F(M.soot[2]); p.rect(3.4,-10,2.2,0.7); p.F(M.soot[1]); p.rect(9.4,-11.2,1.2,0.8); },
      hat:(p,M,P,{dome})=>{ const S=M.straw, sw=Math.max(-1,Math.min(1,((P.lean||0)+(P.rot||0)*0.3)/30)), up=P.plant===0?3:0, sp=(P.saia||0)*2.4;
        // fitas soltas atrás da copa (vento: inclinação/pulo/giro)
        [[M.fR,0],[M.fY,1],[M.fG,2],[M.fB,3]].forEach(([C,k])=>{ const o={x:-5.4,y:-24.2+k*0.8}, m={x:-11-k*1.2-sw*2-sp,y:-17+k*1.6-up+sw*3}, e={x:-14-k*1.8-sw*5-sp*2,y:-7+k*2.6-up*2.4+sw*4-sp};
          p.F(C[3]); p.cap(o,m,2.2,2); p.cap(m,e,2,1.2); p.F(C[1]); p.cap({x:o.x,y:o.y-0.3},{x:m.x,y:m.y-0.3},1.4,1.2); p.cap({x:m.x,y:m.y-0.3},{x:e.x,y:e.y-0.3},1.2,0.7); p.F(C[0]); p.cap(o,{x:lerp(o,m,0.5).x,y:lerp(o,m,0.5).y-0.4},0.5,0.4); });
        // aba larga (quase de perfil)
        p.F(S[3]); p.ell(3.2,-20.6,18.6,4.6,-0.06);
        p.F(S[2]); p.ell(3.2,-21.2,18.2,3.9,-0.06);
        p.F(S[1]); p.ell(3.8,-21.9,17.2,3,-0.06);
        p.F(S[0]); p.ell(9,-22.6,7.6,1.1,-0.06);
        p.F(S[2]); for(let x=-12;x<19;x+=3.2) p.rect(x,-21.4+Math.abs(x-3)*0.03,1.6,0.6);
        p.F(S[3]); p.poly([[-15.6,-20.6],[-13.4,-21.2],[-14,-19.2]]); p.poly([[19,-21.8],[21.6,-21.2],[20.4,-19.8]]); p.poly([[-6,-17.6],[-3.6,-17.4],[-5,-16.4]]);
        p.F(M.iron[3]); p.ell(15,-21,1.9,1); p.F(M.flame[3]); p.rect(13.2,-21.4,0.8,0.6); p.rect(16.2,-20.6,0.8,0.6); // furo queimado
        // copa amassada
        p.F(S[3]); p.poly(dome(2.6,-22,9.8,9.8,0,180,14));
        p.F(S[1]); p.poly(dome(2.6,-22.4,9.2,9.2,0,180,14));
        p.F(S[2]); p.poly(dome(2.6,-22.4,9.2,9.2,112,180,7).concat([[-1.4,-22.4]])); p.F(S[3]); p.poly(dome(2.6,-22.4,9.2,9.2,150,180,5).concat([[-4.6,-22.4]]));
        p.F(S[0]); p.poly([[4,-30.8],[8.6,-29.2],[10.8,-25.2],[7,-26.8]]);
        p.F(S[2]); p.poly([[-0.4,-31.4],[5.4,-31.6],[4.6,-30.2],[0.4,-30.2]]); [-25,-27.4,-29.4].forEach((y,j)=>{ for(let x=-4+j;x<10-j;x+=2.8) p.rect(x,y,1.4,0.5); });
        // fita da copa com flor de papel
        const HB=M.hatband, HX=M.hatbandX; p.F(HB[1]); p.poly([[-6.6,-25.2],[11.6,-25.2],[11.8,-22.4],[-6.8,-22.4]]); p.F(HB[2]); p.poly([[-6.8,-23.6],[11.8,-23.6],[11.8,-22.4],[-6.8,-22.4]]); p.F(HX[0]); p.rect(2,-25.2,8,0.6); p.F(HB[3]); p.poly([[-6.6,-25.2],[-3,-25.2],[-3,-22.4],[-6.8,-22.4]]);
        p.F(M.fY[2]); p.ell(-5.2,-24,2.6,2.4); p.F(M.fY[1]); [[-6.6,-25],[-3.8,-25],[-6.6,-23],[-3.8,-23]].forEach(([x,y])=>p.ell(x,y,1.3,1.2)); p.F(M.fR[1]); p.ell(-5.2,-24,0.9,0.9); }},
    tools:{fogos:tool}, toolFor:()=>'fogos',
    // objetos no chão à frente (bomba plantada, bateria de fogos, rodinha)
    front:(p,M,sk,P)=>{ p.id(); const x=92+(P.gx!==undefined?P.gx:24), y=154;
      if(P.chao==='bomba') bombaChao(p,M,x,y,P.lit);
      else if(P.chao==='caixa') caixa(p,M,x,y,P.rojoes||0);
      else if(P.chao==='roda') roda(p,M,x,y,P.spin||0);
      else if(P.chao==='estalo'){ p.F(M.red[3]); p.ell(x,y-2.4,2.4,2.4); p.F(M.red[1]); p.ell(x,y-2.6,1.8,1.8); p.F(M.fuse[1]); p.rect(x,y-6,0.7,2.4); }
    },
    // por cima de tudo (sem sombreamento): faíscas, fumaça, clarão, balão, chuva de fagulhas
    fx:(p,M,sk,P,{star})=>{
      const F=M.flame, wF=sk.wrF, a=sk.bDir, gy=154, gx=92+(P.gx!==undefined?P.gx:24);
      const sparks=(c,n,r,seed)=>{ star(p,c,r,F[2],F[0]); for(let k=0;k<n;k++){ const an=(k*137+seed*53)%360*Math.PI/180, d=r*(1.1+((k*7+seed)%5)*0.25); p.F(k%2?F[1]:F[0]); p.rect(c.x+Math.cos(an)*d-0.6,c.y+Math.sin(an)*d-0.6,1.2+(k%3===0?0.6:0),1.2); } };
      // pavio/estrelinha aceso na mão da frente
      if(P.lit && P.prop){ const fz=P.prop==='rojao'?[-2.8,-3.4]:P.prop==='bomba'?[7.6,-(P.pmini?3:4.6)-3.2]:P.prop==='buscape'?[-1.6,-1]:P.prop==='estrela'?[17.4,0]:P.prop==='rodinha'?[11,0]:null;
        if(fz) sparks(loc(wF,a,fz[0],fz[1]),2+P.lit*2,2+P.lit*1.1,P.lit); }
      if(P.lit && P.propB==='estrela'){ const an=Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x)-0.3; sparks(loc(sk.wrB,an,17.4,0),2+P.lit*2,2+P.lit,P.lit+3); }
      if(P.lit && P.chao==='bomba'){ const t=Math.min(1,(P.lit-1)*0.35); sparks({x:gx-16+t*7,y:gy-1.6-t*1},3+P.lit,2.2+P.lit*0.6,P.lit+7); }
      if(P.lit && P.chao==='caixa') sparks({x:gx-19+(P.lit-1)*3,y:gy-1},4,2.6,9);
      if(P.spark) sparks(loc(wF,a,4,-2),5,3.2,11);
      if(P.chao==='roda'){ for(let k=0;k<6;k++){ const an=((k*60+(P.spin||0)*25)%360)*Math.PI/180; p.F(k%2?F[1]:F[2]); p.cap({x:gx+Math.cos(an)*6,y:gy-2.6+Math.sin(an)*2.6},{x:gx+Math.cos(an)*13,y:gy-4+Math.sin(an)*4-2},1.2,0.4); } }
      if(P.roda){ const rx=gx+6, ry=gy-(P.rh||28), C=[M.red,M.fY,M.fG,M.fB];
        for(let k=0;k<4;k++){ const a0=k*90+P.roda*45; p.F(C[k][1]); p.poly([[rx,ry]].concat(arc(rx,ry,6,6,a0,a0+90,4))); } p.F(M.metal[1]); p.ell(rx,ry,1.4,1.4);
        for(let k=0;k<8;k++){ const an=(k*45+P.roda*20)*Math.PI/180; p.F(k%2?F[0]:F[1]); p.cap({x:rx+Math.cos(an)*7,y:ry+Math.sin(an)*7},{x:rx+Math.cos(an+0.5)*14,y:ry+Math.sin(an+0.5)*14},1.4,0.4); }
        p.F(F[2]); p.cap({x:rx,y:ry+7},{x:rx-2,y:gy-2},2,0.6); }
      // pavio entre as mãos (amarrando a bomba no zumbi)
      if(P.corda){ const m=lerp(wF,sk.wrB,0.5); p.F(M.fuse[3]); if(P.corda>=2) p.cap(wF,sk.wrB,1.4,1.4); else { p.cap(wF,{x:m.x+2,y:m.y+5},1.4,1.4); p.cap({x:m.x+2,y:m.y+5},sk.wrB,1.4,1.4); }
        p.F(M.fuse[1]); if(P.corda>=2) p.cap(wF,sk.wrB,0.7,0.7); else { p.cap(wF,{x:m.x+2,y:m.y+5},0.7,0.7); p.cap({x:m.x+2,y:m.y+5},sk.wrB,0.7,0.7); } }
      // saída do rojão: clarão na ponta e fumaça na mão
      if(P.boom){ const tip=loc(wF,a,18,0), bk=loc(wF,a,-8,0);
        const puff=(c,r,C)=>{ p.F(C[2]); p.ell(c.x,c.y,r,r*0.8); p.F(C[1]); p.ell(c.x-r*0.2,c.y-r*0.2,r*0.7,r*0.56); p.F(C[0]); p.ell(c.x-r*0.35,c.y-r*0.35,r*0.3,r*0.24); };
        puff(bk,P.boom>=2?5:6.4,M.smY); puff({x:bk.x-5,y:bk.y-3},P.boom>=2?3.6:5,M.smP);
        if(P.boom>=2){ star(p,tip,12,F[3],F[1]); star(p,tip,7,F[1],F[0]); p.F(F[2]); p.cap(tip,loc(wF,a,40,0),4,0.6); p.F(F[0]); p.cap(tip,loc(wF,a,34,0),1.6,0.4); } }
      // estouro da bombinha no chão
      if(P.estalo){ const c={x:gx-2,y:gy-5}; star(p,c,P.estalo>=2?13:8,F[3],F[1]); star(p,c,P.estalo>=2?7:4,F[1],F[0]);
        p.F(M.red[1]); [[-9,-8],[7,-11],[11,-3],[-12,-2]].forEach(([dx,dy],k)=>p.rect(c.x+dx*(P.estalo*0.6),c.y+dy*(P.estalo*0.6),1.6,1.2)); }
      // fumaça colorida (esquiva-teleporte)
      if(P.fum){ const h=sk.hip, f=P.fum, base=f===1?[[0,10,5],[-7,12,4],[7,12,4]]:f===2?[[0,-6,10],[-10,2,8],[10,0,8],[0,10,7]]:f===3?[[0,-22,18],[-15,-8,16],[15,-10,16],[0,6,17],[-8,-38,13],[10,-36,12],[-12,18,12],[12,18,12]]:[[-14,-20,4],[12,-10,5],[-10,8,4],[14,10,3]];
        const C=[M.smP,M.smY,M.smC];
        base.forEach(([dx,dy,r],k)=>{ const cc=C[k%3], x=h.x+dx, y=h.y+dy; p.F(cc[3]); p.ell(x+0.6,y+r*0.2,r,r*0.86); p.F(cc[2]); p.ell(x,y,r*0.9,r*0.78); p.F(cc[1]); p.ell(x-r*0.2,y-r*0.22,r*0.62,r*0.52); p.F(cc[0]); p.ell(x-r*0.34,y-r*0.38,r*0.26,r*0.22); });
        if(f===2||f===3) sparks({x:h.x+4,y:h.y-10},6,3,f); }
      // bateria de fogos disparando (rastros subindo)
      if(P.rojoes){ const C=[M.red,M.fY,M.fG,M.fB,M.red,M.fY];
        for(let k=0;k<6;k++){ if(k%2!==(P.rojoes%2)&&P.rojoes<3) continue; const tx=gx-9+k*3.6, top=gy-20-((k*13+P.rojoes*29)%40)-P.rojoes*16, cc=C[k];
          p.F(F[2]); p.cap({x:tx,y:gy-16},{x:tx+(k-2.5)*2,y:top},2,0.8); p.F(cc[1]); p.cap({x:tx+(k-2.5)*2,y:top+4},{x:tx+(k-2.5)*2,y:top},2.6,2.6); star(p,{x:tx+(k-2.5)*2,y:top-2},3,F[1],F[0]); }
        p.F(M.smY[2]); p.ell(gx,gy-17,9,3); p.F(M.smY[1]); p.ell(gx-2,gy-18,6,2); }
      // balão de São João
      if(P.balao){ const st=P.balao, m=lerp(wF,sk.wrB,0.5);
        if(st===1){ p.F(M.fR[3]); p.poly([[m.x-5,m.y-6],[m.x+5,m.y-7],[m.x+6,m.y+1],[m.x-4,m.y+2]]); p.F(M.fY[1]); p.poly([[m.x-4,m.y-5.4],[m.x+4.4,m.y-6.2],[m.x+5,m.y-2],[m.x-3.6,m.y-1.6]]); p.F(M.fG[1]); p.poly([[m.x-3.6,m.y-1.6],[m.x+5,m.y-2],[m.x+5.4,m.y+0.6],[m.x-3.4,m.y+1.2]]); }
        else { const rw=st===2?7:st===5?9:st===6?6:11, rh=st===2?9:st===5?12:st===6?8:15, by=st<=3?m.y-3:st===4?m.y-8:st===5?Math.min(m.y-30,34):Math.min(m.y-46,18), cx=st<=4?m.x:m.x+4, C=[M.fR,M.fY,M.fG,M.fB];
          const prof=t=>{ const b=rw*Math.sin(Math.PI*Math.min(1,Math.pow(t,0.7))); return t>0.82?Math.max(rw*0.36,b):b; };
          const top=by-rh*2, gore=(u0,u1)=>{ const pts=[]; for(let k=0;k<=10;k++){ const t=k/10; pts.push([cx+u0*prof(t),top+t*rh*2]); } for(let k=10;k>=0;k--){ const t=k/10; pts.push([cx+u1*prof(t),top+t*rh*2]); } return pts; };
          if(P.lua){ p.F(M.lua[2]); p.ell(cx,by-rh,rw+5,rh+4); }
          if(st>=3){ p.F(F[3]); p.ell(cx,by-rh*0.9,rw*0.9,rh*0.8); }
          [[-1,-0.5],[-0.5,0],[0,0.5],[0.5,1]].forEach(([u0,u1],k)=>{ p.F(C[k][st>=3?1:2]); p.poly(gore(u0,u1)); });
          p.F(M.fY[0]); p.poly(gore(0.12,0.3)); p.F(C[0][3]); p.poly(gore(-1,-0.86));
          p.F(M.metal[2]); p.rect(cx-rw*0.42,by-0.6,rw*0.84,1.2);
          if(st>=3){ star(p,{x:cx,y:by+3},st===6?9:5,F[2],F[0]); p.F(F[1]); p.cap({x:cx,y:by+1},{x:cx,y:by+7},2.4,0.6); }
          if(st===6){ star(p,{x:cx,y:by-rh},16,M.lua[1],F[0]); } } }
      // chuva de fagulhas (o balão despejando fogos)
      if(P.chuva){ for(let k=0;k<12;k++){ const x=20+((k*53+P.chuva*17)%160), y=8+((k*37+P.chuva*41)%100), C=[M.fR,M.fY,M.fG,M.fB][k%4]; p.F(C[1]); p.cap({x,y:y-6},{x,y},1.4,0.4); p.F(F[0]); p.rect(x-0.6,y,1.2,1.2); } }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[120,90,80,140,110,140][i],pose:i=>G([
      {prop:'rojao',propB:'isqueiro',tw:-0.6,vsx:0.88,lean:-4,aFs:80,aFe:96,bA:94,aBs:70,aBe:70,brow:1},
      {prop:'rojao',lit:2,propB:'isqueiro',lean:-6,aFs:82,aFe:96,bA:94,aBs:70,aBe:70,mouth:1},
      {prop:'rojao',lit:4,lean:-8,aFs:84,aFe:96,bA:96,aBs:40,aBe:90,mouth:2,brow:2},
      {boom:2,tw:0.6,lean:-18,hx:-6,aFs:96,aFe:110,bA:100,aBs:30,aBe:80,mouth:2},
      {boom:1,lean:-8,hx:-4,aFs:110,aFe:150,mouth:3},{mouth:3}][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      // parada: joga a bomba pra cima e apara (a bomba nunca para quieta na mão dela)
      A.idle.nome='Parada (bomba na mão)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p), bz=[0,0,5,10,12,10,5,0][i], dip=[2,0,0,0,0,0,0,3][i];
        return K_({lean:4+1.2*s,br:s,hx:1*S(p/2),head:1.2*S(p-0.7)-(bz>8?4:0),lFh:26,lFk:4+2*s,lBh:-22,lBk:-24+2*s,aFs:24-dip*3,aFe:118-dip*6,bA:150,aBs:-26+2*s,aBe:44+3*s,prop:'bomba',bz,blink:i===5?1:0,mouth:i>=3&&i<=5?3:0}); };
      const g0=A.guard.pose; A.guard.pose=(i,w)=>Object.assign(g0(i,w),{prop:'bomba',aFs:62,aFe:112,bA:130});
      const v0=A.victory.pose; A.victory.pose=(i,w)=>Object.assign(v0(i,w),{prop:'estrela',lit:1+i%3});
      if(typeof DANDARA_KIT!=='undefined') Object.assign(A,DANDARA_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ cv._bag=sc(sk.T(-13,-12)); cv._chao=sc({x:116,y:154}); },
    FX:{special:{hits:[3],word:'FIUUU!'}, combo:{words:['TUM!','PÁ!','POW!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',straw:'Chapéu de palha',top:'Camisa xadrez',vest:'Colete de couro',pants:'Calça remendada',boot:'Botina',glove:'Luva de couro',bag:'Bolsa de fogos',strap:'Bandoleira'},
  });
  // contrato igual ao da catadora: frame(skin, anim, fi[, step[, modelo]]) — sem parâmetro de ferramenta; frameM/armaIcon vêm do RECRUTA_BASE
  return Object.assign({},B,{PROPLEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
