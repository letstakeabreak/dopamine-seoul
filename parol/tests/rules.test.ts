declare var raw: string[], report: {name:string,failed?:string}[]
function test(name: string, run: () => unknown, expected: unknown) {
  try {
    const v = run()
    if (JSON.stringify(v) !== JSON.stringify(expected)) throw new Error(JSON.stringify(v) + ' != ' + JSON.stringify(expected))
    report.push({name})
  } catch (e) { report.push({name,failed:String(e)}) }
}
const F = () => Farol
const rows = () => F().readLogs(raw)
const day = '2026-12-03', ku='건대입구역', sa='사당역', si='가로수길'
const get = (slot:number,area=ku,cfg:Partial<Farol.Rule>={}) => F().judge(rows(),day,area,slot,cfg)
test('원본은 2,790행',()=>rows().length,2790)
test('유효한 상권 응답 2,009행',()=>rows().filter(x=>!x.error).length,2009)
test('사당 수집과 기준 시각 분리',()=>{const p=get(1260,sa).point!;return [p.slot,p.at,p.count]},[1260,1240,107])
test('같은 시각 결제 중복 제거',()=>F().audit(rows()).distinct,1893)
test('기존 제출본 재현',()=>{const a=F().audit(rows().filter(r=>r.date<day));return [a.valid,a.legacy,a.legacyCount,a.total,a.hour22,a.enabled22]},[1458,589,28559,109574,180,123])
test('한 구간만으로 환급을 시작하지 않음',()=>get(1090).kind,'hold')
test('두 개의 연속 구간에서 시작',()=>get(1100).kind,'open')
test('첫 분주 구간에서 경고',()=>get(1120).kind,'warn')
test('두 번째 분주 구간에서 중단',()=>get(1130).kind,'closed')
test('사당의 42건은 바쁜 단계',()=>[get(1350,sa).kind,get(1350,sa).point?.count],['closed',42])
const ddp='DDP(동대문디자인플라자)'
test('사당 두 표본의 기준 시각과 단계',()=>[1260,1350].map(t=>{
  const {point,kind}=get(t,sa)
  return [point?.at,point?.count,kind]
}),[[1240,107,'closed'],[1330,42,'closed']])
test('같은 시각 DDP와 사당역의 판정',()=>[ddp,sa].map(area=>{
  const {point,kind}=get(1170,area)
  return [point?.count,kind]
}),[[6,'open'],[116,'closed']])
test('DDP의 연속 두 집계와 중복, 누락, 지연',()=>[1160,1170,1180,1210,1220].map(t=>get(t,ddp).kind),
  ['hold','open','repeat','missing','stale'])
test('DDP 12월 3일의 유일한 환급 구간',()=>{
  const all=rows()
  return all.filter(p=>p.date===day && p.area===ddp && F().eligible(F().judge(all,day,ddp,p.slot).kind)).map(p=>p.slot)
},[1170])
test('실제 오류는 가상의 빈자리로 바꾸지 않음',()=>get(1110,si).kind,'missing')
test('없는 날짜는 조회 중단',()=>F().judge(rows(),'2026-11-30',sa,1110).kind,'empty')
test('사용 시간 밖',()=>get(1440).kind,'outside')
test('기준을 한산으로 바꾸면 같은 건대 자료는 대기',()=>get(1110,ku,{onlyQuiet:true}).kind,'hold')
test('3구간 기준으로 바꾸면 두 구간은 대기',()=>get(1100,ku,{steps:3}).kind,'hold')
test('장소 이름 불일치',()=>F().readLogs([raw[4].replace('사당역,사당역','사당역,타지역')]).find(x=>x.area===sa&&x.slot===1090)?.error,true)
test('첫 수집을 반복해서 읽어도 건수 유지',()=>F().readLogs([raw[4],raw[4]]).length,630)
test('빈 파일 거절',()=>{try{F().readLogs(['']);return false}catch(e){return e instanceof Error && e.message==='형식 오류'}},true)
test('유효하지 않은 단계 거절',()=>F().readLogs([raw[4].replace('보통,117,','임의단계,117,')]).find(x=>x.area===ku&&x.slot===1090)?.error,true)
const tweak = (change:Partial<Farol.Point>)=>F().judge(rows().map(p=>p.slot===1100&&p.date===day&&p.area===ku?{...p,...change}:p),day,ku,1100).kind
test('자료 지연 40분',()=>tweak({at:1060}),'stale')
test('미래 시각',()=>tweak({at:1110}),'stale')
test('같은 집계를 두 번 읽으면 보류',()=>tweak({at:1070}),'repeat')
test('오류 이후 한 번만 보통이면 대기',()=>get(1340).kind,'hold')
test('전날 기록을 오늘로 넘기지 않음',()=>get(1080,si).kind,'hold')

