import * as T from 'three';
const tau=2*Math.PI,cos=Math.cos,sin=Math.sin,V=(...a)=>new T.Vector3(...a);
const mix=(a,b,t)=>a+(b-a)*t;
function interp(rows,u){
 const x=u*(rows.length-1),i=Math.floor(x),s=x-i;
 return rows[0].map((_,j)=>{
  const f=k=>rows[Math.max(0,Math.min(i+k,rows.length-1))][j];
  const a=f(-1),b=f(0),c=f(1),d=f(2);
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
 });
}
// Tileable fabric fields. Evaluate the weave once, then use its gradient for
// tangent-space normals and its valleys for occlusion and roughness variation.
const cloths=new Map();
function fabricMaps(kind){
 if(cloths.has(kind))return cloths.get(kind);
 const n=512,len=n*n,h=new Float32Array(len);
 const albedo=new Uint8Array(len*4), normals=new Uint8Array(len*4),surface=new Uint8Array(len*4);
 let seed=11327;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const byte=x=>Math.max(0,Math.min(255,Math.round(255*x)));
 const knit=kind==='knit',hide=kind==='leather',twill=kind==='twill';
 const noiseField=Array.from({length:6},(_,i)=>Float32Array.from({length:(4<<i)**2},()=>rand()-.5));
 function noise(x,y,o){
  const size=4<<o,field=noiseField[o],a=x*size,b=y*size,i=Math.floor(a),j=Math.floor(b);
  const at=(u,v)=>field[(v&(size-1))*size+(u&(size-1))];
  const ease=t=>t*t*(3.-2.*t),s=ease(a-i),t=ease(b-j);
  return mix(mix(at(i,j),at(i+1,j),s),mix(at(i,j+1),at(i+1,j+1),s),t);
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,u=x/n,v=y/n;
  const grain=noise(u,v,5),fuzz=rand()-.5;
  const cloud=noise(u,v,0)+.66*noise(u,v,1)+.49*noise(u,v,2)+.37*noise(u,v,3);
  const lint=noise(u+v,v,4)+.55*noise(u-v,v,5);
  let z,shade,rough;
  if(knit){
   const a=16*u+.042*cloud,b=20*v+.036*cloud;
   const k=a-Math.floor(a)-.5;
   const rib=.5+.5*cos(tau*k);
   const yarn=b-1.3*Math.abs(k)+.06*sin(2*tau*k);
   const twist=.5+.5*cos(yarn*tau);
   z=.72*rib+.29*twist+.058*sin(tau*(7*a+2*b))+.084*grain+.074*fuzz;
   shade=.50+.35*rib+.132*twist+.06*cloud+.13*fuzz;
   rough=.93-.14*z+.09*fuzz;
  }else if(twill){
   const a=u*96+.08*cloud,b=v*96+.08*cloud;
   const twillPhase=cos((a-b)*tau/3);
   z=.23*twillPhase+.144*mix(sin(tau*a),cos(tau*b),.5+.48*twillPhase)+.075*grain+.13*fuzz;
   shade=.815+.26*z+.10*cloud+.07*fuzz;
   rough=.84-.15*z+.11*grain;
  }else if(hide){
   const cells=Math.abs(noise(u,v,3)+grain*.32);
   z=.45*cells+.17*grain+.035*fuzz;
   shade=.75+.38*z+.13*cloud;
   rough=.49+.15*grain-.21*z;
  }else{
   z=.21*lint+.13*grain+.46*fuzz+.1*cloud;
   shade=.8+.18*cloud+.14*lint+.29*fuzz;
   rough=.89+.14*fuzz-.09*cloud;
  }
  h[i]=z;
  albedo.set([byte(shade),byte(shade),byte(shade),255],i*4);
  surface.set([byte(.85+.15*z),byte(rough),0,255],i*4);
 }
 const at=(x,y)=>h[(y&(n-1))*n+(x&(n-1))];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1);
  const dz=knit?.41:twill?1.2:1.55,inv=.5/Math.hypot(dx,dy,dz);
  normals.set([byte(.5+dx*inv),byte(.5+dy*inv),byte(.5+dz*inv),255],4*(y*n+x));
 }
 function map(bytes){
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=8;
  tex.repeat.set(knit?7:hide?6:5,knit?1.3:1.6);
  tex.needsUpdate=true;return tex;
 }
 const maps={map:map(albedo),normalMap:map(normals),roughnessMap:map(surface)};
 maps.aoMap=maps.roughnessMap;
 cloths.set(kind,maps);return maps;
}
function fabric(color,kind='felt',yRepeat=null){
 const hide=kind==='leather',knit=kind==='knit',felt=kind==='felt';
 const m=new T.MeshPhysicalMaterial({
  ...fabricMaps(kind),color,side:T.DoubleSide,metalness:0,roughness:1,
  normalScale:new T.Vector2().setScalar(knit?.86:hide?.58:felt?.82:.59),
  sheen:hide?.08:knit?.61:felt?.54:.26,
  sheenColor:new T.Color(color).lerp(new T.Color(0xffead5),hide?.025:felt?.11:.08),
  sheenRoughness:knit?.74:felt?.68:.56,aoMapIntensity:.64,
  clearcoat:hide?.16:0,clearcoatRoughness:.45,
  specularIntensity:hide?.83:.39
 });
 if(yRepeat!==null){
  for(const key of ['map','normalMap','roughnessMap']){
   const t=m[key].clone();t.repeat.y=yRepeat;t.needsUpdate=true;m[key]=t;
  }
  m.aoMap=m.roughnessMap;
 }
 return m;
}

