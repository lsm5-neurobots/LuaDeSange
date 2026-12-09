/* ARMAS_ICON — ícone da arma (família × raridade) a partir dos próprios desenhos BATON/GUN. Fonte de arte (editável). Build: npm run art */
// Contrato: tool(key, M, draw, px) -> ícone de um modelo de arma do elenco (rig.armaIcon usa isto)
// Contrato: icon(fam, tier, px) -> canvas px×px (arma centrada, contorno escuro, rim e tons do PIX) · fam: bastao|pistola|laser|facao
const ARMAS_ICON=(function(){
  const {mkPen,compose}=PIX;
  const RIM='#a9c8f0', U=64;
  // bastão do Herói = taco de beisebol (HEROI.TACO, carregado depois deste arquivo; resolvido na hora do desenho)
  const TACO_=()=>typeof HEROI!=='undefined'&&HEROI.TACO?HEROI.TACO:BATON;
  // Taco Lunar do Herói (família 'facao', id antigo) = HEROI.FACAO; sem ele cai no taco
  const FACAO_=()=>typeof HEROI!=='undefined'&&HEROI.FACAO?HEROI.FACAO:TACO_();
  const BLADE_=fam=>fam==='facao'?FACAO_():TACO_();
  const ANG={bastao:-0.78, pistola:-0.16, laser:-0.2, facao:-0.78};
  const BASE={bastao:[17,48], pistola:[24,36], laser:[18,36], facao:[17,48]};
  function mats(fam,tier){ if(fam==='bastao'||fam==='facao'){ const B=BLADE_(fam); return (B.TIERS[tier]||B.TIERS.comum).M; } return GUN.M(fam,tier); }
  // desenha em K atual e devolve recortado no contorno
  function raw(fam,tier){
    const K=PIX.getK(), S=Math.ceil(U*K), [bx,by]=BASE[fam]||BASE.pistola, ang=ANG[fam]||0;
    const parts=[{draw:(c,u)=>{ const p=mkPen(c,u); p.id();
      if(fam==='bastao'||fam==='facao') BLADE_(fam).draw(p,tier,{x:bx,y:by},ang); else GUN.draw(p,fam,tier,{x:bx,y:by},ang,{});
      p.id(); }}];
    const cv=compose({FW:S,FH:S,GROUND:S+16,parts,M:mats(fam,tier),step:5,rim:RIM});
    const g=cv.getContext('2d'), d=g.getImageData(0,0,S,S).data;
    let x0=S,y0=S,x1=-1,y1=-1;
    for(let y=0;y<S;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>0){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    if(x1<0) return cv;
    const o=document.createElement('canvas'); o.width=x1-x0+1; o.height=y1-y0+1;
    o.getContext('2d').drawImage(cv,-x0,-y0);
    return o;
  }
  const cache=new Map();
  function icon(fam,tier='comum',px=64){
    const key=fam+'|'+tier+'|'+px; if(cache.has(key)) return cache.get(key);
    const old=PIX.getK();
    let cv;
    try{
      PIX.setK(1); const r1=raw(fam,tier);
      const k=(px*0.9)/Math.max(r1.width,r1.height);
      PIX.setK(k); cv=raw(fam,tier);
    } finally { PIX.setK(old); }
    const out=document.createElement('canvas'); out.width=out.height=px;
    const g=out.getContext('2d'); g.imageSmoothingEnabled=false;
    g.drawImage(cv,Math.round((px-cv.width)/2),Math.round((px-cv.height)/2));
    cache.set(key,out); return out;
  }
  /* Ícone a partir do desenho da ferramenta de um rig (modelos de arma do elenco).
     draw(p, base, ang) desenha a arma ao longo de +x a partir da pega (mesmo contrato do tool.draw dos rigs);
     M = materiais do rig. Recorta no contorno e centraliza em px×px. key identifica o cache (rig|modelo|px). */
  function rawTool(M,draw){
    const K=PIX.getK(), S=Math.ceil(80*K);
    const parts=[{draw:(c,u)=>{ const p=mkPen(c,u); p.cx=c; p.id(); draw(p,{x:16,y:64},-0.76); p.id(); }}];
    const cv=compose({FW:S,FH:S,GROUND:S+16,parts,M,step:5,rim:RIM});
    const g=cv.getContext('2d'), d=g.getImageData(0,0,S,S).data;
    let x0=S,y0=S,x1=-1,y1=-1;
    for(let y=0;y<S;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>0){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    if(x1<0) return cv;
    const o=document.createElement('canvas'); o.width=x1-x0+1; o.height=y1-y0+1;
    o.getContext('2d').drawImage(cv,-x0,-y0);
    return o;
  }
  function tool(key,M,draw,px=64){
    const k='tool|'+key+'|'+px; if(cache.has(k)) return cache.get(k);
    const old=PIX.getK(); let cv;
    try{ PIX.setK(1); const r1=rawTool(M,draw); PIX.setK((px*0.9)/Math.max(r1.width,r1.height)); cv=rawTool(M,draw); }
    finally { PIX.setK(old); }
    const out=document.createElement('canvas'); out.width=out.height=px;
    const g=out.getContext('2d'); g.imageSmoothingEnabled=false;
    g.drawImage(cv,Math.round((px-cv.width)/2),Math.round((px-cv.height)/2));
    cache.set(k,out); return out;
  }
  return {icon,tool};
})();
