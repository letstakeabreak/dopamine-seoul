// briefing.mjs: git과 GitHub 이슈에서 사실을 뽑아 briefing.json(에이전트용)과 BRIEFING.md(사람용)를 만듭니다.
// 사실은 코드가 뽑고, 모델(Gemini Flash-Lite)은 새 커밋이 있을 때만 다섯 줄 요약을 씁니다. 하루 호출 상한 BRIEF_DAILY_CAP(기본 200).
import { execSync } from "node:child_process";
import fs from "node:fs";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const OUT = process.env.BRIEF_OUT || "out";
fs.mkdirSync(OUT, { recursive: true });
const prev = (() => { try { return JSON.parse(fs.readFileSync(`${OUT}/briefing.json`, "utf8")); } catch { return {}; } })();
const hide = (s) => s.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[가림]").replace(/\/Users\/[^\s"']*/g, "[가림]");
const commits = sh(`git log origin/main --all --no-merges -n 40 --date=iso-strict --format=%h%x09%ad%x09%an%x09%s`).split("\n").filter(Boolean).map((l) => {
  const [hash, date, author, subject] = l.split("\t");
  const agent = (subject.match(/^\[(\w+)\]/) || [])[1] || "unknown";
  const files = sh(`git show --numstat --format= ${hash}`).split("\n").filter(Boolean).map((r) => { const [a, d, f] = r.split("\t"); return { f, a: +a || 0, d: +d || 0 }; }).filter((x) => !/^(AGENTS\.md|CLAUDE|\.agents\/|\.env)/.test(x.f));
  return { hash, date, author, agent, subject: hide(subject), files };
});
let issues = [];
try { issues = JSON.parse(sh(`gh issue list --state open --limit 100 --json number,title,labels,assignees,updatedAt`) || "[]").map((i) => ({ n: i.number, title: i.title, labels: i.labels.map((x) => x.name), assignees: i.assignees.map((x) => x.login), updated: i.updatedAt })); } catch {}
const lanes = {};
for (const c of commits) for (const x of c.files) { const k = x.f.split("/")[0]; lanes[k] = (lanes[k] || 0) + x.a + x.d; }
const now = new Date();
const kst = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(11, 16);
const sched = JSON.parse(fs.readFileSync(new URL("./schedule.json", import.meta.url), "utf8"));
const at = (s) => new Date(s.replace(" ", "T") + ":00+09:00");
const phase = now >= at(sched.freeze) ? "동결" : now >= at(sched.finalize) ? "제출물 마무리" : now >= at(sched.noFeature) ? "버그만 수정" : "개발";
const facts = {
  generatedAt: now.toISOString(), kst, phase,
  head: commits[0]?.hash || null,
  minutesSinceLastCommit: commits[0] ? Math.round((now - new Date(commits[0].date)) / 60000) : null,
  open: issues.filter((i) => !i.labels.includes("claimed") && !i.labels.includes("blocked")),
  claimed: issues.filter((i) => i.labels.includes("claimed")),
  blocked: issues.filter((i) => i.labels.includes("blocked")),
  probeFailures: issues.filter((i) => i.labels.includes("auto-probe")),
  lanes, commits,
};
// 모델 요약: 새 커밋이 있고 상한 안일 때만
const day = now.toISOString().slice(0, 10);
let calls = prev.llm?.day === day ? prev.llm.calls : 0;
let summary = prev.summary || "";
const cap = +(process.env.BRIEF_DAILY_CAP || 200);
if (process.env.GEMINI_API_KEY && facts.head && facts.head !== prev.head && calls < cap) {
  const model = process.env.BRIEF_MODEL || "gemini-flash-lite-latest";
  const prompt = `해커톤 팀의 에이전트 협업 상황입니다. 아래 사실만 근거로 다섯 줄 이내 한국어로 요약하세요. 1줄: 지금 단계와 진행률. 2줄: 최근에 끝난 것. 3줄: 지금 누가 무엇을 맡았는지. 4줄: 막힌 것과 실패한 점검. 5줄: 다음에 맡으면 좋은 이슈 번호. 사실에 없는 내용은 쓰지 마세요.\n${JSON.stringify({ phase, kst, open: facts.open.map((i) => [i.n, i.title, i.labels]), claimed: facts.claimed.map((i) => [i.n, i.title, i.assignees]), blocked: facts.blocked.map((i) => [i.n, i.title]), probe: facts.probeFailures.map((i) => i.title), recent: commits.slice(0, 8).map((c) => `${c.agent}: ${c.subject}`) })}`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
    const j = await r.json(); calls++;
    summary = hide(j.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || summary);
  } catch {}
}
if (!summary || facts.head !== prev.head) summary = summary || `단계 ${phase}, 열린 이슈 ${facts.open.length}개, 진행 중 ${facts.claimed.length}개, 막힘 ${facts.blocked.length}개.`;
const out = { ...facts, summary, llm: { day, calls, cap } };
fs.writeFileSync(`${OUT}/briefing.json`, JSON.stringify(out, null, 1));
fs.writeFileSync(`${OUT}/BRIEFING.md`, `# 브리핑 (${kst} KST, 단계: ${phase})\n\n${summary}\n\n- 열린 이슈: ${facts.open.map((i) => "#" + i.n).join(" ") || "없음"}\n- 진행 중: ${facts.claimed.map((i) => `#${i.n}(${i.assignees.join(",")})`).join(" ") || "없음"}\n- 막힘: ${facts.blocked.map((i) => "#" + i.n).join(" ") || "없음"}\n- 배포 점검 실패: ${facts.probeFailures.map((i) => "#" + i.n).join(" ") || "없음"}\n- 마지막 커밋: ${facts.minutesSinceLastCommit ?? "?"}분 전 ${commits[0]?.subject || ""}\n`);
console.log(`briefing: ${phase}, 커밋 ${commits.length}, 열린 ${facts.open.length}, 모델 호출 오늘 ${calls}/${cap}`);
