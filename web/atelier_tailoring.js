import * as T from 'three';

const grain=`
float grain3(vec3 x){
 x=fract(x*.1031);x+=dot(x,x.zxy+31.32);return fract((x.x+x.y)*x.z);
}
float gNoise(vec3 p){
 vec3 a=floor(p),d=fract(p);d=d*d*(3.-2.*d);
 return mix(mix(mix(grain3(a),grain3(a+vec3(1,0,0)),d.x),mix(grain3(a+vec3(0,1,0)),grain3(a+vec3(1,1,0)),d.x),d.y),
            mix(mix(grain3(a+vec3(0,0,1)),grain3(a+vec3(1,0,1)),d.x),mix(grain3(a+vec3(0,1,1)),grain3(a+1.),d.x),d.y),d.z);
}
`;

// Albedo comes from the matching CC0 MPFB HM08 map. Blend its detail into the
// selected face colour and fade at the neck extension where there is no UV chart.
export function dermis(male,skin,bind){
 const albedo=new T.TextureLoader().load('data:image/png;base64,'+bind.albedo);
 albedo.colorSpace=T.SRGBColorSpace;albedo.anisotropy=8;
 const mat=new T.MeshPhysicalMaterial({map:albedo,side:T.DoubleSide,roughness:.58,
  specularIntensity:.28,sheen:.12,sheenColor:0xffded2,sheenRoughness:.78});
 mat.defines={ATHLETIC:+male};
 mat.userData.robed={value:false};
 mat.onBeforeCompile=s=>{
  s.uniforms.bodyTint={value:skin.color};
  s.uniforms.robed=mat.userData.robed;
  s.vertexShader='attribute vec4 bindPoint; attribute float baked; varying float vOcc; varying vec4 vBind;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\n vBind=bindPoint; vOcc=baked;');
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(bindPoint.y>1.345){
     vec3 radial=normalize(vec3(bindPoint.x*1.12,.002,bindPoint.z-.005));
     vec3 n=mat3(skinMatrix)*radial;
     vNormal=normalize(mix(vNormal,normalize(normalMatrix*n),smoothstep(1.345,1.383,bindPoint.y)));
    }
  `);
  s.fragmentShader=grain+'uniform bool robed; uniform vec3 bodyTint; varying vec4 vBind; varying float vOcc;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    vec3 pt=vBind.xyz;
    float a=abs(pt.x),y=pt.y,z=pt.z;
    if(robed && ((y>.265 && y<1.315) || vBind.w>.13 || (y>1.24 && a>.105)))discard;
    float joinFade=smoothstep(1.311,1.357,y);
    float elbow=exp(-pow(abs(a-.33)/.043,2.))*vBind.w;
    float knee=exp(-pow(abs(y-.474)/.068,2.));
    float warmth=.78*knee+.73*elbow+.30*exp(-pow(abs(y-1.284)/.041,2.));
    vec3 natural=diffuseColor.rgb;
    vec3 low=texture2D(map,vMapUv,3.6).rgb;
    vec3 detail=clamp((natural+.08)/(low+.08),.74,1.28);
    vec3 pigmentation=clamp((low+.09)/vec3(.75,.49,.385),.70,1.24);
    vec3 colour=bodyTint*mix(vec3(1.),pigmentation,.64)*mix(vec3(1.),detail,.88);
    float mid=gNoise(pt*88.)-.5;
    float fine=gNoise(pt*710.)-.5;
    colour*=vec3(1.+warmth*.033,1.-warmth*.063,1.-warmth*.044);
    colour*=1.+.036*mid+.021*fine;
    colour*=mix(.48,1.,vOcc);
    // Opaque base under each panel also covers the interior during extreme bends.
    float front=smoothstep(-.018,.056,z);
    #if ATHLETIC
     float lining=min(.957-y-.008*front,y-.682-.006*cos(30.*a));
    #else
     float belt=.928-y-.012*front+.013*smoothstep(.072,.149,a);
     float hem=y-.743-mix(.114,.141,front)*smoothstep(.019,.149,a);
     float cup=1.204+.066*smoothstep(.0,.083,a)-.051*smoothstep(.09,.137,a);
     float under=min(y-1.111,mix(1.156,cup-.008,front)-y);
     float lining=max(min(under,(.40-vBind.w)*.12),min(belt,hem));
    #endif
    float cloth=smoothstep(-.001,.001,lining);
    diffuseColor.rgb=mix(mix(colour,bodyTint,joinFade),vec3(.033,.061,.079),cloth);
   `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(clamp(.60+.09*mid+.11*fine+.055*warmth,.47,.78),.89,cloth);
   `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float pore=(fine*.000018+mid*.000025)*(1.-joinFade);
      normal=normalize(normal-dFdx(pore)*normalize(dFdx(vViewPosition)+1e-8)*140.
                        -dFdy(pore)*normalize(dFdy(vViewPosition)+1e-8)*140.);
   `).replace('#include <transmission_fragment>',`
      float flesh=(1.-cloth)*(1.-joinFade);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      totalDiffuse+=diffuseColor.rgb*vec3(.064,.023,.016)*flesh*(.65+rim)*vOcc;
      #include <transmission_fragment>
   `);
 };
 return mat;
}

