// Records one feature clip with a visible fake cursor: node rec.js <scenario>
const {chromium}=require('playwright');const fs=require('fs');const {serve,setup,open}=require('./app.js');
const sc=process.argv[2];const OUT='/tmp/claude-0/s/668343429691/scratchpad/rec/clips';fs.mkdirSync(OUT,{recursive:true});
const PHONE=sc.startsWith('phone');const VP=PHONE?{width:390,height:844}:{width:1280,height:720};
(async()=>{const s=await serve(),port=s.address().port;const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:VP,deviceScaleFactor:1,isMobile:PHONE,hasTouch:PHONE,recordVideo:{dir:OUT+'/raw_'+sc,size:VP}});
const T0=Date.now();const p=await ctx.newPage();await setup(p,sc==='langbg'?'bg':'en');
await p.addInitScript(()=>{addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='.ft-fab{display:none!important}#fc{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 0 0 2px #C8102E,0 2px 10px rgba(0,0,0,.4);pointer-events:none;left:-50px;top:-50px;transition:transform .15s}#fc.dn{transform:scale(.7)}';document.head.appendChild(st);
 const c=document.createElement('div');c.id='fc';document.body.appendChild(c);
 new MutationObserver(()=>{for(const e of document.querySelectorAll('body *'))if(e.childElementCount===0&&/Test mode: everything unlocked|Тестов режим/.test(e.textContent||'')){(e.closest('[class*=toast],[id*=toast],div')||e).style.display='none'}}).observe(document.body,{childList:true,subtree:true})})});
const marks=[];const mark=n=>marks.push([n,(Date.now()-T0)/1000]);const W=ms=>p.waitForTimeout(ms);
const cur=async(x,y,ms=600)=>p.evaluate(([x,y,ms])=>new Promise(r=>{const c=document.getElementById('fc');const x0=parseFloat(c.style.left)||x-120,y0=parseFloat(c.style.top)||y+80,t0=performance.now();
  const f=n=>{const k=Math.min(1,(n-t0)/ms),e=k*k*(3-2*k);c.style.left=(x0+(x-x0)*e)+'px';c.style.top=(y0+(y-y0)*e)+'px';k<1?requestAnimationFrame(f):r()};requestAnimationFrame(f)}),[x,y,ms]);
const box=async sel=>{const l=p.locator(sel).first();await l.scrollIntoViewIfNeeded().catch(()=>{});return l.boundingBox()};
const click=async(sel,ms=600)=>{const bb=await box(sel);if(!bb)return console.log('no',sel);await cur(bb.x+bb.width/2,bb.y+bb.height/2,ms);await p.evaluate(()=>document.getElementById('fc').classList.add('dn'));await p.locator(sel).first().click({force:true}).catch(e=>console.log('clickerr',sel));await W(150);await p.evaluate(()=>document.getElementById('fc').classList.remove('dn'))};
const smooth=(y,ms)=>p.evaluate(([y,ms])=>new Promise(r=>{const y0=scrollY,t0=performance.now();const f=n=>{const k=Math.min(1,(n-t0)/ms),e=k*k*(3-2*k);scrollTo(0,y0+(y-y0)*e);k<1?requestAnimationFrame(f):r()};requestAnimationFrame(f)}),[y,ms]);
const center=async sel=>{await p.evaluate(s=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();scrollTo(0,scrollY+r.top+r.height/2-innerHeight/2)},sel)};
const tab=t=>p.evaluate(t=>document.querySelector(`[role=tab][data-tab=${t}]`).click(),t);
const range=async(idx,to,ms)=>{const bb=await p.evaluate(i=>{const e=document.querySelectorAll('input[type=range]')[i];const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,min:+e.min,max:+e.max,v:+e.value}},idx);
  const px=v=>bb.x+(v-bb.min)/(bb.max-bb.min)*bb.w;await cur(px(bb.v),bb.y+bb.h/2||bb.y+6,500);await p.evaluate(()=>document.getElementById('fc').classList.add('dn'));
  await p.evaluate(([i,to,ms])=>new Promise(r=>{const e=document.querySelectorAll('input[type=range]')[i],c=document.getElementById('fc');const v0=+e.value,t0=performance.now(),R=e.getBoundingClientRect();
   const f=n=>{const k=Math.min(1,(n-t0)/ms),ee=k*k*(3-2*k),v=v0+(to-v0)*ee;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));c.style.left=(R.left+(v-e.min)/(e.max-e.min)*R.width)+'px';c.style.top=(R.top+R.height/2)+'px';k<1?requestAnimationFrame(f):(e.dispatchEvent(new Event('change',{bubbles:true})),r())};requestAnimationFrame(f)}),[idx,to,ms]);
  await p.evaluate(()=>document.getElementById('fc').classList.remove('dn'))};
