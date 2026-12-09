/* FX — efeitos e projéteis (fonte de arte). Build: npm run art
   Contrato:
     FX.frame(kind, fi, opts?) -> canvas (px finais = unidades × PIX.getK(); cache por escala)
     FX.N[kind]                -> nº de quadros
     FX.ANCHOR(kind, opts?)    -> {ax, ay, ground} em px do canvas
        ground=false: (ax,ay) é o centro do efeito (impactos, projéteis, estrelinhas...)
        ground=true : (ax,ay) é o ponto de contato com o chão (poeira, poça, telegrafia, apito, cura, level up)
     Exceções úteis: 'bullet' ancora na ponta; 'muzzle' na boca do cano (esquerda); 'hook' no olhal (onde a
     corrente prende); 'laserBeam' na borda esquerda/centro (repetir a cada canvas.width px em x);
     'dustRun' no pé (lado direito; o rastro sai pra esquerda — espelhar quando o ator olha pra esquerda).
     Projéteis e rastros são desenhados indo para a DIREITA; espelhe com scale(-1,1).
   opts: cor (acid, acidSplash, laserBeam, laserHit, pickup; e tinge impact/impactBig/hitspark), w (warnLane, unidades),
         r (warnCircle, unidades), wide (laserBeam grosso). */
const FX=(function(){
  const OL='#170b1c', TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
  const mix=(a,b,t)=>PIX.mix(a,b,t);
  const cache=PIX.cache();
  let tmp=null, tctx=null;
  function rng(seed){ let s=(seed*2654435761)>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return (s%100000)/100000; }; }

  /* ---------- caneta (em unidades; o canvas temporário já está escalado por K) ---------- */
  function pen(g){
    const P={
      g,
      circle(x,y,r){ if(r<=0) return; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); },
      ell(x,y,rx,ry,rot=0){ if(rx<=0||ry<=0) return; g.beginPath(); g.ellipse(x,y,rx,ry,rot,0,TAU); g.fill(); },
      ring(x,y,rx,ry,th,thy){ thy=thy==null?th:thy; if(rx<=0) return; g.beginPath(); g.ellipse(x,y,rx+th/2,Math.max(.1,ry+thy/2),0,0,TAU);
        if(rx-th/2>0 && ry-thy/2>0){ g.moveTo(x+rx-th/2,y); g.ellipse(x,y,rx-th/2,ry-thy/2,0,0,TAU); } g.fill('evenodd'); },
      poly(pts){ if(!pts.length) return; g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fill(); },
      rect(x,y,w,h){ g.fillRect(x,y,w,h); },
      taper(x1,y1,x2,y2,w1,w2){ const dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
        P.poly([[x1+nx*w1/2,y1+ny*w1/2],[x2+nx*w2/2,y2+ny*w2/2],[x2-nx*w2/2,y2-ny*w2/2],[x1-nx*w1/2,y1-ny*w1/2]]);
        P.circle(x1,y1,w1/2); if(w2>.6) P.circle(x2,y2,w2/2); },
      lineS(x1,y1,x2,y2,w){ g.lineWidth=w; g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); },
      arcS(x,y,r,a0,a1,w,ccw){ g.lineWidth=w; g.beginPath(); g.arc(x,y,r,a0,a1,!!ccw); g.stroke(); },
      ellS(x,y,rx,ry,w,a0=0,a1=TAU){ g.lineWidth=w; g.beginPath(); g.ellipse(x,y,rx,ry,0,a0,a1); g.stroke(); },
      // brilho de 4 pontas (lx/ly = braços, w = cintura), rot opcional
      star4(x,y,lx,ly,w,rot=0){ const c=cos(rot), s=sin(rot), T=(u,v)=>[x+u*c-v*s, y+u*s+v*c];
        P.poly([T(lx,0),T(w,-w),T(0,-ly),T(-w,-w),T(-lx,0),T(-w,w),T(0,ly),T(w,w)]); },
      star5(x,y,r,rot=-Math.PI/2,ri=.45){ const pts=[]; for(let i=0;i<10;i++){ const a=rot+i*TAU/10, rr=i%2?r*ri:r; pts.push([x+cos(a)*rr,y+sin(a)*rr]); } P.poly(pts); },
      chevron(x,y,w,h,th){ P.poly([[x-w/2,y+h/2],[x,y-h/2],[x+w/2,y+h/2],[x+w/2-th,y+h/2],[x,y-h/2+th*1.3],[x-w/2+th,y+h/2]]); },
      cross(x,y,s,t){ g.fillRect(x-t/2,y-s,t,s*2); g.fillRect(x-s,y-t/2,s*2,t); },
    };
    return P;
  }

  /* ---------- rasterizador: camadas chapadas, sem antialias, contorno opcional ---------- */
  // layer: {c:'#hex'|null(apaga), a:0..1, ol:false (não gera contorno), d:(P)=>{...}}
  function raster(Wu,Hu,layers,ol,sc){
    sc=sc||1; const K=PIX.getK(), W=Math.max(2,Math.ceil(Wu*sc*K)), H=Math.max(2,Math.ceil(Hu*sc*K));
    if(!tmp||tmp.width<W||tmp.height<H){ const c=document.createElement('canvas'); c.width=Math.max(W,tmp?tmp.width:0); c.height=Math.max(H,tmp?tmp.height:0); tmp=c; tctx=c.getContext('2d',{willReadFrequently:true}); }
    const N=W*H, buf=new Uint8ClampedArray(N*4), sol=new Uint8Array(N), P=pen(tctx);
    for(const L of layers){
      tctx.setTransform(1,0,0,1,0,0); tctx.clearRect(0,0,W,H); tctx.setTransform(K*sc,0,0,K*sc,0,0);
      tctx.fillStyle='#000'; tctx.strokeStyle='#000'; tctx.lineCap='round'; tctx.lineJoin='round';
      tctx.save(); L.d(P); tctx.restore();
      const d=tctx.getImageData(0,0,W,H).data;
      if(L.c===null){ for(let i=0;i<N;i++) if(d[i*4+3]>=128){ buf[i*4+3]=0; sol[i]=0; } continue; }
      const [r,g,b]=PIX.hexRgb(L.c), a=Math.round((L.a==null?1:L.a)*255), so=L.ol===false?0:1;
      for(let i=0;i<N;i++) if(d[i*4+3]>=128){ const j=i*4; buf[j]=r; buf[j+1]=g; buf[j+2]=b; buf[j+3]=a; sol[i]=so; }
    }
    if(ol){ const [r,g,b]=PIX.hexRgb(ol), mark=[];
      for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(sol[i]) continue;
        if((x>0&&sol[i-1])||(x<W-1&&sol[i+1])||(y>0&&sol[i-W])||(y<H-1&&sol[i+W])) mark.push(i); }
      for(const i of mark){ const j=i*4; buf[j]=r; buf[j+1]=g; buf[j+2]=b; buf[j+3]=255; } }
    const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    cv.getContext('2d').putImageData(new ImageData(buf,W,H),0,0);
    return cv;
  }
  const L=(c,d,o)=>Object.assign({c,d},o||{});

  /* ---------- paletas ---------- */
  const HOT=['#ffffff','#fff6c8','#ffe14a','#ffa424','#ff5a1e'];
  const pal5=(cor,def)=>cor?['#ffffff',mix(cor,'#ffffff',.72),mix(cor,'#fff2cc',.4),cor,mix(cor,'#1c1233',.32)]:def;
  const tones=c=>({hi:mix(c,'#ffffff',.7),lt:mix(c,'#fff2cc',.38),b:c,dk:mix(c,'#3b2c63',.42),dd:mix(c,'#1c1233',.62)});
  const DUST=['#efe2c8','#bcae9c','#857892','#544866'];
  const STONE={dd:'#2e2840',dk:'#4e4660',b:'#7c7482',lt:'#a8a0a6',hi:'#d8d0cc',rust:'#9a5030'};

  // geometria de estrela com pontas irregulares (fixa por semente → quadros coerentes)
  function starGeo(seed,n,jlo,rot=-Math.PI/2){ const R=rng(seed), G=[];
    for(let i=0;i<n;i++) G.push({a:rot+i/n*TAU+(R()-.5)*(TAU/n)*.45, k:jlo+R()*(1-jlo), w:.7+R()*.6});
    return G; }
  function starPts(G,cx,cy,ro,ri,sy=.9){ const n=G.length, pts=[];
    G.forEach((q,i)=>{ const nx=G[(i+1)%n].a+(i===n-1?TAU:0), am=(q.a+nx)/2;
      pts.push([cx+cos(q.a)*ro*q.k, cy+sin(q.a)*ro*q.k*sy]); pts.push([cx+cos(am)*ri, cy+sin(am)*ri*sy]); });
    return pts; }

  // nuvem de poeira: puffs [{x,y,r}] → 4 camadas de tom (luz de cima-esquerda)
  function puffLayers(puffs,PAL,o){ PAL=PAL||DUST; o=o||{};
    return [
      L(PAL[3],P=>puffs.forEach(p=>P.circle(p.x+.3,p.y+p.r*.18,p.r)),o),
      L(PAL[2],P=>puffs.forEach(p=>P.circle(p.x,p.y,p.r*.86)),o),
      L(PAL[1],P=>puffs.forEach(p=>P.circle(p.x-p.r*.18,p.y-p.r*.22,p.r*.62)),o),
      L(PAL[0],P=>puffs.forEach(p=>p.r>2.2&&P.circle(p.x-p.r*.32,p.y-p.r*.4,p.r*.3)),o),
    ]; }

  /* ---------- definições: (fi, opts, n) -> {W,H,ax,ay,ground,ol,L:[camadas]} (unidades) ---------- */
  const KINDS={
    impact(fi,o){ const W=58,H=56,cx=29,cy=28, P5=pal5(o.cor,HOT), G=starGeo(11,9,.5); const sp=(ro,ri)=>starPts(G,cx,cy,ro,ri);
      const S={W,H,ax:cx,ay:cy,ground:false,L:[]}, A=S.L;
      if(fi===0){ A.push(L(P5[3],P=>P.poly(sp(13,5))),L(P5[1],P=>P.poly(sp(9,3.6))),L(P5[0],P=>P.circle(cx,cy,3.6))); }
      if(fi===1){ A.push(L(P5[4],P=>P.poly(sp(27,9))),L(P5[3],P=>P.poly(sp(22,7.5))),L(P5[2],P=>P.poly(sp(16.5,6))),L(P5[1],P=>P.poly(sp(10.5,4.6))),L(P5[0],P=>P.circle(cx,cy,4.6))); }
      if(fi===2){ A.push(L(P5[4],P=>P.poly(sp(28,10))),L(P5[3],P=>P.poly(sp(24,8.6))),L(P5[2],P=>P.poly(sp(18,7))),L(null,P=>P.ell(cx,cy,8,7.2)),L(P5[1],P=>P.ring(cx,cy,9,8.1,1.8))); }
      if(fi===3){ A.push(L(P5[3],P=>G.forEach(q=>{ const r1=15, r2=27*q.k+2; P.taper(cx+cos(q.a)*r1,cy+sin(q.a)*r1*.9,cx+cos(q.a)*r2,cy+sin(q.a)*r2*.9,3.2*q.w,.5); })),
                      L(P5[1],P=>G.forEach(q=>{ const r1=16, r2=22*q.k+2; P.taper(cx+cos(q.a)*r1,cy+sin(q.a)*r1*.9,cx+cos(q.a)*r2,cy+sin(q.a)*r2*.9,1.4*q.w,.3); }))); }
      if(fi===4){ A.push(L(P5[4],P=>G.forEach(q=>{ const r1=23*q.k+4, r2=27*q.k+3; P.taper(cx+cos(q.a)*r1,cy+sin(q.a)*r1*.9,cx+cos(q.a)*r2,cy+sin(q.a)*r2*.9,1.6,.4); })),
                      L(P5[3],P=>G.forEach((q,i)=>i%2&&P.circle(cx+cos(q.a+.25)*19,cy+sin(q.a+.25)*17,1.1)))); }
      return S; },

    impactBig(fi,o){ const W=92,H=88,cx=46,cy=44, P5=pal5(o.cor,HOT), G=starGeo(23,12,.55); const sp=(ro,ri)=>starPts(G,cx,cy,ro,ri);
      const ray=(P,r1,f2,add,w1,w2)=>G.forEach(q=>{ const r2=f2*q.k+add; P.taper(cx+cos(q.a)*r1,cy+sin(q.a)*r1*.9,cx+cos(q.a)*r2,cy+sin(q.a)*r2*.9,w1*q.w,w2); });
      const S={W,H,ax:cx,ay:cy,ground:false,L:[]}, A=S.L;
      if(fi===0){ A.push(L(P5[3],P=>P.poly(sp(20,8))),L(P5[2],P=>P.circle(cx,cy,10)),L(P5[1],P=>P.circle(cx,cy,8)),L(P5[0],P=>P.circle(cx,cy,5.5))); }
      if(fi===1){ A.push(L(P5[4],P=>P.poly(sp(40,13))),L(P5[3],P=>P.poly(sp(33,11))),L(P5[2],P=>P.poly(sp(25,9))),L(P5[1],P=>P.poly(sp(16,7))),L(P5[0],P=>P.circle(cx,cy,7.5)),
                      L(P5[0],P=>P.ring(cx,cy,24,21,1.4,1.2))); }
      if(fi===2){ A.push(L(P5[4],P=>P.poly(sp(42,14))),L(P5[3],P=>P.poly(sp(36,12))),L(P5[2],P=>P.poly(sp(28,10))),L(null,P=>P.ell(cx,cy,11,10)),
                      L(P5[1],P=>P.ring(cx,cy,12.5,11.2,2.2)),L(P5[0],P=>P.ring(cx,cy,33,29.5,2,1.6))); }
      if(fi===3){ A.push(L(P5[3],P=>ray(P,20,38,3,4.4,.6)),L(P5[1],P=>ray(P,21,30,3,2,.4)),
                      L(P5[1],P=>P.ring(cx,cy,40,36,1.8,1.4)),L(null,P=>G.forEach((q,i)=>i%3===0&&P.circle(cx+cos(q.a+.3)*40,cy+sin(q.a+.3)*36,4)))); }
      if(fi===4){ A.push(L(P5[4],P=>G.forEach(q=>{ const r=34*q.k+6, a=q.a, x=cx+cos(a)*r, y=cy+sin(a)*r*.9;
                        P.poly([[x+cos(a)*3.4,y+sin(a)*3.4],[x+cos(a+1.9)*1.6,y+sin(a+1.9)*1.6],[x+cos(a-1.9)*1.6,y+sin(a-1.9)*1.6]]); })),
                      L(P5[2],P=>G.forEach((q,i)=>i%2&&P.circle(cx+cos(q.a+.26)*27,cy+sin(q.a+.26)*24,1.2)))); }
      if(fi===5){ A.push(L(P5[4],P=>G.forEach((q,i)=>P.circle(cx+cos(q.a+(i%2?.2:0))*(37*q.k+5),cy+sin(q.a+(i%2?.2:0))*(37*q.k+5)*.9,i%2?.9:1.2)))); }
      return S; },

    hitspark(fi,o){ const W=38,H=36,cx=19,cy=18, P5=pal5(o.cor,['#ffffff','#fffbe0','#fff07a','#ffc23a','#ff7a1e']);
      const R=rng(37), RAY=[]; for(let i=0;i<8;i++) RAY.push({a:i/8*TAU+(R()-.5)*.5+.2, L:.7+R()*.3});
      const S={W,H,ax:cx,ay:cy,ground:false,L:[]}, A=S.L;
      if(fi===0){ A.push(L(P5[3],P=>P.star4(cx,cy,15,10,2.6)),L(P5[1],P=>P.star4(cx,cy,11,7,1.6)),L(P5[0],P=>P.circle(cx,cy,2.2)),L(P5[2],P=>P.star4(cx,cy,5,5,1,Math.PI/4))); }
      if(fi===1){ A.push(L(P5[2],P=>RAY.forEach(r=>P.taper(cx+cos(r.a)*2,cy+sin(r.a)*2,cx+cos(r.a)*(15*r.L),cy+sin(r.a)*(15*r.L),2.6,.4))),
                      L(P5[0],P=>RAY.forEach(r=>P.taper(cx+cos(r.a)*2,cy+sin(r.a)*2,cx+cos(r.a)*(9*r.L),cy+sin(r.a)*(9*r.L),1.3,.3))),
                      L(P5[1],P=>P.star4(cx,cy,7,5,1.5))); }
      if(fi===2){ A.push(L(P5[3],P=>RAY.forEach(r=>P.taper(cx+cos(r.a)*9,cy+sin(r.a)*9,cx+cos(r.a)*(17*r.L),cy+sin(r.a)*(17*r.L),1.8,.3))),
                      L(P5[1],P=>RAY.forEach(r=>P.circle(cx+cos(r.a)*(16*r.L),cy+sin(r.a)*(16*r.L),.75)))); }
      if(fi===3){ A.push(L(P5[4],P=>RAY.forEach((r,i)=>P.circle(cx+cos(r.a)*(17.5*r.L+1),cy+sin(r.a)*(17.5*r.L+1)+1.5,i%2?.8:1.1)))); }
      return S; },

    dust(fi){ const W=84,H=40,cx=42,gy=36, R=rng(41), t=fi/5, PF=[];
      for(let i=0;i<9;i++) PF.push({s:i%2?1:-1, k:.15+R()*.85, rk:.7+R()*.55, ox:(R()-.5)*3, hk:R()});
      const grow=fi<3?(.62+.19*fi):(1-(fi-2)*.2), spread=4+26*Math.pow(t,.65);
      const puffs=PF.map(p=>{ const r=(4.6+5*p.rk)*grow*(1-p.k*.3); return {x:cx+p.ox+p.s*p.k*spread*1.3, y:gy-r*.75-t*8*(.3+p.hk), r}; });
      const A=puffLayers(puffs);
      if(fi<=1) A.unshift(L(DUST[3],P=>[[-1,1],[1,.8],[-1,.5],[1,.3]].forEach(([s,k],i)=>P.circle(cx+s*(8+fi*9)*k*1.6,gy-5-fi*3-i*1.5+(fi?3:0),.9))));
      if(fi>=3) A.push(L(null,P=>puffs.forEach((p,i)=>{ const R2=rng(i*7+fi); P.circle(p.x+(R2()-.5)*p.r*1.4,p.y-(R2()-.2)*p.r*.8,p.r*(fi===3?.22:fi===4?.42:.62)); })));
      return {W,H,ax:cx,ay:gy,ground:true,L:A}; },

    dustRun(fi){ const W=42,H=22,fx=38,gy=20, puffs=[];
      for(let i=0;i<4;i++){ const a=(i+fi/4)/3; if(a>1.12) continue; const r=a<.7?2.4+a*6.5:(2.4+4.55)*(1-(a-.7)*1.4);
        puffs.push({x:fx-3-a*28, y:gy-r*.7-a*4, r, a}); }
      const A=puffLayers(puffs);
      A.push(L(null,P=>puffs.forEach((p,i)=>{ if(p.a<.72) return; P.circle(p.x+p.r*.3,p.y-p.r*.3,p.r*(p.a>.95?.6:.35)); })));
      return {W,H,ax:fx,ay:gy,ground:true,L:A}; },

    acid(fi,o){ const W=22,H=16,cx=14,cy=8, T=tones(o.cor||'#8ce03a'), w=[0,1,0,-1][fi], rx=4.6+w*.55, ry=3.7-w*.45;
      return {W,H,ax:cx,ay:cy,sc:1.3,ground:false,ol:OL,L:[
        L(T.dk,P=>{ P.ell(cx,cy,rx,ry); P.taper(cx-1,cy,4,cy-w*.7,ry*1.4,1.2); if(fi%2===0) P.circle(1.8,cy+(fi?1:-1)*.6,.9); }),
        L(T.b,P=>{ P.ell(cx-.2,cy-.5,rx*.8,ry*.7); P.taper(cx-1,cy-.6,6,cy-.6-w*.6,ry*.8,.6); }),
        L(T.lt,P=>P.ell(cx+.6,cy-1.3,rx*.42,ry*.36)),
        L(T.hi,P=>P.circle(cx+1.6,cy-1.8,.85)),
      ]}; },

    acidSplash(fi,o){ const W=54,H=30,cx=27,gy=25, T=tones(o.cor||'#8ce03a');
      const rx=[6,11,15,18,19,19][fi], ry=rx*.27+.5, TT=[0,.2,.4,.62,.82,1][fi], R=rng(71), DR=[];
      for(let i=0;i<8;i++) DR.push({a:-Math.PI*(.12+.76*(i/7))+(R()-.5)*.2, v:9+R()*8, r:.9+R()*.7});
      const drops=[]; if(fi>=1) DR.forEach(d=>{ const x=cx+cos(d.a)*d.v*TT*2.2, y=gy-2+sin(d.a)*d.v*TT*2.6+26*TT*TT; if(y<gy-1.2) drops.push({x,y,d,vx:cos(d.a),vy:sin(d.a)+TT*1.4}); });
      const dr=(P,s)=>drops.forEach(p=>{ if(fi===1) P.taper(p.x-p.vx*3.5,p.y-p.vy*3.5,p.x,p.y,.8*s,2.1*s); else P.circle(p.x,p.y,p.d.r*s); });
      const A=[L(T.dk,P=>{ P.ell(cx,gy,rx,ry); dr(P,1); if(fi===0){ P.ell(cx,gy-2.6,6.5,3.4); P.taper(cx-3,gy-3,cx-6,gy-8,2,1); P.taper(cx+3,gy-3,cx+6,gy-8.5,2,1); } }),
               L(T.b,P=>{ P.ell(cx-.6,gy-.5,rx*.84,ry*.66); dr(P,.62); if(fi===0) P.ell(cx-.5,gy-3.2,5,2.4); }),
               L(fi===5?T.b:T.lt,P=>{ P.ell(cx-rx*.32,gy-ry*.42,rx*.34,Math.max(.6,ry*.26)); if(fi===0) P.ell(cx-1.5,gy-4,2.2,1); })];
      if(fi>=2){ const B=[[-.42,-.2,1.5],[.38,.25,1.2],[.05,-.5,1.8]]; A.push(L(T.lt,P=>B.forEach(([bx,by,br],i)=>{ if((i+fi)%3===0) return; P.ring(cx+bx*rx,gy+by*ry-.6,br,br*.8,.7); })),
                                                                       L(T.hi,P=>B.forEach(([bx,by,br],i)=>{ if((i+fi)%3===0) return; P.circle(cx+bx*rx-.5,gy+by*ry-1.1,.5); }))); }
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },

    rock(fi){ const W=28,H=28,cx=14,cy=14, R=rng(51), V=[]; for(let i=0;i<8;i++) V.push({a:i/8*TAU+(R()-.5)*.35, r:6+R()*2.3});
      const rot=fi*Math.PI/2+.2, pt=(v,s,ox=0,oy=0)=>[cx+cos(v.a+rot)*v.r*s+ox, cy+sin(v.a+rot)*v.r*s+oy], pts=(s,ox,oy)=>V.map(v=>pt(v,s,ox,oy));
      const v0=V[1], v3=V[4], v5=V[6];
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[
        L(STONE.rust,P=>{ const a=pt(v0,.6), b=pt(v0,1.5); P.lineS(a[0],a[1],b[0],b[1],1.4); }),
        L(STONE.dk,P=>P.poly(pts(1,0,0))),
        L(STONE.b,P=>P.poly(pts(.8,-.9,-.9))),
        L(STONE.lt,P=>P.poly(pts(.46,-2.2,-2.4))),
        L(STONE.hi,P=>P.circle(cx-3.6,cy-3.8,.8)),
        L(STONE.dd,P=>{ const a=pt(v3,.95), b=pt(v5,.15); P.lineS(a[0],a[1],b[0],b[1],.9); const c=pt(v5,.7); P.lineS(b[0],b[1],c[0],c[1],.8); }),
        L('#c8784a',P=>{ const b=pt(v0,1.45); P.circle(b[0],b[1],.6); }),
      ]}; },

    rockBreak(fi){ const W=66,H=50,cx=33,cy=26, TT=[0,.14,.3,.48,.68,.88][fi], R=rng(57), CH=[];
      for(let i=0;i<9;i++){ const a=-Math.PI*(.05+.9*(i/8))+(R()-.5)*.25; CH.push({a, v:14+R()*8, r:2+R()*2.1, sp:(R()-.5)*14, sd:i}); }
      const chunks=CH.map(c=>({x:cx+cos(c.a)*c.v*TT*1.45, y:Math.min(cy+19,cy+sin(c.a)*c.v*TT*1.45+32*TT*TT), r:c.r*(fi===5?.8:1), rot:c.a*2+c.sp*TT, sd:c.sd}));
      const cpts=(c,s,ox=0,oy=0)=>{ const R2=rng(c.sd*13+3), p=[]; for(let k=0;k<5;k++){ const a=c.rot+k/5*TAU+(R2()-.5)*.6, rr=c.r*(.75+R2()*.4)*s; p.push([c.x+cos(a)*rr+ox,c.y+sin(a)*rr+oy]); } return p; };
      const pr=fi<4?(5+fi*4.5):(14+fi*1.5), puffs=[];
      if(fi<=5) [[0,0,1],[-.7,.25,.75],[.7,.2,.8],[-.3,-.5,.6],[.35,-.45,.65]].forEach(([dx,dy,s])=>puffs.push({x:cx+dx*pr*1.1, y:cy+4+dy*pr*.8-fi*1.2, r:pr*.55*s*(fi>=4?.85:1)}));
      const A=puffLayers(puffs,DUST,{ol:false});
      if(fi>=3) A.push(L(null,P=>puffs.forEach((p,i)=>{ const R2=rng(i*5+fi*11); P.circle(p.x+(R2()-.5)*p.r,p.y+(R2()-.5)*p.r*.6,p.r*(fi===3?.25:fi===4?.45:.7)); })));
      if(fi===0) A.push(L('#fff6c8',P=>P.star4(cx,cy,9,6,2)),L('#ffffff',P=>P.circle(cx,cy,1.8)));
      if(fi>=1) A.push(L(STONE.dk,P=>chunks.forEach(c=>P.poly(cpts(c,1)))),L(STONE.b,P=>chunks.forEach(c=>P.poly(cpts(c,.7,-.6,-.6)))),L(STONE.lt,P=>chunks.forEach(c=>c.r>2.8&&P.circle(c.x-c.r*.35,c.y-c.r*.4,.75))));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },

    hook(){ const W=27,H=27, ex=5, ey=8;
      const body=(P,w,oy)=>{ P.ellS(ex,ey+oy,2.4,2.4,w*.66); P.lineS(ex+2.4,ey+oy,15,ey+oy,w); P.arcS(15,14+oy,6,-Math.PI/2,Math.PI/2,w); };
      return {W,H,ax:ex,ay:ey,sc:1.45,ground:false,ol:OL,L:[
        L('#76748c',P=>{ body(P,2.8,0); P.taper(15,20,8,15,2.8,.5); }),
        L('#3a3650',P=>{ P.lineS(ex+3,ey+1,14.5,ey+1,.9); P.arcS(15,14,5.2,-Math.PI/2+.6,Math.PI/2,.9); P.taper(14,20.8,9,16.4,.9,.3); P.ellS(ex,ey,2.4,2.4,.7,.2,2.6); }),
        L('#b8bacb',P=>{ P.lineS(ex+3,ey-.9,14,ey-.9,.8); P.arcS(15,14,6.7,-Math.PI/2+.15,-.3,.8); P.ellS(ex,ey,2.4,2.4,.6,3.6,5.6); }),
        L('#f0f2f8',P=>{ P.circle(19.6,9.8,.6); P.circle(9,ey-.9,.5); }),
        L('#8a4228',P=>{ P.circle(11.5,ey+.6,.7); P.circle(20.6,16,.6); P.circle(7.5,ey-.2,.5); }),
        L('#b02a2a',P=>{ P.taper(11.5,17.6,8.4,15.2,1.6,.5); P.circle(11,18.8,.6); }),
        L('#5c1420',P=>{ P.taper(10.8,19,10.8,21.6,.9,.9); P.circle(10.8,22.2,.65); }),
      ]}; },

    chain(){ const W=12,H=8,cx=6,cy=4;
      return {W,H,ax:cx,ay:cy,sc:1.3,ground:false,ol:OL,L:[
        L('#5e5c74',P=>P.ellS(cx,cy,3.9,2.1,1.5)),
        L('#a8aabc',P=>P.ellS(cx,cy-.25,3.9,2.1,.6,Math.PI*1.1,Math.PI*1.75)),
        L('#2e2a40',P=>P.ellS(cx,cy+.3,3.9,2.1,.5,Math.PI*.15,Math.PI*.8)),
      ]}; },

    bullet(fi){ const W=30,H=7,hx=25,cy=3.5, s=fi?.85:1;
      return {W,H,ax:hx,ay:cy,ground:false,L:[
        L('#ff7a1e',P=>P.taper(hx-1,cy,fi?6:2,cy,2.6*s,.6),{a:.9}),
        L('#ffd23f',P=>P.taper(hx-1,cy,fi?12:9,cy,1.8,.4)),
        L('#fff6c8',P=>P.ell(hx,cy,2.8,1.6)),
        L('#ffffff',P=>P.ell(hx+.5,cy,1.5,.9)),
      ]}; },

    muzzle(fi){ const W=30,H=24,ox=2,cy=12;
      const shape=s=>{ const pts=[[27,0],[9,2.6],[15,8.5],[6,4],[3,7],[2.4,0],[3,-7],[6,-4],[15,-8.5],[9,-2.6]]; return pts.map(([x,y])=>[ox+x*s,cy+y*s]); };
      const SMK=['#c8c2cc','#8e8698','#5e5670'], S={W,H,ax:ox,ay:cy,ground:false,L:[]}, A=S.L;
      if(fi===0) A.push(L('#ff5a1e',P=>P.poly(shape(1))),L('#ffa424',P=>P.poly(shape(.78))),L('#ffe14a',P=>P.poly(shape(.58))),L('#fff6c8',P=>P.poly(shape(.36))),L('#ffffff',P=>P.circle(ox+3,cy,2.2)));
      if(fi===1) A.push(...puffLayers([{x:9,y:9,r:3},{x:13,y:11,r:2.4}],[SMK[0],SMK[0],SMK[1],SMK[2]]),L('#ffa424',P=>P.poly(shape(.55))),L('#ffe14a',P=>P.poly(shape(.38))),L('#ffffff',P=>P.circle(ox+2.4,cy,1.4)));
      if(fi===2) A.push(...puffLayers([{x:11,y:8,r:4},{x:17,y:10,r:3},{x:6,y:10.5,r:2.2}],[SMK[0],SMK[0],SMK[1],SMK[2]]),L(null,P=>{ P.circle(12,7,1.6); P.circle(17.5,11,1.2); }));
      return S; },

    laserBeam(fi,o){ const W=32, wide=!!o.wide, H=wide?28:16, cy=H/2, hw=wide?9:4.6, T=tones(o.cor||'#ff3a5a'), ph=fi/3*TAU;
      const band=(P,h,amp,f)=>{ const top=[], bot=[]; for(let x=0;x<=W;x+=.5){ top.push([x,cy-h-amp*sin(x/16*TAU+ph*f)]); bot.push([x,cy+h+amp*sin(x/16*TAU+ph*f+2.1)]); } P.poly(top.concat(bot.reverse())); };
      const nodes=P=>{ for(let k=0;k<2;k++){ const x=((fi*32/3+k*16)%32); [x-32,x,x+32].forEach(xx=>P.ell(xx,cy,2.6,hw*.55)); } };
      return {W,H,ax:0,ay:cy,ground:false,L:[
        L(T.dk,P=>band(P,hw+2.4,1,1),{a:.55}),
        L(T.b,P=>band(P,hw,.7,-1)),
        L(T.lt,P=>{ band(P,hw*.55,.4,1); nodes(P); }),
        L('#ffffff',P=>band(P,Math.max(.8,hw*.22),0,0)),
      ]}; },

    laserHit(fi,o){ const W=42,H=40,cx=21,cy=20, c=o.cor||'#ff3a5a', P5=pal5(c,null), G=starGeo(61,7,.55); const sp=(ro,ri)=>starPts(G,cx,cy,ro,ri,1);
      const S={W,H,ax:cx,ay:cy,ground:false,L:[]}, A=S.L;
      if(fi===0) A.push(L(P5[3],P=>P.circle(cx,cy,7.5)),L(P5[1],P=>P.circle(cx,cy,5.4)),L(P5[0],P=>P.circle(cx,cy,3.2)));
      if(fi===1) A.push(L(P5[4],P=>P.poly(sp(19,6.5))),L(P5[3],P=>P.poly(sp(15.5,5.5))),L(P5[1],P=>P.poly(sp(10,4.4))),L(P5[0],P=>P.circle(cx,cy,4)));
      if(fi===2) A.push(L(P5[4],P=>P.poly(sp(20,7.5))),L(P5[3],P=>P.poly(sp(17,6.5))),L(null,P=>P.circle(cx,cy,6)),L(P5[1],P=>P.ring(cx,cy,7,7,1.6)));
      if(fi===3) A.push(L(P5[3],P=>G.forEach(q=>P.taper(cx+cos(q.a)*12,cy+sin(q.a)*12,cx+cos(q.a)*(19*q.k+1),cy+sin(q.a)*(19*q.k+1),1.6,.3))),L(P5[1],P=>G.forEach((q,i)=>i%2&&P.circle(cx+cos(q.a+.4)*14,cy+sin(q.a+.4)*14,.8))));
      return S; },

    whistle(fi){ const W=200,H=92,cx=100,cy=46, front=18+fi*15.5, COL=['#fffbe6','#ffe9a0','#ffc860'], a=fi<4?1:fi===4?.8:.55, A=[];
      for(let k=2;k>=0;k--){ const rr=front-k*12; if(rr<5) continue; const th=2.6-k*.6;
        A.push(L(COL[k],P=>P.ring(cx,cy,rr,rr*.42,th,Math.max(1.3,th*.7)),{a}));
        if(fi>=3) A.push(L(null,P=>{ for(let j=0;j<14;j++){ if((j+fi+k)%3) continue; const an=j/14*TAU+k*.4; P.circle(cx+cos(an)*rr,cy+sin(an)*rr*.42,2.6+fi*.5); } })); }
      if(fi>=1&&fi<=4) A.push(L('#ffffff',P=>{ for(let j=0;j<6;j++){ const an=j/6*TAU+fi*.5, rr=front; P.star4(cx+cos(an)*rr,cy+sin(an)*rr*.42,2.6,2.6,.7); } }));
      return {W,H,ax:cx,ay:cy,ground:true,L:A}; },

    stun(fi){ const W=36,H=18,cx=18,cy=9, A=[];
      const st=[0,1,2].map(k=>{ const a=(fi/6+k)*TAU/3; return {a, x:cx+cos(a)*12, y:cy+sin(a)*4, f:sin(a)}; }).sort((p,q)=>p.f-q.f);
      for(const s of st){ const r=s.f>.3?3.6:s.f>-.4?3:2.3, back=s.f<-.2, ta=s.a-.55, tx=cx+cos(ta)*12, ty=cy+sin(ta)*4;
        A.push(L(back?'#a86a2a':'#e0942a',P=>P.circle(tx,ty,.8)));
        A.push(L(back?'#c8902a':'#ffc23a',P=>P.star5(s.x,s.y,r,-Math.PI/2+fi*.42+s.f*.3)));
        A.push(L(back?'#e8c060':'#fff6a0',P=>P.star5(s.x-.3,s.y-.3,r*.5,-Math.PI/2+fi*.42+s.f*.3))); }
      return {W,H,ax:cx,ay:cy,sc:1.35,ground:false,ol:OL,L:A}; },

    warnCircle(fi,o){ const r=+o.r||30, W=2*r+8, H=.8*r+8, cx=W/2, cy=H/2, p=[0,.5,1,.5][fi], ir=r*(.85-fi*.2);
      return {W,H,ax:cx,ay:cy,ground:true,ol:'#3a0812',L:[
        L('#ff2a3a',P=>P.ell(cx,cy,r,r*.4),{a:.16+.16*p,ol:false}),
        L('#ff7a6a',P=>P.ring(cx,cy,ir,ir*.4,1.3,1.1),{a:.55+.3*(1-fi/3),ol:false}),
        L('#ff2a3a',P=>P.ring(cx,cy,r,r*.4,2.2,1.6)),
        L('#ffd8cc',P=>P.ring(cx,cy-.3,r-.4,r*.4-.3,.8,.6),{a:.55+.45*p}),
        L('#ffe8e0',P=>{ for(let k=0;k<8;k++){ const an=k/8*TAU+fi*TAU/32; P.circle(cx+cos(an)*(r+2.2),cy+sin(an)*(r*.4+1.4),1.1); } }),
      ]}; },

    warnLane(fi,o){ const w=+o.w||120, h=14, W=w, H=h+4, cy=H/2, p=[0,.5,1,.5][fi];
      return {W,H,ax:w/2,ay:cy,ground:true,ol:'#3a0812',L:[
        L('#ff2a3a',P=>P.rect(0,cy-h/2,w,h),{a:.16+.14*p,ol:false}),
        L('#ff3a4a',P=>{ P.g.beginPath(); P.g.rect(0,cy-h/2,w,h); P.g.clip(); for(let x=-14+fi*2.5;x<w+14;x+=10) P.poly([[x,cy+h/2],[x+4,cy+h/2],[x+4+6,cy-h/2],[x+6,cy-h/2]]); },{a:.32+.2*p,ol:false}),
        L('#ff3a4a',P=>{ P.rect(0,cy-h/2-.6,w,1.6); P.rect(0,cy+h/2-1,w,1.6); }),
        L('#ffd8cc',P=>{ P.rect(0,cy-h/2+.4,w,.7); },{a:.5+.5*p}),
      ]}; },

    levelup(fi){ const W=62,H=104,cx=31,gy=96, R=rng(81);
      const hc=[22,52,82,92,92,84,62,34][fi], wc=[6,9,10.5,9.5,7.5,5.5,3.8,2.2][fi], A=[];
      A.push(L('#ffd860',P=>P.poly([[cx-wc,gy],[cx-wc*.45,gy-hc],[cx+wc*.45,gy-hc],[cx+wc,gy]]),{a:.5,ol:false}));
      A.push(L('#fffbe0',P=>P.poly([[cx-wc*.42,gy],[cx-wc*.15,gy-hc*.9],[cx+wc*.15,gy-hc*.9],[cx+wc*.42,gy]]),{a:.8,ol:false}));
      if(fi<6) A.push(L('#ffd23f',P=>P.ring(cx,gy,6+fi*4.2,(6+fi*4.2)*.36,1.8,1.3),{a:1-fi/7}));
      A.push(L('#fff6c8',P=>[20,52].forEach(b=>{ const y=gy-b-fi*7; if(y>8&&y<gy-8) P.chevron(cx,y,10,6,2.2); })));
      const SP=[]; for(let i=0;i<8;i++) SP.push({x:cx+(R()<.5?-1:1)*(5+R()*20), y0:gy-8-R()*40, ph:i});
      A.push(L('#ffffff',P=>SP.forEach(s=>{ const y=s.y0-fi*6, k=(fi+s.ph)%4; if(y<6||k===3) return; const l=k===1?3.4:2; P.star4(s.x,y,l,l,.7); })));
      return {W,H,ax:cx,ay:gy,ground:true,ol:'#7a3a10',L:A}; },

    heal(fi){ const W=52,H=86,cx=26,gy=80, R=rng(91), G={hi:'#eaffe2',lt:'#9cf0a0',b:'#3ac86a',dk:'#1a8a4a'}, A=[];
      const gw=[5,8,9,8.5,7,5,3,1.5][fi];
      A.push(L('#7af0a0',P=>P.poly([[cx-gw,gy],[cx-gw*.5,gy-60],[cx+gw*.5,gy-60],[cx+gw,gy]]),{a:.38,ol:false}),L('#e0ffe8',P=>P.poly([[cx-gw*.35,gy],[cx-gw*.12,gy-54],[cx+gw*.12,gy-54],[cx+gw*.35,gy]]),{a:.6,ol:false}));
      if(fi<6) A.push(L(G.lt,P=>P.ring(cx,gy,7+fi*3.6,(7+fi*3.6)*.36,1.6,1.2),{a:1-fi/7}));
      const CR=[[cx-9,0],[cx+9,2],[cx,4],[cx-4,-2]].map(([x0,d])=>{ const a=fi-d; if(a<0||a>5) return null; const s=a<1?2.4:a<2?3.8:a>4?2.8:4.4;
        return {x:x0+sin(a*1.3+x0)*2, y:gy-16-a*10, s}; }).filter(Boolean);
      A.push(L(G.dk,P=>CR.forEach(c=>P.cross(c.x,c.y,c.s,c.s*.78))),L(G.b,P=>CR.forEach(c=>P.cross(c.x-.3,c.y-.3,c.s*.8,c.s*.46))),
             L(G.lt,P=>CR.forEach(c=>{ P.rect(c.x-c.s*.8,c.y-c.s*.23-.3,c.s*.9,c.s*.3); P.rect(c.x-c.s*.23-.3,c.y-c.s*.8,c.s*.3,c.s*.9); })),
             L(G.hi,P=>CR.forEach(c=>P.circle(c.x-c.s*.55,c.y-c.s*.15,.55))));
      const SP=[]; for(let i=0;i<7;i++) SP.push({x:cx+(R()-.5)*38, y0:gy-6-R()*36, ph:i});
      A.push(L(G.hi,P=>SP.forEach(s=>{ const y=s.y0-fi*5, k=(fi+s.ph)%4; if(y<5||k===3) return; const l=k===1?2.8:1.6; P.star4(s.x,y,l,l,.6); }),{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:'#0c3020',L:A}; },

    pickup(fi,o){ const W=42,H=42,cx=21,cy=21, P5=pal5(o.cor||'#ffd23f',null), R=rng(97), SP=[]; for(let i=0;i<6;i++) SP.push({a:i/6*TAU+R()*.6, k:.85+R()*.3});
      const S={W,H,ax:cx,ay:cy,ground:false,L:[]}, A=S.L, at=(s,r)=>[cx+cos(s.a)*r*s.k, cy+sin(s.a)*r*s.k];
      if(fi===0) A.push(L(P5[2],P=>P.star4(cx,cy,7,7,1.5)),L(P5[0],P=>P.circle(cx,cy,1.8)));
      if(fi===1) A.push(L(P5[3],P=>P.star4(cx,cy,15,15,2.4)),L(P5[2],P=>P.ring(cx,cy,6.5,6.5,1.3)),L(P5[1],P=>P.star4(cx,cy,10.5,10.5,1.5)),L(P5[0],P=>P.circle(cx,cy,2.3)));
      if(fi===2) A.push(L(P5[3],P=>P.star4(cx,cy,9,9,1.7,Math.PI/4)),L(P5[1],P=>P.ring(cx,cy,10.5,10.5,1.3)),L(P5[0],P=>P.star4(cx,cy,5,5,1,Math.PI/4)),L(P5[1],P=>SP.forEach(s=>{ const [x,y]=at(s,13); P.star4(x,y,2.2,2.2,.6); })));
      if(fi===3) A.push(L(P5[2],P=>P.ring(cx,cy,14.5,14.5,1)),L(null,P=>SP.forEach(s=>{ const [x,y]=at(s,14.5); P.circle(x,y,2.2); })),L(P5[0],P=>SP.forEach(s=>{ const [x,y]=at(s,16); P.star4(x,y,2.8,2.8,.7); })));
      if(fi===4) A.push(L(P5[2],P=>SP.forEach(s=>{ const [x,y]=at(s,17.5); P.star4(x,y,1.9,1.9,.55); })));
      if(fi===5) A.push(L(P5[3],P=>SP.forEach((s,i)=>{ if(i%2) return; const [x,y]=at(s,18.5); P.circle(x,y,.75); })));
      return S; },
    // ---- estilo Cosmic Invasion (golpes que mandam longe / quique / corpo voando) ----
    // estrela de impacto GRANDE: amarela, chapada, contorno escuro, miolo branco; estoura em lascas
    impactCI(fi,o){ const W=104,H=96,cx=52,cy=48, Y=o.cor?pal5(o.cor):['#ffffff','#fffbd2','#ffe94a','#ffb21e','#e8661a'], G=starGeo(57,8,.62,-Math.PI/2+.2), G2=starGeo(91,8,.5,-Math.PI/2+.6);
      const sp=(GG,ro,ri)=>starPts(GG,cx,cy,ro,ri,.92);
      const S={W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[]}, A=S.L;
      if(fi===0){ A.push(L(Y[2],P=>P.poly(sp(G,18,8))),L(Y[1],P=>P.poly(sp(G,12,5.5))),L(Y[0],P=>P.circle(cx,cy,5))); }
      if(fi===1){ A.push(L(Y[4],P=>P.poly(sp(G2,40,15))),L(Y[3],P=>P.poly(sp(G,44,16))),L(Y[2],P=>P.poly(sp(G,34,13))),L(Y[1],P=>P.poly(sp(G,22,9))),L(Y[0],P=>P.poly(sp(G2,13,6)))); }
      if(fi===2){ A.push(L(Y[4],P=>P.poly(sp(G2,44,16))),L(Y[3],P=>P.poly(sp(G,47,17))),L(Y[2],P=>P.poly(sp(G,37,14))),L(Y[1],P=>P.poly(sp(G,25,10))),
                      L(null,P=>P.ell(cx,cy,9,8.2)),L(Y[0],P=>P.ring(cx,cy,10.5,9.6,2.2))); }
      if(fi===3){ A.push(L(Y[3],P=>G.forEach(q=>{ const r1=22, r2=46*q.k; P.poly([[cx+cos(q.a-.13)*r1,cy+sin(q.a-.13)*r1*.92],[cx+cos(q.a)*r2,cy+sin(q.a)*r2*.92],[cx+cos(q.a+.13)*r1,cy+sin(q.a+.13)*r1*.92]]); })),
                      L(Y[1],P=>G.forEach(q=>{ const r1=24, r2=38*q.k; P.poly([[cx+cos(q.a-.06)*r1,cy+sin(q.a-.06)*r1*.92],[cx+cos(q.a)*r2,cy+sin(q.a)*r2*.92],[cx+cos(q.a+.06)*r1,cy+sin(q.a+.06)*r1*.92]]); })),
                      L(Y[0],P=>P.ring(cx,cy,30,27.6,2,1.6))); }
      if(fi===4){ A.push(L(Y[3],P=>G.forEach(q=>{ const r=46*q.k+2, x=cx+cos(q.a)*r, y=cy+sin(q.a)*r*.92; P.poly([[x+cos(q.a)*5,y+sin(q.a)*5],[x+cos(q.a+1.8)*2.4,y+sin(q.a+1.8)*2.4],[x+cos(q.a-1.8)*2.4,y+sin(q.a-1.8)*2.4]]); })),
                      L(Y[2],P=>G2.forEach(q=>P.star4(cx+cos(q.a)*30,cy+sin(q.a)*27,3,3,.9)))); }
      if(fi===5){ A.push(L(Y[3],P=>G2.forEach((q,i)=>P.circle(cx+cos(q.a)*(36+i%3*3),cy+sin(q.a)*(33+i%3*3),i%2?1:1.4)))); }
      return S; },

    // linhas de velocidade (corpo voando / investida): âncora na frente do movimento, rastros pra trás (esquerda)
    speedLines(fi,o){ const W=96,H=48,fx=92,cy=24, R=rng(73), LN=[]; for(let i=0;i<9;i++) LN.push({y:cy+(i-4)*4.6+(R()-.5)*2.4, L:.45+R()*.55, o:R()*10, w:i%3?1.1:1.8});
      const T=o.cor?tones(o.cor):{hi:'#ffffff',lt:'#e8f2ff',b:'#b8cdea',dk:'#7d8fb8'}, sh=fi*7;
      return {W,H,ax:fx,ay:cy,ground:false,L:[
        L(T.b,P=>LN.forEach(l=>{ const x2=fx-l.o-sh*.4, x1=x2-60*l.L; if(x1<fx) P.taper(x2,l.y,Math.max(1,x1),l.y,l.w+.6,.3); }),{a:fi===3?.55:.85}),
        L(T.hi,P=>LN.forEach((l,i)=>{ if(i%2) return; const x2=fx-l.o-sh*.4-2, x1=x2-34*l.L; P.taper(x2,l.y,Math.max(1,x1),l.y,l.w*.6,.2); }),{a:fi===3?.5:1}),
      ]}; },

    // poeira de quique: anel achatado no chão + dois rolos de pó pros lados + lascas
    bounceDust(fi){ const W=112,H=40,cx=56,gy=34, t=fi/5, R=rng(19), PF=[];
      for(let i=0;i<10;i++) PF.push({s:i%2?1:-1, k:.25+R()*.75, rk:.6+R()*.6, hk:R()});
      const grow=fi<2?(.7+.3*fi):(1-(fi-1)*.17), spread=8+40*Math.pow(t,.6);
      const puffs=PF.map(p=>{ const r=(4+5.4*p.rk)*grow*(1-p.k*.35); return {x:cx+p.s*(6+p.k*spread), y:gy-r*.62-t*6*p.hk, r}; });
      const A=[];
      if(fi<=2) A.push(L(DUST[3],P=>P.ring(cx,gy-1,14+fi*16,3+fi*1.6,2.6-fi*.6,1.2)),L(DUST[1],P=>P.ring(cx,gy-1.6,12+fi*15,2.4+fi*1.4,1.2,.7)));
      A.push(...puffLayers(puffs));
      if(fi<=2) A.push(L(STONE.dk,P=>[[-1,.4],[1,.7],[-1,.9],[1,.3],[-1,.6],[1,1]].forEach(([s,k],i)=>{ const x=cx+s*(10+fi*14)*k*1.4, y=gy-6-fi*4*k-i%2*3+(fi===2?5:0); P.poly([[x,y-1.4],[x+1.6,y],[x,y+1.2],[x-1.4,y]]); })));
      if(fi>=3) A.push(L(null,P=>puffs.forEach((p,i)=>{ const R2=rng(i*5+fi); P.circle(p.x+(R2()-.5)*p.r,p.y-(R2()-.3)*p.r*.7,p.r*(fi===3?.25:fi===4?.45:.7)); })));
      return {W,H,ax:cx,ay:gy,ground:true,L:A}; },

    // rastro de corpo voando (opcional): arcos de vento curvos atrás do corpo girando
    bodyTrail(fi){ const W=80,H=64,cx=64,cy=32, a0=fi*.5;
      return {W,H,ax:cx,ay:cy,ground:false,L:[
        L('#c8d8f0',P=>{ for(let k=0;k<3;k++){ const r=16+k*6, a=a0+k*1.1; P.arcS(cx-8-k*10,cy,r,Math.PI*.55+a,Math.PI*1.3+a,2.6-k*.6); } },{a:.7}),
        L('#ffffff',P=>{ for(let k=0;k<2;k++){ const r=16+k*6, a=a0+k*1.1; P.arcS(cx-8-k*10,cy,r,Math.PI*.7+a,Math.PI*1.1+a,1.1); } },{a:fi===3?.5:.9}),
      ]}; },

    // ---- HERÓI (kit exclusivo; DESIGN-ELENCO 2.3) ----
    // Corte Lunar: meia-lua vermelha em pé correndo pela faixa (indo pra DIREITA). q0–3 = laço enquanto viaja, q4–5 = some.
    // Âncora no centro da lâmina; o motor solta no _tip do quadro 4 do spCorte (e do assist).
    heroi_corte(fi){ const W=72,H=88,cx=40,cy=44, C=['#ffffff','#ffe0da','#ff6a5a','#d8263c','#6e0c22'], ph=fi%4, fade=fi>=4?fi-3:0;
      const R=rng(29), ST=[]; for(let i=0;i<7;i++) ST.push({y:cy+(i-3)*10+(R()-.5)*4, L:14+R()*20, o:R()*8});
      const A=[];
      A.push(L(C[3],P=>ST.forEach((s,i)=>{ const x2=cx-10-((s.o+ph*5)%10), x1=x2-s.L*(1-fade*.3); P.taper(x2,s.y,Math.max(1,x1),s.y,i%2?2.2:3,.4); }),{a:.8,ol:false}));
      A.push(L(C[4],P=>P.ell(cx,cy,19-fade*2,40-fade*4)));
      A.push(L(C[3],P=>P.ell(cx+.5,cy,16-fade*2,36-fade*4)));
      A.push(L(C[2],P=>P.ell(cx+2,cy,12-fade*2,31-fade*4)));
      A.push(L(null,P=>P.ell(cx-11+ph*.6+fade*3,cy,16,39)));
      A.push(L(C[1],P=>P.ellS(cx+3,cy,11-fade*2,31-fade*4,2.4,-1.25,1.25)));
      A.push(L(C[0],P=>P.ellS(cx+4,cy,10-fade*2,27-fade*4,1.1,-.9,.9)));
      if(fi<4) A.push(L(C[0],P=>[[-.5,.3],[.2,-.6],[.6,.5]].forEach(([u,v],i)=>P.star4(cx+14+u*6,cy+v*30+((ph+i)%2)*3,3,3,.8))));
      if(fade) A.push(L(null,P=>{ const R2=rng(fi*13); for(let k=0;k<10;k++) P.circle(cx+(R2()-.3)*22,cy+(R2()-.5)*70,2+fade*1.8); }));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },

    // Mão de Trovão: estouro elétrico na palma (raios em zigue-zague, anel, faíscas). Âncora no centro (_hand do q4).
    heroi_trovao(fi){ const W=84,H=76,cx=42,cy=38, V=['#ffffff','#e0faff','#a8f0ff','#3ab4f0','#1a4aa0'];
      const grow=[.45,1,1,.85,.6,.35][fi], rays=[];
      for(let r=0;r<7;r++){ const R=rng(r*7+fi*3+1), a=r/7*TAU+.3+(R()-.5)*.4, pts=[[cx,cy]]; let ra=0;
        for(let k=1;k<=4;k++){ ra+=(8+R()*5)*grow; const j=(R()-.5)*9*grow; pts.push([cx+cos(a)*ra-sin(a)*j, cy+(sin(a)*ra+cos(a)*j)*.85]); } rays.push(pts); }
      const bolt=(P,w)=>rays.forEach((pts,ri)=>{ if(fi>=3&&(ri+fi)%3===0) return; for(let k=1;k<pts.length;k++) P.lineS(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1],w*(1-k*.16)); });
      const A=[];
      if(fi<=3) A.push(L(V[4],P=>P.ell(cx,cy,16*grow+4,13*grow+4),{a:.45,ol:false}));
      A.push(L(V[3],P=>bolt(P,3.4)),L(V[1],P=>bolt(P,1.6)));
      if(fi<=2) A.push(L(V[2],P=>P.circle(cx,cy,9*grow+2)),L(V[0],P=>P.circle(cx,cy,5*grow+1.4)));
      if(fi>=1&&fi<=3) A.push(L(V[2],P=>P.ring(cx,cy,14+fi*7,(14+fi*7)*.8,1.8,1.4)));
      if(fi>=3) A.push(L(V[1],P=>rays.forEach((pts,i)=>{ const q=pts[pts.length-1]; P.star4(q[0]+(i%2?2:-2),q[1],2.6,2.6,.7); })));
      return {W,H,ax:cx,ay:cy,ground:false,ol:fi<=3?'#0c1a3a':null,L:A}; },

    // Esfera Espiral Lunar (Supremo): q0–5 a esfera cresce girando nas mãos (partículas sendo puxadas pra dentro),
    // q6 estoura (flash), q7–9 onda de choque em anel se abrindo. Âncora no centro.
    heroi_esfera(fi){ const W=112,H=104,cx=56,cy=52, C=['#ffffff','#ffe0da','#ff7a6a','#e02a3e','#7a0c22'], A=[];
      if(fi<=5){ const r=5+fi*2.4, sp=fi*.9;
        A.push(L(C[4],P=>P.circle(cx,cy,r+5),{a:.55,ol:false}));
        A.push(L(C[3],P=>P.circle(cx,cy,r)),L(C[2],P=>P.circle(cx-r*.12,cy-r*.12,r*.74)));
        A.push(L(C[1],P=>{ for(let k=0;k<3;k++) for(let t=0;t<1;t+=.07){ const a=sp+k*TAU/3+t*TAU*1.15, rr=r*(1-t*.85); P.circle(cx+cos(a)*rr,cy+sin(a)*rr*.92,1.3*(1-t*.5)+.5); } }));
        A.push(L(C[0],P=>P.circle(cx-r*.15,cy-r*.15,r*.3+.6)));
        A.push(L(C[2],P=>{ const R=rng(5); for(let k=0;k<10;k++){ const a=R()*TAU+fi*.35, d=r+8+((R()*24+30-fi*6)%24); P.taper(cx+cos(a)*d,cy+sin(a)*d*.9,cx+cos(a)*(d-4),cy+sin(a)*(d-4)*.9,1.6,.4); } }));
      } else if(fi===6){ const G=starGeo(77,10,.6), sp=(ro,ri)=>starPts(G,cx,cy,ro,ri,.92);
        A.push(L(C[4],P=>P.poly(sp(46,18))),L(C[3],P=>P.poly(sp(38,15))),L(C[2],P=>P.poly(sp(28,12))),L(C[1],P=>P.circle(cx,cy,14)),L(C[0],P=>P.circle(cx,cy,9)));
      } else { const k=fi-6, rr=26+k*9, th=5-k*1.2;
        A.push(L(C[3],P=>P.ring(cx,cy,rr,rr*.86,th,th*.8)),L(C[1],P=>P.ring(cx,cy,rr-1,rr*.86-1,th*.4,th*.3)));
        A.push(L(null,P=>{ for(let j=0;j<12;j++){ if((j+k)%3) continue; const a=j/12*TAU+k*.3; P.circle(cx+cos(a)*rr,cy+sin(a)*rr*.86,3+k*1.6); } }));
        A.push(L(C[2],P=>{ const R=rng(41); for(let j=0;j<8;j++){ const a=R()*TAU, d=rr*.7+R()*10; P.star4(cx+cos(a)*d,cy+sin(a)*d*.86,2.4-k*.5,2.4-k*.5,.6); } }));
        if(k===1) A.push(L(C[2],P=>P.circle(cx,cy,10),{a:.6,ol:false}));
      }
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },

    // Passiva "Marcado pela Lua": lua vermelha pulsando acima da cabeça (Lua de Sangue: finalizador que cura). Âncora no centro.
    heroi_marca(fi){ const W=40,H=40,cx=20,cy=20, C=['#fff0ea','#ff6a5a','#d8263c','#6e0c22'], p=[0,1,.7,.45,.25,.1][fi], A=[];
      A.push(L(C[2],P=>P.ring(cx,cy,9+fi*1.8,9+fi*1.8,1.6-fi*.18),{a:1-fi/6,ol:false}));
      A.push(L(C[3],P=>P.circle(cx,cy,7+p)),L(C[2],P=>P.circle(cx,cy,6+p)),L(C[1],P=>P.circle(cx+1,cy-1,4.4+p*.6)));
      A.push(L(null,P=>P.circle(cx-3.4,cy-1.4,4.6)));
      A.push(L(C[0],P=>P.ellS(cx+.6,cy,5.6,6.2,.9,-1.1,1.1)));
      if(fi>=1&&fi<=3) A.push(L(C[0],P=>[0,1,2,3].forEach(k=>{ const a=k*TAU/4+fi*.4; P.star4(cx+cos(a)*(11+fi*2),cy+sin(a)*(11+fi*2),2.2,2.2,.6); })));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
  };

  const N={impact:5,impactBig:6,hitspark:4,dust:6,dustRun:4,acid:4,acidSplash:6,rock:4,rockBreak:6,hook:1,chain:1,bullet:2,muzzle:3,
    laserBeam:3,laserHit:4,whistle:6,stun:6,warnCircle:4,warnLane:4,levelup:8,heal:8,pickup:6,
    impactCI:6,speedLines:4,bounceDust:6,bodyTrail:4,
    heroi_corte:6,heroi_trovao:6,heroi_esfera:10,heroi_marca:6};
  // ---- FX do elenco: Kauã (kaua_*) e Graça (graca_*) — acrescentados sem mexer nos de cima ----
  Object.assign(KINDS,{
    // Berimbau Chamando: anéis de som achatados (2.5D) saindo do Kauã + notinhas. Âncora no centro (cabaça/quadril).
    kaua_onda(fi){ const W=200,H=110,cx=100,cy=55, C=['#fffbe6','#ffe9a0','#f2c230','#a8821a'], A=[], a=fi<4?1:fi===4?.75:.5;
      for(let k=2;k>=0;k--){ const r=14+fi*15-k*13; if(r<6) continue; const th=3-k*.7;
        A.push(L(C[3-k>0?3-k:1],P=>P.ring(cx,cy,r,r*.55,th+1,th*.8),{a}));
        A.push(L(C[k],P=>P.ring(cx,cy,r,r*.55,th*.6,th*.5),{a,ol:false}));
        A.push(L(null,P=>{ for(let j=0;j<12;j++){ if((j+fi+k)%4) continue; const an=j/12*TAU+k; P.circle(cx+cos(an)*r,cy+sin(an)*r*.55,2.2+fi*.3); } })); }
      const note=(P,x,y,s)=>{ P.ell(x,y,2.2*s,1.6*s,-.4); P.rect(x+1.6*s,y-7*s,1*s,7*s); P.poly([[x+1.6*s,y-7*s],[x+5*s,y-5*s],[x+5*s,y-3.6*s],[x+2.6*s,y-5*s]]); };
      if(fi>=1) A.push(L(C[2],P=>[0,1,2].forEach(j=>{ const an=-1.2+j*1.2+fi*.25, rr=20+fi*12; note(P,cx+cos(an)*rr,cy+sin(an)*rr*.5-fi*3,1.1); })),L(C[0],P=>[0,1,2].forEach(j=>{ const an=-1.2+j*1.2+fi*.25, rr=20+fi*12; P.circle(cx+cos(an)*rr-.6,cy+sin(an)*rr*.5-fi*3-.5,.7); })));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Parafuso Lunar: coluna em espiral vermelho-lua levantando do chão. Âncora no chão (pé).
    kaua_espiral(fi){ const W=90,H=150,cx=45,gy=146, C=['#ffe8e8','#ff6a6a','#b0203a','#5a0c22'], A=[];
      const rings=[0,1,2,3,4].map(k=>({y:gy-8-k*26, rx:14+k*5, ph:fi*TAU/4+k*.9}));
      A.push(L(C[3],P=>rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.32,3.4,r.ph+Math.PI,r.ph+TAU)),{a:.8}));
      A.push(L(C[2],P=>rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.32,3.6,r.ph,r.ph+Math.PI))));
      A.push(L(C[1],P=>rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.32,2,r.ph+.3,r.ph+Math.PI-.3)),{ol:false}));
      A.push(L(C[0],P=>{ rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.32,.8,r.ph+.9,r.ph+1.9)); P.star4(cx+cos(fi*1.6)*20,gy-60-fi*14,3,3,.7); },{ol:false}));
      A.push(...puffLayers([{x:cx-14,y:gy-3,r:5},{x:cx+14,y:gy-3,r:5},{x:cx,y:gy-2,r:4}].map(p=>({x:p.x+(p.x-cx)*fi*.3,y:p.y,r:p.r*(1-fi*.15)}))));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Desfibrilador: raio azul saindo das pás pra frente (desenhado pra DIREITA). Âncora na borda esquerda/centro.
    graca_raio(fi){ const W=90,H=44,cy=22, C=['#ffffff','#bff4ff','#4ac8f0','#1a5a9a'], R=rng(70+fi), pts=[[0,cy]];
      for(let x=10;x<=80;x+=10) pts.push([x,cy+(R()-.5)*(fi===3?8:18)]);
      const br=[]; for(let k=0;k<3;k++){ const i=2+Math.floor(R()*5), [x,y]=pts[i]; br.push([[x,y],[x+8+R()*6,y+(R()-.5)*20],[x+14+R()*8,y+(R()-.5)*26]]); }
      const zz=(P,w)=>{ for(let i=1;i<pts.length;i++) P.taper(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],w,w*.85); br.forEach(b=>{ P.taper(b[0][0],b[0][1],b[1][0],b[1][1],w*.6,w*.4); P.taper(b[1][0],b[1][1],b[2][0],b[2][1],w*.4,.3); }); };
      const a=fi===3?.6:1, A=[L(C[3],P=>zz(P,5.6),{a}),L(C[2],P=>zz(P,3.6),{a}),L(C[1],P=>zz(P,2),{a,ol:false}),L(C[0],P=>zz(P,.9),{ol:false})];
      if(fi<3) A.push(L(C[2],P=>P.circle(80,pts[8][1],6+fi*2)),L(C[1],P=>P.circle(80,pts[8][1],4+fi*1.5)),L(C[0],P=>P.star4(80,pts[8][1],8+fi*2,6+fi*2,1.4)));
      return {W,H,ax:0,ay:cy,ground:false,ol:fi===3?null:OL,L:A}; },
    // Adrenalina: caneta voando pro parceiro (desenhada pra DIREITA) com rastro. Âncora no centro.
    graca_seringa(fi){ const W=40,H=14,cx=24,cy=7, A=[];
      A.push(L('#ffd0b0',P=>P.taper(4,cy,cx-8,cy,.6,3.4),{a:fi?.5:.8,ol:false}));
      A.push(L('#8a1c18',P=>{ P.rect(cx-9,cy-3,18,6); }),L('#e8402a',P=>P.rect(cx-8.4,cy-2.4,17,4.4)),L('#ffb0a0',P=>P.rect(cx-8,cy-2.4,12,1.2)));
      A.push(L('#f2a224',P=>P.rect(cx+8,cy-2.6,4,5.2)),L('#c8ccd4',P=>P.rect(cx+12,cy-.5,4,1)),L('#ffffff',P=>{ P.rect(cx-4,cy-1.2,5,2.4); if(!fi) P.star4(cx+16,cy,3,3,.6); }));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Benzedura / Plantão: cruz verde grande subindo com brilhos e anel no chão. opts.cor tinge (vermelho-lua no Plantão). Âncora no chão.
    graca_cruz(fi,o){ const W=80,H=120,cx=40,gy=116, base=o.cor||'#34b848', C=['#ffffff',mix(base,'#ffffff',.6),base,mix(base,'#1c1233',.45)], up=fi*10, s=[.5,.8,1,1,.9,.7][fi], a=fi<4?1:fi===4?.7:.45, cy=gy-36-up, A=[];
      A.push(L(C[3],P=>P.ring(cx,gy-3,16+fi*4,5+fi,2.4),{a}),L(C[1],P=>P.ring(cx,gy-3,16+fi*4,5+fi,1),{a,ol:false}));
      A.push(L(C[3],P=>P.cross(cx,cy,15*s,9*s),{a}),L(C[2],P=>P.cross(cx,cy,13.4*s,7*s),{a}),L(C[1],P=>P.cross(cx-.8,cy-.8,11*s,4*s),{a,ol:false}),L(C[0],P=>P.rect(cx-2*s,cy-11*s,2.4*s,5*s),{a,ol:false}));
      A.push(L(C[1],P=>{ const R=rng(90); for(let j=0;j<7;j++){ const x=cx+(R()-.5)*60, y=gy-10-R()*80-up*1.2; if(y>4) P.star4(x,y,2+R()*2,2+R()*2,.5); } },{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Adrenalina no parceiro: pulso vermelho-laranja, linha de batimento e setas subindo. Âncora no chão.
    graca_adren(fi){ const W=90,H=110,cx=45,gy=106, C=['#fff4e0','#ffb04a','#e8402a','#6a1410'], A=[], a=fi<4?1:.55;
      A.push(L(C[3],P=>P.ring(cx,gy-4,18+fi*5,6+fi*1.4,2.6),{a}),L(C[1],P=>P.ring(cx,gy-4,18+fi*5,6+fi*1.4,1.2),{a,ol:false}));
      const ecg=[[-30,0],[-12,0],[-8,-4],[-4,0],[-1,10],[3,-22],[7,6],[10,0],[30,0]], ey=gy-62;
      A.push(L(C[2],P=>{ for(let i=1;i<ecg.length;i++){ if(i>2+fi*2) break; P.taper(cx+ecg[i-1][0],ey+ecg[i-1][1],cx+ecg[i][0],ey+ecg[i][1],2.4,2.4); } },{a}),L(C[0],P=>{ for(let i=1;i<ecg.length;i++){ if(i>2+fi*2) break; P.taper(cx+ecg[i-1][0],ey+ecg[i-1][1],cx+ecg[i][0],ey+ecg[i][1],.8,.8); } },{a,ol:false}));
      A.push(L(C[2],P=>[-24,0,24].forEach((dx,j)=>P.chevron(cx+dx,gy-20-((fi*8+j*12)%60),10,7,2.6)),{a}),L(C[1],P=>[-24,0,24].forEach((dx,j)=>P.chevron(cx+dx,gy-21-((fi*8+j*12)%60),7,5,1.2)),{a,ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Assist: maleta de cura girando no ar (projétil). Âncora no centro.
    graca_kit(fi){ const W=30,H=30,cx=15,cy=15, r=fi*TAU/8, c=cos(r), s=sin(r), T=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c], box=(w,h)=>[T(-w,-h),T(w,-h),T(w,h),T(-w,h)];
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[
        L('#3a3e50',P=>P.poly([T(-4,-9),T(4,-9),T(4,-7),T(-4,-7)])),
        L('#7a1418',P=>P.poly(box(10,7.6))),L('#d8343a',P=>P.poly(box(9.2,6.8))),L('#ff8a80',P=>P.poly([T(-9.2,-6.8),T(9.2,-6.8),T(9.2,-5.4),T(-9.2,-5.4)]),{ol:false}),
        L('#f0ece0',P=>{ P.poly([T(-1.4,-4.6),T(1.4,-4.6),T(1.4,4.6),T(-1.4,4.6)]); P.poly([T(-4.6,-1.4),T(4.6,-1.4),T(4.6,1.4),T(-4.6,1.4)]); },{ol:false}),
      ]}; },
  });
  Object.assign(N,{kaua_onda:6,kaua_espiral:4,graca_raio:4,graca_seringa:2,graca_cruz:6,graca_adren:6,graca_kit:4});
  // ---- FX do elenco: Biu Faísca (biu_*) e Tonho Machado (tonho_*) — acrescentados sem mexer nos de cima ----
  const BIUF={ember:['#fff6c0','#ffc040','#ff7a1a','#a02a08'], iron:['#c8ccd8','#7a7f8c','#4a4e5a','#262a34'], fl:['#ffffff','#ffe680','#ff9a2a','#c8401a'], blu:['#ffffff','#bfe8ff','#4aa0ff','#1a4aa0']};
  const TONF={bark:['#c89a60','#8a5a30','#5a3418','#2e1a0c'], wood:['#f4dcae','#d8b880','#a88a58','#6a5636'], leaf:['#b8e86a','#5aa83a','#2e6a2a','#143a18'], axe:['#f4f8fc','#9aa2ae','#566070','#2a303c'], red:['#ffd0b0','#ff5a3a','#b01a1a','#4a0808']};
  Object.assign(KINDS,{
    // Maçarico: cone de chama saindo do bico pra DIREITA (núcleo azul, língua laranja tremendo, fumaça na ponta). Âncora no bico (borda esquerda/centro). Laço de 4.
    biu_chama(fi){ const W=84,H=44,cy=22, C=BIUF.fl, B=BIUF.blu, R=rng(31+fi), A=[];
      const tongue=(len,w,jit)=>{ const pts=[[0,cy-w*.25]]; for(let k=1;k<=6;k++){ const t=k/6, x=len*t, hw=w*Math.sin(Math.PI*Math.min(1,t*1.15))*.5+1; pts.push([x,cy-hw+(R()-.5)*jit]); }
        pts.push([len+4,cy+(R()-.5)*jit]); for(let k=6;k>=1;k--){ const t=k/6, x=len*t, hw=w*Math.sin(Math.PI*Math.min(1,t*1.15))*.5+1; pts.push([x,cy+hw+(R()-.5)*jit]); } pts.push([0,cy+w*.25]); return pts; };
      const L1=tongue(64+fi%2*6,30,6), L2=tongue(52,20,4), L3=tongue(32,11,2), L4=tongue(14,6,0);
      A.push(L(C[3],P=>P.poly(L1)),L(C[2],P=>P.poly(L2),{ol:false}),L(C[1],P=>P.poly(L3),{ol:false}),L(B[2],P=>P.poly(L4),{ol:false}),L(B[1],P=>P.ell(5,cy,4,2.4),{ol:false}),L(B[0],P=>P.rect(1,cy-1,4,2),{ol:false}));
      A.push(L(C[1],P=>{ for(let j=0;j<5;j++){ const x=20+R()*50, y=cy+(R()-.5)*26; P.star4(x,y,1.6,1.6,.5); } },{ol:false}));
      A.push(...puffLayers([{x:70+fi*2,y:cy-6-fi,r:4},{x:76,y:cy+3,r:3.4}],['#d8d0d8','#9a909c','#6a6070','#443c4c'],{a:.7}));
      return {W,H,ax:0,ay:cy,ground:false,ol:OL,L:A}; },
    // Fagulhas de marretada: leque de riscos amarelo-brasa saindo do ponto de impacto pra cima. Âncora no centro.
    biu_faisca(fi){ const W=64,H=54,cx=32,cy=40, C=BIUF.ember, R=rng(17), A=[], t=fi/4, a=fi<3?1:fi===3?.75:.5;
      const rays=[]; for(let k=0;k<12;k++){ const an=-Math.PI*(.06+.88*R()), sp=.6+R()*.6; rays.push({an,r0:4+t*22*sp,r1:10+t*30*sp+(fi<2?6:0)}); }
      A.push(L(C[2],P=>rays.forEach(r=>P.taper(cx+cos(r.an)*r.r0,cy+sin(r.an)*r.r0+t*t*10,cx+cos(r.an)*r.r1,cy+sin(r.an)*r.r1+t*t*14,3,1.2)),{a}));
      A.push(L(C[0],P=>rays.forEach(r=>P.taper(cx+cos(r.an)*r.r0,cy+sin(r.an)*r.r0+t*t*10,cx+cos(r.an)*r.r1,cy+sin(r.an)*r.r1+t*t*14,1.4,.6)),{a,ol:false}));
      if(fi<2) A.push(L(C[2],P=>P.star4(cx,cy,14-fi*3,8-fi*2,2.4)),L(C[0],P=>P.star4(cx,cy,9-fi*2,5,1.2),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Onda sísmica com faísca: anel achatado no chão abrindo + cascalho pulando + fagulhas. Âncora no chão (centro).
    biu_onda(fi){ const W=170,H=70,cx=85,gy=58, C=BIUF.ember, S=STONE, R=rng(55), r=12+fi*13, a=fi<4?1:fi===4?.7:.45, A=[];
      A.push(L(S.dd,P=>P.ring(cx,gy,r,r*.3,5,2.4),{a}),L(C[2],P=>P.ring(cx,gy,r,r*.3,2.6,1.4),{a,ol:false}),L(C[0],P=>P.ring(cx,gy,r-1,r*.3-.4,1,.6),{a,ol:false}));
      const rk=[]; for(let k=0;k<9;k++){ const an=R()*TAU, d=r*(.7+R()*.35), h=sin(Math.PI*Math.min(1,fi/5))*(6+R()*12); rk.push({x:cx+cos(an)*d,y:gy+sin(an)*d*.3-h,s:1.6+R()*2}); }
      A.push(L(S.dk,P=>rk.forEach(q=>P.poly([[q.x-q.s,q.y],[q.x,q.y-q.s],[q.x+q.s,q.y+.4],[q.x,q.y+q.s]]))),L(S.lt,P=>rk.forEach(q=>P.rect(q.x-q.s*.4,q.y-q.s*.6,q.s*.6,q.s*.5)),{ol:false}));
      if(fi<4) A.push(L(C[1],P=>{ for(let k=0;k<10;k++){ const an=-Math.PI*(.05+.9*((k*.618)%1)), d=r*.8, L2=6+fi*3; P.taper(cx+cos(an)*d,gy-4+sin(an)*d*.5,cx+cos(an)*(d+L2),gy-4+sin(an)*(d+L2)*.5,1.6,.6); } },{a}));
      A.push(...puffLayers([{x:cx-r*.9,y:gy-3,r:4+fi*.6},{x:cx+r*.9,y:gy-3,r:4+fi*.6},{x:cx-r*.4,y:gy+2,r:3},{x:cx+r*.4,y:gy+2,r:3}],DUST,{a}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Chuva de faíscas: sobe um chafariz de fagulhas da marreta e elas chovem na área (atordoa). Âncora no chão (centro).
    biu_chuva(fi){ const W=230,H=150,cx=115,gy=144, C=BIUF.ember, R=rng(77), A=[], a=fi<6?1:.6;
      const sp=[]; for(let k=0;k<26;k++){ const vx=(R()-.5)*190, vz=150+R()*70, t=(fi+1)/8*1.1, x=cx+vx*t*.6, y=gy-8-(vz*t-150*t*t)*.75; if(y<gy-2) sp.push({x,y,vx,vy:-(vz-300*t)}); }
      A.push(L(C[2],P=>sp.forEach(s=>{ const n=Math.hypot(s.vx,s.vy)||1; P.taper(s.x-s.vx/n*9,s.y-s.vy/n*9*.75,s.x,s.y,1.2,3); }),{a}));
      A.push(L(C[0],P=>sp.forEach(s=>P.circle(s.x,s.y,1.3)),{a,ol:false}),L(C[0],P=>sp.forEach((s,k)=>k%3||P.star4(s.x,s.y,2.6,2.6,.6)),{a,ol:false}));
      if(fi>=3) A.push(L(C[2],P=>{ for(let k=0;k<12;k++){ const x=cx+(R()-.5)*200; P.ell(x,gy-1,2.4,.9); } },{a:.8}),L(C[0],P=>{ for(let k=0;k<12;k++){ const x=cx+(rng(91+k)()-.5)*200; P.rect(x-.6,gy-1.4,1.2,.8); } },{ol:false}));
      if(fi<2) A.push(L(C[2],P=>P.star4(cx,gy-6,20,12,3)),L(C[0],P=>P.star4(cx,gy-6,12,7,1.4),{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Portão de ferro: grade sobe do chão soldada (pontos de solda brilhando); o último quadro é a grade pronta (o motor segura). Âncora no chão (centro).
    biu_portao(fi){ const W=56,H=96,cx=28,gy=92, I=BIUF.iron, C=BIUF.blu, hk=[.22,.5,.8,1,1,1][fi], top=gy-80*hk, A=[];
      const bars=[-18,-9,0,9,18];
      A.push(L(I[3],P=>{ bars.forEach(x=>{ P.rect(cx+x-2.2,top,4.4,gy-top); P.poly([[cx+x-3,top+1],[cx+x,top-6],[cx+x+3,top+1]]); }); [top+8,gy-10].forEach(y=>P.rect(cx-22,y-2.4,44,4.8)); if(hk>.6) P.rect(cx-22,(top+gy)/2-2,44,4); }));
      A.push(L(I[2],P=>{ bars.forEach(x=>P.rect(cx+x-1.4,top,2.8,gy-top)); [top+8,gy-10].forEach(y=>P.rect(cx-21,y-1.6,42,3.2)); if(hk>.6) P.rect(cx-21,(top+gy)/2-1.4,42,2.8); },{ol:false}));
      A.push(L(I[1],P=>{ bars.forEach(x=>{ P.rect(cx+x-1.4,top,1.2,gy-top); P.poly([[cx+x-1.6,top],[cx+x,top-4.4],[cx+x+.4,top]]); }); [top+8,gy-10].forEach(y=>P.rect(cx-21,y-1.6,42,1)); },{ol:false}));
      A.push(L(I[0],P=>{ bars.forEach(x=>P.rect(cx+x-1,top+2,.6,6)); },{ol:false}));
      if(hk>.6) A.push(L(I[2],P=>{ for(let k=0;k<4;k++){ const x0=cx-18+k*9, ym=(top+gy)/2; P.taper(x0,ym-12,x0+9,ym+12,1.6,1.6); } }));
      if(fi>=1&&fi<=4){ const pts=[[cx-9,gy-10],[cx+9,top+8],[cx,(top+gy)/2],[cx+18,gy-10]].slice(0,fi);
        A.push(L(C[2],P=>pts.forEach(([x,y])=>P.circle(x,y,3.4)),{ol:false}),L(C[1],P=>pts.forEach(([x,y])=>P.star4(x,y,5,5,1)),{ol:false}),L(C[0],P=>pts.forEach(([x,y])=>P.circle(x,y,1.2)),{ol:false})); }
      if(fi<3) A.push(...puffLayers([{x:cx-16,y:gy-2,r:4},{x:cx+16,y:gy-2,r:4},{x:cx,y:gy,r:3}]));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Forja Rubra: brasas subindo em volta da marreta incandescente (overlay em laço, ancorado na ponta da ferramenta). Âncora no centro.
    biu_brasa(fi){ const W=44,H=56,cx=22,cy=34, C=BIUF.ember, R=rng(23), A=[];
      A.push(L(C[2],P=>P.ring(cx,cy,13+fi%2,13+fi%2,2),{a:.6,ol:false}),L(C[1],P=>P.ring(cx,cy,10,10,1.2),{a:.6,ol:false}));
      const pt=[]; for(let k=0;k<10;k++){ const x=cx+(R()-.5)*30, y0=cy+10-R()*30, y=y0-((fi*7+k*5)%30); pt.push({x:x+sin(fi+k)*2,y,s:.8+R()*1.4}); }
      A.push(L(C[1],P=>pt.forEach(q=>P.rect(q.x-q.s,q.y-q.s,q.s*2,q.s*2))),L(C[0],P=>pt.forEach(q=>P.rect(q.x-q.s*.5,q.y-q.s*.5,q.s,q.s)),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },

    // Machado voador (bumerangue): machado girando com arco de vento. Desenhado indo pra DIREITA. Âncora no centro. Laço de 8.
    tonho_machado(fi){ const W=50,H=50,cx=25,cy=25, X=TONF.axe, Wd=TONF.bark, r=fi*TAU/8, c=cos(r), s=sin(r), T=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c], A=[];
      A.push(L('#e8f4ff',P=>P.arcS(cx,cy,18,r+Math.PI*.9,r+Math.PI*1.7,3),{a:.55,ol:false}),L('#ffffff',P=>P.arcS(cx,cy,18,r+Math.PI*1.4,r+Math.PI*1.7,1.4),{a:.8,ol:false}));
      A.push(L(Wd[3],P=>P.poly([T(-16,-2.2),T(10,-2.2),T(10,2.2),T(-16,2.2)])),L(Wd[1],P=>P.poly([T(-16,-1.4),T(10,-1.4),T(10,.6),T(-16,.6)]),{ol:false}),L('#202026',P=>P.poly([T(-16,-2.2),T(-10,-2.2),T(-10,2.2),T(-16,2.2)]),{ol:false}));
      A.push(L(X[3],P=>P.poly([T(6,-4),T(13,-4),T(16,6),T(18,15),T(4,15),T(7,6)])),L(X[1],P=>P.poly([T(7.2,-3),T(12,-3),T(14.6,6),T(16.4,13.4),T(5.6,13.4),T(8,6)]),{ol:false}),L(X[0],P=>P.poly([T(5,12),T(17.4,12),T(17.6,14.4),T(4.6,14.4)]),{ol:false}),L(X[2],P=>P.poly([T(7.2,-3),T(9,-3),T(7.4,13.4),T(5.6,13.4)]),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Tora rolando: tora vista de topo (anéis + casca) girando, com poeira atrás. Âncora no chão (centro). Laço de 8; desenhada indo pra DIREITA.
    tonho_tora(fi){ const W=44,H=36,cx=24,gy=34,cy=gy-13,rr=13, B=TONF.bark, Wd=TONF.wood, r=fi*TAU/8, A=[];
      A.push(L(B[3],P=>P.circle(cx,cy,rr+.6)),L(B[2],P=>P.circle(cx,cy,rr-.4),{ol:false}),L(B[1],P=>{ for(let k=0;k<8;k++){ const an=r+k*TAU/8; P.taper(cx+cos(an)*(rr-2.4),cy+sin(an)*(rr-2.4),cx+cos(an+.25)*(rr-.6),cy+sin(an+.25)*(rr-.6),1.6,.8); } },{ol:false}));
      A.push(L(Wd[2],P=>P.circle(cx,cy,rr-3.4),{ol:false}),L(Wd[1],P=>P.circle(cx-.6,cy-.6,rr-4.6),{ol:false}),L(Wd[2],P=>{ P.ring(cx,cy,5.4,5.4,.8); P.ring(cx,cy,2.6,2.6,.7); },{ol:false}),L(Wd[3],P=>{ P.taper(cx,cy,cx+cos(r)*7.6,cy+sin(r)*7.6,1,.4); P.circle(cx,cy,.9); },{ol:false}));
      A.push(L(B[1],P=>{ const an=r+2.2; P.taper(cx+cos(an)*rr,cy+sin(an)*rr,cx+cos(an)*(rr+5),cy+sin(an)*(rr+5),3,1.6); }));
      A.push(...puffLayers([{x:cx-15,y:gy-3,r:3.4+fi%2},{x:cx-22,y:gy-5,r:2.6}],DUST,{a:.8}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // "MADEIRA!": árvore da mata cai pra DIREITA pela faixa (pé na âncora), bate no chão levantando folha e poeira. Âncora no chão (base do tronco).
    tonho_arvore(fi){ const W=280,H=170,bx=24,gy=164, B=TONF.bark, Lf=TONF.leaf, R=rng(41), ang=[0,3,10,24,48,78,90,90][fi]*Math.PI/180, c=cos(ang), s=sin(ang), A=[];
      const P2=(along,side)=>[bx+along*s+side*c, gy-along*c+side*s]; // along = ao longo do tronco (pra cima), side = lado
      const trunk=(w0,w1,len)=>[P2(0,-w0),P2(len,-w1),P2(len,w1),P2(0,w0)];
      const crown=[[150,0,26],[136,-16,18],[136,16,18],[166,-8,16],[160,14,15],[124,0,16]];
      const canopy=(P,k,dx,dy)=>crown.forEach(([a,sd,r])=>{ const [x,y]=P2(a,sd); P.ell(x+dx,y+dy,r*k,r*k*.82); });
      A.push(L(B[3],P=>{ P.poly(trunk(8,5,140)); const [x,y]=P2(80,0), [x2,y2]=P2(98,22); P.taper(x,y,x2,y2,4,2); }),L(B[2],P=>P.poly(trunk(6.6,4,140)),{ol:false}),L(B[1],P=>P.poly([P2(0,-6.6),P2(140,-4),P2(140,-1),P2(0,-2)]),{ol:false}),
        L(B[3],P=>{ for(let k=1;k<9;k++){ const [x,y]=P2(k*15,-2), [x2,y2]=P2(k*15+6,1); P.taper(x,y,x2,y2,1,1); } },{ol:false}));
      A.push(L(Lf[3],P=>canopy(P,1.06,0,1)),L(Lf[2],P=>canopy(P,.96,0,0),{ol:false}),L(Lf[1],P=>canopy(P,.66,-2,-3),{ol:false}),L(Lf[0],P=>crown.forEach(([a,sd,r])=>{ const [x,y]=P2(a,sd); P.ell(x-r*.35,y-r*.35,r*.22,r*.16); }),{ol:false}));
      A.push(L(B[3],P=>{ P.poly([[bx-10,gy],[bx+10,gy],[bx+8,gy-8],[bx-8,gy-8]]); }),L(TONF.wood[1],P=>P.ell(bx,gy-8,8,2.4),{ol:false}));
      if(fi>=5){ const tip=P2(160,0); A.push(...puffLayers([0,1,2,3,4,5,6].map(k=>({x:bx+40+k*30+(fi-5)*k*3,y:gy-4,r:6+(k%3)*2+(fi-5)*1.4})),DUST,{a:fi===7?.6:1}));
        A.push(L(Lf[2],P=>{ for(let k=0;k<14;k++){ const x=tip[0]-60+R()*120, y=gy-20-R()*50-(fi-5)*8; P.ell(x,y,2.4,1.2,R()*3); } }),L(Lf[0],P=>{ for(let k=0;k<6;k++) P.rect(tip[0]-50+R()*100,gy-30-R()*40,1.2,.8); },{ol:false})); }
      if(fi===1||fi===2) A.push(L(TONF.wood[0],P=>{ for(let k=0;k<6;k++) P.rect(bx+6+R()*14,gy-14-R()*14,2.2,1.2); }));
      return {W,H,ax:bx,ay:gy,ground:true,ol:OL,L:A}; },
    // Serragem da motosserra: jato de lascas e pó saindo pra DIREITA/cima do sabre. Âncora na borda esquerda/centro.
    tonho_serragem(fi){ const W=80,H=56,cy=36, Wd=TONF.wood, R=rng(13+fi), A=[], a=fi<4?1:.6;
      const ch=[]; for(let k=0;k<22;k++){ const an=-.2-R()*1.2, d=6+R()*60*(.4+fi*.12); ch.push({x:cos(an)*d,y:cy+sin(an)*d+(d*d)/600*10,s:.8+R()*1.6}); }
      A.push(L(Wd[3],P=>ch.forEach(q=>P.rect(q.x-q.s,q.y-q.s*.6,q.s*2,q.s*1.2)),{a}),L(Wd[1],P=>ch.forEach(q=>P.rect(q.x-q.s*.6,q.y-q.s*.4,q.s*1.2,q.s*.8)),{a,ol:false}),L(Wd[0],P=>ch.forEach((q,k)=>k%3||P.rect(q.x-.4,q.y-.4,.8,.8)),{a,ol:false}));
      A.push(...puffLayers([{x:14+fi*4,y:cy-4-fi,r:4+fi*.6},{x:24+fi*6,y:cy-12-fi*2,r:3+fi*.5}],['#f4e8d0','#d8c8a8','#a89878','#6a5a48'],{a:.8}));
      return {W,H,ax:0,ay:cy,ground:false,ol:OL,L:A}; },
    // Racha-tora: rachadura corre pra DIREITA no chão, pedras e lascas pulando na frente dela. Âncora no chão (borda esquerda).
    tonho_racha(fi){ const W=190,H=48,gy=40, S=STONE, R=rng(61), len=30+fi*30, A=[], pts=[[0,gy]];
      for(let x=10;x<=170;x+=10){ if(x>len) break; pts.push([x,gy+(R()-.5)*5]); }
      const crack=(P,w)=>{ for(let i=1;i<pts.length;i++) P.taper(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],w*(1-i/24),w*(1-(i+1)/24)); };
      A.push(L(S.lt,P=>crack(P,6)),L(S.dd,P=>crack(P,3.4),{ol:false}),L('#0c0814',P=>crack(P,1.4),{ol:false}));
      const fx2=pts[pts.length-1][0];
      if(fi<5){ const rk=[0,1,2,3,4].map(k=>({x:fx2-6+k*4+R()*4,y:gy-6-R()*18,s:1.6+R()*2}));
        A.push(L(S.dk,P=>rk.forEach(q=>P.poly([[q.x-q.s,q.y],[q.x,q.y-q.s],[q.x+q.s,q.y],[q.x,q.y+q.s]]))),L(S.hi,P=>rk.forEach(q=>P.rect(q.x-q.s*.3,q.y-q.s*.6,q.s*.5,q.s*.4)),{ol:false}));
        A.push(...puffLayers([{x:fx2,y:gy-3,r:5},{x:fx2-8,y:gy-2,r:3.4}])); }
      return {W,H,ax:0,ay:gy,ground:true,ol:OL,L:A}; },
    // Fúria do Mato: aura vermelha em labaredas com folhas girando em volta (overlay em laço). Âncora no chão (pé).
    tonho_furia(fi){ const W=90,H=130,cx=45,gy=126, C=TONF.red, Lf=TONF.leaf, R=rng(5), A=[];
      const flm=(k,sc)=>{ const pts=[]; for(let j=0;j<=10;j++){ const t=j/10, x=cx-30*sc+60*sc*t, h=(50+30*sin(t*Math.PI))*sc*(.8+.25*sin(fi*1.7+j*2.3+k)); pts.push([x,gy-6-h*(j%2?1:.7)]); } return [[cx+30*sc,gy-4]].concat(pts.reverse(),[[cx-30*sc,gy-4]]); };
      A.push(L(C[3],P=>P.poly(flm(0,1.05)),{a:.5}),L(C[2],P=>P.poly(flm(1,.9)),{a:.45,ol:false}),L(C[1],P=>P.poly(flm(2,.6)),{a:.4,ol:false}));
      A.push(L(Lf[3],P=>{ for(let k=0;k<5;k++){ const an=fi*TAU/4/2+k*TAU/5, x=cx+cos(an)*30, y=gy-40-k*12+sin(an)*6; P.ell(x,y,3.6,1.8,an); } }),L(Lf[1],P=>{ for(let k=0;k<5;k++){ const an=fi*TAU/4/2+k*TAU/5, x=cx+cos(an)*30, y=gy-40-k*12+sin(an)*6; P.ell(x-.4,y-.4,2.4,1,an); } },{ol:false}));
      A.push(L(C[3],P=>P.ring(cx,gy-2,28,7,2.2),{a:.8}),L(C[1],P=>P.ring(cx,gy-2,28,7,.9),{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Machadada giratória: tornado de vento em anéis achatados com lascas e folhas girando (laço). Âncora no chão (pé).
    tonho_giro(fi){ const W=120,H=110,cx=60,gy=104, Wd=TONF.wood, Lf=TONF.leaf, A=[], rings=[0,1,2,3].map(k=>({y:gy-8-k*22, rx:36+k*6, ph:fi*TAU/4+k*1.1}));
      A.push(L('#c8d8ee',P=>rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.28,3,r.ph,r.ph+Math.PI*1.1)),{a:.7}));
      A.push(L('#ffffff',P=>rings.forEach(r=>P.ellS(cx,r.y,r.rx,r.rx*.28,1.2,r.ph+.4,r.ph+Math.PI*.8)),{a:.85,ol:false}));
      A.push(L(Wd[2],P=>rings.forEach((r,k)=>{ const an=r.ph+Math.PI*1.1; P.rect(cx+cos(an)*r.rx-1.4,r.y+sin(an)*r.rx*.28-1,2.8,1.6); })),L(Lf[2],P=>rings.forEach((r,k)=>{ const an=r.ph+.2; P.ell(cx+cos(an)*r.rx,r.y+sin(an)*r.rx*.28,2.6,1.3,an); })));
      A.push(...puffLayers([{x:cx-30,y:gy-3,r:4},{x:cx+30,y:gy-3,r:4}].map(p=>({x:p.x+sin(fi*1.6)*3,y:p.y,r:p.r})),DUST,{a:.8}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
  });
  Object.assign(N,{biu_chama:4,biu_faisca:5,biu_onda:6,biu_chuva:8,biu_portao:6,biu_brasa:4,tonho_machado:8,tonho_tora:8,tonho_arvore:8,tonho_serragem:6,tonho_racha:6,tonho_furia:4,tonho_giro:4});
  // ---- FX do elenco: Dona Socorro (socorro_*) — bloco acrescentado sem mexer nos de cima ----
  // Terra/taipa/cimento em 4 tons (luz de cima-esquerda) + pedra (STONE). Âncora no chão = ponto de contato.
  const TERRA=['#e8c89a','#b8865a','#7a5238','#43281e'], TAIPA=['#e0a874','#b06a40','#7a3e26','#401c14'], CIM=['#f4efe4','#cfc6b4','#968c7c','#5e5648'], POE=TERRA.map(c=>mix(c,'#d8ccb8',.4));
  Object.assign(KINDS,{
    // Pilão curto / soco no chão: anel de choque achatado + pedras subindo + rachas curtas. Âncora no chão.
    socorro_pilao(fi){ const W=130,H=80,cx=65,gy=70, A=[], R=rng(301), rx=14+fi*11, a=fi<4?1:fi===4?.7:.4;
      A.push(L(TERRA[3],P=>P.ring(cx,gy-2,rx,rx*.28,4-fi*.4,2),{a}),L(TERRA[1],P=>P.ring(cx,gy-2,rx,rx*.28,1.6,.8),{a,ol:false}));
      if(fi<4) A.push(L(TERRA[3],P=>{ for(let k=0;k<5;k++){ const an=Math.PI+k*Math.PI/4+(R()-.5)*.3, l=10+fi*8+R()*6; P.taper(cx,gy,cx+cos(an)*l,gy+sin(an)*l*.3+3,2.4,.4); } }));
      const rk=[[-14,-1],[10,-1.4],[-4,-1.8],[18,-.8],[-22,-.6],[3,-1.2]];
      [[TERRA[3],1.2],[TERRA[2],1],[TERRA[1],.7],[TERRA[0],.35]].forEach(([c,s],j)=>A.push(L(c,P=>rk.forEach(([vx,vy],k)=>{ const x=cx+vx*(1+fi*.9), y=gy-6+vy*fi*14+fi*fi*3.2*(fi/5); if(y<gy+2) P.ell(x-(j?.4:0),y-(j?.4:0),(3.2-k*.3)*s,(2.6-k*.25)*s); }),j?{ol:false}:{})));
      A.push(...puffLayers([{x:cx-18-fi*5,y:gy-4,r:5+fi},{x:cx+18+fi*5,y:gy-4,r:5+fi},{x:cx,y:gy-6-fi*2,r:4+fi*.6}].map(p=>({x:p.x,y:p.y,r:p.r*(fi<5?1:.6)})),POE,{a}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Pilão (carga) / assist: onda de terra que corre a faixa pra DIREITA (crista de pedras + rastro de racha). Âncora no chão, borda esquerda.
    socorro_onda(fi){ const W=280,H=110,x0=8,gy=80, A=[], R=rng(320+fi), cx=x0+18+fi*40, a=fi<5?1:.6;
      A.push(L(TERRA[3],P=>{ P.taper(x0,gy-1,cx-6,gy-1,1.2,3.4); for(let k=0;k<6;k++){ const x=x0+(cx-x0)*k/6+R()*6; P.taper(x,gy-1,x+6+R()*5,gy-1+(R()-.5)*4,1.6,.3); } },{a}));
      const crest=(s0,dy)=>P=>{ const s=s0*1.6; P.poly([[cx-26*s,gy],[cx-16*s,gy-10*s+dy],[cx-6*s,gy-22*s+dy],[cx+4*s,gy-30*s+dy],[cx+12*s,gy-18*s+dy],[cx+22*s,gy-6*s+dy],[cx+30*s,gy]]); };
      A.push(L(TERRA[3],crest(1,0)),L(TERRA[2],crest(.86,1)),L(TERRA[1],crest(.62,2),{ol:false}),L(TERRA[0],P=>P.poly([[cx-8,gy-26],[cx+4,gy-40],[cx+10,gy-30]]),{ol:false}));
      const ch=[[-14,-54,5],[8,-64,4.4],[22,-44,4],[-28,-32,3.4],[0,-74,3]];
      A.push(L(STONE.dd,P=>ch.forEach(([dx,dy,r])=>P.poly([[cx+dx-r,gy+dy],[cx+dx,gy+dy-r*1.2],[cx+dx+r,gy+dy-r*.2],[cx+dx+r*.4,gy+dy+r]]))),L(STONE.b,P=>ch.forEach(([dx,dy,r])=>P.poly([[cx+dx-r*.6,gy+dy],[cx+dx,gy+dy-r*.9],[cx+dx+r*.6,gy+dy-r*.1],[cx+dx+r*.2,gy+dy+r*.6]])),{ol:false}),L(STONE.hi,P=>ch.forEach(([dx,dy,r])=>P.rect(cx+dx-r*.4,gy+dy-r*.6,r*.6,r*.4)),{ol:false}));
      A.push(...puffLayers([{x:cx-30,y:gy-4,r:7},{x:cx-44,y:gy-3,r:5},{x:cx+28,y:gy-3,r:4}],POE,{a}));
      return {W,H,ax:x0,ay:gy,ground:true,ol:OL,L:A}; },
    // Racha o chão: rachaduras abrindo em leque achatado + poeira; quadro 5 = zona que fica (o motor segura). Âncora no chão.
    socorro_racha(fi){ const W=150,H=56,cx=75,gy=36, A=[], s=[.35,.7,1,1,1,1][fi], R=rng(340);
      const cr=[]; for(let k=0;k<9;k++){ const an=k/9*TAU+R()*.3, l=(26+R()*30)*s, m=.4+R()*.3, j=(R()-.5)*10; cr.push([an,l,m,j]); }
      const draw=w=>P=>cr.forEach(([an,l,m,j])=>{ const mx=cx+cos(an)*l*m+j*.3, my=gy+sin(an)*l*m*.3, ex=cx+cos(an)*l, ey=gy+sin(an)*l*.3; P.taper(cx,gy,mx,my,w,w*.7); P.taper(mx,my,ex,ey,w*.7,.3); });
      A.push(L(TERRA[2],P=>P.ell(cx,gy,46*s,13*s),{a:.7,ol:false}),L(TERRA[3],draw(5)),L('#140a10',draw(2.6),{ol:false}),L(TERRA[1],P=>cr.forEach(([an,l,m])=>{ const ex=cx+cos(an)*l, ey=gy+sin(an)*l*.3; P.ell(ex,ey-1,2.6,1.4); })));
      if(fi>=4) A.push(L('#c8501a',draw(.7),{a:.6,ol:false}));
      if(fi<4) A.push(...puffLayers([{x:cx-20*s,y:gy-4,r:6},{x:cx+22*s,y:gy-3,r:6},{x:cx,y:gy-8,r:7*s}].map(p=>({x:p.x,y:p.y-fi*2,r:p.r*(1-fi*.12)})),POE));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Muro de Taipa: pau-a-pique subindo do chão em 2.5D (frente, topo, lado) com poeira; quadro 5 = de pé (o motor segura). Âncora no chão (meio do muro).
    socorro_muro(fi){ const W=110,H=130,cx=52,gy=124, h=[12,36,66,90,100,96][fi], w=26, d=9, A=[], top=gy-h;
      const front=[[cx-w,gy],[cx-w,top],[cx+w,top],[cx+w,gy]], tp=[[cx-w,top],[cx-w+d,top-d*.6],[cx+w+d,top-d*.6],[cx+w,top]], sd=[[cx+w,gy],[cx+w,top],[cx+w+d,top-d*.6],[cx+w+d,gy-d*.6]];
      A.push(L(TAIPA[3],P=>P.poly(sd)),L(TAIPA[1],P=>P.poly(front)),L(TAIPA[0],P=>P.poly(tp),{ol:false}));
      A.push(L(TAIPA[2],P=>{ P.poly([[cx-w,gy],[cx-w,top],[cx-w+7,top],[cx-w+6,gy]]); P.poly([[cx-w,gy-4],[cx+w,gy-6],[cx+w,gy],[cx-w,gy]]); },{ol:false}));
      const br=[[cx-4,Math.max(top+10,gy-h*.62)],[cx+12,Math.max(top+8,gy-h*.62)+4],[cx+14,Math.max(top+8,gy-h*.62)+22],[cx-2,Math.max(top+10,gy-h*.62)+26]]; // reboco caído: aparece a trama de pau
      if(h>40) A.push(L(TAIPA[3],P=>P.poly(br)),L('#8a6234',P=>{ for(let x=cx-2;x<cx+14;x+=5) P.rect(x,br[0][1]+1,1.6,24); for(let y=br[0][1]+5;y<br[0][1]+24;y+=6) P.rect(cx-3,y,17,1.4); },{ol:false}));
      A.push(L('#5a3a1e',P=>{ for(let x=cx-w+3;x<cx+w-2;x+=12) P.rect(x,top-2,2.4,4); },{ol:false}));
      A.push(L(TAIPA[3],P=>{ const R=rng(360); for(let k=0;k<7;k++){ const x=cx-w+4+R()*(2*w-8), y=top+4+R()*Math.max(1,h-10); P.rect(x,y,3+R()*3,1); } },{ol:false}));
      if(fi<5) A.push(...puffLayers([{x:cx-w-4,y:gy-3,r:6-fi*.6},{x:cx+w+6,y:gy-3,r:6-fi*.6},{x:cx,y:gy-2,r:5}],POE));
      if(fi<4) A.push(L(STONE.b,P=>[[-12,-1],[14,-1.2],[2,-1.6]].forEach(([vx,vy])=>P.rect(cx+vx*(1+fi*.5),top-4+vy*fi*6+fi*fi*1.5,2.4,2.2))));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Tijolo de adobe voando (muro quebrado): projétil girando, desenhado pra DIREITA. Âncora no centro.
    socorro_tijolo(fi){ const W=24,H=24,cx=12,cy=12, r=fi*TAU/8, c=cos(r), s=sin(r), T=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c], box=(w,h,ox=0,oy=0)=>[T(-w+ox,-h+oy),T(w+ox,-h+oy),T(w+ox,h+oy),T(-w+ox,h+oy)];
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[
        L(TAIPA[3],P=>P.poly(box(7,4.2))),L(TAIPA[1],P=>P.poly(box(6.4,3.6))),L(TAIPA[0],P=>P.poly(box(6.4,1,0,-2.6)),{ol:false}),L(TAIPA[2],P=>{ P.poly(box(1.4,1,-2,1)); P.poly(box(1,.8,3,-.4)); },{ol:false}),
      ]}; },
    // Terremoto: 3 ondas concêntricas achatadas (2.5D) saindo em sequência, pedras pulando. Âncora no chão.
    socorro_terremoto(fi){ const W=320,H=100,cx=160,gy=80, A=[], R=rng(380+fi);
      [0,2,4].forEach((st,k)=>{ const t=fi-st+1; if(t<=0||t>4) return; const rx=30+t*34, a=t<3?1:.55, th=5-t*.6;
        A.push(L(TERRA[3],P=>P.ring(cx,gy,rx,rx*.24,th+2,th*.6+1),{a}),L(TERRA[1],P=>P.ring(cx,gy-1,rx,rx*.24,th*.6,th*.3),{a,ol:false}));
        A.push(L(STONE.b,P=>{ for(let j=0;j<10;j++){ const an=j/10*TAU+k, x=cx+cos(an)*rx, y=gy+sin(an)*rx*.24-6-R()*8; P.rect(x-1.4,y,2.8,2.4); } },{a})); });
      A.push(L(TERRA[3],P=>{ for(let k=0;k<8;k++){ const an=k/8*TAU, l=20+fi*10; P.taper(cx,gy,cx+cos(an)*l,gy+sin(an)*l*.24,3,.3); } },{a:.8}),L('#140a10',P=>{ for(let k=0;k<8;k++){ const an=k/8*TAU, l=16+fi*9; P.taper(cx,gy,cx+cos(an)*l,gy+sin(an)*l*.24,1.2,.2); } },{ol:false}));
      if(fi<3) A.push(...puffLayers([{x:cx-16,y:gy-4,r:8},{x:cx+16,y:gy-4,r:8},{x:cx,y:gy-8,r:9}].map(p=>({x:p.x,y:p.y-fi*3,r:p.r*(1+fi*.2)})),POE));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Desabamento: bloco de pedra lavrada caindo (0–1, com rastro), espatifa (2) e poeira (3). Sprite do projétil 'bloco'. Âncora no centro do bloco.
    socorro_bloco(fi){ const W=50,H=60,cx=25,cy=32, A=[];
      if(fi<2){ const y=cy+(fi?2:-4), w=12, d=6, h=11;
        A.push(L(STONE.lt,P=>{ P.taper(cx-6,y-30,cx-6,y-14,.6,3); P.taper(cx+6,y-26,cx+6,y-14,.6,3); },{a:.7,ol:false}));
        A.push(L(STONE.dd,P=>P.poly([[cx+w,y-h],[cx+w+d,y-h-d*.6],[cx+w+d,y+h-d*.6],[cx+w,y+h]])),L(STONE.b,P=>P.poly([[cx-w,y-h],[cx+w,y-h],[cx+w,y+h],[cx-w,y+h]])),L(STONE.hi,P=>P.poly([[cx-w,y-h],[cx-w+d,y-h-d*.6],[cx+w+d,y-h-d*.6],[cx+w,y-h]]),{ol:false}));
        A.push(L(STONE.dk,P=>{ P.rect(cx-w,y-1,2*w,1.2); P.rect(cx-1,y-h,1.2,h); P.rect(cx+5,y,1.2,h); },{ol:false}),L(STONE.lt,P=>P.rect(cx-w+1,y-h+1,8,1.4),{ol:false}),L(STONE.rust,P=>P.rect(cx-6,y+4,3,2),{ol:false}));
      } else if(fi===2){ const ch=[[-14,-6,5],[12,-8,5],[-4,-14,4],[16,4,4],[-16,6,4],[2,6,5]];
        A.push(L(STONE.dd,P=>ch.forEach(([x,y,r])=>P.poly([[cx+x-r,cy+y],[cx+x,cy+y-r],[cx+x+r,cy+y],[cx+x,cy+y+r*.8]]))),L(STONE.b,P=>ch.forEach(([x,y,r])=>P.poly([[cx+x-r*.7,cy+y],[cx+x,cy+y-r*.7],[cx+x+r*.6,cy+y],[cx+x,cy+y+r*.4]])),{ol:false}),L(STONE.hi,P=>ch.forEach(([x,y,r])=>P.rect(cx+x-1,cy+y-r*.5,2,1.2)),{ol:false}));
        A.push(...puffLayers([{x:cx,y:cy+10,r:9},{x:cx-12,y:cy+12,r:6},{x:cx+12,y:cy+12,r:6}],CIM));
      } else A.push(...puffLayers([{x:cx,y:cy+6,r:11},{x:cx-15,y:cy+12,r:7},{x:cx+15,y:cy+12,r:7},{x:cx,y:cy-4,r:6}],CIM,{a:.8}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Arremesso de cimento: o zumbi cai e estoura uma nuvem de cimento (around 40). Âncora no chão.
    socorro_poeira(fi){ const W=120,H=90,cx=60,gy=82, R=rng(400), s=[.5,.9,1.1,1.2,1.25,1.3][fi], a=fi<3?1:fi<5?.8:.55, ps=[];
      for(let k=0;k<9;k++){ const an=Math.PI+k/8*Math.PI, d=(10+R()*18)*s; ps.push({x:cx+cos(an)*d*1.5,y:gy-6+sin(an)*d*.9-fi*1.5,r:(7+R()*5)*(fi<2?s:1.1-fi*.08)}); }
      const A=puffLayers(ps,CIM,{a});
      if(fi<3) A.push(L(CIM[2],P=>[[-30,-20],[28,-24],[-14,-36],[16,-40]].forEach(([vx,vy])=>P.rect(cx+vx*s,gy+vy*s+fi*6,2.4,2.4))));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
  });
  Object.assign(N,{socorro_pilao:6,socorro_onda:6,socorro_racha:6,socorro_muro:6,socorro_tijolo:4,socorro_terremoto:6,socorro_bloco:4,socorro_poeira:6});
  // ---- FX do elenco: Dandara Fogueteira (dandara_*) — bloco acrescentado sem mexer nos de cima ----
  // Fogos de São João: papel colorido em 4 tons (vermelho, amarelo, verde, azul, rosa) + fogo HOT. Projéteis desenhados indo pra DIREITA.
  const DR=['#ffffff','#ff9a9a','#e8303a','#7a1420'], DY=['#ffffff','#fff07a','#f2b230','#8a5a10'], DG=['#ffffff','#b8ffbe','#34c050','#105a24'],
        DB=['#ffffff','#b8dcff','#3a8ae8','#123a80'], DP=['#ffffff','#ffc0e4','#ff5fa8','#7a1a50'], DCOR=[DR,DY,DG,DB,DP], SMK=['#f4eef0','#c8bcc8','#8a7e96','#5a4e66'];
  const dGore=(cx,top,rw,rh,u0,u1)=>{ const prof=t=>{ const b=rw*Math.sin(Math.PI*Math.min(1,Math.pow(t,0.7))); return t>0.82?Math.max(rw*0.36,b):b; }, pts=[];
    for(let k=0;k<=12;k++){ const t=k/12; pts.push([cx+u0*prof(t),top+t*rh]); } for(let k=12;k>=0;k--){ const t=k/12; pts.push([cx+u1*prof(t),top+t*rh]); } return pts; };
  Object.assign(KINDS,{
    // Rojão voando: tubo vermelho com faixa amarela, vareta atrás, labareda e fumaça saindo da base. Âncora no meio do tubo.
    dandara_rojao(fi){ const W=62,H=22,cy=11, A=[], fl=12+(fi%2?4:0)+fi;
      A.push(...puffLayers([{x:8,y:cy+1,r:3+fi%2},{x:15,y:cy-1,r:3.6},{x:22,y:cy+0.6,r:2.6}],SMK,{a:.75}));
      A.push(L(HOT[4],P=>P.taper(37,cy,37-fl,cy+(fi%2?1:-1),7,1)),L(HOT[3],P=>P.taper(37,cy,37-fl*0.75,cy,5,.8)),L(HOT[1],P=>P.taper(37,cy,37-fl*0.45,cy,2.6,.5),{ol:false}));
      A.push(L('#7a5428',P=>P.rect(20,cy-0.8,18,1.6)),L('#d0a060',P=>P.rect(20,cy-0.8,18,0.6),{ol:false}));
      A.push(L(DR[3],P=>P.rect(37,cy-4.2,15,8.4)),L(DR[2],P=>P.rect(37.6,cy-3.6,13.8,7.2),{ol:false}),L(DR[1],P=>P.rect(38,cy-3.4,13,1.6),{ol:false}),
             L(DY[2],P=>P.rect(43,cy-4.2,2.4,8.4),{ol:false}),L(DY[1],P=>P.rect(43,cy-4.2,2.4,2),{ol:false}));
      A.push(L(DR[3],P=>P.poly([[51.6,cy-4.2],[58.6,cy],[51.6,cy+4.2]])),L(DY[2],P=>P.poly([[52.2,cy-3.2],[57.2,cy],[52.2,cy+0.4]]),{ol:false}));
      A.push(L(HOT[1],P=>{ const R=rng(500+fi); for(let k=0;k<6;k++) P.rect(4+R()*30,cy-6+R()*12,1.2,1.2); },{ol:false}));
      return {W,H,ax:44,ay:cy,ground:false,ol:OL,L:A}; },
    // Buscapé: tubinho verde girando em zigue-zague, espiral de faíscas atrás. Âncora no centro.
    dandara_buscape(fi){ const W=38,H=28,cx=24,cy=14, an=[-.5,.25,.5,-.25][fi], c=cos(an), s=sin(an), T=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c], A=[];
      A.push(L(HOT[3],P=>{ for(let k=0;k<7;k++){ const t=k/7, a=fi*1.6+k*1.1, r=2+t*7; P.circle(cx-5-t*16+cos(a)*r*.4,cy+sin(a)*r,1.8-t); } }),L(HOT[1],P=>{ for(let k=0;k<7;k++){ const t=k/7, a=fi*1.6+k*1.1, r=2+t*7; P.circle(cx-5-t*16+cos(a)*r*.4,cy+sin(a)*r,.9-t*.4); } },{ol:false}));
      A.push(L(DG[3],P=>P.poly([T(-6,-2.4),T(6,-2.4),T(6,2.4),T(-6,2.4)])),L(DG[2],P=>P.poly([T(-5.4,-1.8),T(5.4,-1.8),T(5.4,1.8),T(-5.4,1.8)]),{ol:false}),
             L(DY[1],P=>[-3,0,3].forEach(u=>P.poly([T(u-.6,-1.8),T(u+.8,-1.8),T(u+.2,1.8),T(u-1.2,1.8)])),{ol:false}));
      A.push(L(HOT[2],P=>P.star4(...T(-7,0),4,3,1,fi)),L(HOT[0],P=>P.circle(...T(-7,0),1),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Bomba de São João plantada: bola de papel vermelho com barbante, pavio chiando (ciclo). Âncora no chão.
    dandara_bomba(fi){ const W=32,H=36,cx=15,gy=33, cy=gy-8, A=[];
      A.push(L('#2a1e30',P=>P.ell(cx,gy-1,10,2.4),{a:.55,ol:false}));
      A.push(L(DR[3],P=>P.circle(cx,cy,8)),L(DR[2],P=>P.circle(cx,cy-.3,7.2),{ol:false}),L('#a01a20',P=>P.ell(cx-1,cy+3,6,3.4),{ol:false}),L(DR[1],P=>P.ell(cx+2.6,cy-3.4,2.6,1.8),{ol:false}),
             L('#d8c08a',P=>{ P.rect(cx-.5,cy-7.2,1,14.4); P.rect(cx-7.2,cy-.5,14.4,1); },{ol:false}),L(DY[2],P=>P.rect(cx-6,cy+1,12,1.6),{ol:false}));
      A.push(L('#9a8050',P=>{ P.taper(cx,cy-7.6,cx+3,cy-12,1.4,1.2); P.taper(cx+3,cy-12,cx+6,cy-13.4,1.2,1); }));
      const sz=[4,6,5,7][fi]; A.push(L(HOT[3],P=>P.star4(cx+6.4,cy-14,sz,sz*.8,1.2,fi*.4)),L(HOT[1],P=>P.star4(cx+6.4,cy-14,sz*.6,sz*.5,.8,fi*.4+.7),{ol:false}),L(HOT[0],P=>{ P.circle(cx+6.4,cy-14,1); const R=rng(510+fi); for(let k=0;k<4;k++) P.rect(cx+2+R()*10,cy-20+R()*10,1,1); },{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Estrelinha (chuvinha aérea): estrela de 4 pontas girando com fagulhas. Âncora no centro.
    dandara_estrelinha(fi){ const W=20,H=20,c=10, A=[];
      A.push(L(DY[2],P=>P.star4(c,c,8,8,1.6,fi*.5)),L(DY[1],P=>P.star4(c,c,5.6,5.6,1.1,fi*.5+.78),{ol:false}),L('#ffffff',P=>P.circle(c,c,1.6),{ol:false}),
             L(HOT[3],P=>{ const R=rng(520+fi); for(let k=0;k<5;k++) P.rect(c-8+R()*16,c-8+R()*16,1.1,1.1); },{ol:false}));
      return {W,H,ax:c,ay:c,ground:false,ol:OL,L:A}; },
    // Fogos caindo do céu (Fogos de artifício / balão): foguetinho de ponta pra baixo com rastro subindo. Âncora na ponta.
    dandara_fogos(fi){ const W=24,H=58,cx=12,hy=50, C=DCOR[fi%4===3?4:fi%4], A=[];
      A.push(L(HOT[3],P=>P.taper(cx,hy-8,cx+(fi%2?1:-1),hy-44,4,.6),{a:.85}),L(HOT[1],P=>P.taper(cx,hy-8,cx,hy-30,2,.4),{ol:false}));
      A.push(L(HOT[1],P=>{ const R=rng(530+fi); for(let k=0;k<6;k++) P.rect(cx-5+R()*10,hy-50+R()*36,1.1,1.1); },{ol:false}));
      A.push(L(C[3],P=>P.rect(cx-3,hy-10,6,9)),L(C[2],P=>P.rect(cx-2.4,hy-9.4,4.8,7.8),{ol:false}),L(C[1],P=>P.rect(cx-2.4,hy-9.4,1.4,7.4),{ol:false}),
             L(C[3],P=>P.poly([[cx-3,hy-1],[cx+3,hy-1],[cx,hy+5]])),L(DY[1],P=>P.poly([[cx-2,hy-.6],[cx+.4,hy-.6],[cx,hy+3.4]]),{ol:false}));
      return {W,H,ax:cx,ay:hy,ground:false,ol:OL,L:A}; },
    // Explosão de fogos: clarão → estrela → serpentinas coloridas com cabeças de estrela → caem → somem. Âncora no centro.
    dandara_explosao(fi){ const W=110,H=100,cx=55,cy=50, G=starGeo(41,14,.55), R=rng(540), RAY=[]; for(let i=0;i<14;i++) RAY.push({a:i/14*TAU+(R()-.5)*.3, k:.75+R()*.25, c:DCOR[i%5]});
      const A=[], sp=(ro,ri)=>starPts(G,cx,cy,ro,ri);
      if(fi===0){ A.push(L(HOT[3],P=>P.poly(sp(18,7))),L(HOT[1],P=>P.circle(cx,cy,8),{ol:false}),L(HOT[0],P=>P.circle(cx,cy,5),{ol:false})); }
      if(fi===1){ A.push(L(HOT[4],P=>P.poly(sp(36,12))),L(HOT[3],P=>P.poly(sp(29,10)),{ol:false}),L(HOT[2],P=>P.poly(sp(21,8)),{ol:false}),L(HOT[0],P=>P.circle(cx,cy,8),{ol:false})); }
      if(fi>=2&&fi<=4){ const r0=fi===2?10:fi===3?18:26, r1=fi===2?34:fi===3?42:44, dr=fi===4?8:0;
        RAY.forEach(q=>{ const x1=cx+cos(q.a)*r1*q.k, y1=cy+sin(q.a)*r1*q.k*.9+dr;
          A.push(L(q.c[3],P=>P.taper(cx+cos(q.a)*r0,cy+sin(q.a)*r0*.9,x1,y1,fi===2?3.6:2.4,1.4)),L(q.c[1],P=>P.taper(cx+cos(q.a)*(r0+3),cy+sin(q.a)*(r0+3)*.9,x1,y1,1.2,.6),{ol:false}),
                 L(q.c[2],P=>P.star4(x1,y1,4,4,1.1,q.a)),L('#ffffff',P=>P.circle(x1,y1,1),{ol:false})); });
        if(fi===2) A.push(L(HOT[1],P=>P.ring(cx,cy,14,12.6,2.4),{ol:false}),L(HOT[0],P=>P.circle(cx,cy,6),{ol:false}));
        if(fi>=3) A.push(...puffLayers([{x:cx,y:cy,r:7+fi},{x:cx-6,y:cy+3,r:5},{x:cx+6,y:cy+2,r:5}],SMK,{a:.7})); }
      if(fi>=5){ const a=fi===5?1:.55; RAY.forEach((q,i)=>{ const x=cx+cos(q.a)*44*q.k, y=cy+sin(q.a)*40*q.k+6+(fi-4)*7;
          A.push(L(q.c[i%2?2:1],P=>{ P.circle(x,y,fi===5?1.6:1.1); P.rect(x-.4,y-5,.8,4); },{a,ol:false})); });
        A.push(...puffLayers([{x:cx,y:cy-(fi-4)*3,r:9},{x:cx-8,y:cy+2,r:6}],SMK,{a:fi===5?.5:.3})); }
      return {W,H,ax:cx,ay:cy,sc:1.15,ground:false,ol:OL,L:A}; },
    // Estalo (bombinha no chão): clarão rasteiro + papelzinho vermelho voando + fumacinha. Âncora no chão.
    dandara_estalo(fi){ const W=52,H=40,cx=26,gy=36, R=rng(550), A=[];
      if(fi===0) A.push(L(HOT[3],P=>P.star4(cx,gy-4,10,7,2)),L(HOT[0],P=>P.circle(cx,gy-4,2.6),{ol:false}));
      if(fi===1) A.push(L(HOT[4],P=>P.poly(starPts(starGeo(55,8,.5),cx,gy-6,16,6,.7))),L(HOT[2],P=>P.poly(starPts(starGeo(55,8,.5),cx,gy-6,10,4,.7)),{ol:false}),L(HOT[0],P=>P.circle(cx,gy-6,3),{ol:false}));
      if(fi>=1) A.push(...puffLayers([{x:cx-6,y:gy-5-fi,r:4+fi*1.4},{x:cx+6,y:gy-6-fi,r:3.6+fi},{x:cx,y:gy-9-fi*2,r:3+fi}],SMK,{a:fi===3?.45:.8}));
      A.push(L(DR[2],P=>{ for(let k=0;k<7;k++){ const an=-Math.PI*(.1+R()*.8), d=6+fi*7+R()*5; P.rect(cx+cos(an)*d*1.3,gy-4+sin(an)*d+fi*fi*.8,1.6,1.1); } },{a:fi===3?.6:1}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Traque de rodinha subindo: roda colorida girando, borrifo de faíscas e rastro de fogo até o chão. Âncora no chão.
    dandara_rodinha(fi){ const W=56,H=104,cx=28,gy=100, ry=gy-8-fi*14, A=[], rot=fi*.9;
      A.push(L(HOT[3],P=>P.taper(cx,gy-2,cx,ry+6,1.4,4),{a:.7}),L(HOT[1],P=>P.taper(cx,gy-4,cx,ry+6,.6,1.8),{a:.8,ol:false}));
      A.push(L(HOT[2],P=>{ for(let k=0;k<8;k++){ const a=rot+k*TAU/8; P.taper(cx+cos(a)*7,ry+sin(a)*7,cx+cos(a+.5)*16,ry+sin(a+.5)*16,1.6,.4); } }),L(HOT[0],P=>{ for(let k=0;k<8;k+=2){ const a=rot+k*TAU/8; P.circle(cx+cos(a+.5)*16,ry+sin(a+.5)*16,.9); } },{ol:false}));
      [DR,DY,DG,DB].forEach((C,k)=>{ const a0=rot+k*TAU/4; A.push(L(C[2],P=>{ const pts=[[cx,ry]]; for(let j=0;j<=5;j++){ const a=a0+j/5*TAU/4; pts.push([cx+cos(a)*6.4,ry+sin(a)*6.4]); } P.poly(pts); })); });
      A.push(L('#4a4e60',P=>P.ring(cx,ry,6.4,6.4,1.2),{ol:false}),L('#ffffff',P=>P.circle(cx,ry,1.4),{ol:false}));
      if(fi<2) A.push(...puffLayers([{x:cx-6,y:gy-3,r:4},{x:cx+6,y:gy-3,r:4}],SMK,{a:.7}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Fumaça colorida (esquiva-teleporte): nuvem rosa/amarela/ciano que abre e se desfaz. Âncora no centro.
    dandara_fumaca(fi){ const W=84,H=80,cx=42,cy=42, gr=[.55,.9,1,1,.9,.75][fi], a=fi<3?1:fi===3?.8:fi===4?.55:.35, R=rng(560), PALS=[['#ffe0f0','#ff8ac8','#c84a96','#6a1a50'],['#fffbe0','#ffe27a','#d8a828','#7a5a10'],['#e0fff8','#7ae8e0','#2aa8b0','#10505a']], A=[];
      PALS.forEach((PAL,j)=>{ const ps=[]; for(let k=0;k<4;k++){ const an=(j*4+k)/12*TAU+R()*.4, d=(6+R()*14)*gr+fi*2; ps.push({x:cx+cos(an)*d*1.25,y:cy+sin(an)*d*.9-fi*1.5,r:(6+R()*5)*gr}); } A.push(...puffLayers(ps,PAL,{a})); });
      if(fi<3) A.push(L(HOT[1],P=>{ for(let k=0;k<6;k++) P.star4(cx-20+R()*40,cy-20+R()*40,2.2,2.2,.6); },{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Anel de fogos da Quadrilha: elipse no chão com segmentos de fogo girando e estrelas coloridas. Âncora no chão (centro do anel).
    dandara_anel(fi){ const W=112,H=48,cx=56,gy=26, rx=44, ry=14, A=[], rot=fi*TAU/12;
      A.push(L(HOT[3],P=>{ for(let k=0;k<6;k++){ const a0=rot+k*TAU/6; P.ellS(cx,gy,rx,ry,3.4,a0,a0+.6); } },{a:.9}));
      A.push(L(HOT[1],P=>{ for(let k=0;k<6;k++){ const a0=rot+k*TAU/6; P.ellS(cx,gy,rx,ry,1.4,a0+.1,a0+.5); } },{ol:false}));
      DCOR.forEach((C,k)=>{ const a=rot*1.4+k*TAU/5, x=cx+cos(a)*rx, y=gy+sin(a)*ry; A.push(L(C[2],P=>P.star4(x,y,4.4,3.6,1.1,fi*.5)),L('#ffffff',P=>P.circle(x,y,1),{ol:false})); });
      A.push(L(HOT[0],P=>{ const R=rng(570+fi); for(let k=0;k<8;k++){ const a=R()*TAU; P.rect(cx+cos(a)*(rx+R()*6-3),gy+sin(a)*(ry+R()*3)-R()*6,1,1); } },{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Balão de São João subindo (Supremo): gomos coloridos, bucha acesa, sobe 26 por quadro. Âncora = boca do balão no quadro 0.
    dandara_balao(fi){ const W=66,H=252,cx=33,by=216-fi*26, rw=15, rh=40, top=by-rh, A=[], s=fi>=6?.85:1;
      A.push(L('#ff6a6a',P=>P.ell(cx,by-rh*.5,rw*1.5*s,rh*.7*s),{a:.35,ol:false}));
      A.push(L(HOT[3],P=>P.taper(cx,by+4,cx+(fi%2?1.4:-1.4),by+16+fi%2*4,4,.6),{a:.8}),L(HOT[1],P=>P.taper(cx,by+3,cx,by+10,2,.4),{ol:false}));
      [[-1,-.5,DR],[-.5,0,DY],[0,.5,DG],[.5,1,DB]].forEach(([u0,u1,C])=>A.push(L(C[2],P=>P.poly(dGore(cx,top,rw*s,rh*s,u0,u1)))));
      A.push(L(DY[1],P=>P.poly(dGore(cx,top,rw*s,rh*s,.14,.32)),{ol:false}),L(DR[3],P=>P.poly(dGore(cx,top,rw*s,rh*s,-1,-.84)),{ol:false}));
      A.push(L('#c8ccd4',P=>P.rect(cx-rw*.38*s,top+rh*s-1,rw*.76*s,1.4)),L(HOT[2],P=>P.star4(cx,top+rh*s+3,5,4,1.2,fi*.6)),L(HOT[0],P=>P.circle(cx,top+rh*s+3,1.3),{ol:false}));
      A.push(L(HOT[1],P=>{ const R=rng(580+fi); for(let k=0;k<5;k++) P.rect(cx-6+R()*12,by+8+R()*24,1,1); },{ol:false}));
      return {W,H,ax:cx,ay:216,ground:false,ol:OL,L:A}; },
    // Faísca de pavio (overlay pequeno: bomba amarrada no zumbi, pavio no chão). Âncora no centro.
    dandara_faisca(fi){ const W=16,H=16,c=8, sz=[4,6,5][fi], A=[];
      A.push(L(HOT[3],P=>P.star4(c,c,sz,sz*.8,1,fi*.5)),L(HOT[1],P=>P.star4(c,c,sz*.6,sz*.5,.7,fi*.5+.8),{ol:false}),L(HOT[0],P=>{ P.circle(c,c,.9); const R=rng(590+fi); for(let k=0;k<3;k++) P.rect(c-6+R()*12,c-6+R()*12,1,1); },{ol:false}));
      return {W,H,ax:c,ay:c,ground:false,ol:OL,L:A}; },
  });
  Object.assign(N,{dandara_rojao:4,dandara_buscape:4,dandara_bomba:4,dandara_estrelinha:3,dandara_fogos:4,dandara_explosao:7,dandara_estalo:4,dandara_rodinha:6,dandara_fumaca:6,dandara_anel:6,dandara_balao:8,dandara_faisca:3});
  // ---- FX do elenco: Seu Chico (chico_*) e Seu Damião (damiao_*) — bloco acrescentado sem mexer nos de cima ----
  // Terra/abóbora/milho/couro em 4 tons (luz de cima-esquerda). Damião: só FX por cima das anims existentes do Vigia.
  const CH_T=['#d8b080','#9a6a3e','#5e3c22','#2e1c10'], CH_P=['#ffd08a','#ee8a26','#b0501a','#5a240a'], CH_V=['#c8f088','#6ac040','#2e7a22','#14400e'], CH_M=['#fff6b0','#f6cc34','#c08a18','#6a4208'], CH_L=['#ffe8e8','#ff6a6a','#b0203a','#5a0c22'];
  Object.assign(KINDS,{
    // Jerimum (projétil): abóbora girando com cabinho e folha. Âncora no centro.
    chico_jerimum(fi){ const W=30,H=30,cx=15,cy=15, r=fi*TAU/4, c=cos(r), s=sin(r), T=(u,v)=>[cx+u*c-v*s,cy+u*s+v*c];
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[
        L(CH_P[3],P=>P.ell(cx,cy+.4,10.4,8.8)),L(CH_P[1],P=>P.ell(cx,cy,9.8,8.2)),L(CH_P[2],P=>P.ell(cx-2.6,cy+2.4,6.4,4.6),{ol:false}),L(CH_P[0],P=>P.ell(cx+3,cy-3,3,2),{ol:false}),
        L(CH_P[3],P=>[-4,0,4].forEach(u=>P.taper(T(u,-7.6)[0],T(u,-7.6)[1],T(u*1.2,7.6)[0],T(u*1.2,7.6)[1],.9,.9)),{ol:false}),
        L('#5a3a1c',P=>P.taper(T(0,-7)[0],T(0,-7)[1],T(1.4,-11)[0],T(1.4,-11)[1],2.4,1.6)),L(CH_V[1],P=>P.ell(T(4,-10)[0],T(4,-10)[1],3,1.6,r-.4)),
      ]}; },
    // Estouro do jerimum (e do espantalho no fim): polpa laranja, sementes e anel de terra. Âncora no chão.
    chico_estouro(fi){ const W=110,H=90,cx=55,gy=84, R=rng(510), t=fi/5, a=fi<4?1:fi===4?.7:.4, A=[];
      A.push(L(CH_T[3],P=>P.ring(cx,gy-2,14+fi*8,4+fi*1.6,3,1.6),{a}),L(CH_T[1],P=>P.ring(cx,gy-2,14+fi*8,4+fi*1.6,1.2,.8),{a,ol:false}));
      if(fi<3){ const rr=10+fi*9, G=starGeo(77,10,.55); A.push(L(CH_P[3],P=>P.poly(starPts(G,cx,gy-24,rr,rr*.55))),L(CH_P[1],P=>P.poly(starPts(G,cx,gy-24,rr*.8,rr*.45))),L(CH_P[0],P=>P.circle(cx,gy-24,rr*.35),{ol:false})); }
      A.push(L(CH_P[2],P=>{ const Q=rng(511); for(let k=0;k<9;k++){ const an=-Math.PI+k*Math.PI/8+(Q()-.5)*.3, d=12+t*44+Q()*8; P.ell(cx+cos(an)*d,gy-24+sin(an)*d*.8+t*t*30,3.4-t*1.6,2.6-t*1.2); } },{a}));
      A.push(L(CH_M[0],P=>{ const Q=rng(512); for(let k=0;k<10;k++){ const an=-Math.PI+k*.33+(Q()-.5)*.2, d=8+t*50+Q()*10; P.ell(cx+cos(an)*d,gy-24+sin(an)*d*.7+t*t*36,1.6,1); } },{a}));
      A.push(...puffLayers([{x:cx-18,y:gy-3,r:3.6},{x:cx+18,y:gy-3,r:3.6},{x:cx-8,y:gy-4,r:4.4},{x:cx+8,y:gy-4,r:4.4}].map(q=>({x:q.x+(q.x-cx)*t*1.4,y:q.y-t*3,r:q.r*(1+t*.4)})),DUST,{a}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Sulco do Arado: valeta escura com montinhos de terra dos lados (desenhado pra DIREITA a partir da âncora). Âncora no chão, borda esquerda.
    chico_sulco(fi){ const W=120,H=20,gy=12, A=[];
      A.push(L(CH_T[3],P=>P.poly([[0,gy-1],[W-6,gy-2.4],[W,gy],[W-6,gy+2.4],[0,gy+1]])),L('#1c120a',P=>P.rect(2,gy-.6,W-10,1.2),{ol:false}));
      A.push(L(CH_T[2],P=>{ for(let x=4;x<W-6;x+=7){ P.ell(x,gy-3.4,3.6,1.8); P.ell(x+3,gy+3.2,3.6,1.8); } }),L(CH_T[1],P=>{ for(let x=4;x<W-6;x+=7){ P.ell(x-.8,gy-4,2.2,1); P.ell(x+2.2,gy+2.6,2.2,1); } },{ol:false}));
      A.push(L(CH_T[0],P=>{ const Q=rng(520); for(let k=0;k<6;k++){ const x=6+Q()*(W-16), up=((fi*3+k*5)%9); P.rect(x,gy-5-up,1.6,1.6); } },{ol:false}));
      return {W,H,ax:0,ay:gy,ground:true,ol:OL,L:A}; },
    // Raiz brotando (Plantar, Fincada, Terra pra cima): racha no chão, torrões e brotos verdes que crescem. Âncora no chão.
    chico_raiz(fi){ const W=100,H=70,cx=50,gy=64, g=Math.min(1,fi/3), a=fi<5?1:.6, A=[];
      A.push(L(CH_T[3],P=>{ [[-1,0],[1,0],[-.6,.5],[.7,.4]].forEach(([dx,dy],k)=>{ const l=12+fi*5+k*2; P.taper(cx,gy,cx+dx*l,gy+dy*3-1,3,.4); }); },{a}));
      A.push(L(CH_T[2],P=>P.ell(cx,gy-1,16+fi*3,3)),L(CH_T[1],P=>P.ell(cx-2,gy-1.6,10+fi*2,1.8),{ol:false}));
      const sp=[[-14,1],[-5,1.3],[6,1.1],[15,.8],[0,1.6]];
      A.push(L(CH_V[3],P=>sp.forEach(([dx,h])=>{ const hh=(8+h*14)*g; if(hh>1) P.taper(cx+dx,gy-1,cx+dx+dx*.15,gy-1-hh,2.2,1.2); })),L(CH_V[2],P=>sp.forEach(([dx,h])=>{ const hh=(8+h*14)*g; if(hh>1) P.taper(cx+dx,gy-1,cx+dx+dx*.15,gy-1-hh,1.2,.8); }),{ol:false}));
      if(fi>=2) A.push(L(CH_V[1],P=>sp.forEach(([dx,h])=>{ const hh=(8+h*14)*g, x=cx+dx+dx*.15, y=gy-1-hh; P.ell(x-3,y+2,3.4,1.6,-.5); P.ell(x+3,y+1,3.4,1.6,.5); })),L(CH_V[0],P=>sp.forEach(([dx,h])=>{ const hh=(8+h*14)*g; P.rect(cx+dx+dx*.15+1.6,gy-hh,1.2,.8); }),{ol:false}));
      if(fi<3) A.push(L(CH_T[1],P=>{ for(let k=0;k<7;k++){ const an=-Math.PI+.3+k*.42, d=8+fi*10; P.ell(cx+cos(an)*d,gy-6+sin(an)*d*.9-fi*3,2.4,2); } }));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Chuva de milho: grãos caindo numa área (90 à frente). Âncora no chão, borda esquerda da área.
    chico_milho(fi){ const W=100,H=80,gy=76, Q=rng(540), A=[];
      const gr=[]; for(let k=0;k<16;k++) gr.push({x:6+Q()*88, y:Q()*50, s:.8+Q()*.5});
      const Y=q=>(q.y+fi*14)%60+4;
      A.push(L(CH_M[3],P=>gr.forEach(q=>P.ell(q.x,Y(q),1.9*q.s,1.5*q.s))),L(CH_M[1],P=>gr.forEach(q=>P.ell(q.x-.2,Y(q)-.3,1.5*q.s,1.1*q.s)),{ol:false}),L(CH_M[0],P=>gr.forEach(q=>P.rect(q.x-.6,Y(q)-1.2,.8,.6)),{ol:false}));
      A.push(L('#000000',P=>P.ell(50,gy-1,44,3),{a:.18,ol:false}));
      return {W,H,ax:0,ay:gy,ground:true,ol:OL,L:A}; },
    // Pipoca estourando (cada grão da chuva): flor branca com miolo amarelo e estalo. Âncora no centro.
    chico_pipoca(fi){ const W=40,H=40,cx=20,cy=20, s=[.5,1,1.2,1.1,.9,.6][fi], a=fi<4?1:.5, G=starGeo(540,7,.6), A=[], B=[[-4,-2],[3,-4],[4,3],[-3,4],[0,0]];
      if(fi<2) A.push(L('#fff6c8',P=>P.star4(cx,cy,12*s+4,12*s+4,1.6),{ol:false}));
      A.push(L('#c8b8a0',P=>B.forEach(([dx,dy])=>P.circle(cx+dx*s,cy+dy*s,4.4*s)),{a}),L('#fffbf0',P=>B.forEach(([dx,dy])=>P.circle(cx+dx*s-.5,cy+dy*s-.6,3.6*s)),{a,ol:false}));
      A.push(L(CH_M[1],P=>P.circle(cx+.6,cy+1,2*s),{a,ol:false}));
      if(fi>=2) A.push(L(CH_M[2],P=>G.forEach(q=>P.rect(cx+cos(q.a)*14*s,cy+sin(q.a)*14*s,1.2,1.2)),{a:.8,ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Espantalho fincado (prop do hook 'espantalho'): balança no vento e pulsa um anel de provocação. Âncora no pé da estaca.
    chico_espantalho(fi){ const W=60,H=96,cx=30,gy=92, sw=[0,1.6,0,-1.6][fi], A=[], X=(y)=>cx+sw*(gy-y)/70;
      A.push(L('#ff6a6a',P=>P.ring(cx,gy-1,14+fi*3,4+fi,1.4,.8),{a:.7-fi*.12,ol:false}));
      A.push(L('#5a3a1c',P=>{ P.taper(cx,gy,X(28),28,3.6,3); P.taper(X(48)-21,48,X(48)+21,47,3.2,3.2); }),L('#a8743c',P=>{ P.taper(cx+.4,gy,X(28)+.4,28,2,1.6); P.taper(X(48)-21,47.4,X(48)+21,46.4,1.6,1.6); },{ol:false}));
      A.push(L('#5a1a12',P=>P.poly([[X(52)-8,44],[X(52)+8,44],[X(40)+10,64],[X(40),66],[X(40)-10,64]])),L('#b8402e',P=>P.poly([[X(52)-7,45],[X(52)+7,45],[X(40)+9,63],[X(40),65],[X(40)-9,63]])),L('#e07050',P=>P.rect(X(50)+2,46,4,1.2),{ol:false}));
      A.push(L('#b8402e',P=>{ P.taper(X(48)-6,46,X(48)-19,48+sw,4.6,3.6); P.taper(X(48)+6,46,X(48)+19,47-sw,4.6,3.6); }));
      A.push(L('#c8a03a',P=>{ [[-21,48],[21,47],[-6,66],[6,66]].forEach(([dx,y])=>{ for(let k=-1;k<=1;k++) P.taper(X(y)+dx,y,X(y)+dx+k*2.6,y+5+Math.abs(k),1.2,.8); }); },{ol:false}));
      const hx=X(24), hy=24;
      A.push(L('#5a4630',P=>P.ell(hx,hy,8.4,8.8)),L('#c8a674',P=>P.ell(hx,hy-.4,7.6,8)),L('#8a6a44',P=>P.ell(hx-2.4,hy+2,4.4,4.6),{ol:false}),L('#3a2414',P=>{ [[-3.4,-1.6],[2.4,-1.6]].forEach(([dx,dy])=>{ P.taper(hx+dx-1.4,hy+dy-1.4,hx+dx+1.4,hy+dy+1.4,.8,.8); P.taper(hx+dx+1.4,hy+dy-1.4,hx+dx-1.4,hy+dy+1.4,.8,.8); }); P.rect(hx-3.6,hy+3.8,7.4,.6); },{ol:false}));
      A.push(L('#8a6a24',P=>P.ell(hx+.4,hy-6.4,13,2.8)),L('#e4c06a',P=>{ P.ell(hx,hy-6.8,12.4,2.2); P.poly([[hx-6,hy-7],[hx-5,hy-13],[hx+1,hy-15],[hx+6,hy-12.4],[hx+6.4,hy-7]]); }),L('#8a2a22',P=>P.rect(hx-6,hy-9.4,12.4,1.6),{ol:false}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Colheita: meia-lua vermelho-lua gigante varrendo a faixa (desenhada pra DIREITA). Âncora no centro-esquerda (ator).
    chico_foice(fi){ const W=260,H=130,ax=40,cy=70, t=fi/5, a=fi<4?1:fi===4?.7:.4, A=[], a0=-2.2+t*0.6, a1=-2.2+Math.min(1,.3+t*1.4)*2.8, rx=110, ry=56;
      const band=(r0,r1,col,o)=>A.push(L(col,P=>{ const pts=[], n=22; for(let k=0;k<=n;k++){ const an=a0+(a1-a0)*k/n; pts.push([ax+cos(an)*rx*r1+rx*.2,cy+sin(an)*ry*r1]); } for(let k=n;k>=0;k--){ const an=a0+(a1-a0)*k/n, f=k/n, rr=r1-(r1-r0)*Math.max(0,1-Math.abs(f-.65)*1.4); pts.push([ax+cos(an)*rx*rr+rx*.2,cy+sin(an)*ry*rr]); } P.poly(pts); },Object.assign({a},o)));
      band(.72,1.08,CH_L[3]); band(.8,1.04,CH_L[2]); band(.88,1.01,CH_L[1],{ol:false}); band(.95,.995,CH_L[0],{ol:false});
      if(fi>=1&&fi<4) A.push(L(CH_L[0],P=>{ const x=ax+cos(a1)*rx+rx*.2, y=cy+sin(a1)*ry; P.star4(x,y,10,10,1.6); },{ol:false}));
      if(fi>=2) A.push(L(CH_L[1],P=>{ for(let k=0;k<6;k++){ const an=a0+(a1-a0)*k/5; P.rect(ax+cos(an)*rx*1.14+rx*.2,cy+sin(an)*ry*1.14,1.6,1.6); } },{a,ol:false}));
      return {W,H,ax,ay:cy,ground:false,ol:OL,L:A}; },
    // DAMIÃO — Guarda: escudo de luz azul-plantão na frente do corpo (postura de 500 ms). Âncora no centro (peito).
    damiao_guarda(fi){ const W=50,H=84,cx=18,cy=42, C=['#ffffff','#bfe4ff','#4a9ae8','#1a3a8a'], p=[1,1.06,1,.96][fi], A=[];
      const sh=(k)=>{ const pts=[]; for(let j=0;j<=12;j++){ const an=-1.25+j*2.5/12; pts.push([cx+cos(an)*22*k*p,cy+sin(an)*36*k*p]); } return pts; };
      A.push(L(C[3],P=>P.poly(sh(1).concat(sh(.82).reverse())),{a:.85}),L(C[2],P=>P.poly(sh(.97).concat(sh(.86).reverse())),{a:.9,ol:false}),L(C[1],P=>P.poly(sh(.94).concat(sh(.9).reverse())),{ol:false}));
      A.push(L(C[0],P=>P.star4(cx+cos(-1+fi*.6)*20*p,cy+sin(-1+fi*.6)*34*p,4,4,.9),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // DAMIÃO — Contra-ataque "PARADO!": clarão amarelo-sirene com exclamação e anel azul. Âncora no centro (ponto do golpe).
    damiao_contra(fi){ const W=80,H=80,cx=40,cy=40, C=['#ffffff','#fff2a0','#ffc23a','#c0601a'], G=starGeo(611,10,.5), s=[.6,1,1.15,1,.8][fi], a=fi<3?1:fi===3?.7:.4, A=[];
      A.push(L(C[3],P=>P.poly(starPts(G,cx,cy,30*s,12*s)),{a}),L(C[2],P=>P.poly(starPts(G,cx,cy,24*s,10*s)),{a}),L(C[1],P=>P.poly(starPts(G,cx,cy,16*s,8*s)),{a,ol:false}));
      if(fi>=1) A.push(L('#4a9ae8',P=>P.ring(cx,cy,32*s,32*s,2.2),{a,ol:false}));
      A.push(L('#5a0c22',P=>{ P.poly([[cx-3.4*s,cy-14*s],[cx+3.4*s,cy-14*s],[cx+2*s,cy+3*s],[cx-2*s,cy+3*s]]); P.circle(cx,cy+8*s,3*s); },{a}),L(C[0],P=>{ P.poly([[cx-2*s,cy-12.6*s],[cx+2*s,cy-12.6*s],[cx+1*s,cy+1.6*s],[cx-1*s,cy+1.6*s]]); P.circle(cx-.4,cy+7.6*s,1.6*s); },{a,ol:false}));
      if(fi>=2) A.push(L(C[0],P=>G.forEach((q,i)=>i%2&&P.taper(cx+cos(q.a)*30*s,cy+sin(q.a)*30*s,cx+cos(q.a)*38*s,cy+sin(q.a)*38*s,1.6,.3)),{a,ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // DAMIÃO — Lanterna: cone de luz ofuscante na faixa (desenhado pra DIREITA, ~200). Âncora na borda esquerda/centro (mão).
    damiao_lanterna(fi){ const W=210,H=70,cy=35, C=['#ffffff','#fffbe0','#fff07a','#ffd23a'], a=[.55,.75,.7,.6][fi], A=[];
      A.push(L(C[3],P=>P.poly([[4,cy-4],[W,cy-30],[W,cy+30],[4,cy+4]]),{a:a*.6,ol:false}),L(C[2],P=>P.poly([[4,cy-3],[W,cy-20],[W,cy+20],[4,cy+3]]),{a:a*.8,ol:false}),L(C[1],P=>P.poly([[4,cy-2],[W,cy-9],[W,cy+9],[4,cy+2]]),{a,ol:false}));
      A.push(L('#2a2e3a',P=>P.rect(0,cy-4,8,8)),L('#8a8ea0',P=>P.rect(1,cy-3,6,2)),L(C[0],P=>{ P.circle(7,cy,3.6+fi*.4); P.star4(7,cy,10+fi*2,6+fi,1.2); },{ol:false}));
      A.push(L(C[0],P=>{ const Q=rng(620+fi); for(let k=0;k<9;k++){ const x=30+Q()*170, w=(x/W)*26; P.rect(x,cy+(Q()-.5)*w,1.2,1.2); } },{ol:false}));
      return {W,H,ax:0,ay:cy,ground:false,ol:null,L:A}; },
    // DAMIÃO — Apito de plantão: anéis de som azul-polícia com trinado em zigue-zague. Âncora no centro (boca).
    damiao_apito(fi){ const W=150,H=110,cx=75,cy=55, C=['#ffffff','#bfe4ff','#4a9ae8','#1a3a8a'], a=fi<4?1:fi===4?.7:.4, A=[];
      for(let k=0;k<3;k++){ const r=10+fi*11-k*12; if(r<5) continue; A.push(L(C[3],P=>P.ring(cx,cy,r,r*.7,3.2-k*.6,2.4-k*.4),{a}),L(C[k?2:1],P=>P.ring(cx,cy,r,r*.7,1.4,1),{a,ol:false})); }
      const zz=(P,y0,dir)=>{ const pts=[]; for(let j=0;j<7;j++) pts.push([cx+dir*(14+j*6+fi*4), y0+(j%2?-3:3)]); for(let j=1;j<pts.length;j++) P.taper(pts[j-1][0],pts[j-1][1],pts[j][0],pts[j][1],1.8,1.8); };
      if(fi>=1) A.push(L(C[2],P=>{ zz(P,cy-20,1); zz(P,cy-20,-1); zz(P,cy+18,1); },{a}),L(C[0],P=>P.star4(cx+30+fi*6,cy-30,3,3,.7),{a,ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
  });
  Object.assign(N,{chico_jerimum:4,chico_estouro:6,chico_sulco:4,chico_raiz:6,chico_milho:4,chico_pipoca:6,chico_espantalho:4,chico_foice:6,damiao_guarda:4,damiao_contra:5,damiao_lanterna:4,damiao_apito:6});
  // ---- FX do elenco: Cida Gancho (cida_*) — bloco acrescentado sem mexer nos de cima ----
  // Arame/sucata/lixo em 4 tons (luz de cima-esquerda). Desenhados pra DIREITA (espelhar com scale(-1,1)).
  const ARAME=['#f4f8fc','#b8c0cc','#76808e','#3a404c'], FERR=['#d08a5a','#9a5428','#62321a','#32180a'], LIXO=['#7a7e96','#3a3c4c','#22222e','#101018'],
        REDE=['#f8eecc','#d8c088','#9a8050','#5a4628'], BOIA=['#ffb8a0','#f0502a','#a02a14','#501008'], LATA=['#ff9a8a','#d83a2a','#8a1a14','#4a0a08'], PET=['#d8fff0','#6cc8a0','#3a8a6a','#1e4a3a'],
        CARR=['#e8f0f8','#a8b8cc','#647488','#2e3a4a'], CARRV=['#ff8a7a','#d03a2a','#7a1e18','#40100c'];
  const latinha=(P,x,y,s,r)=>{ const c=cos(r), sn=sin(r), T=(u,v)=>[x+u*c-v*sn,y+u*sn+v*c]; return [T(-3*s,-4.6*s),T(3*s,-4.6*s),T(3*s,4.6*s),T(-3*s,4.6*s)]; };
  const canL=(cx,cy,s,r)=>[L(LATA[3],P=>P.poly(latinha(P,cx,cy,s*1.12,r))),L(LATA[1],P=>P.poly(latinha(P,cx,cy,s,r))),L(LATA[0],P=>{ const q=latinha(P,cx,cy,s,r); P.poly([q[0],q[1],[(q[1][0]*3+q[2][0])/4,(q[1][1]*3+q[2][1])/4],[(q[0][0]*3+q[3][0])/4,(q[0][1]*3+q[3][1])/4]]); },{ol:false}),L(ARAME[1],P=>{ const q=latinha(P,cx,cy,s,r); P.taper(q[0][0],q[0][1],q[1][0],q[1][1],1.2*s,1.2*s); },{ol:false})];
  // gancho de anzol na ponta do arame (centro x,y, olhando pra direita)
  const anzol=(x,y,s)=>[L(ARAME[3],P=>{ P.taper(x-2,y,x+4*s,y,2.4,2.4); P.taper(x+4*s,y,x+6*s,y+4*s,2.4,2.2); P.taper(x+6*s,y+4*s,x+3*s,y+7*s,2.2,1.6); P.taper(x+3*s,y+7*s,x+1*s,y+5*s,1.6,.8); }),L(ARAME[1],P=>{ P.taper(x-1,y-.3,x+4*s,y-.3,1,1); P.taper(x+4.6*s,y+.4,x+5.6*s,y+3.6*s,.9,.8); },{ol:false})];
  Object.assign(KINDS,{
    // Fisgada (carga/assist/montanha): o arame com anzol sai da ponta do gancho (0), estica (1), fisgou e retesa (2), volta frouxo (3). Âncora na borda esquerda (ponta do gancho).
    cida_fisga(fi){ const W=140,H=36,cy=14, Lx=[66,118,112,60][fi], A=[];
      const path=[]; for(let k=0;k<=12;k++){ const t=k/12, x=t*Lx, sag=fi===3?Math.sin(t*Math.PI*3)*3:fi===0?Math.sin(t*Math.PI)*4:0; path.push([x,cy+sag]); }
      const wire=w=>P=>{ for(let k=1;k<path.length;k++) P.taper(path[k-1][0],path[k-1][1],path[k][0],path[k][1],w,w); };
      A.push(L(ARAME[3],wire(2)),L(ARAME[1],wire(.9),{ol:false}));
      A.push(L(ARAME[2],P=>{ for(let x=6;x<Lx-4;x+=11) P.poly([[x,cy-2],[x+1.4,cy],[x,cy+2],[x-1.4,cy]]); },{ol:false}));
      A.push(...anzol(Lx,cy,1.2));
      if(fi===1) A.push(L(ARAME[0],P=>{ P.taper(Lx-40,cy-6,Lx-14,cy-6,.4,1.2); P.taper(Lx-34,cy+6,Lx-10,cy+6,.4,1.2); },{ol:false}));
      if(fi===2) A.push(L('#ffffff',P=>P.star4(Lx+4,cy+3,7,6,1.4)),L('#fff6c8',P=>P.star4(Lx+4,cy+3,4,3.4,.8),{ol:false}));
      return {W,H,ax:0,ay:cy,ground:false,ol:OL,L:A}; },
    // Laço de arame: o laço voa aberto (0–1), fecha no zumbi (2) e retesa puxando (3). Âncora na borda esquerda (mão de trás).
    cida_laco(fi){ const W=150,H=44,cy=22, lx=[44,96,118,110][fi], rx=[11,14,6,5][fi], ry=[5,6,9,9][fi], A=[];
      const sag=fi<2?6:0, wire=w=>P=>{ for(let k=1;k<=10;k++){ const t0=(k-1)/10, t1=k/10, s0=Math.sin(t0*Math.PI)*sag, s1=Math.sin(t1*Math.PI)*sag; P.taper(t0*(lx-rx),cy-s0,t1*(lx-rx),cy-s1,w,w); } };
      const ringP=w=>P=>{ for(let k=0;k<16;k++){ const a0=k/16*TAU, a1=(k+1)/16*TAU; P.taper(lx+cos(a0)*rx,cy+sin(a0)*ry,lx+cos(a1)*rx,cy+sin(a1)*ry,w,w); } };
      A.push(L(ARAME[3],wire(2)),L(ARAME[3],ringP(2.4)),L(ARAME[1],wire(.9),{ol:false}),L(ARAME[1],ringP(1.1),{ol:false}));
      A.push(L(ARAME[2],P=>{ for(let k=0;k<6;k++){ const a=k/6*TAU+fi; P.poly([[lx+cos(a)*rx,cy+sin(a)*ry-2],[lx+cos(a)*rx+1.4,cy+sin(a)*ry],[lx+cos(a)*rx,cy+sin(a)*ry+2],[lx+cos(a)*rx-1.4,cy+sin(a)*ry]]); } },{ol:false}));
      if(fi<2) A.push(L(ARAME[0],P=>{ P.taper(lx-rx-26,cy-9,lx-rx-6,cy-9,.4,1.2); P.taper(lx-rx-20,cy+9,lx-rx-4,cy+9,.4,1); },{ol:false}));
      if(fi===2) A.push(L('#ffffff',P=>P.star4(lx,cy,8,7,1.4)),L('#fff6c8',P=>P.star4(lx,cy,4,4,.8),{ol:false}));
      if(fi===3) A.push(L(ARAME[1],P=>[16,36,56].forEach(x=>{ P.taper(x,cy-5,x+8,cy-5,.8,.4); P.taper(x+4,cy+5,x+12,cy+5,.8,.4); }),{ol:false}));
      return {W,H,ax:0,ay:cy,ground:false,ol:OL,L:A}; },
    // Carrinho de supermercado (sprint): cesto de arame em 2.5D com alça do lado dela (esquerda), rodinhas girando e poeira. Vira projétil no fim. Âncora no chão (meio).
    cida_carrinho(fi){ const W=96,H=84,cx=48,gy=80, b=fi%2?1:0, A=[], y0=gy-14-b, top=gy-58-b, x0=cx-28, x1=cx+30, d=8;
      const bask=[[x0,top],[x1,top],[x1-6,y0],[x0+4,y0]], back=[[x0+d,top-d*.6],[x1+d,top-d*.6],[x1+d-6,y0-d*.6],[x0+4+d,y0-d*.6]];
      A.push(L(CARR[3],P=>{ P.poly(back); }),L(CARR[2],P=>{ for(let x=x0+d+4;x<x1+d;x+=6) P.rect(x,top-d*.6,1,y0-top); },{ol:false}));
      A.push(L(LIXO[2],P=>P.ell(cx+4,top+6,22,8)),L(LATA[1],P=>{ P.rect(cx-8,top-2,5,8); }),L(PET[1],P=>{ P.rect(cx+8,top-6,5,12); }),L(PET[0],P=>P.rect(cx+9,top-5,1.4,9),{ol:false}),L(REDE[1],P=>P.poly([[cx-18,top+2],[cx-8,top-6],[cx-4,top+4]])));
      A.push(L(CARR[3],P=>{ P.poly([[x0-1,top-1],[x1+1,top-1],[x1-5,y0+1],[x0+3,y0+1],[x0+3,y0-3],[x1-7,y0-3],[x1-1,top+3],[x0+1,top+3]]); for(let x=x0+6;x<x1-4;x+=6) P.taper(x,top,x-1,y0,1.4,1.4); for(let y=top+10;y<y0;y+=10) P.taper(x0+1+(y-top)*.1,y,x1-(y-top)*.14,y,1.4,1.4); }));
      A.push(L(CARR[1],P=>{ P.rect(x0,top,x1-x0,1.4); for(let x=x0+6;x<x1-4;x+=6) P.taper(x,top+1,x-1,y0-1,.6,.6); },{ol:false}),L(CARR[0],P=>P.rect(x0+2,top,14,.7),{ol:false}));
      A.push(L(CARRV[3],P=>P.poly([[x0-14,top-4],[x0+2,top+2],[x0+2,top+5],[x0-14,top-1]])),L(CARRV[1],P=>P.poly([[x0-13,top-3.6],[x0+1,top+2.2],[x0+1,top+3.6],[x0-13,top-2]]),{ol:false}));
      A.push(L(CARR[3],P=>{ P.taper(x0+4,y0,x0+2,gy-6,1.8,1.8); P.taper(x1-6,y0,x1-6,gy-6,1.8,1.8); P.taper(x0+2,gy-7,x1-6,gy-7,1.6,1.6); }));
      const wh=[[x0+2,gy-4],[x1-6,gy-4],[x0+2+d,gy-4-d*.6],[x1-6+d,gy-4-d*.6]];
      A.push(L(LIXO[3],P=>wh.forEach(([x,y])=>P.circle(x,y,4))),L(LIXO[1],P=>wh.forEach(([x,y])=>P.circle(x,y,2.6)),{ol:false}),L(ARAME[1],P=>wh.forEach(([x,y])=>{ const a=fi*1.4; P.rect(x+cos(a)*1.6-.6,y+sin(a)*1.6-.6,1.2,1.2); }),{ol:false}));
      A.push(...puffLayers([{x:x0-6-fi*2,y:gy-3,r:4},{x:x0-14-fi*3,y:gy-4,r:3}],DUST,{a:.8}));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Ensacar: saco de lixo preto amarrado com o zumbi dentro (0 fecha, 1–2 nó, 3–5 se debatendo: o motor repete 3–5 enquanto dura). Âncora no chão.
    cida_saco(fi){ const W=70,H=74,cx=35,gy=70, A=[], wob=[0,0,0,-2,2,-1][fi], sq=[1.12,1,1,.96,1.04,1][fi], h=50*sq, w=24/sq, top=gy-h;
      const body=[[cx-w,gy],[cx-w-2+wob,gy-h*.5],[cx-w*.7+wob,top+6],[cx-4+wob,top],[cx+4+wob,top],[cx+w*.7+wob,top+6],[cx+w+2+wob,gy-h*.5],[cx+w,gy]];
      A.push(L(LIXO[3],P=>P.poly(body)),L(LIXO[1],P=>P.poly(body.map(([x,y])=>[x+(x<cx?1:-1),y+1]))),L(LIXO[2],P=>P.poly([[cx-w+1,gy-1],[cx-w-1+wob,gy-h*.5],[cx-w*.7+1+wob,top+7],[cx-w*.2+wob,top+10],[cx-w*.3,gy-1]]),{ol:false}));
      A.push(L(LIXO[0],P=>{ P.poly([[cx+w*.4+wob,top+12],[cx+w*.6+wob,top+14],[cx+w*.5,gy-14],[cx+w*.3,gy-16]]); P.rect(cx-6+wob,top+16,4,1.2); },{ol:false}));
      if(fi>=3){ const bx=[[cx-10,gy-30],[cx+12,gy-22],[cx-2,gy-40]][fi-3]; A.push(L(LIXO[2],P=>P.ell(bx[0]+wob,bx[1],6,4)),L(LIXO[0],P=>P.rect(bx[0]-2+wob,bx[1]-3,3,1),{ol:false})); }
      const kn=fi>=1; A.push(L(LIXO[3],P=>{ P.poly([[cx-5+wob,top+1],[cx+5+wob,top+1],[cx+3+wob,top-4],[cx-3+wob,top-4]]); if(kn){ P.poly([[cx+wob,top-3],[cx+10+wob,top-11],[cx+12+wob,top-7]]); P.poly([[cx+wob,top-3],[cx-9+wob,top-12],[cx-11+wob,top-8]]); } }),L(LIXO[1],P=>{ if(kn){ P.poly([[cx+1+wob,top-4],[cx+9+wob,top-10],[cx+10+wob,top-8]]); } },{ol:false}));
      if(fi===0) A.push(...puffLayers([{x:cx-w-4,y:gy-3,r:5},{x:cx+w+4,y:gy-3,r:5}],DUST));
      if(fi===2) A.push(L('#ffffff',P=>P.star4(cx+wob,top-6,6,5,1.2)));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Latinha arremessada (projétil 'latinha'): gira com rastro. Âncora no centro.
    cida_lata(fi){ const W=30,H=24,cx=18,cy=12, r=fi*TAU/4+.3;
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:[L('#ffd0b0',P=>P.taper(2,cy,cx-6,cy,.5,3),{a:.7,ol:false}),...canL(cx,cy,1.1,r)]}; },
    // Chuva de latinhas: leque de latas, garrafas PET e tampinhas saindo da boca do saco (pra DIREITA). Âncora na borda esquerda (boca do saco).
    cida_latas(fi){ const W=170,H=110,cx=8,cy=55, A=[], R=rng(500), it=[];
      for(let k=0;k<11;k++){ const an=-.62+k*.124+(R()-.5)*.08, d=14+fi*26+R()*16, x=cx+cos(an)*d, y=cy+sin(an)*d+fi*fi*.8; it.push({x,y,r:R()*TAU+fi*1.3,t:k%3}); }
      A.push(L('#fff6d0',P=>it.forEach(o=>P.taper(o.x-12,o.y-(o.y-cy)*.2,o.x-4,o.y,.4,1.6)),{a:.6,ol:false}));
      it.filter(o=>o.t===0).forEach(o=>A.push(...canL(o.x,o.y,1,o.r)));
      A.push(L(PET[3],P=>it.filter(o=>o.t===1).forEach(o=>P.taper(o.x-5*cos(o.r),o.y-5*sin(o.r),o.x+5*cos(o.r),o.y+5*sin(o.r),5,3))),L(PET[1],P=>it.filter(o=>o.t===1).forEach(o=>P.taper(o.x-4*cos(o.r),o.y-4*sin(o.r),o.x+4*cos(o.r),o.y+4*sin(o.r),3.6,2)),{ol:false}),L(PET[0],P=>it.filter(o=>o.t===1).forEach(o=>P.rect(o.x-1,o.y-1,1.4,1.4)),{ol:false}));
      A.push(L(ARAME[3],P=>it.filter(o=>o.t===2).forEach(o=>P.circle(o.x,o.y,2.2))),L('#ffd23f',P=>it.filter(o=>o.t===2).forEach(o=>P.circle(o.x-.3,o.y-.3,1.5)),{ol:false}));
      if(fi<2) A.push(L('#ffffff',P=>P.star4(cx+4,cy,10-fi*3,8-fi*2,1.6)),L('#fff6c8',P=>P.star4(cx+4,cy,5,4,.8),{ol:false}));
      return {W,H,ax:cx,ay:cy,ground:false,ol:OL,L:A}; },
    // Rede de pesca (tarrafa): abre no ar (0–2) e cai aberta no chão em perspectiva com as boias (3–5: o motor segura 5). Âncora no chão (meio da rede caída).
    cida_rede(fi){ const W=150,H=100,cx=75,gy=90, A=[];
      const air=fi<3, ry=air?[6,10,12][fi]:[11,10,10][fi-3], rx=air?[14,34,48][fi]:[54,52,52][fi-3], cy=air?gy-[60,48,26][fi]:gy-8;
      const mesh=w=>P=>{ for(let k=0;k<12;k++){ const t=k/12*TAU; P.taper(cx,cy-(air?8:0),cx+cos(t)*rx,cy+sin(t)*ry,w,w); } [1,.66,.33].forEach(s=>{ for(let k=0;k<20;k++){ const a0=k/20*TAU, a1=(k+1)/20*TAU; P.taper(cx+cos(a0)*rx*s,cy+sin(a0)*ry*s-(air?8*(1-s):0),cx+cos(a1)*rx*s,cy+sin(a1)*ry*s-(air?8*(1-s):0),w,w); } }); };
      if(!air) A.push(L('#140a10',P=>P.ell(cx,cy+1,rx,ry),{a:.35,ol:false}));
      A.push(L(REDE[3],mesh(1.8)),L(REDE[1],mesh(.8),{ol:false}));
      A.push(L(BOIA[3],P=>{ for(let k=0;k<10;k++){ const t=k/10*TAU+.2; P.ell(cx+cos(t)*rx,cy+sin(t)*ry,3,2.2); } }),L(BOIA[1],P=>{ for(let k=0;k<10;k++){ const t=k/10*TAU+.2; P.ell(cx+cos(t)*rx-.3,cy+sin(t)*ry-.3,2.2,1.5); } },{ol:false}),L(BOIA[0],P=>{ for(let k=0;k<10;k++){ const t=k/10*TAU+.2; P.rect(cx+cos(t)*rx-1.2,cy+sin(t)*ry-1.2,1,.7); } },{ol:false}));
      if(air) A.push(L(REDE[0],P=>{ P.taper(cx-rx-16,cy-4,cx-rx-2,cy,.4,1.4); P.taper(cx-rx-12,cy+8,cx-rx,cy+5,.4,1); },{ol:false}));
      if(fi===3) A.push(...puffLayers([{x:cx-rx,y:gy-4,r:5},{x:cx+rx,y:gy-4,r:5},{x:cx,y:gy-2,r:4}],DUST));
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
    // Montanha de reciclagem: sucata voa pro centro (0), a pilha cresce (1–2), treme e brilha (3), EXPLODE (4) e cai em pedaços (5–7). Âncora no chão (centro da pilha).
    cida_montanha(fi){ const W=200,H=170,cx=100,gy=160, A=[], R=rng(520), hh=[10,34,62,64,0,0,0,0][fi], sh=fi===3?(R()-.5)*3:0;
      if(fi<=3){ if(fi===0) A.push(L('#fff6d0',P=>[-80,-60,60,84].forEach((dx,k)=>P.taper(cx+dx,gy-30-k*8,cx+dx*.6,gy-24-k*6,.4,2)),{a:.6,ol:false}));
        if(hh>0){ const mound=s=>P=>P.poly([[cx-hh*1.1*s+sh,gy],[cx-hh*.7*s+sh,gy-hh*.6*s],[cx-hh*.2*s+sh,gy-hh*s],[cx+hh*.3*s+sh,gy-hh*.92*s],[cx+hh*.8*s+sh,gy-hh*.5*s],[cx+hh*1.1*s+sh,gy]]);
          A.push(L(LIXO[3],mound(1)),L(LIXO[2],mound(.9)),L(REDE[2],P=>{ for(let k=0;k<Math.round(hh/4);k++){ const x=cx+(R()-.5)*hh*1.4+sh, y=gy-R()*hh*.8; P.rect(x,y,4+R()*4,3); } },{ol:false}));
          A.push(L(LIXO[3],P=>{ P.ring(cx-hh*.4+sh,gy-hh*.3,7,5,3); }),L(PET[1],P=>{ for(let k=0;k<4;k++) P.taper(cx-hh*.5+k*hh*.3+sh,gy-hh*(.4+R()*.3),cx-hh*.5+k*hh*.3+5+sh,gy-hh*(.4+R()*.3)-6,3,2); },{ol:false}));
          for(let k=0;k<Math.min(5,Math.round(hh/12));k++) A.push(...canL(cx-hh*.6+k*hh*.3+sh,gy-hh*(.3+((k*7)%5)*.12),1,k*.9));
          A.push(L(CARR[3],P=>{ P.taper(cx+hh*.2+sh,gy-hh*.9,cx+hh*.2+sh,gy-hh*.9-14,2,2); P.poly([[cx+hh*.2+sh,gy-hh*.9-14],[cx+hh*.2+12+sh,gy-hh*.9-18],[cx+hh*.2+10+sh,gy-hh*.9-10]]); }),L(CARRV[1],P=>P.poly([[cx+hh*.2+1+sh,gy-hh*.9-13],[cx+hh*.2+10+sh,gy-hh*.9-16],[cx+hh*.2+9+sh,gy-hh*.9-11]]),{ol:false})); }
        if(fi===3) A.push(L('#fff6c8',P=>{ for(let k=0;k<6;k++){ const a=k/6*TAU; P.star4(cx+cos(a)*50,gy-34+sin(a)*30,4,4,.8); } },{ol:false}));
      } else { const k=fi-4, G=starGeo(77,11,.55), sp=(ro,ri)=>starPts(G,cx,gy-40,ro,ri,.86), Hc=['#ffffff','#fff6c8','#ffe14a','#ffa424','#ff5a1e'];
        if(k===0) A.push(L(Hc[4],P=>P.poly(sp(70,28))),L(Hc[3],P=>P.poly(sp(58,22))),L(Hc[2],P=>P.poly(sp(42,17))),L(Hc[1],P=>P.circle(cx,gy-40,18)),L(Hc[0],P=>P.circle(cx,gy-40,10)));
        const pc=[]; for(let j=0;j<14;j++){ const a=-Math.PI*(.05+R()*.9), d=(30+R()*40)*(k+1)*.7; pc.push({x:cx+cos(a)*d,y:gy-40+sin(a)*d*.8+k*k*6,t:j%4,r:R()*TAU+k}); }
        pc.filter(o=>o.t===0).forEach(o=>A.push(...canL(o.x,o.y,1,o.r)));
        A.push(L(LIXO[3],P=>pc.filter(o=>o.t===1).forEach(o=>P.poly(latinha(P,o.x,o.y,1.4,o.r)))),L(PET[1],P=>pc.filter(o=>o.t===2).forEach(o=>P.taper(o.x,o.y,o.x+6*cos(o.r),o.y+6*sin(o.r),4,2.4))),L(REDE[2],P=>pc.filter(o=>o.t===3).forEach(o=>P.rect(o.x,o.y,6,4))));
        if(k>=1) A.push(...puffLayers([{x:cx-30,y:gy-10,r:12-k*2},{x:cx+30,y:gy-10,r:12-k*2},{x:cx,y:gy-30-k*6,r:16-k*2}],DUST,{a:k<3?1:.6}));
      }
      return {W,H,ax:cx,ay:gy,ground:true,ol:OL,L:A}; },
  });
  Object.assign(N,{cida_fisga:4,cida_laco:4,cida_carrinho:4,cida_saco:6,cida_lata:4,cida_latas:6,cida_rede:6,cida_montanha:8});
  // ===== LAPA / AMAZÔNIA / PANTANAL: arte dos perigos genéricos por mapa (arteProp `${mapa}_${perigo}` do motor de encontros) =====
  // Delega ao pacote GIM do mapa (art-src/map/<mapa>.js, carregado depois deste arquivo: só é lido na hora de desenhar).
  // lapa_/amazonia_plataformaMovel ficam vazios de propósito: o gimmick (lapa_bonde / amazonia_canoa) desenha o bonde/a balsa
  // com as bordas de queda, e a borda listrada procedural do perigo genérico some.
  { const nada=()=>({W:2,H:2,ax:1,ay:1,ground:true,L:[]});
    const gim=(nome,k,fi,o,ext)=>{ let G=null; try{ G=nome==='LAPA'?LAPA.GIM:nome==='AMAZONIA'?AMAZONIA.GIM:PANTANAL.GIM; }catch(e){ G=null; }
      return G&&G.spec?Object.assign(G.spec(k,fi,o),ext||{}):nada(); };
    Object.assign(KINDS,{
      lapa_plataformaMovel:nada, amazonia_plataformaMovel:nada,
      amazonia_lama(fi,o){ return gim('AMAZONIA','amz_lama_larga',fi,o); },
      pantanal_enchente(fi,o){ return gim('PANTANAL','pan_onda',fi,o); },
      pantanal_predador(fi,o){ return gim('PANTANAL','pan_onca',fi%4,o); },
    });
    Object.assign(N,{lapa_plataformaMovel:1,amazonia_plataformaMovel:1,amazonia_lama:4,pantanal_enchente:3,pantanal_predador:4});
  }
  // ===== MARCO ZERO: convés do barquinho da travessia (perigo plataformaMovel da arena mz6) =====
  // A área 'travessia' do mapa é só mar: o convés (tábuas entre y0 e y1, amurada atrás, casco azul e branco na frente,
  // espuma correndo) é desenhado pelo perigo na camada do chão, debaixo dos atores. Âncora: canto de cima à esquerda do
  // piso (x da tela 0, y0). o.w = largura da tela, o.y0/o.y1 = bordas do piso; 4 quadros = espuma andando.
  Object.assign(KINDS,{
    marco_zero_plataformaMovel(fi,o){ const W=Math.max(200,Math.round(o.w||480)), d=Math.max(20,Math.round((o.y1||199)-(o.y0||155))), top=16, gy=top+d, H=gy+34, A=[];
      const DK=['#f0d49c','#d0a464','#9a6c3c','#4a2e1c'], HULL=['#f4f4f8','#3a6ad0','#24448e','#141a3a'], av=o.estado==='aviso';
      // amurada de trás (corrimão com balaústres) e a borda do piso
      A.push(L(HULL[3],P=>{ P.rect(0,top-14,W,3); for(let x=6;x<W;x+=28) P.rect(x,top-14,3,14); P.rect(0,top-3,W,4); }),L('#c8ccd8',P=>{ P.rect(0,top-13,W,1); for(let x=7;x<W;x+=28) P.rect(x,top-13,1,12); },{ol:false}));
      // piso de tábuas (faixas horizontais com emendas desencontradas)
      A.push(L(DK[3],P=>P.rect(0,top,W,d+4)),L(DK[2],P=>P.rect(0,top+1,W,d+2),{ol:false}));
      A.push(L(DK[1],P=>{ for(let y=top+1,r=0;y<gy+2;y+=6,r++) P.rect(0,y,W,4); },{ol:false}),L(DK[0],P=>{ for(let y=top+1;y<gy+2;y+=6) P.rect(0,y,W,1); },{ol:false}));
      A.push(L(DK[3],P=>{ for(let y=top+1,r=0;y<gy+2;y+=6,r++) for(let x=(r%3)*23;x<W;x+=70) P.rect(x,y,1,4); for(let x=40;x<W;x+=96) P.rect(x,top+d*.5,3,2); },{ol:false}));
      // faixa amarela de segurança na beirada da frente (pisca no aviso do solavanco)
      A.push(L(av&&fi%2?'#ff5a3a':'#ffd23f',P=>{ for(let x=0;x<W;x+=16) P.rect(x,gy+1,8,2); },{ol:false}));
      // casco: borda branca, faixa azul, linha d'água vermelha
      A.push(L(HULL[3],P=>P.rect(0,gy+4,W,20)),L(HULL[1],P=>P.rect(0,gy+6,W,12),{ol:false}),L(HULL[2],P=>P.rect(0,gy+14,W,4),{ol:false}),L(HULL[0],P=>P.rect(0,gy+4,W,2),{ol:false}),L('#d83a3a',P=>P.rect(0,gy+19,W,3),{ol:false}));
      A.push(L(HULL[0],P=>{ for(let x=30;x<W;x+=120) P.ell(x,gy+11,3,3); },{ol:false}),L(HULL[3],P=>{ for(let x=30;x<W;x+=120) P.ell(x,gy+11,1.6,1.6); },{ol:false}));
      // espuma correndo pra trás (o barco anda pra frente)
      A.push(L('#e8f0ff',P=>{ for(let x=-(fi*13)%52;x<W;x+=52){ P.rect(x,gy+24,18,2); P.rect(x+24,gy+27,10,1); } },{a:.85,ol:false}));
      return {W,H,ax:0,ay:top,ground:true,ol:OL,L:A}; },
  });
  Object.assign(N,{marco_zero_plataformaMovel:4});
  // Entradas das salas secretas (encontros/secretas.ts): quadro 0 = fechada, 1 = aberta. Âncora no pé, centro.
  const SEC_W=36, SEC_H=50, secFundo=(A,aberta)=>{ // vão escuro + luz quente lá de dentro (só quando abre)
    A.push(L(OL,P=>P.poly([[7,SEC_H],[7,12],[11,6],[18,4],[25,6],[29,12],[29,SEC_H]])));
    if(aberta){ A.push(L('#3a1c10',P=>P.poly([[9,SEC_H],[9,13],[12,8],[18,6],[24,8],[27,13],[27,SEC_H]]),{ol:false}),L('#ffb43a',P=>P.ell(18,SEC_H-10,7,10),{a:.35,ol:false}),L('#ffe08a',P=>P.ell(18,SEC_H-6,4,5),{a:.45,ol:false})); }
  };
  Object.assign(KINDS,{
    secreta_parede(fi){ const A=[], ab=fi>0, BR=['#c8706a','#a4524e','#7a3a3c','#4a2028'];
      if(ab) secFundo(A,true);
      // tijolos: fiadas desencontradas; aberta = rombo no meio com borda quebrada
      const furo=(x,y)=>ab&&x>6&&x<30&&y>5;
      A.push(L(BR[3],P=>{ for(let y=2;y<SEC_H;y+=6) for(let x=(y/6|0)%2?-5:0;x<SEC_W;x+=11) if(!furo(x+5,y)) P.rect(Math.max(0,x),y,Math.min(10,SEC_W-Math.max(0,x)),5); }));
      A.push(L(BR[1],P=>{ for(let y=2;y<SEC_H;y+=6) for(let x=(y/6|0)%2?-5:0;x<SEC_W;x+=11) if(!furo(x+5,y)) P.rect(Math.max(0,x)+1,y+1,Math.min(10,SEC_W-Math.max(0,x))-2,3); },{ol:false}));
      A.push(L(BR[0],P=>{ for(let y=2;y<SEC_H;y+=12) for(let x=(y/6|0)%2?1:6;x<SEC_W;x+=22) if(!furo(x+5,y)) P.rect(x,y+1,5,1); },{ol:false}));
      if(!ab){ // rachadura com brilho vazando
        A.push(L(OL,P=>P.poly([[17,6],[20,14],[16,22],[21,30],[17,40],[19,46],[16,46],[14,40],[18,30],[13,22],[17,14],[15,6]])));
        A.push(L('#ffd23f',P=>P.poly([[17,10],[18,14],[15,22],[19,30],[16,40],[16,40],[15,30],[16,22],[16,14]]),{a:.7,ol:false}));
      } else { A.push(L(BR[2],P=>{ P.rect(4,SEC_H-4,8,4); P.rect(24,SEC_H-5,9,5); P.rect(13,SEC_H-2,6,2); })); } // entulho
      return {W:SEC_W,H:SEC_H,ax:SEC_W/2,ay:SEC_H,ground:true,ol:OL,L:A}; },
    secreta_porta(fi){ const A=[], ab=fi>0, WD=['#a8743c','#7a4e26','#52321a','#2a180c'];
      // batente de pedra
      A.push(L('#5a5060',P=>P.poly([[3,SEC_H],[3,10],[8,3],[18,1],[28,3],[33,10],[33,SEC_H]])),L('#7a7088',P=>P.poly([[4,SEC_H],[4,11],[9,4],[18,2]]),{ol:false}));
      secFundo(A,ab);
      if(!ab){ A.push(L(WD[3],P=>P.poly([[8,SEC_H],[8,13],[11,8],[18,6],[25,8],[28,13],[28,SEC_H]])));
        A.push(L(WD[1],P=>{ for(let x=9;x<28;x+=5) P.rect(x,9,4,SEC_H-9); },{ol:false}),L(WD[0],P=>{ for(let x=9;x<28;x+=5) P.rect(x,9,1,SEC_H-9); },{ol:false}));
        A.push(L(WD[3],P=>{ P.rect(8,18,20,3); P.rect(8,36,20,3); }),L('#ffd23f',P=>{ P.rect(24,28,2,3); },{ol:false})); // travessas + maçaneta
      } else { A.push(L(WD[3],P=>P.poly([[28,SEC_H],[28,12],[34,15],[34,SEC_H+1]])),L(WD[1],P=>P.poly([[29,SEC_H-1],[29,14],[33,16],[33,SEC_H]]),{ol:false})); } // folha aberta pra fora
      return {W:SEC_W+2,H:SEC_H+1,ax:SEC_W/2,ay:SEC_H,ground:true,ol:OL,L:A}; },
    secreta_grade(fi){ const A=[], ab=fi>0;
      A.push(L('#4a4458',P=>P.poly([[2,SEC_H],[2,10],[8,2],[18,0],[28,2],[34,10],[34,SEC_H]])),L('#6a6480',P=>{ for(let y=4;y<SEC_H;y+=8) P.rect(2,y,32,1); },{ol:false}));
      secFundo(A,ab);
      const lift=ab?30:0; // aberta: a grade sobe (fica só a ponta embaixo do arco)
      A.push(L('#2a2834',P=>{ for(let x=9;x<28;x+=4) P.rect(x,8,2,SEC_H-8-lift); P.rect(8,14,21,2); if(SEC_H-lift>30) P.rect(8,30,21,2); }));
      A.push(L('#a8a4b8',P=>{ for(let x=9;x<28;x+=4) P.rect(x,8,1,SEC_H-8-lift); },{ol:false}));
      if(!ab) A.push(L('#c84a3a',P=>P.rect(16,32,5,5)),L('#ffd23f',P=>P.rect(18,34,1,2),{ol:false})); // cadeado
      return {W:SEC_W,H:SEC_H,ax:SEC_W/2,ay:SEC_H,ground:true,ol:OL,L:A}; },
  });
  Object.assign(N,{secreta_parede:2,secreta_porta:2,secreta_grade:2});
  const okey=o=>o?[o.cor||'',o.w||'',o.r||'',o.wide?1:'',o.estado||'',o.y0||'',o.y1||''].join(','):'';
  function spec(kind,fi,o){ const def=KINDS[kind]; if(!def) throw new Error('FX: kind desconhecido '+kind); const n=N[kind]; fi=((fi|0)%n+n)%n; return def(fi,o||{},n); }
  function frame(kind,fi,o){ const n=N[kind]||1; fi=((fi|0)%n+n)%n; const key=kind+'|'+fi+'|'+PIX.getK()+'|'+okey(o);
    let cv=cache.get(key); if(cv) return cv;
    const S=spec(kind,fi,o); cv=raster(S.W,S.H,S.L,S.ol,S.sc); cache.set(key,cv); return cv; }
  function ANCHOR(kind,o){ const S=spec(kind,0,o), K=PIX.getK(); const sc=S.sc||1; return {ax:Math.round(S.ax*sc*K), ay:Math.round(S.ay*sc*K), ground:!!S.ground}; }
  function clearCache(){ cache.clear(); }
  return {frame,N,ANCHOR,KINDS:Object.keys(N),clearCache};
})();
