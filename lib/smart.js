// 어떻게 쳐도 알아듣는 찾기의 셈 부분: 글자쌍 점수(BM25) + 조항마다 미리 붙여 둔 말(data/smart.json). 화면을 멈추지 않게 따로 도는 일꾼(Worker)이 쓴다. 서버로 아무것도 보내지 않는다
"use strict";
let DOC=[],B0,B1,UN=null,SYN=[],LEX=[]; // DOC: 조항·표준화 글, UN: 붙인 말 묶음
const nm=t=>String(t||"").normalize("NFKC").toLowerCase().replace(/[^가-힣ㄱ-ㅎa-z0-9.]+/g," ").trim();
const bi=t=>{ const o=[]; for(const w of nm(t).split(" ")){ if(!w) continue; if(/^[a-z0-9.]+$/.test(w)){ o.push(w); continue; } if(w.length===1) o.push(w); for(let i=0;i+1<w.length;i++) o.push(w.slice(i,i+2)); } return o; };
class BM{ constructor(docs,k=1.2,b=.6){ this.n=docs.length; const L=docs.map(d=>d.length), av=L.reduce((a,c)=>a+c,0)/this.n||1, P=new Map();
    docs.forEach((d,i)=>{ const c=new Map(); for(const t of d) c.set(t,(c.get(t)||0)+1); for(const [t,n] of c){ let p=P.get(t); if(!p) P.set(t,p=[[],[]]); p[0].push(i); p[1].push(n*(k+1)/(n+k*(1-b+b*L[i]/av))); } });
    this.P=P; for(const p of P.values()) p[2]=Math.log(1+(this.n-p[0].length+.5)/(p[0].length+.5)); }
  score(q,out){ const c=new Map(); for(const [t,w] of q) c.set(t,Math.min(2,(c.get(t)||0)+w)); for(const [t,w] of c){ const p=this.P.get(t); if(!p) continue; const v=w*p[2]; for(let i=0;i<p[0].length;i++) out[p[0][i]]+=v*p[1][i]; } return out; } }
// 물음에서 뜻이 약한 말(어디에나 맞는 말)은 무게를 낮춘다
const WEAK=/^(?:기준|기준은|기준이|규정|조항|얼마|얼마나|얼마까지|얼마야|몇|뭐|뭐가|뭐야|뭔가요|무엇|어떻게|어떤|어디|어디에|어디까지|언제|왜|해야|하나|하나요|돼|되나|되나요|돼요|되나요|됩니까|합니까|인가요|있나|있나요|있어|있어야|없어도|없나|필요|필요한가|필요한가요|필요해|관련|대한|경우|때|수|것|거|좀|그|이|저|엘리베이터|승강기|엘베|엘레베이터|엘리베이타|설치|검사)$/;
// 섞는 무게: 연습 문제로 골랐다. lex 현장 말, std 표준화 자료는 조금 뒤로, old 지금 없는 옛 조항, cov 물은 낱말이 고루 담긴 만큼(cs 같은 말로 담겨도), mt 회의 차수가 맞는 표준화, ti 제목과 물은 말이 겹치는 만큼, hd 머리글뿐인 조항은 조금 뒤로
const CFG={weak:.35,syn:.3,lex:.25,w1:.7,std:.15,stdD:.2,old:.3,cov:40,cs:.9,mt:.6,ti:20,hd:.1,rw:1,typo:1,ca:.6,cb:1,cc:3,cd:6,sharp:.15};
// 자료 어디에도 없는 현장 말(가바나, 디바이스)은 고시의 이름으로 바꿔 놓고 찾는다
let ALIAS=[]; const rw=q=>{ if(!CFG.rw) return q; const z=q.toLowerCase().replace(/\s/g,""); if(z.length>2&&!ALLT.includes(z)) for(const g of LEX) for(const w of g) if(w.length>z.length&&w.startsWith(z)) return q+" "+w; /* 덜 친 현장 말(플랫 벨)은 끝까지 채워 함께 찾는다 */ for(const [r,a] of ALIAS) q=q.replace(r,a); return CFG.typo&&ALLT?fixTypo(q):q; };
// 뜻이 둘로 쓰이는 현장 말: 둘 다 찾아 번갈아 보이고 고르게 한다
const AMB=[[/(^|[^a-z])scs(?![a-z])/i,["추락방지안전장치","로프 이완 감지"]]];
function qTok(q){ const out=[], g=[], s=nm(q), z=s.replace(/ /g,""); for(const w of s.split(" ")){ if(!w) continue; const c=WEAK.test(w)?CFG.weak:1, b=bi(w); g.push({w,b,c,al:[]}); for(const t of b) out.push([t,c]); }
  for(const [L,c] of [[SYN,CFG.syn],[LEX,CFG.lex]]) for(const a of L){ let m=""; for(const w of a) if(w.length>m.length&&z.includes(w.replace(/ /g,""))) m=w; if(!m) continue; const k=m.replace(/ /g,"");
    for(const w of a) if(w!==m&&!m.includes(w)&&!w.includes(m)){ const b=bi(w); for(const t of b) out.push([t,c]); for(const o of g) if(o.w.includes(k)||k.includes(o.w)) o.al.push(b); } } return [out,g]; }
