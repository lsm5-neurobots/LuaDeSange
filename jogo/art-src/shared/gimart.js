/* GIMART — arte dos gimmicks de mapa (props de encontro: carro que explode, poste, barril da ladeira, boneco gigante,
   trio elétrico, caixa de som, maré...). Build: npm run art (entra no fim do ART_EXP, depois dos mapas).
   Contrato igual ao FX:
     GIMART.frame(kind, fi, opts?) -> canvas (px = unidades × PIX.getK(); cache por escala)
     GIMART.N[kind]                -> nº de quadros
     GIMART.ANCHOR(kind, opts?)    -> {ax, ay, ground} em px do canvas (âncora do quadro 0 vale pra todos)
   Os desenhos ficam nos arquivos de cada mapa (art-src/map/<mapa>.js) num pacote global GIM_<MAPA> = {N, K}, em que
   K[kind](fi, opts, T) devolve {W, H, ax, ay, ground, ol, L:[camadas]}. T = caneta/paletas compartilhadas (abaixo).
   Camada: {c:'#hex'|null(apaga), a:0..1, ol:false (não gera contorno), d:(P)=>{...}}; P = caneta em unidades.
   KIT DUPLO (2026-11-27): existe também o GIMKIT (art-src/shared/gimkit.js, Lapa/Amazônia/Pantanal, via
   src/expedition/gimmicks/_mapgim.ts). A caneta e o rasterizador são UM só — moram no GIMKIT e este arquivo os usa
   (GIMKIT.pen/raster/rng; mesmos pixels de antes). O que continua separado é só o empacotamento: aqui um pacote global
   único (GIM_<MAPA> = {N, K} coletados no fim do ART_EXP, kinds recebem T = {tones objeto, puffs, fire...}) e lá um pacote
   por mapa (<MAPA>.GIM = GIMKIT.make(KINDS, N), kinds sem T, tones em lista). Juntar os dois empacotamentos exigiria
   mexer nos art-src/map/*.js — não vale o risco agora. Caneta nova: ponha em GIMKIT.pen (serve aos dois). */
const GIMART=(function(){
  const OL='#170b1c', TAU=Math.PI*2, cos=Math.cos, sin=Math.sin;
  const mix=(a,b,t)=>PIX.mix(a,b,t);
  const cache=PIX.cache();
  // caneta + rasterizador de camadas: base comum em GIMKIT (art-src/shared/gimkit.js, carregado antes dos mapas no ART_EXP)
  if(typeof GIMKIT==='undefined') throw new Error('GIMART: GIMKIT precisa vir antes no pacote (tools/build-art.mjs)');
  const rng=GIMKIT.rng, raster=GIMKIT.raster;
  const L=(c,d,o)=>Object.assign({c,d},o||{});
  // 4 tons por material (luz de cima-esquerda) + sombra funda
  const tones=c=>({hi:mix(c,'#ffffff',.6),lt:mix(c,'#fff2cc',.3),b:c,dk:mix(c,'#3b2c63',.42),dd:mix(c,'#1c1233',.66)});
  const HOT=['#ffffff','#fff6c8','#ffe14a','#ffa424','#ff5a1e','#c8321e'];
  const SMOKE=['#8a8296','#5e566e','#3e3650','#2a2238'];
  const DUST=['#efe2c8','#bcae9c','#857892','#544866'];
  /** nuvens de bolinhas em 4 tons (cols = [luz, base, sombra, funda]); pts = [{x,y,r}] */
  function puffs(pts,cols,o){ o=o||{}; const a=o.a;
    return [L(cols[3],P=>pts.forEach(p=>P.circle(p.x,p.y,p.r)),{a}),
      L(cols[2],P=>pts.forEach(p=>P.circle(p.x-p.r*.08,p.y-p.r*.1,p.r*.86)),{a,ol:false}),
      L(cols[1],P=>pts.forEach(p=>P.circle(p.x-p.r*.2,p.y-p.r*.26,p.r*.6)),{a,ol:false}),
      L(cols[0],P=>pts.forEach(p=>P.circle(p.x-p.r*.34,p.y-p.r*.4,p.r*.26)),{a,ol:false})]; }
  /** estrela de pontas irregulares (fixa pela semente) */
  function spikes(cx,cy,ro,ri,n,seed,ry){ const R=rng(seed), pts=[]; ry=ry||1;
    for(let i=0;i<n*2;i++){ const a=-Math.PI/2+i*Math.PI/n+(R()-.5)*.25, rr=i%2?ri*(.8+R()*.4):ro*(.75+R()*.35); pts.push([cx+cos(a)*rr,cy+sin(a)*rr*ry]); }
    return pts; }
  /** língua de fogo: base em (cx,gy), altura h, largura w, fase ph (0..1) */
  function flame(cx,gy,h,w,ph){ const s=sin(ph*TAU), c=cos(ph*TAU);
    return [[cx-w/2,gy],[cx-w*.55+s*2,gy-h*.3],[cx-w*.3+c*3,gy-h*.62],[cx-w*.1+s*4,gy-h*.8],[cx+s*5,gy-h],[cx+w*.18+c*3,gy-h*.7],[cx+w*.4-s*2,gy-h*.45],[cx+w*.52,gy-h*.18],[cx+w/2,gy]]; }
  /** labaredas em 4 tons (lista de {x,gy,h,w,ph}) */
  function fire(list,a){ const sc=[1,.78,.55,.3], cs=[HOT[4],HOT[3],HOT[2],HOT[1]];
    return cs.map((c,k)=>L(c,P=>list.forEach(f=>P.poly(flame(f.x,f.gy-(k?1:0),f.h*sc[k],f.w*sc[k],f.ph+k*.13))),{a,ol:k===0})); }
  /** desenha girado em torno de (px,py) */
  const rot=(px,py,ang,fn)=>P=>{ P.g.translate(px,py); P.g.rotate(ang); fn(P); };
  const T={OL,TAU,cos,sin,mix,L,tones,rng,puffs,spikes,flame,fire,rot,HOT,SMOKE,DUST};

  const KINDS={}, N={};
  const packs=[typeof GIM_MZ!=='undefined'?GIM_MZ:null, typeof GIM_OLINDA!=='undefined'?GIM_OLINDA:null,
    typeof GIM_PELOURINHO!=='undefined'?GIM_PELOURINHO:null, typeof GIM_VEROPESO!=='undefined'?GIM_VEROPESO:null];
  for(const p of packs) if(p){ Object.assign(N,p.N); for(const k in p.K) KINDS[k]=p.K[k]; }
  const okey=o=>o?[o.cor||'',o.cor2||'',o.v||''].join(','):'';
  function spec(kind,fi,o){ const def=KINDS[kind]; if(!def) throw new Error('GIMART: kind desconhecido '+kind); const n=N[kind]; fi=((fi|0)%n+n)%n; return def(fi,o||{},T,n); }
  function frame(kind,fi,o){ const n=N[kind]||1; fi=((fi|0)%n+n)%n; const key=kind+'|'+fi+'|'+PIX.getK()+'|'+okey(o);
    let cv=cache.get(key); if(cv) return cv;
    const S=spec(kind,fi,o); cv=raster(S.W,S.H,S.L,S.ol,S.sc); cache.set(key,cv); return cv; }
  function ANCHOR(kind,o){ const S=spec(kind,0,o), K=PIX.getK(), sc=S.sc||1; return {ax:Math.round(S.ax*sc*K), ay:Math.round(S.ay*sc*K), ground:!!S.ground}; }
  function clearCache(){ cache.clear(); }
  return {frame,N,ANCHOR,KINDS:Object.keys(N),clearCache,T};
})();
