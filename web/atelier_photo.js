import * as T from 'three';

// A portrait is an extra GPU morph. All original heads stay available.
export function installPortrait(meshes,slot,payload,decode){
 const changes=[];
 for(const {m,name,isAccessory} of meshes){
  if(isAccessory)continue;
  const g=m.geometry, targets={};
  for(const key of Object.keys(g.morphAttributes)){
   const src=g.attributes[key].array;
   const delta=new Float32Array(decode(payload.attrs[name+'.'+key]).buffer);
   if(delta.length!==src.length)throw Error('臉模與目前版本的網格不同');
   for(let i=0;i<src.length;i++)delta[i]-=src[i];
   targets[key]=new T.BufferAttribute(delta,3);
  }
  changes.push({m,g,targets});
 }
 for(const {g,m,targets} of changes){
  // Three caches the whole morph texture by geometry, including unchanged counts.
  g.dispose();
  for(const [key,attr] of Object.entries(targets))g.morphAttributes[key][slot]=attr;
  m.updateMorphTargets();
 }
}

// Use one existing target in the downloaded copy, never mutate the source GLB.
export function portraitExport(doc,meshes,slot,keys){
 const mesh=doc.meshes[0], target=keys.indexOf('baseYao')+1;
 keys.forEach((k,i)=>{if(k.startsWith('base'))mesh.weights[i+1]=+(i+1===target)});
 mesh.extras.targetNames[target]='Portrait';
 const writes=[];
 for(const p of mesh.primitives){
  const item=meshes.find(x=>x.name===doc.materials[p.material].name);
  if(item.isAccessory)continue;
  for(const [semantic,id] of Object.entries(p.targets[target])){
   const a=doc.accessors[id],view=doc.bufferViews[a.bufferView];
   const values=item.m.geometry.morphAttributes[semantic.toLowerCase()][slot].array;
   if(a.count*3!==values.length||view.byteLength!==values.byteLength)throw Error('網格大小不符');
   a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<values.length;i++){
    const j=i%3;
    a.min[j]=Math.min(a.min[j],values[i]);a.max[j]=Math.max(a.max[j],values[i]);
   }
   writes.push([view.byteOffset,new Uint8Array(values.buffer,values.byteOffset,values.byteLength)]);
  }
 }
 return writes;
}

export async function fitPhoto(body,restore,onEvent){
 const response=await fetch(restore?'/identity':'/fit',{
  method:'POST',headers:{'X-Atelier':'portrait'},body
 });
 if(!response.ok)throw Error(response.status===413?'照片上限為 32 MB':'本機建模服務未連線');
 const stream=response.body.pipeThrough(new TextDecoderStream()).getReader();
 let buf='',done=false;
 while(true){
  const chunk=await stream.read();
  if(chunk.done)break;
  buf+=chunk.value;
  let end;
  while((end=buf.indexOf('\n'))>=0){
   const payload=JSON.parse(buf.slice(0,end));buf=buf.slice(end+1);
   if(payload.error)throw Error(payload.error);
   onEvent(payload);
   if(payload.stage==='final')done=true;
  }
 }
 if(!done)throw Error('本機建模中斷，請重新選擇照片。');
}
