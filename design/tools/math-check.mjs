// Run from the repository root with node design/tools/math-check.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = path => fs.readFileSync(path,'utf8');
const read = id => source('site/js/sections/'+id+'.js');
function model(id) {
  const ctx={window:{__M:{}},zRegister(){},zSection(){},console};
  vm.runInNewContext(read(id),ctx,{filename:id+'.js'});
  return ctx.window.__M[id];
}
let checks=0;
function close(x,y,tol=1e-7) {
  assert.ok(Math.abs(x-y)<tol, x+' != '+y);
  checks++;
}
const cor=model('coronary');
const graph=read('coronary');
const shape=vm.runInNewContext('('+graph.slice(graph.indexOf('function shape('),graph.indexOf('function draw('))+')');
for(const HR of [40,72,140,190]) for(const Sten of [0,50,80,95]){
  const p={...cor.params0(),HR,Sten}, s=cor.init(p);
  const a=cor.derived({...s,ph:0},p),b=cor.derived({...s,ph:.999},p);
  const fs=a.Tsys/a.T;
  for(const [mean,phase] of [['qEndo','iEndo'],['qEpi','iEpi'],['qRV','iRV']]){
    close(fs*a[phase]+(1-fs)*b[phase],a[mean]);
    let area=0;
    const n=1000;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;
      area+=(fs*shape(fs*u,fs,a[phase],b[phase])+(1-fs)*shape(fs+(1-fs)*u,fs,a[phase],b[phase]))/n;
    }
    close(area,a[mean],.001);
  }
}
const shock=model('shock'),live=source('site/js/mod-shock.js');
const block=live.slice(live.indexOf('const LP='),live.indexOf('const tInf='));
const browser=vm.runInNewContext(block+'\n;({init:shInit,step:shStep})',{cl:(x,a,b)=>Math.max(a,Math.min(x,b))});
for(const M of [shock,browser])for(const pre of ['norm','irr'])for(const h of [.02,.01,.017]){
  const p={...shock.params0(),pre,cry:1000,bld:65},s=M.init(p);
  s.t=(pre==='irr'?300:30)-.25;
  for(let i=0;i<Math.round(1.25/h);i++)M.step(s,p,h);
  close(s.gC,100*(s.t-(pre==='irr'?300:30)));
  close(s.gB,65);
}
const lm=model('lungmech');
for(const ptx of [0,1]) for(const surf of [15,100]){
  const p={...lm.params0(),ptx,surf},s=lm.init(p);
  for(let i=0;i<500;i++){
    lm.step(s,p,.01);
    const d=lm.derived(s,p);
    close(d.Ptp-5,s.V/d.CL);
    close(d.Palv-d.PplR,d.Ptp);
    close(d.TLC,d.RV+d.VC);
  }
}
const ecg=model('ecg');
for(let axis=-180;axis<=180;axis+=5)for(const lr of [0,1]){
  const p={...ecg.params0(),axis,lr},d=ecg.derived(ecg.init(p),p);
  close(d.einth,0); close(d.gsum,0);
}
const gas=model('gasx');
for(const Hb of [5,15,20])for(const sh of [0,30,50])for(const alt of [0,8848])for(const ex of [0,100]){
  const p={...gas.params0(),Hb,sh,alt,ex},d=gas.derived(gas.init(p),p);
  close(d.VO2,d.CO*(d.CaO2-d.CvO2));
  assert.ok(d.CvO2>=0 && d.VO2>=0 && d.VO2<=d.DO2+1e-7);
}
const resp=model('respreg');
for(const alt of [0,3000,6000])for(const ex of [0,50,100]){
  const p={...resp.params0(),alt,ex},s=resp.init(p),d=resp.derived(s,p);
  close(d.H,10**(9-d.pH));close(d.VA,(d.VT-.15)*d.RR);
}
console.log(checks,'numerical comparisons passed');

// Exercise each documented endpoint separately, keeping all other defaults.
let probes=0;
for(const id of ['cardio','coronary','ecg','gasx','gfr','lungmech','respreg','shock','tubule']){
  const M=model(id),spec=JSON.parse(source('design/topics/'+id+'/spec.json'));
  for(const param of spec.params){
    for(const value of (param.range ?? [param.min,param.max]).filter(Number.isFinite)){
      const p={...M.params0(),[param.name]:value};
      let s=M.init(p);
      const dt=spec.run.dt;
      for(let i=0;i<Math.ceil(Math.min(5,spec.run.t)/dt);i++)s=M.step(s,p,dt)||s;
      const d=M.derived(s,p);
      for(const [k,v] of Object.entries(d)){
        if(id==="cardio" && k==="click_ms" && !p.Vmvp && Number.isNaN(v))continue; // No prolapse click
        if(typeof v!=='number'||(id==='gasx'&&k==='vqR'&&value===100&&param.name==='vq'))continue;
        assert.ok(Number.isFinite(v),id+' '+param.name+'='+value+' '+k+'='+v);
      }
      probes++;
    }
  }
}
console.log(probes,'single endpoint runs passed');
