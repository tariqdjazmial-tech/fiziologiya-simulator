/* ===== Избор на въведение =====
   При всяко отваряне се избира различно въведение (не се повтаря предишното).
   За проверка: ?intro=heart, ?intro=neuro, ?intro=lung, ?intro=thermal или ?intro=adrenaline в адреса. */
(function(){"use strict";
const scenes={
  thermal:["PhysioNova-Thermal.html","Thermal vision · Thermoregulation"],
  adrenaline:["PhysioNova-Adrenaline.html","Adrenaline rush · Endocrine system"]
};
const ALL=["heart","neuro","lung",...Object.keys(scenes)];
let q=null;try{q=new URLSearchParams(location.search).get("intro")}catch(e){}
let last=null;try{last=localStorage.getItem("pn_intro_last")}catch(e){}
let pick=ALL.includes(q)?q:null;
if(!pick){const opts=ALL.filter(x=>x!==last);pick=opts[Math.floor(Math.random()*opts.length)]||ALL[0]}
try{localStorage.setItem("pn_intro_last",pick)}catch(e){}
window.__introPick=pick;
if(!scenes[pick])return;

// Load the self-contained WebGL scene only when selected.
const overlay=document.getElementById("hxo");
if(!overlay)return;
const frame=document.createElement("iframe");
frame.title=scenes[pick][1];
frame.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden";
const skip=document.createElement("button");
skip.type="button";
skip.textContent="Skip";
skip.style.cssText="position:absolute;top:max(4vh,env(safe-area-inset-top));right:5%;min-height:44px;padding:0 20px;border-radius:30px;background:#fff;color:#1d1d1f";
function finish(){
  clearTimeout(timer);
  window.removeEventListener("message",receive);
  overlay.remove();
  document.documentElement.style.overflow="";
}
function receive(event){
  if(event.source!==frame.contentWindow||event.origin!==location.origin)return;
  if(event.data==="physionova:intro-ready"){
    clearTimeout(timer);
    skip.remove();
    frame.style.visibility="visible";
    frame.focus({preventScroll:true});
  }else if(event.data==="physionova:intro-complete")finish();
}
// A missing file or blocked WebGL must never lock the simulator.
const timer=setTimeout(finish,20000);
skip.onclick=finish;
frame.onerror=finish;
window.addEventListener("message",receive);
frame.src=scenes[pick][0];
overlay.append(frame,skip);
window.__hxo=true;
})();
