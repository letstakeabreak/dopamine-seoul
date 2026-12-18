// 서울 실시간 도시데이터(OA-21285) 응답을 data/realtime 수집기(tools/collect.py)와 같은 열로 바꿉니다.
export const AREAS = ['사당역', 'DDP(동대문디자인플라자)']
export const COLUMNS = ['수집시각', '요청장소', '응답장소', '인구기준시각', '혼잡도', '인구최소', '인구최대', '상권단계', '결제건수', '상권기준시각', '오류']

const pad = n => String(n).padStart(2, '0')
export function stamp(date = new Date()) {
  const k = new Date(date.getTime() + 9 * 3600e3)
  return `${k.getUTCFullYear()}-${pad(k.getUTCMonth() + 1)}-${pad(k.getUTCDate())} ${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}`
}

// 수집기와 같이 문자열 그대로 두고, 응답에 필요한 부분이 없으면 오류 열에 이유를 남깁니다.
export function normalize(area, body, now = new Date()) {
  const row = Object.fromEntries(COLUMNS.map(c => [c, '']))
  row['수집시각'] = stamp(now)
  row['요청장소'] = area
  const city = body && body.CITYDATA
  const people = city && Array.isArray(city.LIVE_PPLTN_STTS) && city.LIVE_PPLTN_STTS[0]
  if (!people) { row['오류'] = 'NoCityData'; return row }
  const shop = city.LIVE_CMRCL_STTS || {}
  Object.assign(row, {
    '응답장소': String(city.AREA_NM ?? ''), '인구기준시각': String(people.PPLTN_TIME ?? ''), '혼잡도': String(people.AREA_CONGEST_LVL ?? ''),
    '인구최소': String(people.AREA_PPLTN_MIN ?? ''), '인구최대': String(people.AREA_PPLTN_MAX ?? ''),
    '상권단계': String(shop.AREA_CMRCL_LVL ?? ''), '결제건수': String(shop.AREA_SH_PAYMENT_CNT ?? ''), '상권기준시각': String(shop.CMRCL_TIME ?? ''),
  })
  return row
}

const cache = new Map()
export const TTL = 5 * 60e3

export async function fetchArea(key, area, fetcher = fetch, now = Date.now()) {
  const hit = cache.get(area)
  if (hit && now - hit.at < TTL) return hit.row
  const url = `http://openapi.seoul.go.kr:8088/${key}/json/citydata/1/5/${encodeURIComponent(area)}`
  const res = await fetcher(url, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw Error('upstream ' + res.status)
  const row = normalize(area, await res.json(), new Date(now))
  if (row['오류']) throw Error('upstream ' + row['오류'])
  cache.set(area, { at: now, row })
  return row
}

// 반환: {status, body}. 키 없음 204, 허용하지 않은 장소 400, 외부 오류 502.
export async function handle(query, env = process.env, fetcher = fetch) {
  const key = env.SEOUL_API_KEY
  if (!key) return { status: 204 }
  const want = query.area
  if (want !== undefined && !AREAS.includes(want)) return { status: 400, body: { error: 'area' } }
  try {
    const rows = await Promise.all((want ? [want] : AREAS).map(a => fetchArea(key, a, fetcher)))
    return { status: 200, body: { source: '서울 열린데이터광장 실시간 도시데이터(OA-21285)', rows } }
  } catch {
    return { status: 502, body: { error: 'upstream' } }
  }
}
