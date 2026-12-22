const el=id=>document.getElementById(id);
window.failStudio=err=>{
 console.error(err);
 el('veil').hidden=false;
 el('loadText').textContent='模型載入失敗。請確認網路及瀏覽器已開啟 WebGL 2。';
 el('reload').hidden=false;
 el('reload').onclick=()=>location.reload();
};
async function launch(){
 const [config,res]=await Promise.all([fetch('face.json').then(r=>r.json()),fetch('head.bin')]);
 if(!res.ok)throw Error('Model unavailable');
 let count=0;
 const progress=new TransformStream({transform(bytes,ctl){
  count+=bytes.length;const ratio=Math.min(1,count/config.bytes);
  el('loadText').textContent=ratio===1?'正在建立 3D 頭模…':'正在載入臉模　'+Math.round(ratio*100)+'%';
  el('progress').value=ratio*100;ctl.enqueue(bytes);
 }});
 const bytes=await new Response(res.body.pipeThrough(progress).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const n=new DataView(bytes).getUint32(0,true);
 const [size,table]=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n)));
 let off=4+Math.ceil(n/4)*4;
 config.raw=new Uint8Array(bytes.slice(off,off+size));off+=size;
 config.shapes={};
 for(const [part,i,key,len,scale] of table){
  (config.shapes[part]??=[]).push([i,key,scale,new Int16Array(bytes,off,len)]);
  off+=len*2;
 }
 if(off!==bytes.byteLength)throw Error('Incomplete shape data');
 window.sessionData=config;
 await import('./atelier.js');
}
launch().catch(window.failStudio);
