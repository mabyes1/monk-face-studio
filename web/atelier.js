import {installAssistant} from './atelier_ai.js';
import {bindGoblin,exportGoblin} from './atelier_goblin.js';
import {loadSkinMaps} from './atelier_skin.js';
import {robeGuard} from './atelier_guard.js';
import {createMonk} from './atelier_monk.js';
import {createTongue} from './atelier_tongue.js';
import {bindCompact,exportCompact} from './atelier_compact.js';
import {bindGaze} from './atelier_gaze.js';
import * as T from 'three';
import {markedSkin} from './atelier_marks.js';
import {installPortrait,portraitExport,fitPhoto} from './atelier_photo.js';
import {glasses} from './atelier_glasses.js';
import {hatModel} from './atelier_hats.js';
import {silkHair,scalpSampler} from './atelier_silk.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
 buildPortraitEnv,
 createLashMaterial,
 createSculptSkinMaterial,
 createSculptIrisMaterial,
 createSculptCorneaMaterial,
} from './v6_sculpt_materials.js';

const $=id=>document.getElementById(id), d=window.sessionData;

function decode(base){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base);
 const raw=atob(base), bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}

// --- Slider Definitions (grouped by facial region) ---
const MORPH_KEYS=d.targets;
const TABS = [
 {
  id: 'face', label: '臉型骨相',
  sliders: [
   {k:'midfaceLen', name:'中庭長短', min:-100, max:250, def:0, randomSpan:200, lo:'緊湊幼態', hi:'修長成熟'},
   {k:'faceLen',    name:'臉型長短',   min:-100, max:100, def:0, lo:'短幼態', hi:'修長成熟'},
   {k:'faceWid',    name:'臉頰寬窄',   min:-100, max:100, def:0, lo:'精緻小臉', hi:'飽滿肉感'},
   {k:'jawSlim',    name:'下顎線收放', min:-100, max:100, def:0, lo:'俐落 V 臉', hi:'柔和圓顎'},
   {k:'cheekBone',  name:'顴骨收放',   min:-100, max:100, def:0, lo:'柔順平滑', hi:'立體高級'},
   {k:'chinLen',    name:'下巴長短',   min:-100, max:100, def:0, lo:'小巧短下巴', hi:'修長尖下巴'},
   {k:'chinPoint',  name:'下巴尖翹',   min:-100, max:100, def:0, lo:'圓潤微收', hi:'精巧微翹'},
   {k:'forehead',   name:'額頭飽滿',   min:-100, max:100, def:0, lo:'柔和偏低', hi:'飽滿高顱頂'},
   {k:'earTuck',    name:'耳朵貼合',   min:-100, max:100, def:0, lo:'貼頭小耳', hi:'精靈微翹'},
  ]
 },
 {
  id: 'eyes', label: '眼眉神韻',
  sliders: [
   {k:'aegyo',name:'臥蠶飽滿度',min:-100,max:100,def:0,lo:'平滑',hi:'飽滿'},
   {k:'eyeSize',    name:'眼睛大小',       min:-100, max:100, def:0, lo:'細長內斂', hi:'水靈大眼'},
   {k:'eyeHeight',  name:'眼裂圓度 (開眼)', min:-100, max:100, def:0, lo:'魅惑細長', hi:'杏眼水圓'},
   {k:'eyeTilt',    name:'眼尾上揚 (狐狸眼)', min:-100, max:100, def:0, lo:'無辜狗狗眼', hi:'魅惑狐狸眼'},
   {k:'eyeSpace',   name:'眼距寬窄',       min:-100, max:100, def:0, lo:'集中深邃', hi:'舒展幼態'},
   {k:'eyeDepth',   name:'眼窩深邃',       min:-100, max:100, def:0, lo:'柔淺東亞', hi:'深邃混血'},
   {k:'browHeight', name:'眉型高低',       min:-100, max:100, def:0, lo:'英氣壓眉', hi:'溫柔挑眉'},
   {k:'browArch',   name:'眉峰弧度',       min:-100, max:100, def:0, lo:'平直韓眉', hi:'微挑柳葉眉'},
   {k:'irisScale',  name:'美瞳放大',       min:-25,  max:35,  def:4, lo:'自然小瞳', hi:'水汪大瞳', shader:true},
   {k:'irisTone',   name:'瞳色深淺',       min:-100, max:100, def:0, lo:'黑曜深瞳', hi:'混血琥珀', shader:true},
   {k:'catchlight', name:'眼神光強度',     min:0,    max:160, def:105, lo:'收斂', hi:'閃亮含水', shader:true},
  ]
 },
 {
  id: 'noselip', label: '鼻唇立體',
  sliders: [
   {k:'noseLen',    name:'鼻子長短',   min:-100, max:100, def:0, lo:'精緻短鼻', hi:'修長挺鼻'},
   {k:'noseWidth',  name:'鼻翼寬窄',   min:-100, max:100, def:0, lo:'精緻窄鼻', hi:'圓潤鼻翼'},
   {k:'noseBridge', name:'鼻樑挺度',   min:-100, max:100, def:0, lo:'柔和小鼻', hi:'高挺立體'},
   {k:'noseTip',    name:'鼻頭微翹',   min:-100, max:100, def:0, lo:'經典直鼻', hi:'甜辣微翹'},
   {k:'philtrum',   name:'人中長短',   min:-100, max:100, def:0, lo:'緊湊幼態', hi:'修長成熟'},
   {k:'mouthWidth', name:'嘴寬窄',     min:-100, max:100, def:0, lo:'櫻桃小口', hi:'大氣寬唇'},
   {k:'lipPlump',   name:'嘴唇豐滿',   min:-100, max:100, def:0, lo:'清冷薄唇', hi:'欲感嘟嘟唇'},
   {k:'lipSmile',   name:'嘴角弧度',   min:-100, max:100, def:0, lo:'高冷微抿', hi:'勾人壞笑'},
   {k:'smile',      name:'微笑表情',   min:0,    max:100, def:55, lo:'無表情', hi:'甜美微笑', shader:true},
  ]
 },
 {
  id: 'makeup', label: '妝容光影',
  sliders: [
   {k:'skinPores', name:'毛孔深度', min:0, max:180, def:100, lo:'平滑', hi:'明顯', shader:true, unit:'%'},
   {k:'skinFlush', name:'皮下血色', min:0, max:180, def:100, lo:'淡', hi:'紅潤', shader:true, unit:'%'},
   {k:'skinVariation', name:'膚色變化', min:0, max:180, def:100, lo:'均勻', hi:'豐富', shader:true, unit:'%'},
   {k:'skinOil', name:'油脂反光', min:0, max:180, def:100, lo:'霧面', hi:'水亮', shader:true, unit:'%'},
   {k:'skinBright', name:'膚色白皙',   min:-50,  max:50,  def:4,  lo:'健康小麥', hi:'冷白透亮', shader:true},
   {k:'skinWarm',   name:'冷暖調色',   min:-50,  max:50,  def:-4, lo:'粉冷白皮', hi:'暖蜜桃肌', shader:true},
   {k:'blush',      name:'腮紅紅暈',   min:0,    max:180, def:45, lo:'素顏', hi:'微醺欲感', shader:true},
   {k:'eyeMakeup',  name:'煙燻眼妝',   min:0,    max:150, def:35, lo:'裸眼', hi:'魅惑眼影', shader:true},
   {k:'liner', name:'上眼線濃度', min:0, max:100, def:0, lo:'無', hi:'深棕', shader:true},
   {k:'wing', name:'眼線尾長', min:0, max:100, def:0, lo:'貼眼尾', hi:'延長', shader:true},
   {k:'lowerShade', name:'下眼尾暈染', min:0, max:100, def:0, lo:'無', hi:'深邃', shader:true},
   {k:'lidRose', name:'玫瑰棕眼影', min:0, max:100, def:0, lo:'無', hi:'濃郁', shader:true},
   {k:'lipTint',    name:'唇色濃淡',   min:-50,  max:100, def:18, lo:'溫柔裸粉', hi:'妖豔紅棕', shader:true},
   {k:'lipGloss',   name:'水光唇釉',   min:0,    max:150, def:85, lo:'絲絨霧面', hi:'鏡面水光', shader:true},
   {k:'light',      name:'主光方向',   min:-110, max:110, def:-26, lo:'左側打光', hi:'右側打光', shader:true},
   {k:'keyPower',   name:'棚燈亮度',   min:60,   max:150, def:100, lo:'暗調神秘', hi:'明亮棚拍', shader:true},
  ]
 }
];

