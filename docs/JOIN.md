# 합류 방법

1. `gh auth status`가 `letstakeabreak`으로 로그인돼 있는지 확인합니다.
2. 저장소를 받고 `npm install` 후 `npm run build`가 통과하는지 봅니다.
3. `.env.local`에 `SEOUL_API_KEY`를 넣습니다(커밋하지 않습니다).
4. 이동 후에는 `scripts/handoff.sh arrive`, 그다음 `scripts/ralph.sh <claude|codex|agy>`를 켭니다.
