import * as T from 'three';

// Matched contours in mm. Each row runs from the part, over the temple,
// past the ear to the nape. The inner edge is cut out by the front alpha.
const rings=[
 [134, 0,-21, 0,-21, 0,-21, 0,-21, 0,-21, 0,-21, 0,-21],
 [131, 0,4, 13,2, 22,-7, 25,-21, 21,-36, 13,-44, 0,-46],
 [122, 0,36, 26,30, 41,10, 47,-20, 40,-49, 24,-66, 0,-71],
 [105, 0,62, 39,55, 60,24, 69,-18, 58,-64, 36,-89, 0,-96],
 [82, 0,78, 44,70, 72,40, 81,-13, 69,-72, 41,-101, 0,-111],
 [62, 0,81, 46,76, 78,50, 88,-10, 76,-76, 46,-108, 0,-119],
 [39, 0,84, 50,78, 80,54, 93,-8, 81,-76, 50,-111, 0,-123],
 [12, 0,94, 54,79, 82,53, 97,-10, 85,-76, 52,-112, 0,-124],
 [-14,0,106,58,75, 84,44, 99,-15, 87,-77, 54,-111, 0,-122],
 [-40,0,105,59,67, 84,34, 98,-21, 86,-80, 55,-109, 0,-120],
 [-74,0,99, 53,61, 81,27, 96,-29, 86,-83, 55,-110, 0,-121],
 [-110,0,91,50,57, 82,22, 98,-37, 89,-94, 56,-115, 0,-127],
 [-145,0,82,52,56, 82,20, 106,-38,99,-105,61,-127, 0,-137],
 [-173,0,76,56,51, 88,20, 106,-50,101,-114,61,-137,0,-148],
 [-207,0,63,61,44, 91,17, 106,-60,102,-119,64,-144,0,-155],
 [-250,0,53,62,32, 86,3, 98,-66, 92,-122,60,-141,0,-151],
 [-300,0,47,64,23, 80,-8, 91,-62, 81,-112,54,-136,0,-146]
];
function spline(arr,x){
 const i=Math.floor(x),u=x-i,f=j=>arr[Math.min(arr.length-1,Math.max(0,i+j))];
 const a=f(-1),b=f(0),c=f(1),d=f(2);
 return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
}
const cols=rings[0].map((_,i)=>rings.map(r=>r[i]));
const smooth=T.MathUtils.smoothstep;

