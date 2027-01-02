// 인쇄 검사 (.githooks/pre-commit): 화면에서 펼친 것이 종이에도 나오는지, 인쇄 버튼과 Ctrl+P 건수가 같은지 본다. 끝에 덧붙임: 펼친 카드 안 버튼 바탕이 그 카드 바탕과 다른지, 단추·칩 글자 대비가 4.5:1 넘는지(폰·PC·밝게·어둡게). 인쇄 매체로 바꿔 화면을 읽는 방식(PDF 안 만듦)
// 사용: node 인쇄검사.js [사이트폴더 ...]  (기본 C:/dev/elisn-lab, 폴더를 여럿 주면 차례로: node 인쇄검사.js C:/dev/elisn C:/dev/elisn-lab). 빌드: node 사이트만들기.js [--lab]
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더들 = process.argv.slice(2), 샤드환경 = process.env.ELISN_PRINT_SHARD; // 샤드환경: "i/n"(그 몫만) · "속도"(빠르기만) · "all"(전부, 디버그) · 없음(아래 지휘가 나눠 돌림)
if (!ego) { console.log("인쇄검사 건너뜀: ego-lite 없음"); process.exit(0); }
// 구역 → 샤드 (2026-12-04 실측으로 맞춤: 합이 비슷하게). 빠르기는 한도 시험이라 따로 마지막에 혼자
const 몫 = {참조링크:0,종이:1,폰피디에프:1,원문포커스:0,검색순서:0,합치기:1,말풍선:1,첫안내:1,날짜안내:1,불합격만:1,슬래시:1,배경:1,버튼:2,말풍선여백:2,제곱:2,폰단추:2,개정:2,인쇄건수:2,새칸:2,그림모서리:2,고르기줄:2,칩눌림:2,연관말:2,세기:0,단추움직임:1,자리색폰:0,자리색PC:3,맨위로:2,단위:2,접힌패널:3,즐겨찾기만:3,초성:3,창전환:3,그림닫기:3,이어받기:3,항목찾기:3,긴카드접기:3,천천히닫기:3,일반:3,원문전수:3,긴카드:3,표준화순서:3,빠르기:"속도"};
const 샤드수 = 4;
if (!샤드환경) { // 지휘: 폴더마다 샤드 4개를 한꺼번에(폴더 여럿이면 전부 한꺼번에), 다 끝나면 빠르기를 폴더마다 혼자 차례로. 자식이 죽거나 요약이 없으면 실패
  (async () => {
    staleKill(); // 옛 시험 찌꺼기는 여기서 한 번만(자식이 하면 형제 브라우저를 끌 수 있음). 이름이 아니라 임시 프로필로만 끈다
    const 목록 = (폴더들.length ? 폴더들 : ["C:/dev/elisn-lab"]), 돌리기 = (f, 샤드) => new Promise(r => {
      const t0 = Date.now(), 조각 = [], 끝 = (code, 덧) => r({ 샤드, code, 글: Buffer.concat(조각).toString("utf8") + (덧 || ""), 초: Math.round((Date.now() - t0) / 1000) });
      const c = spawn(process.execPath, [__filename, f], { env: { ...process.env, ELISN_PRINT_SHARD: 샤드 }, stdio: ["ignore", "pipe", "pipe"] });
      c.stdout.on("data", d => 조각.push(d)); c.stderr.on("data", d => 조각.push(d));
      c.on("error", e => 끝(-1, "\n" + e.message)); c.on("close", code => 끝(code));
    });
    const 앞 = await Promise.all(목록.map(f => Promise.all(Array.from({ length: 샤드수 }, (_, i) => 돌리기(f, `${i}/${샤드수}`)))));
    const 뒤 = []; for (const f of 목록) 뒤.push(await 돌리기(f, "속도")); // 한도 시험이라 폴더끼리도 겹치지 않게 차례로
    let 나쁨 = false;
    목록.forEach((f, k) => {
      const 조각들 = [...앞[k], 뒤[k]], 실패 = []; let 검사 = 0, 건너뜀 = 0, 쪽 = null; const 출력 = [];
      for (const x of 조각들) {
        const 줄들 = x.글.split(/\r?\n/), 통 = x.글.match(/인쇄검사 통과: (\d+) · 건너뜀 (\d+) \((lab|운영)\)/), 틀 = x.글.match(/^인쇄검사 실패 (\d+)건$/m);
        if (통) { 검사 += +통[1]; 건너뜀 += +통[2]; 쪽 = 통[3]; } else if (!틀) 실패.push(`[샤드 ${x.샤드}] 요약 없이 끝남(종료 코드 ${x.code})` + (x.글.trim() ? ": " + x.글.trim().split("\n").slice(-3).join(" | ").slice(0, 300) : ""));
        else { const 시작 = 줄들.findIndex(l => /^인쇄검사 실패 \d+건$/.test(l)); 실패.push(...줄들.slice(시작 + 1).filter(l => l.startsWith(" - ")).map(l => l.slice(3))); }
        if (통 && x.code) 실패.push(`[샤드 ${x.샤드}] 통과로 적고 종료 코드 ${x.code}`);
        출력.push(...줄들.filter(l => l.trim() && !/^인쇄검사 (통과:|실패 )/.test(l) && !l.startsWith(" - ")));
      }
      if (!쪽) { try { 쪽 = JSON.parse(fs.readFileSync(path.join(path.resolve(f), "data/fixes.json"), "utf8")).lab ? "lab" : "운영"; } catch { 쪽 = "?"; } }
      if (목록.length > 1) console.log("== " + f);
      if (출력.length) console.log(출력.join("\n"));
      console.log(`⏱ 샤드 ${앞[k].map(x => x.초).join("/")}s · 빠르기 ${뒤[k].초}s`);
      if (실패.length) { 나쁨 = true; console.log(`인쇄검사 실패 ${실패.length}건\n` + 실패.map(x => " - " + x).join("\n")); }
      else console.log(`인쇄검사 통과: ${검사} · 건너뜀 ${건너뜀} (${쪽})`);
    });
    process.exit(나쁨 ? 1 : 0);
  })();
  return;
}
const 폴더 = path.resolve(폴더들[0] || "C:/dev/elisn-lab");
const FIXES = JSON.parse(fs.readFileSync(path.join(폴더, "data/fixes.json"), "utf8")), LAB = !!FIXES.lab; // 랩 빌드 표시(저장 키 이름 등이 랩 쪽)
const 해설빌드 = (FIXES.haeCards || []).length > 0; // 해설이 실린 빌드(운영·lab): 해설 시험을 건너뛰지 않는다
let 건너뜀 = 0; const 랩전용 = 이름 => LAB || (건너뜀++, console.log(`건너뜀(lab 전용): ${이름}`), false);
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png" };
// 인쇄 매체에서 보이는 것만 센다
const 보임 = `const 보임=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){if(getComputedStyle(n).display==="none"||n.hidden)return false}return true};`;
const 수집 = `(()=>{${보임}const 글=s=>[...document.querySelectorAll(s)].filter(보임).map(e=>e.innerText.trim()).filter(Boolean);
return{items:[...document.querySelectorAll("#out .list>article")].filter(보임).length,failpop:글(".failpop"),fgx:글(".fgx"),rel:글(".rel:not(.fgx)"),fgxAll:document.querySelectorAll(".fgx").length}})()`;

// 인쇄에서 안쪽 카드(표준화 해석·불합격 기준 상자·조항 카드)는 왼쪽 줄 3px, 각진 모서리, 그림자 없음 — 배경 그래픽이 꺼져도 구분되게
const 모양 = `(()=>{${보임}return[...document.querySelectorAll(".rel article,.failpop,.fgx>article")].filter(보임).map(e=>{const c=getComputedStyle(e);return{s:e.className||e.tagName,l:c.borderLeftWidth,r:c.borderTopLeftRadius,sh:c.boxShadow}})})()`;
const 모양맞음 = 목록 => 목록.length > 0 && 목록.every(x => x.l === "3px" && x.r === "0px" && x.sh === "none");