const bases=Array.from({length:10},(_,i)=>(i<5?'女臉 ':'男臉 ')+String(i%5+1).padStart(2,'0'));
const baseKeys=MORPH_KEYS.filter(k=>k.startsWith('base'));
const additional=[
 ['chinDepth','下巴前後','後收','前凸'],
 ['jawForward','下顎前後','後移','前移'],
 ['chinWidth','下巴寬度','窄','寬'],
 ['chinThickness','下巴厚度','薄','厚'],
 ['chinFold','唇下凹槽','平滑','深凹'],
 ['jawAngle','下顎角張度','內收','外展'],
 ['jawHeight','下顎角高低','低','高'],
 ['lowerLipOut','下唇前後','內收','前推'],
 ['mouthDepth','嘴部前後','內收','前推'],
 ['upperLipOut','上唇前後','內收','前推'],
 ['cheekFull','臉頰飽滿','清瘦','圓潤'],
 ['templeWidth','太陽穴寬度','窄','寬'],
 ['cheekHeight','顴骨高度','低','高'],
 ['foreheadSlope','額頭前傾','後斜','前傾'],
 ['noseProjection','鼻尖前後','後收','前伸'],
 ['noseRoot','山根高度','低','高'],
 ['noseWing','鼻翼高低','低','高'],
 ['browDepth','眉骨前後','淺','突出'],
 ['outerBrow','眉尾高度','低','高'],
 ['upperLipBow','唇峰曲線','平緩','鮮明']
].map(([k,name,lo,hi])=>({k,name,lo,hi,min:-100,max:100,def:0}));
const jawKeys=['jawSlim','chinLen','chinPoint'];
const jawExisting=TABS[0].sliders.filter(s=>jawKeys.includes(s.k));
TABS[0].sliders=TABS[0].sliders.filter(s=>!jawKeys.includes(s.k)).concat(additional.slice(10,14));
TABS[1].sliders.push(...additional.slice(17,19));
TABS[2].sliders.push(...additional.slice(14,17),additional[19]);
TABS.unshift({id:'jaw',label:'下巴下顎',sliders:[...additional.slice(0,4),...jawExisting,...additional.slice(4,10)]});
// Keep original keys and ranges for saved MUSE6 / MUSE7 faces.
const detail=(k,name,lo,hi,min=-100)=>({k,name,lo,hi,min,max:100,def:0});
const [,faceTab,eyeTab,noseTab]=TABS;
faceTab.sliders.unshift(
 detail('maxillaDepth','上顎前後','後收','前推'),
 detail('paranasalFull','鼻翼旁飽滿度','凹陷','飽滿'),
 detail('maxillaWidth','上顎寬度','內收','外展'),
 detail('zygomaSpan','顴弓外寬','內收','外擴'),
 detail('malarFront','蘋果肌前後','平緩','立體'),
 detail('submalar','顴骨下方凹凸','凹陷','飽滿'),
 detail('cheekTaper','嘴角兩側臉寬','內收','外放'),
 detail('perioral','嘴角周圍厚度','平薄','飽滿'));
eyeTab.label='眼型';
const brows=eyeTab.sliders.filter(sl=>sl.k.toLowerCase().includes('brow'));
eyeTab.sliders=eyeTab.sliders.filter(sl=>!brows.includes(sl));
eyeTab.sliders.splice(1,0,
 detail('innerCanthusX','眼頭開展','向內延伸','向外收'),
 detail('innerCanthusY','眼頭高低','下移','上移'),
 detail('outerCanthusX','眼尾長度','縮短','延長'),
 detail('outerCanthusY','眼尾高低','下垂','上挑'),
 detail('upperLidCurve','上眼瞼弧線','平直','上拱'),
 detail('lowerLidCurve','下眼瞼弧線','下彎','上提'));
const browTab={id:'brows',label:'眉睫',sliders:[
 detail('browDensity','眉毛濃淡','稀淡','濃密',-50),
 detail('browThick','眉毛厚度','細眉','粗眉'),
 detail('lashLength','睫毛長度','短','長'),...brows]};
const lipKeys=['smile','lipSmile','mouthWidth','lipPlump','upperLipBow','philtrum'];
const lipSliders=lipKeys.map(k=>noseTab.sliders.find(sl=>sl.k===k));
noseTab.label='鼻型';
noseTab.sliders=noseTab.sliders.filter(sl=>!lipKeys.includes(sl.k));
noseTab.sliders.find(sl=>sl.k==='noseWidth').name='鼻子整體寬度';
noseTab.sliders.unshift(
 detail('tipSize','鼻頭大小','小巧','渾圓'),
 detail('alaWidth','鼻翼獨立收放','內收','外展'),
 detail('alaFlare','鼻翼厚度','平薄','突出'),
 {...detail('nasalShade','鼻孔陰影','淺','深',0),shader:true});
if(MORPH_KEYS.includes('mouthOpen'))lipSliders.unshift(
 detail('mouthOpen','張嘴','閉合','張開',0),
 detail('teethShow','露齒','自然','露齒笑',0));
if(MORPH_KEYS.includes('tongueOut'))lipSliders.splice(2,0,
 detail('tongueOut','吐舌','收回','伸出',0),
 {...detail('tongueDrop','舌尖下垂','挺直','放鬆',0),def:85},
 detail('tongueShake','舌尖微抖','關閉','活潑',0));
const smileTab={id:'smile',label:'嘴唇笑容',sliders:lipSliders};
TABS.splice(3,1,browTab,noseTab,smileTab);
const chinFix={chinDepth:-34,jawForward:-12,chinThickness:-15};
const complexion=[[1,1,1],[.83,.765,.705],[1.065,1.055,1.055],[.97,.945,.945],[.74,.665,.62]];
const skinColor=()=>complexion[baseIndex()-5]??[1,1,1];
const bare={skinBright:-3,skinWarm:1,blush:2,eyeMakeup:0,lipTint:-20,lipGloss:9,irisScale:-2,smile:9,catchlight:92};
let hairIndex=location.hash==='#silk'?5:location.hash==='#hats'?15:4;
const isHat=()=>hairIndex>=15;
const fits=[new Map(),new Map()];
const normalFit={lift:0,hairSize:100,hairWidth:100,hairRoot:95};
const currentFit=()=>fits[+isMale()].get(hairIndex)??normalFit;
const fitControls=Object.keys(normalFit).map(key=>{
 const input=$(key),reset=$(key+'Reset'),value=$(key+'Value');
 function change(n){
  if(hairIndex===4)return;
  fits[+isMale()].set(hairIndex,{...currentFit(),[key]:n});
  redraw();
 }
 input.oninput=()=>change(+input.value);
 reset.onclick=input.labels[0].ondblclick=()=>change(normalFit[key]);
 return {key,input,reset,value};
});
const textures=d.web?Promise.resolve([]):Promise.all(['Silk.png','Cuts1.png','Cuts2.png','Cuts3.png'].map(s=>new T.TextureLoader().loadAsync(s)));
let forehead=scalpSampler();
let hairTextures;
const waiting=new Set();
function fetchHair(style){
 const index=[0,2,3,3,3,1,1,1,2,2][style-5];
 if(hairTextures[index])return true;
 if(!waiting.has(index)){
  waiting.add(index);
  toast('正在載入髮型…');
  new T.TextureLoader().loadAsync(['Silk.png','Cuts1.png','Cuts2.png','Cuts3.png'][index])
   .then(tex=>{tex.anisotropy=8;hairTextures[index]=tex;redraw()})
   .catch(()=>{hairIndex=4;redraw();toast('髮型載入失敗，請再試一次')})
   .finally(()=>waiting.delete(index));
 }
 return false;
}
const lastWear=[{hats:15,hair:5},{hats:16,hair:10}];
function showCuts(){
 const category=$('library').value;
 [...$('cuts').children].forEach((b,i)=>{
  const show=category==='hats'?i>=15:isMale()?i>=10&&i<15:i>=5&&i<10;
  b.hidden=i!==4&&!show;
 });
}
$('library').onchange=()=>{
 showCuts();
 hairIndex=lastWear[+isMale()][$('library').value];
 redraw();
};
let skinMaps=[],activeFamily=-1;
let marksEnabled=true;
const skinSlot=()=>activeFamily;
const markedMaps=[];
function syncMarks(){
 const enabled=marksEnabled;
 if(!enabled&&pose)robeMode('',false);
 if(($('monastic').hidden||$('pray').disabled===enabled))robeUI();
 $('marks').classList.toggle('active',enabled);
 $('marks').setAttribute('aria-pressed',String(enabled));
 U.marks.value=enabled?1:0;
 if(!skinMaps.length)return;
 const base=skinMaps[skinSlot()];
 const tex=enabled?(markedMaps[skinSlot()]??=markedSkin(base,meshes.find(o=>o.name==='Skin').m.geometry)):base;
 skinPrepassMat.map=skinMainMat.map=tex;
}
$('marks').onclick=()=>{
 marksEnabled=!marksEnabled;
 redraw();
};
const saved=[null,null];
const isMale=()=>baseIndex()>=5;
const neutral=sl=>isMale()?(bare[sl.k]??sl.def):sl.def;

