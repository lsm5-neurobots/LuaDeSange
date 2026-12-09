/* PIRATA — fonte de arte (editável). Build: npm run art */
/* Capitã Maré, pirata dos rios do Norte (rig próprio sobre RECRUTA_BASE, mesmas medidas ax/G/top/w dos recrutas).
   Silhueta: tricórnio de feltro com aba dourada e pena de arara (vermelha, ponta azul, base amarela), tapa-olho no olho de cá,
   cabelo longo ondulado, casaca vermelha desbotada com lapela, punho virado dourado e abas compridas atrás, blusa de linho
   com cordão, faixa azul-petróleo na cintura (nó e pontas soltas), correia de couro atravessada segurando a ÂNCORA nas costas
   (o anel aparece por cima do ombro, as unhas saem atrás do quadril), botas de cano alto com dobra, argola de ouro na orelha
   e um PAPAGAIO DE PANO costurado no ombro (retalhos, pontos de linha e olho de botão).
   Mão da frente: ALFANJE (lâmina curva, concha de latão). Mão de trás: GARRUCHA (pistola de pederneira).
   4 tons por material (luz quente → sombra roxa). Contrato: frame(skin, anim, fi[, step[, modelo]]) — igual à fogueteira.
   Campos extras de pose (kit em kits/mare.js):
     prop  = mão da frente: (sem campo) alfanje · 'ancora' (âncora segura pela haste) · 'corrente' (só a corrente saindo da mão;
             anc:[dx,dy] = âncora pendurada nesse ponto em relação ao punho, ancA = giro da âncora em graus) · 'canhao' (canhão de
             mão; ponha backTarget pra mão de trás segurar o cano) · 0 = mão vazia
     propB = mão de trás: (sem campo) garrucha · 0 = vazia            · mira:1 = a ponta (_tip) passa pra boca da garrucha (tiro)
     fogo:1..2 clarão da garrucha · fum:1..3 fumaça de pólvora na boca da garrucha (ou do canhão, se prop='canhao')
     fogoC:1..2 estouro do canhão · pavio:1 faísca no ouvido do canhão
     giro:1..2 rastro circular da corrente em volta dela · agua:1..3 redemoinho d'água subindo do chão (Chamado da Boiuna)
     aba:-1..1 abas da casaca voando (negativo = pra trás) · olho:1 o olho da Boiuna brilhando na água (agua 3) */
