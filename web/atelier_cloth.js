import * as T from 'three';
// UV0 follows the brocade artwork. UV1 is measured in 18 cm fabric swatches
// so stitching, hems, sleeves and large panels share a single thread scale.
let cotton;
function cottonMaps(){
 if(cotton)return cotton;
 const n=512,N=n*n,height=new Float32Array(N);
 const albedo=new Uint8Array(N*4),normal=new Uint8Array(N*4),rough=new Uint8Array(N*4);
 let seed=715;
 const sample=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
 const warp=Float32Array.from({length:n},sample),weft=Float32Array.from({length:n},sample);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x;
  const f=.38*warp[x]+.25*weft[y]+.72*sample();
  const shade=Math.round(237+f*9);
  const weave=Math.sin(1.57*(x+.12*weft[y]))*Math.sin(1.57*(y+.11*warp[x]));
  height[i]=f*.085+.043*weave;
  albedo.set([shade,shade,shade,255],i*4);
  rough.set([255,215+f*25,0,255],i*4);
 }
 const at=(x,y)=>height[((y+n)%n)*n+((x+n)%n)];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1);
  normal.set([128+dx*126,128+dy*126,254,255],4*(y*n+x));
 }
 function texture(bytes){
  const t=new T.DataTexture(bytes,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.channel=1;t.generateMipmaps=true;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;
  return t;
 }
 return cotton={map:texture(albedo),roughnessMap:texture(rough),normalMap:texture(normal)};
}
export function fabricCoordinates(geo,n,m){
 const p=geo.getAttribute('position'),uv=geo.getAttribute('uv');
 const u=new Float32Array(n+1),v=new Float32Array(m+1);
 const distance=(a,b)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b));
 for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
  if(i)u[i]+=distance(k,k-1)/(m+1);
  if(j)v[j]+=distance(k,k-1-n)/(n+1);
 }
 for(let i=1;i<=n;i++)u[i]+=u[i-1];
 for(let j=1;j<=m;j++)v[j]+=v[j-1];
 const metric=uv.clone();
 for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++)metric.setXY(k++,u[i]/.18,v[j]/.18);
 geo.setAttribute('uv1',metric);
}

let brocade;
function brocadeMaps(){
 if(brocade)return brocade;
 // Interlocking lotus medallions and alternating stitched kasaya panels.
 const w=2048,h=1024,c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d',{willReadFrequently:true});
 const line=(x,y,X,Y,color,width=2)=>{
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=width;g.strokeStyle=color;g.stroke();
 };
 function edge(x,y,length,vertical,width){
  g.save();g.translate(x,y);if(vertical)g.rotate(Math.PI/2);
  g.fillStyle='#611828';g.fillRect(0,-width/2,length,width);
  for(const sign of [-1,1]){
   const r=sign*(width/2-3);
   line(0,r,length,r,'#efbf6a',3);
   g.setLineDash([5,3]);line(0,.6*r,length,.6*r,'#e39b4f',1.6);g.setLineDash([]);
  }
  if(width>=40)for(let i=0;i<length;i+=32){
   line(i-16,0,i,-10,'#d89439',2);line(i,-10,i+16,0,'#fedb90',2);
   line(i+16,0,i,10,'#d89439',2);line(i,10,i-16,0,'#fedb90',2);
   g.fillStyle='#e3a253';g.beginPath();g.arc(i,0,3,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 for(let i=0;i<8;i++){
  const x=i*256;
  const silk=g.createLinearGradient(x,0,x+256,0);
  silk.addColorStop(0,'#852429');silk.addColorStop(.5,i%2?'#b43526':'#ab3221');silk.addColorStop(1,'#88211e');
  g.fillStyle=silk;g.fillRect(x,0,256,h);
  for(let j=0;j<8;j++){
   g.save();g.translate(x+128,80+j*124);
   for(let k=0;k<8;k++){
    g.rotate(Math.PI/4);
    g.beginPath();g.moveTo(0,8);g.bezierCurveTo(-22,22,-8,34,0,43);
    g.bezierCurveTo(8,34,22,22,0,8);g.strokeStyle='#bd4a30';g.lineWidth=1.8;g.stroke();
    line(0,15,0,30,'#c65839',1.5);
   }
   g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.fillStyle='#cc6940';g.fill();
   g.restore();
  }
  for(const y of i%2?[235,641]:[404,797])edge(x,y,256,false,22);
 }
 for(let x=0;x<=w;x+=256)edge(x,0,h,true,36);
 for(const y of [26,h-26])edge(0,y,w,false,52);
 const pixels=g.getImageData(0,0,w,h),data=pixels.data;
 const orm=new Uint8Array(data.length);
 let seed=37;
 for(let i=0;i<w*h;i++){
  const j=i*4;
  seed=Math.imul(seed,1664525)+1013904223>>>0;
  const metal=T.MathUtils.smoothstep(data[j+1],121,179);
  const yarn=(seed/4294967296-.5)*6;
  orm[j]=255;orm[j+1]=184-79*metal+yarn;orm[j+2]=metal*198;orm[j+3]=255;
  for(let k=0;k<3;k++)data[j+k]+=yarn;
 }
 g.putImageData(pixels,0,0);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const packed=new T.DataTexture(orm,w,h);packed.flipY=true;
 for(const tex of [map,packed]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 }
 return brocade={map,roughnessMap:packed,metalnessMap:packed,metalness:1,
  roughness:1,sheen:.52,sheenColor:new T.Color(0xe39a64),sheenRoughness:.49};
}
export function vestments(male){
 const weave=cottonMaps();
 function silk(color,detail={}){
  const m=new T.MeshPhysicalMaterial({color,side:T.DoubleSide,roughness:.98,
   ...weave,normalScale:new T.Vector2(.29,.29),sheen:.26,
   sheenColor:new T.Color(color).lerp(new T.Color(0xffe9cb),.05),sheenRoughness:.76,...detail});
  m.name='woven';
  return m;
 }
 if(!male){
  const pipe=silk(0x47586a),lining=silk(0xf6f2fd);
  return {
   plain:silk(0x9bb7bd,{sheen:.39,sheenColor:new T.Color(0xbacfd1),sheenRoughness:.78}),
   trim:silk(0x91adb6),inner:lining,gold:pipe,pipe,lining,
   hem:silk(0x94b0b7),seam:silk(0xd7e4e4),
   shoe:silk(0x36414b)
  };
 }
 const chest={...brocadeMaps()};
 for(const key of ['map','roughnessMap']){
  chest[key]=chest[key].clone();chest[key].repeat.set(1,.58);chest[key].offset.y=.42;chest[key].needsUpdate=true;
 }
 chest.metalnessMap=chest.roughnessMap;
 return {
  chestSilk:silk(0xfff3e1,chest),
  plain:silk(0x674f3d),trim:silk(0x392626),
  inner:silk(0xe4cfae),gold:silk(0xf3b050,{metalness:.5,roughness:.66}),
  scarf:silk(0x91252a),brocade:silk(0xfff3e1,brocadeMaps()),shoe:silk(0x231d20)
 };
}
