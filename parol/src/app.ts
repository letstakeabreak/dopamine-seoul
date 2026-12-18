namespace Farol {
  type Site={id:string,name:string,area:string,district:string,station:string,exit:string,route:string,way:string,short:string,x?:number,y?:number}
  const ddp:Site={id:'ddp',name:'DDP',area:'DDP(동대문디자인플라자)',district:'',station:'DDP',exit:'달',
    route:'동대문디자인플라자 일대',way:'이곳에 가맹점이 있다고 가정해요.',short:'DDP'}
  const sites:Site[]=[
    {id:'ku',name:'건대맛의거리',area:'건대입구역',district:'광진구 화양동',station:'건대입구',exit:'1',route:'건대입구역 1번 출구',way:'출구 뒤편 맛의거리로 들어가세요.',short:'건대',x:265,y:147},
    {id:'sa',name:'사당1동 먹자골목',area:'사당역',district:'동작구 사당1동',station:'사당',exit:'8',route:'사당역 8번 출구',way:'동작구 쪽 사당1동 먹자골목 표지를 찾으세요.',short:'사당',x:146,y:210},
    {id:'si',name:'신사 세로수길',area:'가로수길',district:'강남구 신사동',station:'신사',exit:'8',route:'신사역 8번 출구',way:'가로수길 입구에서 세로수길 방면을 확인하세요.',short:'신사',x:205,y:170},
    {id:'ch',name:'창동역상점가',area:'창동 신경제 중심지',district:'도봉구 창4동',station:'창동',exit:'4',route:'창동역 창4동 방면',way:'마들로11길 71 일대에서 상점가 표지를 찾으세요.',short:'창동',x:219,y:42},
    ddp
  ]
  const main=document.querySelector<HTMLElement>('#main')!, dialog=document.querySelector<HTMLDialogElement>('#sheet')!
  const $=<T extends HTMLElement=HTMLElement>(s:string,el:ParentNode=document)=>el.querySelector<T>(s)!
  const art=$<HTMLTemplateElement>('#art').innerHTML
  const dataFiles=JSON.parse($('#dataset').textContent||'[]') as string[]
  const base=readLogs(dataFiles)
  const rules=Object.fromEntries(sites.map(s=>[s.id,{...normalRule}])) as Record<string,Rule>
  const sadang=sites[1], firstDay='2026-12-03', firstSlot=1170
  let points=base, area=ddp, date=firstDay, slot=firstSlot, role='street', rule=rules[area.id], peer=sadang
  function setArea(site:Site){
    if(site===peer)peer=area
    area=site;rule=rules[area.id]
  }
  const example=18000
  let rate=5, amount=example, minutes=0, member=true, allExtra=false
  const limits=new Map<string,number>()
  const dayLimit=()=>limits.get(date)??3000
  let ledger:Receipt[]=[], bill:Receipt|undefined, focusOrigin='', panel='', flash=''
  let opener:HTMLElement|null=null
  const customDates=new Set<string>()
  let player:number|undefined
  const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
  const pad=(n:number)=>String(n).padStart(2,'0')
  const clock=(n:number)=>pad(Math.floor(n/60))+':'+pad(n%60)
  const LIVE='live'
  const dateKo=(d:string)=>d===LIVE?'지금':Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일'
  const shortDay=()=>date===LIVE?'지금 (실시간)':dateKo(date)+(customDates.has(date)?' 불러온 기록':' 기록 재생')
  const ratio=(a:number,b:number)=>b?(a/b*100).toFixed(1)+'%':'산출 불가'
  const nameOf=(r:Receipt)=>sites.find(s=>s.area===r.area)!.name
  const current=()=>points.filter(p=>p.date===date)
  const dayBills=()=>ledger.filter(r=>r.date===date)
  const cash=()=>balance(ledger,date,dayLimit())
  const get=(s=area,n=slot)=>judge(points,date,s.area,n,rules[s.id])
  const cart=():Basket=>({date,slot,area:area.area,rate,amount,minutes,member,budget:dayLimit(),rule})
  const sum=()=>quote(points,cart(),ledger)
  const marks:Record<State,string>={open:'환급 가능',warn:'종료 주의',hold:'판정 대기',closed:'쉬는 중',missing:'기록 누락',stale:'자료 지연',repeat:'집계 중복',outside:'시간 외',empty:'기록 없음',budget:'예산 소진'}
  const names:Record<string,string>={
    down:'M5 9l7 7 7-7',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
    close:'M6 6l12 12M6 18L18 6',forward:'M4 12h16m-6-6 6 6-6 6',tick:'M4 12l5 5L20 6',
    pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    route:'M4 6h12a3 3 0 1 1 0 6H8a3 3 0 1 0 0 6h12m-3-3 3 3-3 3M6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    ticket:'M3 3h18v6a3 3 0 0 0 0 6v6H3v-6a3 3 0 0 0 0-6ZM13 5v3m0 3v2m0 3v3',
    time:'M4 4v5h5m-5 0a9 9 0 1 1 0 7M12 7v5l3 2',replay:'M4 4v5h5M4 9a9 9 0 1 1 0 7',
    menu:'M4 4h16v16H4zM8 9h8M8 14h5',walk:'M15 4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0ZM5 12l2-3 5-2 3 5 4 .5M12 8l-2 6 4 3 1 5m-5-8-2 5-4 2',
    play:'M7 4l12 8-12 8z',pause:'M8 5v14m8-14v14',store:'M4 11v9h16v-9M5 4h14l3 7c-2 2-4 2-5 0-1 2-4 2-5 0-1 2-4 2-5 0-1 2-3 2-5 0ZM9 20v-5h6v5',
    file:'M4 16v5h16v-5M12 16V3M6 9l6-6 6 6',help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.2'
  }
  const icon=(id:string,size=22)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${id==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${id==='pause'?3:1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${names[id]}"/></svg>`
  const btn=(id:string,label:string,cls='',arg='')=>`<button data-act="${id}" class="${cls}" ${arg}>${label}</button>`
  const switchBtn=(id:string,label:string,on:boolean)=>btn(id,label,'choice',`aria-pressed="${on}"`)
  const signal=(kind:State)=>`<span class="signal ${kind}" aria-hidden="true"></span>`
  const tag=(k:State,label=marks[k])=>`<span class="tag ${k}">${signal(k)}${label}</span>`
  const state=(s:Site=area,n=slot):State=>cash()===0?'budget':get(s,n).kind
  const exampleOrder=(s=area):Basket=>({...cart(),area:s.area,rule:rules[s.id],amount:example,member:true,minutes:0})
  const preview=(s=area)=>quote(points,exampleOrder(s),ledger)
  function offer(s=area){
    const q=preview(s)
    if(ledger.some(r=>r.id===q.id))return '발행 완료'
    if(q.reason==='budget'&&q.left>0)return '예산 부족'
    return marks[state(s)]
  }
  function districts(){
    const choose=(s:Site,label:string)=>btn('zone-'+s.id,
      `<b>${label}</b>${tag(state(s),offer(s))}`,'zone',`aria-pressed="${s===area}"`)
    const other=area!==ddp&&area!==sadang
    return `<div class="districts" role="group" aria-label="같은 시각의 환급 조건 비교">
      ${choose(ddp,'DDP')}${choose(sadang,'사당역')}
      ${btn('places',icon('pin',20)+`<b>${other?area.short:'다른 골목'}</b>`,'zone more','aria-haspopup="dialog" aria-label="골목 바꾸기"')}
    </div>`
  }
  const dayControl=()=>btn('dates',icon('time',19)+shortDay()+icon('down',16),'dates','aria-haspopup="dialog"')
  const entries=(items:[string,string][])=>`<dl>${items.map(([key,v])=>`<div><dt>${key}</dt><dd>${v}</dd></div>`).join('')}</dl>`
  const standard=()=>rule.onlyQuiet?'한산':'한산 또는 보통'
  const freqWord=()=>rule.steps===2?'두':'세'
  const level=(p:Point|undefined)=>!p||p.error?'기록 없음':p.level
  const lead:Record<State,string>={
    open:'환급 중이에요',warn:'종료될 수 있어요',closed:'환급이 쉬고 있어요',hold:'다음 기록을 기다리고 있어요',
    missing:'기록이 비었어요',empty:'이 시각 기록이 없어요',outside:'이용 시간이 지났어요',stale:'자료가 늦게 왔어요',repeat:'중복된 기록이에요',budget:'오늘 예산을 다 썼어요'
  }
  function reasonText(status:State,d:Decision){
    const once=d.point&&!d.point.error?level(d.point):''
    switch(status){
      case 'open': {
        const calm=d.point?.level==='한산한'?'한산':'보통'
        const recent=current().filter(r=>r.area===area.area&&r.slot<=slot).slice(-rule.steps)
        const why=recent.every(r=>r.level===d.point?.level)&&d.streak>=rule.steps
          ? `${freqWord()} 번 연속 ‘${calm}’ 단계였어요.`
          : `아직 환급을 멈출 조건이 아니에요.`
        return why
      }
      case 'warn': return `‘${once}’ 단계가 한 번 나왔어요. 10분 뒤에도 바쁘면 환급이 끝나요.`
      case 'hold': return `‘${standard()}’ 단계가 ${rule.steps}번 연속이어야 환급이 열려요.`
      case 'closed':return `상권이 ‘${once}’ 단계예요. 손님이 뜸할 때만 달빛상품권을 돌려드려요.`
      case 'budget':return '다음 날 예산부터 다시 계산해요. 운영실에서 예시 내역을 볼 수 있어요.'
      case 'repeat':return '같은 집계가 다시 들어와 계산을 보류했어요. 다른 시각을 골라 보세요.'
      case 'stale':return '집계 시각이 맞지 않아 계산을 보류했어요. 다른 시각을 골라 보세요.'
      case 'outside':return '달빛상품권 사용 시간은 오후 5시부터 자정까지예요.'
      default:return '빈 시간에는 환급을 안내하지 않아요. 기록이 있는 다른 시각이나 골목을 골라 보세요.'
    }
  }
  function hero(){
    const d=get(), k=state(), q=preview()
    const available=eligible(k), past=ledger.find(x=>x.id===q.id)
    const shortFunds=q.reason==='budget' && k!=='budget'
    const label=shortFunds?'예산이 부족해요':past?'이미 계산한 거래예요':lead[k]
    const value=k==='open'&&q.reason==='ok'?`<strong>${won(q.value)}</strong>을 돌려받아요`:label
    const later=available||date===LIVE?null:nextWindow(points,date,area.area,slot,rule)
    const waiting=date===LIVE&&(feeds.get(area.area)?.length||0)<2
    const desc=waiting?'판정 대기, 다음 수집 10분 뒤':past?`모의 결제 ${won(past.amount)}에 ${won(past.value)}을 반영했어요.`:shortFunds?`남은 예산은 ${won(q.left)}이에요. 금액을 낮춰 다시 계산해 보세요.`:reasonText(k,d)
    let action=btn('places','다른 골목 보기','primary')
    if(q.reason==='ok')action=btn('quick',icon('ticket')+'모의 영수증 만들기','primary')
    else if(shortFunds)action=btn('walk','금액 바꾸기','primary')
    else if(later!==null && cash()>0)action=btn('next-open',icon('time',18)+clock(later)+' 환급 기록 보기','primary')
    else if(k==='budget')action=btn('ops','운영 내역 보기','primary')
    if(past)action=btn('existing','모의 영수증 보기'+icon('ticket'),'primary')
    if(!past&&!available&&later===null&&cash()>0&&date===firstDay&&get(ddp,firstSlot).kind==='open'){
      action=btn('home','DDP 19:30 기록 보기','primary')
    }
    const adjust=shortFunds?'':btn('walk','조건 바꾸기','bare','aria-haspopup="dialog" aria-label="결제 금액과 도착 시간 바꾸기"')
    const streetArt=art.replace('>건대입구</text>','>'+area.station+'</text>').replace('>1</text>','>'+(area.id==='ch'?'역':area.exit)+'</text>')
    return `<section class="hero ${k}">
      <div class="pitch">
        <div class="moment">${dayControl()}
          <div class="stepper">
            ${btn('earlier',icon('left'),'icon','aria-label="10분 전" '+(slot<=1080||date===LIVE?'disabled':''))}
            <div>${date===LIVE?`<strong>${liveAt||minuteTime.format(new Date())}</strong><small class="live-badge">실시간, 상권 기준 ${feeds.get(area.area)?.at(-1)?.at||'없음'}</small>`:`<strong>${clock(slot)}</strong><small> 수집</small>`}</div>
            ${btn('later',icon('right'),'icon','aria-label="10분 후" '+(slot>=1370||date===LIVE?'disabled':''))}
          </div>
        </div>
        ${districts()}
        <h1 class="verdict"><span>${area.name}${q.reason==='ok'?'에서':''}</span>${value}</h1>
        <p>${desc}</p>
        ${q.reason==='ok'?`<p>달빛상품권 ${won(example)} 결제 예시예요. 가맹점과 환급률 ${rate}%를 가정했어요.</p>`:''}
        <div class="actions">${action}${adjust}</div>
      </div>
      <div class="art">${streetArt}
        ${btn('why',signal(k)+(d.point&&!d.point.error?`${date===LIVE?feeds.get(area.area)?.at(-1)?.at:clock(d.point.at)} 집계 ${d.point.count}건`:marks[k])+' 판정 근거'+icon('right',16),'bare proof','aria-haspopup="dialog"')}
      </div>
    </section>`
  }
  const slots=()=>Array.from({length:30},(_,i)=>1080+10*i)
  function scrubber(){
    const p=get().point, idx=(slot-1080)/10
    const day=current().filter(p=>p.area===area.area)
    const max=Math.max(1,...day.map(r=>r.error?0:r.count))
    const bar=slots().map((n,i)=>{
      const r=day.find(q=>q.slot===n), ok=r&&!r.error
      return `<i class="barline ${ok?'':'gap'} ${i===idx?'now':''}" style="height:${ok?100*r!.count/max:8}%"></i>`
    }).join('')
    const source=p&&!p.error?`${clock(p.at)} 집계　${p.count}건`:'집계 없음'
    const toggle=player?'멈추기':'변화 재생'
    return `<section class="timebox" aria-label="서울시 상권 기록 재생">
      <div class="timehead"><h2>${area.short} 결제 기록</h2>${btn('play',icon(player?'pause':'play',18)+toggle,'bare playback','aria-pressed="'+!!player+'"')}</div>
      <div class="timeinner">
        <div class="graph">
          <div class="bars" aria-hidden="true">${bar}</div>
          <input type="range" min="0" max="29" step="1" value="${idx}" id="clock" aria-label="수집 시각 고르기" aria-valuetext="${clock(slot)} 수집">
          <div class="ticks" aria-hidden="true"><span>18시</span><span>19시</span><span>20시</span><span>21시</span><span>22시</span><span>23시</span></div>
        </div>
      </div>
      <div class="basis"><span>${clock(slot)} 수집</span><span>${p&&!p.error?level(p)+' 상권, '+source:marks[state()]}</span></div>
    </section>`
  }
  const liveMessages={
    loading:'불러오고 있어요.',
    empty:'아직 실시간 정보가 없어요. 위의 기록으로 체험하세요.',
    error:'실시간 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
    timeout:'실시간 응답이 늦어요. 잠시 후 다시 시도해 주세요.',
    denied:'실시간 정보를 볼 수 없어요. 위의 기록으로 체험하세요.',
    file:'파일에서는 저장된 기록만 볼 수 있어요.'
  }
  const cityAreas=[sadang.area,ddp.area]
  const seoulTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'})
  type LiveState=keyof typeof liveMessages | string[]
  let live:LiveState=location.protocol==='file:'?'file':'loading'
  const minuteTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  let liveAt=''

  function cityRows(rows:Record<string,string>[]){
    const at=(value:string)=>{
      const t=typeof value==='string' && value.match(/ ([01]\d|2[0-3]):?([0-5]\d)$/)
      return t?` <small>${t[1]}:${t[2]} 기준</small>`:''
    }
    return cityAreas.map(area=>{
      const row=rows.find(r=>r?.요청장소===area && !r.오류 && (!r.응답장소 || r.응답장소===area)) || {}
      const crowd=['여유','보통','약간 붐빔','붐빔'].includes(row.혼잡도)?row.혼잡도:''
      const shop=levels.find(s=>s===row.상권단계) || (row.상권단계==='한산'?'한산한':'')
      const count=typeof row.결제건수==='string' && /^\d{1,8}$/.test(row.결제건수)?row.결제건수:''
      if(!crowd && !shop && !count)return ''
      const trade=[shop && (shop==='보통'?'상권 보통':shop+' 상권'),count && '결제 '+count+'건'].filter(Boolean).join(', ')
      return `<span>${crowd?'혼잡도 '+crowd+at(row.인구기준시각):'혼잡도 집계 없음'}</span>
        <span>${trade?trade+at(row.상권기준시각):'상권 집계 없음'}</span>`
    })
  }
  function liveContent(){
    const retry=btn('retry-live',icon('replay',18)+'다시 시도','bare')
    if(live==='file')return `<p>${liveMessages.file}</p>`
    const heading=`<div class="city-head"><b>실시간 상권</b><small>${live==='loading'?liveMessages.loading:Array.isArray(live)&&liveAt?'서울 열린데이터광장 실시간 도시데이터, '+liveAt+' 수신':'서울 열린데이터광장'}</small></div>`
    if(typeof live==='string' && live!=='loading'){
      return heading+`<div class="city-message"><p>${liveMessages[live]}</p>${live==='denied'?'':retry}</div>`
    }
    const rows=cityAreas.map((area,i)=>{
      const info=live==='loading'?'<span></span><span></span>':live[i]||`<span class="absent">집계 없음 ${retry}</span>`
      return `<li><b>${area.split('(')[0]}</b>${info}</li>`
    })
    return heading+`<ul>${rows.join('')}</ul>`
  }
  function liveStrip(){
    const day=Number(seoulTime.format(new Date()))<17
    return `<section class="live" aria-label="실시간 도시데이터">
      <div id="city" role="status" aria-atomic="true" tabindex="-1">${liveContent()}</div>
      <p class="replay-note"><b>${icon('time',18)}${shortDay()}</b>
        ${day?'환급 판정은 오후 5시부터예요. 지금은 저장된 기록으로 체험하세요.':'실시간 정보는 참고용이에요. 환급은 위의 기록으로 계산해요.'}</p>
    </section>`
  }
  function updateLive(next:LiveState){
    live=next
    const box=main.querySelector<HTMLElement>('#city')
    if(!box)return
    const focused=box.contains(document.activeElement)
    box.innerHTML=liveContent()
    if(focused)(box.querySelector('button')||box).focus({preventScroll:true})
  }
  async function loadLive(){
    if(live!=='loading')updateLive('loading')
    const controller=new AbortController()
    const timer=window.setTimeout(()=>controller.abort(),10000)
    try{
      const r=await fetch('/api/city',{credentials:'omit',signal:controller.signal})
      if(r.status===204)return updateLive('empty')
      if(r.status===401||r.status===403)return updateLive('denied')
      if(r.status!==200)return updateLive('error')
      const body=await r.json()
      if(!Array.isArray(body?.rows))return updateLive('error')
      const rows=cityRows(body.rows)
      if(rows.some(Boolean))liveAt=minuteTime.format(new Date())
      updateLive(rows.some(Boolean)?rows:'empty')
    }catch{
      updateLive(controller.signal.aborted?'timeout':'error')
    }finally{window.clearTimeout(timer)}
  }
  type Feed={level:Level,count:number,at:string}
  const feeds=new Map<string,Feed[]>()
  let liveFail=false, liveTimer:number|undefined
  const liveLevel=(v:string):Level|null=>v==='한산한'||v==='한산'?'한산한':v==='보통'?'보통':v==='분주한'?'분주한':['약간 붐빔','붐빔','바쁜'].includes(v)?'바쁜':null
  // 최근 두 번의 수신값을 기존 규칙(rules.ts)이 읽는 연속 기록으로 옮깁니다. 상권 기준 시각이 같으면 중복으로 판정됩니다.
  function livePoints():Point[]{
    return cityAreas.flatMap(a=>{
      const list=feeds.get(a)||[]
      return list.map((f,i)=>{
        const n=1210-(list.length-1-i)*10, at=i===1&&list[0].at===f.at?1200:n
        return {date:LIVE,area:a,slot:n,at,count:f.count,level:f.level,error:false,people:'',peopleAt:-1}
      })
    })
  }
  async function pullLive(){
    const controller=new AbortController(), timer=window.setTimeout(()=>controller.abort(),5000)
    try{
      const r=await fetch('/api/city',{credentials:'omit',signal:controller.signal})
      if(r.status!==200)return false
      const body=await r.json()
      if(!Array.isArray(body?.rows))return false
      let ok=false
      for(const a of cityAreas){
        const row=body.rows.find((x:Record<string,string>)=>x?.요청장소===a&&!x.오류)
        const lv=row&&liveLevel(row.상권단계), t=row&&String(row.상권기준시각||'').match(/^\d{8} ?([01]\d|2[0-3]):?([0-5]\d)$/)
        if(!lv||!t||!/^\d{1,8}$/.test(String(row.결제건수)))continue
        ok=true
        feeds.set(a,[...(feeds.get(a)||[]),{level:lv,count:Number(row.결제건수),at:t[1]+':'+t[2]}].slice(-2))
      }
      if(ok)liveAt=minuteTime.format(new Date())
      return ok
    }catch{return false}finally{window.clearTimeout(timer)}
  }
  async function startLive(){
    if(dialog.open)hide(false)
    stop();window.clearTimeout(liveTimer)
    const ok=await pullLive()
    if(!ok){
      if(date===LIVE){date=firstDay;slot=firstSlot;setArea(ddp)}
      liveFail=true;render('dates');say('실시간 수신 실패, 기록 재생으로 보기');return
    }
    liveFail=false
    points=[...points.filter(p=>p.date!==LIVE),...livePoints()]
    date=LIVE;slot=1210
    if(!cityAreas.includes(area.area))setArea(ddp)
    render('dates');say(shortDay()+' '+area.name)
    liveTimer=window.setTimeout(()=>{if(date===LIVE)void startLive()},600000)
  }
  function contrast(){
    const record=(n:number)=>{
      const p=judge(base,firstDay,sadang.area,n).point
      if(!p||p.error)return ''
      return btn('sample-'+n,`<span>${clock(n)} 수집</span><strong>${p.count}건</strong><span>${clock(p.at)} 집계</span><span>상권 ‘${p.level}’</span>`,
        'sample',`aria-pressed="${area===sadang&&date===firstDay&&slot===n}"`)
    }
    return `<section class="below evidence">
      <div><h2>사당역은 결제가 줄어도 왜 환급이 없을까요?</h2>
        <p>12월 3일 두 시각 모두 환급이 닫혔어요. 시각을 눌러 판정 근거를 살펴보세요.</p>
        ${btn('home','DDP 19:30 기록으로 돌아가기','bare')}</div>
      <div class="samples">${record(1260)}${record(1350)}</div>
    </section>`
  }
  function street(){
    const fail=liveFail?'<p class="live-fail" role="status">실시간 수신 실패, 기록 재생으로 보기</p>':''
    return fail+hero()+(date===LIVE?'':scrubber())+`<p class="record-source">${date===LIVE?'서울 열린데이터광장 실시간 도시데이터를 이 화면에서 받았어요.':customDates.has(date)?'직접 불러온 상권 기록이에요.':'서울 열린데이터광장 실시간 도시데이터를 2026년 11월 26일부터 12월 3일 사이에 5일간 수집했어요.'}</p>
    ${liveStrip()}
    <section class="walkline">${icon('route',28)}<div><h2>${area.route}</h2>
      <p>${area.way} ${area===ddp?'거리 그림은 예시예요.':'가게에서 달빛상품권 가맹 표시를 확인하세요.'}</p></div>
      ${btn('walk','도착할 때 계산하기'+icon('right',18),'bare')}</section>`+contrast()
  }

  function panelHead(title:string){
    return `<div class="sheethead"><h2 id="sheet-name" tabindex="-1">${title}</h2>${btn('close',icon('close'),'icon','aria-label="닫기"')}</div>`
  }
  function mapView(){
    const pins=sites.filter(s=>s!==ddp).map(s=>{
      const k=state(s)
      const mark=k==='open'?'<circle r="8"/>':k==='warn'?'<path d="M-9 7l9-16 9 16z"/>':k==='closed'?'<rect x="-7" y="-7" width="14" height="14" rx="3"/>':'<path d="M-7-7l14 14m-14 0L7-7" fill="none" stroke="currentColor" stroke-width="4"/>'
      const x=s.id==='ku'||s.id==='ch'?17:-17
      return `<g transform="translate(${s.x} ${s.y})" class="pin ${k}" data-act="pin-${s.id}" role="button" tabindex="0" aria-label="${s.name} ${offer(s)} 선택"><rect class="hit" x="-28" y="-28" width="56" height="56" rx="8" fill="transparent"/><circle r="14" fill="#101b31"/><g fill="currentColor">${mark}</g><text x="${x}" y="6" font-size="16" font-weight="600" text-anchor="${x>0?'start':'end'}" fill="#fff">${s.short}</text></g>`
    }).join('')
    return `<svg class="seoul" viewBox="0 0 354 240" role="group" aria-label="서울 네 골목의 상대 위치를 표시한 개략도">
    <path d="M18 121l27-50 32 27 13-7 12-29 26-11 13 13 11 14 23-20 3-22 21-17 11 6 17-18 20 10 1 32 11 16-7 31 16 14-3 18 19 15 32-16 22 13-7 27-22 4-16 26-19-2-19 16-27-5-14 21-44-4-23-7-15 12-31-11-9-27-21 10-17-18 9-31-41-10z" fill="#29435B"/>
    <g fill="none" stroke="#40576B" stroke-width="1.6"><path d="M60 126l70 33 49-58 18-66m30 15-40 113 56 33m-144-9 41 15 35-7 51-106 24-16M116 68l13 48 60-8 66 22 14 40M144 215l16-54 48-44 26-79M70 164l52-55 7-24m92 65 61 50"/></g>
    <path d="M20 104C65 96 81 147 115 145s41 39 69 9 48-3 70 4 41-4 48-17 20-15 34-12" fill="none" stroke="#5F91A9" stroke-width="9"/>
    <text x="112" y="109" font-size="15" font-weight="600" fill="#AECADA">서울</text>
    ${pins}</svg>`
  }
  function places(){
    return panelHead('골목 바꾸기')+`<p>${dateKo(date)} ${clock(slot)}에 수집한 기록이에요.</p>
      ${mapView()}<p class="hint">네 골목의 위치를 간단히 그렸어요. DDP는 목록에서 고르세요. 가맹점은 가정했어요.</p>
      <div class="list">${sites.map(s=>btn('choose-'+s.id,`<span>${s.name}<small>${s.area} 기준</small></span>${tag(state(s),offer(s))}`,'listrow',s===area?'aria-current="true"':'')).join('')}</div>`
  }
  function dates(){
    const days=[...new Set(points.map(p=>p.date))].filter(d=>d!==LIVE).reverse()
    return panelHead('저녁 기록 고르기')+`<p>선택한 곳에 기록이 없으면 다른 곳을 보여 드려요.</p>
    <div class="list">${btn('live-now',`<span>지금 (실시간)<small>사당역과 DDP</small></span>${date===LIVE?icon('tick'):icon('right',18)}`,'listrow')}${days.map(d=>btn('date-'+d,`<span>${d.slice(0,4)}년 ${dateKo(d)}<small>${customDates.has(d)?'이 기기에서 불러온 파일':d===firstDay?'네 골목과 DDP':'건대와 DDP'}</small></span>${date===d?icon('tick'):icon('right',18)}`,'listrow')).join('')}</div>`
  }
  function why(){
    const recent=Array.from({length:rule.steps},(_,i)=>slot-(rule.steps-1-i)*10).filter(t=>t>=1080)
    const v=(q:Point|undefined)=>q&&!q.error?`${clock(q.at)}　${level(q)}　${q.count}건`:'집계 없음'
    return panelHead('어떻게 정했나요?')+`<div class="splithead"><h3>${area.name}</h3>${tag(state(),offer())}</div>
      <p>${area.area} 구역의 신한카드 내국인 결제 표본이에요. 가게마다 손님이 몇 명인지는 알 수 없어요.</p>
      ${date===LIVE?entries((feeds.get(area.area)||[]).map((f,i)=>[(i+1)+'번째 수신',`${f.at}　${f.level}　${f.count}건`])):entries(recent.map(t=>[clock(t)+' 수집',v(get(area,t).point)]))}
      <p class="hint">오른쪽은 상권 기준 시각, 단계와 결제 건수예요.</p>
      <h3>한 번 바뀌어도 조금 더 지켜봐요</h3>
      <p>${standard()} 단계가 ${rule.steps}회 연속이면 환급을 열어요. 바쁜 단계 이상이 한 번이면 주의하고 두 번이면 쉬어요.</p>
      <p>서울시가 매긴 상권 단계를 써요. 같은 건수여도 동네와 시간에 따라 다를 수 있어요.</p>
      <p>중복 집계는 환급을 보류해요. 30분 넘게 늦은 집계도 마찬가지예요. 시연에서 정한 기준이에요.</p>
      ${btn('close','확인했어요','primary full')}`
  }
  const refusal:Partial<Record<Reason,string>>={
    amount:'환급액이 1원 이상인 금액을 999,999원 이내 정수로 넣어 주세요.',store:'달빛상품권 가맹점에서만 받을 수 있어요.',duplicate:'이 시각에는 이미 모의 영수증이 있어요.',
    budget:'예산이 부족해요. 남은 금액만 따로 지급하지 않아요.',closed:'이때는 환급이 끝났어요.',empty:'도착할 때의 기록이 없어요.',
    outside:'사용 가능 시간을 벗어났어요.',missing:'도착할 때의 집계가 빠졌어요.',stale:'자료가 늦어서 계산을 보류했어요.',repeat:'기준 시각이 같아 환급을 보류했어요.',hold:'시작 조건에 맞는 기록이 더 필요해요.'
  }
  function quoteView(){
    const q=sum(), good=q.reason==='ok', benefit=benefits(points,cart(),ledger)
    const diff=benefit.difference
    const comparison=benefit.total===null?'':`<div class="policy">
      ${entries([['일괄 할인 10% 가정',won(benefit.current)],['파롤의 총 혜택',won(benefit.total)]])}
      <p>${diff===0?`구매 할인 ${10-rate}%와 환급을 합치면 일괄 할인과 같아요.`:good?'구매 할인과 환급에서 각각 1원 미만을 버려 일괄 할인보다 1원 적어요.':`구매 할인 ${10-rate}%만 받아 일괄 할인보다 ${won(Math.abs(diff!))} 적어요.`}</p>
    </div>`
    const pending=['empty','missing','stale','repeat','amount'].includes(q.reason)
    return `<div class="quote" aria-live="polite">
    <div><span>${clock(q.slot)} 결제 예시${good?' '+rate+'%':''}</span><strong>${pending?'계산 보류':won(q.value)+' 환급'}</strong></div>
    ${good? q.status==='warn'?'<p>다음 집계에 따라 환급이 끝날 수 있어요.</p>':'':`<p>${refusal[q.reason]}</p>`}
    </div>${comparison}${q.reason==='duplicate'?btn('existing','기존 모의 영수증 보기','primary full'):btn('issue',good?'모의 영수증 만들기':'이 조건에서는 환급이 없어요','primary full',good?'':'disabled')}
    ${!good&&q.slot<=1370&&q.reason!=='amount'&&q.reason!=='store'&&q.reason!=='duplicate'?btn('peers','같은 시각 다른 골목 보기','bare full'):''}`
  }
  function walk(){
    return panelHead('도착하면 얼마일까요?')+`<div class="guide">${icon('route',28)}<div><b>${area.route}</b><p>${area.way}</p></div></div>
      <fieldset><legend>${clock(slot)}부터 결제까지</legend><div class="choices">
        ${[0,10,20].map(n=>switchBtn('wait-'+n,n?n+'분 뒤':'바로 결제',minutes===n)).join('')}
      </div></fieldset>
      <fieldset><legend>가맹 여부를 가정해 보세요</legend><div class="choices">${switchBtn('member-yes','가맹점',member)}${switchBtn('member-no','미가맹점',!member)}</div></fieldset>
      <label class="amountfield">달빛상품권 결제 금액
        <span><input id="amount" autocomplete="off" type="text" inputmode="numeric" maxlength="16" value="${amount?amount.toLocaleString('ko-KR'):''}">원</span>
      </label>
      <div id="estimate">${quoteView()}</div>
      <p class="hint">과거 기록으로 계산하며 실제 결제는 없어요. 가맹 표시와 영업 여부는 현장에서 확인하세요.</p>`
  }
  function receipt(r:Receipt){
    return panelHead('모의 영수증')+`<div class="ticket">
      <div class="seal">${icon('tick',30)}</div>
      <h3>${won(r.value)} 환급</h3>
      <p>${nameOf(r)} 가맹점 예시</p><p class="hint">${dateKo(r.date)} ${clock(r.slot)} 결제 가정</p>
      ${entries([['점포 결제액',won(r.amount)],['환급률',r.rate+'%'],['방문자 환급액',won(r.value)],['남은 하루 예산',won(cash())]])}
      <p class="hint">점포 결제액은 수수료를 빼기 전 금액이에요. 환급은 별도 예산에서 차감했어요.</p></div>
      ${btn('ledger','운영실에서 내역 보기'+icon('right',18),'primary full')}
      ${btn('close','골목으로 돌아가기','bare full')}`
  }
  function info(){
    return panelHead('파롤 시연 안내')+`<p>달빛상품권 환급을 체험해 보세요. 실제 서울페이+와 연결되지 않아요.</p>
      <h3>손님이 뜸한 시간에 돌려드려요</h3>
      <p>일괄 할인을 10%로 가정해요. 파롤은 그중 일부를 결제할 때 돌려줘요. 환급률과 하루 예산도 가정이에요.</p>
      <h3>저녁 기록을 돌려 보세요</h3>
      <p>12월 3일 19:30 DDP를 고르세요. 10분 뒤로 가 보세요. 같은 집계가 다시 들어와 환급을 보류해요. DDP에는 가맹점이 있다고 가정했어요.</p>
      <p>2026년 11월 26일, 27일, 29일, 30일과 12월 3일 서울시 실시간 도시데이터를 수집했어요. 상권 집계는 신한카드 내국인 결제 표본이에요. 시각은 한국 기준이에요.</p>
      <p class="hint">거리 그림과 가게는 예시예요. 새로고침하면 거래와 설정이 사라져요.</p>
      ${btn('home','DDP에서 다시 보기','primary full')}`
  }

  const pilot:Record<string,number>={}
  const copied=new Set<string>()
  function pilotText(){
    const f=compare(pilot.a,pilot.b,pilot.c,pilot.d,pilot.sales,pilot.cost)
    const d=f.gap, success=arrivalRate(pilot.visits,pilot.paid)
    const msg=d===null?'두 골목의 전후 건수를 넣어 주세요. 이전 건수는 각각 1건 이상이어야 해요.':d>0?'참여 골목의 증가율이 더 높아요. 비용을 뺀 점주 이익도 살펴보세요.':'참여 골목의 증가율이 더 높지 않아요. 같은 요일과 시간대인지 확인하세요.'
    return `<div class="findings"><div><span>증가율 차이</span><b>${d===null?'계산 보류':(d>0?'+':'')+d+'%p'}</b></div>
      <div><span>환급 1만 원당 추가 결제액</span><b>${f.perTen===null?'계산 보류':won(f.perTen)}</b></div></div><p>${msg}</p><p>${success===null?'안내 인원을 입력하세요. 환급 인원은 그보다 많을 수 없어요.':`안내받은 방문자 중 ${success}%가 도착해서 환급받았다는 가정이에요.`}</p>`
  }
  function trial(){
    const shop=merchant(ledger,date,area.area)
    const field=(id:string,label:string)=>`<label>${label}<input id="demo-${id}" type="text" inputmode="${id==='sales'?'text':'numeric'}" maxlength="10" placeholder="가정값" value="${Number.isFinite(pilot[id])?pilot[id]:''}" autocomplete="off"></label>`
    return panelHead('점포에 도움이 됐을까요?')+`<p>같은 요일과 시간대를 가정해 보세요. 모의 거래 내역과 따로 계산해요.</p>
      <h3>같은 시간대 결제 건수</h3>
      <div class="fields">${field('a','참여 골목 이전')+field('b','참여 골목 이후')+field('c','비교 골목 이전')+field('d','비교 골목 이후')}</div>
      <h3>비용 대비 추가 결제</h3><div class="fields">${field('sales','추가 결제액(원)')+field('cost','환급 비용(원)')}</div>
      ${shop.count?btn('use-sales',area.short+'의 추가 결제 가정과 환급 비용 넣기','bare full'):''}
      <h3>도착 후 환급 여부</h3><div class="fields">${field('visits','안내 인원')+field('paid','환급 인원')}</div>
      <div class="quote" aria-live="polite" id="effects">${pilotText()}</div>
      <p class="hint">참여 골목 증가율에서 비교 골목 증가율을 빼요. 추가 결제액도 가정이에요. 비교 골목의 매출 변화를 빼고 넣어 주세요. 점포 이익은 별도로 조사해야 해요.</p>
      ${btn('close','운영실로 돌아가기','primary full')}`
  }
  const rounds=[1300,1150,1090]
  let roundIndex=0, picked:'now'|'delay'|null=null
  function field(){
    const time=rounds[roundIndex], {now,next,immediate,bonus}=fieldRound(base,time)
    const choice=picked==='delay'?bonus:immediate
    const title=!picked?'지금 결제할까요?':choice===null?'판정을 보류했어요':choice===500?'500점 환급':picked==='now'?'지금 결제하면 환급은 0점':'환급이 열리지 않았어요'
    const stages=(d:Decision)=>d.point&&!d.point.error?clock(d.point.at)+' 집계, '+level(d.point)+' '+d.point.count+'건':'상권 집계 누락'
    const last=picked==='now'?'지금 결제를 골랐어요. ':picked==='delay'?'10분 뒤 결제를 골랐어요. ':''
    const commentary=bonus===null?'다음 기록이 누락돼 금액을 정할 수 없어요.':bonus?'두 번째 보통 단계가 이어져 환급이 열렸어요.':'다음 집계에서 ‘바쁜’ 단계로 바뀌었어요.'
    return `<section id="field" class="field">
      <div class="splithead"><h1>성수의 10분</h1><span>12월 3일 성수카페거리</span></div>
      <p>달빛상품권 대상지 밖이라 모의 포인트만 써요.</p>
      <div class="stage">
        <div class="lab-left">
          <div class="choices" role="group" aria-label="실측 장면 선택">${rounds.map((n,i)=>switchBtn('round-'+i,clock(n),i===roundIndex)).join('')}</div>
          <div class="voucher">
            <div class="splithead"><b>성수 저녁 식사권</b>${icon('ticket',28)}</div>
            <div class="face">10,000점</div>
            <div class="perforated"></div>
            <div class="splithead"><span>환급 조건</span><b>보통 이하 2회 연속</b></div>
            <div class="splithead"><span>모의 환급</span><b>결제액의 5%</b></div>
          </div>
          <p class="hint">과거 기록 재생용이에요. 행사 화폐와 연결되지 않아요.</p>
        </div>
        <div class="lab-right">
          <h2 tabindex="-1" id="verdict">${title}</h2>
          <p>${picked?last+commentary:'지금은 첫 번째 보통 단계예요. 10분 뒤에도 보통이거나 한산하면 500점을 돌려받아요.'}</p>
          <div class="moments">
            <div><b>${clock(time)} 수집</b><span>${stages(now)}</span></div>
            <div><b>${clock(time+10)} 수집</b><span>${picked?stages(next):'선택 후 공개'}</span></div>
          </div>
          ${picked?
            `<div class="lab-actions">${btn('next-round','다음 장면'+icon('right',18),'primary')}${btn('redo','다시 선택','bare')}</div>
             <p class="hint">처음 ‘보통’이라는 사실만으로는 10분 뒤의 환급을 약속할 수 없어요.</p>`:
            `<div class="lab-actions">${btn('now','지금 결제','secondary')}${btn('delay','10분 뒤 확인','primary')}</div>`}
        </div>
      </div>
    </section>`
  }
  function baseline(){
    const p=pair(points,date,area.area,peer.area)
    const draw=(s:Site,v:number[])=>`<div class="comparebar">
    <span>${s===ddp?'DDP':s.area}</span>
    <div class="comparetrack"><i style="width:${v[0]?v[1]/v[0]*100:0}%"></i></div>
    <b>${ratio(v[1],v[0])}</b><small>${v[0].toLocaleString('ko-KR')}건 중 ${v[1].toLocaleString('ko-KR')}건</small>
    </div>`
    const result=p.n&&p.late&&p.n>p.late?`<div class="matching">
      ${draw(area,p.left!)}${draw(peer,p.right!)}
      <p class="hint">${clock(p.first)}부터 ${clock(p.last!)}까지 기준 시각이 겹친 ${p.n}개 구간 중 ${p.late}개가 21시 이후예요.</p>
    </div>`:'<p class="nocompare">21시 전후에 겹치는 집계가 부족해요. 다른 날짜나 비교 구역을 선택하세요.</p>'
    return `<section class="paired" id="paired">
      <h2>밤 9시 이후 결제 비중</h2>
      <p>${area.short}의 비교 구역을 고르세요. 같은 시각에 집계한 신한카드 내국인 결제만 비교해요.</p>
      <div class="pairedgrid"><div><fieldset><legend>비교 구역</legend>
      <div class="choices">${sites.filter(s=>s!==area).map(s=>switchBtn('pair-'+s.id,s.short,s===peer)).join('')}</div></fieldset>
      <p class="hint">시범 운영 전 기록이에요. 두 구역의 차이를 환급 효과로 해석할 수 없어요.</p></div>
      ${result}</div></section>`
  }
  function accounts(){
    const shop=merchant(ledger,date,area.area), bills=dayBills(), budget=dayLimit(), spent=budget-cash()
    const sales=allExtra?shop.gross:0, extra=allExtra?shop.count:0
    return `<section id="budget" aria-label="점주와 지자체의 모의 거래">
      <div class="accounts">
        <section id="store-benefit">
          <h2>${area.short} 점주의 결제액</h2>
          <p class="stat">${won(shop.gross)} <span>모의 결제 ${shop.count}건</span></p>
          <p>수수료를 빼기 전이에요. 손님에게 돌려준 ${won(shop.refund)}은 지자체가 부담해요.</p>
        </section>
        <section>
          <h2>지자체의 남은 하루 예산</h2>
          <p class="stat">${won(cash())} <span>전체 환급 ${bills.length}건</span></p>
          <p>모든 구역에서 하루 예산 ${won(budget)} 중 ${won(spent)}을 썼어요.</p>
          <div class="budgetbar"><span style="width:${100*spent/budget}%"></span></div>
        </section>
      </div>
      <section class="transactions">
        <h2>전체 모의 환급 내역</h2>
        ${bills.map(r=>`<div class="billrow"><span>${nameOf(r)}<small>${clock(r.slot)} 결제 ${won(r.amount)}</small></span>
          <b>${won(r.value)}</b>${btn('undo','취소','bare',`data-id="${r.id}" aria-label="${nameOf(r)} ${clock(r.slot)} 모의 환급 취소"`)}</div>`).join('')||'<p>모의 영수증을 만들면 여기에 표시돼요.</p>'}
      </section>
      <div class="scenario">
        <div><h2>환급 덕분에 결제가 얼마나 늘었을까요?</h2>
          <p>${area.short} 모의 거래에서 가정한 금액이에요. 실제 효과는 비교 골목과 함께 측정해야 해요.</p></div>
        ${shop.count?`<div>
          <div class="choices" role="group" aria-label="추가 결제 가정">${switchBtn('extra-none','증가 없음',!allExtra)}${switchBtn('extra-all','전부 새 결제',allExtra)}</div>
          <p class="outcome">추가 결제 ${extra}건 <strong>${won(sales)}</strong></p>
          <p>어느 쪽이든 환급 비용은 ${won(shop.refund)}이에요.</p>
        </div>`:`<div><p>이 구역은 아직 모의 결제가 없어요.</p>${btn('street',area.short+' 기록 보기','bare')}</div>`}
      </div>
    </section>`
  }
  let share=0
  function shareBlock(){
    const shop=merchant(ledger,date,area.area), sales=allExtra?shop.gross:0
    const s=costShare(shop.refund,sales,share), cap=costShare(dayLimit(),0,share)
    return `<section class="share" id="share" aria-label="결제사 분담 가정">
      <h3>결제사가 환급을 나눠 내면 어떨까요?</h3>
      <p>한산한 시간대 결제가 늘면 카드사나 간편결제사의 결제 수수료와 이용 실적도 늘어난다는 가정이에요.</p>
      <fieldset><legend>결제사 분담률 가정</legend><div class="choices">${[0,30,50].map(n=>switchBtn('share-'+n,n+'%',share===n)).join('')}</div></fieldset>
      ${shop.count?`<dl>
        <div><dt>지자체 부담액</dt><dd>${won(s.city)}</dd></div>
        <div><dt>결제사 부담액</dt><dd>${won(s.partner)}</dd></div>
        <div><dt>분담 1,000원당 늘어난 결제액</dt><dd>${s.perThousand===null?'분담 없음':won(s.perThousand)}</dd></div>
      </dl>
      <p class="hint">${area.short} 모의 환급 ${won(shop.refund)} 기준이에요. 늘어난 결제액은 정산 내역의 '${allExtra?'전부 새 결제':'증가 없음'}' 가정을 따라 ${won(sales)}으로 계산했어요.</p>`
      :`<p>이 구역은 아직 모의 결제가 없어요.</p>${btn('street',area.short+' 기록 보기','bare')}`}
      <p class="hint">하루 예산 ${won(dayLimit())}을 같은 비율로 나누면 지자체 ${won(cap.city)}, 결제사 ${won(cap.partner)}이에요. 모두 가정이고 실제 분담 계약은 없어요.</p>
    </section>`
  }
  function partnership(){
    return `<section class="pilot">
      <h2>결제사와 매장에서는 무엇을 시험할까요?</h2>
      <p>기업과 함께할 실증(PoC)을 제안해요. 제휴와 실제 정산은 아직 시작하지 않았어요.</p>
      <dl>
        <div><dt>대기업 결제사</dt><dd>가맹점과 승인 시각으로 환급 여부를 조회해요. 한 거래에는 한 번만 지급해요. 취소하면 예산을 돌려놔요.</dd></div>
        <div><dt>중견 결제 단말기 업체</dt><dd>매장 단말기에 예상 환급액을 띄워요. 점주가 승인과 취소 내역을 맞춰 봐요. 금액이 다르면 오류를 신고해요.</dd></div>
        <div><dt>지자체</dt><dd>개인 정보 없이 구역별로 집계해요. 요일과 시간대를 맞춰요. 두 골목의 결제 변화를 비교해요.</dd></div>
      </dl>
      ${shareBlock()}
      <p>예산을 지켰는지 먼저 확인해요. 추가 결제와 점주 이익이 함께 늘면 지자체에 유료 도입을 제안해요. 연동비와 운영료를 받는 방식이에요.</p>
      <p>중복 지급이나 예산 초과가 생기면 환급을 멈춰요. 승인 내역부터 대조해요.</p>
    </section>`
  }
  let board='accounts'
  function ops(){
    const panes={accounts:'정산 내역',settings:'예산과 기준',pilot:'기업 실증'}
    const trialLink=`<section class="opfoot">
      <div><h2>시범 운영을 어떻게 평가할까요?</h2><p>두 골목의 결제 증가율을 비교해요. 환급 비용당 추가 결제액도 계산해 보세요.</p></div>
      ${btn('trial','시범 효과 계산하기'+icon('right',18),'primary')}
    </section>`
    return `<section class="ops">
      <div class="splithead"><h1>환급 운영실</h1>${dayControl()}</div>
      <div class="boards" role="group" aria-label="운영실 메뉴">
        ${Object.entries(panes).map(([key,title])=>btn('board-'+key,title,'',`aria-pressed="${board===key}"`)).join('')}
      </div>
      <fieldset id="applied"><legend>${area.name} 구역을 선택했어요</legend>
        <div class="choices">${[ddp,...sites.filter(s=>s!==ddp)].map(s=>switchBtn('apply-'+s.id,s.short,area===s)).join('')}</div>
      </fieldset>
      ${board==='settings'?settings():board==='pilot'?partnership()+baseline()+trialLink:accounts()+trialLink}
      <p class="hint">모의 거래만 반영해요. 새로고침하면 내역과 설정이 사라져요.</p>
    </section>`
  }
  function settings(){
    const sample=current().filter(r=>sites.some(s=>s.area===r.area))
    const values=sites.map(s=>audit(sample.filter(r=>r.area===s.area),rules[s.id]))
    const a=values.reduce((x,v)=>({strict:x.strict+v.strict,valid:x.valid+v.valid}),{strict:0,valid:0})
    const budget=dayLimit(), spent=budget-cash()
    const line=sites.map((s,index)=>{
      const summary=values[index]
      return `<div class="streetrow">
        ${btn('visit-'+s.id,`<b>${s.name}</b><small class="gridstate">${marks[get(s).kind]}</small>`,'rowname')}
        <div class="cells"><input type="range" min="0" max="29" step="1" value="${(slot-1080)/10}" id="grid-${s.id}" aria-label="${s.name} 수집 시각" aria-valuetext="${clock(slot)} ${marks[get(s).kind]}">${slots().map(n=>{const k=get(s,n).kind;return `<span aria-hidden="true" class="${k} ${n===slot?'selected':''}"></span>`}).join('')}</div>
        ${btn('visit-'+s.id,summary.valid?summary.valid+' 중 '+summary.strict:'기록 없음','fraction','aria-label="'+s.name+' 기록에서 보기"')}
      </div>`
    }).join('')
    return `<div class="opsgrid">
      <section class="opblock">
        <div class="splithead"><h2>환급 가능 구간</h2>${btn('why','판정 근거'+icon('right',16),'bare')}</div>
        <p class="stat">${ratio(a.strict,a.valid)} <span>오류가 없는 기록 ${a.valid}건 중 ${a.strict}건</span></p>
        <p class="sub"><span id="currentSlot">${clock(slot)}</span> 수집 기준으로 표시했어요. 비율은 선택한 날의 전체 기록에서 계산해요.</p>
        <div class="matrix">
        ${line}
        <div class="streetrow scale"><span>골목과 판정</span><div class="ticks"><span>18시</span><span>19시</span><span>20시</span><span>21시</span><span>22시</span><span>23시</span></div><span>가능 구간</span></div>
        </div>
        <div class="key">${tag('open')}${tag('warn')}${tag('hold')}${tag('closed')}${tag('missing')}</div>
        <p class="hint">${area.name}에만 적용해요. 주의 구간도 환급 가능 건수에 포함해요.</p>
        <fieldset><legend>환급을 여는 상권 단계</legend><div class="choices">${switchBtn('standard','보통까지',!rule.onlyQuiet)}${switchBtn('strict','한산만',rule.onlyQuiet)}</div></fieldset>
        <fieldset><legend>필요한 연속 집계</legend><div class="choices">${[2,3].map(n=>switchBtn('steps-'+n,n+'회',rule.steps===n)).join('')}</div></fieldset>
      </section>
      <section class="opblock">
        <h2>모의 환급을 관리해요</h2>
        <p class="sub">하루 한도는 선택한 날짜에만 적용해요. 환급률은 앞으로 만들 영수증에 적용해요.</p>
        <fieldset><legend>하루 예산 예시</legend><div class="choices">${[900,3000,10000].map(b=>btn('cap-'+b,won(b),'choice',`aria-pressed="${budget===b}" ${spent>b?'disabled':''}`)).join('')}</div></fieldset>
        <fieldset><legend>환급률 예시</legend><div class="choices">${[3,5,7].map(n=>switchBtn('rate-'+n,n+'%',rate===n)).join('')}</div></fieldset>
        <p class="sub">${won(budget)} 중 ${won(spent)}을 썼어요. 이미 쓴 금액 아래로는 한도를 내릴 수 없어요.</p>
        ${btn('street',area.short+'에서 계산하기'+icon('right',18),'bare')}
      </section>
      </div>
      <section class="opfoot">
        <div><h2>다른 날 기록으로 확인하기</h2><p>같은 수집기로 만든 CSV를 고르세요. 이 화면에서만 읽고 외부로 보내지 않아요.</p></div>
        <input type="file" id="file" accept=".csv,text/csv" hidden>
        ${btn('import',icon('file')+'기록 불러오기','secondary')}
      </section>
      <p id="filemsg" role="status">${flash}</p>`
  }

  const focusAct=(id:string,scope:ParentNode=document)=>scope.querySelector<HTMLElement>('[data-act="'+id+'"]')?.focus({preventScroll:true})
  const say=(text:string)=>{$('#notice').textContent=text}
  function render(focus=''){
    document.querySelectorAll('nav [data-act]').forEach(el=>{
      if(el.getAttribute('data-act')===role)el.setAttribute('aria-current','page')
      else el.removeAttribute('aria-current')
    })
    main.innerHTML=role==='ops'?ops():role==='lab'?field():street()
    if(focus) focusAct(focus)
  }
  function hide(returnFocus=true){
    for(const key of copied)delete pilot[key]
    copied.clear()
    dialog.close(); panel=''; dialog.innerHTML=''
    if(returnFocus){
      if(opener?.isConnected&&opener.dataset.act===focusOrigin)opener.focus()
      else focusAct(focusOrigin)
    }
    opener=null
  }
  function stop(){
    if(player!==undefined)window.clearTimeout(player)
    player=undefined
  }
  function show(id:string,origin=id){
    const start=!dialog.open
    if(start)focusOrigin=origin
    panel=id
    dialog.innerHTML=id==='places'?places():id==='dates'?dates():id==='walk'?walk():id==='why'?why():id==='bill'&&bill?receipt(bill):id==='trial'?trial():info()
    if(start)dialog.showModal()
    dialog.scrollTop=0
    if(window.self===window.top||document.hasFocus())$('#sheet-name').focus({preventScroll:true})
  }
  function switchRole(id:string){
    if(dialog.open)hide(false)
    if(id==='ops')board='accounts'
    role=id;render()
    window.scrollTo(0,0);main.focus({preventScroll:true})
  }
  function jump(n:number,focus=''){
    slot=Math.min(1370,Math.max(1080,n))
    render(focus)
    say(clock(slot)+' 수집, '+area.name+', '+offer())
  }
  function play(){
    let remaining=2
    if(slot>=1370)slot=1080
    const advance=()=>{
      stop()
      remaining--
      if(remaining>0 && slot<1360)player=window.setTimeout(advance,2400)
      jump(slot+10,'play')
    }
    player=window.setTimeout(advance,1800)
    render('play')
  }
  function chooseDate(d:string){
    if(date===LIVE){slot=firstSlot;setArea(ddp)}
    window.clearTimeout(liveTimer);liveFail=false
    date=d
    const avail=sites.filter(s=>current().some(p=>p.area===s.area))
    if(!avail.includes(area))setArea(avail[0]||sites[0])
    if(dialog.open)hide(false)
    render('dates')
    say(shortDay()+' '+area.name)
  }
  async function importFile(file:File){
    const status=$('#filemsg')
    status.textContent='기록을 읽고 있어요.'
    const errors:Record<string,string>={
      '기존 날짜':'이미 있는 날짜예요. 기존 기록을 그대로 둘게요.',
      '날짜 혼합':'하루치 기록만 선택하세요.',
      '대상 없음':'시연 구역의 저녁 기록이 없어요. 18시부터 22시 50분까지의 자료를 골라 주세요.',
      '형식 오류':'11열로 된 수집기 CSV 파일을 골라 주세요.'
    }
    try{
      if(file.size>2_000_000)throw Error('형식 오류')
      const saved=newDay(await file.text(),sites.map(s=>s.area),[...new Set(points.map(r=>r.date))])
      if(!status.isConnected)return
      points=[...points,...saved.points]
      customDates.add(saved.date)
      setArea(sites.find(s=>s.area===saved.start.area)!)
      slot=saved.start.slot
      flash=dateKo(saved.date)+' 자료를 불러왔어요. 원래 기록은 그대로예요.'
      chooseDate(saved.date)
    }catch(e){
      flash=errors[(e as Error).message]||'파일을 읽을 수 없어요. 접근 권한을 확인하고 다시 선택하세요.'
      status.textContent=flash
    }
  }
  function refreshWalk(id:string){
    const pos=dialog.scrollTop
    dialog.innerHTML=walk()
    dialog.scrollTop=pos;focusAct(id,dialog)
  }
  function changeTime(n:number){
    stop();slot=1080+10*n
    const host=$('.hero')
    host.outerHTML=hero()
    const next=document.createElement('div')
    next.innerHTML=scrubber()
    for(const key of ['.timehead','.bars','.basis']) $(key).innerHTML=$(key,next).innerHTML
    $('#clock').setAttribute('aria-valuetext',clock(slot)+' 수집')
    document.querySelectorAll<HTMLElement>('.sample').forEach(el=>{
      el.setAttribute('aria-pressed',String(date===firstDay&&area===sadang&&el.dataset.act==='sample-'+slot))
    })
    say(clock(slot)+' 수집, '+offer())
  }
  document.addEventListener('keydown',e=>{
    if((e.target as Element).closest('.pin') && ['Enter',' '].includes(e.key)){
      e.preventDefault();(e.target as Element).dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }
  })
  document.addEventListener('input',e=>{
    const field=e.target as HTMLInputElement
    if(field.id==='clock')changeTime(Number(field.value))
    if(field.id.startsWith('grid-')){
      slot=1080+Number(field.value)*10
      $('#currentSlot').textContent=clock(slot)
      const all=document.querySelectorAll<HTMLInputElement>('.cells input')
      all.forEach((input,i)=>{
        input.value=field.value
        const status=marks[get(sites[i]).kind]
        input.setAttribute('aria-valuetext',clock(slot)+' '+status)
        $('.gridstate',input.closest('.streetrow')!).textContent=status
        input.parentElement!.querySelectorAll('span').forEach((node,j)=>node.classList.toggle('selected',j===Number(field.value)))
      })
      const site=sites.find(s=>s.id===field.id.slice(5))!
      say(site.name+' '+clock(slot)+' '+marks[get(site).kind])
    }
    if(field.id==='amount'){
      const parsed=parseAmount(field.value)
      amount=parsed??0
      field.setAttribute('aria-invalid',String(parsed===null||Math.floor(amount*rate/100)<1))
      $('#estimate').innerHTML=quoteView()
    }
    if(field.id.startsWith('demo-')){
      const key=field.id.slice(5)
      const val=field.value.trim()
      const good=key==='sales'?/^-?\d{1,10}$/.test(val):/^\d{1,10}$/.test(val)
      field.setAttribute('aria-invalid',String(!good))
      copied.delete(key)
      pilot[key]=good?Number(val):NaN
      $('#effects').innerHTML=pilotText()
    }
  })
  document.addEventListener('change',e=>{
    const field=e.target as HTMLInputElement
    if(field.id==='file'&&field.files?.[0]){const file=field.files[0];field.value='';void importFile(file)}
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();hide()})
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden && player!==undefined){stop();render()}})
  document.addEventListener('click',e=>{
    const el=(e.target as Element).closest<HTMLButtonElement>('[data-act]')
    if(!el||el.disabled)return
    if(!dialog.open)opener=el
    const id=el.dataset.act!, code=id.split('-')[1]
    if(id==='play'){if(player!==undefined){stop();render('play')}else play();return}
    if(player!==undefined){stop();render(id==='retry-live'?id:'')}
    if(id==='retry-live')return void loadLive()
    if(id==='close'){hide();return}
    if(id==='home'){date=firstDay;setArea(ddp);slot=firstSlot;amount=example;minutes=0;member=true;switchRole('street');return}
    if(id.startsWith('zone-')){
      setArea(id==='zone-ddp'?ddp:sadang);jump(slot,id);return
    }
    if(id.startsWith('sample-')){
      date=firstDay;setArea(sadang);slot=Number(code);switchRole('street');return
    }
    if(id.startsWith('board-')){board=code;render(id);return}
    if(id==='ops'||id==='street'||id==='lab'){switchRole(id);return}
    if(id.startsWith('round-')||id==='next-round'||id==='redo'){
      if(id.startsWith('round-'))roundIndex=Number(code)
      if(id==='next-round')roundIndex=(roundIndex+1)%rounds.length
      picked=null;render('round-'+roundIndex);say(clock(rounds[roundIndex])+' 선택');return
    }
    if(id==='now'||id==='delay'){
      picked=id;render();$('#verdict').focus({preventScroll:true});say($('#verdict').textContent!);return
    }
    if(id==='next-open'){jump(nextWindow(points,date,area.area,slot,rule)??slot,'places');return}
    if(id==='earlier'||id==='later'){
      const target=slot+(id==='later'?10:-10)
      jump(target,target===1080?'later':target===1370?'earlier':id);return
    }
    if(id==='walk'){minutes=0;member=true;amount=example;show('walk');return}
    if(id==='use-sales'){
      const shop=merchant(ledger,date,area.area)
      for(const [key,value] of Object.entries({sales:allExtra?shop.gross:0,cost:shop.refund})){
        const field=$<HTMLInputElement>('#demo-'+key)
        field.value=String(value);field.setAttribute('aria-invalid','false')
        copied.add(key);pilot[key]=value
      }
      $('#effects').innerHTML=pilotText();return
    }
    if(id==='peers'){
      const arrival=sum().slot
      if(arrival>1370)return
      slot=arrival;minutes=0;focusOrigin='places'
      render();show('places');return
    }
    if(id==='places'||id==='dates'||id==='info'||id==='why'||id==='trial'){show(id);return}
    if(id.startsWith('pair-')){peer=sites.find(s=>s.id===code)!;render(id);say('비교 구역 '+peer.area);return}
    if(id.startsWith('choose-')||id.startsWith('visit-')||id.startsWith('pin-')||id.startsWith('apply-')){
      setArea(sites.find(s=>s.id===code)!)
      if(id.startsWith('apply-')){render(id);say(area.name+' 기준 설정');return}
      if(dialog.open)hide(false)
      switchRole('street')
      say(area.name+' '+offer());return
    }
    if(id==='live-now'){void startLive();return}
    if(id.startsWith('date-')){chooseDate(id.slice(5));return}
    if(id.startsWith('wait-')){minutes=Number(code);refreshWalk(id);return}
    if(id.startsWith('member-')){member=code==='yes';refreshWalk(id);return}
    if(id==='issue'||id==='quick'){
      const order=id==='quick'?exampleOrder():cart()
      const next=issue(points,order,ledger)
      if(next===ledger)return
      bill=next.at(-1);ledger=next;slot=bill!.slot;minutes=0
      render();show('bill','existing');return
    }
    if(id==='existing'){
      bill=ledger.find(r=>r.id===quote(points,{...cart(),minutes:panel==='walk'?minutes:0},ledger).id)
      if(bill)show('bill','existing')
      return
    }
    if(id==='ledger'){switchRole('ops');return}
    if(id==='undo'){
      const r=dayBills().find(bill=>bill.id===el.dataset.id)
      if(r){ledger=undo(ledger,r.id);say(won(r.value)+' 환급 예시를 취소했어요.')}
      switchRole('ops');return
    }
    if(id==='import'){$<HTMLInputElement>('#file').click();return}
    if(id==='strict'||id==='standard')rule.onlyQuiet=id==='strict'
    if(id.startsWith('steps-'))rule.steps=Number(code) as 2|3
    if(id.startsWith('extra-')){
      allExtra=code==='all'
      render(id);say($('.outcome').textContent!);return
    }
    if(id.startsWith('share-')){
      share=Number(code)
      render(id);say('결제사 분담률 '+share+'% 가정');return
    }
    if(id.startsWith('cap-'))limits.set(date,Number(code))
    if(id.startsWith('rate-'))rate=Number(code)
    render(id)
  })
  function openCase(){
    stop()
    const key=location.hash.slice(1)||document.documentElement.dataset.scene||'start'
    if(!['start','ddp','konkuk','sadang','missing','operator','late','walk','warning','lab'].includes(key)){render();return}
    if(dialog.open)hide(false)
    date=firstDay;member=true;minutes=0;amount=example
    setArea(key==='sadang'?sadang:key==='missing'?sites[2]:['konkuk','late','warning'].includes(key)?sites[0]:ddp)
    slot=area===ddp?firstSlot:key==='sadang'?1350:key==='late'?1130:key==='warning'?1120:1110
    board='accounts'
    role=key==='operator'?'ops':key==='lab'?'lab':'street'
    if(role==='lab'){roundIndex=0;picked=null}
    render()
    window.scrollTo(0,0)
    if(key==='walk')show('walk')
  }
  window.addEventListener('hashchange',()=>{if(location.hash!=='#main')openCase()})
  openCase()
  if(live==='loading')void loadLive()
}