// Atlas bounds in pixels and end heights in model mm.
const cuts={
 6:[2,814,1243,227,187,627,198,1038,193,-99,1.01],
 7:[3,  6, 402,190,148,542,169, 897,153,-148,1.06],
 8:[3,414, 930,190,133,548,146, 896,143,-269,1.12],
 9:[3,939,1446,188,120,523,146, 893,138,-278,1.0],
10:[1, 14, 333,280,170,771,206,1265,169,-57,1.02],
11:[1,345, 672,284,162,767,194,1266,169,-47,.958],
12:[1,687,1016,281,174,769,209,1264,175,-49,1.04],
13:[2, 17, 375,224,156,627,180,1034,160,-48,.965],
14:[2,395, 804,229,172,628,194,1030,171,-101,1.04]
};
function section(style,x,y,z,t){
 const a=Math.abs(t);
 if(style===5)return [x,y,z];
 const [, , , , , , , , ,hem,volume]=cuts[style];
 const fall=smooth(-y,-20,Math.min(-hem,120));
 const side=smooth(a,.45,2.5);
 let top=0;
 x*=1+(volume-1)*side*smooth(y,-140,10);
 if(style>=10){
  const close=style===13?1:style===11?.8:.2;
  const wave=style===14?3.8:style===12?3.2:style===10?2:1;
  const ridge=Math.sin(t*10+y*.029)*.63+Math.sin(t*16-y*.044)*.37;
  x+=side*(wave*ridge-4*fall)*smooth(130-y,0,70);
  z+=wave*ridge*smooth(130-y,0,60);
  z+=(style===11?10:style===10?6:style===13?-4:4)*smooth(y,50,95)*smooth(z,4,65);
  z+=smooth(a,2.9,5.5)*(close*3+fall*16);
  top=style===13?-4:style===11?11:style===12?8:style===10?5:4;
  if(style===14)x-=fall*15*side;
  const low=1-smooth(y,-30,55);
  if(style!==14){
   const tail=smooth(a,2.3,4.5);
   x-=low*(8+10*tail)*side;
   z+=tail*low*13;
   x-=tail*low*5*side;
   z-=smooth(a,.9,1.7)*(1-smooth(a,2.0,2.7))*Math.exp(-((y-26)**2)/680)*(style===11?14:7);
   z-=low*21*smooth(a,.95,1.85)*(1-smooth(a,2.1,3.1));
  }
  if(style===13)x+=4*side*smooth(y,20,70)*smooth(135-y,0,42);
 }else{
  if(style===6)x-=side*fall*15;
  if(style===7)x+=side*fall*(5*Math.sin(y*.069)-8);
  if(style===8){
   x+=side*(8*Math.sin(y*.054+t*.35)+3*Math.cos(t*6+y*.039));
   z+=5*Math.sin(y*.055+t*3.)*smooth(130-y,0,100);
   top=5;
  }
  if(style===9)x-=side*fall*4;
  if(style===6||style===9)z-=1.5*(1-smooth(a,.88,1.6))*Math.exp(-((y-22)**2)/550);
 }
 return [x,y+top*smooth(y,35,134),z];
}
const mapAtlas=`
    float s=clamp((134.-y)/(134.-hem),0.,1.);
    float shift=(cut==6.?12.:cut==9.?10.:cut==7.?6.:cut==12.?6.:0.);
    float fore=1.-smoothstep(1.,2.45,a);
    float row=mix(rect.x,rect.y,min(1.,s+shift*fore*4.*s*(1.-s)/(134.-hem)));
    float capR=sqrt(max(0.,1.-pow(max(0.,(y-36.)/98.),2.)));
    float u=clamp(a/2.63,0.,1.);
    float sx=sign(t)*capR;
    float fx=1.19;
    if(cut>=10.){
     fx=(cut==11.||cut==13.)?1.38:1.02;
     if(cut==12.)fx=1.1;
     if(cut==14.)fx=1.04;
     fx+=.14*(1.-smoothstep(-50.,1.,y));
    }else if(cut==7.)fx=1.09;
    else if(cut==8.)fx=.998;
    float q=u*fx;
    float projected=q<.62?q:.62+.265*(1.-exp(-3.78*(q-.62)));
    float fcol=rect.z+sx*rect.w*projected;
    float scol=parts.x+capR*parts.y*(a-3.)*.356;
    float bcol=parts.z+sx*parts.w*min(.90,(6.-a)/2.93);
    vec4 front=sampleHair(fcol,row);
    vec4 side=sampleHair(scol,row);
    vec4 back=sampleHair(bcol,row);
    float join=smoothstep(1.48,2.68,a);
    if(cut>=10.&&cut<14.){
      float fade=1.-smoothstep(-25.,28.,y+10.*cos(4.*a));
      if(cut==10.||cut==12.){
       join=mix(join,smoothstep(1.42,2.13,a),fade);
       front.a*=1.-smoothstep(.75,1.5,a)*fade;
      }else{
       join=mix(join,smoothstep(1.13,1.98,a),1.-smoothstep(27.,76.,y));
       front.a*=smoothstep(18.,52.,y);
       if(cut==11.)front.a*=smoothstep(32.,57.,y+6.*cos(5.*a));
      }
    }
    float aft=smoothstep(3.42,4.73,a);
    vec3 w=vec3((1.-join)*(1.-aft),join*(1.-aft),aft)*vec3(front.a,side.a,back.a);
    float alphaSum=w.x+w.y+w.z;
    vec3 hairRGB=(front.rgb*w.x+side.rgb*w.y+back.rgb*w.z)/max(.0001,alphaSum);
    vec4 tex=vec4(hairRGB,alphaSum);
    if(cut==13.){
      float lum=dot(tex.rgb,vec3(.3,.55,.15));
      tex.rgb=mix(tex.rgb,vec3(.18,.137,.128),smoothstep(.21,.60,lum)*.66);
    }
    float cover=max(smoothstep(81.,111.,y),smoothstep(2.5,4.,a)*smoothstep(.013,.17,1.-s));
    if(cut==11.)cover=max(cover,smoothstep(1.8,2.3,a)*smoothstep(5.,33.,y));
    if(cut<10.)cover=max(cover,smoothstep(1.65,2.36,a)*smoothstep(.03,.21,1.-s));
    vec3 darker=sampleHair(parts.z+sx*parts.w*.32,mix(rect.x,rect.y,.32+.28*s)).rgb;
    tex.rgb=mix(tex.rgb,darker,cover*(1.-tex.a));
    tex.a=max(cover,tex.a);
    float alpha=smoothstep(.14,.88,tex.a)*(1.-smoothstep(.98,1.,s));
    if(shortBack>.5 && a>2.5){
      float edgeY=mix(13.,-35.,smoothstep(3.08,4.64,a))-4.*smoothstep(4.73,5.95,a);
      float lock=t*41.+y*.065;
      edgeY+=1.7*sin(lock)+1.2*sin(lock*3.3)+.9*cos(lock*11.);
      alpha*=mix(1.,smoothstep(edgeY-4.,edgeY+4.,y),smoothstep(2.5,2.92,a));
    }
    if(y<hem)discard;
`;


