namespace Farol {
  export type Rule = {onlyQuiet:boolean, steps:2|3}
  export type State = 'open'|'warn'|'closed'|'hold'|'missing'|'stale'|'repeat'|'outside'|'empty'|'budget'
  export type Decision = {kind:State, point?:Point, previous?:Point, streak:number}
  export const normalRule:Rule = {onlyQuiet:false,steps:2}
  const busy = (p:Point)=>p.level==='바쁜'||p.level==='분주한'
  export const eligible = (k:State)=> k==='open'||k==='warn'
  // 시각은 모두 한국 시각입니다. 30분은 이 시제품의 지연 허용치입니다.
  export function judge(points:Point[],date:string,area:string,slot:number,settings:Partial<Rule>={}):Decision {
    const {steps,onlyQuiet}={...normalRule,...settings}
    if(slot<17*60 || slot>=24*60) return {kind:'outside',streak:0}
    let result:Decision={kind:'empty',streak:0}
    let previous:Point|undefined, active=false, calm=0, rush=0
    const reset=()=>{previous=undefined;active=false;calm=0;rush=0}
    for(const p of points){
      if(p.date!==date || p.area!==area || p.slot>slot || p.slot<17*60) continue
      const invalid = p.error ? 'missing' : p.at>p.slot || p.slot-p.at>30 ? 'stale'
        : previous && p.at<=previous.at ? 'repeat' : null
      if(invalid){
        if(p.slot===slot) result={kind:invalid,point:p,previous,streak:0}
        reset()
        continue
      }
      if(!previous || p.slot-previous.slot!==10 || p.at-previous.at!==10) reset()
      const quiet=p.level==='한산한'||(!onlyQuiet&&p.level==='보통')
      calm=quiet?calm+1:0
      rush=busy(p)?rush+1:0
      if(calm>=steps) active=true
      if(rush>=2) active=false
      const kind=active ? rush===1?'warn':'open' : busy(p)?'closed':'hold'
      if(p.slot===slot) result={kind,point:p,previous,streak:rush||calm}
      previous=p
    }
    return result
  }

  // 당시 원고는 오류행을 먼저 제거했습니다. 아래 왼쪽 계산과 현재의 연속 판정을 섞지 않습니다.
  export function audit(points:Point[],rule:Partial<Rule>={}) {
    let valid=0,legacy=0,legacyCount=0,total=0,hour22=0,enabled22=0,strict=0,strictCount=0,distinctCount=0
    const buckets=new Map<string,Point[]>(), seen=new Set<string>()
    for(const p of points){
      const key=p.date+'|'+p.area
      const list=buckets.get(key)||[]
      list.push(p)
      buckets.set(key,list)
    }
    for(const list of buckets.values()){
      let on=false, last:boolean|undefined
      for(const p of list){
        if(p.error) continue
        valid++
        const key=p.date+'|'+p.area+'|'+p.at
        if(!seen.has(key)){seen.add(key);distinctCount+=p.count}
        const low=!busy(p)
        if(low===last) on=low
        last=low
        total+=p.count
        if(on){legacy++;legacyCount+=p.count}
        if(p.slot>=1320 && p.slot<1380){hour22++;if(on)enabled22++}
        const state=judge(list,p.date,p.area,p.slot,rule)
        if(eligible(state.kind)){strict++;strictCount+=p.count}
      }
    }
    return {valid,legacy,legacyCount,total,hour22,enabled22,strict,strictCount,distinct:seen.size,distinctCount}
  }
}

namespace Farol {
  export type Basket = {
    area:string, date:string, slot:number, minutes:number, amount:number,
    rate:number, member:boolean, budget:number, rule?:Rule
  }
  export type Receipt = {id:string, date:string, area:string, slot:number, amount:number, value:number, rate:number}
  export type Reason = State|'amount'|'store'|'duplicate'|'ok'
  export const balance = (ledger:Receipt[],date:string,budget:number) =>
    Math.max(0,budget-ledger.reduce((sum,r)=>r.date===date?sum+r.value:sum,0))

