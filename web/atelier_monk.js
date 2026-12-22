import palms from './atelier_palms.js';
import {habit,rosary} from './atelier_habit.js';
import {makeHumanBody} from './atelier_makehuman.js';
import {vestments,fabricCoordinates} from './atelier_cloth.js';
import * as T from 'three';

const V=(...v)=>new T.Vector3(...v), Y=V(0,1,0), Z=V(0,0,1);
const {sin,cos,PI}=Math, tau=PI*2;
const {lerp,clamp,smoothstep:smooth}=T.MathUtils;
const group=(parent)=>{const g=new T.Group();parent.add(g);return g};
const standard=(color,more={})=>new T.MeshStandardMaterial({color,roughness:.79,...more});
function piece(parent,geo,mat){
 if(mat.name==='woven'&&geo.attributes.uv&&!geo.attributes.uv1)geo.setAttribute('uv1',geo.attributes.uv);
 const mesh=new T.Mesh(geo,mat);parent.add(mesh);
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}
function oval(parent,mat,position,radii,rx=0,rz=0){
 const m=piece(parent,new T.SphereGeometry(1,20,14),mat);
 m.scale.set(...radii);m.position.copy(position);m.rotation.set(rx,0,rz);return m;
}
function rod(parent,mat,a,b,r,r2=r,n=14){
 const m=piece(parent,new T.CylinderGeometry(r2,r,a.distanceTo(b),n),mat);
 m.position.lerpVectors(a,b,.5);
 m.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());return m;
}
function cord(parent,mat,points,r,closed=false){
 const line=new T.CatmullRomCurve3(points,closed);
 return piece(parent,new T.TubeGeometry(line,Math.max(18,points.length*3),r,8,closed),mat);
}
function surface(parent,mat,n,m,fn){
 const geo=new T.BufferGeometry(),uv=[],idx=[];
 const xyz=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3);
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  uv.push(i/n,j/m);const a=j*(n+1)+i;
  if(i<n&&j<m)idx.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);
 }
 geo.setAttribute('position',xyz);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const obj=piece(parent,geo,mat);
 const p=V();
 obj.updateShape=f=>{
  for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++){
   f(i/n,j/m,p);xyz.setXYZ(k++,p.x,p.y,p.z);
  }
  if(mat.name==='woven'&&geo.attributes.uv1===geo.attributes.uv)fabricCoordinates(geo,n,m);
  xyz.needsUpdate=true;geo.computeVertexNormals();
  if(n>=40){
   const normal=geo.attributes.normal;
   for(let j=0;j<=m;j++){
    const left=j*(n+1),right=left+n;
    if(Math.abs(xyz.getX(left)-xyz.getX(right))+Math.abs(xyz.getZ(left)-xyz.getZ(right))>1e-5)continue;
    p.set(normal.getX(left)+normal.getX(right),normal.getY(left)+normal.getY(right),normal.getZ(left)+normal.getZ(right)).normalize();
    normal.setXYZ(left,p.x,p.y,p.z);normal.setXYZ(right,p.x,p.y,p.z);
   }
  }
 };
 if(fn)obj.updateShape(fn);else obj.frustumCulled=false;
 return obj;
}
function materials(male){
 return {
  ...vestments(male),
  cord:standard(0x521e17),wood:standard(male?0x542319:0x926034,{roughness:.33}),
  brass:standard(0xe5a244,{roughness:.32,metalness:.61}),
  skin:standard(0xe7ad8e,{roughness:.59,vertexColors:true}),nail:standard(0xe9b39b,{roughness:.44}),
  bamboo:standard(0x9e602e),straw:standard(0xd9a452,{side:T.DoubleSide}),
  goldStraw:standard(0x9c632a,{side:T.DoubleSide}),lightStraw:standard(0xe4bf74)
 };
}
const pleat=(a,t)=>.58*sin(a*11+.36*sin(4*t+2*a))+.32*sin(17*a+t*3)+.10*cos(a*25-3*t);
function ring(parent,mat,y,rx,rz,thick){
 const pts=Array.from({length:72},(_,i)=>V(rx*sin(tau*i/72),y,rz*cos(tau*i/72)));
 return cord(parent,mat,pts,thick,true);
}
function drape(base,upper,male,M){
 const width=male?1.115:.884, hip=male?.166:.139;
 const skirtAt=(a,h,layer,p)=>{
  const t=clamp((h-.114)/.86,0,1);
  const r=(.233-.070*t+.017*sin(t*PI)-.017*smooth(t,.85,1))*(male?1.045:.971);
  const fold=(.015-.01*t)*pleat(a,t)+.006*sin(a*7+3*t);
  p.set((r+fold+layer)*sin(a),h+(.004+.004*cos(4*a))*sin(9*a)*(1-t),
    (r*.76+fold+layer)*cos(a)-.012*(1-t));
 };
 surface(base,M.plain,144,54,(u,t,p)=>skirtAt((u-.5)*tau,lerp(.114,.991,t),0,p));
 surface(base,M.trim,144,4,(u,t,p)=>skirtAt((u-.5)*tau,lerp(.124,.147,t),.0025,p));
 surface(base,M.inner,144,2,(u,t,p)=>skirtAt((u-.5)*tau,lerp(.155,.159,t),.002,p));
 // Layered hem and the long, asymmetric, stitched panels of the kasaya.
 surface(base,M.brocade,144,44,(u,t,p)=>{
  const a=(u-.5)*tau-.87;
  const hem=.363-.115*sin(a)+.025*cos(a*3);
  skirtAt(a,lerp(hem,.965,t),.014+.005*sin(2*a+8*t),p);
 });
 surface(base,M.gold,6,36,(u,t,p)=>{
  const a=-.93+.076*u+.08*sin(t*3);
  skirtAt(a,lerp(.432,.96,t),.023,p);
 });
 // The habit and over-robe taper independently around the shoulders and collar.
 function shape(a,h,layer,p){
  const t=clamp(h/.45,0,1);
  const chest=smooth(t,.04,.76),slope=smooth(t,.78,1.02);
  const w=lerp(hip,.202*width,chest)-(.129*width)*slope-.010*sin(t*PI*2);
  const r=(.119+.023*chest-.068*slope)*(male?1:.94);
  const fold=(.002*pleat(a,t)+.0018*cos(28*h+3*sin(a))+.001*sin(10*a+t*9))*(1-slope);
  const tucked=.884+.116*smooth(h,-.01,.109);
  p.set((w+layer+fold)*sin(a)*tucked,h,(r+layer+fold)*cos(a)*tucked);
 }
 surface(upper,M.plain,128,44,(u,t,p)=>shape((u-.5)*tau,lerp(-.072,.457,t),0,p));
 surface(upper,M.chestSilk,128,46,(u,t,p)=>{
  const a=(u-.5)*tau,side=sin(a);
  const top=.296+.14*side-.024*cos(a);
  shape(a,lerp(-.048,top,t),(.013+.002*sin(12*t+3*side))*(.35+.65*smooth(t,.02,.21)),p);
 });
 // Folded collar, crossing lapels and narrow pale lining.
 for(const [m,start,stop,r] of [[M.trim,.422,.461,.009],[M.inner,.456,.469,.007]]){
  surface(upper,m,96,8,(u,t,p)=>{
   const a=tau*u;
   shape(a,lerp(start,stop,t),r,p);
  });
 }
 for(const side of [-1,1]){
  const strip=(mat,from,to,pad)=>surface(upper,mat,12,42,(u,t,p)=>{
   const v=lerp(from,to,u);
   const a=side*(1.14*(1-t)**7+.41-1.10*t+v*.23);
   const y=.462-.238*t-.011*v;
   const seam=side>0?.011:.005;
   shape(a,y,pad+seam+.006*(1-t)-.03*smooth(t,.79,1),p);
  });
  strip(M.inner,-.58,.55,.001);strip(M.trim,-.32,.56,.004);strip(M.gold,.40,.47,.005);
 }
 // Over-shoulder stole with gold woven edging.
 for(const [m,l,r] of [[M.scarf,0,1],[M.gold,.04,.105],[M.gold,.91,.98]]){
  surface(upper,m,14,50,(u,t,p)=>{
   const v=lerp(l,r,u),a=lerp(-PI*.48,PI*.54,t);
   p.set((.071+.111*v)*width,.294+(.154-.044*v)*cos(a),(.163-.033*v)*sin(a)*(male?1:.945));
   if(m===M.gold){p.y+=.002*cos(a);p.z+=.002*sin(a)}
  });
 }
 // Eliminate separate shoulder caps. The yoke runs continuously from the collar to the sleeve seam.
 for(const side of [-1,1]){
  surface(upper,M.plain,64,24,(u,t,p)=>{
   const a=tau*u,fall=smooth(t,0,1);
   const width=.226, rise=.066;
   const x=.024+t*(width-.024),y=.364-.029*fall;
   const r=(1-.21*fall+.008*cos(8*a+4*t))*Math.sqrt(1-smooth(t,.71,1));
   p.set(x*side,y+rise*r*cos(a),(.101-.02*fall)*r*sin(a));
  });
 }
 const sash=group(base);sash.position.y=.931;
 surface(sash,M.trim,96,15,(u,t,p)=>{
  const a=tau*u,r=.006*sin(t*PI)+.0018*cos(t*13);
  p.set((.206+r)*sin(a),.111*(t-.5)-.007*cos(a),(.158+r)*cos(a));
 });
 surface(sash,M.trim,96,5,(u,t,p)=>{
  const a=tau*u;
  p.set(lerp(.207,.134,t)*sin(a),.0555-.007*cos(a)-.016*t,lerp(.159,.094,t)*cos(a));
 });
 for(const y of [-.043,.043]){
  const pts=Array.from({length:96},(_,i)=>{
   const a=tau*i/96;
   return V((.211)*sin(a),y-.007*cos(a),.164*cos(a));
  });
  cord(sash,M.gold,pts,.0024,true);
 }
 for(const side of [-1,1]){
  surface(sash,M.trim,12,28,(u,t,p)=>{
   p.set(.06*side*t+(u-.5)*.052-.05,-.01-t*(side>0?.29:.229)+.013*u,
    .173+.006*cos(t*7)+.004*sin(7*u)+.006*side);
  });
 }
 oval(sash,M.scarf,V(-.05,-.015,.172),[.043,.035,.024]);
 oval(sash,M.brass,V(-.05,-.015,.192),[.022,.022,.008]);
 // A strand of wood beads following the chest.
 const curve=new T.CatmullRomCurve3([V(-.09,.454,-.021),V(-.132,.392,.104),V(-.09,.318,.155),
  V(-.055,.23,.172),V(0,.199,.182),V(.06,.236,.175),V(.102,.324,.151),V(.136,.398,.105),V(.09,.454,-.021)]);
 piece(upper,new T.TubeGeometry(curve,64,.003,6),M.cord);
 const beads=new T.InstancedMesh(new T.SphereGeometry(.0107,14,10),M.wood,33);
 upper.add(beads);
 for(let i=0;i<33;i++){
  const p=curve.getPointAt(i/32);
  beads.setMatrixAt(i,new T.Matrix4().makeTranslation(p.x,p.y,p.z));
  beads.setColorAt(i,new T.Color(i%8===0?0xffca75:0xffffff));
 }
 oval(upper,M.brass,V(0,.183,.182),[.013,.015,.012]);
 rod(upper,M.scarf,V(0,.17,.182),V(0,.101,.18),.005,.016);
 const clasp=group(upper);clasp.position.set(.125*width,.339,male?.149:.142);
 piece(clasp,new T.TorusGeometry(.026,.004,9,36),M.brass);
 oval(clasp,M.brass,V(0,0,.001),[.012,.012,.007]);
}
function feet(base,M){
 const shoes=[];

 for(const s of [-1,1]){
  const foot=group(base);
  shoes.push(foot);
  foot.position.set(.132*s,0,.018*s);foot.rotation.y=.14*s;
  rod(foot,M.trim,V(0,.053,0),V(0,.201,0),.046,.049);
  for(let j=0;j<5;j++)ring(foot,M.plain,.079+j*.025,.047+j*.0005,.047+j*.0005,.0025);
  oval(foot,M.trim,V(0,.197,0),[.050,.009,.050]);
  for(const [mat,h,rx,ry,rz] of [[M.shoe,.013,.059,.013,.135],[M.inner,.022,.06,.013,.135],[M.shoe,.047,.06,.031,.13]]){
   oval(foot,mat,V(0,h,.045),[rx,ry,rz]);
  }
  oval(foot,M.shoe,V(0,.065,.016),[.055,.041,.081]);
  cord(foot,M.trim,[V(-.052,.051,.084),V(0,.085,.074),V(.052,.051,.084)],.006);
 }
 return shoes;

}
function hand(parent,sign,M,prayer,male){
 const shape=palms[+male],name=prayer?'pray':'sweep';
 const read=(T,str)=>new T(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer);
 const p=Float32Array.from(read(Int16Array,shape[name]),q=>q*.00005);
 const idx=read(Uint16Array,shape.tri);
 if(sign<0){
  for(let i=0;i<p.length;i+=3)p[i]*=-1;
  for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
 }
 if(prayer){
  for(let i=0;i<p.length;i+=3){
   const fingers=smooth(p[i+1],.072,.137);
   p[i]=sign*Math.max(.00015,sign*p[i]-.0019*fingers);

  }
 }
 // Grow the wrist out of the open HM08 palm boundary. The rings share
 // vertices and normals with the hand, even while the broom is moving.
 const wrist=prayer?V(sign*.027,0,0):V(sign*.043,0,-shape.pivot),axis=prayer?Y:Z;
 const edges=new Map(),count=p.length/3;
 for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
  const a=idx[i+j],b=idx[i+(j+1)%3];
  if(!edges.delete(b*count+a))edges.set(a*count+b,[a,b]);
 }
 const rim=[...edges.values()],ring=new Map(rim.map(([a],i)=>[a,i]));
 const rows=14,verts=new Float32Array(p.length+3*rim.length*rows),tri=Array.from(idx);
 verts.set(p);
 const colors=new Float32Array(verts.length);
 colors.set(Float32Array.from(read(Uint8Array,shape[name+'Color']),x=>x/190));
 const at=(a,k)=>k===0?a:count+(k-1)*rim.length+ring.get(a);
 const delta=V(),size=male?1.11:1;
 for(const [a,b] of rim){
  delta.fromArray(p,a*3).sub(wrist);
  const offset=delta.dot(axis);
  delta.addScaledVector(axis,-offset);
  const r=delta.length();
  for(let k=1;k<=rows;k++){
   const t=k/rows,u=smooth(t,0,.6),radius=(.020+.004*t)*size;
   for(let c=0;c<3;c++)colors[3*at(a,k)+c]=lerp(colors[3*a+c],1,u);
   delta.clone().multiplyScalar(lerp(1,radius/r,u))
    .addScaledVector(axis,lerp(offset,-.089,t)).add(wrist).toArray(verts,3*at(a,k));
   tri.push(at(b,k-1),at(a,k-1),at(a,k),at(a,k),at(b,k),at(b,k-1));
  }
 }
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(verts.slice(),3);
 g.setAttribute('position',pos);g.setAttribute('color',new T.BufferAttribute(colors,3));g.setIndex(tri);
 const palm=piece(parent,g,M.skin),inv=new T.Quaternion(),rot=new T.Quaternion();
 const from=V(),dir=V(),centre=V(),width=.037,active=[];
 for(let i=0;i<verts.length;i+=3){
  const y=delta.fromArray(verts,i).sub(wrist).dot(axis);
  if(y<width)active.push([i,y,delta.clone().addScaledVector(axis,-y)]);
 }
 function bendWrist(along){
  from.copy(along).applyQuaternion(inv.copy(palm.quaternion).invert());
  for(const [i,y,radial] of active){
   const t=clamp((y+width)/(2*width),0,1);
   dir.copy(from).lerp(axis,t).normalize();
   rot.setFromUnitVectors(axis,dir);
   centre.copy(from).multiplyScalar(-width*(1-t)**2+Math.min(0,y+width))
    .addScaledVector(axis,width*t*t);
   delta.copy(radial).applyQuaternion(rot).add(centre).add(wrist).toArray(pos.array,i);
  }
  pos.needsUpdate=true;g.computeVertexNormals();
 }
 return {hand:palm,wrist,bendWrist};
}
function sleeves(parent,s,male,M){
 const shoulder=V(s*(male?.194:.161),male?.353:.340,.004),elbow=V(),wrist=V(),bend=V(),dir=V();
 const barrel=surface(parent,M.plain,64,48);
 const cuff=surface(parent,M.trim,64,6);
 const trim=surface(parent,M.gold,64,2);
 const lining=surface(parent,M.inner,64,5);
 const opening=surface(parent,M.trim,64,6);
 const palm=hand(parent,s,M,true,male),grip=hand(parent,s,M,false,male);

 const path=new T.CatmullRomCurve3([shoulder,V(),elbow,V(),wrist]);
 const frames=Array.from({length:49},()=>({p:V(),r:V(),d:V(),tangent:V()}));
 const cross=V(),forward=V(),drop=V(0,-1,0);
 let together=false;
 const gravity=V(),orth=V(),along=V();
 const point=(u,t,p,extra=0,scale=1)=>{
  const f=frames[Math.round(t*48)],a=u*tau;
  const relaxed=smooth(t,.1,.58),flare=smooth(t,.57,.94);
  const taper=smooth(t,0,.23);
  const gathered=Math.exp(-(((t-.53)/.20)**2));
  const ripple=.0031*sin(5*a+.94*sin(7*t))+.0015*cos(9*a-5*t)+
    .0054*gathered*cos(t*33+2.6*cos(a))*(.65+.35*sin(a))+
    .0033*Math.exp(-(((t-.81)/.12)**2))*cos(53*t+2.3*cos(a));
  const cut=male?1.075-.07*flare:.75+.10*relaxed;
  const w=(.072+.006*relaxed+(together?-.019:.002)*flare+ripple+extra)*cut*scale*(.57+.43*Math.sqrt(taper));
  const droop=relaxed*(male?.055:.047);
  orth.copy(f.r).multiplyScalar(sin(a)).addScaledVector(f.d,cos(a));
  gravity.copy(drop).addScaledVector(f.tangent,f.tangent.y);
  const weight=(.76+.77*orth.dot(gravity))*droop*scale;
  return p.copy(f.p).addScaledVector(orth,w).addScaledVector(gravity,weight);
 };
 function update(praying,prayerPose,shaft,force){
  together=praying;
  palm.hand.visible=praying;grip.hand.visible=!praying;
  if(praying){
   palm.hand.position.copy(prayerPose.p);palm.hand.quaternion.copy(prayerPose.q);
   wrist.copy(palm.wrist).applyQuaternion(palm.hand.quaternion).add(palm.hand.position);
  }else{
   grip.hand.position.copy(shaft.p);grip.hand.quaternion.copy(shaft.q);
   wrist.copy(grip.wrist).applyQuaternion(grip.hand.quaternion).add(grip.hand.position);
  }
  dir.subVectors(wrist,shoulder);
  const len=dir.length();dir.normalize();
  // Two-bone solve with an outward, low elbow pole.
  const a=male?.288:.266,b=male?.249:.228,x=(a*a-b*b+len*len)/(2*len),h=Math.sqrt(Math.max(.0005,a*a-x*x));
  bend.set((praying?(male?.80:.58):.52)*s,-1,-.35);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
  elbow.copy(shoulder).addScaledVector(dir,x).addScaledVector(bend,h);
  path.points[1].lerpVectors(shoulder,elbow,.60).x+=.006*s;
  path.points[3].lerpVectors(elbow,wrist,.52);
  path.points[3].z-=.012;
  // Stop well before the palm so the two sleeve openings stay apart.
  const end=male?(praying?.815:.868):(praying?.877:.90);
  along.subVectors(wrist,elbow).normalize();
  for(let i=0;i<=48;i++){
   const f=frames[i],t=i/48;
   path.getPoint(end*t,f.p);
   path.getTangent(end*t,forward);
   f.tangent.copy(forward).lerp(along,smooth(t,.68,1)).normalize();
   forward.copy(f.tangent);
   cross.set(1,0,0);
   if(i)cross.copy(frames[i-1].r);
   f.r.copy(cross).addScaledVector(forward,-cross.dot(forward)).normalize();
   f.d.crossVectors(forward,f.r).normalize();
   f.p.y-=.004*force*t;
   f.p.x+=.008*t*force;
  }
  barrel.updateShape(point);
  const rim=(u,p,e=0,k=1)=>point(u,1,p,e,k);
  cuff.updateShape((u,t,p)=>rim(u,p,.002).addScaledVector(along,.035*t-.021));
  trim.updateShape((u,t,p)=>rim(u,p,.003).addScaledVector(along,.004*t+.005));
  const inner=(u,p)=>{
   const a=u*tau,f=frames[48],r=male?.036:.031;
   return p.copy(wrist).addScaledVector(along,-.041).addScaledVector(f.r,r*sin(a)).addScaledVector(f.d,r*cos(a));
  };
  const v=V();
  opening.updateShape((u,t,p)=>rim(u,p,.002).addScaledVector(along,.014).lerp(inner(u,v).addScaledVector(along,-.032),1-t));
  lining.updateShape((u,t,p)=>inner(u,p).addScaledVector(along,.049*t-.034));
  (praying?palm:grip).bendWrist(along);
 }
 return Object.assign(update,{shoulder,elbow,wrist,cloth:[barrel,cuff,trim,lining,opening]});
}
function strawBroom(base,M){
 const stalk=group(base),tuft=group(base);
 rod(stalk,M.bamboo,V(0,.207,0),V(0,1.492,0),.014,.0115,20);
 oval(stalk,M.brass,V(0,1.492,0),[.012,.011,.012]);
 for(const y of [.277,.53,.82,1.11,1.39,1.464])rod(stalk,M.wood,V(0,y,0),V(0,y+.012,0),.0147,.0147);
 let seed=13291;const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const shafts=[];
 const straw=new T.InstancedMesh(new T.CylinderGeometry(.8,1,1,6),M.lightStraw,128);
 straw.frustumCulled=false;straw.instanceMatrix.setUsage(T.DynamicDrawUsage);
 straw.receiveShadow=true;tuft.add(straw);
 for(let i=0;i<64;i++){
  const f=(i+.5)/32-1;
  const mat=i%5===0?M.lightStraw:i%3===0?M.goldStraw:M.straw;
  const z=.028*(random()-.5);
  const tip=V(f*.146,.005+.006*random(),z*2);
  const mid=V(f*.079,.132,z*1.4);
  const head=V(f*.015,.239,z);
  shafts.push({head,mid,tip});
  for(const j of [0,1])straw.setColorAt(i*2+j,mat.color.clone().multiplyScalar(.88+.35*random()));
 }
 const ties=[.142,.153,.195,.2,.223].map(y=>({y,m:oval(tuft,y===.153?M.brass:M.cord,V(),[.06,.006,.022])}));
 const d=V(),b=V(),a=V(),matrix=new T.Matrix4(),at=V(),q=new T.Quaternion(),size=V();
 function fitRod(i,p,end,r){
  d.subVectors(end,p);
  size.set(r,d.length(),r);q.setFromUnitVectors(Y,d.normalize());
  straw.setMatrixAt(i,matrix.compose(at.lerpVectors(p,end,.5),q,size));
 }
 return {stalk,tuft,move(tip,axis,drag){
  stalk.position.copy(tip);stalk.quaternion.setFromUnitVectors(Y,axis);
  tuft.position.copy(tip);
  let i=0;
  for(const {head,mid,tip:end} of shafts){
   a.copy(head).addScaledVector(axis,.239).y-=.239;
   b.copy(mid).addScaledVector(axis,.132).y-=.132;
   b.x+=drag*.023;
   fitRod(i++,a,b,.0053);
   fitRod(i++,b,end,.0045);
  }
  straw.instanceMatrix.needsUpdate=true;
  for(const {y,m} of ties){
   m.position.copy(axis).multiplyScalar(y);
   m.position.x+=drag*.023*(.239-y)/.107;
   m.scale.x=.021+(.239-y)*.63;
  }
 }};
}
function shadow(parent,x,z,width,depth){
 const m=piece(parent,new T.PlaneGeometry(width,depth),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.FrontSide,
  vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.012,.007,.006,.68*pow(max(0.,1.-dot(q,q)),2.5));}'
 }));
 m.rotation.x=-PI/2;m.position.set(x,.002,z);m.castShadow=m.receiveShadow=false;return m;
}
// Transform each panel in the same body coordinates, including the male
// sash decorations whose object origins are relative to the knot.
function dressMotion(skirt){
 const panels=[];
 skirt.updateMatrixWorld(true);
 skirt.traverse(obj=>{
  if(!obj.isMesh)return;
  const g=obj.geometry, pos=g.attributes.position;
  g.applyMatrix4(obj.matrixWorld);
  panels.push({g,pos,rest:pos.array.slice(),normal:g.attributes.normal.array.slice()});
  obj.frustumCulled=false;
 });
 skirt.traverse(obj=>{obj.position.set(0,0,0);obj.quaternion.identity();obj.scale.setScalar(1)});
 const matrix=new T.Matrix4();
 return (upper,shift,drag,step,lift)=>{
  const e=matrix.makeRotationFromQuaternion(upper.quaternion).elements;
  const dx=upper.position.x,dy=upper.position.y-.934,dz=upper.position.z;
  for(const {g,pos,rest,normal} of panels){
   const dst=pos.array,n=g.attributes.normal.array;
   for(let i=0;i<rest.length;i+=3){
    const x=rest[i],y=rest[i+1],z=rest[i+2],h=y-.934;
    const w=smooth(y,.25,.856),lo=1-w,hem=1-smooth(y,.27,.68);
    const lead=smooth(x,-.091,.122),front=smooth(z,-.06,.13);
    // Follow the shoe around the shin. Keep the delayed swing in the
    // free panels between the feet, with room for the ankle bindings.
    const slack=1-.82*smooth(Math.abs(x),.055,.166);
    dst[i]=x+w*(dx+(e[0]-1)*x+e[4]*h+e[8]*z)
       +lo*(shift*(1-hem)+hem*(.024*drag*slack+.096*step*lead+.038*x*step));
    dst[i+1]=y+w*(dy+e[1]*x+(e[5]-1)*h+e[9]*z)
       +hem*(lift*lead*.76+.009*drag*x);
    dst[i+2]=z+w*(dz+e[2]*x+e[6]*h+(e[10]-1)*z)
       +lo*(.103*step*lead*hem+.030*front*(1-hem)*shift*shift/.0036);
    const a=normal[i],b=normal[i+1],c=normal[i+2];
    n[i]=a+w*((e[0]-1)*a+e[4]*b+e[8]*c);
    n[i+1]=b+w*(e[1]*a+(e[5]-1)*b+e[9]*c);
    n[i+2]=c+w*(e[2]*a+e[6]*b+(e[10]-1)*c);
   }
   pos.needsUpdate=g.attributes.normal.needsUpdate=true;
  }
 };
}
function figure(male){
 const M=materials(male),base=new T.Group(),upper=group(base);
 upper.position.y=.934;
 const neck=group(upper),anchor=group(neck);
 neck.position.set(0,.438,0);anchor.position.set(0,.142,.035);
 const skirt=group(base),coat=group(upper);
 if(male)drape(skirt,coat,male,M);
 else habit(skirt,coat,M,{surface,cord});
 const shoes=feet(base,M),drapeLower=dressMotion(skirt);
 const beads=male?null:rosary(upper,M,{cord,piece});
 const fit=makeHumanBody(base,upper,neck,male,M);
 const arms=[-1,1].map(s=>sleeves(upper,s,male,M));
 const broom=strawBroom(base,M),brushShade=shadow(base,0,.6,.45,.18);
 shadow(base,0,.03,1.08,.65);
 const footShade=shoes.map(()=>shadow(base,0,0,.23,.43));
 const prayerPose={p:V(),q:new T.Quaternion()},shaft={p:V(),q:new T.Quaternion()};
 const axis=V(),tip=V(),inverse=new T.Quaternion();
 const nailTint=new T.Color(0xf8cebe),initialSkin=new T.Color(male?0xd2a596:0xdeb3a5);
 return {base,anchor,pose(mode,t,tone,layers){
  skirt.visible=coat.visible=layers;
  for(const arm of arms)for(const part of arm.cloth)part.visible=layers;
  const praying=mode==='pray';
  const breath=sin(tau*t/4.7);
  // A measured inclination, brief stillness at the bottom, then a slower rise.
  const u=(t%6)/6;
  const bow=smooth(u,.13,.36)*(1-smooth(u,.45,.75));
  const phase=t*tau/2.65;
  const arc=sin(phase+.16*sin(phase)),speed=cos(phase);
  const sway=praying?0:arc;
  // Step out on the unloaded foot, settle, sweep and recover. The other
  // sole holds its ground through the stroke and both feet plant on reversal.
  const beat=(phase/tau+.25)%1;
  const out=smooth(beat,.04,.24),back=smooth(beat,.73,.94);
  const step=praying?0:out-back;
  const lift=praying?0:.036*(sin(PI*out)+sin(PI*back));
  const shift=praying?0:.061*sin(phase+.24)+.013*step;
  const sink=praying?0:.019+.016*speed*speed+.24*lift;
  shoes[1].position.set(.132+.087*step,lift,.018+.086*step);
  shoes[1].rotation.set(-1.33*lift,.14+.115*step,0);
  shoes.forEach((foot,i)=>{
   const sh=footShade[i];
   sh.position.set(foot.position.x,.002,foot.position.z+.045);
   sh.scale.setScalar(1-5*foot.position.y);
  });
  upper.position.set(shift,.934-sink,praying?0:.019*step-.013);
  upper.rotation.set(praying?.012+.13*bow+.004*breath:.157+.026*speed,
   praying?0:.19*arc,praying?0:-.044*arc,'YXZ');
  if(layers)drapeLower(upper,shift,praying?0:sin(phase-.72),step,lift);
  neck.rotation.set(praying?.02+.116*bow:.116+.035*speed,.105*sway,0,'YXZ');
  M.skin.color.copy(initialSkin).multiply(tone);
  M.nail.color.copy(M.skin.color).lerp(nailTint,.32);
  prayerPose.p.set(0,.264+.008*breath+.022*bow,.279+.014*bow);
  prayerPose.q.setFromAxisAngle(V(1,0,0),-.19-.06*bow);
  if(!male)prayerPose.p.y-=.032;
  beads?.(praying&&layers,prayerPose,t,bow);
  broom.stalk.visible=broom.tuft.visible=brushShade.visible=!praying;
  if(!praying){
   tip.set(.09+.458*arc,0,.553+.086*speed*speed);
   axis.set(-.18+.056*arc+shift,1.20-sink,.326+.012*step).sub(tip).normalize();
   broom.move(tip,axis,speed);brushShade.position.set(tip.x,.003,tip.z);
   inverse.copy(upper.quaternion).invert();
   shaft.q.copy(inverse).multiply(broom.stalk.quaternion);
  }
  arms.forEach((update,i)=>{
   if(!praying)shaft.p.copy(tip).addScaledVector(axis,i===0?1.259:.925).sub(upper.position).applyQuaternion(inverse);
   update(praying,prayerPose,shaft,speed*(praying?0:1));
  });
  fit(arms,layers,shoes);
 }};
}

