// 뒤로가기 검사 (lab): 원문 창에서 아래 조항으로 옮긴 뒤 뒤로가기는 앞 조항으로, 첫 화면 뒤로가기는 안내 알림. 깜빡임검사.js 와 같은 방식(헤드리스 ego-lite)
// 사용: node 뒤로가기검사.js [lab폴더] (빌드: node 사이트만들기.js --lab --out=<폴더>)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn, execFileSync } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("뒤로가기검사 건너뜀: ego-lite 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const 사진 = path.join(os.tmpdir(), "elisnshot", "back_toast.png");

// 「맨 위 뒤로가기」 32가지와 나머지를 브라우저 둘로 나눠 함께 돌린다: 하나로는 257초라 300초 한도에 가까웠다 (2026-12-29)
const 몫 = process.argv[3], 여기까지 = {};
if (!몫) Promise.all(["맨 위 뒤로가기", "나머지"].map(m => new Promise(r => spawn(process.execPath, [__filename, 폴더, m], { stdio: "inherit" }).on("exit", c => r(c)).on("error", () => r(1))))).then(c => process.exit(c.every(x => x === 0) ? 0 : 1));
else (async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "뒤로가기검사-")); let 서버, 브라우저, 통과 = 0; const 실패 = [];
  let 마지막 = "시작";
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`뒤로가기검사(${몫}) 실패: 300초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 300000).unref();
  const 확인 = (이름, 참, 값) => { 마지막 = 이름; if (참) 통과++; else 실패.push(`${이름}${값 === undefined ? "" : " (실제: " + JSON.stringify(값) + ")"}`); };
  try {
    서버 = http.createServer((req, res) => {
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", ...(/[?&]bf\b/.test(req.url) ? {} : { "cache-control": "no-store" }) }); fs.createReadStream(p).pipe(res); // ?bf: 뒤로가기 때 브라우저가 화면을 통째로 되살릴 수 있게
    });
    await new Promise(r => 서버.listen(0, "127.0.0.1", r));
    const 주소 = `http://127.0.0.1:${서버.address().port}/`, 디버그포트 = await 빈포트();
    브라우저 = spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
    let 쪽;
    for (let i = 0; i < 100 && !쪽; i++) { try { 쪽 = (await (await fetch(`http://127.0.0.1:${디버그포트}/json`)).json()).find(x => x.type === "page"); } catch { } if (!쪽) await 잠(200); }
    if (!쪽) throw new Error("ego-lite 에 연결하지 못함");
    const ws = new WebSocket(쪽.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const 대기 = new Map();
    ws.onclose = () => { for (const f of 대기.values()) f({ error: { message: "연결 끊김" } }); 대기.clear(); };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && 대기.has(m.id)) { 대기.get(m.id)(m); 대기.delete(m.id); } };
    const 보내기 = (method, params = {}) => new Promise((r, j) => { const 내id = ++id, 끝 = setTimeout(() => { 대기.delete(내id); j(new Error(method + ": 응답 없음 15초")); }, 15000); 대기.set(내id, m => { clearTimeout(끝); m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result); }); ws.send(JSON.stringify({ id: 내id, method, params })); });
    const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "평가 오류"); return r.result.value; };
    await 보내기("Page.enable"); await 보내기("Input.enable").catch(() => { });
    await 보내기("Emulation.setFocusEmulationEnabled", { enabled: true }); // 창이 가려져(hidden) 입력 명령이 멈추는 것을 막음
    await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await 보내기("Page.navigate", { url: 주소 });
    for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)) break; await 잠(100); }
    await 잠(600);
    // 화면을 한 번 누름 (실제 입력: 사용자 활성화가 있어야 지킴 기록이 쌓임)
    await 보내기("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 }); await 보내기("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 });
    await 잠(200);
    확인("첫 누름 뒤 지킴 기록이 쌓임", await 평가(`history.state&&history.state.guard===1`), await 평가(`[history.length,JSON.stringify(history.state)]`));
    const 제목 = () => 평가(`document.querySelector("#lawttl").textContent`), 열림 = () => 평가(`document.querySelector("#lawdlg").open`);
    const 뒤로 = async () => { await 평가(`history.back()`).catch(() => { }); await 잠(250); };
    // 제목만 있는 조항 카드의 원문 창 (카드 속 번호 링크를 누른 것과 같은 함수)
    // (페이지 코드는 함수 안에 있어 카드 속 번호 링크 data-ref="c…" 를 실제로 눌러 연다)
    let 첫 = null;
    for (const q of ["", "16.1.5", "16.1", "점검운전", "16.2"]) {
      if (q) { await 평가(`(()=>{const i=document.querySelector("#q");i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(900); }
      첫 = await 평가(`(async()=>{ for(const b of document.querySelectorAll('#out :is(button,.refbtn:not([data-rg]))[data-ref^="c"]')){ b.click(); await new Promise(r=>setTimeout(r,150)); const n=document.querySelectorAll("#lawbody .csl").length; if(n>=1) return {t:document.querySelector("#lawttl").textContent,n}; document.querySelector("#lawdlg").close(); await new Promise(r=>setTimeout(r,150)); } return null; })()`);
      if (첫) break;
    }
    await 잠(300);
    if (!첫) throw new Error("아래 조항 목록이 뜨는 카드를 못 찾음");
    확인("원문 창이 열림", await 열림());
    const t0 = await 제목();
    const 누름 = async () => { const r = await 평가(`(()=>{ const b=document.querySelector("#lawbody .csl"); if(!b) return null; const n=b.dataset.n; b.click(); return n; })()`); await 잠(400); return r; };
    const 단추 = () => 평가(`(()=>{const b=document.querySelector("#lawback"); if(!b) return "없음"; const r=b.getBoundingClientRect(); return !r.width?"안 보임":b.disabled?"흐림":"진함"})()`), 단추누름 = async () => { await 평가(`document.querySelector("#lawback")?.click()`); await 잠(250); };
    const 단추있음 = await 단추() !== "없음"; 확인("읽던 곳 단추가 있음", 단추있음);
    if (단추있음) { // 「읽던 곳」 단추: 폰 뒤로가기를 몰라도 화면에서 돌아감. 늘 보이고 돌아갈 조항이 없으면 흐림 (2026-12-29)
      확인("읽던 곳 단추: 처음엔 흐림", await 단추() === "흐림", await 단추());
      await 누름(); 확인("읽던 곳 단추: 아래 조항에선 진함", await 단추() === "진함", await 단추());
      await 단추누름(); 확인("읽던 곳 단추: 누르면 창이 열린 채 앞 조항, 다시 흐림", await 열림() && await 제목() === t0 && await 단추() === "흐림", [await 열림(), await 제목(), await 단추()]);
      await 단추누름(); 확인("읽던 곳 단추: 흐릴 때 누르면 그대로", await 열림() && await 제목() === t0, await 제목());
    }
    const n1 = await 누름(); const t1 = await 제목(); 확인("아래 조항을 누르면 제목이 바뀜", !!n1 && t1 !== t0, [t0, t1]);
    const n2 = await 누름(); const t2 = n2 ? await 제목() : null; 확인("한 번 더 아래 조항으로 이동(가능한 경우)", n2 === null || t2 !== t1, [t1, t2]);
    const 두번 = n2 !== null && t2 !== t1;
    await 뒤로(); 확인("뒤로: 창이 열려 있고 직전 조항", await 열림() && await 제목() === (두번 ? t1 : t0), await 제목());
    if (두번) { await 뒤로(); 확인("뒤로: 첫 조항", await 열림() && await 제목() === t0, await 제목()); }
    // 옮기기→Esc(안드로이드 뒤로와 같은 닫기 요청)를 여러 번 되풀이해도 창 유지·앞 조항 (크롬이 세 번째쯤부터 cancel 없이 닫던 버그, 2026-10-27)
    const 닫기요청 = async () => { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await 잠(700); };
    for (let i = 1; i <= 4; i++) { await 누름(); await 닫기요청(); 확인(`옮기기→Esc ${i}번째: 창 유지·앞 조항`, await 열림() && await 제목() === t0, await 제목()); }
    await 뒤로(); 확인("뒤로: 창 닫힘", !await 열림());
    const 길이 = await 평가(`history.length`); const 주소0 = await 평가(`location.href`);
    await 뒤로(); const 토스트 = await 평가(`(()=>{const e=document.querySelector("#toast");return {보임:!e.hidden,글:e.textContent}})()`);
    확인("첫 화면 뒤로: 안내 알림", 토스트.보임 && /한 번 더/.test(토스트.글), 토스트);
    { const 상태 = [await 평가(`location.href`), 주소0, await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)]; 확인("첫 화면 뒤로: 페이지 그대로", 상태[0] === 상태[1] && 상태[2], 상태); }
    fs.mkdirSync(path.dirname(사진), { recursive: true });
    fs.writeFileSync(사진, Buffer.from((await 보내기("Page.captureScreenshot", { format: "png" })).data, "base64"));
    // 닫기 버튼으로 닫으면 쌓인 기록이 정리되어 다시 뒤로가기 안내가 뜨는지
    await 평가(`document.querySelector("#toast").hidden=true; document.querySelector("#out :is(button,.refbtn:not([data-rg]))[data-ref^='c']").click()`); await 잠(300);
    if (!await 열림()) await 평가(`document.querySelector("#out :is(button,.refbtn:not([data-rg]))[data-ref^='c']")?.click()`);
    await 누름(); await 평가(`document.querySelector("#lawclose").click()`); await 잠(500);
    확인("닫기 버튼 뒤: 창 닫힘·앱 그대로", !await 열림() && await 평가(`location.href`) === 주소0);
    if (단추있음) 확인("닫기 버튼 뒤: 읽던 곳 단추가 흐림으로 돌아감", await 평가(`document.querySelector("#lawback").disabled`));
    await 잠(2200); await 보내기("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 }); await 보내기("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 }); await 뒤로(); 확인("닫기 버튼 뒤 첫 뒤로가기도 안내 알림", await 평가(`!document.querySelector("#toast").hidden`));
    await 뒤로(); 확인("2초 안에 또 뒤로: 앱을 나감", await 평가(`location.href`) === "about:blank");
    // 상태별 맨 위 뒤로가기: 어떤 길을 거쳐 와도 안내가 한 번 뜨고, 2초 안에 한 번 더 누르면 나감 (2026-10-27 안내가 안 뜨고 바로 꺼지던 버그)
    const 클릭 = async sel => { const r = await 평가(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:"center"}); const r=e.getBoundingClientRect(); return [r.left+Math.min(r.width/2,40), r.top+r.height/2]})()`); if (!r) return false; for (const type of ["mousePressed", "mouseReleased"]) await 보내기("Input.dispatchMouseEvent", { type, x: r[0], y: r[1], button: "left", clickCount: 1 }); await 잠(200); return true; };
    const 검색 = async q => { await 클릭("#q"); await 평가(`(()=>{const i=document.querySelector("#q");i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(450); };
    const 키 = async key => { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key, code: key === "Escape" ? "Escape" : undefined, windowsVirtualKeyCode: key === "Escape" ? 27 : 0 }); await 잠(250); };
    const 창열기 = async (아래조항) => { for (const q of ["", "16.1.5", "16.1", "점검운전", "16.2"]) { if (q) await 검색(q); if (await 열림()) return true; if (await 클릭("#out :is(button,.refbtn:not([data-rg]))[data-ref^='c']")) { await 잠(300); if (await 열림() && (!아래조항 || await 평가(`!!document.querySelector("#lawbody .csl")`))) return true; if (await 열림()) { await 평가(`document.querySelector("#lawclose").click()`); await 잠(400); } } } return false; };
    const 열린것 = () => 평가(`!!document.querySelector("dialog[open]")`).catch(() => false);
    const 경로 = {
      "첫 화면 그대로": async () => { },
      "검색어 10.5.3.1": async () => { await 검색("10.5.3.1"); },
      "검색어 스위치": async () => { await 검색("스위치"); },
      "검색 뒤 원문 창 닫기 단추": async () => { await 검색("스위치"); await 창열기(); await 클릭("#lawclose"); },
      "원문 창 Esc": async () => { await 창열기(); await 키("Escape"); },
      "원문 창 뒤로": async () => { await 창열기(); await 뒤로(); },
      "아래 조항 옮기고 뒤로": async () => { await 창열기(true); await 클릭("#lawbody .csl"); await 뒤로(); },
      "섞어서 여러 번": async () => { await 검색("스위치"); await 창열기(); await 클릭("#lawclose"); await 검색("10.5.3.1"); await 창열기(); await 키("Escape"); await 창열기(); await 뒤로(); },
    };
    let 번호 = 0;
    const 만짐 = async (x, y, 손가락) => { for (const type of 손가락 ? ["touchStart", "touchEnd"] : ["mousePressed", "mouseReleased"]) await 보내기(손가락 ? "Input.dispatchTouchEvent" : "Input.dispatchMouseEvent", 손가락 ? { type, touchPoints: type === "touchStart" ? [{ x, y }] : [] } : { type, x, y, button: "left", clickCount: 1 }); await 잠(200); };
    for (const [이름, 길] of 몫 === "나머지" ? [] : Object.entries(경로)) for (const [기다림, 손가락] of [[0, false], [2300, false], [0, true], [2300, true]]) {
      const 표 = `${이름}${기다림 ? " + 안내 뒤 2초 넘게 기다림" : ""}${손가락 ? " (손가락)" : ""}`; const tok = ++번호;
      await 보내기("Page.navigate", { url: 주소 + "?t=" + tok }); for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)) break; await 잠(100); }
      await 보내기("Page.bringToFront").catch(() => { }); await 평가(`window.__tok=${tok}`); await 잠(500);
      await 만짐(5, 5, 손가락);
      await 길();
      for (let i = 0; i < 8 && await 열린것(); i++) await 뒤로(); // 창·항목이 열려 있으면 뒤로가기가 그것부터 닫아야 함
      const 닫힘 = !await 열린것();
      if (기다림) { await 뒤로(); await 잠(기다림); }
      await 평가(`window.__tok===${tok}&&(document.querySelector("#toast").hidden=true)`).catch(() => { });
      if (기다림) await 만짐(5, 5, 손가락); // 폰에서 다시 만지면 안내 기록이 다시 쌓임
      await 뒤로(); const 살아 = () => 평가(`window.__tok===${tok}`).catch(() => false);
      const 안내 = await 평가(`window.__tok===${tok}&&!document.querySelector("#toast")?.hidden`).catch(() => false);
      await 뒤로(); const 나감 = !await 살아();
      확인(`맨 위 뒤로가기: ${표} -> 창 닫힘·안내 뜸·한 번 더 누르면 나감`, 닫힘 && 안내 && 나감, { 닫힘, 안내, 나감 });
    }
    if (몫 !== "나머지") throw 여기까지;
    await 보내기("Page.navigate", { url: 주소 + "?mix" }); for (let n = 0; n < 100; n++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)) break; await 잠(100); }
    await 잠(500); await 만짐(5, 5, false); await 창열기(true);
    // 안드로이드 뒤로가기 흉내를 섞어 되풀이: 창이 열려 있는 동안엔 첫 화면용 안내 토스트가 뜨면 안 됨 (2026-10-27)
    const 토스트뜸 = () => 평가(`!document.querySelector("#toast").hidden`);
    const 동작 = { "Esc만": async () => { await 닫기요청(); }, "back만": async () => { await 뒤로(); },
      "Esc 직후 back": async () => { await 평가(`history.back()`); await 닫기요청(); }, "back 직후 Esc": async () => { await 평가(`history.back()`); await 닫기요청(); } };
    for (const 순서 of [["Esc만", "back만", "Esc 직후 back", "back 직후 Esc"], ["Esc 직후 back", "Esc 직후 back", "back만", "Esc만"], ["back 직후 Esc", "Esc만", "back 직후 Esc", "back만"], ["back만", "back만", "back만"], ["Esc만", "Esc만", "Esc만", "Esc만", "Esc만"]]) {
      if (!await 열림()) { await 창열기(true); }
      await 평가(`document.querySelector("#toast").hidden=true`); await 누름(); await 누름();
      for (const 이름 of 순서) {
        if (!await 열림()) break;
        await 동작[이름]();
        if (await 열림()) 확인(`창 열린 채 ${순서.join("·")} / ${이름}: 토스트 없음`, !await 토스트뜸(), await 평가(`document.querySelector("#toast").textContent`));
      }
      await 평가(`document.querySelector("#toast").hidden=true`);
    }
    확인("섞어 뒤로가기 뒤 창 닫힘", !await 열림());
    await 평가(`document.querySelector("#toast").hidden=true`); await 뒤로(); 확인("창이 닫힌 뒤 뒤로가기에서만 안내", await 토스트뜸());
    // 조항 창 「카드 전체 보기」 → 뒤로가기: 찾던 말·주소·보던 자리 그대로 돌아오고, 그 앞에서는 "한 번 더" 안내가 뜨지 않음 (2026-12-29. 전에는 찾던 말이 조항 번호로 바뀐 채 안내가 떴다)
    {
      const 꼴 = () => 평가(`({말:document.querySelector("#q").value,주소:new URLSearchParams(location.search).get("q")||"",날:document.querySelector("#d").value,종류:document.querySelector("[data-kind][aria-checked=true]").dataset.kind,자리:Math.round(scrollY),창:!!document.querySelector("dialog[open]"),안내:!document.querySelector("#toast").hidden,표준:document.querySelector("#stdgo").getAttribute("aria-pressed")})`);
      const 같 = (a, b) => JSON.stringify(a) === JSON.stringify(b), 맞 = s => s.말 === s.주소 && !s.창 && !s.안내;
      const 시작 = async () => { await 보내기("Page.navigate", { url: 주소 + "?card" }); for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`).catch(() => false)) break; await 잠(100); } await 잠(400); await 만짐(5, 5, true); await 검색("점검운전"); await 잠(300); };
      const 링크 = async (몇째 = 0, 아래 = false) => { // 카드 속 번호 링크를 눌러 창을 열고, 창이 열린 때의 꼴(돌아와야 할 꼴)을 준다
        const n = await 평가(`document.querySelectorAll("#out :is(button,.refbtn:not([data-rg]))[data-ref^='c']").length`);
        for (let i = 몇째; i < n; i++) { await 평가(`document.querySelectorAll("#out :is(button,.refbtn:not([data-rg]))[data-ref^='c']")[${i}].setAttribute("data-t","")`); await 클릭("#out [data-t]"); await 평가(`document.querySelector("#out [data-t]")?.removeAttribute("data-t")`); await 잠(250); if (await 열림() && (!아래 || await 평가(`!!document.querySelector("#lawbody .csl")`))) return { ...await 꼴(), 창: false }; if (await 열림()) { await 클릭("#lawclose"); await 잠(300); } } return null; };
      const 카드로 = async () => { await 클릭("#lawfull"); await 잠(400); return 꼴(); };
      await 시작(); let 앞 = await 링크(6), 뒤 = await 카드로();
      확인("카드 전체 보기: 그 번호로 찾고 주소도 같음", 앞 && 맞(뒤) && 뒤.말 !== 앞.말, [앞, 뒤]);
      await 뒤로(); 뒤 = await 꼴(); 확인("카드 전체 보기 → 뒤로: 찾던 결과의 보던 자리로, 안내 없음", 앞.자리 > 300 && 같(뒤, 앞), [앞, 뒤]);
      await 뒤로(); 확인("카드 전체 보기 → 뒤로 두 번: 그때 안내", (await 꼴()).안내 && (await 꼴()).말 === 앞.말, await 꼴());
      await 시작(); 앞 = await 링크(0, true); await 클릭("#lawbody .csl"); await 잠(200); 뒤 = await 카드로(); 확인("아래 조항에서 카드 전체 보기: 주소가 찾는 말과 같음", 맞(뒤) && 뒤.말 !== 앞.말, 뒤);
      await 뒤로(); 뒤 = await 꼴(); 확인("아래 조항에서 카드 전체 보기 → 뒤로: 찾던 결과로", 같(뒤, 앞), [앞, 뒤]);
      await 시작(); 앞 = await 링크(6); await 카드로(); const 앞2 = await 링크(0); await 카드로(); await 뒤로(); 뒤 = await 꼴(); 확인("카드 전체 보기를 이어서 두 번 → 뒤로: 첫 번째 카드 결과로", 앞2 && 같(뒤, 앞2), [앞2, 뒤]);
      await 뒤로(); 뒤 = await 꼴(); 확인("카드 전체 보기를 이어서 두 번 → 뒤로 두 번: 처음 찾던 결과로", 같(뒤, 앞), [앞, 뒤]);
      await 시작(); 앞 = await 링크(6); const 카드 = await 카드로(); await 클릭("#stdgo"); await 잠(300); const 표 = await 꼴(); await 뒤로(); 뒤 = await 꼴(); 확인("카드 전체 보기 → 표준화만 → 뒤로: 카드 결과로", 표.표준 === "true" && 뒤.표준 === "false" && 뒤.말 === 카드.말 && 맞(뒤), [표, 뒤]);
      await 뒤로(); 뒤 = await 꼴(); 확인("카드 전체 보기 → 표준화만 → 뒤로 두 번: 찾던 결과로", 같(뒤, 앞), [앞, 뒤]);
      await 시작(); 앞 = await 링크(6); await 카드로(); await 평가(`document.querySelector("[data-kind=esc]").click()`); await 잠(900); await 뒤로(); await 잠(300); 뒤 = await 꼴(); 확인("카드 전체 보기 → 종류를 바꾼 뒤 → 뒤로: 종류까지 찾던 결과로", 같(뒤, 앞), [앞, 뒤]);
      // 펼쳐 둔 긴 본문은 다시 그리면 접히므로, 자리(px)가 아니라 눌렀던 카드가 화면에 보이는지로 본다
      await 시작(); const 긴 = await 평가(`(async()=>{for(const a of document.querySelectorAll("#out article[data-k]")){const t=a.querySelector(".text.fold.clip"),b=[...(t?.querySelectorAll(":is(button,.refbtn:not([data-rg]))[data-ref^='c']")||[])].pop();if(!b)continue;t.click();await new Promise(r=>setTimeout(r,500));b.scrollIntoView({block:"center"});b.click();await new Promise(r=>setTimeout(r,300));if(document.querySelector("#lawdlg").open)return a.dataset.k}return null})()`);
      if (긴) { await 카드로(); await 뒤로(); const 보임 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out article[data-k]")].find(x=>x.dataset.k===${JSON.stringify(긴)}),r=a.getBoundingClientRect();return[Math.round(r.top),Math.round(r.bottom),innerHeight]})()`); 확인("본문을 펼친 카드에서 카드 전체 보기 → 뒤로: 그 카드가 보임", 보임[0] >= -2 && 보임[0] < 보임[2] - 100, 보임); }
      else 확인("본문을 펼친 카드 속 번호 링크를 찾음", false);
    }
    // ☰ 메뉴를 오른쪽으로 밀어 닫기(2026-12-25): 손가락을 따라 나가고, 덜 밀거나 위아래·왼쪽이면 그대로, 밀던 자리의 단추는 안 눌리고, 닫은 뒤 뒤로가기 기록이 「닫기」와 같음
    if (await 평가(`!!document.querySelector("#sidemenu")`)) {
      await 보내기("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await 보내기("Page.navigate", { url: 주소 + "?menu" }); for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)) break; await 잠(100); } await 잠(400);
      const 메뉴 = () => 평가(`(()=>{const m=document.querySelector("#sidemenu"),r=m.getBoundingClientRect();return{열림:m.open,밀림:m.open?Math.round(r.right-innerWidth):0,남은꼴:m.getAttribute("style")||"",주소:location.pathname+location.search,기록:history.length}})()`);
      const 끌기 = async (dx, dy, 걸음, 쉼) => { const [x, y] = await 평가(`(()=>{const r=document.querySelector("#sidemenu .sm-i").getBoundingClientRect();return[r.x+90,r.y+r.height/2]})()`); await 보내기("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); let 중간; for (let i = 1; i <= 걸음; i++) { await 보내기("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 걸음, y: y + dy * i / 걸음 }] }); await 잠(쉼); } 중간 = await 메뉴(); 
        // 놓은 뒤 한 장면씩: 제자리로 온 메뉴가 다시 튀어나오거나 흐려지고, 뒤 어두운 막이 한 번에 바뀌던 것(열 때 움직임이 다시 돎, 2026-12-25)
        await 평가(`(()=>{const m=document.querySelector("#sidemenu"),s=performance.now(),F=window.__놓음=[],f=()=>{if(m.open)F.push([Math.round(m.getBoundingClientRect().right-innerWidth),+getComputedStyle(m).opacity,+getComputedStyle(m,"::backdrop").opacity]);if(performance.now()-s<420)requestAnimationFrame(f)};f()})()`);
        await 보내기("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await 잠(480); return [중간, { ...await 메뉴(), ...await 평가(`(()=>{const F=window.__놓음,열=document.querySelector("#sidemenu").open;let 거꾸로=0,막=0;for(let i=1;i<F.length;i++){거꾸로=Math.max(거꾸로,(F[i][0]-F[i-1][0])*(열?1:-1));막=Math.max(막,Math.abs(F[i][2]-F[i-1][2]))}return{장면:F.length,거꾸로,흐림:Math.min(...F.map(f=>f[1])),막:+막.toFixed(2)}})()`) }]; };
      const 열 = async () => { if (!(await 메뉴()).열림) { await 평가(`document.querySelector("#menubtn").click()`); await 잠(350); } return 메뉴(); };
      await 만짐(5, 5, true); const 처음 = await 열(); await 평가(`document.querySelector("#smclose").click()`); await 잠(400); const 닫기뒤 = await 메뉴();
      for (const [이름, dx, dy, 걸음, 쉼, 닫힐까] of [["길게 밀면 닫힘", 190, 6, 10, 30, true], ["짧게 튕겨도 닫힘", 80, 2, 3, 8, true], ["조금 밀면 제자리", 55, 3, 8, 60, false], ["왼쪽으로 밀면 그대로", -150, 4, 8, 20, false], ["위아래로 움직이면 그대로", 20, -160, 8, 20, false]]) {
        await 열(); const [중간, 끝] = await 끌기(dx, dy, 걸음, 쉼);
        확인(`☰ 메뉴: ${이름}`, 끝.열림 === !닫힐까 && !끝.남은꼴.replace(/animation:[^;]*none[^;]*|;/g, "").trim() && 끝.장면 > 3 && 끝.거꾸로 <= 1 && 끝.흐림 === 1 && 끝.막 < .35 && 끝.주소 === 처음.주소 && (dx <= 30 ? 중간.밀림 === 0 : 쉼 > 16 ? Math.abs(중간.밀림 - dx) <= 2 : 중간.밀림 > 0 /* 빠른 튕김은 브라우저가 움직임을 모아 보내 중간값이 늦다 */), { 중간, 끝 });
      }
      await 열(); await 끌기(190, 0, 8, 20); const 민뒤 = await 메뉴(); 확인("☰ 메뉴: 닫고 나면 다음에 열 때 나오는 움직임이 그대로", !민뒤.남은꼴.replace(/;/g, "").trim() && await 평가(`(()=>{document.querySelector("#menubtn").click();const a=document.querySelector("#sidemenu").getAnimations().map(x=>x.animationName).join();document.querySelector("#smclose").click();return a})()`) === "smin", 민뒤.남은꼴); await 잠(400); 확인("☰ 메뉴: 밀어서 닫아도 뒤로가기 기록은 「닫기」와 같음", 민뒤.기록 === 닫기뒤.기록 && !민뒤.열림, [닫기뒤.기록, 민뒤.기록]);
      await 열(); await 만짐(...await 평가(`(()=>{const r=document.querySelector("#smclose").getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`), true); await 잠(300); 확인("☰ 메뉴: 밀고 난 뒤에도 단추가 바로 눌림", !(await 메뉴()).열림);
      // 메뉴 → 자료 화면 → 뒤로가기면 메뉴가 열린 채로(2026-12-25). 브라우저가 화면을 되살린 때(?bf)와 새로 불러온 때 둘 다. 자료 화면에서 바꾼 화면 모드도 따라옴, 한 번 더 뒤로면 메뉴만 닫힘, 그다음에야 안내
      const 자료있음 = await 평가(`!!document.querySelector("#smlaws")`); // 공단 내규·법령이 없는 묶음(운영 준비 2)이면 있는 두 화면으로 본다
      for (const [길, 링크, 누를] of [["되살림", 자료있음 ? "#smlaws" : "#smhelp", ""], ["되살림", 자료있음 ? "#smrules" : "#smwhen", "#home"], ["새로", "#smwhen", ""], ["새로", 자료있음 ? "#smlaws" : "#smhelp", "#home"]]) {
        const 이름 = `☰ 메뉴 → ${링크.slice(1)} → ${누를 ? "ELISN으로 돌아가기" : "뒤로가기"}(${길})`, 결과 = `!!document.querySelector("#out article")`, 기다림 = async x => { for (let i = 0; i < 60; i++) { if (await 평가(x).catch(() => false)) return; await 잠(100); } };
        await 보내기("Page.navigate", { url: 주소 + (길 === "새로" ? "?x&" : "?bf&") + "q=" + encodeURIComponent("비상통화장치") }); await 기다림(결과); await 잠(300); await 만짐(5, 5, true); /* 이름 글자를 누르면 처음 화면으로 가니 빈 귀퉁이를 */
        if (길 === "새로") await 평가(`addEventListener("unload",()=>{})`); // 이 처리기가 있으면 브라우저가 되살리지 않고 새로 불러온다
        await 평가(`addEventListener("pageshow",e=>{window.__되살림=e.persisted})`); await 열(); const 가기전 = await 메뉴();
        await 만짐(...await 평가(`(()=>{const r=document.querySelector("${링크}").getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`), true); await 기다림(`!document.querySelector("#sidemenu")&&!!document.querySelector("#theme svg")&&document.readyState==="complete"`); await 잠(300);
        const 자료쪽 = await 평가(`(()=>{document.querySelector("#theme").click();document.querySelector("#tmenu [data-theme=dark]").click();return[location.pathname,history.length,document.documentElement.dataset.theme]})()`);
        await 평가(누를 ? `document.querySelector("${누를}").click()` : "history.back()").catch(() => { }); await 잠(300); await 기다림(결과); await 잠(300);
        const 옴 = await 메뉴(), 더 = await 평가(`({되살림:!!window.__되살림,모드:document.documentElement.dataset.theme||"",고름:document.querySelector("#tmenu [aria-checked=true]").dataset.theme,테두리:getComputedStyle(document.activeElement).outlineStyle,카드:document.querySelectorAll("#out article").length})`);
        확인(`${이름}: 메뉴가 열린 채로`, 옴.열림 && 옴.기록 === 자료쪽[1] && 옴.기록 === 가기전.기록 + 1 && 옴.주소 === 가기전.주소 && 더.카드 > 0 && 더.되살림 === (길 === "되살림") && 더.테두리 === "none", { 가기전, 자료쪽, 옴, 더 });
        확인(`${이름}: 거기서 바꾼 화면 모드가 따라옴`, 자료쪽[2] === "dark" && 더.모드 === "dark" && 더.고름 === "dark", [자료쪽, 더]); await 평가(`document.querySelector("#tmenu [data-theme=auto]").click()`);
        await 평가(`document.querySelector("#toast").hidden=true`); await 뒤로(); await 잠(200); const 닫은뒤 = await 메뉴(); 확인(`${이름}: 한 번 더 뒤로면 메뉴만 닫힘`, !닫은뒤.열림 && 닫은뒤.주소 === 가기전.주소 && !닫은뒤.남은꼴.replace(/;/g, "").trim() && !await 토스트뜸(), 닫은뒤);
        if (길 === "되살림") { await 뒤로(); 확인(`${이름}: 그다음 뒤로에서 안내`, await 토스트뜸() && !(await 메뉴()).열림); }
      }
      // 다른 화면에서 밝기·글자 크기를 바꾸고 뒤로·앞으로(2026-12-27): 되살아난 화면은 첫 장면부터 새 모습, 단추만 옛 색에서 서서히 바뀌지 않음, 그때까지 앞 화면을 붙잡음(옛 밝기 장면이 안 보임). 안 바꿨으면 붙잡지 않음(붙잡으면 뒤로가기가 느려짐)
      // 헤드리스 녹화는 붙잡은 동안에도 숨은 옛 장면을 찍어 실제 창과 다르다. 그래서 그림 대신 상태로 본다
      const 기다려 = async x => { for (let i = 0; i < 60; i++) { if (await 평가(x).catch(() => false)) return; await 잠(100); } }, 딸린 = [...await 평가(`!!document.querySelector("#smlaws")`) ? ["naegyu", "jaryo"] : [], "when", "help"];
      const 되살림보기 = `(()=>{window.__되={};if(window.__봄)return;window.__봄=()=>{const h=document.documentElement;return{모드:h.dataset.theme||"auto",글자:h.style.getPropertyValue("--fz"),바탕:getComputedStyle(document.body).backgroundColor,단추:[...document.querySelectorAll("button")].filter(b=>b.offsetWidth).slice(0,40).map(b=>getComputedStyle(b).backgroundColor+getComputedStyle(b).color).join()}};addEventListener("pageshow",e=>{if(e.persisted)requestAnimationFrame(()=>{__되.첫=__봄();setTimeout(()=>{__되.끝=__봄()},400)})});addEventListener("pagereveal",e=>{__되.붙잡음=!!e.viewTransition})})()`;
      const 되살림 = async (움직임, 이름, 모드, 글자, 붙잡음) => { await 평가(`history.${움직임}()`).catch(() => { }); await 기다려(`!!window.__되?.끝`); const r = await 평가(`window.__되`).catch(() => null) || {}, 줄임 = x => x && { ...x, 단추: x.단추.slice(0, 80) };
        확인(`${이름}: 첫 장면부터 새 모습`, r.첫 && JSON.stringify(r.첫) === JSON.stringify(r.끝) && r.첫.모드 === 모드 && r.첫.글자 === 글자, [줄임(r.첫), 줄임(r.끝)]); 확인(`${이름}: ${붙잡음 ? "다 그릴 때까지 앞 화면을 붙잡음" : "안 바꿨으니 붙잡지 않음"}`, r.붙잡음 === 붙잡음, r.붙잡음); };
      const 바꾸기 = async (...고름) => { for (const x of 고름) await 평가(`(()=>{document.querySelector("#theme")?.click();document.querySelector("#tmenu ${x}").click()})()`); await 잠(250); };
      for (const 쪽 of 딸린) {
        await 보내기("Page.navigate", { url: 주소 + "?bf&n=" + 쪽 + "&q=" + encodeURIComponent("비상통화장치") }); await 기다려(`!!document.querySelector("#out article")`); await 평가(되살림보기);
        const 열기 = async () => { await 보내기("Runtime.evaluate", { expression: `window.__되={};location.href="${쪽}.html?bf"`, userGesture: true }); /* 손으로 누른 이동이라야 브라우저가 떠난 화면을 보관한다 */ await 기다려(`!!document.querySelector("#theme svg")&&document.readyState==="complete"`); await 잠(200); await 평가(되살림보기); };
        if (쪽 === 딸린[0]) { await 열기(); await 되살림("back", `${쪽} → 그냥 뒤로`, "auto", "1", false); }
        await 열기(); await 바꾸기("[data-theme=dark]", "[data-fz='1']"); await 되살림("back", `${쪽}에서 어둡게·글자 크게 → 뒤로`, "dark", "1.15", true);
        if (쪽 !== "when") { /* 언제부터 의무는 떠날 때 자리를 적어(keep) 브라우저가 보관하지 않고 새로 읽는다: 처음부터 새 밝기 */ await 바꾸기("[data-theme=light]", "[data-fz='-1']"); await 되살림("forward", `첫 화면에서 밝게·글자 작게 → 앞으로(${쪽})`, "light", "1", true); } await 평가(`for(const k of ["theme","fz"])for(const p of ["elisn-","elisn-lab-"])localStorage.removeItem(p+k)`);
      }
      await 보내기("Emulation.setTouchEmulationEnabled", { enabled: false });
    }
    // 순서(2026-10-27, 폰 크롬)를 이 자료에 맞춰 옮김: 15.2 원문 창 → 아래 조항 목록에서 차례로 눌러 들어감 → 뒤로 한 번마다 직전 조항 → 15.2 → 닫힘. (15.2.1.1 창엔 형제 목록이 없어 15.2 → 15.2.1 → 15.2.1.1 로 두 번 들어감.) 원문 창은 모달이면 안 됨(모달은 CloseWatcher 가 붙어 폰 뒤로가기가 창을 먼저 닫음)
    for (const 방식 of ["뒤로", "Esc"]) {
      await 보내기("Page.navigate", { url: 주소 + "?o152" + 방식 }); for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article, #out .firstmsg")`)) break; await 잠(100); }
      await 잠(500); await 보내기("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 }); await 보내기("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 }); await 잠(100);
      await 평가(`(()=>{const i=document.querySelector("#q");i.value="전기안전장치";i.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(900);
      const 열었나 = await 평가(`(async()=>{ for(const b of document.querySelectorAll('#out :is(button,.refbtn:not([data-rg]))[data-ref^="c"]')){ if(b.textContent.trim()!=="15.2") continue; b.click(); await new Promise(r=>setTimeout(r,500)); return true; } return false; })()`); // 검색어 "전기안전장치" 카드 속 "15.2" 번호 링크 (제목만 있는 15.2 의 원문 창)
      확인(`15.2 시나리오(${방식}): 15.2 카드의 원문 창이 열림`, 열었나 && await 열림() && /^15.2$/.test(await 제목()), [열었나, await 제목()]);
      확인(`15.2 시나리오(${방식}): 원문 창은 모달이 아님(CloseWatcher 없음)`, await 평가(`!document.querySelector("#lawdlg").matches(":modal")`));
      const 길 = ["15.2.1", "15.2.1.1"], 번호들 = []; for (const n of 길) { const ok = await 평가(`(()=>{ const b=[...document.querySelectorAll("#lawbody .csl")].find(b=>b.dataset.n===${JSON.stringify(n)}||b.textContent.trim()===${JSON.stringify(n)}); if(!b) return false; b.click(); return true; })()`); await 잠(500); 번호들.push([ok, await 제목()]); }
      확인(`15.2 시나리오(${방식}): 아래 조항 15.2.1→15.2.1.1 로 이동`, 번호들.every((x, i) => x[0] && x[1] === 길[i]), 번호들);
      const 거꾸로 = []; for (const 기대 of ["15.2.1", "15.2"]) { if (방식 === "Esc") { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await 잠(600); } else await 뒤로(); 거꾸로.push([await 열림(), await 제목()]); 확인(`15.2 시나리오(${방식}): 한 번 누르면 ${기대}`, 거꾸로.at(-1)[0] && 거꾸로.at(-1)[1] === 기대, 거꾸로); }
      const 길이 = await 평가(`history.length`);
      if (방식 === "Esc") { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await 잠(600); } else await 뒤로();
      확인(`15.2 시나리오(${방식}): 한 번 더 누르면 창 닫힘·페이지 그대로·안내 없음`, !await 열림() && await 평가(`location.href.startsWith(${JSON.stringify(주소)})&&!!document.querySelector("#out article")&&document.querySelector("#toast").hidden`), await 평가(`[location.href,document.querySelector("#toast").hidden]`));
    }
    // 원문 창 글 속 조항 링크(2026-12-30, 12-31 운영에도): 누르면 그 조항, 읽던 곳을 누르면 읽던 자리
    if (await 평가(`fetch("index.html").then(r=>r.text()).then(t=>t.includes("const linkIn="))`)) { await 보내기("Page.navigate", { url: 주소 + "?q=8.8" }); for (let i = 0; i < 100; i++) { if (await 평가(`!!document.querySelector("#out article")`)) break; await 잠(100); } await 잠(400);
      await 평가(`[...document.querySelectorAll("#out article")].find(a=>/2019\\.3\\.28 ~/.test(a.querySelector(".meta").textContent)).querySelector('[data-act="law"]').click()`); for (let i = 0; i < 50; i++) { if (await 평가(`!!document.querySelector("#lawbody .refbtn")`)) break; await 잠(100); }
      const 창 = () => 평가(`[document.querySelector("#lawttl").textContent,document.querySelectorAll("#lawbody .refbtn").length,document.querySelector("#lawbody").scrollTop]`); await 평가(`{const b=document.querySelector("#lawbody");b.style.maxHeight="120px";b.scrollTop=40}`); const 앞 = await 창(), 말 = await 평가(`(()=>{const b=[...document.querySelectorAll("#lawbody .refbtn")].pop();b.click();return b.textContent})()`); await 잠(500); const 간 = await 창(); await 뒤로(); const 뒤 = await 창();
      확인("원문 창 글 속 조항: 누르면 그 조항, 뒤로 오면 읽던 자리", 앞[1] > 0 && 간[0] === 말 && JSON.stringify(앞) === JSON.stringify(뒤), [앞, 말, 간, 뒤]); await 평가(`document.querySelector("#lawbody").style.maxHeight=""`); }
    await 보내기("Page.navigate", { url: 주소 }); await 잠(800);
    ws.close();
  } catch (e) { if (e !== 여기까지) 실패.push(e.message.split("\n")[0]); }
  finally {
    닫기();
    서버?.close(); 서버?.closeAllConnections?.();
    await 잠(500); try { fs.rmSync(임시, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { }
  }
  if (실패.length) { console.log(`뒤로가기검사(${몫}) 실패 ${실패.length}건 (통과 ${통과})\n` + 실패.map(x => " - " + x).join("\n")); process.exit(1); }
  console.log(`뒤로가기검사(${몫}) 통과: ${통과}건`);
  process.exit(0);
})();
