// node tools/city.test.mjs: 서버리스 정규화와 상태 코드를 샘플 응답으로 시험합니다.
import assert from 'node:assert/strict'
import { COLUMNS, handle, normalize, stamp } from '../api/_city.mjs'

const sample = { CITYDATA: { AREA_NM: '사당역', LIVE_PPLTN_STTS: [{ PPLTN_TIME: '2026-12-18 14:30', AREA_CONGEST_LVL: '보통', AREA_PPLTN_MIN: '20000', AREA_PPLTN_MAX: '22000' }], LIVE_CMRCL_STTS: { AREA_CMRCL_LVL: '한산', AREA_SH_PAYMENT_CNT: '125', CMRCL_TIME: '20261218 1430' } } }
const now = new Date('2026-12-18T05:34:00Z')
const ok = body => async () => ({ ok: true, status: 200, json: async () => body })

assert.equal(stamp(now), '2026-12-18 14:34')
assert.equal(stamp(new Date('2026-12-18T07:59:59Z')), '2026-12-18 16:59')
assert.equal(stamp(new Date('2026-12-18T08:00:00Z')), '2026-12-18 17:00')
assert.equal(stamp(new Date('2026-12-18T08:01:00Z')), '2026-12-18 17:01')
const row = normalize('사당역', sample, now)
assert.deepEqual(Object.keys(row), COLUMNS)
assert.equal(row['수집시각'], '2026-12-18 14:34')
assert.equal(row['상권기준시각'], '20261218 1430')
assert.equal(row['상권단계'], '한산'); assert.equal(row['결제건수'], '125'); assert.equal(row['오류'], '')
const missing = normalize('사당역', { RESULT: { CODE: 'INFO-100' } }, now)
assert.deepEqual(Object.keys(missing), COLUMNS)
assert.deepEqual([missing['수집시각'], missing['요청장소'], missing['오류']], ['2026-12-18 14:34', '사당역', 'NoCityData'])
assert.deepEqual([missing['상권단계'], missing['결제건수'], missing['상권기준시각']], ['', '', ''])
assert.equal((await handle({}, {}, ok(sample))).status, 204)
assert.equal((await handle({ area: '강남역' }, { SEOUL_API_KEY: 'x' }, ok(sample))).status, 400)
assert.equal((await handle({ area: '사당역' }, { SEOUL_API_KEY: 'bad' }, ok({ RESULT: { CODE: 'INFO-100' } }))).status, 502)
assert.equal((await handle({ area: '사당역' }, { SEOUL_API_KEY: 'x' }, async () => { throw Error('net') })).status, 502)
const ddp = 'DDP(동대문디자인플라자)'
const good = await handle({ area: ddp }, { SEOUL_API_KEY: 'x' }, ok({ CITYDATA: { ...sample.CITYDATA, AREA_NM: ddp } }))
assert.equal(good.status, 200)
assert.deepEqual(good.body.rows.map(r => [r['요청장소'], r['응답장소']]), [[ddp, ddp]])
console.log('city 시험 통과')
