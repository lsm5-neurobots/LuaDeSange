/* GIMKIT — caneta + rasterizador de camadas chapadas (o mesmo contrato do FX) para a arte dos GIMMICKS de mapa
   (bonde da Lapa, balsa/lama da Amazônia, enchente/onça do Pantanal...). Build: npm run art
   Cada mapa monta o seu pacote no fim do próprio arquivo:  LAPA.GIM = GIMKIT.make(KINDS, N)
     GIM.frame(kind, fi, opts?) -> canvas (px = unidades × PIX.getK(); cache por escala)
     GIM.N[kind]                -> nº de quadros
     GIM.ANCHOR(kind, opts?)    -> {ax, ay, ground} em px do canvas
   Definição: KINDS[kind] = (fi, opts, n) -> {W,H,ax,ay,ground,ol,L:[camadas]} em unidades (1 un. = 0,5 px lógico no jogo).
   Camada: L(cor|null, P=>{...desenho com a caneta...}, {a, ol:false}). Contorno escuro automático em volta do que é sólido.
   KIT DUPLO (2026-11-27): o GIMART (art-src/shared/gimart.js, MZ/Olinda/Pelourinho/Ver-o-Peso, via
   src/expedition/gimmicks/_gimart.ts) usa a caneta e o rasterizador DESTE arquivo (pen/raster/rng exportados) — base
   comum única; a caneta tem a união dos métodos dos dois kits. Separado continua só o empacotamento (GIMART junta
   GIM_<MAPA> globais num pacote só; aqui cada mapa faz <MAPA>.GIM = GIMKIT.make). Este arquivo precisa vir ANTES dos
   mapas e do gimart no ART_EXP (tools/build-art.mjs). */
const GIMKIT=(function(){
  const TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
  let tmp=null, tctx=null;
  function rng(seed){ let s=(seed*2654435761)>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return (s%100000)/100000; }; }
  function pen(g){
    const P={
      g,
      circle(x,y,r){ if(r<=0) return; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); },
      ell(x,y,rx,ry,rot=0){ if(rx<=0||ry<=0) return; g.beginPath(); g.ellipse(x,y,rx,ry,rot,0,TAU); g.fill(); },
      ring(x,y,rx,ry,th,thy){ thy=thy==null?th:thy; if(rx<=0) return; g.beginPath(); g.ellipse(x,y,rx+th/2,Math.max(.1,ry+thy/2),0,0,TAU);
        if(rx-th/2>0 && ry-thy/2>0){ g.moveTo(x+rx-th/2,y); g.ellipse(x,y,rx-th/2,ry-thy/2,0,0,TAU); } g.fill('evenodd'); },
      poly(pts){ if(!pts.length) return; g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fill(); },
      rect(x,y,w,h){ g.fillRect(x,y,w,h); },
      rrect(x,y,w,h,r){ r=Math.min(r,w/2,h/2); g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); g.fill(); },
      taper(x1,y1,x2,y2,w1,w2){ const dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
        P.poly([[x1+nx*w1/2,y1+ny*w1/2],[x2+nx*w2/2,y2+ny*w2/2],[x2-nx*w2/2,y2-ny*w2/2],[x1-nx*w1/2,y1-ny*w1/2]]);
        P.circle(x1,y1,w1/2); if(w2>.6) P.circle(x2,y2,w2/2); },
      // polilinha grossa (lista de pontos), largura constante
      path(pts,w){ for(let i=1;i<pts.length;i++) P.taper(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],w,w); },
      star4(x,y,lx,ly,w,rot=0){ const c=cos(rot), s=sin(rot), T=(u,v)=>[x+u*c-v*s, y+u*s+v*c];
        P.poly([T(lx,0),T(w,-w),T(0,-ly),T(-w,-w),T(-lx,0),T(-w,w),T(0,ly),T(w,w)]); },
      // raio zigue-zague de (x1,y1) a (x2,y2) com n quebras (semente fixa por quadro)
      bolt(x1,y1,x2,y2,n,amp,w,seed){ const R=rng(seed||7), pts=[[x1,y1]], dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
        for(let i=1;i<n;i++){ const t=i/n, o=(R()-.5)*2*amp; pts.push([x1+dx*t+nx*o, y1+dy*t+ny*o]); } pts.push([x2,y2]); P.path(pts,w); },
      // (vindos do GIMART — Marco Zero/Olinda/Pelourinho/Ver-o-Peso)
      star5(x,y,r,rot=-Math.PI/2,ri=.45){ const pts=[]; for(let i=0;i<10;i++){ const a=rot+i*TAU/10, rr=i%2?r*ri:r; pts.push([x+cos(a)*rr,y+sin(a)*rr]); } P.poly(pts); },
      chevron(x,y,w,h,th){ P.poly([[x-w/2,y+h/2],[x,y-h/2],[x+w/2,y+h/2],[x+w/2-th,y+h/2],[x,y-h/2+th*1.3],[x-w/2+th,y+h/2]]); },
      // nota musical (colcheia) — caixa de som quebrando
      note(x,y,s){ P.ell(x,y,2.6*s,2*s,-.4); g.fillRect(x+1.8*s,y-11*s,1.2*s,11*s); P.poly([[x+1.8*s,y-11*s],[x+7*s,y-8*s],[x+7*s,y-5.6*s],[x+3*s,y-8*s]]); },
    };
    return P;
  }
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
  /** 4 tons a partir da cor base: [luz, base, sombra, sombra funda] (luz de cima-esquerda, sombra puxando pro roxo) */
  const tones=c=>[PIX.mix(c,'#fff2cc',.42),c,PIX.mix(c,'#3b2c63',.4),PIX.mix(c,'#1c1233',.66)];
  function make(KINDS,N){
    const cache=PIX.cache();
    const okey=o=>o?Object.keys(o).sort().map(k=>k+'='+o[k]).join(','):'';
    function spec(kind,fi,o){ const def=KINDS[kind]; if(!def) throw new Error('GIM: kind desconhecido '+kind); const n=N[kind]; fi=((fi|0)%n+n)%n; return def(fi,o||{},n); }
    function frame(kind,fi,o){ const n=N[kind]||1; fi=((fi|0)%n+n)%n; const key=kind+'|'+fi+'|'+PIX.getK()+'|'+okey(o);
      let cv=cache.get(key); if(cv) return cv;
      const S=spec(kind,fi,o); cv=raster(S.W,S.H,S.L,S.ol,S.sc); cache.set(key,cv); return cv; }
    function ANCHOR(kind,o){ const S=spec(kind,0,o), K=PIX.getK(), sc=S.sc||1; return {ax:Math.round(S.ax*sc*K), ay:Math.round(S.ay*sc*K), ground:!!S.ground}; }
    return {frame,N,ANCHOR,spec,KINDS:Object.keys(N)};
  }
  return {make,L,rng,tones,pen,raster,TAU};
})();
