import * as T from 'three';
import * as detail from './atelier_skin.js';
import {buildPortraitEnv, createLashMaterial} from './v6_materials.js';

export {buildPortraitEnv, createLashMaterial};

const NOISE_GLSL = `
float H3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 x){
 vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(
  mix(mix(H3(i),H3(i+vec3(1,0,0)),f.x),mix(H3(i+vec3(0,1,0)),H3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(H3(i+vec3(0,0,1)),H3(i+vec3(1,0,1)),f.x),mix(H3(i+vec3(0,1,1)),H3(i+vec3(1,1,1)),f.x),f.y),
  f.z);
}
float spot2(vec2 p,vec2 m,vec2 wh){vec2 f=(p-m)/wh;return exp(-dot(f,f));}
`;

/**
 * Live-Customizable K-Beauty / Sultry Portrait Skin Material.
 * All makeup & complexion sliders update in real time at 60 FPS!
 */
export function createSculptSkinMaterial(baseMap, target, prepass, U){
 const mat=new T.MeshPhysicalMaterial({
  map: baseMap,
  roughness: 0.58,
  metalness: 0.0,
  ior: 1.39,
  specularIntensity: 0.28,
  specularColor: new T.Color(0xfff5f0),
  clearcoat: 0.01,
  clearcoatRoughness: 0.16,
  sheen: 0.24,
  sheenRoughness: 0.72,
  sheenColor: new T.Color(0xffeae4),
  side: T.DoubleSide,
 });
 mat.customProgramCacheKey=()=>prepass?'v6_sc_skin_pre':'v6_sc_skin_main';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms, U.skinMaps, {
   uGoblin:U.goblin,uGrain:U.skinPores, uOil:U.skinOil, uFlush:U.skinFlush, uTone:U.skinVariation,
   uBodyColor:U.bodyColor??{value:new T.Color(0xdeb3a5)},uRobe:U.robe??{value:0},uMarks:U.marks??{value:0},uHat:U.hat??{value:0},uSideburn:U.sideburn??{value:0},uMaleSide:U.maleSide??{value:0},
   uNasalShade:U.nasalShade??{value:0},uRoll: U.aegyo??{value:0},uHairShade: U.hairShade??{value:0},uHairOffset: U.hairOffset??{value:0},
   uSkinBright: U.skinBright,
   uSkinWarm:   U.skinWarm,
   uBlush:      U.blush,
   uEyeMakeup:  U.eyeMakeup,
   uLiner:U.liner??{value:0},uWing:U.wing??{value:0},
   uLowerShade:U.lowerShade??{value:0},uLidRose:U.lidRose??{value:0},
   uLipTint:    U.lipTint,
   uLipGloss:   U.lipGloss,
  });
  s.vertexShader=`
   uniform float uGoblin;
   attribute vec3 goblinOffset;
   attribute vec3 goblinNormal;
   uniform float uRobe;
   #ifdef COMPACT_HEAD
   attribute vec3 restPosition;
   #endif
   attribute vec4 _mask;
   varying vec3 vRest;
   varying vec4 vMask;
   varying vec4 vProj;
  `+s.vertexShader.replace('#include <morphnormal_vertex>',`
   #include <morphnormal_vertex>
   objectNormal+=uGoblin*goblinNormal;
  `).replace('#include <morphtarget_vertex>',`
   #include <morphtarget_vertex>
   transformed+=uGoblin*goblinOffset;
  `).replace('#include <project_vertex>',`
   #ifdef COMPACT_HEAD
   float neckLevel=restPosition.y;
   #else
   float neckLevel=position.y;
   #endif
   if(uRobe>.5 && neckLevel<-.103){
    float tuck=1.-smoothstep(-.143,-.103,neckLevel);
    vec2 radial=transformed.xz-vec2(0.,-.030);
    vec2 target=radial/max(.001,length(radial))*vec2(.037,.041);
    transformed.xz=mix(transformed.xz,target+vec2(0.,-.032),tuck);
   }
   #include <project_vertex>
   if(uRobe>.5 && neckLevel<-.097){
    vec3 neckN=normalize(vec3(transformed.x*1.12,.002,transformed.z+.03));
    vNormal=normalize(mix(vNormal,normalize(normalMatrix*neckN),1.-smoothstep(-.122,-.097,neckLevel)));
   }
   vProj=gl_Position;
   #ifdef COMPACT_HEAD
   vRest=restPosition*1000.+vec3(0.,291.,47.);
   #else
   vRest=position*1000.+vec3(0.,291.,47.);
   #endif
   vMask=_mask;
  `);

  s.fragmentShader=NOISE_GLSL+detail.uniforms+`
   uniform float uGoblin;
   uniform vec3 uBodyColor;
   uniform float uRobe,uMarks,uHat,uSideburn,uMaleSide;
   uniform float uLiner,uWing,uLowerShade,uLidRose;
   uniform float uNasalShade,uRoll, uHairShade, uHairOffset, uSkinBright, uSkinWarm, uBlush, uEyeMakeup, uLipTint, uLipGloss;
   varying vec3 vRest;
   varying vec4 vMask;
   varying vec4 vProj;
  `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   if(uRobe>.5 && vRest.y<149.)discard;
   float roughnessFactor = roughness;
   vec2 ab=vec2(abs(vRest.x),vRest.y);
   float front=smoothstep(55.,95.,vRest.z);
   float lip=vMask.x;
   float eyeZone=vMask.y;
   float geoAO=vMask.z;
   float tzone=vMask.w;
   float pore=noise3(vRest*1.85)-.5;
   float cell=noise3(vRest*.34)-.5;

   ${detail.zones}
   float noseTip=spot2(ab,vec2(0.,261.),vec2(6.,5.))*front;
   float aegyoGlow=spot2(ab,vec2(31.,292.),vec2(11.,3.))*front;
   float outerLip=lip*smoothstep(0.58,0.84,geoAO);

   roughnessFactor=clamp(
    0.62 - 0.06*tzone - 0.10*noseTip - 0.07*aegyoGlow
    - (0.24 + 0.22*uLipGloss)*outerLip
    + 0.056*pore + 0.034*cell,
    0.16, 0.74
   );

   ${detail.colour}
   // Clean geometry AO (soft on neck)
   float neckEase=1.0-smoothstep(140.,210.,vRest.y);
   float aoTerm=mix(0.80,1.0,pow(clamp(geoAO,0.0,1.0),mix(0.75,0.35,neckEase)));
   diffuseColor.rgb *= aoTerm;
   if(uHat>.5){
    // Hair detail is attached in rest space. It follows the face during sculpting.
    vec3 q=vRest-vec3(0.,291.,47.);
    float occ=smoothstep(-20.,14.,q.y-16.-uHairOffset-.38*(q.z+14.));
    diffuseColor.rgb*=1.-.47*occ;
    float t=clamp((59.-q.y)/87.,0.,1.);
    float center=24.-11.*t+3.5*sin(t*6.5)+2.3*(1.-uMaleSide)*sin(9.*t);
    float offset=q.z-center;
    float w=mix(32.,1.5+uMaleSide*5.,smoothstep(.15,.91+uMaleSide*.11,t));
    float strand=noise3(vec3((offset+3.*sin(t*5.7))*2.65,t*3.,.71));
    float gaps=noise3(vec3(offset*.5,t*1.5,4.));
    float edge=1.-smoothstep(.32,1.23,abs(offset)/w+.64*(gaps-.5));
    float tip=smoothstep(-37.,5.,q.y+16.*(gaps-.5)+14.*(strand-.5));
    float hair=edge*tip*smoothstep(44.,61.,abs(q.x))*(1.-smoothstep(60.,78.,q.y));
    vec3 brown=vec3(.012,.007,.006)*(.54+1.8*strand+.42*gaps);
    float fly=abs(offset-w-3.7-3.6*sin(t*12.))+.84*(strand-.5);
    float fine=(1.-smoothstep(.1,1.7,fly))*smoothstep(-18.,13.,q.y)*(1.-smoothstep(28.,52.,q.y))*smoothstep(49.,60.,abs(q.x));
    float cover=clamp(hair*(.93+.61*strand)+fine*.55*(1.-uMaleSide),0.,1.)*min(1.,uSideburn*1.07);
    diffuseColor.rgb=mix(diffuseColor.rgb,brown,cover);
    roughnessFactor=mix(roughnessFactor,.82,cover);
   }
   // Soft contact against the parted hairstyle. Disabled for all original styles.
   float roots=smoothstep(330.,369.,ab.y-uHairOffset+.007*ab.x*ab.x);
   float temples=smoothstep(40.,74.,ab.x)*smoothstep(224.,301.,ab.y);
   float drape=smoothstep(23.,63.,ab.x)*(1.-smoothstep(190.,254.,ab.y));
   diffuseColor.rgb *= 1.-uHairShade*max(roots*.52,max(temples*.48,drape*.62));

   // Live skin complexion: brightness + cool-porcelain vs warm-peach tone
   float skinMask = 1.0 - clamp(lip*0.85, 0.0, 0.85);
   diffuseColor.rgb *= mix(1.0, 1.0 + uSkinBright * 0.28, skinMask);
   vec3 toneShift = vec3(1.0 + uSkinWarm*0.08, 1.0 + uSkinWarm*0.01, 1.0 - uSkinWarm*0.11);
   diffuseColor.rgb *= mix(vec3(1.0), toneShift, skinMask);

   // Live K-beauty / tipsy blush (cheek apples + subtle nose-bridge whisper)
   float blushApple = spot2(ab, vec2(38.,274.), vec2(17.,11.5)) * front;
   float blushNose  = spot2(ab, vec2(0.,265.),  vec2(11.,6.5))  * front * 0.45;
   float blushW = clamp((blushApple + blushNose) * uBlush * 0.34, 0.0, 0.55);
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.72, 0.78), blushW);

   // Live Sultry Eye Makeup (soft rose-taupe smoky outer corner + winged tightline + aegyo shimmer!)
   float wingShadow = spot2(ab, vec2(41.,303.), vec2(10.5,4.2)) * front;
   float lidShadow  = spot2(ab, vec2(32.,306.), vec2(14.5,3.2)) * front;
   float lashEdge   = spot2(ab, vec2(33.,304.8), vec2(14.0,1.4)) * front * smoothstep(0.1,0.6,eyeZone);
   float lowerOut   = spot2(ab, vec2(40.,296.5), vec2(8.0,2.2)) * front;
   diffuseColor.rgb *= 1.0 - clamp((0.18 + 0.28*uEyeMakeup)*lashEdge, 0.0, 0.52);
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.56, 0.58), clamp((wingShadow*0.55 + lidShadow*0.35 + lowerOut*0.35)*uEyeMakeup, 0.0, 0.55));
   // Delicate aegyo-sal luminous pearl highlight when eye makeup is dialed up
   float lidY=293.2+.011*(ab.x-30.)*(ab.x-30.)+.048*(ab.x-30.);
   float roll=spot2(ab,vec2(30.,lidY),vec2(13.,2.5))*front;
   float crease=spot2(ab,vec2(30.,lidY-4.1),vec2(13.,2.5))*front;
   diffuseColor.rgb *= 1.+uRoll*(.24*roll-.25*crease);
   diffuseColor.rgb += vec3(0.035, 0.028, 0.026) * aegyoGlow * uEyeMakeup;

   // Trace the original upper lid and lower orbital rim in neutral GNM mm.
   // vRest is interpolated after morphing, so pigment stays on the moving lid.
   if(front>.0 && ab.x>16. && ab.x<57. && ab.y>286. && ab.y<319.){
    float x=ab.x;
    float cap=min(x,41.7);
    float upper=305.84-.0442*(cap-31.0)*(cap-31.0);
    float lower=297.36+.0155*(cap-30.1)*(cap-30.1);
    float du=ab.y-upper, dl=ab.y-lower;
    float outer=smoothstep(26.,41.,x);
    float faceMask=front*smoothstep(16.,22.,x)*(1.-smoothstep(51.,57.,x));
    float wing=x-40.6;
    float wingEnd=1.1+7.7*uWing;
    float tip=1.-smoothstep(.15,wingEnd,wing);
    float base=mix(upper,300.33-.06*wing+.007*wing*wing,smoothstep(39.8,42.4,x));
    float band=(.43+1.29*outer)*smoothstep(20.,29.,x)*(.47+.69*uLiner)*sqrt(tip);
    float aa=clamp(fwidth(ab.y-base)*.6,.17,.77);
    float stroke=smoothstep(-.49-aa,-.49+aa,ab.y-base)*
      (1.-smoothstep(band-aa,band+aa,ab.y-base))*smoothstep(20.,24.,x)*sqrt(tip);
    float fold=exp(-pow(abs((du-3.65)/1.08),2.))*smoothstep(21.,29.,x)*(1.-smoothstep(38.,43.,x));
    float gradient=exp(-pow(abs((du-2.2)/4.6),2.))*smoothstep(-1.,.9,du)*(1.-smoothstep(40.,48.,x));
    float corner=spot2(ab,vec2(40.7,301.4),vec2(6.4,4.5));
    float shadow=faceMask*uLidRose*clamp(gradient*(.52+.35*outer)+.57*corner+.66*fold,0.,1.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.39,.38),shadow);
    float lowerLine=exp(-pow(abs((dl+.68)/1.16),2.))*smoothstep(28.,40.,x)*(1.-smoothstep(40.5,44.,x));
    float under=spot2(ab,vec2(38.,295.6),vec2(8.5,2.45));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.26,.27),clamp(faceMask*uLowerShade*(lowerLine+.51*under+.22*corner),0.,1.));
    float liner=clamp(faceMask*uLiner*(stroke*1.17+.19*corner),0.,.97);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.0048,.0042),liner);
    roughnessFactor=mix(roughnessFactor,.81,liner);
   }

   // Live Lip Color & Inner Crevice Depth (ZERO pale parting line!)
   float lipCrevice = lip * (1.0 - smoothstep(0.52, 0.76, geoAO));
   diffuseColor.rgb *= (1.0 - 0.34 * lipCrevice);
   if(uLipTint >= 0.0){
    // Richer crimson / juicy berry-rose lip tint
    vec3 richLip = diffuseColor.rgb * vec3(1.06, 0.56, 0.60);
    diffuseColor.rgb = mix(diffuseColor.rgb, richLip, lip * clamp(uLipTint * 0.65, 0.0, 0.72));
   }else{
    // Softer nude-peach lip tint
    vec3 nudeLip = mix(diffuseColor.rgb, vec3(0.68, 0.48, 0.44), 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, nudeLip, lip * clamp(-uLipTint * 0.65, 0.0, 0.65));
   }
   diffuseColor.rgb *= (1. + 0.020*cell + 0.015*pore);
   if(uGoblin>.5){
    vec3 base=diffuseColor.rgb;
    float lightness=dot(base,vec3(.31,.55,.14));
    vec3 moss=vec3(.236,.757,.218);
    float tint=noise3(vRest*.051)-.5;
    vec3 green=lightness*(moss+tint*vec3(.104,.082,.044));
    green*=mix(vec3(1.),vec3(1.25,.94,.85),clamp(cheek+wing,0.,1.));
    vec3 lipTone=base*vec3(.42,.69,.36);
    diffuseColor.rgb=mix(green,lipTone,lip*.91);
   }
   if(uRobe>.5) diffuseColor.rgb=mix(uBodyColor,diffuseColor.rgb,smoothstep(167.,205.,vRest.y));
  `).replace('#include <lights_physical_fragment>',`
   #include <lights_physical_fragment>
   float outerLip2 = vMask.x * smoothstep(0.58, 0.84, vMask.z);
   float wetLip = outerLip2 * (0.18 + 0.58 * uLipGloss);
   float wetTear = spot2(vec2(abs(vRest.x),vRest.y), vec2(29.,295.), vec2(10.,1.5)) * smoothstep(72.,105.,vRest.z) * (0.15 + 0.14*uEyeMakeup);
   material.clearcoat = clamp(max(wetLip, wetTear), 0.0, 0.92);
   material.clearcoatRoughness = mix(0.28, 0.09, clamp(outerLip2 * uLipGloss, 0.0, 1.0));
   ${detail.oil}
  `).replace('#include <clearcoat_normal_fragment_maps>',`
   #include <clearcoat_normal_fragment_maps>
   clearcoatNormal=normalize(mix(clearcoatNormal,normal,.84*skinZone));
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float fp=length(fwidth(vRest));
   float poreH=(noise3(vRest*.34)-.5)*.000026 + (noise3(vRest*1.85)-.5)*.000018 + (noise3(vRest*4.5)-.5)*.000008*(1.-smoothstep(.22,.72,fp));
   float lipLine=(noise3(vRest*vec3(2.8,.38,.75))-.5)*.000026;
   float relief=mix(poreH, lipLine, vMask.x);
   ${detail.heightField}
   if(uMarks>.5 && vRest.y>371.){
    vec2 pos=vRest.xz-vec2(0.,66.);
    vec2 id=clamp(floor(pos/19.+.5),vec2(-1.),vec2(1.));
    float seed=dot(id,vec2(11.7,3.4));
    vec2 d=pos-id*19.-vec2(.33*sin(seed),.29*cos(seed));
    d.y*=1.05+.068*id.y;
    float phi=atan(d.y,d.x);
    float r=length(d)/4.35+.033*sin(3.*phi+seed)+.024*cos(5.*phi-seed);
    float t=(r-.76)/.23;
    relief+=.00037*exp(-t*t)-.00027*(1.-smoothstep(.12,.8,r));
   }
   vec3 dpdx=dFdx(-vViewPosition), dpdy=dFdy(-vViewPosition);
   vec3 X=cross(dpdy,normal), Y=cross(normal,dpdx);
   float det=dot(dpdx,X);
   normal=normalize(normal - sign(det)*(X*dFdx(relief)+Y*dFdy(relief))/max(1e-12,abs(det)));
  `);

  if(prepass){
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
    'gl_FragColor=vec4(totalDiffuse, vViewPosition.z);');
  }else{
   s.uniforms.skinLight={value:target.texture};
   s.fragmentShader='uniform mat4 projectionMatrix; uniform sampler2D skinLight;\n'+
    s.fragmentShader.replace('#include <transmission_fragment>',`
     vec2 st=vProj.xy/vProj.w*.5+.5;
     vec2 mm=.00044*vec2(projectionMatrix[0][0],projectionMatrix[1][1])/max(0.05,vViewPosition.z);
     vec3 accum=totalDiffuse, weight=vec3(1.);
     for(int j=0;j<16;j++){
      float fi=float(j)+.5, r=.19*fi, phi=fi*2.399963;
      vec4 samp=texture2D(skinLight, st + mm*r*vec2(cos(phi),sin(phi)));
      float dz=abs(samp.a - vViewPosition.z)*1000.;
      vec3 w=exp(-vec3(0.15, 0.70, 1.90)*r*r) * r * (1.-smoothstep(1.0, 4.8, dz));
      accum += samp.rgb * w;
      weight += w;
     }
     vec3 diffused = accum / weight;
     float sharpMask = clamp(vMask.x*0.58 + vMask.y*0.76, 0.0, 0.84);
     vec3 sssBlend = vec3(0.56, 0.34, 0.22) * (1.0 - sharpMask);
     totalDiffuse = mix(totalDiffuse, diffused, sssBlend);
     // Restrict the loss of bounced light to recessed nasal surfaces.
     vec3 nosePos=vec3(abs(vRest.x),vRest.yz);
     float cavity=smoothstep(1.6,4.,nosePos.x)*(1.-smoothstep(12.,16.,nosePos.x))
      *smoothstep(253.,258.,nosePos.y)*(1.-smoothstep(266.,271.,nosePos.y))
      *smoothstep(111.,123.,nosePos.z)*(1.-smoothstep(136.,140.,nosePos.z));
     float occlusion=cavity*(1.-smoothstep(.30,.73,vMask.z))*uNasalShade;
     totalDiffuse*=mix(vec3(1.),vec3(.039,.016,.021),occlusion);
     totalSpecular*=1.-occlusion;

     #include <transmission_fragment>
    `);
  }
 };
 return mat;
}

/**
 * Live-Customizable Iris Material:
 * - Real-time Iris Size (美瞳放大) via centered radial UV scaling!
 * - Real-time Iris Color/Tone (深黑曜石 <-> 深栗棕 <-> 琥珀混血棕)!
 */
export function createSculptIrisMaterial(irisMap, sun, U){
 const mat=new T.MeshStandardMaterial({
  map: irisMap,
  roughness: 0.45,
  metalness: 0.0,
  envMapIntensity: 0.30,
  side: T.DoubleSide,
 });
 mat.customProgramCacheKey=()=>'v6_sc_iris';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms, {
   sun,
   uGoblin: U.goblin,
   uIrisScale: U.irisScale,
   uIrisTone:  U.irisTone,
  });
  s.vertexShader='varying vec2 vEyeUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vEyeUV = uv;
  `);
  s.fragmentShader='varying vec2 vEyeUV; uniform vec3 sun; uniform float uIrisScale; uniform float uIrisTone; uniform float uGoblin;\n'+
   s.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     vec2 rawD = vEyeUV - vec2(0.5, 0.5);
     // Live contact-lens iris scaling (uIrisScale > 1 makes iris larger!)
     vec2 scaledUV = vec2(0.5, 0.5) + rawD / max(0.65, uIrisScale);
     vec4 sampledDiffuseColor = texture2D( map, clamp(scaledUV, 0.01, 0.99) );
     float rScaled = length(rawD) / max(0.65, uIrisScale);
     float irisMask = 1.0 - smoothstep(0.185, 0.235, rScaled);
     float pupilMask = 1.0 - smoothstep(0.068, 0.090, rScaled);
     float ringOnly = irisMask * (1.0 - pupilMask);
     // Live iris tone: -1 = deep obsidian black, 0 = dark espresso, +1 = warm amber-hazel
     if(uIrisTone >= 0.0){
      vec3 hazel = pow(sampledDiffuseColor.rgb, vec3(0.75)) * vec3(1.55, 1.28, 0.88);
      sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, hazel, ringOnly * uIrisTone * 0.85);
     }else{
      sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * 0.32, ringOnly * (-uIrisTone));
     }
     if(uGoblin>.5){
      float irisLight=dot(sampledDiffuseColor.rgb,vec3(.5,.38,.12));
      vec3 gold=vec3(1.,.52,.065)*(.16+1.38*pow(max(irisLight,0.),.52));
      sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,gold,ringOnly*.94);
     }
     diffuseColor *= sampledDiffuseColor;
    #endif
   `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec2 d = vEyeUV - vec2(0.5, 0.5);
    float r = length(d) / max(0.65, uIrisScale);
    float inIris = 1.0 - smoothstep(0.185, 0.235, r);
    float archY = -d.y - 0.52 * d.x * d.x;
    float lidShadow = smoothstep(-0.045, 0.165, archY);
    float lowerShadow = smoothstep(0.135, 0.24, d.y) * 0.28;
    float cornerShadow = smoothstep(0.17, 0.36, abs(d.x)) * 0.42;
    vec3 occ = mix(vec3(1.0), vec3(0.24, 0.20, 0.23), lidShadow * 0.84);
    occ *= (1.0 - lowerShadow) * (1.0 - cornerShadow);
    float lowerArc = smoothstep(0.02, 0.17, d.y) * smoothstep(0.07, 0.16, r) * inIris;
    float sunUp = clamp(sun.y * 0.7 + 0.55, 0.25, 1.0);
    vec3 caustic = vec3(0.055, 0.028, 0.014) * lowerArc * sunUp * (1.0 + max(0.0, uIrisTone)*0.7);
    reflectedLight.directDiffuse = reflectedLight.directDiffuse * occ + caustic;
    reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * occ + caustic * 0.35;
    reflectedLight.directSpecular *= (1.0 - inIris * 0.85) * (1.0 - lidShadow * 0.8);
    reflectedLight.indirectSpecular *= 0.15;
   `);
 };
 return mat;
}