// 낱말 하나가 글(붙인 말 포함)에 얼마나 담겼나: 흔한 글자쌍은 적게, 드문 것은 크게
function part(b,two){ const n=DOC.length, h=new Float32Array(n), st=new Uint8Array(n), u=[...new Set(b)]; let T=0; u.forEach((x,k)=>{ const p=B0.P.get(x), r=two?B1.P.get(x):null, i=p?p[2]:9; T+=i; for(const L of [p,r]) if(L) for(const d of L[0]) if(st[d]!==k+1){ st[d]=k+1; h[d]+=i; } }); for(let d=0;d<n;d++) h[d]/=T; return [h,T/u.length]; }
function cover(g,two){ const n=DOC.length, c=new Float32Array(n); let T=0; for(const o of g){ const [h,av]=part(o.b,two); for(const b of o.al){ const r=part(b,two)[0]; for(let i=0;i<n;i++) if(CFG.cs*r[i]>h[i]) h[i]=CFG.cs*r[i]; } const w=o.c*Math.min(8,av); T+=w; for(let i=0;i<n;i++) c[i]+=w*h[i]; } if(T) for(let i=0;i<n;i++) c[i]/=T; return c; }
function titleFit(t,g){ const n=DOC.length, r=new Float32Array(n), W=new Map(), f=k=>{ const p=B0.P.get(k); return p?p[2]:9; }; let T=0; for(const [k,w] of t) W.set(k,Math.max(W.get(k)||0,w)); for(const o of g) for(const k of new Set(o.b)) T+=o.c*f(k); if(!T) return r;
  for(let i=0;i<n;i++){ let h=0,A=0; for(const k of DOC[i].tt){ const v=f(k), w=W.get(k); A+=v; if(w) h+=v*Math.min(1,w*2); } if(h){ const a=Math.min(1,h/T), b=h/A; r[i]=2*a*b/(a+b); } } return r; }
// 글마다 점수 s 와 그 점수를 이룬 값들(a 글, b 붙인 말, c·c0 낱말이 담긴 만큼, f 제목)
function scoreAll(q){ const n=DOC.length, Z=()=>new Float32Array(n), [t,g]=qTok(q), a=B0.score(t,Z()), b=B1.score(t,Z()), c0=cover(g,0), c=cover(g,1), f=titleFit(t,g), s=Z(); let lex=0; for(let i=0;i<n;i++) if(a[i]>lex) lex=a[i];
  for(let i=0;i<n;i++) s[i]=(a[i]+CFG.w1*b[i]+CFG.cov*c[i]+CFG.ti*f[i])*(DOC[i].hd?1-CFG.hd:1); return {s,lex,t,a,b,c,c0,f}; }
