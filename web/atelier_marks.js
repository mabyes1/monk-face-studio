import * as T from 'three';

// The scalp has a UV seam at the midline. Evaluate the pattern in rest-space
// millimetres on each side of the seam so the centre column stays continuous.
export const markLayout={centerZ:19,spacing:19,radius:4.35};
const sat=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
const mix=(x,y,t)=>x+(y-x)*t;
function tone(data,i,x,z){
 const {centerZ,spacing,radius}=markLayout;
 const row=Math.round((z-centerZ)/spacing),col=Math.round(x/spacing);
 if(Math.abs(row)>1||Math.abs(col)>1)return;
 const seed=col*11.7+row*3.4;
 const dx=x-col*spacing-.33*Math.sin(seed),dz=(z-centerZ-row*spacing-.29*Math.cos(seed))*(1.05+.068*row);
 const a=Math.atan2(dz,dx);
 const r=Math.hypot(dx,dz)/radius+.033*Math.sin(3*a+seed)+.024*Math.cos(5*a-seed);
 if(r>1.6)return;
 // Slightly lighter healed centre with a warm, feathered border.
 const core=1-ease((r-.54)/.36),rim=Math.exp(-(((r-.88)/.23)**2));
 const pigment=(.83+.045*Math.cos(seed))*(1-ease((r-.8)/.60));
 const hue=[.74,.58,.51];
 for(let c=0;c<3;c++){
  const v=data[i+c];
  data[i+c]=mix(v,v*hue[c]*(1-.095*rim)+core*(c===0?10:13),pigment);
 }
}
export function markedSkin(base,geom){
 const {position:p,uv}=geom.attributes,indices=geom.index.array;
 const canvas=document.createElement('canvas'),w=canvas.width=base.image.width,h=canvas.height=base.image.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(base.image,0,0);
 const pixels=ctx.getImageData(0,0,w,h);
 // Competing edge samples choose the nearest triangle. Always read the
 // original skin colour, even when filling outside an island for filtering.
 const best=new Float32Array(w*h).fill(-10);
 const original=new Uint32Array(pixels.data.buffer).slice();
 const output=new Uint32Array(pixels.data.buffer);
 for(let k=0;k<indices.length;k+=3){
  const i=indices[k],j=indices[k+1],l=indices[k+2];
  if(p.getY(i)<.072||Math.abs(p.getX(i))>.045||Math.abs(p.getZ(i)-.019)>.048)continue;
  const x=uv.getX(i)*w-.5,y=uv.getY(i)*h-.5;
  const bx=uv.getX(j)*w-.5,by=uv.getY(j)*h-.5,cx=uv.getX(l)*w-.5,cy=uv.getY(l)*h-.5;
  const dx=bx-x,dy=by-y,ex=cx-x,ey=cy-y,det=dx*ey-ex*dy;
  if(Math.abs(det)<1e-6)continue;
  const x1=Math.min(w-1,Math.ceil(Math.max(x,bx,cx))+2),y1=Math.min(h-1,Math.ceil(Math.max(y,by,cy))+2);
  for(let v=Math.max(0,Math.floor(Math.min(y,by,cy))-2);v<=y1;v++)
   for(let u=Math.max(0,Math.floor(Math.min(x,bx,cx))-2);u<=x1;u++){
    const b=((u-x)*ey-(v-y)*ex)/det,c=((v-y)*dx-(u-x)*dy)/det,a=1-b-c;
    const inside=Math.min(a,b,c),slot=v*w+u;
    if(inside<-.37||inside<=best[slot])continue;
    if(best[slot]>-10)output[slot]=original[slot];
    best[slot]=inside;
    const mm=axis=>1000*(a*p.array[i*3+axis]+b*p.array[j*3+axis]+c*p.array[l*3+axis]);
    tone(pixels.data,4*slot,mm(0),mm(2));
   }
 }
 ctx.putImageData(pixels,0,0);
 const texture=new T.CanvasTexture(canvas);
 texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 return texture;
}