// CSV는 10분 단위만 받으므로 분 단위 경계는 judge에 직접 넣습니다.
const samplePoint=(slot:number,change:Partial<Farol.Point>={}):Farol.Point=>({
  date:day,area:sa,slot,at:slot,count:1,level:'보통',error:false,people:'보통',peopleAt:slot,...change
})
const decisionAt=(points:Farol.Point[],slot:number)=>{
  const {kind,streak}=F().judge(points,day,sa,slot)
  return [kind,streak]
}
const start=17*60
const evening=[samplePoint(start-10),samplePoint(start),samplePoint(start+10,{level:'한산한'}),
  samplePoint(start+20,{level:'바쁜'}),samplePoint(start+30,{level:'분주한'})]
test('16시 59분은 판정 시간 밖',()=>decisionAt(evening,start-1),['outside',0])
test('17시에는 직전 낮 기록을 이어 세지 않음',()=>decisionAt(evening,start),['hold',1])
test('17시 1분에 다음 기록을 앞당겨 쓰지 않음',()=>decisionAt(evening,start+1),['empty',0])
test('보통에 이어 한산하면 두 번째에 시작',()=>decisionAt(evening,start+10),['open',2])
test('시작 뒤 첫 바쁜 구간은 경고',()=>decisionAt(evening,start+20),['warn',1])
test('바쁜 뒤 분주하면 두 번째에 종료',()=>decisionAt(evening,start+30),['closed',2])

const delayed=(minutes:number)=>decisionAt([samplePoint(1110,{at:1110-minutes})],1110)
test('29분 늦은 집계는 인정',()=>delayed(29),['hold',1])
test('30분 늦은 집계까지 인정',()=>delayed(30),['hold',1])
test('31분 늦은 집계는 보류',()=>delayed(31),['stale',0])
test('기준 시각이 1분이라도 미래면 보류',()=>delayed(-1),['stale',0])
const first=samplePoint(1100,{at:1070})
test('두 집계가 모두 30분 늦어도 두 시각의 간격이 각각 10분이면 시작',
  ()=>decisionAt([first,samplePoint(1110,{at:1080})],1110),['open',2])
test('수집만 10분 간격이고 기준 시각은 20분 차이면 다시 대기',
  ()=>decisionAt([first,samplePoint(1110,{at:1090})],1110),['hold',1])
test('기준 시각만 10분 간격이고 수집이 한 번 빠지면 다시 대기',
  ()=>decisionAt([samplePoint(1100),samplePoint(1120,{at:1110})],1120),['hold',1])

const interrupted=[samplePoint(1100),samplePoint(1110),samplePoint(1120,{error:true}),
  samplePoint(1130),samplePoint(1140)]
test('오류가 있으면 지연보다 누락으로 먼저 판정',
  ()=>decisionAt([samplePoint(1120,{error:true,at:-1})],1120),['missing',0])
