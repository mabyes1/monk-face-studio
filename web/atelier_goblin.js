import * as T from 'three';

// Additive, in the undeformed GNM head coordinates. The editor, portraits and
// compact viewer all keep their own morph weights and original UVs intact.
const {smoothstep:smooth}=T.MathUtils;
const bell=(d,width)=>Math.exp(-((d/width)**2));
export function bindGoblin(g){
 const source=g.attributes.position;
 const delta=new Float32Array(source.count*3);
 for(let i=0;i<source.count;i++){
  const x=source.getX(i)*1000,y=source.getY(i)*1000+291,z=source.getZ(i)*1000+47;
  const side=Math.sign(x),a=Math.abs(x);
  // Pull the upper helix out and up, preserving the lobe and ear canal.
  const outer=smooth(a,72,83)*smooth(y,248,284)*(1-smooth(y,301,310))*
    smooth(z,-8,8)*(1-smooth(z,28,48));
  const tip=outer*Math.exp(.113*(a-88)+.067*(y-298)-.019*(z-18));
  const hook=bell(a,11)*bell(y-265,15)*smooth(z,114,139);
  const bridge=bell(a,9)*bell(y-279,20)*smooth(z,108,129);
  const wings=bell(a-12,8)*bell(y-260,8)*smooth(z,110,123);
  const cheek=bell(a-45,17)*bell(y-277,15)*smooth(z,70,98);
  const chin=bell(a,22)*bell(y-209,17)*smooth(z,75,105);
  delta[3*i]=side*(12*outer+39*tip+2.6*cheek+2.4*wings-.105*a*chin)*.001;
  delta[3*i+1]=(3*outer+25*tip-5.1*hook+1.8*cheek-4.3*chin)*.001;
  delta[3*i+2]=(-7*outer-24*tip+13.8*hook+4.8*bridge+1.9*cheek+4*chin)*.001;
 }
 // Compute a normal delta, keeping the authored normals on unaffected skin.
 const work=new T.BufferGeometry(),v=source.clone();
 work.setIndex(g.index);work.setAttribute('position',v);
 work.computeVertexNormals();
 const normal=work.attributes.normal.array.slice();
 for(let i=0;i<delta.length;i++)v.array[i]+=delta[i];
 work.computeVertexNormals();
 for(let i=0;i<normal.length;i++)normal[i]=work.attributes.normal.array[i]-normal[i];
 g.setAttribute('goblinOffset',new T.BufferAttribute(delta,3));
 g.setAttribute('goblinNormal',new T.BufferAttribute(normal,3));
}

// Bake into the exported copy. Keep native GLB morph targets independent.
export function exportGoblin(doc,mesh,writes){
 const slot=doc.materials.findIndex(m=>m.name==='Skin');
 const primitive=doc.meshes[0].primitives.find(p=>p.material===slot);
 const skin=doc.materials[slot].pbrMetallicRoughness;
 skin.baseColorFactor=[.27,.99,.29,1];
 for(const [kind,delta] of [['POSITION','goblinOffset'],['NORMAL','goblinNormal']]){
  const a=doc.accessors[primitive.attributes[kind]],view=doc.bufferViews[a.bufferView];
  const pos=mesh.geometry.attributes[kind.toLowerCase()].array.slice();
  const offset=mesh.geometry.attributes[delta].array;
  a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<pos.length;i+=3){
   for(let j=i;j<i+3;j++)pos[j]+=offset[j];
   if(kind==='NORMAL'){
    const length=Math.hypot(pos[i],pos[i+1],pos[i+2])||1;
    for(let j=i;j<i+3;j++)pos[j]/=length;
   }
   for(let k=0;k<3;k++){
    a.min[k]=Math.min(a.min[k],pos[i+k]);a.max[k]=Math.max(a.max[k],pos[i+k]);
   }
  }
  writes.push([view.byteOffset+(a.byteOffset||0),new Uint8Array(pos.buffer)]);
 }
}