// 마지막 차례 매기기: 위 후보들만 놓고 특징 17가지에 무게를 곱해 더한다. 무게는 답을 아는 연습 문제로 배웠다
const NUMQ=/얼마|몇|높이|깊이|폭|너비|간격|거리|두께|온도|속도|시간|개수|하중|면적|조도|럭스|안전율|최소|최대|값/, NUMX=/\d\s*(?:mm|m|cm|lx|%|N|kg|℃|초|배)/, CAND=120;
const RANK=[5.3888,0.6586,1.6462,2.225,2.5714,1.1664,0.7955,-0.7932,-3.3671,-2.6307,0.3022,2.276,1.4821,-0.5149,0.568,2.2112,0.0083];
// 예전 찾기에서의 차례(1/순위, 첫째, 둘째·셋째, 30째 안)에 곱할 무게: 화면 쪽이 더한다
const OLDW=[-0.4732,2.5277,1.6374,-0.4053];
const fl=t=>String(t||"").toLowerCase().replace(/[\s·,()]/g,"");
function feats(L,r,q,from){ const m=v=>{ let z=1e-9; for(const i of L) if(v[i]>z) z=v[i]; return z; }, ms=m(r.s), ma=m(r.a), mb=m(r.b), num=NUMQ.test(q), z=fl(q);
  return L.map(i=>{ const D=DOC[i]; return [r.s[i]/ms,r.a[i]/ma,r.b[i]/mb,r.b[i]/50,r.c[i],r.c0[i],r.f[i],D.std?1:0,D.std&&from?1:0,!D.std&&D.t&&!from?1:0,D.hd?1:0,Math.log(1+D.x.length)/8,num&&NUMX.test(D.x)?1:0,D.tt.size/20,NUMX.test(D.x)?1:0,z&&fl(D.h).includes(z)?1:0,z&&fl(D.x).includes(z)?1:0]; }); }
// 물음에 맞는 문장: 글의 줄을 그대로 견줘 가장 많이 겹치는 줄. 새로 짓지 않는다
const ASKN=/얼마|몇|높이|깊이|폭|너비|간격|틈|거리|크기|두께|온도|속도|시간|개수|하중|무게|면적|밝기|조도|럭스|룩스|안전율|지름|직경|힘|각도|최소|최대|이상|이하|기준/;
const ITEM=/^(?:[-•·○]|\(?[가-하]\)|\(?\d{1,2}\)|[①-⑳])/;
const lines=x=>x.split("\n").map(l=>l.trim()).filter(l=>l&&!/^\[\s*(?:표|그림)/.test(l)&&!/<삭제>/.test(l));
function bestLine(D,tk,q){ const L=lines(D.x), num=ASKN.test(q); let b=null, b2=0; const W=new Map(); for(const [t,w] of tk){ const p=B0.P.get(t); W.set(t,Math.max(W.get(t)||0,w*(p?p[2]:0))); }
  const 겹침=(l,g)=>{ const h=new Set(bi(l)); let s=0; for(const [t,w] of W) if(h.has(t)&&!(g&&g.has(t))) s+=w; return [s,h]; };
  L.forEach((l,i)=>{ let [s,h]=겹침(l), up=-1; if(ITEM.test(l)){ for(let j=i-1;j>=0&&j>i-20;j--) if(!ITEM.test(L[j])){ if(/다음|아래|:$/.test(L[j])) up=j; break; } if(up>=0) s+=.6*겹침(L[up],h)[0]; } if(!s) return;
    const 몸=l.replace(/^[\d.()가-하①-⑳\-\s]+(?=\s)/,""); s*=1/(1+Math.max(0,l.length-90)/260); if(l.length<14&&L.length>1) s*=.6; if(num&&/\d/.test(몸)) s*=1.35; if(!/[다오음함임]\.?\)?$|\d/.test(몸)&&L.length>1) s*=i?.6:.3; if(/다음(?:과|의|\s|중|에)|아래와 같/.test(l)&&i<L.length-1) s*=.7;
    if(!b||s>b.s){ if(b) b2=Math.max(b2,b.s); b={s,l,i,up}; } else b2=Math.max(b2,s); });
  if(!b||L.length&&!/[다오음함임]\.?\)?$|\d/.test(b.l.replace(/^[\d.\s]+/,""))) return null; let T=0; for(const w of W.values()) T+=w; return {l:b.l,p:b.up>=0?L[b.up]:"",c:b.s/(T||1),r:b2/b.s}; }
