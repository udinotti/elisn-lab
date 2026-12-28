// 사이트 폴더를 이 기계 안에서만 열어 화면 코드를 돌려 보는 도구. 부르는 곳: 못찾는말.js, 덜친말검사.js (공개 저장소에서 도는 검사도 써서 방문 통계 다루는 코드와 나눠 둔다)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { spawn } = require("child_process"), { profileKill, 실행파일: ego } = require("./엣지정리.js");
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp" };

const 열린 = new Set(); // 켜 둔 브라우저: 시간이 넘어 멈출 때도 꼭 닫는다
// 화면 코드는 함수 하나 안에 갇혀 있어 밖에서 못 부른다 → 내보낼 때만(파일은 그대로) 찾기 함수를 꺼내는 한 줄을 끼운다. eval 이라 안쪽 이름을 그대로 쓴다
const 끼울곳 = "function render0(){", 꺼내기 = "window.__안=x=>eval(x);";
// 사이트 폴더들을 이 PC 안에서만 열어(바깥 주소는 모두 막음) 평가(코드)를 돌릴 수 있게 한다. 폴더마다 주소는 /0/, /1/ …
async function 화면열기(폴더들) {
  const 서버 = http.createServer((req, res) => {
    const m = /^\/(\d)\/([^?]*)/.exec(decodeURIComponent(req.url)), 뿌리 = m && 폴더들[m[1]] && path.resolve(폴더들[m[1]]), p = 뿌리 && path.join(뿌리, m[2] || "index.html");
    if (!p || !p.startsWith(뿌리) || p.endsWith("sw.js") || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream" });
    if (path.basename(p) === "index.html") return res.end(fs.readFileSync(p, "utf8").replace(끼울곳, () => 꺼내기 + 끼울곳));
    fs.createReadStream(p).pipe(res);
  });
  await new Promise(r => 서버.listen(0, "127.0.0.1", r));
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "못찾는말-")), 닫기 = () => { 열린.delete(닫기); profileKill(임시); 서버.close(); }; 열린.add(닫기);
  try {
    spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "--remote-debugging-port=0", "--user-data-dir=" + 임시, "about:blank"], { stdio: "ignore" });
    let 포트; for (let i = 0; i < 150 && !포트; i++) { await 잠(100); try { 포트 = fs.readFileSync(path.join(임시, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { } }
    if (!포트) throw new Error("브라우저가 안 열림");
    let 쪽; for (let i = 0; !쪽; i++) { try { 쪽 = await (await fetch(`http://127.0.0.1:${포트}/json/new?about:blank`, { method: "PUT" })).json(); } catch (e) { if (i > 50) throw e; await 잠(100); } } // 포트 파일이 먼저 생기고 문은 조금 뒤에 열릴 때가 있다
    const ws = new WebSocket(쪽.webSocketDebuggerUrl), 대기 = new Map(); let id = 0;
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error("브라우저에 연결 못 함")); });
    ws.onmessage = e => { const d = JSON.parse(e.data); if (대기.has(d.id)) { 대기.get(d.id)(d); 대기.delete(d.id); } };
    const 보내기 = (method, params = {}) => new Promise((r, j) => { 대기.set(++id, d => d.error ? j(new Error(d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method, params })); });
    const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]); return r.result.value; };
    await 보내기("Page.enable");
    await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(window,"goatcounter",{value:{count(){}},writable:false})` }); // 방문 세기도 가짜로
    const 안 = x => 평가(`__안(${JSON.stringify(x)})`); // 화면 코드 안쪽에서 돌리기
    const 가기 = async (몇째, k = "elev") => {
      await 보내기("Page.navigate", { url: `http://127.0.0.1:${서버.address().port}/${몇째}/?k=${k}` });
      for (let i = 0; i < 200; i++) { await 잠(100); if (await 안(`loaded&&kind===${JSON.stringify(k)}&&(kind==="elev"||!!K)&&/건/.test(document.querySelector("#status").textContent)`).catch(() => false)) return; }
      throw new Error(`화면이 20초 안에 안 열림(${k})`);
    };
    const 열기 = async (쪽이름, 준비) => { // ☰ 메뉴 화면(when·jaryo·naegyu.html). 준비: 다 열렸는지 보는 식
      await 보내기("Page.navigate", { url: `http://127.0.0.1:${서버.address().port}/0/${쪽이름}` });
      for (let i = 0; i < 200; i++) { await 잠(100); if (await 평가(준비).catch(() => false)) return; } throw new Error(`화면이 20초 안에 안 열림(${쪽이름})`);
    };
    return { 안, 가기, 닫기, 평가, 열기, 보내기 };
  } catch (e) { 닫기(); throw e; }
}

module.exports = { 화면열기, 열린 };
