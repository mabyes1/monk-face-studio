import * as T from 'three';

// Millimetres in the frame's own coordinates. Keep the bevel and lens
// on the same curved surface so a side view never opens a gap.
export function glasses(){
 const frame=new T.Group();
 frame.name='Optical frame';
 frame.scale.setScalar(.001);
 const acetate=new T.MeshPhysicalMaterial({color:0x17151a,roughness:.29,clearcoat:.45,clearcoatRoughness:.17});
 const metal=new T.MeshStandardMaterial({color:0x635c57,metalness:.85,roughness:.27});
 const pad=new T.MeshPhysicalMaterial({color:0xe6d8c5,transparent:true,opacity:.42,roughness:.33,depthWrite:false});
 const glass=new T.MeshPhysicalMaterial({color:0xaab9c1,transparent:true,opacity:.045,roughness:.105,ior:1.52,
  specularColor:0xadcaff,envMapIntensity:.36,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
 function mesh(geo,mat){
  const obj=new T.Mesh(geo,mat);
  if(mat.transparent)obj.renderOrder=mat===glass?6:5;
  frame.add(obj);return obj;
 }
 const pt=(...args)=>new T.Vector3(...args);
 function tube(points,r,mat=acetate,loop=false){
  const spline=new T.CatmullRomCurve3(points,loop);
  mesh(new T.TubeGeometry(spline,loop?112:points.length*5,r,12,loop),mat);
  return spline;
 }
 const front=(x,y)=>pt(x,y,85-.00315*x*x+.087*y+Math.max(0,10-y)*.49*Math.max(0,1-Math.abs(x)/28));
 tube([front(-8,11),front(-6,12.5),front(0,12.9),front(6,12.5),front(8,11)],.84);
 for(const h of [-1,1]){
  const rim=[[8,11],[11,15],[19,18],[32,19.6],[51,19.5],[63,18.3],[66,16],[66,10],
    [64,-1],[61,-8],[55,-11.7],[44,-13.7],[27,-13.8],[18,-12.4],[13,-8.6],[9,.2]];
  const path=tube(rim.map(([x,y])=>front(h*x,y)),.97,acetate,true);
  const v=[],idx=[],n=112,rows=10;
  for(let i=0;i<=rows;i++){
   const t=i/rows;
   for(let j=0;j<n;j++){
    const edge=path.getPoint(j/n);
    const p=front(T.MathUtils.lerp(37*h,edge.x,t),T.MathUtils.lerp(3,edge.y,t));
    p.z+=.55*(1-t*t)-.2;v.push(...p.toArray());
    const a=i*n+j,b=i*n+(j+1)%n;
    if(i)idx.push(a-n,b-n,b,a-n,b,a);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
  mesh(geo,glass);
  const arm=[[61,17.8,75],[67,16.5,72],[70,16,68],[73,15,53],[76,14.2,24],[77.5,13,-7],[78,11,-24],[77.5,6,-36],[75,-9,-53]];
  const points=arm.map(([x,y,z])=>pt(h*x,y,z));
  tube(points,1.48);
  tube(points.slice(0,4),1.86);
  tube(points.slice(-4),1.98);
  const end=mesh(new T.SphereGeometry(1.98,16,10),acetate);end.position.copy(points.at(-1));
  tube([pt(71.6*h,15.6,62),pt(71.8*h,15.6,60)],1.94,metal);
  tube([front(8.3*h,6),pt(h*10.7,5,80),pt(h*10.2,1,82),pt(h*8.8,.5,81)],.58,metal);
  const nose=mesh(new T.SphereGeometry(1,22,18),pad);
  nose.scale.set(1.25,5.6,3.3);nose.position.set(8*h,.4,81);nose.rotation.set(.38,.5*h,.29*h);
 }
 return frame;
}