const state = {};
const sliderMeta = {};
for(const tab of TABS){
 for(const sl of tab.sliders){
  state[sl.k] = neutral(sl);
  sliderMeta[sl.k] = sl;
 }
}

for(const k of [...baseKeys,...MORPH_KEYS.filter(k=>k.startsWith('example'))]){sliderMeta[k]={def:0,min:0,max:100};state[k]=0;}
// The goblin flag travels in both MUSE and GNM recipes, independently of the sliders.
sliderMeta.goblin={min:0,max:1,def:0};state.goblin=0;
const rolls=[];
const fixedOnRoll=new Set(['light','keyPower','smile','mouthOpen','teethShow','tongueOut','tongueDrop',
 'tongueShake','nasalShade','lipGloss','catchlight','skinPores','skinVariation','skinFlush','skinOil']);
function clearRolls(){rolls.length=0;$('undoRoll').disabled=true}
$('goblin').onclick=()=>{state.goblin=+!state.goblin;redraw()};
$('randomFace').onclick=()=>{
 const previous={};
 for(const tab of TABS)for(const sl of tab.sliders){
  // Leave the pose, lighting, skin material and chosen base/portrait in place.
  if(fixedOnRoll.has(sl.k))continue;
  previous[sl.k]=state[sl.k];
  const range=sl.randomSpan??(sl.max-sl.min);
  const span=range*(tab.id==='makeup' ? .18 : .28);
  state[sl.k]=Math.round(T.MathUtils.clamp(neutral(sl)+(2*Math.random()-1)*span,sl.min,sl.max));
 }
 rolls.push(previous);if(rolls.length>24)rolls.shift();
 $('undoRoll').disabled=false;
 clearUndo();syncInputs();redraw();
};
$('undoRoll').onclick=()=>{
 if(!rolls.length)return;
 Object.assign(state,rolls.pop());
 $('undoRoll').disabled=!rolls.length;
 clearUndo();syncInputs();redraw();
};
function clearUndo(){undoChin=null;$('restoreChin').disabled=true;}
function baseIndex(){return baseKeys.findIndex(k=>state[k]>0)+1}
let clearAssistant=()=>{};
function chooseBase(idx){clearAssistant();clearRolls();if(d.web)state.example0=state.example1=0;baseKeys.forEach((k,i)=>state[k]=i+1===idx?100:0)}
const rawGlb = d.raw;
// Local photo mode is enabled only by the loopback launcher.
const portrait={active:false,identity:null,busy:false,slot:MORPH_KEYS.length+1};
function syncPortrait(){
 if(!d.photoMode)return;
 $('portraitBack').hidden=!portrait.identity;
 $('savePortrait').hidden=!portrait.active;
 $('portraitBack').classList.toggle('active',portrait.active);
 $('portraitBack').setAttribute('aria-pressed',String(portrait.active));
 $('familyRow').querySelector('span').textContent=portrait.active?'切換材質，保留骨相':'男女分開保留微調';
}
function portraitDefaults(male){
 for(const k in sliderMeta)state[k]=sliderMeta[k].def;
 chooseBase(male?5:0);
 Object.assign(state,male?bare:{},{smile:0,eyeMakeup:0,lipGloss:10,blush:2});
}
function usePortrait(recipe){
 clearRolls();
 const male=recipe?recipe.male:isMale();
 const goblin=state.goblin;
 portrait.active=true;
 portraitDefaults(male);
 if(!recipe)state.goblin=goblin;
 marksEnabled=false;
 layers=[true,true,true,true];
 if(recipe){
  for(const [k,v] of Object.entries(recipe.sliders)){
   const sl=sliderMeta[k];
   if(Object.hasOwn(sliderMeta,k)&&!baseKeys.includes(k)&&Number.isFinite(v))state[k]=T.MathUtils.clamp(v,sl.min,sl.max);
  }
  hairIndex=Math.max(4,recipe.hair);
  if(hairIndex!==4)lastWear[+male][isHat()?'hats':'hair']=hairIndex;
  fits[+male].set(hairIndex,recipe.fit);
  layers=recipe.layers;marksEnabled=recipe.marks;
  glassesOn=recipe.glasses;setGaze(recipe.gaze!==false);
  for(const k of ['specY','specW','specZ'])$(k).value=recipe[k];
  syncGlasses();
 }
 $('library').value=hairIndex>=5&&!isHat()?'hair':'hats';
 clearUndo();syncInputs();showCuts();orient();resize();
}
function faceCode(){
 const compact={};
 for(const k in state)if(state[k]!==sliderMeta[k].def)compact[k]=state[k];
 if(!portrait.active)return 'MUSE7:'+btoa(JSON.stringify(compact));
 for(const k of baseKeys)delete compact[k];
 return 'GNM1:'+btoa(JSON.stringify({identity:portrait.identity,male:isMale(),sliders:compact,
  hair:hairIndex,fit:currentFit(),layers,marks:marksEnabled,glasses:glassesOn,gaze:gazeOn,
  specY:+$('specY').value,specW:+$('specW').value,specZ:+$('specZ').value}));
}
async function readPortrait(file,recipe=null){
 if(portrait.busy)return;
 if(recipe){
  const r=recipe;
  if(!Array.isArray(r.identity)||r.identity.length!==253||!r.identity.every(Number.isFinite)||
   !Number.isInteger(r.hair)||r.hair<0||r.hair>=$('cuts').children.length||
   typeof r.male!=='boolean'||!Array.isArray(r.layers)||r.layers.length!==4||!r.layers.every(x=>typeof x==='boolean')||
   !['marks','glasses'].every(k=>typeof r[k]==='boolean')||!['specY','specW','specZ'].every(k=>Number.isFinite(r[k]))||
   !r.sliders||!r.fit||!Object.keys(normalFit).every(k=>Number.isFinite(r.fit[k])&&r.fit[k]>=+$(k).min&&r.fit[k]<=+$(k).max))
   throw Error('bad portrait');
 }
 const info=$('portraitInfo'),status=$('portraitStatus');
 info.classList.remove('error');
 if(!recipe&&(!file||file.size>32*1024*1024||!/\.(jpe?g|png)$/i.test(file.name))){
  info.classList.add('error');status.textContent='請選擇 32 MB 以內的單人 JPG 或 PNG。';return;
 }
 portrait.busy=true;
 info.classList.add('busy');
 $('pickPortrait').disabled=$('importCode').disabled=true;
 status.textContent=recipe?'正在依臉碼重建骨相':'正在本機載入 GNM，照片不會傳到外部';
 let preview=false;
 try{
  await fitPhoto(recipe?JSON.stringify(recipe.identity):file,!!recipe,payload=>{
   if(payload.message){status.textContent=payload.message;return}
   tongueRig?.clear();
   installPortrait(meshes,portrait.slot,payload,decode);
   portrait.identity=payload.identity;
   forehead=scalpSampler();
   if(!preview)usePortrait(recipe);
   else redraw();
   preview=true;
  });
  status.textContent=(recipe?'已還原照片臉':'骨相完成')+' · 點編號比較底臉，按「照片臉」切回。臉碼含個人骨相，請妥善保存。';
 }catch(e){
  info.classList.add('error');
  status.textContent=preview?'精修中斷，已保留初版骨相。':e.message;
  console.error(e);
 }finally{
  portrait.busy=false;info.classList.remove('busy');
  $('pickPortrait').disabled=$('importCode').disabled=false;
 }
}
// Expose the same non-biometric editing controls to chat tools and the dialog.
// Explicitly list the fields so a portrait's identity and file never leave it.
const aiLayers=['makeup','eyeLayer','lashes','accessories'];
const aiSpecs=['specY','specW','specZ'];
function assistantValues(){
 const i=baseIndex();
 const v={};
 if(!(portrait.active||state.example0||state.example1)){
  v.base=i+1;v.baseWeight=i?state[baseKeys[i-1]]:0;
 }
 for(const tab of TABS)for(const sl of tab.sliders)v[sl.k]=state[sl.k];
 for(const [i,k] of aiLayers.entries())v[k]=!!layers[i];
 for(const k of aiSpecs)v[k]=+$(k).value;
 const [y,p,z]=portraitView??[yaw,pitch,zoom];
 return {...v,hair:hairIndex,...currentFit(),glasses:glassesOn,marks:marksEnabled,goblin:!!state.goblin,
  gaze:gazeOn,yaw:((y%360+540)%360)-180,pitch:p,zoom:z,background:moodIdx};
}
function applyAssistant(patch){
 stop();clearUndo();clearRolls();
 const next={...assistantValues(),...patch};
 if(pose)robeMode('',false);
 if(next.base!==undefined){
  if(isMale()!==(next.base>=6))saved[activeFamily]={face:{...state},hairIndex};
  baseKeys.forEach((key,i)=>state[key]=i+2===next.base?next.baseWeight:0);
 }
 for(const tab of TABS)for(const sl of tab.sliders)state[sl.k]=next[sl.k];
 layers=aiLayers.map(k=>next[k]);
 state.goblin=+next.goblin;marksEnabled=next.marks;glassesOn=next.glasses;setGaze(next.gaze);
 for(const k of aiSpecs)$(k).value=next[k];
 hairIndex=next.hair;
 fits[+isMale()].set(hairIndex,Object.fromEntries(Object.keys(normalFit).map(k=>[k,next[k]])));
 $('library').value=hairIndex<5||isHat()?'hats':'hair';
 if(hairIndex!==4)lastWear[+isMale()][$('library').value]=hairIndex;
 yaw=next.yaw;pitch=next.pitch;zoom=next.zoom;
 window.sculptAPI.setMood(next.background);
 showCuts();syncGlasses();syncInputs();resize();
}
function setupWebsite(){
 $('importCode').onclick=()=>{
  const panel=$('importPanel');panel.returnValue='cancel';$('recipeText').value='';panel.showModal();$('recipeText').focus();
 };
 $('importPanel').onclose=()=>{if($('importPanel').returnValue==='apply')applyCode($('recipeText').value)};
 $('shareFace').onclick=async()=>{
  const style={face:faceCode(),hairIndex,fit:currentFit(),layers,marksEnabled,glassesOn,gazeOn,spec:['specY','specW','specZ'].map(k=>+$(k).value)};
  const url=location.href.split('#')[0]+'#look='+btoa(JSON.stringify(style));
  try{await navigator.clipboard.writeText(url);toast('已複製造型網址，貼給朋友就能看到這張臉')}
  catch{prompt('複製造型網址',url)}
 };
 if(location.hash.startsWith('#look=')){
  try{
   const look=JSON.parse(atob(location.hash.slice(6)));
   if(typeof look.face!=='string'||!look.face.startsWith('MUSE7:')||!Number.isInteger(look.hairIndex)||look.hairIndex<4||look.hairIndex>=$('cuts').children.length||
    !Array.isArray(look.layers)||look.layers.length!==4||!Array.isArray(look.spec)||look.spec.length!==3||
    !Object.keys(normalFit).every(k=>Number.isFinite(look.fit[k])&&look.fit[k]>=+$(k).min&&look.fit[k]<=+$(k).max))throw Error();
   window.sculptAPI.apply(look.face);
   hairIndex=look.hairIndex;fits[+isMale()].set(hairIndex,look.fit);
   layers=look.layers.map(Boolean);marksEnabled=!!look.marksEnabled;glassesOn=!!look.glassesOn;setGaze(!!look.gazeOn);
   ['specY','specW','specZ'].forEach((k,i)=>$(k).value=look.spec[i]);
   $('library').value=hairIndex<5||isHat()?'hats':'hair';
   if(hairIndex!==4)lastWear[+isMale()][$('library').value]=hairIndex;
   showCuts();syncGlasses();resize();
  }catch{toast('造型網址不完整，已載入預設臉')}
 }
 for(let i=0;i<2;i++)$('sample'+i).onclick=()=>{
  window.sculptAPI.apply({...bare,goblin:state.goblin,smile:0,...(i?{baseYao:100}:{}),['example'+i]:100});
  hairIndex=4;marksEnabled=false;glassesOn=false;syncGlasses();layers=[true,true,true,true];
  $('wardrobe').hidden=true;$('dress').setAttribute('aria-expanded','false');
  orient(0);resize();
 };
 if(matchMedia('(max-width:600px)').matches){
  $('copyCode').textContent='複製碼';$('importCode').textContent='匯入碼';$('downloadGlb').textContent='GLB';
  $('demoButton').textContent='照片示範';
  $('dress').textContent='帽子與髮型';
  const labels=['下顎','臉型','眼型','眉睫','鼻型','嘴唇','妝容'];
  [...$('tabBar').children].forEach((button,i)=>button.textContent=labels[i]);
 }
 $('demoButton').onclick=()=>$('demoPanel').showModal();
 $('homeView').onclick=()=>orient();
 $('zoomIn').onclick=()=>{zoom=Math.min(220,zoom+12);redraw()};
 $('zoomOut').onclick=()=>{zoom=Math.max(50,zoom-12);redraw()};
 $('dress').onclick=()=>{
  const open=$('wardrobe').hidden;
  $('wardrobe').hidden=!open;$('dress').setAttribute('aria-expanded',String(open));resize();
 };
 $('veil').remove();
}
function enablePhotoMode(){
 const input=$('portraitFile'),stage=$('stage');
 $('pickPortrait').hidden=$('portraitInfo').hidden=false;
 $('pickPortrait').onclick=()=>input.click();
 $('savePortrait').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([faceCode()],{type:'text/plain'}));
  link.download='Portrait.gnm';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 };
 const panel=$('importPanel'),file=$('recipeFile');
 $('openRecipe').onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f)return;
  $('recipeText').value=f.size>128*1024?'檔案太大，請選擇臉碼檔。':await f.text();
 };
 panel.onclose=()=>{if(panel.returnValue==='apply')applyCode($('recipeText').value)};
 $('importCode').onclick=()=>{
  panel.returnValue='cancel';$('recipeText').value='';panel.showModal();$('recipeText').focus();
 };
 input.onchange=()=>{const file=input.files[0];input.value='';if(file)readPortrait(file)};
 stage.ondragover=e=>{e.preventDefault();stage.classList.add('isDrop')};
 stage.ondragleave=()=>stage.classList.remove('isDrop');
 stage.ondrop=e=>{e.preventDefault();stage.classList.remove('isDrop');readPortrait(e.dataTransfer.files[0])};
 $('portraitBack').onclick=()=>{
  if(!portrait.identity||portrait.active)return;
  portrait.active=true;chooseBase(isMale()?5:0);clearUndo();syncInputs();redraw();
 };
}