export function silkHair(textures,sun,style,dark=false){
 const [atlas,y0,y1,cx,rx,sx,sw,bx,bw,hem]=cuts[style]??[0,0,1024,268,212,786,209,1282,181,-300];
 const texture=textures[atlas];
 const geom=new T.BufferGeometry(),pt=[],uv=[],idx=[];
 const nx=184,ny=146;
 for(let j=0;j<=ny;j++){
  const row=cols.map(col=>spline(col,j/ny*(rings.length-1)));
  const y=row[0],xs=[],zs=[];
  for(let k=1;k<row.length;k+=2){xs.push(row[k]);zs.push(row[k+1])}
  for(let i=0;i<=nx;i++){
   const t=(i/nx-.5)*12,a=Math.abs(t),h=Math.sign(t);
   const cap=1-smooth(y,85,134);
   const loose=smooth(-y,-55,147);
   const phase=t+.17*Math.sin(t*3.2-y*.012);
   const locks=cap*(.35+.65*loose)*(.8*Math.sin(phase*14)+1.75*Math.sin(phase*6.5));
   const edge=Math.sin(a*Math.PI/6);
   const shoulder=smooth(-y,69,165)*(1-.72*smooth(-y,184,290));
   const dx=shoulder*25*Math.exp(-((a-3)**2)/1.19);
   const x=dx+spline(xs,a)+edge*(locks+loose*3.6*Math.sin(y*.043+t*.9));
   const z=spline(zs,a)-20*Math.exp(-((y-9)**2)/930-((a-1.56)**2)/.23)+edge*(locks*1.2+loose*3.3*Math.cos(t*3-y*.018));
   let [px,py,pz]=section(style,x,y,z,t);
   if(dark){
    // Clear the occipital bone, then tuck the ends gently at the nape.
    const rear=smooth(a,3.17,4.8);
    const low=1-smooth(y,-12,56);
    pz-=rear*(6+21*low-10*(1-smooth(y,-50,-20)));
    const nape=smooth(-y,16,48);
    px+=smooth(a,3.2,4.1)*(1-smooth(a,4.4,6))*(4+9*low-13*nape);
    pz+=rear*nape*8;
   }
   pt.push(h*px*.001,py*.001,pz*.001);
   uv.push(t,(134-y)/434);
   if(j&&i){
    const n=j*(nx+1)+i;
    idx.push(n-nx-2,n-1,n,n-nx-2,n,n-nx-1);
   }
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(pt,3));
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geom.setIndex(idx);geom.computeVertexNormals();
 const lift={value:0},fit={value:new T.Vector2(1,1)};
 const depth={value:null},contact={value:.95};
 const mat=new T.ShaderMaterial({
  uniforms:{shortBack:{value:+dark},lift,fit,depth,contact,cut:{value:style},hem:{value:hem},
   rect:{value:new T.Vector4(y0,y1,cx,rx)},parts:{value:new T.Vector4(sx,sw,bx,bw)},
   atlas:{value:texture},sun,fringe:{value:0}},side:T.DoubleSide,
  vertexShader:`varying vec2 coord;
   varying vec3 norm,viewDir;
   uniform float lift,contact,cut;
   uniform sampler2D depth;
   uniform vec2 fit;
   void main(){
    coord=uv;
    vec3 hair=position;
    // Keep the shoulder bend seated while lifting the crown and moving the ends.
    float seat=smoothstep(-.266,-.194,hair.y)*(1.-smoothstep(-.138,-.072,hair.y));
    // Compensate for the parent scale only where the hair meets the bust or skull.
    float size=fit.y, width=fit.x;
    hair.y-=(lift+(size-1.)*(hair.y-.064))*seat/size;
    float cap=smoothstep(-.090,.002,position.y);
    float lateral=smoothstep(.048,.085,abs(position.x));
    float tight=max(0.,1.-width);
    float cheek=smoothstep(-.102,-.048,position.y)*(1.-smoothstep(-.019,.027,position.y))
                *smoothstep(.017,.056,position.z);
    hair.z+=tight*.079*cheek/size;
    float guard=mix(.44,.82,smoothstep(.09,.21,tight));
    hair.x+=hair.x*tight*(seat+guard*cap*lateral)/width;
    hair.x-=hair.x*max(0.,width-1.)*.53*cap*smoothstep(.008,.062,position.z)/width;
    float behind=1.-smoothstep(-.090,.025,position.z);
    hair.z+=(hair.z-.043)*max(0.,1.-size)*(.84*cap*behind+seat)/size;
    hair.z-=max(0.,size-1.)*.031*smoothstep(.018,.075,hair.y)*smoothstep(.044,.075,hair.z);
    hair.y-=min(lift,0.)*.45*smoothstep(.073,.127,hair.y);
    // Tuck the roots back along the receding forehead when raised.
    float raise=max(lift,0.);
    float atRoot=smoothstep(.018,.075,hair.y)*smoothstep(.038,.070,hair.z);
    hair.z-=raise*.72*atRoot;
    float atEar=smoothstep(.068,.087,abs(hair.x))*(1.-smoothstep(.014,.06,abs(hair.y)));
    hair.y-=raise*atEar*.62;
    hair.z-=min(lift,0.)*.25*smoothstep(.021,.07,hair.y)*smoothstep(.036,.072,hair.z);
    // Anchor the front to the current head after height and size transforms.
    vec3 world=hair*vec3(width,size,size)+vec3(0.,lift+.064*(1.-size),.043*(1.-size));
    vec2 at=(world.xy*1000.+vec2(75.5,-11.5))/vec2(151.,101.);
    float scalp=texture2D(depth,at).r*.102;
    float w=smoothstep(.023,.040,world.z)*(1.-smoothstep(.040,.070,abs(world.x)));
    w*=smoothstep(.025,.047,scalp)*smoothstep(.027,.049,position.y)*(1.-smoothstep(.066,.126,position.y));
    float bangs=(cut==6.||cut==7.||cut==9.||cut==12.)?1.:0.;
    float snug=mix(contact,contact*.33,bangs);
    hair.z+=(scalp+.00082-world.z)*w*min(1.,snug*1.045)/size;
    if(bangs>.5&&world.z>.040&&scalp>.034&&abs(world.x)<.065){
     float target=scalp+.0025;
     float actual=hair.z*size+.043*(1.-size);
     hair.z+=max(0.,target-actual)*smoothstep(.010,.021,world.y)*(1.-smoothstep(.075,.10,world.y))/size;
    }
    vec4 p=modelViewMatrix*vec4(hair,1.);
    viewDir=-p.xyz;
    norm=normalMatrix*normal;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`uniform sampler2D atlas;
   uniform vec3 sun;
   uniform float fringe,cut,hem,shortBack;
   uniform vec4 rect,parts;
   varying vec2 coord;
   varying vec3 norm,viewDir;
   vec4 sampleHair(float x,float y){return texture2D(atlas,vec2(0.,1.)+vec2(x,-y)/vec2(textureSize(atlas,0)));}
   void main(){
    float t=coord.x, a=abs(t), f=coord.y;
    float y=134.-434.*f;
    float fiber=t*69.+sign(t)*y*.12;
    float uneven=.75*sin(fiber)+.56*sin(fiber*3.59)+.5*sin(fiber*.25);
    y+=.25*uneven*smoothstep(28.,51.,y)*(1.-smoothstep(72.,99.,y))*(1.-smoothstep(1.2,2.1,a));
    ${style===5?`    float v=24.+(134.-y)*(1000./434.);
    float root=smoothstep(22.,65.,y)*(1.-smoothstep(58.,132.,y));
    float temple=exp(-pow(abs(y+8.)/23.,2.));
    float orbit=exp(-pow(abs(y-14.)/18.,2.));
    float frontY=v-root*(14.+20.*smoothstep(.18,1.4,a))*(1.-smoothstep(1.25,2.62,a));
    float r=sqrt(max(0.,1.-pow(max(0.,(y-44.)/90.),2.)));
    float u=clamp(a/3.,0.,1.);
    float reach=mix(1.31,1.,smoothstep(13.,78.,y))+.155*temple+.11*root-.243*orbit;
    float fx=268.+sign(t)*min(242.,r*(188.+30.*smoothstep(.24,.42,f))*
                (1.-pow(1.-u,reach)) + 1.1*sin(11.*t+f*5.));
    float bx=1282.+sign(t)*r*min(1.,(6.-a)/3.)*(172.+24.*smoothstep(.1,.58,f));
    float sx=793.+r*(a-3.)*59.+39.*smoothstep(.24,.43,f);
    vec4 front=sampleHair(fx,frontY);
    vec4 side=sampleHair(clamp(sx,542.,1018.),v);
    vec4 back=sampleHair(bx,v);
    float join=mix(smoothstep(1.92,2.9,a),smoothstep(.78,2.6,a),smoothstep(76.,116.,y));
    vec4 tex=mix(mix(front,side,join),back,smoothstep(3.22,4.25,a));
    // Seal the crown away from the hairline where the atlas has a feathered edge.
    float cover=smoothstep(83.,100.,y);
    tex.rgb=mix(tex.rgb,vec3(.137,.124,.118),cover*(1.-tex.a));
    float alpha=smoothstep(.10,.89,max(cover,tex.a));
`:mapAtlas}
    if(fringe<.5 ? alpha<.94 : (alpha>=.94||alpha<.02))discard;
    vec3 n=normalize(norm),eye=normalize(viewDir);
    float facing=dot(n,eye);
    float light=max(dot(n,sun),0.);
    float shine=pow(1.-abs(facing),3.);
    ${dark?"tex.rgb=vec3(.96,.92,.9)*dot(tex.rgb,vec3(.29,.58,.13))*.61;":""}
    vec3 c=tex.rgb*(.88+.24*light+.18*shine);
    if(facing<0.)c*=.51;
    c*=.91+.08*smoothstep(.2,1.4,a);
    gl_FragColor=vec4(c,fringe<.5?1.:alpha);
   }`});
 const obj=new T.Group();
 const fringe=mat.clone();fringe.uniforms.contact=contact;fringe.uniforms.depth=depth;fringe.uniforms.sun=sun;fringe.uniforms.lift=lift;fringe.uniforms.fit=fit;fringe.uniforms.atlas=mat.uniforms.atlas;
 fringe.uniforms.fringe.value=1;fringe.transparent=true;fringe.depthWrite=false;
 for(const m of [mat,fringe]){
  const layer=new T.Mesh(geom,m);layer.renderOrder=m===mat?2:7;
  obj.add(layer);
 }
 return {obj,lift,fit,depth,contact};
}

// Rasterize the deformed forehead into a tightly cropped depth map in model mm.
// Reuse it while rotating, scaling or switching hair on the same face.
export function scalpSampler(){
 const w=151,h=101,depth=new Uint8Array(w*h);
 const tex=new T.DataTexture(depth,w,h,T.RedFormat);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 let signature='',ids,indices,points;
 return skin=>{
  const weights=skin.morphTargetInfluences;
  if(signature===weights.join('/'))return tex;
  signature=weights.join('/');
  const g=skin.geometry,src=g.attributes.position.array;
  if(!ids){
   indices=g.index.array;
   points=new Float32Array(src.length);
   ids=[];
   for(let n=0;n<src.length;n+=3)if(src[n+1]>-.018&&src[n+2]>-.035)ids.push(n);
  }
  const active=!g.morphAttributes.position?[]:weights.flatMap((m,i)=>m?[[m,g.morphAttributes.position[i].array]]:[]);
  for(const n of ids){
   for(let axis=n;axis<n+3;axis++){
    let f=src[axis];
    for(const [m,a] of active)f+=m*a[axis];
    points[axis]=f*1000;
   }
   points[n]+=75; points[n+1]-=12;
  }
  depth.fill(0);
  for(let i=0;i<indices.length;i+=3){
   const j=indices[i]*3,k=indices[i+1]*3,l=indices[i+2]*3;
   if(src[j+1]<-.01||src[j+2]<-.015)continue;
   const x=points[j],y=points[j+1],z=points[j+2];
   const x1=points[k],x2=points[l],y1=points[k+1],y2=points[l+1];
   const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y;
   const area=dx*ey-ex*dy;
   if(Math.abs(area)<.001)continue;
   const xEnd=Math.min(w-1,Math.max(x,x1,x2)),yEnd=Math.min(h-1,Math.max(y,y1,y2));
   for(let r=Math.max(0,Math.ceil(Math.min(y,y1,y2)));r<=yEnd;r++){
    for(let c=Math.max(0,Math.ceil(Math.min(x,x1,x2)));c<=xEnd;c++){
     const u=((c-x)*ey-(r-y)*ex)/area,v=(dx*(r-y)-dy*(c-x))/area;
     if(u<-.0001||v<-.0001||u+v>1.0001)continue;
     const n=r*w+c;
     depth[n]=Math.max(depth[n],Math.round(2.5*((1-u-v)*z+u*points[k+2]+v*points[l+2])));
    }
   }
  }
  tex.needsUpdate=true;
  return tex;
 };
}
