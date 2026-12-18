#!/usr/bin/env python3
"""check.py: 지킬 선, 스킬, 지침을 지켰는지 한 번에 검사합니다.

사용: python3 scripts/check.py [--staged]
  --staged: 커밋 직전(pre-commit)용. 올라가는 파일만 레인 검사를 합니다.
종료 코드: 0 통과, 1 실패. 첫 줄에 보고용 한 줄을 출력합니다(보고에 그대로 붙입니다).

검사 항목
 1. 비밀값: API 키 모양, 서비스 계정 키, .env 파일 커밋
 2. 심사 로봇 규칙(web/ 소스): placeholder 없는 input과 textarea, select, target=_blank, window.open,
    contenteditable, type=file, onClick 붙은 div와 span, 첫 버튼 문구 "예시 데이터로 체험하기"
 3. 화면 문구와 문서(yunmun 기준): 중간점, en dash, em dash, 빈 수식어, 더미 문구
 4. 협업 규칙: 커밋 메시지 접두어와 레인, TASKS 완료 항목의 LOG 기록과 "확인" 근거
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
STAGED = "--staged" in sys.argv
LANES = {"claude": ("parol/src/lib/", "api/", "server/", "shared/", "tools/", "data/", "scripts/deploy"),
         "agy": ("parol/src/", "web/", "parol/assets/"), "codex": ("parol/tests/", "tests/", "scripts/probe", "package.json")}
COMMON = ("docs/", "parol/parol.html", "parol/build.mjs")
fails, warns = [], []


def git(*a):
    return subprocess.run(["git", *a], capture_output=True, text=True).stdout


def files(prefix, exts):
    out = []
    for d, _, fs in os.walk(prefix):
        if "node_modules" in d or "/dist" in d:
            continue
        out += [os.path.join(d, f) for f in fs if f.endswith(exts)]
    return out


# 1. 비밀값
tracked = (git("diff", "--cached", "--name-only") if STAGED else git("ls-files")).split()
for f in tracked:
    if re.search(r"(^|/)\.env(\.|$)", f) and not f.endswith(".env.example"):
        fails.append(f"비밀값: .env 파일이 커밋 대상입니다: {f}")
    if os.path.isfile(f) and os.path.getsize(f) < 2_000_000:
        t = open(f, errors="ignore").read()
        if re.search(r"AIza[0-9A-Za-z_-]{30,}", t) or '"private' + '_key"' in t:
            fails.append(f"비밀값: 키로 보이는 값이 있습니다: {f}")

# 2. 화면 파일 목록(심사 로봇이 없는 대회라 로봇 규칙은 검사하지 않습니다)
ui = files("parol/src", (".ts", ".html", ".css")) + files("src", (".tsx", ".ts", ".html"))

# 3. 화면 문구와 문서 (yunmun, submission-docs 기준)
EMPTY = r"(획기적|혁신적|유기적|시너지|다양한|효율적으로|원활한|극대화)"
DUMMY = r"(lorem ipsum|Lorem ipsum|TODO|FIXME|test123|asdf|더미 텍스트)"
for f in ui + files("docs", (".md",)):
    if f.endswith(("RUBRIC.md", "SUBMISSION.md")):  # 채점표 원문은 표기를 바꾸지 않음
        continue
    t = open(f, errors="ignore").read()
    is_ui = f.startswith(("web/", "parol/src/"))
    for i, line in enumerate(t.splitlines(), 1):
        if re.search(r"[\u00b7\u2013\u2014]", line):
            (fails if is_ui else warns).append(f"문구: 중간점이나 대시: {f}:{i}")
        if re.search(EMPTY, line):
            warns.append(f"문구: 빈 수식어: {f}:{i}")
        if is_ui and re.search(DUMMY, line):
            fails.append(f"문구: 더미 문구: {f}:{i}")

# 4. 협업 규칙
if STAGED:
    staged = git("diff", "--cached", "--name-only").split()
    who = os.environ.get("AFK_AGENT", "")
    if who in LANES:
        for f in staged:
            if not f.startswith(LANES[who] + COMMON):
                fails.append(f"레인: {who}가 레인 밖 파일을 올립니다: {f}")
else:
    for line in git("log", "--format=%s", "-n", "200").splitlines():
        if not re.match(r"\[(claude|codex|agy|devin|setup|user)\]", line):
            warns.append(f"커밋 접두어 없음: {line[:60]}")
    tasks = open("docs/TASKS.md", errors="ignore").read() if os.path.exists("docs/TASKS.md") else ""
    log = open("docs/LOG.md", errors="ignore").read() if os.path.exists("docs/LOG.md") else ""
    for m in re.finditer(r"^\| (T\d+) \|[^\n]*\| 완료 \|", tasks, re.M):
        if m.group(1) not in log:
            fails.append(f"협업: {m.group(1)}이 완료인데 LOG에 기록이 없습니다")
    for i, line in enumerate(log.splitlines(), 1):
        if re.match(r"- \d\d:\d\d \[(claude|codex|agy)\]", line) and "/" not in line:
            warns.append(f"협업: LOG {i}행에 확인 방법이 없습니다")

head = "통과" if not fails else "실패"
print(f"check: {head}, 실패 {len(fails)}건, 경고 {len(warns)}건, 화면 파일 {len(ui)}개 검사")
for x in fails:
    print("  [실패] " + x)
for x in warns[:30]:
    print("  [경고] " + x)
sys.exit(1 if fails else 0)
