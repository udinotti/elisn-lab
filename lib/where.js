// 빌드가 만든 파일(있나만들기.js). 친 말이 법령·고시와 공단 내규에 있는지만 알아본다. 화면을 멈추지 않게 따로 도는 일꾼(Worker)이 쓰고, 서버로 아무것도 보내지 않는다
"use strict";
const esc=String, 한=/[가-힣]/;
// 두 글자 말이 다른 두 낱말에 걸쳐서만 나오면(「전보」↔산업안|전보|건) 없는 것으로 본다. 앞 낱말이 홀로도 쓰이는 말이라 걸친 것이 뚜렷할 때만이고(안전+보건), 품위손상·배기가스처럼 헷갈리면 있는 것으로 본다. 같은 장치의 옛 이름이나 덜 친 말로 찾은 곳(제동 → 브레이크)은 그대로 있는 것이다
const 제말=(blocks,same)=>{ const M=new Map(), alone=w=>{ if(M.has(w)) return M.get(w); let r=false;
    for(const s of blocks()){ for(let i=s.indexOf(w);i>=0&&!r;i=s.indexOf(w,i+1)) r=!한.test(s[i-1]||"")&&!한.test(s[i+w.length]||""); if(r) break; } M.set(w,r); return r; };
  return ts=>{ const R=ts.map(t=>t.replace(/\s+/g,"")).filter(t=>/^[가-힣]{2}$/.test(t)&&!same(t)).map(t=>new RegExp(t[0]+"\\s*"+t[1],"g"));
    return s=>R.every(r=>{ r.lastIndex=0; let 본=false; for(let m;m=r.exec(s);r.lastIndex=m.index+1){ 본=true; let i=m.index; while(i&&한.test(s[i-1])) i--; if(i===m.index) return true;
      let 걸침=false, 앞말=false; for(let j=m.index-1;j>=i;j--){ if(alone(s.slice(j,m.index+1))) 걸침=true; if(j<m.index-1&&alone(s.slice(j,m.index))) 앞말=true; } if(앞말||!걸침) return true; } return !본; }); }; };
const 있나=(index,terms,sameFind,sameRx,sq,ALT)=>{ let 글=null; const 온글=b=>(b.b.no||"")+" "+(b.b.t||"")+"\n"+b.f, W=제말(()=>글||(글=index().flatMap(d=>[d.r.n,...d.b.map(온글)])),sameRx);
  return ()=>{ const ts=terms(); if(!ts.length) return true; const F=sameFind(ts), w=W(ts);
    if(index().some(d=>F.t(d.n)&&w(d.r.n)||d.b.some(b=>F.b(b.s)&&w(온글(b))))) return true;
    // 찾은 곳이 없어도 그 화면이 「이렇게 써요」로 권할 말이 있으면(관용차 → 업무용차량) 있는 것으로 본다
    const 곳=x=>{ const s=x.split(" ").map(sq), w=W(s); return index().some(d=>d.b.some(b=>s.every(t=>b.s.includes(t))&&w(온글(b)))); };
    return ALT.some(([k,ws])=>{ const i=ts.findIndex(t=>k.includes(t)); return i>=0&&ws.some(w=>곳(ts.map((t,j)=>j===i?w:t).join(" "))||곳(w)); }); }; };