  // 한 구역의 한 결제 시각에 시연 거래는 한 건만 허용합니다. 실제 거래 식별자를 대신하지 않습니다.
  export function quote(points:Point[],b:Basket,ledger:Receipt[]){
    const slot=b.slot+b.minutes, id=[b.date,b.area,slot].join('|')
    const status=judge(points,b.date,b.area,slot,b.rule).kind
    const left=balance(ledger,b.date,b.budget), potential=Math.floor(b.amount*b.rate/100)
    let reason:Reason='ok'
    if(!b.member) reason='store'
    else if(!Number.isSafeInteger(b.amount)||b.amount<=0||b.amount>999999||![3,5,7].includes(b.rate)||potential<1) reason='amount'
    else if(![0,10,20].includes(b.minutes)||!eligible(status)) reason=eligible(status)?'outside':status
    else if(ledger.some(r=>r.id===id)) reason='duplicate'
    else if(!Number.isSafeInteger(left)||left<potential) reason='budget'
    return {slot,id,status,reason,left,value:reason==='ok'?potential:0}
  }
  export function issue(points:Point[],b:Basket,ledger:Receipt[]):Receipt[]{
    const q=quote(points,b,ledger)
    if(q.reason!=='ok')return ledger
    return [...ledger,{id:q.id,date:b.date,area:b.area,slot:q.slot,amount:b.amount,value:q.value,rate:b.rate}]
  }
  export const undo=(ledger:Receipt[],id:string)=>ledger.filter(r=>r.id!==id)
  export function compare(before:number,after:number,base:number,end:number,netSales:number,cost:number){
    const delta=(x:number,y:number)=> x>0 && y>=0 && Number.isFinite(y) && Number.isFinite(x)?(y-x)*100/x:null
    const participating=delta(before,after), control=delta(base,end)
    const gap=participating===null||control===null?null:Math.round((participating-control)*100)/100
    const perTen=cost>0 && Number.isFinite(cost) && Number.isFinite(netSales)?Math.round(netSales*10000/cost):null
    return {participating,control,gap,perTen}
  }
}

namespace Farol {
  // 총 액면 할인 상한을 10%로 맞춘 정책 가정입니다. 잔액으로 실제 구매한 상품권을 추적하지 않습니다.
  export function benefits(points:Point[],b:Basket,ledger:Receipt[]) {
    const q=quote(points,b,ledger)
    const current=Math.floor(b.amount/10), fixed=Math.floor(b.amount*(10-b.rate)/100)
    const known=['ok','closed','hold','budget'].includes(q.reason)
    const total=known?fixed+q.value:null
    return {current,fixed,conditional:q.value,total,difference:total===null?null:total-current}
  }
  export function nextWindow(points:Point[],date:string,area:string,slot:number,rule:Rule) {
    const local=points.filter(p=>p.date===date && p.area===area)
    for(const p of local)if(p.slot>slot && judge(local,date,area,p.slot,rule).kind==='open')return p.slot
    return null
  }
  export function arrivalRate(visits:number,paid:number) {
    if(!Number.isSafeInteger(visits)||!Number.isSafeInteger(paid)||visits<1||paid<0||paid>visits)return null
    return Math.round(1000*paid/visits)/10
  }
}

namespace Farol {
  export function pair(points:Point[],date:string,first:string,second:string) {
    const a=new Map<number,number>(), b=new Map<number,number>()
    for(const row of points) {
      if(row.date!==date||row.error||row.slot<row.at||row.slot-row.at>30)continue
      if(row.area===first)a.set(row.at,row.count)
      else if(row.area===second)b.set(row.at,row.count)
    }
    const times=[...a.keys()].filter(t=>b.has(t)).sort((x,y)=>x-y)
    const evening=times.filter(t=>t>=21*60)
    const summary=(m:Map<number,number>)=>{
      const sum=(keys:number[])=>keys.reduce((total,t)=>total+m.get(t)!,0)
      return times.length?[sum(times),sum(evening)]:null
    }
    return {n:times.length,late:evening.length,first:times[0],last:times.at(-1),left:summary(a),right:summary(b)}
  }
}

namespace Farol {
  export function merchant(ledger:Receipt[],date:string,area:string){
    const list=ledger.filter(r=>r.date===date && r.area===area)
    return {gross:list.reduce((sum,r)=>sum+r.amount,0),refund:list.reduce((sum,r)=>sum+r.value,0),count:list.length}
  }
}

namespace Farol {
  export function parseAmount(raw:string):number|null {
    const value=raw.trim()
    if(!/^(?:\d{1,6}|\d{1,3},\d{3})$/.test(value))return null
    return Number(value.replace(',',''))
  }
}

namespace Farol {
  // 성수는 별도 재생 실험입니다. 달빛상품권 대상 목록이나 운영실 원장에 섞지 않습니다.
  export function fieldRound(points:Point[],slot:number){
    const get=(t:number)=>judge(points,'2026-12-03','성수카페거리',t,normalRule)
    const now=get(slot),next=get(slot+10)
    const pointsFor=(d:Decision)=> eligible(d.kind)?500:['hold','closed'].includes(d.kind)?0:null
    return {now,next,immediate:pointsFor(now),bonus:pointsFor(next)}
  }
}

namespace Farol {
  // 결제사 분담률 가정입니다. 원 미만은 지자체 몫으로 남겨 두 몫의 합이 항상 환급액과 같습니다.
  export function costShare(refund:number,sales:number,share:number){
    const ok=Number.isFinite(refund)&&refund>=0&&Number.isFinite(share)&&share>=0&&share<=100
    const partner=ok?Math.floor(refund*share/100):0, city=ok?refund-partner:refund
    const perThousand=partner>0&&Number.isFinite(sales)&&sales>=0?Math.round(sales*1000/partner):null
    return {city,partner,perThousand}
  }
}
