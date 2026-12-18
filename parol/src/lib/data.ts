namespace Farol {
  export const levels = ['한산한', '보통', '바쁜', '분주한'] as const
  export type Level = typeof levels[number]
  export type Point = {
    date:string, area:string, slot:number, at:number, count:number, level:Level,
    error:boolean, people:string, peopleAt:number
  }
  const header = '수집시각,요청장소,응답장소,인구기준시각,혼잡도,인구최소,인구최대,상권단계,결제건수,상권기준시각,오류'
  const minute = (value:string) => {
    const t = value.match(/ (0\d|1\d|2[0-3]):?([0-5]\d)$/)
    return t ? Number(t[1])*60 + Number(t[2]) : -1
  }
  // 수집기가 내보낸 11열 레코드만 사용합니다. 잘못된 응답도 원래 시간에 남겨 연속 판정을 끊습니다.
  export function readLogs(files:string[]):Point[] {
    const cells = new Map<string,Point>()
    for (const file of files) {
      const [names,...lines] = file.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
      if (names !== header || !lines.length) throw Error('형식 오류')
      for (const line of lines) {
        const f=line.split(',')
        if (f.length!==11 || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(f[0]) || !f[1] || f[1].length>64) throw Error('형식 오류')
        const date=f[0].slice(0,10), area=f[1], slot=minute(f[0]), at=minute(f[9]), peopleAt=minute(f[3])
        if(slot<0 || slot%10!==0 || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) throw Error('형식 오류')
        const level=f[7] as Level, count=Number(f[8])
        const error=Boolean(f[10]) || f[2]!==area || !levels.includes(level) || !/^\d{1,8}$/.test(f[8]) ||
          !f[9].startsWith(date.replaceAll('-','')+' ') || at<0 || at%10!==0
        const point={date,area,slot,at,count,level,error,people:f[4],peopleAt}
        const id=date+'|'+area+'|'+slot, old=cells.get(id)
        if(old && (old.error || old.level!==level || old.count!==count || old.at!==at)) point.error=true
        cells.set(id,point)
      }
    }
    return [...cells.values()].sort((a,b)=>a.date.localeCompare(b.date) || a.slot-b.slot || a.area.localeCompare(b.area))
  }
}

namespace Farol {
  export function newDay(file:string, areas:string[], existing:string[]) {
    if(file.length>2_000_000) throw Error('형식 오류')
    const all=readLogs([file]), date=all[0].date
    if(all.some(p=>p.date!==date)) throw Error('날짜 혼합')
    if(existing.includes(date)) throw Error('기존 날짜')
    const points=all.filter(p=>areas.includes(p.area) && p.slot>=1080 && p.slot<1380)
    const start=points.find(p=>!p.error)
    if(!start) throw Error('대상 없음')
    return {date,points,start}
  }
}
