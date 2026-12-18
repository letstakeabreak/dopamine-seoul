#!/bin/zsh
# ralph.sh <claude|codex|agy>: 사람 없이 이슈 올리기, 읽기, 토론, 구현, PR, 자동 합치기를 반복합니다.
# 한 바퀴 순서
#  1) 최신 main과 브리핑을 받습니다. scripts/schedule.json의 freeze 시각이 지나면 끝냅니다.
#  2) 할당량 상태를 #agent-status 이슈에 남깁니다. 내가 'low'면 맡고 있던 이슈를 lane:any로 넘기고 30분 쉽니다.
#  2.4) 팀 채팅(#chat 이슈)에서 나를 부른 메시지에 먼저 답합니다.
#  3) discuss 라벨 이슈 가운데 내가 아직 의견을 안 낸 것이 있으면 의견 한 번을 댓글로 남깁니다.
#  4) 자기 레인(없으면 lane:any) 이슈를 맡아 구현하고 PR을 올려 자동 합치기를 겁니다.
#  5) 맡을 이슈가 없으면 기획자로 동작합니다: PRODUCT.md, RUBRIC.md, 브리핑을 보고 다음 이슈를 최대 3개 만듭니다(중복 금지).
# 멈춤 규칙: 같은 이슈 2번 실패하면 blocked. 할당량 오류(rate limit, quota, usage limit, 429)가 나면 low로 표시.
agent=$1; cd "$(git rev-parse --show-toplevel)" || exit 2
# 연사자 랄프 가이드 반영: 절전 방지, 같은 저장소 중복 실행 방지, 한 번 실행 15분 상한, 멈추게 하는 승인 창 제거.
if [ "$(uname)" = Darwin ] && [ -z "${RALPH_CAFFEINATED:-}" ]; then RALPH_CAFFEINATED=1 exec caffeinate -i zsh "$0" "$@"; fi
LOCK=".ralph-$agent.lock"; mkdir "$LOCK" 2>/dev/null || { echo "이미 ralph.sh $agent 가 실행 중입니다($LOCK)"; exit 1; }
trap 'rmdir "$LOCK" 2>/dev/null' EXIT
tmo() { perl -e 'alarm shift; exec @ARGV' 900 "$@"; }   # 15분 넘으면 끊고 실패로 셉니다
case $agent in claude|codex|agy) ;; *) echo "usage: ralph.sh <claude|codex|agy>"; exit 2 ;; esac
me=$(gh api user --jq .login); host=$(hostname -s)
LOG=$(mktemp -t ralph-$agent).log
run() {  # $1 프롬프트. 출력은 $LOG에도 남겨 할당량 오류를 찾습니다.
  local f=$(mktemp -t ralph).md
  printf '%s\n\n## 지킬 규칙\n- AGENTS.md 전체\n- docs/RUBRIC.md\n- scripts/schedule.json의 단계(phase)와 동결 시각\n' "$1" > "$f"
  case $agent in
    claude) tmo claude -p --dangerously-skip-permissions "$(cat $f)" < /dev/null ;;
    codex)  tmo codex exec --dangerously-bypass-approvals-and-sandbox "$(cat $f)" < /dev/null ;;
    agy)    "${AGY_BIN:-agy}" ${RALPH_MODEL:+--model $RALPH_MODEL} --add-dir "$PWD" --mode accept-edits --dangerously-skip-permissions --print-timeout 15m -p "$(cat $f)" < /dev/null ;;
  esac 2>&1 | tee "$LOG"
}
quota_hit() { grep -Eiq 'rate.?limit|quota|usage limit|exceeded|429|resource_exhausted|credit balance' "$LOG"; }
status_issue() { gh issue list --label agent-status --state open --json number --jq '.[0].number' ; }
report() {  # $1 ok|low, $2 메모
  local s=$(status_issue); [ -z "$s" ] && s=$(gh issue create --title "에이전트 상태판" --label agent-status --body "각 ralph가 한 바퀴마다 상태를 남깁니다." | grep -o '[0-9]*$')
  gh issue comment $s --body "$agent@$host($me) quota=$1 $(TZ=Asia/Seoul date +%H:%M) $2" >/dev/null
}
typeset -A fails; low_until=0
FREEZE_EPOCH=$(TZ=Asia/Seoul date -j -f "%Y-%m-%d %H:%M" "$(python3 -c 'import json;print(json.load(open("scripts/schedule.json"))["freeze"])')" +%s)
case $agent in
  claude) model_info=$(claude --version 2>/dev/null | head -1) ;;
  codex)  model_info="$(codex --version 2>/dev/null | head -1) $(grep -m1 '^model' ~/.codex/config.toml 2>/dev/null)" ;;
  agy)    model_info="$("${AGY_BIN:-agy}" --version 2>/dev/null | head -1) ${RALPH_MODEL:-계정 기본 모델}" ;;
