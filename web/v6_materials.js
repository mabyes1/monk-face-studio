import * as T from 'three';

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
 * Balanced Studio Beauty HDRI Environment.
 * Clean softbox fill with controlled intensity so skin looks velvety & dimensional
 * (never oily/waxy) while silver jewelry & wet eyes catch crisp highlights.
 */
export function buildPortraitEnv(renderer){
 const envScene=new T.Scene();
 envScene.background=new T.Color(0x1b1716);

 const addPanel=(color,intensity,pos,scale,look=[0,0,0])=>{
  const mat=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide});
  const m=new T.Mesh(new T.PlaneGeometry(scale[0],scale[1]),mat);
  m.position.set(...pos);
  m.lookAt(...look);
  envScene.add(m);
  return m;
 };

 // Main beauty window (upper-left front)
 addPanel(0xfff7f2, 3.4, [-2.5, 2.4, 3.4], [2.0, 1.8]);
 // Subtle cool secondary window (upper-right)
 addPanel(0xf2f6ff, 1.8, [2.8, 1.8, 3.0], [1.0, 1.1]);
 // Soft warm frontal beauty bounce
 addPanel(0xffece6, 0.85, [0.0, 0.3, 4.6], [5.2, 4.0]);
 // Soft lower chin/clavicle beauty reflector (eliminates muddy under-jaw shadow!)
 addPanel(0xffe5de, 1.15, [0.0, -2.5, 2.8], [5.0, 2.8]);
 // Overhead silky hair sheen strip
 addPanel(0xfff5ee, 2.8, [0.1, 4.2, -0.3], [3.8, 1.2]);
 // Dual rim kickers for clean hair separation
 addPanel(0xe2ecff, 2.2, [3.0, 1.3, -3.2], [2.0, 3.2]);
 addPanel(0xffeadb, 1.9, [-3.0, 1.2, -3.0], [2.0, 3.2]);

 const pmrem=new T.PMREMGenerator(renderer);
 pmrem.compileEquirectangularShader();
 const rt=pmrem.fromScene(envScene, 0.015);
 pmrem.dispose();
 return rt;
}

/**
 * Velvety K-Beauty Photorealistic Skin Shader:
 * - Natural matte-velvet skin with subtle micro-pore roughness breakup (NO oily waxy hotspots!)
 * - Juicy glossy clearcoat ONLY on lips + tiny lower-lid tear meniscus
 * - Fresh soft rosy cheek-apple warmth & delicate lash-line depth
 * - Depth-aware warm RGB Subsurface Scattering
 */