// 한 번 찾기: 날짜(from~to)에 하루라도 적용되는 조항만. 날짜가 없으면 지금 조항, 지금은 없어진 옛 조항은 뒤로
function find(m){ if(/[ㄱ-ㅎ]/.test(m.q)) return m.raw?{}:findCho(m); const a=AMB.find(a=>a[0].test(m.q)); if(!a) return find1(m); const L=a[1].map(w=>find1({...m,q:m.q.replace(a[0],(_,b)=>b+w)})), seen=new Set(), o={list:[],line:[],sense:a[1],lex:Math.max(...L.map(r=>r.lex))};
  for(let i=0;i<15;i++) L.forEach((r,j)=>{ const e=r.list[i]; if(e&&!seen.has(e[0])){ seen.add(e[0]); o.list.push([e[0],e[1],j]); o.line.push(r.line[i]); } }); return o; }
function find1({q,from,to,mt,n=30,raw}){ q=rw(q); const r=scoreAll(q), {s,lex,t}=r, ok=[]; let mx=0;
  for(let i=0;i<DOC.length;i++){ const D=DOC[i], in_=D.std||(from?(!D.f||D.f<=to)&&(!D.t||D.t>=from):!D.t||D.gone); if(in_){ ok.push(i); if(s[i]>mx) mx=s[i]; } }
  if(mt){ mx=mx||1; for(const i of ok) if(DOC[i].std&&DOC[i].m===mt) s[i]+=CFG.mt*mx; }
  for(const i of ok){ const D=DOC[i]; if(D.std) s[i]-=(from?CFG.stdD:CFG.std)*mx; else if(!from&&D.t) s[i]-=CFG.old*mx; }
  let L=ok.filter(i=>s[i]>mx*.3).sort((a,b)=>s[b]-s[a]||a-b).slice(0,CAND); let P=L.map(i=>mx?s[i]/mx:0), V=null;
  if(raw) return {L,F:feats(L,r,q,from)};
  if(L.length&&!mt){ const F=feats(L,r,q,from), v=F.map(f=>f.reduce((a,x,k)=>a+x*RANK[k],0)), top=Math.max(...v), o=L.map((_,k)=>k).sort((a,b)=>v[b]-v[a]||a-b); P=o.map(k=>Math.exp((v[k]-top)*CFG.sharp)); V=o.map(k=>+(v[k]-top).toFixed(3)); L=o.map(k=>L[k]); }
  L=L.slice(0,n); return {list:L.map((i,k)=>[i,P[k]]),line:L.slice(0,24).map(i=>bestLine(DOC[i],t,q)),lex,v:V,ow:V?OLDW:null,sharp:CFG.sharp}; }
// 초성(ㄱㅊㄱ 표시): 고시와 붙인 말에 있는 낱말 가운데 초성이 맞는 것을 고르되, 친 낱말들이 한 조항에 함께 나오는 짝을 앞세운다. 위 세 가지 읽기로 찾아 번갈아 보인다
let TERM=null, FLAT=null, PAIR=null; const choOf=w=>[...w].map(c=>{ const k=c.charCodeAt(0)-0xAC00; return k>=0&&k<11172?CHOS[(k/588)|0]:c; }).join(""), CHOS="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JOSA=/(?:으로|에서|에는|에게|까지|부터|의|은|는|이|가|을|를|에|로|와|과|도)$/;
function terms(){ if(TERM) return TERM; const C=new Map(), add=(w,n)=>{ if(w.length>1&&w.length<13&&/^[가-힣a-z0-9]+$/.test(w)&&/[가-힣]/.test(w)) C.set(w,(C.get(w)||0)+n); }, cut=w=>w.length>2?w.replace(JOSA,""):w;
  const line=(t,n)=>{ const W=nm(t).split(" ").filter(Boolean).map(cut); W.forEach((w,i)=>{ add(w,n); if(W[i+1]) add(w+W[i+1],n*.5); if(W[i+2]) add(w+W[i+1]+W[i+2],n*.25); }); };
  for(const D of DOC){ for(const t of new Set(D.h.split(" – ").filter(t=>!/…/.test(t)))) line(t,D.t?.7:2); for(const w of new Set(nm(D.x).split(" "))) add(cut(w),D.t?.1:.3); } for(const u of UN) line(u,.5); for(const L of [LEX,SYN]) for(const g of L) for(const w of g) add(w.toLowerCase().replace(/ /g,""),40);
  FLAT=DOC.map(D=>[D.h,D.u.map(u=>UN[u]).join("|"),D.x].map(t=>t.toLowerCase().replace(/[^\S\n]+/g,""))); PAIR=C; return TERM=[...C].filter(([w,n])=>n>=1).map(([w,n])=>[w,Math.log2(1+n),choOf(w)]); }
