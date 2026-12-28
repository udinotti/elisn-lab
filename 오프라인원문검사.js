// 오프라인 원문 검사 (lab): 「원문」(표·부속서·별표 원문 창)을 한 번도 열지 않은 채 첫 화면만 띄워 둬도 서비스 워커가 data/refs.json 을 저장해 두는지,
// 그 뒤 서버를 끄고(인터넷 없음) 다시 열어도 원문 창이 실제로 열리는지 본다(페이지-lab/index.html 의 getImgs + 페이지-lab/sw.js). 오프라인원문검사.js 와 같은 방식(헤드리스 ego-lite + CDP, 프로필은 TEMP)
// 사용: node 오프라인원문검사.js [lab폴더]  (lab 사이트가 이미 만들어져 있어야 함: node 사이트만들기.js --lab)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("오프라인원문검사 건너뜀: ego-lite 없음"); process.exit(0); }
if (!fs.existsSync(path.join(폴더, "data/refs.json"))) { console.log("오프라인원문검사 건너뜀: data/refs.json 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "오프라인원문검사-")); let 내규있음 = false, 서버, 브라우저, 마지막 = "시작"; const 실패 = []; let 통과 = 0;
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`오프라인원문검사 실패: 120초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 120000).unref();
  const 확인 = (이름, 참, 값) => { 마지막 = 이름; if (참) 통과++; else 실패.push(`${이름}${값 === undefined ? "" : " (실제: " + JSON.stringify(값) + ")"}`); };
  try {
    const 포트 = await 빈포트(), 디버그포트 = await 빈포트(), 주소 = `http://localhost:${포트}/`;
    const 열기 = () => new Promise(r => { 서버 = http.createServer((req, res) => {
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(res);
    }); 서버.listen(포트, r); });
    await 열기();
    브라우저 = spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
    let 쪽;
    for (let i = 0; i < 100 && !쪽; i++) { try { 쪽 = (await (await fetch(`http://127.0.0.1:${디버그포트}/json`)).json()).find(x => x.type === "page"); } catch { } if (!쪽) await 잠(200); }
    if (!쪽) throw new Error("ego-lite 에 연결하지 못함");
    const ws = new WebSocket(쪽.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const 대기 = new Map();
    ws.onclose = () => { for (const f of 대기.values()) f({ error: { message: "연결 끊김" } }); 대기.clear(); };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && 대기.has(m.id)) { 대기.get(m.id)(m); 대기.delete(m.id); } };
    const 보내기 = (method, params = {}) => new Promise((r, j) => { const 내id = ++id, 끝 = setTimeout(() => { 대기.delete(내id); j(new Error(method + ": 응답 없음 15초")); }, 15000); 대기.set(내id, m => { clearTimeout(끝); m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result); }); ws.send(JSON.stringify({ id: 내id, method, params })); });
    const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await 보내기("Page.enable");
    // 2026-12-20: 첫 화면이 폰에 「받아 둔 자료 지우지 말기」(storage.persist)를 부탁하는지 — 부탁했는지만 적어 두게 감싼다(결과는 브라우저가 정함)
    await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `if(navigator.storage&&navigator.storage.persist){const o=navigator.storage.persist.bind(navigator.storage);navigator.storage.persist=()=>{try{localStorage.setItem("__persistAsked","1")}catch(_){}return o();};}` });
    const 뜰때까지 = async () => { for (let i = 0; i < 600; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`).catch(() => false)) return true; await 잠(100); } return false; };
    // 1) 인터넷 있음: 서비스 워커가 자리 잡게 한 번 열고, 원문 창은 열지 않은 채 refs.json 이 저장되기를 기다린다 (설치 때가 아니라 뒤에서 받음)
    const 저장됨 = () => 평가(`caches.keys().then(async ks=>{ for(const k of ks){ if(await (await caches.open(k)).match("data/refs.json",{ignoreSearch:true})) return true; } return false; })`);
    await 보내기("Page.navigate", { url: 주소 }); 확인("첫 화면이 뜸", await 뜰때까지());
    확인("서비스 워커 준비", await 평가(`navigator.serviceWorker.ready.then(()=>true)`).catch(() => false));
    let 있음 = false; for (let i = 0; i < 100 && !있음; i++) { 있음 = await 저장됨(); if (!있음) await 잠(200); }
    확인("원문을 열지 않아도 refs.json 이 기기에 저장됨", 있음);
    // 2026-12-20: 공단 내규·법령·자료 화면과 본문도 메뉴에서 열지 않은 채 뒤에서 저장되는지 (lab만)
    내규있음 = fs.existsSync(path.join(폴더, "data/naegyu-text.json"));
    if (내규있음) { const 다 = () => 평가(`caches.keys().then(async ks=>{ const need=["naegyu.html","data/naegyu.json","data/naegyu-text.json","jaryo.html","data/jaryo-text.json"]; let n=0; for(const u of need){ for(const k of ks){ if(await (await caches.open(k)).match(u,{ignoreSearch:true})){ n++; break; } } } return n===need.length; })`);
      let 됨 = false; for (let i = 0; i < 150 && !됨; i++) { 됨 = await 다(); if (!됨) await 잠(200); }
      확인("내규·자료 화면과 본문을 열지 않아도 기기에 저장됨", 됨); }
    { let 물음 = false; for (let i = 0; i < 30 && !물음; i++) { 물음 = await 평가(`localStorage.getItem("__persistAsked")==="1"`).catch(() => false); if (!물음) await 잠(100); } 확인("받아 둔 자료를 지우지 말라고 브라우저에 부탁함(storage.persist)", 물음); }
    확인("그 사이 원문 창은 열린 적 없음", !(await 평가(`document.querySelector("#lawdlg").open`)));
    확인("refs.json 이 설치 때 받는 목록(PRECACHE)에는 없음", !/PRECACHE=[[^]]*refs.json/.test(fs.readFileSync(path.join(폴더, "sw.js"), "utf8")));
    await 보내기("Page.navigate", { url: 주소 }); await 뜰때까지();
    확인("서비스 워커가 페이지를 맡음", await 평가(`!!navigator.serviceWorker.controller`));
    // 2) 인터넷 끊김: 서버를 끄고 다시 열어도(저장된 페이지) 표·부속서·별표 원문 창이 열려야 함
    await new Promise(r => { 서버.close(r); 서버.closeAllConnections?.(); });
    await 보내기("Network.enable"); await 보내기("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await 보내기("Page.navigate", { url: 주소 }); 확인("서버 없이도 첫 화면이 뜸", await 뜰때까지());
    const 원문열기 = () => 평가(`(async()=>{ const sl=ms=>new Promise(r=>setTimeout(r,ms)); const q=document.querySelector("#q"); let b=null;
      for(const w of ["별표 1","표 1","부속서","별표"]){ q.value=w; q.dispatchEvent(new Event("input",{bubbles:true})); for(let i=0;i<20&&!b;i++){ await sl(100); b=[...document.querySelectorAll("#out button.refbtn[data-ref]")].find(x=>!/^c/.test(x.dataset.ref)); } if(b) break; }
      if(!b) return {없음:true}; b.click();
      for(let i=0;i<40;i++){ await sl(100); if(document.querySelector("#lawbody .ln, #lawbody.ref")&&document.querySelector("#lawbody").textContent.length>20) break; }
      return {열림:document.querySelector("#lawdlg").open, 글자수:document.querySelector("#lawbody").textContent.length, 안내:document.querySelector("#lawsrc").textContent}; })()`);
    const 끊 = await 원문열기();
    확인("인터넷 없이 원문 창이 열리고 글이 보임", !끊.없음 && 끊.열림 && 끊.글자수 > 20 && !/불러오지 못했|인터넷이 될 때/.test(끊.안내), 끊);
    if (내규있음) { await 보내기("Page.navigate", { url: 주소 + "naegyu.html" }); let 글 = 0; for (let i = 0; i < 80 && 글 < 500; i++) { await 잠(100); 글 = await 평가(`document.body.innerText.length`).catch(() => 0); }
      const 안내 = await 평가(`document.body.innerText.slice(0,300)`).catch(() => "");
      확인("인터넷 없이 공단 내규 화면이 열림(처음 여는데도)", 글 >= 500 && !/불러오지 못했|인터넷이 될 때/.test(안내), { 글, 안내: 안내.slice(0, 80) }); }
  } catch (e) { 실패.push(`${마지막}: ${e.message}`); }
  finally { 닫기(); try { 서버?.close(); } catch { } }
  if (실패.length) { console.log("오프라인원문검사 실패:\n  " + 실패.join("\n  ")); process.exit(1); }
  console.log(`오프라인원문검사: ${통과}건 통과`); process.exit(0);
})();