// --- WebGL 2 Portrait Studio Setup ---
const rr=new T.WebGLRenderer({
 canvas:document.querySelector('canvas'),
 alpha:true,
 antialias:true,
 preserveDrawingBuffer:true,
});
rr.setPixelRatio(d.web?Math.min(1.6,Math.max(1.15,devicePixelRatio)):Math.min(2, devicePixelRatio * 1.6));
rr.toneMapping=T.ACESFilmicToneMapping;
rr.toneMappingExposure=1.04;
rr.outputColorSpace=T.SRGBColorSpace;
rr.shadowMap.enabled=true;
rr.shadowMap.type=T.PCFShadowMap;

const scene=new T.Scene();
const cam=new T.PerspectiveCamera(30, 1, 0.01, 3);
const group=new T.Group();
scene.add(group);

const portraitEnv=buildPortraitEnv(rr);
scene.environment=portraitEnv.texture;
scene.environmentIntensity=0.55;

const key=new T.DirectionalLight(0xfff6f0, 1.50);
key.castShadow=true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera,{left:-0.30,right:0.30,top:0.30,bottom:-0.30,near:0.35,far:2.4});
key.shadow.camera.updateProjectionMatrix();
key.shadow.radius=9;
key.shadow.normalBias=0.00075;
key.shadow.bias=-0.00022;
scene.add(key, key.target);

const rim=new T.DirectionalLight(0xffe9dc, 0.98);
rim.position.set(0.72, 0.52, -0.82);
scene.add(rim);

const kicker=new T.DirectionalLight(0xdce8ff, 0.52);
kicker.position.set(-0.78, 0.36, -0.75);
scene.add(kicker);

const hemi=new T.HemisphereLight(0xfff5f0, 0xf2dbd4, 0.60);
scene.add(hemi);

const lightDir={value:new T.Vector3()};
const U = {
 skinMaps:await loadSkinMaps(),
 skinPores:{value:1},skinFlush:{value:1},skinVariation:{value:1},skinOil:{value:1},
 robe:{value:0},bodyColor:{value:new T.Color()},
 goblin:{value:0},marks:{value:0},hat:{value:0},sideburn:{value:0},maleSide:{value:0},aegyo:{value:0},hairShade: {value:0},hairOffset:{value:0},
 skinBright: {value: 0},
 skinWarm:   {value: 0},
 blush:      {value: 0.45},
 eyeMakeup:  {value: 0.35},
 nasalShade:{value:0},liner:{value:0},wing:{value:0},lowerShade:{value:0},lidRose:{value:0},
 lipTint:    {value: 0.18},
 lipGloss:   {value: 0.85},
 irisScale:  {value: 1.04},
 irisTone:   {value: 0},
 catchlight: {value: 1.05},
};

const sssTarget=new T.WebGLRenderTarget(1, 1, {type:T.HalfFloatType});


