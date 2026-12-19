const {chromium}=require('playwright');
const views=(process.env.VIEWS||'home').split(',');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader']});
for(const scheme of ['light','dark']){const c=await b.newContext({viewport:{width:820,height:1180},colorScheme:scheme});const p=await c.newPage();
await p.addInitScript(()=>{window.__introPick='none';localStorage.setItem('fizsim_lang','"bg"');window.PHYS_CFG=Object.assign(window.PHYS_CFG||{},{testOpen:true})});
await p.goto('http://localhost:8765/index.html#home',{timeout:90000});await p.evaluate(()=>window.__sectionsReady);await p.waitForTimeout(1500);
for(const v of views){await p.evaluate(v=>{location.hash='#'+v;document.getElementById('hxo')?.remove()},v);await p.waitForTimeout(1200);
for(const tab of ['theory','sim','test']){await p.evaluate(t=>document.querySelector(`[data-tab=${t}]`)?.click(),tab);await p.waitForTimeout(500);
const r=await p.evaluate(()=>{const bad={};const isBad=s=>{const m=s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/g);if(!m)return null;for(const x of m){const [r,g,b,a]=x.match(/[\d.]+/g).map(Number);if(a!==undefined&&a<0.06)continue;const green=g>r+25&&g>b+15;const yel=r>150&&g>120&&b<0.6*g&&Math.abs(r-g)<70&&r+g>300;if(green||yel)return x}return null};
const vars=getComputedStyle(document.documentElement);['--pri','--ok','--err','--accent','--accent2','--accent3','--shade3','--shade4','--warn'].forEach(k=>{const v=vars.getPropertyValue(k).trim();const t=document.createElement('i');t.style.color=v;document.body.appendChild(t);const cc=getComputedStyle(t).color;t.remove();if(isBad(cc))bad['var'+k]=v});
for(const el of document.querySelectorAll('body *')){const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.opacity==='0')continue;for(const pr of ['color','backgroundColor','borderTopColor','backgroundImage','fill','stroke']){if(pr==='borderTopColor'&&cs.borderTopWidth==='0px')continue;if(pr==='color'&&!(el.childNodes[0]&&el.childNodes[0].nodeType===3&&el.textContent.trim()))continue;const x=isBad(cs[pr]);if(x){const k=(el.id?'#'+el.id:el.tagName.toLowerCase()+'.'+[...el.classList].join('.'))+' '+pr+' '+x;bad[k]=(el.textContent||'').trim().slice(0,30)}}}
return bad});
const ks=Object.keys(r);if(ks.length)console.log(scheme,v,tab,JSON.stringify(r).slice(0,1500))}}
await c.close()}
console.log("DONE",views.length);await b.close()})();
