// 결제 시각과 구역을 바꿔 빌드 결과가 순수 함수와 같은 판정을 보여 주는지 대조합니다.
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import ts from 'typescript'
import {scene,html} from './markup.mjs'

const raw=JSON.parse(html.match(/<script id="dataset"[^>]*>([\s\S]*?)<\/script>/)[1])
const code=['data','rules'].map(name=>fs.readFileSync(new URL(`../src/lib/${name}.ts`,import.meta.url),'utf8')).join('\n')
const rules=vm.runInNewContext(ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText+'\nFarol')
const rows=rules.readLogs(raw), days=[...new Set(rows.map(p=>p.date))]
const sites={ddp:'DDP(동대문디자인플라자)',sa:'사당역',ku:'건대입구역',si:'가로수길',ch:'창동 신경제 중심지'}
let count=0, quotes=0, issued=0
for(const date of days)for(const [id,area] of Object.entries(sites)){
  const page=scene()
  for(const act of ['dates','date-'+date,'places','choose-'+id])page.click(act)
  for(let i=0;i<9;i++)page.click('earlier')
  for(let slot=1080;slot<=1370;slot+=10){
    if(slot>1080)page.click('later')
    const {kind}=rules.judge(rows,date,area,slot)
    const at=date+' '+area+' '+slot
    assert.equal(page.view().match(/class="hero (\w+)"/)?.[1],kind,at)
    assert.equal(page.view().includes('data-act="quick"'),rules.eligible(kind),at)
    assert.equal(page.view().match(/<h1\b/g)?.length,1,at)
    assert.equal(page.view().match(/class="primary"/g)?.length,1,at)
    assert.doesNotMatch(page.text(),/NaN|undefined|Infinity|[\u00b7\u2013\u2014\u2192]/)
    count++
    page.click('walk')
    for(const minutes of [0,10,20]){
      if(minutes)page.click('wait-'+minutes)
      const q=rules.quote(rows,{date,area,slot,minutes,member:true,amount:18000,rate:5,budget:3000},[])
      const button=page.view().match(/<button data-act="issue"[^>]*>/)?.[0]
      assert.ok(button,at)
      assert.equal(!button.includes('disabled'),q.reason==='ok',at+' '+minutes)
      if(['repeat','stale','empty','missing'].includes(q.reason))assert.match(page.text(),/계산 보류/,at)
      quotes++
    }
    page.click('close')
    if(!rules.eligible(kind))continue
    page.click('quick')
    assert.match(page.text(),/900원 환급.*2,100원/,at)
    page.click('ledger')
    assert.match(page.text(),/18,000원.*2,100원/,at)
    page.click('undo')
    assert.match(page.text(),/3,000원 전체 환급 0건/,at)
    page.click('street')
    issued++
  }
  assert.deepEqual(page.requests,[])
}
assert.deepEqual([count,quotes,issued],[750,2250,73])
console.log(`구역과 시각 ${count}개, 도착 조건 ${quotes}개, 모의 발행과 취소 ${issued}건 통과`)