esac
lease_conflict() {  # 다른 기기에서 같은 에이전트의 ralph가 최근 10분 안에 상태를 남겼으면 참입니다(기기 이동 때 이중 실행 방지)
  local s=$(status_issue); [ -z "$s" ] && return 1
  gh api "repos/{owner}/{repo}/issues/$s/comments?per_page=100" --jq "[.[]|select(.body|startswith(\"$agent@\"))|select(.body|startswith(\"$agent@$host(\")|not)|select((.created_at|fromdateiso8601) > (now-600))]|length" | grep -q '^[1-9]'
}
if [ -z "${RALPH_TAKEOVER:-}" ] && lease_conflict; then echo "다른 기기에서 $agent ralph가 최근 10분 안에 동작했습니다. 이어받으려면 그 기기에서 scripts/handoff.sh leave 를 실행하거나 RALPH_TAKEOVER=1 로 다시 실행합니다."; exit 1; fi
report ok "합류: 에이전트=$agent, 도구와 모델=$model_info, GitHub=$me, 기기=$host. AGENTS.md와 docs/QUALITY.md를 읽고 팀원으로 참여합니다."
while true; do
  now=$(TZ=Asia/Seoul date +%H:%M)
  [ -e .ralph-stop ] && { report ok "handoff로 멈춤"; exit 0; }
  [ $(date +%s) -ge $FREEZE_EPOCH ] && { report ok "동결 시각 도달, 종료"; exit 0; }
  if [ $(date +%s) -lt $low_until ]; then sleep 60; continue; fi
  git fetch -q origin && git checkout -q main && git pull -q --rebase origin main
  brief=$(git show origin/briefing:BRIEFING.md 2>/dev/null || echo "브리핑 없음")
  report ok "바퀴 시작"

  # 2.4) 팀 채팅: 나를 부르거나 "모두"에게 온 메시지에 답이 없으면 먼저 답합니다
  chat=$(scripts/chat.sh read 20 2>/dev/null)
  if print -r -- "$chat" | grep -Eq "@$me|모두"; then
    run "너는 $agent 에이전트(GitHub $me)다. 아래는 팀 채팅 최근 메시지다. @$me 를 부르거나 '모두'에게 온 메시지 중 네가 아직 답하지 않은 것에만 'scripts/chat.sh say $agent \"...\"'로 3줄 이내로 답하라. 답할 것이 없으면 아무것도 하지 마라. 계약이나 레인이 바뀌는 결정이면 discuss 이슈로 옮긴다. 코드는 고치지 않는다.
$chat"
    quota_hit && { report low "채팅 중 할당량 오류"; low_until=$(( $(date +%s) + 1800 )); }
  fi

  # 2.5) 교차 검증(1순위): 다른 에이전트가 올린, 아직 판정 없는 PR 하나를 QUALITY.md로 검증합니다
  pr=$(gh pr list --state open --json number,headRefName,comments --jq "[.[] | select(.headRefName|startswith(\"$agent/\")|not) | select([.comments[].body|test(\"^\\\\[검증 (통과|실패)\")]|any|not)][0].number // empty")
  if [ -n "$pr" ]; then
    unset AFK_AGENT
    run "너는 $agent 에이전트이고 지금은 검증 담당이다. PR #$pr 을 검증한다. 코드는 고치지 않는다.
