// 검색 동의어·0건 기록 검사 (lab): (가) 옛 이름으로 찾아도 지금 유효한 조항이 첫 카드로 나오는지 (나) "무결과: 검색어" 이벤트가 정한 조건에서만 한 번 남는지
// 깜빡임검사.js 와 같은 방식(헤드리스 ego-lite). 사용: node 검색동의어검사.js [lab폴더] (빌드: node 사이트만들기.js --lab --out=<폴더>)
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab");
if (!ego) { console.log("검색동의어검사 건너뜀: ego-lite 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "검색동의어검사-")); let 서버, 통과 = 0; const 실패 = [];
  let 마지막 = "시작";
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`검색동의어검사 실패: 180초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 180000).unref();
  const 확인 = (이름, 참, 값) => { 마지막 = 이름; if (참) 통과++; else 실패.push(`${이름}${값 === undefined ? "" : " (실제: " + JSON.stringify(값) + ")"}`); };
  try {
    서버 = http.createServer((req, res) => {
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => 서버.listen(0, "127.0.0.1", r));
    const 주소 = `http://127.0.0.1:${서버.address().port}/`, 디버그포트 = await 빈포트();
    spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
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
    await 보내기("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    // 집계 함수는 운영에만 있다 → 가짜로 달아 이벤트를 모은다 (페이지 스크립트보다 먼저)
    await 보내기("Network.enable"); await 보내기("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter.com*"] }); // 운영 빌드에는 진짜 방문 세기가 들어 있어 아래 가짜를 덮어쓴다 → 막는다
    await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `window.__ev=[];window.goatcounter={count:e=>{if(/^(검색|무결과|연관): /.test(e.path))window.__ev.push(e)}};` }); // 검색 기록만 모은다. 단추·조항 세기(2026-12-24)는 인쇄검사 「세기」가 본다
    await 보내기("Page.navigate", { url: 주소 });
    for (let i = 0; i < 150; i++) { if (await 평가(`!!document.querySelector("#out article")`)) break; await 잠(100); }
    await 잠(500);
    const 치기 = async q => { await 평가(`(()=>{const i=document.querySelector("#q");i.focus();i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(600); };
    const 이벤트 = () => 평가(`window.__ev.map(e=>e.path)`);
    const 첫카드 = () => 평가(`(()=>{const a=document.querySelector("#out article");return a?{off:a.classList.contains("off"),text:a.textContent.replace(/\\s+/g," ").slice(0,400),label:(a.querySelector(".label")||{}).textContent||""}:null})()`);

    // (가) 옛 이름·현장 말로 찾으면 지금 유효한 조항이 첫 카드
    for (const [말, 기대] of [["비상정지장치", /추락방지안전장치/], ["카도어", /카문|카 문/], ["홀도어", /승강장문|승강장 문/], ["리밋스위치", /리미트/], ["개문출발방지장치", /문열림출발방지장치/], ["비상구출구", /비상구출문/]]) {
      await 치기(말); const c = await 첫카드();
      확인(`'${말}' 첫 카드가 지금 유효한 조항(적용 안 됨 아님)`, !!c && !c.off, c);
      확인(`'${말}' 첫 카드 글에 새 말`, !!c && 기대.test(c.text), c && c.text.slice(0, 120));
    }
    // 새 말로 찾아도 옛 이름 조항이 뒤에 따라 나오되, 첫 카드는 지금 조항
    await 치기("추락방지안전장치"); const 새 = await 첫카드(); 확인("'추락방지안전장치' 첫 카드가 지금 유효", !!새 && !새.off, 새);
    const 옛 = async q => { await 치기(q); return 평가(`[...document.querySelectorAll("#out article")].filter(a=>!a.classList.contains("off")).length`); };
    확인("'비상정지장치' 지금 유효 카드가 1장 이상", await 옛("비상정지장치") > 0);

    // 에스컬레이터의 비상정지장치는 멈춤 장치라 추락방지안전장치와 묶이지 않는다 (2026-12-24)
    const 종류로 = async k => { await 평가(`document.querySelector('[data-kind="${k}"]').click()`); for (let i = 0; i < 80; i++) { if (await 평가(`/결과|조항|건/.test(document.querySelector("#status").textContent)&&!/불러오는/.test(document.querySelector("#status").textContent)`)) break; await 잠(100); } };
    await 치기(""); await 종류로("esc");
    await 치기("비상정지장치"); const 에스 = await 첫카드(); 확인("에스컬레이터 '비상정지장치'는 에스컬레이터 기준이 나옴", !!에스 && /비상정지장치/.test(에스.text), 에스);
    await 치기("추락방지안전장치"); 확인("에스컬레이터 '추락방지안전장치'는 그 말이 글에 있는 카드만 나옴(비상정지장치 카드 없음)", await 평가(`[...document.querySelectorAll("#out article")].every(a=>/추락\\s*방지\\s*안전\\s*장치/.test(a.textContent))`), await 첫카드());
    await 치기(""); await 종류로("elev"); await 평가(`window.__ev.length=0`);

    // 조항 번호 끝에 붙은 점(6.1.8.)은 떼고 찾는다. 토씨가 붙거나 띄어 쓴 말도 같은 말로, "기타용도"는 다른 말 (2026-12-25)
    const 수 = async q => { await 치기(q); return 평가(`document.querySelector("#status").textContent.replace(/\\s+/g," ").trim()+"|"+(document.querySelector("#out article:not(.off) .label")||{}).textContent+"|"+document.querySelectorAll("#out .excl.part").length`); };
    for (const [ㄱ, ㄴ] of [["6.1.8.", "6.1.8"], ["3.1.6(16).", "3.1.6(16)"], ["타용도", "다른용도"], ["타 용도로", "다른용도"], ["소방통화시스템의", "소방활동통화시스템"], ["개문출발 방지장치의", "개문출발방지장치"], ["비상 구출구", "비상구출구"]]) { const x = await 수(ㄱ), y = await 수(ㄴ); 확인(`'${ㄱ}' 결과가 '${ㄴ}'와 같고 0건이 아님`, x === y && !/결과 0건/.test(x), [x, y]); }
    // 다른 종류 이름을 넣어 찾으면 그 종류로 건너가는 단추 (2026-12-25)
    const 건너 = () => 평가(`[...document.querySelectorAll("#out [data-kgo]")].map(b=>b.dataset.kgo+":"+b.dataset.rest).join()`);
    for (const [말, 기대] of [["덤웨이터 인터록", "dumb:인터록"], ["덤웨이터", "dumb:"], ["휠체어리프트", "wlv:,wli:"], ["경사형 엘리베이터 피트", "ince:피트"], ["엘리베이터", ""], ["조명", ""]]) { await 치기(말); const g = await 건너(); 확인(`'${말}' 건너가기 단추`, g === 기대, g); }
    await 치기("덤웨이터 인터록"); await 평가(`document.querySelector('#out [data-kgo="dumb"]').click()`);
    for (let i = 0; i < 80; i++) { if (await 평가(`document.querySelectorAll("#out article").length>0&&!/불러오는/.test(document.querySelector("#status").textContent)`)) break; await 잠(100); }
    확인("누르면 그 종류로 바뀌고 종류 이름은 검색칸에서 빠짐", await 평가(`document.querySelector('[data-kind="dumb"]').getAttribute("aria-checked")==="true"&&document.querySelector("#q").value==="인터록"&&document.querySelectorAll("#out article").length>0&&!document.querySelector("#out [data-kgo]")`));
    await 치기(""); await 종류로("elev"); await 평가(`window.__ev.length=0`);

    // 2026-12-25. 「언제부터 의무」 단추(④)는 그 화면이 있는 빌드(fixes.json when)에서만 본다
    { const 의무 = !!JSON.parse(fs.readFileSync(path.join(폴더, "data/fixes.json"), "utf8")).when;
      const 봄 = async q => { // 다시 그려진 것을 보고 바로 읽는다(정해 둔 시간만큼 기다리지 않게)
        await 평가(`(()=>{const o=document.querySelector("#out"),i=document.querySelector("#q");o.firstElementChild&&(o.firstElementChild.dataset.old=1);i.focus();i.value=${JSON.stringify(q)};i.dispatchEvent(new Event("input",{bubbles:true}))})()`);
        for (let i = 0; i < 100 && await 평가(`!!document.querySelector("#out>[data-old],#out>[aria-busy=true]")||!document.querySelector("#out").firstElementChild`); i++) await 잠(50); // aria-busy: 카드를 15장 먼저 그리고 나머지를 이어 붙이는 중
        return 평가(`(()=>{const o=document.querySelector("#out"),A=[...o.querySelectorAll(":scope>.list>article,:scope>.near>.list>article")],w=o.querySelector("[data-wgo]"),L=a=>a.querySelector(":scope>.head .label")?.textContent.trim()||"";return{친번호:[...o.querySelectorAll(":scope>.numtop>.list>article")].map(L).join(),건:+(document.querySelector("#status").textContent.match(/([\\d,]+)\\s*건/)||[0,"-1"])[1].replace(/,/g,""),상태:document.querySelector("#status").textContent.trim(),첫:A[0]?L(A[0]):"",제목:A[0]?.querySelector(":scope>.head .title").textContent||"",번호:A.map(L),글:A.map(a=>a.textContent.replace(/\\s+/g," ")).join("|"),단추:w?w.textContent+"→"+decodeURIComponent(w.getAttribute("href")):"",표준:o.querySelectorAll(".sxr").length,차례:[...o.children].map(e=>e.className.split(" ")[0]).join()}})()`); };
      // ① 지금 기준 17.1~17.3 은 큰 제목에만 있는 이름(장애인용·소방구조용·피난용)으로도 찾고, 왜 나왔는지 제목 앞에 보인다. 두 글자 말(피난)에는 붙이지 않는다
      for (const [말, 첫] of [["장애인용 거울", "17.1.5.2"], ["장애인용 10초", "17.1.5.4"], ["장애인용 엘리베이터 손잡이", "17.1.5.1"]]) { const r = await 봄(말); 확인(`'${말}' 첫 카드가 ${첫}이고 제목 앞에 이름`, r.첫 === 첫 && /^장애인용 엘리베이터 – /.test(r.제목), [r.첫, r.제목]); }
      { const r = await 봄("소방구조용 사다리"); 확인("'소방구조용 사다리'에 17.2.5.x 여럿", r.번호.filter(x => /^17\.2\.5\./.test(x)).length >= 4, r.번호); }
      { const r = await 봄("피난"), 없음 = await 평가(`document.querySelectorAll("#out .tsec").length`); 확인("'피난'에는 큰 제목 이름을 붙이지 않음", r.건 > 0 && 없음 === 0, [r.건, 없음]); }
      { const r = await 봄("거울"); 확인("이름 없이 '거울'만 치면 제목은 그대로", !/장애인용 엘리베이터 –/.test(r.글), r.제목); }
      // ② 네 자리 넘는 수는 쉼표가 있어도 없어도 같다. 쉼표로 친 2,000 이 "2000년"에 맞지 않고, 조항 번호 찾기는 그대로
      for (const [ㄱ, ㄴ] of [["1000N", "1,000N"], ["1600", "1,600"], ["카 지붕 2000N", "카 지붕 2,000N"], ["피난용 1000kg", "피난용 1,000kg"]]) { const x = await 봄(ㄱ), y = await 봄(ㄴ); 확인(`'${ㄱ}' = '${ㄴ}', 0건 아님`, x.건 > 0 && x.건 === y.건 && x.번호.join() === y.번호.join(), [x.건, y.건]); }
      { const r = await 봄("2,000"); 확인("'2,000'에 2000년이 안 나옴", r.건 > 0 && (await 평가(`[...document.querySelectorAll("#out mark")].every(m=>!/^2000/.test(m.textContent)||!/^\\s*년/.test(m.nextSibling?.textContent||""))`)), r.번호); }
      { const r = await 봄("1000N"), 앞 = await 평가(`[...document.querySelectorAll("#out>.list>article mark")].filter(m=>/\\d$/.test(m.previousSibling?.textContent||"")).map(m=>m.previousSibling.textContent.slice(-4)+m.textContent)`); 확인("'1000N'이 11,000 N 같은 더 큰 수에 안 맞음", r.건 > 0 && !앞.length, 앞); }
      { const r = await 봄("6.1.8"); 확인("조항 번호 '6.1.8'은 번호 차례 그대로", r.번호.slice(0, 3).join() === "6.1.8.1,6.1.8.2,6.1.8.3", r.번호.slice(0, 4)); if (fs.existsSync(path.join(폴더, "data/smart.json"))) 확인("조항 번호 '6.1.8'은 친 번호 카드 하나가 맨 위에 따로", r.친번호 === "6.1.8", r.친번호); }
      // 숫자+단위는 딱 그 수만(2026-12-26): 더 큰 수·소수·다른 단위(0.7 m, 17 m, 7 mm, 7 m/s, MRL)에 안 맞고, 띄어 써도·0이 붙어도(2.0 m) 같다. 표시된 글과 그 앞뒤 글자로 본다
      const 둘레 = () => 평가(`[...document.querySelectorAll("#out>.list>article mark")].filter(m=>!m.closest(".label")).map(m=>[(m.previousSibling?.textContent||"").slice(-2),m.textContent.replace(/\\s+/g," "),(m.nextSibling?.textContent||"").slice(0,2)])`);
      for (const [ㄱ, ㄴ, 꼴] of [["7m", "7 m", /^7(\.0+)? ?m$/i], ["2m", "2.0m", /^2(\.0+)? ?m$/i], ["0.5m", "0.50 m", /^0\.50* ?m$/i], ["1.5m", "1.5 m", /^1\.50* ?m$/i], ["5초", "5 초", /^5(\.0+)? ?초$/], ["50N", "50 N", /^50(\.0+)? ?N$/i], ["15mm", "15 mm", /^15(\.0+)? ?mm$/i]]) {
        const x = await 봄(ㄱ), 둘 = await 둘레(), y = await 봄(ㄴ), 길이 = t => { const k = /^([\d.,]+)\s*(mm|cm|m)$/i.exec(t); return k ? Math.round(k[1].replace(/,/g, "") * { mm: 1, cm: 10, m: 1000 }[k[2].toLowerCase()] * 1e4) / 1e4 : NaN; }, 틀 = 둘.filter(([a, m, b]) => !(꼴.test(m) || 길이(m) === 길이(ㄱ)) || /\d$|\d[.,]$/.test(a) || (/[a-z]$/i.test(m) && /^([a-z²³\d]|\/[a-z])/i.test(b)));
        확인(`'${ㄱ}'은 딱 그 수만, '${ㄴ}'와 같음`, x.건 > 0 && 둘.length > 0 && !틀.length && x.건 === y.건 && x.번호.join() === y.번호.join(), [x.건, y.건, 틀.slice(0, 5)]);
      }
      { await 봄("2m"); 확인("'2m'가 2.0 m도 찾음", (await 둘레()).some(([, m]) => /^2\.0/.test(m))); }
      { await 봄("승강로"); const 칩 = await 평가(`[...document.querySelectorAll("#relq .qd")].map(e=>e.getAttribute("aria-label"))`); 확인("연관 검색어에 2.0m 같은 겹치는 수가 없음", 칩.length > 0 && !칩.some(t => /\d\.\d*0(?!\d)/.test(t)), 칩); }
      // ③ 현장 말 세 짝
      for (const [ㄱ, ㄴ] of [["카운터", "균형추"], ["스크린", "칸막이"], ["구출구", "비상구출문"], ["카운터의", "균형추"], ["구출구를", "비상구출문"]]) { const x = await 봄(ㄱ), y = await 봄(ㄴ); 확인(`'${ㄱ}' 건수가 '${ㄴ}'와 같음`, x.건 > 0 && x.건 === y.건, [x.건, y.건]); }
      // ④ 설치시기·언제부터·의무 → 「언제부터 의무」의 그 장치. 없는 장치·다른 뜻(유지관리 의무자)에는 단추가 없다
      if (의무) for (const [말, 기대] of [["개문출발방지장치 설치시기", "문열림출발방지장치"], ["개문 설치시기", "문열림출발방지장치"], ["로프브레이크 설치시기", "상승과속방지장치"], ["비상통화장치는 언제부터", "통화장치"], ["브레이크 의무", "브레이크"]]) { const r = await 봄(말); 확인(`'${말}' → 「${기대}」 단추`, r.단추 === `「${기대}」 언제부터 의무인지 보기→when.html?q=${기대}`, r.단추); }
      for (const 말 of ["조속기 설치시기", "유지관리 의무자", "기준적용일", "개문출발방지장치"]) { const r = await 봄(말); 확인(`'${말}'에는 의무 단추 없음`, r.단추 === "", r.단추); }
      // ⑤ 조항은 없고 표준화에만 있는 말: 표준화가 안내보다 먼저
      for (const 말 of ["에어컨", "무적"]) { const r = await 봄(말); 확인(`'${말}' 표준화 자료가 바로 위에`, r.표준 > 0 && /^조항 0건$/.test(r.상태) && r.차례.startsWith("sx,"), [r.상태, r.차례]); }
      { const r = await 봄("zzqxv"); 확인("아무 데도 없는 말은 '결과 0건'과 안내", /^결과 0건$/.test(r.상태) && r.차례.startsWith("empty-msg"), [r.상태, r.차례]); }
      // 2026-12-26: MRL 단추, 숫자만 치기, 옛 말 세 짝, 끊긴 제목
      const 첫지금 = () => 평가(`/현재/.test(document.querySelector("#out>.list>article>.meta .pill")?.textContent||"")`), 엠 = () => 평가(`document.querySelector("#out [data-mrl]")?.dataset.rest||""`), 날 = async v => { await 평가(`(()=>{const d=document.querySelector("#d");d.value=${JSON.stringify(v)};d.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(400); };
      for (const [말, 기대] of [["mrl 조명", "조명"], ["Mrl 소방", "소방"], ["소방 조명 mrl", "소방 조명"], ["mrl", "승강로 내부 기계류"], ["조명", ""], ["mrl zzqxv", ""]]) { await 봄(말); const g = await 엠(); 확인(`'${말}' MRL 단추`, g === 기대, g); }
      await 봄("mrl 조명"); await 날("2010.5.1"); 확인("MRL 기준이 맞는 날짜(2010.5.1)에는 MRL 단추 없음", await 엠() === ""); await 날("2020.5.1"); 확인("그 뒤 날짜(2020.5.1)에는 단추가 '이 날짜 기준에서'", await 평가(`/^이 날짜 기준에서 「조명」 찾기$/.test(document.querySelector("#out [data-mrl]")?.textContent||"")`)); await 날("");
      await 봄("mrl 조명"); await 평가(`document.querySelector("#out [data-mrl]").click()`); await 잠(600); 확인("MRL 단추를 누르면 MRL 을 빼고 지금 기준이 먼저", await 첫지금() && await 평가(`document.querySelector("#q").value==="조명"&&!document.querySelector("#out [data-mrl]")`));
      for (const 말 of ["60", "75", "200", "450", "유입완충기", "유입 완충기", "유입식 완충기", "균형체인", "균형 체인의", "1차 소방", "2차 소방", "1차 소방운전"]) { await 봄(말); 확인(`'${말}' 첫 카드가 지금 기준`, await 첫지금(), await 평가(`document.querySelector("#out .label")?.textContent`)); }
      // 2026-12-26: 이름만 바뀐 말, 같은 길이·속도의 다른 단위, 옛 기준에만 나오는 말의 단추
      for (const 말 of ["가이드롤러", "비상발전기", "문틈새", "도어록", "조속기로프", "스프라켓", "스프로켓", "유량제한장치", "유압파워유니트", "UCMP", "ucmpm", "자동구출운전장치", "2 cm"]) { await 봄(말); 확인(`'${말}' 첫 카드가 지금 기준`, await 첫지금(), await 평가(`document.querySelector("#out .label")?.textContent`)); }
      for (const [ㄱ, ㄴ] of [["2 cm", "20mm"], ["50cm", "0.5m"], ["500mm", "0.5m"], ["1000mm", "1m"], ["60m/min", "1m/s"], ["105 m/min", "1.75m/s"]]) { const x = await 봄(ㄱ), y = await 봄(ㄴ); 확인(`'${ㄱ}'와 '${ㄴ}'는 같은 값`, x.건 > 0 && x.건 === y.건, [x.건, y.건]); }
      { await 봄("100m/min"); const v = (await 둘레()).map(x => x[1]); 확인("딱 떨어지지 않는 속도(100 m/min)는 m/s 로 안 바꿈", v.every(t => /^100 ?m\/min$/i.test(t)), v.slice(0, 5)); }
      const 옛말 = () => 평가(`document.querySelector("#out [data-now]")?.dataset.rest||""`);
      for (const [말, 기대] of [["권상기", "구동기"], ["로프브레이크", "상승과속방지장치"], ["유입완충기 스위치", "완충기 복귀"], ["유입완충기 작동스위치", "완충기 복귀"], ["승강장문의 개방", "승강장문 개방"], ["구동기", ""], ["조속기", ""], ["권상기 zzqxv", ""]]) { await 봄(말); const g = await 옛말(); 확인(`'${말}' 옛 말 단추`, g === 기대, g); }
      await 봄("권상기"); await 날("2010.5.1"); 확인("옛 날짜를 넣으면 옛 말 단추 없음", await 옛말() === ""); await 날("");
      await 봄("권상기"); await 평가(`document.querySelector("#out [data-now]").click()`); await 잠(600); 확인("옛 말 단추를 누르면 지금 기준이 먼저", await 첫지금() && await 평가(`document.querySelector("#q").value==="구동기"&&!document.querySelector("#out [data-now]")`));
      // 2026-12-26: 멈춤 버튼은 기준마다 이름이 다르다(정지장치·정지스위치·비상정지장치·비상정지스위치). 엘리베이터의 「비상정지장치」는 레일을 잡는 장치라 섞이면 안 된다
      const 이스톱말 = ["이스톱", "이스탑", "E-stop", "estop", "이멀전시스톱", "이멀전시 스톱", "이머전시 스탑", "emergency stop", "비상정지버튼", "비상정지 스위치", "정지 버튼을", "스톱 버튼"], 단추값 = () => 평가(`document.querySelector("#out [data-est]")?.dataset.rest||""`);
      { const 기준 = await 봄("이스톱"); 확인("'이스톱' 첫 카드 16.1.11.1, 피트 6.1.5.1도 앞쪽", 기준.첫 === "16.1.11.1" && 기준.번호.slice(0, 5).includes("6.1.5.1"), 기준.번호.slice(0, 6));
        const 표시 = await 평가(`[...document.querySelectorAll("#out>.list>article mark")].filter(m=>/(비상|완충|종단|기계적|전기적|작동하는)\\s*$/.test(m.previousSibling?.textContent||"")||/비상\\s*정지\\s*장치/.test(m.textContent)).map(m=>(m.previousSibling?.textContent||"").slice(-6)+m.textContent)`); 확인("'이스톱'에 레일 잡는 비상정지장치·완충 정지장치가 안 섞임", 표시.length === 0, 표시.slice(0, 5));
        for (const 말 of 이스톱말.slice(1)) { const r = await 봄(말); 확인(`'${말}'은 '이스톱'과 같음`, r.건 > 0 && r.건 === 기준.건 && r.번호.join() === 기준.번호.join(), [r.건, 기준.건]); } }
      for (const [말, 기대] of [["비상정지장치", "이스톱"], ["비상 정지 장치는", "이스톱"], ["이스톱", ""], ["추락방지안전장치", ""], ["비상정지장치 zzqxv", ""]]) { await 봄(말); const g = await 단추값(); 확인(`'${말}' 멈춤 버튼 단추`, g === 기대, g); }
      { const x = await 봄("비상 정지 장치"), y = await 봄("비상정지장치"), z = await 봄("추락방지 안전장치"), w = await 봄("추락방지안전장치"); 확인("띄어 쓴 '비상 정지 장치'·'추락방지 안전장치'도 붙여 쓴 것과 같음", x.건 > 0 && x.건 === y.건 && z.건 === w.건, [x.건, y.건, z.건, w.건]); }
      await 봄("비상정지장치"); await 평가(`document.querySelector("#out [data-est]").click()`); await 잠(600); 확인("멈춤 버튼 단추를 누르면 정지장치 조항이 먼저", await 평가(`document.querySelector("#q").value==="이스톱"&&document.querySelector("#out .label")?.textContent.trim()==="16.1.11.1"&&!document.querySelector("#out [data-est]")`));
      for (const [종, 첫] of [["esc", "5.12.3.8.1"], ["wlv", "5.5.14.5"], ["dumb", "14.2.2.2"], ["ince", "15.2.2.1"]]) { await 치기(""); await 종류로(종); const r = await 봄("이스톱"); 확인(`${종} '이스톱' 첫 카드 ${첫}`, r.첫 === 첫, [r.첫, r.건]); }
      await 치기(""); await 종류로("esc"); await 봄("비상정지장치"); 확인("에스컬레이터 '비상정지장치'에는 멈춤 버튼 단추 없음(그 말이 버튼)", await 단추값() === ""); await 치기(""); await 종류로("elev");
      { const r = await 봄("균형체인"); 확인("'균형체인'에 9.6 보상 수단", r.번호.slice(0, 4).filter(x => /^9\.6\./.test(x)).length >= 3, r.번호.slice(0, 5)); }
      for (const [ㄱ, ㄴ] of [["1차 소방", "17.2.8.7"], ["2차 소방", "17.2.8.8"]]) { const r = await 봄(ㄱ); 확인(`'${ㄱ}' 첫 카드 ${ㄴ}`, r.첫 === ㄴ, r.첫); }
      for (const [번호, 제목] of [["10.6.7", "카의 상승과속방지장치"], ["6.6.2.2", "안내표지 및 설명서"], ["10.6.12", "카의 상승과속방지장치"]]) { const r = await 봄(번호); 확인(`${번호} 제목이 문장 중간에서 안 끊김`, r.첫 === 번호 && r.제목.trim() === 제목, [r.첫, r.제목]); }
      // 2026-12-27 검사원이 실제로 찾았는데 0건이던 말: 이 고침이 든 화면에서만 본다(운영은 올린 뒤부터). 첫 카드는 지금 기준이고, 기준 글 쪽 말의 결과는 그대로다
      if (/피난용발전기/.test(fs.readFileSync(path.join(폴더, "index.html"), "utf8"))) {
        for (const [말, 첫, 도] of [["인장추 스위치", "10.2.2.1.6", "9.9.11.3"], ["소방용 조명", "17.2.9.1", "17.2.8.7"], ["손끼임 수평", "7.6.2.2.1", "8.6.7.5"], ["비접촉센서 화물용", "7.6.2.3", "7.5.2.2"], ["비접촉식 센서", "7.6.2.2.1", "3.1.10(5)"], ["비상운전장치 복귀", "16.1.6.1", "17.2.8.7"], ["피난용 발전", "17.3.4.2", "17.3.5.8"], ["피난용 발전기", "17.3.4.2", "17.3.5.8"], ["장애인용주조작반 10초", "17.1.5.4", "3.1.10(12)"]]) { const r = await 봄(말); 확인(`'${말}' 첫 카드 ${첫}, ${도}도 나옴`, r.첫 === 첫 && r.번호.includes(도) && await 첫지금(), [r.건, r.번호.slice(0, 8)]); }
        for (const [ㄱ, ㄴ] of [["소방용 조명", "소방구조용 조명"], ["비상운전장치 복귀", "비상운전 복귀"], ["피난용 비상발전기", "피난용 발전기"], ["장애인용 주 조작반 10초", "장애인용주조작반 10초"], ["ㅋ ㅈㅂ ㅈㅁ", "ㅋㅈㅂ ㅈㅁ"]]) { const x = await 봄(ㄱ), y = await 봄(ㄴ); 확인(`'${ㄱ}' = '${ㄴ}', 0건 아님`, x.건 > 0 && x.건 === y.건 && x.번호.join() === y.번호.join(), [x.건, y.건]); }
        for (const [말, 틀] of [["발전기", /예비\s*전원|보조\s*전원/], ["조작반", /등록\s*버튼/]]) { await 봄(말); const m = await 평가(`[...document.querySelectorAll("#out>.list>article mark")].map(m=>m.textContent)`); 확인(`'${말}'만 치면 다른 말은 안 섞임`, m.length > 0 && !m.some(t => 틀.test(t)), m.slice(0, 5)); }
        { const r = await 봄("피난용도로"); 확인("'피난용도로'(피난 용도로)는 종류 이름으로 안 띄움", r.건 > 0 && r.건 < 10, r.건); }
      }
      // 2026-12-29 검사원이 찾았는데 0건이던 말: 발가락보호 = 발보호판(8.7.2), 이 종류에 없고 다른 종류에 있는 말은 그 종류로 가는 단추. 이 고침이 든 화면에서만 본다
      if (/발가락보호/.test(fs.readFileSync(path.join(폴더, "index.html"), "utf8"))) {
        const 기준 = await 봄("발보호");
        for (const 말 of ["발가락보호", "발가락 보호판", "발가락보호대", "발가락"]) { const r = await 봄(말); 확인(`'${말}' = '발보호', 8.7.2가 나오고 첫 카드는 지금 기준`, r.건 > 0 && r.건 === 기준.건 && r.번호.join() === 기준.번호.join() && r.번호.includes("8.7.2") && await 첫지금(), [r.건, r.번호]); }
        for (const [종류이름, 말, 기대, 갈] of [["esc", "발보호판", "elev:발보호판,ince:발보호판", "elev"], ["esc", "발가락", "elev:발가락,ince:발가락", "elev"], ["ince", "손잡이 속도", "esc:손잡이 속도", "esc"]]) {
          await 치기(""); await 종류로(종류이름); await 치기("zzqxv"); 확인(`${종류이름}: 어디에도 없는 말은 단추 없음`, await 건너() === "", await 건너());
          await 치기("조명"); 확인(`${종류이름}: 찾아진 말은 단추 없음`, await 건너() === "", await 건너());
          await 치기(말); const g = await 건너(); 확인(`${종류이름} '${말}' 다른 종류 단추`, g === 기대, g);
          await 평가(`document.querySelector('#out [data-kgo="${갈}"]')?.click()`); await 잠(700);
          확인(`${종류이름} '${말}' 단추를 누르면 그 종류에서 찾아짐`, await 평가(`document.querySelector('[data-kind="${갈}"]').getAttribute("aria-checked")==="true"&&document.querySelector("#q").value===${JSON.stringify(말)}&&document.querySelectorAll("#out>.list>article").length>0`));
        }
        await 치기(""); await 종류로("elev");
      }
      // 단추로 넘어간 화면: 그 장치만 남아 펼쳐져 있고, 돌아오면 찾던 말 그대로
      if (의무) { await 봄("개문출발방지장치 설치시기"); await 평가(`document.querySelector("[data-wgo]").click()`); await 잠(1200);
      확인("의무 화면에 그 장치 한 줄만 펼쳐짐", await 평가(`(()=>{const v=[...document.querySelectorAll(".art")].filter(d=>!d.hidden);return v.length===1&&v[0].open&&v[0].querySelector("b").textContent==="문열림출발방지장치"})()`));
      await 평가(`document.querySelector("#home").click()`); await 잠(1500);
      확인("돌아오면 찾던 말 그대로이고 메뉴는 안 열림", await 평가(`document.querySelector("#q").value==="개문출발방지장치 설치시기"&&!document.querySelector("#sidemenu").open&&!!document.querySelector("[data-wgo]")`)); }
      await 치기(""); await 평가(`window.__ev.length=0`);
    }

    // (나) 0건 기록
    await 평가(`window.__ev.length=0`);
    await 치기("zzqxv"); await 잠(2000);
    let ev = await 이벤트(); 확인("0건 검색어는 2초 뒤 '무결과: 검색어' 한 번", ev.length === 1 && ev[0] === "무결과: zzqxv", ev);
    확인("이벤트 모양(event:true, 제목에 종류)", await 평가(`window.__ev[0].event===true&&/엘리베이터/.test(window.__ev[0].title)`));
    확인("최근 검색어에는 안 들어감", await 평가(`Object.keys(localStorage).filter(k=>/recent/.test(k)).every(k=>!(localStorage.getItem(k)||"").includes("zzqxv"))`));
    await 치기("zzqxv"); await 잠(2000); ev = await 이벤트(); 확인("같은 말은 또 안 셈", ev.length === 1, ev);
    await 평가(`window.__ev.length=0`);
    await 치기("비상정지장치"); await 잠(2000); ev = await 이벤트(); 확인("결과 있는 검색은 무결과로 안 셈", ev.every(p => !/^무결과/.test(p)), ev);
    await 치기("권상기"); await 평가(`(()=>{const d=document.querySelector("#d");d.value="2025.1.1";d.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(2200);
    ev = await 이벤트(); 확인("날짜 때문에 줄어든 건 무결과로 안 셈", ev.every(p => !/^무결과/.test(p)), ev);
    await 평가(`(()=>{const d=document.querySelector("#d");d.value="";d.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(300);
    await 평가(`window.__ev.length=0`);
    for (const q of ["12345678", "010 1234 5678", "abc@def.com", "x"]) { await 치기(q); await 잠(2200); }
    ev = await 이벤트(); 확인("숫자 6자리 이상·@·한 글자는 안 셈", ev.length === 0, ev);
    await 평가(`document.querySelector("#favonly").click()`); await 잠(300);
    await 치기("zzqxw"); await 잠(2200); ev = await 이벤트(); 확인("즐겨찾기만으로 0건인 때는 안 셈", ev.length === 0, ev);
    await 평가(`document.querySelector("#favonly").click()`); await 잠(300);
    const 표준있음 = await 평가(`!document.querySelector("#stdgo").hidden`);
    if (표준있음) { await 평가(`document.querySelector("#stdgo").click()`); await 잠(500); await 치기("zzqxy"); await 잠(2200); ev = await 이벤트(); 확인("표준화 자료만 보는 중 0건은 안 셈", ev.length === 0, ev); await 평가(`document.querySelector("#stdgo").click()`); }

    ws.close();
  } catch (e) { 실패.push(e.message.split("\n")[0]); }
  finally {
    닫기();
    서버?.close(); 서버?.closeAllConnections?.();
    await 잠(500); try { fs.rmSync(임시, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { }
  }
  if (실패.length) { console.log(`검색동의어검사 실패 ${실패.length}건 (통과 ${통과})\n` + 실패.map(x => " - " + x).join("\n")); process.exit(1); }
  console.log(`검색동의어검사 통과: ${통과}건`);
  process.exit(0);
})();