export function createMonk(scene){
 const pivot=group(scene),library=[];
 const worldScale=.25;
 pivot.scale.setScalar(worldScale);
 pivot.visible=false;
 return {root:pivot,show(mode,male,t,head,yaw,pitch,zoom,aspect,camera,tone,layers=true){
  const item=library[+male]??=figure(male);
  if(!item.base.parent)pivot.add(item.base);
  for(const entry of library)if(entry)entry.base.visible=entry===item;
  const heightScale=male?1.068:1;
  item.base.scale.setScalar(heightScale);
  item.base.position.set(0,-.824*heightScale,0);
  pivot.visible=true;
  pivot.quaternion.setFromEuler(new T.Euler(pitch*PI/180,yaw*PI/180,0,'YXZ'));
  const distance=1.19;
  const wide=mode==='sweep';
  const span=Math.max((wide?2.13:1.90)*heightScale,(wide?1.95:1.03)*heightScale/aspect)*worldScale*85/zoom;
  const focus=Math.max(0,1-85/zoom)*.208*heightScale;
  pivot.position.set(0,(wide?.015:0)-focus*Math.max(.05,Math.cos(pitch*PI/180)), -distance);
  camera.fov=2*Math.atan(span/(2*distance))*180/PI;
  item.pose(mode,t,tone,layers);
  item.anchor.getWorldPosition(head.position);item.anchor.getWorldQuaternion(head.quaternion);
  head.scale.setScalar(worldScale);
 }};
}

