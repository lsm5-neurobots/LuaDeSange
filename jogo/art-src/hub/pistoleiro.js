/* PISTOLEIRO — fonte de arte (editável). Build: npm run art */
/* Zé Gatilho (rig próprio sobre RECRUTA_BASE, corpo masculino, mesmas medidas ax/G/top/w dos recrutas): pistoleiro do sertão.
   Silhueta: chapéu de couro de vaqueiro com aba virada na frente e atrás e estrelas de latão na copa, gibão de couro com
   pesponto, lenço vermelho no pescoço, cartucheira atravessada no peito, cinturão com dois coldres, perneira de couro,
   bota com espora, barba por fazer, bigode e um cigarro de palha apagado no canto da boca. Um revólver em cada mão.
   4 tons por material (luz quente → sombra roxa). Contrato: frame(skin, anim, fi[, step[, modelo]]) — igual à fogueteira.
   Campos extras de pose (kit em kits/ze.js):
     gr    = giro do revólver da frente no dedo (graus, soma no ângulo da arma)  · grB = idem, revólver de trás
     noF / noB = revólver da frente / de trás no coldre (a mão fica vazia, o cabo aparece no coldre)
     bB    = ângulo do revólver de trás (mesma convenção do bA; padrão = direção do antebraço)
     fan:1|2 = mão de trás abanando o cão do revólver da frente (1 em cima, 2 batendo; o de trás fica no coldre)
     boom:1..3 / boomB:1..2 = clarão na boca do cano (da frente / de trás; 3 = tiro carregado)
     trac / tracB = rastro da bala saindo do cano (comprimento em px)   · glow:1..3 = carga brilhando na boca do cano
     fumo / fumoB = fumacinha saindo do cano    · caps:1..3 = cápsulas caindo do tambor   · ping:1 = faísca de ricochete à frente
     sol:1..3 = sol do meio-dia atrás dele (1 nasce · 2 cheio · 3 estoura)  · brilho:1 = brilho no olho   · aba:1 = aba do chapéu baixada
     poeira:1|2 = poeira no chão (rolamento, pouso)   · leque:1 = 6 rastros em leque (Tambor Relâmpago) */
