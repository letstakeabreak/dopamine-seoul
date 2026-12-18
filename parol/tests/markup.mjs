// 먼저 npm run build를 실행합니다. Node에서 빌드된 템플릿과 이벤트 분기만 검사합니다.
// 아래 객체는 문자열을 담습니다. 브라우저의 배치, 키보드, 실제 초점은 검증하지 않습니다.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {pathToFileURL} from 'node:url'

export const html=fs.readFileSync(new URL('../parol.html',import.meta.url),'utf8')
const extract=pattern=>html.match(pattern)[1]
const script=new vm.Script(extract(/<script>([\s\S]*?)<\/script>/))
const shell=html.split('<main')[0]+html.split('</main>')[1].split('<template')[0]
export const words=s=>s.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()

export function scene(hash='',reply){
  const listeners={}, targets={}, noop=()=>{}
  const part=()=>({innerHTML:'',addEventListener:noop,querySelector:key=>targets[key]||null,focus:noop})
  const main=part(), sheet=part(), city=part()
  sheet.showModal=()=>{sheet.open=true}
  sheet.close=()=>{sheet.open=false}
  city.contains=()=>false
  Object.assign(targets,{
    '#main':main,'#sheet':sheet,'#sheet-name':part(),'#notice':part(),'#verdict':part(),
    '#budget':{focus:noop,setAttribute:noop,scrollIntoView:noop},
    '#city':city,'#estimate':part(),'#effects':part(),
    '#art':{innerHTML:extract(/<template id="art">([\s\S]*?)<\/template>/)},
    '#dataset':{textContent:extract(/<script id="dataset"[^>]*>([\s\S]*?)<\/script>/)}
  })
  const document={...part(),querySelectorAll:()=>[],hasFocus:()=>true,documentElement:{dataset:{}},
    addEventListener:(type,fn)=>{listeners[type]=fn}}
  const window={addEventListener:noop,scrollTo:noop,setTimeout:noop,clearTimeout:noop}
  const location={hash,protocol:reply?'https:':'file:'}
  const requests=[]
  const fetch=async (url,options)=>{
    requests.push([url,options.credentials])
    if(url!=='/api/city'||!reply)throw Error('허용하지 않은 요청')
    return reply(options.signal)
  }
  script.runInNewContext({document,window,location,fetch,AbortController},{timeout:5000})
  const view=()=>sheet.open?sheet.innerHTML:main.innerHTML
  function click(act,index=0){
    const source=(sheet.open?'':shell)+view()
    const button=[...source.matchAll(/<button\b[^>]*>/g)].filter(m=>m[0].includes(`data-act="${act}"`))[index]?.[0]
    assert.ok(button&&!/\bdisabled\b/.test(button),`선택할 수 없음: ${act}`)
    const dataset={act,id:button.match(/data-id="(\d+)"/)?.[1]}
    listeners.click({target:{closest:()=>({dataset})}})
  }
  function input(id,value){
    assert.ok(view().includes(`id="${id}"`))
    listeners.input({target:{id,value,setAttribute:noop}})
  }
  return {view,click,input,targets,requests,text:()=>words(view())}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {click,text,view,requests}=scene()
  assert.match(text(),/DDP.*900원/)
  assert.match(text(),/19:30/)
  assert.equal(view().match(/<h1\b/g)?.length,1)
  click('zone-sa')
  assert.match(text(),/19:30.*환급이 쉬고 있어요.*19:10 집계 116건/)
  click('zone-ddp')
  click('quick')
  assert.match(text(),/모의 영수증.*2,100원/)
  click('close')
  click('existing')
  assert.match(text(),/2,100원/)
  click('ledger')
  click('undo')
  click('street')
  click('sample-1260')
  assert.match(text(),/21:00.*20:40 집계 107건/)
  click('sample-1350')
  assert.match(text(),/22:30.*22:10 집계 42건/)
  click('home')
  click('later')
  assert.match(text(),/중복/)
  click('earlier')
  click('walk')
  click('member-no')
  click('wait-10')
  click('close')
  click('quick')
  assert.match(text(),/19:30 결제 가정.*900원/)
  click('ledger')
  click('undo')
  click('street')
  click('walk')
  click('wait-10')
  assert.match(text(),/계산 보류/)
  click('wait-0')
  click('issue')
  assert.match(text(),/모의 영수증.*18,000원.*900원.*2,100원/)
  click('ledger')
  assert.match(text(),/DDP.*18,000원/)
  click('undo')
  assert.match(text(),/3,000원/)
  assert.deepEqual(requests,[])
  const entry=scene()
  entry.click('walk')
  for(const raw of ['', '0', '19', '-1500', '18.05', '1,000,000', '3만원']){
    entry.input('amount',raw)
    assert.match(entry.targets['#estimate'].innerHTML,/data-act="issue"[^>]*disabled/)
  }
  entry.input('amount','20,000')
  assert.match(words(entry.targets['#estimate'].innerHTML),/1,000원 환급/)
  entry.click('issue')
  assert.match(entry.text(),/20,000원.*1,000원.*2,000원/)
  for(const [name,expected] of Object.entries({sadang:'42건',missing:'기록이 비었어요',operator:'환급 운영실',
    late:'환급이 쉬고 있어요',warning:'종료될 수 있어요',walk:'도착하면 얼마일까요?',lab:'성수',konkuk:'건대맛의거리'})){
    const page=scene('#'+name)
    assert.ok(page.text().includes(expected),name)
    assert.deepEqual(page.requests,[])
  }
  console.log('HTML 시험 통과, DDP 모의 거래와 취소, 직접 진입 8개, 파일 모드 요청 0건')
}
