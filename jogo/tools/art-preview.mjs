// Prévia isolada de UM rig do elenco (não mexe em public/art): monta um pacote só com a base + o rig/kit pedidos
// e uma folha com todas as anims. Uso: node tools/art-preview.mjs <id> <rig> [kit]
//   ex.: node tools/art-preview.mjs ninja ninja        → public/_prev/ninja/index.html (abra http://localhost:5174/_prev/ninja/)
// Parâmetros da página: ?skin=media&anim=nome (só uma anim, quadros grandes) &z=3 (zoom)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '../art-src');
const [id, rig, kit = id] = process.argv.slice(2);
if (!id || !rig) { console.error('uso: node tools/art-preview.mjs <id> <rig> [kit]'); process.exit(1); }
const OUT = path.resolve(here, '../public/_prev', id);
fs.mkdirSync(OUT, { recursive: true });

const parts = ['shared/pix', 'shared/items', 'shared/tween', 'shared/baton', 'shared/strikes', 'shared/moveset', 'shared/zreact', 'shared/gun', 'shared/armas-icon',
  'hub/recruta_base'];
if (fs.existsSync(path.join(SRC, 'kits', kit + '.js'))) parts.push('kits/' + kit);
parts.push('hub/' + rig);
const body = parts.map((p) => `/* ===== ${p} ===== */\n` + fs.readFileSync(path.join(SRC, p + '.js'), 'utf8')).join('\n');
const RIG = rig.toUpperCase();
fs.writeFileSync(path.join(OUT, 'bundle.js'),
  `window.PREV=(function(){\nconst __BUNDLE='PREV_${RIG}', __ARTV='prev${Date.now()}';\n${body}\nPIX.seal();\nreturn {PIX, RIG: typeof ${RIG}!=='undefined'?${RIG}:null};\n})();\n`);
fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>prev ${id}</title>
<style>body{background:#1a1024;color:#eee;font:12px monospace;margin:8px}h3{margin:10px 0 2px;color:#ffd23f}.row{display:flex;gap:2px;flex-wrap:wrap;background:#2a1d3a}canvas{image-rendering:pixelated;background:#3a2a4a}#err{color:#ff6070;white-space:pre}</style>
<div id="err"></div><div id="out"></div>
<script src="bundle.js?${Date.now()}"></script>
<script>
const q=new URLSearchParams(location.search), skin=q.get('skin')||'media', only=q.get('anim'), Z=+(q.get('z')||(only?3:1)), modelo=q.get('modelo')||'';
const out=document.getElementById('out'), err=document.getElementById('err');
try{
  const F=PREV.RIG; if(!F) throw new Error('rig ${RIG} não exportado');
  const names=Object.keys(F.ANIMS||{}).filter(a=>!only||a===only);
  out.insertAdjacentHTML('beforeend','<div>'+names.length+' anims · skin '+skin+(modelo?' · modelo '+modelo:'')+' · '+(F.SKINS?Object.keys(F.SKINS).join(','):'')+'</div>');
  for(const a of names){
    const A=F.ANIMS[a], n=A.n||1, h=document.createElement('h3'); h.textContent=a+' ('+n+')'+(A.nome?' — '+A.nome:''); out.appendChild(h);
    const row=document.createElement('div'); row.className='row'; out.appendChild(row);
    for(let i=0;i<n;i++){
      try{ const fr=F.frameM?F.frameM(skin,modelo,a,i):F.frame(skin,a,i); const c=fr._raw||fr; const cv=document.createElement('canvas'); cv.width=c.width*Z; cv.height=c.height*Z;
        const g=cv.getContext('2d'); g.imageSmoothingEnabled=false; g.drawImage(c,0,0,cv.width,cv.height); row.appendChild(cv); }
      catch(e){ err.textContent+=a+'['+i+']: '+e.message+'\\n'; }
    }
  }
}catch(e){ err.textContent+=e.stack||e.message; }
</script>`);
console.log('ok → /_prev/' + id + '/  (' + (fs.statSync(path.join(OUT, 'bundle.js')).size / 1024).toFixed(0) + ' KB)');
