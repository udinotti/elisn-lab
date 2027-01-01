// 자동 업데이트 검사 (lab): 앱을 켜 둔 채 화면으로 돌아오면 새 버전을 확인해 받고,
// 첫 화면 그대로일 때는 스스로 새로 고쳐 바꾸고, 검색 중일 때는 건드리지 않다가 검색을 비우고 돌아오면 바꾸는지.
// 2027-01-01: 바뀐 파일만 받는지, 전에 저장된 것이 새 판에도 그대로 있는지, 30분 넘게 떠났다 오면 검색어와 보던 카드를 지킨 채 바뀌는지도 본다(sw.js 에 파일 지문 SUMS 가 있는 판만).
// 사용: node 업데이트검사.js [lab폴더]  (헤드리스 ego-lite + CDP, 프로필은 TEMP. sw.js 끝에 판 번호를 붙여 새 버전 흉내)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("업데이트검사 건너뜀: ego-lite 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const crypto = require("crypto"), 지문 = JSON.parse((/const SUMS=(\{[^}]*\})/.exec(fs.readFileSync(path.join(폴더, "sw.js"), "utf8")) || [, "{}"])[1]);
const 바뀐글 = f => Buffer.concat([fs.readFileSync(path.join(폴더, f)), Buffer.from("\n")]); // 내용이 조금 바뀐 파일 흉내
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "업데이트검사-")); let 판 = 1, 끝요청 = 0, 바꿈 = null, 받음 = [], 서버, 브라우저, 마지막 = "시작"; const 실패 = []; let 통과 = 0;
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`업데이트검사 실패: 120초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 120000).unref();
  const 확인 = (이름, 참, 값) => { 마지막 = 이름; if (참) 통과++; else 실패.push(`${이름}${값 === undefined ? "" : " (실제: " + JSON.stringify(값) + ")"}`); };
  try {
    const 포트 = await 빈포트(), 디버그포트 = await 빈포트(), 주소 = `http://localhost:${포트}/`;
    const 열기 = () => new Promise(r => { 서버 = http.createServer((req, res) => {
      끝요청 = Date.now(); 받음.push(decodeURIComponent(req.url.split("?")[0]).slice(1));
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
      if (path.basename(p) === "sw.js") { let s = fs.readFileSync(p, "utf8"); if (바꿈) { s = s.replace(/const VERSION="[^"]*", IMGVERSION="[^"]*"/, `const VERSION="test${판}", IMGVERSION="test${판}"`); for (const f of 바꿈) s = s.replace(JSON.stringify(f) + ":" + JSON.stringify(지문[f]), () => JSON.stringify(f) + ":" + JSON.stringify(crypto.createHash("sha256").update(바뀐글(f)).digest("hex").slice(0, 8))); } return res.end(s + "\n// 판 " + 판); } // 판을 올리면 새 버전이 나온 것처럼 보인다
      if (바꿈?.includes(path.relative(폴더, p).split(path.sep).join("/"))) return res.end(바뀐글(path.relative(폴더, p).split(path.sep).join("/")));
      fs.createReadStream(p).pipe(res);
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
    const 뜰때까지 = async () => { for (let i = 0; i < 600; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`).catch(() => false)) return true; await 잠(100); } return false; };
    // 화면으로 돌아옴 흉내: 시계를 2시간 뒤로 돌리고(1시간 제한 넘김) visibilitychange 를 낸다
    const 돌아옴 = () => 평가(`(()=>{ if(!window.__시계){ window.__시계=1; const o=Date.now.bind(Date); let 더=0; Date.now=()=>o()+더; window.__더=()=>{더+=2*36e5}; } window.__더(); document.dispatchEvent(new Event("visibilitychange")); })()`);
    const 표시 = () => 평가(`window.__표=1`);
    const 새로고쳐짐 = async 초 => { for (let i = 0; i < 초 * 5; i++) { await 잠(200); if (await 평가(`document.readyState==="complete"&&window.__표!==1`).catch(() => false)) return true; } return false; };
    const 새일꾼 = async 초 => { for (let i = 0; i < 초 * 5; i++) { await 잠(200); if (await 평가(`navigator.serviceWorker.controller!==window.__일꾼`).catch(() => false)) return true; } return false; };
    // 뒤에서 그림·글을 하나씩 받는 일이 끝날 때까지(2초 동안 요청 없음). 받는 중에 새 버전이 오면 브라우저가 교체를 30초쯤 미뤄, 한도 30초에 아슬하게 걸려 가끔 떨어졌다(2026-12-23)
    const 다받을때까지 = async () => { for (let i = 0; i < 150; i++) { if (Date.now() - 끝요청 > 2000) return true; await 잠(200); } return false; };
    // 1) 서비스 워커가 자리 잡을 때까지 기다린 뒤 한 번 더 열어(서비스 워커가 맡은 상태) 시작
    await 보내기("Page.navigate", { url: 주소 }); 확인("첫 화면이 뜸", await 뜰때까지());
    확인("서비스 워커 준비", await 평가(`navigator.serviceWorker.ready.then(()=>true)`).catch(() => false));
    await 잠(1500);
    await 보내기("Page.navigate", { url: 주소 }); await 뜰때까지();
    확인("서비스 워커가 페이지를 맡음", await 평가(`!!navigator.serviceWorker.controller`));
    // 2) 새 버전 없음: 돌아와도 새로 고쳐지지 않아야 함
    await 표시(); await 돌아옴();
    확인("새 버전이 없으면 그대로", !await 새로고쳐짐(4));
    확인("뒤에서 받는 일이 끝남", await 다받을때까지());
    // 3) 첫 화면 그대로 + 새 버전: 돌아오면 받아서 스스로 새로 고침
    판 = 2; await 표시(); await 돌아옴();
    확인("첫 화면에서는 새 버전으로 스스로 바뀜", await 새로고쳐짐(30));
    await 뜰때까지();
    확인("바뀐 뒤 새 버전 서비스 워커가 맡음", await 평가(`fetch(navigator.serviceWorker.controller.scriptURL,{cache:"no-store"}).then(()=>navigator.serviceWorker.getRegistration()).then(r=>!!r.active&&!r.waiting&&!r.installing)`));
    확인("바뀐 뒤 뒤에서 받는 일도 끝남", await 다받을때까지()); // 새로 고친 화면도 그림·글을 뒤에서 받는다. 받는 중(마지막 요청 뒤 0.1초 안)에 다음 판을 올려, 여러 시험이 함께 돌 때 교체가 30초를 넘겨 떨어졌다(2026-12-26)
    // 4) 검색 중 + 새 버전: 받기는 하되 화면은 건드리지 않음
    await 평가(`(()=>{ window.__일꾼=navigator.serviceWorker.controller; const q=document.querySelector("#q"); q.value="과부하"; q.dispatchEvent(new Event("input",{bubbles:true})); })()`);
    판 = 3; await 표시(); await 돌아옴();
    확인("검색 중에도 새 버전은 뒤에서 받음", await 새일꾼(30));
    확인("검색 중에는 화면을 새로 고치지 않음", !await 새로고쳐짐(3) && await 평가(`document.querySelector("#q").value`) === "과부하");
    // 5) 검색을 비우고 맨 위에서 다시 돌아오면 그때 바뀜
    await 평가(`(()=>{ const q=document.querySelector("#q"); q.value=""; q.dispatchEvent(new Event("input",{bubbles:true})); q.blur(); scrollTo(0,0); })()`); await 잠(600);
    await 평가(`document.dispatchEvent(new Event("visibilitychange"))`);
    확인("검색을 비우고 돌아오면 새 버전으로 바뀜", await 새로고쳐짐(15));
    if (지문["./"]) { // 바뀐 파일만 받는 판
      await 뜰때까지(); await 다받을때까지();
      const 저장 = () => 평가(`(async()=>{ const o=[]; for(const k of await caches.keys()) if(/-(core|img)-/.test(k)) for(const r of await (await caches.open(k)).keys()) o.push(decodeURIComponent(new URL(r.url).pathname).slice(1)); return o.sort(); })()`);
      const 떠났다옴 = 분 => 평가(`(()=>{ const o=Date.now.bind(Date); let h=true; Object.defineProperty(document,"hidden",{configurable:true,get:()=>h}); document.dispatchEvent(new Event("visibilitychange")); Date.now=()=>o()+${분}*6e4; h=false; document.dispatchEvent(new Event("visibilitychange")); })()`);
      // 6) 그림 하나와 글 하나만 바뀐 새 판 + 찾는 중: 떠난 지 5분이면 그대로, 70분이면 찾던 말과 보던 카드를 지키며 바뀐다
      const 앞 = await 저장(), 그림 = 앞.find(f => /^images\/.*\.webp$/.test(f) && 지문[f]);
      await 평가(`(()=>{ const q=document.querySelector("#q"); q.value="출입문"; q.dispatchEvent(new Event("input",{bubbles:true})); q.blur(); })()`); await 잠(1500);
      const 보던카드 = () => 평가(`(()=>{ const a=[...document.querySelectorAll("#out article[data-k]")].find(x=>x.getBoundingClientRect().bottom>120); return [document.querySelector("#q").value, a&&a.dataset.k, a&&Math.round(a.getBoundingClientRect().top)]; })()`);
      await 평가(`scrollTo({top:2500,behavior:"instant"})`); await 잠(300); const 보던 = await 보던카드();
      await 표시(); await 떠났다옴(5); 확인("찾는 중 5분 만에 돌아오면 그대로", !await 새로고쳐짐(2));
      바꿈 = [그림, "data/refs.json"]; 판 = 4; 받음 = []; await 표시(); await 떠났다옴(70);
      확인("찾는 중이라도 70분 만에 돌아오면 새 판으로 바뀜", await 새로고쳐짐(14)); await 뜰때까지(); await 잠(800);
      const 뒤 = await 보던카드(); 확인("찾던 말과 보던 카드가 그대로", 뒤[0] === 보던[0] && 뒤[1] === 보던[1] && Math.abs(뒤[2] - 보던[2]) <= 2, [보던, 뒤]);
      await 다받을때까지(); const 받은것 = [...new Set(받음)].filter(f => f !== "sw.js").sort();
      확인("바뀐 파일만 받음", 받은것.join() === [...바꿈].sort().join(), 받은것.slice(0, 8));
      확인("전에 저장된 것이 새 판에도 다 있음", (await 저장()).join() === 앞.join());
    }
  } catch (e) { 실패.push(`${마지막}: ${e.message}`); }
  finally { 닫기(); try { 서버?.close(); } catch { } }
  if (실패.length) { console.log("업데이트검사 실패:\n  " + 실패.join("\n  ")); process.exit(1); }
  console.log(`업데이트검사: ${통과}건 통과`); process.exit(0);
})();
