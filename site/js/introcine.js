/* ===== Кино вид за въведенията (правилата от .claude/skills/cinema-skill) =====
   Осветен фон вместо черно, видими конуси светлина в лека мъгла, прах във въздуха,
   много слабо зърно, мека винетка, надписи с тънки бели линии към обекта,
   заглавие с тънък сериф (Piazzolla) над безсерифен текст (Commissioner).
   Ползва се от heartintro.js и neurointro.js: window.HXC. */
(function(){"use strict";
const HXC=window.HXC={};
const MOBILE=matchMedia("(max-width: 700px)").matches;

/* шрифт за заглавията (тънък сериф) */
{const l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Piazzolla:opsz,wght@8..30,300;8..30,400&family=Commissioner:wght@400;600;700&display=swap";document.head.appendChild(l)}

/* зърно: малка текстура шум, която се мести на стъпки; винетката е по-мека */
HXC.overlay=function(ov){
  const c=document.createElement("canvas");c.width=c.height=128;const g=c.getContext("2d"),id=g.createImageData(128,128);
  for(let i=0;i<id.data.length;i+=4){const v=Math.random()*255|0;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255}g.putImageData(id,0,0);
  const st=document.createElement("style");st.textContent=`
#hxo .grain{position:absolute;inset:-64px;pointer-events:none;background:url(${c.toDataURL()}) repeat;opacity:.045;mix-blend-mode:overlay;animation:hxg .5s steps(4) infinite}
@keyframes hxg{0%{transform:translate(0,0)}25%{transform:translate(-31px,17px)}50%{transform:translate(23px,-41px)}75%{transform:translate(-13px,-9px)}}
#hxo.zoom .grain{opacity:0}
#hxo .vig{background:radial-gradient(ellipse 78% 70% at 50% 48%,transparent 48%,rgba(3,4,5,.32) 76%,rgba(3,4,5,.62) 100%)!important}
#hxo .side b{font-family:"Piazzolla",Georgia,serif!important;font-weight:300!important;letter-spacing:-.01em!important;text-transform:none!important;font-size:clamp(28px,3.4vw,46px)!important;line-height:1.04!important}
#hxo .side span{font-family:"Commissioner",system-ui,sans-serif!important;font-weight:600!important;text-transform:none!important;letter-spacing:0!important;color:#d5d8dc!important}
#hxo .side small{font-family:"Commissioner",system-ui,sans-serif!important}
#hxo .cos{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#hxo .cos svg{position:absolute;inset:0;width:100%;height:100%}
#hxo .cos .cl{position:absolute;left:0;top:0;opacity:0;transition:opacity .7s ease;white-space:nowrap;text-shadow:0 1px 10px rgba(0,0,0,.8)}
#hxo .cos .cl.on{opacity:1}
#hxo .cos .cl b,#hxo .cos .cl span{text-transform:none!important}
#hxo .side::before{content:"";position:absolute;inset:-50px -70px;z-index:-1;background:radial-gradient(closest-side,rgba(8,9,11,.5),rgba(8,9,11,0))}
#hxo .cos .cl b{display:block;font:700 13.5px/1.15 "Commissioner",system-ui,sans-serif;color:#fff;letter-spacing:.01em}
#hxo .cos .cl span{display:block;margin-top:3px;font:400 12px/1.2 "Commissioner",system-ui,sans-serif;color:#c9cdd2}
#hxo.zoom .cos{opacity:0;transition:opacity .4s}
@media (prefers-reduced-motion:reduce){#hxo .grain{animation:none}}`;
  document.head.appendChild(st);
  const gr=document.createElement("div");gr.className="grain";const vig=ov.querySelector(".vig");vig?vig.after(gr):ov.prepend(gr);
  return st};

/* осветен фон: тъмен графит, по-светло петно зад обекта (като осветена стена), без зелено/жълто */
HXC.backdrop=function(T,o={}){const c=document.createElement("canvas");c.width=512;c.height=512;const g=c.getContext("2d");
  const lin=g.createLinearGradient(0,0,0,512);lin.addColorStop(0,o.top||"#1b1d22");lin.addColorStop(1,o.bot||"#08090b");g.fillStyle=lin;g.fillRect(0,0,512,512);
  const x=(o.x??.5)*512,y=(o.y??.42)*512,r=g.createRadialGradient(x,y,0,x,y,(o.r??.55)*512);r.addColorStop(0,o.glow||"rgba(120,128,140,.34)");r.addColorStop(.5,o.glow2||"rgba(70,76,86,.14)");r.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=r;g.fillRect(0,0,512,512);
  if(o.warm){const w=g.createRadialGradient(o.warm[0]*512,o.warm[1]*512,0,o.warm[0]*512,o.warm[1]*512,o.warm[2]*512);w.addColorStop(0,o.warm[3]);w.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=w;g.fillRect(0,0,512,512)}
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t};

/* конус светлина в мъглата: тънък в лампата, широк и угасващ към масата, меки краища */
HXC.beam=function(T,from,to,r0,r1,color,op){const L=from.distanceTo(to);
  const g=new T.CylinderGeometry(r0,r1,L,48,24,true);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{uC:{value:new T.Color(color)},uO:{value:op}},
    vertexShader:"varying vec3 vN;varying vec3 vV;varying vec2 vU;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform vec3 uC;uniform float uO;varying vec3 vN;varying vec3 vV;varying vec2 vU;void main(){float e=abs(dot(normalize(vN),normalize(vV)));e=pow(e,2.2);float a=smoothstep(0.0,0.12,vU.y)*smoothstep(1.0,0.82,vU.y)*mix(0.25,1.0,vU.y);gl_FragColor=vec4(uC*e*a*uO,1.0);}"});
  const me=new T.Mesh(g,m);me.position.copy(from).add(to).multiplyScalar(.5);
  me.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),from.clone().sub(to).normalize());me.renderOrder=8;me.frustumCulled=false;return me};

