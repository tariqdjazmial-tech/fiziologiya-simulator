// Махане на зелено/жълто (правило на потребителя): hue 38–175° → винено/розово, по текстури и baseColorFactor.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import sharp from 'sharp';
const [,,inp,out]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);
function fix(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,c=mx-mn;if(c<0.06)return null;let h;if(mx===r)h=((g-b)/c)%6;else if(mx===g)h=(b-r)/c+2;else h=(r-g)/c+4;h*=60;if(h<0)h+=360;
  if(h<(+process.env.HMIN||30)||h>175)return null;const s=c/(1-Math.abs(2*l-1)||1);if(s<(+process.env.SMIN||0.18))return null;
  // към винено-розово (hue 352°), по-ниска наситеност, малко по-тъмно
  const H=352/60,S=Math.min(0.55,s*0.8),L=l*0.82,C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs(H%2-1)),m=L-C/2;let R=C,G=0,B=X;return [R+m,G+m,B+m]}
let nt=0,nm=0;
for(const mat of d.getRoot().listMaterials()){const f=mat.getBaseColorFactor();const x=fix(f[0],f[1],f[2]);if(x){mat.setBaseColorFactor([...x,f[3]]);nm++}
  const t=mat.getBaseColorTexture();if(!t||t.__done)continue;t.__done=1;
  const {data,info}=await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({resolveWithObject:true});let ch=0;
  for(let i=0;i<data.length;i+=3){const y=fix(data[i]/255,data[i+1]/255,data[i+2]/255);if(y){data[i]=y[0]*255;data[i+1]=y[1]*255;data[i+2]=y[2]*255;ch++}}
  const buf=await sharp(data,{raw:{width:info.width,height:info.height,channels:3}}).jpeg({quality:84,mozjpeg:true}).toBuffer();t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg');nt++;console.log(' tex',t.getName()||'',(100*ch/(data.length/3)).toFixed(1)+'% px')}
await io.write(out,d);console.log(inp.split('/').pop(),'textures',nt,'factors',nm);