let meshes=[], skinPrepassMat=null, skinMainMat=null;
let yaw=0, pitch=3, zoom=88, drag=null;
let tongueRig=null;
let monk=null,pose='',poseStart=0,poseTicket=0,lastPose=0,portraitView=null;
const robeTone=new T.Color(),goblinTint=new T.Color(.24,1.02,.32);
const guard=robeGuard($('stage'));
function robeUI(){
 $('monastic').hidden=false;
 for(const mode of ['pray','sweep']){
  $(mode).disabled=!marksEnabled;
  $(mode).classList.toggle('active',pose===mode);
  $(mode).setAttribute('aria-pressed',String(pose===mode));
 }
 $('stage').classList.toggle('robed',!!pose);
 $('backToFace').hidden=!pose;
 $('robeHint').textContent=!marksEnabled?'勾選戒疤後可試穿':pose?'拖曳轉身 · GLB 僅匯出頭模':'選動作看全身';
 $('downloadGlb').textContent=pose?'下載頭模 GLB':d.web?'下載 GLB':'下載無髮 GLB ↓';
}
function robeMode(next,render=true){
 if(!meshes.length||next&&!marksEnabled)return;
 if(next===pose)next='';
 stop();cancelAnimationFrame(poseTicket);
 if(next){
  monk??=createMonk(scene);
  if(!pose){portraitView=[yaw,pitch,zoom];yaw=-8;pitch=4;zoom=85}
  poseStart=performance.now();
 }else if(pose){
  monk.root.visible=false;group.scale.setScalar(1);
  [yaw,pitch,zoom]=portraitView;portraitView=null;
 }
 pose=next;
 robeUI();
 if(render)resize();
 if(pose)poseTicket=requestAnimationFrame(poseStep);
}
function poseStep(now){
 if(!pose)return;
 if(!spinning&&!document.hidden&&now-lastPose>1000/32){
  lastPose=now;redraw();
 }
 poseTicket=requestAnimationFrame(poseStep);
}
{
 for(const mode of ['pray','sweep'])$(mode).onclick=()=>robeMode(mode);
 $('backToFace').onclick=()=>robeMode('');
}

let spinning=false, lastT=0, ticket=0;
let layers=[true, true, true, true];
let activeTab=0;
const setActive=(id,i)=>[...$(id).children].forEach((b,n)=>{
 if(b.classList.contains('active')!==(n===i))b.classList.toggle('active',n===i);
 if(b.getAttribute('aria-pressed')!==String(n===i))b.setAttribute('aria-pressed',String(n===i));
});

// --- Build Tabbed RPG Slider Panel ---
const tabBar = $('tabBar'), sliderList = $('sliderList');
const inputEls = {}, valEls = {};
function sliderText(sl,value){
 return (sl.min<0&&value>0?'+':'')+value+(sl.unit||'');
}

TABS.forEach((tab, idx) => {
 const btn = document.createElement('button');
 btn.textContent = tab.label;
 btn.onclick = () => selectTab(idx);
 tabBar.appendChild(btn);

 const pane = document.createElement('div');
 pane.className = 'pane';
 pane.id = 'pane_' + tab.id;
 if(tab.id==='makeup'){
  const choices=document.createElement('div');
  choices.className='picks';choices.style.marginBottom='10px';
  for(const [name,values] of [['卸眼妝',[0,0,0,0,0]],['平拉眼線',[30,81,92,25,51]],['自然眼線',[24,54,34,18,22]],['玫瑰棕',[38,74,66,44,62]],['深棕煙燻',[92,87,72,68,70]]]){
   const b=document.createElement('button'); b.textContent=name;
   b.onclick=()=>{
    ['eyeMakeup','liner','wing','lowerShade','lidRose'].forEach((k,i)=>state[k]=values[i]);
    syncInputs();redraw();
   };
   choices.appendChild(b);
  }
  pane.appendChild(choices);
 }
 for(const sl of tab.sliders){
  const row = document.createElement('div');
  row.className = 'srow';
  row.innerHTML = `
   <div class="shead"><span class="sname">${sl.name}</span><output class="sval"></output></div>
   <div class="sctrl"><span class="send">${sl.lo}</span><input type="range" min="${sl.min}" max="${sl.max}" step="1" value="${sl.def}"><span class="send r">${sl.hi}</span></div>
  `;
  const inp = row.querySelector('input');
  const out = row.querySelector('output');
  inp.setAttribute('aria-label',sl.name);
  if(sl.k==='midfaceLen')inp.title='固定眼睛，連動鼻底、嘴巴與下巴。舊上限 +100，現在可調到 +250。';
 inp.dataset.key=sl.k;
 inputEls[sl.k] = inp;
  valEls[sl.k] = out;
  inp.oninput = () => {
   state[sl.k] = +inp.value;
   out.textContent = sliderText(sl,state[sl.k]);

   redraw();
  };
  // Double-click slider label to reset that single slider!
  row.querySelector('.shead').title = '雙擊重設此項';
  row.querySelector('.shead').ondblclick = () => {
   state[sl.k] = neutral(sl);
   syncInputs();
   redraw();
  };
  if(sl.k==='tongueOut'){
   const help=document.createElement('div');help.className='tipHelp';
   help.textContent='吐舌超過三分之一後，可以撥動或按住舌尖拖曳，放開會回彈。';
   row.appendChild(help);
  }
  pane.appendChild(row);
 }
 sliderList.appendChild(pane);
});

function selectTab(idx){
 activeTab = idx; sliderList.scrollTop=0;
 setActive('tabBar', idx);
 [...sliderList.children].forEach((el, i) => el.classList.toggle('show', i === idx));
}

function syncInputs(){
 for(const k in inputEls){
  const sl = sliderMeta[k];
  inputEls[k].value = state[k];
  valEls[k].textContent = sliderText(sl,state[k]);
 }
}
syncInputs();
selectTab(0);

