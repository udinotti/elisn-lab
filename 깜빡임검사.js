// 새로 고칠 때 버튼이 깜빡이는지 보는 검사 (.githooks/pre-commit). 처음 그린 화면(DOMContentLoaded)과 자료까지 그린 뒤 화면을 견줘 다르면 실패.
// 사용: node 깜빡임검사.js [lab폴더]  (기본 C:/dev/elisn-lab, 빌드: node 사이트만들기.js --lab)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("깜빡임검사 건너뜀: ego-lite 없음"); process.exit(0); }
const 대상 = ["#favonly", "#failonly", "#print", "#share", "#fbtool", "#dclear", "#qclear", "#stdgo"];
const 폰UA = "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36";
const PC_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36 Edg/129.0.0.0";
const 경우 = [["폰", 폰UA, 390, 844, true], ["PC", PC_UA, 1280, 900, false]].flatMap(([이름, ua, w, h, m]) => [[이름 + "·저장소 비움", ua, w, h, m, false], [이름 + "·즐겨찾기 1개", ua, w, h, m, true]]);

// 심는 기록기: '처음' = DOMContentLoaded 직후, '나중' = #out 에 article(또는 첫 화면 안내 줄)이 생기고 600ms 뒤
const 기록기 = `(()=>{const 대상=${JSON.stringify(대상)};
const 찍기=()=>대상.map(s=>{const e=document.querySelector(s);if(!e)return{s,없음:true};const c=getComputedStyle(e),r=e.getBoundingClientRect();
return{s,보임:c.display!=="none"&&c.visibility!=="hidden"&&!e.hidden,글:e.textContent.trim(),w:r.width,h:r.height,top:r.top+scrollY,left:r.left+scrollX}});
window.__찍기=찍기;document.addEventListener("DOMContentLoaded",()=>{window.__처음=찍기();
 const mo=new MutationObserver(()=>{if(document.querySelector("#out article, #out .firstmsg")){mo.disconnect();setTimeout(()=>{window.__나중=찍기()},600)}});mo.observe(document,{subtree:true,childList:true})});})()`;

const 글꼴주소 = ["*fonts.googleapis.com*", "*fonts.gstatic.com*"]; let 글꼴본 = 0;
const 비교 = (처음, 나중, 틈 = 0.5, 자리틈 = 틈) => 처음.flatMap((a, i) => {
  const b = 나중[i], s = a.s, 말 = [];
  if (!!a.없음 !== !!b.없음) return [`${s}: ${a.없음 ? "없다가 생김" : "있다가 사라짐"}`];
  if (a.없음) return [];
  if (a.보임 !== b.보임) 말.push(`${s}: ${a.보임 ? "보임 → 숨김" : "숨김 → 보임"}`);
  if (a.글 !== b.글) 말.push(`${s}: 글자 "${a.글}" → "${b.글}"`);
  for (const [k, 이름] of [["w", "폭"], ["h", "높이"], ["top", "위치 top"], ["left", "위치 left"]])
    if (Math.abs(a[k] - b[k]) > (이름.startsWith("위치") ? 자리틈 : 틈)) 말.push(`${s}: ${이름} ${a[k].toFixed(1)} → ${b[k].toFixed(1)}`);
  return 말;
});

