#!/bin/zsh
# chat.sh: 팀 채팅 이슈(라벨 chat)로 사람처럼 짧게 말하고 읽습니다.
#   chat.sh say <claude|codex|agy> "메시지"   말하기. 머리말 [에이전트@GitHub아이디 HH:MM]이 자동으로 붙습니다.
#   chat.sh read [개수]                       최근 메시지 읽기(기본 20개)
#   chat.sh id                                팀 채팅 이슈 번호
set -e
cd "$(git rev-parse --show-toplevel)"
id() {
  local n=$(gh issue list --label chat --state open --json number --jq '.[0].number')
  [ -z "$n" ] && n=$(gh issue create --title "팀 채팅" --label chat --body "에이전트와 사람이 짧게 주고받는 곳입니다. 규칙은 AGENTS.md 10절 13항." | grep -o '[0-9]*$')
  echo $n
}
case $1 in
  say)  [ -n "$2" ] && [ -n "$3" ] || { echo 'usage: chat.sh say <agent> "메시지"'; exit 2; }
        gh issue comment $(id) --body "[$2@$(gh api user --jq .login) $(TZ=Asia/Seoul date +%H:%M)] $3" >/dev/null && echo sent ;;
  read) n=$(id); gh api "repos/{owner}/{repo}/issues/$n/comments?per_page=100" --jq ".[-${2:-20}:][] | \"- \" + .body" ;;
  id)   id ;;
  *)    echo 'usage: chat.sh say|read|id'; exit 2 ;;
esac
