// 메뉴·버튼·상자의 가운데 맞춤과 안쪽 여백을 재는 검사 (2026-12-29). 사용: node 여백검사.js <사이트 폴더> [--모두]
// 까닭: ☰ 메뉴 「화면 설정」 상자가 왼쪽 위로 치우쳐 보였는데 아무 검사도 못 잡았다. 버튼 안의 글자만 재고, 그 버튼들을 담은 상자의 안쪽 여백과 줄끼리의 양끝은 안 쟀기 때문
// 재는 법: 접은 폰(344px)·펼친 폴드(768px)·PC(1280px) 너비로 화면을 3배로 열고 사진을 찍어, 칠해진 획의 자리로 잰다(CSS 숫자가 아니다). 글의 왼쪽·오른쪽 끝은 글자마다 획 앞 빈 칸이 달라(「1」과 「가」) 글자 칸의 끝으로 재고, 줄끼리는 글자 칸과 획이 둘 다 어긋날 때만 막는다
// 막는 것: ① 버튼·칸 안의 글자와 그림이 상자 가운데에서 1px 넘게 벗어남(위아래는 모두, 양옆은 가운데 맞춤인 것만)
//        ② 상자 안쪽 여백의 왼쪽과 오른쪽, 위와 아래가 1px 넘게 다름
//        ③ 한 상자에 쌓인 줄끼리 왼쪽 끝이나 오른쪽 끝이 1px 넘게 어긋남
// 새 버튼이나 상자를 만들어도 여기 적을 것이 없다. 일부러 비대칭인 것만 아래 「예외」에 까닭과 함께 적는다. 고칠 것을 예외로 넘기지 않는다
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { spawn } = require("child_process"), { profileKill, 실행파일: 브라우저 } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab"), 모두 = process.argv.includes("--모두"), 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };
const 한도 = 1, 처진글한도 = 1.5, 반올림 = .05, 허용 = 한도 + 반올림; // 쉼표·괄호가 든 글은 획이 줄 아래로 처져 1.5px (꺾쇠검사와 같은 까닭과 값)
const 화면들 = { "접은 폰": [344, 882, true], "펼친 폴드": [768, 884, true], PC: [1280, 900, false] };
// 예외: [고르는 말, 안 재는 것(가운데·좌우·위아래·줄끝, 또는 그 줄만 빼는 「들여쓴 줄」), 까닭]
const 예외 = [
  ["#sidemenu", "위아래", "화면 높이를 꽉 채우는 판이라 아래가 비는 것이 정상"],
  ["#sidemenu", "줄끝", "묶음 제목은 아래 카드의 모서리가 아니라 카드 안 글 쪽에 맞춰 10px 들여 썼다"],
  [".labbar", "위아래 좌우 줄끝", "랩에만 있는 「테스트용」 알림줄. 운영에는 없다"],
  ['.ln:not([style="--lv:0"])', "들여쓴 줄", "고시 본문은 가), 1) 단계마다 한 칸씩 들여 쓴다. 들여 쓰지 않은 본문 줄은 그대로 잰다"],
];