test('오류 전의 활성 상태와 횟수를 넘기지 않음',()=>decisionAt(interrupted,1130),['hold',1])
test('오류 뒤 새 기록 두 구간이 모이면 재개',()=>decisionAt(interrupted,1140),['open',2])

const line=(at:string,error='')=>[day+' 18:30',sa,sa,day+' 18:30','보통','','','보통','1',at,error].join(',')
const parsed=(row:string)=>F().readLogs([raw[4].split('\n')[0]+'\n'+row])
test('같은 날짜의 정상 집계는 첫 구간으로 인정',()=>decisionAt(parsed(line('20261203 1820')),1110),['hold',1])
test('상권 기준일이 수집일과 다르면 누락',()=>decisionAt(parsed(line('20261202 1820')),1110),['missing',0])
test('상권 기준 시각이 집계 단위와 다르면 누락',()=>decisionAt(parsed(line('20261203 1821')),1110),['missing',0])
test('정상 수치가 남은 오류 행도 누락',()=>decisionAt(parsed(line('20261203 1820','NoCityData')),1110),['missing',0])

const basket = {area:ku,date:day,slot:1110,minutes:0,amount:18000,rate:5,member:true,budget:3000}
const quote = (edit:Partial<Farol.Basket>={},ledger:Farol.Receipt[]=[]) => F().quote(rows(),{...basket,...edit},ledger)
const paid = ()=>F().issue(rows(),basket,[])
const firstVisit={...basket,area:ddp,slot:1170}
test('DDP에서 바로 결제하거나 10분 뒤 결제',()=>[0,10].map(minutes=>{
  const q=quote({...firstVisit,minutes})
  return [q.reason,q.value]
}),[['ok',900],['repeat',0]])
test('첫 영수증을 다시 눌러도 한 번만 차감',()=>{
  const bills=F().issue(rows(),firstVisit,F().issue(rows(),firstVisit,[]))
  return [F().merchant(bills,day,ddp),F().merchant(bills,day,sa).count,F().balance(bills,day,3000)]
},[{gross:18000,refund:900,count:1},0,2100])
test('5퍼센트 모의 환급',()=>quote().value,900)
test('1원 미만 버림',()=>quote({amount:19999}).value,999)
test('영수증 발행 후 공통 잔액',()=>F().balance(paid(),day,3000),2100)
test('같은 거래에 중복 환급하지 않음',()=>F().issue(rows(),{...basket,amount:20000},paid()).length,1)
test('반복 거래는 기존 예시 영수증 안내',()=>quote({},paid()).reason,'duplicate')
test('도착 전 첫 경고',()=>[quote({minutes:10}).status,quote({minutes:10}).value],['warn',900])
test('20분 뒤 종료된 기록',()=>[quote({minutes:20}).reason,quote({minutes:20}).value],['closed',0])
test('알 수 없는 도착 시각은 0원',()=>quote({slot:1370,minutes:10}).value,0)
test('연속 기록 부족 시 미지급',()=>quote({slot:1090}).value,0)
test('사업 기준을 바꾸면 지급 판단도 변경',()=>quote({rule:{steps:2,onlyQuiet:true}}).value,0)
test('가맹점만 적용',()=>quote({member:false}).reason,'store')
test('일 예산 초과 시 부분 지급 금지',()=>quote({budget:899}).reason,'budget')
test('당일 예산을 정확히 소진',()=>F().balance(F().issue(rows(),{...basket,budget:900},[]),day,900),0)
test('다른 골목에서 이미 소진한 예산 공유',()=>quote({area:'창동 신경제 중심지',slot:1140,budget:900},paid()).reason,'budget')
test('다음 날 일 예산 분리',()=>F().balance(paid(),'2026-12-04',3000),3000)
test('당일 취소는 남은 금액 원복',()=>F().balance(F().undo(paid(),paid()[0].id),day,3000),3000)
test('0원 또는 음수 입력 차단',()=>[quote({amount:-100}).reason,quote({amount:0}).reason],['amount','amount'])
test('소수, 비정상 환급률 차단',()=>[quote({amount:10.5}).value,quote({rate:150}).value],[0,0])
test('분모가 0이면 효과를 주장하지 않음',()=>F().compare(0,100,100,120,10000,900).gap,null)
test('비교 골목을 뺀 변화량은 퍼센트포인트',()=>F().compare(100,120,100,105,180000,45000).gap,15)
test('비용 1만 원당 보정한 결제액',()=>F().compare(100,120,100,105,180000,45000).perTen,40000)
test('비용 0원의 비율은 계산하지 않음',()=>F().compare(100,120,100,105,180000,0).perTen,null)
test('마이너스 전후 격차를 유지',()=>F().compare(200,180,200,220,-50000,10000).gap,-20)
test('5일 보수적 판정 교차 검증',()=>F().audit(rows()).strict,636)