// --- Render Portrait ---
const groom=new T.Group(), styles=[];
const eyewear=glasses();
group.add(groom,eyewear);
let gazeOn=true,aimEyes=null;
function setGaze(value){
 gazeOn=value;
}
let glassesOn=false;
function syncGlasses(){
 eyewear.visible=glassesOn;
 $('glasses').classList.toggle('active',glassesOn);
 $('glasses').setAttribute('aria-pressed',String(glassesOn));
 $('optics').hidden=!glassesOn;
 eyewear.position.set(0,+$('specY').value*.001,+$('specZ').value*.001);
 eyewear.scale.x=+$('specW').value*.00001;
}
function resetGlasses(){
 for(const el of $('optics').querySelectorAll('input'))el.value=el.defaultValue;
 syncGlasses();
}
$('glasses').onclick=()=>{glassesOn=!glassesOn;syncGlasses();resize()};
$('specReset').onclick=()=>{resetGlasses();redraw()};
for(const el of $('optics').querySelectorAll('input'))el.oninput=()=>{syncGlasses();redraw()};
syncGlasses();
let undoChin=null;
function switchFamily(next){
 if(activeFamily===next)return;
 clearAssistant();
 const goblin=state.goblin;
 clearRolls();
 if(activeFamily>=0)saved[activeFamily]={face:{...state},hairIndex};
 const last=saved[next];
 if(last){
  Object.assign(state,last.face);
  hairIndex=last.hairIndex;
 }else{
  for(const k in sliderMeta)state[k]=sliderMeta[k].def;
  chooseBase(next?5:0);
  Object.assign(state,next?bare:{...d.initial,...chinFix});
  hairIndex=location.hash==='#hats'?16:4;
 }
 state.goblin=goblin;
 clearUndo();syncInputs();
 redraw();
}
[...$('families').children].forEach((b,i)=>b.onclick=()=>{
 if(!portrait.active)return switchFamily(i);
 chooseBase(i?5:0);
 if(hairIndex>=5&&hairIndex<15)hairIndex=lastWear[i].hair;
 clearUndo();syncInputs();redraw();
});
function syncFamily(){
 const male=isMale();
 if($('compareContour'))$('compareContour').hidden=baseIndex()!==5;
 if(+male===activeFamily)return;
 activeFamily=+male;
 $('library').value=hairIndex>=5&&!isHat()?'hair':'hats';
 showCuts();
 setActive('families',activeFamily);
 [...$('bases').children].forEach((b,i)=>b.hidden=(i>=5)!==male);
 if(skinMaps.length)skinPrepassMat.map=skinMainMat.map=skinMaps[skinSlot()];
}
function refreshHair(){
 const demo=d.web&&(state.example0||state.example1);
 if(d.web){
  const img=$('sourceSample');img.hidden=!demo;
  if(demo&&img.getAttribute('src')!==(state.example0?'demo0.png':'demo1.png'))img.src=state.example0?'demo0.png':'demo1.png';
 }
 syncPortrait();setActive('bases',portrait.active||demo?-1:baseIndex());setActive('cuts',hairIndex);
 $('current').textContent=(state.goblin?'哥布林 · ':'')+(demo?'示範骨相':portrait.active?'照片臉':bases[baseIndex()])+'　/　'+$('cuts').children[hairIndex].textContent;
 groom.visible=hairIndex!==4;
 const fit=currentFit();
 const hatUI=isHat()||(hairIndex===4&&$('library').value==='hats');
 const labels=hatUI?['帽子高低','整體大小','左右寬度','鬢角濃度']:['髮型高低','整體大小','左右寬度','髮根服貼'];
 fitControls.forEach(({input,reset},i)=>{
  const name=labels[i],lbl=input.labels[0];
  if(lbl.textContent!==name){
   lbl.textContent=name;lbl.title='雙擊重設'+name;
   reset.title='點一下重設'+name;reset.setAttribute('aria-label','重設'+name);
  }
 });
 for(const {key,input,reset,value} of fitControls){
  input.disabled=reset.disabled=!groom.visible||(key==='hairRoot'&&hairIndex<5);
  const n=fit[key];
  if(+input.value!==n)input.value=n;
  const text=key==='lift'?(n>0?'+':'')+n+' mm':n+'%';
  if(value.value!==text)value.value=text;
 }
 const mm=fit.lift,scale=fit.hairSize/100,width=scale*fit.hairWidth/100;
 // Scale about the forehead so changing size leaves the chosen hairline height intact.
 groom.scale.set(width,scale,scale);
 groom.position.set(0,mm*.001+.064*(1-scale),.043*(1-scale));
 if(!groom.visible)return;
 if(isHat()){
  const item=styles[hairIndex]??=hatModel(hairIndex-15);
  groom.scale.set(Math.max(.945,1+(width-1)*.56),Math.max(.94,scale),1+(scale-1)*.5);
  groom.position.set(0,mm*.001+.017*(1-scale),-.014*(1-groom.scale.z));
  if(groom.children[0]!==item.obj){groom.clear();groom.add(item.obj)}
  return;
 }
 if(hairIndex>=5){
  if(d.web&&!fetchHair(hairIndex)){groom.visible=false;return}
  const item=styles[hairIndex]??=silkHair(hairTextures,lightDir,hairIndex,false);
  item.depth.value=forehead(meshes.find(x=>x.name==='Skin').m);
  item.contact.value=fit.hairRoot*.01;
  item.lift.value=mm*.001;
  item.fit.value.set(width,scale);
  if(groom.children[0]!==item.obj){groom.clear();groom.add(item.obj)}
  return;
 }

}
for(const [i,b] of [...$('bases').children].entries()){
 b.onclick=()=>{portrait.active=false;chooseBase(i);clearUndo();redraw()};
}
for(const [i,b] of [...$('cuts').children].entries())b.onclick=()=>{hairIndex=i;if(i!==4)lastWear[+isMale()][$("library").value]=i;redraw()};
$('restoreChin').disabled=true;
$('retract').onclick=()=>{
 stop();
 undoChin=Object.fromEntries(Object.keys(chinFix).map(k=>[k,state[k]]));
 for(const [k,v] of Object.entries(chinFix))state[k]=Math.max(-100,state[k]+v);
 $('restoreChin').disabled=false;
 syncInputs();selectTab(0);orient(yaw<-10?6:2);
};
$('restoreChin').onclick=()=>{
 if(!undoChin)return;
 Object.assign(state,undoChin);undoChin=null;
 $('restoreChin').disabled=true;syncInputs();redraw();
};


function renderPortrait(){
 if(!meshes.length)return;
 if(pose){
  groom.visible=false;
  setActive('bases',portrait.active?-1:baseIndex());syncPortrait();
  const label=(state.goblin?'哥布林 · ':'')+(portrait.active?'照片臉':bases[baseIndex()])+'　/　'+$(pose).textContent;
  if($('current').textContent!==label)$('current').textContent=label;
 }else refreshHair();
 if(d.web){
  tongueRig?.beforeBake();
  for(const o of meshes)if(o.name!=='Skin'&&o.name!=='Lashes')o.bake();
 }
 aimEyes?.(cam,gazeOn);
 // The tongue needs this frame's lower lip, including the compact skin morphs.
 if(d.web)for(const o of meshes)if(o.name==='Skin'||o.name==='Lashes')o.bake();
 tongueRig?.sync(state,yaw,pitch);
 if(pose||!state.tongueOut){
  const hint=$('stage').querySelector('.hint'),msg=pose?'拖曳轉身 · 滾輪縮放 · 雙擊回正':d.web?'拖曳轉頭 · 雙擊回正':'拖曳轉頭 · 滾輪縮放 · 雙擊回正';
  if(hint.textContent!==msg)hint.textContent=msg;
 }
 if(skinPrepassMat && skinMainMat){
  const n=Math.min(pose?512:1152, rr.domElement.width);
  sssTarget.setSize(n, n);
  for(const item of meshes){
   if(item.name==='Skin') item.m.material=skinPrepassMat;
   else {item.savedVis=item.m.visible; item.m.visible=false;}
  }
  const wasHair=groom.visible;groom.visible=eyewear.visible=false;
  if(pose)monk.root.visible=false;
  rr.setRenderTarget(sssTarget);
  rr.render(scene, cam);
  rr.setRenderTarget(null);
  for(const item of meshes){
   if(item.name==='Skin') item.m.material=skinMainMat;
   else item.m.visible=item.savedVis;
  }
  eyewear.visible=glassesOn;groom.visible=wasHair;rr.shadowMap.autoUpdate=wasHair||!!pose;
  if(pose)monk.root.visible=true;
 }
 rr.render(scene, cam);
 rr.shadowMap.autoUpdate=true;
}

function expressionWeight(k){
 const tongue=(state.tongueOut||0)/100;
 if(k==='mouthOpen')return Math.max(state.mouthOpen/100,Math.min(.93,tongue*2.3));
 if(k==='teethShow')return state.teethShow/100*(1-.46*expressionWeight('mouthOpen'));
 if(k==='tongueOut')return tongue;
 return state[k]/100;
}
function redraw(){
 if(skinMaps.length){
  syncFamily();syncMarks();
  skinPrepassMat.color.setRGB(...skinColor());
  skinMainMat.color.copy(skinPrepassMat.color);
 }
 const monster=+!!state.goblin;
 if(U.goblin.value!==monster){
  U.goblin.value=monster;
  $('goblin').classList.toggle('active',!!monster);
  $('goblin').setAttribute('aria-pressed',String(!!monster));
  $('goblin').title=monster?'變回原貌':'保留現在的五官，變成哥布林';
 }
 U.robe.value=+!!pose;
 U.aegyo.value=state.aegyo/100;
 U.nasalShade.value=state.nasalShade/100;
 U.hairOffset.value=currentFit().lift;
 U.hairShade.value=!pose&&hairIndex>=5&&!isHat()?1:0;
 U.hat.value=!pose&&isHat()?1:0;
 U.sideburn.value=currentFit().hairRoot/100;
 U.maleSide.value=+isMale();
 // Skin texture remains independent of the cosmetic layers.
 for(const k of ['skinPores','skinFlush','skinVariation','skinOil'])U[k].value=state[k]/100;
 // Sync live shader uniforms
 U.skinBright.value = state.skinBright / 50;
 U.skinWarm.value   = state.skinWarm / 50;
 U.blush.value      = state.blush / 100;
 U.eyeMakeup.value  = state.eyeMakeup / 100;
 for(const k of ['liner','wing','lowerShade','lidRose'])U[k].value=state[k]/100;
 U.lipTint.value    = state.lipTint / 100;
 U.lipGloss.value   = state.lipGloss / 100;
 U.irisScale.value  = 1.0 + state.irisScale / 100;
 U.irisTone.value   = state.irisTone / 100;
 U.catchlight.value = state.catchlight / 100;

 if(!layers[0]){
  for(const k of ['skinBright','skinWarm','blush','lipTint','lipGloss','nasalShade'])U[k].value=0;
 }
 if(!layers[1]){
  for(const k of ['eyeMakeup','liner','wing','lowerShade','lidRose','irisTone','catchlight'])U[k].value=0;
  U.irisScale.value=1;
 }
 const a = state.light * Math.PI / 180;
 const kp = state.keyPower / 100;
 key.intensity = 1.50 * kp;
 hemi.intensity = 0.60 * (0.7 + 0.3 * kp);
 key.position.set(Math.sin(a), 0.50, Math.cos(a));
 lightDir.value.copy(key.position).normalize();

 // Sync all GPU morph target weights across all primitives!
 const smileW = state.smile / 100;
 for(const item of meshes){
  const {m, name, mat, isAccessory} = item;
  if(name==='Brows'){
   mat.opacity=Math.min(1.,.78+state.browDensity*.004);
   mat.color.setScalar(1.-state.browDensity*.005);
  }
  if(m.morphTargetInfluences && m.morphTargetInfluences.length >= MORPH_KEYS.length + 1){
   m.morphTargetInfluences[0] = smileW;
   for(let j=0; j<MORPH_KEYS.length; j++){
    m.morphTargetInfluences[j + 1] = (portrait.active||state.example0||state.example1)&&MORPH_KEYS[j].startsWith('base')?0:expressionWeight(MORPH_KEYS[j]);
   }
  }
  if(m.morphTargetInfluences?.length>portrait.slot)m.morphTargetInfluences[portrait.slot]=+portrait.active;
  if(isAccessory)m.visible=!pose&&layers[3]&&!isMale();
  else if(name==='Lashes'||name==='Brows')m.visible=layers[2];
  else m.visible=true;
  if(m.visible)m.material=mat;
 }

 const degrees=Math.round(yaw)+'°';
 if($('angle').textContent!==degrees)$('angle').textContent=degrees;

 const z = zoom / 100;
 const el = $('stage');
 const aspect = Math.max(0.5, el.clientWidth / Math.max(1, el.clientHeight));
 cam.aspect = aspect;
 cam.fov = 2 * Math.atan(0.355 / (2 * z * 0.62)) * 180 / Math.PI;
 group.position.set(0, -0.008 + 0.125 * Math.pow(Math.min(1, Math.max(0, (1 - z) / 0.54)),2), -0.62);
 group.quaternion.setFromEuler(new T.Euler(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, 'YXZ'));
 if(pose){
  robeTone.setRGB(...skinColor()).multiplyScalar(T.MathUtils.clamp(1+state.skinBright*.011,.46,1.5));
  if(monster)robeTone.multiply(goblinTint);
  U.bodyColor.value.setHex(isMale()?0xd2a596:0xdeb3a5).multiply(robeTone);
  monk.show(pose,isMale(),(performance.now()-poseStart)/1000,group,yaw,pitch,zoom,aspect,cam,robeTone);
 }
 cam.updateProjectionMatrix();
 if(guard(pose && monk.root,cam)){
  rr.setRenderTarget(null);
  rr.clear();
  return;
 }
 key.target.position.copy(pose?monk.root.position:group.position);
 key.position.copy(lightDir.value).multiplyScalar(1.4).add(key.target.position);
 renderPortrait();
}

