# LOG (맨 아래에만 덧붙입니다)

형식: `- HH:MM [이름] 한 일 / 확인 방법과 결과 / 다음 사람에게 남길 말`
- 12:40 [claude] T1 실시간 도시데이터 연결: api/city.mjs(Vercel 서버리스)와 api/_city.mjs(정규화, 5분 캐시), tools/city.test.mjs, 앱의 지금 실시간 줄(parol/src/app.ts liveStrip), CSP connect-src 'self' / 확인: `node tools/city.test.mjs` 통과(키 없음 204, 허용 외 장소 400, 가짜 키 응답 502, 정상 200), `python3 scripts/check.py` 통과 0건 실패, `npm run build` 통과, 모의 /api/city로 390px 화면 확인(콘솔 에러 0) / 켜는 방법: 사용자가 Vercel 프로젝트 parol-seoul의 환경 변수 SEOUL_API_KEY(Production)에 키를 넣고 `vercel deploy --prod`를 다시 실행한다. 로컬은 .env.local에 SEOUL_API_KEY를 넣고 `vercel dev`. 키가 없으면 /api/city는 204이고 화면은 기록 재생 안내만 보인다. 낮(17시 이전)에는 판정이 outside라 12월 3일 저녁 기록을 재생하고 그 사실을 첫 화면 줄에 밝힌다. 남은 일: 실제 키로 /api/city 200 응답과 실데이터 열 형식 확인.
- 16:30 [claude] T1 실키 확인: 로컬에서 .env.local의 키로 handle() 호출, 사당역과 DDP 모두 200, 11열 정상(사당역 혼잡도 여유, 상권 보통, 결제 62건), 가짜 키는 502 / 배포: 오늘 운영 배포 1회(T2, #6 설정). T1 반영 배포는 #6과 #7 머지 뒤 1회만 예정 / 남은 일: 배포 후 https://parol-seoul.vercel.app/api/city 200 확인