export function createSkinMaterial(baseMap, target, prepass, hairOn, makeupBoost){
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
 mat.customProgramCacheKey=()=>prepass?'v6_skin_pre':'v6_skin_main';
 mat.onBeforeCompile=s=>{
  s.uniforms.hairOn=hairOn;
  s.uniforms.makeupBoost=makeupBoost;
  s.vertexShader=`
   attribute vec4 _mask;
   varying vec3 vRest;
   varying vec4 vMask;
   varying vec4 vProj;
  `+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vProj=gl_Position;
   vRest=position*1000.+vec3(0.,291.,47.);
   vMask=_mask;
  `);

  s.fragmentShader=NOISE_GLSL+`
   uniform float hairOn;
   uniform float makeupBoost;
   varying vec3 vRest;
   varying vec4 vMask;
   varying vec4 vProj;
  `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   float roughnessFactor = roughness;
   vec2 ab=vec2(abs(vRest.x),vRest.y);
   float front=smoothstep(55.,95.,vRest.z);
   float lip=vMask.x;
   float eyeZone=vMask.y;
   float geoAO=vMask.z;
   float tzone=vMask.w;
   float pore=noise3(vRest*1.85)-.5;
   float micro=noise3(vRest*4.5)-.5;
   float cell=noise3(vRest*.34)-.5;

   // Velvety-soft porcelain cheeks & forehead; subtle natural satin sheen on nose tip & aegyo-sal; glossy lips
   float noseTip=spot2(ab,vec2(0.,261.),vec2(6.,5.))*front;
   float aegyoGlow=spot2(ab,vec2(31.,292.),vec2(11.,3.))*front;

   roughnessFactor=clamp(
    0.62
    - 0.06*tzone
    - 0.10*noseTip
    - 0.07*aegyoGlow
    - 0.36*lip*(0.75+0.25*makeupBoost)
    + 0.058*pore + 0.036*cell,
    0.20, 0.74
   );

   // Gentle clean geometry AO (keep neck/under-chin soft, never muddy!)
   float neckEase = 1.0 - smoothstep(140., 210., vRest.y);
   float aoPow = mix(0.75, 0.35, neckEase);
   float aoTerm = mix(0.80, 1.0, pow(clamp(geoAO,0.0,1.0), aoPow));
   diffuseColor.rgb *= aoTerm;

   // Soft indirect ambient occlusion beneath scalp / hair framing when hair is visible
   float scalpOcc=(1.-smoothstep(24.,82.,vRest.z))*smoothstep(240.,296.,vRest.y);
   float templeOcc=smoothstep(54.,86.,ab.x)*smoothstep(220.,285.,vRest.y);
   float rootOcc=smoothstep(342.,395.,vRest.y)*smoothstep(35.,115.,vRest.z);
   diffuseColor.rgb *= 1. - hairOn * clamp(max(0.68*scalpOcc, 0.16*templeOcc + 0.16*rootOcc), 0.0, 0.74);

   // Delicate upper lashline tightline shadow + soft juicy rosy lip gradient + fresh blush glow
   float lashEdge=spot2(ab,vec2(32.,304.8),vec2(13.5,1.4))*front*smoothstep(0.15,0.6,eyeZone);
   diffuseColor.rgb *= 1. - 0.18*lashEdge;
   // Subtle rosy juicy tint on lips + gentle inner lip-crevice darkening (eliminates pale parting seam!)
   float lipCrevice = lip * (1.0 - smoothstep(0.52, 0.76, geoAO));
   diffuseColor.rgb *= (1.0 - 0.32 * lipCrevice);
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.04, 0.87, 0.90), lip * 0.22 * makeupBoost);
   // Subtle cool-pink cheek-apple vitality
   float blushApple = spot2(ab, vec2(39.,273.), vec2(17.,11.)) * front * makeupBoost;
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 0.93, 0.96), blushApple * 0.22);
   diffuseColor.rgb *= (1. + 0.020*cell + 0.015*pore);
  `).replace('#include <lights_physical_fragment>',`
   #include <lights_physical_fragment>
   // Keep glossy clearcoat ONLY on outer plump lip pillows (mask OFF inner lip-parting crevice -> kills REF 0° white crease line!)
   float outerLip = vMask.x * smoothstep(0.58, 0.84, vMask.z);
   float wetLip = outerLip * (0.46 + 0.24 * makeupBoost);
   float wetTear = spot2(vec2(abs(vRest.x),vRest.y), vec2(29.,295.), vec2(10.,1.5)) * smoothstep(72.,105.,vRest.z) * 0.22;
   material.clearcoat = clamp(max(wetLip, wetTear), 0.0, 0.70);
   material.clearcoatRoughness = mix(0.26, 0.15, outerLip);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float fp=length(fwidth(vRest));
   float poreH=(noise3(vRest*.34)-.5)*.000026 + (noise3(vRest*1.85)-.5)*.000018 + (noise3(vRest*4.5)-.5)*.000008*(1.-smoothstep(.22,.72,fp));
   float lipLine=(noise3(vRest*vec3(2.8,.38,.75))-.5)*.000028;
   float relief=mix(poreH, lipLine, vMask.x);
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
     #include <transmission_fragment>
    `);
  }
 };
 return mat;
}

/**
 * Deep, Dreamy East Asian Inner Eyeball Shader (Iris + Sclera):
 * - Strong natural curved upper-eyelid ambient shadow (grounds eyes deeply under lids!)
 * - Soft inner/outer sclera corner AO & subtle pink caruncle warmth (eliminates paper-white sclera!)
 * - Ultra-subtle warm lower-iris caustic bounce (never washes out dark espresso eyes!)
 */