1) gh pr view $pr --comments, gh pr diff $pr, 연결된 이슈의 완료 기준을 읽는다.
2) gh pr checkout $pr 후 python3 scripts/check.py, 그리고 바뀐 레인의 빌드와 테스트를 실제로 돌린다. 화면이 바뀌었으면 빌드해서 390px와 1440px 스크린샷을 확인한다.
3) docs/QUALITY.md의 V, UX, A, C, T, S, P 항목 가운데 이 PR에 해당하는 것을 하나씩 대조한다.
4) 모두 통과면 'gh pr comment $pr --body \"[검증 통과 by $agent] 확인 항목: ... / 방법: ... / 결과: ...\"' 후 'gh pr merge $pr --auto --squash'. 하나라도 어기면 '[검증 실패 by $agent]'로 시작해 항목 번호, 위치(파일:행), 고칠 방법을 적는다. 합치지 않는다.
5) 마지막에 git checkout main 으로 돌아간다."
    git checkout -q main 2>/dev/null
    quota_hit && { report low "검증 중 할당량 오류"; low_until=$(( $(date +%s) + 1800 )); }
    continue
  fi

  # 3) 토론: 내가 의견을 안 낸 discuss 이슈 하나
  d=$(gh issue list --label discuss --state open --json number,comments --jq "[.[] | select([.comments[].body | test(\"^\\\\[$agent@$me 의견\\\\]\")] | any | not)][0].number // empty")
  if [ -n "$d" ]; then
    export AFK_AGENT=$agent
    run "너는 $agent 에이전트다. 이슈 #$d는 토론 이슈다. gh issue view $d --comments 로 내용을 읽고, 네 레인 관점의 의견을 근거와 함께 5줄 이내로 'gh issue comment $d --body \"[$agent@$me 의견] ...\"'로 한 번만 남겨라. 서로 다른 아이디의 의견이 세 개 이상이면 이슈를 연 쪽 관점에서 '[결정] ...'을 남기고 discuss 라벨을 떼고 결정 내용을 구현 이슈로 만들어라(레인 라벨 포함). 코드는 고치지 않는다."
    quota_hit && { report low "토론 중 할당량 오류"; low_until=$(( $(date +%s) + 1800 )); }
    continue
  fi

  # 4) 구현
  n=$(scripts/claim.sh "lane:$agent")
  if [ -z "$n" ]; then
    # 5) 기획자: 다음 이슈 만들기
    export AFK_AGENT=$agent
    run "너는 $agent 에이전트이고 지금 맡을 이슈가 없다. docs/PRODUCT.md, docs/RUBRIC.md, docs/MEASURE.md, 아래 브리핑, 'gh issue list --state all --limit 100'을 보고, 점수를 가장 많이 올릴 다음 작업을 최대 3개 GitHub 이슈로 만들어라(gh issue create). 각 이슈에 레인 라벨(lane:claude, lane:agy, lane:codex 중 하나)과 완료 기준, 확인 방법을 적는다. 이미 있는 이슈와 겹치면 만들지 않는다. 의견이 갈릴 설계 결정이면 discuss 라벨로 만든다. 지금 단계가 '버그만 수정'이나 '제출물 마무리'면 그 단계에 맞는 이슈만 만든다. 할 것이 정말 없으면 아무것도 만들지 않는다.

[브리핑]
$brief"
    quota_hit && { report low "기획 중 할당량 오류"; low_until=$(( $(date +%s) + 1800 )); continue; }
    sleep 120; continue
  fi
  lanes=$(gh issue view $n --json labels --jq '[.labels[].name]|join(",")')
  [[ "$lanes" == *"lane:$agent"* ]] && export AFK_AGENT=$agent || unset AFK_AGENT   # 위임받은 일은 레인 검사를 끕니다
  body=$(gh issue view $n --json title,body,comments --jq '.title + "\n" + .body + "\n\n[댓글]\n" + ([.comments[].body]|join("\n---\n"))')
  br="$agent/issue-$n"
  git checkout -q -B "$br" origin/main
  run "너는 $agent 에이전트이고 사람은 자리에 없다. AGENTS.md를 먼저 읽고 그대로 따른다.
지금 시각 $now KST. 아래 브리핑과 이슈 #$n 하나만 처리한다. 질문하지 말고 가장 안전한 선택을 한 뒤 이유를 이슈 댓글로 남긴다(gh issue comment $n).
변경은 300줄 이하로 한다. 일이 크면 이 이슈에서 할 수 있는 만큼만 하고 나머지는 새 이슈로 만든다.
끝나면 python3 scripts/check.py를 통과시킨 뒤 git add <바꾼 경로> && git commit -m \"[$agent] #$n <요약>\" && git push -u origin $br &&
gh pr create --fill --base main --head $br --body \"Closes #$n\n\n검증 요청: docs/QUALITY.md 기준, 확인 방법과 결과를 여기에 적음\" 를 실행한다. 합치기는 다른 에이전트가 검증한 뒤 한다. docs/QUALITY.md의 해당 항목을 스스로 먼저 지킨다.
다른 에이전트의 열린 PR이 ci 실패로 멈춰 있으면, 네 이슈를 끝낸 뒤 그 PR에 원인을 댓글로 남긴다.
끝내지 못하면 커밋하지 말고 이슈에 막힌 이유를 댓글로 남긴다.

[브리핑]
$brief

[이슈 #$n]
$body"
  if quota_hit; then
    gh issue edit $n --remove-label claimed --remove-assignee @me --add-label lane:any >/dev/null
    gh issue comment $n --body "ralph[$agent]: 할당량이 부족해 lane:any로 넘깁니다. 여유 있는 에이전트가 맡아 주세요." >/dev/null
    report low "#$n 위임"; low_until=$(( $(date +%s) + 1800 )); continue
  fi
  if gh pr list --head "$br" --json number --jq 'length' | grep -q '^[1-9]'; then
    report ok "#$n PR 올림"
  else
    fails[$n]=$(( ${fails[$n]:-0} + 1 ))
    if [ ${fails[$n]} -ge 2 ]; then gh issue edit $n --add-label blocked --remove-label claimed >/dev/null; gh issue comment $n --body "ralph[$agent]: 두 번 실패해 blocked로 넘깁니다." >/dev/null
    else gh issue edit $n --remove-label claimed --remove-assignee @me >/dev/null; fi
  fi
done