/**
 * Live-Customizable Wet Cornea Catchlights (uCatchlight scales sparkle intensity!).
 */
export function createSculptCorneaMaterial(sun, U){
 const mat=new T.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.FrontSide,
 });
 mat.customProgramCacheKey=()=>'v6_sc_cornea';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms, {sun, uCatchlight: U.catchlight});
  s.vertexShader=`
   varying vec2 vCorneaUV;
   varying vec3 vViewN;
   varying vec3 vViewDir;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vCorneaUV = uv;
   vViewN = normalize(normalMatrix * normal);
  `).replace('#include <project_vertex>',`
   #include <project_vertex>
   vViewDir = normalize(-mvPosition.xyz);
  `);
  s.fragmentShader=`
   varying vec2 vCorneaUV;
   varying vec3 vViewN;
   varying vec3 vViewDir;
   uniform vec3 sun;
   uniform float uCatchlight;
  `+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 N = normalize(vViewN);
   vec3 V = normalize(vViewDir);
   vec3 L = normalize(sun);
   vec3 H = normalize(L + V);
   float ndh = max(dot(N, H), 0.0);
   float ndv = max(dot(N, V), 0.0);
   vec2 d = vCorneaUV - vec2(0.5, 0.5);
   float r = length(d);
   float topMask = 1.0 - smoothstep(0.095, 0.19, -d.y - 0.42 * d.x * d.x);
   float frontMask = 1.0 - smoothstep(0.24, 0.34, r);

   float glint1 = pow(ndh, 1450.0) * 1.45 + pow(ndh, 240.0) * 0.055;
   vec2 winPos = vec2(-0.075 + sun.x * 0.045, -0.068);
   vec2 wd = (d - winPos) / vec2(0.032, 0.025);
   float windowGlint = exp(-pow(dot(wd, wd), 2.2)) * 1.05;
   vec2 fillPos = vec2(0.088 + sun.x * 0.02, 0.055);
   vec2 fd = (d - fillPos) / vec2(0.015, 0.013);
   float fillGlint = exp(-dot(fd, fd) * 2.4) * 0.48;
   float meniscus = exp(-pow((d.y - 0.155) / 0.018, 2.0)) * exp(-pow(d.x / 0.20, 2.0)) * 0.16;
   float rimWet = pow(1.0 - ndv, 5.0) * 0.08 * frontMask;

   vec3 spec = (
    vec3(1.0, 0.98, 0.96) * (glint1 + windowGlint) +
    vec3(0.90, 0.95, 1.0) * fillGlint +
    vec3(0.96, 0.93, 0.94) * meniscus +
    vec3(0.95, 0.94, 0.98) * rimWet
   ) * topMask * frontMask * uCatchlight;
   gl_FragColor = vec4(spec, 1.0);
  `);
 };
 return mat;
}
