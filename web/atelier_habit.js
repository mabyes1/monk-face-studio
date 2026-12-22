// Soft cross-collared habit, lined cuffs and wooden prayer beads.
import * as T from 'three';
const {PI,sin,cos}=Math, tau=PI*2, {lerp,smoothstep:smooth}=T.MathUtils;
const V=(...v)=>new T.Vector3(...v);

export function habit(skirt,coat,M,{surface,cord}){
 function lower(a,t,offset,p){
  const fullness=.228-.072*t+.012*sin(t*PI)+.014*smooth(t,.68,.88)-.010*smooth(t,.87,.95);
  const flutes=(.012-.008*t)*(.63*cos(11*a+1.2*t)+.32*sin(19*a-.8*t)+.27*cos(10*a+3*t));
  const fold=flutes*(1-.6*t)+.003*sin(7*a+2*t)+offset;
  p.set((fullness+fold)*sin(a),.099+.865*t+.005*sin(8*a)*(1-t),(.773*fullness+fold)*cos(a)-.008);
 }
 surface(skirt,M.plain,160,60,(u,t,p)=>lower((u-.5)*tau,t,0,p));
 for(const [a,b,m] of [[.002,.032,M.hem],[.032,.035,M.pipe],[.041,.043,M.lining]]){
  surface(skirt,m,160,3,(u,t,p)=>lower((u-.5)*tau,lerp(a,b,t),.0017,p));
 }
 // Front panel hangs from the crossing, without the red patchwork or metal belt.
 surface(skirt,M.hem,32,58,(u,t,p)=>lower(-.73+.23*t+u*.74,t,.0038,p));
 surface(skirt,M.pipe,3,58,(u,t,p)=>lower(-.73+.23*t+u*.017,t,.0048,p));
 const chest=(a,h,extra,p)=>{
  const t=smooth(h,-.066,.315),yoke=smooth(h,.308,.457);
  const waist=.013*Math.exp(-(((h-.028)/.10)**2));
  const fall=Math.exp(-(((h-.079)/.091)**2));
  const fold=(.002*sin(9*a-h*5)+.0019*cos(12*a+14*h)+.0012*cos(42*h+5*sin(a))+
     fall*(.0024*cos(88*h+6*sin(a))+.0022*sin(18*a-9*h)))*(1-.97*yoke);
  const x=.158+.041*t-.132*Math.pow(yoke,1.35)-waist;
  const ease=.014*Math.exp(-(((h-.261)/.104)**2))*smooth(cos(a),0,.88);
  const z=.125+.008*t-.061*yoke-.37*waist+ease;
  p.set((x+fold+extra)*sin(a),h,(z+fold+extra)*cos(a));
 };
 // One uninterrupted shoulder line. Stop the upper edge below the white facing.
 const neckline=a=>.471-.023*cos(a)-.006*Math.pow(Math.max(0,cos(a)),4);
 surface(coat,M.plain,176,72,(u,t,p)=>{
  const a=(u-.5)*tau;
  chest(a,lerp(-.070,neckline(a)-.004,t),0,p);
 });
 // Standing collar folds inward at the edge, with a second, narrower piping line.
 const stand=(mat,low,high,offset)=>surface(coat,mat,160,12,(u,t,p)=>{
  const a=(u-.5)*tau,v=lerp(low,high,t),h=neckline(a)-v*.074;
  chest(a,h,.004+offset+.002*sin(PI*v),p);
 });
 stand(M.lining,0,.405,0);stand(M.hem,.39,.82,.001);
 // Doubled-over, closed edge of the white linen facing.
 surface(coat,M.lining,160,8,(u,t,p)=>{
  const a=(u-.5)*tau;
  chest(a,neckline(a)+.0018*sin(PI*t)-.004*t,.004-.012*t,p);
 });
 // Full-length outer lapel with a tapered white facing. Hide the shorter
 // facing under the crossing rather than leaving a bright cut edge.
 for(const side of [-1,1]){
  const lapel=(mat,left,right,dist)=>surface(coat,mat,10,100,(u,t,p)=>{
   const v=lerp(left,right,u),outer=side===1;
   const travel=t*(outer?1.0:.43);
   const facing=v<0?v*(1-smooth(travel,.26,.59)):v;
   const a=side*(1.28*((1-travel)**9)+.50-1.90*travel+.43*travel*travel+facing*.30);
   const h=lerp(.475,-.051,travel)-.016*facing;
   const fade=smooth(travel,0,.105)*(outer?1-.54*smooth(t,.4,.94):1-smooth(t,.66,.82));
   const depth=-.003+(.014+(outer?.009:0)+dist+.002*cos(facing*3.5))*fade;
   chest(a,h,depth,p);
  });
  lapel(M.lining,-.66,-.02,.002);
  lapel(M.hem,-.045,.61,.004);
  lapel(M.pipe,.603,.678,.005);
  lapel(M.seam,.49,.52,.005);
 }
 // A narrow cloth sash with two tucked edges.
 for(const [m,a,b,r] of [[M.hem,0,1,0],[M.pipe,.07,.107,.001],[M.seam,.91,.95,.001]]){
  surface(skirt,m,126,9,(u,t,p)=>{
   const v=lerp(a,b,t),q=tau*u,fold=.003*sin(PI*v)+.001*sin(10*v+sin(q));
   p.set((.178+fold+r)*sin(q),.878+.087*v-.007*cos(q),(.153+fold+r)*cos(q));
  });
 }
 surface(skirt,M.hem,126,4,(u,t,p)=>{
  const a=u*tau;
  p.set(lerp(.177,.11,t)*sin(a),.965-.007*cos(a)-.013*t,lerp(.153,.085,t)*cos(a));
 });
 // The same woven facing folds back under the knot and hangs under gravity.
 for(const [side,len] of [[-1,.266],[1,.212]]){
  const ribbon=(m,left,right,raise)=>surface(skirt,m,9,42,(u,t,p)=>{
   const v=lerp(left,right,u);
   const angle=-.69+side*(.065+.17*t)+(v-.5)*.254;
   const h=.927-len*t-.012*v*side;
   lower(angle,(h-.099)/.865,.011+.003*sin(6*v+3*t)+raise,p);
   p.z+=.019+.008*t+.006*sin(5*t+v)+.012*(1-smooth(t,0,.4));
  });
  ribbon(M.hem,0,1,0);ribbon(M.pipe,.08,.14,.001);ribbon(M.seam,.19,.22,.001);
 }
 const knot=[[-.14,.931,.121],[-.16,.935,.113],[-.147,.946,.122],[-.111,.921,.141],[-.08,.913,.153],[-.079,.924,.158],[-.108,.934,.15],[-.131,.92,.137]].map(a=>V(...a));
 cord(skirt,M.hem,knot,.007,true);
 cord(skirt,M.pipe,[V(-.114,.911,.144),V(-.122,.924,.154),V(-.117,.942,.143)],.004);
 for(const h of [.093,.142]){
  const p=V();chest(-.52,h,.012,p);
  const loop=[V(-.024,0,-.014),V(-.007,.004,-.002),V(.006,0,.003),V(-.007,-.004,-.002),V(-.024,0,-.014)];
  cord(coat,M.pipe,loop.map(v=>v.add(p)),.0019);
 }
}