const PIRATA=(function(){
  const {P2,lerp}=PIX;
  const PROPLEN=35;
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const RAD=Math.PI/180;

  /* ---------- modelos de arma (ELENCO mare.arma.modelos; P.modelo, '' = padrão) ----------
     alfanje = alfanje de aço com concha de latão · carranca = alfanje de carranca (cabo e concha entalhados numa carranca
     do São Francisco, lâmina larga gravada com ondas) · faisca = garrucha faísca (cano de cobre enrolado em bobina, faíscas
     azuis) · lunar = âncora lunar (ferro carmim com lua crescente; o alfanje ganha fio carmim) */
  const MOD=P=>(P&&P.modelo)||'alfanje';
  const pmemo=new WeakMap();
  function pm(M,mod){
    if(mod==='alfanje') return M;
    let o=pmemo.get(M); if(!o){ o={}; pmemo.set(M,o); }
    if(o[mod]) return o[mod];
    const sw=mod==='carranca'?{steel:M.steelC}:mod==='faisca'?{gunIron:M.copper,gunWood:M.woodDk}:mod==='lunar'?{steel:M.steelL,iron:M.ironL,ironX:M.ironLX}:{};
    return (o[mod]=Object.assign({},M,sw));
  }

  /* ---------- alfanje (espaço local: origem = punho, +x = lâmina) ---------- */
  function alfanje(p,M,mod){
    const S=M.steel, B=M.brass;
    const big=mod==='carranca'?1.25:1;
    const sp=[[9,-1.5],[17,-1.9*big],[24,-2.8*big],[30,-4.2*big],[35,-6.2*big]], ed=[[34.6,-3.2*big],[31,0.2*big],[24.4,1.8*big],[17,2*big],[9,1.6]];
    p.F(S[3]); p.poly(sp.map(([x,y])=>[x,y-0.8]).concat([[36,-6.6*big]]).concat(ed.map(([x,y])=>[x+0.3,y+0.8])));
    p.F(S[1]); p.poly(sp.concat(ed));
    p.F(S[2]); p.poly([[9,0.4],[17,0.6*big],[24.4,0.2],[31,-1.6*big],[34.6,-3.2*big],[31,0.2*big],[24.4,1.8*big],[17,2*big],[9,1.6]]);
    p.F(S[0]); p.poly([[10,-1.3],[17,-1.6*big],[24,-2.5*big],[29.6,-3.8*big],[29,-3.2*big],[23.6,-1.9*big],[17,-1.1*big],[10,-0.8]]);
    p.F(S[0]); p.rect(31.4,-4.6*big,1.6,0.6); // brilho na ponta
    p.F(S[2]); p.rect(11,-0.5,11,0.5); // canaleta
    if(mod==='carranca'){ // ondas gravadas na lâmina larga
      p.F(S[3]); [[13,0.2],[18,0],[23,-0.6]].forEach(([x,y])=>{ p.rect(x,y,1.6,0.5); p.rect(x+1.4,y-0.6,1.4,0.5); p.rect(x+2.6,y,1.2,0.5); }); }
    if(mod==='lunar'){ // fio carmim + lua gravada
      p.F(M.lua[1]); p.poly([[17,1.4],[24.4,1.3],[31,-0.3],[34.4,-2.9],[31,0.2],[24.4,1.8],[17,2]]);
      p.F(M.moon[1]); p.ell(15,-0.4,1.6,1.6); p.F(S[1]); p.ell(15.7,-0.8,1.3,1.3); }
    if(mod==='carranca'){ const c=p.cx; if(c){ c.save(); c.translate(2.6,0); } carrancaCabo(p,M); if(c) c.restore(); return; }
    // concha de latão + guarda-mão (arco por baixo do punho até o pomo)
    p.F(M.wood[2]); p.rect(-4.4,-1.3,13,2.6); p.F(M.wood[1]); p.rect(-4.4,-1.3,13,1);
    p.F(B[3]); p.ell(8.8,0.2,2.2,4.8); p.F(B[1]); p.ell(8.6,0,1.6,4.2); p.F(B[0]); p.rect(8,-3.4,0.9,2.2); p.F(B[2]); p.rect(8.4,1.4,1,2);
    p.F(B[3]); p.cap(P2(8.6,4),P2(2,6.8),1.6,1.6); p.cap(P2(2,6.8),P2(-4.6,2.2),1.6,1.5);
    p.F(B[1]); p.cap(P2(8.2,3.6),P2(2,6.2),0.8,0.8); p.cap(P2(2,6.2),P2(-4,2),0.8,0.7);
    p.F(B[3]); p.ell(-5,0.2,2,2); p.F(B[1]); p.ell(-5.2,0,1.5,1.5); p.F(B[0]); p.rect(-5.8,-0.9,0.8,0.7);
  }
  // cabo de carranca: cabeça de bicho entalhada (juba pintada, olho arregalado, boca aberta pro lado da lâmina)
  function carrancaCabo(p,M){
    const W=M.woodC, R=M.paintR, G=M.paintG;
    p.F(W[3]); p.rect(-5,-1.6,11,3.2); p.F(W[1]); p.rect(-5,-1.6,11,1.2); p.F(R[1]); p.rect(-1,-1.6,1.2,3.2); p.F(G[1]); p.rect(2.4,-1.6,1.2,3.2);
    // juba (raios pintados)
    p.F(R[3]); [[-5,-3],[-2,-5.6],[2,-6.6],[6,-6]].forEach(([dx,dy])=>p.poly([[6.4,0],[6.4+dx*0.3,-1+dy*0.3],[6.4+dx,dy],[7.4,-1]]));
    p.F(R[1]); [[-4.4,-2.8],[-1.6,-5],[2,-5.8],[5.4,-5.2]].forEach(([dx,dy])=>p.poly([[6.6,0],[6.6+dx,dy],[7.6,-0.6]]));
    p.F(G[2]); [[-4,3.4],[0,5],[4,5]].forEach(([dx,dy])=>p.poly([[6.6,0.6],[6.6+dx,dy],[7.8,0.8]]));
    // cara
    p.F(W[3]); p.ell(8.4,0,3.6,4.2); p.F(W[1]); p.ell(8.2,-0.3,3,3.6); p.F(W[0]); p.ell(7.4,-1.8,1.2,1);
    p.F('#fffbe8'); p.ell(8.6,-1.4,1.3,1.1); p.F('#170b1c'); p.rect(8.9,-1.8,0.8,0.8);
    p.F(R[2]); p.poly([[9.6,0.8],[12,0.4],[11.6,2.6],[9.2,2.4]]); p.F('#fffbe8'); p.rect(9.8,0.6,0.6,0.7); p.rect(10.8,0.6,0.6,0.7); p.rect(10.2,2,0.6,0.6);
    p.F(R[1]); p.ell(10.4,-0.4,0.9,0.7); // narigão
    // pomo: rabo enrolado
    p.F(W[2]); p.ell(-5.4,0,2.2,2.2); p.F(W[1]); p.ell(-5.6,-0.3,1.5,1.5); p.F(G[1]); p.rect(-6.2,-0.8,1.2,0.8);
  }

  /* ---------- garrucha (local: origem = punho, +x = cano) ---------- */
  function garrucha(p,M,mod,fingers){
    const I=M.gunIron, W=M.gunWood, B=M.brass;
    // coronha curva pra baixo/trás
    p.F(W[3]); p.poly([[-3,-3],[6,-3.2],[5.4,1],[1.6,2.4],[-1,6.8],[-5.2,7],[-4.6,3],[-3.6,0]]);
    p.F(W[1]); p.poly([[-2.4,-2.4],[5.4,-2.6],[4.8,0.6],[1.2,1.8],[-1.4,6.2],[-4.4,6.2],[-4,2.8],[-3,0]]);
    p.F(W[0]); p.poly([[-2,-2.2],[4.6,-2.4],[4.4,-1.6],[-1.8,-1.4]]); p.F(W[2]); p.poly([[-1.4,6.2],[-4.4,6.2],[-4.2,5]]);
    p.F(B[2]); p.ell(-3.4,6.8,2,1.5); p.F(B[0]); p.rect(-4.2,6,1,0.6);
    // cano
    p.F(I[3]); p.rect(3.4,-4,16,3.4); p.F(I[1]); p.rect(3.6,-3.8,15.6,2.6); p.F(I[0]); p.rect(4.4,-3.8,14,0.8); p.F(I[2]); p.rect(3.6,-1.8,15.6,0.6);
    p.F(B[2]); p.rect(7,-4.4,1.4,4); p.rect(13.4,-4.4,1.4,4); p.F(B[0]); p.rect(7,-4.4,0.6,1.6); p.rect(13.4,-4.4,0.6,1.6);
    p.F(I[3]); p.rect(18.8,-4.6,1.8,4.6); p.F(I[2]); p.rect(19,-4.2,1.2,3.6);
    // cão (martelo de pederneira), caçoleta e gatilho
    p.F(I[3]); p.poly([[0.6,-2.8],[1.4,-6.4],[3.4,-6.6],[3.6,-5.4],[2.4,-5],[2.6,-2.8]]); p.F(I[1]); p.rect(1.6,-6.2,1.4,1);
    p.F(B[1]); p.rect(-0.4,-2.4,4.6,1.6); p.F(B[3]); p.rect(-0.4,-1,4.6,0.4);
    p.F(B[2]); p.cap(P2(1.6,1),P2(3.6,2.8),0.8,0.8); p.cap(P2(3.6,2.8),P2(5,1),0.8,0.8);
    if(mod==='faisca'){ // bobina de cobre enrolada no cano + faíscas azuis
      const C=M.copper, Z=M.spark;
      p.F(C[3]); for(let x=9;x<18;x+=1.6) p.rect(x,-4.4,0.9,4); p.F(C[0]); for(let x=9;x<18;x+=1.6) p.rect(x,-4.4,0.5,1.4);
      p.F(Z[3]); p.ell(21.4,-2.4,2.6,3); p.F(Z[2]); p.poly([[20.6,-6.8],[22.6,-4.6],[21.4,-4],[24.4,-1.6],[20.8,-3.2],[21.6,-3.8]]); p.F(Z[0]); p.rect(21,-4.6,1,1);
      p.F(Z[2]); p.poly([[10.6,-4.4],[11.8,-7.6],[12.2,-5.6],[13.4,-8.4],[12.8,-4.4]]); p.poly([[15,-4.4],[15.6,-6.8],[16.6,-5.4],[16.4,-4.4]]); p.F(Z[1]); p.rect(11.6,-6.4,0.8,1.2); p.rect(13,-7.8,0.6,1);
      p.F(Z[2]); p.rect(-4.6,4,1.2,3.6); p.F(Z[1]); p.rect(-4.4,4,0.6,3); } // borla azul
    if(fingers){ const S=M.skin; // dedos fechados por cima da coronha
      p.F(S[3]); p.rect(-2.8,-1.6,5.2,3.6); p.F(S[1]); p.rect(-2.6,-1.4,4.8,3); p.F(S[2]); p.rect(-2.6,0.2,4.8,0.6); p.rect(-0.6,-1.4,0.5,3); p.rect(1.2,-1.4,0.5,3); p.F(S[0]); p.rect(-2.2,-1.4,3.4,0.6); }
  }

  /* ---------- âncora (local: origem = anel, +x = haste até a cruz) ---------- */
  function ancora(p,M,s){
    const I=M.iron, X=M.ironX||M.iron, L=(n)=>n*s;
    // cepo (travessa de madeira perto do anel)
    p.F(M.wood[3]); p.rect(L(3.4),L(-8),L(3),L(16)); p.F(M.wood[1]); p.rect(L(3.8),L(-7.6),L(2.2),L(15.2)); p.F(M.wood[0]); p.rect(L(3.8),L(-7.6),L(0.8),L(14));
    p.F(M.brass[2]); p.rect(L(3.4),L(-1.6),L(3),L(3.2));
    // anel
    p.F(I[3]); p.ell(0,0,L(3.4),L(3.4)); p.F(I[1]); p.ell(0,0,L(2.8),L(2.8)); p.F(I[3]); p.ell(0,0,L(1.5),L(1.5)); p.F(I[0]); p.rect(L(-1.8),L(-2.6),L(1.6),L(0.8));
    // haste
    p.F(I[3]); p.cap(P2(L(2.4),0),P2(L(30),0),L(4),L(4.6)); p.F(I[1]); p.cap(P2(L(2.6),L(-0.3)),P2(L(29.6),L(-0.3)),L(2.8),L(3.2)); p.F(X[0]); p.rect(L(5),L(-1.6),L(22),L(0.8)); p.F(I[2]); p.rect(L(6),L(0.6),L(22),L(0.9));
    // braços e unhas (patas em pá)
    [-1,1].forEach(sg=>{ const c=P2(L(30),0), m=P2(L(28.4),L(sg*7.6)), t=P2(L(23),L(sg*11.6));
      p.F(I[3]); p.cap(c,m,L(4.6),L(3.8)); p.cap(m,t,L(3.8),L(2.6));
      p.F(I[1]); p.cap(P2(c.x,c.y-L(0.3)),P2(m.x,m.y-L(0.3)),L(3),L(2.4)); p.cap(P2(m.x,m.y-L(0.3)),P2(t.x,t.y-L(0.3)),L(2.4),L(1.6));
      p.F(I[3]); p.poly([[t.x+L(4.4),t.y+L(sg*1.4)],[t.x-L(3.4),t.y-L(sg*2.6)],[t.x-L(1.6),t.y+L(sg*3.6)]]);
      p.F(I[1]); p.poly([[t.x+L(3),t.y+L(sg*1.2)],[t.x-L(2.2),t.y-L(sg*1.6)],[t.x-L(1),t.y+L(sg*2.4)]]); p.F(X[0]); p.rect(t.x-L(1),t.y-L(sg>0?1:-0.2)-L(0.4),L(1.6),L(0.6)); });
    p.F(I[3]); p.ell(L(30.4),0,L(3),L(3)); p.F(I[1]); p.ell(L(30.2),L(-0.3),L(2.2),L(2.2));
    if(M.iron===M.ironL){ p.F(M.moon[1]); p.ell(L(17),0,L(2.4),L(2.4)); p.F(I[1]); p.ell(L(17.8),L(-0.6),L(2),L(2)); p.F(M.lua[0]); p.rect(L(16),L(-0.4),L(0.6),L(0.6)); }
  }
  // corrente (elos alternados de frente/de lado) de a até b, no espaço do mundo
  function corrente(p,M,a,b,w){
    const I=M.iron, dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, n=Math.max(1,Math.round(L/(3.2*w)));
    for(let k=0;k<n;k++){ const t=(k+0.5)/n, c={x:a.x+dx*t,y:a.y+dy*t}, ang=Math.atan2(dy,dx);
      if(k%2){ p.F(I[3]); p.cap({x:c.x-Math.cos(ang)*1.6*w,y:c.y-Math.sin(ang)*1.6*w},{x:c.x+Math.cos(ang)*1.6*w,y:c.y+Math.sin(ang)*1.6*w},1.4*w,1.4*w); p.F(I[1]); p.cap({x:c.x-Math.cos(ang)*1.4*w,y:c.y-Math.sin(ang)*1.4*w-0.3},{x:c.x+Math.cos(ang)*1.4*w,y:c.y+Math.sin(ang)*1.4*w-0.3},0.6*w,0.6*w); }
      else { p.F(I[3]); p.ell(c.x,c.y,2*w,1.5*w,ang); p.F(I[1]); p.ell(c.x,c.y-0.2,1.5*w,1*w,ang); p.F(I[3]); p.ell(c.x,c.y,0.9*w,0.4*w,ang); } }
  }

  /* ---------- canhão de mão (local: origem = punho na alça, +x = boca) ---------- */
  function canhao(p,M,P){
    const B=M.brass, I=M.iron, cy=-5.4;
    // alça de madeira descendo até a mão
    p.F(M.wood[3]); p.poly([[-2.4,cy+2],[2.6,cy+2],[2,4],[-1.6,4]]); p.F(M.wood[1]); p.poly([[-1.8,cy+2],[2,cy+2],[1.4,3.4],[-1.2,3.4]]);
    // culatra (bola) e corpo de bronze
    p.F(B[3]); p.ell(-12,cy,2.6,2.6); p.F(B[1]); p.ell(-12.2,cy-0.3,1.9,1.9);
    p.F(B[3]); p.poly([[-11,cy-5.4],[24,cy-4.4],[24,cy+4.4],[-11,cy+5.4]]);
    p.F(B[1]); p.poly([[-10.6,cy-4.8],[23.6,cy-3.8],[23.6,cy+3.6],[-10.6,cy+4.6]]);
    p.F(B[2]); p.poly([[-10.6,cy+1.2],[23.6,cy+1],[23.6,cy+3.6],[-10.6,cy+4.6]]); p.F(B[3]); p.rect(-10.6,cy+3.4,34,1);
    p.F(B[0]); p.poly([[-10,cy-4],[22,cy-3.2],[22,cy-2.2],[-10,cy-2.8]]);
    // anéis de ferro, ouvido e boca boca-de-sino
    p.F(I[2]); [-6,4,14].forEach(x=>{ p.rect(x,cy-5.2,2,10.4); }); p.F(I[0]); [-6,4,14].forEach(x=>p.rect(x,cy-5.2,0.8,2.4));
    p.F(B[3]); p.poly([[23,cy-4.6],[29,cy-6.8],[30,cy-6.4],[30,cy+6.4],[29,cy+6.8],[23,cy+4.6]]);
    p.F(B[1]); p.poly([[23.4,cy-4.2],[28.8,cy-6.2],[29.2,cy-5.6],[29.2,cy+5],[28.6,cy+5.8],[23.4,cy+4]]); p.F(B[0]); p.rect(24,cy-4.4,4,0.8);
    p.F(I[3]); p.ell(29.6,cy,1.2,5.4); p.F('#170b1c'); p.ell(29.8,cy,0.8,4);
    p.F(I[3]); p.rect(-9,cy-6.4,1.6,1.4); // ouvido (pavio)
    p.F(M.fuse[2]); p.cap(P2(-8.2,cy-6.4),P2(-9.8,cy-9.4),0.8,0.7);
    // caveirinha gravada (marca da barca)
    p.F(B[2]); p.ell(9,cy,2,1.8); p.F(B[0]); p.rect(8,cy-0.6,0.8,0.8); p.rect(9.4,cy-0.6,0.8,0.8);
  }

  /* ---------- papagaio de pano (local: origem = pés no ombro, +x = frente) ---------- */
  function papagaio(p,M,bob,flap){
    const G=M.pG, R=M.fR, Y=M.fYl, Bl=M.fBl, ST=M.stitch;
    // rabo de retalho
    p.F(Bl[3]); p.poly([[-2,-3],[-7.4,3.6],[-5.6,4.4],[-0.6,-1.4]]); p.F(R[2]); p.poly([[-1.4,-2.4],[-6,4.8],[-4.4,5.2],[0,-1]]); p.F(R[1]); p.poly([[-1,-2],[-5,4.2],[-4.4,4.4],[-0.4,-1.2]]);
    // corpo (pano verde) + barriga de retalho amarelo
    p.F(G[3]); p.ell(0,-5.4+bob,4,5); p.F(G[1]); p.ell(-0.2,-5.8+bob,3.4,4.4); p.F(G[2]); p.ell(-1.2,-4+bob,2.4,3); p.F(G[0]); p.ell(1,-7.6+bob,1.4,1.6);
    p.F(Y[1]); p.ell(1.8,-4.2+bob,1.6,2.6); p.F(ST[2]); [[1,-6],[2.4,-5],[1.2,-3.6],[2.6,-2.6]].forEach(([x,y])=>p.rect(x,y+bob,0.6,0.4));
    // asa (retalho vermelho e azul com pontos de linha)
    const wy=flap?-2.6:0;
    p.F(R[3]); p.poly([[-2.6,-7.6+bob],[1,-6.8+bob+wy],[0,-2.6+bob],[-3.4,-1.6+bob]]); p.F(R[1]); p.poly([[-2.2,-7+bob],[0.6,-6.4+bob+wy],[-0.2,-3+bob],[-2.8,-2.2+bob]]);
    p.F(Bl[1]); p.poly([[-2.8,-2.8+bob],[-0.2,-3.2+bob],[-1,-1.2+bob],[-3.4,-1+bob]]);
    p.F(ST[1]); [[-1.6,-6.2],[-0.6,-5],[-1.4,-3.8]].forEach(([x,y])=>p.rect(x,y+bob+(flap?-0.8:0),0.8,0.4));
    // cabeça + bico curvo + olho de botão
    const hy=-10.6+bob*1.4;
    p.F(G[3]); p.ell(1.4,hy,2.9,2.7); p.F(G[1]); p.ell(1.2,hy-0.3,2.4,2.2); p.F(G[0]); p.ell(0.6,hy-1.2,1,0.7);
    p.F(R[1]); p.ell(-0.4,hy+0.6,1.2,1.2); // bochecha de retalho
    p.F(Y[3]); p.poly([[3,hy-1.6],[5.8,hy-0.8],[6,hy+1.6],[4.6,hy+2.4],[3.2,hy+1.2]]); p.F(Y[1]); p.poly([[3.2,hy-1.2],[5.4,hy-0.6],[5.6,hy+1],[3.4,hy+0.6]]); p.F(Y[2]); p.rect(4.4,hy+1,1,1.2);
    p.F('#170b1c'); p.ell(2.2,hy-0.6,1,1); p.F('#fffbe8'); p.rect(2,hy-1.2,0.5,0.5); p.F(ST[2]); p.rect(1.4,hy-0.7,0.4,0.4); p.rect(2.8,hy-0.7,0.4,0.4);
    p.F(R[1]); p.poly([[0.2,hy-2.4],[-1.2,hy-4.6],[0.8,hy-3],[1.4,hy-5],[1.6,hy-2.4]]); // topete
    // pés agarrando a dragona
    p.F(Y[3]); p.rect(-1.6,-0.8,1,1.4); p.rect(0.8,-0.8,1,1.4); p.F(Y[2]); p.rect(-2,0.2,1.8,0.6); p.rect(0.4,0.2,1.8,0.6);
  }

  // fumaça de pólvora (bolotas cinza-claro) em c
  function puff(p,M,c,r){ const S=M.smoke; p.F(S[3]); p.ell(c.x+0.6,c.y+r*0.2,r,r*0.84); p.F(S[2]); p.ell(c.x,c.y,r*0.92,r*0.78); p.F(S[1]); p.ell(c.x-r*0.2,c.y-r*0.24,r*0.62,r*0.5); p.F(S[0]); p.ell(c.x-r*0.34,c.y-r*0.4,r*0.24,r*0.2); }

  /* ---------- ferramenta da mão da frente (alfanje e os props do kit) + ícone do Arsenal ---------- */
  const tool={nome:'Alfanje e garrucha',len:PROPLEN,draw(p,M,b,ang,P){
    const mod=MOD(P), PM=pm(M,mod);
    if(P.icon){ // ícone: o objeto que dá nome ao modelo
      p.xf(ang,b.x,b.y);
      if(mod==='faisca') garrucha(p,PM,mod,false);
      else if(mod==='lunar') ancora(p,PM,1);
      else alfanje(p,PM,mod);
      p.id(); return;
    }
    const kind=P.prop===undefined?'alfanje':P.prop;
    if(!kind) return;
    if(kind==='alfanje'){ p.xf(ang,b.x,b.y); alfanje(p,PM,mod); p.id(); return; }
    if(kind==='ancora'){ p.xf(ang,b.x-Math.cos(ang)*1,b.y-Math.sin(ang)*1); ancora(p,PM,1.25); p.id(); return; }
    if(kind==='canhao'){ p.xf(ang,b.x,b.y); canhao(p,M,P); p.id(); return; }
    if(kind==='corrente'){ p.id();
      if(P.anc){ const e={x:b.x+P.anc[0],y:b.y+P.anc[1]}; corrente(p,PM,b,e,1); const a=(P.ancA||0)*RAD; p.xf(a,e.x,e.y); ancora(p,PM,0.95); p.id(); }
      else { const e=loc(b,ang,13,0); corrente(p,PM,b,e,1); } // a corrente segue pra fora (o motor desenha o resto e a âncora)
      return; }
  }};

  const B=RECRUTA_BASE.make({
    f:1, rim:'#ffd8a8', trail:'#e8f2ff',
    skins:{media:{nome:'Pele média',hex:'#a8683e'}, escura:{nome:'Pele escura',hex:'#6a3e26'}, clara:{nome:'Pele clara',hex:'#dcaa80'}},
    body:{tsx:1.22,shF:-9.4,shB:9,wU:9.8,wE:8.4,wW:6.8,fist:1.26},
    guard:{aFs:62,aFe:98,bA:122,aBs:28,aBe:84,lean:10},
    comboName:'Combo de alfanje', strikes:{names:{atkH:'Talho',atkV:'Corte de cima',atkS:'Estocada',atkSpin:'Giro de casaca',atkFin:'Corte de abordagem'}}, specialName:'Especial: tiro de garrucha',
    top:'top', leg:{pants:'pants',boot:'boot',sole:'sole',mud:'mud',
      extra:(p,M,hip,knee,ankle,front,{vol})=>{ // bota de cano alto com dobra e fivela
        const BT=M.boot, BX=M.bootX, k0=lerp(knee,ankle,0.1), k1=lerp(knee,ankle,0.3);
        vol(p,lerp(knee,ankle,0.2),ankle,11.6,10,BT,BX,{l0:0.05,l1:0.7,h0:0.1,h1:0.4});
        vol(p,k0,k1,12.8,12.2,BT,BX,{l0:0.1,l1:0.9,h0:0.2,h1:0.7}); p.F(BT[3]); p.cap(lerp(k0,k1,0.86),k1,12,11.8); p.F(BT[0]); p.cap(k0,lerp(k0,k1,0.08),11.6,11.6);
        if(front){ const q=lerp(knee,ankle,0.62); p.F(M.strap[2]); p.cap({x:q.x-5.4,y:q.y-0.6},{x:q.x+5.4,y:q.y+0.4},1.8,1.8); p.F(M.brass[1]); p.rect(q.x+1,q.y-1.4,2.2,2.2); p.F(M.brass[3]); p.rect(q.x+1.6,q.y-0.8,1,1); } }},
    arm:{style:'long',sleeve:'coat',extra:(p,M,sh,el,wr,front,P,{vol,wE,wW})=>{ // punho virado dourado + babado da blusa
      const c0=lerp(el,wr,0.5), c1=lerp(el,wr,0.76);
      vol(p,c0,c1,wE+3.8,wW+4.6,M.coat,M.coatX,{l0:0.1,l1:0.9});
      p.F(M.gold[2]); p.cap(c0,lerp(c0,c1,0.14),wE+3.6,wE+3.4); p.F(M.gold[1]); p.cap(lerp(c0,c1,0.9),c1,wW+4.6,wW+4.6); p.F(M.gold[0]); p.cap(lerp(c0,c1,0.94),c1,wW+2,wW+2);
      const bt=lerp(c0,c1,0.5); p.F(M.brass[2]); p.ell(bt.x,bt.y,1,1); p.F(M.brass[0]); p.rect(bt.x-0.6,bt.y-0.7,0.6,0.5);
      const f0=lerp(el,wr,0.82), f1=lerp(el,wr,0.92); p.F(M.top[2]); p.cap(f0,f1,wW+3.4,wW+1.6); p.F(M.top[0]); p.cap(f0,lerp(f0,f1,0.5),wW+2.6,wW+2); }},
    mats:()=>({
      top:'#eadcc2', coat:'#a64a40', sash:'#2c7484', pants:'#352a2c', boot:'#3e2c22', glove:'#4c3020', hair:'#24140e', hat:'#2e2638', strap:'#6a4426',
      sole:['#a08a70','#5a4a3a','#3a2e24','#1e1812'], mud:['#a88a64','#6e5638','#46361e','#241a0e'],
      gold:['#fff0a0','#e3b23c','#9a7418','#4a380c'], brass:['#fff4c0','#e0b048','#946a20','#4a3410'],
      steel:['#ffffff','#cdd6e2','#7c879c','#363c50'], wood:['#e8c08a','#a8784a','#6a4426','#341e10'], woodDk:['#c8946a','#7a4a2a','#4a2a16','#24120a'],
      iron:['#b0b6c8','#5a6072','#32364a','#16181f'], ironX:['#d8dcea','#6a7082','#3a3e52','#16181f'], fuse:['#fff4d0','#d8c08a','#9a8050','#4e4028'],
      fR:['#ff9a8a','#e0302a','#8a1a18','#480a0a'], fYl:['#fff4a0','#f2c230','#a8801a','#5a420a'], fBl:['#b8dcff','#2a6ad8','#1a3a90','#0a1a48'],
      pG:['#c8ffb0','#4cb84a','#25703a','#0e3418'], stitch:['#f8e4b0','#d8b878','#8a7040','#4a3a20'], patch:['#5a4a58','#2a1e28','#1a1218','#0c080c'],
      flame:['#ffffff','#fff07a','#ffa424','#ff5a1e'], smoke:['#ffffff','#dcd8e4','#9e98ac','#5a5468'], shadow:['#5a4a60','#2a1e30','#1a1220','#0c0810'],
      water:['#eafcff','#7ad8f0','#2a8ab8','#123a60'], glow:['#fffbe0','#c8ff6a','#5ac83a','#1e5a18'],
      gunIron:['#b0b6c8','#5a6072','#32364a','#16181f'], gunWood:['#e8c08a','#a8784a','#6a4426','#341e10'],
      // modelos: carranca (aço quente + madeira pintada), faísca (cobre e azul elétrico), lunar (ferro carmim + lua)
      steelC:['#fff8e8','#e2d2ba','#9c8672','#463a30'], woodC:['#f0c890','#c0703a','#7a3a1e','#3a1a0c'],
      paintR:['#ff9a8a','#d8302a','#8a1a18','#480a0a'], paintG:['#b8ffb8','#3aa84a','#1e6a2a','#0c3414'],
      copper:['#ffe0c0','#d88a4a','#8a4a22','#40200c'], spark:['#ffffff','#b8f4ff','#3ac0ff','#1a5aa0'],
      lua:['#ffe8e8','#ff6a6a','#b0203a','#5a0c22'], ironL:['#e8a0b4','#8a2a48','#4a1028','#200818'], ironLX:['#ffd0dc','#a03a5a','#5a1430','#200818'],
      steelL:['#fff0f4','#f0bccb','#a05a74','#4a2034'], moon:['#fffbec','#f2e0b0','#bca064','#5c4628'],
    }),
    torso:(p,M,sk,P)=>{
      const C=M.coat, X=M.coatX, G=M.gold, S=M.sash;
      // blusa: decote com cordão cruzado
      p.F(M.skin[2]); p.poly([[-1.8,-30.8],[3,-30.8],[0.8,-23.4]]); p.F(M.skin[1]); p.poly([[-1,-30.8],[2.4,-30.8],[0.8,-25]]);
      p.F(M.strap[2]); [[-1.2,-29],[-0.4,-27],[0.2,-25.2]].forEach(([x,y])=>{ p.cap(P2(x,y),P2(x+2.4,y+1.4),0.6,0.6); p.cap(P2(x+2.4,y),P2(x,y+1.4),0.6,0.6); });
      // casaca: painel de lá (sombra) e de cá (luz), aberta no meio
      p.F(C[3]); p.poly([[-3,-31],[-8.8,-28.6],[-10.8,-24.4],[-10,-19],[-8.2,-13],[-8.6,-8],[-10.2,-2.6],[-10.6,3.6],[-2.6,3.6],[-2,-14],[-2.4,-26]]);
      p.F(C[2]); p.poly([[-3,-30.4],[-8.4,-28.2],[-10.2,-24.4],[-9.4,-19],[-7.6,-13],[-8,-8],[-9.6,-2.6],[-10,3.6],[-3.2,3.6],[-2.6,-14],[-3,-26]]);
      p.F(X[2]); p.poly([[-6.4,-29],[-3,-30.4],[-3,-26],[-2.6,-14],[-3.2,3.6],[-5.8,3.6],[-5.4,-14]]);
      p.F(C[1]); p.poly([[3.6,-31],[9.2,-27.8],[11,-23],[10.8,-18],[8.6,-13.4],[8,-9],[9.8,-2.6],[10.2,3.6],[3.2,3.6],[2.6,-14],[1.6,-25]]);
      p.F(X[2]); p.poly([[3.2,3.6],[2.6,-14],[1.6,-25],[3,-29.6],[4.2,-25],[4.4,-14],[5,3.6]]);
      p.F(C[0]); p.poly([[5.4,-30.2],[9.2,-27.8],[10.8,-23.4],[8.6,-24.2],[6.2,-27.6]]); p.F(X[0]); p.rect(7.6,-27.6,1.4,0.8);
      p.F(C[2]); p.poly([[8,-9],[9.8,-2.6],[10.2,3.6],[7,3.6],[6.6,-8]]);
      // lapelas viradas com galão
      p.F(X[1]); p.poly([[3.4,-31],[8,-28.8],[5.6,-19.2],[3,-21.6]]); p.F(C[2]); p.poly([[5.6,-19.2],[3,-21.6],[4.2,-21.4]]);
      p.F(G[1]); p.cap(P2(3.6,-30.6),P2(3,-21.6),0.9,0.9); p.cap(P2(8,-28.8),P2(5.6,-19.2),0.8,0.8);
      p.F(C[3]); p.poly([[-3,-31],[-7,-29.6],[-4.6,-20.4],[-2.4,-22.4]]); p.F(G[2]); p.cap(P2(-3,-30.6),P2(-2.6,-22.4),0.8,0.8);
      // galão nas bordas da frente + botões de latão
      p.F(G[1]); p.cap(P2(3,-21.6),P2(3.4,3.4),0.9,0.9); p.F(G[2]); p.cap(P2(-2.6,-22.4),P2(-3,3.4),0.8,0.8);
      [-17.6,-12.8,-8].forEach(y=>{ p.F(M.brass[3]); p.ell(4.8,y,1.2,1.2); p.F(M.brass[1]); p.ell(4.7,y-0.2,0.9,0.9); p.F(M.brass[0]); p.rect(4.2,y-0.8,0.6,0.5); });
      // correia da âncora (do ombro de cá ao quadril de lá) com argola
      const a={x:7,y:-30.6}, b={x:-10.6,y:-6}, dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy), nx=-dy/L, ny=dx/L;
      p.F(M.strapX[3]); p.cap(a,b,4.2,4.2); p.F(M.strap[1]); p.cap({x:a.x+nx*0.4,y:a.y+ny*0.4},{x:b.x+nx*0.4,y:b.y+ny*0.4},3.2,3.2); p.F(M.strap[0]); p.cap({x:a.x+nx*1.2,y:a.y+ny*1.2},{x:b.x+nx*1.2,y:b.y+ny*1.2},0.7,0.7);
      p.F(M.strap[2]); [0.25,0.5,0.75].forEach(t=>p.rect(a.x+dx*t-1.6,a.y+dy*t-0.3,3.2,0.6));
      const rg={x:a.x+dx*0.36,y:a.y+dy*0.36}; p.F(M.brass[3]); p.ell(rg.x,rg.y,2.2,2.2); p.F(M.brass[1]); p.ell(rg.x,rg.y,1.7,1.7); p.F(M.strap[1]); p.ell(rg.x,rg.y,0.8,0.8);
      // faixa na cintura (azul-petróleo) com nó do lado de cá
      p.F(S[3]); p.poly([[-10.8,-6],[10.6,-6],[10.8,0.4],[-11.2,0.4]]); p.F(S[1]); p.poly([[-10.6,-5.4],[10.4,-5.4],[10.6,-0.2],[-11,-0.2]]);
      p.F(S[2]); p.poly([[-10.6,-5.4],[-4,-5.4],[-4.4,-0.2],[-11,-0.2]]); p.F(S[3]); [[-8,-5],[-2,-5],[3,-5]].forEach(([x,y])=>p.poly([[x,y],[x+1,y],[x+3,y+4.6],[x+2,y+4.6]]));
      p.F(S[0]); p.rect(0,-5.2,8,0.7);
      p.F(S[3]); p.ell(7.2,-2.8,3,2.6); p.F(S[1]); p.ell(7,-3,2.4,2); p.F(S[0]); p.ell(6.4,-3.8,1,0.7);
    },
    // costas (vw / quina): casaca inteira com costura central e galão nas abas
    backTorso:(p,M)=>{ const C=M.coat, G=M.gold;
      p.F(C[2]); p.poly([[-11,-29],[11,-29],[12.6,-20],[10.6,-3.6],[-10.6,-3.6],[-12.6,-20]]); p.F(C[1]); p.poly([[-11,-29],[-1,-30],[-1.4,-3.6],[-10.6,-3.6],[-12.6,-20]]);
      p.F(C[0]); p.poly([[-10.4,-28.4],[-5,-29.4],[-6,-24],[-10.6,-22]]); p.F(C[3]); p.rect(-0.4,-29,0.8,25.4);
      p.F(G[1]); p.rect(-4,-6.4,8,1); p.F(M.brass[1]); p.ell(-2.4,-5.8,0.9,0.9); p.ell(2.4,-5.8,0.9,0.9);
      p.F(M.sash[2]); p.rect(-10.8,-4.6,21.4,4.4); p.F(M.sash[1]); p.rect(-10.8,-4.6,21.4,1.4); },
    // abas compridas da casaca e pontas da faixa, por cima das pernas (espaço do tronco)
    overLegs:(p,M,sk,P)=>{ const C=M.coat, X=M.coatX, G=M.gold, S=M.sash;
      const sw=Math.max(-7,Math.min(7,-(P.lean||0)*0.16+(P.aba||0)*5+(P.rot?-P.rot*0.03:0))), hy=15.6;
      // aba de trás (lado de lá)
      const bt=[[-11,-0.8],[-2.4,-0.8],[-3,hy-2.4],[-6.6,hy+0.2],[-13.6+sw,hy+1.2],[-12.6+sw*0.5,6]];
      p.F(C[3]); p.poly(bt.map(([x,y])=>[x-0.7,y+0.7])); p.F(C[2]); p.poly(bt);
      p.F(X[2]); p.poly([[-11,-0.8],[-7,-0.8],[-9.2,hy+0.6],[-13.6+sw,hy+1.2],[-12.6+sw*0.5,6]]); p.F(C[3]); p.poly([[-6.2,1],[-5.4,1],[-7,hy],[-7.8,hy]]);
      p.F(G[2]); p.cap(P2(-3,hy-2.4),P2(-6.6,hy+0.2),1,1); p.cap(P2(-6.6,hy+0.2),P2(-13.6+sw,hy+1.2),1,1);
      // aba de cá (mais curta, abre na frente)
      const nt=[[3.2,-0.8],[10.6,-0.8],[12.6+sw*0.4,hy-4.6],[9.4+sw*0.6,hy-2.2],[4.6,hy-3.8]];
      p.F(C[3]); p.poly(nt.map(([x,y])=>[x+0.6,y+0.7])); p.F(C[1]); p.poly(nt); p.F(C[0]); p.poly([[7,-0.6],[10.2,-0.6],[11.6+sw*0.4,hy-6.6],[9.4,hy-6]]);
      p.F(X[2]); p.poly([[3.2,-0.8],[5,-0.8],[5.6,hy-4],[4.6,hy-3.8]]);
      p.F(G[1]); p.cap(P2(4.6,hy-3.8),P2(9.4+sw*0.6,hy-2.2),1,1); p.cap(P2(9.4+sw*0.6,hy-2.2),P2(12.6+sw*0.4,hy-4.6),1,1); p.cap(P2(3.4,-0.6),P2(4.6,hy-3.8),0.9,0.9);
      // pontas da faixa saindo do nó
      const k={x:7.2,y:-1.6};
      p.F(S[3]); p.cap(k,{x:9.4+sw*0.5,y:10},2.2,1.6); p.cap(k,{x:5.6+sw*0.4,y:8.6},2,1.4);
      p.F(S[1]); p.cap({x:k.x,y:k.y-0.3},{x:9.2+sw*0.5,y:9.6},1.4,1); p.cap({x:k.x-0.2,y:k.y-0.3},{x:5.6+sw*0.4,y:8.2},1.2,0.8);
      p.F(G[1]); p.rect(8.4+sw*0.5,9.6,2,0.8); p.rect(4.6+sw*0.4,8.2,2,0.8); },
    behind:(p,M,sk,P,{torsoXf})=>{
      const mod=MOD(P), PM=pm(M,mod), busy=P.prop==='ancora'||P.prop==='corrente';
      // âncora nas costas (some quando está na mão)
      if(!busy){ const br=Math.round((P.br||0)*0.5), T=sk.T(-4,-40+br), a=sk.a+2.04;
        p.xf(a,T.x,T.y); ancora(p,PM,1.28); p.id();
        // elos pendurados do anel até a correia
        corrente(p,PM,T,sk.T(-6.4,-27),0.8); }
      p.id();
      // garrucha na mão de trás (atrás do tronco); sk._muz = boca do cano (tiro)
      sk._muz=null; sk._aim=!!P.mira;
      if(P.propB===undefined||P.propB==='garrucha'){ const a=Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x)+(P.gunA||0)*RAD; p.xf(a,sk.wrB.x,sk.wrB.y); garrucha(p,PM,mod,true); p.id(); sk._muz=loc(sk.wrB,a,21,-2.4); }
    },
    head:{brow:1.7, backStyle:'longo',
      back:(p,M,P)=>{ const H=M.hair, t=Math.max(-4,Math.min(4,(P.lean||0)*-0.1))+(P.flash?-2:0);
        // cabelo longo ondulado caindo nas costas
        p.F(H[3]); p.poly([[-3,-21],[-9.6,-18],[-12.6,-11],[-12,-4],[-13.6+t*0.4,3],[-12+t,9.6],[-7+t,12],[-4,6],[-2,-2],[-2,-12]]);
        p.F(H[2]); p.poly([[-3.4,-20.4],[-9,-17.6],[-11.8,-11],[-11.2,-4],[-12.8+t*0.4,2.6],[-11.2+t,8.6],[-7.4+t,10.8],[-4.4,5.4],[-2.6,-2],[-2.6,-12]]);
        p.F(H[1]); [[-8,-15,3.6],[-10.4,-8,3.2],[-10.6+t*0.3,-1,3],[-9.6+t*0.7,5.4,2.6]].forEach(([x,y,r])=>p.ell(x,y,r,r*1.1));
        p.F(H[0]); [[-9,-16.6],[-11.4,-9.6],[-11.4+t*0.3,-2.6],[-10.4+t*0.7,3.8]].forEach(([x,y])=>p.ell(x,y,1.2,0.8)); },
      hair:(p,M)=>{ const H=M.hair;
        // mecha da frente caindo pela orelha até o queixo + franja sob a aba
        p.F(H[2]); p.poly([[-6.6,-20],[0.6,-21],[0.4,-15],[-1,-9],[-0.4,-3],[-3,-1.6],[-5,-6],[-6.8,-12]]);
        p.F(H[1]); p.poly([[-5.6,-20],[0,-20.6],[-0.4,-15],[-1.6,-9.6],[-1.2,-4],[-3,-3.4],[-4.2,-7],[-5.8,-12.4]]); p.F(H[0]); p.rect(-3.6,-17,1,4); p.rect(-2.4,-9.6,0.8,3);
        p.F(H[1]); [[2,-19.4,2.4],[5.2,-19.8,2],[8.2,-19.6,1.6]].forEach(([x,y,r])=>p.ell(x,y,r,r*0.8)); p.F(H[0]); p.rect(3.6,-20.4,1.6,0.6);
        // argola de ouro
        p.F(M.gold[2]); p.ell(-3.2,-5.8,2.4,2.8); p.F(M.skin[2]); p.ell(-3.2,-5.6,1.3,1.8); p.F(M.gold[0]); p.rect(-5.3,-6.8,0.8,1.2); },
      stache:(p,M,P)=>{ // tapa-olho no olho de cá (com fita) + cicatriz na bochecha
        const PT=M.patch; p.F(PT[3]); p.ell(6.9,-13.1,3.8,3.3); p.F(PT[2]); p.ell(6.8,-13.3,3.3,2.8); p.F(PT[1]); p.ell(6,-14.2,1.6,1.1); p.F(PT[0]); p.rect(5.2,-14.8,1.2,0.6);
        p.F(PT[3]); p.cap(P2(3.4,-14.6),P2(-7.6,-19.8),1,1); p.cap(P2(10.2,-14.8),P2(12.2,-19.6),0.9,0.9); p.F(PT[1]); p.cap(P2(3,-15),P2(-7,-20),0.4,0.4);
        p.F(M.skin[3]); p.cap(P2(8.6,-9.6),P2(10.8,-7.4),0.6,0.5); p.F(M.skin[0]); p.cap(P2(9,-9.8),P2(11,-7.8),0.3,0.3); },
      hat:(p,M,P,{dome})=>{ const Hh=M.hat, HX=M.hatX, G=M.gold, sw=Math.max(-1,Math.min(1,((P.lean||0)+(P.rot||0)*0.3)/30)), up=P.plant===0?2.4:0;
        // pena de arara (de trás da copa, varre pra trás com o vento)
        const o={x:-2,y:-29}, m={x:-10-sw*3,y:-35+up+sw*2}, e={x:-18-sw*6,y:-37+up*2+sw*4};
        p.F(M.fR[3]); p.cap(o,m,3.4,3); p.cap(m,e,3,1.2); p.F(M.fR[1]); p.cap({x:o.x,y:o.y-0.4},{x:m.x,y:m.y-0.4},2.2,2); p.cap({x:m.x,y:m.y-0.4},{x:e.x,y:e.y-0.4},2,0.7);
        p.F(M.fBl[1]); p.cap(lerp(m,e,0.55),e,2.2,0.8); p.F(M.fYl[1]); p.cap(o,lerp(o,m,0.35),2.4,2); p.F(M.fR[0]); p.cap({x:o.x-1,y:o.y-1},{x:m.x,y:m.y-1.2},0.6,0.5);
        p.F(M.fR[2]); [0.3,0.5,0.7].forEach(t=>{ const q=lerp(o,e,t); p.rect(q.x-0.4,q.y+0.6,0.8,1.6); });
        // copa
        p.F(Hh[3]); p.poly(dome(2.6,-22.4,9.8,10.8,0,180,14));
        p.F(Hh[1]); p.poly(dome(2.6,-22.8,9.2,10.2,0,180,14));
        p.F(Hh[2]); p.poly(dome(2.6,-22.8,9.2,10.2,110,180,7).concat([[-1.6,-22.8]])); p.F(Hh[0]); p.poly([[5,-31.8],[9.2,-29.6],[11,-25.6],[7.6,-27.4]]);
        // aba virada do tricórnio (de lado: bico atrás e bico na frente)
        const top=[[19.4,-29.6],[13.6,-26.6],[8,-27.6],[3,-29.2],[-1.8,-27.8],[-7.4,-26.6],[-14.2,-29.4]], bot=[[-14.2,-29.4],[-10.4,-24.4],[-4,-21],[3,-20],[10,-21],[15.8,-24.4],[19.4,-29.6]];
        p.F(Hh[3]); p.poly(top.map(([x,y])=>[x,y-0.8]).concat(bot.map(([x,y])=>[x,y+0.9])));
        p.F(Hh[1]); p.poly(top.concat(bot));
        p.F(Hh[2]); p.poly([[-10.4,-24.4],[-4,-21],[3,-20],[10,-21],[15.8,-24.4],[12,-23.2],[3,-22.2],[-4,-22.6]]); p.F(HX[2]); p.poly([[-14.2,-29.4],[-10.4,-24.4],[-7.4,-26.6]]);
        p.F(Hh[0]); p.poly([[8,-27.6],[13.6,-26.6],[17,-28.2],[12.6,-25.4],[8.4,-26.4]]);
        // galão dourado na borda da aba + roseta
        p.F(G[2]); for(let k=0;k<top.length-1;k++) p.cap(P2(top[k][0],top[k][1]),P2(top[k+1][0],top[k+1][1]),1.4,1.4);
        p.F(G[1]); for(let k=0;k<top.length-1;k++) p.cap(P2(top[k][0],top[k][1]-0.3),P2(top[k+1][0],top[k+1][1]-0.3),0.7,0.7);
        p.F(M.fR[2]); p.ell(-2.2,-28,2.2,2); p.F(M.fR[1]); p.ell(-2.4,-28.3,1.5,1.4); p.F(G[1]); p.ell(-2.4,-28.3,0.7,0.7); }},
    tools:{mare:tool}, toolFor:()=>'mare',
    // papagaio de pano no ombro (por cima do braço da frente; segue o tronco)
    front:(p,M,sk,P)=>{ const q=sk.T(-6.6,-31.4), bob=Math.round((P.br||0)*0.6), flap=!!(P.fogo||P.fogoC||P.mouth===2);
      p.xf(sk.a*0.8,q.x,q.y); papagaio(p,M,bob,flap); p.id(); },
    // por cima de tudo (sem sombreamento): clarão, fumaça, estouro do canhão, rastro da corrente, redemoinho d'água
    fx:(p,M,sk,P,{star})=>{
      const F=M.flame, gy=154, cx=sk.hip.x;
      const cano=P.prop==='canhao'?loc(sk.wrF,sk.bDir,31,-5.4):null;
      if(P.fogo && sk._muz){ const m=sk._muz, a=Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x)+(P.gunA||0)*RAD;
        if(P.fogo>=2){ star(p,m,10,F[3],F[1]); star(p,m,6,F[1],F[0]); p.F(F[2]); p.cap(m,loc(m,a,16,0),3.2,0.6); p.F(F[0]); p.cap(m,loc(m,a,12,0),1.4,0.4); }
        else { star(p,m,6,F[2],F[0]); puff(p,M,loc(m,a,3,-1),3); } }
      if(P.fum){ const m=cano||sk._muz; if(m){ const n=P.fum; puff(p,M,{x:m.x-2,y:m.y-3-n*2},2.6+n*1.2); if(n>=2) puff(p,M,{x:m.x-8,y:m.y-7-n*2},2+n); if(n>=3) puff(p,M,{x:m.x+4,y:m.y-12-n},3.4); } }
      if(P.pavio && P.prop==='canhao'){ const e=loc(sk.wrF,sk.bDir,-9.8,-15); star(p,e,3.4,F[2],F[0]); p.F(F[1]); p.rect(e.x-2,e.y-2,1,1); p.rect(e.x+2,e.y-1,1,1); }
      if(P.fogoC && cano){ const a=sk.bDir;
        if(P.fogoC>=2){ star(p,loc(cano,a,6,0),20,F[3],F[2]); star(p,loc(cano,a,5,0),12,F[1],F[0]); p.F(F[2]); p.cap(cano,loc(cano,a,40,0),9,1); p.F(F[0]); p.cap(cano,loc(cano,a,30,0),3.6,0.6);
          puff(p,M,loc(cano,a,-4,-6),6); puff(p,M,loc(sk.wrF,a,-14,-8),5); }
        else { star(p,loc(cano,a,4,0),10,F[2],F[0]); puff(p,M,loc(cano,a,6,-4),7); puff(p,M,loc(cano,a,14,-10),5); } }
      if(P.giro){ // rastro circular da corrente girando em volta (elipse no chão, à altura da cintura)
        const W=M.smear, cy=sk.hip.y-14, rx=P.giro>=2?50:40, ry=11, a0=(P.giro*67)%360;
        for(let k=0;k<14;k++){ const a=(a0+k*16)*RAD, b=(a0+k*16+12)*RAD; p.F(k<5?W[0]:k<10?W[1]:W[2]); p.cap({x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry},{x:cx+Math.cos(b)*rx,y:cy+Math.sin(b)*ry},k<5?2.4:1.4,k<5?2.4:1.2); } }
      if(P.agua){ const Wt=M.water, n=P.agua, ry=4+n*1.6, rx=16+n*8;
        p.F(Wt[3]); p.ell(cx,gy-1,rx,ry); p.F(Wt[2]); p.ell(cx,gy-1.6,rx-3,ry-1.4); p.F(Wt[1]); p.ell(cx-2,gy-2.4,rx*0.6,ry*0.5); p.F(Wt[0]); p.rect(cx-rx*0.5,gy-3,4,0.8); p.rect(cx+rx*0.3,gy-2,3,0.8);
        // espiral subindo
        for(let k=0;k<(n>=3?14:n*4);k++){ const t=k/14, a=(k*52+n*30)*RAD, r=rx*(1-t*0.55), y=gy-4-t*(n>=3?96:40);
          p.F(k%3===0?Wt[0]:k%3===1?Wt[1]:Wt[2]); p.cap({x:cx+Math.cos(a)*r,y:y+Math.sin(a)*3},{x:cx+Math.cos(a+0.7)*r,y:y+Math.sin(a+0.7)*3-3},3.6-t*1.6,2); }
        // gotas saltando
        p.F(Wt[1]); [[-20,-10],[18,-14],[-12,-22],[24,-6],[6,-26]].forEach(([dx,dy],k)=>{ if(k<n+2){ p.ell(cx+dx*(0.6+n*0.2),gy+dy*(0.5+n*0.3),1.1,1.4); } });
        if(P.olho){ const ex=cx-30, ey=gy-30; p.F(M.glow[3]); p.ell(ex,ey,6,3.4); p.F(M.glow[2]); p.ell(ex,ey,4.6,2.4); p.F(M.glow[1]); p.ell(ex+0.6,ey,2.6,1.6); p.F('#170b1c'); p.rect(ex,ey-1.6,1.2,3.2); p.F(M.glow[0]); p.rect(ex-2,ey-1,1,0.8); }
      }
    },
    special:({G})=>({n:6,hits:{2:1},dur:i=>[110,80,70,120,110,140][i],pose:i=>G([
      {tw:-0.6,vsx:0.88,lean:-2,aFs:-10,aFe:-30,bA:-50,aBs:50,aBe:70,brow:1},
      {mira:1,lean:8,hx:4,aFs:-14,aFe:-36,bA:-60,aBs:86,aBe:90,brow:2,mouth:2},
      {mira:1,fogo:2,vsy:1.04,lean:2,hx:1,aFs:-14,aFe:-36,bA:-60,aBs:94,aBe:112,brow:2,mouth:2},
      {mira:1,fogo:1,fum:1,lean:-2,aFs:-10,aFe:-30,bA:-50,aBs:100,aBe:136,mouth:3},
      {fum:2,lean:4,aFs:10,aFe:60,bA:90,aBs:60,aBe:150,mouth:3,brow:3},{}][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      // parada: alfanje no ombro, garrucha solta ao lado, ginga de marujo (o papagaio balança junto)
      A.idle.nome='Parada (alfanje no ombro)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p);
        return K_({lean:3+1.4*s,br:s,hx:1.2*S(p/2),head:1.4*S(p-0.7),lFh:24,lFk:4+2*s,lBh:-22,lBk:-24+2*s,aFs:48+2*s,aFe:128+3*s,bA:214+2*s,aBs:14+2*s,aBe:56+3*s,gunA:20,blink:i===5?1:0,mouth:i>=4&&i<=6?3:0,aba:-0.2*s}); };
      const v0=A.victory.pose; A.victory.pose=(i,w)=>Object.assign(v0(i,w),{aBs:i>=3?164:-20,aBe:i>=3?178:20,gunA:i>=3?-20:0,fogo:i===4?2:i===5?1:0,fum:i>=5?(i===5?1:2):0});
      if(typeof MARE_KIT!=='undefined') Object.assign(A,MARE_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ if(sk._muz){ cv._muz=sc(sk._muz); if(sk._aim) cv._tip=cv._muz; } },
    FX:{special:{hits:[2],word:'BANG!'}, combo:{words:['TCHAC!','VUPT!','BANG!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',hat:'Tricórnio',coat:'Casaca',top:'Blusa',sash:'Faixa',pants:'Calça',boot:'Bota',strap:'Correia'},
  });
  return Object.assign({},B,{PROPLEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
