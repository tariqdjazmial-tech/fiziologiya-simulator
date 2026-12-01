import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,prune,dedup} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const [,,inp,out,ratio,maxTex]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(inp);
for(const e of d.getRoot().listExtensionsUsed())if(e.extensionName==='KHR_materials_specular')e.dispose();
await MeshoptSimplifier.ready;await d.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:+ratio,error:0.0008}),prune());
const M=+(maxTex||1024);
for(const t of d.getRoot().listTextures()){const img=t.getImage();const isN=d.getRoot().listMaterials().some(m=>m.getNormalTexture()===t);
 const buf=await sharp(Buffer.from(img)).resize(M,M,{fit:'inside',withoutEnlargement:true}).jpeg({quality:isN?90:82,mozjpeg:true}).toBuffer();
 t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg').setURI('')}
await io.write(out,d);
