import * as T from 'three';

const {clamp, smoothstep:smooth, lerp}=T.MathUtils;
const V=()=>new T.Vector3();
const count=24,step=1/120;

// Angles along a flexible centerline are integrated in head space. Each link
// keeps its arc length, even when the tip is pulled up or curls sideways.
export function createTongue({rig,mouth,skin,head,camera,stage,paint,slot,compact}){
 const {first,rest}=rig, n=rest.length;
 const attr=mouth.geometry.attributes;
 const base=attr.position.array.slice(first*3,(first+n)*3);
 const normal=attr.normal.array.slice(first*3,(first+n)*3);
 const geom=new T.BufferGeometry(),index=[];
 for(const i of mouth.geometry.index.array)if(i>=first&&i<first+n)index.push(i-first);
 geom.setIndex(index);
 const posed=new T.BufferAttribute(new Float32Array(n*3),3);
 geom.setAttribute('position',posed);
 const links=Array.from({length:count+1},()=>({p:V(),r:V(),u:V()}));
 const tmp=V(),delta=V(),gravity=V(),right=V(),up=V(),dir=V(),inv=new T.Quaternion();
 // The desktop renderer applies the extension on the GPU. Pages stores
 // quantized deltas and has already applied them to the position buffer.
 const original=compact?null:mouth.geometry.morphAttributes.position[slot].array;
 const spatial=compact?.find(([i,key])=>i===slot&&key==='position');
 const extension=original??Float32Array.from(spatial[3],v=>v*spatial[2]);
 const points=rest.map(([x,y,z],i)=>({
  x,y,z,weight:smooth(z,78,101)*smooth(y,221.6,225.5),source:V(),
  extension:V().fromArray(extension,(i+first)*3).multiplyScalar(1000),
  distance:Math.max(0,1.46*(117.4-z)-.017*x*x+Math.max(0,225.5-y)*3.8),
  height:clamp((y-228.75)/4.45,-1,1)
 }));
 const hint=stage.querySelector('.hint'),originalHint=hint.textContent;
 const limits={x:0,y:0,z:0};
 let strength=0,tremor=0,out=0,free=0,half=0;
 let last=0,acc=0,raf=0,active=false,cache='',lastHover=null,hold=null;
 let turn=0,bend=0,vx=0,vy=0,stretch=0,vz=0,oldYaw=0,oldPitch=0;
 const now=()=>performance.now()*.001;

 function restore(){
  attr.position.array.set(base,first*3);attr.normal.array.set(normal,first*3);
  attr.position.needsUpdate=attr.normal.needsUpdate=true;
 }
 // Undo only the physics pass before applying the next incremental morph.
 // Otherwise moving a slider would accumulate the previous frame's bend.
 function beforeBake(){
  if(active&&compact)restore();
 }
 function clear(restorePose=true){
  if(active&&restorePose)restore();
  cancelAnimationFrame(raf);raf=0;cache='';active=false;
  hold=lastHover=null;stage.style.cursor='';hint.textContent=originalHint;
  turn=bend=vx=vy=stretch=vz=0;last=acc=0;
 }
 function contacts(){
  // Read posed lip and incisor positions, including portrait identity and sculpt.
  let rim=-Infinity,front=-Infinity,top=Infinity,bottom=-Infinity,x=0;
  for(const i of rig.lip){
   skin.getVertexPosition(i,tmp).multiplyScalar(1000);
   rim=Math.max(rim,tmp.y);front=Math.max(front,tmp.z);x+=tmp.x;
  }
  for(const i of rig.top)top=Math.min(top,mouth.getVertexPosition(i,tmp).y*1000);
  for(const i of rig.bottom)bottom=Math.max(bottom,mouth.getVertexPosition(i,tmp).y*1000);
  limits.x=x/rig.lip.length;limits.y=Math.max((top+bottom)*.5,rim+3.1);limits.z=front+.7;
  half=clamp((top-bottom)*.44,1.65,3.65);
  free=Math.max(1,39*out-10);
  for(let i=0;i<n;i++)mouth.getVertexPosition(first+i,points[i].source).multiplyScalar(1000);
 }
 function shape(){
  const length=free*(1+stretch),ds=length/count;
  links[0].p.set(limits.x,limits.y,limits.z);
  links[0].r.set(1,0,0);links[0].u.set(0,1,0);
  for(let j=1;j<=count;j++){
   const t=(j-.5)/count;
   const a=bend*(1-Math.pow(1-t,2.5)),b=turn*(1-Math.pow(1-t,1.8));
   // Angle b steers the tip sideways even if it is hanging vertically.
   dir.set(Math.sin(b),-Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b));
   const link=links[j];
   link.p.copy(links[j-1].p).addScaledVector(dir,ds);
   link.r.set(Math.cos(b),Math.sin(a)*Math.sin(b),-Math.cos(a)*Math.sin(b));
   link.u.crossVectors(dir,link.r);
  }
  const blend=smooth(out,.06,.34);
  for(let i=0;i<n;i++){
   const p=points[i],src=p.source;
   delta.copy(src).addScaledVector(p.extension,-out*blend);
   if(p.weight*blend===0){posed.setXYZ(i,delta.x,delta.y,delta.z);continue}
   const d=39*out-10-p.distance;
   const q=clamp(d/free,0,1),f=q*count,k=Math.min(count-1,Math.floor(f)),v=f-k;
   const start=links[k],end=links[k+1];
   tmp.lerpVectors(start.p,end.p,v);
   tmp.z+=Math.min(0,d);
   right.lerpVectors(start.r,end.r,v);
   up.lerpVectors(start.u,end.u,v);
   const tip=smooth(q,.65,1);
   const width=p.x*lerp(.77,1.08,smooth(p.z,101,116))*(1-.2*stretch);
   const height=lerp(half,3.85,smooth(d,0,10))*(1-.48*tip);
   const groove=.58*Math.exp(-((width/1.8)**2))*Math.max(0,p.height);
   tmp.addScaledVector(right,width).addScaledVector(up,p.height*height+.006*width*width-groove);
   tmp.lerp(delta,1-p.weight*blend);
   posed.setXYZ(i,tmp.x,tmp.y,tmp.z);
  }
  geom.computeVertexNormals();
  for(let i=0;i<n;i++){

   const src=points[i].source;
   for(let j=0;j<3;j++){
    const off=i*3+j;
    attr.position.array[first*3+off]=base[off]+(posed.array[off]-src.getComponent(j))*.001;
    attr.normal.array[first*3+off]=lerp(normal[off],geom.attributes.normal.array[off],points[i].weight*blend);
   }
  }
  attr.position.needsUpdate=attr.normal.needsUpdate=true;
 }
 function forces(time,dt){
  const flexibility=smooth(free,1,27);
  const wiggle=tremor*flexibility;
  const jitterX=.105*Math.sin(19*time+.63*Math.sin(4.3*time))+.042*Math.sin(31.6*time);
  const jitterY=.085*Math.cos(24*time)+.035*Math.sin(37.2*time+.7);
  // Project world gravity into the current local frame. Keep a slight forward
  // bias and a lip support limit so the free tip cannot curl into the chin.
  const gAngle=Math.atan2(-gravity.y,Math.max(-.27,gravity.z+.18));
  const atRest=lerp(.12,clamp(gAngle*1.18,.09,1.78),strength)*flexibility;
  const side=hold?hold.side:gravity.x*.58*strength*flexibility;
  const down=hold?hold.down:atRest;
  const pull=hold?hold.pull:0;
  const omega=hold?32:17,damping=hold?1.7:.85;
  vx+=((side+wiggle*jitterX-turn)*omega*omega-damping*omega*vx)*dt;
  vy+=((down+wiggle*jitterY-bend)*omega*omega-damping*omega*vy)*dt;
  vz+=((pull-stretch)*480-24*vz)*dt;
  turn=clamp(turn+vx*dt,-1.07,1.07);
  bend=clamp(bend+vy*dt,-.82,1.93);
  stretch=clamp(stretch+vz*dt,-.12,.18);
  return Math.abs(vx)+Math.abs(vy)+Math.abs(vz)+Math.abs(turn-side)+Math.abs(bend-down)+Math.abs(stretch-pull);
 }
 function wake(){if(!raf&&active){last=now();raf=requestAnimationFrame(tick)}}
 function tick(ms){
  raf=0;
  if(!active)return;
  const t=ms*.001;
  acc+=clamp(t-last,0,.066);last=t;
  let moving=1;
  while(acc>=step){moving=forces(t-acc,step);acc-=step}
  shape();paint();
  if(moving>.003||tremor>0&&free>1)raf=requestAnimationFrame(tick);
 }
 function sync(state,yaw,pitch){
  out=state.tongueOut/100;
  if(out<=.06){if(active)clear(!compact);return}
  const next=mouth.morphTargetInfluences.join(',');
  if(next!==cache){
   if(compact){
    base.set(attr.position.array.subarray(first*3,(first+n)*3));
    normal.set(attr.normal.array.subarray(first*3,(first+n)*3));
   }else restore();
   cache=next;contacts();
  }
  strength=state.tongueDrop/100;
  tremor=state.tongueShake/100;
  inv.copy(head.quaternion).invert();
  gravity.set(0,-1,0).applyQuaternion(inv);
  const was=active;
  active=true;
  if(!was){
   for(let i=0;i<60;i++)forces(now(),step);
  }else if(!hold){
   vx-=clamp(yaw-oldYaw,-15,15)*.125;
   vy-=clamp(pitch-oldPitch,-12,12)*.108;
  }
  oldYaw=yaw;oldPitch=pitch;
  hint.textContent=free>3?'撥動舌尖 · 拖曳其他位置轉頭':originalHint;
  shape();wake();
 }
 function screenPoint(v){
  return tmp.copy(v).multiplyScalar(.001).applyQuaternion(head.quaternion).add(head.position).project(camera);
 }
 function hit(e){
  if(!active||free<3)return false;
  const rect=stage.getBoundingClientRect();
  const toward=dir.copy(head.position).negate().normalize().applyQuaternion(inv);
  if(toward.z<.08)return false;
  const pad=e.pointerType==='touch'?7:2.5;
  for(let k=4;k<=count;k+=2){
   const c=links[k].p;
   const pt=screenPoint(c);
   const dx=(pt.x+1)*rect.width*.5+rect.left-e.clientX,dy=(1-pt.y)*rect.height*.5+rect.top-e.clientY;
   const scale=rect.height/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*(-head.position.z-.085))*.001;
   if((dx/(pad+scale*(k>19?7:10)))**2+(dy/(pad+scale*5))**2<=1)return scale;
  }
  return false;
 }
 function grab(e){
  if(e.button!==0)return false;
  const scale=hit(e);if(!scale)return false;
  hold={id:e.pointerId,x:e.clientX,y:e.clientY,scale,turn,bend,side:turn,down:bend,pull:.025};
  stage.style.cursor='grabbing';wake();return true;
 }
 function move(e){
  if(hold){
   if(hold.id!==e.pointerId)return true;
   const dx=e.clientX-hold.x,dy=hold.y-e.clientY;
   delta.set(dx,dy,0).multiplyScalar(1/hold.scale).applyQuaternion(inv);
   hold.side=clamp(hold.turn+delta.x/(free*.68),-.98,.98);
   hold.down=clamp(hold.bend-(delta.y+delta.z*.38)/(free*.64),-.65,1.84);
   hold.pull=clamp((Math.abs(delta.x)-delta.y)*.009,-.08,.16);
   wake();return true;
  }
  const over=hit(e);
  stage.style.cursor=over?'grab':'';
  if(over&&lastHover&&e.timeStamp-lastHover.time<130&&e.pointerType==='mouse'&&!e.buttons){
   const dx=e.clientX-lastHover.x,dy=e.clientY-lastHover.y;
   delta.set(dx,-dy,0).applyQuaternion(inv);
   vx=clamp(vx+delta.x*.30,-10,10);vy=clamp(vy-delta.y*.30,-10,10);wake();
  }
  lastHover={x:e.clientX,y:e.clientY,time:e.timeStamp};
  return false;
 }
 function release(e){
  if(!hold||hold.id!==e.pointerId)return;
  // A short flick can begin and end between two animation frames.
  if(e.type!=='pointercancel'){
   vx+=clamp((hold.side-turn)*14,-12,12);
   vy+=clamp((hold.down-bend)*12,-11,11);
   vz+=clamp((hold.pull-stretch)*9,-1.8,1.8);
  }
  hold=null;lastHover=null;stage.style.cursor='';wake();
 }
 function bake(doc,writes){
  if(!active||out<=.06)return;
  const prim=doc.meshes[0].primitives.find(p=>doc.materials[p.material].name==='Mouth');
  const acc=doc.accessors[prim.targets[slot].POSITION],view=doc.bufferViews[acc.bufferView];
  const target=original.slice();
  for(let i=0;i<n*3;i++)target[first*3+i]+=(attr.position.array[first*3+i]-base[i])/out;
  acc.min=[0,0,0];acc.max=[0,0,0];
  target.forEach((v,i)=>{const k=i%3;acc.min[k]=Math.min(v,acc.min[k]);acc.max[k]=Math.max(v,acc.max[k])});
  writes.push([view.byteOffset,new Uint8Array(target.buffer)]);
 }
 return {beforeBake,sync,clear,grab,move,release,bake};
}
