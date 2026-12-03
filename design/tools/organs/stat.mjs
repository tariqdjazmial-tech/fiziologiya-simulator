import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const f of process.argv.slice(2)){const d=await io.read(f);let v=0,t=0,m=0;for(const me of d.getRoot().listMeshes())for(const p of me.listPrimitives()){m++;v+=p.getAttribute('POSITION').getCount();const i=p.getIndices();t+=(i?i.getCount():p.getAttribute('POSITION').getCount())/3}
let tb=0;for(const x of d.getRoot().listTextures())tb+=x.getImage().byteLength;console.log(f.split('/').pop(),'prims',m,'verts',v,'tris',Math.round(t),'texKB',tb>>10,'mats',d.getRoot().listMaterials().length)}
