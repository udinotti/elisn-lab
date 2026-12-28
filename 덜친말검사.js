// 덜 친 말·초성 검사 (2026-12-27): 같은 말 묶음 낱말을 한 글자씩(글자·초성·띄어 쓴 말) 칠 때 건수가 느는 말이 0개인지, 다 친 말은 안 넓히는지
// 첫 화면은 여섯 종류, ☰ 메뉴는 언제부터 의무·법령·자료·공단 내규. 사용: node 덜친말검사.js [랩이나 운영 폴더] (빌드: node 사이트만들기.js [--lab] --out=<폴더>)
// 자료가 늘면 건수는 바뀌므로 숫자를 적어 두지 않고 앞뒤 글자끼리 견준다
const path = require("path"), { 실행파일: ego } = require("./엣지정리.js"), { 화면열기 } = require("./화면열기.js"), 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("덜친말검사 건너뜀: ego-lite 없음"); process.exit(0); }
// 화면 안에서 돌 것. f(친 말) → 건수들. 맨 끝이 초성 한 글자(한 글자는 초성으로 안 봄)이거나 앞이 숫자뿐(번호 찾기)인 때는 견주지 않는다
const 한글자씩 = `(f,말들)=>{const memo={},F=q=>memo[q]||(memo[q]=f(q)),bad=[]; for(const w of 말들){let last=null;const a=[];let up=false; for(let i=1;i<=w.length;i++){const q=w.slice(0,i); if(/(^|\\s)([ㄱ-ㅎ])?$/.test(q)||/^[\\d\\s.]+$/.test(q))continue; const v=F(q); a.push(q+" "+v.join("/")); if(last&&v.some((n,j)=>n>last[j]))up=true; last=v;} if(up)bad.push(a.join(" → "));} return bad}`;
const 초성 = `w=>[...w].map(c=>/[가-힣]/.test(c)?"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-0xAC00)/588)]:c).join("")`;
const 실패 = []; let 통과 = 0;
const 확인 = (이름, 참, 값) => { if (참) 통과++; else 실패.push(이름 + (값 === undefined ? "" : ` (실제: ${JSON.stringify(값).slice(0, 900)})`)); };

const 켠것 = []; const 켜기 = async () => { const 화 = await 화면열기([폴더]); 켠것.push(화); return 화; };
async function 첫화면(종류들) {
  const 화 = await 켜기();
  try {
    for (const k of 종류들) {
      await 화.가기(0, k);
      const r = await 화.안(`(()=>{const ch=${초성}, 말=[...new Set([...SYN.flat(),...SYNW.map(v=>v[0])])], L=new Set();
        for(const w of 말){L.add(w);L.add(ch(w)); for(let i=1;i<w.length;i++){const s=w.slice(0,i)+" "+w.slice(i); if(!/\\s/.test(joinQ(s).trim())){L.add(s);if(!/^[a-z]/i.test(w))L.add(ch(s));}else if(/^[가-힣]+$/.test(w)&&SYN.flat().includes(w))L.add(s);}}
        return {수:L.size, bad:(${한글자씩})(q=>[search(cur(),q).res.length,curS().length?search(curS(),q).res.length:0],L), 넓힘:SYN.flat().filter(w=>terms(w).some(r=>r.own))}})()`);
      확인(`첫 화면(${k}) 묶음 말 ${r.수}가지: 한 글자 더 쳤는데 느는 말 0개`, r.수 > 500 && !r.bad.length, r.bad);
      확인(`첫 화면(${k}) 다 친 말은 안 넓힘(결과와 순서 그대로)`, !r.넓힘.length, r.넓힘);
      if (k === "elev") {
        const e = await 화.안(`(()=>{const s=q=>search(cur(),q).res, 순=q=>s(q).map(x=>x.i).join(); return {앞:["비상","제동","ㄱㅅㅈㅈㄱ","인장추 스위"].filter(q=>{const a=s(q).map(x=>{const t=terms(q);return t.every(r=>new RegExp((r.own||r).source,"i").test(hay(x.x)))?0:1});return a.some((v,i)=>i&&v<a[i-1])}), 끝:순("ㅂㅅㅇㅈㅈㅊ")===순("비상운전장치")||[s("ㅂㅅㅇㅈㅈㅊ").length,s("비상운전장치").length], 피:terms("피난용").some(r=>r.own), 뒤:s("비상").filter(x=>x.ex).length}})()`);
        확인("친 그대로 맞는 카드가 앞, 묶음으로만 맞은 카드가 뒤", !e.앞.length && e.뒤 > 0, e); 확인("「피난용」만 쳐서 발전기가 딸려 오지 않음", !e.피);
      }
      if (k === "esc") 확인("에스컬레이터의 덜 친 「비상정지장」도 추락방지안전장치로 넓히지 않음", !await 화.안(`terms("비상정지장").some(r=>/추/.test(r.source))`));
    }
    if (종류들[0] !== "elev") return;
    const 치기 = q => 화.평가(`(async()=>{const i=document.querySelector("#q");i.focus();i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input",{bubbles:true}));await new Promise(r=>setTimeout(r,500));return [...document.querySelectorAll("#out article mark")].map(m=>m.textContent.replace(/\\s+/g,""))})()`);
    for (const [q, 말] of [["카운터웨", /균형추/], ["ㅂㅅㅇㅈㅈ", /비상운전/], ["인장추 스위", /./], ["ㅋㅇㅌㅇ", /균형추|카운터웨이트/]]) { const m = await 치기(q); 확인(`「${q}」 노란 표시`, m.some(t => 말.test(t)), m.slice(0, 5)); }
    await 치기("도어"); const 앞 = await 화.평가(`[...document.querySelectorAll("#out article")].slice(0,30).map(a=>a.textContent.replace(/\\s+/g,"")).filter(t=>!t.includes("도어")).length`);
    확인("두 글자만 친 「도어」는 화면 위쪽 30장이 모두 원래 결과(도어라고 적힌 카드)", 앞 === 0, 앞);
  } finally { 화.닫기(); }
}

