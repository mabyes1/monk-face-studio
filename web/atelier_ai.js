const $=id=>document.getElementById(id);
const sample='{"eyeSize":35,"noseWidth":-24,"smile":16,"marks":false,"hair":8}';
const isObject=o=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
function parse(value){
 if(typeof value!=='string')return value;
 const code=value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
 try{return JSON.parse(code)}catch{throw Error('JSON 格式有誤，請檢查雙引號、逗號與大括號。')}
}

export function installAssistant({tabs,fit,read,commit,source,busy,toast}){
 const dialog=document.createElement('dialog');
 dialog.id='aiPanel';
 dialog.setAttribute('aria-labelledby','aiTitle');
 dialog.innerHTML=`
  <div class="aiTitleRow"><h2 id="aiTitle">AI 捏臉</h2><span id="aiSource"></span>
   <button id="aiClose" aria-label="關閉">×</button></div>
  <p>複製提示詞給 AI，附上參考照或描述。把它回傳的 JSON 貼在下方，就能一次調整多個部位。</p>
  <div class="aiActions"><button id="aiPrompt">複製給 AI 的提示詞</button><button id="aiCopy">複製目前參數</button></div>
  <small>只複製可調數值。照片和 GNM 骨相留在本機，不會自動傳給 AI。</small>
  <textarea readonly hidden id="aiManual" aria-label="手動複製內容"></textarea>
  <div class="aiTitleRow"><label for="aiJson">貼上 AI 回傳的 JSON</label><button id="aiExample">填入範例</button></div>
  <textarea id="aiJson" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder='{"eyeSize":35, "noseWidth":-24}'></textarea>
  <small>只改列出的項目，數字代表目標值。按 Ctrl + Enter 套用。</small>
  <details id="aiReference">
   <summary>目前數值與參數表</summary>
   <h3>目前數值</h3><pre id="aiValues"></pre>
   <h3>可用欄位、範圍與方向</h3><pre id="aiGuide"></pre>
  </details>
  <div id="aiFeedback" role="status" aria-live="polite"></div>
  <div class="aiActions aiFooter"><button id="aiUndo">復原上次 AI 調整</button><button class="primary" id="aiApply">套用並看結果</button></div>`;
 document.body.append(dialog);
 $('aiOpen').disabled=false;
 const fields={};
 const range=(name,min,max,lo='',hi='')=>({name,min,max,lo,hi});
 fields.base=range('底臉',1,10,'女臉 1–5','男臉 6–10');
 fields.baseWeight=range('底臉混合比例',0,100,'原始','完整');
 for(const tab of tabs)for(const s of tab.sliders){
  fields[s.k]={...range(s.name,s.min,s.max,s.lo,s.hi),default:s.def,group:tab.label};
 }
 const styles=[...$('cuts').children].slice(4).map((b,i)=>[i+4,b.textContent]);
 fields.hair={name:'髮型或帽子',options:Object.fromEntries(styles)};
 for(const [key,name] of Object.entries({marks:'戒疤',glasses:'眼鏡',goblin:'哥布林',gaze:'看鏡頭',accessories:'飾品衣帶',makeup:'臉妝',eyeLayer:'眼妝',lashes:'眉睫'}))
  fields[key]={name,type:'boolean'};
 for(const key of [...fit,'specY','specW','specZ']){
  const el=$(key);
  const name={lift:'髮型高低',hairSize:'整體大小',hairWidth:'左右寬度',hairRoot:'髮根貼合',specY:'眼鏡高低',specW:'鏡框寬度',specZ:'眼鏡前後'}[key];
  fields[key]=range(name,+el.min,+el.max);
 }
 fields.yaw=range('左右轉頭',-180,180,'左','右');
 fields.pitch=range('仰俯',-80,88,'仰','俯');
 fields.zoom=range('縮放',50,220,'遠','近');
 fields.background={name:'背景',options:{0:'深色',1:'紫色',2:'暖色',3:'灰色'}};
 const catalog=Object.entries(fields).map(([key,f])=>{
  const desc=f.options?Object.entries(f.options).map(([i,label])=>i+'='+label).join(' '):
    f.type==='boolean'?'true / false':f.min+'…'+f.max+(f.lo?'（'+f.lo+' → '+f.hi+'）':'');
  return key+' '+f.name+' '+desc;
 }).join('\n');
 const history=[];
 // A fragment is interpreted locally. No eval, code or file access.
 function fromLink(hash){
  const parts=decodeURIComponent(hash.slice(4));
  if(parts.startsWith('{'))return parse(parts);
  const result=Object.create(null);
  for(const pair of parts.split(',')){
   const m=/^([a-zA-Z][a-zA-Z0-9]*):(true|false|-?\d+(?:\.\d+)?)$/.exec(pair.trim());
   if(!m||Object.hasOwn(result,m[1]))throw Error('造型連結格式有誤，請檢查欄位名稱與數值。');
   result[m[1]]=m[2]==='true'?true:m[2]==='false'?false:Number(m[2]);
  }
  return result;
 }
 const describe=()=>({source:source(),current:read(),fields:structuredClone(fields)});
 const prompt=()=>[
  '請幫我調整 3D 捏臉。按照我的要求或附圖，回覆一個扁平 JSON 物件，只寫需要修改的欄位，不要程式碼或解說。',
  '數值是調整後的絕對值。沒寫的欄位維持不變。布林值用 true 或 false。不要自行改變性別、眼鏡、戒疤或哥布林。base 1 的 baseWeight 必須為 0，其他底臉使用 1–100。髮型 5–9 限女臉，10–14 限男臉，4 無髮，15–19 是帽子。',
  'base 1–5 對應女臉 01–05，6–10 對應男臉 01–05。目前為照片臉或示範臉時禁止傳 base 和 baseWeight。不需要照片檔、臉碼或個人骨相。',
  '目前來源為「'+source()+'」。以下是目前數值和欄位範圍。',
  JSON.stringify(read()),catalog
 ].join('\n');
 function validate(raw){
  const data=parse(raw);
  if(!isObject(data)||!Object.keys(data).length)throw Error('請輸入一個或多個調整項目。');
  const patch={};
  for(const [key,value] of Object.entries(data)){
   if(!Object.hasOwn(fields,key))throw Error('找不到「'+key+'」，請查下方參數表。');
   const f=fields[key];
   if(f.type==='boolean'){
    if(typeof value!=='boolean')throw Error(key+' 請用 true 或 false。');
   }else if(f.options){
    if(!Number.isInteger(value)||!Object.hasOwn(f.options,value))throw Error(key+' 請填選項編號。');
   }else if(!Number.isFinite(value)||value<f.min||value>f.max||key==='base'&&!Number.isInteger(value)){
    throw Error(key+' 請填 '+f.min+' 到 '+f.max+' 之間的'+(key==='base'?'整數':'數值')+'。');
   }
   patch[key]=value;
  }
  const current=read();
  if(patch.base!==undefined&&current.base===undefined)throw Error('目前保留照片骨相。請省略 base 和 baseWeight，或先點底臉編號。');
  const base=patch.base??current.base;
  if(patch.baseWeight!==undefined&&(!base||(base===1?patch.baseWeight!==0:patch.baseWeight<1)))
   throw Error('女臉 01 使用 0，其他底臉請使用大於 0 的混合比例。');
  if(patch.base!==undefined&&patch.base!==current.base)patch.baseWeight??=base===1?0:100;
  const male=base===undefined?$('families').children[1].getAttribute('aria-pressed')==='true':base>=6;
  const compatible=v=>v===4||v>=15||(v>=10)===male;
  if(patch.hair!==undefined&&!compatible(patch.hair))throw Error(male?'男臉可選 4、10–19。':'女臉可選 4–9 或 15–19。');
  if(patch.hair===undefined&&!compatible(current.hair))patch.hair=4;
  return patch;
 }
 function apply(raw){
  if(busy())throw Error('請等照片處理完成後再套用。');
  const patch=validate(raw),before=read();
  commit(patch);
  history.push(before);
  if(history.length>12)history.shift();
  return read();
 }
 function undo(){
  if(busy()||!history.length)return false;
  commit(history.pop());
  return true;
 }
 Object.assign(window.sculptAPI,{describe,snapshot:read,patch:apply,undoPatch:undo});
 const input=$('aiJson'),msg=$('aiFeedback');
 function status(s,bad=false){msg.textContent=s;msg.classList.toggle('bad',bad)}
 function refresh(){
  $('aiUndo').disabled=!history.length;
  $('aiValues').textContent=JSON.stringify(read());
  $('aiSource').textContent=source();
 }
 function open(){
  if(busy())return toast('請等照片處理完成後再試。');
  refresh();status('');input.value='';dialog.showModal();dialog.scrollTop=0;$('aiPrompt').focus({preventScroll:true});
 }
 function close(){dialog.close()}
 async function copy(text){
  try{await navigator.clipboard.writeText(text);status('已複製，可以貼到 AI 對話裡。')}
  catch{const el=$('aiManual');el.hidden=false;el.value=text;el.select();status('請手動複製選取的文字。')}
 }
 $('aiGuide').textContent=catalog;
 $('aiOpen').onclick=open;
 $('aiClose').onclick=close;
 $('aiPrompt').onclick=()=>copy(prompt());
 $('aiCopy').onclick=()=>copy(JSON.stringify(read()));
 $('aiExample').onclick=()=>{input.value=sample;input.focus()};
 $('aiUndo').onclick=()=>{if(undo()){refresh();close();toast('已復原上次 AI 調整')}};
 $('aiApply').onclick=()=>{
  try{apply(input.value);refresh();status('');close();toast('已套用 AI 調整')}
  catch(e){status(e.message,true)}
 };
 input.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('aiApply').click()}};
 dialog.onclose=()=>{$('aiManual').hidden=true;$('aiManual').value='';$('aiReference').open=false};
 function fromHash(){
  if(location.hash==='#ai'){if(!dialog.open)open();return}
  if(location.hash.startsWith('#ai=')){
   try{apply(fromLink(location.hash));if(dialog.open)close()}
   catch(e){if(!dialog.open)open();status(e.message,true)}
  }
 }
 fromHash();
 window.addEventListener('hashchange',fromHash);
 return ()=>{history.length=0};
}
