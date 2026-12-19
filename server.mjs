// 임시용 로컬 대시보드. 127.0.0.1에서만 열리고, 데이터는 git과 gh에서 읽습니다.
// 실행: node dashboard/server.mjs  (포트 바꾸기: PORT=4100)
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 4100)
const HOST = os.hostname().replace(/\.local$/, '')
const run = (cmd, args, timeout = 20000) => new Promise(res =>
  execFile(cmd, args, {cwd: ROOT, timeout, maxBuffer: 4e6}, (err, stdout, stderr) =>
    res({ok: !err, out: String(stdout || '').trim(), err: String(stderr || err?.message || '').trim()})))

const cache = new Map()
async function cached(key, ms, fn) {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ms) return hit.val
  const val = await fn()
  cache.set(key, {at: Date.now(), val})
  return val
}
const gh = async (args) => {
  const r = await run('gh', args)
  if (!r.ok) return {error: r.err.split('\n')[0] || 'gh 실패'}
  try { return JSON.parse(r.out || 'null') } catch { return r.out }
}

function schedule() {
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/schedule.json'), 'utf8'))
  const at = t => new Date(t.replace(' ', 'T') + ':00+09:00').toISOString()
  return {
    noFeature: at(s.noFeature), finalize: at(s.finalize), freeze: at(s.freeze),
    submit: new Date('2026-12-19T07:00:00+09:00').toISOString(),
  }
}

function localRalph() {
  const out = {}
  for (const a of ['claude', 'codex', 'agy', 'devin']) {
    out[a] = fs.existsSync(path.join(ROOT, `.ralph-${a}.lock`))
  }
  return {agents: out, stopped: fs.existsSync(path.join(ROOT, '.ralph-stop'))}
}

async function handoffState() {
  const list = await gh(['issue', 'list', '--label', 'handoff', '--state', 'open', '--json', 'number'])
  const n = Array.isArray(list) && list[0]?.number
  if (!n) return {holder: null, last: null, history: []}
  const c = await gh(['api', `repos/{owner}/{repo}/issues/${n}/comments?per_page=100`, '--jq',
    '[.[]|{body:.body,at:.created_at}]'])
  const comments = Array.isArray(c) ? c : []
  const ev = comments.map(x => {
    const m = /^\[(leave|arrive) (\S+) ([^\]]+)\]\s*([\s\S]*)/.exec(x.body)
    return m ? {kind: m[1], host: m[2], when: m[3], note: m[4].split('\n')[0], at: x.at} : null
  }).filter(Boolean)
  const last = ev[ev.length - 1] || null
  return {issue: n, holder: last && last.kind === 'arrive' ? last.host : null, last, history: ev.slice(-5).reverse()}
}

async function state() {
  const [branch, status, log] = await Promise.all([
    run('git', ['branch', '--show-current']),
    run('git', ['status', '--porcelain']),
    run('git', ['log', '-8', '--format=%h\t%s\t%ct']),
  ])
  const [issues, prs, handoff, agentStatus, runs] = await Promise.all([
    cached('issues', 15000, () => gh(['issue', 'list', '--state', 'open', '--limit', '60', '--json', 'number,title,labels,assignees'])),
    cached('prs', 15000, () => gh(['pr', 'list', '--state', 'open', '--json', 'number,title,headRefName,isDraft,statusCheckRollup'])),
    cached('handoff', 10000, handoffState),
    cached('agentStatus', 15000, async () => {
      const l = await gh(['issue', 'list', '--label', 'agent-status', '--state', 'open', '--json', 'number'])
      const n = Array.isArray(l) && l[0]?.number
      if (!n) return []
      const c = await gh(['api', `repos/{owner}/{repo}/issues/${n}/comments?per_page=100`, '--jq', '[.[-6:][]|.body]'])
      return Array.isArray(c) ? c.reverse() : []
    }),
    cached('runs', 30000, () => gh(['run', 'list', '--limit', '3', '--json', 'name,status,conclusion'])),
  ])
  const dirty = status.out ? status.out.split('\n').length : 0
  return {
    now: new Date().toISOString(), host: HOST, branch: branch.out, dirty,
    schedule: schedule(), ralph: localRalph(), handoff, agentStatus, runs,
    commits: log.out.split('\n').filter(Boolean).map(l => { const [h, s, w] = l.split('\t'); return {h, s, w: Number(w) * 1000} }),
    issues: Array.isArray(issues) ? issues.map(i => ({
      n: i.number, t: i.title, labels: i.labels.map(l => l.name), who: i.assignees.map(a => a.login)})) : {error: issues?.error},
    prs: Array.isArray(prs) ? prs.map(p => ({
      n: p.number, t: p.title, b: p.headRefName, draft: p.isDraft,
      checks: (p.statusCheckRollup || []).map(c => c.conclusion || c.status)})) : {error: prs?.error},
  }
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, {'content-type': type, 'cache-control': 'no-store'})
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}
const readBody = req => new Promise(r => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e5) req.destroy() }); req.on('end', () => r(b)) })

http.createServer(async (req, res) => {
  const host = (req.headers.host || '').split(':')[0]
  if (host !== '127.0.0.1' && host !== 'localhost') return send(res, 403, {error: '로컬 주소만 허용'})
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html'))
      return send(res, 200, fs.readFileSync(path.join(ROOT, 'dashboard/index.html'), 'utf8'), 'text/html; charset=utf-8')
    if (req.method === 'GET' && req.url === '/api/state') return send(res, 200, await state())
    if (req.method === 'POST' && (req.url === '/api/checkout' || req.url === '/api/checkin')) {
      if (req.headers['x-dash'] !== '1') return send(res, 403, {error: '요청 확인 헤더 없음'})
      const body = JSON.parse((await readBody(req)) || '{}')
      let r
      if (req.url === '/api/checkout') {
        const note = String(body.note || '').trim().slice(0, 300)
        if (!note) return send(res, 400, {error: '메모가 비어 있음'})
        r = await run('scripts/handoff.sh', ['leave', note], 60000)
      } else r = await run('scripts/handoff.sh', ['arrive'], 60000)
      cache.clear()
      return send(res, r.ok ? 200 : 500, {ok: r.ok, out: (r.out || r.err).slice(-600)})
    }
    send(res, 404, {error: '없는 경로'})
  } catch (e) { send(res, 500, {error: String(e.message || e)}) }
}).listen(PORT, '127.0.0.1', () => { state().catch(() => {}); console.log(`대시보드: http://127.0.0.1:${PORT}  (기기 ${HOST})`) })
