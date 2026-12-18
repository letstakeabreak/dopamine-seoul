// 빌드한 HTML과 모의 응답만 사용합니다. Playwright의 빈 컨텍스트에서 실행합니다.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

export async function liveStates(context,width=390,html=new URL('../parol.html',import.meta.url)) {
  const page=await context.newPage(), errors=[]
  const url='https://parol.test/'
  const strip=page.locator('.live'), retry=strip.getByRole('button',{name:'다시 시도'})
  const sadang={요청장소:'사당역',혼잡도:'보통',인구기준시각:'2026-12-03 20:30',상권단계:'분주한',결제건수:'107',상권기준시각:'20261203 2040'}
  const ddp={요청장소:'DDP(동대문디자인플라자)',혼잡도:'여유',인구기준시각:'2026-12-03 20:40'}
  let calls=0, reply
  const check=async text=>{
    await strip.getByText(text,{exact:false}).first().waitFor({timeout:3000})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  try {
    await page.setViewportSize({width,height:844})
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>{
      const target=route.request().url()
      if(target===url)return route.fulfill({path:fileURLToPath(html),contentType:'text/html'})
      if(target===url+'api/city'){calls++;return reply(route)}
      errors.push(target)
      return route.abort()
    })
    await page.clock.install({time:new Date('2026-12-03T07:59:00Z')})
    reply=r=>r.fulfill({status:204})
    await page.goto(url)
    await check('오후 5시')
    await check('기록 재생')
    await check('실시간 정보가 없어요')
    await page.clock.fastForward(60000)
    reply=()=>{} // 미응답
    await page.reload()
    await check('불러오고 있어요')
    const actionTop=()=>page.locator('.actions .primary').evaluate(b=>b.getBoundingClientRect().top+scrollY)
    const before=await actionTop()
    assert.doesNotMatch(await strip.innerText(),/오후 5시/)
    await page.locator('[data-act=walk]').first().click()
    await page.locator('#amount').fill('20000')
    await page.clock.fastForward(10001)
    await check('응답이 늦어요')
    assert.equal(await page.locator('#amount').inputValue(),'20000')
    await page.keyboard.press('Escape')
    await page.locator('[data-act=play]').click()
    reply=r=>r.fulfill({status:502})
    await retry.focus()
    await page.keyboard.press('Enter')
    await check('불러오지 못했어요')
    await page.clock.fastForward(1850)
    assert.equal(await page.locator('.stepper strong').innerText(),'18:30')
    assert.equal(await retry.evaluate(b=>b===document.activeElement),true)
    reply=r=>r.fulfill({json:{rows:[sadang,ddp]}})
    await page.keyboard.press('Enter')
    await check('혼잡도 보통 20:30 기준')
    await check('107건 20:40 기준')
    await check('DDP')
    assert.ok(Math.abs(await actionTop()-before)<1,'응답이 도착하면 환급 버튼 위치가 바뀜')
    assert.equal(await retry.count(),0)
    assert.equal(calls,4)
    reply=r=>r.fulfill({json:{rows:[{...sadang,오류:'NoCityData'},ddp]}})
    await page.reload()
    await check('혼잡도 여유')
    await check('집계 없음')
    assert.doesNotMatch(await strip.innerText(),/107건|결제 0건/)
    assert.equal(await retry.count(),1)
    await page.unroute('**/*')
    await page.addInitScript(()=>{window.fetch=()=>{window.fileFetch=true}})
    await page.goto(html.href)
    await check('기록 재생')
    assert.equal(await page.evaluate(()=>!!window.fileFetch),false)
    assert.deepEqual(errors,[])
  } finally {await page.close()}
}