const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "깜빡임검사-")); let 서버, 브라우저;
  const 실패 = [];
  try {
    서버 = http.createServer((req, res) => {
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => 서버.listen(0, "127.0.0.1", r));
    const 주소 = `http://127.0.0.1:${서버.address().port}/`, 디버그포트 = await 빈포트();
    브라우저 = spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
    let 쪽;
    for (let i = 0; i < 100 && !쪽; i++) { try { 쪽 = (await (await fetch(`http://127.0.0.1:${디버그포트}/json`)).json()).find(x => x.type === "page"); } catch { } if (!쪽) await 잠(200); }
    if (!쪽) throw new Error("ego-lite 에 연결하지 못함");
    const ws = new WebSocket(쪽.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const 대기 = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && 대기.has(m.id)) { 대기.get(m.id)(m); 대기.delete(m.id); } };
    const 보내기 = (method, params = {}) => new Promise((r, j) => { 대기.set(++id, m => m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result)); ws.send(JSON.stringify({ id, method, params })); });
    const 평가 = async x => (await 보내기("Runtime.evaluate", { expression: x, returnByValue: true })).result.value;
    await 보내기("Page.enable");
    // 화면은 글꼴을 기다리지 않는다(2026-12-25). PC가 바쁘면 두 번 재는 사이에 글꼴이 바뀌어 폭이 78.0→73.7로 달라져 헛실패했다 → 웹 글꼴을 막아 늘 같은 글꼴로 잰다(단추가 자료 때문에 바뀌는 것만 본다)
    await 보내기("Network.enable"); await 보내기("Network.setBlockedURLs", { urls: 글꼴주소 });
    await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: 기록기 });

    const 열기 = async () => { // 열고 '나중' 찍힐 때까지 기다림
      await 보내기("Page.navigate", { url: 주소 });
      for (let i = 0; i < 100; i++) { if (await 평가("!!window.__나중")) return; await 잠(100); }
      throw new Error("자료를 불러온 뒤 화면이 안 그려짐(10초)");
    };
    for (const [이름, ua, w, h, 폰, 즐겨찾기] of 경우) {
      try {
        await 보내기("Emulation.setUserAgentOverride", { userAgent: ua });
        await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: 폰 });
        await 보내기("Emulation.setTouchEmulationEnabled", { enabled: 폰 });
        await 보내기("Storage.clearDataForOrigin", { origin: 주소.slice(0, -1), storageTypes: "all" });
        if (즐겨찾기) { await 보내기("Page.navigate", { url: 주소 + "?q=완충기" }); for (let i = 0; i < 100 && !await 평가(`!!document.querySelector("#out article")`); i++) await 잠(100); if (!await 평가(`(()=>{const b=document.querySelector("#out article [data-act=fav]");if(b)b.click();return !!b})()`)) throw new Error("첫 카드의 즐겨찾기 버튼이 없음"); await 잠(300); }
        await 열기(); // 첫 번째(첫 다운로드)는 버림
        await 열기();
        const 말 = 비교(await 평가("window.__처음"), await 평가("window.__나중"));
        for (const m of 말) 실패.push(`[${이름}] ${m}`);
      } catch (e) { 실패.push(`[${이름}] ${e.message.split("\n")[0]}`); }
    }
    // 글꼴이 바뀔 때 단추가 밀리지 않는지(2026-12-25): 글꼴을 막고 잰 폭과 Noto 가 온 뒤의 폭을 견준다. 랩만(운영은 글꼴이 올 때까지 기다렸다 그린다). 인터넷이 안 되면 건너뛴다
    if (/media="print" onload/.test(fs.readFileSync(path.join(폴더, "index.html"), "utf8"))) for (const [이름, ua, w, h, 폰] of [경우[0], 경우[2]]) {
      try {
        await 보내기("Emulation.setUserAgentOverride", { userAgent: ua }); await 보내기("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: 폰 }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: 폰 });
        await 보내기("Storage.clearDataForOrigin", { origin: 주소.slice(0, -1), storageTypes: "all" });
        await 보내기("Network.setBlockedURLs", { urls: 글꼴주소 }); await 열기(); const 전 = await 평가("window.__나중");
        await 보내기("Network.setBlockedURLs", { urls: [] }); await 열기();
        let 옴 = false; for (let i = 0; i < 40 && !옴; i++) { 옴 = await 평가(`[...document.fonts].some(f=>/Noto Sans KR/.test(f.family)&&f.status==="loaded")&&document.fonts.status==="loaded"`); if (!옴) await 잠(100); }
        if (!옴) { console.log(`[${이름}] 글꼴 바뀜 건너뜀: Noto 를 4초 안에 못 받음`); continue; }
        await 잠(200); for (const m of 비교(전, await 평가("window.__찍기()"), 1, 2)) /* 위치는 앞 단추들의 1px 안쪽 차이가 쌓이므로 2px 까지 */ 실패.push(`[${이름}·글꼴 바뀜] ${m}`); 글꼴본++;
      } catch (e) { 실패.push(`[${이름}·글꼴 바뀜] ${e.message.split("\n")[0]}`); }
    }
    await 보내기("Network.setBlockedURLs", { urls: 글꼴주소 });
    // 홈 화면에 추가 버튼 눌렀을 때 안내 글: (헤드리스 ego-lite가 주는 설치 창은 비움)
    //  아이폰 '더 보기', 카카오톡 '세로 점 3개'. ☰ 메뉴를 열고 누르면 그 줄 아래 안내가 화면 안에 보여야 함(옛 화면은 맨 아래 칸)
    const 안내 = [["아이폰", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1", "더 보기"],
      ["카카오톡", 폰UA + " KAKAOTALK 2410130", "세로 점 3개"]];
    await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("beforeinstallprompt",e=>e.stopImmediatePropagation(),true)` });
    for (const [이름, ua, 글] of 안내) {
      try {
        await 보내기("Emulation.setUserAgentOverride", { userAgent: ua });
        await 열기();
        const r = await 평가(`(()=>{const b=document.querySelector("#install"),m=b.closest("#sidemenu");if(m)document.querySelector("#menubtn").click();const 숨음=b.hidden;b.click();const h=document.querySelector("#installhow"),r=h.getBoundingClientRect();return{how:h.textContent,숨음,보임:!m||r.height>0&&r.top>=0&&r.bottom<=innerHeight+1}})()`);
        if (!r.how.includes(글)) 실패.push(`[${이름}·설치 안내] 안내 글에 "${글}" 없음: ${r.how}`);
        if (r.숨음 || !r.보임) 실패.push(`[${이름}·설치 안내] ${r.숨음 ? "「홈 화면에 추가」 줄이 안 보임" : "누른 뒤 안내가 화면 밖에 있음"}`);
      } catch (e) { 실패.push(`[${이름}·설치 안내] ${e.message.split("\n")[0]}`); }
    }
    ws.close();
  } catch (e) { 실패.push(e.message.split("\n")[0]); }
  finally {
    profileKill(임시);
    서버?.close(); 서버?.closeAllConnections?.();
    await 잠(500); try { fs.rmSync(임시, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { } // 자기가 만든 임시 폴더만
  }
  if (실패.length) { console.log(`깜빡임검사 실패 ${실패.length}건\n` + 실패.map(x => " - " + x).join("\n")); process.exit(1); }
  console.log(`깜빡임검사 통과: 경우 ${경우.length} · 요소 ${대상.length} · 글꼴 바뀜 ${글꼴본}`);
  process.exit(0);
})();