export function rosary(parent,M,{cord,piece}){
 const obj=new T.Group();parent.add(obj);
 const points=[[-.026,.086,.010],[-.015,.099,.029],[.002,.101,.033],[.017,.086,.032],
 [.037,.028,.048],[.024,-.083,.082],[.011,-.19,.070],[-.012,-.217,.064],
 [-.035,-.185,.072],[-.044,-.068,.079],[-.045,.022,.044]].map(p=>V(...p));
 const path=new T.CatmullRomCurve3(points,true);
 const N=41;
 cord(obj,M.wood,points,.0015,true);
 const bead=new T.InstancedMesh(new T.SphereGeometry(.0075,18,14),M.wood,N);
 const matrix=new T.Matrix4();
 for(let i=0;i<N;i++){
  const p=path.getPointAt(i/N);
  bead.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z));
  bead.setColorAt(i,new T.Color(i%10===1?0xffda89:0xffffff).multiplyScalar(.77+.32*sin(4*i)**2));
 }
 bead.castShadow=true;bead.receiveShadow=true;obj.add(bead);
 const pendant=piece(obj,new T.SphereGeometry(.012,18,14),M.wood);
 pendant.position.set(-.012,-.232,.064);
 for(let i=0;i<9;i++){
  const u=(i-4)*.002;
  cord(obj,M.pipe,[V(-.012,-.236,.064),V(-.012+u,-.265,.065),V(-.016+1.3*u,-.30,.074)],.0017);
 }
 return (active,pose,t,bow)=>{
  obj.visible=active;
  if(!active)return;
  obj.position.copy(pose.p);obj.rotation.set(-.022-.125*bow,.026*sin(2*t),.045*sin(1.4*t));
 };
}
