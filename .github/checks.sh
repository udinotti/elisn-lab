#!/usr/bin/env bash
# 깃허브에서 화면 검사를 돌린다. 인자마다 "검사이름 lab|prod". "가 lab + 가 prod" 처럼 + 로 이으면 함께 돌린다(기다리는 시간이 대부분인 검사만. PC 훅의 together 와 같은 일)
# 하나가 실패해도 끝까지 돌려 다 보여 주고, 하나라도 실패하면 실패로 끝낸다
# 빌드는 $B/lab, $B/prod 에 이미 있어야 한다. 브라우저는 ELISN_BROWSER
set -u
[ -n "${ELISN_BROWSER:-}" ] || { echo "ELISN_BROWSER 가 비어 있어요. 이대로면 화면 검사가 「건너뜀」으로 통과해 버려서 멈춰요."; exit 1; }
sum=${GITHUB_STEP_SUMMARY:-/dev/null}; bad=0; dir=$(mktemp -d)
printf '| 검사 | 화면 | 결과 | 초 |\n|---|---|---|---|\n' >>"$sum"
run() { # 이름 화면 번호
  local s=$SECONDS r=통과 log=$dir/$3
  node "$1검사.js" "$B/$2" >"$log" 2>&1 || r=실패
  # 검사가 할 일을 못 하고(브라우저·글꼴·자료 없음) 넘어간 것은 통과로 안 친다. "건너뜀(lab 전용)"은 PC 에서도 원래 그렇다
  if grep -E '건너뜀: |건너뜁니다' "$log" | grep -vqE '^건너뜀\(lab 전용\)'; then echo "→ 건너뛴 것이 있어 실패로 칩니다" >>"$log"; r=실패; fi
  echo "$r $((SECONDS - s))" >"$log.r"
}
n=0
for group in "$@"; do
  names=(); IFS='+' read -ra jobs <<<"$group"
  for job in "${jobs[@]}"; do read -r name site <<<"$job"; n=$((n + 1)); names+=("$name $site $n"); run "$name" "$site" "$n" & done
  wait
  for x in "${names[@]}"; do
    read -r name site i <<<"$x"; read -r r sec <"$dir/$i.r" || { r=실패; sec=0; }
    [ "$r" = 통과 ] || bad=1
    cat "$dir/$i"; echo "=== $name검사 $site: $r (${sec}초)"; printf '| %s검사 | %s | %s | %s |\n' "$name" "$site" "$r" "$sec" >>"$sum"
  done
done
exit $bad
