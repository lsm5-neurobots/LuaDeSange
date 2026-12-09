/* ROBO — fonte de arte (editável). Build: npm run art */
/* TICO-9, robô de segurança do Porto Digital do Recife (rig próprio sobre o esqueleto do RECRUTA_BASE).
   Não é humano: o desenho é de CARCAÇA. A "pele" do RECRUTA_BASE vira a placa da carcaça (branca/grafite/prata), a calça
   vira junta mecânica, a bota vira pé de pistão; por cima entram placas, juntas de pistão, ombreiras laranja, visor de LED
   com olhos em pixel que mudam de expressão, antena com giroflex, núcleo no peito, adesivo "PATRIMÔNIO", mochila de bateria
   e casulo de mísseis atrás dos ombros. O braço da FRENTE é o braço-canhão (o módulo do modelo de arma fica sempre à vista).
   Contrato: frame(skin, anim, fi[, step[, modelo]]) igual ao da Fogueteira; frameM/armaIcon vêm do RECRUTA_BASE.
   Campos extras de pose (kit em kits/tico.js):
     canhao:1     braço da frente vira canhão (o punho some dentro do cano)          · carga:1..4 energia juntando na boca do cano
     cargaM:1..4  bola de energia entre as duas mãos (Canhão Fotônico carregando)     · tiro:1|2 clarão na boca do cano
     feixe:1..3   feixe largo saindo do cano até a borda do quadro                    · semPunho:1 sem o antebraço da frente · 2 sem os dois
     burst:1      chama do foguete saindo do toco (o punho acabou de ir)              · jato:1..3 propulsor da mochila (jatoUp:1 = chama pra cima)
     ombro:1|2    compartimentos dos ombros abrindo (2 = abertos, ogivas à mostra)     · misseis:1..3 mísseis subindo (rastros e fumaça)
     led:'ok'|'pisca'|'brava'|'feliz'|'dor'|'foco'|'susto'|'mira'  expressão do visor (sem led: sai de blink/brow/mouth/flash)
     giro:0..3    fase do giroflex (sem giro: sai da pose)                            · poeira:1|2 poeira no chão (pisão) */