function stop(){ticket++; spinning=false; $('spin').textContent='轉一圈';}
function orient(i=0){
 stop();
 yaw=i===6?-90:i===2?90:0;
 pitch=i===8?64:i===0?3:0;
 zoom=i===8?127:i===0?85:92;
 redraw();
}
$('stage').ondblclick=()=>orient();
function resize(){
 const el=$('stage');
 rr.setSize(el.clientWidth, el.clientHeight, false);
 redraw();
}

// --- Dynamic Sculpted GLB Exporter (patches weights + recipe into GLB header!) ---
function makeGlb(){
 const dv = new DataView(rawGlb.buffer, rawGlb.byteOffset, rawGlb.byteLength);
 const oldJsonLen = dv.getUint32(12, true);
 const doc = JSON.parse(new TextDecoder().decode(rawGlb.subarray(20, 20 + oldJsonLen)));
 if(!d.web)doc.meshes[0].weights = [state.smile / 100, ...MORPH_KEYS.map(expressionWeight)];
 doc.extras = {sculptRecipe: {...state}};
 const writes=d.web?exportCompact(doc,meshes):portrait.active?portraitExport(doc,meshes,portrait.slot,MORPH_KEYS):[];
 // exportCompact already includes the current tongue pose in its vertex buffer.
 if(!d.web)tongueRig?.bake(doc,writes);
 if(portrait.active)doc.extras.portraitCode=faceCode();
 if(isMale()){
  const mesh=doc.meshes[0];
  const skin=doc.materials.find(m=>m.name==='Skin');
  skin.pbrMetallicRoughness.baseColorTexture.index=mesh.extras.rowanTexture;
  skin.pbrMetallicRoughness.baseColorFactor=[...skinColor(),1];
  mesh.primitives=mesh.primitives.filter(p=>!['Jewelry','Strap'].includes(doc.materials[p.material].name));
 }
 if(state.goblin)exportGoblin(doc,meshes.find(o=>o.name==='Skin').m,writes);
 // Standalone GLB viewers have no access to the skin shader. Embed the
 // selected marked albedo without modifying either of the original textures.
 let extra=null;
 if(marksEnabled){
  const tex=markedMaps[skinSlot()]??=markedSkin(skinMaps[skinSlot()],meshes.find(o=>o.name==='Skin').m.geometry);
  extra=decode(tex.image.toDataURL('image/png').split(',')[1]);
  const skin=doc.materials.find(m=>m.name==='Skin');
  const idx=doc.textures[skin.pbrMetallicRoughness.baseColorTexture.index].source;
  const offset=rawGlb.byteLength-28-oldJsonLen;
  doc.images[idx]={name:'Scalp marks',mimeType:'image/png',bufferView:doc.bufferViews.length};
  doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:extra.byteLength});
  doc.buffers[0].byteLength=offset+extra.byteLength;
 }
 let jsonBytes = new TextEncoder().encode(JSON.stringify(doc));
 const pad = (4 - (jsonBytes.length % 4)) % 4;
 const paddedJson = new Uint8Array(jsonBytes.length + pad);
 paddedJson.set(jsonBytes);
 paddedJson.fill(0x20, jsonBytes.length);

 const binPart = rawGlb.subarray(20 + oldJsonLen);
 const out = new Uint8Array(20 + paddedJson.length + binPart.length + (extra?Math.ceil(extra.byteLength/4)*4:0));
 const odv = new DataView(out.buffer);
 odv.setUint32(0, 0x46546C67, true); // 'glTF'
 odv.setUint32(4, 2, true);
 odv.setUint32(8, out.length, true);
 odv.setUint32(12, paddedJson.length, true);
 odv.setUint32(16, 0x4E4F534A, true); // 'JSON'
 out.set(paddedJson, 20);
 out.set(binPart, 20 + paddedJson.length);
 for(const [offset,values] of writes)out.set(values,28+paddedJson.length+offset);
 if(extra){
  out.set(extra,20+paddedJson.length+binPart.length);
  odv.setUint32(20+paddedJson.length,out.length-28-paddedJson.length,true);
 }

 return out;
}
function exportSculptedGlb(){
 const out=makeGlb();
 const url = URL.createObjectURL(new Blob([out], {type: 'model/gltf-binary'}));
 const a = document.createElement('a');
 a.href = url;
 a.download = (portrait.active?'Portrait':bases[baseIndex()])+'_Sculpted.glb';
 a.click();
 setTimeout(() => URL.revokeObjectURL(url), 5000);
 toast('已下載無髮模型與臉部配方');
}

function toast(msg){
 const t = $('toast');
 t.textContent = msg;
 t.classList.add('on');
 clearTimeout(t._tm);
 t._tm = setTimeout(() => t.classList.remove('on'), 2600);
}

// Recipe Copy / Import (like Nioh / Elden Ring character codes!)
$('copyCode').onclick = async () => {
 const code=faceCode();
 try { await navigator.clipboard.writeText(code); toast(portrait.active?'已複製骨相與微調值，僅供本機照片捏臉版匯入':'捏臉碼已複製到剪貼簿！可在本頁匯入'); }
 catch { prompt('請複製以下捏臉碼：', code); }
};

$('importCode').onclick=()=>applyCode(prompt('貼上捏臉碼'));
async function applyCode(raw){
 if(!raw) return;
 try {
  if(raw.trim().startsWith('GNM1:')){
   if(!d.photoMode)return toast('請從「Start.cmd」開啟本機版匯入骨相');
   return await readPortrait(null,JSON.parse(atob(raw.trim().slice(5))));
  }
  const txt = /^MUSE[67]:/.test(raw.trim()) ? atob(raw.trim().slice(6)) : raw.trim();
  const obj = JSON.parse(txt);
  window.sculptAPI.apply(obj);
  toast('捏臉碼已套用！');
 } catch(e) { toast('捏臉碼格式有誤'); }
};

$('resetTab').onclick = () => {
 clearRolls();
 for(const sl of TABS[activeTab].sliders) state[sl.k] = neutral(sl);
 clearUndo();syncInputs();  redraw();
};
$('resetAll').onclick = () => {
 clearAssistant();
 clearRolls();
 fits[+isMale()].delete(hairIndex);
 const male=isMale();
 for(const k in sliderMeta) state[k] = sliderMeta[k].def;
 if(male){chooseBase(5);Object.assign(state,bare)}
 layers = [true,true,true,true];marksEnabled=true;glassesOn=false;resetGlasses();setGaze(true);
 if(portrait.active){portraitDefaults(male);marksEnabled=false}
 clearUndo();syncInputs();  orient(0);
};
$('downloadGlb').onclick = exportSculptedGlb;

