// npm run build 후 Node로 검사합니다. 실주소 요청과 화면 렌더링은 하지 않습니다.
import assert from 'node:assert/strict'
import {setImmediate as settled} from 'node:timers/promises'
import {AREAS,COLUMNS} from '../../api/_city.mjs'
import {html,scene,words} from './markup.mjs'

const raw=JSON.parse(html.match(/<script id="dataset"[^>]*>([\s\S]*?)<\/script>/)[1])
const [header,...lines]=raw.at(-1).replace(/^\uFEFF/,'').trim().split(/\r?\n/)
assert.deepEqual(header.split(','),COLUMNS)
const samples=AREAS.map(area=>{
  const row=lines.find(s=>s.startsWith(`2026-12-03 19:30,${area},`)).split(',')
  assert.equal(row.length,COLUMNS.length)
  return Object.fromEntries(COLUMNS.map((key,i)=>[key,row[i]]))
})
const [sadang,ddp]=samples
const reply=(status,rows)=>async()=>({status,json:async()=>({rows})})
const cases=[
  [reply(204),/실시간 정보가 없어요/],
  [reply(401),/볼 수 없어요/],
  [reply(403),/볼 수 없어요/],
  [reply(502),/불러오지 못했어요.*다시 시도/],
  [reply(200,null),/불러오지 못했어요/],
  [reply(200,[]),/실시간 정보가 없어요/],
  [async()=>{throw Error('network')},/불러오지 못했어요/],
  [reply(200,samples),/사당역.*116건 19:10 기준.*DDP.*6건 19:10 기준/],
  [reply(200,[sadang]),/116건.*DDP 집계 없음 다시 시도/],
  [reply(200,[{...sadang,오류:'NoCityData'},ddp]),/사당역 집계 없음 다시 시도.*DDP.*6건/],
  [reply(200,[{...sadang,응답장소:'다른 구역'},ddp]),/사당역 집계 없음 다시 시도.*DDP/],
  [reply(200,[{...sadang,상권단계:'<img>',결제건수:'<img>',인구기준시각:'<img>'},ddp]),/혼잡도 붐빔 상권 집계 없음/]
]
for(const [mock,expected] of cases){
  const page=scene('',mock)
  assert.match(page.text(),/불러오고 있어요/)
  await settled()
  const city=page.targets['#city'].innerHTML
  assert.match(words(city),expected)
  assert.doesNotMatch(city,/<img|결제 0건|NoCityData|undefined|NaN/)
  assert.match(page.text(),/DDP에서 900원/)
  assert.deepEqual(page.requests,[['/api/city','omit']])
}
let next=signal=>new Promise((_,reject)=>signal.addEventListener('abort',reject,{once:true}))
const delayed=scene('',signal=>next(signal))
delayed.click('walk')
delayed.input('amount','20000')
delayed.tick(10000)
await settled()
assert.match(words(delayed.targets['#city'].innerHTML),/응답이 늦어요/)
assert.match(words(delayed.targets['#estimate'].innerHTML),/1,000원 환급/)
delayed.click('close')
next=reply(200,samples)
delayed.click('retry-live')
await settled()
assert.match(delayed.text(),/116건.*DDP.*6건/)
assert.equal(delayed.requests.length,2)
console.log(`모의 응답 ${cases.length}개와 10초 지연, 재시도 통과`)

const css=html.match(/<style>([\s\S]*?)<\/style>/)[1]
assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+href="https?:|@@[A-Z]+@@/)
assert.match(html,/lang="ko"[\s\S]*?name="viewport"[\s\S]*?connect-src 'self'/)
assert.match(html,/<dialog id="sheet" aria-labelledby="sheet-name"/)
const page=scene()
assert.match(page.view(),/class="hero [\s\S]*?data-act="quick"[\s\S]*?class="live"/)
assert.match(page.view(),/aria-pressed="true"/)
assert.match(css,/:focus-visible[^}]*outline:/)
assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?transition:none!important;animation:none!important/)
assert.match(css,/button\{[^}]*min-height:44px;min-width:44px/)
assert.match(css,/\.findings b\{[^}]*overflow-wrap:anywhere/)
assert.match(css,/\.wrap\{width:calc\(100% - 64px\);max-width:1080px/)
assert.match(css,/max-width:767px\)\{[^@]*\.wrap\{width:calc\(100% - 32px\)[^@]*\.hero\{display:flex;flex-direction:column/)
assert.match(css,/min-width:768px\) and \(max-width:1067px\)[^@]*\.hero\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
assert.match(css,/\.hero\{display:grid;grid-template-columns:minmax\(0,5fr\) minmax\(0,6fr\)/)
assert.doesNotMatch(css,/(?:body|:root|main|\.wrap)\{[^}]*overflow-x:hidden/)
const colors=Object.fromEntries(Array.from(css.matchAll(/--(\w+):#(\w{6})/g),m=>[m[1],m[2]]))
function luminance(key){
  return (colors[key]||key).match(/../g).map(v=>parseInt(v,16)/255)
    .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0)
}
const ratios=['ink bg','ink paper','sub paper','dim paper','gold bg','gold paper','dark gold','dark down','465363 fcf5e6','ffffff 39516c']
for(const pair of ratios){
  const [low,high]=pair.split(' ').map(luminance).sort((a,b)=>a-b)
  const contrast=(high+0.05)/(low+0.05)
  assert.ok(contrast>=4.5,pair)
  console.log(pair,contrast.toFixed(2))
}
console.log('HTML 구조, 모바일과 태블릿 및 데스크톱 CSS, 대비 10쌍 통과. 실제 배치는 별도 확인합니다.')