function readCho(q,두){ let b두=null; const T=terms(), W=q.trim().toLowerCase().replace(/(^|\s)([ㄱ-ㅎ])\s+(?=[ㄱ-ㅎ])/g,"$1$2").split(/\s+/).slice(0,5); let beam=[{w:[],s:0,d:null}];
  const hit=u=>{ const z=ALIAS.length?rw(u).replace(/ /g,""):u, o=new Float32Array(DOC.length); FLAT.forEach((f,i)=>{ const v=f[0].includes(z)?3:f[1].includes(z)?2:f[2].includes(z)?1:0; o[i]=DOC[i].t&&!DOC[i].gone?v*.3:v; }); return o; };
  for(const w of W){ let c; if(!/[ㄱ-ㅎ]/.test(w)) c=[[w,0]]; else { const k=choOf(w), full=w===k; c=T.filter(t=>t[2].startsWith(k)&&(full||[...w].every((x,i)=>/[ㄱ-ㅎ]/.test(x)||t[0][i]===x))).map(t=>[t[0],t[1]*(t[0].length===w.length?1.6:1)]).sort((a,b)=>b[1]-a[1]).slice(0,W.length>1?14:4); if(!c.length){ if(두||w.length<4) return []; for(let i=2;i<=w.length-2;i++){ const r=readCho(W.map(x=>x===w?w.slice(0,i)+" "+w.slice(i):x).join(" "),1); if(r.length&&(!b두||r.s>b두.s)) b두=r; } return b두||[]; } }
    const H=c.map(x=>hit(x[0])), nx=[]; for(const b of beam) c.forEach((x,j)=>{ const h=H[j]; let d=h, z=0; if(b.d){ d=new Float32Array(h.length); for(let i=0;i<h.length;i++) d[i]=Math.min(h[i],b.d[i])*(h[i]&&b.d[i]?1:0); } for(let i=0;i<d.length;i++) z+=d[i]; nx.push({w:[...b.w,x[0]],b:(b.b||0)+x[1],d,s:CFG.ca*((b.b||0)+x[1])+(b.d?CFG.cb*Math.log2(1+z)-(z?0:6)+CFG.cc*Math.log2(1+(PAIR.get(b.w[b.w.length-1]+x[0])||0)):0)}); }); beam=nx.sort((a,b)=>b.s-a.s).slice(0,16); }
  const o=beam.filter((b,i)=>i<3&&b.s>beam[0].s-CFG.cd).map(b=>b.w.join(" ")); o.s=beam[0].s; return o; }
function findCho(m){ const Q=readCho(m.q), L=Q.map(q=>find1({...m,q})), seen=new Set(), o={list:[],line:[],lex:0,sense:Q.length>1?Q:null}; if(!L.length) return o; o.lex=Math.max(...L.map(r=>r.lex));
  const put=(r,i,j)=>{ const e=r&&r.list[i]; if(e&&!seen.has(e[0])){ seen.add(e[0]); o.list.push([e[0],e[1],j]); o.line.push(r.line[i]); } }; put(L[0],0,0); for(let i=0;i<12;i++){ L.forEach((r,j)=>put(r,j?i:i+1,j)); } return o; }