const PISTOLEIRO=(function(){
  const {P2,lerp}=PIX;
  const PROPLEN=17;
  const loc=(w,a,lx,ly)=>({x:w.x+Math.cos(a)*lx-Math.sin(a)*ly, y:w.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const rad=d=>d*Math.PI/180;
  const dirOf=deg=>Math.atan2(Math.cos(rad(deg)),Math.sin(rad(deg))); // mesma convenção do bA (0 = pra baixo, 90 = à frente)
  // estrela de 5 pontas
  const star5=(p,cx,cy,r,ri)=>{ const pts=[]; for(let k=0;k<10;k++){ const a=-Math.PI/2+k*Math.PI/5, rr=k%2?(ri||r*0.45):r; pts.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr]); } p.poly(pts); };

  /* ---------- modelos de arma (ELENCO ze.arma.modelos; P.modelo, '' = padrão) ----------
     revolveres = par de revólveres de aço e cabo de madeira · garruchas = garruchas de dois canos, latão e cabo curvo
     faisca = revólveres azulados com bobina de cobre no cano (dão choque) · par_lunar = prata, cabo de madrepérola e lua carmim */
  const MOD=P=>(P&&P.modelo)||'revolveres';
  // revólver no espaço local (+x = cano, origem = punho). k = escala, fy = espelho vertical (ícone), grip = desenha o cabo
  function gun(p,M,mod,k,grip,fy){
    fy=fy||1; const ky=k*fy;
    const R=(x,y,w,h)=>p.rect(x*k,fy>0?y*ky:(y+h)*ky,w*k,Math.abs(h*ky)), PO=pts=>p.poly(pts.map(([x,y])=>[x*k,y*ky])), E=(x,y,rx,ry)=>p.ell(x*k,y*ky,rx*k,ry*k);
    if(mod==='garruchas'){ const B=M.brass, S=M.steel, W=M.woodL;
      if(grip){ p.F(W[3]); PO([[0.4,-0.8],[3.8,-0.6],[2.4,3.4],[-0.4,7],[-3.6,6.6],[-2.2,3.6],[-0.8,1.4]]); p.F(W[1]); PO([[0.8,-0.4],[3.2,-0.2],[1.9,3.4],[-0.4,6.4],[-2.9,6.1],[-1.7,3.6],[-0.4,1.4]]); p.F(W[0]); R(-1.2,3.4,0.9,2.4); p.F(B[1]); R(-3.4,6,2.6,1); }
      p.F(B[3]); PO([[-0.6,-5.6],[5.2,-5.8],[5.4,0.8],[0.6,0.8]]); p.F(B[1]); PO([[-0.2,-5.2],[4.8,-5.4],[5,0.4],[0.8,0.4]]); p.F(B[0]); R(0,-5.2,4.6,0.8); p.F(B[2]); R(0.8,-1.2,4.2,1.4);
      // dois canos curtos, um em cima do outro
      p.F(S[3]); R(4.8,-5.6,9.8,4.8); p.F(S[1]); R(5,-5.2,9.4,1.8); R(5,-3,9.4,1.8); p.F(S[0]); R(5,-5.2,9.4,0.6); R(5,-3,9.4,0.5); p.F(S[2]); R(5,-3.5,9.4,0.5);
      p.F(B[3]); R(9.2,-6,1.4,5.6); p.F(B[1]); R(9.4,-5.8,1,5); p.F(S[3]); R(14.4,-5.4,0.8,1.6); R(14.4,-3.2,0.8,1.6);
      // dois cães
      p.F(B[3]); PO([[0.6,-5],[1.8,-5.2],[0.6,-7.6],[-0.6,-7.4]]); PO([[2.4,-5.2],[3.4,-5.2],[2.8,-7.2],[1.8,-7]]); p.F(B[0]); R(-0.2,-7.2,0.8,0.8);
      p.F(B[2]); R(2.4,0.6,0.7,2.2); return;
    }
    const lun=mod==='par_lunar', fai=mod==='faisca';
    const S=lun?M.silver:fai?M.steelB:M.steel, W=lun?M.pearl:M.grip;
    if(grip){ p.F(S[3]); PO([[0.4,-0.8],[3.6,-0.6],[2.6,3],[1.8,7.4],[-2.4,7.8],[-2.8,5.6],[-1,2.6]]); p.F(W[1]); PO([[0.8,-0.4],[3,-0.2],[2.1,3],[1.3,6.8],[-1.8,7.1],[-2.1,5.6],[-0.6,2.6]]);
      p.F(W[0]); R(-0.6,3,0.9,3); p.F(W[2]); R(0.8,3.4,0.8,3.2); p.F(S[2]); R(-2.2,6.8,3.6,1);
      if(lun){ p.F(M.lua[1]); E(0,4.6,0.9,0.9); p.F(W[1]); E(0.4,4.3,0.7,0.7); } }
    // armação
    p.F(S[3]); PO([[-0.6,-5],[7.8,-5],[8,0.6],[3.6,1],[0.4,0.6]]); p.F(S[1]); PO([[-0.2,-4.6],[7.4,-4.6],[7.6,0.2],[3.6,0.6],[0.6,0.2]]); p.F(S[2]); R(0.6,-1,7,1.2);
    // tambor
    p.F(S[3]); R(2.4,-5.6,5.6,5.4); p.F(S[1]); R(2.8,-5.2,4.8,4.6); p.F(S[0]); R(2.8,-5.2,4.8,1.1);
    if(fai){ p.F(M.zap[1]); R(3.6,-3.8,0.7,2.8); R(5.6,-3.8,0.7,2.8); p.F(M.zap[0]); R(3.6,-3.8,0.7,0.8); }
    else { p.F(S[2]); R(3.6,-3.8,0.7,2.8); R(5.6,-3.8,0.7,2.8); }
    if(lun){ p.F(M.lua[1]); E(5.2,-2.6,1.7,1.7); p.F(S[1]); E(5.9,-3.1,1.5,1.5); }
    // cano
    p.F(S[3]); R(7.6,-4.8,10,2.8); p.F(S[1]); R(7.8,-4.4,9.6,2); p.F(S[0]); R(7.8,-4.4,9.6,0.6); p.F(S[2]); R(7.8,-2.2,6,1); R(17.2,-4.8,0.6,2.8);
    p.F(S[3]); R(15.8,-5.8,1,1.2);
    if(lun){ p.F(M.lua[1]); R(8.2,-4.5,8.8,0.5); }
    if(fai){ for(let x=8.6;x<15.4;x+=1.7){ p.F(M.copper[3]); R(x,-5.2,1.1,3.6); p.F(M.copper[1]); R(x+0.1,-5,0.8,3.2); p.F(M.copper[0]); R(x+0.1,-5,0.8,0.8); } p.F(M.zap[0]); R(17.8,-5.6,0.8,0.8); R(18.6,-3.2,0.8,0.8); }
    // cão e guarda-mato
    p.F(S[3]); PO([[0,-4.8],[1.6,-5],[0.6,-7.4],[-0.9,-7.6]]); p.F(S[1]); R(-0.4,-7.2,1,1.2);
    p.F(S[2]); R(2.6,0.6,0.8,2.6); R(2.6,2.8,3.4,0.8); R(5.4,0.6,0.8,2.6); p.F(S[1]); R(3.8,0.6,0.7,1.6);
  }
  // cabo do revólver saindo do coldre (espaço do tronco; o coldre já desenhado)
  function gripInHolster(p,M,mod,x,y,a){ p.F(M.leatherDk[3]); const S=mod==='par_lunar'?M.silver:mod==='faisca'?M.steelB:mod==='garruchas'?M.brass:M.steel, W=mod==='par_lunar'?M.pearl:mod==='garruchas'?M.woodL:M.grip;
    const c=Math.cos(a), s=Math.sin(a), T=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
    p.F(S[3]); p.poly([T(-1.8,0),T(1.8,0),T(1.6,-3),T(-1.6,-3)]); p.F(S[1]); p.poly([T(-1.2,-0.4),T(1.2,-0.4),T(1.1,-2.6),T(-1.1,-2.6)]);
    p.F(W[3]); p.poly([T(-1.8,-2.6),T(1.6,-2.6),T(3.6,-7.4),T(0.4,-8.4),T(-1.4,-6)]); p.F(W[1]); p.poly([T(-1.2,-3),T(1.1,-3),T(2.9,-7.2),T(0.6,-7.8),T(-0.8,-5.8)]); p.F(W[0]); p.poly([T(-0.6,-3.4),T(0.2,-3.4),T(0.6,-6.6),T(0,-6.8)]);
    p.F(S[3]); p.poly([T(1.6,-1),T(3.4,-1.6),T(3,-2.6),T(1.4,-2.2)]); }
  // coldre de couro (espaço do tronco): boca em (x,y), caindo no ângulo a
  function coldre(p,M,x,y,a,full,mod){ const L=M.leather, D=M.leatherDk, c=Math.cos(a), s=Math.sin(a), T=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
    p.F(D[3]); p.poly([T(-3.4,-0.6),T(3.6,-0.6),T(3,9),T(1.4,13.4),T(-1.4,13.6),T(-3,9)]);
    p.F(L[1]); p.poly([T(-2.8,0),T(3,0),T(2.4,9),T(1,12.8),T(-1,13),T(-2.4,9)]);
    p.F(L[2]); p.poly([T(-2.8,0),T(-0.6,0),T(-0.8,12.9),T(-1,13),T(-2.4,9)]); p.F(L[0]); p.poly([T(1.2,0.6),T(2.6,0.6),T(2.2,7),T(1.2,7)]);
    p.F(M.stitch[2]); for(let v=1.6;v<12;v+=2) p.poly([T(-2.2,v),T(-1.6,v),T(-1.6,v+0.8),T(-2.2,v+0.8)]);
    p.F(M.brass[1]); p.poly([T(-0.4,4.4),T(0.6,4.4),T(0.6,5.4),T(-0.4,5.4)]); // estrelinha de latão (ponto)
    p.F(D[2]); p.poly([T(-3.4,-0.8),T(3.6,-0.8),T(3.6,0.6),T(-3.4,0.6)]);
    if(full) gripInHolster(p,M,mod,x+0.2*c,y+0.2*s,a); }

  let ICO={x:0,y:0};
  const tool={nome:'Par de revólveres',len:PROPLEN,draw(p,M,b,ang,P){
    const mod=MOD(P);
    if(P.icon){ // ícone do Arsenal: o par cruzado, cabos à mostra
      ICO={x:b.x+24,y:b.y-24};
      p.xf(-0.42,ICO.x-9,ICO.y+4); gun(p,M,mod,1,true,1); p.id();
      p.xf(Math.PI+0.42,ICO.x+9,ICO.y+4); gun(p,M,mod,1,true,-1); p.id();
      return; }
    if(P.noF) return;
    const a=ang+rad(P.gr||0), flip=Math.cos(a)<-0.2&&!P.gr?-1:1; // apontando pra trás: não vira de cabeça pra baixo
    p.xf(a,b.x,b.y); gun(p,M,mod,1,true,flip); p.id(); }};

  // ângulo do revólver de trás
  const angB=(sk,P)=>P.bB!==undefined?dirOf(P.bB):Math.atan2(sk.wrB.y-sk.elB.y,sk.wrB.x-sk.elB.x);
  // fita/rastro + clarão de boca de cano (espaço do mundo)
  function muzzle(p,M,star,tip,a,lvl,trac){ const F=M.flame;
    if(trac){ p.F(F[2]); p.cap(loc(tip,a,2,0),loc(tip,a,trac,0),1.6,0.6); p.F(F[0]); p.cap(loc(tip,a,2,0),loc(tip,a,trac*0.8,0),0.7,0.3); }
    if(!lvl) return;
    const r=lvl>=3?14:lvl>=2?8:5;
    star(p,loc(tip,a,r*0.4,0),r,F[3],F[1]); star(p,loc(tip,a,r*0.3,0),r*0.55,F[1],F[0]);
    p.F(F[2]); p.cap(tip,loc(tip,a,r*1.8,0),r*0.5,0.6); p.F(F[0]); p.cap(tip,loc(tip,a,r*1.3,0),r*0.22,0.4);
    if(lvl>=3){ p.F(M.smoke[1]); p.ell(tip.x-Math.cos(a)*4,tip.y-6,5,3.4); p.F(M.smoke[0]); p.ell(tip.x-Math.cos(a)*5,tip.y-7,2.6,1.6); } }
  function smoke(p,M,tip,seed){ const S=M.smoke; [[0,-3,2.2],[1.4,-7,2.8],[-0.6,-11.6,3.2],[1.8,-16,2.6]].forEach(([dx,dy,r],k)=>{ if((k+seed)%5===4) return; p.F(S[2]); p.ell(tip.x+dx+0.4,tip.y+dy+0.4,r,r*0.8); p.F(S[1]); p.ell(tip.x+dx,tip.y+dy,r*0.86,r*0.7); p.F(S[0]); p.ell(tip.x+dx-r*0.3,tip.y+dy-r*0.3,r*0.34,r*0.28); }); }

  const B=RECRUTA_BASE.make({
    id:'pistoleiro', f:0, rim:'#ffd8a0', trail:'#ffe08a',
    skins:{media:{nome:'Pele média',hex:'#a86a40'}, escura:{nome:'Pele escura',hex:'#6e4128'}, clara:{nome:'Pele clara',hex:'#dca47a'}},
    guard:{aFs:58,aFe:90,bA:90,aBs:66,aBe:84,lean:8,brow:1},
    comboName:'Coronhada e tiros', strikes:{names:{atkH:'Coronhada de lado',atkV:'Coronhada por cima',atkS:'Cutucada de cano',atkSpin:'Giro de espora',atkFin:'Chute de bota'}}, specialName:'Especial: abanar o cão',
    top:'top', leg:{pants:'pants',boot:'boot',sole:'sole',
      extra:(p,M,hip,knee,ankle,front)=>{ // perneira: pesponto na lateral, joelheira de couro e espora no calcanhar
        const ST=M.stitch; p.F(ST[front?1:2]); [0.2,0.36,0.52,0.68,0.84].forEach(t=>{ const q=lerp(hip,knee,t); p.rect(q.x-3.6,q.y-0.4,0.8,1.2); });
        [0.2,0.4,0.6].forEach(t=>{ const q=lerp(knee,ankle,t); p.rect(q.x-3,q.y-0.4,0.8,1.2); });
        if(front){ p.F(M.leatherDk[2]); p.ell(knee.x+1,knee.y,4.6,4); p.F(M.leather[1]); p.ell(knee.x+1.4,knee.y-0.4,3.8,3.2); p.F(M.leather[0]); p.ell(knee.x+2.4,knee.y-1.4,1.6,1); }
        // espora: haste pra trás do calcanhar + roseta de latão
        const h={x:ankle.x-8.6,y:ankle.y+4.6}; p.F(M.steel[3]); p.cap({x:ankle.x-4,y:ankle.y+4},h,1.6,1.2);
        p.F(M.brass[3]); star5(p,h.x-1.6,h.y,3.4,1.4); p.F(M.brass[front?1:2]); star5(p,h.x-1.6,h.y-0.2,2.6,1.1); p.F(M.brass[0]); p.rect(h.x-2.2,h.y-1,0.8,0.8); }},
    arm:{style:'long',extra:(p,M,sh,el,wr,front)=>{ // punho de couro com pesponto
      const cf=lerp(el,wr,0.62), cf2=lerp(el,wr,0.74); p.F(M.leatherDk[2]); p.cap(cf,cf2,7.4,7); p.F(M.leather[front?1:2]); p.cap(lerp(cf,cf2,0.1),lerp(cf,cf2,0.8),6.4,6.2);
      p.F(M.stitch[1]); const m=lerp(cf,cf2,0.45); p.rect(m.x-0.4,m.y-2.6,0.8,0.8); p.rect(m.x-0.4,m.y+1.6,0.8,0.8); }},
    belt:'belt',
    mats:()=>({
      top:'#9a6234', pants:'#5a3826', boot:'#3e2618', sole:['#a08a70','#5a4a3a','#3a2e24','#1e1812'],
      leather:['#e8b07a','#a8683a','#6e3e20','#381c0c'], leatherDk:['#a06a40','#6a3e1e','#42240e','#200e04'], stitch:['#fff0c8','#e8cc90','#9a8050','#4a3a20'],
      shirt:['#fffbe8','#efe2c0','#b0a080','#5e5040'], lenco:['#ff9a8a','#d8282e','#8a1420','#480810'], belt:['#7a4a26','#4e2c14','#301a0a','#180c04'],
      brass:['#fff6b8','#e8b840','#a07a20','#4e3a10'], copper:['#ffd0a8','#d07a3a','#8a4420','#40200c'],
      steel:['#eef2fa','#7e8898','#464e5e','#20242e'], steelB:['#c8e0ff','#4e6a9a','#2a3c64','#121c34'], silver:['#ffffff','#d4dce8','#8e98ac','#4a5064'],
      grip:['#e8b070','#a4643a','#6a3a1e','#34180a'], woodL:['#fff0c0','#d8a868','#9a6a38','#4a3018'], pearl:['#ffffff','#f0eee6','#c0bcb0','#6e6a60'],
      zap:['#e8ffff','#6af0ff','#2a9ac8','#104a6a'], lua:['#ffe0e0','#ff3a4a','#a8102c','#50061a'],
      hatL:['#e8a86a','#a8622e','#6a3818','#341808'], hair:'#24160e', stub:['#7a5a48','#4e3626','#33231a','#1c120c'],
      palha:['#fff4c8','#e8cc80','#a88a48','#5a4822'], cinza:['#e4e0e8','#a8a4b0','#6a6672','#3a3640'],
      flame:['#ffffff','#fff07a','#ffa424','#ff5a1e'], smoke:['#f4f0f4','#c8c0cc','#8a8094','#4a4258'], shadow:['#5a4a60','#2a1e30','#1a1220','#0c0810'],
      sun:['#fffef0','#fff0a0','#ffc040','#ff8a1e'],
    }),
    // gibão: pesponto em arcos no couro (por cima do volume do molde)
    pattern:(p,M,sk,P,{back})=>{ const ST=M.stitch;
      p.F(back?ST[3]:ST[2]); for(let k=0;k<3;k++){ const y=-24+k*7; for(let x=-11;x<12;x+=1.6) p.rect(x,y+Math.sin(x*0.5)*1.2,0.8,0.5); }
      p.F(M.leatherDk[2]); p.rect(-13,-6.4,28,1); },
    patternBack:1,
    torso:(p,M,sk,P)=>{
      const SH=M.shirt, LC=M.lenco, L=M.leather, D=M.leatherDk, ST=M.stitch;
      // gola aberta: camisa de algodão por baixo do gibão
      p.F(SH[2]); p.poly([[-3.6,-32.4],[5.4,-32.4],[2.8,-21.6],[0.4,-21.6]]); p.F(SH[1]); p.poly([[-2.6,-32],[4.6,-32],[2.4,-22.6],[0.8,-22.6]]);
      // lenço vermelho: triângulo dobrado com o nó do lado
      p.F(LC[3]); p.poly([[-4.4,-32],[6.4,-32.2],[1.6,-22]]); p.F(LC[1]); p.poly([[-3.6,-31.6],[5.6,-31.8],[1.6,-23.2]]); p.F(LC[2]); p.poly([[-3.6,-31.6],[0.6,-31.6],[1.4,-23.4]]);
      p.F(LC[0]); p.poly([[2.6,-31.4],[5,-31.4],[3.4,-28]]); p.F(LC[3]); p.rect(-0.6,-27,2.6,0.6);
      p.F(LC[1]); p.ell(-3.8,-31,1.8,1.5); p.F(LC[2]); p.poly([[-4.6,-30.4],[-3.6,-30.2],[-5.6,-26],[-6.6,-26.6]]); p.poly([[-3.4,-30.2],[-2.4,-30.4],[-3,-25.6],[-4,-25.8]]);
      // frente do gibão: costura do meio com cordão trançado
      p.F(D[2]); p.rect(0.6,-22,1.2,19); p.F(ST[1]); for(let y=-21;y<-4;y+=2.6){ p.poly([[-0.6,y],[0.2,y],[3,y+1.6],[2.2,y+1.6]]); p.poly([[2.2,y],[3,y],[0.2,y+1.6],[-0.6,y+1.6]]); }
      // pala de couro mais claro no ombro de cá
      p.F(L[1]); p.poly([[5,-31.6],[11.4,-28.6],[12.2,-24.6],[6,-25.6]]); p.F(L[0]); p.poly([[6.4,-31],[10.6,-28.6],[11.2,-26.4],[7.6,-27.4]]); p.F(ST[1]); for(let x=5.6;x<11.8;x+=1.5) p.rect(x,-25.6+(x-5.6)*0.1,0.8,0.5);
      // cartucheira: do ombro de cá até o quadril de lá, cartuchos de latão nas presilhas
      const a={x:7.4,y:-31}, b={x:-11,y:-3.4}, dx=b.x-a.x, dy=b.y-a.y, Ln=Math.hypot(dx,dy), ux=dx/Ln, uy=dy/Ln, nx=-uy, ny=ux;
      p.F(D[3]); p.cap(a,b,5.4,5.4); p.F(M.belt[1]); p.cap({x:a.x+nx*0.4,y:a.y+ny*0.4},{x:b.x+nx*0.4,y:b.y+ny*0.4},4.4,4.4); p.F(M.belt[0]); p.cap({x:a.x+nx*1.7,y:a.y+ny*1.7},{x:b.x+nx*1.7,y:b.y+ny*1.7},0.7,0.7);
      for(let k=0;k<8;k++){ const t=0.1+k*0.105, q={x:a.x+dx*t,y:a.y+dy*t}, w0=q.x-nx*2.4, h0=q.y-ny*2.4;
        p.F(M.brass[3]); p.poly([[w0-ux*0.9,h0-uy*0.9],[w0+ux*0.9,h0+uy*0.9],[w0+ux*0.9+nx*4.4,h0+uy*0.9+ny*4.4],[w0-ux*0.9+nx*4.4,h0-uy*0.9+ny*4.4]]);
        p.F(M.brass[1]); p.poly([[w0-ux*0.5,h0-uy*0.5],[w0+ux*0.5,h0+uy*0.5],[w0+ux*0.5+nx*3.6,h0+uy*0.5+ny*3.6],[w0-ux*0.5+nx*3.6,h0-uy*0.5+ny*3.6]]);
        p.F(M.copper[1]); p.ell(w0-nx*0.4,h0-ny*0.4,0.9,0.9); p.F(D[2]); p.poly([[q.x-ux*1.4+nx*0.6,q.y-uy*1.4+ny*0.6],[q.x+ux*1.4+nx*0.6,q.y+uy*1.4+ny*0.6],[q.x+ux*1.4+nx*1.4,q.y+uy*1.4+ny*1.4],[q.x-ux*1.4+nx*1.4,q.y-uy*1.4+ny*1.4]]); }
      // cinturão largo com presilhas de bala e fivela de latão com estrela
      p.F(D[3]); p.poly([[-11.4,-4],[11,-4],[11.2,1.2],[-11.6,1.2]]); p.F(M.belt[1]); p.poly([[-11,-3.6],[10.6,-3.6],[10.8,0.8],[-11.2,0.8]]); p.F(M.belt[0]); p.rect(-6,-3.6,16,0.7);
      p.F(M.brass[2]); for(let x=-9.6;x<-1;x+=1.8) p.rect(x,-3.2,1.1,3.4); p.F(M.brass[1]); for(let x=-9.6;x<-1;x+=1.8) p.rect(x,-3.2,1.1,1);
      p.F(M.brass[3]); p.rect(2.6,-4.4,5.8,6); p.F(M.brass[1]); p.rect(3,-4,5,5.2); p.F(M.brass[0]); p.rect(3,-4,5,1); p.F(M.brass[3]); star5(p,5.5,-1.4,2,0.9);
    },
    // costas (vw / quina): gibão inteiro com estrela pespontada, cartucheira no sentido contrário
    backTorso:(p,M)=>{ const D=M.leatherDk, L=M.leather;
      p.F(L[2]); p.poly([[-11,-29],[11,-29],[12.6,-20],[10.4,-3.6],[-10.6,-3.6],[-12.6,-20]]); p.F(L[1]); p.poly([[-11,-29],[-1,-30],[-1.4,-3.6],[-10.6,-3.6],[-12.6,-20]]);
      p.F(L[0]); p.poly([[-10.4,-28.4],[-5,-29.4],[-6,-24],[-10.6,-22]]);
      p.F(M.stitch[2]); const pts=[]; for(let k=0;k<10;k++){ const an=-Math.PI/2+k*Math.PI/5, rr=k%2?2.6:6; pts.push([Math.cos(an)*rr,-17+Math.sin(an)*rr]); }
      for(let k=0;k<10;k++){ const [x0,y0]=pts[k], [x1,y1]=pts[(k+1)%10]; for(let t=0;t<1;t+=0.34) p.rect(x0+(x1-x0)*t-0.3,y0+(y1-y0)*t-0.3,0.7,0.7); }
      p.F(D[3]); p.cap({x:-7.4,y:-31},{x:11,y:-3.4},5.4,5.4); p.F(M.belt[1]); p.cap({x:-7,y:-30.8},{x:11.4,y:-3.2},4.2,4.2); p.F(M.brass[1]); for(let t=0.15;t<0.95;t+=0.12) p.rect(-7.4+18.4*t-0.6,-31+27.6*t-1.6,1.2,3.2); },
    // coldre da frente pendurado no cinturão (no espaço do tronco, por cima das pernas)
    overLegs:(p,M,sk,P)=>{ coldre(p,M,7.6,0.6,-0.12,!!P.noF,MOD(P)); },
    behind:(p,M,sk,P,{torsoXf})=>{ const mod=MOD(P), hideB=P.noB||P.fan;
      // coldre de trás no quadril de lá
      torsoXf(p,sk); coldre(p,M,-8.6,0.4,0.16,hideB,mod); p.id();
      // revólver de trás na mão (o cabo fica dentro da mão: só os dedos por cima)
      if(hideB) return;
      const a=angB(sk,P)+rad(P.grB||0), w=sk.wrB, flip=Math.cos(a)<-0.2&&!P.grB?-1:1;
      p.xf(a,w.x,w.y); gun(p,M,mod,1,false,flip); p.F(M.skin[2]); p.ell(1.4,0.6*flip,3.2,2.6); p.F(M.skin[1]); p.ell(1.8,0.2*flip,2.4,1.8); p.F(M.skin[0]); p.rect(1.4,-1.2*flip,1.6,0.6); p.id(); },
    head:{brow:2.2, backStyle:'curto',
      back:(p,M)=>{ const H=M.hair; p.F(H[2]); p.ell(-6.6,-13,4.8,6); p.F(H[1]); p.ell(-6.2,-13.6,3.8,4.8); p.F(H[0]); p.rect(-7.6,-16,1.6,0.8); },
      beard:(p,M)=>{ const S=M.stub; // barba por fazer no queixo e na mandíbula
        p.F(S[1]); [[1.6,-4.6],[3.4,-2.6],[5.6,-1.4],[8,-1.2],[10.2,-2],[2.8,-6.4],[4.8,-4],[7,-2.8],[9.4,-3.4],[11.4,-3.6],[0.6,-7],[6.2,-0.6],[3.8,-0.8]].forEach(([x,y])=>p.rect(x,y,1,0.8));
        p.F(S[2]); [[2.2,-3.6],[4.4,-1.8],[7,-0.8],[9.2,-1],[11,-2.6]].forEach(([x,y])=>p.rect(x,y,0.9,0.7)); },
      hair:(p,M)=>{ const H=M.hair; // costeleta na frente da orelha + mecha na testa
        p.F(H[2]); p.poly([[-1.6,-19.6],[1.8,-19.8],[1.2,-11.4],[-0.6,-10.8],[-1.4,-14]]); p.F(H[1]); p.poly([[-1,-19.4],[1.2,-19.6],[0.8,-12.4],[-0.4,-12]]);
        p.F(H[1]); p.poly([[2,-20.2],[8.4,-20.6],[6.4,-18.6],[3.6,-18.2]]); p.F(H[0]); p.rect(4,-20.2,2,0.6); },
      stache:(p,M,P)=>{ const H=M.hair;
        p.F(H[2]); p.poly([[6.8,-9.2],[13,-9.6],[13.4,-8],[11,-7.8],[9.6,-8.4],[8,-7.6],[6.4,-7.8]]); p.F(H[1]); p.poly([[7.6,-9.2],[12.6,-9.4],[12.4,-8.6],[8,-8.4]]);
        // cigarro de palha apagado no canto da boca (some com a boca aberta)
        if(!(P.mouth===1||P.mouth===2)){ p.F(M.palha[3]); p.cap(P2(12,-5.8),P2(17,-4.4),1.6,1.4); p.F(M.palha[1]); p.cap(P2(12.2,-6),P2(16.8,-4.7),1,0.9); p.F(M.palha[0]); p.rect(13,-6.2,2.4,0.4); p.F(M.cinza[1]); p.ell(17.2,-4.3,0.9,0.8); p.F(M.cinza[2]); p.rect(17.4,-4,0.6,0.5); } },
      hat:(p,M,P,{dome})=>{ const L=M.hatL, D=M.leatherDk, up=P.aba?2.6:0;
        // nó do lenço na nuca com as pontas voando pra trás (vento: inclinação/pulo)
        const LC=M.lenco, sw=Math.max(-2,Math.min(3,(P.lean||0)*0.08+(P.plant===0?2:0)));
        p.F(LC[3]); p.poly([[-4.4,0.2],[-12.6,1.6-sw],[-11.4,4.6-sw],[-3.8,3]]); p.poly([[-4.2,1.6],[-10.4,6.6-sw*0.6],[-8.4,8.2-sw*0.6],[-3.4,3.6]]);
        p.F(LC[1]); p.poly([[-4.6,0.8],[-11.8,2.2-sw],[-11,3.8-sw],[-4,2.6]]); p.F(LC[2]); p.poly([[-4.2,2.2],[-9.8,6.6-sw*0.6],[-8.6,7.4-sw*0.6],[-3.6,3.4]]);
        p.F(LC[2]); p.ell(-4,1.8,2.2,1.9); p.F(LC[0]); p.rect(-4.8,0.6,1.4,0.7);
        // barbicacho (tira de couro) descendo até o queixo
        p.F(D[2]); p.cap(P2(-2.2,-20),P2(3.6,-1.4),0.9,0.8); p.cap(P2(3.6,-1.4),P2(8.6,-0.8),0.8,0.8);
        // aba de couro virada pra cima na frente e atrás (meia-lua), costura na borda
        const brim=[[-14.6,-25.4+up*0.4],[-12.6,-22.4],[-6,-20.6],[3,-20.2],[11,-20.8+up],[17,-23+up*1.6],[20,-26.6+up*2.6],[18.6,-20.6+up*1.4],[13,-17.8+up],[3,-17.4],[-7,-18.2],[-13.6,-20]];
        p.F(L[3]); p.poly(brim.map(([x,y])=>[x+(x>3?0.5:-0.5),y+0.7]));
        p.F(L[2]); p.poly(brim);
        p.F(L[1]); p.poly([[-12.6,-22.4],[-6,-20.6],[3,-20.2],[11,-20.8+up],[17,-23+up*1.6],[20,-26.6+up*2.6],[17.4,-22+up*1.6],[11,-19.4+up],[3,-18.8],[-6,-19.4]]);
        p.F(L[0]); p.poly([[11,-20.6+up],[17,-22.8+up*1.6],[19.4,-25.6+up*2.6],[16.6,-22.4+up*1.6],[11.6,-20+up]]);
        p.F(M.stitch[2]); for(let x=-11;x<17;x+=2) p.rect(x,-19.6+Math.max(0,x-9)*-0.28*(1+up*0.2)+(x<-6?-(x+6)*0.3:0),0.9,0.5);
        p.F(L[3]); p.poly([[-14.6,-25.4+up*0.4],[-12.6,-22.4],[-13.6,-20],[-15.2,-22.6]]);
        // copa arredondada de couro
        p.F(L[3]); p.poly(dome(2.8,-21.4,10.2,9.6,0,180,14));
        p.F(L[1]); p.poly(dome(2.8,-21.8,9.6,9,0,180,14));
        p.F(L[2]); p.poly(dome(2.8,-21.8,9.6,9,108,180,7).concat([[-1.2,-21.8]])); p.F(L[3]); p.poly(dome(2.8,-21.8,9.6,9,150,180,5).concat([[-4.6,-21.8]]));
        p.F(L[0]); p.poly([[4.6,-30.2],[9.2,-28.4],[11.2,-24.6],[7.4,-26.2]]);
        // pesponto em cruz no alto da copa
        p.F(M.stitch[2]); for(let x=-3.6;x<10;x+=1.8) p.rect(x,-28.4+Math.abs(x-3)*0.28,0.9,0.5);
        // fita de couro escuro com três estrelas de latão
        p.F(D[2]); p.poly([[-6.8,-25],[12.4,-25],[12.6,-22],[-7,-22]]); p.F(D[1]); p.rect(-6.8,-25,19.2,1); p.F(D[3]); p.poly([[-6.8,-25],[-3,-25],[-3,-22],[-7,-22]]);
        [[0.6,-23.5,1.7],[5.2,-23.5,1.9],[9.8,-23.5,1.7]].forEach(([x,y,r])=>{ p.F(M.brass[3]); star5(p,x,y+0.3,r+0.5); p.F(M.brass[1]); star5(p,x,y,r); p.F(M.brass[0]); p.rect(x-0.6,y-1,0.8,0.7); });
        // estrela grande na frente da aba virada
        p.F(M.brass[3]); star5(p,16.6,-23.6+up*1.6,2.6); p.F(M.brass[1]); star5(p,16.4,-23.9+up*1.6,2); p.F(M.brass[0]); p.rect(15.8,-25+up*1.6,0.8,0.7); }},
    tools:{par:tool}, toolFor:()=>'par',
    // poeira no chão (rolamento / pouso)
    front:(p,M,sk,P)=>{ if(!P.poeira) return; p.id(); const S=M.smoke, x=sk.hip.x, y=154;
      [[-14,-3,5],[-4,-2,6],[8,-3,5],[16,-1,4],[-20,-1,3]].forEach(([dx,dy,r],k)=>{ if(P.poeira<2&&k>2) return; const rr=r*(P.poeira>=2?1.3:1); p.F(S[2]); p.ell(x+dx,y+dy,rr,rr*0.6); p.F(S[1]); p.ell(x+dx-0.6,y+dy-0.8,rr*0.8,rr*0.46); }); },
    // por cima de tudo: clarões, rastros, carga, fumaça, cápsulas, sol do meio-dia
    fx:(p,M,sk,P,{star})=>{
      const F=M.flame, mod=MOD(P), barrelY=mod==='garruchas'?-3:-3.4, blen=mod==='garruchas'?15.4:18;
      const aF=sk.bDir+rad(P.gr||0), tipF=loc(sk.wrF,aF,blen,barrelY);
      const aB=angB(sk,P)+rad(P.grB||0), tipB=loc(sk.wrB,aB,blen,barrelY);
      // sol do meio-dia atrás (no alto do quadro)
      if(P.sol){ const c={x:sk.hip.x-6,y:22}, r=P.sol===1?9:P.sol===2?15:19, S=M.sun;
        for(let k=0;k<12;k++){ const an=k*Math.PI/6+(P.sol*0.13); p.F(k%2?S[2]:S[1]); p.cap({x:c.x+Math.cos(an)*(r+1),y:c.y+Math.sin(an)*(r+1)},{x:c.x+Math.cos(an)*(r+(k%2?6:11)),y:c.y+Math.sin(an)*(r+(k%2?6:11))},2.4,0.6); }
        p.F(S[3]); p.ell(c.x,c.y,r+1.4,r+1.4); p.F(S[2]); p.ell(c.x,c.y,r,r); p.F(S[1]); p.ell(c.x-r*0.12,c.y-r*0.12,r*0.8,r*0.8); p.F(S[0]); p.ell(c.x-r*0.3,c.y-r*0.3,r*0.36,r*0.36);
        if(P.sol===3) star(p,c,r+14,S[1],S[0]); }
      if(P.brilho){ const e=sk.H(8.6,-13.6); star(p,e,6,F[1],F[0]); }
      // leque de 6 rastros (Tambor Relâmpago)
      if(P.leque){ [-0.32,-0.2,-0.07,0.06,0.18,0.3].forEach((da,k)=>{ if(P.leque===1&&k%2) return; const a=aF+da; p.F(F[2]); p.cap(loc(tipF,a,4,0),loc(tipF,a,70,0),1.4,0.4); p.F(F[0]); p.cap(loc(tipF,a,4,0),loc(tipF,a,46,0),0.6,0.3); }); }
      // carga brilhando na boca do cano
      if(P.glow){ const g=P.glow, c=loc(tipF,aF,2,0), C=mod==='faisca'?M.zap:mod==='par_lunar'?M.lua:M.sun;
        for(let k=0;k<4+g*2;k++){ const an=k*2.4+g, d=6+g*3+(k%3)*2; p.F(k%2?C[1]:C[0]); p.cap({x:c.x+Math.cos(an)*d,y:c.y+Math.sin(an)*d},{x:c.x+Math.cos(an)*(d-3-g),y:c.y+Math.sin(an)*(d-3-g)},1,0.4); }
        p.F(C[2]); p.ell(c.x,c.y,2+g*1.4,2+g*1.4); p.F(C[1]); p.ell(c.x,c.y,1.4+g,1.4+g); p.F(C[0]); p.ell(c.x-0.4,c.y-0.4,0.6+g*0.5,0.6+g*0.5); }
      if(!P.noF) muzzle(p,M,star,tipF,aF,P.boom,P.trac);
      if(!(P.noB||P.fan)) muzzle(p,M,star,tipB,aB,P.boomB,P.tracB);
      if(P.fan){ // palma da mão de trás batendo no cão (por cima do revólver) + rastro do abano
        const h=loc(sk.wrF,aF,0.4,-7.4), w=sk.wrB, S=M.skin; if(P.fan>=2) star(p,h,4.6,F[2],F[0]);
        p.F(M.smear[1]); p.cap({x:w.x-1,y:w.y-(P.fan>=2?9:-6)},w,1.4,3); p.F(M.smear[0]); p.cap({x:w.x-1,y:w.y-(P.fan>=2?7:-4)},w,0.6,1.6);
        p.F('#170b1c'); p.ell(w.x+1.6,w.y+0.4,4.6,3.6); p.F(S[2]); p.ell(w.x+1.6,w.y+0.4,3.8,2.9); p.F(S[1]); p.ell(w.x+1.8,w.y-0.2,3.2,2.2); p.F(S[0]); p.rect(w.x+0.6,w.y-1.8,2.6,0.8);
        p.F(S[2]); [0,1.4,2.8].forEach(d=>p.rect(w.x+3+d*0.5,w.y-0.6+d*0.6,1.6,0.6)); }
      if(P.fumo&&!P.noF) smoke(p,M,tipF,P.fumo);
      if(P.fumoB&&!(P.noB||P.fan)) smoke(p,M,tipB,P.fumoB+2);
      if(P.caps){ const c=loc(sk.wrF,aF,5,-4); for(let k=0;k<P.caps*2;k++){ const x=c.x-3-k*2.6+(k%2)*1.4, y=c.y+4+k*3.4+(k%3); p.F(M.brass[2]); p.rect(x,y,1.2,2.4); p.F(M.brass[0]); p.rect(x,y,1.2,0.8); } }
      if(P.ping){ const c={x:Math.min(190,tipF.x+52),y:tipF.y-6}; star(p,c,9,F[2],F[0]); p.F(F[1]); [[6,-8],[-5,-7],[8,5],[-7,6]].forEach(([dx,dy])=>p.cap(c,{x:c.x+dx,y:c.y+dy},1,0.3)); }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[110,80,70,70,110,150][i],pose:i=>G([
      {tw:-0.6,vsx:0.88,lean:4,aFs:40,aFe:92,bA:92,aBs:60,aBe:120,fan:1,backTarget:[15,-31],brow:1,mouth:1},
      {lean:6,aFs:40,aFe:90,bA:90,aBs:52,aBe:150,fan:2,backTarget:[17,-26],boom:2,trac:40,mouth:2},
      {lean:6,aFs:42,aFe:94,bA:94,aBs:60,aBe:120,fan:1,backTarget:[15,-31],mouth:2},
      {lean:8,aFs:40,aFe:90,bA:90,aBs:52,aBe:150,fan:2,backTarget:[17,-26],boom:2,trac:56,impact:1,mouth:2,brow:2},
      {lean:4,aFs:50,aFe:110,bA:116,aBs:40,aBe:92,fumo:1,mouth:3},
      {lean:6,aFs:58,aFe:90,bA:90,aBs:40,aBe:92,fumo:2,mouth:0}][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      // parada: gira o revólver da frente no dedo, o de trás descansa apontado pro chão
      A.idle.nome='Parada (gira o revólver)';
      A.idle.pose=i=>{ const p=i/8*Math.PI*2, s=S(p), gr=[0,0,0,-90,-180,-270,-360,0][i];
        return K_({lean:3+1.2*s,br:s,hx:1*S(p/2),head:1.2*S(p-0.7),lFh:26,lFk:4+2*s,lBh:-22,lBk:-24+2*s,aFs:22,aFe:96+2*s,bA:96+2*s,gr,aBs:-12+2*s,aBe:10+3*s,bB:20,blink:i===6?1:0,mouth:0}); };
      const g0=A.guard.pose; A.guard.pose=(i,w)=>Object.assign(g0(i,w),{bB:88});
      const v0=A.victory.pose; A.victory.pose=(i,w)=>Object.assign(v0(i,w),i>=4?{noF:1,noB:1,aba:1}:i>=1?{gr:-120*i,fumo:i}:{});
      if(typeof ZE_KIT!=='undefined') Object.assign(A,ZE_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ cv._handB=sc(sk.wrB); },
    FX:{special:{hits:[3],word:'BANG!'}, combo:{words:['PÁ!','BANG!','POW!']}},
    NAMES:{skin:'Pele',hair:'Cabelo',hatL:'Chapéu de couro',top:'Gibão de couro',shirt:'Camisa',lenco:'Lenço',pants:'Perneira',boot:'Bota com espora',belt:'Cinturão',leather:'Couro'},
  });
  // contrato igual ao da fogueteira: frame(skin, anim, fi[, step[, modelo]]); frameM/armaIcon vêm do RECRUTA_BASE
  return Object.assign({},B,{PROPLEN,frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