async function 메뉴() {
  const 화 = await 켜기();
  try {
    for (const p of ["when", "jaryo", "naegyu"]) {
      await 화.열기(p + ".html", p === "when" ? `typeof 거르기==="function"&&document.readyState==="complete"` : `!!document.querySelector(".row")`);
      // 「내규 5개에서 10곳」의 두 숫자. 언제부터 의무는 보이는 줄 수
      const f = p === "when" ? `v=>{qi.value=v;거르기();return [document.querySelectorAll(".art:not([hidden])").length]}` : `v=>{qi.value=q=v;list();const m=[...(document.querySelector("#out>.say")?.querySelectorAll("b")||[])].map(b=>+b.textContent);return [m[0]||0,m[1]||0]}`;
      const r = await 화.평가(`(async()=>{${p === "when" ? "" : "await text();"}const ch=${초성}, f=${f}, L=[...new Set([...SAME.flatMap(g=>g[0]),"비상 구출구","유입 완충기","균형 체인"].flatMap(w=>[w,ch(w)]))];
        const 값=q=>f(q).join(); return {수:L.length, bad:(${한글자씩})(f,L), 다름:SAME.flatMap(g=>g[0]).filter(w=>{const F=sameFind([w]);return F.re.source!==F.re0.source}), 짝:[["과속조절","과속조절기"],["카운터웨이","카운터웨이트"],["리밋스위","리밋스위치"],["ㄱㅅㅈㅈㄱ","과속조절기"]].filter(([a,b])=>값(a)!==값(b)).map(([a,b])=>a+" "+값(a)+" / "+b+" "+값(b)), 초성본문:sameFind(["ㄱㄴㄷㄹ"]).b("가나다라")}})()`);
      확인(`${p} 묶음 말 ${r.수}가지: 한 글자 더 쳤는데 느는 말 0개`, r.수 > 50 && !r.bad.length, r.bad);
      확인(`${p} 다 친 말은 안 넓힘`, !r.다름.length, r.다름);
      확인(`${p} 덜 친 말·초성이 다 친 말과 같은 건수`, !r.짝.filter(s => p !== "when" || !/^리밋/.test(s)).length, r.짝);
      확인(`${p} 묶음에 없는 초성은 본문에서 안 찾음`, r.초성본문 === false);
    }
  } finally { 화.닫기(); }
}
setTimeout(() => { 켠것.forEach(화 => 화.닫기()); console.log("덜친말검사 실패: 120초 넘게 걸림"); process.exit(1); }, 120000).unref();
const 시작 = Date.now();
const 잡기 = p => p.catch(e => 실패.push("멈춤: " + (e.stack || e)));
Promise.all([첫화면(["elev"]), 첫화면(["esc", "dumb", "wlv", "wli", "ince"]), 메뉴()].map(잡기)).then(() => {
  실패.forEach(x => console.log("  ✗ " + x)); console.log(`덜친말검사 ${실패.length ? "실패" : "통과"}: ${통과}/${통과 + 실패.length} (${Math.round((Date.now() - 시작) / 1000)}초)`); process.exit(실패.length ? 1 : 0); });
