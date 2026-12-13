import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' ≠ '+b);
const context=vm.createContext({window:{}});
const src=fs.readFileSync('site/js/blood-renal.js','utf8');
vm.runInContext(src.slice(src.indexOf('const piLP'),src.indexOf('const GFR_PRE'))+'\n'+src.slice(src.indexOf('function tubCalc'),src.indexOf('const TUB_PRE')),context);
for(const id of ['gfr','tubule']){
 vm.runInContext(fs.readFileSync('site/js/sections/'+id+'.js','utf8'),context);
 const M=context.window.__M[id], spec=JSON.parse(fs.readFileSync('design/topics/'+id+'/spec.json'));
 const presets=spec.presets.map(x=>x.set);
 for(const set of [...presets,...(id==='gfr'?[{pb:40,auto:0},{kf:25}]:[{aldo:200},{tal:0},{enac:0}])]){
  const p={...M.params0(),...set},d=M.derived(M.init(p),p);
  if(id==='gfr'){
   for(const [,gc,opposing,net] of d.prof)close(gc-opposing,net);
   close(d.nfpE,d.Pgc-d.pb-d.piE);
   close(d.nfp*d.Kf,d.GFR);
   close(d.RPF*d.FF,d.GFR);
   const live=context.gfrSolve({...p,Re:.0382*p.eff});
   close(live.GFR,d.GFR);
   live.prof.forEach((row,i)=>row.forEach((v,j)=>close(v,d.prof[i][j])));
  }else{
   close(d.naP+d.naL+d.naD+d.naC+d.FENa,100);
   close(d.V-d.Cosm,d.CH2O);
   close(d.Uosm*d.V/1000,d.Sx);
   const q=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,v/(k==='adh'?10:100)]));
   const live=context.tubCalc(q);
   live.segments.forEach((v,i)=>close(v,[d.naP,d.naL,d.naD,d.naC][i]));
  }
 }
 console.log(id,presets.length,'presets OK');
}
