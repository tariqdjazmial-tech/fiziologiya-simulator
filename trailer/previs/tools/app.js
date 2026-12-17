// Shared: static server over pn-new/site + page setup (test mode open, no intro, chosen language, local three.js)
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT='/home/user/pn-new/site',TH='/tmp/claude-0/s/668343429691/scratchpad/three/package';
const MIME={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.txt':'text/plain'};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));
 if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)});s.listen(0,()=>res(s))})}
async function setup(p,lang){
 await p.route(/three(\.min)?\.js$|three@0\.128\.0\/examples/,r=>{const u=r.request().url();const f=u.includes('examples')?TH+'/examples'+u.split('/examples')[1]:TH+'/build/three.min.js';
   fs.existsSync(f)?r.fulfill({path:f,contentType:'text/javascript'}):r.continue()});
 await p.addInitScript(l=>{localStorage.setItem('fizsim_lang',JSON.stringify(l));localStorage.setItem('fizsim_auth_seen','1');
   try{Object.defineProperty(window,'__introPick',{get:()=>'none',set:()=>{}})}catch(e){}
   let c;Object.defineProperty(window,'PHYS_CFG',{configurable:true,get:()=>c,set:v=>{c=Object.assign({},v,{testOpen:true})}});window.PHYS_CFG=window.PHYS_CFG||{};},lang);
}
async function open(p,port,hash){await p.goto(`http://localhost:${port}/index.html${hash?'#'+hash:''}`,{waitUntil:'load',timeout:120000});
 await p.evaluate(()=>window.__sectionsReady).catch(()=>{});await p.waitForTimeout(2000);
 await p.evaluate(()=>{const o=document.getElementById('hxo');if(o)o.remove()});}
module.exports={serve,setup,open};