export function underwear(parent,body,bind,male,unpack){
 return bind.layers.map((part,idx)=>{
  const geo=new T.BufferGeometry();
  const attr=(field,type,src,size,unit=1)=>geo.setAttribute(field,
   new T.BufferAttribute(Float32Array.from(unpack(type,src),n=>n*unit),size));
  attr('position',Int16Array,part.position,3,.0001);
  attr('hem',Uint16Array,part.trim,2,.0001);
  attr('skinWeight',Uint8Array,part.weight,4,1/255);
  geo.setAttribute('skinIndex',new T.BufferAttribute(unpack(Uint8Array,part.joints),4));
  geo.setIndex(new T.BufferAttribute(unpack(Uint16Array,part.tri),1));
  geo.computeVertexNormals();
  const cloth=new T.MeshPhysicalMaterial({color:male?0x273446:0x385961,side:T.DoubleSide,
   sheen:.35,sheenColor:male?0x48627b:0x709b9a,sheenRoughness:.8,roughness:.85,specularIntensity:.29});
  cloth.defines={UPPER:+!!idx};
  cloth.onBeforeCompile=s=>{
   s.vertexShader='attribute vec2 hem; varying vec2 vHem; varying vec3 vP;\n'+s.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n vHem=hem;vP=position;');
   s.fragmentShader=grain+'varying vec2 vHem; varying vec3 vP;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
     float d=vHem.x,b=vHem.y;
     float aa=clamp(fwidth(d)*.6,.00035,.003);
     float edge=1.-smoothstep(.004-aa,.004+aa,d);
     float binding=1.-smoothstep(.017-aa,.017+aa,b);
     float thread=1.-smoothstep(.0002,.00055+aa,abs(b-.0115));
     float topstitch=(1.-smoothstep(.00028,.00051+aa,abs(d-.0065)))*
          smoothstep(-.45,.1,cos(dot(vP,vec3(1630.,1570.,1500.))));
     float grain=gNoise(vP*950.)-.5;
     float rib=sin(b*4200.)*(1.-smoothstep(.00018,.001,fwidth(b)));
     diffuseColor.rgb*=1.+.048*grain+.072*binding*rib;
     diffuseColor.rgb*=1.-.36*max(edge,binding);
     diffuseColor.rgb+=vec3(.052,.068,.064)*thread+vec3(.057,.082,.071)*topstitch;
     #if UPPER
      // Curved flatlock panel seam, mirrored on the two front pieces.
      float q=abs(vP.x)-(.043+.062*smoothstep(1.115,1.206,vP.y));
      float curve=smoothstep(.023,.073,vP.z)*(1.-smoothstep(.001,.0025+aa,abs(q)));
      diffuseColor.rgb*=1.-.21*curve;
     #endif
    `);
  };
  const dressed=geo.attributes.position.array.slice();
  const ease=T.MathUtils.smoothstep;
  for(let i=0;i<dressed.length;i+=3){
   const x=dressed[i],y=dressed[i+1];
   if(idx){
    const s=ease(y,1.216,1.34)*ease(Math.abs(x),.048,.128)*(1-ease(y,1.335,1.379));
    dressed[i]*=1-.095*s; dressed[i+1]-=.054*s;
    dressed[i+2]*=1-.158*s;
    const chest=Math.exp(-(((y-1.204)/.075)**2));
    dressed[i+2]*=1-.157*chest;dressed[i]*=1-.064*chest;
   }else{
    const waist=ease(y,.669,.825)*(1-ease(y,.885,.957));
    const leg=ease(y,.31,.63)*(1-ease(y,.78,.9));
    dressed[i]*=(1-.113*waist)*(1-.098*leg);dressed[i+2]*=(1-.096*waist)*(1-.091*leg);
   }
  }
  geo.morphAttributes.position=[new T.BufferAttribute(dressed,3)];
  const layer=new T.SkinnedMesh(geo,cloth);
  layer.name=idx?'Sewn camisole bra':male?'Boxer briefs':'High-rise briefs';
  layer.frustumCulled=false;layer.receiveShadow=true;layer.castShadow=true;
  layer.bindMode=T.DetachedBindMode;layer.normalizeSkinWeights();
  layer.bind(body.skeleton,new T.Matrix4());
  parent.add(layer);
  return layer;
 });
}
