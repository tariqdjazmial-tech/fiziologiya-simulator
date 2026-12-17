// Records a previs page to JPEG frames: node record.js <html> <outdir> [fps]
// The page exposes async renderAt(t) and TOTAL (seconds).
const {chromium}=require('playwright');
(async()=>{const [,,file,out,fps='24']=process.argv;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('E',e.message));
await p.goto('file://'+file+'?rec=1');await p.waitForFunction('window.__ready',{timeout:30000});
const total=await p.evaluate(()=>window.TOTAL||30),N=Math.round(total*+fps);
for(let i=0;i<N;i++){await p.evaluate(t=>renderAt(t),i/+fps);
 await p.screenshot({path:`${out}/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}
await b.close();console.log('frames',N,'total',total)})();