export function createIrisMaterial(irisMap, sun){
 const mat=new T.MeshStandardMaterial({
  map: irisMap,
  roughness: 0.45,
  metalness: 0.0,
  envMapIntensity: 0.30,
  side: T.DoubleSide,
 });
 mat.customProgramCacheKey=()=>'v6_iris_v2';
 mat.onBeforeCompile=s=>{
  s.uniforms.sun=sun;
  s.vertexShader='varying vec2 vEyeUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vEyeUV = uv;
  `);
  s.fragmentShader='varying vec2 vEyeUV; uniform vec3 sun;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   // glTF top-left UV: center (0.5,0.5), UP is d.y < 0, DOWN is d.y > 0
   vec2 d = vEyeUV - vec2(0.5, 0.5);
   float r = length(d);
   float inIris = 1.0 - smoothstep(0.185, 0.235, r);

   // Pronounced natural curved upper-eyelid shadow arching across top ~28% of eyeball & iris
   float archY = -d.y - 0.52 * d.x * d.x;
   float lidShadow = smoothstep(-0.045, 0.165, archY);
   // Subtle lower-lid rim shadow & soft corner AO on sclera so eyeball sits organically inside socket
   float lowerShadow = smoothstep(0.135, 0.24, d.y) * 0.28;
   float cornerShadow = smoothstep(0.17, 0.36, abs(d.x)) * 0.42;

   vec3 occ = mix(vec3(1.0), vec3(0.24, 0.20, 0.23), lidShadow * 0.84);
   occ *= (1.0 - lowerShadow) * (1.0 - cornerShadow);

   // Subtle warm amber internal caustic in bottom crescent of dark espresso iris
   float lowerArc = smoothstep(0.02, 0.17, d.y) * smoothstep(0.07, 0.16, r) * inIris;
   float sunUp = clamp(sun.y * 0.7 + 0.55, 0.25, 1.0);
   vec3 caustic = vec3(0.052, 0.026, 0.014) * lowerArc * sunUp;

   reflectedLight.directDiffuse = reflectedLight.directDiffuse * occ + caustic;
   reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * occ + caustic * 0.35;
   reflectedLight.directSpecular *= (1.0 - inIris * 0.85) * (1.0 - lidShadow * 0.8);
   reflectedLight.indirectSpecular *= 0.15;
  `);
 };
 return mat;
}

/**
 * Crystal-Clear Wet Cornea Catchlight Shell (FIXES milky golden glaze completely!).
 * Pure razor-sharp studio pinpoint catchlights + tiny grazing Fresnel rim + delicate
 * lower-lid tear meniscus — ZERO broad envMap washout over the dark iris!
 */
export function createCorneaMaterial(sun){
 const mat=new T.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.FrontSide,
 });
 mat.customProgramCacheKey=()=>'v6_cornea_v2';
 mat.onBeforeCompile=s=>{
  s.uniforms.sun=sun;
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
  `+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 N = normalize(vViewN);
   vec3 V = normalize(vViewDir);
   vec3 L = normalize(sun);
   vec3 H = normalize(L + V);
   float ndh = max(dot(N, H), 0.0);
   float ndv = max(dot(N, V), 0.0);

   vec2 d = vCorneaUV - vec2(0.5, 0.5);
   float r = length(d);

   // Mask out top area hidden under upper eyelid & far back of eyeball
   float topMask = 1.0 - smoothstep(0.095, 0.19, -d.y - 0.42 * d.x * d.x);
   float frontMask = 1.0 - smoothstep(0.24, 0.34, r);

   // 1. Primary crisp jewel-like studio softbox catchlight (tight high-exponent specular!)
   float glint1 = pow(ndh, 1450.0) * 1.45 + pow(ndh, 240.0) * 0.055;

   // 2. Crisp rectangular beauty-window catchlight (upper-left ~10:30 o'clock on iris, moves subtly with sun!)
   vec2 winPos = vec2(-0.075 + sun.x * 0.045, -0.068);
   vec2 wd = (d - winPos) / vec2(0.032, 0.025);
   float windowGlint = exp(-pow(dot(wd, wd), 2.2)) * 1.05;

   // 3. Tiny secondary cool pinpoint fill glint (lower-right edge of pupil/iris)
   vec2 fillPos = vec2(0.088 + sun.x * 0.02, 0.055);
   vec2 fd = (d - fillPos) / vec2(0.015, 0.013);
   float fillGlint = exp(-dot(fd, fd) * 2.4) * 0.48;

   // 4. Delicate wet tear meniscus line right along lower eyelid edge
   float meniscus = exp(-pow((d.y - 0.155) / 0.018, 2.0)) * exp(-pow(d.x / 0.20, 2.0)) * 0.16;

   // 5. Ultra-subtle wet glass Fresnel edge sheen (NEVER clouds the dark center iris!)
   float rimWet = pow(1.0 - ndv, 5.0) * 0.08 * frontMask;

   vec3 spec = (
    vec3(1.0, 0.98, 0.96) * (glint1 + windowGlint) +
    vec3(0.90, 0.95, 1.0) * fillGlint +
    vec3(0.96, 0.93, 0.94) * meniscus +
    vec3(0.95, 0.94, 0.98) * rimWet
   ) * topMask * frontMask;

   gl_FragColor = vec4(spec, 1.0);
  `);
 };
 return mat;
}

