import * as T from 'three';

// TextureCan Skin 0001, CC0. Linear data, shared by both skin passes.
// Height is a 2048² unsigned byte field quantized from the 16-bit PNG.
async function loadHeight(){
 const response=await fetch(new URL('./relief.bin',import.meta.url));
 if(!response.ok)throw Error('Skin relief: HTTP '+response.status);
 const bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes.length!==2048*2048)throw Error('Incomplete skin relief map');
 const texture=new T.DataTexture(bytes,2048,2048,T.RedFormat);
 texture.flipY=true;
 return texture;
}
const loader=new T.TextureLoader();
const maps=Promise.all([
 loadHeight(),
 loader.loadAsync(new URL('./pores.jpg',import.meta.url).href),
 loader.loadAsync(new URL('./roughness.jpg',import.meta.url).href)
]);
export async function loadSkinMaps(){
 const textures=await maps;
 for(const t of textures){
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 }
 const [relief,occlusion,roughness]=textures;
 return {uReliefMap:{value:relief},uFineAO:{value:occlusion},uRoughMap:{value:roughness}};
}

export const uniforms=`
uniform float uGrain,uOil,uFlush,uTone;
uniform sampler2D uReliefMap,uFineAO,uRoughMap;
vec3 tapSkin(vec2 p){
 return vec3(texture2D(uReliefMap,p).r,texture2D(uRoughMap,p).r,texture2D(uFineAO,p).r);
}
`;
export const zones=`
   // All spatial masks use the undeformed head in millimetres.
   float skinZone=smoothstep(181.,221.,vRest.y)*(1.-smoothstep(370.,398.,vRest.y));
   float bareZone=skinZone*(1.-.95*lip)*(1.-.88*eyeZone);
   float cheek=spot2(ab,vec2(35.,275.),vec2(25.,22.))*front;
   float wing=spot2(ab,vec2(12.7,260.5),vec2(6.7,6.1))*front;
   float trough=spot2(ab,vec2(29.,289.+.009*(ab.x-29.)*(ab.x-29.)),vec2(16.,5.1))*front;
   float bridge=spot2(ab,vec2(1.,280.),vec2(8.,19.))*front;
   float central=spot2(ab,vec2(0.,264.),vec2(15.,11.))*front;
   float browPad=spot2(ab,vec2(13.,329.),vec2(30.,18.))*front;
   float chinPad=spot2(ab,vec2(1.,218.),vec2(18.,10.))*front;
   float innerCheek=spot2(ab,vec2(22.,274.),vec2(13.,13.))*front;
   float oilZone=clamp(.33*tzone+.49*central+.41*bridge+.27*browPad+.24*chinPad+.14*innerCheek,0.,1.);
   // A wrapped chart keeps skin detail in place while the face rotates.
   float theta=atan(vRest.x,vRest.z-31.);
   vec2 chart=vec2(theta*1.273239545,vRest.y/59.);
   chart+=.019*vec2(sin(vRest.y*.082+theta*4.),sin(5.*theta-vRest.y*.041));
   vec2 uv2=mat2(.88,.47,-.47,.88)*chart*1.73+.37;
   float top=1.-smoothstep(346.,371.,vRest.y);
   float detailFade=top*(1.-smoothstep(.40,1.05,length(fwidth(vRest))));
   // Blend in two orthogonal charts where the nostril wall and the
   // underside of the nose would stretch a single cylindrical projection.
   vec3 restN=normalize(cross(dFdx(vRest),dFdy(vRest)));
   vec3 axis=pow(abs(restN),vec3(3.2));
   axis/=max(.001,axis.x+axis.y+axis.z);
   float maskN=spot2(ab,vec2(0.,268.),vec2(23.,27.))*front;
   vec2 sideCoord=vRest.zy/56.+vec2(.128,.329);
   vec2 underCoord=vRest.xz/59.+vec2(.41,.094);
   vec3 blend=vec3(axis.x*maskN,axis.y*maskN,1.-(axis.x+axis.y)*maskN);
   vec3 tile=tapSkin(sideCoord)*blend.x+tapSkin(underCoord)*blend.y+tapSkin(chart)*blend.z;
   float oilBreak=clamp((tile.g-.392)*23.,-1.,1.);
   float reliefA=tile.r-.5;
   float reliefB=texture2D(uReliefMap,uv2).r-.5;
   float poreAO=tile.b-.908;
   float grainAmount=uGrain*bareZone*detailFade*(.52+.24*central+.52*innerCheek+.32*cheek+.14*browPad);
`;
export const colour=`
   float tonePatch=(noise3(vRest*.13+vec3(3.,7.,-2.))-.5);
   float mottling=.44*tonePatch+.36*(noise3(vRest*.32+3.1)-.5)+.20*(noise3(vRest*.71)-.5);
   float melanin=(noise3(vRest*.052+9.)-.5)*.49+mottling*.72;
   float rimNose=spot2(ab,vec2(15.,258.),vec2(3.3,5.2))*front;
   float warm=bareZone*uFlush*(.46*cheek+.33*wing+.40*rimNose+.21*central+.1*chinPad+.90*mottling);
   vec3 blood=vec3(.057,-.105,-.080)*warm+
     vec3(-.086,-.102,-.043)*trough*bareZone*uFlush;
   vec3 pigment=vec3(.24,.32,.39)*melanin*bareZone*uTone;
   float pigmentSpot=smoothstep(.715,.95,noise3(vRest*.60+vec3(5.,.2,8.)))*cheek;
   vec2 speckUV=vRest.xy*.29+.23;
   vec2 speckID=floor(speckUV);
   vec2 center=.2+.6*vec2(H3(vec3(speckID,3.)),H3(vec3(speckID,9.)));
   float fleck=spot2(fract(speckUV),center,vec2(.134,.119));
   pigmentSpot+=fleck*step(.83,H3(vec3(speckID,1.)))*cheek;
   pigment-=vec3(.12,.19,.24)*pigmentSpot*uTone*bareZone;
   diffuseColor.rgb*=max(vec3(.55),1.+blood+pigment+grainAmount*(poreAO*.46+reliefA*.042));
   roughnessFactor=clamp(roughnessFactor+bareZone*(.018-.127*oilZone-.038*cheek+.021*tonePatch)+grainAmount*.116*oilBreak,.16,.80);
`;
export const heightField=`
   relief+=grainAmount*(reliefA*.000123+reliefB*.000036+poreAO*.000037-poreH*.72);
`;
export const oil=`
   // A broad skin reflection with a sharper, broken oil layer on top.
   float glossAmount=bareZone*uOil;
   material.specularColor*=1.+glossAmount*(.30+.24*cheek+.36*oilZone);
   material.clearcoat+=max(0.,1.-material.clearcoat)*clamp(glossAmount*(.047+.156*oilZone+.045*cheek)*(1.-.53*oilBreak*detailFade),0.,.42);
   material.clearcoatRoughness=mix(material.clearcoatRoughness,clamp(.37-.108*oilZone+.102*oilBreak*detailFade,.21,.48),bareZone);
`;