(async () => {
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "인쇄검사-")); let 서버, 브라우저, 검사 = 0; const 실패 = []; // 임시 폴더는 %TEMP% 에 남김(OS 가 치움)
  const 같은글 = (a, b) => b.includes(a.split(String.fromCharCode(10)).sort((x, y) => y.length - x.length)[0]); // 인쇄에선 버튼이 숨어 글이 조금 달라 가장 긴 줄로 견줌
  const 확인 = (조건, 말) => { 검사++; if (!조건) 실패.push(말); };
  try {
    // 구역 시작: 내 샤드 것만 돌리고, 앞 구역이 남긴 화면 크기·색·터치·CPU 늦춤을 되돌려 순서와 무관하게 같은 출발선에서 시작. ELISN_PRINT_TIME=1 이면 구역별 초를 적음
    let 구역 = "", 구역시작 = 0; const 구역끝 = () => { if (구역 && process.env.ELISN_PRINT_TIME) console.log("⏱ " + 구역 + " " + Math.round((Date.now() - 구역시작) / 1000) + "s"); 구역 = ""; };
    const 내몫 = async 이름 => {
      구역끝(); if (!(이름 in 몫)) throw new Error("샤드 표에 없는 구역: " + 이름);
      if (샤드환경 === "all" && process.env.ELISN_PRINT_ONLY && process.env.ELISN_PRINT_ONLY !== 이름) return false; // 시험 하나만 고쳐 볼 때(디버그): ELISN_PRINT_SHARD=all ELISN_PRINT_ONLY=자리색폰
      if (샤드환경 !== "all" && 몫[이름] !== (샤드환경 === "속도" ? "속도" : +샤드환경.split("/")[0])) return false;
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: "light" }] });
      await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false }); await 보내기("Emulation.setCPUThrottlingRate", { rate: 1 });
      // 앞 구역이 저장한 검색 상태(elisn-*-find 등, 화면이 바뀔 때마다 저장)를 비워 모든 구역이 빈 프로필에서 시작. 저장을 막은 뒤 빈 쪽으로 떠난다
      await 열기쪽(); await 잠(1000); await 평가(`localStorage.clear();Storage.prototype.setItem=()=>{}`); await 보내기("Page.navigate", { url: "about:blank" });
      구역 = 이름; 구역시작 = Date.now(); return true;
    };
    var 시험끼움 = null; // 새 칸 시험(2026-11-17): 값이 있으면 표준화 자료를 줄 때 그 카드를 한 장 더 얹는다(파일은 안 바뀜)
    서버 = http.createServer((req, res) => {
      if (시험끼움 && req.url.split("?")[0].endsWith("data/standardization.json")) { const j = JSON.parse(fs.readFileSync(path.join(폴더, "data/standardization.json"), "utf8")); j.standardization.push(시험끼움); res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return res.end(JSON.stringify(j)); }
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => 서버.listen(0, "127.0.0.1", r));
    const 주소 = `http://127.0.0.1:${서버.address().port}/`, 디버그포트 = await 빈포트();
    브라우저 = spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", "--disable-component-extensions-with-background-pages", "--disable-background-networking", "--js-flags=--max-old-space-size=4096", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
    let 쪽;
    for (let i = 0; i < 100 && !쪽; i++) { try { 쪽 = (await (await fetch(`http://127.0.0.1:${디버그포트}/json`)).json()).find(x => x.type === "page"); } catch { } if (!쪽) await 잠(200); }
    if (!쪽) throw new Error("ego-lite 에 연결하지 못함");
    const ws = new WebSocket(쪽.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const 대기 = new Map();
    // 멈춤 막기 (2026-11-03): 렌더러가 죽거나(Inspector.targetCrashed) 연결이 끊기거나 60초 넘게 답이 없으면 영원히 기다리지 않고 무엇이 멈췄는지 적어 실패로 끝낸다
    let 끊김 = null; const 모두실패 = 이유 => { 끊김 ||= 이유; for (const [, f] of 대기) f({ error: { message: 이유 } }); 대기.clear(); };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === "Inspector.targetCrashed") return 모두실패("화면 처리기(렌더러)가 죽음"); if (m.id && 대기.has(m.id)) { 대기.get(m.id)(m); 대기.delete(m.id); } };
    ws.onclose = () => 모두실패("ego-lite 연결이 끊김"); ws.onerror = () => 모두실패("ego-lite 연결 오류");
    const 보내기 = (method, params = {}) => new Promise((r, j) => {
      if (끊김) return j(new Error(method + ": " + 끊김));
      const mid = ++id, 타이머 = setTimeout(() => { 대기.delete(mid); j(new Error(method + ": 60초 넘게 답이 없음(멈춤)")); }, 60000);
      대기.set(mid, m => { clearTimeout(타이머); m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result); }); ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error("화면 스크립트 오류: " + (r.exceptionDetails.exception?.description || "").slice(0, 150)); return r.result.value; };
    await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    // 페이지가 정말 열린 뒤에 넘어간다(2026-12-25): PC가 바쁠 때 열기가 한 번 실패해 브라우저 오류 쪽이 뜨면 "localStorage … Access is denied"로 샤드 하나가 통째로 헛실패했다 → 열렸는지 보고 세 번까지 다시 연다. 사이트가 정말 안 열리면 그대로 실패한다
    const 열기쪽 = async () => {
      let 까닭 = "";
      for (let n = 0; n < 3; n++) {
        const r = await 보내기("Page.navigate", { url: 주소 }); 까닭 = r.errorText || "10초 안에 안 열림";
        for (let i = 0; i < 40 && !r.errorText; i++) { if (await 평가(`location.href.startsWith(${JSON.stringify(주소)})&&document.readyState!=="loading"`).catch(() => false)) return; await 잠(250); }
        await 잠(500);
      }
      throw new Error("첫 화면을 세 번 열어도 안 열림: " + 까닭);
    };
    const 새로 = async () => {
      await 열기쪽(); await 잠(2500);
      await 평가(`localStorage.clear();localStorage.setItem("elisn-printtip","9");location.reload()`); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`!!document.querySelector("#out article, #out .firstmsg")`); i++) await 잠(250); // 첫 화면은 카드 대신 안내 한 줄(.firstmsg)
      await 평가(`window.print=()=>{window.__printed=1}`);
    };
    const 검색 = async q => { await 평가(`(()=>{const e=document.querySelector("#q");e.value=${JSON.stringify(q)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1200); };
    // 첫 화면(거름 없음)은 카드를 안 그린다(2026-11-13): 첫 화면 목록이 필요한 시험은 기준적용일 하나로 목록을 띄운다
    const 목록띄움 = async () => { await 평가(`(()=>{const e=document.querySelector("#d");e.value="20261020";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1500); };
    const 누르기 = async (s, i = 0) => { if (!await 평가(`(()=>{const e=document.querySelectorAll(${JSON.stringify(s)})[${i}];if(e)e.click();return !!e})()`)) throw new Error(`누를 것이 화면에 없음: ${s} [${i}]`); await 잠(500); };
    // 표준화 자료 화면 오가기: 전환 단추 없이 첫 화면의 '표준화 자료 · 최신' 단추와 '표준화 자료 끄기' (2026-11-16 운영에도 올림)
    const 표준화로 = () => 누르기(".stdgo");
    const 검사기준으로 = () => 평가(`document.querySelector("#stdgo[aria-pressed=true]")?.click()`).then(() => 잠(500));
    const 인쇄로 = async f => { await 보내기("Emulation.setEmulatedMedia", { media: "print" }); await 잠(300); try { return await f(); } finally { await 보내기("Emulation.setEmulatedMedia", { media: "" }); } };
    const 인쇄전 = async () => { await 평가(`window.dispatchEvent(new Event("beforeprint"))`); await 잠(1500); };
    const 인쇄후 = async () => { await 평가(`window.dispatchEvent(new Event("afterprint"))`); await 잠(800); };

    // 1) 일반 검색: 펼친 표준화 자료·불합격 기준 카드가 Ctrl+P 로 다시 그려도 남음
    if (await 내몫("일반")) try {
      await 새로(); await 검색("제동"); await 누르기(".relbtn"); await 누르기(".failbadge");
      const 앞 = await 평가(수집); const 인쇄전건수 = 앞.items; 확인(앞.failpop.length === 1 && 앞.rel.length >= 1, "[일반] 화면에서 펼치기 실패(검사 전제)");
      await 인쇄전(); const 뒤 = await 인쇄로(() => 평가(수집));
      확인(뒤.failpop.length === 1 && 같은글(앞.failpop[0], 뒤.failpop[0]), "[일반] 펼친 불합격 기준 카드가 인쇄에 없음");
      확인(뒤.rel.length >= 1 && 같은글(앞.rel[0], 뒤.rel[0]), "[일반] 펼친 표준화 자료가 인쇄에 없음");
      const 일반모양 = await 인쇄로(() => 평가(모양)); 확인(모양맞음(일반모양), "[일반] 안쪽 카드가 인쇄에서 왼쪽 줄 3px·각진 모서리·그림자 없음이 아님: " + JSON.stringify(일반모양));
      await 인쇄후(); const 후건수 = (await 평가(수집)).items;
      확인(후건수 === 인쇄전건수, `[일반] 인쇄 뒤 건수가 ${인쇄전건수}건으로 안 돌아옴(${후건수}건)`);
    } catch (e) { 실패.push("[일반] " + e.message.split("\n")[0]); }

    // 1-2) 종이 모양 (2026-12-30): 첫 쪽 머리의 조건 네 칸, 쪽마다 찍히는 글, 번호·제목·기간이 한 줄, 해설은 작은 글씨와 회색 줄. 인쇄가 끝나면 화면이 제자리로
    if (await 내몫("종이")) try {
      await 새로(); const 날짜 = v => 평가(`(()=>{const e=document.querySelector("#d");e.value=${JSON.stringify(v)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`).then(() => 잠(1200));
      await 검색("과속조절기"); await 날짜("20230101"); const 틀 = `[...document.querySelectorAll("#out .list>article")].slice(0,5).map(a=>[...a.children].map(e=>e.className).join()).join("|")`, 전 = await 평가(틀);
      await 인쇄전(); const r = await 인쇄로(() => 평가(`(()=>{const $=s=>document.querySelector(s),R=e=>e.getBoundingClientRect(),a=$("#out .list>article"),l=R(a.querySelector(".label")),t=R(a.querySelector(".title")),p=R(a.querySelector(".meta .pill")),h=a.querySelector(".haefold"),px=e=>parseFloat(getComputedStyle(e).fontSize),x=document.querySelectorAll("#out .list>article>.text");
        return {머리:$("#phead").innerText.replace(/\\s+/g," "),쪽:$("#pgs").textContent,상자:getComputedStyle($("#dateBanner")).display,한줄:Math.abs(l.bottom-t.bottom)<6&&Math.abs(p.bottom-t.bottom)<8&&t.left>l.right&&p.left>t.left,줄:getComputedStyle(h).borderLeftWidth,해설:px(h.querySelector(".haebody .text")),본문:px(a.querySelector(".text")),안내:getComputedStyle(h.querySelector("summary"),"::after").content}})()`));
      확인(["과속조절기", "엘리베이터", "2023.1.1", "인쇄일"].every(w => r.머리.includes(w)) && /적용 조항 \d+건/.test(r.머리), "[종이] 첫 쪽 머리에 검색어·종류·기준적용일·건수·인쇄일이 다 없음: " + r.머리);
      확인(r.쪽.includes("‘과속조절기’ 검색") && r.쪽.includes("기준적용일 2023.1.1") && r.쪽.includes("counter(page)") && r.상자 === "none", "[종이] 쪽마다 찍히는 글이 빠짐: " + r.쪽.slice(0, 160));
      확인(r.한줄, "[종이] 번호·제목·기간이 한 줄이 아님"); 확인(r.줄 === "3px" && r.해설 < r.본문 && /참고용/.test(r.안내), `[종이] 해설이 고시 본문과 구분되지 않음: 줄 ${r.줄}, 글씨 ${r.해설}/${r.본문}`);
      await 인쇄후(); 확인(await 평가(틀) === 전 && await 평가(`!document.querySelector("#out .hd,#out .hdm")`), "[종이] 인쇄 뒤 카드가 제자리로 안 돌아옴");
      await 누르기("#dateBanner .tile.ex"); await 인쇄전(); const 안됨 = await 인쇄로(() => 평가(`[[...document.querySelectorAll("#out .list>article")].filter(a=>a.getClientRects().length).length,document.querySelector("#phead").innerText.replace(/\\s+/g," ")]`)); await 인쇄후();
      확인(안됨[0] > 0 && /적용 안 되는 조항/.test(안됨[1]), `[종이] 「적용 안 됨」을 골라 인쇄하면 빈 종이: ${안됨[0]}건`);
      // 따옴표·꺾쇠·역슬래시를 쳐도 쪽 머리 규칙이 안 깨져야 한다
      await 날짜(""); await 검색('문"닫힘\\ </style>'); 확인(await 평가(`(()=>{const s=document.querySelector("#pgs").sheet;return s.cssRules.length===2&&/counter\\(page\\)/.test(s.cssRules[0].cssText)})()`), "[종이] 따옴표가 든 검색어에서 쪽 머리가 깨짐");
      // 표준화 자료(2027-01-02): 종이만 봐도 무엇을 골랐고 누가 낸 자료인지, 기준적용일로 거르지 않았다는 것을 알게. 고른 발표 연도는 쪽마다 찍히고, 본문 사진은 알아볼 크기로, 붙임 문서 그림은 줄이지 않는다
      {
        await 새로(); await 날짜("20220302"); await 누르기("#stdgo"); await 누르기("#failonly"); await 잠(800);
        const 종이 = `({머리:document.querySelector("#phead").innerText.replace(/\\s+/g," "),쪽:document.querySelector("#pgs").textContent,수:+document.querySelector("#status b").textContent,카드:[...document.querySelectorAll("#out .list>article")].filter(a=>a.getClientRects().length).length,접힘:document.querySelectorAll("#out details:not([open]):not(.tfold)").length,사진:[...document.querySelectorAll("#out .imgs img")].map(i=>[!!i.closest(".bgfold"),getComputedStyle(i).maxHeight])})`;
        await 인쇄전(); const 표 = await 인쇄로(() => 평가(종이)); await 인쇄후();
        확인(["표준화 자료 · 불합격 항목만", "한국승강기안전공단", "기준적용일로 거르지 않아", `표준화 자료 ${표.수}건`].every(w => 표.머리.includes(w)) && !/2022/.test(표.머리 + 표.쪽), "[종이] 표준화 자료 머리에 무엇을 골랐는지·출처·날짜로 안 걸렀다는 말이 없거나 안 쓴 날짜가 적힘: " + 표.머리);
        확인(표.수 > 0 && 표.카드 === 표.수 && 표.접힘 === 0, `[종이] 표준화 자료가 다 안 나오거나 접힌 글이 있음: ${표.카드}/${표.수}, 접힘 ${표.접힘}`);
        await 누르기('#yrbtns [data-yr="2024"]'); await 인쇄전(); const 해 = await 인쇄로(() => 평가(종이)); await 인쇄후();
        확인(해.머리.includes("2024년") && 해.쪽.includes("2024년 발표"), "[종이] 고른 발표 연도가 머리나 쪽 위에 없음: " + 해.쪽.slice(0, 120));
        await 누르기('#yrbtns [data-yr=""]'); await 누르기("#failonly"); await 잠(800); await 인쇄전(); const 다 = await 인쇄로(() => 평가(종이)); await 인쇄후();
        확인(다.사진.some(x => !x[0]) && 다.사진.some(x => x[0]) && 다.사진.every(x => x[0] ? x[1] === "none" : parseFloat(x[1]) > 300), "[종이] 표준화 본문 사진이 작거나 붙임·배경 그림이 줄어듦: " + JSON.stringify(다.사진.slice(0, 4)));
      }
    } catch (e) { 실패.push("[종이] " + e.message.split("\n")[0]); }

    // 1-3) 폰 「공유 → PDF로 저장」과 파일 이름(= 탭 제목) (2026-12-31): 작은 폰에서도 단추가 창 안에 보이고, 인쇄를 부를 때 전부 펼쳐 한 줄 머리까지 돼 있고, 창이 안 뜨면 다른 길을 알려 준다
    if (await 내몫("폰피디에프")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 2, mobile: true }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); await 새로();
      const 제목 = () => 평가(`document.title`), 때까지 = async (식, 번 = 60) => { for (let i = 0; i < 번; i++) { if (await 평가(식)) return true; await 잠(100); } return false; };
      const 날짜 = v => 평가(`(()=>{const e=document.querySelector("#d");e.value=${JSON.stringify(v)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`).then(() => 잠(1000));
      await 검색("과속조절기"); const 이름1 = await 제목(); 확인(이름1 === "ELISN 과속조절기 (모든 시기)", "[파일 이름] 날짜 없이 찾을 때: " + 이름1);
      await 날짜("20230101"); const 이름2 = await 제목(); 확인(이름2 === "ELISN 과속조절기 (기준적용일 2023-01-01)", "[파일 이름] 날짜를 넣고 찾을 때: " + 이름2);
      await 검색('승강로/문: "닫힘"? ' + "가나다라마바사".repeat(12)); const 이름3 = await 제목(); 확인(!/[\\/:*?"<>|]/.test(이름3) && 이름3.length < 80 && /… \(기준적용일 2023-01-01\)$/.test(이름3), "[파일 이름] 못 쓰는 글자나 긴 말: " + 이름3);
      await 검색("과속조절기"); await 평가(`(()=>{localStorage.setItem("elisn-pdfhow","1");window.__찍음=null;window.print=()=>{const q=s=>document.querySelectorAll(s).length;window.__찍음={카드:q("#out .list>article"),머리:q("#out .hd"),접힘:q("#out details.haefold:not([open])"),창:document.querySelector("#qrdlg").open,수:+document.querySelector("#status b").textContent}};document.querySelector("#share").click()})()`);
      확인(await 때까지(`!!document.querySelector("#qrbox img")`), "[폰 PDF] 공유 창의 QR 이 안 뜸"); await 잠(300);
      const 칸 = await 평가(`(()=>{const b=document.querySelector("#qrpdf").getBoundingClientRect(),s=document.querySelector("#qrdlg .sheet").getBoundingClientRect();return{b:[b.left-s.left,s.right-b.right,b.height].map(Math.round),아래:Math.round(s.bottom-b.bottom),넘침:document.documentElement.scrollWidth-document.documentElement.clientWidth}})()`);
      확인(칸.b[2] >= 44 && Math.abs(칸.b[0] - 칸.b[1]) <= 1 && 칸.아래 >= 0 && 칸.넘침 <= 0, "[폰 PDF] 360×640 에서 「PDF로 저장」이 안 보이거나 가운데가 아님: " + JSON.stringify(칸));
      const 누름 = async () => { await 평가(`document.querySelector("#qrpdf").click()`); await 잠(300); await 평가(`(()=>{const d=document.querySelector("#ask");if(d.open){document.querySelector("#askok").click();d.dispatchEvent(new Event("close"))}})()`); return 때까지(`!!window.__찍음`); };
      확인(await 누름(), "[폰 PDF] 「PDF로 저장」을 눌러도 인쇄를 안 부름"); const 찍 = await 평가(`window.__찍음`);
      확인(찍 && 찍.카드 === 찍.수 && 찍.머리 === 찍.카드 && 찍.접힘 === 0 && !찍.창, "[폰 PDF] 인쇄를 부를 때 덜 그려짐: " + JSON.stringify(찍));
      // 인쇄 창이 안 뜨는 앱: 화면을 되돌리고 다른 길을 알려 준다. 떴으면(화면이 가려지면) 아무 말도 안 한다
      await 평가(`document.hasFocus=()=>true`); 확인(await 때까지(`document.querySelector("#ask").open&&/안 열렸어요/.test(document.querySelector("#askmsg").textContent)`), "[폰 PDF] 인쇄 창이 안 떴는데 안내가 없음(아무 일도 없는 단추)");
      확인(await 평가(`!document.querySelector("#out .hd")`), "[폰 PDF] 인쇄 창이 안 뜬 뒤 화면이 제자리로 안 돌아옴");
      await 평가(`document.querySelector("#ask").close();document.querySelector("#share").click();window.__찍음=null`); await 잠(500); await 누름(); await 평가(`dispatchEvent(new Event("blur"))`); await 잠(3800);
      확인(await 평가(`!document.querySelector("#ask").open`), "[폰 PDF] 인쇄 창이 떴는데도 안 열렸다고 함");
    } catch (e) { 실패.push("[폰 PDF] " + e.message.split("\n")[0]); } finally { await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); await 새로(); }

    // 2) 불합격 항목만: 펼친 조항 카드는 나오고, 안 펼친 칸은 숨김
    if (await 내몫("불합격만")) try {
      await 새로(); await 검색("매다는 장치"); await 누르기("#failonly"); await 누르기(".fgb[data-act=fgcard]"); // 앞 판·새 판 모두 이어진 조항이 여럿인 말
      const 앞 = await 평가(수집); 확인(앞.fgx.length === 1 && 앞.fgxAll >= 2, "[불합격만] 화면에서 펼치기 실패(검사 전제: 조항 칸 2개 이상)");
      await 인쇄전(); const 뒤 = await 인쇄로(() => 평가(수집));
      확인(뒤.fgx.length === 1 && 같은글(앞.fgx[0], 뒤.fgx[0]), "[불합격만] 펼친 조항 카드가 인쇄에 없음");
      확인(뒤.fgx.length < 뒤.fgxAll, "[불합격만] 안 펼친 조항 칸이 인쇄에 나옴");
      const 조항모양 = await 인쇄로(() => 평가(모양)); 확인(모양맞음(조항모양), "[불합격만] 조항 카드가 인쇄에서 왼쪽 줄 3px·각진 모서리·그림자 없음이 아님: " + JSON.stringify(조항모양));
      await 인쇄후();
    } catch (e) { 실패.push("[불합격만] " + e.message.split("\n")[0]); }

    // 4) 펼친 카드(표준화·불합격 조항·그 안 표준화) 안 버튼은 바로 바깥 카드와 바탕색이 달라야 보임 (화면 매체, 폰·PC × 밝게·어둡게)
    const 실제바탕 = `const 바탕=e=>{for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(!/rgba\(.*, 0\)$|transparent/.test(c))return c}return"rgb(255, 255, 255)"};`;
    const 버튼검사 = `(()=>{${보임}${실제바탕}return[...document.querySelectorAll(".rel article .chipbtn,.rel article .fbico,.fgx>article .chipbtn,.fgx>article .fbico")].filter(보임).map(b=>{const a=b.closest("article");return{t:(b.dataset.act||b.className)+" "+b.textContent.trim().slice(0,8),b:바탕(b),a:바탕(a)}}).filter(x=>x.b===x.a)})()`;
    // 4-1) 글자 대비 (2026-11-27): 보이는 단추·칩·접힘 제목 글자가 실제 바탕(반투명은 섞어서) 위에서 WCAG 대비 4.5:1(큰 글자·그림 단추 3:1) 넘는지. 버튼 색 고침이 되풀이되어 장치로 막음
    const 대비검사 = String.raw`(()=>{const 보임=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){if(getComputedStyle(n).display==="none"||n.hidden)return false}return true};const cv=document.createElement("canvas");cv.width=cv.height=1;const cx=cv.getContext("2d",{willReadFrequently:true});const P=s=>{if(!s||s==="transparent")return[0,0,0,0];cx.clearRect(0,0,1,1);cx.fillStyle="#000";cx.fillStyle=s;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};const 섞=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);const 바탕=e=>{const L=[];for(let n=e;n;n=n.parentElement){const c=P(getComputedStyle(n).backgroundColor);if(c[3]>0){L.push(c);if(c[3]>=.999)break}}let b=L.length&&L[L.length-1][3]>=.999?L.pop():[255,255,255,1];while(L.length)b=섞(L.pop(),b);return b};const 빛=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const 비=(a,b)=>{const x=빛(a),y=빛(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};const 나쁨={};for(const e of document.querySelectorAll("button,summary,.chip,.chipbtn,.pill,[role=button],a.btn")){  if(!보임(e)||e.disabled||!e.getClientRects().length||e.closest("[inert],[aria-hidden=true]"))continue;  const s=getComputedStyle(e);if(s.visibility==="hidden")continue;  const 글=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();  const 그림=!글&&[...e.querySelectorAll("svg")].some(v=>v.getClientRects().length&&getComputedStyle(v).display!=="none");if(!글&&!그림)continue;  let op=1;for(let n=e;n;n=n.parentElement)op*=+getComputedStyle(n).opacity;if(op<.05)continue;  const b=바탕(e),f=P(s.color);f[3]*=op;const r=비(섞(f,b),b);  const px=parseFloat(s.fontSize),굵=+s.fontWeight>=700,기준=그림||px>=24||(굵&&px>=18.66)?3:4.5;  if(r<기준-0.01){const k=(String(e.className).trim()||e.tagName)+" "+r.toFixed(2)+"<"+기준;(나쁨[k]||=[]).length<2&&나쁨[k].push((글||e.getAttribute("aria-label")||"").slice(0,10))}}return Object.entries(나쁨).map(([k,v])=>k+" "+v.join("/"))})()`;
    const 대비 = async 곳 => { const 나쁨 = await 평가(대비검사); 확인(나쁨.length === 0, `[${곳}] 글자 대비 부족: ` + 나쁨.join(" / ")); };
    if (await 내몫("버튼")) for (const [이름, w, h, 폰] of [["폰", 390, 844, true], ["PC", 1280, 900, false]]) for (const 어둡게 of [false, true]) {
      const 모드 = `${이름}·${어둡게 ? "어둡게" : "밝게"}`;
      try {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: 폰 });
        await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: 어둡게 ? "dark" : "light" }] });
        await 새로(); await 검색("제동"); await 누르기(".relbtn");
        let 같음 = await 평가(버튼검사); 확인(같음.length === 0, `[${모드}·표준화 펼침] 버튼 바탕이 카드와 같음: ` + JSON.stringify(같음)); await 대비(`${모드}·표준화 펼침`);
        await 새로(); await 검색("브레이크"); await 누르기("#failonly");
        for (let i = 0, n = await 평가(`document.querySelectorAll(".fgb[data-act=fgcard]").length`); i < n && !await 평가(`!!document.querySelector(".fgx .relbtn")`); i++) { if (i) await 누르기(".fgb[aria-expanded=true]"); await 누르기(".fgb[data-act=fgcard]", i); } // 표준화 자료가 있는 조항 카드가 나올 때까지
        같음 = await 평가(버튼검사); 확인(같음.length === 0, `[${모드}·불합격 조항 카드] 버튼 바탕이 카드와 같음: ` + JSON.stringify(같음)); await 대비(`${모드}·불합격 조항 카드`);
        await 누르기(".fgx .relbtn");
        const 안쪽 = await 평가(`document.querySelectorAll(".fgx .rel article .fbico, .fgx .rel article [data-act=fav]").length`); 확인(안쪽 > 0, `[${모드}·3단 중첩] 안쪽 표준화 카드의 별·의견 버튼이 없음(검사 전제)`);
        같음 = await 평가(버튼검사); 확인(같음.length === 0, `[${모드}·3단 중첩] 버튼 바탕이 카드와 같음: ` + JSON.stringify(같음)); await 대비(`${모드}·3단 중첩`);
      } catch (e) { 실패.push(`[${모드}] ` + e.message.split(String.fromCharCode(10))[0]); }
    }

    // 4-1b) 칩 눌림 (2026-11-27): 줄 안의 칩(.qd·.fgb)은 눌러도 작아지지 않아야 한다. 0.97배로 줄었다 돌아오며 글자가 들썩인 일이 세 번(11/26 안건 칩, 11/27 연관 검색어 칩) → 장치로 막음
    // 누른 상태(:active)를 화면 도구로 걸어 보고 실제 transform 을 잰다. 움직임(transition)은 잠깐 꺼서 끝 모습을 바로 읽는다
    if (await 내몫("칩눌림")) { await 새로(); await 검색("과속조절기");
      await 평가(`(()=>{const s=document.createElement("style");s.id="__nt";s.textContent="*{transition:none!important}";document.head.appendChild(s)})()`);
      await 보내기("DOM.enable"); await 보내기("CSS.enable");
      const { root } = await 보내기("DOM.getDocument", { depth: 0 });
      const { nodeIds } = await 보내기("DOM.querySelectorAll", { nodeId: root.nodeId, selector: ".qd, .fgb" });
      const 나쁨 = []; let 잰수 = 0;
      for (const n of nodeIds.slice(0, 120)) {
        await 보내기("CSS.forcePseudoState", { nodeId: n, forcedPseudoClasses: ["active"] });
        const { object } = await 보내기("DOM.resolveNode", { nodeId: n });
        const r = await 보내기("Runtime.callFunctionOn", { objectId: object.objectId, returnByValue: true, functionDeclaration: "function(){if(!this.getClientRects().length)return null;const t=getComputedStyle(this).transform;return t==='none'?'':(this.className+' '+this.textContent.trim().slice(0,10)+' '+t)}" });
        await 보내기("CSS.forcePseudoState", { nodeId: n, forcedPseudoClasses: [] });
        if (r.result.value !== null) 잰수++; if (r.result.value) 나쁨.push(r.result.value);
      }
      await 보내기("CSS.disable"); await 보내기("DOM.disable"); await 평가(`document.getElementById("__nt").remove()`);
      확인(잰수 >= 5 && 나쁨.length === 0, `[칩 눌림] 누르면 작아지는 칩 ${나쁨.length}개(잰 칩 ${잰수}개): ` + 나쁨.slice(0, 5).join(" / ")); }
    // 4-1b2) 연관 검색어 (2026-12-23): 칩 설명(aria-label)의 건수 = 눌렀을 때 실제 결과 수, 빼면 원래대로, 한 번 누르면 집계도 한 번. 현장 낱말·수치가 나오고 잘린 말("작용하")은 안 나옴
    if (await 내몫("연관말")) { await 새로();
      await 평가(`(()=>{window.__gc=[];window.goatcounter={count:o=>{if(String(o.path).startsWith("연관: "))__gc.push(o.path)}}})()`);
      let 누른수 = 0; const 나온말 = {};
      for (const [말, 날짜] of [["피트", ""], ["소방", ""], ["장애인", ""], ["기계실", "2019.3.28"]]) {
        await 평가(`(()=>{const d=document.querySelector("#d");d.value=${JSON.stringify(날짜)};d.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 검색(말);
        const r = await 평가(`(()=>{const 수=()=>+document.querySelector("#status b").textContent.replace(/,/g,""),칩=()=>[...document.querySelectorAll("#relq [data-rel]")],처음=수(),말들=칩().map(b=>b.dataset.rel),다름=[];
          for(const w of 말들){const b=칩().find(b=>b.dataset.rel===w);if(!b){다름.push(w+" 칩이 되돌아오지 않음");continue}const n=+b.getAttribute("aria-label").match(/(\\d+)건$/)[1],전=__gc.length;b.click();
            if(수()!==n)다름.push(w+" 적힌 "+n+" 실제 "+수());if(!(n>0&&n<처음))다름.push(w+" 안 줄어듦 "+n);if(__gc.length!==전+1||__gc[전]!=="연관: "+${JSON.stringify(말)}+" + "+w)다름.push(w+" 집계 "+JSON.stringify(__gc.slice(전)));
            document.querySelector("#relq [data-relx]").click();if(수()!==처음)다름.push(w+" 빼도 안 돌아옴 "+수())}
          return{처음,말들,다름,수치:말들.filter(w=>/^\\d/.test(w)).length}})()`);
        누른수 += r.말들.length; 나온말[말] = r.말들;
        확인(r.말들.length >= 5 && r.다름.length === 0, `[연관 검색어] ${말} ${날짜}: ` + JSON.stringify(r)); 확인(r.수치 > 0, `[연관 검색어] ${말}: 수치 칩이 없음 ` + r.말들.join("/"));
        확인(!r.말들.some(w => /(하|하는|되는|된|갇힌|에|으로)$/.test(w)), `[연관 검색어] ${말}: 잘린 말 ` + r.말들.join("/")); }
      확인(나온말.소방.includes("통화") && 나온말.소방.includes("조명") && 나온말.장애인.includes("10초"), "[연관 검색어] 사람들이 실제로 덧붙이던 말(소방→조명·통화, 장애인→10초)이 없음: " + JSON.stringify(나온말)); }
    // 4-1b3) 무엇이 얼마나 쓰이나 세기 (2026-12-24): 누른 단추 이름·조항·찾은 말이 맞게 나가고, 끄기·접기·닫기와 번호 같은 말은 안 나가고, 같은 것은 한 번만. 표는 세기검사.js 가 따로 본다
    if (await 내몫("세기")) {
      // 가짜 카운터를 화면보다 먼저 놓는다: 운영에는 진짜 카운터 파일이 있어 나중에 바꾸면 열 때 세는 것을 놓친다(진짜는 내 PC 주소에서는 원래 안 보냄)
      await 보내기("Page.enable"); const { identifier: 가짜 } = await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `window.__c=[];const __g={};Object.defineProperty(__g,"count",{get:()=>o=>{if(o&&o.event)__c.push(o)},set(){}});Object.defineProperty(window,"goatcounter",{get:()=>__g,set(){},configurable:true});window.__흘림=()=>{dispatchEvent(new Event("pagehide"));return __c.splice(0).map(o=>o.path)}` });
      await 새로(); await 보내기("Page.removeScriptToEvaluateOnNewDocument", { identifier: 가짜 }); await 보내기("Page.disable");
      const 나올때 = async (초 = 15) => { for (let i = 0; i < 초 * 4 && !await 평가(`__c.length`); i++) await 잠(250); }; // PC가 바쁘면 늦게 나온다: 정한 시간 말고 나올 때까지
      await 나올때(); const 열때 = await 평가(`__흘림()`);
      확인(["연 방법: 브라우저", "화면 모드: ", "글자 크기: "].every(w => 열때.some(p => p.startsWith(w))) && 열때.some(p => /^버전: v\d{4}/.test(p)), "[세기] 열 때 한 번 세는 것이 빠짐: " + JSON.stringify(열때));
      await 검색("조명"); await 평가(`document.querySelector("#q").blur()`); const 검색때 = await 평가(`__흘림()`); 확인(검색때.includes("종류: 엘리베이터") && 검색때.includes("검색: 조명"), "[세기] 검색할 때 종류·검색어: " + JSON.stringify(검색때));
      const 눌러 = `const 눌러=s=>{const b=document.querySelector(s);if(!b)return["없음 "+s];b.click();return __흘림()},r={};`;
      const 누름 = await 평가(`(()=>{${눌러}r.즐겨=눌러('#out article [data-act=fav]');r.즐겨끔=눌러('#out article [data-act=fav]');return r})()`);
      await 검색("16.3.3"); await 평가(`document.querySelector("#q").blur();__흘림()`); // 앞 판(운영)·새 판(랩) 모두 불합격 표시가 있는 조항으로(「조명」은 상관없는 카드가 빠져 앞쪽에 불합격 카드가 없다, 2026-12-25)
      Object.assign(누름, await 평가(`(()=>{${눌러}r.불합격=눌러('#out article [data-act=failgo]');r.불합격접음=눌러('#out article [data-act=failgo]');
        r.원문=눌러('#out article [data-act=law]');return r})()`));
      const 꼴 = (a, 이름) => a.includes("단추: " + 이름);
      확인(꼴(누름.즐겨, "즐겨찾기 넣기") && 누름.즐겨.some(p => /^조항: 엘리베이터 · \S/.test(p)) && 누름.즐겨.some(p => /^찾아서 연 조항: 조명 → 엘리베이터 · \S/.test(p)), "[세기] 즐겨찾기 누름: " + JSON.stringify(누름));
      확인(!누름.즐겨끔.length && !누름.불합격접음.length, "[세기] 끄기·접기를 셈: " + JSON.stringify(누름)); 확인(꼴(누름.불합격, "불합격 기준 보기") && 꼴(누름.원문, "고시 원문 보기"), "[세기] 불합격·원문 누름: " + JSON.stringify(누름));
      await 잠(700); const 닫음 = await 평가(`(()=>{document.querySelector("#lawclose").click();return __흘림()})()`); 확인(!닫음.length, "[세기] 닫기를 셈: " + JSON.stringify(닫음)); await 잠(500);
      // 기준적용일은 시기로 묶고, 종류를 바꾸면 그 종류로, 못 찾은 말은 "무결과: ", 전화번호 같은 말은 아무 데도 안 나간다
      await 평가(`(()=>{const d=document.querySelector("#d");d.value="2016.5.1";d.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 나올때();
      const 날짜 = await 평가(`__흘림()`); 확인(날짜.length === 1 && 날짜[0] === "기준적용일: 2015.5.13 ~ 2017.1.27", "[세기] 기준적용일: " + JSON.stringify(날짜));
      const 종류 = await 평가(`(()=>{document.querySelector("#dclear").click();document.querySelector("[data-kind=esc]").click();return __흘림()})()`); 확인(꼴(종류, "승강기 종류 바꾸기") && 종류.some(p => p.startsWith("종류: 에스컬레이터")), "[세기] 종류 바꾸기: " + JSON.stringify(종류));
      await 검색("쀍뛟"); await 나올때(); /* 종류 자료를 받는 중이면 받은 뒤에 센다 */ const 못 = await 평가(`__흘림()`); 확인(못.includes("무결과: 쀍뛟"), "[세기] 못 찾은 말: " + JSON.stringify(못));
      await 검색("010-1234-5678"); await 잠(2300); const 번호 = await 평가(`__흘림()`); 확인(!번호.some(p => /5678/.test(p)), "[세기] 전화번호 같은 말이 나감: " + JSON.stringify(번호));
      // 한꺼번에 여러 개를 눌러도 줄을 서서 하나씩 나간다(카운터가 넘쳐 버리지 않게)
      await 평가(`(()=>{window.__때=[];Object.defineProperty(window,"goatcounter",{value:{count:()=>{__때.push(performance.now())}},configurable:true});for(const s of ["#share","#qrcopy","#stdgo","#failonly"])document.querySelector(s)?.click()})()`); await 잠(1900);
      const 때 = await 평가(`__때.slice(1).map((t,i)=>Math.round(t-__때[i]))`); 확인(때.length >= 1 && 때.every(d => d >= 350), "[세기] 한꺼번에 나감(사이 ms): " + JSON.stringify(때)); }
    // 4-1c) 단추 그림 움직임과 펼친 안건 칩 색 (2026-12-23: 「즐겨찾기만」 별이 돌 때도 있고 안 돌 때도 있음. 그림을 정확히 누르면 안 돌고 가장자리를 누르면 돌았다)
    // 그림(svg 속 path)과 단추 자체를 각각 눌러 둘 다 정확히 한 번 움직이는지 센다. 세 단추는 창이 열리지 않게 누름을 단추에서 멈춘다(움직임은 그 앞 document 에서 듣는다)
    if (await 내몫("단추움직임")) { await 새로(); await 검색("제동");
      await 평가(`(()=>{window.__ani=[];document.addEventListener("animationstart",e=>{if(e.animationName.startsWith("ani-"))__ani.push(e.animationName)},true);for(const s of ["#share","#print","#fbtool"])document.querySelector(s).addEventListener("click",e=>e.stopImmediatePropagation(),true)})()`);
      const 움직임 = async (선택, 사건) => { await 평가(`(()=>{__ani.length=0;const e=document.querySelector(${JSON.stringify(선택)});e.dispatchEvent(${사건})})()`); await 잠(1000); return 평가(`[...new Set(__ani)].length+":"+__ani.length`); };
      const 누름 = `new MouseEvent("click",{bubbles:true,cancelable:true})`, 폰누름 = `new PointerEvent("click",{bubbles:true,cancelable:true,pointerType:"touch"})`, 쥐누름 = `new PointerEvent("click",{bubbles:true,cancelable:true,pointerType:"mouse"})`, 올림 = `new PointerEvent("pointerover",{bubbles:true,pointerType:"mouse"})`;
      for (const [s, 조각] of [["#share", 2], ["#print", 1], ["#fbtool", 1]]) for (const [이름, 사건, 몇] of [["폰에서 누름", 폰누름, 조각], ["마우스 올림", 올림, 조각], ["마우스로 누름", 쥐누름, 0]]) { // 공유는 화살표 조각 둘이 함께 움직인다
        const r = await 움직임(s + " svg path", 사건); 확인(r === (몇 ? "1:" + 몇 : "0:0"), `[단추 움직임] ${s} ${이름}: 움직임 ${r}, 바란 것 ${몇 ? "1:" + 몇 : "0:0"}`); }
      // 「즐겨찾기만」 별은 돌지 않는다(2027-01-02). 대신 눌린 것이 보이게 켜면 별이 채워지고 바탕이 바뀌어야 한다
      for (const s of ["#favonly svg path", "#favonly svg path", "#favonly", "#favonly"]) {
        const 모습 = () => 평가(`(()=>{const b=document.querySelector("#favonly");return{켜짐:b.getAttribute("aria-pressed"),별:getComputedStyle(b.querySelector("svg")).fill,바탕:getComputedStyle(b).backgroundColor}})()`), 전 = await 모습(), r = await 움직임(s, 누름), 후 = await 모습(), 켠 = 후.켜짐 === "true" ? 후 : 전, 끈 = 켠 === 후 ? 전 : 후;
        확인(r === "0:0" && 전.켜짐 !== 후.켜짐 && 끈.별 === "none" && 켠.별 !== "none" && 켠.바탕 !== 끈.바탕, `[즐겨찾기만 별] ${s} 를 누르면 돌지 않고 별과 바탕만 바뀌어야 함: 움직임 ${r}, ${JSON.stringify([전, 후])}`); }
      await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      const 줄임 = await 움직임("#share svg path", 폰누름); 확인(줄임 === "0:0", "[단추 움직임] 기기에서 움직임을 줄였는데도 움직임: " + 줄임);
      await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
      // 「이어지는 안건」: 펼친 카드 안에서 또 누른 칩도 바깥에서 누른 칩과 같은 파랑
      await 표준화로(); await 검색("브레이크");
      const 색 = await 평가(`(async()=>{const 쉼=()=>new Promise(r=>setTimeout(r,400)),안="[data-act=grpgo]";for(const b of [...document.querySelectorAll("#out "+안)].slice(0,12)){const 줄=b.closest(".fgrel");b.click();await 쉼();const c=줄.querySelector(".fgx "+안);if(c){c.click();await 쉼();const g=e=>{const s=getComputedStyle(e);return s.backgroundColor+" "+s.color};return{밖:g(b),안:g(c),켜짐:c.getAttribute("aria-expanded")}}}return null})()`);
      확인(색 && 색.켜짐 === "true" && 색.안 === 색.밖, "[이어지는 안건] 펼친 카드 안에서 누른 칩 색이 바깥 칩과 다름(또는 그런 칩을 못 찾음): " + JSON.stringify(색)); }
    // 4-1d) 자리마다 다른 색 (2026-12-23 → 6가지 나옴): 같은 단추·칩은 어느 카드 안에 있든 같은 모습이어야 한다. 규칙이 카드 겹(.rel·.fgx·.sx)마다 따로 있어 한 겹만 빠뜨리는 일이 되풀이됨
    // ㉠ 같은 종류·같은 상태가 같은 바탕 위에 있으면 색이 하나 ㉡ 켜진 별·펼친 칩과 「복사」는 바탕이 달라도 색이 하나 ㉢ 칩이 카드 바탕에 묻히지 않음 ㉣ 카드 아래 단추 줄은 바탕이 하나 ㉤ 켜진 칩 속 글자색이 하나 ㉥ 글자 대비 ㉦ 「옛 표준화」 딱지 자리
    // 폭마다 화면을 한 번만 몰고, 멈출 때마다 밝게·어둡게를 바꿔 가며 잰다(시간 절약)
    for (const [이름, w, 폰] of [["폰", 360, true], ["PC", 1280, false]]) if (await 내몫("자리색" + 이름)) {
      const 밝기 = v => 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: v }, { name: "prefers-reduced-motion", value: "reduce" }] });
      try {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: 폰 }); await 밝기("light");
        await 새로(); await 검사기준으로();
        await 평가(String.raw`(()=>{${보임}const 비침=c=>c==="transparent"||/^rgba\(.*, 0\)$/.test(c),짧=c=>c.replace(/rgba?\(|\)| /g,"");
          const 바탕=e=>{for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(!비침(c))return 짧(c)}return"255,255,255"};
          const 켜짐=e=>e.getAttribute("aria-pressed")==="true"||e.getAttribute("aria-expanded")==="true";
          const 종류=e=>(e.matches(".pill")?[...e.classList].filter(c=>c!=="tip").join("."):e.classList.contains("fbico")?"fbico":e.classList.contains("subchip")?"subchip":(e.dataset.act||e.className)+(e.classList.contains("primary")?".primary":""))+(켜짐(e)?"[켜짐]":"");
          const 통={};window.__자리=(모드,곳)=>{const M=통[모드]||={본:{},켬:{},나쁨:{},수:{}},적=(k,v)=>{M.나쁨[k]||=곳+" "+v},하나=(표,k,v,말)=>{const o=표[k]||=[v,곳];if(o[0]!==v)적(말+" "+k,o[0]+"("+o[1]+") ↔ "+v)};
            for(const e of document.querySelectorAll("#out .chipbtn,#out .fbico,#out .lcopy,#out .pill,dialog[open] .cmp-v .pill")){if(!보임(e)||!e.getClientRects().length)continue;
              const s=getComputedStyle(e),b=바탕(e),맨=비침(s.backgroundColor),색=(맨?"바탕 없음":b)+"/"+짧(s.color),밑=바탕(e.parentElement),k=종류(e),on=켜짐(e);M.수[k]=(M.수[k]||0)+1;if(k==="subchip"&&e.closest(".rel"))M.수["subchip(회색 카드)"]=1;if(k==="fav[켜짐]"&&e.closest(".fgx .rel article"))M.수["fav[켜짐](카드 속 카드)"]=1;if(k==="fcopy"&&e.closest(".fgx"))M.수["fcopy(카드 안)"]=1;
              하나(M.본,k+" @"+밑,색,"같은 바탕인데 다름:");if(on||k==="fcopy"||k==="lcopy")하나(M.켬,k,색,"자리마다 다름:");
              if(!맨&&b===밑)적("바탕에 묻힘: "+k,b);
              if(on)for(const c of e.querySelectorAll("*"))if([...c.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&getComputedStyle(c).color!==s.color)적("켜진 칩 속 글자색이 다름: "+k+" ."+c.className,짧(getComputedStyle(c).color)+" ↔ "+짧(s.color))}
            // ㉧ 테두리 = 누르는 것 (2026-12-25): 카드 안 단추에는 테두리가 있고, 기간·차수·분류 같은 읽는 표시에는 없다
            for(const e of document.querySelectorAll("#out .acts .chipbtn:not(.foldkb),#out .acts .fbico,#out .haemore:not(.foldkb),#out .subchip,#out .fgb,#out .bgfold>summary,#out .pill")){if(!보임(e)||!e.getClientRects().length)continue;const s=getComputedStyle(e),읽=e.matches(".pill"),테=s.boxShadow!=="none"||parseFloat(s.borderTopWidth)>0&&!비침(s.borderTopColor);if(비침(s.backgroundColor)&&!테&&!읽)continue;M.수[읽?"읽는 표시":"테두리 단추"]=1;if(테===읽)적(읽?"읽는 표시에 테두리가 있어 단추처럼 보임:":"단추에 테두리가 없음:",종류(e)+" "+e.textContent.trim().slice(0,12))}
            for(const a of document.querySelectorAll("#out .acts")){if(!보임(a))continue;const B=[...a.querySelectorAll(".chipbtn:not(.primary),.fbico")].filter(e=>e.getClientRects().length&&!켜짐(e)&&!비침(getComputedStyle(e).backgroundColor)).map(바탕);if(new Set(B).size>1)적("단추 줄 바탕이 섞임",[...new Set(B)].join(" ↔ "))}};
          window.__자리끝=모드=>({나쁨:Object.entries(통[모드].나쁨).map(([k,v])=>k+" — "+v),수:통[모드].수})})()`);
        const 재기 = async 곳 => { for (const [m, v] of [["밝게", "light"], ["어둡게", "dark"]]) { await 밝기(v); await 평가(`__자리("${m}",${JSON.stringify(곳)})`); await 대비(`${이름}·${m}·${곳}`); } await 밝기("light"); };
        const 있으면 = async s => { const 됨 = await 평가(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(s)})].find(e=>e.getClientRects().length);if(e)e.click();return !!e})()`); if (됨) await 잠(400); return 됨; };
        // 검사기준: 카드에 붙은 표준화 펼침 + 바깥·안쪽 별 켬 + 시기별 비교 창
        await 검색("브레이크"); await 있으면("#out .relbtn[aria-expanded=false]"); await 재기("검사기준");
        await 있으면("#out .list>article>.acts>.fav[aria-pressed=false]"); await 있으면("#out .rel article .fav[aria-pressed=false]"); await 재기("검사기준·별 켬");
        확인(await 있으면("#out [data-act=cmp]"), `[${이름}·자리색] 시기별 비교 단추가 없음(검사 전제)`); await 잠(500); await 재기("시기별 비교"); await 평가(`document.querySelector("dialog[open]")?.close()`);
        // 불합격 항목만: 조항 칩을 차례로 눌러 표준화가 딸린 카드(펼쳐서 별 켬)와 「이 아래 조항」 단추가 있는 카드, 카드 속 불합격 상자(「복사」 단추)를 찾아 펼쳐 둔다
        await 검색("승강로"); await 누르기("#failonly");
        const 찾음 = await 평가(`(async()=>{const 쉼=t=>new Promise(r=>setTimeout(r,t)),R={표준화:false,번호:false,복사:false};let n=0;
          for(const it of document.querySelectorAll("#out .fgitem")){if(!it.getClientRects().length)continue;for(const b of it.querySelectorAll("[data-act=fgcard]")){if(++n>40||R.표준화&&R.번호&&R.복사)return R;b.click();await 쉼(60);let 씀=false;const x=it.querySelector(".fgx"),r=x.querySelector(".relbtn"),f=x.querySelector(".failbadge");
            if(!R.번호&&x.querySelector(".subchip"))R.번호=씀=true;if(!R.복사&&f){f.click();await 쉼(200);if(x.querySelector(".failpop .fcopy"))R.복사=씀=true}
            if(!R.표준화&&r){r.click();await 쉼(100);if(x.querySelector(".rel article .fav"))R.표준화=씀=true}if(씀)break}}return R})()`);
        확인(찾음.표준화 && 찾음.번호 && 찾음.복사, `[${이름}·자리색] 불합격 목록에 표준화·「이 아래 조항」·「복사」가 있는 조항 카드를 못 찾음(검사 전제): ` + JSON.stringify(찾음)); await 있으면("#out .fgx .rel article .fav[aria-pressed=false]"); await 재기("불합격만");
        // 표준화만: 이어지는 안건을 두 겹 펼침
        await 누르기("#failonly"); await 검색("브레이크"); await 누르기("#stdgo");
        await 있으면("#out [data-act=grpgo][aria-expanded=false]"); await 있으면("#out .fgx [data-act=grpgo][aria-expanded=false]"); await 재기("표준화만");
        for (const m of ["밝게", "어둡게"]) { const 끝 = await 평가(`__자리끝("${m}")`), 없 = ["fav[켜짐]", "fav[켜짐](카드 속 카드)", "fgcard[켜짐]", "grpgo[켜짐]", "fcopy", "fcopy(카드 안)", "subchip(회색 카드)", "pill.old", "fbico", ...(LAB ? ["테두리 단추", "읽는 표시"] : [])].filter(k => !끝.수[k]);
          확인(없.length === 0, `[${이름}·${m}·자리색] 재지 못한 단추·칩(검사 전제): ${없.join(", ")}`); 확인(끝.나쁨.length === 0, `[${이름}·${m}·자리색] 같은 단추·칩이 자리마다 다름 ${끝.나쁨.length}가지:` + 끝.나쁨.map(x => " ▸" + x).join("")); }
        // 「옛 표준화」 딱지: 제목과 한 줄이면 8px 띄우고, 줄이 바뀌면 왼쪽 끝에 맞춤. 제목 폭을 딱지가 안 들어가게 줄여 반드시 줄을 바꿔 본다
        const 딱지 = await 평가(`(()=>{const 재=t=>{const T=t.closest(".title"),w=document.createTreeWalker(T,NodeFilter.SHOW_TEXT);let n,끝;while(n=w.nextNode())if(!t.contains(n)&&n.data.trim())끝=n;const r=document.createRange(),k=끝.data.trimEnd().length;r.setStart(끝,k-1);r.setEnd(끝,k);const a=r.getBoundingClientRect(),b=t.getBoundingClientRect();return b.top<a.bottom-4?{한줄:b.left-a.right}:{줄바뀜:b.left-T.getBoundingClientRect().left}};
          const L=[...document.querySelectorAll("#out .oldtag")].filter(e=>e.getClientRects().length),나쁨=[];let 한줄=0,줄바뀜=0;const 봄=(t,곳)=>{const x=재(t);if("한줄"in x){한줄++;if(Math.abs(x.한줄-8)>1)나쁨.push(곳+" 한 줄 틈 "+x.한줄.toFixed(1))}else{줄바뀜++;if(Math.abs(x.줄바뀜)>1)나쁨.push(곳+" 줄바뀜 들여짐 "+x.줄바뀜.toFixed(1))}return x};
          for(const t of L){const x=봄(t,"그대로"),T=t.closest(".title");if("한줄"in x){const s=T.style.cssText;T.style.cssText+=";display:block;width:"+Math.floor(t.getBoundingClientRect().right-T.getBoundingClientRect().left-3)+"px";봄(t,"좁힘");T.style.cssText=s}}return{딱지:L.length,한줄,줄바뀜,나쁨}})()`);
        확인(딱지.한줄 > 0 && 딱지.줄바뀜 > 0 && 딱지.나쁨.length === 0, `[${이름}·옛 표준화 딱지] 제목과 한 줄이면 틈 8px, 줄이 바뀌면 들여쓰기 0 이어야 함: ` + JSON.stringify({ ...딱지, 나쁨: 딱지.나쁨.slice(0, 5) }));
        await 검사기준으로(); await 평가(`localStorage.clear()`); // 켠 별·표준화만이 다음 구역에 남지 않게
      } catch (e) { 실패.push(`[${이름}·자리색] ` + e.message.split(String.fromCharCode(10))[0]); }
    }
    // 4-2) 폰: 카드 아래 단추는 한 줄, 별·말풍선은 카드 오른쪽 위에 보이고 번호·제목·불합격 배지와 겹치지 않음 (2026-11-16)
    // 「/」 키(PC): 글 쓰는 칸 밖에서 누르면 검색창으로 가고 검색어가 통째로 골라진다. 검색창 안에서는 가로채지 않는다 (2026-11-17)
    if (await 내몫("슬래시")) { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("완충기");
      const 슬 = await 평가(`(()=>{const q=document.querySelector("#q");q.blur();const k=t=>{const e=new KeyboardEvent("keydown",{key:"/",bubbles:true,cancelable:true});t.dispatchEvent(e);return e.defaultPrevented};const 밖=k(document.body);const r={밖,초점:document.activeElement===q,고름:q.selectionStart===0&&q.selectionEnd===q.value.length&&q.value.length>0};r.안=k(q);return r})()`);
      확인(슬.밖 && 슬.초점 && 슬.고름 && !슬.안, "[/ 키] 검색창 밖에서 / 를 누르면 검색창으로 가고 검색어가 골라져야 하고, 검색창 안에서는 가로채지 않아야 함: " + JSON.stringify(슬)); }
    if (await 내몫("폰단추")) for (const w of [360, 375]) {
      try {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: true });
        await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: "light" }] });
        await 새로(); await 검색("과부하"); await 누르기(".relbtn");
        const 줄 = await 평가(`(()=>{const R=e=>e.getBoundingClientRect();const A=[...document.querySelectorAll("#out article")].filter(a=>a.offsetParent&&a.querySelector(":scope>.acts"));const 나쁨=[];A.forEach((a,i)=>{const c=a.querySelector(":scope>.acts"),f=c.querySelector(".fav"),m=c.querySelector(".fbico");const B=[...c.querySelectorAll("button")].filter(b=>b.offsetParent);const 가운데=B.map(b=>R(b).top+R(b).height/2);const 줄=Math.max(...가운데)-Math.min(...가운데)<4;const hr=R(a.querySelector(":scope>.head")),fr=R(f),mr=R(m);const 아래=B.includes(f)&&B.includes(m)&&fr.width>=30&&mr.width>=30&&fr.top>=hr.bottom&&mr.top>=hr.bottom;const 조언=B.some(b=>b.dataset.act==="hae");if(!줄||!아래||조언)나쁨.push({i,줄,아래,조언})});return{n:A.length,넘침:document.documentElement.scrollWidth-innerWidth,나쁨:나쁨.slice(0,5)}})()`);
        확인(줄.n > 5 && 줄.나쁨.length === 0 && 줄.넘침 <= 0, `[폰 ${w}·단추 한 줄] 두 줄이 되거나 별·말풍선이 아래 줄에 없거나 조언 단추가 보임: ` + JSON.stringify(줄));
        const 전 = await 평가(`document.querySelector("#out article>.acts>.fav").getAttribute("aria-pressed")`);
        await 누르기("#out article>.acts>.fav");
        const 후 = await 평가(`document.querySelector("#out article>.acts>.fav").getAttribute("aria-pressed")`);
        확인(전 !== 후, `[폰 ${w}·단추 한 줄] 아래 줄 별을 눌러도 즐겨찾기가 안 바뀜`);
        await 누르기("#out article>.acts>.fav");
      } catch (e) { 실패.push(`[폰 ${w}·단추 한 줄] ` + e.message.split(String.fromCharCode(10))[0]); }
    }
    // 4-3) 폰: 「맨 위로」 화살표는 긴 목록에서도 0.75초 안에 맨 위에 닿고, 한 번에 튀지 않고 움직인다 (2026-11-16, 11-20 브라우저가 직접 부드럽게 올리는 방식으로 바꾸며 0.6→0.75초)
    if (await 내몫("맨위로")) {
      try {
        await 새로(); await 검색("승강로");
        await 평가(`scrollTo(0,6000)`); await 잠(300);
        const 처음 = await 평가(`scrollY`);
        await 보내기("Page.bringToFront"); // 머리 없는 ego-lite는 앞 시험들 뒤에 화면이 가려진 상태가 되어 움직임을 안 그린다: 앞으로 꺼낸 뒤 잰다
        // 움직이는 동안의 위치를 화면 안에서 적는다(밖에서 한 번 찍으면 첫 그림이 늦을 때 놓친다)
        await 평가(`window.__top=[];window.__t0=performance.now();addEventListener("scroll",()=>__top.push([Math.round(performance.now()-__t0),Math.round(scrollY)]));document.querySelector("#totop").click()`); await 잠(800);
        const 끝 = await 평가(`scrollY`), 길 = await 평가(`__top`);
        const 도착 = (길.find(x => x[1] === 0) || [9999])[0], 가는중 = 길.filter(x => x[1] > 0 && x[1] < 처음).length;
        확인(처음 > 3000 && 끝 === 0 && 도착 <= 750, `[맨 위로] 0.75초 안에 맨 위에 못 닿음: ` + JSON.stringify({ 처음, 끝, 길 }));
        확인(가는중 >= 3, `[맨 위로] 부드럽게 안 가고 한 번에 튐: ` + JSON.stringify({ 처음, 길 }));
      } catch (e) { 실패.push(`[맨 위로] ` + e.message.split(String.fromCharCode(10))[0]); }
    }
    await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: "light" }] });

    // 4-4) 「즐겨찾기만」 숫자 약속 (2026-11-16): 꺼져 있을 때 보이는 숫자 = 눌렀을 때 남는 수. 검색어·불합격 항목만·표준화 자료로 거르는 동안에도 같아야 한다 (1이라 눌렀는데 0건이 되던 것)
    if (await 내몫("즐겨찾기만")) {
      try {
        await 새로(); await 검사기준으로(); await 누르기('[data-kind="elev"]'); await 검색("승강로");
        // 불합격 항목이 안 이어진 조항 하나, 이어진 조항 하나에 별표
        const 별 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out article[data-k]")],x=a.find(e=>!e.querySelector(".failbadge")),y=a.find(e=>e.querySelector(".failbadge"));if(x)x.querySelector(".fav").click();if(y)y.querySelector(".fav").click();return [!!x,!!y]})()`); await 잠(500);
        확인(별[0] && 별[1], `[즐겨찾기 숫자] 별표할 조항(불합격 없는 것·있는 것)을 못 찾음: ` + JSON.stringify(별));
        const 수 = () => 평가(`+(document.querySelector("#favonly").textContent.match(/[0-9]+/)||[0])[0]`);
        const 짝 = async () => { const 앞 = await 수(); await 누르기("#favonly"); await 잠(500); const 뒤 = await 수(), 켜짐 = await 평가(`document.querySelector("#favonly").getAttribute("aria-pressed")`); await 누르기("#favonly"); await 잠(500); return { 앞, 뒤, 켜짐 }; };
        const 결과 = {};
        결과["승강로"] = await 짝();
        await 검색("없는낱말zz"); 결과["없는 낱말"] = await 짝();
        // 검색어 비우기는 Enter 없이: 빈 칸에서 Enter 를 치면 예시 낱말이 들어간다(goSearch)
        await 평가(`(()=>{const e=document.querySelector("#q");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(1200);
        확인(await 평가(`document.querySelector("#q").value`) === "", `[즐겨찾기 숫자] 검색어가 안 비워짐 — 검사 전제`);
        await 누르기("#failonly"); await 잠(500); 결과["불합격 항목만"] = await 짝();
        await 검색("승강로"); 결과["불합격+승강로"] = await 짝(); await 누르기("#failonly");
        await 누르기("#stdgo"); await 잠(800); await 검색("승강로"); await 누르기("#out article[data-k] .fav"); 결과["표준화+승강로"] = await 짝(); await 검색("없는낱말zz"); 결과["표준화+없는 낱말"] = await 짝();
        await 검사기준으로(); // 뒷정리: 표준화 모드를 켠 채 끝나면 뒤 시험에 번진다(새로()는 이 상태를 안 지움)
        for (const [이름, r] of Object.entries(결과)) 확인(r.켜짐 === "true" && r.앞 === r.뒤, `[즐겨찾기 숫자] '${이름}'에서 누르기 전 숫자와 누른 뒤 숫자가 다름: ` + JSON.stringify(r));
        확인(결과["승강로"].앞 === 2 && 결과["없는 낱말"].앞 === 0 && 결과["불합격 항목만"].앞 >= 1, `[즐겨찾기 숫자] 기대한 수가 아님(승강로 2 · 없는 낱말 0 · 불합격 항목만 1 이상): ` + JSON.stringify(결과));
      } catch (e) { 실패.push(`[즐겨찾기 숫자] ` + e.message.split(String.fromCharCode(10))[0]); }
    }

    // 3) 결과 100건 넘음: 인쇄 버튼과 Ctrl+P 가 같은 건수
    if (await 내몫("인쇄건수")) try {
      await 새로(); await 검색("확인");
      await 평가(`window.__printed=0;document.querySelector("#print").click()`);
      for (let i = 0; i < 40 && !await 평가("window.__printed"); i++) { await 평가(`(()=>{const d=document.querySelector("#ask");if(d&&d.open)document.querySelector("#askok").click()})()`); await 잠(250); await 평가(`document.querySelector("#ask").dispatchEvent(new Event("close"))`); } // 헤드리스는 dialog 의 close 신호가 안 와서 직접 보냄
      for (let n = -1, m = 0; m !== n; await 잠(700)) { n = m; m = await 평가(`document.querySelectorAll("#out .list>article").length`); } // 그리기가 끝날 때까지
      const 버튼 = (await 인쇄로(() => 평가(수집))).items; await 인쇄후();
      await 인쇄전(); const 키 = (await 인쇄로(() => 평가(수집))).items; await 인쇄후();
      확인(버튼 > 100, `[많은 결과] 100건을 못 넘김(${버튼}) — 검사 전제`);
      확인(버튼 === 키, `[많은 결과] 인쇄 버튼 ${버튼}건 ≠ Ctrl+P ${키}건`);
    } catch (e) { 실패.push("[많은 결과] " + e.message.split("\n")[0]); }
    // 5) 긴 카드: 보이는 "전체 보기" 버튼 없이 흐린 본문을 누르거나, 키보드용 .foldkb 버튼으로 펼치고 접음
    if (await 내몫("긴카드")) try {
      await 새로(); await 검색("확인");
      const 본문 = `document.querySelector("#out .text.fold")`, 버튼 = `${본문}.closest("article").querySelector(".foldkb")`, 상태 = async () => await 평가(`(()=>{const t=${본문};return t.classList.contains("clip")+"/"+${버튼}.getAttribute("aria-expanded")})()`);
      const 키 = async (key, code, vk, text) => { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: vk, ...(type === "keyDown" ? { text } : {}) }); await 잠(300); };
      확인(await 평가(`!!${본문}`), "[긴 카드] 긴 카드를 못 찾음 — 검사 전제");
      확인(await 평가(`!![...document.querySelectorAll("#out [data-act=open]")].find(b=>!b.classList.contains("foldkb")&&b.offsetWidth>1)`) === false, "[긴 카드] 화면에 보이는 전체 보기 버튼이 남아 있음");
      확인(await 평가(`${버튼}.offsetWidth`) === 1, "[긴 카드] 포커스 전 .foldkb 가 1px 이 아님");
      확인(await 평가(`!${본문}.hasAttribute("role")&&!${본문}.hasAttribute("tabindex")`), "[긴 카드] 본문 div 에 role·tabindex 가 있음");
      // 도움말(.foldtip 알약): 글 위에서는 「눌러서 전체 보기」, 눌러도 접히지 않는 조항 링크·그림·단추 위에서는 숨음 (2026-11-16 링크 위 「눌러서 접기」, 2026-11-29 title → 알약)
      { const 팁 = await 평가(`(()=>{const ev=(e,type)=>e.dispatchEvent(new MouseEvent(type,{bubbles:true,clientX:100,clientY:100}));const t=document.querySelector("#out .text.fold"),r=document.querySelector("#out .text.fold .refbtn");if(!r)return{링크없음:true};const rt=r.closest(".text.fold");const 팁=(e,fold)=>{ev(e,"mouseover");ev(e,"mousemove");const f=document.querySelector(".foldtip");return f?(f.classList.contains("on")?f.textContent:null):fold.getAttribute("title")};const 글=팁(t,t),링크=팁(r,rt),다시=팁(rt,rt);return{글,링크,다시,title:document.querySelector(".foldtip")?t.getAttribute("title"):null}})()`); // 운영 원본은 아직 title(옛 방식)이라 둘 다 받음
        확인(!팁.링크없음 && 팁.글 === "눌러서 전체 보기" && 팁.링크 === null && 팁.다시 === "눌러서 전체 보기" && 팁.title === null, "[긴 카드] 도움말이 다름(글 위에서만 떠야 함): " + JSON.stringify(팁)); }
      확인(await 상태() === "true/false", "[긴 카드] 처음 상태가 접힘이 아님: " + await 상태());
      await 평가(`${본문}.click()`); // 펼칠 때는 카드 전환(startViewTransition) 안에서 바뀌어 한 프레임 뒤에 끝나니, 눌러 놓고 최대 2초 기다려 본다(접을 때는 바로 바뀜)
      for (let i = 0; i < 20 && await 상태() !== "false/true"; i++) await 잠(100);
      확인(await 상태() === "false/true", "[긴 카드] 글을 눌러도 안 펼쳐짐");
      await 평가(`${본문}.click()`); 확인(await 상태() === "true/false", "[긴 카드] 글을 다시 눌러도 안 접힘");
      await 키("Shift", "ShiftLeft", 16, ""); await 평가(`${버튼}.focus()`); // 키보드로 쓰는 중이라야 :focus-visible 이 켜짐 확인(await 평가(`document.activeElement===${버튼}`), "[긴 카드] .foldkb 에 포커스가 안 감");
      확인(await 평가(`${버튼}.offsetWidth`) > 40, "[긴 카드] 포커스 때 .foldkb 가 안 보임");
      await 키("Enter", "Enter", 13, "\r"); 확인(await 상태() === "false/true", "[긴 카드] Enter 로 안 펼쳐짐");
      await 키(" ", "Space", 32, " "); 확인(await 상태() === "true/false", "[긴 카드] Space 로 안 접힘");
    } catch (e) { 실패.push("[긴 카드] " + e.message.split("\n")[0]); }
    // 5-2) 긴 카드를 펼치고 내려가 접으면(폰) 카드 제목이 위 얇은 검색줄 밑에 가리지 않아야 함: 카드 위 ≥ 검색줄 아래끝 (2026-11-09 폰 제보)
    if (await 내몫("긴카드접기")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 검색("확인");
      const 본문 = `document.querySelector("#out .text.fold")`;
      확인(await 평가(`!!${본문}`), "[긴 카드 접기] 긴 카드를 못 찾음 — 검사 전제");
      for (const [이름, 위] of [["카드 위가 검색줄 높이 안", 20], ["카드 위가 화면 위로 깊이", -300]]) {
        await 평가(`${본문}.closest("article").querySelector(".foldkb").getAttribute("aria-expanded")==="true"||${본문}.click()`); await 잠(800);
        const 키 = await 평가(`(()=>{const a=${본문}.closest("article"),h=a.getBoundingClientRect().height;scrollTo(0,scrollY+a.getBoundingClientRect().top-(${위}));dispatchEvent(new Event("scroll"));return h})()`); await 잠(600);
        확인(키 > 500, `[긴 카드 접기·${이름}] 펼친 카드가 너무 낮음(${키}px) — 검사 전제`);
        const 전 = await 평가(`(()=>{const a=${본문}.closest("article");return{top:Math.round(a.getBoundingClientRect().top),on:document.querySelector("#minibar").classList.contains("on")}})()`);
        확인(전.on && Math.abs(전.top - 위) < 3, `[긴 카드 접기·${이름}] 접기 전 자리가 안 맞음(검사 전제): ` + JSON.stringify(전));
        await 평가(`${본문}.click()`); await 잠(1500);
        const 후 = await 평가(`(()=>{const a=${본문}.closest("article"),m=document.querySelector("#minibar");return{top:Math.round(a.getBoundingClientRect().top),bar:Math.round(m.getBoundingClientRect().bottom),on:m.classList.contains("on"),clip:${본문}.classList.contains("clip")}})()`);
        확인(후.clip && 후.top >= 후.bar, `[긴 카드 접기·${이름}] 접은 뒤 카드 위가 검색줄 밑에 가려짐: ` + JSON.stringify(후));
      }
    } catch (e) { 실패.push("[긴 카드 접기] " + e.message.split("\n")[0]); }
    await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    // 6) 개정 버튼(운영 옛 모양): 고르면 맨 아래에 "그 밖에 적용 중인 조항"(적용 − 개정)과 "적용 안 되는 조항" 두 칸, 해제하면 뒤 칸만
    if (await 내몫("개정")) try {
      await 새로();
      await 평가(`(()=>{const e=document.querySelector("#d");e.value="20261020";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1500);
      const 칸 = `[...document.querySelectorAll("#out .excl")].map(b=>b.querySelector(":scope>.chipbtn").textContent.trim()+"|"+b.className)`, 숫자 = (t, 앞) => +(t.match(new RegExp(앞 + " ([0-9]+)건")) || [])[1];
      const 칸수 = sel => 평가(`+(document.querySelector(${JSON.stringify(sel)})?.textContent.match(/([0-9]+)건? *$/)||[])[1]`); // 요약 칸이 숫자 3칸(2026-12-03)
      const 띠글 = await 평가(`document.querySelector("#dateBanner").innerText`); // 운영(옛 글줄)도 같이 돈다
      const 적용 = await 칸수("#dateBanner .tile.ap b") || 숫자(띠글, "적용"), 안됨 = await 칸수('#dateBanner [data-act="toexcl"] b') || 숫자(띠글, "적용 안 됨");
      await 평가(`document.querySelector("#dateBanner [data-rev]:not(.all)").click()`); await 잠(1200);
      const 개정 = await 칸수("#dateBanner .rvb.on") || await 칸수("#dateBanner .tile.rv.on b"); // 개정일이 하나면 가운데 칸이 단추, 여럿이면 아래 날짜 단추
      확인(적용 > 개정 && 개정 > 0 && 안됨 > 0, `[개정 버튼] 검사 전제(적용 ${적용}, 개정 ${개정}, 안 됨 ${안됨})`);
      확인(await 평가(`document.querySelectorAll("#out>.list>article").length`) === Math.min(개정, 40), "[개정 버튼] 카드 수가 개정 건수와 다름(처음 40건까지)");
      if (await 평가(`!!document.querySelector("#dateBanner .tile.ex")`)) { // 랩(2026-12-04): 세 칸이 한 번에 하나만 고르는 단추, 맨 아래 접는 칸 없음
        const 카드 = () => 평가(`document.querySelectorAll("#out>.list>article").length`), 켠칸 = () => 평가(`[...document.querySelectorAll("#dateBanner .tile.on")].map(e=>e.classList[1]).join()`);
        확인(await 켠칸() === "rv" && (await 평가(칸)).length === 0, "[세 칸] 개정만 진하지 않거나 맨 아래 칸이 남음");
        await 누르기('#dateBanner [data-act="toexcl"]'); await 잠(800);
        확인(await 켠칸() === "ex" && await 카드() === Math.min(안됨, 40) && await 평가(`document.querySelectorAll("#out .why").length`) === Math.min(안됨, 40), "[세 칸] 적용 안 됨을 눌러도 그 조항만 안 나옴");
        await 누르기('#dateBanner [data-act="toexcl"]'); await 잠(800);
        확인(await 켠칸() === "ap" && await 카드() === Math.min(적용, 40), "[세 칸] 적용 안 됨을 다시 눌러도 적용으로 안 돌아감");
        확인(await 평가(`!document.querySelector("#dateBanner .revs")`), "[세 칸] 개정을 안 골랐는데 개정일 단추가 떠 있음");
        await 누르기("#dateBanner .tile.rv"); await 잠(800);
        await 누르기("#dateBanner .rvb:not(.any)"); await 잠(800);
        const 하루 = await 칸수("#dateBanner .rvb.on");
        확인(await 켠칸() === "rv" && 하루 > 0 && await 카드() === Math.min(하루, 40), "[세 칸] 개정일 단추가 그날 개정만 안 보여 줌");
        await 누르기("#dateBanner .rvb.on"); await 잠(800);
        확인(await 켠칸() === "rv" && await 칸수("#dateBanner .rvb.on") === 개정, "[세 칸] 고른 개정일을 다시 눌러도 개정 모두로 안 돌아감");
        await 누르기('#dateBanner [data-act="toapply"]'); await 잠(800);
        확인(await 켠칸() === "ap" && await 카드() === Math.min(적용, 40), "[세 칸] 적용을 눌러도 처음으로 안 돌아감");
      } else {
      const 둘 = await 평가(칸);
      확인(둘.length === 2 && 둘[0] === `그 밖에 적용 중인 조항 ${적용 - 개정}건 보기|excl rest` && 둘[1] === `이 날짜에 적용 안 되는 조항 ${안됨}건 보기|excl`, "[개정 버튼] 맨 아래 두 칸이 아님: " + JSON.stringify(둘));
      await 누르기("#out .excl.rest>.chipbtn");
      확인(await 평가(`!document.querySelector("#out .excl.rest .list").hidden&&/접기$/.test(document.querySelector("#out .excl.rest>.chipbtn").textContent)&&document.querySelector("#out .excl:not(.rest) .list").hidden`), "[개정 버튼] 그 밖에 칸이 안 펼쳐짐");
      await 누르기("#out .excl.rest>.chipbtn");
      확인(await 평가(`document.querySelector("#out .excl.rest .list").hidden`), "[개정 버튼] 그 밖에 칸이 안 접힘");
      await 누르기('#dateBanner [data-act="toexcl"]');
      확인(await 평가(`!document.querySelector("#out .excl:not(.rest) .list").hidden&&document.querySelector("#out .excl.rest .list").hidden`), "[개정 버튼] '적용 안 됨 N건 ›'이 적용 안 되는 칸을 안 엶");
      await 누르기('#dateBanner [data-act="toapply"], #dateBanner .rvb.all'); await 잠(800); // "적용" 칸이 개정만 보기를 푼다
      const 하나 = await 평가(칸);
      확인(하나.length === 1 && 하나[0] === `이 날짜에 적용 안 되는 조항 ${안됨}건 보기|excl`, "[개정 해제] 맨 아래가 한 칸이 아님: " + JSON.stringify(하나));
      }
    } catch (e) { 실패.push("[개정 버튼] " + e.message.split(String.fromCharCode(10))[0]); }

    // 7) 초성 검색: 과ㅅㅈㅈㄱ → 과속조절기(띄어쓰기 무시), 한 글자 자음(ㅅ)은 그대로 둔다
    if (await 내몫("초성")) try {
      const 찾기 = async (q) => { await 새로(); await 평가(`(()=>{const e=document.querySelector("#q");e.value=${JSON.stringify(q)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1500); return 평가(`JSON.stringify({n:document.querySelectorAll("#out article").length,mark:[...document.querySelectorAll("#out article mark")].slice(0,3).map(m=>m.textContent),status:document.querySelector("#status").textContent})`).then(JSON.parse); };
      const 초 = await 찾기("과ㅅㅈㅈㄱ"), 글 = await 찾기("과속조절기"), 한 = await 찾기("ㅅ");
      확인(초.n > 0 && 글.n > 0 && 초.mark.some(m => m.replace(/\s+/g, "") === "과속조절기"), "[초성 검색] 과ㅅㅈㅈㄱ이 과속조절기를 못 찾음: " + JSON.stringify(초));
      확인(한.n === 0, "[초성 검색] 한 글자 ㅅ이 아무 글자나 맞춤: " + JSON.stringify(한));
    } catch (e) { 실패.push("[초성 검색] " + e.message.split(String.fromCharCode(10))[0]); }

    // 8) 바로 고르기 줄: 오늘 버튼이 맨 왼쪽(종류를 바꿔도), 그 오른쪽은 최신 날짜부터 오래된 순(내림차순)
    if (await 내몫("고르기줄")) try {
      await 새로();
      const 줄 = async () => 평가(`JSON.stringify([...document.querySelectorAll("#qdays .qd")].map(b=>b.dataset.d))`).then(JSON.parse);
      const 내림 = a => a.slice(1).every((d, i, b) => !i || b[i - 1] > d);
      const 첫 = await 줄(); 확인(첫[0] === "today" && 첫.length > 2 && 내림(첫), "[바로 고르기] 오늘이 맨 왼쪽이 아니거나 나머지가 최신 날짜부터 내림차순이 아님: " + JSON.stringify(첫));
      for (const 종류 of ["esc", "dumb", "wlv", "wli", "ince"]) {
        await 누르기(`[data-kind="${종류}"]`); await 잠(600);
        const 둘 = await 줄(); 확인(둘[0] === "today" && 내림(둘), `[바로 고르기] ${종류}에서 오늘이 맨 왼쪽·나머지 내림차순이 아님: ` + JSON.stringify(둘));
      }
    } catch (e) { 실패.push("[바로 고르기] " + e.message.split(String.fromCharCode(10))[0]); }
    // 9) 참조 링크: 카드 글 속 "표 3"·"별표 11"을 누르면 원문 창이 그 대상(제목에 같은 번호)을 본문과 함께 열고, 긴 카드의 본문 접힘은 같이 바뀌지 않는다
    if (await 내몫("참조링크")) try {
      const 눌러보기 = async (질문, 문구, 번호, 날짜, 출처, 더, 뒤 = "", 종류 = "elev") => {
        await 새로(); await 누르기(`[data-kind="${종류}"]`);
        if (날짜) { await 평가(`(()=>{const e=document.querySelector("#d");e.value=${JSON.stringify(날짜)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1000); }
        await 검색(질문); // 앞 시험(8)이 고른 종류가 새로 고침 뒤에도 남아 있어 엘리베이터로 되돌린다
        const 어디 = JSON.stringify(문구);
        const 있음 = await 평가(`!![...document.querySelectorAll("#out .refbtn")].find(b=>b.textContent===${어디})`);
        확인(있음, `[참조 링크] "${질문}" 결과에 ‘${문구}’ 링크 없음 ` + (있음 ? "" : await 평가(`JSON.stringify({q:document.querySelector("#q").value.slice(0,20),cards:[...document.querySelectorAll("#out article")].slice(0,4).map(e=>e.querySelector("[data-i]")?.dataset.i),links:[...document.querySelectorAll("#out .refbtn")].map(b=>b.textContent).slice(0,5)})`))); if (!있음) return;
        // 긴 카드(.fold) 안 링크를 우선 눌러 접힘 상태가 안 바뀌는지도 본다
        const 접힘 = await 평가(`(()=>{const l=[...document.querySelectorAll("#out .refbtn")].filter(b=>b.textContent===${어디});const b=(${JSON.stringify(뒤)}&&l.find(b=>(b.nextSibling?.textContent||"").includes(${JSON.stringify(뒤)})))||l.find(b=>b.closest(".text.fold"))||l[0];window.__rb=b;const t=b.closest(".text.fold");return t?t.classList.contains("clip"):null})()`);
        await 평가(`window.__rb.click()`);
        for (let i = 0; i < 40 && !await 평가(`document.querySelector("#lawsrc").textContent&&!/불러오는 중/.test(document.querySelector("#lawsrc").textContent)`); i++) await 잠(150);
        const 창 = await 평가(`({open:document.querySelector("#lawdlg").open,ttl:document.querySelector("#lawttl").textContent,body:document.querySelector("#lawbody").textContent.trim().length,warn:document.querySelector("#lawwarn").textContent,href:document.querySelector("#lawfull").getAttribute("href")||"",after:(()=>{const t=window.__rb.closest(".text.fold");return t?t.classList.contains("clip"):null})()})`);
        확인(창.open && 창.ttl.includes(번호), `[참조 링크] ‘${문구}’ 창 제목에 ${번호} 없음: ${JSON.stringify(창.ttl)}`);
        확인(창.body > 20, `[참조 링크] ‘${문구}’ 창 본문이 비어 있음(${창.body}자)`);
        확인(창.warn.includes(문구) && /^https?:/.test(창.href), `[참조 링크] ‘${문구}’ 창 안내·고시 전체 보기 주소 이상: ${창.warn} ${창.href}`);
        확인(창.after === 접힘, `[참조 링크] ‘${문구}’ 를 눌렀더니 본문 접힘이 바뀜(${접힘} → ${창.after})`);
        if (출처) { const 줄 = await 평가(`document.querySelector("#lawsrc").textContent`); 확인(줄.includes(출처), `[참조 링크] ‘${문구}’ 기준적용일 ${날짜 || "없음"} 인데 출처 줄이 ${출처} 가 아님: ${줄}`); }
        if (문구 === "별표 11" && !날짜) { // 머리줄이 본문 줄보다 크거나 굵다 (원문 창 글 모양)
          const 모양 = await 평가(`(()=>{const h=document.querySelector("#lawbody .rh"),p=document.querySelector("#lawbody .ln:not(.rh)");if(!h||!p)return null;const a=getComputedStyle(h),b=getComputedStyle(p);return{hs:parseFloat(a.fontSize),hw:+a.fontWeight,ps:parseFloat(b.fontSize),pw:+b.fontWeight}})()`);
          확인(모양 && (모양.hs > 모양.ps || 모양.hw > 모양.pw), `[참조 링크] 원문 창에 머리줄이 없거나 본문 줄보다 크지도 굵지도 않음: ${JSON.stringify(모양)}`); }
        if (더) await 더();
        await 평가(`document.querySelector("#lawclose").click()`); await 잠(200);
      };
      // 창 안: 안쪽 번호가 없으면 큰 절 바로 가기 단추, 검색어는 노랗게 / 안쪽 번호(부속서 Ⅸ의 Ⅸ.2.2.1.1)가 있으면 그 단락을 띠로 표시하고 창 위쪽에 보인다
      const 창안 = `(()=>{const b=document.querySelector("#lawbody"),h=b.querySelector(".hit"),c=b.getBoundingClientRect(),a=h&&h.getBoundingClientRect();return{toc:b.querySelectorAll(".reftoc button").length,mark:b.querySelectorAll("mark").length,hit:h?h.textContent.slice(0,16):"",top:a?Math.round(a.top-c.top):null,bh:Math.round(c.height)}})()`;
      await 눌러보기("피트에는 카가 6.5.6.1에 따른 최저 위치에 있을 때 표 3에 따른 피난공간", "표 3", "표 3");
      // 종류 카드의 별표 (2026-10-23): 수직형 휠체어리프트 5.3.1.7 의 "별표 5" 는 2022 판 별표 5(추락방지안전장치)로 열린다
      await 눌러보기("별표 5에 따른 표시사항", "별표 5", "별표 5", "", "", async () => { const t = await 평가(`document.querySelector("#lawttl").textContent`); 확인(t.includes("추락방지안전장치"), `[참조 링크] 휠체어리프트 ‘별표 5’ 창 제목에 추락방지안전장치 없음: ${t}`); }, "", "wlv");
      await 눌러보기("카문 잠금장치는 별표 11에 따라 안전성이 입증", "별표 11", "별표 11", "", "", async () => { const r = await 평가(창안);
        확인(r.toc >= 3 && !r.hit, `[참조 링크] ‘별표 11’ 창에 절 바로 가기 단추가 3개 미만이거나 띠가 잘못 붙음: ${JSON.stringify(r)}`);
        확인(r.mark > 0, `[참조 링크] ‘별표 11’ 창에 검색어(안전성 등) 표시가 없음: ${JSON.stringify(r)}`); });
      // 칸이 한 줄씩 풀려 옮겨진 표는 한글 표 구조로 되살려 진짜 표로(표살리기.js, 2026-10-26 전엔 안내 + 접은 칸 글), 쪽 번호(- 104 -)는 뺀다
      await 눌러보기("10.1.1", "부속서 Ⅲ", "부속서 Ⅲ", "20180401", "제2018-22호", async () => { const r = await 평가(`(()=>{const b=document.querySelector("#lawbody"),l=[...b.querySelectorAll(":scope > .ln")].map(e=>e.textContent.trim());let run=0,max=0;for(const t of l){run=t.length<=3?run+1:0;max=Math.max(max,run)}return{tb:b.querySelectorAll("details.reftb").length,kt:b.querySelectorAll(".kt table").length,max,page:/-\s*\d{1,3}\s*-/.test(b.textContent)}})()`);
        확인(r.tb === 0 && r.kt >= 4 && r.max < 4 && !r.page, `[참조 링크] 부속서 Ⅲ(2018) 창에 표 4개가 칸 표로 안 나오거나(풀린 안내가 남음) 칸이 줄줄이 나오거나 쪽 번호가 남음: ${JSON.stringify(r)}`); });
      // 그림뿐인 부속서(2026-10-25): 전기식 6.1.1(2017-01-28 판)의 ‘부속서 Ⅹ’ 창에 그림(img)이 실제로 그려지고, 아래 비고가 이어지며, 쪽 번호가 없다
      await 눌러보기("구동기 및 풀리는 전용 공간에 설치", "부속서 Ⅹ", "부속서 Ⅹ", "20170128", "", async () => {
        for (let i = 0; i < 20 && !await 평가(`!!document.querySelector("#lawbody img")?.complete`); i++) await 잠(150);
        const r = await 평가(`(()=>{const b=document.querySelector("#lawbody"),m=b.querySelector("figure.refimg img");return{w:m?m.naturalWidth:-1,shown:m?m.getBoundingClientRect().width:-1,note:b.textContent.includes("출입(접근)"),page:/-\\s*\\d{1,3}\\s*-/.test(b.textContent)}})()`);
        확인(r.w > 100 && r.shown > 100 && r.note && !r.page, `[참조 링크] 부속서 Ⅹ(2017-01-28) 창에 그림이 안 보이거나 비고가 없거나 쪽 번호가 남음: ${JSON.stringify(r)}`);
        const 큼 = await 평가(`(()=>{document.querySelector("#lawbody figure.refimg button").click();const d=document.querySelector("#dlg"),o=d.open;d.close();return o})()`); 확인(큼, "[참조 링크] 부속서 창의 그림을 눌러도 크게 보기가 안 열림"); });
      // 상자 선으로 그린 표(┌─┬)는 칸 표로: 표 2 시험전압은 "충전부와 비충전부 사이"가 4줄을 세로로 합친 칸
      await 눌러보기("구동기의 안전성 입증", "별표 3", "별표 3", "20200101", "제2019-32호", async () => { const r = await 평가(`(()=>{const b=document.querySelector("#lawbody"),t=[...b.querySelectorAll(".kt")].find(e=>e.textContent.includes("측정부분"));return{kt:b.querySelectorAll(".kt").length,rs:t?(t.querySelector("td[rowspan]")||{}).rowSpan||0:-1,box:[...b.querySelectorAll(".ln")].filter(e=>/[┌│├└]/.test(e.textContent)).length}})()`);
        확인(r.rs === 4 && r.box === 0, `[참조 링크] 별표 3(2019) 창의 상자 표가 칸 표로 안 바뀜: ${JSON.stringify(r)}`); });
      // 창 테두리에 초점이 있어도 End·Home·PageDown 키로 본문이 움직인다
      await 눌러보기("카문 잠금장치는 별표 11에 따라 안전성이 입증", "별표 11", "별표 11", "", "", async () => {
        const 키 = async k => { await 평가(`(document.activeElement||document.body).dispatchEvent(new KeyboardEvent("keydown",{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))`); await 잠(900); return 평가(`(()=>{const b=document.querySelector("#lawbody");return{top:Math.round(b.scrollTop),max:b.scrollHeight-b.clientHeight}})()`); }; // 창 안에서 누른 키(초점이 창 테두리·단추에 있어도)
        const 끝 = await 키("End"), 처음 = await 키("Home"), 한쪽 = await 키("PageDown");
        확인(끝.top >= 끝.max - 2 && 처음.top === 0 && 한쪽.top > 100, `[참조 링크] 원문 창에서 End/Home/PageDown 키가 본문을 안 움직임: ${JSON.stringify({ 끝, 처음, 한쪽 })}`); });
      // 기호 설명 줄(K, P, Q …)은 기호 | 뜻 두 칸으로, 그림으로만 있던 식 자리에는 [수식 …] 안내
      await 눌러보기("10.2.1.1.2", "별표 5", "별표 5", "20200101", "제2019-32호", async () => { const r = await 평가(`({sym:document.querySelectorAll("#lawbody .sym").length,gap:document.querySelectorAll("#lawbody .eqgap").length,k:[...document.querySelectorAll("#lawbody .sym b")].some(e=>e.textContent==="K, K1, K2")})`);
        확인(r.sym >= 6 && r.gap >= 2 && r.k, `[참조 링크] 별표 5(2019) 창의 기호 설명 두 칸·수식 안내가 없음: ${JSON.stringify(r)}`); });
      // 종류를 바꿔도 직접 친 검색어는 남는다 (2026-10-21)
      { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("도어"); await 누르기('[data-kind="esc"]');
        const q = await 평가(`document.querySelector("#q").value`); 확인(q === "도어", `[종류 바꾸기] 직접 친 검색어가 지워짐: ${JSON.stringify(q)}`); await 누르기('[data-kind="elev"]'); }
      // 폰: 검색어를 지우기로 지운 뒤(최근 검색어 창 없이 커서만 남음) 스크롤하면 검색창 포커스가 풀린다 (2026-10-21)
      { await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }); await 새로(); await 누르기('[data-kind="elev"]');
        await 평가(`(()=>{const q=document.querySelector("#q");q.focus();q.value="도어";q.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(600);
        await 평가(`document.querySelector("#qclear").click()`); await 잠(600);
        const 전 = await 평가(`document.activeElement===document.querySelector("#q")`);
        await 평가(`(()=>{const t=y=>new Touch({identifier:1,target:document.body,clientX:200,clientY:y});for(const [k,y] of [["touchstart",600],["touchmove",560],["touchmove",480]]){const o=t(y);document.body.dispatchEvent(new TouchEvent(k,{bubbles:true,touches:[o],targetTouches:[o],changedTouches:[o]}))}})()`); await 잠(300); // 손가락으로 위로 끌기(페이지 안 신호, 실제 터치는 따로 확인함)
        const 후 = await 평가(`({q:document.activeElement===document.querySelector("#q"),y:Math.round(scrollY),coarse:matchMedia("(pointer:coarse)").matches})`);
        확인(전 && 후.coarse && !후.q, `[검색창 포커스] 지우기 뒤 스크롤해도 검색창 포커스가 안 풀림: ${JSON.stringify({ 전, 후 })}`);
        await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
      // 폰에서 공유 (2026-10-25 lab, 10-26 운영): 공유를 누르면 기본 공유 창 대신 QR 창이 열리고, 그 안 "다른 앱으로 보내기"가 공유 창을 부른다
      { await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }); await 새로(); await 누르기('[data-kind="elev"]');
        await 평가(`Object.defineProperty(navigator,"share",{configurable:true,value:d=>{(window.__sh=window.__sh||[]).push(d);return Promise.resolve()}})`);
        await 평가(`document.querySelector("#share").click()`); for (let i = 0; i < 100 && !await 평가(`!!document.querySelector("#qrbox img")`); i++) await 잠(100); await 잠(300); // QR 파일은 처음 누를 때 받는다: 컴퓨터가 바쁘면 1.5초를 넘겨 헛실패했다(2026-12-29). 10초 안에 안 나오면 아래에서 실패
        const 창 = await 평가(`(()=>{const d=document.querySelector("#qrdlg"),b=document.querySelector("#qrshare"),r=document.querySelector("#qrbox img")?.getBoundingClientRect();return{open:d.open,img:!!r,right:r&&Math.round(r.right),shareBtn:!!b&&!b.hidden&&b.offsetWidth>0,copyBtn:document.querySelector("#qrcopy").offsetWidth>0,sh:(window.__sh||[]).length}})()`);
        { 확인(창.open && 창.img && 창.right <= 390 && 창.shareBtn && 창.copyBtn && 창.sh === 0, `[폰 공유] 공유를 누르면 QR 창과 두 단추가 떠야 함: ${JSON.stringify(창)}`);
          await 평가(`document.querySelector("#qrshare").click()`); await 잠(300);
          const 보냄 = await 평가(`(window.__sh||[]).map(d=>({t:d.title,u:d.url}))`);
          확인(보냄.length === 1 && /^ELISN/.test(보냄[0].t) && /^https?:/.test(보냄[0].u), `[폰 공유] "다른 앱으로 보내기"가 공유 창을 못 부름: ${JSON.stringify(보냄)}`);
          // 「링크 복사」를 누르면 창 안에서 결과가 보여야 한다: 화면 아래 알림은 어두워진 창 뒤에 깔려 안 보였다 (2026-12-30)
          { const 글 = `document.querySelector("#qrcopy").textContent+"|"+document.querySelector("#qrhint").textContent`, 전 = await 평가(글); await 평가(`document.querySelector("#qrcopy").click()`); await 잠(400);
            const 후 = await 평가(글); 확인(전.startsWith("링크 복사|") && /복사했어요|복사하지 못했어요/.test(후) && await 평가(`document.querySelector("#toast").hidden`), `[링크 복사] 창 안에 결과가 안 보임: ${전} → ${후}`); } }
        await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
      // 시기별 비교가 2019 번호 체계 전환(2019.3.28 별표22)을 넘어 이어지는지 (2026-10-25): 기준적용일 2017.1.28 의 6.3.3.4 카드에 시기별 비교 단추가 있고, 눌러 열면 2019 판(6.6.3.2.4) 글도 보인다
      { await 새로(); await 누르기('[data-kind="elev"]');
        await 평가(`(()=>{const e=document.querySelector("#d");e.value="20170128";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1000);
        await 검색("기계실 바닥 단차");
        const 있음 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out article")].find(a=>/6\\.3\\.3\\.4\\s/.test(a.innerText));const b=a&&a.querySelector('[data-act="cmp"]');if(!b)return !!a?"단추없음":"카드없음";b.click();return "눌림"})()`);
        await 잠(500);
        const 창 = 있음 === "눌림" ? await 평가(`document.querySelector("#cmpbody").innerText`) : "";
        확인(있음 === "눌림", `[시기별 비교 이음] 2017.1.28 6.3.3.4 카드: ${있음}`);
        확인(/보호난간이 있는 계단 또는 발판/.test(창) && /고정된 사다리/.test(창), `[시기별 비교 이음] 6.3.3.4 비교 창에 2019 판(6.6.3.2.4) 글이 없음: ${창.slice(0, 80)}`);
        await 평가(`document.querySelector("#cmpclose")?.click()`); await 잠(200); }
      // 번호가 바뀐 같은 조항도 시기별 비교로 이음 (2026-11-10): 에스컬레이터 5.6.1(손잡이 시스템, 2019~) 카드에 시기별 비교 단추가 있고, 눌러 열면 5.6.1.1(핸드레일 시스템, 2013~2019) 글도 보인다
      { await 새로(); await 누르기('[data-kind="esc"]'); await 검색("손잡이 시스템 일반사항");
        const 있음 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out article")].find(a=>/(^|\\s)5\\.6\\.1\\s/.test(a.innerText)&&/손잡이 시스템/.test(a.innerText));const b=a&&a.querySelector('[data-act="cmp"]');if(!b)return !!a?"단추없음":"카드없음";b.click();return "눌림"})()`);
        await 잠(500);
        const 창 = 있음 === "눌림" ? await 평가(`document.querySelector("#cmpbody").innerText`) : "";
        확인(있음 === "눌림", `[번호 바뀐 조항 이음] 에스컬레이터 5.6.1 카드: ${있음}`);
        확인(/5\.6\.1\.1/.test(창) && /핸드레일/.test(창), `[번호 바뀐 조항 이음] 5.6.1 비교 창에 5.6.1.1(2013~2019) 글이 없음: ${창.slice(0, 80)}`);
        await 평가(`document.querySelector("#cmpclose")?.click()`); await 잠(200); }
      // 참조 링크: "부속서 Ⅵ.1"처럼 붙은 안쪽 번호까지 밑줄, 여는 괄호 "(" 가 링크와 다른 줄로 떨어지지 않음(폰·태블릿 폭 여러 개) (2026-10-21)
      { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("부속서");
        const 떨어짐 = [];
        for (const w of [360, 390, 412, 462, 552, 600, 732, 768, 1024]) {
          await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 700 }); await 잠(80);
          const r = await 평가(String.raw`(()=>{let n=0,bad=0;for(const b of document.querySelectorAll("#out .refbtn")){const t=b.previousSibling;if(!t||t.nodeType!==3||!t.textContent.endsWith("("))continue;n++;const g=document.createRange(),k=t.textContent.length-1;g.setStart(t,k);g.setEnd(t,k+1);const a=g.getBoundingClientRect(),c=b.getClientRects()[0];if(a.width&&c&&Math.abs((a.top+a.bottom)/2-(c.top+c.bottom)/2)>12)bad++}return {n,bad}})()`);
          if (!r.n || r.bad) 떨어짐.push(w + "px:" + JSON.stringify(r)); }
        await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        확인(!떨어짐.length, `[참조 링크] 여는 괄호가 링크와 다른 줄로 떨어짐: ${떨어짐.join(" ")}`);
        const 붙은 = await 평가(`[...document.querySelectorAll("#out .refbtn")].map(b=>b.textContent).filter(t=>/^부속서 [Ⅰ-Ⅻ]+\\.\\d/.test(t)).length`);
        확인(붙은 > 0, "[참조 링크] '부속서 Ⅵ.1'처럼 붙은 번호까지 밑줄이 안 그어짐"); }
      // 해설 접힘(해설이 실린 빌드, lab 은 늘): 카드 아래 「해설」 접힘을 열면 그 자리에서 소제목 + 글이 채워진다 (창은 없음)
      if (해설빌드 || 랩전용("해설 접힘")) { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("과부하 재착상");
        const 있음 = await 평가(`(()=>{const d=document.querySelector("#out details.haefold");if(!d)return false;d.querySelector("summary").click();return true})()`);
        for (let i = 0; i < 30 && 있음 && !await 평가(`!!document.querySelector("#out details.haefold .haebody .sub-h")`); i++) await 잠(150);
        const r = 있음 ? await 평가(`(()=>{const d=document.querySelector("#out details.haefold"),b=d.querySelector(".haebody");return{open:d.open,sub:b.querySelectorAll(".sub-h").length,n:b.textContent.length,heads:[...b.querySelectorAll(".sub-h")].map(e=>e.textContent).join("/"),btn:!!document.querySelector('#out [data-act="hae"]'),std:!!document.querySelector("#out details.haefold>summary")&&d.querySelector("summary").textContent.trim()}})()`) : null;
        확인(!!r, "[해설] 해설이 실린 빌드인데 해설 접힘이 없음");
        // 순서·접기(2026-12-24): 해설서 풀이가 먼저, 선배의 풀이는 아래. 긴 글은 앞부분만 보이고 「풀이 더 보기」로 다 보임(제목 이름 2026-12-26)
        { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("6.1.1.2"); await 평가(`document.querySelector("#out details.haefold>summary").click()`);
          for (let i = 0; i < 30 && !await 평가(`!!document.querySelector("#out .haemore")`); i++) await 잠(150);
          // 풀이 글을 눌러 펼치고 접음(2026-12-28 랩): 보이는 단추 없음, 해설과 카드 본문은 따로 움직임, 그림·글자 고르는 중엔 그대로, 접으면 해설 상자가 검색줄 밑에 안 가림. 운영은 올리기 전까지 옛 단추라 건너뜀
          if (await 평가(`!!document.querySelector("#out .haet.hfold")`) || 랩전용("풀이 글을 눌러 펼치기")) {
            await 평가(`document.querySelector(".haet.hfold").closest("article").setAttribute("data-t","1")`); const 상 = () => 평가(`(()=>{const a=document.querySelector("#out article[data-t]"),h=a.querySelector(".haet"),t=a.querySelector(".text.fold"),b=a.querySelector(".haemore");return[h.classList.contains("clip"),b.getAttribute("aria-expanded"),b.textContent,t?t.classList.contains("clip"):"본문짧음",b.offsetWidth].join("/")})()`);
            const 눌 = async 글 => { await 평가(`document.querySelector("#out article[data-t] ${글}").click()`); await 잠(700); return 상(); }, 줄 = [await 상(), await 눌(".haet p"), await 눌(".haet p")];
            const 접 = 줄[0], 펼 = 접.replace("true/false/풀이 더 보기", "false/true/풀이 접기"); 확인(/^true\/false\/풀이 더 보기\/.*\/1$/.test(접) && 줄[1] === 펼 && 줄[2] === 접, "[해설] 글을 눌러 펼치고 접기가 이상함: " + 줄.join(" | "));
            // 카드 본문도 길 때: 서로 안 움직이는지. 이 카드 본문이 짧으면 긴 본문을 붙여 잰다
            await 평가(`(()=>{const a=document.querySelector("#out article[data-t]");if(!a.querySelector(".text.fold")){a.querySelector(".head").insertAdjacentHTML("afterend",'<div class="text clip fold">'+"긴 본문 ".repeat(400)+'</div>');a.querySelector(".acts").insertAdjacentHTML("afterbegin",'<button class="chipbtn foldkb" type="button" data-act="open" aria-expanded="false">본문 펼치기</button>')}})()`);
            const 둘 = () => 평가(`(()=>{const a=document.querySelector("#out article[data-t]"),o=a.querySelector('[data-act="open"]'),h=a.querySelector(".haemore");return[a.querySelector(".text.fold").classList.contains("clip"),o.textContent,a.querySelector(".haet").classList.contains("clip"),h.textContent].join("/")})()`);
            const 섞 = [await 둘()]; for (const g of [".haet p", ".text.fold", ".haet p", ".text.fold"]) { await 눌(g); 섞.push(await 둘()); }
            확인(섞.join(" ") === ["true/본문 펼치기/true/풀이 더 보기", "true/본문 펼치기/false/풀이 접기", "false/본문 접기/false/풀이 접기", "false/본문 접기/true/풀이 더 보기", "true/본문 펼치기/true/풀이 더 보기"].join(" "), "[해설] 해설과 카드 본문이 따로 안 움직임: " + 섞.join(" | "));
            const 골 = await 평가(`(()=>{const p=document.querySelector("#out article[data-t] .haet p"),s=getSelection();s.selectAllChildren(p);p.click();const r=p.closest(".haet").classList.contains("clip");s.removeAllRanges();return r})()`); 확인(골, "[해설] 글자를 고르는 중에 눌러도 펼쳐짐");
            await 눌(".haet p"); const 가림 = await 평가(`(()=>{const a=document.querySelector("#out article[data-t]"),h=a.querySelector(".haet");scrollBy(0,h.getBoundingClientRect().bottom-300);dispatchEvent(new Event("scroll"));return a.querySelector(".haefold").getBoundingClientRect().top})()`); await 잠(500); await 눌(".haet p");
            const 뒤위 = await 평가(`(()=>{const m=document.querySelector("#minibar"),c=document.querySelector(".controls").getBoundingClientRect().bottom<0;return Math.round(document.querySelector("#out article[data-t] .haefold").getBoundingClientRect().top-(c?m.offsetHeight:0))})()`); 확인(가림 >= 0 || 뒤위 >= 0 && 뒤위 <= 40, `[해설] 접은 뒤 해설 상자가 검색줄 밑에 가리거나 멀어짐: ${뒤위}px`);
            await 평가(`document.querySelector("#out article[data-t]").removeAttribute("data-t")`);
          }
          const q = await 평가(`(async()=>{const d=document.querySelector("#out details.haefold"),t=d.querySelector(".haet"),b=d.querySelector(".haemore");if(!b)return null;const 전=t.scrollHeight>t.clientHeight+20,쉼=()=>new Promise(r=>setTimeout(r,700));b.click();await 쉼();const 뒤=t.scrollHeight<=t.clientHeight+2,글=b.textContent;b.click();await 쉼();return{h:[...d.querySelectorAll(".sub-h")].map(e=>e.firstChild.textContent).join(">"),안내:/판정은 위 기준 글로/.test(d.textContent),전,뒤,글,다시:t.classList.contains("clip"),경험:!!d.querySelector('[data-act="exp"]')}})()`);
          확인(q && q.h === "해설서 풀이>선배의 풀이" && q.안내 && q.전 && q.뒤 && q.글 === "풀이 접기" && q.다시 && !q.경험, `[해설] 순서·「풀이 더 보기」가 이상함: ${JSON.stringify(q)}`); } 확인(r && r.open && r.sub >= 1 && r.n > 40 && /선배의 풀이|해설서 풀이/.test(r.heads) && !/FAQ/.test(r.heads) && !r.btn && r.std === "해설", `[해설] 접힘이 이상함: ${JSON.stringify(r)}`); }
      const [조번, 조말] = ["16.1.5", "점검운전"]; // 번호 링크→창→카드 전체 보기 (제목만 있는 조항의 제목 카드)
      // 조항 번호 링크: 카드 글 속 "7.9.1에 따른"을 누르면 그 번호 카드(승강장문 잠금장치)가 창에 뜨고, "이 조항으로 가기"는 창을 닫고 그 번호로 찾는다
      { await 새로(); await 누르기('[data-kind="elev"]'); await 검색(`${조번}에 따른 ${조말}`);
        const 있음 = await 평가(`(()=>{const b=[...document.querySelectorAll("#out .refbtn")].find(b=>b.textContent==="${조번}");if(!b)return false;b.click();return true})()`); await 잠(500);
        const r = 있음 ? await 평가(`({ttl:document.querySelector("#lawttl").textContent,n:document.querySelectorAll("#lawbody .cref").length,t:[...document.querySelectorAll("#lawbody .cref .ct")].map(e=>e.textContent).join("/"),go:document.querySelector("#lawfull").dataset.go||""})`) : null;
        확인(r && r.ttl === 조번 && r.n >= 1 && r.t.includes(조말) && r.go === 조번, `[조항 번호 링크] ‘${조번}’ 창이 이상함: ${JSON.stringify(r)}`);
        if (r) { await 평가(`document.querySelector("#lawdlg").close();scrollTo(0,1500);[...document.querySelectorAll("#out .refbtn[data-ref^=c]")].find(b=>b.textContent==="${조번}").click()`); await 잠(400); await 평가(`document.querySelector("#lawfull").click()`); // 아래로 내려간 자리에서 눌러도 맨 위로 await 잠(1500);
          const q = await 평가(`({open:document.querySelector("#lawdlg").open,y:Math.round(scrollY),go:(()=>{const t=document.querySelector("#out article.gocard");return t?{top:Math.round(t.getBoundingClientRect().top),t:t.textContent.replace(/\s+/g," ").slice(0,30)}:null})(),q:document.querySelector("#q").value,first:(document.querySelector("#out article")||{}).textContent?.slice(0,80)||""})`);
          // 제목 카드는 검색에 안 나오므로(링크·아래 조항 목록용) 그 번호 아래 조항들이 맨 위에 나와야 한다
          확인(!q.open && q.y < 300 && q.first.includes(조번) && q.q === 조번, `[조항 번호 링크] ‘이 조항으로 가기’가 그 번호 카드로 가지 않음: ${JSON.stringify(q)}`);
          await 평가(`document.querySelector("#q").value=""`); } }
      // 번호 뒤 하위 항목 나열도 한 링크 (2026-10-25): "6.6.4.4.1 가)에 따른"의 밑줄은 "6.6.4.4.1 가)" 까지, 누르면 창 제목이 6.6.4.4.1
      { await 새로(); await 누르기('[data-kind="elev"]'); await 검색("카가 6.6.4.4.1 가)에 따른 위치");
        const 글 = await 평가(`(()=>{const b=[...document.querySelectorAll("#out .refbtn")].find(b=>b.textContent.startsWith("6.6.4.4.1"));if(!b)return null;b.click();return b.textContent})()`); await 잠(500);
        const 제목 = 글 && await 평가(`document.querySelector("#lawttl").textContent`);
        확인(글 === "6.6.4.4.1 가)" && 제목 && 제목.includes("6.6.4.4.1"), `[조항 번호 링크] 하위 항목 나열까지 밑줄/창이 이상함: ${JSON.stringify([글, 제목])}`);
        if (글) await 평가(`document.querySelector("#lawdlg").close()`); }
      // 「카드 전체 보기」는 하위 항목 글자(가))를 떼고 번호만 찾는다 (2026-11-05): 「10.2.2.1.1가)」 링크 → 검색칸 10.2.2.1.1 + 대상 카드. 「4.1.3(10)」 같은 괄호 번호는 그대로
      for (const [질, 글머리, 기대] of [["10.2.2.1.5", "10.2.2.1.1", "10.2.2.1.1"], ["4.1.3(10)에 따", "4.1.3(10)", "4.1.3(10)"]]) { await 새로(); await 누르기('[data-kind="elev"]'); await 검색(질);
        const 있음 = await 평가(`(()=>{const b=[...document.querySelectorAll("#out .refbtn[data-ref^=c]")].find(b=>b.textContent.startsWith("${글머리}"));if(!b)return null;b.click();return b.textContent})()`); await 잠(600);
        if (!있음) { 확인(false, `[카드 전체 보기] ‘${글머리}’ 링크를 못 찾음 (질의 ${질})`); continue; }
        const goi = await 평가(`document.querySelector("#lawfull").dataset.goi||""`);
        await 평가(`document.querySelector("#lawfull").click()`); await 잠(300);
        const q = await 평가(`({q:document.querySelector("#q").value,ids:[...document.querySelectorAll("#out article [data-i]")].map(e=>e.dataset.i)})`);
        확인(q.q === 기대 && goi && goi.split(",").some(i => q.ids.includes(i)), `[카드 전체 보기] ‘${글머리}’ 링크(${JSON.stringify(있음)})가 그 카드로 가지 않음: ${JSON.stringify({ q: q.q, goi, ids: q.ids.slice(0, 8) })}`);
        await 평가(`document.querySelector("#q").value=""`); }
      // 제목만 있는 조항(16.1.5·7.9.1)의 창에는 아래 조항 목록(16.1.5.1…)이 뜨고, 하나를 누르면 창 제목이 그 번호로 바뀐다
      for (const [번, 말] of [["16.1.5", "점검운전"], ["7.9.1", "승강장문 잠금장치"]]) { await 새로(); await 누르기('[data-kind="elev"]'); await 검색(`${번}에 따른 ${말}`);
        const 있음 = await 평가(`(()=>{const b=[...document.querySelectorAll("#out .refbtn")].find(b=>b.textContent==="${번}");if(!b)return false;b.click();return true})()`); await 잠(500);
        const r = 있음 ? await 평가(`[...document.querySelectorAll("#lawbody button.csl")].map(b=>b.dataset.n)`) : null;
        확인(r && r.length >= 2 && r.every(s => s.startsWith(번 + ".")), `[조항 번호 링크] ‘${번}’ 창에 아래 조항 목록이 없음: ${JSON.stringify(r)}`);
        if (r && r.length) { await 평가(`document.querySelector("#lawbody button.csl").click()`); await 잠(500);
          const t = await 평가(`document.querySelector("#lawttl").textContent`);
          확인(t === r[0], `[조항 번호 링크] 아래 조항을 눌러도 창 제목이 바뀌지 않음: ${t} / ${r[0]}`); }
        await 평가(`document.querySelector("#lawdlg").close()`); }
      await 눌러보기("부속서 Ⅸ의 Ⅸ.2.2.1.1에 따른 언더컷을 가진 홈", "부속서 Ⅸ의 Ⅸ.2.2.1.1", "부속서 Ⅸ", "", "", async () => { await 잠(300); const r = await 평가(창안);
        확인(r.hit.startsWith("Ⅸ.2.2.1.1") && r.top >= -2 && r.top < r.bh / 2 && !r.toc, `[참조 링크] ‘부속서 Ⅸ의 Ⅸ.2.2.1.1’ 단락으로 가지 않음: ${JSON.stringify(r)}`);
        const 깨짐 = await 평가(`(()=>{const t=document.querySelector("#lawbody").textContent;return{pua:(t.match(/[\uE000-\uF8FF]/g)||[]).length,eq:t.includes("e^(fa)")}})()`); // 수식은 한글 파일의 수식 글로 들어 있어야 하고(2026-10-27), 한글 수식 글자(□로 깨짐)는 남지 않아야 한다
        확인(!깨짐.pua && 깨짐.eq, `[참조 링크] 부속서 Ⅸ 창에 깨지는 수식 글자가 남았거나 수식 글(e^(fa))이 없음: ${JSON.stringify(깨짐)}`); }, "Ⅸ.2.2.1.1");
      // 밑줄이 '의 + 번호'까지 한 링크 (2026-10-24): 링크 글이 정확히 그 구절이고, 누르면 창이 그 단락으로 간다 / 주황 안내에도 같은 글
      for (const [질, 구, 번호, 첫] of [["PESSRAL은 별표 2의 4.8에 기술된", "별표 2의 4.8", "별표 2", "4.8"], ["전기안전장치의 목록은 부속서 Ⅰ의 표 Ⅰ.1과 같다", "부속서 Ⅰ의 표Ⅰ.1", "부속서 Ⅰ", "Ⅰ.1"]])
        await 눌러보기(질, 구, 번호, "", "", async () => { await 잠(300); const r = await 평가(창안); 확인(r.hit.replace(/^\[?\s*표\s*/, "").startsWith(첫) && r.top >= -2 && r.top < r.bh / 2, `[참조 링크] ‘${구}’ 를 눌러도 ${첫} 단락으로 가지 않음: ${JSON.stringify(r)}`); });
      // 기준적용일을 하루로 넣으면 그날 시행 중인 판의 별표를 연다 (기간이 두 판에 걸친 카드)
      await 눌러보기("카문 잠금장치는 별표 11에 따라 안전성이 입증", "별표 11", "별표 11", "20261020", "제2022-18호");
      await 눌러보기("카문 잠금장치는 별표 11에 따라 안전성이 입증", "별표 11", "별표 11", "20200101", "제2019-32호");
    } catch (e) { 실패.push("[참조 링크] " + e.message.split(String.fromCharCode(10))[0]); }
      // 빠르기 (2026-10-22): 폰처럼 4배 느리게 했을 때 브라우저가 실제로 일한 시간(TaskDuration)을 잰다.
      // 타이머·화면 갱신은 헤드리스에서 늦춰져 못 믿어서 쓰지 않는다. 지금(10/22) 첫 화면 약 1.4초·검색 0.4초 → 한도는 첫 화면 3초·검색 0.8초. 세 번 재서 빠른 쪽(2026-11-26: 첫 회는 늘 느려 두 번이면 한 번에 운이 걸려 운영·이전 랩도 0.8~0.9초로 걸림)
    if (await 내몫("빠르기")) try {
      { await 보내기("Performance.enable"); await 보내기("Emulation.setCPUThrottlingRate", { rate: 4 }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
        const 일 = async () => (await 보내기("Performance.getMetrics")).metrics.find(m => m.name === "TaskDuration").value * 1000;
        let 첫 = [], 찾기 = [], 다시 = "";
        const 재기 = async () => { 첫 = []; 찾기 = []; for (let k = 0; k < 3; k++) {
          let t0 = await 일(); await 보내기("Page.navigate", { url: 주소 }); await 잠(6000); const t1 = await 일(); 첫.push(Math.round(t1 >= t0 ? t1 - t0 : t1)); // 새 문서로 바뀌며 셈이 0부터 다시 시작하면 그 값 그대로
          let 최대 = 0;
          for (const w of ["비상통화", "브레이크", "ㅂㅅㅌㅎ", "6.1.8.1", "과부하 재착상"]) {
            t0 = await 일(); await 평가(`(()=>{const q=document.querySelector("#q");q.value=${JSON.stringify(w)};q.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(2500);
            최대 = Math.max(최대, Math.round(await 일() - t0)); }
          찾기.push(최대); } };
        await 재기();
        // 커밋 검사 때 다른 시험과 겹쳐 PC가 바쁘면 0.8초를 잠깐 넘음(2026-11-27 두 번, 따로 재면 0.3~0.6초) → 넘으면 20초 쉬고 한 번만 다시 잼. 한도는 그대로
        if (Math.min(...첫) > 3000 || Math.min(...찾기) > 800) { 다시 = ` (처음 ${첫.join("/")}·${찾기.join("/")}ms 넘어서 다시 잼)`; await 잠(20000); await 재기(); }
        await 보내기("Emulation.setCPUThrottlingRate", { rate: 1 }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); await 보내기("Performance.disable");
        확인(Math.min(...첫) <= 3000, `[빠르기] 폰(4배 느리게) 첫 화면 일이 3초를 넘음: ${첫.join("/")}ms`);
        확인(Math.min(...찾기) <= 800, `[빠르기] 폰(4배 느리게) 검색 한 번 일이 0.8초를 넘음: ${찾기.join("/")}ms`);
        console.log(`빠르기(폰 4배 느리게): 첫 화면 ${첫.join("/")}ms · 검색 가장 무거운 것 ${찾기.join("/")}ms${다시}`); }
    } catch (e) { 실패.push("[빠르기] " + e.message.split(String.fromCharCode(10))[0]); }
    // 10) 참조 원문 전수: 원문 창 76개를 하나씩 열어 깨진 수식 글자, 칸 표로 못 바꾼 상자 선, 풀린 칸 줄(3글자 이하 줄 4줄 넘게), 쪽 번호(- 104 -)가 접지 않은 글에 남지 않았는지
    if (await 내몫("원문전수")) try {
      await 새로(); await 목록띄움(); // lab 첫 화면은 카드가 없어 날짜로 목록을 띄운다
      const 목록 = await 평가(`fetch("data/refs.json").then(r=>r.json()).then(R=>Object.entries(R.targets).map(([k,t])=>[k,t.name.slice(0,16)]))`);
      확인(목록.length >= 70, "[참조 원문 전수] 원문 수가 너무 적음: " + 목록.length);
      for (const [k, 이름] of 목록) {
        await 평가(`(()=>{document.querySelector("#lawsrc").textContent="";const b=document.createElement("button");b.className="refbtn";b.dataset.ref=${JSON.stringify(k)};b.dataset.i=document.querySelector("#out [data-i]").dataset.i;b.textContent="x";document.querySelector("#out").append(b);b.click();b.remove()})()`);
        for (let i = 0; i < 40 && await 평가(`/불러오는|^$/.test(document.querySelector("#lawsrc").textContent)`); i++) await 잠(100);
        const 남음 = await 평가(String.raw`(()=>{const d=document.querySelector("#lawbody"),l=[...d.querySelectorAll(".ln")].filter(e=>!e.closest("details")).map(e=>e.textContent.trim()),f=[];
          if(/[\uE000-\uF8FF]/.test(d.textContent)) f.push("깨진 수식 글자");
          const bx=l.filter(s=>/[┌┐└┘├┤┬┴┼│]/.test(s)); if(bx.length) f.push("상자 선 "+bx.length+"줄");
          let run=0,max=0; for(const s of l){ run=s.length<=3?run+1:0; max=Math.max(max,run); } if(max>=4) f.push("풀린 칸 줄 "+max+"줄 연속");
          if(l.some(s=>/(^|\s)-\s*\d{1,3}\s*-(\s|$)/.test(s))) f.push("쪽 번호");
          if(d.textContent.trim().length<20) f.push("본문 비어 있음");
          if(/\[표:\d+\]/.test(d.textContent)) f.push("표 자리표 [표:N] 글이 그대로 보임"); // 2026-12-07: 괄호 안 줄 잇기가 [표:N] 줄을 삼켜 표 대신 글자로 나왔음
          const ln=[...d.querySelectorAll(".ln")].filter(e=>!e.closest("details")), un=ln.filter(e=>!e.classList.contains("eqgap")&&/^\((?:m|mm|㎜|N|kN|J|kg|㎏|s|m\/s|㎧|㎨)\)$/.test(e.textContent.trim())); if(un.length) f.push("단위만 남은 줄(빠진 식 안내 없음) "+un.length);
          const nf=ln.filter((e,i)=>/(?:위|아래|다음) 식으로부터$|다음으로 간주된다\.?$/.test(e.textContent.trim())&&ln[i+1]&&!ln[i+1].classList.contains("eqgap")&&(/^여기서/.test(ln[i+1].textContent.trim())||ln[i+1].classList.contains("sym"))); if(nf.length) f.push("식이 빠진 자리 안내 없음: "+nf[0].textContent.trim().slice(-20));
          const cm=ln.filter(e=>/^,[,\s]*$/.test(e.textContent.trim())); if(cm.length) f.push("쉼표만 남은 줄 "+cm.length);
          const eq=ln.filter((e,i)=>/^=/.test(e.textContent.trim())&&!(i&&(ln[i-1].classList.contains("eqgap")||/^=/.test(ln[i-1].textContent.trim())))); if(eq.length) f.push("= 줄 묶음 앞에 기호·수식 안내 없음: "+eq[0].textContent.trim().slice(0,20));
          const tops=[...d.querySelectorAll(".rh1")].map(e=>parseInt(e.textContent.replace(/^[Ⅰ-Ⅻ]+\./,""),10)).filter(n=>n>0); if(tops.some((n,i)=>i&&n<=tops[i-1])) f.push("큰 절 번호가 차례가 아님: "+tops.join(","));
          const op=x=>(x.match(/[(\[]/g)||[]).length-(x.match(/[)\]]/g)||[]).length, br=l.filter((x,i)=>i<l.length-1&&op(x)>0&&/^[^(\[]{0,40}[)\]]/.test(l[i+1])&&!/[┌│├└]/.test(x)); if(br.length) f.push("괄호 안에서 끊긴 줄 "+br.length+": "+br[0].slice(-20));
          return f.join(", ")})()`);
        확인(!남음, `[참조 원문 전수] ${k} (${이름}) ${남음}`);
        if (/^t-2022-03-02_별표22_엘리베이터-4$/.test(k)) { const 표 = await 평가(`(()=>{const d=document.querySelector("#lawbody");return{tab:!!d.querySelector("table"),풀림:d.textContent.includes("풀린 칸 글 보기")}})()`); // 표 4(진자충격시험 타격 지점)는 진짜 표로 그려져야 한다
          확인(표.tab && !표.풀림, `[참조 원문 전수] ${k} 표 4가 표로 그려지지 않음: ${JSON.stringify(표)}`); }
      }
      await 평가(`document.querySelector("#lawclose").click()`); await 잠(1200); // 창을 닫으면 쌓아 둔 기록을 history.go 로 되돌린다(비동기): 끝나기 전에 다음 주소를 열면 그 되돌림이 새 주소를 밀어내 앞 화면(/)으로 돌아가 [표준화 순서]가 간헐 실패했다(2026-11-13)
    } catch (e) { 실패.push("[참조 원문 전수] " + e.message.split(String.fromCharCode(10))[0]); }
    // 원문 창 닫으면 연 단추로 포커스 (2026-12-07): 비모달 창이라 닫힌 뒤 포커스가 BODY로 빠졌었음
    if (await 내몫("원문포커스")) try {
      await 새로(); await 검색("브레이크"); await 잠(1500); await 누르기("#out .refbtn"); await 잠(1200);
      확인(await 평가(`document.querySelector("#lawdlg").open`), "[원문 포커스] 참조 단추를 눌러도 원문 창이 안 열림");
      for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await 잠(1200);
      const 포 = await 평가(`(()=>{const a=document.activeElement;return !document.querySelector("#lawdlg").open&&a.matches(".refbtn")?"":a.tagName+"."+a.className})()`);
      확인(!포, "[원문 포커스] Esc로 닫은 뒤 포커스가 연 단추가 아님: " + 포);
    } catch (e) { 실패.push("[원문 포커스] " + e.message.split(String.fromCharCode(10))[0]); }
    // 표준화 자료 탭, 검색어 없음: 회의 차수 순서(최신 것부터, 키가 늘어나지 않음)와 안내 문구
    if (await 내몫("표준화순서")) try {
      await 보내기("Page.navigate", { url: 주소 + "?src=s" }); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`location.search.includes("src=s")&&!!document.querySelector("#out .list>article, #out .firstmsg")`); i++) await 잠(250); // 표준화는 첫 화면부터 카드가 보인다(날짜 칸 없음)
      for (let i = 0; i < 60 && !await 평가(`!!document.querySelector("#out .list>article")`); i++) await 잠(250); // 새 주소로 넘어간 뒤의 목록을 기다린다(느릴 때 앞 화면 목록을 읽던 것)
      const 차 =await 평가(String.raw`(()=>{const k=[...document.querySelectorAll("#out .list>article .pill.old:not(.when):not(.etc)")].slice(0,50).map(e=>e.textContent.replace(/ 안내$/,"").replace(/^(\d{4})\.(\d\d)\.(\d\d) 시행$/,"$1-$2-$3")).map(t=>{const m=[...t.matchAll(/(\d{2})년\s*제?\s*(\d+)\s*차/g)].pop();return m?[2000+ +m[1],+m[2]]:/^\d{2}년$/.test(t)?[2000+ +t.slice(0,2),99]:[2000+ +t.slice(2,4),99]});
        return{n:k.length,note:document.querySelector("#note").innerText,down:k.findIndex((v,i)=>i&&(v[0]>k[i-1][0]||v[0]===k[i-1][0]&&v[1]>k[i-1][1]))}})()`);
      확인(차.n >= 30 && 차.down < 0 && /표준화 회의 차수 순서\(최신 것부터\)로 보여 (줘요|줍니다)/.test(차.note), "[표준화 순서] 검색어 없을 때 회의 차수 순서가 아님: " + JSON.stringify({ ...차, note: 차.note.slice(0, 120) }));
    } catch (e) { 실패.push("[표준화 순서] " + e.message.split(String.fromCharCode(10))[0]); }
    // 표준화 카드 「배경」 펼침 (2026-11-17): bg 가 있는 카드는 닫힌 「배경」 details 를 갖고 눌러 열면 글이 보이며, bg 가 없는 카드에는 없다(없는 쪽 본보기는 원문에 배경 칸이 없는 16년 제1차 카드)
    if (await 내몫("배경")) try {
      await 보내기("Page.navigate", { url: 주소 + "?src=s" }); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`location.search.includes("src=s")&&!!document.querySelector("#out .list>article")`); i++) await 잠(250);
      const 카드 = t => `[...document.querySelectorAll("#out .list>article")].find(a=>a.querySelector(".title")&&a.querySelector(".title").textContent.includes(${JSON.stringify(t)}))`;
      await 검색("비상문 접근 통로 조명"); await 잠(800);
      const 앞 = await 평가(`(()=>{const a=${카드("비상문 접근 통로 조명")};const d=a&&a.querySelector("details.bgfold");return{카드:!!a,있음:!!d,닫힘:!!d&&!d.open,말:d?d.querySelector("summary").textContent.trim():"",높이:d?Math.round(d.querySelector("summary").getBoundingClientRect().height):0}})()`);
      확인(앞.카드 && 앞.있음 && 앞.닫힘 && 앞.말 === "배경" && 앞.높이 >= 44, "[배경 펼침] bg 있는 카드에 닫힌 「배경」(높이 44 이상)이 없음: " + JSON.stringify(앞));
      await 평가(`${카드("비상문 접근 통로 조명")}.querySelector("details.bgfold>summary").click()`); await 잠(300);
      const 뒤 = await 평가(`(()=>{const d=${카드("비상문 접근 통로 조명")}.querySelector("details.bgfold");return{열림:d.open,글:d.innerText.includes("문턱간의 거리가 11m초과"),출처:d.innerText.includes("출처: ")}})()`);
      // 이 카드의 배경 출처는 카드 위 차수 칩과 같은 차수라 「출처:」 줄을 숨긴다 (2026-11-22)
      확인(뒤.열림 && 뒤.글 && !뒤.출처, "[배경 펼침] 「배경」을 눌러도 글이 안 보이거나, 차수 칩과 같은 출처가 또 보임: " + JSON.stringify(뒤));
      await 검색("피트 출입문 설치"); await 잠(800);
      const 없 = await 평가(`(()=>{const a=${카드("피트 출입문 설치")};return{카드:!!a,배경:!!a&&!!a.querySelector("details.bgfold")}})()`);
      확인(없.카드 && !없.배경, "[배경 펼침] bg 없는 카드에 「배경」이 있거나 카드를 못 찾음: " + JSON.stringify(없));
    } catch (e) { 실패.push("[배경 펼침] " + e.message.split(String.fromCharCode(10))[0]); }
    // 표준화 카드 새 칸 (2026-11-17): 붙임 칸은 실제 카드(전면 활동공간)로 닫힘→열림을 보고, 옛 표준화 표시·협의내용(bg 없이 disc 만)·바뀐 이력은 자료에 아직 그런 카드가 없을 수 있어 card() 에 시험용 카드를 직접 넣어 그려 본다
    if (await 내몫("새칸")) try {
      await 보내기("Page.navigate", { url: 주소 + "?src=s" }); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`location.search.includes("src=s")&&!!document.querySelector("#out .list>article")`); i++) await 잠(250);
      await 검색("전면 활동공간"); await 잠(800);
      const 붙 = t => `[...document.querySelectorAll("#out .list>article")].find(a=>a.querySelector(".title")&&a.querySelector(".title").textContent.includes("전면 활동공간")&&a.querySelector("details.attfold"))`;
      const 앞 = await 평가(`(()=>{const a=${붙()};const d=a&&a.querySelector("details.attfold");return{카드:!!a,닫힘:!!d&&!d.open,말:d?d.querySelector("summary").textContent.trim():"",높이:d?Math.round(d.querySelector("summary").getBoundingClientRect().height):0,그림:d?d.querySelectorAll("img[loading=lazy]").length:0}})()`);
      확인(앞.카드 && 앞.닫힘 && 앞.말 === "붙임" && 앞.높이 >= 44 && 앞.그림 >= 2, "[새 칸] 붙임 칸이 닫힌 채(높이 44 이상, 그림 2장 이상)로 없음: " + JSON.stringify(앞));
      await 평가(`${붙()}.querySelector("details.attfold>summary").click()`); await 잠(500);
      const 뒤 = await 평가(`(()=>{const d=${붙()}.querySelector("details.attfold");return{열림:d.open,이름:d.innerText.includes("장애인편의법")}})()`);
      확인(뒤.열림 && 뒤.이름, "[새 칸] 「붙임」을 눌러도 안 열리거나 이름이 안 보임: " + JSON.stringify(뒤));
      // 붙임 그림 크게 보기 (2026-11-17, lab): 펼친 붙임의 그림 단추를 누르면 그림 창(#dlg)이 열리고 #dlgimg 가 그 그림이다
      const 단추 = await 평가(`(()=>{const b=${붙()}.querySelector("details.attfold .imgs button[data-img]");return b?{있음:true,경로:b.dataset.img,그림:b.querySelector("img").getAttribute("src")}:{있음:false}})()`);
      확인(단추.있음 && 단추.경로 === 단추.그림, "[붙임 크게 보기] 붙임 그림이 data-img 단추로 안 감싸짐: " + JSON.stringify(단추));
      if (단추.있음) {
        await 평가(`${붙()}.querySelector("details.attfold .imgs button[data-img]").click()`);
        let 창 = {}; for (let i = 0; i < 20 && !창.열림; i++) { await 잠(250); 창 = await 평가(`(()=>{const d=document.querySelector("#dlg"),i=document.querySelector("#dlgimg");return{열림:!!d&&d.open,src:i?i.getAttribute("src"):""}})()`); }
        확인(창.열림 && 창.src === 단추.경로, "[붙임 크게 보기] 그림 단추를 눌러도 그림 창이 안 열리거나 다른 그림임: " + JSON.stringify({ 단추, 창 }));
        await 평가(`document.querySelector("#dlgx").click()`); await 잠(800);
      }
      // 시험용 카드는 자료를 받는 fetch 에만 끼워 넣는다(실제 자료·빌드 파일은 안 바뀜): 옛 표준화 + 바뀐 이력 + bg 없이 disc 만
      const 카드자료 = JSON.stringify({ keyword: "시험", title: "새칸시험카드", label: "17.1.2.1", text: "새칸시험 본문", from: "22년 제1차", to: null, src: { doc: "시험", page: 1 }, old: true, hist: "바뀐 이력 시험 줄", disc: "협의내용 시험 글" });
      시험끼움 = JSON.parse(카드자료);
      try { await 보내기("Page.navigate", { url: 주소 + "?src=s" }); await 잠(2500);
        for (let i = 0; i < 60 && !await 평가(`location.search.includes("src=s")&&!!document.querySelector("#out .list>article")`); i++) await 잠(250);
        await 검색("새칸시험카드"); await 잠(800);
        const 시험 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out .list>article")].find(a=>a.textContent.includes("새칸시험카드"));if(!a)return{카드:false};const d=a.querySelector("details.bgfold"),o=a.querySelector(".oldtag"),n=a.querySelector(".oldnote");
          return{카드:true,태그:o?o.textContent.trim():"",안내:n?/최신 모음\\(~25년 2차\\)에 실리지 않은 옛 차수 안건(이에요|입니다)/.test(n.textContent):false,이력:!!a.querySelector(".histln")&&a.querySelector(".histln").textContent.includes("바뀐 이력 시험 줄"),배경칸:!!d,말:d?d.querySelector("summary").textContent.trim():"",닫힘:!!d&&!d.open,소제목:d?!!d.querySelector(".sub-h")&&d.querySelector(".sub-h").textContent==="협의내용":false,붙임:!!a.querySelector("details.attfold")}})()`);
        await 평가(`document.querySelector("#out .list>article details.bgfold>summary")&&[...document.querySelectorAll("#out .list>article")].find(a=>a.textContent.includes("새칸시험카드")).querySelector("details.bgfold>summary").click()`); await 잠(300);
        const 열 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out .list>article")].find(a=>a.textContent.includes("새칸시험카드")),d=a&&a.querySelector("details.bgfold");return !!d&&d.open&&d.innerText.includes("협의내용 시험 글")})()`);
        확인(시험.카드 && 시험.태그 === "옛 표준화" && 시험.안내 && 시험.이력 && 시험.배경칸 && 시험.말 === "배경" && 시험.닫힘 && 시험.소제목 && !시험.붙임 && 열, "[새 칸] 옛 표준화 표시·바뀐 이력·bg 없는 협의내용 「배경」이 안 그려짐: " + JSON.stringify({ ...시험, 열림후글: 열 }));
      } finally { 시험끼움 = null; await 보내기("Page.navigate", { url: 주소 }); await 잠(1000); }
    } catch (e) { 실패.push("[새 칸] " + e.message.split(String.fromCharCode(10))[0]); }
    // 표준화 자료 탭, 검색어 "캠": 제목·분류에 '캠'이 든 앞쪽 카드들은 차수 키가 늘어나지 않는다(최신부터)
    if (await 내몫("검색순서")) try {
      await 보내기("Page.navigate", { url: 주소 + "?src=s&q=" + encodeURIComponent("캠") }); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`!!document.querySelector("#out .list>article")`); i++) await 잠(250);
      const 캠 = await 평가(String.raw`(()=>{const a=[...document.querySelectorAll("#out .list>article")].filter(e=>/캠/.test(e.innerText.slice(0,80))).slice(0,20).map(e=>{const p=e.querySelector(".pill.old"),x=p?p.textContent.replace(/ 안내$/,"").replace(/^(\d{4})\.(\d\d)\.(\d\d) 시행$/,"$1-$2-$3"):"",m=[...x.matchAll(/(\d{2})년\s*제?\s*(\d+)\s*차/g)].pop();return m?[2000+ +m[1],+m[2]]:[2000+ +x.slice(2,4),99]});
        return{n:a.length,down:a.findIndex((v,i)=>i&&(v[0]>a[i-1][0]||v[0]===a[i-1][0]&&v[1]>a[i-1][1]))}})()`);
      확인(캠.n >= 2 && 캠.down < 0, /* 2026-10-24: lab 새 표준화 자료는 제목에 '캠'이 든 카드가 2장(옛 자료는 3장 넘음) */ "[표준화 검색 순서] '캠' 검색: 제목 일치 카드의 차수가 최신부터가 아님: " + JSON.stringify(캠));
    } catch (e) { 실패.push("[표준화 검색 순서] " + e.message.split(String.fromCharCode(10))[0]); }
    // 즐겨찾기 이어받기 (2026-10-25): 예전 운영 카드 키("c|옛 제목|…")를 넣고 열면 새 카드 키로 바뀌어 별표가 켜진다 (견본 옛 키의 해시가 원본/엘리베이터_즐겨찾기.json 에 있음)
    if (await 내몫("이어받기")) try {
      // 옛 키 글은 자료에 없고 해시만 있다: 해시가 파일에 있는 옛 키 견본 3개를 직접 적는다
      const 옛키 = ["c|클램핑 장치|9.9|2013-09-15||1g16qq8", "c|허용 휨|11.4.6|2019-03-28||ph8myf", "c|럽처밸브|10.3.1|2019-03-28||148u1qo"], 해시표 = JSON.parse(fs.readFileSync(path.join(__dirname, "원본/엘리베이터_즐겨찾기.json"), "utf8")).키, 짧은해시 = require("./짧은해시.js").짧은해시;
      const 번호 = 옛키.map(k => Object.keys(해시표).find(n => 해시표[n] === 짧은해시(k))).filter(Boolean), 이름 = LAB ? "elisn-lab-fav" : "elisn-fav";
      await 새로(); await 평가(`localStorage.setItem(${JSON.stringify(이름)},${JSON.stringify(JSON.stringify(옛키))});location.reload()`); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`!!document.querySelector("#out article, #out .firstmsg")`); i++) await 잠(250);
      const 저장 = await 평가(`JSON.parse(localStorage.getItem(${JSON.stringify(이름)})||"[]")`);
      확인(번호.length === 3 && 저장.length === 3 && 저장.every(k => k.startsWith("c|") && !옛키.includes(k)), `[즐겨찾기 이어받기] 옛 키가 새 카드 키로 안 바뀜: ${JSON.stringify(저장)}`);
      const 카드들 = JSON.parse(fs.readFileSync(path.join(폴더, "data/criteria.json"), "utf8")).criteria, 별 = [];
      await 검사기준으로(); await 누르기('[data-kind="elev"]');
      for (const n of 번호) { await 검색(카드들[n - 1].label); let 켜짐 = []; for (let i = 0; i < 20 && !켜짐.length; i++) { await 잠(250); 켜짐 = await 평가(`[...document.querySelectorAll('#out article[data-k]')].filter(a=>a.querySelector('.fav[aria-pressed="true"]')).map(a=>a.dataset.k)`); } 별.push(...켜짐); }
      확인(별.length >= 1 && 별.every(k => 저장.includes(k)), `[즐겨찾기 이어받기] 새 카드에 별표가 안 켜짐: ${JSON.stringify(별)}`); await 평가(`localStorage.clear()`);
    } catch (e) { 실패.push("[즐겨찾기 이어받기] " + e.message.split(String.fromCharCode(10))[0]); }
    // 카드 표시 뜻 말풍선 (2026-11-04, 2026-11-08 운영에도): 누르면 뜨고, 바깥·Esc 로 닫히고, 카드는 안 펼쳐지고, 폰 390폭에서 화면 밖으로 안 나간다
    if (await 내몫("말풍선")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 누르기('[data-kind="elev"]');
      await 평가(`(()=>{const e=document.querySelector("#d");e.value="20170128";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1000); await 검색("제동"); await 잠(1000);
      const 개수 = await 평가(`({rev:document.querySelectorAll("#out .pill.rev.tip").length,hit:document.querySelectorAll("#out .pill.hit.tip").length,범례:document.querySelectorAll(".banner .pill.tip").length})`);
      확인(개수.rev > 0 && 개수.hit > 0, "[말풍선] 개정·기간 표시가 눌러지는 표시로 안 그려짐(검사 전제): " + JSON.stringify(개수)); 확인(개수.범례 === 0, "[말풍선] 요약 칸 범례 표시까지 눌러지게 됨");
      const 칸 = await 평가(`(()=>{const e=document.querySelector("#out .pill.rev.tip"),a=e.closest("article"),t=a.querySelector(".text");return{h:parseFloat(getComputedStyle(e,"::after").height),role:e.getAttribute("role"),tab:e.tabIndex,label:e.getAttribute("aria-label"),cls:t.className,n:a.className}})()`);
      확인(칸.h >= 40 && 칸.role === "button" && 칸.tab === 0 && /개정되거나/.test(칸.label), "[말풍선] 누르는 자리 40px 이상·키보드·aria-label 이 아님: " + JSON.stringify(칸));
      await 평가(`(()=>{const e=document.querySelector("#out .pill.rev.tip");e.scrollIntoView({block:"center"})})()`); await 잠(400);
      const 상태 = () => 평가(`(()=>{const b=document.querySelectorAll(".tipbox"),r=b[0]?.getBoundingClientRect(),a=document.querySelector("#out .pill.rev.tip").closest("article");return{n:b.length,글:b[0]?.textContent||"",l:r?.left,r:r?.right,t:r?.top,b:r?.bottom,vw:document.documentElement.clientWidth,vh:innerHeight,cls:a.querySelector(".text").className,ex:document.querySelector("#out .pill.rev.tip").getAttribute("aria-expanded")}})()`);
      await 평가(`document.querySelector("#out .pill.rev.tip").click()`); await 잠(300); let 상 = await 상태();
      확인(상.n === 1 && /개정되거나/.test(상.글) && 상.ex === "true", "[말풍선] 개정 표시를 눌러도 말풍선이 안 뜸: " + JSON.stringify(상));
      확인(상.l >= 0 && 상.r <= 상.vw && 상.t >= 0 && 상.b <= 상.vh, "[말풍선] 390폭에서 말풍선이 화면 밖으로 나감: " + JSON.stringify(상));
      확인(상.cls === 칸.cls, `[말풍선] 표시를 눌렀더니 카드 본문이 펼쳐지거나 접힘(${칸.cls} → ${상.cls})`);
      await 평가(`document.querySelector("#out .pill.hit.tip").click()`); await 잠(300); 상 = await 상태();
      확인(상.n === 1 && /적용되는 기간/.test(상.글), "[말풍선] 다른 표시를 누르면 하나만 남아 바뀌어야 함: " + JSON.stringify(상));
      await 평가(`document.querySelector("#out .pill.hit.tip").click()`); await 잠(300); 상 = await 상태();
      확인(상.n === 0, "[말풍선] 같은 표시를 다시 누르면 닫혀야 함: " + JSON.stringify(상));
      await 평가(`document.querySelector("#out .pill.old.tip, #out .pill.rev.tip").click()`); await 잠(200);
      await 평가(`document.querySelector("header").click()`); await 잠(200); 상 = await 상태(); 확인(상.n === 0, "[말풍선] 바깥을 누르면 닫혀야 함");
      await 평가(`document.querySelector("#out .pill.rev.tip").click()`); await 잠(200); await 평가(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))`); await 잠(200); 상 = await 상태(); 확인(상.n === 0, "[말풍선] Esc 로 닫혀야 함");
      await 평가(`document.querySelector("#out .pill.rev.tip").click()`); await 잠(200); await 평가(`window.scrollBy(0,40);window.dispatchEvent(new Event("scroll"))`); await 잠(300); 상 = await 상태(); 확인(상.n === 0, "[말풍선] 스크롤하면 닫혀야 함");
      await 인쇄로(async () => { await 평가(`document.querySelector("#out .pill.rev.tip").click()`); await 잠(200); 확인(await 평가(`getComputedStyle(document.querySelector(".tipbox")).display`) === "none", "[말풍선] 인쇄에 말풍선이 나옴"); });
    } catch (e) { 실패.push("[말풍선] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 원문·그림 창 전환이 위 얇은 검색줄을 가리지 않는지 (2026-11-08, 운영·lab): 전환 이름표("elisn-card")가 붙은 카드가 검색줄 밑에 걸치거나 화면 밖이면 안 되고, 다 들어오는 카드는 이름표가 붙어야 한다. 사진 대신 startViewTransition 콜백 직전 값으로 판정
    if (await 내몫("창전환")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 누르기('[data-kind="elev"]'); await 검색("3.1.2"); await 잠(500);
      const 전제 = await 평가(`({vt:!!document.startViewTransition,줄임:matchMedia("(prefers-reduced-motion:reduce)").matches,글:document.querySelectorAll("#out .list>article").length})`);
      확인(전제.vt && !전제.줄임 && 전제.글 > 0, "[창 전환] 검사 전제 안 맞음(전환 지원·움직임 줄이기 꺼짐·카드 있음): " + JSON.stringify(전제));
      await 평가(`(()=>{window.__vt=[];const o=document.startViewTransition.bind(document);document.startViewTransition=cb=>o(function(){const e=document.querySelector('[style*="elisn-card"]'),m=document.querySelector("#minibar"),r=e&&e.getBoundingClientRect();window.__vt.push({named:!!e,top:r&&r.top,bottom:r&&r.bottom,mb:m.classList.contains("on")?m.getBoundingClientRect().bottom:0,mon:m.classList.contains("on"),ih:innerHeight});return cb()})})()`);
      // 카드를 고르고(sel: 페이지 안에서 article 을 돌려주는 식) 머리 위치(top, 화면 위에서 px)에 맞춰 내린 뒤 검색줄이 뜨게 한다
      const 놓기 = async (sel, top) => { await 평가(`(()=>{const a=(${sel});a.dataset.vtt="1";scrollTo(0,a.getBoundingClientRect().top+scrollY-(${top}));window.dispatchEvent(new Event("scroll"))})()`); await 잠(500); await 평가(`window.__vt.length=0`); };
      const 값 = () => 평가(`window.__vt.slice()`);
      const 닫기 = async () => { await 평가(`document.querySelector("#lawclose").click()`); await 잠(1200); };
      const 원문 = async () => { await 평가(`document.querySelector("#out article[data-vtt] [data-act=law]").click()`); await 잠(1500); };
      const 정리 = () => 평가(`document.querySelectorAll("[data-vtt]").forEach(a=>a.removeAttribute("data-vtt"))`);
      const 긴카드 = `[...document.querySelectorAll("#out .list>article")].find(a=>a.querySelector(".foldkb")&&/3\.1\.2\s*\(6\)/.test(a.innerText))||[...document.querySelectorAll("#out .list>article")].find(a=>a.querySelector(".foldkb"))`;
      const 짧은카드 = `[...document.querySelectorAll("#out .list>article")].filter(a=>a.querySelector("[data-act=law]")&&!a.querySelector(".foldkb")).sort((x,y)=>x.offsetHeight-y.offsetHeight)[0]`;
      // 검색줄 밑에 걸친 카드가 있으려면 줄이 뜰 만큼 내려야 함: 머리를 검색줄 아래끝보다 위(top 10px)에 둔다
      await 놓기(`document.querySelector("#out .list>article:nth-of-type(2)")||document.querySelector("#out .list>article")`, 10);
      let 전환 = await 값(); 확인(전제.글 > 0 && await 평가(`document.querySelector("#minibar").classList.contains("on")`), "[창 전환] 검색줄이 안 뜸(검사 전제)");
      await 정리(); await 놓기(`document.querySelector("#out .list>article:nth-of-type(2)")||document.querySelector("#out .list>article")`, 10);
      await 원문(); 전환 = await 값();
      확인(전환.length >= 1, "[창 전환] (a) 원문을 열어도 전환이 안 일어남(검사 전제): " + JSON.stringify(전환));
      확인(전환.every(v => !v.named || (v.top >= v.mb && v.bottom <= v.ih)), "[창 전환] (a) 검색줄 밑에 걸친 카드에 이름표가 붙어 검색줄을 가림: " + JSON.stringify(전환));
      await 평가(`window.__vt.length=0`); await 닫기(); 전환 = await 값();
      확인(전환.length >= 1 && 전환.every(v => !v.named || (v.top >= v.mb && v.bottom <= v.ih)), "[창 전환] (d) 창을 닫을 때 검색줄 밑에 걸친 카드에 이름표가 붙음: " + JSON.stringify(전환));
      await 정리(); await 평가(`window.scrollTo(0,0)`); await 잠(300);
      // (b) 긴 카드를 펼치고 머리가 화면 위로 넘어가게 내린 뒤
      const 있음 = await 평가(`!!(${긴카드})`); 확인(있음, "[창 전환] 펼칠 수 있는 긴 카드가 없음(검사 전제)");
      if (있음) {
        await 평가(`(${긴카드}).querySelector(".foldkb").click()`); await 잠(1000);
        await 놓기(긴카드, -200); await 원문(); 전환 = await 값();
        확인(전환.length >= 1 && 전환.every(v => !v.named || (v.top >= v.mb && v.bottom <= v.ih)), "[창 전환] (b) 펼친 긴 카드가 화면 밖에서 이름표를 달고 날아옴: " + JSON.stringify(전환));
        await 닫기(); await 정리();
      }
      // (c) 검색줄 아래 화면 가운데에 다 들어오는 짧은 카드는 이름표가 붙어 커져야 한다
      await 평가(`window.scrollTo(0,0)`); await 잠(300);
      await 놓기(짧은카드, 300); await 원문(); 전환 = await 값();
      확인(전환.length >= 1 && 전환[0].named && 전환[0].top >= 전환[0].mb && 전환[0].bottom <= 전환[0].ih, "[창 전환] (c) 다 들어오는 짧은 카드에 이름표가 안 붙어 카드 커짐이 사라짐: " + JSON.stringify(전환));
      await 닫기();
    } catch (e) { 실패.push("[창 전환] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // (lab 은 닫을 때 전환 카드가 없어, 창이 열려 있는 동안 #dlgimg 가로를 대신 재서 같은 판정을 닫기 내내 건다)
    // 그림 크게 보기를 급히 닫을 때 (2026-11-08, 운영·lab): 열자마자 Esc, 열기 전환이 막 끝난 뒤 뒤판 누르기 — 닫히는 동안 전환 카드("elisn-card" 그룹) 크기가 줄다가 다시 커지면(다 커진 모습으로 튐) 안 되고, 창은 바로 닫혀야 하고, 끝나면 html 에 vtimg 가 안 남아야 한다. 매 장면 크기를 재서 값으로 판정
    if (await 내몫("그림닫기")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500); await 목록띄움();
      const 전제 = await 평가(`({vt:!!document.startViewTransition,줄임:matchMedia("(prefers-reduced-motion:reduce)").matches})`);
      확인(전제.vt && !전제.줄임, "[그림 닫기] 검사 전제 안 맞음(전환 지원·움직임 줄이기 꺼짐): " + JSON.stringify(전제));
      // 그림 단추가 화면 가운데에 오는 카드를 찾아 표시 (검색줄·아래 막대에 안 가리게). 그림이 늦게 받아지면 단추 폭이 0 이라 기다림
      const 찾기 = () => 평가(`(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));for(const a of [...document.querySelectorAll("#out .list>article")].slice(0,60)){const b=a.querySelector("[data-img]");if(!b)continue;const im=b.querySelector("img");if(im)im.loading="eager";b.scrollIntoView({block:"center",behavior:"instant"});for(let i=0;i<30&&!b.getBoundingClientRect().width;i++)await sl(100);b.scrollIntoView({block:"center",behavior:"instant"});await sl(300);const r=b.getBoundingClientRect();if(r.top>100&&r.bottom<innerHeight-100&&r.width){b.id="vtprobe";return true}}return false})()`);
      let 단추 = false; for (let i = 0; i < 8 && !단추; i++) { 단추 = await 찾기(); if (!단추) await 잠(750); }
      확인(단추, "[그림 닫기] 화면 가운데에 놓이는 그림 단추를 못 찾음(검사 전제): " + await 평가(`JSON.stringify([...document.querySelectorAll("#out [data-img]")].map(b=>{const r=b.getBoundingClientRect();return[r.top|0,r.width|0,b.closest("article")?.className,b.parentElement?.className]}))`));
      if (단추) {
        await 평가(`(()=>{window.__vl=[];window.__tap=null;const h=document.documentElement;['pointerdown','keydown'].forEach(t=>addEventListener(t,()=>{if(window.__tap==null)window.__tap=performance.now()},true));
          const f=()=>{const g=getComputedStyle(h,"::view-transition-group(elisn-card)"),m=/matrix[(]([^)]*)[)]/.exec(g.transform||""),k=m?+m[1].split(",")[0]:1;let w=parseFloat(g.width)||0,kk=k;const dd=document.getElementById("dlg");if(!w&&dd.open){w=document.getElementById("dlgimg").getBoundingClientRect().width;kk=1}window.__vl.push([performance.now(),w?Math.round(w*kk):0,dd.open?1:0]);requestAnimationFrame(f)};requestAnimationFrame(f)})()`);
        const 한번 = async (이름, 지연, 방식) => {
          await 평가(`window.__vl.length=0;window.__tap=null`);
          await 평가(`document.getElementById("vtprobe").click()`);
          let 열림 = false; for (let i = 0; i < 100 && !열림; i++) { 열림 = await 평가(`document.getElementById("dlg").open`); if (!열림) await 잠(10); }
          확인(열림, `[그림 닫기] ${이름}: 그림 창이 안 열림(검사 전제)`); if (!열림) return;
          await 잠(지연);
          if (방식 === "esc") for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
          else await 평가(`(()=>{const b=document.getElementById("dlgbox");b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:"touch"}));b.click()})()`); // 뒤판(#dlgbox 바깥 빈 자리)을 누른 것과 같은 이벤트. CDP 터치는 전환 중 답이 안 와 멈추는 일이 있어 쓰지 않음
          let 닫힘 = null; const 시작 = Date.now(); while (Date.now() - 시작 < 2500) { if (!await 평가(`document.getElementById("dlg").open`)) { 닫힘 = Date.now() - 시작; break; } await 잠(20); }
          await 잠(1500);
          const 기록 = await 평가(`({log:window.__vl.slice(),tap:window.__tap,vtimg:document.documentElement.classList.contains("vtimg"),열림:document.getElementById("dlg").open})`);
          const 줄 = 기록.log.filter(r => 기록.tap != null && r[0] >= 기록.tap - 20 && r[1] > 0); let 최소 = Infinity, 튐 = 0;
          for (const r of 줄) { 최소 = Math.min(최소, r[1]); 튐 = Math.max(튐, r[1] - 최소); }
          확인(기록.tap != null, `[그림 닫기] ${이름}: 닫는 입력이 안 잡힘(검사 전제)`);
          확인(!기록.열림 && 닫힘 != null && (방식 !== "esc" || 닫힘 <= 600), `[그림 닫기] ${이름}: 창이 ${닫힘 == null ? "안 닫힘" : 닫힘 + "ms 만에 닫힘(600 이내여야 함)"}`);
          확인(튐 <= 24, `[그림 닫기] ${이름}: 닫히는 중 그림 카드가 줄다가 다시 ${튐}px 커짐(다 커진 크기로 튐): ` + 줄.filter((r, i) => i % 3 === 0).slice(0, 25).map(r => Math.round(r[0] - 기록.tap) + ":" + r[1]).join(" "));
          확인(!기록.vtimg, `[그림 닫기] ${이름}: 끝났는데 html 에 vtimg 가 남음`);
        };
        await 한번("열자마자 Esc(100ms)", 100, "esc");
        for (const 지연 of [330, 370, 500]) await 한번(`열린 ${지연}ms 뒤 뒤판 누르기`, 지연, "터치");
      }
    } catch (e) { 실패.push("[그림 닫기] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 그림 창을 다 열고 천천히 닫을 때 (2026-11-08, 운영·lab): 열 때처럼 그룹("elisn-card")의 가로·세로를 매 장면 바꾸지 않고 확대(transform)만 움직여야 폰에서 안 끊긴다. 그룹 애니메이션 키프레임에 width/height 가 없고 transform 이 있는지, 매 장면 scale 이 늘지 않고 줄어드는지, 끝나면 vtimg 가 없는지 본다
    if (await 내몫("천천히닫기")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500); await 목록띄움();
      const 찾기2 = () => 평가(`(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));for(const a of [...document.querySelectorAll("#out .list>article")].slice(0,60)){const b=a.querySelector("[data-img]");if(!b)continue;const im=b.querySelector("img");if(im)im.loading="eager";b.scrollIntoView({block:"center",behavior:"instant"});for(let i=0;i<30&&!b.getBoundingClientRect().width;i++)await sl(100);b.scrollIntoView({block:"center",behavior:"instant"});await sl(300);const r=b.getBoundingClientRect();if(r.top>100&&r.bottom<innerHeight-100&&r.width&&(!im||im.naturalWidth>r.width*1.15)){b.id="vtprobe2";return true}}return false})()`);
      let 단추 = false; for (let i = 0; i < 8 && !단추; i++) { 단추 = await 찾기2(); if (!단추) await 잠(750); }
      await 보내기("Page.bringToFront"); await 보내기("Emulation.setFocusEmulationEnabled", { enabled: true });
      확인(단추, "[그림 닫기 확대만] 화면 가운데에 놓이는 그림 단추를 못 찾음(검사 전제)");
      if (단추) {
        await 평가(`(()=>{window.__gc={kf:null,sc:[],on:false,stop:false,vtn:0,t0:null,tap:null};const h=document.documentElement,big=document.getElementById("dlgimg");
          const f=()=>{ if(window.__gc.on){ const a=big.getAnimations();
              window.__gc.vtn=Math.max(window.__gc.vtn,document.getAnimations().filter(x=>x.effect&&String(x.effect.pseudoElement||"").startsWith("::view-transition")).length);
              if(a.length){ if(window.__gc.t0==null) window.__gc.t0=performance.now(); if(!window.__gc.kf) window.__gc.kf=a.map(x=>x.effect.getKeyframes().map(k=>Object.keys(k).filter(n=>!["offset","easing","composite","computedOffset"].includes(n)).join("+")));
                const m=/matrix[(]([^)]*)[)]/.exec(getComputedStyle(big).transform||""); if(m) window.__gc.sc.push(+m[1].split(",")[0]); } }
            if(!window.__gc.stop) requestAnimationFrame(f)};requestAnimationFrame(f)})()`);
        await 평가(`document.getElementById("vtprobe2").click()`);
        let 열림 = false; for (let i = 0; i < 100 && !열림; i++) { 열림 = await 평가(`document.getElementById("dlg").open`); if (!열림) await 잠(10); }
        확인(열림, "[그림 닫기 확대만] 그림 창이 안 열림(검사 전제)");
        await 잠(2000); // 열기 전환이 완전히 끝난 뒤
        await 평가(`(()=>{window.__gc.on=true;window.__gc.tap=performance.now();document.getElementById("dlgbox").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:"touch"}));document.getElementById("dlgbox").click()})()`);
        await 잠(1500);
        const 기 = await 평가(`(()=>{window.__gc.stop=true;return{kf:window.__gc.kf,sc:window.__gc.sc,vtn:window.__gc.vtn,dt:window.__gc.t0==null?null:window.__gc.t0-window.__gc.tap,vtimg:document.documentElement.classList.contains("vtimg"),열림:document.getElementById("dlg").open}})()`);
        const 이름들 = (기.kf || []).flat();
        확인(!기.열림, "[그림 닫기 확대만] 창이 안 닫힘");
        확인(기.kf && 기.kf.length > 0, "[그림 닫기 확대만] 닫을 때 elisn-card 그룹 애니메이션이 안 잡힘");
        확인(이름들.length > 0 && !이름들.some(n => /width|height/.test(n)) && 이름들.some(n => /transform/.test(n)), "[그림 닫기 확대만] 그룹 키프레임이 확대(transform)만이 아님: " + JSON.stringify(기.kf));
        const 늘음 = 기.sc.some((v, i) => i && v > 기.sc[i - 1] + 0.01);
        확인(기.sc.length >= 5 && !늘음 && 기.sc[0] > 기.sc[기.sc.length - 1] + 0.05, "[그림 닫기 확대만] 닫는 동안 scale 이 줄어들지 않음/다시 늘어남: " + 기.sc.filter((v, i) => i % 4 === 0).map(v => v.toFixed(2)).join(" "));
        확인(!기.vtimg, "[그림 닫기 확대만] 끝났는데 html 에 vtimg 가 남음");
        // 닫을 때 화면을 찍는 전환이 돌면 안 되고, 닫는 입력 뒤 50ms 안에 큰 그림이 줄기 시작해야 한다 (한 박자 늦는 것 재발 방지)
        확인(기.vtn === 0, "[그림 닫기 확대만] 닫는 동안 View Transition 이 돎(" + 기.vtn + "개)"); 확인(기.dt != null && 기.dt <= 50, "[그림 닫기 확대만] 닫는 입력 뒤 " + (기.dt == null ? "줄이기가 안 잡힘" : Math.round(기.dt) + "ms 만에 시작(50ms 이내여야 함)"));
      }
    } catch (e) { 실패.push("[그림 닫기 확대만] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 그림 모서리 (2026-11-08, 운영·lab): 열고 닫는 전환 중엔 작은 그림(단추·그 안의 img)과 큰 그림(#dlgimg)의 모서리가 0 이어야 사진 속 모서리가 계속 바뀌어 보이지 않는다. 끝나면 작은 그림은 원래 모서리로 돌아온다. 전환 시간(그림 250ms, 일반 200ms)도 값으로 본다.
    if (await 내몫("그림모서리")) try {
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500); await 목록띄움();
      const 찾기3 = () => 평가(`(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));for(const a of [...document.querySelectorAll("#out .list>article")].slice(0,60)){const b=a.querySelector("[data-img]");if(!b)continue;const im=b.querySelector("img");if(im)im.loading="eager";b.scrollIntoView({block:"center",behavior:"instant"});for(let i=0;i<30&&!b.getBoundingClientRect().width;i++)await sl(100);b.scrollIntoView({block:"center",behavior:"instant"});await sl(300);const r=b.getBoundingClientRect();if(r.top>100&&r.bottom<innerHeight-100&&r.width){b.id="vtprobe3";return true}}return false})()`);
      let 단추 = false; for (let i = 0; i < 8 && !단추; i++) { 단추 = await 찾기3(); if (!단추) await 잠(750); }
      await 보내기("Page.bringToFront"); await 보내기("Emulation.setFocusEmulationEnabled", { enabled: true });
      확인(단추, "[그림 모서리] 화면 가운데에 놓이는 그림 단추를 못 찾음(검사 전제)");
      if (단추) {
        const 처음 = await 평가(`(()=>{const b=document.getElementById("vtprobe3");return{b:getComputedStyle(b).borderRadius,i:getComputedStyle(b.querySelector("img")).borderRadius}})()`);
        확인(처음.b !== "0px" || 처음.i !== "0px", "[그림 모서리] 평소 작은 그림에 둥근 모서리가 없음(검사 전제): " + JSON.stringify(처음));
        const 다른 = await 평가(`(()=>{const me=document.getElementById("vtprobe3");const all=[...document.querySelectorAll("[data-img]")].filter(x=>x!==me&&x.querySelector("img"));const vis=all.find(x=>{const r=x.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight});const o=vis||all[0];if(!o)return null;o.id="vtother3";return{b:getComputedStyle(o).borderRadius,i:getComputedStyle(o.querySelector("img")).borderRadius}})()`);
        확인(!!다른, "[그림 모서리] 누르지 않은 다른 그림을 못 찾음(검사 전제)");
        await 평가(`(()=>{window.__rd={on:0,cd:[],vt:[],stop:false,dur:[],tim:[],ot:[]};const h=document.documentElement,b=document.getElementById("vtprobe3"),im=b.querySelector("img"),big=document.getElementById("dlgimg"),ot=document.getElementById("vtother3");
          const f=()=>{ const bigA=big.getAnimations(); if(window.__rd.on&&(window.__rd.on===2?(document.getElementById("dlg").open&&bigA.length>0):h.classList.contains("vtimg"))){ if(window.__rd.on===2&&!window.__rd.cd.length) window.__rd.cd=bigA.map(x=>x.effect.getTiming().duration); if(ot) window.__rd.ot.push([getComputedStyle(ot).borderRadius,getComputedStyle(ot.querySelector("img")).borderRadius]); window.__rd.vt.push([window.__rd.on,getComputedStyle(b).borderRadius,getComputedStyle(im).borderRadius,getComputedStyle(big).borderRadius,new DOMMatrix(getComputedStyle(big).transform).a]);
              if(!window.__rd.dur.length){ const a=document.getAnimations().filter(x=>x.effect&&x.effect.pseudoElement==="::view-transition-group(elisn-card)"); if(a.length){ window.__rd.tim=a.map(x=>x.effect.getTiming().duration); window.__rd.dur=[getComputedStyle(h,"::view-transition-old(elisn-card)").animationDuration]; } } }
            if(!window.__rd.stop) requestAnimationFrame(f)};requestAnimationFrame(f)})()`);
        await 평가(`window.__rd.on=1;document.getElementById("vtprobe3").click()`);
        let 열림 = false; for (let i = 0; i < 100 && !열림; i++) { 열림 = await 평가(`document.getElementById("dlg").open`); if (!열림) await 잠(10); }
        확인(열림, "[그림 모서리] 그림 창이 안 열림(검사 전제)");
        await 잠(2000);
        await 평가(`window.__rd.on=2;document.getElementById("dlgbox").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:"touch"}));document.getElementById("dlgbox").click()`);
        await 잠(1500);
        const 끝 = await 평가(`(()=>{window.__rd.stop=true;const b=document.getElementById("vtprobe3");return{cd:window.__rd.cd,ot:window.__rd.ot,vtsrc:document.querySelectorAll(".vtsrc").length,vt:window.__rd.vt,dur:window.__rd.dur,tim:window.__rd.tim,열림:document.getElementById("dlg").open,vtimg:document.documentElement.classList.contains("vtimg"),b:getComputedStyle(b).borderRadius,i:getComputedStyle(b.querySelector("img")).borderRadius}})()`);
        확인(!끝.열림, "[그림 모서리] 창이 안 닫힘");
        for (const 단계 of [1, 2]) {
          const 줄 = 끝.vt.filter(v => v[0] === 단계);
          const 이름 = 단계 === 1 ? "열 때" : "닫을 때";
          확인(줄.length >= 3, `[그림 모서리] ${이름} 전환 중 장면을 못 모음(${줄.length}장)`);
          // 열 때: 작은 그림은 원래 모서리 그대로(미리 각지게 만들면 찍히기 전에 툭 펴져 보인다), 큰 그림만 0. 닫을 때는 아래에서 따로 본다
          const 바람 = [처음.b, 처음.i, "0px"];
          if (단계 === 2) {
            // 닫을 때: 작은 그림은 평소 모서리 그대로, 큰 그림은 화면에 보이는 둥글기(borderRadius × scale)가 0 에서 작은 그림 둥글기(단추·img 중 큰 값)로 간다
            const 목표 = Math.max(parseFloat(처음.b) || 0, parseFloat(처음.i) || 0), 화면 = v => (parseFloat(v[3]) || 0) * v[4];
            const 틀림 = 줄.filter(v => v[1] !== 처음.b || v[2] !== 처음.i);
            확인(줄.length > 0 && 틀림.length === 0, `[그림 모서리] ${이름} 작은 그림 모서리가 평소(${처음.b}/${처음.i})와 다름(단추/img/큰 그림/scale): ` + JSON.stringify(틀림.slice(0, 2)));
            if (줄.length) {
              확인(Math.abs(화면(줄[0])) <= 1, `[그림 모서리] ${이름} 첫 장면 큰 그림 화면상 둥글기가 0 이 아님: ` + 화면(줄[0]).toFixed(1) + "px");
              확인(Math.abs(화면(줄[줄.length - 1]) - 목표) <= 1, `[그림 모서리] ${이름} 마지막 장면 큰 그림 화면상 둥글기가 작은 그림(${목표}px)과 다름: ` + 화면(줄[줄.length - 1]).toFixed(1) + "px");
            }
            확인(끝.cd.length > 0 && 끝.cd.every(t => t === 250), "[그림 모서리] 그림 닫기 애니메이션 시간이 250ms 가 아님: " + JSON.stringify(끝.cd));
            continue;
          }
          const 틀림 = 줄.filter(v => v[1] !== 바람[0] || v[2] !== 바람[1] || v[3] !== 바람[2]);
          확인(줄.length > 0 && 틀림.length === 0, `[그림 모서리] ${이름} 전환 중 모서리가 바람(${바람.join("/")})과 다름(단추/img/큰 그림): ` + JSON.stringify(틀림.slice(0, 2)));
        }
        확인(끝.b === 처음.b && 끝.i === 처음.i && !끝.vtimg, "[그림 모서리] 닫힌 뒤 작은 그림 모서리가 원래대로 안 돌아옴: " + JSON.stringify({ 처음, 끝: { b: 끝.b, i: 끝.i, vtimg: 끝.vtimg } }));
        if (다른) 확인(끝.ot.length > 0 && 끝.ot.every(v => v[0] === 다른.b && v[1] === 다른.i), "[그림 모서리] 누르지 않은 그림 모서리가 전환 중 바뀜: " + JSON.stringify({ 평소: 다른, 장면: 끝.ot.length, 다름: 끝.ot.filter(v => v[0] !== 다른.b || v[1] !== 다른.i).slice(0, 2) }));
        확인(끝.vtsrc === 0, "[그림 모서리] 끝난 뒤 vtsrc 가 남음: " + 끝.vtsrc + "개");
        확인(끝.tim.length > 0 && 끝.tim.every(t => t === 250), "[그림 모서리] 그림 전환 그룹 애니메이션 시간이 250ms 가 아님: " + JSON.stringify(끝.tim));
        확인(끝.dur.length > 0 && 끝.dur[0] === "0.25s", "[그림 모서리] 그림 전환 CSS 시간이 0.25s 가 아님: " + JSON.stringify(끝.dur));
        const 일반 = await 평가(`(async()=>{const h=document.documentElement;h.classList.remove("vtimg");const t=document.startViewTransition(()=>{});await t.ready;const g=getComputedStyle(h,"::view-transition-group(root)").animationDuration,c=getComputedStyle(h,"::view-transition-old(elisn-card)").animationDuration;t.skipTransition();return{g,c}})()`);
        확인(일반.g === "0.2s", "[그림 모서리] 일반 창 전환 시간이 0.2s 가 아님: " + JSON.stringify(일반));
      }
    } catch (e) { 실패.push("[그림 모서리] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 첫 화면 안내 (2026-11-13): 거름이 없으면 카드 0장 + 안내 한 줄; 검색하면 카드가 뜨고, 지우면 다시 안내 줄
    if (await 내몫("첫안내")) try {
      await 새로(); await 잠(900);
      const 위치 = () => 평가(`(()=>{const m=document.querySelector("#out .firstmsg"),f=document.querySelector("#out .endfb"),mr=m&&m.getBoundingClientRect(),fr=f&&f.getBoundingClientRect();return{cards:document.querySelectorAll("#out .list>article").length,msg:m?m.textContent.trim():null,msgShown:!!mr&&mr.height>0&&getComputedStyle(m).visibility!=="hidden",fb:!!fr,gap:fr&&mr?Math.round(fr.top-mr.bottom):null,topics:!!document.querySelector("#out .topics")}})()`);
      const 첫 = await 위치();
      확인(첫.cards === 0 && 첫.msgShown && 첫.msg === "검색하거나 위 주제를 눌러 조항을 찾아보세요.", "[첫 화면 안내] 거름 없는 첫 화면에 카드가 있거나 안내 한 줄이 안 보임: " + JSON.stringify(첫));
      확인(첫.topics && 첫.fb && 첫.gap >= 0, "[첫 화면 안내] 주제 단추·아래 의견 남기기 줄이 없거나 안내 줄과 겹침: " + JSON.stringify(첫));
      await 검색("완충기"); await 잠(900);
      const 뒤 = await 위치();
      확인(뒤.cards > 0 && !뒤.msg, "[첫 화면 안내] 검색하면 카드가 떠야 하고 안내 줄이 사라져야 함: " + JSON.stringify(뒤));
      await 평가(`(()=>{const e=document.querySelector("#q");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(1200); // 지우기(엔터는 빈 칸에서 추천어를 고르므로 치지 않는다)
      const 다시 = await 위치();
      확인(다시.cards === 0 && 다시.msgShown, "[첫 화면 안내] 검색을 지우면 카드가 사라지고 안내 줄로 돌아와야 함: " + JSON.stringify(다시));
      // 주소에 검색어가 있으면 처음부터 카드가 나온다
      await 보내기("Page.navigate", { url: 주소 + "?q=" + encodeURIComponent("완충기") }); await 잠(2500);
      for (let i = 0; i < 60 && !await 평가(`!!document.querySelector("#out article")`); i++) await 잠(250);
      const 주소시작 = await 위치();
      확인(주소시작.cards > 0 && !주소시작.msg, "[첫 화면 안내] ?q= 주소는 처음부터 카드가 나와야 함: " + JSON.stringify(주소시작));
    } catch (e) { 실패.push("[첫 화면 안내] " + e.message.split(String.fromCharCode(10))[0]); } 
    // 날짜 안내 (2026-12-08): 날짜를 넣으라는 말은 날짜 칸 아래 한 곳뿐이고, 결과 줄은 "모든 시기 보는 중"만 말한다. 날짜를 넣으면 둘 다 사라진다
    if (await 내몫("날짜안내")) try {
      await 새로(); await 검색("상승과속");
      const 읽기 = () => 평가(`(()=>{const m=document.querySelector("#dmsg"),r=document.querySelector(".resline");return{msg:m&&!m.hidden?m.textContent.trim():"",hint:!!m&&m.classList.contains("hint"),줄:r?r.textContent:""}})()`);
      const 빈 = await 읽기();
      확인(빈.msg === "날짜를 넣으면 그날 적용되는 기준만 보여요." && 빈.hint, "[날짜 안내] 날짜 칸이 비면 그 아래에 흐린 안내가 있어야 함: " + JSON.stringify(빈));
      확인(빈.줄.includes("모든 시기 보는 중 · 지금 기준 먼저") && !/날짜를 넣|기준적용일/.test(빈.줄), "[날짜 안내] 결과 줄은 「모든 시기 보는 중 · 지금 기준 먼저」만 말하고 날짜 넣으라는 말은 없어야 함: " + JSON.stringify(빈.줄));
      await 평가(`(()=>{const e=document.querySelector("#d");e.value="2024.1.1";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1500);
      const 넣음 = await 읽기();
      확인(넣음.msg !== "날짜를 넣으면 그날 적용되는 기준만 보여요." && !넣음.줄.includes("모든 시기 보는 중"), "[날짜 안내] 날짜를 넣으면 안내와 「모든 시기 보는 중」이 사라져야 함: " + JSON.stringify(넣음));
    } catch (e) { 실패.push("[날짜 안내] " + e.message.split(String.fromCharCode(10))[0]); }
    // 항목으로 찾기 (2026-11-08): 접기 단추·펼침 상자 없이 첫 화면에 부위 카드와 낱말 단추가 바로 보이고, 폰 1칸·PC 3칸 이상(실제 보이는 줄 수, lab은 벽돌 쌓기 2026-11-23), 낱말을 누르면 그 말로 검색된다
    if (await 내몫("항목찾기")) try {
      for (const [너비, 모바일, 칸수] of [[390, true, 1], [1280, false, 3]]) {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: 너비, height: 844, deviceScaleFactor: 1, mobile: 모바일 });
        await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500);
        const 판 = await 평가(`(()=>{const t=document.querySelector("#out .topics"); if(!t) return null; const cs=[...t.querySelectorAll(".tcard")], b=t.querySelector("[data-topic]"), r=b&&b.getBoundingClientRect(); return{details:!!document.querySelector("#out details.topics"),fold:!!t.querySelector("[data-tfold],summary,.chev"),cards:cs.length,cols:new Set(cs.filter(c=>!c.classList.contains("wide")).map(c=>Math.round(c.getBoundingClientRect().left))).size,btn:!!b,shown:!!r&&r.width>0&&r.height>0,over:cs.some(c=>c.scrollWidth>c.clientWidth+1),title:t.querySelector("h2").innerText}})()`);
        확인(!!판, `[항목으로 찾기 카드] ${너비}폭 첫 화면에 항목으로 찾기가 없음`); if (!판) continue;
        확인(!판.details && !판.fold, `[항목으로 찾기 카드] ${너비}폭 접기·펼침 요소가 남음: ` + JSON.stringify(판));
        확인(판.cards >= 5 && 판.btn && 판.shown && !판.over, `[항목으로 찾기 카드] ${너비}폭 낱말 단추가 바로 안 보이거나 카드를 넘침: ` + JSON.stringify(판));
        { const 어긋 = await 평가(`[...document.querySelectorAll("#out .topics .tcard")].map(c=>[...c.querySelectorAll(".qd")].map(b=>b.dataset.topic)).filter(w=>w.some((x,i)=>i&&w[i-1].localeCompare(x,"ko")>0)).map(w=>w.join("·"))`); 확인(Array.isArray(어긋) && !어긋.length, `[항목으로 찾기 카드] ${너비}폭 묶음 안 낱말이 가나다순이 아님: ` + JSON.stringify(어긋)); }
        확인((모바일 ? 판.cols === 칸수 : 판.cols >= 칸수) && /항목으로 찾기/.test(판.title), `[항목으로 찾기 카드] ${너비}폭 칸 수 ${판.cols}(${모바일 ? "" : "최소 "}${칸수}여야 함)·제목 ${판.title}`);
        if (너비 === 1280) {
          const 낱 = await 평가(`document.querySelector("#out [data-topic]").dataset.topic`);
          await 누르기("#out [data-topic]"); await 잠(600);
          const 뒤 = await 평가(`({q:document.querySelector("#q").value,n:document.querySelectorAll("#out .list>article").length,t:!!document.querySelector("#out .topics")})`);
          확인(뒤.q === 낱 && 뒤.n > 0 && !뒤.t, `[항목으로 찾기 카드] 낱말 "${낱}"을 눌렀는데 검색이 안 됨: ` + JSON.stringify(뒤));
        }
      }
    } catch (e) { 실패.push("[항목으로 찾기 카드] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 접힌 항목 패널·건수 줄·발표 연도 단추 (2026-11-14)
    if (await 내몫("접힌패널")) try {
      await 새로(); await 누르기('[data-kind="elev"]'); await 목록띄움();
      for (let i = 0; i < 40 && !await 평가(`!!document.querySelector("#out .list>article")`); i++) await 잠(250);
      for (let i = 0; i < 60 && await 평가(`!!document.querySelector("#out .more, #out [data-more]")`); i++) { await 평가(`(document.querySelector("#out .more, #out [data-more]")).click()`); await 잠(150); }
      const 접 = await 평가(`(()=>{const t=document.querySelector("#out details.tfold"),h=document.querySelector("#out .cardhead"),c=document.querySelector("#out .list>article"),p=t&&t.querySelector(".topics");return{t:!!t,open:t&&t.open,p:!!p,h:h&&h.textContent,n:document.querySelectorAll("#out .cardhead+.list>article").length,위:!!(t&&h&&c&&(t.compareDocumentPosition(h)&4)&&(h.compareDocumentPosition(c)&4))}})()`);
      확인(접.t && !접.open && 접.p, "[접힌 패널] 날짜를 넣었는데 항목으로 찾기가 접혀 있지 않음: " + JSON.stringify(접));
      확인(접.h && +접.h.replace(/\D/g, "") === 접.n && 접.위, "[접힌 패널] 건수 줄의 숫자가 카드 수와 다르거나 위치가 틀림: " + JSON.stringify(접));
      await 평가(`(()=>{const e=document.querySelector("#d");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(600);
      const 홈 = await 평가(`({t:!!document.querySelector("#out details.tfold"),p:!!document.querySelector("#out .topics"),h:!!document.querySelector("#out .cardhead")})`);
      확인(!홈.t && 홈.p && !홈.h, "[접힌 패널] 날짜를 지운 첫 화면이 펼친 패널이 아님: " + JSON.stringify(홈));
      await 새로(); await 누르기('[data-kind="elev"]'); await 표준화로(); await 잠(800);
      const 숨 = await 평가(`(()=>{const v=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"};return{d:v(document.querySelector("#d")),y:v(document.querySelector("#yrs")),합:[...document.querySelectorAll("#yrbtns [data-yr]")].filter(b=>b.dataset.yr).reduce((a,b)=>a+ +b.querySelector(".tn").textContent,0),전체:+document.querySelector('#yrbtns [data-yr=""] .tn').textContent}})()`);
      확인(숨.d && 숨.y, "[발표 연도] 표준화에서 날짜 칸이나 연도 줄이 기대와 다름: " + JSON.stringify(숨));
      const 엘표 = JSON.parse(fs.readFileSync(path.join(폴더, "data/standardization.json"), "utf8")).standardization.filter(x => !x.kind).length; /* 그 사이트 자료의 엘리베이터 표준화 수에서 계산(카드를 더해도 안 깨지게, 2026-11-20) */
      확인(숨.합 === 숨.전체 && 숨.전체 >= 엘표 - 5 && 숨.전체 <= 엘표, `[발표 연도] 연도 단추 건수 합이 전체(이 사이트 엘리베이터 표준화 ${엘표}장 중 글·기간이 같은 것 몇 건 합침)와 다름: ` + JSON.stringify(숨));
      const 더 = async () => { for (let i = 0; i < 60 && await 평가(`!!document.querySelector("#out .more, #out [data-more]")`); i++) { await 평가(`(document.querySelector("#out .more, #out [data-more]")).click()`); await 잠(150); } };
      await 더();
      const 전 = await 평가(`({n:document.querySelectorAll("#out .cardhead+.list>article").length,h:(document.querySelector("#out .cardhead")||{}).textContent,첫:(document.querySelector("#out .list>article .pill.old")||{}).textContent})`);
      확인(전.n === 숨.전체 && (전.h || "").includes(String(숨.전체)), "[발표 연도] 전체 카드 수가 전체 단추와 다름: " + JSON.stringify(전));
      const 연 = await 평가(`(()=>{const b=[...document.querySelectorAll("#yrbtns [data-yr]")].filter(x=>/^\\d{4}$/.test(x.dataset.yr));return{y:b[0].dataset.yr,n:+b[0].querySelector(".tn").textContent,새:b.every((x,i)=>!i||x.dataset.yr<b[i-1].dataset.yr)}})()`);
      확인(연.새 && 연.y >= "2026", "[발표 연도] 연도 단추가 최신순이 아님: " + JSON.stringify(연));
      확인(/(\d{2})/.test(전.첫) && 2000 + +(전.첫.match(/(\d{2})년/) || [0, 연.y.slice(2)])[1] === +연.y, "[발표 연도] 전체의 첫 카드가 최신 연도가 아님: " + JSON.stringify({ 전, 연 }));
      // 검색어가 있으면 연도 단추 숫자도 그 검색 결과 안에서 센다: 건수 합 = 전체 = 결과 수, 0건인 연도는 (고른 연도가 아니면) 숨는다 (2026-11-18)
      { await 검색("완성검사"); await 더();
      const 찾 = await 평가(`(()=>{const v=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).display!=="none"};const b=[...document.querySelectorAll("#yrbtns [data-yr]")].filter(v);return{합:b.filter(x=>x.dataset.yr).reduce((s,x)=>s+ +x.querySelector(".tn").textContent,0),전체:+document.querySelector('#yrbtns [data-yr=""] .tn').textContent,빈:b.filter(x=>x.dataset.yr&&x.getAttribute("aria-checked")!=="true"&&+x.querySelector(".tn").textContent===0).length,카드:document.querySelectorAll("#out article").length,h:(document.querySelector("#out .cardhead")||{}).textContent}})()`);
      확인(찾.전체 > 0 && 찾.전체 < 숨.전체 && 찾.합 === 찾.전체 && 찾.카드 === 찾.전체 && 찾.빈 === 0, "[발표 연도] 검색 중에 연도 단추 숫자가 검색 결과와 다르거나 0건 연도가 보임: " + JSON.stringify({ 찾, 숨 }));
      await 검색("승강장 문"); await 더(); // 두 낱말: 일부만 맞는 조항은 연도 수에 안 셈 (2026-11-20)
      const 두 = await 평가(`(()=>{const b=[...document.querySelectorAll("#yrbtns [data-yr]")].filter(x=>x.dataset.yr&&getComputedStyle(x).display!=="none");return{합:b.reduce((s,x)=>s+ +x.querySelector(".tn").textContent,0),전체:+document.querySelector('#yrbtns [data-yr=""] .tn').textContent,카드:+((document.querySelector("#status").textContent.match(/결과 ([0-9,]+)건/)||[])[1]||"0").replace(/,/g,"")}})()`);
      확인(두.전체 > 0 && 두.합 === 두.전체 && 두.카드 === 두.전체, "[발표 연도] 두 낱말 검색에서 연도 전체 수가 결과 수와 다름: " + JSON.stringify(두));
      await 평가(`(()=>{const e=document.querySelector("#q");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(1200); await 더(); // 빈 칸에서 Enter 를 치면 예시 검색어가 채워지니 입력만 지운다
      const 풀 = await 평가(`+document.querySelector('#yrbtns [data-yr=""] .tn').textContent`);
      확인(풀 === 숨.전체, "[발표 연도] 검색어를 지우면 연도 단추가 전체로 돌아와야 함: " + JSON.stringify({ 풀, 숨 })); }
      await 누르기(`#yrbtns [data-yr="${연.y}"]`); await 잠(600); await 더();
      const 한 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out .cardhead+.list>article")];return{n:a.length,h:(document.querySelector("#out .cardhead")||{}).textContent,u:location.search}})()`);
      확인(한.n === 연.n && 한.h.includes(String(연.n)) && 한.u.includes("y=" + 연.y), `[발표 연도] ${연.y} 단추(${연.n})와 카드 수가 다름: ` + JSON.stringify(한));
      await 검사기준으로(); await 잠(500); // 검사기준으로 돌아온다
      const 복 = await 평가(`(()=>{const v=e=>{if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).display!=="none"};return{d:v(document.querySelector("#d")),y:v(document.querySelector("#yrs"))}})()`);
      확인(복.d && !복.y, "[발표 연도] 검사기준으로 돌아오면 날짜 칸이 보이고 연도 줄은 숨어야 함: " + JSON.stringify(복));
    } catch (e) { 실패.push("[접힌 패널·발표 연도] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Page.navigate", { url: 주소 + "?src=c" }); await 잠(1500); } // 화면이 기억한 표준화 상태가 다음 검사로 새지 않게
    // 말풍선 여백 (2026-11-08): 글이 꺾여도 상자 오른쪽에 빈 자리가 안 남는다 — 폰 390·PC 1280 에서 세 가지 말풍선의 글 왼쪽·오른쪽 여백 차가 2px 안이고 상자는 화면 안
    if (await 내몫("말풍선여백")) try {
      for (const [너비, 모바일] of [[390, true], [1280, false]]) {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: 너비, height: 844, deviceScaleFactor: 1, mobile: 모바일 });
        await 새로(); await 누르기('[data-kind="elev"]');
        await 평가(`(()=>{const e=document.querySelector("#d");e.value="20170128";e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))})()`); await 잠(1000); await 검색("제동"); await 잠(1000);
        for (const 종 of ["hit", "old", "rev"]) {
          await 평가(`(()=>{const x=document.querySelector("#dateBanner .tile.ex"),on=x&&x.classList.contains("on"); if(x&&on!==(${JSON.stringify(종)}==="old")) x.click()})()`); await 잠(500); // 랩(2026-12-04): 지난 조항(old)은 「적용 안 됨」 칸을 눌러야 나옴
          const 값 = await 평가(`(()=>{const p=document.querySelector("#out .pill.${종}.tip"); if(!p) return null; p.scrollIntoView({block:"center"}); return 1})()`);
          확인(값 === 1, `[말풍선 여백] ${너비}폭에 ${종} 표시가 없음(검사 전제)`); if (값 !== 1) continue;
          await 잠(300); await 평가(`document.querySelector("#out .pill.${종}.tip").click()`); await 잠(300);
          const 상 = await 평가(`(()=>{const b=document.querySelector(".tipbox"); if(!b) return null; const r=b.getBoundingClientRect(), g=document.createRange(); g.selectNodeContents(b); const t=g.getBoundingClientRect(); return{왼:t.left-r.left,오:r.right-t.right,l:r.left,r:r.right,t:r.top,b:r.bottom,vw:document.documentElement.clientWidth,vh:innerHeight,줄:g.getClientRects().length}})()`);
          확인(!!상, `[말풍선 여백] ${너비}폭 ${종} 말풍선이 안 뜸`); if (!상) continue;
          확인(Math.abs(상.왼 - 상.오) <= 2, `[말풍선 여백] ${너비}폭 ${종}: 글 왼쪽 여백 ${상.왼.toFixed(1)}px, 오른쪽 ${상.오.toFixed(1)}px (차 2px 이내여야 함)`);
          확인(상.l >= 0 && 상.r <= 상.vw && 상.t >= 0 && 상.b <= 상.vh, `[말풍선 여백] ${너비}폭 ${종} 말풍선이 화면 밖: ` + JSON.stringify(상));
          await 평가(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))`); await 잠(100);
        }
      }
    } catch (e) { 실패.push("[말풍선 여백] " + e.message.split(String.fromCharCode(10))[0]); } finally { await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); }
    // 한 글자 단위 검색 (2026-10-25): "㎜" 로 찾아도 "mm" 카드가 나오고, 카드 글에는 ㎜ 가 없다
    if (await 내몫("단위")) try {
      await 새로(); await 검색("㎜");
      const 글 = await 평가(`[...document.querySelectorAll("#out .list>article")].map(e=>e.innerText).join(" ")`), 건수 = await 평가(`document.querySelectorAll("#out .list>article").length`);
      확인(건수 > 0 && /mm/.test(글), `[단위 검색] ㎜ 로 찾았는데 mm 카드가 안 나옴(${건수}건)`); 확인(!/[㎀-㏿]/.test(글), "[단위 검색] 카드 글에 한 글자 단위 문자가 보임");
    } catch (e) { 실패.push("[단위 검색] " + e.message.split(String.fromCharCode(10))[0]); }
    // 제곱·세제곱 검색 (2026-11-13): "v2"·"m2"·"m3" 로 쳐도 "v²"·"m²"·"m³" 카드가 나온다. 숫자만인 검색어(조항 번호)는 ² 를 찾지 않는다
    if (await 내몫("제곱")) try {
      const 찾기 = async q => { await 새로(); await 검색(q); return 평가(`JSON.stringify({n:document.querySelectorAll("#out .list>article").length,글:[...document.querySelectorAll("#out .list>article")].map(e=>e.innerText).join(" "),mark:[...document.querySelectorAll("#out .list>article mark")].map(m=>m.textContent)})`).then(JSON.parse); };
      const 평 = await 찾기("0.135v2"), 제 = await 찾기("0.135v²"), 번 = await 찾기("12.2");
      console.log(`[제곱 검색] 0.135v2=${평.n} · 0.135v²=${제.n} · 12.2=${번.n}`);
      확인(평.n > 0 && /0\.135\s?v²/.test(평.글), `[제곱 검색] 0.135v2 로 0.135v² 카드가 안 나옴(${평.n}건)`);
      확인(평.n === 제.n, `[제곱 검색] v2 와 v² 의 결과 수가 다름: ${평.n} / ${제.n}`);
      확인(번.n > 0 && 번.mark.length > 0 && 번.mark.every(m => !/[²³]/.test(m)), `[제곱 검색] 숫자만인 검색어 12.2 가 ² 를 찾거나 결과가 없음(${번.n}건)`);
    } catch (e) { 실패.push("[제곱 검색] " + e.message.split(String.fromCharCode(10))[0]); }
    // 표준화 자료 합치기 (2026-11-15, 2026-11-16 운영에도 올림): 전환 단추 없이, 검색하면 맞는 표준화 자료가 맨 위에, 첫 화면엔 최신 표준화 자료 단추
    if (await 내몫("합치기")) try {
      const 원자료 = JSON.parse(fs.readFileSync(path.join(폴더, "data/standardization.json"), "utf8")).standardization;
      const 키 = f => { let m, b = null; const re = /(?:^|\D)(\d{2})년\s*제?\s*(\d+)\s*차/g; while (m = re.exec(String(f || ""))) { const k = [2000 + +m[1], +m[2]]; if (!b || k[0] > b[0] || k[0] === b[0] && k[1] > b[1]) b = k; } return b; };
      const 같은글키 = x => ((x.text || "").replace(/\s+/g, "")) + "|" + x.from + "|" + x.to;
      const 봄 = `const v=e=>{if(!e)return false;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"};`;
      const 묶음 = () => 평가(`(()=>{${봄}const h=document.querySelector("#out .sxh h2");return{있음:!!document.querySelector("#out .sx"),머리:h?h.textContent:"",수:+((h?h.textContent:(document.querySelector("#out .sxall")||{}).textContent||"").match(/(\\d+)건/)||[0,-1])[1],줄:[...document.querySelectorAll("#out .sxb")].map(b=>({열:b.getAttribute("aria-expanded"),보임:v(b.nextElementSibling),글:b.textContent})),모두:(document.querySelector("#out .sxall")||{}).textContent||"",조항:document.querySelectorAll("#out .list>article").length,없음:!!document.querySelector("#out .empty-msg")}})()`);
      const 표준화화면 = () => 평가(`(()=>{const t=document.querySelector("#stdgo"),s=document.querySelector("#status");return{위:!!t&&!t.hidden&&t.getAttribute("aria-pressed")==="true",q:document.querySelector("#q").value,전체:+(((s&&s.textContent.match(/(\\d[\\d,]*)\\s*건/))||[0,"0"])[1].replace(/,/g,"")),카드:document.querySelectorAll("#out .list>article").length,쌓음:!!(history.state&&history.state.std===1)}})()`); // history.length는 50칸에서 멈추므로 쓰지 않는다
      await 새로();
      // 1) 전환 단추가 화면에 없다
      확인(await 평가(`document.querySelectorAll("[data-src]").length`) === 0, "[표준화 합치기] data-src 전환 단추가 남아 있음");
      // 2) 검색 → 맞는 조항이 있으면 묶음·줄 없이 「표준화만」 단추에 건수만(표준화 화면의 같은 검색어 건수). 검색어가 없으면 숫자 없음 (2026-11-15 한 줄 「표준화 자료 N건 보기」 → 단추의 숫자)
      const 단추수 = () => 평가(`(()=>{const c=document.querySelector("#stdcnt");return !c||c.hidden||!c.getClientRects().length?-1:+((c.textContent.match(/^ · (\\d+)$/)||[0,-2])[1])})()`);
      확인(await 단추수() === -1, "[표준화 합치기] 검색어가 없는데 표준화 단추에 숫자가 보임");
      await 검색("승강로"); const 가 = await 묶음(); 가.수 = await 단추수();
      확인(!가.있음 && 가.수 > 2 && 가.조항 > 0, "[표준화 합치기] 검색했을 때 표준화 묶음이 남아 있거나 단추에 건수가 없음: " + JSON.stringify(가));
      // 3) 단추를 누르면 → 표준화 화면(검색어 유지, 건수 같음, 단추 숫자는 사라짐) → 뒤로가기 → 검사기준(검색어 유지, 숫자 다시)
      const 기록앞 = (await 표준화화면()).쌓음; await 누르기("#stdgo"); await 잠(500); const 다 = await 표준화화면();
      확인(다.위 && 다.q === "승강로" && 다.전체 === 가.수 && 다.쌓음 && !기록앞 && await 단추수() === -1, `[표준화 합치기] 단추를 누른 뒤 표준화 화면이 아니거나 건수·검색어·기록이 다름(단추 ${가.수}건): ` + JSON.stringify(다));
      await 평가(`history.back()`); await 잠(800); const 라 = await 표준화화면(); const 라수 = await 단추수();
      확인(!라.위 && 라.q === "승강로" && 라수 === 가.수, "[표준화 합치기] 뒤로가기가 검색어를 지키며 검사기준으로 돌아오지 않음: " + JSON.stringify({ 라, 라수 }));
      // 표준화 자료 끄기 (기록을 쌓은 경우): 뒤로가기와 같음
      await 누르기("#stdgo"); await 잠(500); await 누르기("#stdgo"); await 잠(800); const 마 = await 표준화화면();
      확인(!마.위 && 마.q === "승강로" && await 단추수() === 가.수, "[표준화 합치기] 표준화 자료 끄기 가 검사기준·검색어로 돌려보내지 않음: " + JSON.stringify(마));
      // 불합격만을 켜면 표준화 건수는 숨는다(숫자는 한 번에 하나)
      await 누르기("#failonly"); await 잠(500); 확인(await 단추수() === -1, "[표준화 합치기] 불합격만을 켰는데 표준화 단추에 숫자가 남음"); await 누르기("#failonly"); await 잠(300);
      // 옛 공유 주소(src=s)로 바로 들어오면: 표준화 자료 끄기 는 화면만 바꾼다(앱 밖으로 나가지 않음)
      await 보내기("Page.navigate", { url: 주소 + "?src=s" }); await 잠(2500);
      for (let i = 0; i < 40 && !await 평가(`!!document.querySelector("#out article")`); i++) await 잠(250);
      const 옛앞 = await 평가(`({s:document.querySelector("#stdgo").getAttribute("aria-pressed")==="true",h:history.length})`);
      await 누르기("#stdgo"); await 잠(600); const 옛뒤 = await 평가(`({s:document.querySelector("#stdgo").getAttribute("aria-pressed")==="true",h:history.length,u:location.href})`);
      확인(옛앞.s && !옛뒤.s && 옛뒤.h === 옛앞.h && 옛뒤.u.startsWith(주소), "[표준화 합치기] 옛 주소(src=s)에서 표준화 자료 끄기 가 화면만 바꾸지 않음: " + JSON.stringify({ 옛앞, 옛뒤 }));
      // 4) 조항 0건인데 표준화 자료가 있는 검색어: 5줄 이하, 첫 줄 펼침 (랩은 2026-12-25부터 "없어요" 안내보다 위. 차례는 검색동의어검사가 본다)
      await 새로(); await 검색("캠"); const 사 = await 묶음();
      const 캠수 = 원자료.filter(x => /캠/.test([x.title, x.keyword, x.label, x.text].join(" "))).filter((x, i, a) => a.findIndex(y => 같은글키(y) === 같은글키(x)) === i).length;
      확인(사.없음 && 사.조항 === 0 && 사.있음 && 사.줄.length >= 1 && 사.줄.length <= 5 && 사.줄[0].열 === "true" && 사.줄[0].보임 && 사.줄.slice(1).every(r => r.열 === "false") && /^표준화 자료에는 \d+건 있어요$/.test(사.머리), "[표준화 합치기] 조항 0건 검색의 표준화 자료 묶음이 다름: " + JSON.stringify(사));
      확인(사.수 === 사.줄.length && 사.수 >= 1 && 사.수 <= 캠수, `[표준화 합치기] '캠' 건수가 자료와 다름(화면 ${사.수} · 자료 안 '캠' 글자 ${캠수})`);
      // 4-2) 회색 위 회색: 펼친 표준화 카드와 그 안 칩·단추가 바로 뒤 바탕과 같은 색이면 안 보인다(칩 2026-11-22, 카드 2026-11-23 두 번 고침 → 시험으로 막음)
      for (const 어둡게 of [false, true]) {
        await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: 어둡게 ? "dark" : "light" }] }); await 잠(300);
        const 묻힘 = JSON.parse(await 평가(`(()=>{const 색=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;if(c&&!/^rgba\\([^)]*, 0\\)$|^transparent$/.test(c))return c}return "rgb(255, 255, 255)"};const a=[...document.querySelectorAll(".sx .rel article")].find(x=>x.offsetHeight);if(!a)return JSON.stringify(["펼친 카드 없음"]);const 나쁨=[];for(const e of [a,...a.querySelectorAll(".chipbtn,.pill,.fbico")]){if(!e.offsetHeight)continue;const 나=getComputedStyle(e).backgroundColor;if(/^rgba\\([^)]*, 0\\)$|^transparent$/.test(나))continue;if(나===색(e.parentElement)&&getComputedStyle(e).borderStyle==="none")나쁨.push((e.className||e.tagName)+" "+나)}if(색(a)===색(a.parentElement))나쁨.push("카드 "+색(a));return JSON.stringify([...new Set(나쁨)])})()`));
        확인(묻힘.length === 0, `[표준화 합치기] ${어둡게 ? "어두운" : "밝은"} 화면에서 펼친 표준화 카드·칩이 뒤 바탕과 같은 색이라 안 보임: ` + 묻힘.join(" / "));
      }
      await 보내기("Emulation.setEmulatedMedia", { media: "", features: [{ name: "prefers-color-scheme", value: "light" }] });
      console.log(`[표준화 합치기] 2) '승강로' 묶음 ${가.수}건 · 4) '캠' 조항 ${사.조항}건·표준화 ${사.수}건`);
      // 5) 단추 줄의 「표준화 자료」: 글은 그것뿐(회차·건수 없음), 「항목으로 찾기」 쪽에는 단추가 없고, 누르면 표준화 화면, 표준화 자료 끄기 가 돌아옴
      await 새로(); const 단추 = JSON.parse(await 평가(`JSON.stringify([...document.querySelectorAll(".stdgo")].filter(b=>b.getClientRects().length).map(b=>b.textContent))`));
      const 기대 = "표준화 자료만";
      확인(단추.length === 1 && 단추[0] === 기대 && await 평가(`!!document.querySelector(".row2 #stdgo")&&!document.querySelector("#out .stdgo")`), `[표준화 합치기] 단추 줄의 표준화 자료 단추가 다름: 화면 ${단추} · 기대 ${기대}`);
      console.log("[표준화 합치기] 5) 단추 줄 단추: " + 단추[0]);
      await 누르기(".stdgo"); const 육 = await 표준화화면(); 확인(육.위 && 육.q === "" && 육.카드 > 0, "[표준화 합치기] 첫 화면 단추가 표준화 화면(검색어 없음)을 열지 않음: " + JSON.stringify(육));
      await 누르기("#stdgo"); await 잠(500); 확인(!(await 표준화화면()).위 && await 평가(`!document.querySelector("#stdgo").hidden`), "[표준화 합치기] 표준화 자료 끄기 뒤 첫 화면이 아님");
      // 폰(360·375): 거르기 단추 줄(☆ · 불합격만 · 표준화만 · 공유 · 의견)이 한 줄 — 불합격만을 켜 숫자가 붙어도
      for (const w of [360, 375]) {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: 844, deviceScaleFactor: 1, mobile: true }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); await 새로(); // 터치를 켜야 폰으로 판별(.mob)돼 인쇄 단추가 빠진다
        const 줄 = () => 평가(`JSON.stringify([...new Set([...document.querySelectorAll(".row2 button")].filter(b=>b.getClientRects().length).map(b=>Math.round(b.getBoundingClientRect().top)))])`);
        const 끔 = await 줄(); await 누르기("#failonly"); await 잠(500); const 켬 = await 줄(); await 누르기("#failonly"); await 잠(300);
        확인(await 평가(`document.documentElement.classList.contains("mob")`), `[표준화 합치기] 폰 ${w}px 시험이 폰으로 판별되지 않음`);
        확인(JSON.parse(끔).length === 1 && JSON.parse(켬).length === 1, `[표준화 합치기] 폰 ${w}px 에서 거르기 단추 줄이 한 줄이 아님: 끔 ${끔} · 불합격만 켬 ${켬}`);
        await 검색("승강로"); const 찾음 = await 줄(), 찾수 = await 단추수(), 찾넘 = await 평가(`document.documentElement.scrollWidth-document.documentElement.clientWidth`);
        확인(찾수 > 2 && JSON.parse(찾음).length === 1 && 찾넘 <= 0, `[표준화 합치기] 폰 ${w}px 에서 검색해 표준화 단추에 숫자(${찾수})가 붙으면 한 줄이 아니거나 가로로 넘침: ${찾음} · 넘침 ${찾넘}`);
      }
      await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false }); await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }); await 새로();
      // 기준적용일을 넣어 패널이 접혀도 단추는 단추 줄에 그대로, 접힌 줄 안에는 없다
      await 목록띄움(); 확인(await 평가(`!document.querySelector("#stdgo").hidden&&!document.querySelector("#out details.tfold .stdgo")`), "[표준화 합치기] 기준적용일을 넣으면 표준화 자료 단추가 사라지거나 접힌 줄에 생김");
      // 7) 표준화 자료가 없는 종류: 단추도 묶음도 없음
      const 종류들 = await 평가(`[...document.querySelectorAll("[data-kind]")].map(b=>b.dataset.kind)`); let 없는종류 = null;
      for (const k of 종류들) { await 새로(); await 누르기(`[data-kind="${k}"]`); await 잠(800); if (await 평가(`document.querySelector("#stdgo").hidden`)) { 없는종류 = k; break; } }
      if (없는종류) { await 검색("승강로"); const 칠 = await 묶음(); 확인(!칠.있음 && await 단추수() === -1 && await 평가(`document.querySelector("#stdgo").hidden`),`[표준화 합치기] 표준화 자료가 없는 종류(${없는종류})에 묶음이 보임`); }
      console.log("[표준화 합치기] 7) 표준화 자료 없는 종류: " + (없는종류 || "없음(모든 종류에 자료가 있어 확인 못 함)"));
      await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500); // 고른 종류는 기억되므로 엘리베이터로 되돌려 놓는다
      // 6) 넘침: 폰 360 · PC 1280 에서 첫 화면 단추·묶음·펼친 카드·접힌 줄·표준화 화면 윗줄이 가로로 넘치지 않는다
      for (const [너비, 모바일] of [[360, true], [1280, false]]) {
        await 보내기("Emulation.setDeviceMetricsOverride", { width: 너비, height: 800, deviceScaleFactor: 1, mobile: 모바일 });
        const 넘침 = () => 평가(`(()=>{const W=document.documentElement.clientWidth;const bad=[...document.querySelectorAll("#stdgo,.row2,#out .sx,#out .sxb,#out .sxall,#out .sxr .rel,#out .thead,#out details.tfold>summary,#status")].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.right>W+0.5||r.left<-0.5}).map(e=>e.className||e.tagName);return{가로:document.documentElement.scrollWidth-W,bad}})()`);
        const 말 = `[표준화 합치기·${너비}px]`;
        const 새엘 = async () => { await 새로(); await 누르기('[data-kind="elev"]'); await 잠(500); }; // 고른 종류가 기억되므로 매번 엘리베이터로
        await 새엘(); let n = await 넘침(); 확인(n.가로 <= 0 && !n.bad.length, `${말} 첫 화면 가로 넘침: ` + JSON.stringify(n));
        await 목록띄움(); n = await 넘침(); 확인(n.가로 <= 0 && !n.bad.length, `${말} 접힌 패널 줄 가로 넘침: ` + JSON.stringify(n));
        await 새엘(); await 검색("승강로"); n = await 넘침(); 확인(n.가로 <= 0 && !n.bad.length, `${말} 검색해 단추에 건수가 붙은 화면 가로 넘침: ` + JSON.stringify(n));
        await 새엘(); await 검색("캠"); await 누르기("#out .sxb", 0); await 누르기("#out .sxb", 0); n = await 넘침(); 확인(n.가로 <= 0 && !n.bad.length, `${말} 조항 없음 묶음 가로 넘침: ` + JSON.stringify(n));
        await 새엘(); await 누르기(".stdgo"); n = await 넘침(); 확인(n.가로 <= 0 && !n.bad.length, `${말} 표준화 화면 윗줄 가로 넘침: ` + JSON.stringify(n));
        확인(await 평가(`(()=>{const b=document.querySelector("#stdgo");return b.getClientRects().length>0&&b.getAttribute("aria-pressed")==="true"})()`), `${말} 표준화 자료 단추가 켜진 채로 보이지 않음`);
        await 누르기("#stdgo"); // 표준화 화면은 주소(src=s)로 기억되므로 다음 폭 시험 전에 검사기준으로 돌려 놓는다
      }
      await 보내기("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    } catch (e) { 실패.push("[표준화 합치기] " + e.message.split(String.fromCharCode(10))[0]); }
    구역끝(); ws.close();
  } catch (e) { 실패.push(e.message.split("\n")[0]); }
  finally {
    profileKill(임시);
    서버?.close(); 서버?.closeAllConnections?.();
  }
  if (실패.length) { console.log(`인쇄검사 실패 ${실패.length}건\n` + 실패.map(x => " - " + x).join("\n")); process.exit(1); }
  console.log(`인쇄검사 통과: ${검사} · 건너뜀 ${건너뜀} (${LAB ? "lab" : "운영"})`);
  process.exit(0);
})();