/**
 * Silky Anisotropic Hair Shader (Marschner / Kajiya-Kay dual-lobe warm espresso sheen).
 * Clean two-pass alpha without grainy alpha-fizz.
 */
export function createHairMaterial(srcMat, sun, corePass, isMakeHuman=false, isO4saken=false){
 const tint = isO4saken
  ? new T.Color(0.55, 0.44, 0.40) // o4saken texture is already dark warm brown
  : isMakeHuman
   ? new T.Color(0.115, 0.086, 0.078)
   : new T.Color(1, 1, 1);

 const mat=new T.MeshPhysicalMaterial({
  color: tint,
  vertexColors: !isMakeHuman && !isO4saken,
  map: srcMat.map,
  normalMap: srcMat.normalMap || null,
  normalScale: new T.Vector2(0.45, 0.45),
  roughness: 0.46,
  metalness: 0.0,
  ior: 1.54,
  specularIntensity: 0.22,
  envMapIntensity: 0.45,
  side: T.DoubleSide,
  alphaTest: corePass ? 0.46 : 0.04,
  transparent: !corePass,
  opacity: corePass ? 1.0 : 0.78,
  depthWrite: corePass,
 });
 if(mat.map) mat.map.anisotropy=8;
 mat.customProgramCacheKey=()=>'v6_hair_'+(corePass?'c':'s')+(isO4saken?'_o':isMakeHuman?'_m':'_g');
 mat.onBeforeCompile=s=>{
  s.uniforms.sun=sun;
  s.vertexShader=`
   attribute vec3 _flow;
   varying vec3 vThread;
   varying vec3 vHeadPos;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vThread = normalize(normalMatrix * _flow);
   vHeadPos = position * 1000. + vec3(0., 291., 47.);
  `);

  s.fragmentShader=`
   varying vec3 vThread;
   varying vec3 vHeadPos;
   uniform vec3 sun;
  `+s.fragmentShader.replace('#include <transmission_fragment>',`
   vec3 F = normalize(vThread);
   vec3 V = normalize(vViewPosition);
   vec3 L = normalize(sun);
   vec3 H = normalize(L + V);
   float t1 = dot(F, H) + 0.085;
   float lobeR = exp(-t1 * t1 * 46.0);
   float t2 = dot(F, H) - 0.145;
   float lobeTRT = exp(-t2 * t2 * 18.0);

   vec3 rimDir = normalize(vec3(-L.x * 0.7, 0.42, -0.78));
   vec3 Hrim = normalize(rimDir + V);
   float rimT = dot(F, Hrim) + 0.04;
   float rimLobe = exp(-rimT * rimT * 22.0);
   float graz = pow(1.0 - abs(dot(normal, V)), 2.2);

   float lit = 0.26 + 0.74 * smoothstep(-0.35, 0.65, dot(normal, L));
   float crownDepth = 0.76 + 0.24 * smoothstep(375., 240., vHeadPos.y);

   totalDiffuse *= crownDepth * (0.84 + 0.16 * smoothstep(-0.4, 0.5, dot(normal, V)));
   float trans = graz * max(0.0, dot(L, -V) * 0.5 + 0.5) * 0.14;
   totalDiffuse += diffuseColor.rgb * vec3(1.12, 0.66, 0.42) * (trans + 0.15 * lobeTRT * lit);

   totalSpecular += (vec3(0.036, 0.032, 0.030) * lobeR + vec3(0.024, 0.015, 0.011) * lobeTRT) * lit;
   totalSpecular += vec3(0.032, 0.025, 0.021) * rimLobe * (0.35 + 0.65 * graz);
   #include <transmission_fragment>
  `);
 };
 return mat;
}

/**
 * Rich Dark Lash & Natural Soft Brow Materials (FIXES pale-grey lash reflection bug!).
 */
export function createLashMaterial(isBrow=false){
 return new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: isBrow ? 0.85 : 0.74,
  metalness: 0.0,
  envMapIntensity: isBrow ? 0.08 : 0.12,
  transparent: isBrow,
  opacity: isBrow ? 0.78 : 1.0,
  depthWrite: !isBrow,
  side: T.DoubleSide,
 });
}