const 법령=(L,T)=>{ let IDX=null, q="";
/* 글 줄 모으기 (표·상자 안 글까지) */
function flat(p,o=[]){
  for(const x of p||[]){
    if(typeof x==="string")o.push(x);
    else if(x.box)flat(x.box,o);
    else if(x.t){ if(x.cap)o.push(x.cap); for(const r of x.t)for(const c of r){const v=c&&c.v!==undefined?c.v:c; Array.isArray(v)?flat(v,o):v&&o.push(String(v))} }
  }
  return o;
}
const sq=s=>s.replace(/\s+/g,"").toLowerCase();
// 초성 찾기: 두 글자 이상 낱말에 ㄱ~ㅎ 이 있으면 이름(제목)에서만 그 자음으로 시작하는 글자와 맞춘다 (ㅂㅅㄱㅈ → 보수규정). 본문은 엉뚱한 곳이 너무 많이 걸려, 초성이 같은 말 묶음과 맞을 때만 그 묶음 말로 찾는다 (ㄱㅅㅈㅈㄱ → 과속조절기, 2026-12-27). 아래 sameFind
function index(){ // 띄어쓰기 없이 견줘서 「여비지급」으로도 「여비 지급」을 찾는다
  return IDX||(IDX=L.r.map(r=>({r,n:sq(r.n),b:((T[r.i]||{}).b||[]).map((b,i)=>{const h=(b.no?b.no+" ":"")+(b.t||""),f=flat(b.p).join("\n");return{b,i,h:sq(h),s:sq(h+" "+f),f}})})));
}
// 같은 장치의 옛 이름·현장 말로도 찾는다. 이 자리는 빌드가 첫 화면의 같은 말 묶음으로 채운다(같은말.js): [칠 수 있는 말, 찾을 글, 그 말로 찾을 때만 함께 찾을 말]
const SAME=[[["카지붕","카상부"],"카\\s*지\\s*붕|카\\s*상\\s*부"],[["비상등","비상조명","예비조명"],"비\\s*상\\s*등|비\\s*상\\s*조\\s*명|예\\s*비\\s*조\\s*명"],[["인터폰","비상통화"],"인\\s*터\\s*폰|비\\s*상\\s*통\\s*화"],[["브레이크","제동기"],"브\\s*레\\s*이\\s*크|제\\s*동\\s*기(?!\\s*능)"],[["과속조절기","조속기"],"과\\s*속\\s*조\\s*절\\s*기|조\\s*속\\s*기"],[["균형추","카운터웨이트","카운터"],"균\\s*형\\s*추|카\\s*운\\s*터\\s*웨\\s*이\\s*트",["카운터"]],[["칸막이","스크린","스쿠린"],"칸\\s*막\\s*이",["스크린","스쿠린"]],[["도르래","풀리","시브"],"도\\s*르\\s*래|풀\\s*리(?!\\s*[지면])",["시브"]],[["잠금장치","인터록","도어록"],"잠\\s*금\\s*장\\s*치|인\\s*터\\s*록|도\\s*어\\s*록"],[["손잡이","핸드레일"],"손\\s*잡\\s*이|핸\\s*드\\s*레\\s*일"],[["자동구출운전","ard","자동구출운전장치"],"자\\s*동\\s*구\\s*출\\s*운\\s*전|@ard(?![a-z])|자\\s*동\\s*구\\s*출\\s*운\\s*전\\s*장\\s*치"],[["추락방지안전장치","비상정지장치"],"추\\s*락\\s*방\\s*지\\s*안\\s*전\\s*장\\s*치|비\\s*상\\s*정\\s*지\\s*장\\s*치"],[["카문","카도어"],"카\\s*문|카\\s*도\\s*어"],[["승강장문","홀도어"],"승\\s*강\\s*장\\s*문|홀\\s*도\\s*어"],[["리미트","리밋"],"리\\s*미\\s*트|리\\s*밋"],[["리미트스위치","리밋스위치"],"리\\s*미\\s*트\\s*스\\s*위\\s*치|리\\s*밋\\s*스\\s*위\\s*치"],[["소방활동통화시스템","소방통화시스템"],"소\\s*방\\s*활\\s*동\\s*통\\s*화\\s*시\\s*스\\s*템|소\\s*방\\s*통\\s*화\\s*시\\s*스\\s*템"],[["문열림출발방지장치","개문출발방지장치","ucmp","ucmpm"],"문\\s*열\\s*림\\s*출\\s*발\\s*방\\s*지\\s*장\\s*치|개\\s*문\\s*출\\s*발\\s*방\\s*지\\s*장\\s*치|U\\s*C\\s*M\\s*P|U\\s*C\\s*M\\s*P\\s*M"],[["비상구출문","비상구출구","구출구"],"비\\s*상\\s*구\\s*출\\s*문|비\\s*상\\s*구\\s*출\\s*구|구\\s*출\\s*구"],[["에너지분산형완충기","유입완충기","유입식완충기"],"에너지\\s*분산형|유\\s*입\\s*완\\s*충\\s*기|유\\s*입\\s*식\\s*완\\s*충\\s*기"],[["보상체인","균형체인"],"보상\\s*(?:로프\\s*[/·]\\s*)?체인|보상\\s*수단|균\\s*형\\s*체\\s*인"]], 띄움=w=>[...w].join("\\s*"), SAMEB=(()=>{try{new RegExp("(?"+"<!a)b");return "(?"+"<![a-z])"}catch(_){return ""}})(); // 뒤 보기를 못 쓰는 옛 아이폰은 앞쪽만 느슨
const SAMEJ=new RegExp("(^|\\s)("+SAME.flatMap(g=>g[0]).sort((a,b)=>b.length-a.length).map(w=>["카지붕","카상부","소방통화시스템","개문출발방지장치","비상구출구","구출구","유입완충기","유입식완충기","균형체인"].includes(w)?띄움(w):w).join("|")+")(?:으로|에서|로|에|의|을|를|은|는|이|가|도)?(?=\\s|$)","gi");
const joinSame=q=>q.replace(SAMEJ,(m,a,b)=>a+b.replace(/\s+/g,"")); // 「비상 구출구」도 한 낱말로, 뒤에 붙은 토씨는 뗀다
const sameRx=t=>{const k=t.replace(/\s+/g,"").toLowerCase(),g=SAME.find(g=>g[0].includes(k));return g?g[1].replace("@",SAMEB)+(g[2]?.includes(k)?"|"+띄움(k):""):""};
const rxEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
// 초성 검색: 두 글자 이상 낱말에서 ㄱ~ㅎ 자음은 그 자음으로 시작하는 아무 글자와 맞는다 (과ㅅㅈㅈㄱ → 과속조절기). 한 글자(ㅅ)만 치면 그대로 둔다
const CHO="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", choRx=c=>{const i=CHO.indexOf(c); return i<0?rxEsc(c):"["+String.fromCharCode(0xAC00+i*588)+"-"+String.fromCharCode(0xAC00+i*588+587)+"]"};
// 덜 친 말(비상운전장, ㅂㅅㅇㅈ, 인장추 스위)이 같은 말 묶음 낱말의 앞부분이면 그 묶음으로도 찾는다: 보통 말처럼 칠수록 줄기만 하고, 끝 글자에서 갑자기 늘지 않게 (2026-12-27 찬호님 "다른 검색어들이랑 검색되는방식에 차이없게")
// W: 친 낱말들, V: [묶음 낱말(띄어쓰기 없이), …] 줄들, join: 띄어 쓴 말을 한 낱말로 붙이는 함수. 돌려주는 값: 낱말마다 더 찾을 V 줄들
// 몇 자부터: 맨 뒤 낱말(치는 중)은 2자(그 말 하나뿐이면 글자는 1자부터), 앞 낱말은 다 친 말일 때가 많아 3자(「작업 조명」의 작업이 작업등으로 넓어지지 않게). 「가이드 레일」처럼 뒷말과 이어 묶음 낱말이 되는 앞말은 넓히지 않는다
const halfSyn=(W,V,join)=>{
  const out=W.map(()=>new Set()), N=W.length, num=w=>/^[\d.(),]+$/.test(w), cho=w=>/^[ㄱ-ㅎ]+$/.test(w);
  const at=p=>{ if(cho(p)&&p.length<2) return []; const r=new RegExp("^"+[...p].map(choRx).join(""),"i"), c=/[ㄱ-ㅎ]/.test(p); return V.filter(v=>r.test(v[0])&&(c||v[0].length>p.length)); };
  const same=p=>V.some(v=>v[0]===p.toLowerCase());
  const run=W.map(()=>false); let half=false; // run: 뒷말과 이으면 묶음 낱말(의 앞부분)이 되는 앞말, half: 맨 뒤 낱말이 그렇게 이어지는 중
  W.forEach((w,i)=>{ let p=w; const cut=[];
    for(let j=i+1;j<N&&!num(W[j]);j++){ cut.push(p.length); p+=W[j]; const hit=at(p); if(!hit.length){ run[i]=run[i]||same(p); break; } run[i]=true; half=half||j===N-1;
      for(const v of hit){ let s=v[0]; for(const c of [...cut].reverse()) s=s.slice(0,c)+" "+s.slice(c); if(!/\s/.test(join(s).trim())) for(let k=i;k<=j;k++) out[k].add(v); } } }); // 이은 말을 낱말마다 달면 (앞 그리고 뒤) 또는 (이은 말의 묶음)이 된다
  W.forEach((w,i)=>{ const end=i===N-1; if(!num(w)&&!same(w)&&w.length>=(end?N===1||half?1:2:3)&&(end||!run[i])) at(w).forEach(v=>out[i].add(v)); });
  return out.map(s=>[...s]); };
const SAMEW=SAME.flatMap(g=>g[0].map(w=>[w,g])), isCho=t=>/[ㄱ-ㅎ]/.test(t)&&t.length>1;
// 낱말들로 찾기(글은 띄어쓰기를 뺀 것): t·b 이름·본문에서 찾기, t0·b0 묶음으로 넓히지 않고 친 그대로만. 본문에서 초성은 묶음 말로만 찾는다. re0·re·reB 노란 표시(친 그대로 / 이름 / 본문)
const sameFind=ts=>{ const k=ts.map(t=>t.replace(/\s+/g,"").toLowerCase()), or=(a,b)=>a&&b?a+"|"+b:a||b, gi=a=>new RegExp("("+a.join("|")+")","gi");
  const M=halfSyn(k,SAMEW,joinSame).map(l=>[...new Set(l.flatMap(([w,g])=>[g[1].replace("@",SAMEB),...(g[2]?.includes(w)?[띄움(w)]:[])]))].join("|"));
  const L=k.map(w=>sameRx(w)||[...w].map(isCho(w)?choRx:rxEsc).join("\s*")), B=L.map((l,i)=>isCho(k[i])?"":l), L1=L.map((l,i)=>or(l,M[i])), B1=B.map((l,i)=>or(l,M[i]));
  const mk=a=>{const R=a.map(s=>s&&new RegExp(s,"i"));return s=>R.every(r=>r&&r.test(s))};
  return {t:mk(L1),b:mk(B1),t0:mk(L),b0:mk(B),re0:gi(L),re:gi(L1),reB:gi(B1.map((s,i)=>s||L[i]))}; };
const noDot=q=>q.replace(/(^|\s)(\d+(?:\.\d+)+(?:\(\d+\))*)\.+(?=\s|$)/g,"$1$2"); // 조항 번호 끝에 붙은 점은 떼고 찾는다 (2026-12-25, 첫 화면과 같게)
const terms=()=>joinSame(noDot(q)).trim().split(/\s+/).filter(Boolean).map(t=>t.toLowerCase());
const NEAR=3, ALT=[["핸드폰 스마트폰","통신보조비 휴대전화"],["핸드폰비 휴대폰비 폰비 전화비 통신비 통신요금","통신보조비"],["월급 봉급","보수 급여"],["보너스","상여금 성과급"],
  ["야근 잔업 시간외근무","초과근무 연장근무"],["특근","휴일근무"],["월차 반차","연차휴가"],["연가보상 연차수당","연차휴가보상비"],["보상휴가","대체휴무"],["예비군 민방위","공가"],["시차출퇴근 탄력근무","유연근무"],
  ["경조휴가","특별휴가 경조사"],["경조금 축의금 조의금 부의금","경조사"],["시말서","경위서"],["진급","승진"],["전근","전보"],["투잡 겸업","겸직"],["무기계약직","업무직"],["희망퇴직","명예퇴직"],
  ["유류비 기름값","유류대 주유"],["톨비","통행료"],["주차비","주차료"],["회사차 관용차","업무용차량 공용차량"],["밥값 급식비","식비 식대"],["법카","법인카드"],["강의료","외부강의 사례금"],
  ["김영란법","청탁금지 부정청탁"],["뇌물","금품"],["성추행","성희롱 성폭력"],["왕따","괴롭힘"],["내부고발","공익신고 부패신고"],
  ["맞춤형복지","선택적복지 복지포인트"],["자녀학비 등록금","학자금"],["동아리","동호회"],["유니폼","근무복"],["노조","노동조합"],["패스워드","비밀번호"],["피씨","PC 컴퓨터"],["시시티브이","CCTV 영상정보처리기기"]].map(p=>p.map(x=>x.split(" ")));

const f=있나(index,terms,sameFind,sameRx,sq,ALT); return s=>{ q=s; return f(); }; };
const 내규=(L,T)=>{ let IDX=null, q="";
/* 글 줄 모으기 (표·상자 안 글까지) */
function flat(p,o=[]){
  for(const x of p||[]){
    if(typeof x==="string")o.push(x);
    else if(x.box)flat(x.box,o);
    else if(x.t){ if(x.cap)o.push(x.cap); for(const r of x.t)for(const c of r){const v=c&&c.v!==undefined?c.v:c; Array.isArray(v)?flat(v,o):v&&o.push(String(v))} }
  }
  return o;
}
const sq=s=>s.replace(/\s+/g,"").toLowerCase();
// 초성 찾기: 두 글자 이상 낱말에 ㄱ~ㅎ 이 있으면 이름(제목)에서만 그 자음으로 시작하는 글자와 맞춘다 (ㅂㅅㄱㅈ → 보수규정). 본문은 엉뚱한 곳이 너무 많이 걸려, 초성이 같은 말 묶음과 맞을 때만 그 묶음 말로 찾는다 (ㄱㅅㅈㅈㄱ → 과속조절기, 2026-12-27). 아래 sameFind
function index(){ // 띄어쓰기 없이 견줘서 「여비지급」으로도 「여비 지급」을 찾는다
  return IDX||(IDX=L.r.map(r=>({r,n:sq(r.n),b:((T[r.i]||{}).b||[]).map((b,i)=>{const h=(b.no?b.no+" ":"")+(b.t||""),f=flat(b.p).join("\n");return{b,i,h:sq(h),s:sq(h+" "+f),f}})})));
}
// 같은 장치의 옛 이름·현장 말로도 찾는다. 이 자리는 빌드가 첫 화면의 같은 말 묶음으로 채운다(같은말.js): [칠 수 있는 말, 찾을 글, 그 말로 찾을 때만 함께 찾을 말]
const SAME=[[["카지붕","카상부"],"카\\s*지\\s*붕|카\\s*상\\s*부"],[["인터폰","비상통화"],"인\\s*터\\s*폰|비\\s*상\\s*통\\s*화"],[["브레이크","제동기"],"브\\s*레\\s*이\\s*크|제\\s*동\\s*기(?!\\s*능)"],[["과속조절기","조속기"],"과\\s*속\\s*조\\s*절\\s*기|조\\s*속\\s*기"],[["균형추","카운터웨이트","카운터"],"균\\s*형\\s*추|카\\s*운\\s*터\\s*웨\\s*이\\s*트",["카운터"]],[["도르래","풀리","시브"],"도\\s*르\\s*래|풀\\s*리(?!\\s*[지면])",["시브"]],[["자동구출운전","ard","자동구출운전장치"],"자\\s*동\\s*구\\s*출\\s*운\\s*전|@ard(?![a-z])|자\\s*동\\s*구\\s*출\\s*운\\s*전\\s*장\\s*치"],[["카문","카도어"],"카\\s*문|카\\s*도\\s*어"],[["승강장문","홀도어"],"승\\s*강\\s*장\\s*문|홀\\s*도\\s*어"],[["리미트","리밋"],"리\\s*미\\s*트|리\\s*밋"],[["리미트스위치","리밋스위치"],"리\\s*미\\s*트\\s*스\\s*위\\s*치|리\\s*밋\\s*스\\s*위\\s*치"],[["소방활동통화시스템","소방통화시스템"],"소\\s*방\\s*활\\s*동\\s*통\\s*화\\s*시\\s*스\\s*템|소\\s*방\\s*통\\s*화\\s*시\\s*스\\s*템"],[["문열림출발방지장치","개문출발방지장치","ucmp","ucmpm"],"문\\s*열\\s*림\\s*출\\s*발\\s*방\\s*지\\s*장\\s*치|개\\s*문\\s*출\\s*발\\s*방\\s*지\\s*장\\s*치|U\\s*C\\s*M\\s*P|U\\s*C\\s*M\\s*P\\s*M"],[["비상구출문","비상구출구","구출구"],"비\\s*상\\s*구\\s*출\\s*문|비\\s*상\\s*구\\s*출\\s*구|구\\s*출\\s*구"],[["에너지분산형완충기","유입완충기","유입식완충기"],"에너지\\s*분산형|유\\s*입\\s*완\\s*충\\s*기|유\\s*입\\s*식\\s*완\\s*충\\s*기"]], 띄움=w=>[...w].join("\\s*"), SAMEB=(()=>{try{new RegExp("(?"+"<!a)b");return "(?"+"<![a-z])"}catch(_){return ""}})(); // 뒤 보기를 못 쓰는 옛 아이폰은 앞쪽만 느슨
const SAMEJ=new RegExp("(^|\\s)("+SAME.flatMap(g=>g[0]).sort((a,b)=>b.length-a.length).map(w=>["카지붕","카상부","소방통화시스템","개문출발방지장치","비상구출구","구출구","유입완충기","유입식완충기","균형체인"].includes(w)?띄움(w):w).join("|")+")(?:으로|에서|로|에|의|을|를|은|는|이|가|도)?(?=\\s|$)","gi");
const joinSame=q=>q.replace(SAMEJ,(m,a,b)=>a+b.replace(/\s+/g,"")); // 「비상 구출구」도 한 낱말로, 뒤에 붙은 토씨는 뗀다
const sameRx=t=>{const k=t.replace(/\s+/g,"").toLowerCase(),g=SAME.find(g=>g[0].includes(k));return g?g[1].replace("@",SAMEB)+(g[2]?.includes(k)?"|"+띄움(k):""):""};
const rxEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
// 초성 검색: 두 글자 이상 낱말에서 ㄱ~ㅎ 자음은 그 자음으로 시작하는 아무 글자와 맞는다 (과ㅅㅈㅈㄱ → 과속조절기). 한 글자(ㅅ)만 치면 그대로 둔다
const CHO="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", choRx=c=>{const i=CHO.indexOf(c); return i<0?rxEsc(c):"["+String.fromCharCode(0xAC00+i*588)+"-"+String.fromCharCode(0xAC00+i*588+587)+"]"};
// 덜 친 말(비상운전장, ㅂㅅㅇㅈ, 인장추 스위)이 같은 말 묶음 낱말의 앞부분이면 그 묶음으로도 찾는다: 보통 말처럼 칠수록 줄기만 하고, 끝 글자에서 갑자기 늘지 않게 (2026-12-27 찬호님 "다른 검색어들이랑 검색되는방식에 차이없게")
// W: 친 낱말들, V: [묶음 낱말(띄어쓰기 없이), …] 줄들, join: 띄어 쓴 말을 한 낱말로 붙이는 함수. 돌려주는 값: 낱말마다 더 찾을 V 줄들
// 몇 자부터: 맨 뒤 낱말(치는 중)은 2자(그 말 하나뿐이면 글자는 1자부터), 앞 낱말은 다 친 말일 때가 많아 3자(「작업 조명」의 작업이 작업등으로 넓어지지 않게). 「가이드 레일」처럼 뒷말과 이어 묶음 낱말이 되는 앞말은 넓히지 않는다
const halfSyn=(W,V,join)=>{
  const out=W.map(()=>new Set()), N=W.length, num=w=>/^[\d.(),]+$/.test(w), cho=w=>/^[ㄱ-ㅎ]+$/.test(w);
  const at=p=>{ if(cho(p)&&p.length<2) return []; const r=new RegExp("^"+[...p].map(choRx).join(""),"i"), c=/[ㄱ-ㅎ]/.test(p); return V.filter(v=>r.test(v[0])&&(c||v[0].length>p.length)); };
  const same=p=>V.some(v=>v[0]===p.toLowerCase());
  const run=W.map(()=>false); let half=false; // run: 뒷말과 이으면 묶음 낱말(의 앞부분)이 되는 앞말, half: 맨 뒤 낱말이 그렇게 이어지는 중
  W.forEach((w,i)=>{ let p=w; const cut=[];
    for(let j=i+1;j<N&&!num(W[j]);j++){ cut.push(p.length); p+=W[j]; const hit=at(p); if(!hit.length){ run[i]=run[i]||same(p); break; } run[i]=true; half=half||j===N-1;
      for(const v of hit){ let s=v[0]; for(const c of [...cut].reverse()) s=s.slice(0,c)+" "+s.slice(c); if(!/\s/.test(join(s).trim())) for(let k=i;k<=j;k++) out[k].add(v); } } }); // 이은 말을 낱말마다 달면 (앞 그리고 뒤) 또는 (이은 말의 묶음)이 된다
  W.forEach((w,i)=>{ const end=i===N-1; if(!num(w)&&!same(w)&&w.length>=(end?N===1||half?1:2:3)&&(end||!run[i])) at(w).forEach(v=>out[i].add(v)); });
  return out.map(s=>[...s]); };
const SAMEW=SAME.flatMap(g=>g[0].map(w=>[w,g])), isCho=t=>/[ㄱ-ㅎ]/.test(t)&&t.length>1;
// 낱말들로 찾기(글은 띄어쓰기를 뺀 것): t·b 이름·본문에서 찾기, t0·b0 묶음으로 넓히지 않고 친 그대로만. 본문에서 초성은 묶음 말로만 찾는다. re0·re·reB 노란 표시(친 그대로 / 이름 / 본문)
const sameFind=ts=>{ const k=ts.map(t=>t.replace(/\s+/g,"").toLowerCase()), or=(a,b)=>a&&b?a+"|"+b:a||b, gi=a=>new RegExp("("+a.join("|")+")","gi");
  const M=halfSyn(k,SAMEW,joinSame).map(l=>[...new Set(l.flatMap(([w,g])=>[g[1].replace("@",SAMEB),...(g[2]?.includes(w)?[띄움(w)]:[])]))].join("|"));
  const L=k.map(w=>sameRx(w)||[...w].map(isCho(w)?choRx:rxEsc).join("\s*")), B=L.map((l,i)=>isCho(k[i])?"":l), L1=L.map((l,i)=>or(l,M[i])), B1=B.map((l,i)=>or(l,M[i]));
  const mk=a=>{const R=a.map(s=>s&&new RegExp(s,"i"));return s=>R.every(r=>r&&r.test(s))};
  return {t:mk(L1),b:mk(B1),t0:mk(L),b0:mk(B),re0:gi(L),re:gi(L1),reB:gi(B1.map((s,i)=>s||L[i]))}; };
const noDot=q=>q.replace(/(^|\s)(\d+(?:\.\d+)+(?:\(\d+\))*)\.+(?=\s|$)/g,"$1$2"); // 조항 번호 끝에 붙은 점은 떼고 찾는다 (2026-12-25, 첫 화면과 같게)
const terms=()=>joinSame(noDot(q)).trim().split(/\s+/).filter(Boolean).map(t=>t.toLowerCase());
const NEAR=3, ALT=[["관사","사택 숙소"],["산재","산업재해","늘"],["공익근무 공익요원 공익근무요원","사회복무요원"],["아이패드 갤럭시탭","태블릿PC"],["스티커","표지","늘"],["검사비 검사료","검사수수료 수수료"],["복장","근무복","늘"],
  ["핸드폰 스마트폰","통신보조비 휴대전화"],["핸드폰비 휴대폰비 폰비 전화비 통신비 통신요금","통신보조비"],["월급 봉급","보수 급여"],["보너스","상여금 성과급"],
  ["야근 잔업 시간외근무","초과근무 연장근무"],["특근","휴일근무"],["월차 반차","연차휴가"],["연가보상 연차수당","연차휴가보상비"],["보상휴가","대체휴무"],["예비군 민방위","공가"],["시차출퇴근 탄력근무","유연근무"],
  ["경조휴가","특별휴가 경조사"],["경조금 축의금 조의금 부의금","경조사"],["시말서","경위서"],["진급","승진"],["전근","전보"],["투잡 겸업","겸직"],["무기계약직","업무직"],["희망퇴직","명예퇴직"],
  ["유류비 기름값","유류대 주유"],["톨비","통행료"],["주차비","주차료"],["회사차 관용차","업무용차량 공용차량"],["밥값 급식비","식비 식대"],["법카","법인카드"],["강의료","외부강의 사례금"],
  ["김영란법","청탁금지 부정청탁"],["뇌물","금품"],["성추행","성희롱 성폭력"],["왕따","괴롭힘"],["내부고발","공익신고 부패신고"],
  ["맞춤형복지","선택적복지 복지포인트"],["자녀학비 등록금","학자금"],["동아리","동호회"],["유니폼","근무복"],["노조","노동조합"],["패스워드","비밀번호"],["피씨","PC 컴퓨터"],["시시티브이","CCTV 영상정보처리기기"]].map(p=>p.map(x=>x.split(" ")));

const f=있나(index,terms,sameFind,sameRx,sq,ALT); return s=>{ q=s; return f(); }; };
const get=u=>fetch("../data/"+u+".json").then(r=>{ if(!r.ok) throw 0; return r.json(); }), 둘=(u,f)=>Promise.all([get(u),get(u+"-text")]).then(([L,T])=>f(L,T));
const 준비=Promise.all([둘("jaryo",법령),둘("naegyu",내규)]);
onmessage=e=>{ const q=e.data; 준비.then(a=>postMessage({q,a:a.map(f=>f(q))})).catch(()=>postMessage({fail:1})); };