const stg=async i=>p.evaluate(i=>{const k=Object.keys(window.__stg||{}).find(k=>document.getElementById(k));if(k)window.__stg[k].go(i)},i);
const view3d=async(id,wait=9000)=>{await open(p,port,id);await tab('sim');await W(1500);await p.evaluate(()=>{const k=Object.keys(window.__stg||{}).find(k=>document.getElementById(k));const e=k?document.getElementById(k):document.querySelector('canvas');const r=e.getBoundingClientRect();scrollTo(0,scrollY+r.top+r.height/2-innerHeight/2+40)});await W(wait)};
const clickRe=async(re,ms=700)=>{const bb=await p.evaluate(src=>{const re=new RegExp(src);let best=null;for(const e of document.querySelectorAll('body *')){const t=(e.innerText||'');if(re.test(t)){const r=e.getBoundingClientRect();if(r.width>0&&(!best||t.length<best.l))best={l:t.length,x:r.left+r.width/2,y:r.top+r.height/2,el:e}}}if(!best)return null;best.el.scrollIntoView({block:'center'});const r=best.el.getBoundingClientRect();return {x:r.left+Math.min(r.width/2,180),y:r.top+r.height/2}},re.source);
  if(!bb)return console.log('no',re);await cur(bb.x,bb.y,ms);await p.evaluate(()=>document.getElementById('fc').classList.add('dn'));await p.mouse.click(bb.x,bb.y);await W(150);await p.evaluate(()=>document.getElementById('fc').classList.remove('dn'))};
