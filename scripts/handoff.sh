#!/bin/zsh
# handoff.sh status | leave "메모" | arrive : Mac mini와 MacBook Pro 사이를 오갈 때 쓰는 인수인계 도구입니다.
#   status  지금 기기, 변경 상태, 진행 중 이슈, 에이전트 상태판 최근 8줄, 마지막 handoff 메모를 보여 줍니다.
#   leave   이 기기를 떠나기 전에 실행합니다. ralph를 멈추고(.ralph-stop), 저장하지 않은 변경은 wip 브랜치로 푸시하고, handoff 이슈에 메모를 남깁니다.
#   arrive  새 기기에 도착해 실행합니다. 최신 상태를 받고, 마지막 handoff 메모와 wip 브랜치를 알려 주고, 멈춤 표시를 지웁니다.
cd "$(git rev-parse --show-toplevel)" || exit 2
host=$(hostname -s); now=$(TZ=Asia/Seoul date +%m-%d\ %H:%M)
hid() { local n=$(gh issue list --label handoff --state open --json number --jq '.[0].number'); [ -z "$n" ] && n=$(gh issue create --title "기기 인수인계" --label handoff --body "기기를 옮길 때마다 leave와 arrive 기록이 쌓입니다. 규칙은 AGENTS.md 9절." | grep -o '[0-9]*$'); echo $n; }
case $1 in
  status)
    git fetch -q origin; echo "기기=$host 브랜치=$(git branch --show-current)"; git status -sb | head -8
    echo "--- 진행 중 이슈"; gh issue list --label claimed --state open --json number,title --jq '.[]|"#\(.number) \(.title)"'
    echo "--- 에이전트 상태판 최근 8줄"; s=$(gh issue list --label agent-status --state open --json number --jq '.[0].number'); [ -n "$s" ] && gh api "repos/{owner}/{repo}/issues/$s/comments?per_page=100" --jq '.[-8:][]|.body'
    echo "--- 마지막 handoff 메모"; gh api "repos/{owner}/{repo}/issues/$(hid)/comments?per_page=100" --jq '.[-1:][]|.body' ;;
  leave)
    note=${2:?메모를 적어 주세요. 예: scripts/handoff.sh leave "UI 문구 수정 중, 다음은 시연 URL 배포"}
    touch .ralph-stop
    br=$(git branch --show-current); wip=""
    if [ -n "$(git status --porcelain)" ]; then
      wip="wip/$host-$(TZ=Asia/Seoul date +%H%M)"; git switch -q -c "$wip" && git add -A && git commit -q -m "[user] chore(wip): $host 에서 이동 전 저장" && git push -q -u origin "$wip" || { echo "wip 저장 실패. 변경을 확인한 뒤 다시 실행합니다."; exit 1; }
    else git push -q origin "$br" 2>/dev/null || true; fi
    claimed=$(gh issue list --label claimed --state open --json number --jq '[.[].number]|map("#"+tostring)|join(" ")')
    gh issue comment $(hid) --body "[leave $host $now] $note
브랜치: ${wip:-$br} / 진행 중 이슈: ${claimed:-없음}
이 기기의 ralph는 멈춤 표시(.ralph-stop)를 남겼습니다. 도착한 기기에서 arrive 후 scripts/ralph.sh <claude|codex|agy> 를 켭니다." >/dev/null
    echo "저장 완료. 브랜치=${wip:-$br}. 실행 중인 ralph는 다음 바퀴 시작 전에 멈춥니다." ;;
  arrive)
    git fetch -q origin; rm -f .ralph-stop
    echo "--- 마지막 handoff 메모"; gh api "repos/{owner}/{repo}/issues/$(hid)/comments?per_page=100" --jq '.[-1:][]|.body'
    echo "--- wip 브랜치"; git branch -r --list 'origin/wip/*' | tail -3
    git switch -q main 2>/dev/null && git pull -q --rebase origin main
    gh issue comment $(hid) --body "[arrive $host $now] 도착. 최신 main을 받았습니다." >/dev/null
    echo "다음: scripts/ralph.sh <claude|codex|agy>  (wip 브랜치가 있으면 git switch 후 이어서 작업)" ;;
  *) echo 'usage: handoff.sh status|leave "메모"|arrive'; exit 2 ;;
esac
