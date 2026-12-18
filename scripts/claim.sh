#!/bin/zsh
# claim.sh <lane:claude|lane:agy|lane:codex>: 자기 레인 이슈를 먼저, 없으면 위임된 lane:any 이슈를 맡고 번호를 출력합니다.
# 경쟁 방지: 담당자 지정과 claimed 라벨을 붙인 뒤 3초 뒤 다시 읽어, 담당자가 둘 이상이면 로그인 이름순으로 첫 사람만 남습니다.
me=$(gh api user --jq .login)
# 0) 사람이 나에게 지정한 이슈가 있으면 레인과 상관없이 그것부터 맡습니다
n=$(gh issue list --state open --assignee "$me" --search "-label:claimed -label:blocked -label:discuss -label:chat sort:created-asc" --json number --jq '.[0].number // empty')
[ -n "$n" ] && { gh issue edit $n --add-label claimed >/dev/null 2>&1; echo $n; exit 0; }
for lane in "$1" lane:any; do
  for n in $(gh issue list --state open --label "$lane" --search "no:assignee -label:claimed -label:blocked -label:discuss sort:created-asc" --json number --jq '.[].number'); do
    gh issue edit $n --add-assignee "$me" --add-label claimed >/dev/null 2>&1 || continue
    sleep 3
    first=$(gh issue view $n --json assignees --jq '[.assignees[].login]|sort|.[0]')
    [ "$first" = "$me" ] && { echo $n; exit 0; }
    gh issue edit $n --remove-assignee "$me" >/dev/null 2>&1
  done
done
