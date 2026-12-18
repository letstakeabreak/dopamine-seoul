# LOG (맨 아래에만 덧붙입니다)

형식: `- HH:MM [이름] 한 일 / 확인 방법과 결과 / 다음 사람에게 남길 말`
- 12:00 [claude] T2 시연 URL 배포: Vercel 프로젝트 parol-seoul(팀 miros-projects-2a08ca58), scripts/site.mjs와 vercel.json 추가, `vercel deploy --prod` / 확인: 쿠키 없는 curl로 https://parol-seoul.vercel.app/ 200(372203 bytes), 내장 브라우저 390px 콘솔 에러 0 / 남길 말: 배포별 고유 URL(*-miros-projects-*.vercel.app)은 302로 로그인 보호가 켜져 있고 프로덕션 도메인만 열린다. 제출에는 https://parol-seoul.vercel.app/ 만 쓴다. 배포 보호 설정은 바꾸지 않았다.
