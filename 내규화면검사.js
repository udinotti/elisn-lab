// 공단 내규 화면 검사 (lab): 긴 화면·짧은 화면을 오가도 좌우로 튀지 않는지, 상자 안 글자가 가운데인지, 돌아가기 단추가 하나인지, Esc 가 한 단계씩 나가는지, 본문 속 조 잇기·내규 안 찾기·즐겨찾기, 내규 모두 열기, 글자 흐림, 다섯 폭 넘침, 빠르기, 새로 고침 깜빡임, 인쇄, 인터넷 없을 때 (헤드리스 ego-lite, 뒤로가기검사.js 와 같은 방식)
// 사용: node 내규화면검사.js [lab폴더] [사진폴더]
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), net = require("net"), { spawn } = require("child_process"), { profileKill, staleKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab"), 사진폴더 = process.argv[3];
const 운영 = !fs.readFileSync(path.join(폴더, "index.html"), "utf8").includes("elisn-lab-theme"); // 운영엔 법령·자료가 국가법령정보센터 것만 있어(공개자료.js) 자료 수와 보기 말이 다르다
const 공시만 = !(f => fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf8")).tag)(path.join(폴더, "data/naegyu.json")); // 공시되지 않은 지침 37개를 잠시 내린 판(공개자료.js 「지침싣나」, 2027-01-01): 지침에만 있던 말과, 그만큼 줄어든 이은 곳 수가 다르다
if (!ego) { console.log("내규화면검사 건너뜀: ego-lite 없음"); process.exit(0); }
const 빈포트 = () => new Promise(r => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const 잠 = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".webmanifest": "application/manifest+json" };

(async () => {
  staleKill();
  const 임시 = fs.mkdtempSync(path.join(os.tmpdir(), "내규화면검사-")); let 서버, 받은그림 = [], 통과 = 0, 마지막 = "시작"; const 실패 = [];
  const 닫기 = () => profileKill(임시);
  setTimeout(() => { console.log(`내규화면검사 실패: 240초 넘게 걸림(어디서: ${마지막})`); 닫기(); process.exit(1); }, 240000).unref();
  const 확인 = (이름, 참, 값) => { 마지막 = 이름; if (참) 통과++; else 실패.push(`${이름}${값 === undefined ? "" : " (실제: " + JSON.stringify(값) + ")"}`); };
  try {
    서버 = http.createServer((req, res) => {
      받은그림.push(req.url);
      let p = path.join(폴더, decodeURIComponent(req.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html";
      if (!p.startsWith(폴더) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => 서버.listen(0, "127.0.0.1", r));
    const 주소 = `http://127.0.0.1:${서버.address().port}/naegyu.html`, 디버그포트 = await 빈포트();
    spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", `--remote-debugging-port=${디버그포트}`, `--user-data-dir=${임시}`, "about:blank"], { stdio: "ignore" });
    let 쪽;
    for (let i = 0; i < 100 && !쪽; i++) { try { 쪽 = (await (await fetch(`http://127.0.0.1:${디버그포트}/json`)).json()).find(x => x.type === "page"); } catch { } if (!쪽) await 잠(200); }
    if (!쪽) throw new Error("ego-lite 에 연결하지 못함");
    const ws = new WebSocket(쪽.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const 대기 = new Map(), 오류 = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === "Runtime.exceptionThrown") 오류.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] || m.params.exceptionDetails.text); if (m.id && 대기.has(m.id)) { 대기.get(m.id)(m); 대기.delete(m.id); } };
    const 보내기 = (method, params = {}) => new Promise((r, j) => { const 내id = ++id, 끝 = setTimeout(() => { 대기.delete(내id); j(new Error(method + ": 응답 없음 15초")); }, 15000); 대기.set(내id, m => { clearTimeout(끝); m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result); }); ws.send(JSON.stringify({ id: 내id, method, params })); });
    const 평가 = async x => { const r = await 보내기("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "평가 오류"); return r.result.value; };
    const 기다림 = async x => { for (let i = 0; i < 80; i++) { if (await 평가(x).catch(() => 0)) return true; await 잠(100); } return false; };
    const 누름 = s => 평가(`document.querySelector(${JSON.stringify(s)}).click()`);
    const esc = async () => { for (const type of ["keyDown", "keyUp"]) await 보내기("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await 잠(350); };
    const 화면 = async (width, height, mobile, deviceScaleFactor = 2) => { await 보내기("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile }); await 보내기("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 }); }; // 폰은 손가락 화면(hover 없음)으로
    const 찍기 = async 이름 => { if (!사진폴더) return; fs.mkdirSync(사진폴더, { recursive: true }); fs.writeFileSync(path.join(사진폴더, 이름 + ".png"), Buffer.from((await 보내기("Page.captureScreenshot", { format: "png" })).data, "base64")); };
    const 열기 = async (뒤 = "") => { await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 주소 + 뒤 }); return 기다림(`!!document.querySelector(".row,.art")`); };
    const 상태 = () => 평가(`({h:decodeURIComponent(location.hash),open:document.querySelectorAll("details.art[open]").length,q:document.querySelector("#q").value,g:document.querySelector("#gs [aria-checked=true]")?.dataset.g,list:!document.querySelector("#hd").hidden,path:location.pathname})`);
    const 왼쪽 = () => 평가(`document.querySelector(".wrap").getBoundingClientRect().left`);
    const 돌아가기 = () => 평가(`[...document.querySelectorAll(".back")].filter(e=>e.getClientRects().length).map(e=>e.textContent.trim())`);
    // 줄 안 글자(제목)가 실제로 칠해진 높이의 가운데와 줄 가운데의 차이(px). + 는 아래로 처짐
    const 글자치우침 = async (줄, 글) => {
      const n = await 평가(`document.querySelectorAll(${JSON.stringify(줄)}).length`), 값 = [];
      for (let i = 0; i < Math.min(n, 6); i++) {
        const b = await 평가(`(()=>{const e=document.querySelectorAll(${JSON.stringify(줄)})[${i}],t=e.querySelector(${JSON.stringify(글)});e.scrollIntoView({block:"center",behavior:"instant"});const b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(t);const c=r.getClientRects()[0];return r.getClientRects().length>1&&t.children.length===0?null:{x:c.left+scrollX,y:b.top+scrollY,w:c.width,h:b.height}})()`);
        if (!b) continue;
        const 사진 = (await 보내기("Page.captureScreenshot", { format: "png", clip: { x: b.x, y: b.y, width: b.w, height: b.h, scale: 1 } })).data;
        값.push(await 평가(`(async()=>{const m=await createImageBitmap(await(await fetch("data:image/png;base64,${사진}")).blob()),c=new OffscreenCanvas(m.width,m.height).getContext("2d");c.drawImage(m,0,0);const d=c.getImageData(0,0,m.width,m.height).data,W=m.width,H=m.height,s=H/${b.h},k=(W*(H>>3)+1)*4;let a=H,z=0;for(let y=Math.ceil(2*s);y<H-2*s;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;if(Math.abs(d[p]-d[k])+Math.abs(d[p+1]-d[k+1])+Math.abs(d[p+2]-d[k+2])>150){a=Math.min(a,y);z=Math.max(z,y)}}return (a+z+1-H)/2/s})()`));
      }
      값.sort((a, b) => a - b); return +값[값.length >> 1].toFixed(2);
    };
    await 보내기("Page.enable"); await 보내기("Runtime.enable"); await 보내기("Emulation.setScrollbarsHidden", { hidden: false }); await 보내기("Emulation.setFocusEmulationEnabled", { enabled: true });
    await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }, { name: "prefers-reduced-motion", value: "reduce" }] });

    for (const [기기, w, h, 폰] of [["PC", 1280, 1500, false], ["폰", 390, 844, true]]) {
      await 화면(w, h, 폰); 확인(`${기기}: 목록이 열림`, await 열기());
      if (!폰) { const 막대 = await 평가("innerWidth-document.documentElement.clientWidth"); 확인("PC: 스크롤 막대가 자리를 차지함(튐 시험이 되는 조건)", 막대 > 0, 막대); }
      const x0 = await 왼쪽(); await 찍기(`${기기}_목록`);
      await 누름('#gs [data-g="0"]'); await 잠(200); const x1 = await 왼쪽(); await 찍기(`${기기}_분류`);
      for (const [이름, 글] of [["이름", "b"], ["날짜", "time"], ["화살표", ".go"]]) { const v = await 글자치우침(".row", 글); if (process.env.재기) console.log(기기, "목록", 이름, v); 확인(`${기기}: 내규 목록 줄 ${이름} 가운데`, Math.abs(v) <= 1, v); }
      확인(`${기기}: 목록의 돌아가기는 ELISN으로 하나`, JSON.stringify(await 돌아가기()) === '["ELISN으로 돌아가기"]', await 돌아가기());
      await 누름(".row"); await 기다림(`!!document.querySelector(".art")`); await 잠(200); const x2 = await 왼쪽(); await 찍기(`${기기}_내규`);
      확인(`${기기}: 긴 화면과 짧은 화면의 왼쪽 자리가 같음`, x0 === x1 && x1 === x2, [x0, x1, x2]);
      확인(`${기기}: 내규 안 돌아가기는 내규 목록 하나`, JSON.stringify(await 돌아가기()) === '["내규 목록"]', await 돌아가기());
      for (const [이름, 글] of [["조 번호", ".no"], ["조 제목", ".tt"]]) { const v = await 글자치우침("details.art>summary:has(.no)", 글); if (process.env.재기) console.log(기기, 이름, v); 확인(`${기기}: ${이름} 글자 가운데`, Math.abs(v) <= 1, v); }
      await 평가("scrollTo(0,0)");
      await 누름("details.art>summary"); await 잠(150); 확인(`${기기}: 조를 누르면 펼쳐짐`, (await 상태()).open === 1);
      for (const [색, 값] of [["어둡게", "dark"], ["밝게", "light"]]) {
        await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: 값 }, { name: "prefers-reduced-motion", value: "reduce" }] }); await 잠(250);
        const v = await 글자치우침("details.art[open]>.bd", ":scope>:first-child"); if (process.env.재기) console.log(기기, 색, "펼친 내용", v); 확인(`${기기} ${색}: 펼친 내용 위아래 가운데`, Math.abs(v) <= 1, v);
        const 바탕 = await 평가(`[".bd","summary"].map(s=>getComputedStyle(document.querySelector("details.art[open]>"+s)).backgroundColor)`); 확인(`${기기} ${색}: 펼친 내용과 누르는 줄의 바탕이 다름`, 바탕[0] !== 바탕[1], 바탕);
        await 평가("scrollTo(0,0)"); await 찍기(`${기기}_펼침_${색}`);
      }
      await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }, { name: "prefers-reduced-motion", value: "reduce" }] });
      await esc(); let s = await 상태(); 확인(`${기기}: Esc 1 → 펼친 조가 접힘`, s.open === 0 && !s.list, s);
      await esc(); s = await 상태(); 확인(`${기기}: Esc 2 → 고른 분류 목록`, s.list && s.g === "0", s);
      await esc(); s = await 상태(); 확인(`${기기}: Esc 3 → 전체 목록`, s.list && s.g === "-1", s);
      await esc(); s = await 상태(); 확인(`${기기}: 첫 화면에서 Esc 는 그대로`, s.list && s.path.endsWith("/naegyu.html"), s);
    }
    // 분류 단추: PC 에서는 창이 좁아도 모두 화면 안에 보여서 마우스로 눌린다(좌표로 확인). 폰은 한 줄이고 옆으로 밀면 끝까지 나온다
    for (const w of [560, 860, 1280]) {
      await 화면(w, 900, false); await 열기();
      const 못누름 = await 평가(`[...document.querySelectorAll("#gs .qd")].filter(b=>{const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth||!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}).map(b=>b.textContent)`);
      확인(`PC ${w}폭: 분류 단추가 모두 눌림`, !못누름.length && await 평가(`document.querySelectorAll("#gs .qd").length===L.g.length+1`), 못누름);
    }
    await 화면(360, 780, true); await 열기();
    확인("폰: 분류 단추는 한 줄이고 밀면 끝까지 보임", await 평가(`(()=>{const s=document.querySelector("#gs"),b=[...s.children],한줄=new Set(b.map(x=>x.offsetTop)).size===1;s.scrollLeft=9999;const r=b[b.length-1].getBoundingClientRect();return 한줄&&r.right<=innerWidth&&r.left>0})()`));
    // 찾기: 결과에서 조로 바로 들어갔으면 Esc 한 번에 결과로, 또 누르면 찾은 말이 지워짐
    await 화면(1280, 900, false); await 열기();
    await 평가(`(()=>{const q=document.querySelector("#q");q.focus();q.value="출장";q.dispatchEvent(new Event("input",{bubbles:true}))})()`); 확인("찾은 결과가 나옴", await 기다림(`!!document.querySelector(".hit")`));
    await 누름(".hit"); await 기다림(`!!document.querySelector("details.art[open]")`); await 잠(200);
    확인("찾은 결과로 연 내규에도 출처 안내가 보임", await 평가(`document.querySelector("#src").getClientRects().length>0`));
    확인("찾은 조 안 돌아가기는 찾은 결과 하나", JSON.stringify(await 돌아가기()) === '["찾은 결과"]', await 돌아가기());
    await esc(); let s = await 상태(); 확인("Esc → 찾은 결과로", s.list && s.q === "출장", s);
    await esc(); s = await 상태(); 확인("Esc → 찾은 말이 지워짐", s.list && s.q === "" && !(await 평가(`!!document.querySelector(".hit")`)), s);
    // 긴 조를 내려가도 그 조 제목이 위 막대 바로 아래에 붙어 있고, 그 줄을 눌러 접으면 그 조가 그 자리에 남는다 (2026-12-30). 글자를 키워도 같게
    if (!(await 평가(`document.documentElement.outerHTML.includes("--hz:")`))) console.log("건너뜀(lab 전용): 펼친 조 제목 따라오기");
    else for (const [기기, w, h, 폰] of [["PC", 1280, 900, false], ["폰", 360, 740, true]]) for (const 배율 of [1, 1.3]) {
      await 화면(w, h, 폰); await 열기("#1628/" + encodeURIComponent("제38조")); await 기다림(`!!document.querySelector("details.art[open]")`); await 평가(`document.documentElement.style.setProperty("--fz",${배율})`); await 잠(900);
      const 붙음 = await 평가(`(async()=>{const e=document.querySelector("details.art[open]"),s=e.firstElementChild,H=()=>document.querySelector("header").getBoundingClientRect().bottom,o=[];for(const p of [.2,.5,.8]){scrollTo({top:scrollY+e.getBoundingClientRect().top+e.getBoundingClientRect().height*p,behavior:"instant"});await new Promise(r=>requestAnimationFrame(r));const r=s.getBoundingClientRect();o.push(Math.abs(r.top-H())<=2&&s.contains(document.elementFromPoint(r.x+60,r.y+r.height/2)))}s.click();await new Promise(r=>setTimeout(r,200));o.push(!e.open&&Math.abs(e.getBoundingClientRect().top-H())<=2);return o})()`);
      확인(`${기기} 글자 ${배율}배: 긴 조를 내려가도 제목이 위에 붙어 있고, 접으면 그 조가 그 자리에 있음`, 붙음.every(Boolean), 붙음); }
    await 화면(1280, 900, false); await 열기();
    // 빨리 두 번 눌러도 내규 화면 밖으로 나가지 않음
    await 누름(".row"); await 기다림(`!!document.querySelector(".art")`); await 평가(`document.querySelector("#tolist")?.click();document.querySelector("#tolist")?.click()`); await 잠(500);
    s = await 상태(); 확인("돌아가기를 빨리 두 번 눌러도 내규 목록", s.list && s.path.endsWith("/naegyu.html"), s);
    // 화면·글자 메뉴가 열려 있으면 Esc 는 그 메뉴만 닫음
    await 누름(".row"); await 기다림(`!!document.querySelector(".art")`); await 누름("#theme"); await esc();
    확인("Esc 는 열린 화면·글자 메뉴만 닫음", await 평가(`document.querySelector("#tmenu").hidden&&document.querySelector("#hd").hidden`));
    // 주소로 바로 열어도 같은 순서
    const 바로 = await 평가("location.hash"); await 열기(바로); await 기다림(`!!document.querySelector(".art")`); await esc(); s = await 상태(); 확인("주소로 바로 연 내규에서 Esc → 목록", s.list && !s.h, s);
    // 비슷한 말: 짝 목록의 일상 말은 실제로 거의 안 나오고 권하는 말은 모두 나와야 한다(내규를 새로 받으면 여기서 걸림)
    await 화면(390, 844, true); await 열기(); const 치기 = async 말 => { await 평가(`(()=>{const q=document.querySelector("#q");q.value=${JSON.stringify(말)};q.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(300); await 기다림(`!!T&&!!document.querySelector("#out .say,#out .empty")`); };
    const 권함 = () => 평가(`[...document.querySelectorAll("[data-alt]")].map(b=>b.dataset.alt)`);
    await 치기("핸드폰"); 확인("핸드폰 → 통신보조비·휴대전화를 권함", JSON.stringify(await 권함()) === '["통신보조비","휴대전화"]', await 권함()); await 찍기("비슷한말");
    const 안맞음 = await 평가(`ALT.flatMap(([k,w,늘])=>[...k.filter(x=>!늘&&cnt(x,1)>NEAR),...w.filter(x=>!cnt(x))])`); 확인("비슷한 말 짝이 내규와 맞음", 안맞음.join() === (공시만 ? "태블릿PC" : ""), 안맞음); // 태블릿PC: 내린 지침에만 있는 말. 없는 말은 화면이 권하지 않는다
    if (공시만) { await 치기("아이패드"); 확인("없는 말(태블릿PC)은 권하지 않음", !(await 권함()).length, await 권함()); await 치기("핸드폰"); }
    await 누름("[data-alt]"); await 잠(200); 확인("권한 말을 누르면 그 말로 찾음", await 평가(`document.querySelector("#q").value==="통신보조비"&&!!document.querySelector(".hit")&&!document.querySelector("[data-alt]")`));
    // 두 글자 말이 다른 낱말 속에 걸린 곳은 지우지 않고 뒤로, 첫 화면에서 넘어온 말(?q=)로 바로 찾음 (2026-12-30)
    if (!(await 평가(`typeof wordIn==="function"`))) console.log("건너뜀(lab 전용): 낱말 속에 걸린 곳 뒤로, 내규로 이어 찾기");
    else {
      for (const [말, 첫째] of [["전보", "직원전보지침"], ["여비", "여비규정"], ["휴가", 공시만 ? "복무규정" : "연차휴가 나눔 운영 지침"]]) { await 치기(말); const v = await 평가(`[list.f[0].r.n,list.f.every(d=>d.h.every((b,i)=>!i||b.x||d.h[i-1].x||d.h[i-1].l<=b.l))]`); 확인(`「${말}」 → ${첫째}이 맨 위, 낱말 속에 걸린 곳은 뒤`, v[0] === 첫째 && v[1], v); }
      await 치기("당직"); const 당직 = await 평가(`[list.f.slice(0,3).every(d=>/(^|[^가-힣])당직/.test(raw(d.h[0]))),list.f.reduce((n,d)=>n+d.h.length,0)===cnt("당직")]`); 확인("「당직」 → 당직이 낱말로 있는 내규가 앞, 나머지도 안 지움", 당직.every(Boolean), 당직);
      await 치기("산재"); 확인("산재 → 많이 나와도 산업재해를 권함", (await 권함()).join() === "산업재해", await 권함());
      await 치기("관사"); 확인("관사 → 사택·숙소를 권함", (await 권함()).join() === "사택,숙소", await 권함());
      await 열기("?q=" + encodeURIComponent("사택")); 확인("?q= 로 열면 그 말로 찾음", await 기다림(`!!document.querySelector(".hit")&&document.querySelector("#q").value==="사택"`)); await 열기();
    }
    await 치기("노조 위원장"); 확인("여러 낱말이면 그 낱말만 바꿔 권함", (await 권함()).join() === "노동조합 위원장", await 권함());
    await 치기("출장"); 확인("많이 나오는 말에는 권하지 않음", !(await 권함()).length, await 권함());
    await 치기("가나다라마"); 확인("짝이 없는 말은 안내만", !(await 권함()).length && await 평가(`/다른 말로 찾아/.test(document.querySelector(".empty").textContent)`));
    // 별표·별지 그림: 폰 폭에서 모두 보이고, 화면이 옆으로 넘치지 않고, 누르면 원래 크기 ↔ 맞춤
    await 화면(360, 780, true); const 짝수 = JSON.parse(fs.readFileSync(path.join(폴더, "data/naegyu.json"), "utf8")), 짝 = 짝수.pic;
    for (const [i, 조각들] of Object.entries(짝)) {
      await 열기("#" + i); await 기다림(`!!document.querySelector(".art")`); await 누름("#all"); const 수 = Object.values(조각들).flat().length;
      await 평가(`document.querySelectorAll(".im img").forEach(e=>e.loading="eager")`); await 기다림(`[...document.querySelectorAll(".im img")].every(e=>e.complete)`); await 잠(100);
      const v = await 평가(`(()=>{const m=[...document.querySelectorAll(".im:not(.fm>.im) img")];return{n:m.filter(e=>e.naturalWidth===+e.getAttribute("width")&&e.naturalHeight===+e.getAttribute("height")).length,넘침:document.documentElement.scrollWidth-innerWidth,칸밖:m.filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth||r.width<100}).length}})()`);
      확인(`내규 ${i}: 그림 ${수}장이 폰 폭 안에 보임`, v.n === 수 && v.넘침 <= 0 && !v.칸밖, v);
    }
    // 서식 원문 그림(2026-12-18): 펼치기 전에도 그 내규의 서식 그림을 뒤에서 받아 두고, 펼치면 그림이 먼저·옮긴 글은 접힌 「글자로 보기 (골라서 복사)」 안
    { const 서식 = 짝수.form["1582"], 수 = Object.values(서식).flat().length; await 열기("#1582"); await 기다림(`!!document.querySelector(".art")`);
      const 받음 = async () => new Set(받은그림.filter(u => u.includes("images/naegyu/1582-f"))).size; for (let k = 0; k < 40 && await 받음() < 수; k++) await 잠(500);
      확인("서식 그림: 펼치기 전에 뒤에서 받아 둠", await 받음() >= 수, await 받음()); 
      await 누름("#all"); await 평가(`document.querySelectorAll(".fm img").forEach(e=>e.loading="eager")`); await 기다림(`[...document.querySelectorAll(".fm img")].every(e=>e.complete)`);
      const v = await 평가(`(()=>{const m=[...document.querySelectorAll(".fm img")],d=[...document.querySelectorAll("details.ftx")];return{n:m.filter(e=>e.naturalWidth===+e.getAttribute("width")).length,넘침:document.documentElement.scrollWidth-innerWidth,접힘:d.filter(x=>!x.open&&x.textContent.length>20).length,d:d.length}})()`);
      확인(`서식 그림 ${수}장이 보이고 옮긴 글은 접혀 있음`, v.n === 수 && v.넘침 <= 0 && v.d === Object.keys(서식).length && v.접힘 === v.d, v); await 찍기("서식-폰"); }
    const 크기 = () => 평가(`document.querySelector(".im img").clientWidth`); await 열기("#1555"); await 기다림(`!!document.querySelector(".art")`); await 누름("#all"); await 기다림(`document.querySelector(".im img")?.complete`);
    const 맞춤 = await 크기(); await 평가(`document.querySelector(".im img").click()`); await 잠(100); const 뒤 = await 크기(), 넘 = await 평가("document.documentElement.scrollWidth-innerWidth"); 확인("그림은 폭에 맞춰 보이고 눌러도 그대로(크게 보기 없앰 2026-12-20, 손가락으로 확대)", 맞춤 < 360 && 뒤 === 맞춤 && 넘 <= 0, [맞춤, 뒤, 넘]); 확인("그림에 누르는 단추 없음", !(await 평가(`!!document.querySelector(".im button")`)));
    await 평가(`{const m=document.querySelector(".im img");m.loading="eager";m.src="images/naegyu/no.webp"}`); 확인("그림을 못 받으면 원문 안내", await 기다림(`!!document.querySelector(".bx .pic")`));
    // 내규를 폰 폭에서 모두 열어 모두 펼친다: 빈 본문·옆 넘침·스크립트 오류가 없고, 이은 조는 모두 실제로 있는 조이고, 법·시행령의 조에는 걸리지 않음
    await 화면(360, 780, true); await 열기(); await 평가("text().then(()=>1)");
    const 훑음 = await 평가(`(async()=>{const o={n:0,나쁨:[],가기:[],법:[],self:0,other:0,name:0,느림:0,별:0,별틀림:[],법조:0,법조틀림:[]};for(const r of L.r){const t0=performance.now();cur=r;doc(r,"");const a=document.querySelector("#all");a?.click();o.느림=Math.max(o.느림,performance.now()-t0);o.n++;
      const bd=[...out.querySelectorAll(".bd")],빈=bd.filter(b=>!b.textContent.trim()&&!b.querySelector("img")).length;if(!r.x&&!bd.length||빈||/undefined|\\[object/.test(out.textContent)||document.documentElement.scrollWidth>innerWidth)o.나쁨.push(r.n);
      for(const j of out.querySelectorAll(".jo:not([href^='jaryo'])")){const [i,k]=j.getAttribute("href").slice(1).split("/"),no=k&&decodeURIComponent(k);if(/^b\\d+$/.test(no||"")){const b=T[i]?.b[+no.slice(1)];o.별++;if(!b||b.k!=="x"||!b.p.length||b.del||bk(b.t)!==bk(j.textContent))o.별틀림.push(r.n+" "+j.textContent);continue}if(!byId[i]||no&&!T[i].b.some(b=>b.k==="a"&&b.no===no&&b.p.length&&!b.del))o.가기.push(r.n+" "+j.textContent);
        o[!no?"name":i===r.i?"self":"other"]++;if(no){const g=document.createRange();g.setStart(j.closest(".ln,td,th,.bd"),0);g.setEndBefore(j);if(!j.previousElementSibling?.matches(".jo")&&/(법|법률|시행령|대통령령|부령)[」｣]?\\s*$/.test(g.toString()))o.법.push(r.n+" "+g.toString().slice(-20)+j.textContent)}}
      for(const j of out.querySelectorAll(".jo[href^='jaryo.html#'][href*='/']")){const [i,k]=j.getAttribute("href").split("#")[1].split("/");o.법조++;if(!(" "+L.extno[i]+" ").includes(" "+decodeURIComponent(k).replace(/^제|조/g,"")+" ")||decodeURIComponent(k)!==j.textContent.replace(/\\s/g,""))o.법조틀림.push(r.n+" "+j.textContent)}
      }cur=null;route();return o})()`);
    if (process.env.재기) console.log("훑음", 훑음);
    확인("내규를 모두 펼쳐도 빈 본문·넘침 없음", 훑음.n === 짝수.r.length && !훑음.나쁨.length, 훑음.나쁨);
    확인("이은 조는 모두 실제로 있는 조", !훑음.가기.length, 훑음.가기.slice(0, 5)); 확인("법·시행령의 조에는 잇지 않음", !훑음.법.length, 훑음.법.slice(0, 5));
    확인("이은 곳 수가 크게 줄지 않음", 훑음.self > (공시만 ? 600 : 700) && 훑음.other > (공시만 ? 200 : 250) && 훑음.name > (공시만 ? 390 : 450), [훑음.self, 훑음.other, 훑음.name]);
    // 별표·별지와 승강기 법령의 조 잇기 (2026-12-30, 12-31 운영에도): 같은 종류·같은 번호의 별표로만, 법령·자료에 있는 조로만
    확인("이은 별표·별지는 번호가 같은 실제 별표·별지", !훑음.별틀림.length && 훑음.별 > (공시만 ? 780 : 900), [훑음.별, 훑음.별틀림.slice(0, 5)]); 확인("이은 법령 조는 법령·자료에 있는 조", !훑음.법조틀림.length && 훑음.법조 > (공시만 ? 80 : 90), [훑음.법조, 훑음.법조틀림.slice(0, 5)]);
    if (!운영) { const 이음 = (이름, 글) => 평가(`(()=>{const r=L.r.find(r=>r.n===${JSON.stringify(이름)});return [...byul(${JSON.stringify(글)},r.i),...lawJo(${JSON.stringify(글)},r.i)].map(t=>(t[2]===r.i?"":(byId[t[2]]||{}).n||t[2])+" "+(t[3][0]==="b"?bk(T[t[2]].b[+t[3].slice(1)].t):t[3]))})()`), 인증 = "승강기안전부품 및 승강기의 안전인증 업무규정", 출장 = "검사 등 기술업무 출장비 지급규칙";
      for (const [이름, 글, 답] of [[인증, "법 제11조제1항 및 시행령 제16조에 따른", "@law 제11조,@dec 제16조"], [인증, "시행규칙 제12조, 제27조 및 제28조의", "@rule 제12조,@rule 제27조,@rule 제28조"], [인증, "「산업안전보건법」 제11조에 따라", ""], [인증, "민법 제11조", ""], [출장, "별표 1의 검사출장비 외에 「여비규정」 별표 1의 숙박비", " 별표1,여비규정 별표1"], [출장, "같은 법 시행령 별표 1에 따른", ""], [출장, "별표 1의 1일 보존비용", " 별표1"]]) { const v = await 이음(이름, 글).catch(e => e.message); 확인(`잇기 보기: ${글.slice(0, 22)}`, Array.isArray(v) && v.join() === 답, v); } }
    // 본문 속 조 누르기: 같은 내규는 펼친 것을 둔 채 자리만, 다른 내규는 건너가고 뒤로·목록·Esc 가 맞게
    const 이은 = async (같은, 빼기 = "") => 평가(`(()=>{for(const r of L.r){if(r.i==="${빼기}")continue;for(const[i,b]of(T[r.i].b).entries()){if(b.k!=="a")continue;for(const x of b.p){if(typeof x!=="string")continue;const t=ties(x,r.i,b.no,true).find(t=>t[3]&&(t[2]===r.i)===${같은}&&Math.abs(T[r.i].b.findIndex(y=>y.no===t[3])-i)>3);if(t)return{i:r.i,no:b.no,to:t[2],n:t[3],h:href(t[2],t[3])}}}}})()`);
    const 안 = n => 평가(`(()=>{const e=[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===${JSON.stringify(n)});const r=e?.getBoundingClientRect();return !!e&&e.open&&r.bottom>0&&r.top<innerHeight})()`);
    const 누르기 = h => 평가(`[...out.querySelectorAll("details[open] .jo")].find(e=>e.getAttribute("href")===${JSON.stringify(h)}).click()`);
    let j = await 이은(true); await 열기(); await 누름(`.row[href="#${j.i}"]`); await 기다림(`!!document.querySelector(".art")`);
    await 평가(`[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===${JSON.stringify(j.no)}).firstElementChild.click()`); await 잠(150); await 누르기(j.h); await 잠(250);
    s = await 상태(); await 찍기("조잇기"); 확인("같은 내규의 조를 누르면 그 조가 펼쳐지고 앞 조도 그대로", await 안(j.n) && s.open === 2 && s.h === decodeURIComponent(j.h), [j, s]);
    await 평가("history.back()"); await 잠(300); 확인("뒤로 가면 보던 조로", await 안(j.no) && (await 상태()).open === 2, await 상태());
    await 평가("history.forward()"); await 잠(300); await 누름("#tolist"); await 잠(400); s = await 상태(); 확인("조를 건너간 뒤에도 돌아가기 한 번에 목록", s.list && !s.h, s);
    j = await 이은(false);
    const 건너 = async () => { await 열기(); await 누름(`.row[href="#${j.i}"]`); await 기다림(`!!document.querySelector(".art")`); await 평가(`[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===${JSON.stringify(j.no)}).firstElementChild.click()`); await 잠(150); await 누르기(j.h); await 잠(300); };
    await 건너(); 확인("다른 내규의 조를 누르면 그 내규 그 조로", await 안(j.n) && await 평가(`cur.i===${JSON.stringify(j.to)}`), [j, await 상태()]);
    await 평가("history.back()"); await 잠(300); 확인("뒤로 가면 앞 내규의 보던 조로", await 안(j.no) && await 평가(`cur.i===${JSON.stringify(j.i)}`), await 상태());
    await 건너(); await 누름("#tolist"); await 잠(400); s = await 상태(); 확인("다른 내규로 건너간 뒤 돌아가기 → 목록", s.list && !s.h && await 평가("depth()===0"), s);
    await 건너(); await esc(); s = await 상태(); 확인("다른 내규로 건너간 뒤 Esc → 목록", s.list && !s.h, s);
    await 열기(j.h); await 기다림(`!!document.querySelector("details[open]")`); await 누름("#tolist"); await 잠(300); s = await 상태(); 확인("조 주소로 바로 열고 돌아가기 → 목록", s.list && !s.h, s);
    // 「읽던 곳」 단추: 폰 뒤로가기를 몰라도 화면에서 읽던 조로. 내규 안에서는 늘 보이고, 건너뛴 적이 없으면 흐림 (2026-12-29)
    const 앞 = () => 평가(`(()=>{const b=document.querySelector("#prev");return!b?"없음":!b.getClientRects().length?"안 보임":b.disabled?"흐림":"진함"})()`);
    if (await 앞() === "없음") 확인("읽던 곳 단추가 있음", false);
    else {
      확인("읽던 곳 단추: 목록에선 안 보임", await 앞() === "안 보임", await 앞());
      const 같 = await 이은(true); await 열기(); await 누름(`.row[href="#${같.i}"]`); await 기다림(`!!document.querySelector(".art")`); 확인("읽던 곳 단추: 내규를 막 열면 흐림", await 앞() === "흐림", await 앞());
      await 평가(`[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===${JSON.stringify(같.no)}).firstElementChild.click()`); await 잠(150); await 평가(`[...out.querySelectorAll("details[open] .jo")].find(e=>e.getAttribute("href")===${JSON.stringify(같.h)}).scrollIntoView({block:"center",behavior:"instant"})`); await 잠(100); const 조위치 = () => 평가(`Math.round([...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===${JSON.stringify(같.no)}).getBoundingClientRect().top)`), 자리 = await 조위치(); // 굴린 양(scrollY)이 아니라 화면에서의 자리로: 위쪽 조가 펼쳐지면 굴린 양이 같아도 읽던 줄은 어긋난다
      await 누르기(같.h); await 잠(300); 확인("읽던 곳 단추: 다른 조로 건너뛰면 진함", await 앞() === "진함" && await 안(같.n), await 앞());
      await 누름("#prev"); await 잠(300); 확인("읽던 곳 단추: 누르면 읽던 자리로, 다시 흐림", await 앞() === "흐림" && await 안(같.no) && Math.abs(await 조위치() - 자리) <= 1, [자리, await 조위치(), await 앞()]);
      await 건너(); 확인("읽던 곳 단추: 다른 내규로 건너가도 진함", await 앞() === "진함"); await 평가(`document.querySelector("#prev").click();document.querySelector("#prev").click()`); await 잠(400); 확인("읽던 곳 단추: 빨리 두 번 눌러도 한 번만, 앞 내규의 보던 조로", await 안(j.no) && await 평가(`cur.i===${JSON.stringify(j.i)}`) && await 앞() === "흐림", [await 상태(), await 앞()]);
      await 열기(같.h.replace(/\/.*/, "/" + encodeURIComponent(같.no))); await 기다림(`!!document.querySelector("details[open] .jo")`); 확인("읽던 곳 단추: 조 주소로 바로 열면 흐림", await 앞() === "흐림", await 앞());
      await 누르기(같.h); await 잠(300); 확인("읽던 곳 단추: 바로 연 뒤 건너뛰면 진함", await 앞() === "진함", await 앞()); await 누름("#prev"); await 잠(300); 확인("읽던 곳 단추: 바로 연 조로 돌아옴", await 안(같.no) && await 앞() === "흐림", [await 상태(), await 앞()]);
      await 누르기(같.h); await 잠(300); await 누름("#tolist"); await 잠(400); await 누름(`.row[href="#${같.i}"]`); await 기다림(`!!document.querySelector(".art")`); 확인("읽던 곳 단추: 목록에 갔다 다시 열면 흐림", await 앞() === "흐림", await 앞());
    }
    // 갔다 오면 읽던 줄 그대로: 위쪽 조가 펼쳐지거나 다른 문서에 다녀오면 어긋났다(폰에서 691px까지). 누른 링크가 화면 같은 곳에 있는지로 잰다 (2026-12-29)
    {
      for (const 쪽 of ["naegyu.html", "jaryo.html"]) for (const [어디, 같은] of [["위쪽 조", true], ["다른 문서", false]]) {
        await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 주소.replace("naegyu.html", 쪽) }); await 기다림(`!!document.querySelector(".row")`);
        const 전 = await 평가(`text().then(async()=>{const 쉼=n=>new Promise(r=>setTimeout(r,n));let x;for(const r of L.r){(T[r.i]?.b||[]).some((b,i)=>b.k==="a"&&(b.p||[]).some(s=>typeof s==="string"&&ties(s,r.i,b.no,true).some(t=>t[3]&&byId[t[2]]&&(${같은}?t[2]===r.i&&i-T[r.i].b.findIndex(y=>y.no===t[3])>3&&T[r.i].b.some(y=>y.no===t[3]):t[2]!==r.i)&&(x={i:r.i,no:b.no,h:href(t[2],t[3])}))));if(x)break}
          if(!x)return null;window.__x=x;window.__링크=()=>[...([...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===x.no)?.querySelectorAll(".jo")||[])].find(e=>e.getAttribute("href")===x.h);go("#"+x.i);await 쉼(150);[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===x.no).firstElementChild.click();await 쉼(150);const j=__링크();j.scrollIntoView({block:"center",behavior:"instant"});await 쉼(100);const y=j.getBoundingClientRect().top;j.click();return y})`);
        await 잠(500); await 누름("#prev"); await 잠(500); const 후 = await 평가("__링크()?.getBoundingClientRect().top");
        확인(`${쪽} ${어디}에 갔다 오면 읽던 줄 그대로`, 전 !== null && Math.abs(후 - 전) <= 1, [await 평가("window.__x"), 전, 후]);
      }
      // 내규 글에서 법령 화면(다른 쪽)으로 넘어가도 「읽던 곳」으로 읽던 줄까지. 이 시험에서는 돌아올 때 화면을 새로 받는다(폰 기억이 모자랄 때와 같은, 더 어려운 경우) (2026-12-29)
      {
        await 열기(); const 링 = `[...document.querySelectorAll("details[open] .jo")].find(e=>e.getAttribute("href").startsWith("jaryo.html#"))`;
        const 전 = await 평가(`text().then(async()=>{const 쉼=n=>new Promise(r=>setTimeout(r,n));for(const r of L.r)for(const b of T[r.i].b)if(b.k==="a"&&(b.p||[]).some(s=>typeof s==="string"&&ties(s,r.i,b.no,true).some(t=>t[2]?.[0]==="@"))){go("#"+r.i);await 쉼(150);[...out.querySelectorAll("details.art")].find(e=>e.querySelector(".no")?.textContent===b.no).firstElementChild.click();await 쉼(150);const j=${링};j.scrollIntoView({block:"center",behavior:"instant"});await 쉼(100);return j.getBoundingClientRect().top}})`);
        await 평가(`(${링}).click()`); await 기다림(`/jaryo/.test(location.pathname)&&!!document.querySelector(".art")`); await 잠(200); const 갈때 = await 앞(); await 누름("#prev"); await 기다림(`/naegyu/.test(location.pathname)&&!!(${링})`); await 잠(500);
        const 후 = await 평가(`(${링})?.getBoundingClientRect().top`);
        확인("내규에서 법령 화면으로 넘어가도 읽던 곳 단추로 읽던 줄까지", 갈때 === "진함" && Math.abs(후 - 전) <= 1, [갈때, 전, 후]);
      }
      await 열기(); await 기다림(`!!document.querySelector(".row")`); // 다음 검사는 내규 화면에서
    }
    // 이 내규 안에서 찾기: 자료로 센 수와 같고, 펼치면 표시가 있고, Esc 는 조문 → 찾기 → 목록
    const 긴 = await 평가(`text().then(()=>{const a=L.r.filter(r=>r.c>=30);return{i:a.find(r=>r.n==="여비규정")?.i||a[0].i,n:a.length,짧:L.r.find(r=>r.c&&r.c<30&&!r.x).i}})`);
    const 안찾기 = async 말 => { await 평가(`(()=>{const q=document.querySelector("#f");q.focus();q.value=${JSON.stringify(말)};q.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 잠(350); };
    await 열기(); await 누름(`.row[href="#${긴.i}"]`); await 기다림(`!!document.querySelector("#f")`); await 안찾기("지급");
    const 셈 = await 평가(`({보임:[...out.querySelectorAll(".art")].filter(e=>e.getClientRects().length).length,맞음:T[cur.i].b.filter(b=>b.k!=="c"&&b.k!=="s"&&sq((b.no||"")+" "+(b.t||"")+" "+flat(b.p).join("\\n")).includes("지급")).length,글:document.querySelector("#fn").textContent,빈칸:[...out.querySelectorAll(".card:not(.doc),.ch")].filter(e=>e.getClientRects().length&&e.matches(".card")&&!e.querySelector(".art:not([hidden])")).length})`);
    확인("내규 안 찾기: 맞는 조문만 남음", 셈.보임 === 셈.맞음 && 셈.맞음 > 0 && 셈.글.startsWith(셈.맞음 + "곳") && !셈.빈칸, 셈); await 찍기("내규안찾기");
    await 평가(`out.querySelector("details.art:not([hidden])>summary").click()`); await 잠(150); 확인("내규 안 찾기: 펼친 본문에 찾은 말 표시", await 평가(`!!out.querySelector("details[open] mark")`));
    await esc(); s = await 상태(); 확인("내규 안 찾기: Esc 1 → 조문 접힘", !s.open && await 평가(`document.querySelector("#f").value==="지급"`), s);
    await esc(); s = await 상태(); 확인("내규 안 찾기: Esc 2 → 찾은 말 지워지고 모두 보임", !s.list && await 평가(`!document.querySelector("#f").value&&!out.querySelector(".art[hidden],.card[hidden],.ch[hidden],.tt em,.tt mark")`), s);
    await 안찾기("가나다라마"); 확인("내규 안 찾기: 없으면 안내", await 평가(`/없어요/.test(document.querySelector("#fn").textContent)&&![...out.querySelectorAll(".art,.ch")].some(e=>e.getClientRects().length)`)); await esc();
    await esc(); s = await 상태(); 확인("내규 안 찾기: Esc 끝 → 목록", s.list, s);
    await 열기("#" + 긴.짧); await 기다림(`!!document.querySelector(".art")`); 확인("짧은 내규에는 안 찾기 칸이 없음", await 평가(`!document.querySelector("#f")`));
    // 즐겨찾기: 별을 켜면 목록 맨 위에 모이고, 다시 열어도 남고, 끄면 사라짐
    const 별 = () => 평가(`[...document.querySelectorAll(".favs .row")].map(e=>e.getAttribute("href"))`);
    const 단추줄 = () => 평가(`(()=>{const a=[...document.querySelectorAll(".db>*")].map(e=>e.getBoundingClientRect());return{줄:new Set(a.map(r=>Math.round(r.top))).size,낮은:Math.min(...a.map(r=>r.height)),높이차:Math.round(Math.max(...a.map(r=>r.height))-Math.min(...a.map(r=>r.height)))}})()`), 줄앞 = await 단추줄();
    await 누름("#fav"); const 줄뒤 = await 단추줄(); 확인("폰 단추 셋이 한 줄, 별을 켜도 그대로", 줄앞.줄 === 1 && 줄뒤.줄 === 1 && !줄뒤.높이차, [줄앞, 줄뒤]); 확인("별을 누르면 켜짐", await 평가(`document.querySelector("#fav").getAttribute("aria-pressed")==="true"`)); await 찍기("즐겨찾기_내규");
    await 열기(); 확인("다시 열어도 즐겨찾기가 맨 위", (await 별()).join() === "#" + 긴.짧 && await 평가(`out.querySelector(".grp").matches(".favs")`), await 별()); await 찍기("즐겨찾기_목록");
    await 누름('#gs [data-g="1"]'); await 잠(150); 확인("분류를 고르면 즐겨찾기 묶음은 안 보임", !(await 별()).length);
    // 글자 흐림(대비)과 다섯 폭 넘침: 밝게·어둡게 × 목록·찾은 결과·내규(안 찾기·펼침)
    const 대비줄 = fs.readFileSync(path.join(__dirname, "인쇄검사.js"), "utf8").match(/const 대비검사 = String\.raw`(.+)`;/)[1], 원선택 = "button,summary,.chip,.chipbtn,.pill,[role=button],a.btn";
    if (!대비줄.includes(원선택)) throw new Error("인쇄검사.js 의 대비검사 모양이 바뀜"); const 대비식 = 대비줄.replace(원선택, 원선택 + ",a,b,time,.ln,.say,.dm,.src,.no,.tt,.tt em,.ch,.cap,.am,.hit em,.jo,mark,.tag,h1,h2,h2 i,.brand small,.qd i,td,th,.pic");
    const 폭들 = [360, 430, 560, 860, 1280], 흐림 = new Set(), 넘침 = [];
    for (const 색 of ["dark", "light"]) {
      await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: 색 }, { name: "prefers-reduced-motion", value: "reduce" }] }); await 화면(390, 844, true);
      for (const 곳 of ["목록", "찾은 결과", "내규"]) {
        await 열기(곳 === "내규" ? "#" + 긴.i : ""); if (곳 === "찾은 결과") { await 치기("출장"); } if (곳 === "내규") { await 기다림(`!!document.querySelector("#f")`); await 누름("#fav"); await 안찾기("제2조"); await 누름("#all"); await 잠(200); }
        for (const x of await 평가(대비식)) 흐림.add(`${색} ${곳}: ${x}`);
        if (색 === "dark") for (const w of 폭들) { await 화면(w, 900, w < 700); await 잠(80); const v = await 평가("document.documentElement.scrollWidth-document.documentElement.clientWidth"); if (v > 0) 넘침.push(`${곳} ${w}폭 ${v}px`); }
        await 화면(390, 844, true);
      }
    }
    확인("글자가 바탕과 잘 구분됨(대비)", !흐림.size, [...흐림].slice(0, 8)); 확인("다섯 폭에서 옆으로 넘치지 않음", !넘침.length, 넘침);
    // 빠르기: 4배 느린 기기로 쳐서 찾기·가장 긴 내규 모두 펼치기·내규 안 찾기
    await 열기(); await 평가("text().then(()=>1)"); await 보내기("Emulation.setCPUThrottlingRate", { rate: 4 });
    const 빠르기 = await 평가(`(async()=>{const 잼=f=>{const t=performance.now();f();document.body.offsetHeight;return Math.round(performance.now()-t)},o={};for(const w of ["출장","지급 여비","가"])o["찾기 "+w]=잼(()=>{q=w;list()});q="";list();const r=[...L.r].sort((a,b)=>JSON.stringify(T[b.i]).length-JSON.stringify(T[a.i]).length)[0];o["열기"]=잼(()=>go("#"+r.i));o["모두 펼치기"]=잼(()=>document.querySelector("#all").click());go("#${긴.i}");document.querySelector("#all").click();const f=document.querySelector("#f");f.value="지급";o["안 찾기"]=잼(()=>f.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter"})));return o})()`);
    await 보내기("Emulation.setCPUThrottlingRate", { rate: 1 }); if (process.env.재기) console.log("빠르기(4배 느리게)", 빠르기); 확인("느린 기기에서도 0.8초 안(모두 펼치기는 1.5초)", Object.entries(빠르기).every(([k, v]) => v <= (k === "모두 펼치기" ? 1500 : 800)), 빠르기);
    // 새로 고침 깜빡임: 고른 화면(밝게)이 기기(어둡게)와 달라도 처음부터 끝까지 같은 바탕, 첫 그림 뒤 자리 밀림 없음
    await 보내기("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    const 심기 = await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `window.__바탕=new Set();window.__밀림=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__밀림+=e.value}).observe({type:"layout-shift",buffered:true});(function f(){if(document.body&&performance.getEntriesByType("paint").length)__바탕.add(getComputedStyle(document.body).backgroundColor);requestAnimationFrame(f)})()` });
    const 테마 = await 평가(`(()=>{const k=Object.keys(localStorage);return k})()`); if (process.env.재기) console.log("저장", 테마);
    for (const 뒤 of ["", "#" + 긴.i]) { await 평가(`localStorage.setItem("${운영 ? "elisn" : "elisn-lab"}-theme","light")`); await 열기(뒤); await 잠(600); const v = await 평가("({바탕:[...__바탕],밀림:+__밀림.toFixed(3)})"); if (process.env.재기) console.log("깜빡임", v); 확인(`새로 고침 때 깜빡임 없음 ${뒤 ? "내규" : "목록"}`, v.바탕.length === 1 && v.바탕[0] === "rgb(242, 244, 246)" && v.밀림 < 0.05, v); }
    await 평가(`localStorage.removeItem("${운영 ? "elisn" : "elisn-lab"}-theme")`); await 보내기("Page.removeScriptToEvaluateOnNewDocument", { identifier: 심기.identifier });
    // 입력칸 구분(2026-12-22): 검색칸·날짜 칸·날짜 단추가 바로 뒤 바탕과 바탕색이나 테두리로 구분되는지, 밝게·어둡게 둘 다
    const 구분 = s => 평가(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(s)})].find(x=>x.getClientRects().length);if(!e)return null;const c=document.createElement("canvas").getContext("2d",{willReadFrequently:true}),칠=l=>{c.fillStyle="#fff";c.fillRect(0,0,1,1);for(const x of l){c.fillStyle=x;c.fillRect(0,0,1,1)}const d=c.getImageData(0,0,1,1).data,f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(d[0])+.7152*f(d[1])+.0722*f(d[2])},비=(a,b)=>+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2);const 뒤=[];for(let n=e.parentElement;n;n=n.parentElement)뒤.unshift(getComputedStyle(n).backgroundColor);const g=getComputedStyle(e),안=[...뒤,g.backgroundColor];return{바탕:비(칠(뒤),칠(안)),테두리:parseFloat(g.borderTopWidth)?비(칠(뒤),칠([...안,g.borderTopColor])):1}})()`);
    await 화면(390, 844, true); const 첫화면 = 주소.replace("naegyu.html", ""), 자료화면 = 주소.replace("naegyu.html", "jaryo.html"), 구분값 = {}, 별값 = {};
    const 별재기 = async (곳, s) => { 별값[곳] = await 평가(`(()=>{const e=document.querySelector("${s}"),v=e?.querySelector("svg");if(!v?.getClientRects().length)return null;const b=e.getBoundingClientRect(),r=v.getBoundingClientRect();return[r.x+r.width/2-b.x-b.width/2,r.y+r.height/2-b.y-b.height/2].map(n=>+n.toFixed(2))})()`); };
    await 보내기("Page.navigate", { url: 자료화면 }); await 기다림(`!!document.querySelector("a.row")`); await 평가(`document.querySelector("a.row").click()`); await 기다림(`!!document.querySelector("#fav")`); await 잠(200); await 별재기("자료 글", "#fav");
    for (const [곳, u, 칸들] of [["내규 문서", 주소 + "#" + 긴.i, ["#f"]], ["법령·자료 목록", 자료화면, ["#q"]], ["첫 화면", 첫화면, ["#q", ".date", ".md.none"]]]) {
      await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: u }); await 기다림(`!!document.querySelector("${칸들[0]}")`); await 잠(300); if (곳 === "내규 문서") await 별재기("내규 글", "#fav"); if (곳 === "첫 화면") await 별재기("첫 화면", "#favonly");
      if (칸들.includes(".md.none")) await 평가(`(()=>{const e=document.createElement("button");e.className="md none";e.textContent="기준적용일 넣기";document.body.append(e)})()`); // 붙는 줄 단추는 내려가야 나오므로 같은 모양만 바탕에 놓고 잰다
      for (const 모드 of ["light", "dark"]) { await 평가(`document.documentElement.dataset.theme="${모드}"`); await 잠(250); for (const 칸 of 칸들) 구분값[`${곳} ${칸} ${모드}`] = await 구분(칸); }
    }
    // 누르는 것과 읽는 것(2026-12-25): 「언제부터 의무」의 단추는 바탕과 1.3배 넘게 다른 상자, 읽는 글·딱지·날짜엔 테두리 상자도 파랑도 없음
    await 보내기("Page.navigate", { url: 주소.replace("naegyu.html", "when.html") }); await 기다림(`!!document.querySelector(".art .try")`); await 평가(`document.querySelector(".art:has(.try)").open=true;document.querySelector(".art:has(.old)").open=true`);
    for (const 모드 of ["light", "dark"]) {
      await 평가(`document.documentElement.dataset.theme="${모드}"`); await 잠(250); const 단추 = {}; for (const 칸 of [".op", ".art .try"]) 단추[칸] = await 구분(칸);
      확인(`언제부터 의무 ${모드}: 단추가 상자로 보임`, Object.values(단추).every(v => v && Math.max(v.바탕, v.테두리) >= 1.3), 단추);
      const 글 = await 평가(`(()=>{const G=s=>getComputedStyle(document.querySelector(s)),a=G(".back").color,무=c=>c==="rgba(0, 0, 0, 0)";const b=G(".art[open] blockquote"),o=G(".art .old"),d=G(".art .d time");return{고시글바탕:무(b.backgroundColor),고시글테두리:parseFloat(b.borderTopWidth)+parseFloat(b.borderRightWidth),딱지테두리:parseFloat(o.borderTopWidth),날짜파랑:d.color===a}})()`);
      확인(`언제부터 의무 ${모드}: 읽는 글이 단추처럼 안 보임`, 글.고시글바탕 && !글.고시글테두리 && !글.딱지테두리 && !글.날짜파랑, 글);
    }
    // 옛 이름·새 이름 잇기(2026-12-26): 언제부터 의무·법령·자료·공단 내규도 첫 화면처럼 어느 이름으로 찾아도 같다. 뜻이 다른 말(내규의 비상정지장치, 줄 간격, 제동 기능, Hardness)은 잇지 않고, 「승강장 문」은 두 낱말로도 그대로 찾는다
    const 곳수 = 말 => 평가(`(()=>{const w=${JSON.stringify(말)};qi.value=w;if(typeof 거르기==="function"){거르기();return 줄.filter(d=>!d.hidden).length}q=w;nshow=99;list();return out.querySelector(".empty")?0:list.f.reduce((n,d)=>n+d.h.length,0)})()`);
    for (const [쪽, 짝들, 다름] of [["when.html", [["비상구출문", "비상구출구"], ["과속조절기", "조속기"], ["홀도어", "승강장문"], ["풀리", "도르래"]], []], ["jaryo.html", [["비상구출문", "비상 구출구"], ["과속조절기", "조속기"], ["추락방지안전장치", "비상정지장치"], ["인터폰", "비상통화"], ["카도어", "카문"]], []], ["naegyu.html", [["비상구출문", "구출구를"], ["과속조절기", "조속기"], ["문열림출발방지장치", "개문출발 방지장치"]], [["추락방지안전장치", "비상정지장치"]]]]) {
      await 보내기("Page.navigate", { url: 주소.replace("naegyu.html", 쪽) }); await 기다림(`document.readyState!=="loading"&&!!document.querySelector(".art,a.row")`); /* when.html 은 글이 html 에 박혀 있어, 느린 컴퓨터에서는 글이 보여도 아래 스크립트가 아직 안 돌아 「qi is not defined」로 헛실패했다(2026-12-28 깃허브) */ if (쪽 !== "when.html") await 평가("text().then(()=>1)");
      for (const [ㄱ, ㄴ] of 짝들) { const a = await 곳수(ㄱ), b = await 곳수(ㄴ); 확인(`${쪽}: '${ㄱ}' = '${ㄴ}'`, (a > 0 || ㄱ === "비상구출문" && (운영 && 쪽 === "jaryo.html" || 공시만 && 쪽 === "naegyu.html")) && a === b, [a, b]); }
      for (const [ㄱ, ㄴ] of 다름) { const a = await 곳수(ㄱ), b = await 곳수(ㄴ); 확인(`${쪽}: '${ㄱ}'와 '${ㄴ}'는 다른 말`, a !== b && a > 0 && b > 0, [a, b]); }
      if (쪽 === "naegyu.html") { const [a, b] = [await 곳수("승강장 문"), await 곳수("승강장문")]; 확인("내규: 띄어 쓴 「승강장 문」은 전처럼 두 낱말", a > b, [a, b]); 확인("내규: ARD 가 Hardness 에 안 맞음", await 곳수("ARD") === 0); }
    }
    if (process.env.재기) console.log("구분", 구분값, "별", 별값);
    확인("폰: 별만 있는 즐겨찾기 단추의 별이 가운데(0.6px 안)", Object.keys(별값).length === 3 && Object.values(별값).every(v => v && Math.abs(v[0]) <= .6 && Math.abs(v[1]) <= .6), 별값); // 자료·내규 글의 별이 1.9px 처져 있었음(2026-12-25)
    확인("입력칸이 품은 바탕과 구분됨(테두리 1.3배, 날짜 단추는 바탕 1.08배 이상)", Object.entries(구분값).every(([k, v]) => v && (k.includes(".md") ? v.바탕 >= 1.08 : v.테두리 >= 1.3)), 구분값);
    // 찾는 동안 분류 숫자 = 그 분류를 눌렀을 때 나오는 수, 단추 자리는 그대로, 지우면 전체 수 (2026-12-31)
    for (const [곳, u] of [["내규", 주소], ["법령·자료", 자료화면]]) for (const [기기, w, h, 폰] of [["폰", 360, 740, true], ["PC", 1280, 900, false]]) {
      await 화면(w, h, 폰); await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: u }); await 기다림(`!!document.querySelector("a.row")`);
      if (!(await 평가(`typeof tally==="function"`))) { if (기기 === "폰") console.log("건너뜀(lab 전용): " + 곳 + " 분류 숫자"); continue; }
      const v = await 평가(`(async()=>{ await text(); const bs=[...document.querySelectorAll("#gs .qd")], 수=b=>+(b.querySelector(".gn>span:not(.gh) i")||b.querySelector("i")).textContent, 자리=()=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*4)/4).join()}).join("|"), 전=자리(), 전수=bs.map(수).join(), 틀림=[];
        const 비슷=ALT[0][0][0]; for(const 말 of ["공가","전보","승강기","검사 신청","인터폰","ㅅㅎㄱㅊ","비상구출","제5조",비슷,"가나다라마"]){ q=말; g=-1; list(); const 단추=bs.map(수); if(자리()!==전)틀림.push(말+" 단추가 움직임");
          bs.forEach((b,i)=>{ g=+b.dataset.g; list(); const n=out.querySelector(".empty")?0:list.f.length; if(n!==단추[i]||bs.map(수).join()!==단추.join())틀림.push(말+" "+b.dataset.g+": 단추 "+단추[i]+", 결과 "+n); if(b.classList.contains("z")!==(n===0))틀림.push(말+" 흐림") }); }
        q=""; g=-1; list(); if(bs.map(수).join()!==전수||자리()!==전||bs.some(b=>b.classList.contains("z")))틀림.push("지운 뒤 전체 수가 아님"); return 틀림 })()`);
      확인(`${곳} ${기기}: 찾는 동안 분류 숫자가 눌렀을 때 결과 수와 같고 단추가 안 움직임`, !v.length, v.slice(0, 5)); }
    await 화면(390, 844, true);
    // 폰: 목록을 옆으로 밀면 옆 분류로 (2026-12-25)
    const 밀기 = async (x, y, dx, dy) => { await 보내기("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); for (let i = 1; i <= 6; i++) { await 보내기("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }] }); await 잠(15); } await 보내기("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await 잠(700); };
    for (const [곳, u] of [["내규", 주소], ["법령·자료", 자료화면]]) {
      await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: u }); await 기다림(`!!document.querySelector("a.row")`); await 잠(300);
      const 지금 = () => 평가(`(()=>{const s=document.querySelector("#gs"),bs=[...s.children],i=bs.findIndex(b=>b.getAttribute("aria-checked")==="true"),r=bs[i].getBoundingClientRect(),q=s.getBoundingClientRect();return{i,n:bs.length,글:!!document.querySelector("#fav"),y:scrollY,보임:r.left>=q.left-1&&r.right<=q.right+1,묶음:document.querySelectorAll("#out .card").length}})()`), 값 = {}, 줄자리 = () => 평가(`(()=>{const r=document.querySelector("a.row").getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
      let [x, y] = await 줄자리(); await 밀기(x, y, 20, -110); 값.위아래 = await 지금(); await 평가("scrollTo(0,0)"); await 잠(300); [x, y] = await 줄자리();
      await 밀기(8, y, 120, 0); 값.가장자리 = await 지금(); await 밀기(x + 60, y, -130, 6); 값.다음 = await 지금(); await 밀기(x - 60, y, 130, 6); 값.앞 = await 지금(); await 밀기(x - 60, y, 130, 6); 값.끝으로 = await 지금(); await 밀기(x + 60, y, -130, 6); 값.처음으로 = await 지금();
      await 평가(`document.querySelector("a.row").click()`); await 기다림(`!!document.querySelector("#fav")`); await 잠(300); await 밀기(195, 600, -130, 4); 값.글안 = await 평가(`!!document.querySelector("#fav")`);
      확인(`${곳}: 목록을 옆으로 밀면 옆 분류로(끝에서는 반대 끝), 위아래·가장자리·글 안에서는 그대로`, 값.위아래.i === 0 && 값.가장자리.i === 0 && 값.다음.i === 1 && 값.다음.묶음 === 1 && 값.앞.i === 0 && 값.끝으로.i === 값.끝으로.n - 1 && 값.끝으로.보임 && 값.처음으로.i === 0 && 값.처음으로.보임 && [값.다음, 값.끝으로].every(v => !v.글 && v.y === 0) && 값.글안, 값);
    }
    // 법령·자료: 이름만 맞으면 「0곳」이라 하지 않고, 찾는 말이 없을 때 그 자료에 맞는 말(질의)로 알린다
    await 보내기("Page.navigate", { url: 자료화면 }); await 기다림(`!!document.querySelector(".row")`); await 평가("text().then(()=>1)");
    const 문구 = await 평가(`(()=>{q="ㅅㅎㄱㅊ";list();const a=out.querySelector(".say").textContent;q="";list();return{이름만:a,질의:L.r.find(r=>${운영 ? 'r.i==="law"' : "r.g===3&&r.c>=30"}).i}})()`);
    await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 자료화면 + "#" + 문구.질의 }); await 기다림(`!!document.querySelector("#f")`); await 안찾기("가나다라마"); 문구.없음 = await 평가(`document.querySelector("#fn").textContent`);
    확인("법령·자료 안내 문구", /^자료 \d+개를 찾았어요/.test(문구.이름만) && 문구.없음.includes(운영 ? "조문이 없어요" : "질의가 없어요"), 문구);
    // 민원상담 실무편람의 조항 번호 → 검사기준의 지금 조항, 뒤로 오면 읽던 줄 (2026-12-30)
    if (!운영) for (const [조, 번] of [["2-1", "6.5.2.1"], ["2-37", "7.2.1"]]) { await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 자료화면 + "#qa/" + 조 }); const 링 = `[...document.querySelectorAll("details[open] .jo[href^='./?']")].filter(e=>e.textContent==="${번}").pop()`; await 기다림(`!!(${링})`); await 잠(900); await 평가(`(${링}).scrollIntoView({block:"center"})`); await 잠(200); const 앞자리 = await 평가(`(${링}).getBoundingClientRect().top`);
      await 평가(`(${링}).click()`); await 기다림(`!/jaryo/.test(location.pathname)&&!!document.querySelector("#out article")`); await 잠(700); const 간 = await 평가(`(()=>{const a=[...document.querySelectorAll("#out article")].find(a=>a.getBoundingClientRect().bottom>140);return a.querySelector(".label").textContent+" "+/현재/.test(a.querySelector(".meta").textContent)})()`); await 평가("history.back()"); await 기다림(`/jaryo/.test(location.pathname)&&!!(${링})`); await 잠(600); const 뒤자리 = await 평가(`(${링}).getBoundingClientRect().top`);
      확인(`실무편람 ${조}: ${번} 을 누르면 지금 조항, 뒤로 오면 읽던 줄`, 간 === 번 + " true" && Math.abs(앞자리 - 뒤자리) <= 2, [간, 앞자리, 뒤자리]); }
    // 운영: 부품 절차서는 파일 대신 공단 누리집으로 잇고, 민원 편람·통신비 안내는 없다
    if (운영) { await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 자료화면 + "#parts" }); await 기다림(`!!document.querySelector(".doc")`);
      const v = await 평가(`(()=>{const a=document.querySelector("#out .card:not(.doc) a.row");return{이음:a&&a.href,새창:a&&a.target,rel:a&&a.rel,수:L.r.length,남은:L.r.filter(r=>["qa","tel"].includes(r.i)).length}})()`); 확인("운영 부품 절차서는 공단 누리집으로, 내부 자료 없음", v.이음 === "https://esti.koelsa.or.kr/home/evalGuide.do" && v.새창 === "_blank" && v.rel.includes("noopener") && v.수 === 8 && !v.남은, v); }
    // 첫 화면 맨 끝 안내는 그 말이 정말 그쪽에 있을 때만(2026-12-31): 안내가 나오면 눌러서 결과나 권하는 말이 있고, 안 나오면 없다. 다른 두 낱말에 걸쳐서만 나오는 말(「전보」↔산업안전보건법)은 없는 것으로 본다
    const 첫주소 = 주소.replace("naegyu.html", "");
    if (!(await 평가(`fetch(${JSON.stringify(첫주소)}).then(r=>r.text()).then(t=>t.includes('"lib/where.js"'))`))) console.log("건너뜀(lab 전용): 첫 화면 안내는 있을 때만");
    else { const 안내 = `[...document.querySelectorAll("#out [data-wh]:not(.whw)")].map(e=>+e.dataset.wh)`, 낱말들 = [["전보", 0], ["공가"], ["관용차"], ["전근", 0], ["비상 구출구"], ["과속조절기"], ["판정지침"], ["ㅂㅅㄱㅈ"], ["6.1.8"], ["에어컨"], ["제동"], ["무지개떡"]], 가기 = async u => { await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 첫주소 + u }); };
      const 다됨 = 말 => `JSON.parse(sessionStorage.getItem("elisn-wh")||"[]").some(x=>x[0]===${JSON.stringify(말)})&&!document.querySelector("#out .whw")`, 첫치기 = async 말 => { await 평가(`(()=>{const q=document.querySelector("#q");q.value=${JSON.stringify(말)};q.dispatchEvent(new Event("input",{bubbles:true}))})()`); await 기다림(다됨(말)); return 평가(안내); };
      await 화면(390, 844, true); const 있음 = new Map(낱말들.map(([말]) => [말, []]));
      // 두 화면에서 그 말로 찾은 모습(결과나 권하는 말)을 먼저 적고, 첫 화면의 안내와 견준다
      for (const [i, f] of ["jaryo", "naegyu"].entries()) { await 가기(f + ".html?q=" + encodeURIComponent("검사")); await 기다림(`!!document.querySelector(".fnd")`); for (const 말 of await 평가(`${JSON.stringify(낱말들.map(x => x[0]))}.filter(w=>{q=w;list();return !!document.querySelector(".fnd,[data-alt]")})`)) 있음.get(말).push(i); }
      await 가기("?q=" + encodeURIComponent("검사")); await 기다림(다됨("검사"));
      for (const [말, 걸침] of 낱말들) { const 나옴 = await 첫치기(말), 곳 = 있음.get(말); 확인(`첫 화면 「${말}」: 안내가 그 말이 있는 곳과 같음`, 나옴.join() === 곳.filter(i => i !== 걸침).join() && (걸침 === undefined || 곳.includes(걸침)), [나옴, 곳]); }
      // 알아보는 일꾼을 못 받으면 예전처럼 둘 다 보인다(있는데 안 나오면 안 됨)
      const { identifier } = await 보내기("Page.addScriptToEvaluateOnNewDocument", { source: `try{sessionStorage.clear()}catch(_){}{const W=Worker;Worker=function(u){return new W(/where/.test(u)?"lib/no.js":u)}}` });
      await 가기("?q=" + encodeURIComponent("무지개떡")); await 기다림(`!!document.querySelector("#out [data-wh]")&&!document.querySelector("#out .whw")`); const 둘다 = await 평가(안내); 확인("첫 화면: 알아보지 못하면 안내 두 줄이 그대로 나옴", 둘다.join() === "0,1", 둘다);
      await 보내기("Page.removeScriptToEvaluateOnNewDocument", { identifier }); }
    // 아래로 내려가도 ELISN 에서 보던 곳으로 바로(2026-12-30): 목록과 내규 안 둘 다. 브라우저가 첫 화면을 치운 때(unload 처리기가 있으면 되살리지 않는다)에도 보던 자리로
    if (!(await 평가(`fetch("naegyu.html").then(r=>r.text()).then(t=>t.includes('id="fhome"'))`))) console.log("건너뜀(lab 전용): 내려간 화면의 ELISN 단추");
    else for (const 답까지 of [await 평가(`fetch("./").then(r=>r.text()).then(t=>t.includes("elisn-ans"))`)]) for (const [기기, w, h, 폰] of [["PC", 1280, 900, false], ["폰", 360, 740, true]]) for (const 안 of [false, true]) {
      const 손누름 = s => 보내기("Runtime.evaluate", { expression: `document.querySelector(${JSON.stringify(s)}).click()`, userGesture: true }).catch(() => { }); // 손으로 누른 것으로: 기록이 50칸 차면 크롬이 손 안 댄 화면의 칸부터 지워, 돌아갈 첫 화면이 사라진다
      await 화면(w, h, 폰); const 이름 = `${기기} ${안 ? "내규 안" : "목록"}: 아래에서 「ELISN」`, 링크 = `a[href^="naegyu.html?q"]`;
      await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: 주소.replace("naegyu.html", "?q=" + encodeURIComponent("전보")) }); await 기다림(`!!document.querySelector('${링크}')`); await 잠(300);
      if (답까지) await 기다림(`!!document.querySelector("#out .near,#out .smtop")`); // 가까운 조항이 있는 긴 화면에서 떠나야, 돌아왔을 때 그 답 없이 짧게 그려 엉뚱한 자리로 가던 것(2026-12-31)이 늘 드러난다
      const 앞 = await 평가(`(()=>{addEventListener("unload",()=>{});document.querySelector('${링크}').scrollIntoView({block:"center",behavior:"instant"});return Math.round(scrollY)})()`); await 잠(100); await 손누름(링크); await 기다림(`!!document.querySelector("a.hit")`); await 잠(300);
      if (안) { await 손누름("a.hit"); await 기다림(`!!document.querySelector("#all")`); await 누름("#all"); await 잠(200); }
      const 꼴 = `(()=>{const e=document.querySelector("#fhome"),t=document.querySelector("#totop"),a=e.getBoundingClientRect(),b=t.getBoundingClientRect();return{보임:!!e.getClientRects().length,화면안:a.left>=0&&b.right<=document.documentElement.clientWidth&&b.bottom<=innerHeight,나란히:Math.abs(a.top-b.top)<1&&Math.abs(a.bottom-b.bottom)<1&&a.right<=b.left+1,높이:Math.round(a.height),y:Math.round(scrollY)}})()`;
      await 평가("scrollTo({top:0,behavior:'instant'})"); await 잠(150); const 위 = await 평가(꼴); await 평가("scrollTo({top:2500,behavior:'instant'})"); await 잠(150); const 밑 = await 평가(꼴);
      확인(`${이름}이 내려갔을 때만 「맨 위로」와 나란히 보임`, !위.보임 && 밑.보임 && 밑.화면안 && 밑.나란히 && 밑.높이 >= 44 && 밑.y > 700, [위, 밑]);
      // 화면을 125%·150%로 키우면 테두리가 1px 보다 가늘어진다: 테두리를 없애도 두 칸의 바탕이 위아래로 꽉 차야 한다 (2026-12-31: 마우스를 올린 칸 아래에 틈)
      const 틈 = await 평가(`(()=>{const f=document.querySelector("#fly");f.style.borderWidth="0";const b=f.getBoundingClientRect(),v=[...f.children].flatMap(e=>{const r=e.getBoundingClientRect();return[r.top-b.top,b.bottom-r.bottom]});v.push(b.right-f.lastElementChild.getBoundingClientRect().right);f.style.borderWidth="";return v.map(x=>+x.toFixed(2))})()`); if (await 평가(`getComputedStyle(document.querySelector("#fly")).overflow==="hidden"`)) 확인(`${이름}: 화면을 키워도 칸 바탕이 꽉 참`, 틈.every(x => Math.abs(x) < .1), 틈); else console.log("건너뜀(lab 전용): 화면을 키워도 칸 바탕이 꽉 참");
      await 손누름("#fhome"); await 기다림(`!!document.querySelector('${링크}')`); await 잠(300); const 옴 = await 평가(`[location.pathname,document.querySelector("#q").value,Math.round(scrollY),history.state?.y]`);
      확인(`${이름}을 누르면 첫 화면의 보던 자리로`, 앞 > 50 && 옴[0] === "/" && 옴[1] === "전보" && Math.abs(옴[2] - 앞) <= 2 && 옴[3] == null, [앞, 옴]);
      await 보내기("Page.reload"); await 기다림(`!!document.querySelector('${링크}')`); await 잠(200); 확인(`${이름}: 돌아온 뒤 새로 고치면 맨 위에서`, await 평가("scrollY") === 0);
    }
    // 부칙 (2027-01-02): 접힌 줄의 글은 원문 그대로, 한 줄뿐인 부칙은 접지 않고 다 보이고, 펼치면 같은 글이 두 번 안 보이고, 모두 인쇄할 때 빠지지 않는다
    {
      await 화면(390, 844, true); await 열기(); const 부칙 = await 평가(`text().then(()=>{const o={n:0,한줄:0,없음:[],다름:[],접힘:[]};for(const r of L.r){const d=T[r.i];if(!d||r.x)continue;cur=r;doc(r);d.b.forEach((b,i)=>{if(b.k!=="b"||!b.p.length)return;o.n++;const e=out.querySelector('.art[data-i="'+i+'"]'),t=[...e.querySelectorAll(".bp")].map(x=>x.textContent),곳=r.i+"/b"+i;if(!t.length)o.없음.push(곳);if(t.some(x=>!b.p.includes(x)))o.다름.push(곳);if(b.p.length===1){o.한줄++;if(e.matches("details")||t[0]!==b.p[0])o.접힘.push(곳)}else if(!e.matches("details"))o.접힘.push(곳)})}return o})`);
      확인("부칙: 접힌 줄에 원문 글이 그대로 보이고, 한 줄뿐이면 접지 않음", 부칙.n > 0 && 부칙.한줄 > 0 && !부칙.없음.length && !부칙.다름.length && !부칙.접힘.length, 부칙);
      const 곳 = await 평가(`(()=>{for(const r of L.r){const b=T[r.i]?.b||[],k=b.findIndex(x=>x.k==="b"&&x.p.length>1),j=b.findIndex(x=>x.k==="b"&&x.p.length===1);if(k>=0&&j>=0)return{i:r.i,k,j}}})()`);
      await 열기("#" + 곳.i + "/b" + 곳.j); await 기다림(`!!document.querySelector(".bo.here")`); await 잠(900); 확인("부칙: 접지 않는 부칙도 주소로 찾아감", await 평가(`(()=>{const r=document.querySelector(".bo.here").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()`));
      const 펼침 = await 평가(`(()=>{const e=out.querySelector('details.art[data-i="${곳.k}"]'),보임=()=>[...e.querySelectorAll(".bp")].filter(x=>x.getClientRects().length).length,a=보임();e.firstElementChild.click();return[a,보임(),!!e.querySelector(".bd")]})()`); 확인("부칙: 펼치면 접힌 줄의 글은 숨음", 펼침[0] > 0 && 펼침[1] === 0 && 펼침[2], 펼침);
      const 찍힘 = async () => { await 평가(`dispatchEvent(new Event("beforeprint"))`); await 보내기("Emulation.setEmulatedMedia", { media: "print" }); const n = await 평가(`[...out.querySelectorAll(".bo")].filter(e=>e.getClientRects().length).length`); await 보내기("Emulation.setEmulatedMedia", { media: "" }); await 평가(`dispatchEvent(new Event("afterprint"))`); return n; };
      const 골라 = await 찍힘(); await 열기("#" + 곳.i); await 기다림(`!!document.querySelector(".bo")`); const 모두 = await 찍힘(), 수 = await 평가(`out.querySelectorAll(".bo").length`); 확인("부칙: 접지 않는 부칙은 모두 인쇄할 때만 찍힘", 골라 === 0 && 모두 === 수 && 수 > 0, [골라, 모두, 수]);
    }
    // 인쇄: 안 펼쳤으면 모두, 펼쳤으면 그것만. 단추·찾기 칸은 안 찍히고, 찍은 뒤 화면은 그대로
    await 화면(1280, 900, false); await 열기("#" + 긴.i); await 기다림(`!!document.querySelector("#f")`);
    await 평가(`window.__인쇄=[];addEventListener("beforeprint",()=>__인쇄.push({open:document.querySelectorAll("details.art[open]").length,all:document.querySelectorAll("details.art").length}))`);
    const pdf = async () => (Buffer.from((await 보내기("Page.printToPDF", { paperWidth: 8.27, paperHeight: 11.69 })).data, "base64").toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length;
    const 쪽모두 = await pdf(), 뒤상태 = (await 상태()).open; await 누름("details.art>summary"); await 잠(150); const 쪽하나 = await pdf(), 인쇄 = await 평가("__인쇄");
    확인("인쇄: 안 펼쳤으면 모두 찍고 되돌림, 펼쳤으면 그것만", 인쇄[0]?.open === 인쇄[0]?.all && 뒤상태 === 0 && 인쇄[1]?.open === 1 && 쪽모두 > 쪽하나 && 쪽하나 === 1, [쪽모두, 쪽하나, 뒤상태, 인쇄]);
    await 안찾기("지급"); await 화면(718, 1000, false); await 보내기("Emulation.setEmulatedMedia", { media: "print" }); const 남음 = await 평가(`({단추:[...document.querySelectorAll("button,input,.back,.db,.tt em,#fn")].filter(e=>e.getClientRects().length&&!e.closest(".im")).map(e=>e.id||e.className||e.tagName),넘침:document.documentElement.scrollWidth-document.documentElement.clientWidth})`);
    확인("인쇄: 단추·찾기 칸이 안 찍히고 넘치지 않음", !남음.단추.length && 남음.넘침 <= 0, 남음); await 보내기("Emulation.setEmulatedMedia", { media: "" });
    // 폰에서 넘치는 표 (2026-12-30 「B — 짧은 표만 상자로」): 상자에 붙은 칸 이름이 정말 그 칸 위의 머리줄인지 그려진 자리로 견주고, 넓은 표는 첫 칸이 붙는지 본다
    if (!운영) {
      await 화면(1280, 1500, false); await 열기();
      const 상자 = await 평가(`(async()=>{await text();const b=document.createElement("div"),틀=[];let 표=0,칸=0;b.className="bd";out.append(b);for(const [id,d] of Object.entries(T))for(const x of d.b){if(!(x.p||[]).some(v=>typeof v!=="string"))continue;b.innerHTML=parts(x.p,null,byId[id]);for(const k of b.querySelectorAll(".kt.kb")){표++;const 머=[...k.querySelectorAll("tr.kh>*")].map(c=>[c.getBoundingClientRect(),c.textContent.replace(/\\s+/g,"")]);for(const c of k.querySelectorAll("tr.kr>*")){칸++;const r=c.getBoundingClientRect(),m=(r.left+r.right)/2,말=[...new Set(머.filter(([q])=>q.left<m&&m<q.right).map(q=>q[1]))].join("·");if(말!==c.dataset.l.replace(/\\s+/g,"").replace(/^·|·$/g,""))틀.push(byId[id].n+" "+x.t+": "+c.dataset.l+" ≠ "+말)}}}b.remove();return{표,칸,틀}})()`);
      확인("상자로 풀 표: 칸 이름이 그 칸 위의 머리줄과 같음", 상자.표 >= 20 && 상자.칸 > 200 && !상자.틀.length, { ...상자, 틀: 상자.틀.slice(0, 5) });
      const 표보기 = async (이름, 조각, 폭) => { await 화면(폭, 844, 폭 < 600); const id = await 평가(`L.r.find(r=>r.n===${JSON.stringify(이름)}).i`); await 열기("#" + id); await 기다림(`!!document.querySelector(".art")`); await 잠(200);
        await 평가(`(()=>{const e=[...out.querySelectorAll("details.art")].find(e=>e.textContent.includes(${JSON.stringify(조각)}));e.firstElementChild.click()})()`); await 잠(300);
        return 평가(`(()=>{const t=out.querySelector("details[open] .kt"),c=t.querySelector(".kb .c0,tr:last-child .c0")||t.querySelector(".c0"),앞=c.getBoundingClientRect().left;t.scrollLeft=9999;const 뒤=c.getBoundingClientRect().left;return{꼴:t.className,넘침:t.scrollWidth-t.clientWidth,움직임:Math.round(Math.abs(뒤-앞)),쪽:document.documentElement.scrollWidth-innerWidth,줄:[...t.querySelectorAll("tr.kr")].map(r=>r.getBoundingClientRect().height>0).length}})()`); };
      const 짧 = await 표보기("여비규정", "국내여비 지급표", 360); 확인("폰: 줄이 적은 표는 줄마다 상자로, 옆으로 안 넘침", /\bkc\b/.test(짧.꼴) && 짧.넘침 <= 1 && 짧.쪽 <= 0 && 짧.줄 === 2, 짧);
      await 보내기("Emulation.setEmulatedMedia", { media: "print" }); const 찍 = await 평가(`getComputedStyle(out.querySelector("details[open] .kt table")).display+getComputedStyle(out.querySelector("details[open] .kt tr.kh")).display`); 확인("폰에서 인쇄해도 상자가 아니라 표로 찍힘", 찍 === "tabletable-row", 찍); await 보내기("Emulation.setEmulatedMedia", { media: "" });
      const 넓 = await 표보기("사고조사장비 관리규칙", "계측장비의 관리 기준", 360); 확인("폰: 줄이 많은 표는 옆으로 밀어도 첫 칸이 붙어 있음", /\bkx ks\b/.test(넓.꼴) && 넓.넘침 > 40 && 넓.움직임 <= 2 && 넓.쪽 <= 0, 넓);
      const 피 = await 표보기("여비규정", "국내여비 지급표", 1280); 확인("PC: 표는 그대로", !/\bk[cxs]\b/.test(피.꼴) && 피.넘침 <= 1, 피); await 화면(390, 844, true);
    }
    // 간추린 표 (2027-01-02 「A — 간추린 표」): 국외여비 지급표의 칸마다 숫자가 아래 접어 둔 원문 표와 같은지, 비고 글이 한 글자도 안 빠졌는지, 숙박비가 실비·상한액이라는 말이 있는지 본다
    for (const 폭 of [360, 1280]) {
      await 화면(폭, 844, 폭 < 600); await 열기("#1630"); await 기다림(`!!document.querySelector(".art")`); await 평가(`[...out.querySelectorAll("details.art")].find(e=>e.textContent.includes("국외여비 지급표")).firstElementChild.click()`); await 기다림(`!!document.querySelector(".pv")`); await 잠(200);
      const 표 = await 평가(`(()=>{const t=e=>e.textContent.trim(),원={},새={},R=[...out.querySelectorAll(".ot tr")].map(r=>[...r.children].map(t));let j="",칸="";for(const w of R.slice(3,-1)){const c=[...w];if(c.length===5)j=c.shift();원[j+"|일비|"+c[0]]=c[1];원[j+"|숙박비|"+c[0]]=c[2].replace(/^실비\\(상한액: (.+)\\)$/,"$1");원[j+"|식비|"+c[0]]=c[3]}
        const P=[...out.querySelectorAll(".pv tr")].map(r=>[...r.children]),J=P[0].slice(1).map(t);for(const c of P.slice(1)){if(c.length===1){칸=c[0].firstChild.textContent;continue}const k=t(c[0]);c.slice(1).forEach((x,i)=>{if(k==="일비")for(const g of "가나다라")새[J[i]+"|일비|"+g]=t(x);else 새[J[i]+"|"+칸+"|"+k[0]]=t(x)})}
        return{칸:Object.keys(원).length,다름:[...new Set([...Object.keys(원),...Object.keys(새)])].filter(k=>원[k]!==새[k]),비고:out.querySelector(".pvn").textContent.trim()===R.at(-1)[0]&&R.at(-1)[0].length>1000,실비:/실비.*상한액/.test(out.querySelector(".pv").textContent),접힘:!out.querySelector(".ot").open,넘침:document.documentElement.scrollWidth-document.documentElement.clientWidth,잘림:[...out.querySelectorAll(".pv :is(th,td)")].filter(e=>e.scrollWidth>e.clientWidth+1).length}})()`);
      확인(`${폭}px: 국외여비 간추린 표의 숫자와 비고가 원문 표와 같음`, 표.칸 === 48 && !표.다름.length && 표.비고 && 표.실비 && 표.접힘 && 표.넘침 <= 0 && !표.잘림, 표);
    }
    await 화면(390, 844, true);
    확인("여기까지 스크립트 오류 없음", !오류.length, 오류.slice(0, 5));
    // 인터넷 없을 때: 한 번 본 뒤에는 서버를 꺼도 목록·본문·찾기가 됨 (서버를 끄므로 늘 맨 끝)
    const 곳 = 주소.replace("127.0.0.1", "localhost"), 가기 = async u => { await 보내기("Page.navigate", { url: "about:blank" }); await 보내기("Page.navigate", { url: u }); }; // 첫 화면은 주소가 localhost 일 때만 저장 도우미를 켠다
    await 가기(곳.replace("naegyu.html", "")); const 일꾼 = await 기다림("!!navigator.serviceWorker?.controller", 30000); await 가기(곳); await 기다림(`document.querySelectorAll(".row").length>=100`); await 평가("text().then(()=>1)"); await 잠(500);
    서버.close(); 서버.closeAllConnections(); await 가기(곳); const 끊김 = await 기다림(`document.querySelectorAll(".row").length>=100`); if (끊김) await 치기("출장"); 확인("인터넷이 없어도 목록과 찾기가 됨", 일꾼 && 끊김 && await 평가(`!!document.querySelector(".hit")`), [일꾼, 끊김]);
    await 화면(1280, 900, false);
    ws.close();
  } catch (e) { 실패.push(e.message.split("\n")[0]); }
  finally { 닫기(); 서버?.close(); 서버?.closeAllConnections?.(); } // 임시 폴더는 남겨 둔다(자동 정리)
  if (실패.length) { console.log(`내규화면검사 실패 ${실패.length}건 (통과 ${통과})\n` + 실패.map(x => " - " + x).join("\n")); process.exit(1); }
  console.log(`내규화면검사 통과: ${통과}건`); process.exit(0);
})();