export function hatModel(id){
 const obj=new T.Group();obj.scale.setScalar(.001);
 const mat=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const gold=mat(0xf2c87d,.24,.94),ebony=fabric(0x211c20,'leather',.35),thread=mat(0xd9bd8f,.7),black=mat(0x0f0c0e);
 gold.envMapIntensity=1.8;
 const stitchSets=new Map();
 function stitch(fn,count,color,r=.22){
  if(!stitchSets.has(color))stitchSets.set(color,[]);
  for(let i=0;i<count;i++){
   const a=fn((i+.12)/count),b=fn((i+.88)/count);
   const along=b.clone().sub(a),rot=new T.Quaternion().setFromUnitVectors(V(1,0,0),along.clone().normalize());
   stitchSets.get(color).push(new T.Matrix4().compose(a.lerp(b,.5),rot,V(along.length()*.5,r,r)));
  }
 }
 function mesh(geo,m){
  const o=new T.Mesh(geo,m);o.castShadow=true;o.receiveShadow=true;obj.add(o);return o;
 }
 function ellipsoid(p,d,m){
  const o=mesh(new T.SphereGeometry(1,24,16),m);o.scale.set(...d);o.position.copy(p);return o;
 }
 function patch(f,m,nu=128,nv=40,closed=true){
  const p=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const u=i/nu,v=j/nv;
   p.push(...f(u,v).toArray());uv.push(u,v);
   if(i&&j){let k=j*(nu+1)+i;idx.push(k-nu-2,k-nu-1,k,k-nu-2,k,k-1)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  if(closed){
   const a=g.attributes.normal;
   for(let j=0;j<=nv;j++){
    const i=j*(nu+1),n=V().fromBufferAttribute(a,i).add(V().fromBufferAttribute(a,i+nu)).normalize();
    a.setXYZ(i,n.x,n.y,n.z);a.setXYZ(i+nu,n.x,n.y,n.z);
   }
  }
  return mesh(g,m);
 }
 function cord(f,r,m,n=72,loop=false){
  const points=Array.from({length:n+(loop?0:1)},(_,i)=>f(i/n));
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,loop),n*2,r,6,loop),m);
 }
 const ring=(f,r,m)=>cord(f,r,m,100,true);

 const crown=(rows,m,custom=null,nu=160,nv=56)=>{
  const fn=(u,v)=>{
   const t=tau*u,[rx,rz,y,lean,shift=0,offset=-14,tilt=0]=interp(rows,v);
   const p=V(rx*sin(t)+shift,y+lean*cos(t)+tilt*sin(t),rz*cos(t)+offset);
   if(custom)custom(p,t,v);
   return p;
  };
  patch(fn,m,nu,nv);return fn;
 };
 const rolled=(rx,rz,y,lean,height,m)=>{
  const f=(u,v)=>V(rx*sin(tau*u),y+lean*cos(tau*u)+height*v,rz*cos(tau*u)-14);
  patch(f,m,144,6);
  for(const v of [0,1])ring(u=>f(u,v),1.2,m);
  return f;
 };
 function disk(p,n,r,m){
  const o=ellipsoid(p,[r,r,.65],m);o.quaternion.setFromUnitVectors(V(0,0,1),n.clone().normalize());
 }
 function eyelet(p,n,r=2.25){
  n.normalize();disk(p,n,r,black);
  const o=mesh(new T.TorusGeometry(r,.56,8,24),gold);o.position.copy(p);o.quaternion.setFromUnitVectors(V(0,0,1),n);
 }
 // The underside meets the head instead of leaving a see-through brim.
 const [rz,y,lean,rx]=[[95,18,39,78],[99,19,39,81],[102,14,40,83],[99,18,36,84],[98,21,34,82]][id];
 crown([[65,79,y+4,lean],[rx,rz,y,lean],[rx+5,rz+5,y+7,lean]],ebony,
  id===2?(p,t)=>{p.y+=8*Math.exp(-(((cos(t)+.12)/.32)**2))}:null);
 if(id===0){
  const wine=fabric(0x822039),trim=fabric(0x401523,"leather",.16);
  const cuff=rolled(84,100,18,39,11,trim);
  stitch(t=>cuff(t,.27).add(V(.27*sin(tau*t),0,.27*cos(tau*t))),160,0xa65e59,.28);
  const body=crown([[81,99,26,39,0,-14,0],[92,108,28,37,2,-14,-4],
   [105,114,41,35,9,-13,-10],[111,114,63,31,12,-13,-13],
   [105,106,88,25,11,-16,-14],[83,85,113,16,7,-17,-8],
   [51,57,130,9,1,-19,-5],[25,28,136,5,-6,-20,-2],[0,0,137,0,-10,-20,0]],wine,
   (p,t,v)=>{const w=sin(v*Math.PI);p.y+=w*(2.4*sin(7*t+v*5)+2.3*sin(4*t));p.x+=w*sin(t*9+v*3)*2.3});
  cord(t=>V(-10-2*t,136+8*t,-20-2*t),2.4,wine,8);
  const pin=body(.093,.39),normal=V(.5,.22,.84).normalize(),ax=V(.86,0,-.51),ay=normal.clone().cross(ax);
  const point=(x,y,z=2)=>pin.clone().addScaledVector(ax,x).addScaledVector(ay,y).addScaledVector(normal,z);
  for(let i=0;i<6;i++){
   const angle=i*tau/6;
   ring(t=>{const rad=5.8+4.7*cos(t*tau),q=angle+.42*sin(t*tau);return point(rad*cos(q),rad*sin(q),3.6)},.82,gold);
  }
  ellipsoid(point(0,0,5),[3.25,3.25,3.25],new T.MeshPhysicalMaterial({color:0xffefd4,roughness:.21,clearcoat:.7,iridescence:.25}));
 }else if(id===1){
  const cloth=fabric(0x263d61,'twill'),seam=mat(0x344562),ink=mat(0x132340);
  const dome=crown([[84,102,18,39],[86,104,31,37],[85,104,54,31],[80,99,78,26],[70,87,100,18],[52,66,120,11],[28,36,133,5],[0,0,137,0]],cloth,
   (p,t,v)=>{const a=1.25*sin(Math.PI*v)*cos(t*6);p.x+=sin(t)*a;p.z+=cos(t)*a});
  ring(u=>dome(u,.02),1.35,ink);
  stitch(u=>dome(u,.065),170,0x7587a5,.27);
  for(let i=0;i<6;i++){
   cord(v=>dome((i+.5)/6,.01+v*.957),.77,seam);
   for(const off of [-.004,.004])stitch(v=>dome((i+.5)/6+off,.035+v*.87),42,0x6b809a,.26);
   if(i===0)continue;
   const q=dome(i/6,.61);eyelet(q,V(q.x,q.y-45,q.z+14));
  }
  ellipsoid(V(0,137,-14),[6,3.3,6],ink);
  function visor(u,v){
   const x=2*u-1,t=x*1.17;
   return V(85*sin(t)*(1+.12*v),21+39*cos(t)-v*(16+7*x*x)*(1-x**8)+2*sin(v*Math.PI),101*cos(t)-14+v*(63-22*x*x-35*x**8));
  }
  patch(visor,fabric(0x263d61,"twill",.64),96,26,false);
  patch((u,v)=>visor(1-u,v).add(V(0,-2.2,0)),ink,96,26,false);
  cord(t=>visor(t,1).add(V(0,-1,0)),1.55,ink);
  for(const v of [.69,.77,.85,.93])stitch(t=>visor(t,v).add(V(0,.16,0)),55,0x7283a1,.24);
  for(const u of [0,1])cord(t=>visor(u,t).add(V(0,-1,0)),1.2,ink,12);
  // Stitched mountain motif.
  const emblem=(x,y)=>{
   let lo=0,hi=.75,u=0;
   for(let j=0;j<14;j++){
    const v=(lo+hi)/2;
    u=Math.asin(x/dome(.25,v).x)/tau;
    if(dome(u,v).y<y)lo=v;else hi=v;
   }
   return dome(u,lo).add(V(0,.3,.8));
  };
  for(const [x0,y0,x1,y1] of [[-15,79,-4,100],[-4,100,7,79],[-1,79,8,95],[8,95,16,79]])
  {
   cord(t=>emblem(mix(x0,x1,t),mix(y0,y1,t)),1.46,thread,14);
   for(let i=0;i<27;i++){
    const x=mix(x0,x1,i/26),y=mix(y0,y1,i/26);
    stitch(t=>emblem(x+(t-.5)*3.55,y-(t-.5)*(x1-x0)*.14).add(V(0,.38,1.05)),1,0xffdeb1,.29);
   }
  }
 }else if(id===2){
  const wool=fabric(0x3b5b50,'knit',1.95),band=fabric(0x567a69,'knit',.84);
  const rib=(p,t,v)=>{
   const r=.83*cos(t*112)*sin(v*Math.PI);
   p.x+=sin(t)*r;p.z+=cos(t)*r;
   // Curve the cuff over the ear helix. Fade to zero well before the crown.
   const ear=Math.exp(-(((cos(t)+.12)/.32)**2))*(1-T.MathUtils.smoothstep(p.y,9,63));
   p.y+=ear*8;p.x+=2.6*sin(t)*ear;
  };
  crown([[85,107,17,39],[88,107,52,33],[86,104,77,27],[78,95,104,19],[61,74,128,12],[38,51,144,5,-3,-21],[18,28,148,1,-7,-24],[0,0,147,0,-9,-25]],wool,
   (p,t,v)=>{rib(p,t,v);p.y+=sin(v*Math.PI)*3.1*sin(t*5+v*7)},336,68);
  const f=crown([[84,105,18,40],[91,112,10,40],[94,113,19,39],[94,112,42,36],[92,111,54,34],[88,108,56,34]],band,rib,384,24);
  ring(u=>f(u,.83),1.15,wool);
  const label=fabric(0xb37d50,"leather",.9);
  const tag=(u,v)=>{const a=.52+(u-.5)*.31;return V(96*sin(a),58+(v-.5)*18-6*(u-.5),115*cos(a)-14)};
  patch(tag,label,32,3,false);
  for(const h of [.11,.89])stitch(t=>tag(.07+.86*t,h),10,0xefd1a8,.3);
  for(const u of [.07,.93])stitch(t=>tag(u,.12+.76*t),6,0xefd1a8,.3);
  for(let i=0;i<3;i++)cord(t=>tag(.38+.12*i+.11*t,.29+.40*t),.8,ebony,10);
 }else{
  const bucket=id===3;
  const body=fabric(bucket?0xbfa67e:0x423739,bucket?'twill':'felt'),edge=mat(bucket?0x88664a:0x251e24,.68);
  const f=crown(bucket?[[90,108,18,36],[92,109,40,32],[89,106,74,22],[77,92,110,9],[73,87,122,5],[64,79,127,3],[0,0,131,0]]:
   [[88,105,21,34],[89,106,52,30],[86,100,97,20],[79,92,121,13],[72,85,137,8],[62,75,140,6],[46,59,128,3],[24,39,126,1],[0,0,127,0]],body,
   (p,t,v)=>{if(!bucket){const d=sin(v*Math.PI)*Math.exp(-(((Math.abs(sin(t))-.54)/.29)**2))*Math.max(0,cos(t))*18;p.z-=d;p.x-=sin(t)*d*.62}else {const f=sin(6*t+v*4)*sin(v*Math.PI);p.y+=1.4*f;p.x+=1.7*sin(t)*f;p.z+=1.3*cos(t)*f;}});
  const brim=(u,v)=>{
   const a=tau*u,c=cos(a),s=sin(a),w=bucket?41:61;
   return V((89+w*v)*s,(bucket?25:32)+(bucket?32:24)*c+v*(bucket?-24+3*cos(4*a)+2*sin(a*3):4-18*c+7*sin(a*2))+v*v*(bucket?0:6),(106+w*v)*c-14);
  };
  patch(brim,body,192,24);
  patch((u,v)=>brim(1-u,v).add(V(0,-2.3,0)),body,192,16);
  ring(u=>brim(u,1).add(V(0,-1.1,0)),1.7,edge);
  stitch(u=>brim(u,.945).add(V(0,.15,0)),225,bucket?0x775943:0x867163,.27);
  if(bucket){
   const band=rolled(93.7,111.4,27,31,15,fabric(0x826446,"twill",.2));
   for(const h of [.16,.84])stitch(u=>band(u,h),160,0xefcca1,.34);
   for(let j=1;j<8;j++)stitch(u=>brim(u,j/8).add(V(0,.05,0)),185+j*5,0x866743,.36);
   for(const v of [.09,.66])ring(u=>f(u,v),.88,edge);
   for(const i of [-1,1])for(const u of [.17,.202]){
    const q=f(i*u,.37);eyelet(q,V(q.x,14,q.z+14),2.65);
   }
  }else{
   const ribbon=rolled(91,108,34,24,21,fabric(0x2a1a1a,"leather",.31));
   ring(u=>ribbon(u,.9),.72,edge);
   for(const h of [.14,.85])stitch(t=>ribbon(t,h),166,0x987865,.23);
   const q=ribbon(.116,.47);eyelet(q,V(q.x,0,q.z+14),6.3);
   disk(q.clone().add(V(.9,0,.95)),V(q.x,0,q.z+14),3.4,gold);
  }
 }
 for(const [color,matrices] of stitchSets){
  const inst=new T.InstancedMesh(new T.SphereGeometry(1,8,5),mat(color,.67),matrices.length);
  matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.receiveShadow=true;obj.add(inst);
 }
 return {obj};
}