const 누름 = s => `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(s)})].find(x=>x.getBoundingClientRect().width>0);if(!e)throw new Error("누를 것이 없음 "+${JSON.stringify(s)});e.click()})()`;
const 글누름 = 글 => `(()=>{const e=[...document.querySelectorAll('button,a')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(글)})&&x.getBoundingClientRect().width);if(!e)throw new Error("누를 것이 없음 "+${JSON.stringify(글)});e.click()})()`;
const 펼침 = `(()=>{const c={};for(const e of document.querySelectorAll('details:not([open])>summary')){if(!e.getBoundingClientRect().width)continue;const k=e.className+(e.parentElement.className||'');if((c[k]=(c[k]||0)+1)>1)continue;e.click()}})()`;
const 길어짐 = `(async()=>{for(let i=0;i<80&&document.documentElement.scrollHeight<innerHeight+2000;i++)await new Promise(r=>setTimeout(r,100))})()`; // 자료를 다 받아 화면이 길어질 때까지
const 내림 = `(()=>{scrollTo({top:2000,behavior:"instant"});dispatchEvent(new Event("scroll"));document.documentElement.classList.add("떠")})()`;
// 장면: [이름, 주소, 누를 것들, 잴 곳, 폰만]. ☰ 메뉴는 셋 중 어느 것을 골라도 쏠리지 않는지 세 번 잰다
const 장면 = [
  ["☰ 메뉴", "", [누름("#menubtn")], "#sidemenu"], ["☰ 메뉴(밝게)", "", [누름("#menubtn"), 누름("#sidemenu [data-theme=light]")], "#sidemenu"], ["☰ 메뉴(어둡게)", "", [누름("#menubtn"), 누름("#sidemenu [data-theme=dark]")], "#sidemenu"],
  ["첫 화면", "", [], "body"], ["찾기", "?q=브레이크&d=2406", [], "body"], ["찾기 펼침", "?q=비상통화&d=2019.5.1", [펼침], "body"], ["표준화만", "?q=피트&src=s", [], "body"],
  ["의견 창", "?q=비상통화&d=2019.5.1", [누름("[data-act=report]")], "#repdlg"], ["공유 창", "", [누름("#share")], "#qrdlg"], ["시기별 비교 창", "?q=브레이크&d=2406", [글누름("시기별")], "#cmpdlg"], ["원문 창", "?q=브레이크&d=2406", [글누름("원문")], "#lawdlg"],
  ["내규", "naegyu.html", [], "body"], ["법령", "jaryo.html", [], "body"], ["법령 안 머리줄", "jaryo.html#law", [`go("#law/"+encodeURIComponent("제28조"))`], "header"], ["내규 안 머리줄", "naegyu.html", [누름(".row"), `go(location.hash+"/b1")`], "header"], ["언제부터", "when.html", [펼침], "body"],
  // 아래로 내려가면 오른쪽 아래에 뜨는 단추: 다른 장면에서는 글을 가려 숨기므로 여기서만 잰다(2026-12-31: 숨긴 채라 못 잡았다). 넓은 PC 의 첫 화면에는 없다
  ...[["첫 화면", "?q=브레이크", "#totop", "폰"], ["내규", "naegyu.html", "#fly"], ["법령", "jaryo.html#law", "#totop"], ["언제부터", "when.html", "#totop"], ["사용법", "help.html", "#totop"]].map(([이름, 길, 곳, 폰만]) => [`${이름} 떠 있는 단추`, 길, [길어짐, 내림], 곳, 폰만]), ["사용법", "help.html", [펼침], "body"],
];

