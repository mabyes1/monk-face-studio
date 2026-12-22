import * as T from 'three';

const V=(...v)=>new T.Vector3(...v), Y=V(0,1,0), Z=V(0,0,1);
const {sin,cos,PI}=Math, tau=PI*2;
const {lerp,clamp,smoothstep:smooth}=T.MathUtils;
const group=(parent)=>{const g=new T.Group();parent.add(g);return g};
const standard=(color,more={})=>new T.MeshStandardMaterial({color,roughness:.79,...more});
function piece(parent,geo,mat){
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
  xyz.needsUpdate=true;geo.computeVertexNormals();
 };
 if(fn)obj.updateShape(fn);else obj.frustumCulled=false;
 return obj;
}
function clothMap(pattern){
 const c=document.createElement('canvas');c.width=1024;c.height=512;
 const ctx=c.getContext('2d');
 ctx.fillStyle=pattern?'#a3301c':'#efece6';ctx.fillRect(0,0,c.width,c.height);
 if(pattern){
  const band=(x,y,w,h)=>{
   ctx.fillStyle='#672119';ctx.fillRect(x,y,w,h);
   ctx.strokeStyle='#e59e40';ctx.lineWidth=1.9;ctx.strokeRect(x+2,y+2,w-4,h-4);
  };
  for(let i=0;i<8;i++){
   const x=i*128;
   ctx.fillStyle=i%2?'#a5321b':'#b13c1b';ctx.fillRect(x,0,128,512);
   for(const y of [i%2?133:81,i%2?311:260,i%2?474:429])band(x,y,128,10);
   band(x,0,13,512);
   for(let k=0;k<6;k++){
    const y=50+81*k;
    ctx.strokeStyle='#f6b46442';ctx.lineWidth=1.3;
    for(let petal=0;petal<6;petal++){
     const a=petal*PI/3;
     ctx.beginPath();ctx.ellipse(x+70+8*sin(a),y+8*cos(a),4,9,-a,0,tau);ctx.stroke();
    }
   }
  }
  for(const y of [0,482]){
   ctx.fillStyle='#da8629';ctx.fillRect(0,y,1024,30);
   ctx.fillStyle='#75231a';ctx.fillRect(0,y+5,1024,20);
   ctx.strokeStyle='#f5bc60';ctx.lineWidth=2;
   ctx.beginPath();
   for(let j=0;j<1024;j+=16){ctx.moveTo(j,y+15);ctx.lineTo(j+8,y+9);ctx.lineTo(j+16,y+15);ctx.lineTo(j+8,y+21);ctx.closePath()}
   ctx.stroke();
  }
 }
 for(let i=0;i<1024;i+=3){ctx.fillStyle='#3620170d';ctx.fillRect(i,0,1,512)}
 for(let j=0;j<512;j+=3){ctx.fillStyle='#ffd99212';ctx.fillRect(0,j,1024,1)}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
}
function materials(male){
 const weave=clothMap(false),patch=clothMap(true);
 const cloth=(color,map=weave)=>new T.MeshPhysicalMaterial({color,map,side:T.DoubleSide,
   roughness:.91,sheen:.36,sheenColor:new T.Color(color).multiplyScalar(.55),sheenRoughness:.87,
   bumpMap:map,bumpScale:.00042});
 return {
  plain:cloth(male?0x655448:0x596472),trim:cloth(male?0x352822:0x313440),
  inner:cloth(0xd8c2a0),gold:cloth(0xe29939),scarf:cloth(0xa54426),
  brocade:cloth(male?0xffecbd:0xffe8f0,patch),shoe:cloth(0x251f20),
  cord:standard(0x521e17),wood:standard(0x542319,{roughness:.38}),
  brass:standard(0xe5a244,{roughness:.32,metalness:.61}),
  skin:standard(0xe7ad8e,{roughness:.62}),nail:standard(0xe9b39b,{roughness:.44}),
  bamboo:standard(0x9e602e),straw:standard(0xd9a452,{side:T.DoubleSide}),
  goldStraw:standard(0x9c632a,{side:T.DoubleSide}),lightStraw:standard(0xe4bf74)
 };
}
const pleat=(a,t)=>.54*sin(a*14+.56*sin(6*t+3*a))+.33*sin(23*a+t*3)+.13*cos(a*32-4*t);
function ring(parent,mat,y,rx,rz,thick){
 const pts=Array.from({length:72},(_,i)=>V(rx*sin(tau*i/72),y,rz*cos(tau*i/72)));
 return cord(parent,mat,pts,thick,true);
}
function drape(base,upper,male,M){
 const width=male?1.10:1, hip=male?.166:.157;
 const skirtAt=(a,h,layer,p)=>{
  const t=clamp((h-.114)/.86,0,1);
  const r=(.229-.081*t+.016*sin(t*PI))*width;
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
  const w=lerp(hip,.202*width,chest)-(.137*width)*slope;
  const r=.119+.018*chest-.063*slope;
  const fold=.005*pleat(a,t)+.004*cos(36*h+4*sin(a));
  p.set((w+layer+fold)*sin(a),h,(r+layer+fold)*cos(a));
 }
 surface(upper,M.plain,128,44,(u,t,p)=>shape((u-.5)*tau,lerp(-.072,.457,t),0,p));
 surface(upper,M.brocade,128,46,(u,t,p)=>{
  const a=(u-.5)*tau,side=sin(a);
  const top=.296+.139*side-.024*cos(a);
  shape(a,lerp(-.048,top,t),.015+.005*sin(25*t+3*side),p);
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
   const y=.462-.205*t-.011*v;
   const seam=side>0?.010:.003;
   shape(a,y,pad+seam+.006*(1-t)-.03*smooth(t,.79,1),p);
  });
  strip(M.inner,-.58,.55,.001);strip(M.trim,-.32,.56,.004);strip(M.gold,.40,.47,.005);
 }
 // Over-shoulder stole with gold woven edging.
 for(const [m,l,r] of [[M.scarf,0,1],[M.gold,.04,.105],[M.gold,.91,.98]]){
  surface(upper,m,14,50,(u,t,p)=>{
   const v=lerp(l,r,u),a=lerp(-PI*.48,PI*.54,t);
   p.set((.07+.108*v)*width,.294+(.153-.024*v)*cos(a),(.164-.03*v)*sin(a));
   if(m===M.gold){p.y+=.002*cos(a);p.z+=.002*sin(a)}
  });
 }
 // Soft shoulder crowns bridge the sleeve heads to the collar.
 for(const s of [-1,1]){
  oval(upper,M.plain,V(.149*s*width,.343,0),[.090,.067,.102],0,-s*.35);
 }
 const sash=group(base);sash.position.y=.931;
 surface(sash,M.trim,96,15,(u,t,p)=>{
  const a=tau*u,r=.014*sin(t*PI)+.005*cos(t*11);
  p.set((.196*width+r)*sin(a),.115*(t-.5)-.013*cos(a),(.157+r)*cos(a));
 });
 for(const y of [-.042,.027])ring(sash,M.gold,y-.012,.204*width,.166,.003);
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
 const clasp=group(upper);clasp.position.set(.125*width,.339,.145);
 piece(clasp,new T.TorusGeometry(.026,.004,9,36),M.brass);
 oval(clasp,M.brass,V(0,0,.001),[.012,.012,.007]);
}
function feet(base,M){
 for(const s of [-1,1]){
  const foot=group(base);
  foot.position.set(.132*s,0,.018*s);foot.rotation.y=.14*s;
  rod(foot,M.trim,V(0,.053,0),V(0,.30,0),.052,.081);
  for(let j=0;j<4;j++)ring(foot,M.plain,.073+j*.018,.055+j*.003,.055+j*.003,.004);
  for(const [mat,h,rx,ry,rz] of [[M.shoe,.013,.059,.013,.135],[M.inner,.022,.06,.013,.135],[M.shoe,.047,.06,.031,.13]]){
   oval(foot,mat,V(0,h,.045),[rx,ry,rz]);
  }
  oval(foot,M.shoe,V(0,.065,.016),[.055,.041,.081]);
  cord(foot,M.trim,[V(-.052,.051,.084),V(0,.085,.074),V(.052,.051,.084)],.006);
 }
}
function hand(parent,sign,M,prayer){
 const hand=group(parent),s=sign;
 // Each pair of fingers meets along the inner edge of the palm.
 if(prayer){
  oval(hand,M.skin,V(.018*s,.045,0),[.0187,.059,.043],0,.078*s);
  oval(hand,M.skin,V(.026*s,.008,-.002),[.023,.031,.035]);
  for(let i=0;i<4;i++){
   const z=(i-1.5)*.019;
   const radius=[.0094,.0098,.0092,.008][i],top=[.171,.177,.167,.147][i];
   const a=V(s*(radius+.003),.075,z),b=V(s*radius,.119,z+.002),c=V(s*radius,top,z+.002);
   rod(hand,M.skin,a,b,radius*1.11,radius);
   rod(hand,M.skin,b,c,radius,radius*.84);
   oval(hand,M.skin,b,[radius*1.04,radius*1.08,radius]);
   oval(hand,M.skin,c,[radius*.84,radius*.96,radius*.86]);
   oval(hand,M.nail,c.clone().add(V(s*radius*.79,-.003,0)),[.0015,.008,radius*.63]);
  }
  const line=[V(.026*s,.03,-.018),V(.022*s,.057,-.042),V(.012*s,.091,-.051)];
  cord(hand,M.skin,line,.012);
  oval(hand,M.skin,line[2],[.011,.014,.01]);
  return {hand,wrist:V(s*.026,.002,0)};
 }
 // Curled fingers surround a 23 mm diameter handle. Wrist stays outside.
 oval(hand,M.skin,V(s*.027,0,-.003),[.020,.049,.034]);
 oval(hand,M.skin,V(s*.042,.004,-.016),[.028,.034,.029]);
 for(let j=0;j<4;j++){
  const y=(1.5-j)*.019;
  const line=[V(.035*s,y,.002),V(.021*s,y,.021),V(-.004*s,y,.024),V(-.019*s,y,.012),V(-.019*s,y,-.003)];
  cord(hand,M.skin,line,.0098-j*.00035);
  oval(hand,M.skin,line.at(-1),[.009,.009,.01]);
 }
 cord(hand,M.skin,[V(s*.037,.001,-.028),V(s*.018,.033,-.025),V(-s*.012,.036,-.014),V(-s*.024,.024,.006)],.012);
 oval(hand,M.skin,V(-s*.024,.024,.006),[.012,.012,.012]);
 return {hand,wrist:V(.051*s,.005,-.016)};
}
function sleeves(parent,s,male,M){
 const shoulder=V(s*(male?.196:.178),.36,.004),elbow=V(),wrist=V(),bend=V(),dir=V();
 const barrel=surface(parent,M.plain,44,34);
 const cuff=surface(parent,M.trim,44,6);
 const trim=surface(parent,M.gold,44,2);
 const lining=surface(parent,M.inner,44,5);
 const opening=surface(parent,M.trim,44,6);
 const palm=hand(parent,s,M,true),grip=hand(parent,s,M,false);
 const path=new T.CatmullRomCurve3([shoulder,V(),elbow,V(),wrist]);
 const frames=Array.from({length:35},()=>({p:V(),r:V(),d:V(),tangent:V()}));
 const cross=V(),forward=V(),drop=V(0,-1,0);
 let together=false;
 const gravity=V(),orth=V(),along=V();
 const point=(u,t,p,extra=0,scale=1)=>{
  const f=frames[Math.round(t*34)],a=u*tau;
  const relaxed=smooth(t,.1,.58),flare=smooth(t,.57,.94);
  const taper=smooth(t,0,.2),ripple=.004*sin(a*8+.8*sin(t*10))+.002*sin(a*5+16*t)+.003*cos(t*33+2*cos(a));
  const w=(.077+.006*relaxed+(together?-.017:.005)*flare+ripple+extra)*scale*(.18+.82*Math.sqrt(taper));
  const droop=relaxed*(together?.059:.065);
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
  const a=.288,b=.249,x=(a*a-b*b+len*len)/(2*len),h=Math.sqrt(Math.max(.0005,a*a-x*x));
  bend.set((praying?.95:.60)*s,-1,-.35);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
  elbow.copy(shoulder).addScaledVector(dir,x).addScaledVector(bend,h);
  path.points[1].lerpVectors(shoulder,elbow,.60).x+=.017*s;
  path.points[3].lerpVectors(elbow,wrist,.52);
  path.points[3].z-=.012;
  // Stop well before the palm so the two sleeve openings stay apart.
  const end=praying?.812:.858;
  along.subVectors(wrist,elbow).normalize();
  for(let i=0;i<=34;i++){
   const f=frames[i],t=i/34;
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
   const a=u*tau,f=frames[34];
   return p.copy(wrist).addScaledVector(along,-.049).addScaledVector(f.r,.032*sin(a)).addScaledVector(f.d,.032*cos(a));
  };
  const v=V();
  opening.updateShape((u,t,p)=>rim(u,p,.002).addScaledVector(along,.014).lerp(inner(u,v).addScaledVector(along,-.032),1-t));
  lining.updateShape((u,t,p)=>inner(u,p).addScaledVector(along,.049*t-.034));
  forearm.position.lerpVectors(elbow,wrist,.78);
  forearm.scale.set(.029,wrist.distanceTo(elbow)*.275,.029);
  forearm.quaternion.setFromUnitVectors(Y,along);
 }
 const forearm=oval(parent,M.skin,V(),[1,1,1]);
 return update;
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
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.012,.007,.006,.68*pow(max(0.,1.-dot(q,q)),2.5));}'
 }));
 m.rotation.x=-PI/2;m.position.set(x,.002,z);m.castShadow=m.receiveShadow=false;return m;
}
function figure(male){
 const M=materials(male),base=new T.Group(),upper=group(base);
 upper.position.y=.934;
 const neck=group(upper),anchor=group(neck);
 neck.position.set(0,.438,0);anchor.position.set(0,.142,.035);
 drape(base,upper,male,M);feet(base,M);
 const arms=[-1,1].map(s=>sleeves(upper,s,male,M));
 const broom=strawBroom(base,M),brushShade=shadow(base,0,.6,.45,.18);
 shadow(base,0,.03,1.08,.65);
 for(const s of [-1,1])shadow(base,s*.132,.045+s*.018,.23,.43);
 const prayerPose={p:V(),q:new T.Quaternion()},shaft={p:V(),q:new T.Quaternion()};
 const axis=V(),tip=V(),inverse=new T.Quaternion();
 const nailTint=new T.Color(0xf8cebe),initialSkin=new T.Color(male?0xd69b7d:0xe3ae9a);
 return {base,anchor,pose(mode,t,tone){
  const praying=mode==='pray';
  const breath=sin(tau*t/4.7);
  // A measured inclination, brief stillness at the bottom, then a slower rise.
  const u=(t%6)/6;
  const bow=smooth(u,.13,.36)*(1-smooth(u,.45,.75));
  const phase=t*tau/2.65;
  const arc=sin(phase+.16*sin(phase)),speed=cos(phase);
  const sway=praying?0:arc;
  upper.position.x=.033*sway;
  upper.rotation.set(praying?.012+.13*bow+.004*breath:.162+.028*speed,
   praying?0:.19*arc,praying?0:-.039*arc,'YXZ');
  neck.rotation.set(praying?.02+.116*bow:.116+.035*speed,.105*sway,0,'YXZ');
  M.skin.color.copy(initialSkin).multiply(tone);
  M.nail.color.copy(M.skin.color).lerp(nailTint,.32);
  prayerPose.p.set(0,.264+.008*breath+.022*bow,.279+.014*bow);
  prayerPose.q.setFromAxisAngle(V(1,0,0),-.19-.06*bow);
  broom.stalk.visible=broom.tuft.visible=brushShade.visible=!praying;
  if(!praying){
   tip.set(.09+.458*arc,0,.553+.086*speed*speed);
   axis.set(-.18+.056*arc,1.20,.326).sub(tip).normalize();
   broom.move(tip,axis,speed);brushShade.position.set(tip.x,.003,tip.z);
   inverse.copy(upper.quaternion).invert();
   shaft.q.copy(inverse).multiply(broom.stalk.quaternion);
  }
  arms.forEach((update,i)=>{
   if(!praying)shaft.p.copy(tip).addScaledVector(axis,i===0?1.259:.925).sub(upper.position).applyQuaternion(inverse);
   update(praying,prayerPose,shaft,speed*(praying?0:1));
  });
 }};
}

export function createMonk(scene){
 const pivot=group(scene),library=[];
 const worldScale=.25;
 pivot.scale.setScalar(worldScale);
 pivot.visible=false;
 return {root:pivot,show(mode,male,t,head,yaw,pitch,zoom,aspect,camera,tone){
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
  pivot.position.set(0,(wide?.015:0)-Math.max(0,1-85/zoom)*.167*heightScale,-distance);
  camera.fov=2*Math.atan(span/(2*distance))*180/PI;
  item.pose(mode,t,tone);
  item.anchor.getWorldPosition(head.position);item.anchor.getWorldQuaternion(head.quaternion);
  head.scale.setScalar(worldScale);
 }};
}