const ROBO=(function(){
  const {P2,lerp}=PIX;
  const HS=1.12, TSX=1.5*0.8, TSY=1.1;   // escala da cabeça e do tronco (igual ao que o RECRUTA_BASE aplica)
  const loc=(o,a,lx,ly)=>({x:o.x+Math.cos(a)*lx-Math.sin(a)*ly, y:o.y+Math.sin(a)*lx+Math.cos(a)*ly});
  const MOD=P=>(P&&P.modelo)||'patrulha';
  const EN=(M,mod)=>mod==='faisca'?M.enF:mod==='lamina'?M.enL:mod==='lunar'?M.enR:M.enC;
  // ponta (boca do cano / ponta da lâmina) no espaço local do antebraço (origem = cotovelo, +x = rumo ao punho)
  const TIPC={patrulha:23,faisca:26,lamina:23,lunar:25}, TIPP={patrulha:20,faisca:20,lamina:35,lunar:20};

  /* ---------- módulo do braço-canhão (espaço local do antebraço; E = comprimento do antebraço) ----------
     patrulha = canhão de patrulha branco e laranja com mira · faisca = bobinas de cobre e garfo de plasma
     lamina = lâmina de energia verde por baixo do antebraço · lunar = núcleo lunar carmim com chifres de lua crescente */
  function modDraw(p,M,mod,mode){
    if(mode==='canhao'){
      const H=mod==='lunar'?M.lunarPl:M.joint, HX=mod==='lunar'?M.lunarPlX:M.jointX;
      p.F(H[3]); p.poly([[-1.6,-8],[16.4,-8.4],[18.6,-7.6],[18.6,7.6],[16.4,8.4],[-1.6,8],[-3.6,3.8],[-3.6,-3.8]]);
      p.F(H[1]); p.poly([[-1,-7.2],[16,-7.6],[18,-7],[18,7],[16,7.6],[-1,7.2],[-2.8,3.4],[-2.8,-3.4]]);
      p.F(HX[2]); p.poly([[-2.8,1.6],[18,1.6],[18,7],[16,7.6],[-1,7.2],[-2.8,3.4]]); p.F(H[2]); p.poly([[-2,4.4],[18,4.4],[18,7],[16,7.6],[-1,7.2]]);
      if(mod==='patrulha'||mod==='lamina'){ p.F(M.shell[3]); p.poly([[-0.6,-7.8],[16.2,-8.2],[16.4,-1.4],[-0.6,-1.2]]); p.F(M.shell[1]); p.poly([[0,-7.2],[15.8,-7.6],[16,-2],[0,-1.8]]); p.F(M.shell[0]); p.rect(1.2,-7,13,1.1); p.F(M.shell[2]); p.rect(0,-3.2,16,1.2); }
      else { p.F(HX[0]); p.rect(0.6,-6.6,14.6,1.3); p.F(H[0]); p.rect(2,-6.6,6,0.8); }
      p.F(M.joint[3]); [3.4,13.4].forEach(x=>p.rect(x,-6,0.6,12));                       // emendas das placas
      if(mod==='faisca'){ // bobinas de cobre + garfo de plasma
        [4.6,8.4,12.2].forEach(x=>{ p.F(M.copper[3]); p.rect(x-0.2,-7.4,2.2,14.8); p.F(M.copper[1]); p.rect(x,-7.2,1.8,14.2); p.F(M.copper[0]); p.rect(x,-7.2,0.7,6); p.F(M.copper[2]); p.rect(x,3,1.8,4); });
        p.F(M.metal[2]); p.poly([[17.6,-5.6],[25.4,-4.2],[26.4,-2.6],[18,-2.4]]); p.poly([[17.6,5.6],[25.4,4.2],[26.4,2.6],[18,2.4]]);
        p.F(M.metal[0]); p.rect(19,-5,5,0.8); p.F(M.joint[3]); p.ell(18.6,0,1.6,2.6);
        return;
      }
      if(mod==='lamina'){ // canhão curto e a lâmina recolhida correndo por baixo
        p.F(M.blade[3]); p.poly([[0,6],[24,6.4],[26.6,8],[0,9]]); p.F(M.blade[1]); p.poly([[0.6,6.4],[23.6,6.8],[25.4,7.8],[0.6,8.4]]); p.F(M.blade[0]); p.rect(2,6.6,18,0.7);
        p.F(M.joint[1]); p.rect(-1,5.2,6,4.4); p.F(M.joint[2]); p.rect(-1,8,6,1.6);
      }
      if(mod==='lunar'){ // aros dourados + núcleo carmim com a lua crescente
        p.F(M.gold[2]); p.rect(2.6,-6.6,1.6,13.2); p.rect(14,-6.4,1.6,12.8); p.F(M.gold[0]); p.rect(2.6,-6.6,1.6,2.4); p.rect(14,-6.4,1.6,2.4);
        p.F(M.lua[3]); p.ell(8.8,0,4.2,4.2); p.F(M.lua[1]); p.ell(8.6,-0.2,3.4,3.4); p.F(M.lua[0]); p.ell(7.6,-1.4,1.2,1); p.F(M.moon[1]); p.ell(9.4,0.2,2.2,2.2); p.F(M.lua[1]); p.ell(10.4,-0.6,1.8,1.9);
        p.F(M.gold[2]); p.poly([[17.4,-6],[22,-8.6],[25.6,-6.4],[22.6,-6.2],[18.4,-3]]); p.poly([[17.4,6],[22,8.6],[25.6,6.4],[22.6,6.2],[18.4,3]]);
        p.F(M.gold[0]); p.rect(20.4,-8,2.2,0.7);
      } else { // patrulha (e o cano da lâmina): faixa laranja, mira e boca de metal
        if(mod==='patrulha'){ p.F(M.orange[3]); p.rect(6.6,-6.4,3.6,13); p.F(M.orange[1]); p.rect(6.8,-6.2,3.2,12.4); p.F(M.orange[0]); p.rect(6.8,-6.2,3.2,1.6); p.F(M.orange[2]); p.rect(6.8,3,3.2,3.2);
          p.F(M.joint[2]); p.rect(9.4,-9.4,4.6,3.4); p.F(M.joint[1]); p.rect(9.8,-9,3.8,2.4); p.F(M.ledR[1]); p.rect(12.6,-8.6,0.9,0.9); }
        p.F(M.metal[3]); p.rect(17,-8.6,6.2,17.2); p.F(M.metal[1]); p.rect(17.4,-8.2,5.4,16.4); p.F(M.metal[2]); p.rect(17.4,2.6,5.4,5.6); p.F(M.metal[0]); p.rect(17.4,-8.2,5.4,1.4);
        p.F(M.joint[3]); p.ell(23,0,1.8,4.6); p.F(M.orange[1]); p.ell(23.2,0,0.8,2.6); p.F(M.metal[3]); p.rect(19.6,-8.2,0.7,16.4);
      }
      return;
    }
    // modo punho: módulo compacto em cima (ou embaixo) do antebraço
    if(mod==='faisca'){
      p.F(M.joint[3]); p.rect(1.6,-9.4,11.2,4.6); p.F(M.joint[1]); p.rect(2,-9,10.4,3.8);
      [3.2,6.4,9.6].forEach(x=>{ p.F(M.copper[2]); p.rect(x,-10.4,1.6,5.8); p.F(M.copper[1]); p.rect(x,-10.4,1.2,4.8); p.F(M.copper[0]); p.rect(x,-10.4,1.2,1.2); });
      p.F(M.metal[2]); p.rect(12.4,-9,3.4,0.9); p.rect(12.4,-6.6,3.4,0.9);
      return;
    }
    if(mod==='lamina'){ // emissor por baixo e a lâmina de energia passando do punho
      p.F(M.blade[3]); p.poly([[7,5.2],[33,5.4],[36,6.8],[33,8.4],[7,8.6]]); p.F(M.blade[1]); p.poly([[7.6,5.8],[32.6,6],[34.6,6.8],[32.6,7.8],[7.6,8]]); p.F(M.blade[0]); p.rect(9,6,20,0.7);
      p.F(M.joint[3]); p.rect(2.4,4,8.4,5.6); p.F(M.joint[1]); p.rect(2.8,4.4,7.6,4); p.F(M.orange[1]); p.rect(3.4,4.6,1.6,1.4);
      return;
    }
    if(mod==='lunar'){
      p.F(M.lunarPl[3]); p.rect(0.6,-8,12.4,3.8); p.F(M.lunarPl[1]); p.rect(1,-7.6,11.6,3); p.F(M.gold[1]); p.rect(1,-7.6,11.6,0.8);
      p.F(M.lua[3]); p.ell(6.8,-9.4,3.2,3.2); p.F(M.lua[1]); p.ell(6.6,-9.6,2.5,2.5); p.F(M.lua[0]); p.ell(6,-10.4,0.9,0.8);
      p.F(M.gold[2]); p.poly([[10.4,-8],[14.6,-11.6],[13.4,-8.4],[12.6,-7]]);
      return;
    }
    // patrulha: mini-canhão de vigia montado em cima
    p.F(M.joint[2]); p.rect(3.6,-6,6,2); p.F(M.shell[3]); p.cap(P2(1.6,-8.2),P2(12.2,-8.2),5.4,5); p.F(M.shell[1]); p.cap(P2(2,-8.6),P2(12,-8.6),4.2,3.8);
    p.F(M.shell[2]); p.rect(2,-7.4,10,1.6); p.F(M.orange[1]); p.rect(5,-10.6,1.8,4.6); p.F(M.metal[1]); p.rect(12,-10.4,2.2,4.4); p.F(M.joint[3]); p.rect(14,-9.2,0.7,1.8);
  }
  // ícone do Arsenal: antebraço solto com o módulo em modo canhão (lâmina e núcleo bem à vista)
  function iconDraw(p,M,mod){
    p.F(M.joint[3]); p.cap(P2(-8,0),P2(2,0),9,10); p.F(M.joint[1]); p.cap(P2(-7.6,-0.4),P2(1.6,-0.4),7.6,8.6);
    p.F(M.orange[1]); p.ell(-7.4,0,4,4.4); p.F(M.metal[1]); p.ell(-7.4,0,1.6,1.6);
    modDraw(p,M,mod,'canhao');
    if(mod==='lamina'){ p.F(M.blade[3]); p.poly([[14,6.4],[36,7],[39,8.6],[36,10.2],[14,10.4]]); p.F(M.blade[1]); p.poly([[14.6,7],[35.6,7.4],[37.8,8.6],[35.6,9.6],[14.6,9.8]]); p.F(M.blade[0]); p.rect(16,7.4,18,0.8); }
  }

  const tool={nome:'Braço-canhão',len:8,draw(p,M,b,ang,P){
    if(!P.icon) return; // o canhão é parte do braço da frente (desenhado no cfg.front); a ferramenta só vira o ícone
    p.xf(ang,b.x+6,b.y-4); iconDraw(p,M,MOD(P)); p.id(); }};

  /* ---------- casulo de mísseis (espaço do tronco; atrás do ombro de trás) ---------- */
  function casulo(p,M,P){
    const op=P.ombro|0, sai=P.misseis|0, x0=-21, x1=-7, y0=-40.4, y1=-29;
    p.F(M.joint[3]); p.rect(x0-0.6,y0-0.6,x1-x0+1.2,y1-y0+1.2); p.F(M.joint[1]); p.rect(x0,y0,x1-x0,y1-y0); p.F(M.jointX[2]); p.rect(x0,y0+6,x1-x0,y1-y0-6); p.F(M.joint[2]); p.rect(x0,y1-2.4,x1-x0,2.4);
    p.F(M.orange[1]); for(let x=x0+1;x<x1-1;x+=4) p.poly([[x,y1-6],[x+2,y1-6],[x+0.6,y1-3],[x-1.4,y1-3]]);
    // ogivas (3) aparecem com a tampa aberta; somem conforme os mísseis saem
    const tips=op>=1?Math.max(0,3-sai):0, up=op>=2?3.4:1.2;
    for(let k=0;k<tips;k++){ const x=x0+2.6+k*4.2; p.F(M.missile[3]); p.rect(x-1.6,y0-up,3.2,up+1); p.F(M.missile[1]); p.rect(x-1.2,y0-up,2.4,up+1); p.F(M.ledR[1]); p.poly([[x-1.6,y0-up],[x+1.6,y0-up],[x,y0-up-2.8]]); p.F(M.ledR[0]); p.rect(x-0.6,y0-up-1.6,0.8,1); }
    if(op>=1){ p.F(M.joint[3]); p.rect(x0,y0-0.4,x1-x0,1.2); }                          // boca escura dos tubos
    // tampa: fechada (deitada) · 1 entreaberta · 2 de pé atrás
    if(op>=2){ p.F(M.shell[3]); p.rect(x0-2.6,y0-12,2.6,12.6); p.F(M.shell[1]); p.rect(x0-2.2,y0-11.6,1.8,11.8); p.F(M.orange[1]); p.rect(x0-2.2,y0-8,1.8,2); }
    else if(op===1){ p.F(M.shell[3]); p.poly([[x0-1,y0-0.6],[x1+0.6,y0-6.4],[x1+1,y0-4.8],[x0-0.6,y0+0.8]]); p.F(M.shell[1]); p.poly([[x0-0.4,y0-0.6],[x1,y0-5.8],[x1+0.4,y0-4.8],[x0,y0+0.2]]); }
    else { p.F(M.shell[3]); p.rect(x0-0.8,y0-2.4,x1-x0+1.6,3); p.F(M.shell[1]); p.rect(x0-0.4,y0-2,x1-x0+0.8,2); p.F(M.orange[1]); p.rect(x0+3,y0-2,6,2); p.F(M.shell[0]); p.rect(x0,y0-2,3,0.6); }
  }

  /* ---------- cabeça de robô (espaço da cabeça: origem = pescoço, +x = frente) ---------- */
  function giroOf(P){ return P.giro!==undefined?P.giro:Math.abs(Math.round((P.aFs||0)*0.5+(P.lFh||0)+(P.lean||0)*3+(P.hx||0)*5))%4; }
  function cabeca(p,M,P){
    const S=M.shell, SX=M.shellX, BK=P.vw>=0.5, g=giroOf(P);
    // pescoço de junta (cobre o pescoço de pele)
    p.F(M.joint[3]); p.rect(-4.4,-7,10.4,12); p.F(M.joint[1]); p.rect(-3.8,-6.6,9.2,11.2); p.F(M.metal[2]); [-4.4,-1.4].forEach(y=>p.rect(-3.8,y,9.2,1.1)); p.F(M.jointX[2]); p.rect(-3.8,-6.6,3,11.2);
    // antena com giroflex (atrás do casco)
    p.F(M.metal[3]); p.cap(P2(-2.6,-26),P2(-5.8,-36.4),2.2,1.6); p.F(M.metal[1]); p.cap(P2(-2.4,-26.2),P2(-5.6,-36.2),1.2,0.9);
    p.F(M.joint[2]); p.rect(-8.6,-37.4,5.6,1.8);
    const GC=g<2?M.giroR:M.giroB; p.F(GC[3]); p.ell(-5.8,-39.4,3.4,2.8); p.F(GC[1]); p.ell(-5.8,-39.8,2.8,2.4); p.F(GC[0]); p.rect(g%2?-5:-7.2,-41.4,1.6,1.4);
    // casco
    const HD=[[-8.8,-21.6],[-5.6,-26.4],[3,-27.8],[10.8,-26.6],[14.6,-22.2],[16,-15],[15.8,-6],[13.8,-1.4],[8,0.8],[-4.6,0.8],[-8.6,-3],[-9.8,-12]];
    p.F(S[3]); p.poly(HD.map(([x,y])=>[x+(x<3?-0.7:0.7),y+(y<-13?-0.7:0.7)]));
    p.F(S[1]); p.poly(HD);
    p.F(SX[2]); p.poly([[-8.8,-21.6],[-5.6,-26.4],[-1,-27.2],[-2.4,-14],[-1,0.8],[-4.6,0.8],[-8.6,-3],[-9.8,-12]]);
    p.F(S[2]); p.poly([[-8.8,-21.6],[-6.4,-25.4],[-4.4,-26],[-5.6,-13],[-4.6,0.8],[-8.6,-3],[-9.8,-12]]);
    p.F(SX[0]); p.poly([[1.6,-27.4],[10.6,-26.4],[13.4,-23],[4,-24.2]]); p.F(S[0]); p.rect(4.6,-26.4,4,0.8);
    p.F(M.orange[1]); p.poly([[-1.6,-27.4],[3,-27.8],[2.4,-23],[-2.6,-22.6]]); p.F(M.orange[0]); p.rect(-1.2,-27.2,3.6,0.8); p.F(M.orange[2]); p.rect(-2.4,-24,4.6,1.2);
    p.F(M.joint[3]); p.rect(-6,-2.2,15,0.8);
    // orelha: disco laranja com parafuso
    p.F(M.orange[3]); p.ell(-2,-13,4.8,5); p.F(M.orange[1]); p.ell(-2.2,-13.2,4,4.2); p.F(M.orange[0]); p.ell(-3.2,-14.8,1.4,1); p.F(M.joint[2]); p.ell(-2,-13,2,2); p.F(M.metal[0]); p.rect(-2.6,-13.6,1,1);
    if(BK){ // de costas: sem visor, grade de ventilação
      p.F(M.joint[2]); for(let y=-20;y<-6;y+=2.6) p.rect(4,y,10,1.2); p.F(M.joint[3]); p.rect(3.2,-21,0.8,15.4);
      return;
    }
    // visor de LED (os olhos em pixel vão no fx, sem sombreamento)
    p.F(M.joint[3]); p.poly([[2.6,-22.4],[14.6,-22.6],[16.4,-17.4],[16.4,-8.8],[14.2,-5.6],[2.6,-5.8],[1.2,-14]]);
    p.F(M.led[1]); p.poly([[3.4,-21.4],[13.8,-21.6],[15.4,-17],[15.4,-9.4],[13.4,-6.6],[3.4,-6.8],[2.2,-14]]);
    p.F(M.led[0]); p.poly([[11.6,-21.2],[13.8,-21.4],[15,-18],[13.4,-18.4]]);
    // grade da boca
    p.F(M.joint[2]); [7,9.4,11.8].forEach(x=>p.rect(x,-4.4,1.4,3)); p.F(SX[0]); p.rect(6,-1.4,8,0.7);
  }
  // expressão do visor (olhos e boca de LED), no espaço da cabeça
  function exprOf(P){
    if(P.led) return P.led;
    if(P.blink>=0.5) return 'pisca';
    if(P.flash||(P.brow===2&&P.mouth===2)) return 'dor';
    if(P.brow===3||P.mouth===3) return 'feliz';
    if(P.mouth===2) return 'foco';
    if(P.brow===1) return 'brava';
    if(P.brow===2) return 'susto';
    return 'ok';
  }
  function olhos(p,M,ex){
    const C=ex==='brava'||ex==='dor'||ex==='mira'?M.ledR:ex==='feliz'?M.ledY:M.ledC, c1=C[1], c0=C[0];
    const E=[[7.4,-14.4,1],[12.8,-14.6,0.7]];
    // brilho do visor atrás dos olhos
    p.F(C[3]); E.forEach(([x,y,s])=>p.rect(x-2.4*s,y-3,4.8*s,6));
    E.forEach(([x,y,s],k)=>{ const w=1.4*s, far=k===1;
      p.F(c1);
      if(ex==='pisca'){ p.rect(x-w-0.2,y+0.2,2*w+0.4,1); }
      else if(ex==='brava'){ p.poly(far?[[x-w,y-0.4],[x+w,y-2.2],[x+w,y+1.8],[x-w,y+1.8]]:[[x-w,y-2.2],[x+w,y-0.4],[x+w,y+1.8],[x-w,y+1.8]]); }
      else if(ex==='feliz'){ p.poly([[x-w-0.4,y+1],[x,y-1.8],[x+w+0.4,y+1],[x+w-0.4,y+1.8],[x,y-0.2],[x-w+0.4,y+1.8]]); }
      else if(ex==='dor'){ p.poly([[x-w,y-2],[x-w+0.9,y-2],[x+w,y+1.6],[x+w-0.9,y+1.6]]); p.poly([[x+w,y-2],[x+w-0.9,y-2],[x-w,y+1.6],[x-w+0.9,y+1.6]]); }
      else if(ex==='foco'){ const d=far?-1:1; p.poly([[x-w*d,y-2],[x+w*d,y-0.2],[x-w*d,y+1.6],[x-w*d,y+0.6],[x+w*0.1*d,y-0.2],[x-w*d,y-1]]); }
      else if(ex==='susto'){ p.rect(x-w-0.4,y-2.2,2*w+0.8,0.9); p.rect(x-w-0.4,y+1.2,2*w+0.8,0.9); p.rect(x-w-0.4,y-2.2,0.9,4.3); p.rect(x+w-0.5,y-2.2,0.9,4.3); }
      else if(ex==='mira'){ p.rect(x-w-0.6,y-0.4,2*w+1.2,0.8); p.rect(x-0.4,y-2.4,0.8,4.6); }
      else { p.rect(x-w,y-2,2*w,3.6); }
      if(ex==='ok'||ex==='brava'){ p.F(c0); p.rect(x-w,y-2+(ex==='brava'?1.2:0),Math.max(0.8,w*0.6),0.9); }
    });
    // boca de LED na parte de baixo do visor
    p.F(c1);
    if(ex==='feliz'){ p.rect(7.6,-10.4,0.9,1); p.rect(8.4,-9.6,4,0.9); p.rect(12.2,-10.4,0.9,1); }
    else if(ex==='foco'||ex==='dor'){ [7.6,9.4,11.2].forEach((x,k)=>p.rect(x,k%2?-9.2:-10.2,1.8,0.9)); }
    else if(ex==='susto'){ p.rect(9.2,-10.6,2.6,2); }
    else if(ex==='brava'){ p.poly([[7.6,-9.4],[12.8,-10.2],[12.8,-9.4],[7.6,-8.6]]); }
    else if(ex!=='pisca'&&ex!=='mira'){ p.rect(8.2,-9.6,4.2,0.8); }
  }

  /* ---------- toco do antebraço (punho foguete em voo) ---------- */
  function toco(p,M,el,wr,wE,wW){
    const c=p.cx, ang=Math.atan2(wr.y-el.y,wr.x-el.x), fw={x:Math.cos(ang),y:Math.sin(ang)};
    c.save(); c.globalCompositeOperation='destination-out'; c.fillStyle='#000';
    const a=lerp(el,wr,0.2); c.beginPath(); const L=Math.hypot(wr.x-el.x,wr.y-el.y)+14, b={x:a.x+fw.x*L,y:a.y+fw.y*L}, nx=-fw.y, ny=fw.x, w=Math.max(wE,wW)+5;
    c.moveTo(a.x+nx*w/2,a.y+ny*w/2); c.lineTo(b.x+nx*w/2,b.y+ny*w/2); c.lineTo(b.x-nx*w/2,b.y-ny*w/2); c.lineTo(a.x-nx*w/2,a.y-ny*w/2); c.closePath(); c.fill();
    c.restore();
    // encaixe: soquete escuro, anel laranja aceso, fios soltos
    p.xf(ang,el.x,el.y);
    p.F(M.joint[3]); p.rect(0.4,-wE*0.52,4.6,wE*1.04); p.F(M.joint[1]); p.rect(0.8,-wE*0.44,3.6,wE*0.88);
    p.F(M.orange[1]); p.rect(4.4,-wE*0.42,1.4,wE*0.84); p.F(M.flame[1]); p.rect(4.8,-wE*0.24,1,wE*0.48);
    p.F(M.wireR[1]); p.cap(P2(5,-1.6),P2(8,-3),0.9,0.7); p.F(M.ledY[2]); p.cap(P2(5,1.4),P2(7.6,2.8),0.9,0.7);
    p.id();
  }
  // o pincel deixa de pintar (o fist() do RECRUTA_BASE roda depois do extra): punho dentro do cano / punho em voo
  const mudo=p=>{ const nada=()=>{}; p.ell=nada; p.poly=nada; p.rect=nada; p.cap=nada; p.circle=nada; };

  const B=RECRUTA_BASE.make({
    id:'tico', rim:'#a8e8ff', trail:'#7af0ff',
    skins:{media:{nome:'Branco patrulha',hex:'#d8d4ca'}, escura:{nome:'Grafite',hex:'#5e6272'}, clara:{nome:'Prata',hex:'#c4ccd8'}},
    body:{tsx:1.5,wU:13.6,wE:12.2,wW:10.2,wT:18.6,wK:14,wA:11,fist:1.75,head:HS,neck:9.4},
    comboName:'Socos de pistão', specialName:'Especial: tiro de canhão',
    strikes:{names:{atkH:'Soco de pistão',atkV:'Martelo de punho',atkS:'Estocada de pistão',atkSpin:'Giro de tronco',atkFin:'Soco turbinado'}},
    top:'shell', noBelt:true,
    guard:{aFs:58,aFe:112,aBs:44,aBe:120,lean:8},
    leg:{pants:'joint',boot:'foot',sole:'soleR',toe:'orange',extra:(p,M,hip,knee,ankle,front,{vol,sideOff,wT,wK,wA})=>{
      // placa da coxa, joelheira laranja, caneleira e pistão atrás da panturrilha
      vol(p,lerp(hip,knee,0.12),lerp(hip,knee,0.82),wT*0.92,wK*0.9,M.shell,M.shellX,{l0:0.05,l1:0.8});
      p.F(M.orange[1]); const tq=lerp(hip,knee,0.46), to=sideOff(hip,knee,wT*0.1,-1); p.cap({x:tq.x+to.x-2,y:tq.y+to.y-1},{x:tq.x+to.x+2,y:tq.y+to.y+1},2.2,2.2);
      const po=sideOff(knee,ankle,wK*0.42,1); p.F(M.metal[3]); p.cap({x:knee.x+po.x,y:knee.y+po.y},{x:lerp(knee,ankle,0.86).x+po.x,y:lerp(knee,ankle,0.86).y+po.y},2.6,2.2);
      p.F(M.metal[1]); p.cap({x:lerp(knee,ankle,0.4).x+po.x,y:lerp(knee,ankle,0.4).y+po.y},{x:lerp(knee,ankle,0.86).x+po.x,y:lerp(knee,ankle,0.86).y+po.y},1.2,1.2);
      vol(p,lerp(knee,ankle,0.14),lerp(knee,ankle,0.78),wK*0.94,wA*0.92,M.shell,M.shellX,{l0:0.05,l1:0.7});
      p.F(M.joint[3]); const s1=lerp(knee,ankle,0.5); p.cap({x:s1.x-wA*0.4,y:s1.y-0.5},{x:s1.x+wA*0.4,y:s1.y+0.5},0.8,0.8);
      p.F(M.orange[3]); p.ell(knee.x+0.6,knee.y,wK*0.46,wK*0.42); p.F(M.orange[1]); p.ell(knee.x+0.4,knee.y-0.3,wK*0.38,wK*0.34); p.F(M.orange[0]); p.ell(knee.x+1.6,knee.y-1.6,wK*0.14,wK*0.1);
      p.F(M.metal[2]); p.ell(knee.x+0.4,knee.y,1.2,1.2); }},
    arm:{style:'none',glove:'joint',gloveFrom:0.72,cuff:2.2,extra:(p,M,sh,el,wr,front,P,{vol,sideOff,wU,wE,wW})=>{
      const off=front?P.semPunho>=1:P.semPunho>=2;
      // ombreira laranja + cotovelo de junta + pistões do antebraço
      vol(p,lerp(sh,el,-0.12),lerp(sh,el,0.3),wU+3,wU+1.4,M.orange,M.orangeX,{l0:0.02,l1:0.7,h0:0.1,h1:0.45});
      p.F(M.orange[3]); p.cap(lerp(sh,el,0.25),lerp(sh,el,0.3),wU+1.2,wU+1); p.F(M.joint[3]); const r0=lerp(sh,el,0.12); p.ell(r0.x,r0.y,1.1,1.1);
      if(off){ toco(p,M,el,wr,wE,wW); mudo(p); return; }
      const po=sideOff(el,wr,wE*0.46,1); p.F(M.metal[3]); p.cap({x:el.x+po.x,y:el.y+po.y},{x:lerp(el,wr,0.66).x+po.x,y:lerp(el,wr,0.66).y+po.y},2.6,2.2);
      p.F(M.metal[1]); p.cap({x:lerp(el,wr,0.2).x+po.x,y:lerp(el,wr,0.2).y+po.y},{x:lerp(el,wr,0.66).x+po.x,y:lerp(el,wr,0.66).y+po.y},1.2,1.1);
      p.F(M.joint[3]); p.ell(el.x,el.y,wE*0.56,wE*0.56); p.F(M.joint[1]); p.ell(el.x-0.3,el.y-0.3,wE*0.44,wE*0.44); p.F(M.metal[1]); p.ell(el.x,el.y,1.6,1.6); p.F(M.metal[0]); p.rect(el.x-0.8,el.y-1,0.8,0.8);
      if(front&&P.canhao) mudo(p); // o punho fica dentro do cano
    }},
    mats:(skin)=>{ const hex={media:'#d8d4ca',escura:'#5e6272',clara:'#c4ccd8'}[skin]||'#d8d4ca'; return {
      shell:hex, orange:'#ee741c', joint:'#4c5266', foot:'#3e4254', soleR:['#8a8ea0','#4a4e60','#2e3040','#16161e'], lunarPl:'#62203a',
      led:['#3a5a7a','#142236','#0c1424','#060a12'], ledC:['#f0ffff','#7af0ff','#2ab0d8','#103e5a'], ledR:['#ffe0e0','#ff4a4a','#b01a2a','#4a0a14'], ledY:['#fffbe0','#ffe24a','#c8a020','#4a3a10'],
      giroR:['#ffd8d0','#ff3b3b','#a01a20','#500a10'], giroB:['#d8ecff','#3b8aff','#1a40a0','#0a1a50'],
      sticker:['#fff8c0','#f2d040','#a88a20','#5a4a10'], ink:['#4a3a20','#2a2010','#1a1408','#0a0804'], wireR:['#ff9a9a','#e0302a','#8a1a14','#480a08'],
      flame:['#ffffff','#fff07a','#ffa424','#ff5a1e'], smoke:['#f4f0fa','#b8b0c8','#7a7090','#3e3850'],
      enC:['#ffffff','#b8fbff','#3ad8ff','#1a6ab8'], enF:['#ffffff','#dcecff','#6aa8ff','#4a3aff'], enL:['#ffffff','#c8ffe8','#3affb0','#10a070'], enR:['#ffffff','#ffc0c8','#ff3a5a','#a0102a'],
      gold:['#fff0a0','#e3b23c','#9a7418','#4a380c'], copper:['#ffd8b0','#d08040','#8a4a20','#4a240c'],
      blade:['#f0fff8','#7affc8','#20b88a','#0a5a40'], lua:['#ffe8e8','#ff6a6a','#b0203a','#5a0c22'], moon:['#fffbec','#f2e0b0','#bca064','#5c4628'],
      missile:['#ffffff','#e8e4dc','#a8a49c','#5a5650'],
    }; },
    // peito de placas: núcleo aceso, faixa de risco laranja, adesivo PATRIMÔNIO, abdômen em gomos
    torso:(p,M,sk,P,{clip,body})=>{
      const S=M.shell;
      clip(body,()=>{
        p.F(M.orange[1]); for(let k=-3;k<4;k++){ const x=k*6.4; p.poly([[x-1.6,-15.6],[x+2.2,-15.6],[x+5.2,-10.8],[x+1.4,-10.8]]); }
        p.F(M.orange[2]); p.rect(-14,-11.4,30,0.8);
        p.F(M.joint[1]); p.rect(-14,-9.4,30,6.4); p.F(M.joint[2]); [-7.4,-5].forEach(y=>p.rect(-14,y,30,0.9)); p.F(M.metal[2]); p.rect(-14,-9.4,30,0.7);
        p.F(M.joint[3]); p.rect(1.4,-28,0.8,12.4);
      });
      p.F(S[2]); p.poly([[2.6,-15.8],[11.4,-17.4],[11.8,-16.4],[2.6,-15]]);
      // núcleo
      p.F(M.joint[3]); p.ell(6.8,-22.4,4.4,4.4); p.F(M.metal[2]); p.ell(6.6,-22.6,3.6,3.6); p.F(M.ledC[2]); p.ell(6.6,-22.6,2.6,2.6); p.F(M.ledC[1]); p.ell(6.4,-22.8,1.8,1.8); p.F(M.ledC[0]); p.rect(5.6,-23.8,1,1);
      // adesivo PATRIMÔNIO (+ código de barras)
      p.F(M.sticker[3]); p.rect(-9.4,-24.6,9,4.4); p.F(M.sticker[1]); p.rect(-9,-24.2,8.2,3.6); p.F(M.sticker[0]); p.rect(-9,-24.2,8.2,0.7);
      p.F(M.ink[1]); for(let x=-8.4;x<-1.6;x+=1.2) p.rect(x,-23,0.7,0.9); p.rect(-8.4,-21.6,6.4,0.5);
      p.F(M.ink[2]); [-8.6,-7.6,-7,-5.8,-5.2,-4.2,-3.4].forEach((x,k)=>p.rect(x,-19.6,k%2?0.5:0.8,1.6));
      // rebites
      p.F(M.metal[1]); [[-10.6,-27],[10.4,-27],[-9.6,-12.6],[9.6,-12.6]].forEach(([x,y])=>p.rect(x,y,1,1));
      // anel de cintura
      p.F(M.metal[3]); p.rect(-10.8,-3,21.4,2.4); p.F(M.metal[1]); p.rect(-10.8,-3,21.4,1.2); p.F(M.orange[1]); p.rect(3.6,-3.2,4,2.8);
    },
    backTorso:(p,M)=>{ // costas: mochila de bateria com faixa de risco e grade
      p.F(M.joint[3]); p.rect(-9.6,-28.6,19.4,24); p.F(M.joint[1]); p.rect(-9,-28,18.2,22.8); p.F(M.jointX[2]); p.rect(-9,-12,18.2,6.8);
      p.F(M.orange[1]); for(let x=-8;x<8;x+=4.4) p.poly([[x,-11],[x+2.2,-11],[x+0.6,-7],[x-1.6,-7]]);
      p.F(M.joint[2]); for(let y=-25;y<-15;y+=2.4) p.rect(-6,y,12,1.1); p.F(M.ledC[1]); p.rect(5.6,-27,1.6,1.2); },
    behind:(p,M,sk,P,{torsoXf})=>{
      torsoXf(p,sk);
      // mochila de bateria nas costas (bocal do propulsor embaixo)
      p.F(M.joint[3]); p.rect(-19.6,-29.4,9.8,23.6); p.F(M.joint[1]); p.rect(-19,-28.8,8.6,22.4); p.F(M.jointX[2]); p.rect(-19,-28.8,3,22.4); p.F(M.orange[1]); p.rect(-19,-20,8.6,2.4); p.F(M.ledC[1]); p.rect(-14,-26.4,1.4,1.4);
      p.F(M.metal[3]); p.poly([[-19,-6.4],[-12,-6.4],[-13,-2.6],[-18,-2.6]]); p.F(M.metal[1]); p.poly([[-18.4,-6],[-12.6,-6],[-13.4,-3.4],[-17.6,-3.4]]); p.F(M.joint[3]); p.rect(-17.2,-3.4,3.6,0.9);
      casulo(p,M,P);
      p.id(); },
    head:{brow:2, hat:(p,M,P)=>cabeca(p,M,P)},
    tools:{canhao:tool}, toolFor:()=>'canhao',
    // braço-canhão / módulo do modelo por cima do braço da frente
    front:(p,M,sk,P)=>{
      p.cx.globalCompositeOperation='source-over'; p.id();
      const el=sk.elF, wr=sk.wrF, ang=Math.atan2(wr.y-el.y,wr.x-el.x), mod=MOD(P);
      if(P.semPunho>=1){ sk._tipR=loc(el,ang,6,0); return; }
      p.xf(ang,el.x,el.y); modDraw(p,M,mod,P.canhao?'canhao':'punho'); p.id();
      sk._tipR=loc(el,ang,P.canhao?TIPC[mod]:TIPP[mod],0);
    },
    // por cima de tudo (sem sombreamento): olhos de LED, giroflex, energia, chamas, mísseis, poeira
    fx:(p,M,sk,P,{star})=>{
      const c=p.cx, K=PIX.getK(), mod=MOD(P), E=EN(M,mod), F=M.flame, el=sk.elF, wr=sk.wrF, ang=Math.atan2(wr.y-el.y,wr.x-el.x);
      const tip=sk._tipR||loc(el,ang,TIPP[mod],0), BK=P.vw>=0.5;
      // visor
      if(!BK){ const ca=Math.cos(sk.ha), sa=Math.sin(sk.ha); c.setTransform(ca*HS*K,sa*HS*K,-sa*HS*K,ca*HS*K,sk.neck.x*K,sk.neck.y*K); olhos(p,M,exprOf(P)); p.id(); }
      // giroflex: facho de luz girando
      const g=giroOf(P), bc={x:0,y:0}; { const ca=Math.cos(sk.ha), sa=Math.sin(sk.ha), lx=-5.8*HS, ly=-39.6*HS; bc.x=sk.neck.x+ca*lx-sa*ly; bc.y=sk.neck.y+sa*lx+ca*ly; }
      const GC=g<2?M.giroR:M.giroB, dir=g%2?1:-1; p.F(GC[1]); p.poly([[bc.x,bc.y-1],[bc.x+dir*9,bc.y-4],[bc.x+dir*9,bc.y+1.6]]); p.F(GC[0]); p.rect(bc.x-0.6,bc.y-1.2,1.4,1.2);
      const ball=(q,r,seed)=>{ p.F(E[3]); p.ell(q.x,q.y,r+1.6,r+1.6); p.F(E[2]); p.ell(q.x,q.y,r,r); p.F(E[1]); p.ell(q.x-r*0.15,q.y-r*0.15,r*0.66,r*0.66); p.F(E[0]); p.ell(q.x-r*0.25,q.y-r*0.25,r*0.32,r*0.32);
        for(let k=0;k<6;k++){ const a=(k*61+seed*37)*Math.PI/180, d=r+3+((k*5+seed)%4)*1.6; p.F(k%2?E[1]:E[0]); p.rect(q.x+Math.cos(a)*d-0.6,q.y+Math.sin(a)*d-0.6,1.3,1.3); }
        if(mod==='faisca') for(let k=0;k<3;k++){ const a=(k*120+seed*50)*Math.PI/180; let x=q.x, y=q.y; p.F(E[0]); for(let j=0;j<3;j++){ const nx=x+Math.cos(a+(j%2?0.6:-0.6))*3.4, ny=y+Math.sin(a+(j%2?0.6:-0.6))*3.4; p.cap({x,y},{x:nx,y:ny},0.8,0.8); x=nx; y=ny; } }
        if(mod==='lunar'){ p.F(M.moon[1]); p.ell(q.x+r*0.2,q.y,r*0.5,r*0.5); p.F(E[2]); p.ell(q.x+r*0.42,q.y-r*0.12,r*0.42,r*0.44); } };
      // lâmina: núcleo branco brilhando
      if(mod==='lamina'&&!P.canhao&&!(P.semPunho>=1)){ p.F(E[1]); const a0=loc(el,ang,9,6.9), a1=loc(el,ang,33,6.9); p.cap(a0,a1,1.2,0.8); p.F(E[0]); p.cap(loc(el,ang,11,6.8),loc(el,ang,28,6.8),0.6,0.5); }
      if(mod==='lunar'&&!(P.semPunho>=1)){ const q=P.canhao?loc(el,ang,8.8,0):loc(el,ang,6.6,-9.6); p.F(E[0]); p.rect(q.x-0.6,q.y-0.6,1.2,1.2); }
      // carga na boca do cano
      if(P.carga) ball(tip,1.6+P.carga*1.5,P.carga);
      // carga entre as mãos (Canhão Fotônico)
      if(P.cargaM){ const m=lerp(sk.wrF,sk.wrB,0.5); ball({x:m.x+2,y:m.y},2.4+P.cargaM*2.2,P.cargaM+3);
        p.F(E[2]); for(let k=0;k<8;k++){ const a=(k*45+P.cargaM*20)*Math.PI/180, d=14+P.cargaM*3; p.cap({x:m.x+Math.cos(a)*d,y:m.y+Math.sin(a)*d},{x:m.x+Math.cos(a)*(d-5),y:m.y+Math.sin(a)*(d-5)},1,0.4); } }
      // clarão do tiro
      if(P.tiro){ star(p,tip,P.tiro>=2?11:7,E[2],E[0]); if(P.tiro>=2){ p.F(E[1]); p.cap(tip,loc(tip,ang,16,0),5,1); p.F(E[0]); p.cap(tip,loc(tip,ang,12,0),2,0.6); } }
      // feixe largo até a borda do quadro
      if(P.feixe){ const w=[0,10,16,13][P.feixe]||12, end=loc(tip,ang,240,0), wob=P.feixe===2?1.2:0;
        p.F(E[3]); p.cap(tip,end,w+4,w+6); p.F(E[2]); p.cap(tip,end,w+wob,w+2); p.F(E[1]); p.cap(tip,end,w*0.62,w*0.7); p.F(E[0]); p.cap(tip,end,w*0.3,w*0.34);
        for(let k=0;k<6;k++){ const q=loc(tip,ang,14+k*22+(P.feixe*7)%11,((k%2?1:-1)*(w*0.5+2))); p.F(E[1]); p.rect(q.x-1.6,q.y-0.6,3.2,1.2); }
        p.F(E[3]); p.ell(tip.x,tip.y,w*0.9,w*0.9); p.F(E[1]); p.ell(tip.x,tip.y,w*0.62,w*0.62); p.F(E[0]); p.ell(tip.x,tip.y,w*0.34,w*0.34);
        if(mod==='faisca') for(let k=0;k<4;k++){ let q=loc(tip,ang,10+k*30,0); p.F(E[0]); for(let j=0;j<4;j++){ const n=loc(q,ang,6,(j%2?1:-1)*(w*0.5+3)); p.cap(q,n,0.9,0.9); q=n; } } }
      // toco: faíscas (e a chama de saída no quadro do disparo)
      const stump=[]; if(P.semPunho>=1) stump.push([sk.elF,sk.wrF]); if(P.semPunho>=2) stump.push([sk.elB,sk.wrB]);
      stump.forEach(([e,w],k)=>{ const a=Math.atan2(w.y-e.y,w.x-e.x), q=loc(e,a,6.6,0);
        if(P.burst){ const b0=loc(q,a,0,-5), b1=loc(q,a,18,0), b2=loc(q,a,0,5); p.F(F[3]); p.poly([[b0.x,b0.y],[b1.x,b1.y],[b2.x,b2.y]]); star(p,loc(q,a,4,0),9,F[2],F[0]); }
        p.F(F[1]); [[2,-3],[4,2],[1,4]].forEach(([dx,dy],j)=>{ if((j+k+(P.lean|0))%3===2) return; const s=loc(q,a,dx,dy); p.rect(s.x-0.6,s.y-0.6,1.2,1.2); }); });
      // propulsor da mochila
      if(P.jato){ const n=sk.T(-15.4*TSX,-3*TSY), a=sk.a+(P.jatoUp?-Math.PI/2:Math.PI*0.82), L=7+P.jato*5, wv=4+P.jato;
        const e=loc(n,a,L,0); p.F(F[3]); p.poly([[n.x+Math.cos(a+1.57)*wv*0.5,n.y+Math.sin(a+1.57)*wv*0.5],[e.x,e.y],[n.x-Math.cos(a+1.57)*wv*0.5,n.y-Math.sin(a+1.57)*wv*0.5]]);
        const e2=loc(n,a,L*0.62,0); p.F(F[1]); p.poly([[n.x+Math.cos(a+1.57)*wv*0.28,n.y+Math.sin(a+1.57)*wv*0.28],[e2.x,e2.y],[n.x-Math.cos(a+1.57)*wv*0.28,n.y-Math.sin(a+1.57)*wv*0.28]]); p.F(F[0]); p.ell(n.x,n.y,1.4,1.4);
        if(P.jato>=3){ p.F(M.smoke[2]); const s=loc(n,a,L+3,0); p.ell(s.x,s.y,3.4,2.6); p.F(M.smoke[1]); p.ell(s.x-1,s.y-1,2,1.6); } }
      // mísseis subindo do casulo
      if(P.misseis){ const pod=sk.T(-14*TSX,-41*TSY), n=P.misseis===1?3:P.misseis===2?6:8;
        for(let k=0;k<n;k++){ const sp=(k-(n-1)/2), hx=pod.x+sp*8+Math.sin(P.misseis*1.7+k)*3, hy=pod.y-10-((k*13+P.misseis*7)%22)-P.misseis*12, vx=sp*0.5;
          p.F(M.smoke[2]); for(let j=1;j<5;j++){ const sy=hy+5+j*5, sx=hx-vx*j*3; if(sy<pod.y+4) p.ell(sx,sy,2+j*0.7,1.8+j*0.5); } p.F(M.smoke[1]); p.ell(hx-vx*3,hy+8,2,1.6);
          p.F(F[2]); p.poly([[hx-1.6,hy+4],[hx+1.6,hy+4],[hx,hy+10]]); p.F(F[0]); p.rect(hx-0.7,hy+4,1.4,2);
          p.F(M.missile[2]); p.rect(hx-1.8,hy-3.6,3.6,8); p.F(M.missile[1]); p.rect(hx-1.6,hy-3.6,2.4,7.6); p.F(M.ledR[1]); p.poly([[hx-1.8,hy-3.6],[hx+1.8,hy-3.6],[hx,hy-7.6]]); p.F(M.ledR[2]); p.rect(hx-2.6,hy+2.4,5.2,1.4); } }
      // poeira do pisão
      if(P.poeira){ const gx=sk.hip.x, gy=154, R=P.poeira>=2?26:16; p.F(M.smoke[2]); [[-1,6],[1,6],[-0.6,4],[0.6,4]].forEach(([d,r])=>p.ell(gx+d*R,gy-r*0.6,r+P.poeira,r*0.7)); p.F(M.smoke[1]); [[-1,4],[1,4]].forEach(([d,r])=>p.ell(gx+d*R*0.9,gy-r,r,r*0.6));
        p.F(F[1]); if(P.poeira>=2) [[-18,-6],[16,-8],[-8,-12],[10,-14]].forEach(([dx,dy])=>p.rect(gx+dx,gy+dy,1.4,1.4)); }
    },
    special:({G})=>({n:6,hits:{3:1},dur:i=>[110,90,90,120,110,140][i],pose:i=>G([
      {canhao:1,inhand:0,tw:-0.6,vsx:0.88,lean:2,aFs:80,aFe:90,aBs:74,aBe:94,led:'foco'},
      {canhao:1,inhand:0,carga:2,lean:4,aFs:84,aFe:90,aBs:76,aBe:92,led:'foco'},
      {canhao:1,inhand:0,carga:4,lean:4,aFs:84,aFe:90,aBs:76,aBe:92,led:'mira'},
      {canhao:1,inhand:0,tiro:2,tw:0.6,lean:-14,hx:-6,aFs:96,aFe:104,aBs:60,aBe:100,led:'brava'},
      {canhao:1,inhand:0,tiro:1,lean:-6,hx:-4,aFs:90,aFe:96,aBs:60,aBe:100,led:'brava'},
      {canhao:1,inhand:0,lean:4,aFs:70,aFe:90,led:'feliz'}][i])}),
    anims:(A,H)=>{ const {K_,S}=H;
      A.idle.nome='Parado (vigiando)';
      const i0=A.idle.pose; A.idle.pose=i=>Object.assign(i0(i),{giro:i%4,led:i===5?'pisca':i===2||i===3?'mira':'ok'});
      const g0=A.guard.pose; A.guard.pose=i=>Object.assign(g0(i),{giro:i%4,led:'brava'});
      const w0=A.walk.pose; A.walk.pose=i=>Object.assign(w0(i),{giro:i%4});
      const r0=A.run.pose; A.run.pose=i=>Object.assign(r0(i),{giro:i%4,jato:1+i%2,led:'foco'});
      const v0=A.victory.pose; A.victory.pose=i=>Object.assign(v0(i),{giro:i%4,led:'feliz'});
      if(typeof TICO_KIT!=='undefined') Object.assign(A,TICO_KIT.anims(H.G,H));
    },
    anchors:(cv,sk,sc)=>{ if(sk._tipR) cv._tip=sc(sk._tipR); cv._pod=sc(sk.T(-14*TSX,-41*TSY)); cv._jato=sc(sk.T(-15.4*TSX,-3*TSY)); },
    FX:{special:{hits:[3],word:'PEW!'}, combo:{words:['TUNC!','KLANG!','PEW!']}},
    NAMES:{skin:'Carcaça',shell:'Placas',orange:'Faixas laranja',joint:'Juntas',foot:'Pés de pistão',led:'Visor'},
  });
  return Object.assign({},B,{frame:(skin,anim,fi,step=5,modelo='')=>B.frame(skin,null,anim,fi,step,modelo)});
})();
