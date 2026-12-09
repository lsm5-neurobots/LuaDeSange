/* PIX — fonte de arte (editável). Build: npm run art */
const PIX=(function(){
  const OUTLINE='#170b1c'; let K=1; const setK=k=>{K=k;}, getK=()=>K;
  const rad=d=>d*Math.PI/180;
  // paleta global: hex -> índice, com RGB memorizado (evita parseInt/slice por pixel)
  const PAL=new Map(); let PCAP=512, PN=0, PR=new Uint8Array(PCAP), PG=new Uint8Array(PCAP), PB=new Uint8Array(PCAP), CST=new Int32Array(PCAP), CRA=new Int32Array(PCAP), CTO=new Int32Array(PCAP);
  function growPal(){ const n=PCAP*2, g=a=>{ const b=new a.constructor(n); b.set(a); return b; }; PR=g(PR); PG=g(PG); PB=g(PB); CST=g(CST); CRA=g(CRA); CTO=g(CTO); PCAP=n; }
  function pidx(h){ let i=PAL.get(h); if(i===undefined){ i=PN++; if(i>=PCAP) growPal(); const n=parseInt(h.slice(1),16); PR[i]=(n>>16)&255; PG[i]=(n>>8)&255; PB[i]=n&255; PAL.set(h,i); } return i; }
  function hexRgb(h){ const i=pidx(h); return [PR[i],PG[i],PB[i]]; }
  function toHex(r,g,b){ return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join(''); }
  function mix(a,b,t){ const A=hexRgb(a),B=hexRgb(b); return toHex(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t); }
  function ramp(h){ return [mix(h,'#fff2cc',.36),h,mix(h,'#3b2c63',.38),mix(h,'#1c1233',.64)]; }
  const lp=(p,a,L)=>({x:p.x+Math.sin(rad(a))*L, y:p.y+Math.cos(rad(a))*L});
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t});
  const P2=(x,y)=>({x,y});
  function ik(S,W,L1,L2,elbowDown){
    const dx=W.x-S.x, dy=W.y-S.y, d0=Math.hypot(dx,dy);
    const d=Math.max(Math.abs(L1-L2)+0.5, Math.min(L1+L2-0.3, d0));
    const base=Math.atan2(dy,dx), A=Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))));
    const e1={x:S.x+Math.cos(base-A)*L1,y:S.y+Math.sin(base-A)*L1}, e2={x:S.x+Math.cos(base+A)*L1,y:S.y+Math.sin(base+A)*L1};
    const E=elbowDown?(e1.y>e2.y?e1:e2):(e1.y<e2.y?e1:e2);
    return {E, W:{x:S.x+Math.cos(base)*d, y:S.y+Math.sin(base)*d}};
  }
  function mkPen(ctx,used){
    const F=c=>{ ctx.fillStyle=c; used.add(c); };
    const circle=(p,r)=>{ ctx.beginPath(); ctx.arc(p.x,p.y,r,0,Math.PI*2); ctx.fill(); };
    const cap=(a,b,wa,wb)=>{ const dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
      ctx.beginPath(); ctx.moveTo(a.x+nx*wa/2,a.y+ny*wa/2); ctx.lineTo(b.x+nx*wb/2,b.y+ny*wb/2); ctx.lineTo(b.x-nx*wb/2,b.y-ny*wb/2); ctx.lineTo(a.x-nx*wa/2,a.y-ny*wa/2); ctx.closePath(); ctx.fill(); circle(a,wa/2); circle(b,wb/2); };
    const poly=pts=>{ ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fill(); };
    const ell=(x,y,rx,ry,r=0)=>{ ctx.beginPath(); ctx.ellipse(x,y,rx,ry,r,0,Math.PI*2); ctx.fill(); };
    const rect=(x,y,w,h)=>ctx.fillRect(x,y,w,h);
    const xf=(a,ox,oy)=>{ const c=Math.cos(a), s=Math.sin(a); ctx.setTransform(c*K,s*K,-s*K,c*K,ox*K,oy*K); };
    const id=()=>ctx.setTransform(K,0,0,K,0,0);
    return {F,circle,cap,poly,ell,rect,xf,id};
  }
  // ---- cel-shading estilo MCI (G6): 4 degraus por material, saturação alta, luz puxando pro amarelo quente e sombra
  // pro roxo/azul frio. Só troca a COR de saída de cada tom (memorizada por cor+tom); a geometria do sombreamento é a mesma.
  const CEL={on:true,px:1,pxMinK:1}; // px:2 = teste m25 (meia resolução), desligado: ver relatório da rodada 2
  const celMemo=new Map();
  function celOut(hex,t){ const key=hex+t; let v=celMemo.get(key); if(v!==undefined) return v;
    const i=pidx(hex), r=PR[i]/255, g=PG[i]/255, b=PB[i]/255, mx=Math.max(r,g,b), mn=Math.min(r,g,b); let h=0, s=0, l=(mx+mn)/2;
    if(mx!==mn){ const d=mx-mn; s=l>0.5?d/(2-mx-mn):d/(mx+mn); h=(mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4)*60; }
    const grey=s<0.08, to=(H,a)=>{ if(grey) return H; const dd=((H-h+540)%360)-180; return (h+dd*a+360)%360; };
    if(t===0){ h=to(48,.16); s=grey?Math.min(.14,s+.06):Math.min(1,s*1.1+.04); if(grey) h=48; l=l+(1-l)*.16; }
    else if(t===1){ s=grey?s:Math.min(1,s*1.24+.04); l=l<.5?l*0.97:l; }
    else if(t===2){ h=to(258,.2); s=grey?Math.min(.22,s+.12):Math.min(1,s*1.12+.06); if(grey) h=258; l=l*.86; }
    else { h=to(266,.26); s=grey?Math.min(.3,s+.16):Math.min(1,s*1.04+.08); if(grey) h=266; l=l*.8; }
    const q=l<0.5?l*(1+s):l+s-l*s, pp=2*l-q, fn=u=>{ u=(u%1+1)%1; return u<1/6?pp+(q-pp)*6*u:u<1/2?q:u<2/3?pp+(q-pp)*(2/3-u)*6:pp; }, hh=h/360;
    v=pidx(toHex(fn(hh+1/3)*255,fn(hh)*255,fn(hh-1/3)*255)); celMemo.set(key,v); return v; }
  const tmpCache={};
  const FACE={eye:1,eyes:1,mouth:1,teeth:1,tongue:1,iris:1,pupil:1,lip:1,lips:1,brow:1};
  // reamostra (vizinho mais próximo) os buffers de cor/parte: espelha/estreita em volta do centro da silhueta, achata pro chão
  function viewXf(col,part,FW,FH,PW,N,PN2,sx,sy){
    let x0=FW,x1=-1,y1=-1,y0=FH; for(let y=0,i=0;y<FH;y++) for(let x=0;x<FW;x++,i++) if(col[i]>=0){ if(x<x0)x0=x; if(x>x1)x1=x; if(y>y1)y1=y; if(y<y0)y0=y; }
    if(x1<0) return; const cx=(x0+x1+1)/2, by=y1+1, c2=new Int32Array(N).fill(-1), p2=new Int8Array(PN2).fill(-1);
    for(let y=0;y<FH;y++){ const syy=sy===1?y:Math.floor(by+(y+0.5-by)/sy); if(syy<0||syy>=FH) continue;
      for(let x=0;x<FW;x++){ const sxx=Math.floor(cx+(x+0.5-cx)/sx); if(sxx<0||sxx>=FW) continue; c2[y*FW+x]=col[syy*FW+sxx]; p2[(y+2)*PW+x+2]=part[(syy+2)*PW+sxx+2]; } }
    col.set(c2.subarray(0,N)); part.set(p2.subarray(0,PN2));
  }
  // centro de massa x do tronco (60% de cima da silhueta, alfa>128), em px do canvas: o render usa na virada (compensação
  // do espelho). Calculado aqui, no ImageData que já está na CPU — ler o canvas de volta no render custava 20–60 ms (GPU).
  function massOf(img){ const W0=img.width, H0=img.height, D=img.data; let y0=-1, y1=-1;
    for(let y=0;y<H0&&y0<0;y++) for(let x=0;x<W0;x+=2) if(D[(y*W0+x)*4+3]>128){ y0=y; break; }
    for(let y=H0-1;y>=0&&y1<0;y--) for(let x=0;x<W0;x+=2) if(D[(y*W0+x)*4+3]>128){ y1=y; break; }
    if(y0<0) return W0/2; const ye=y0+Math.max(1,Math.round((y1-y0)*0.6)); let sx=0, n=0;
    for(let y=y0;y<ye;y+=2) for(let x=0;x<W0;x++) if(D[(y*W0+x)*4+3]>128){ sx+=x; n++; }
    return n?sx/n:W0/2; }
  // buffers reaproveitados entre chamadas (cor por pixel = índice da paleta; parte por pixel)
  let BCAP=0, COL=null, PART=null, OUT=null, STAMP=0;
  // último quadro montado: guarda o ImageData pra pós-processos (contorno grosso etc.) não lerem o canvas de volta
  let lastCv=null;
  function pix(cv){ const g=cv.getContext('2d'); if(cv===lastCv && cv._img) return cv._img; return g.getImageData(0,0,cv.width,cv.height); }
  // atribui cada pixel opaco (alfa>=128) da parte k à cor usada mais próxima (função pequena: o JIT otimiza bem)
  function scanPart(u,FW,FH,PW,col,part,k,li,lr,lg,lb,nl){
    let prgb=-1, pbest=li[0];
    for(let y=0,i=0;y<FH;y++){ let j=(y+2)*PW+2; for(let x=0;x<FW;x++,i++,j++){ const v=u[i]; if(v>=0) continue; const rgb=v&0xffffff;
      if(rgb!==prgb){ const r=rgb&255,g=(rgb>>8)&255,b=(rgb>>16)&255; let best=li[0], bd=1e9; for(let c=0;c<nl;c++){ const dr=lr[c]-r, dg=lg[c]-g, db=lb[c]-b, dd=dr*dr+dg*dg+db*db; if(dd<bd){bd=dd;best=li[c];} } prgb=rgb; pbest=best; }
      col[i]=pbest; part[j]=k; } }
  }
  // m25 densidade de pixel: com K de jogo (>= CEL.pxMinK) o personagem é montado na METADE da resolução e ampliado 2× (vizinho
  // mais próximo) pro mesmo tamanho de canvas: tamanho na tela, âncoras (ax/G/top/w) e hitbox iguais, grade de 2 px de sprite
  // (≈ 4 px em 1080p, a grade do MCI), contorno de 2 px e massas de cor maiores. Pós-processos de contorno (thick/heavyOutline)
  // viram no-op sozinhos (o contorno já tem 2 px). CEL.px=1 volta ao comportamento antigo.
  function compose(o){
    const PXS=CEL.px|0; if(PXS<2||K<CEL.pxMinK) return composeRaw(o);
    const K0=K, FW0=o.FW, FH0=o.FH, o2=Object.assign({},o,{FW:Math.ceil(FW0/PXS),FH:Math.ceil(FH0/PXS),GROUND:o.GROUND?o.GROUND/PXS:o.GROUND,_half:true});
    let s; K=K0/PXS; try{ s=composeRaw(o2); } finally { K=K0; }
    const sw=s.width, sh=s.height, S=new Uint32Array(s._img.data.buffer), cv=document.createElement('canvas'); cv.width=FW0; cv.height=FH0;
    const g=cv.getContext('2d'), img=g.createImageData(FW0,FH0), D=new Uint32Array(img.data.buffer);
    for(let y=0;y<FH0;y++){ const sy=Math.min(sh-1,(y/PXS)|0)*sw, dy=y*FW0; for(let x=0;x<FW0;x++) D[dy+x]=S[sy+Math.min(sw-1,(x/PXS)|0)]; }
    g.putImageData(img,0,0); cv._img=img; cv._mx=massOf(img); lastCv=cv; return cv;
  }
  function composeRaw(o){ // o: {FW,FH,GROUND,parts,M,step,flash,rim,rimTop}
    const HALF=!!o._half; // montado em meia resolução: faixa de sombra de 1 px (vira 2 px na tela) e sem rim claro (contorno escuro manda)
    const {FW,FH,M,step}=o; const key=FW+'x'+FH;
    // vista 2.5D (o.view = pose): vw=1 → de costas (corpo virado: membros de trás passam pra frente, rosto some,
    // silhueta espelhada mas a LUZ continua do mesmo lado); vsx = largura (0.4–1: quadro de perfil "de quina" no giro); vsy = altura (squash)
    const V=o.view, VW=!!(V&&V.vw>=0.5), VSX=V&&V.vsx>0?V.vsx:1, VSY=V&&V.vsy>0?V.vsy:1;
    let parts=o.parts;
    if(VW){ const a=[],b=[],c=[]; parts.forEach(p=>(p.smear?c:p.back?b:a).push(p)); parts=a.concat(b.map(p=>Object.assign({},p,{back:false})),c); }
    if(lastCv){ lastCv._img=null; lastCv=null; }
    if(!tmpCache[key]){ const c=document.createElement('canvas'); c.width=FW; c.height=FH; tmpCache[key]=[c,c.getContext('2d',{willReadFrequently:true})]; }
    const tctx=tmpCache[key][1];
    const N=FW*FH;
    // part fica num buffer com borda de 2 px (-1): vizinhos sem testar limites. índice (x,y) -> (y+2)*PW+x+2
    const PW=FW+4, PN2=PW*(FH+4);
    if(N>BCAP){ BCAP=N; COL=new Int32Array(N); OUT=new Int32Array(N); }
    if(!PART||PN2>PART.length) PART=new Int8Array(PN2);
    const col=COL, part=PART, out=OUT; col.fill(-1,0,N); part.fill(-1,0,PN2);
    // cinfo: cor -> (rampa, tom); a primeira ocorrência vence (mesma ordem de Object.entries)
    const stamp=++STAMP, ROUT=[];
    // saída cel (G6): cada tom vira o degrau nítido da rampa do material; a rampa "kX" (extra de detalhe) cai nos 4 tons de "k"
    const MK=Object.keys(M), XT=[0,1,1,3];
    Object.entries(M).forEach(([k,r],ri)=>{ const ro=[]; ROUT.push(ro); const pi=CEL.on&&k.length>1&&k[k.length-1]==='X'?MK.indexOf(k.slice(0,-1)):-1;
      r.forEach((h,t)=>{ if(typeof h!=='string'){ ro[t]=-2; return; } const ci=pidx(h); ro[t]=CEL.on?celOut(h,t):ci; if(CST[ci]!==stamp){ CST[ci]=stamp; CRA[ci]=pi>=0?pi:ri; CTO[ci]=pi>=0?XT[t]:t; } }); });
    const NP=parts.length, noShade=new Uint8Array(NP), smear=new Uint8Array(NP), back=new Uint8Array(NP), noRim=new Uint8Array(NP);
    for(let k=0;k<NP;k++){ const p=parts[k]; noShade[k]=p.noShade?1:0; smear[k]=p.smear?1:0; back[k]=p.back?1:0; noRim[k]=p.noRim?1:0; }
    for(let k=0;k<NP;k++){ const pt=parts[k];
      tctx.setTransform(1,0,0,1,0,0); tctx.clearRect(0,0,FW,FH); const used=new Set(); pt.draw(tctx,used); if(!used.size) continue;
      const nl=used.size, li=new Int32Array(nl), lr=new Int32Array(nl), lg=new Int32Array(nl), lb=new Int32Array(nl); let j=0;
      for(const h of used){ const ci=pidx(h); li[j]=ci; lr[j]=PR[ci]; lg[j]=PG[ci]; lb[j]=PB[ci]; j++; }
      const d=tctx.getImageData(0,0,FW,FH).data, u=new Int32Array(d.buffer,d.byteOffset,N);
      // u[i] (little-endian) = A<<24|B<<16|G<<8|R; alfa>=128 <=> bit de sinal (u[i]<0)
      scanPart(u,FW,FH,PW,col,part,k,li,lr,lg,lb,nl);
    }
    if(VW||VSX!==1||VSY!==1) viewXf(col,part,FW,FH,PW,N,PN2,VW?-VSX:VSX,VSY);
    const P1=PW, P2_=2*PW;
    const S1=pidx('#2a1d40'), WH=pidx('#ffffff'), flash=!!o.flash;
    if(VW){ const ks=Object.keys(M), to=ks.indexOf('hair')>=0?ks.indexOf('hair'):ks.indexOf('skin'); if(to>=0) ks.forEach((k,ri)=>{ if(FACE[k]) ROUT[ri]=ROUT[to]; }); }
    for(let y=0,i=0;y<FH;y++){ let j=(y+2)*PW+2; for(let x=0;x<FW;x++,i++,j++){
      const c=col[i]; out[i]=-1; if(c<0) continue; const k=part[j];
      if(step===1){ out[i]=S1; continue; }
      let oc=c;
      if(step>=3 && CST[c]===stamp && !noShade[k]){
        let tone=CTO[c];
        if(tone===1){ if(part[j-1]!==k||part[j+P1]!==k||(!HALF&&(part[j-2]!==k||part[j+P2_]!==k))) tone=2; else if(!HALF&&(part[j+1]!==k||part[j-P1]!==k)) tone=0; }
        const up2=HALF?part[j-P1]:part[j-P2_], ul=HALF?part[j+1-P1]:part[j+1-P2_]; if((up2>k)||(ul>k)) tone=Math.min(3,tone+1);
        if(step>=4){ let q=part[j+1]; if(q>k && !smear[q]) tone=3; else { q=part[j-1]; if(q>k && !smear[q]) tone=3; else { q=part[j+P1]; if(q>k && !smear[q]) tone=3; else { q=part[j-P1]; if(q>k && !smear[q]) tone=3; } } } }
        if(back[k]) tone=Math.min(3,tone+1);
        const v=ROUT[CRA[c]][tone]; oc=v===undefined?-2:v;
      }
      if(flash && step>=3) oc=WH;
      out[i]=oc;
    } }
    if(step>=5 && !flash && o.rim && !HALF){ const RI=pidx(o.rim), lim=Math.min(FH,(o.GROUND||FH)-8); for(let y=0;y<lim;y++){ let i=y*FW, j=(y+2)*PW+2; for(let x=0;x<FW;x++,i++,j++){ if(col[i]>=0 && part[j-1]===-1 && !noShade[part[j]] && !noRim[part[j]]) out[i]=RI; } } }
    const cv=document.createElement('canvas'); cv.width=FW; cv.height=FH; const g=cv.getContext('2d'); const img=g.createImageData(FW,FH), D=img.data;
    for(let i=0,q=0;i<N;i++,q+=4){ const v=out[i]; if(v>=0){ D[q]=PR[v]; D[q+1]=PG[v]; D[q+2]=PB[v]; D[q+3]=255; } }
    if(step>=4){ const OI=pidx(OUTLINE), r=PR[OI], gg=PG[OI], b=PB[OI]; for(let y=0;y<FH;y++){ let i=y*FW, j=(y+2)*PW+2; for(let x=0;x<FW;x++,i++,j++){ if(col[i]>=0) continue; if(part[j+1]>=0||part[j-1]>=0||part[j+P1]>=0||part[j-P1]>=0){ const q=i*4; D[q]=r; D[q+1]=gg; D[q+2]=b; D[q+3]=255; } } } }
    g.putImageData(img,0,0);
    cv._img=img; cv._mx=massOf(img); lastCv=cv;
    return cv;
  }
  // ---- cache de quadros (Map) com persistÃªncia opcional ----
  // O jogo instala window.__ARTSTORE (IndexedDB via worker): set() entrega o quadro novo pra gravar; quadros vindos do
  // disco entram como "holder" (ImageBitmap) e viram canvas no 1Âº get(). Em modo sonda (store.probing), uma falta
  // lanÃ§a (store.miss) pra descobrir a chave sem gerar. Nome = ordem de criaÃ§Ã£o durante a carga do pacote
  // (determinÃ­stico na mesma versÃ£o); depois de seal(), cache() devolve Map comum (nada lazy vai pro disco).
  const GL=typeof window!=='undefined'?window:self, BUN=typeof __BUNDLE!=='undefined'?__BUNDLE:'', VER=typeof __ARTV!=='undefined'?__ARTV:'';
  const MS=Map.prototype.set, MG=Map.prototype.get, MH=Map.prototype.has, CACHES=[]; let sealed=false;
  class PMap extends Map{
    get(k){ let v=MG.call(this,k); if(v===undefined){ const S=GL.__ARTSTORE; if(S&&S.probing) S.miss(this,k); return v; }
      if(v&&v.__h){ v=v.mat(); MS.call(this,k,v); } return v; }
    has(k){ if(MH.call(this,k)) return true; const S=GL.__ARTSTORE; if(S&&S.probing) S.miss(this,k); return false; }
    set(k,v){ MS.call(this,k,v); const S=GL.__ARTSTORE; if(S&&!S.probing&&v&&!v.__h) S.put(this,k,v); return this; }
  }
  function cache(){ if(sealed||!BUN) return new Map(); const m=new PMap(); m.id=BUN+'/c'+CACHES.length; CACHES.push(m); return m; }
  const seal=()=>{ sealed=true; };
  return {setK,getK,OUTLINE,rad,hexRgb,toHex,mix,ramp,lp,lerp,P2,ik,mkPen,compose,pix,cache,seal,CACHES,BUNDLE:BUN,VER,CEL};
})();

/* ===== TWEEN: interpolação de pose entre quadros (fluidez) ===== */