// 화면 안에서 도는 코드. 모으기: 눈에 보이는 상자마다 담긴 것(줄·글·그림·안쪽 상자)의 자리를 모은다 / 재기: 사진에서 획을 찾아 틈을 낸다
const 안 = `(()=>{
const st=document.createElement('style');st.textContent='*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}.minibar,html:not(.떠) .totop,.toast{visibility:hidden!important}';document.head.append(st);
const 투명=c=>/, 0\\)$|^transparent$|\\/ 0\\)$/.test(c),누르는것='button,a,summary,label,[role=button],[role=tab],[role=radio]';
const 이름=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].slice(0,3).map(c=>'.'+c).join('');
const 보임=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})};
const 뒤=e=>{for(let a=e.parentElement;a;a=a.parentElement){const c=getComputedStyle(a).backgroundColor;if(!투명(c))return c}return''};
const 상자=e=>칠함(e)||e.matches('[role=radio],[role=tab]')&&[...e.parentElement.children].some(칠함);
const 칠함=e=>{const c=getComputedStyle(e);if(c.display==='inline'||c.display==='contents'||e.closest('svg'))return false;if(!투명(c.backgroundColor)&&c.backgroundColor!==뒤(e))return true;return['Top','Right','Bottom','Left'].every(k=>parseFloat(c['border'+k+'Width'])>0&&c['border'+k+'Style']!=='none'&&!투명(c['border'+k+'Color']))};
// 띠: 둥글지 않고 바깥 상자의 왼쪽 끝에서 오른쪽 끝까지 꽉 찬 칸(펼친 제목의 하늘색 바탕). 바깥 상자를 잴 때는 띠의 모서리가 아니라 띠 안의 글로 잰다. 띠 자신은 따로 한 번 더 잰다 (2027-01-02)
const 띠=n=>{if(!칠함(n)||parseFloat(getComputedStyle(n).borderTopLeftRadius)>0)return false;let a=n.parentElement;while(a&&!칠함(a))a=a.parentElement;if(!a||a===document.body)return false;const c=getComputedStyle(a),b=a.getBoundingClientRect(),r=n.getBoundingClientRect();return Math.abs(r.left-b.left-parseFloat(c.borderLeftWidth))<.6&&Math.abs(b.right-parseFloat(c.borderRightWidth)-r.right)<.6};
const 네모=r=>({l:r.left,r:r.right,t:r.top,b:r.bottom});
const 흐름밖=e=>/absolute|fixed/.test(getComputedStyle(e).position);
// 글 한 덩이를 줄마다 네모로
const 글줄=n=>{const g=document.createRange();g.selectNodeContents(n);const o=[];for(const r of g.getClientRects()){if(r.width<.5)continue;const p=o.find(x=>Math.abs((x.t+x.b)/2-(r.top+r.bottom)/2)<r.height/2);if(p){p.l=Math.min(p.l,r.left);p.r=Math.max(p.r,r.right);p.t=Math.min(p.t,r.top);p.b=Math.max(p.b,r.bottom)}else o.push(네모(r))}return o};
// 담긴 것: {l,r,t,b, 획(사진에서 찾을 네모인지), 끝없음(왼쪽 맞춤이라 오른쪽 끝이 정해지지 않음)}
const 잘림=(k,e)=>{for(let a=e;a&&a!==document.body;a=a.parentElement){if(!/hidden|clip|auto|scroll/.test(getComputedStyle(a).overflowY))continue;const r=a.getBoundingClientRect();if(k.b>r.bottom+1||k.t<r.top-1)return true}return false}; // 접어 둔 본문의 아래쪽처럼 잘려 안 보이는 것
const 담긴=(e,바)=>담긴것(e,바).filter(k=>!k.글감||!잘림(k,k.글감)).map(({글감,...k})=>k);
const 담긴것=(e,바)=>{const c=getComputedStyle(e),o=[];const 가운데=/center/.test(c.textAlign)||(/flex/.test(c.display)&&/center/.test(c.justifyContent));
 for(const n of e.childNodes){if(n.nodeType===3){if(!n.data.trim())continue;for(const k of 글줄(n))o.push({...k,글감:e,획:1,왼맞춤:!가운데&&!/right|end/.test(c.textAlign),글:n.data.trim().slice(0,16)});continue}
  if(n.nodeType!==1||!보임(n)||n.matches('script,style,.printonly'))continue;const nc=getComputedStyle(n);if(흐름밖(n)&&!바)continue;
  if(n.matches('svg,img,canvas,input,textarea,select')||상자(n)&&!띠(n)){const q=네모(n.getBoundingClientRect()),입력=n.matches('input,textarea,select')&&!상자(n);o.push({...q,글감:e,l:입력?q.l+parseFloat(nc.paddingLeft):q.l,획:n.matches('svg')?1:0,그림:n.matches('svg')?1:0,왼맞춤:입력,글:이름(n)});continue}
  if(nc.display==='contents'||n.childNodes.length)o.push(...담긴것(n,바))}
 return o};
// 쌓인 줄: 겉껍데기(안 보이는 상자 하나짜리)는 벗기고, 위아래로 놓인 자식 하나하나를 줄로 본다. 옆으로 놓인 자식들은 한 줄
const 줄들=e=>{const k=[...e.children].filter(x=>보임(x)&&!흐름밖(x)&&!x.matches('script,style,.printonly'));const 글있=[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim());if(글있||!k.length)return[e];
 if(k.some(x=>/^inline/.test(getComputedStyle(x).display)&&!/flex|grid/.test(getComputedStyle(e).display)))return[e];const r=k.map(x=>x.getBoundingClientRect());const 쌓임=r.every((x,i)=>!i||x.top>=r[i-1].bottom-1);if(k.length===1)return 상자(k[0])&&!띠(k[0])?[k[0]]:줄들(k[0]);if(!쌓임)return[e];return k.flatMap(x=>상자(x)&&!띠(x)?[x]:줄들(x).length>1?줄들(x):[x])};
const 끝정함=(줄,B)=>{ // 이 줄의 오른쪽 끝이 정해져 있나: 칸 너비를 거의 채운 안쪽 상자이거나, 옆으로 놓은 줄의 마지막 것이 줄 끝에 닿아 있으면 그렇다. 왼쪽부터 놓고 남은 자리를 비운 줄과 왼쪽 맞춤 글은 아니다
 const c=getComputedStyle(줄),b=줄.getBoundingClientRect();if(상자(줄)&&!띠(줄)&&줄!==B)return b.width>=B.getBoundingClientRect().width*2/3;const 끝=b.right-parseFloat(c.paddingRight)-parseFloat(c.borderRightWidth);const k=[...줄.children].filter(x=>보임(x)&&!흐름밖(x));if(!k.length)return false;
 const 끝것=k.filter(x=>x.getBoundingClientRect().right>=끝-1);if(!끝것.length)return false;return 끝것.some(x=>상자(x)||x.matches('svg,img')||(getComputedStyle(x).display!=='inline'&&끝정함(x,B)))};
const 예외들=${JSON.stringify("@@")};
window.모으기=곳=>{const R=document.querySelector(곳),L=[],본={},떠=document.documentElement.classList.contains('떠'),떠칸=e=>떠&&e.matches('.fly>*');if(!R)return null;const W=innerWidth;
 for(const e of [R,...R.querySelectorAll('*')]){if(e===document.body||!보임(e)||e.matches('input,textarea,select,svg *,svg,img,html,.minibar *,.minibar,.toast,mark,ins,del')||!떠&&e.matches('.totop')||!상자(e)&&!떠칸(e))continue;let b=e.getBoundingClientRect();if(떠칸(e)){const c=getComputedStyle(e),l=parseFloat(c.borderLeftWidth),r=parseFloat(c.borderRightWidth);b=new DOMRect(b.x+l,b.y,b.width-l-r,b.height)} /* 붙은 칸은 바탕이 묶음과 같아도 하나씩, 가운데 금을 뺀 안쪽으로 */if(b.width<16||b.height<16||b.left<-1||b.right>W+1)continue;
  let 가림=false;for(let a=e.parentElement;a&&a!==R.parentElement;a=a.parentElement){const c=getComputedStyle(a);if(/auto|scroll|hidden|clip/.test(c.overflowX+c.overflowY)){const r=a.getBoundingClientRect();if(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1){가림=true;break}}}if(가림)continue;
  if(e!==R&&e.scrollHeight>e.clientHeight+2&&/auto|scroll|hidden/.test(getComputedStyle(e).overflowY))continue; // 안에서 굴리거나 잘린 상자는 아래 끝이 없다
  const 담=담긴(e,false);if(!담.length)continue;const c=getComputedStyle(e),누=e.matches(누르는것)||(!담.some(x=>!x.획)&&담.length<=3&&b.height<=48);
  const 종=이름(e)+' < '+(e.parentElement?이름(e.parentElement).replace(/#[^.]*/,''):'')+(누?'':' '+[...e.children].map(이름).join().slice(0,80));if((본[종]=(본[종]||0)+1)>2)continue;
  const 줄=누?[]:줄들(e);const 가운데=/center/.test(c.textAlign)&&!/flex|grid/.test(c.display)||/flex/.test(c.display)&&(/row/.test(c.flexDirection)?/center/.test(c.justifyContent):/center/.test(c.alignItems))||/grid/.test(c.display)&&/center/.test(c.justifyItems+c.placeItems);
  L.push({종,둥:Math.min(parseFloat(c.borderTopLeftRadius)||0,b.width/2,b.height/2),테:Math.max(...['Top','Right','Bottom','Left'].map(k=>parseFloat(c['border'+k+'Width'])||0)),이:이름(e),글:(e.innerText||e.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim().slice(0,24),...네모(b),누,가운데:가운데||!담.some(x=>x.왼맞춤)&&담.length===1,담,
   줄:줄.map(z=>{const d=상자(z)&&!띠(z)&&z!==e?[{...네모(z.getBoundingClientRect()),획:0}]:담긴(z,false),zc=getComputedStyle(z);return{이:이름(z),글:(z.innerText||'').replace(/\\s+/g,' ').trim().slice(0,14),담:d,끝:끝정함(z,e),가운데:/center/.test(zc.textAlign)||/flex/.test(zc.display)&&/center/.test(zc.justifyContent),들임:예외들.some(([s,k])=>k==='들여쓴 줄'&&z.matches(s))}}).filter(z=>z.담.length),
   예외:예외들.flatMap(([s,k])=>e.matches(s)?[k]:[]).join(' ')})}
 return L};
window.재기=async(b64,X,Y,L)=>{const m=await createImageBitmap(await(await fetch('data:image/png;base64,'+b64)).blob()),cv=new OffscreenCanvas(m.width,m.height).getContext('2d',{willReadFrequently:true});cv.drawImage(m,0,0);const D=cv.getImageData(0,0,m.width,m.height).data,W=m.width,H=m.height,S=3;
 const 안획=B=>{const m=B.테+1.5,x0=B.l+m,x1=B.r-m,y0=B.t+m,y1=B.b-m,R=Math.max(0,B.둥-m),셈=new Map(),점=[];for(let y=Math.ceil((y0-Y)*S);y<(y1-Y)*S;y++)for(let x=Math.ceil((x0-X)*S);x<(x1-X)*S;x++){if(x<0||y<0||x>=W||y>=H)continue;const px=(x+.5)/S+X,py=(y+.5)/S+Y,cx=Math.min(Math.max(px,x0+R),x1-R),cy=Math.min(Math.max(py,y0+R),y1-R);if((px-cx)**2+(py-cy)**2>R*R+.01)continue;const q=(y*W+x)*4,v=(D[q]<<16)|(D[q+1]<<8)|D[q+2];점.push(x,y,v);셈.set(v,(셈.get(v)||0)+1)}
  let 바=0,n=0;for(const[v,c]of 셈)if(c>n){n=c;바=v}const a=바>>16,g=(바>>8)&255,b=바&255;let l=1e9,r=-1,t=1e9,u=-1;for(let i=0;i<점.length;i+=3){const v=점[i+2];if(Math.max(Math.abs((v>>16)-a),Math.abs(((v>>8)&255)-g),Math.abs((v&255)-b))>60){const x=점[i],y=점[i+1];if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>u)u=y}}return r<0?null:{l:l/S+X,r:(r+1)/S+X,t:t/S+Y,b:(u+1)/S+Y}};
 const 획=(k,B)=>{const x0=Math.max(0,Math.round((Math.max(k.l-2,B.l+1.5)-X)*S)),x1=Math.min(W,Math.round((Math.min(k.r+2,B.r-1.5)-X)*S)),y0=Math.max(0,Math.round((Math.max(k.t-1,B.t+1.5)-Y)*S)),y1=Math.min(H,Math.round((Math.min(k.b+1,B.b-1.5)-Y)*S));if(x1-x0<3||y1-y0<3)return null;
  const 셈=new Map();for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){const q=(y*W+x)*4,v=(D[q]<<16)|(D[q+1]<<8)|D[q+2];셈.set(v,(셈.get(v)||0)+1)}let 바=0,n=0;for(const[v,c]of 셈)if(c>n){n=c;바=v}const a=바>>16,g=(바>>8)&255,b=바&255;
  let l=1e9,r=-1,t=1e9,u=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const q=(y*W+x)*4;if(Math.max(Math.abs(D[q]-a),Math.abs(D[q+1]-g),Math.abs(D[q+2]-b))>60){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;u=y}}return r<0?null:{l:l/S+X,r:(r+1)/S+X,t:t/S+Y,b:(u+1)/S+Y}};
 const 묶=(담,B)=>{let l=1e9,r=-1e9,t=1e9,b=-1e9,gl=1e9,gr=-1e9;for(const k of 담){const v=k.획?획(k,B):k;if(!v)continue;l=Math.min(l,k.그림?v.l:k.l);r=Math.max(r,k.그림?v.r:k.r);gl=Math.min(gl,v.l);gr=Math.max(gr,v.r);t=Math.min(t,v.t);b=Math.max(b,v.b)}return b<0?null:{l,r,t,b,gl,gr}};
 // 상자 너비의 3분의 2가 안 되면서 양옆 빈 자리가 같은 줄(가운데 둔 사진)은 왼쪽 끝을 맞추는 줄이 아니다
 const 가운데놓임=(l,r,w)=>w-l-r<w*2/3&&Math.abs(l-r)<=1;
 return L.map(B=>{let a=묶(B.담,B);if(!a)return null;if(B.누&&!B.담.some(k=>!k.획)){const v=안획(B);if(!v)return null;a={...a,t:v.t,b:v.b,gl:v.l,gr:v.r}}const o={종:B.종,이:B.이,글:B.글,누:B.누,가운데:B.가운데,예외:B.예외,폭:B.r-B.l,높:B.b-B.t,위:a.t-B.t,아래:B.b-a.b,획왼:a.gl-B.l,획오:B.r-a.gr,x:B.l,y:B.t};
  o.줄=B.줄.map(z=>{const v=묶(z.담,B);return v&&{이:z.이,글:z.글,왼:v.l-B.l,오:B.r-v.r,획왼:v.gl-B.l,획오:B.r-v.gr,끝:z.끝,들임:z.들임,가운데:z.가운데||가운데놓임(v.l-B.l,B.r-v.r,B.r-B.l)}}).filter(Boolean);return o})};
return 1})()`.replace('"@@"', () => JSON.stringify(예외.map(([s, k]) => [s, k])));

