/* ===== Избор на въведение =====
   При всяко отваряне се избира различно въведение (не се повтаря предишното).
   За проверка: ?intro=heart, ?intro=neuro, ?intro=lung или ?intro=eye в адреса. */
(function(){"use strict";
const ALL=["heart","neuro","lung","eye"];
let q=null;try{q=new URLSearchParams(location.search).get("intro")}catch(e){}
let last=null;try{last=localStorage.getItem("pn_intro_last")}catch(e){}
let pick=ALL.includes(q)?q:null;
// Тест: окото се показва първо веднъж (до първото отваряне), после обичайната смяна.
if(!pick){let seen=null;try{seen=localStorage.getItem("pn_intro_eye_test")}catch(e){}if(!seen){pick="eye";try{localStorage.setItem("pn_intro_eye_test","1")}catch(e){}}}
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
})();
