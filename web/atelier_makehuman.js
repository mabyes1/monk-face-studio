import * as T from 'three';
import bodies from './atelier_mh_data.js';

const unpack=(type,str)=>new type(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer);
const vec=(...args)=>new T.Vector3(...args);
const {smoothstep}=T.MathUtils;

const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));

import {dermis,underwear} from './atelier_tailoring.js';

export function makeHumanBody(base,upper,neck,male,M) {
 const bind=bodies[+male];
 const geo=new T.BufferGeometry();
 const pos=Float32Array.from(unpack(Int16Array,bind.position),v=>v*.0001);
 const ids=unpack(Uint8Array,bind.joints), wt=unpack(Uint8Array,bind.weight);
 const rest=new Float32Array(ids.length);
 for(let i=0,j=0;i<pos.length;i+=3,j+=4){
  rest[j]=pos[i];rest[j+1]=pos[i+1];rest[j+2]=pos[i+2];
  for(let k=j;k<j+4;k++)if([5,6,10,11].includes(ids[k]))rest[j+3]+=wt[k]/255;
 }
 const anchors=bind.anchors.map(row=>row.map(q=>vec(...q)));
 const bones=Array.from({length:14},()=>{const b=new T.Bone(); b.matrixAutoUpdate=false;return b});
 // The terminal rings tuck into the interpolated wrist, without moving finger contact.
 for(const [,elbow,wrist] of anchors){
  const axis=vec().subVectors(wrist,elbow).normalize(),q=vec();
  for(let i=0;i<pos.length;i+=3){
   q.fromArray(pos,i).sub(wrist);
   const d=q.dot(axis);
   if(d<-.032 || q.lengthSq()>.0045)continue;
   q.addScaledVector(axis,-d).multiplyScalar(1-.42*smoothstep(d,-.025,.002));
   q.addScaledVector(axis,d).add(wrist).toArray(pos,i);
  }
 }
 const triangles=unpack(Uint16Array,bind.tri);

 geo.setIndex(new T.BufferAttribute(triangles,1));
 geo.setAttribute('position',new T.BufferAttribute(pos,3));
 geo.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
 geo.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from(wt,v=>v/255),4));
 geo.setAttribute('bindPoint',new T.Float32BufferAttribute(rest,4));
 geo.setAttribute('normal',new T.BufferAttribute(unpack(Int16Array,bind.normal),3,true));
 geo.setAttribute('uv',new T.BufferAttribute(unpack(Uint16Array,bind.uv),2,true));
 geo.setAttribute('baked',new T.BufferAttribute(unpack(Uint8Array,bind.ao),1,true));
 // Ease the fitted silhouette under the sash, sleeve crown and lower robe.
 const tailored=pos.slice();
 for(let i=0;i<pos.length;i+=3){
  const x=pos[i],y=pos[i+1];
  const s=smoothstep(y,1.216,1.34)*smoothstep(Math.abs(x),.048,.128)*(1-smoothstep(y,1.335,1.379));
  tailored[i]*=1-.078*s;
  tailored[i+1]-=.053*s;
  const underBelt=smoothstep(y,.669,.825)*(1-smoothstep(y,.885,.957));
  tailored[i]*=1-.112*underBelt;
  tailored[i+2]*=1-.095*underBelt;
  tailored[i+2]*=1-.14*s;
  const inSleeve=rest[i/3*4+3];
  if(inSleeve>.6)tailored[i+2]*=.965;
  const chest=bell(y,1.204,.075)*(1-inSleeve);
  tailored[i+2]*=1-(male?.10:.14)*chest;
  tailored[i]*=1-.05*chest;
  const legs=smoothstep(y,.31,.63)*(1-smoothstep(y,.78,.9));
  tailored[i]*=1-.095*legs;
  tailored[i+2]*=1-.09*legs;
 }
 geo.morphAttributes.position=[new T.BufferAttribute(tailored,3)];
 const mat=dermis(male,M.skin,bind);
 const mesh=new T.SkinnedMesh(geo,mat);
 mesh.name=male?'MakeHuman · boxer briefs':'MakeHuman · bra & briefs';
 mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=true;
 mesh.normalizeSkinWeights();
 mesh.bindMode=T.DetachedBindMode;
 mesh.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4());
 base.add(mesh);
 const clothes=underwear(base,mesh,bind,male,unpack);
 const inverseBasis=new T.Matrix4(),translation=new T.Matrix4(),vertical=vec(0,1,0);
 const origin=vec(0,.934,0),one=vec(1,1,1),rot=new T.Quaternion();
 const q=new T.Quaternion(),axis=vec(),dir=vec(),to=vec(),tmp=vec(),scale=vec();
 function place(id,start,end,a,b,radial){
  axis.subVectors(end,start);dir.subVectors(b,a);
  // Scale along the segment, retaining its cross-section at a bent joint.
  const stretch=dir.length()/axis.length();
  q.setFromUnitVectors(vertical,axis.normalize());
  rot.setFromUnitVectors(axis,dir.normalize()).multiply(q);
  const m=bones[id].matrixWorld;
  m.compose(a,rot,scale.set(radial,stretch,radial))
   .multiply(inverseBasis.makeRotationFromQuaternion(q.invert()))
   .multiply(translation.makeTranslation(-start.x,-start.y,-start.z));
 }
 const local=p=>p.applyQuaternion(upper.quaternion).add(upper.position);
 const pelvis=new T.Quaternion(),offset=vec(),hips=vec(),ank=vec(),k=vec(),pole=vec(),line=vec();
 return (arms,layers,shoes)=>{
  // The pelvis follows the waist with less twist. Solve each knee against
  // its actual shoe so the planted leg doesn't drift when weight shifts.
  pelvis.identity().slerp(upper.quaternion,.48);
  offset.copy(upper.position).sub(tmp.copy(origin).applyQuaternion(pelvis));
  bones[0].matrixWorld.compose(offset,pelvis,one);
  for(let j=0;j<2;j++){
   const [,,,hip,knee,ankle]=anchors[j],s=j?-1:1,foot=shoes[1-j];
   hips.set(s*(male?.102:.093),.877,.002).applyQuaternion(pelvis).add(offset);
   ank.set(0,.064,0).applyQuaternion(foot.quaternion).add(foot.position);
   line.subVectors(ank,hips);
   const len=line.length(),thigh=.405,calf=.411;
   line.normalize();
   const reach=(thigh*thigh-calf*calf+len*len)/(2*len);
   const bend=Math.sqrt(Math.max(.0001,thigh*thigh-reach*reach));
   pole.set(.18*s,0,1).applyQuaternion(pelvis);
   pole.addScaledVector(line,-pole.dot(line)).normalize();
   k.copy(hips).addScaledVector(line,reach).addScaledVector(pole,bend);
   place(7+j*5,hip,knee,hips,k,1);
   place(8+j*5,knee,ankle,k,ank,1);
  }
  mat.userData.robed.value=layers;
  // Cull fully enclosed layers during motion. Restore both on fitting view.
  for(const layer of clothes)layer.visible=!layers;
  mesh.morphTargetInfluences[0]=+layers;
  // Bones are in local body space, independent of viewport rotation and zoom.
  const neckBase=vec(0,1.372,0);
  rot.copy(upper.quaternion).multiply(neck.quaternion);
  to.copy(neck.position).applyQuaternion(upper.quaternion).add(upper.position).sub(tmp.copy(neckBase).applyQuaternion(rot));
  bones[3].matrixWorld.compose(to,rot,one);
  for(const id of [1,2,4,9]){
   const amount=id===1?.70:1;
   rot.identity().slerp(upper.quaternion,amount);
   to.copy(upper.position).sub(tmp.copy(origin).applyQuaternion(rot));
   bones[id].matrixWorld.compose(to,rot,one);
  }
  arms.forEach(({shoulder,elbow,wrist},i)=>{
   const j=1-i,[A,B,C]=anchors[j],s=local(shoulder.clone()),e=local(elbow.clone()),w=local(wrist.clone());
   place(5+j*5,A,B,s,e,1);
   place(6+j*5,B,C,e,w,1);
  });
 };
}
