# 파롤 재설계 인수인계

## 원래 요청

“~/offload/astra/REDESIGN_BRIEF.md를 끝까지 읽고 맨 아래 추가 지시까지 그대로 수행해. 이미 만든 worktree와 docs/REDESIGN.md 중단 보고서에서 이어 간다.”

## 현재 상태와 다음 행동

2026년 12월 18일 22시 06분 15초 KST에 시작했습니다. WebKit이 앱 등록 단계에서 두 번 종료되어 22시 11분 13초에 중단했습니다. 23시 38분 12초에 정적 검사로 재개했고 23시 47분에 첫 사용본을 만들었습니다. 12월 19일 00시 21분 기준 구현, 독립 빌드와 로컬 검사를 마쳤습니다. 마감까지 6시간 39분 남은 집중 단계입니다.

다음은 총괄의 실제 화면 검사입니다. `docs/REDESIGN.md`의 “총괄 확인 필요 목록”을 따릅니다. 사용자 결정은 운영본 교체 여부 한 가지입니다. Vercel 자동 미리보기에서 일일 한도 응답을 받아 기존 운영본 유지를 권합니다. 로컬 파일은 검토용입니다. 배포와 제출은 하지 않았습니다.

## 작업 위치

- 지시서는 `/Users/gibeom/offload/astra/REDESIGN_BRIEF.md`입니다. 아래 경로는 모두 `/Users/gibeom/offload/astra/dopamine-redesign`을 기준으로 합니다.
- 브랜치는 `codex/redesign`, 기준은 `135422eb02c1d06d02e36b417bb2be920da13aa5`입니다. PR 8번과 9번이 포함된 기준입니다. 최종 화면 소스는 `e418ef33fafa84e7bacc147845675502d9318ecd`입니다.
- 설계와 결과는 `docs/REDESIGN.md`, 기록은 `docs/LOG.md`와 `docs/TASKS.md`, 회고는 `RETRO-2026-12-19.md`입니다. 구현은 `parol/src/app.ts`, `parol/src/index.html`, `parol/src/style.css`, 검사는 `parol/tests/`입니다.
- 검토 파일은 `out/before/baseline.html`, `out/after/parol.html`과 `out/after/parol-review.zip`입니다. 기존 중단 보고서는 `out/before/stop-report.md`에 있습니다. 이 파일들은 로컬에만 있습니다. 다른 기기에서는 소스를 빌드해야 합니다.
- 검토 순서는 [PR 10](https://github.com/letstakeabreak/dopamine-seoul/pull/10), [PR 11](https://github.com/letstakeabreak/dopamine-seoul/pull/11), [PR 12](https://github.com/letstakeabreak/dopamine-seoul/pull/12), [PR 13](https://github.com/letstakeabreak/dopamine-seoul/pull/13), [마지막 단계](https://github.com/letstakeabreak/dopamine-seoul/compare/codex/redesign-checks...codex/redesign)입니다. 앞 네 단계는 한 PR의 변경량을 300줄 이하로 유지하기 위한 검토용 참조입니다.

## 결정과 완료 기준

1. 12월 3일 19시 30분 DDP에서 시작합니다. 같은 시각의 사당역을 보고 DDP로 돌아와 모의 영수증을 만듭니다. 운영실에서 18,000원 결제, 900원 환급, 잔액 2,100원과 취소 뒤 3,000원을 확인합니다. 모두 예시입니다.
2. `npm run build`는 추적된 `parol/parol.html`을 다시 만듭니다. 빌드한 최종 파일은 389229바이트입니다. `python3 scripts/check.py`, `node tools/city.test.mjs`와 `parol/tests/`의 `verify.mjs`, `markup.mjs`, `static.mjs`, `records.mjs`를 Node로 실행했습니다. 실패는 없습니다.
3. 총괄은 375px, 390px, 768px, 1440px에서 넘침과 겹침이 없는지 확인하고 실제 초점, 동작 줄이기, 모의 응답과 화면 캡처를 남깁니다. 30초 체험과 7분 발표도 직접 재야 합니다. 외부 실데이터 호출 없이 저장한 CSV와 등록된 모의 응답만 사용합니다.
4. 사용자 추가 지시에 따라 이 작업 환경에서는 브라우저를 실행하지 않고 샌드박스도 변경하지 않습니다. 원본 `/Users/gibeom/offload/dopamine-seoul`의 main과 수정 중인 HTML은 그대로 둡니다. 신규 기능은 05시 30분, 마무리는 06시, 동결은 06시 30분, 제출 마감은 07시 KST입니다. 병합, 운영 배포, 제출, 키와 계정, 공개 설정 및 공용 규칙 변경은 범위 밖입니다.
