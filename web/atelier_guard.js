import * as T from 'three';

// Test the actual viewing direction in body space, including yaw and zoom offset.
export function robeGuard(stage){
 const mask=document.createElement('div');
 mask.id='robeGuard';mask.hidden=true;mask.setAttribute('role','status');
 mask.innerHTML=`<style>
 #robeGuard:not([hidden]){position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:8;pointer-events:none;background:radial-gradient(ellipse at 50% 40%,#64302b,#241a21 66%,#151217);gap:clamp(4px,1.6vh,16px)}
 #robeGuard svg{width:min(72%,345px);height:62%;filter:drop-shadow(0 14px 18px #10070766)}
 #robeGuard strong{color:#fff0ce;font:700 clamp(15px,2.3vw,25px)/1.4 system-ui;text-align:center;padding:0 12px;text-wrap:balance}
 #robeGuard small{color:#e2b995;font-size:13px}
 @media(prefers-reduced-motion:no-preference){
 #robeGuard:not([hidden]) svg{animation:peek .32s ease-out}
 @keyframes peek{0%{transform:scale(.5) rotate(12deg)}70%{transform:scale(1.065) rotate(-5deg)}100%{transform:scale(1)}}
 }
 </style>
 <svg viewBox="0 0 300 256" aria-hidden="true">
  <defs>
   <radialGradient id="oni" cx=".36" cy=".28" r=".85"><stop stop-color="#ff9459"/><stop offset=".52" stop-color="#d7422c"/><stop offset="1" stop-color="#811e25"/></radialGradient>
   <linearGradient id="fang" x2=".3" y2="1"><stop stop-color="#fff6d8"/><stop offset="1" stop-color="#eba74b"/></linearGradient>
  </defs>
  <g fill="#f7b84b" stroke="#321618" stroke-width="5" stroke-linejoin="round">
   <path d="M89 85Q34 78 44 9Q61 38 108 43ZM211 85Q266 78 256 9Q239 38 192 43Z" fill="url(#fang)"/>
   <path d="M76 111Q4 65 24 131Q32 160 70 164M224 111Q296 65 276 131Q268 160 230 164" fill="#d7472e"/>
   <path d="M150 26C85 26 41 63 48 131Q53 201 105 218Q154 242 196 218Q253 192 252 119C252 61 213 26 150 26Z" fill="url(#oni)"/>
   <path d="M134 105Q101 58 65 90Q69 137 112 128Q132 124 134 105Z" fill="#fff7de"/>
   <circle cx="103" cy="106" r="14" fill="#27131a"/><circle cx="108" cy="101" r="4" fill="white" stroke="none"/>
   <path d="M169 115Q197 80 225 109L200 107Q190 108 169 115ZM65 71Q92 44 136 93Q87 71 65 71ZM168 86Q196 49 231 73Q207 70 168 86Z" fill="#321618"/>
   <path d="M132 132Q150 118 168 132" fill="none" stroke-linecap="round"/>
   <path d="M79 142Q150 167 221 142Q219 207 150 212Q92 205 79 142Z" fill="#451427"/>
   <path d="M88 147L114 153L106 178Z M212 147L186 153L194 178Z" fill="url(#fang)"/>
   <path d="M129 189Q154 170 184 184L201 211C214 245 170 256 155 229Z" fill="#ff7580"/>
   <path d="M156 192L175 216" stroke="#a63549" stroke-linecap="round"/>
  </g>
  <g fill="#ffdb78"><circle cx="132" cy="53" r="4"/><circle cx="150" cy="50" r="4"/><circle cx="168" cy="53" r="4"/>
   <path d="M16 44l4 12 12 4-12 4-4 12-4-12-12-4 12-4Zm253 133 5 14 14 5-14 5-5 14-5-14-14-5 14-5Z"/></g>
 </svg>
 <strong>我知道你想看什麼，但我不給你看</strong>
 <small>拖回來，或雙擊回正</small>`;
 stage.append(mask);
 const up=new T.Vector3(),eye=new T.Vector3();
 return (body,camera)=>{
  const low=body && -up.set(0,1,0).applyQuaternion(body.quaternion)
   .dot(eye.subVectors(camera.position,body.position).normalize());
  const stop=!!body && low>Math.sin((mask.hidden?39:34)*Math.PI/180);
  if(mask.hidden===stop)mask.hidden=!stop;
  return stop;
 };
}
