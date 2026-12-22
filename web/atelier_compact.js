import * as T from 'three';

export function bindCompact(m,name,data){
 const g=m.geometry;
 const targets=data.shapes[name]||[];
 const base={};
 for(const k of ['position','normal'])base[k]=g.attributes[k].array.slice();
 if(name==='Skin')g.setAttribute('restPosition',new T.BufferAttribute(base.position,3));
 m.morphTargetInfluences=new Array(data.targets.length+1).fill(0);
 const prev=new Float32Array(m.morphTargetInfluences.length).fill(NaN);
 const active=targets.map(x=>x[0]);
 m.frustumCulled=false;
 let changes=0;
 return ()=>{
  const w=m.morphTargetInfluences;
  if(!active.some(i=>prev[i]!==Math.fround(w[i])))return;
  const reset=changes++%60===0;
  for(const k in base){
   const attr=g.attributes[k],dest=attr.array;
   if(reset)dest.set(base[k]);
   for(const [i,key,scale,values] of targets){
    if(key!==k)continue;
    const amount=(Math.fround(w[i])-(reset?0:prev[i]))*scale;
    if(!amount)continue;
    for(let j=0;j<dest.length;j++)dest[j]+=amount*values[j];
   }
   attr.needsUpdate=true;
  }
  prev.set(w);
 };
}

export function exportCompact(doc,meshes){
 const writes=[];
 for(const p of doc.meshes[0].primitives){
  const {m}=meshes.find(x=>x.name===doc.materials[p.material].name);
  for(const key of ['POSITION','NORMAL']){
   const a=doc.accessors[p.attributes[key]],view=doc.bufferViews[a.bufferView];
   const v=m.geometry.attributes[key.toLowerCase()].array;
   a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<v.length;i++){
    const n=i%3;
    a.min[n]=Math.min(a.min[n],v[i]);a.max[n]=Math.max(a.max[n],v[i]);
   }
   writes.push([view.byteOffset,new Uint8Array(v.buffer,v.byteOffset,v.byteLength)]);
  }
 }
 return writes;
}
