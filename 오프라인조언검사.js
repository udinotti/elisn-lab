// 오프라인 조언 검사 (lab): 인터넷이 있을 때 카드 「해설」 칸을 한 번 펼쳐 두면, 서버를 끈 뒤(인터넷 없음)에도 해설이 펼쳐지는지.
// 서비스 워커가 data/hae.json 을 저장해 두는지(페이지-lab/sw.js) 확인한다. 뒤로가기검사.js 와 같은 방식(헤드리스 ego-lite + CDP, 프로필은 TEMP)
// 사용: node 오프라인조언검사.js [lab폴더]  (lab 사이트가 이미 만들어져 있어야 함: node 사이트만들기.js --lab)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("오프라인조언검사 건너뜀: ego-lite 없음"); process.exit(0); }
if (!fs.existsSync(path.join(폴더, "data/hae.json"))) { console.log("오프라인조언검사 건너뜀: data/hae.json 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "오프라인조언검사-")); let 서버, 브라우저, 마지막 = "시작"; const 실패 = []; let 통과 = 0;
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`오프라인조언검사 실패: 120초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 120000).unref();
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
    const 뜰때까지 = async () => { for (let i = 0; i < 600; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`).catch(() => false)) return true; await 잠(100); } return false; }; // 60초: 화면 검사 열 개가 함께 돌면 15초로는 헛실패함(2026-12-27, 혼자는 6초). 빠르기는 인쇄검사가 잰다
    // 1) 인터넷 있음: 서비스 워커가 자리 잡을 때까지 기다린 뒤 한 번 더 열어(서비스 워커가 맡은 상태) 조언을 연다
    await 보내기("Page.navigate", { url: 주소 }); 확인("첫 화면이 뜸", await 뜰때까지());
    확인("서비스 워커 준비", await 평가(`navigator.serviceWorker.ready.then(()=>true)`).catch(() => false));
    await 잠(1500);
    await 보내기("Page.navigate", { url: 주소 }); await 뜰때까지();
    확인("서비스 워커가 페이지를 맡음", await 평가(`!!navigator.serviceWorker.controller`));
    const H = JSON.parse(fs.readFileSync(path.join(폴더, "data/hae.json"), "utf8")), 번호 = H[Object.keys(H)[0]].n; // 조언이 있는 첫 카드의 조항 번호로 찾는다
    const 조언열기 = () => 평가(`(async()=>{ const q=document.querySelector("#q"); q.value=${JSON.stringify(번호)}; q.dispatchEvent(new Event("input",{bubbles:true}));
      for(let i=0;i<40&&!document.querySelector('#out details.haefold');i++) await new Promise(r=>setTimeout(r,100));
      const d=document.querySelector('#out details.haefold'); if(!d) return {없음:true}; d.querySelector(".haebody").innerHTML=""; d.open=false; await new Promise(r=>setTimeout(r,50)); d.open=true;
      for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,100)); if(d.querySelector(".haebody .sub-h")) break; }
      return {i:d.dataset.hae, 열림:d.open, 내용:!!d.querySelector(".haebody .sub-h"), 글:d.querySelector(".haebody").innerText.slice(0,40)}; })()`);
    const 온 = await 조언열기();
    확인("인터넷 있을 때 해설 칸이 펼쳐짐", !온.없음 && 온.열림 && 온.내용, 온);
    확인("hae.json 이 기기에 저장됨", await 평가(`caches.keys().then(async ks=>{ for(const k of ks){ if(await (await caches.open(k)).match("data/hae.json",{ignoreSearch:true})) return true; } return false; })`));
    // 2) 인터넷 끊김: 서버를 끄고 다시 열어도(저장된 페이지) 같은 조언 창이 열려야 함
    await new Promise(r => { 서버.close(r); 서버.closeAllConnections?.(); });
    await 보내기("Network.enable"); await 보내기("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await 보내기("Page.navigate", { url: 주소 }); 확인("서버 없이도 첫 화면이 뜸", await 뜰때까지());
    const 끊 = await 조언열기();
    확인("인터넷 없이 해설 칸이 펼쳐짐", !끊.없음 && 끊.열림 && 끊.내용, 끊);
  } catch (e) { 실패.push(`${마지막}: ${e.message}`); }
  finally { 닫기(); try { 서버?.close(); } catch { } }
  if (실패.length) { console.log("오프라인조언검사 실패:\n  " + 실패.join("\n  ")); process.exit(1); }
  console.log(`오프라인조언검사: ${통과}건 통과`); process.exit(0);
})();