/* прах във въздуха: бавно плуващи точки, видими само в светлината */
let DOT=null;
function dotTex(T){if(DOT)return DOT;const c=document.createElement("canvas");c.width=c.height=32;const g=c.getContext("2d"),r=g.createRadialGradient(16,16,0,16,16,16);
  r.addColorStop(0,"rgba(255,255,255,1)");r.addColorStop(.35,"rgba(255,255,255,.45)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,32,32);return DOT=new T.CanvasTexture(c)}
HXC.dust=function(T,center,size,n,color,ps,op){n=MOBILE?Math.round(n*.6):n;const P=new Float32Array(n*3),seed=[];
  for(let i=0;i<n;i++){const v=[(Math.random()-.5)*size.x,(Math.random()-.5)*size.y,(Math.random()-.5)*size.z];seed.push([v[0],v[1],v[2],Math.random()*6.28,.3+Math.random()*.7]);P.set([center.x+v[0],center.y+v[1],center.z+v[2]],i*3)}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(P,3));
  const pts=new T.Points(g,new T.PointsMaterial({size:ps,map:dotTex(T),color,transparent:true,opacity:op,depthWrite:false,blending:T.AdditiveBlending}));pts.frustumCulled=false;pts.renderOrder=9;
  let t=0;pts.userData.tick=dt=>{t+=dt;for(let i=0;i<n;i++){const s=seed[i];let y=s[1]+t*.02*s[4]*size.y;y=((y+size.y/2)%size.y+size.y)%size.y-size.y/2;
      P[i*3]=center.x+s[0]+Math.sin(t*.23*s[4]+s[3])*size.x*.03;P[i*3+1]=center.y+y;P[i*3+2]=center.z+s[2]+Math.cos(t*.19*s[4]+s[3])*size.z*.03}
    g.attributes.position.needsUpdate=true};
  return pts};

/* надписи: тънка бяла линия от точка на обекта до кратък етикет (удебелен ред + тънък ред под него) */
HXC.callouts=function(ov,T,items){const box=document.createElement("div");box.className="cos";const NS="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(NS,"svg");box.appendChild(svg);ov.querySelector(".vig")?.after(box);
  const it=items.map(o=>{const pl=document.createElementNS(NS,"polyline");pl.setAttribute("fill","none");pl.setAttribute("stroke","rgba(255,255,255,.85)");pl.setAttribute("stroke-width","1");
    const dot=document.createElementNS(NS,"circle");dot.setAttribute("r","2.6");dot.setAttribute("fill","#fff");svg.append(pl,dot);
    const el=document.createElement("div");el.className="cl";el.innerHTML=`<b>${o.t}</b><span>${o.s}</span>`;box.appendChild(el);
    return Object.assign({pl,dot,el,a:0,w:0,h:0},o)});
  const v=new T.Vector3();
  return {show(i,on=true){const o=it[i];if(o){o.on=on;o.el.classList.toggle("on",on)}},
    hideAll(){it.forEach((o,i)=>this.show(i,false))},
    update(cam,dt){const W=innerWidth,H=innerHeight,mob=W<=700;
      it.forEach(o=>{o.a+=((o.on?1:0)-o.a)*Math.min(1,dt*3);const vis=o.a>.01&&!(mob&&o.noMob);
        if(!vis){o.pl.style.opacity=o.dot.style.opacity=0;o.el.style.visibility="hidden";return}o.el.style.visibility="";
        o.get(v);v.project(cam);if(v.z>1||v.z<-1){o.pl.style.opacity=o.dot.style.opacity=0;o.el.style.opacity=0;return}o.el.style.opacity="";
        const x=(v.x*.5+.5)*W,y=(-v.y*.5+.5)*H;if(!o.w){o.w=o.el.offsetWidth;o.h=o.el.offsetHeight}
        const dx=o.dx*(mob?.6:1),dy=o.dy*(mob?.6:1),left=dx<0;
        const lx=Math.max(14+(left?o.w+8:0),Math.min(W-14-(left?0:o.w+8),x+dx)),ly=Math.max(mob?H*.3:64,Math.min(mob?H-150:H*.36,y+dy)),ex=x+(lx-x)*.4;
        const k1=Math.min(1,o.a*2),k2=Math.max(0,o.a*2-1),p1x=x+(ex-x)*k1,p1y=y+(ly-y)*k1;
        o.pl.setAttribute("points",`${x},${y} ${p1x},${p1y}`+(k2>0?` ${ex+(lx-ex)*k2},${ly}`:""));o.pl.style.opacity=o.a;o.dot.setAttribute("cx",x);o.dot.setAttribute("cy",y);o.dot.style.opacity=o.a;
        o.el.style.transform=`translate(${left?lx-o.w-8:lx+8}px,${ly-o.h/2}px)`})}}};
})();
