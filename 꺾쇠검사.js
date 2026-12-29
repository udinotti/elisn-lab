// 단추·칩 안 꺾쇠·그림이 글자 가운데에 있는지 재는 검사 (2026-12-27). 사용: node 꺾쇠검사.js <사이트 폴더> [--모두]
// 까닭: 꺾쇠는 단추 종류마다 자리를 따로 적어 두는데(크기·글자 크기가 달라서), 새 단추를 만들거나 글자 크기를 바꾸면 그 하나만 어긋나고 눈으로 볼 때까지 몰랐다. 12월에만 네 번 고침(12-09, 12-13, 12-25, 12-27)
// 재는 법: 폰(390px)과 PC(1440px, 2026-12-27부터) 너비로 화면 27가지를 3배로 열고, 누르는 것(단추·링크·접이줄)마다 그림을 숨긴 사진과 글자를 숨긴 사진을 원래 사진과 견줘 실제로 칠해진 자리의 세로 가운데를 얻는다. CSS 숫자가 아니라 보이는 것을 잰다
//   진짜 폰처럼 재려고 --force-device-scale-factor 를 쓴다(에뮬레이션 배율은 글자가 1px 단위로 튄다)
// 도는 때: .githooks/pre-commit 이 화면 html(랩·운영)이나 이 파일이 든 커밋에서만 부른다
// 막는 것: ① 그림과 글자의 세로 가운데 차이가 1px 넘음(쉼표·괄호가 든 글자는 글자 자리가 처져 보여 1.5px) ② 그림만 있는 단추에서 그림이 상자 가운데보다 1px 넘게 벗어남 ②-1 그림 아래에 이름을 쌓은 단추(폰 「공유」「의견」, 2026-12-30)는 그림+글자 묶음이 상자 세로 가운데에서, 그림과 글자의 가로 가운데끼리 1px 넘게 벗어남 ③ 접힘과 펼침의 꺾쇠 높이가 1px 넘게 다름
//        ④ 「항목으로 찾기」 칸에서 글자나 숫자가 칸 안 여백을 넘어감(2026-12-27): PC 너비 다섯 가지 × 글자 크기 단계 전부 × 종류 전부, 폰은 기본 글자 크기만
// 자동으로 찾으므로 새 단추를 만들어도 여기 적을 것이 없다. 꼭 있어야 할 종류(필요)가 안 보이면 장면이 깨진 것이라 막는다
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { spawn } = require("child_process"), { profileKill, 실행파일: ego } = require("./엣지정리.js");
const 폴더 = path.resolve(process.argv[2] || "C:/dev/elisn-lab"), 모두 = process.argv.includes("--모두"), sl = ms => new Promise(r => setTimeout(r, ms));
const 종류 = { ".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
const 한도 = 1, 처진글한도 = 1.5, 여백 = 6, 종류마다 = 3;
const 화면들 = { 폰: { width: 390, height: 844, mobile: true }, PC: { width: 1440, height: 900, mobile: false } };
const 필요 = ["failbadge", "relbtn", "haefold", "tfold", "sm-i", "back", "theme", "art"]; // 꺾쇠·그림이 있는 대표 종류

// 장면: [이름, 주소, 누를 것들]
const 누름 = s => `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(s)})].find(x=>x.getBoundingClientRect().width>0);if(e)e.click()})()`;
const 다펼침 = `(()=>{const c={};for(const e of document.querySelectorAll('[aria-expanded=false],details:not([open])>summary')){if(!e.getBoundingClientRect().width||e.id==='menubtn'||e.getAttribute('aria-haspopup'))continue;const k=e.className+e.tagName+(e.parentElement.className||'');if((c[k]=(c[k]||0)+1)>2)continue;e.click()}})()`;
const 글단추 = 글 => `(()=>{const e=[...document.querySelectorAll('button,a')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(글)})&&x.getBoundingClientRect().width);if(e)e.click()})()`;
const 장면 = [
  ["첫 화면", "", []], ["첫 화면 펼침", "", [다펼침]], ["☰ 메뉴", "", [누름("#menubtn")]], ["의견 창", "", [누름("#fbtool")]], ["공유 창", "", [누름("#share")]],
  ["찾기", "?q=브레이크&d=2406", []], ["찾기 펼침", "?q=브레이크&d=2406", [다펼침, 다펼침]], ["찾기: 개문출발", "?q=개문출발", [다펼침]], ["찾기: 검사주기", "?q=검사주기", []], ["찾기: 검사주기 펼침", "?q=검사주기", [다펼침]],
  ["날짜만", "?d=2406", []], ["날짜만 펼침", "?d=2406", [누름(".tfold>summary")]], ["번호", "?q=8.6.2", [다펼침]], ["에스컬레이터", "?q=스커트", [다펼침]],
  ["아래 조항", "?q=16.1.5", []], ["조항 창", "?q=점검운전 제어", [누름(".refbtn")]], ["시기별 비교 창", "?q=브레이크&d=2406", [글단추("시기별")]], ["원문 창", "?q=브레이크&d=2406", [글단추("원문")]],
  ["내규", "naegyu.html", [다펼침]], ["내규 찾기", "naegyu.html?q=숙박비", [다펼침]], ["법령", "jaryo.html", [다펼침]], ["법령 찾기", "jaryo.html?q=검사주기", [다펼침]],
  ["언제부터", "when.html", []], ["언제부터 펼침", "when.html", [다펼침]], ["언제부터 없음", "when.html?q=zzz", []], ["사용법", "help.html", []], ["사용법 펼침", "help.html", [다펼침, 다펼침]],
];

// 화면 안에서 도는 코드: 잴 것 모으기(모음), 하나씩 자리 잡기(잡기), 숨기기(숨김), 두 사진의 다른 곳(다름)
const 안 = `(()=>{const st=document.createElement('style');st.textContent='*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'
+'.ck-a::after,.ck-b::before,.ck-s{visibility:hidden!important}.ck-n::after,.ck-n::before,.ck-n *::after,.ck-n *::before,.ck-n svg,.ck-n img{visibility:hidden!important}.ck-t,.ck-t *{-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}';document.head.append(st);
const 누르는것='button,a,summary,label,[role=button],[role=tab],[role=radio],.op';
const 보임=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[inert]')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})};
const 이름=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].filter(c=>!/^ck-/.test(c)).slice(0,3).map(c=>'.'+c).join('');
const L=[],본={};const 넣기=(e,k)=>{const h=e.closest(누르는것);if(!h||!보임(h))return;const 펼=h.matches('summary')?(h.parentElement.open?'펼침':'접힘'):h.getAttribute('aria-expanded')?(h.getAttribute('aria-expanded')==='true'?'펼침':'접힘'):'';
const 종=이름(h)+' < '+(h.parentElement?이름(h.parentElement).replace(/#[^.]*/,''):'')+' '+k+(k==='svg'?이름(e):'');if((본[종+펼]=(본[종+펼]||0)+1)>2)return;L.push({h,e,k,종,펼})};
for(const e of document.querySelectorAll('body *')){for(const p of ['::after','::before']){const c=getComputedStyle(e,p);if(c.content==='none'||c.content==='normal'||c.display==='none'||c.transform==='none')continue;const w=['Top','Right','Bottom','Left'].map(x=>parseFloat(c['border'+x+'Width'])>0?1:0).join('');if(/^(0110|1100|0011|1001)$/.test(w))넣기(e,p)}
if(e.tagName.toLowerCase()==='svg'){const b=e.getBoundingClientRect();if(b.width<=34&&b.height<=34)넣기(e,'svg')}
if(!e.children.length&&/^[›‹▾▴⌄˅→]$/.test(e.textContent.trim()))넣기(e,'기호')}
window.잡기=i=>{const o=L[i];if(!o.h.isConnected||!보임(o.h))return null;o.h.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const b=o.h.getBoundingClientRect();const 쌓=o.k==='svg'&&getComputedStyle(o.h).flexDirection==='column'&&!!o.h.innerText.trim(),g=document.createRange();if(쌓){g.selectNodeContents(o.h);g.setStartAfter(o.e)}const v=o.e.getBoundingClientRect(),t=쌓&&g.getBoundingClientRect();return{쌓,옆:쌓?(v.left+v.right-t.left-t.right)/2:0,x:b.left+scrollX,y:b.top+scrollY,w:b.width,h:b.height,종:o.종,펼:o.펼,k:o.k,글:o.h.innerText.replace(/\\s+/g,' ').trim().slice(0,40)}};
window.숨김=(i,m)=>{const o=L[i];document.querySelectorAll('.ck-a,.ck-b,.ck-s,.ck-n,.ck-t').forEach(e=>e.classList.remove('ck-a','ck-b','ck-s','ck-n','ck-t'));if(m===1)o.e.classList.add(o.k==='::after'?'ck-a':o.k==='::before'?'ck-b':'ck-s');if(m>=2){o.h.classList.add('ck-n');if(o.k==='기호')o.e.classList.add('ck-s')}if(m===3)o.h.classList.add('ck-t')};
window.다름=async(a,b,w)=>{const g=async z=>{const m=await createImageBitmap(await(await fetch('data:image/png;base64,'+z)).blob()),c=new OffscreenCanvas(m.width,m.height).getContext('2d');c.drawImage(m,0,0);return c.getImageData(0,0,m.width,m.height)};const A=await g(a),B=await g(b),W=A.width,k=W/(w+${2 * 여백});let y0=1e9,y1=-1;
for(let q=0;q<A.data.length;q+=4)if(Math.max(Math.abs(A.data[q]-B.data[q]),Math.abs(A.data[q+1]-B.data[q+1]),Math.abs(A.data[q+2]-B.data[q+2]))>40){const y=q/4/W|0;if(y<y0)y0=y;y1=y}return y1<0?null:(y0+y1+1)/2/k-${여백}};
return L.length})()`;

// 「항목으로 찾기」 칸: 글자와 숫자가 칸 안 여백 안에 있는지, 칸이 카드 밖으로 안 나가는지. 글자 크기를 키우면(☰ 메뉴 가+) 칸 너비는 그대로인데 글자만 커져 숫자가 칸 밖으로 나갔다(2026-12-27)
const 칸종류 = [["elev", "c"], ["esc", "c"], ["wlv", "c"], ["wli", "c"], ["dumb", "c"], ["ince", "c"], ["elev", "s"]], 칸너비 = { PC: [900, 1024, 1280, 1440, 1920], 폰: [320, 360, 390, 430, 768] };
const 칸재기 = `(()=>{const z=+getComputedStyle(document.documentElement).getPropertyValue('--fz')||1,o=[];for(const e of document.querySelectorAll('.topics .qd')){const r=e.getBoundingClientRect(),n=e.querySelector('.tn');if(!r.width||!n)continue;const g=document.createRange();g.selectNodeContents(e.firstChild);const a=g.getBoundingClientRect(),b=n.getBoundingClientRect(),c=getComputedStyle(e),k=e.closest('.tcard').getBoundingClientRect(),안=x=>(parseFloat(c['padding'+x])+parseFloat(c['border'+x+'Width']))*z;
o.push({글:e.dataset.topic+' '+n.textContent,왼:Math.min(a.left,b.left)-r.left-안('Left'),오른:r.right-안('Right')-Math.max(a.right,b.right),카드:k.right-r.right})}return o})()`;

async function 재기() {
  const 서버 = http.createServer((q, r) => { let p = path.join(폴더, decodeURIComponent(q.url.split("?")[0])); if (p.endsWith(path.sep)) p += "index.html"; if (!fs.existsSync(p) || p.endsWith("sw.js")) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": 종류[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
  await new Promise(r => 서버.listen(0, "127.0.0.1", r)); const 주소 = `http://127.0.0.1:${서버.address().port}/`;
  const 프로필 = fs.mkdtempSync(path.join(os.tmpdir(), "elisn-꺾쇠-")), 결과 = [], 본 = {}, 글꼴없음 = [], 칸나쁨 = []; let 칸수 = 0, 다시찍음 = 0;
  spawn(ego, ["--headless=new", "--ego-server-name=elisn-test", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-sync", "--hide-scrollbars", "--force-device-scale-factor=3", "--remote-debugging-port=0", `--user-data-dir=${프로필}`, "about:blank"], { stdio: "ignore" });
  const 시한 = setTimeout(() => { console.error("꺾쇠검사: 4분이 넘어 멈춤"); profileKill(프로필); process.exit(1); }, 240000);
  try {
    let port; for (let i = 0; i < 150 && !port; i++) { await sl(100); try { port = fs.readFileSync(path.join(프로필, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { } }
    if (!port) throw new Error("ego-lite 가 켜지지 않았어요");
    const 새탭 = async (이름, 화면) => {
      const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
      let id = 0; const 대기 = new Map(); ws.onmessage = e => { const d = JSON.parse(e.data), f = 대기.get(d.id); if (f) { 대기.delete(d.id); f(d.result || {}); } };
      const send = (method, params = {}) => new Promise(o => { 대기.set(++id, o); ws.send(JSON.stringify({ id, method, params })); });
      const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(`${이름}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`); return r.result?.value; };
      await send("Page.enable"); await send("Network.enable"); await send("Network.setBypassServiceWorker", { bypass: true }); await send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter.com*"] });
      // 창들이 저장 공간을 함께 써서, 먼저 연 창의 「표준화」 고름이 첫 화면에 되살아나 카드 40장이 뜨고, 열린 ☰ 메뉴에 반쯤 가린 꺾쇠를 재어 3px 어긋났다고 헛실패했다(2026-12-28). 저장을 막아 창마다 빈 화면에서 시작한다
      await send("Page.addScriptToEvaluateOnNewDocument", { source: "Storage.prototype.setItem=()=>{}" });
      const 크기 = (width, height = 화면.height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 0, mobile: 화면.mobile }); await 크기(화면.width);
      if (화면.mobile) await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" }); if (화면.mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
      return { send, ev, 크기, 닫기: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`); } };
    };
    const 한장면 = async ([이름, 길, 할것], 화면이름) => {
      const { send, ev, 닫기 } = await 새탭(이름, 화면들[화면이름]);
      await send("Page.navigate", { url: 주소 + 길 }); await sl(2500);
      for (let i = 0; i < 60 && !(await ev(`document.readyState==="complete"`)); i++) await sl(200);
      for (const x of 할것) { await ev(x); await sl(900); }
      const 글꼴 = await ev(`Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,6000))]).then(()=>[...document.fonts].some(f=>f.status==="loaded"&&/Noto Sans KR/.test(f.family)))`); if (!글꼴) 글꼴없음.push(이름);
      const 수 = await ev(안);
      for (let i = 0; i < 수; i++) {
        let I = await ev(`잡기(${i})`); if (!I || I.h > 200) continue;
        const 키 = 화면이름 + I.종 + I.펼; if ((본[키] = (본[키] || 0) + 1) > 종류마다) continue; // 같은 종류는 셋까지만(화면마다 놓인 자리가 달라 반올림이 다르다)
        const 찍 = async m => { await ev(`숨김(${i},${m})`); return (await send("Page.captureScreenshot", { format: "png", clip: { x: I.x - 여백, y: I.y - 여백, width: I.w + 2 * 여백, height: I.h + 2 * 여백, scale: 1 } })).data; };
        // 사진 네 장을 찍는 사이에 화면이 움직이면(펼친 글·그림이 늦게 떠 아래가 밀림) 서로 다른 화면을 견줘 3~9px 어긋난 것처럼 나온다(2026-12-28). 다 찍고 처음 모습을 한 장 더 찍어 똑같고 자리도 그대로일 때만 쓰고, 아니면 다시 찍는다
        let 원래, 그림뺌, 그림다뺌, 글자도뺌;
        for (let 번 = 0; 번 < 6; 번++) {
          원래 = await 찍(0); 그림뺌 = await 찍(1); 그림다뺌 = await 찍(2); 글자도뺌 = await 찍(3); const 끝 = await 찍(0), J = await ev(`잡기(${i})`);
          if (끝 === 원래 && J && J.x === I.x && J.y === I.y && J.w === I.w && J.h === I.h) break;
          다시찍음++; if (!J) break; I = J; await sl(300);
        }
        const 다 = (a, b) => ev(`다름(${JSON.stringify(a)},${JSON.stringify(b)},${I.w})`);
        결과.push({ ...I, 화면: 화면이름, 장면: 이름, ...(I.쌓 ? { 그림: await 다(원래, 글자도뺌), 글자: null } : { 그림: await 다(원래, 그림뺌), 글자: await 다(그림다뺌, 글자도뺌) }) });
      }
      await 닫기();
    };
    const 글자단계 = (fs.readFileSync(path.join(폴더, "index.html"), "utf8").match(/const FZ=\[([\d.,\s]+)\]/) || [, "1"])[1].split(",").map(Number);
    const 칸보기 = async ([종, 자료], 화면이름) => {
      const 이름 = `항목 칸 ${종}${자료 === "s" ? "(표준화)" : ""} ${화면이름}`, { send, ev, 크기, 닫기 } = await 새탭(이름, 화면들[화면이름]);
      await send("Page.navigate", { url: `${주소}?k=${종}&src=${자료}` });
      let 떴나 = false; for (let i = 0; i < 100 && !떴나; i++) { await sl(150); 떴나 = await ev(`document.readyState==="complete"&&!!document.querySelector(".topics .qd .tn")`); }
      if (!떴나) { 칸나쁨.push(`「항목으로 찾기」 칸이 안 보여요: ${이름}`); return 닫기(); }
      await ev(`Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,6000))]).then(()=>1)`);
      for (const 너비 of 칸너비[화면이름]) {
        await 크기(너비); for (let i = 0; i < 50 && (await ev("innerWidth")) !== 너비; i++) await sl(20);
        for (const 크 of 화면이름 === "PC" ? 글자단계 : [1]) {
          await ev(`document.documentElement.style.setProperty("--fz",${크})`);
          for (const c of await ev(칸재기)) { 칸수++; const 넘 = Math.max(-c.왼, -c.오른), 밖 = -c.카드; if (넘 > 한도 || 밖 > 한도) 칸나쁨.push(`「${c.글}」(${이름} ${너비}px, 글자 ${Math.round(크 * 100)}%) ${밖 > 한도 ? `칸이 카드 밖으로 ${밖.toFixed(1)}px` : `글자나 숫자가 칸 안 여백을 ${넘.toFixed(1)}px 넘음`}`); }
        }
      }
      await 닫기();
    };
    const 줄 = Object.keys(화면들).flatMap(v => [...칸종류.map(k => () => 칸보기(k, v)), ...장면.map(s => () => 한장면(s, v))]); await Promise.all(Array.from({ length: 10 }, async () => { while (줄.length) await 줄.shift()(); }));
  } finally { clearTimeout(시한); profileKill(프로필); 서버.close(); }
  if (다시찍음) console.log(`화면이 움직여 다시 찍음 ${다시찍음}번`);
  return { 결과, 글꼴없음, 칸나쁨, 칸수 };
}

function 판정({ 결과, 글꼴없음, 칸나쁨, 칸수 }) {
  const 나쁨 = [], 말 = v => `${Math.abs(v).toFixed(1)}px ${v > 0 ? "아래" : "위"}`; let 통과 = 0;
  if (글꼴없음.length) return { 나쁨: [`글꼴(Noto Sans KR)을 못 받아 제대로 못 쟀어요(인터넷 확인): ${글꼴없음.slice(0, 3).join(", ")}`], 통과 };
  const 잰 = 결과.filter(r => r.그림 != null), 접펼 = {};
  for (const r of 잰) {
    const 앞 = `「${r.글 || "그림 단추"}」(${r.화면} ${r.장면}${r.펼 ? ", " + r.펼 : ""}, ${r.종})`;
    if (r.쌓 && Math.abs(r.옆) > 한도) { 나쁨.push(`${앞} 그림이 아래 글자 가운데보다 옆으로 ${Math.abs(r.옆).toFixed(1)}px`); continue; }
    if (r.글자 != null) { const 차 = r.그림 - r.글자; if (Math.abs(차) > (/[,;()[\]]/.test(r.글) ? 처진글한도 : 한도)) { 나쁨.push(`${앞} 그림이 글자 가운데보다 ${말(차)}`); continue; } }
    else { const 차 = r.그림 - r.h / 2; if (Math.abs(차) > 한도) { 나쁨.push(`${앞} 그림이 단추 가운데보다 ${말(차)}`); continue; } }
    if (r.펼 && r.k !== "기호") ((접펼[r.화면 + " " + r.종] ||= {})[r.펼] ||= []).push(r.그림 - r.h / 2);
    통과++;
  }
  const 평균 = a => a.reduce((x, y) => x + y, 0) / a.length;
  for (const [종, v] of Object.entries(접펼)) if (v.접힘 && v.펼침) { const 차 = 평균(v.펼침) - 평균(v.접힘); if (Math.abs(차) > 한도) 나쁨.push(`${종}: 펼치면 꺾쇠가 접혔을 때보다 ${말(차)}로 움직여요`); else 통과++; }
  for (const v of Object.keys(화면들)) { const 없음 = 필요.filter(c => !잰.some(r => r.화면 === v && r.종.includes("." + c))); if (없음.length) 나쁨.push(`${v}: 잴 단추가 안 보여요(장면이 깨졌거나 이름이 바뀜): ${없음.join(", ")}`); }
  나쁨.push(...칸나쁨);
  return { 나쁨, 통과, 칸수 };
}

(async () => {
  let 잰 = await 재기(), { 나쁨, 통과, 칸수 } = 판정(잰);
  if (나쁨.length) { console.log(`한 번 더 잽니다(처음에 ${나쁨.length}곳)\n  ` + 나쁨.slice(0, 5).join("\n  ")); 잰 = await 재기(); ({ 나쁨, 통과, 칸수 } = 판정(잰)); } // 컴퓨터가 바빠 그림이 덜 뜬 헛실패를 거른다
  if (모두) for (const r of 잰.결과.sort((a, b) => a.종 < b.종 ? -1 : 1)) console.log([r.화면, r.종, r.펼, r.장면, r.글.slice(0, 16), "그림-글자", r.그림 != null && r.글자 != null ? (r.그림 - r.글자).toFixed(2) : "-", "그림-상자", r.그림 != null ? (r.그림 - r.h / 2).toFixed(2) : "-"].join(" | "));
  if (나쁨.length) { console.error(`꺾쇠검사 실패 (${폴더}): 꺾쇠·그림이 가운데가 아니거나 글자가 칸을 넘어요(모두 ${나쁨.length}곳)\n  ` + 나쁨.slice(0, 20).join("\n  ") + "\n고치는 법: 45도 돌린 꺾쇠의 그림 가운데는 상자 가운데보다 크기×0.354 만큼 치우친다 → 접힘 translateY(-크기×0.354px) rotate(45deg), 펼침 translateY(+크기×0.354px) rotate(-135deg) 에서 어긋난 만큼 더하고 뺀다. 글자(⌄ ›)로 그리지 말고 선 그림으로\n  항목 칸이 넘치면: 페이지 html 의 .tgrid columns(카드 최소 폭)와 .tcard .tg 칸 나누기를 본다"); process.exit(1); }
  console.log(`꺾쇠검사 통과: 꺾쇠·그림 ${통과}곳, 항목 칸 ${칸수}번 (폰·PC) (${path.basename(폴더)})`); process.exit(0);
})().catch(e => { console.error("꺾쇠검사를 못 했어요: " + e.message); process.exit(1); });