const accepted=(source:string, existing:string[]=[])=>{try{return F().newDay(source,[ku,sa,si],existing).date}catch(e){return (e as Error).message}}
test('추가 파일은 한 날짜로 제한',()=>accepted(raw[4]),'2026-12-03')
test('이미 본 기록 대체 차단',()=>accepted(raw[4],[day]),'기존 날짜')
test('다른 포맷은 차단',()=>accepted('임의 항목'),'형식 오류')
test('오류만 있는 파일 차단',()=>accepted(raw[4].split('\n').slice(0,2).join('\n')),'대상 없음')
test('테스트 외 시간 차단',()=>accepted(raw[4].replaceAll(' 18:10,',' 17:10,').replaceAll(' 18:00,',' 17:00,').split('\n').slice(0,42).join('\n')),'대상 없음')
test('파일 혼용 거절',()=>accepted(raw[4].trim()+'\n'+raw[2].split('\n')[1]),'날짜 혼합')

const benefits = (edit:Partial<Farol.Basket>={})=>F().benefits(rows(),{...basket,...edit},[])
test('같은 액면의 기존 할인은 10%',()=>benefits().current,1800)
test('제안에서 환급과 구매 할인을 합해 10% 이하',()=>[benefits().fixed,benefits().conditional,benefits().total],[900,900,1800])
test('20분 뒤 기존 혜택보다 900원 감소',()=>[benefits({minutes:20}).total,benefits({minutes:20}).difference],[900,-900])
test('7%일 때는 3%만 고정',()=>[benefits({rate:7}).fixed,benefits({rate:7}).total],[540,1800])
test('자료 누락은 금액을 확정하지 않음',()=>benefits({area:si}).total,null)
test('가맹점 아닌 거래의 기존 할인 비교 차단',()=>benefits({member:false}).total,null)
test('같은 구역의 다음 정상 활성 시간만 선택',()=>F().nextWindow(rows(),basket.date,ku,1130,F().normalRule),1350)
test('사당에 실제 활성 구간이 없을 때는 임의로 추천하지 않음',()=>F().nextWindow(rows(),day,sa,1110,F().normalRule),null)
test('결제 금액 공란은 출력 보류',()=>benefits({amount:0}).total,null)
test('혜택을 안내받은 방문자 기준 환급 성사율',()=>F().arrivalRate(10,8),80)
test('방문자 수가 없으면 성사율 보류',()=>F().arrivalRate(0,0),null)
test('성공이 안내보다 많으면 보류',()=>F().arrivalRate(5,6),null)

