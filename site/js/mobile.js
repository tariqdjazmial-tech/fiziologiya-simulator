/* ===== Телефон: по-чист изглед =====
   - фонът, заглавието в горната лента и бутонът за шрифтове остават както са договорени;
   - значката „Тестов режим“ е вдясно и не се застъпва с бутона за шрифтове;
   - по-плътни отстъпи, по-четим текст и по-удобни бутони. */
(function(){"use strict";
const st=document.createElement("style");st.id="mobileCss";st.textContent=`
@media (max-width:700px){
  html body #testbadge{left:auto!important;right:10px!important;transform:none!important;bottom:calc(74px + env(safe-area-inset-bottom,0px))!important;font-size:10px!important;padding:5px 9px!important;opacity:.82;box-shadow:0 2px 8px #0003!important}
  html body #main{padding:12px 12px 32px!important}
  html body #main .card{padding:14px!important;border-radius:16px!important}
  html body #main .card .card{padding:12px!important}
  html body #main p,html body #main li{line-height:1.6}
  html body #main h2{font-size:26px!important;line-height:1.15!important}
  html body #main:has(>.booktabs>button.on[data-tab=sim])>h2{font-size:19px!important;line-height:1.2!important}
  html body #main h3{font-size:19px!important;line-height:1.25!important}
  html body #main .btns{gap:6px!important}
  html body #main .btns .b{padding:9px 13px!important;font-size:13.5px!important}
  html body #main .legend{font-size:12px!important;gap:4px 10px!important}
  html body #main .stats{gap:8px!important}
  html body #main canvas.plot{max-width:100%}
  html body #hxo .side.l{background:linear-gradient(180deg,rgba(8,9,12,.66) 0%,rgba(8,9,12,.42) 72%,rgba(8,9,12,0) 100%);top:0!important;left:0!important;right:0!important;margin:0!important;padding:max(64px,calc(env(safe-area-inset-top,0px) + 52px)) 20px 36px!important;border-radius:0}
  /* производителност: замъгляването (backdrop-filter) на големите карти е най-скъпото нещо на телефона —
     картите са плътни, а стъклото остава на бутоните и лентите, с по-малък радиус */
  html body #main .card,html body #main section.card{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background-color:color-mix(in srgb,var(--panel,#fff) 95%,transparent)!important}
  html body #main .b,html body .fs-tab,html body .fs-btn,html body #testbadge,html body .ft-fab,html body #langBtn{-webkit-backdrop-filter:blur(8px) saturate(1.4)!important;backdrop-filter:blur(8px) saturate(1.4)!important}
  html body #tabbar,html body #nav,html body .subnav{-webkit-backdrop-filter:blur(12px) saturate(1.5)!important;backdrop-filter:blur(12px) saturate(1.5)!important}
  /* надписът с източника на 3D модела закриваше бутоните за изглед долу (Мозъчен ствол, Бъбреци, Хипофиза) — на телефон е горе вдясно, под бутона за цял екран, и не хваща докосвания извън линковете */
  html body .credit3d{top:46px!important;bottom:auto!important;right:6px!important;left:auto!important;max-width:58%;font-size:9.5px!important;line-height:1.3;pointer-events:none;opacity:.85}
  html body .credit3d a{pointer-events:auto}
  html body .mdl-sw.out{position:static!important;margin:8px 0 0 auto;width:max-content;box-shadow:none;background:#fff}
}
/* таблет с докосване (iPad) и телефон (12.2026): замъгляването под големите карти се смяташе наново на всеки кадър
   от скрола и правеше появата на картите бавна и накъсана. Картите са плътни (95 % бяло), за да не прозират дъгите
   на фона без замъгляване. Селекторът е по-специфичен от стъкления фон в chrome.js (html:root body:not(#nb) #main .card),
   иначе фонът оставаше 70 %. Лентите и бутоните остават стъклени. При мишка или тракпад (hover) нищо не се променя. */
@media (hover:none) and (pointer:coarse){
  html:root body:not(#nb) #main .card,html:root body:not(#nb) #main section.card{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background-color:color-mix(in srgb,var(--panel,#fff) 95%,transparent)!important}
  /* лентата Теория / Симулация / Тест / Речник: при 84 % през нея прозираше текстът отдолу. Остава матирана, но 96 % плътна.
     Един клас повече от правилото в glass.js (html:root body:not(#nb) .booktabs), което се зарежда по-късно.
     Цветът е --chip: --bg в стъклената тема е transparent (за да се вижда фонът), т.е. смес с него дава прозрачна лента. */
  html:root body:not(#nb) nav.subnav.booktabs{background:color-mix(in srgb,var(--chip,#F1F2F4) 96%,transparent)!important}
}`;
document.head.appendChild(st);
/* 2D платната на телефон: най-много 2× (при 3× пикселите са 2,25 пъти повече, а разлика не се вижда) */
try{const ph=matchMedia("(max-width:700px)").matches||/iPhone|Android.+Mobile/i.test(navigator.userAgent),r=window.devicePixelRatio;if(ph&&r>2)Object.defineProperty(window,"devicePixelRatio",{get:()=>2,configurable:true})}catch(e){}
})();