try{
switch(sc){
case 'home':await open(p,port,'');await W(2500);await cur(640,500,10);mark('a');await smooth(700,3500);await W(800);await smooth(1500,3000);mark('b');break;
case 'search':await open(p,port,'');await W(2000);mark('a');await click('#tbq');await p.locator('#tbq').type('kidney',{delay:160});await W(1800);await p.locator('#tbq').fill('');await p.locator('#tbq').type('ECG',{delay:160});await W(2000);mark('b');break;
case 'syllabus':await open(p,port,'ecg');await W(2000);mark('a');for(const t of['Respiration','Kidneys','Endocrine system']){await click(`.nsh:has-text("${t}")`,500);await W(900)}mark('b');break;
case 'ecg3d':await view3d('ecg',10000);mark('a');for(const i of[1,3,4,5]){await click(`text=${['','V1–V6','','V4R','Walls','STEMI'][i]||'Axis'}`,450).catch(()=>{});await stg(i);await W(2300)}mark('b');break;
case 'ecgslider':await open(p,port,'ecg');await tab('sim');await W(2500);await center('#zPre');await p.evaluate(()=>scrollBy(0,180));await W(4000);mark('a');
  await range(1,-60,2600);await W(600);await range(4,130,2000);await W(500);
  await click('#zPre',500);await p.selectOption('#zPre',{label:'Inferior STEMI'});await W(2500);mark('b');break;
case 'experiment2':await open(p,port,'ecg');await tab('sim');await W(2000);await p.evaluate(()=>{const h=[...document.querySelectorAll('h2,h3,div')].find(e=>/^Experiments$/.test(e.textContent.trim()));h.scrollIntoView({block:'start'});scrollBy(0,-90)});await W(2500);mark('a');
  await clickRe(/left axis deviation ≈/);await W(2600);await p.evaluate(()=>scrollBy(0,0));await clickRe(/aVR ≈ 0/);await W(2600);mark('b');break;
case 'langen':await open(p,port,'gasx');await W(2500);await p.evaluate(()=>scrollTo(0,0));await cur(900,300,10);mark('a');await W(400);await click('#langBtn',900);mark('b');await W(500);break;
case 'langbg':await open(p,port,'gasx');await W(2500);await p.evaluate(()=>scrollTo(0,0));await cur(1243,28,10);mark('a');await W(400);await cur(700,350,1200);await W(1500);mark('b');break;
case 'experiment':await open(p,port,'ecg');await tab('sim');await W(2000);await p.evaluate(()=>{const h=[...document.querySelectorAll('h2,h3,div')].find(e=>/^Experiments$/.test(e.textContent.trim()));h.scrollIntoView({block:'start'});scrollBy(0,-90)});await W(2500);mark('a');
  await click('text=I+, aVF– → left axis deviation',700);await W(2500);await click('text=aVR ≈ 0, ос +120°',700);await W(2200);mark('b');break;
case 'test':await open(p,port,'ecg');await tab('tst');await W(2500);await p.evaluate(()=>scrollTo(0,280));await W(1000);mark('a');
  {const opts=await p.evaluate(()=>[...document.querySelectorAll('button,.opt,[class*=opt]')].filter(e=>e.getBoundingClientRect().top>200&&e.getBoundingClientRect().top<650&&e.innerText.trim().length>3).map(e=>e.innerText.trim().slice(0,30)));console.log(opts);
   if(opts[1])await click(`text=${opts[1]}`,700);await W(2500);await smooth(await p.evaluate(()=>scrollY+250),1500);await W(1500)}mark('b');break;
case 'glossary':await open(p,port,'ecg');await tab('gl');await W(2500);await p.evaluate(()=>scrollTo(0,280));await W(800);mark('a');
  {const inp=await p.evaluate(()=>{const e=[...document.querySelectorAll('input:not([type=range])')].find(e=>e.getBoundingClientRect().top>150&&!['tbq','navq'].includes(e.id));return e?(e.id?'#'+e.id:null):null});console.log('glin',inp);
   if(inp){await click(inp);await p.locator(inp).type('axis',{delay:170});await W(2000)}else{await smooth(await p.evaluate(()=>scrollY+900),4000)}}mark('b');break;
case 'theory':await open(p,port,'gasx');await W(2500);await p.evaluate(()=>scrollTo(0,250));await W(1000);mark('a');await smooth(await p.evaluate(()=>scrollY+1400),6000);mark('b');break;
case 'lang':await open(p,port,'gasx');await W(2500);await p.evaluate(()=>scrollTo(0,0));mark('a');await W(1200);await click('#langBtn',700);await W(3500);await click('#langBtn',600);await W(2500);mark('b');break;
case 'fullscreen':await view3d('gimot',10000);mark('a');await W(1200);await click('.fs-btn',700);await W(4000);await stg(2);await W(2500);mark('b');break;
case 'bp':await view3d('bp',9000);mark('a');await W(1000);await stg(1);await W(2500);await stg(2);await W(2500);mark('b');break;
case 'phone':await view3d('gasx',10000);mark('a');await stg(1);await W(2500);await stg(2);await W(2500);mark('b');break;
default:{const [_,id]=sc.split(':');await view3d(id,11000);mark('a');await W(1500);await stg(1);await W(2800);await stg(2);await W(2800);mark('b')}
}}catch(e){console.log('ERR',e.message.slice(0,200))}
fs.writeFileSync(`${OUT}/${sc.replace(':','_')}.json`,JSON.stringify(marks));console.log(sc,marks);
await ctx.close();const v=fs.readdirSync(OUT+'/raw_'+sc)[0];fs.renameSync(`${OUT}/raw_${sc}/${v}`,`${OUT}/${sc.replace(':','_')}.webm`);await b.close();s.close()})();