// Backdrop mood toggle
const moods=[
 'radial-gradient(ellipse at 38% 30%, #3d3331, #221c1b 58%, #120f10)',
 'radial-gradient(ellipse at 32% 28%, #2c1e2a, #17121b 60%, #0b090e)',
 'radial-gradient(ellipse at 32% 25%, #ded2c9, #ab9a93 58%, #6e605c)',
 'radial-gradient(ellipse at 32% 30%, #c6c0be, #968f8e 58%, #655f60)',
];
let moodIdx = 0;
$('mood').onclick = () => {
 moodIdx = (moodIdx + 1) % moods.length;
 $('stage').style.background = moods[moodIdx];
 $('mood').textContent = ['深色背景','紫色背景','暖色背景','灰色背景'][moodIdx];
};


$('stage').onpointerdown = e => {
 if(!e.isPrimary)return;
 stop();
 drag=!pose&&tongueRig?.grab(e)?null:[e.clientX,e.clientY,yaw,pitch];
 $('stage').setPointerCapture(e.pointerId);
};
$('stage').onpointermove = e => {
 if(!e.isPrimary)return;
 if(!drag){if(!pose)tongueRig?.move(e);return}
 yaw = drag[2] + (e.clientX - drag[0]) * 0.45;
 pitch = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.4, -80, 88);
  redraw();
};
$('stage').onpointerup = $('stage').onlostpointercapture = $('stage').onpointercancel = e=>{if(e.isPrimary){drag=null;tongueRig?.release(e)}};
$('stage').onwheel = e => {
 e.preventDefault();
 zoom = T.MathUtils.clamp(zoom - Math.sign(e.deltaY) * 7, 50, 220);
 redraw();
};

$('spin').onclick = () => {
 if(spinning){stop(); return;}
 const from = yaw;
 spinning = true; lastT = performance.now(); const id = ticket; $('spin').textContent = '暫停';
 function step(t){
  if(!spinning || id !== ticket) return;
  yaw = from + Math.min(360, (t - lastT) * 0.030);
  redraw();
  if(yaw < from + 360) requestAnimationFrame(step);
  else {stop(); yaw = from; redraw();}
 }
 requestAnimationFrame(step);
};

// Load GLB
new GLTFLoader().parseAsync(rawGlb.buffer, '').then(async({scene:root,parser}) => {
 hairTextures=await textures;
 for(const tex of hairTextures)tex.anisotropy=8;
 const rowanMap=await parser.getDependency('texture',parser.json.meshes[0].extras.rowanTexture);
 rowanMap.colorSpace=T.SRGBColorSpace;
 rowanMap.anisotropy=8;
 group.add(root);
 root.traverse(m => {
  if(!m.isMesh) return;
  const name = m.material.name;
  const isAccessory = (name==='Jewelry' || name==='Strap');
  m.castShadow = isAccessory;
  m.receiveShadow = (name==='Skin' || isAccessory);
  let mat = m.material;
  if(name==='Skin'){
   bindGoblin(m.geometry);
   if(mat.map) mat.map.anisotropy = 8;
   skinMaps=[mat.map,rowanMap];
   skinPrepassMat = createSculptSkinMaterial(mat.map, sssTarget, true, U);
   skinMainMat = createSculptSkinMaterial(mat.map, sssTarget, false, U);
   if(d.web)for(const material of [skinMainMat,skinPrepassMat])material.defines.COMPACT_HEAD=1;
   mat = skinMainMat;
  }else if(name==='Mouth'){
   // Ambient occlusion in the oral cavity. Use the posed position so the
   // tongue picks up light only where it actually clears the lower lip.
   mat.customProgramCacheKey=()=> 'oral-depth-v1';
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 oralPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
     '#include <project_vertex>\noralPoint=transformed*1000.;');
    shader.fragmentShader='varying vec3 oralPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
     'float depth=oralPoint.z-.009*oralPoint.x*oralPoint.x;\n'+
     'float cavity=smoothstep(53.,81.,depth);\n'+
     'outgoingLight*=.055+.915*cavity*cavity;\n#include <opaque_fragment>');
   };
  }else if(name.startsWith('Iris')){
   if(mat.map) mat.map.anisotropy = 8;
   mat = createSculptIrisMaterial(mat.map, lightDir, U);
  }else if(name.startsWith('Cornea')){
   mat = createSculptCorneaMaterial(lightDir, U);
   m.renderOrder = 4;
  }else if(name==='Lashes'){
   mat = createLashMaterial(false);
   m.renderOrder = 5;
  }else if(name==='Brows'){
   mat = createLashMaterial(true);
   m.renderOrder = 3;
  }
  meshes.push({m, name, mat, isAccessory,bake:d.web?bindCompact(m,name,d):null});
 });
 aimEyes=bindGaze(meshes,MORPH_KEYS);
 const rig=parser.json.meshes[0].extras.tongueRig;
 if(rig){
  tongueRig=createTongue({
   compact:d.web?d.shapes.Mouth:null,
   rig,slot:MORPH_KEYS.indexOf('tongueOut')+1,mouth:meshes.find(o=>o.name==='Mouth').m,skin:meshes.find(o=>o.name==='Skin').m,
   head:group,camera:cam,stage:$('stage'),paint:()=>{
    if(document.hidden||spinning||pose)return;
    rr.shadowMap.autoUpdate=false;rr.render(scene,cam);rr.shadowMap.autoUpdate=true;
   }
  });
 }
 $('status').remove();
 Object.assign(state,d.initial,chinFix);syncInputs();
 orient(0); resize();
 // Expose programmatic CLI / AI Sculpt API + URL #MUSE6:... auto-load!
 window.sculptAPI = {
  keys: () => Object.keys(sliderMeta),
  meta: () => sliderMeta,
  get: () => ({...state}),
  code: faceCode,
  apply: (objOrCode, resetFirst=true) => {
   let obj = objOrCode;
   if(typeof obj === 'string'){
    const s = obj.trim();
    if(s.startsWith('GNM1:'))return applyCode(s);
    obj = JSON.parse(/^MUSE[67]:/.test(s) ? atob(s.slice(6)) : s);
   }
   if(!obj || typeof obj!=='object'||Array.isArray(obj)||baseKeys.filter(k=>obj[k]>0).length>1)throw Error('bad recipe');
   if(resetFirst)portrait.active=false;
   const requested=baseKeys.findIndex(k=>+obj[k]>0)+1;
   if(resetFirst || requested){
    if((requested>=5)!==isMale())switchFamily(+(requested>=5));
    chooseBase(requested);
   }
   if(resetFirst){ for(const k in sliderMeta)state[k]=sliderMeta[k].def; }
   for(const [k, v] of Object.entries(obj || {})){
    if(Object.hasOwn(sliderMeta,k) && Number.isFinite(+v)) state[k] = T.MathUtils.clamp(+v, sliderMeta[k].min, sliderMeta[k].max);
   }
   clearUndo();syncInputs();  redraw();
   return window.sculptAPI.code();
  },
  setCamera: (y, p, z) => {
   stop(); yaw = y; pitch = p; zoom = z; redraw();
  },
  setMood: (idx) => {
   moodIdx = ((idx % moods.length) + moods.length) % moods.length;
   $('stage').style.background = moods[moodIdx];
   $('mood').textContent = ['深色背景','紫色背景','暖色背景','灰色背景'][moodIdx];
  },
  setLayers: (arr) => { layers = arr.slice(0, 4); redraw(); },
  exportGlbBytes: () => Array.from(makeGlb()),
 };
 if(location.hash==='#goblin'){state.goblin=1;redraw()}
 if(location.hash==='#marks')orient(8);
 if(location.hash==='#men'||location.hash==='#mensHair')switchFamily(1);
 if(location.hash==='#mensHair'){hairIndex=10;$('library').value='hair';showCuts();redraw()}
 if(location.hash && /^#MUSE[67]:/.test(location.hash)){
  try { window.sculptAPI.apply(decodeURIComponent(location.hash.slice(1)), true); } catch(e){}
 }
 if(d.photoMode)enablePhotoMode();
 if(d.web)setupWebsite();
 clearAssistant=installAssistant({
  tabs:TABS,fit:Object.keys(normalFit),read:assistantValues,commit:applyAssistant,toast,
  busy:()=>portrait.busy,source:()=>portrait.active?'本機照片臉':state.example0||state.example1?'示範臉':bases[baseIndex()]
 });
 document.body.dataset.ready = '1';
 new ResizeObserver(resize).observe($('stage'));
}).catch(err => {if(d.web)window.failStudio(err);else if($('status'))$('status').textContent = err.message;console.error(err)});