async function 재기() {
  const 서버 = http.createServer((q, r) => { let p = path.join(폴더, decodeURIComponent(q.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html"; if (!p.startsWith(폴더) || !fs.existsSync(p) || p.endsWith("sw.js")) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
  await new Promise(r => 서버.listen(0, "127.0.0.1", r)); const 주소 = `http://127.0.0.1:${서버.address().port}/`;
  const 프로필 = fs.mkdtempSync(path.join(os.tmpdir(), "elisn-여백-")), 결과 = [], 못잼 = []; let 덜그림 = 0;
  spawn(브라우저, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", "--hide-scrollbars", "--force-device-scale-factor=3", "--remote-debugging-port=0", `--user-data-dir=${프로필}`, "about:blank"], { stdio: "ignore" });
  const 시한 = setTimeout(() => { console.error("여백검사: 4분이 넘어 멈춤"); profileKill(프로필); process.exit(1); }, 240000);
  try {
    let 포트; for (let i = 0; i < 150 && !포트; i++) { await 잠(100); try { 포트 = fs.readFileSync(path.join(프로필, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { } }
    if (!포트) throw new Error("브라우저가 켜지지 않았어요");
    const 한장면 = async ([이름, 길, 할것, 곳], 화면) => {
      const [너비, 높이, 폰] = 화면들[화면], 어디 = `${화면} ${이름}`;
      const 탭 = await (await fetch(`http://127.0.0.1:${포트}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(탭.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
      let id = 0; const 대기 = new Map(); ws.onmessage = e => { const d = JSON.parse(e.data), f = 대기.get(d.id); if (f) { 대기.delete(d.id); f(d.result || {}); } };
      const 보내기 = (method, params = {}) => new Promise(o => { 대기.set(++id, o); ws.send(JSON.stringify({ id, method, params })); });
      const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]); return r.result?.value; };
      try {
        await 보내기("Page.enable"); await 보내기("Network.enable"); await 보내기("Network.setBypassServiceWorker", { bypass: true }); await 보내기("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter.com*"] });
        await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: "Storage.prototype.setItem=()=>{}" }); // 창마다 빈 화면에서 시작(꺾쇠검사와 같은 까닭)
        await 보내기("Emulation.setDeviceMetricsOverride", { width: 너비, height: 높이, deviceScaleFactor: 0, mobile: 폰 });
        if (폰) { await 보내기("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-F946N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36" }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); }
        await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }, { name: "prefers-reduced-motion", value: "reduce" }] });
        await 보내기("Page.navigate", { url: 주소 + 길 });
        let 떴 = false; for (let i = 0; i < 100 && !떴; i++) { await 잠(150); 떴 = await 평가(`document.readyState==="complete"&&(!document.querySelector("#out")||!!document.querySelector("#out *"))`).catch(() => false); }
        if (!떴) throw new Error("화면이 15초 안에 안 떴어요");
        for (const x of 할것) { if (x === 내림) await 보내기("Page.captureScreenshot", { format: "jpeg", quality: 1 }); /* 뒤에 있는 탭은 찍을 때만 그려서, 미뤄 둔 「맨 위로」 자리 맞춤이 내린 뒤에 돌아 버린다 → 먼저 한 번 그리게 한다 */ await 평가(x); await 잠(500); }
        if (!await 평가(`Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,6000))]).then(()=>[...document.fonts].some(f=>f.status==="loaded"&&/Noto Sans KR/.test(f.family)))`)) throw new Error("글꼴(Noto Sans KR)을 못 받음(인터넷 확인)");
        await 평가(안); await 잠(200);
        // 찍는 사이에 화면이 움직이면 틀린 값이 나온다 → 앞뒤로 모은 자리가 똑같을 때만 쓴다
        const 틀 = 곳 === "body" ? { x: 0, y: 0, width: 너비, height: 폰 ? 2400 : 1600 } : { x: 0, y: 0, width: 너비, height: 높이 };
        let 잰 = null; for (let 번 = 0; 번 < 6 && !잰; 번++) {
          const 앞 = await 평가(`모으기(${JSON.stringify(곳)})`); if (!앞) throw new Error("잴 곳이 없음 " + 곳);
          const 찍기 = async () => (await 보내기("Page.captureScreenshot", { format: "png", ...(곳 === "body" ? { clip: { ...틀, scale: 1 }, captureBeyondViewport: true } : {}) /* 창·머리줄은 지금 보이는 화면 그대로: 자리를 주면 문서 맨 위를 찍어, 내려간 화면에서 빈 곳을 쟀다 */ })).data;
          const 먼저 = await 찍기(); await 잠(150); const 사진 = await 찍기(), 뒤 = await 평가(`모으기(${JSON.stringify(곳)})`);
          if (먼저 !== 사진) { 덜그림++; await 잠(400); continue; } // 자리는 그대로인데 글자가 덜 그려진 채 찍힐 때가 있다(2026-12-31 깃허브에서 「표준화 자료만 · 30」의 오른쪽 끝이 비어 헛실패) → 이어 찍은 두 장이 똑같을 때만 잰다
          if (JSON.stringify(앞) !== JSON.stringify(뒤)) { await 잠(400); continue; }
          잰 = (await 평가(`재기(${JSON.stringify(사진)},0,0,${JSON.stringify(앞.filter(b => b.t >= 0 && b.b <= 틀.height))})`)).filter(Boolean);
        }
        if (!잰) throw new Error("화면이 자꾸 움직여 못 쟀어요"); if (!잰.length) throw new Error("잰 상자가 없어요");
        결과.push(...잰.map(r => ({ ...r, 화면, 장면: 이름 })));
      } catch (e) { 못잼.push(`${어디}: ${e.message}`); }
      ws.close(); await fetch(`http://127.0.0.1:${포트}/json/close/${탭.id}`);
    };
    const 일 = Object.keys(화면들).flatMap(v => 장면.filter(([, 길]) => { const f = 길.split(/[?#]/)[0]; return !f || fs.existsSync(path.join(폴더, f)); }).filter(s => !s[4] || 화면들[v][2]).map(s => () => 한장면(s, v)));
    await Promise.all(Array.from({ length: 6 }, async () => { while (일.length) await 일.shift()(); }));
  } finally { clearTimeout(시한); profileKill(프로필); 서버.close(); }
  if (덜그림) console.log(`두 장이 달라 다시 찍음 ${덜그림}번`);
  return { 결과, 못잼 };
}

function 판정({ 결과, 못잼 }) {
  const 나쁨 = new Map(), 안잼 = { "왼쪽 맞춤이라 양옆 가운데는 안 봄": 0, "예외 목록": 0 }; let 통과 = 0; const n = v => +v.toFixed(1);
  const 걸림 = (r, 무엇, 값) => { const k = r.종 + "|" + 무엇, x = 나쁨.get(k) || { 이: r.이, 글: r.글, 무엇, 곳: new Map() }; if (!x.곳.has(r.화면)) x.곳.set(r.화면, `${r.장면} ${값}`); 나쁨.set(k, x); };
  for (const r of 결과) {
    const 뺌 = k => r.예외.includes(k) && ++안잼["예외 목록"], 세로한 = /[,;()[\]「」]/.test(r.글) ? 처진글한도 + 반올림 : 허용;
    if (r.누) {
      if (!뺌("가운데")) { const dy = (r.위 - r.아래) / 2; Math.abs(dy) > 세로한 ? 걸림(r, "위아래 가운데", `위 ${n(r.위)} 아래 ${n(r.아래)}`) : 통과++;
        if (r.가운데) { const dx = (r.획왼 - r.획오) / 2; Math.abs(dx) > 허용 ? 걸림(r, "양옆 가운데", `왼 ${n(r.획왼)} 오 ${n(r.획오)}`) : 통과++; } else 안잼["왼쪽 맞춤이라 양옆 가운데는 안 봄"]++; }
      continue;
    }
    if (!뺌("위아래")) Math.abs(r.위 - r.아래) > 세로한 ? 걸림(r, "안쪽 여백 위=아래", `위 ${n(r.위)} 아래 ${n(r.아래)}`) : 통과++;
    const 왼줄 = r.줄.filter(z => !z.가운데 && !(z.들임 && ++안잼["예외 목록"])), 끝줄 = 왼줄.filter(z => z.끝);
    if (끝줄.length && !뺌("좌우")) { const 왼 = Math.min(...왼줄.map(z => z.왼)), 오 = Math.min(...끝줄.map(z => z.오)); Math.abs(왼 - 오) > 허용 ? 걸림(r, "안쪽 여백 왼=오", `왼 ${n(왼)} 오 ${n(오)}`) : 통과++; }
    if (!뺌("줄끝")) for (const [이, 줄, k] of [["왼쪽", 왼줄, "왼"], ["오른쪽", 끝줄, "오"]]) if (줄.length > 1) { const v = 줄.map(z => z[k]), a = 줄[v.indexOf(Math.min(...v))], b = 줄[v.indexOf(Math.max(...v))]; b[k] - a[k] > 허용 && Math.max(...줄.map(z => z["획" + k])) - Math.min(...줄.map(z => z["획" + k])) > 허용 ? 걸림(r, `줄끼리 ${이} 끝`, `「${a.글 || a.이}」 ${n(a[k])} · 「${b.글 || b.이}」 ${n(b[k])}`) : 통과++; }
  }
  return { 나쁨: [...나쁨.values()], 못잼, 통과, 안잼 };
}

(async () => {
  let 잰 = await 재기(), r = 판정(잰);
  if (r.못잼.length) { console.log("한 번 더 잽니다: " + r.못잼.slice(0, 3).join(" / ")); 잰 = await 재기(); r = 판정(잰); }
  if (모두) for (const x of 잰.결과) console.log(JSON.stringify(x));
  console.log(`잰 상자 ${잰.결과.length} · 통과 ${r.통과} · ` + Object.entries(r.안잼).map(([k, v]) => `${k} ${v}`).join(" · "));
  if (r.못잼.length || r.나쁨.length) { console.error(`여백검사 실패 (${폴더}) ${r.나쁨.length + r.못잼.length}가지\n` + [...r.못잼.map(x => "  못 잼 " + x), ...r.나쁨.map(x => `  [${x.무엇}] ${x.이} 「${x.글}」\n` + [...x.곳].map(([v, 값]) => `      ${v} · ${값}`).join("\n"))].join("\n")); process.exit(1); }
  console.log(`여백검사 통과 (${path.basename(폴더)})`); process.exit(0);
})().catch(e => { console.error("여백검사를 못 했어요: " + e.message); process.exit(1); });
