// 헤드리스 ego-lite(Chromium 계열, ego.exe) 경로 찾기 + 뒤처리. taskkill /T 는 브라우저가 다시 낳은 자식 프로세스를 놓치므로, 임시 프로필 폴더(--user-data-dir)로 찾아 PID 로만 끈다.
// 이름(ego.exe 전체)으로는 절대 끄지 않는다: 쓰던 ego-lite 창까지 꺼진다. (ego-browser.exe 는 CLI 일 뿐 크로뮴 플래그를 못 받는다. 실제 브라우저는 ego.exe)
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const 접두사 = ["깜빡임검사-", "뒤로가기검사-", "오프라인원문검사-", "오프라인조언검사-", "인쇄검사-", "못찾는말-", "elisn-center-", "elisn-사진-ego", "안내만들기-ego", "elisn-사진-엣지", "안내만들기-엣지"];
const 정규 = p => path.resolve(p).replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
const 잠 = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const 프로세스이름 = process.env.ELISN_BROWSER ? path.basename(process.env.ELISN_BROWSER) : "ego.exe";
const 윈도우 = process.platform === "win32";
// ELISN_BROWSER: 깃허브처럼 ego-lite 가 없는 곳에서 쓸 크로뮴 계열 브라우저 경로(.github/workflows/검사.yml). 적었는데 파일이 없으면 "건너뜀"으로 조용히 통과하지 않게 바로 멈춘다
const 지정 = process.env.ELISN_BROWSER;
if (지정 && !fs.existsSync(지정)) throw new Error("ELISN_BROWSER 에 적은 브라우저가 없어요: " + 지정);
const 실행파일 = 지정 || ["C:/Program Files/Citro Labs/ego lite/Application/ego.exe", path.join(process.env.LOCALAPPDATA || "", "Citro Labs/ego lite/Application/ego.exe")].find(q => fs.existsSync(q)); // 없으면 undefined: 검사들은 "건너뜀"으로 끝낸다

function 리눅스목록() { // /proc 에서 --user-data-dir 가 있는 프로세스를 찾는다(윈도우의 Get-CimInstance 와 같은 일)
  const 목록 = [];
  for (const n of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(n)) continue;
    let 인자; try { 인자 = fs.readFileSync(`/proc/${n}/cmdline`, "utf8").split("\0"); } catch { continue; }
    const d = 인자.find(a => a.startsWith("--user-data-dir=")); if (d) 목록.push({ pid: Number(n), dir: 정규(d.slice(16)) });
  }
  return 목록;
}
function 브라우저목록() { // [{pid, dir}] : --user-data-dir 가 있는 것만
  if (!윈도우) return 리눅스목록();
  let 글;
  try {
    글 = execFileSync("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter \"Name='" + 프로세스이름 + "'\" | ForEach-Object { \"$($_.ProcessId)`t$($_.CommandLine)\" }"], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  } catch { return []; }
  const 목록 = [];
  for (const 줄 of 글.split(/\r?\n/)) {
    const i = 줄.indexOf("\t"); if (i < 0) continue;
    const m = 줄.slice(i + 1).match(/--user-data-dir=(?:"([^"]+)"|(\S+))/);
    if (m) 목록.push({ pid: Number(줄.slice(0, i)), dir: 정규(m[1] || m[2]) });
  }
  return 목록;
}
function 끄기(pids) { // PID 목록은 환경변수로 넘겨 스크립트 문자열에 섞지 않는다
  if (!pids.length) return;
  if (!윈도우) { for (const p of pids) try { process.kill(p, "SIGKILL"); } catch { } return; }
  try { execFileSync("powershell", ["-NoProfile", "-Command", "$env:ELISN_PIDS.Split(',') | ForEach-Object { Stop-Process -Id ([int]$_) -Force -ErrorAction SilentlyContinue }"], { env: { ...process.env, ELISN_PIDS: pids.join(",") }, stdio: "ignore" }); } catch { }
}
function 폴더지우기(dir) {
  for (let i = 0; i < 6; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch { if (i === 5) return; 잠(500); }
  }
}
function profileKill(dir) {
  if (!dir) return;
  const 목표 = 정규(dir);
  끄기(브라우저목록().filter(x => x.dir === 목표).map(x => x.pid));
  잠(300); 폴더지우기(dir);
}
function staleKill({ minAgeMin = 10 } = {}) {
  const 임시 = 정규(os.tmpdir()), 이제 = Date.now(), 오래됨 = new Map();
  for (const { pid, dir } of 브라우저목록()) {
    if (path.dirname(dir) !== 임시) continue;
    if (!접두사.some(p => path.basename(dir).startsWith(p.toLowerCase()))) continue;
    let 나이 = Infinity; try { 나이 = (이제 - fs.statSync(dir).birthtimeMs) / 60000; } catch { }
    if (나이 >= minAgeMin) { if (!오래됨.has(dir)) 오래됨.set(dir, []); 오래됨.get(dir).push(pid); }
  }
  const 죽임 = [...오래됨.values()].flat(); 끄기(죽임);
  잠(500);
  try { // 프로세스가 이미 없는 옛 폴더도 접두사·나이가 맞으면 치운다
    for (const n of fs.readdirSync(os.tmpdir())) {
      if (!접두사.some(p => n.startsWith(p))) continue;
      const d = path.join(os.tmpdir(), n);
      try { if ((이제 - fs.statSync(d).birthtimeMs) / 60000 >= minAgeMin) 폴더지우기(d); } catch { }
    }
  } catch { }
  return { 끈수: 죽임.length, 폴더수: 오래됨.size };
}
module.exports = { profileKill, staleKill, 실행파일 };
