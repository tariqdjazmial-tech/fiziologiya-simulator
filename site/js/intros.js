/* ===== Избор на въведение =====
   При всяко отваряне се избира различно въведение (не се повтаря предишното).
   За проверка: ?intro=heart, ?intro=neuro, ?intro=lung, ?intro=eye, ?intro=digestion, ?intro=fertilization, ?intro=urine, ?intro=hemostasis, ?intro=marathon, ?intro=thermal или ?intro=adrenaline в адреса. */
(function(){"use strict";
const ALL=["heart","neuro","lung","eye","digestion","fertilization","urine","hemostasis","marathon","thermal","adrenaline"];
// Въведения като самостоятелни страници в iframe (общ протокол: postMessage physionova:intro-ready / intro-complete)
const FR={digestion:["PhysioNova-Digestion.html","Inside digestion · PhysioNova"],fertilization:["PhysioNova-Fertilization.html","Fertilization · PhysioNova"],urine:["PhysioNova-Urine.html","Urine flow · PhysioNova"],hemostasis:["PhysioNova-Hemostasis.html","Stopping the bleed · PhysioNova"],marathon:["PhysioNova-Marathon.html","The final stride · PhysioNova"],thermal:["PhysioNova-Thermal.html","Thermal vision · PhysioNova"],adrenaline:["PhysioNova-Adrenaline.html","Adrenaline rush · PhysioNova"]};
let q=null;try{q=new URLSearchParams(location.search).get("intro")}catch(e){}
let last=null;try{last=localStorage.getItem("pn_intro_last")}catch(e){}
let pick=ALL.includes(q)?q:null;
// Тест: новото интро (храносмилане) се показва първо веднъж, после обичайната смяна.
if(!pick){let seen=null;try{seen=localStorage.getItem("pn_intro_dig_test")}catch(e){}if(!seen){pick="digestion";try{localStorage.setItem("pn_intro_dig_test","1")}catch(e){}}}
// Тест: новите въведения (оплождане, урина, хемостаза, маратон, термовизия, адреналин) се показват по веднъж първи, после обичайната смяна.
if(!pick){for(const n of ["fertilization","urine","hemostasis","marathon","thermal","adrenaline"]){let sn=null;try{sn=localStorage.getItem("pn_intro_seen_"+n)}catch(e){}if(!sn){pick=n;try{localStorage.setItem("pn_intro_seen_"+n,"1")}catch(e){}break}}}
if(!pick){const opts=ALL.filter(x=>x!==last);pick=opts[Math.floor(Math.random()*opts.length)]||ALL[0]}
try{localStorage.setItem("pn_intro_last",pick)}catch(e){}
window.__introPick=pick;
// Load the bundled scene only when selected, including in Claude Artifacts.
if(pick==="eye"){
  const script=document.createElement("script");
  script.src="js/eyeintro.js";
  script.onerror=()=>{document.getElementById("hxo")?.remove();document.documentElement.style.overflow=""};
  document.head.appendChild(script);
}
if(FR[window.__introPick] && document.getElementById("hxo")){
  window.__hxo=true;
  const host=document.getElementById("hxo");
  const frame=document.createElement("iframe");
  const html=document.documentElement, overflow=html.style.overflow;
  html.style.overflow="hidden";
  frame.title=FR[pick][1];
  frame.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0";
  frame.src=new URL("../"+FR[pick][0],document.currentScript.src).href;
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
}
})();