// 자료에 없는 말이 있는 말과 자모 하나만 다르면(플렛→플랫) 있는 말로 본다
const JAM=w=>[...w].flatMap(c=>{ const k=c.charCodeAt(0)-0xAC00; return k>=0&&k<11172?[(k/588)|0,100+((k%588)/28|0),...(k%28?[200+k%28]:[])]:[c]; });
const 소리=[0,0,1,2,2,3,4,5,5,6,6,7,8,8,8,0,2,5,7], 닮음=(x,y)=>x<100&&y<100?소리[x]===소리[y]:x>=100&&x<200&&y>=100&&y<200||x>=200&&y>=200; // 첫소리는 소리가 닮은 것(ㅅㅆ, ㅈㅊ)끼리만 하나로 친다
function far(a,b,mx){ if(Math.abs(a.length-b.length)>mx) return 9; let p=b.map((_,i)=>i+1); p.unshift(0); for(let i=1;i<=a.length;i++){ const n=[i]; let lo=i; for(let j=1;j<=b.length;j++){ n[j]=Math.min(p[j]+1,n[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:닮음(a[i-1],b[j-1])?1:2)); if(n[j]<lo) lo=n[j]; } if(lo>mx) return 9; p=n; } return p[b.length]; }
let ALLT="", TJ=null; const FIX=new Map();
function fixTypo(q){ return q.split(/(\s+)/).map(w=>{ const k=w.toLowerCase(); if(!/^[가-힣]{2,}$/.test(k)||WEAK.test(k)||/(?:[면고서죠요게나지라만함]|는데)$/.test(k)||ALLT.includes(k)) return w; if(FIX.has(k)) return FIX.get(k); if(!TJ) TJ=terms().map(t=>[t[0],t[1],JAM(t[0])]); const a=JAM(k), mx=a.length>8?2:1; let b=null; const c=k.replace(JOSA,""); if(c.length>1&&c!==k&&ALLT.includes(c)){ FIX.set(k,w); return w; }
    for(const t of TJ){ const d=far(a,t[2],mx), 앞=d>mx&&t[2].length>a.length?far(a,t[2].slice(0,a.length),1)+.5:9, e=Math.min(d,앞); if(e>mx) continue; const s=t[1]-e*4; if(!b||s>b[1]) b=[t[0],s]; } const r=b?b[0]:w; FIX.set(k,r); return r; }).join(""); }
const h32=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); };
// 자료 넣기. docs: [{k 열쇠, h 제목, x 글, b 표 글, f 시작, t 끝, std, m 회의 차수(17-4)}], J: smart.json
function setDocs(docs,J){ UN=J.units; SYN=J.syn; LEX=J.lex; DOC=docs.map(D=>{ const r=J.doc[h32(D.k)], a=D.h.split(" – ").filter((t,i)=>!i||!/…$/.test(t)||t.length<13), y=D.x.replace(/^[\d.\s]+/,""); return {...D,tt:new Set(bi(a.join(" "))),hd:!D.std&&!D.b&&y.length<70&&!/[다오음함임]\s*[.)]?\s*$|\d\s*(?:mm|m|%)/m.test(y),miss:!r,gone:!!(r&&r[1]),u:r?r.slice(2):[]}; });
  B0=new BM(DOC.map(D=>{ const h=bi(D.h); return [...h,...h,...bi(D.x),...bi(D.b.slice(0,300))]; })); const ub=UN.map(u=>bi(u)); B1=new BM(DOC.map(D=>D.u.flatMap(u=>ub[u]))); const all=DOC.map(D=>D.h+" "+D.x).join("\n").toLowerCase().replace(/[^\S\n]+/g,""); ALIAS=[]; for(const g of LEX) for(const w of g.slice(1)){ const k=w.toLowerCase().replace(/ /g,""); if(!all.includes(k)) ALIAS.push([new RegExp([...k].map(c=>c.replace(/[^\w가-힣]/g,"\\$&")).join("\\s*"),"gi"),g[0],k.length]); } ALIAS.sort((a,b)=>b[2]-a[2]); ALLT=all+"\n"+[...UN,...LEX.flat(),...SYN.flat()].join("\n").toLowerCase().replace(/[^\S\n]+/g,""); TERM=TJ=FLAT=null; FIX.clear();
  return DOC.filter(D=>D.miss).length; }
if(typeof module!=="undefined") module.exports={find,readCho,setDocs,scoreAll,feats,RANK,bi,CFG,h32};
else { let J=null, P=Promise.resolve(); const 받기=(u,k)=>fetch(u).then(r=>{ if(!r.ok) throw new Error(u); return r[k](); });
  onmessage=e=>{ const m=e.data; P=P.then(async()=>{ if(m.docs){ J=await 받기("../data/smart.json","json"); const miss=setDocs(m.docs,J); postMessage({ready:1,miss}); setTimeout(()=>{ P=P.then(terms).catch(()=>{}); },1500); /* 초성 낱말표는 한가할 때 미리 */ } else postMessage({id:m.id,q:m.q,...find(m)}); }).catch(_=>{ if(m.docs) postMessage({fail:1}); }); }; }
