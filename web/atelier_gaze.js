import * as T from 'three';

const {degToRad,smoothstep}=T.MathUtils;
function softLimit(angle,limit){
 const t=degToRad(limit-6), w=degToRad(6);
 return Math.abs(angle)<=t?angle:Math.sign(angle)*(t+w*Math.tanh((Math.abs(angle)-t)/w));
}

// All eye meshes share the head's local coordinates. Four equatorial points
// give the rotating center even with nonzero identity and eye morph weights.
function equator(position){
 const ids=[0,0,0,0];
 for(let i=1;i<position.count;i++){
  if(position.getX(i)<position.getX(ids[0]))ids[0]=i;
  if(position.getX(i)>position.getX(ids[1]))ids[1]=i;
  if(position.getY(i)<position.getY(ids[2]))ids[2]=i;
  if(position.getY(i)>position.getY(ids[3]))ids[3]=i;
 }
 return ids;
}

export function bindGaze(meshes,keys){
 const pairs=['L','R'].map(side=>{
  const eye=kind=>meshes.find(x=>x.name===kind+'_'+side).m;
  const cornea=eye('Cornea');
  return {cornea,iris:eye('Iris'),ids:equator(cornea.geometry.attributes.position)};
 });
 const lids=meshes.filter(x=>x.name==='Skin'||x.name==='Lashes');
 const upper=keys.indexOf('upperLidCurve')+1,lower=keys.indexOf('lowerLidCurve')+1;
 const cameraLocal=new T.Vector3(),center=new T.Vector3(),vertex=new T.Vector3();
 const direction=new T.Vector3(),turn=new T.Quaternion(),angles=new T.Euler();
 return (camera,enabled)=>{
  const root=pairs[0].cornea.parent;
  root.worldToLocal(camera.getWorldPosition(cameraLocal));
  let elevation=0;
  for(const {iris,cornea,ids} of pairs){
   center.set(0,0,0);
   for(const i of ids)center.add(cornea.getVertexPosition(i,vertex));
   center.multiplyScalar(1/ids.length);
   direction.subVectors(cameraLocal,center).normalize();
   // Relax beyond profile instead of snapping across when the head turns away.
   const follow=enabled?1-smoothstep(Math.acos(T.MathUtils.clamp(direction.z,-1,1)),degToRad(70),degToRad(108)):0;
   const yaw=Math.atan2(direction.x,direction.z);
   const pitch=Math.atan2(direction.y,Math.hypot(direction.z,direction.x));
   const up=softLimit(pitch,pitch>0?21:27)*follow;
   elevation+=up*.5;
   angles.set(-up,softLimit(yaw,36)*follow,0,'YXZ');
   turn.setFromEuler(angles);
   for(const part of [iris,cornea]){
    part.quaternion.copy(turn);
    part.position.copy(center).applyQuaternion(turn).negate().add(center);
   }
  }
  // Follow vertical gaze with the lid rims and their attached lashes.
  // redraw restores the authored shapes before every pose.
  const lift=Math.tanh(elevation*3.6);
  for(const {m} of lids){
   const weights=m.morphTargetInfluences;
   if(upper)weights[upper]+=lift*(lift>0?1.35:1.05);
   if(lower)weights[lower]+=lift*(lift>0?.90:.68);
  }
 };
}
