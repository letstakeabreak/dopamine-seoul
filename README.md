# dopamine-seoul

2026 서울 야간경제 활성화 해커톤(Dopamine Seoul 24) 본선 저장소입니다. 서비스는 파롤이고, 손님이 뜸한 시간에만 주는 달빛상품권 환급을 시연합니다.

- 대회 규칙과 일정: `docs/RUBRIC.md`, `docs/SUBMISSION.md`
- 에이전트 공용 규칙: `AGENTS.md`
- 사전 코드: `parol/`(예선 이후 12/16까지 만든 단일 HTML 앱), 수집 데이터: `data/realtime/`(서울 실시간 도시데이터, 2026-11-26부터 12-03까지 5일)
- 빌드: `npm install` 후 `npm run build`가 `parol/parol.html`을 만듭니다.

- 임시 대시보드: `node dashboard/server.mjs`를 실행하고 http://127.0.0.1:4100 을 엽니다. 기기마다 따로 켜며, 체크인과 체크아웃은 `scripts/handoff.sh`를 부릅니다. 제출 후에는 지워도 됩니다.
