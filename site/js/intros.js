/* ===== Избор на въведение =====
   При всяко отваряне се избира различно въведение (не се повтаря предишното).
   За проверка: ?intro=heart, ?intro=neuro или ?intro=lung в адреса. */
(function(){"use strict";
const ALL=["heart","neuro","lung"];
let q=null;try{q=new URLSearchParams(location.search).get("intro")}catch(e){}
// Preview only. Do not change the default rotation or its last-played entry.
if(q==="digestion" && document.getElementById("hxo")){
  window.__introPick=q;
  window.__hxo=true;
  const host=document.getElementById("hxo");
  const frame=document.createElement("iframe");
  const html=document.documentElement, overflow=html.style.overflow;
  html.style.overflow="hidden";
  frame.title="Inside digestion · PhysioNova";
  frame.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0";
  frame.src=new URL("../PhysioNova-Digestion.html",document.currentScript.src).href;
  const timeout=setTimeout(close,20000);
  let closed=false;
  function close(){
    if(closed)return;
    closed=true;
    clearTimeout(timeout);
    window.removeEventListener("message",receive);
    html.style.overflow=overflow;
    host.style.transition="opacity .65s ease";
    host.style.opacity="0";
    host.style.pointerEvents="none";
    setTimeout(()=>{
      host.remove();
      window.dispatchEvent(new CustomEvent("physionova:intro-complete"));
    },680);
  }
  function receive(e){
    if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
    if(e.data==="physionova:intro-ready"){clearTimeout(timeout);frame.focus()}
    if(e.data==="physionova:intro-complete")close();
  }
  window.addEventListener("message",receive);
  frame.onerror=close;
  host.replaceChildren(frame);
  return;
}
let last=null;try{last=localStorage.getItem("pn_intro_last")}catch(e){}
let pick=ALL.includes(q)?q:null;
if(!pick){const opts=ALL.filter(x=>x!==last);pick=opts[Math.floor(Math.random()*opts.length)]||ALL[0]}
try{localStorage.setItem("pn_intro_last",pick)}catch(e){}
window.__introPick=pick;
})();