test('건대와 사당의 실제 상권 시각을 짝지음',()=>F().pair(rows(),day,ku,sa).n,24)
test('다른 수집 시각이어도 상권 기준 시각은 동일하게 맞춤',()=>F().pair(rows(),day,ku,sa).left,[3126,717])
test('사당의 단독 기록을 비교에 포함하지 않음',()=>F().pair(rows(),day,ku,sa).right,[2045,419])
test('같은 구역끼리 비교하지 않음',()=>F().pair(rows(),day,ku,ku).n,0)
test('겹치지 않은 날에는 효과를 만들지 않음',()=>F().pair(rows(),'2026-11-29',ku,sa).n,0)
test('사당 동일 집계가 반복돼도 비교 건수 불변',()=>F().pair([...rows(),...rows()],day,ku,sa).n,24)
test('신사로 비교 골목 변경',()=>F().pair(rows(),day,ku,si).n,23)
test('비교 시각에서 수집 시각 대신 21시 경계 적용',()=>F().pair(rows(),day,ku,sa).late,7)
test('자료가 없는 날짜는 21시 이후 0건을 가장하지 않음',()=>F().pair(rows(),'2026-11-29',ku,sa).left,null)

test('가맹점 매출과 환급 예산 분리',()=>F().merchant(paid(),day,ku),{gross:18000,refund:900,count:1})
test('다른 점포 기록과 섞지 않음',()=>F().merchant(paid(),day,sa),{gross:0,refund:0,count:0})
test('다른 날과 섞지 않음',()=>F().merchant(paid(),'2026-12-04',ku).count,0)
test('취소된 원금과 환급은 모두 제외',()=>F().merchant(F().undo(paid(),paid()[0].id),day,ku).gross,0)

test('쉼표가 있는 정수 금액',()=>F().parseAmount('18,000'),18000)
test('쉼표 없는 정수 금액',()=>F().parseAmount('21000'),21000)
test('음수 부호 삭제 금지',()=>F().parseAmount('-20000'),null)
test('마침표를 제거한 증액 금지',()=>F().parseAmount('12.5'),null)
test('상한을 넘는 금액 잘라 내지 않음',()=>F().parseAmount('1000000'),null)
test('단위 또는 다른 문자가 섞인 입력',()=>F().parseAmount('2만원'),null)
test('빈 문자열은 유효한 숫자 아님',()=>F().parseAmount(''),null)
test('잘못된 쉼표 위치 거절',()=>F().parseAmount('1,2,000'),null)

const tryField=(slot:number)=>F().fieldRound(rows(),slot)
test('성수의 세 시작 기록은 모두 첫 보통',()=>[1300,1150,1090].map(s=>tryField(s).now.kind),['hold','hold','hold'])
test('성수 21시 50분 두 번째 보통',()=>[tryField(1300).next.kind,tryField(1300).bonus],['open',500])
test('성수 19시 20분 단계 반전',()=>[tryField(1150).next.kind,tryField(1150).bonus],['closed',0])
test('성수 18시 20분 수집 실패',()=>[tryField(1090).next.kind,tryField(1090).bonus],['missing',null])
test('다른 상권과 교체하지 않음',()=>F().fieldRound(rows().filter(x=>x.area===sa),1300).bonus,null)
test('성수의 기준 시각 21시 30분',()=>tryField(1300).next.point?.at,1290)

test('각 금액에서 원 미만을 버릴 때 차이를 보존',()=>benefits({amount:18019}).difference,-1)
test('가맹점 결제액이 시간 환급 예산을 잠식하지 않음',()=>F().balance(paid(),day,10000),9100)

test('분담 0%는 지자체가 전부 부담',()=>F().costShare(900,18000,0),{city:900,partner:0,perThousand:null})
test('분담 30%는 270원',()=>F().costShare(900,18000,30),{city:630,partner:270,perThousand:66667})
test('홀수 환급액도 두 몫의 합이 같음',()=>{const s=F().costShare(901,0,50);return [s.city,s.partner,s.city+s.partner]},[451,450,901])
test('증가 없음 가정이면 분담 1,000원당 0원',()=>F().costShare(900,0,50).perThousand,0)
test('범위 밖 분담률은 결제사 몫 0',()=>F().costShare(900,18000,120),{city:900,partner:0,perThousand:null})
