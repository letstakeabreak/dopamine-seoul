"""18:00~23:00 KST에 10분 간격으로 서울시 실시간 도시데이터(OA-21285)를 기록합니다. 키 값은 기록하지 않습니다."""
import csv, json, os, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
KST = timezone(timedelta(hours=9))
HERE = os.path.dirname(os.path.abspath(__file__))
ENV = os.path.join(HERE, "..", ".env.local")
AREAS = ["DDP(동대문디자인플라자)", "동대문 관광특구", "동대문역", "광장(전통)시장", "건대입구역", "성수카페거리", "홍대입구역(2호선)", "합정역",
         "신촌·이대역", "익선동", "종로·청계 관광특구", "혜화역", "충정로역", "용리단길", "강남역", "교대역", "양재역", "뚝섬역", "사당역", "가로수길", "창동 신경제 중심지"]
END = datetime(2026, 12, 7, 23, 59, tzinfo=KST)

def key():
    for line in open(ENV, encoding="utf-8"):
        if line.startswith("SEOUL_API_KEY="):
            return line.split("=", 1)[1].strip()

def one(k, area):
    try:
        url = f"http://openapi.seoul.go.kr:8088/{k}/json/citydata/1/5/{urllib.parse.quote(area)}"
        c = json.load(urllib.request.urlopen(url, timeout=30))["CITYDATA"]
        p = c["LIVE_PPLTN_STTS"][0]; s = c.get("LIVE_CMRCL_STTS") or {}
        return [area, c.get("AREA_NM"), p.get("PPLTN_TIME"), p.get("AREA_CONGEST_LVL"), p.get("AREA_PPLTN_MIN"), p.get("AREA_PPLTN_MAX"),
                s.get("AREA_CMRCL_LVL"), s.get("AREA_SH_PAYMENT_CNT"), s.get("CMRCL_TIME"), ""]
    except Exception as e:
        return [area, "", "", "", "", "", "", "", "", type(e).__name__]

while datetime.now(KST) < END:
    now = datetime.now(KST)
    if 18 <= now.hour < 23:
        k = key()
        with ThreadPoolExecutor(4) as ex:
            rows = list(ex.map(lambda a: one(k, a), AREAS))
        path = os.path.join(HERE, "..", "data", "realtime", f"log_{now:%Y%m%d}.csv")
        new = not os.path.exists(path)
        with open(path, "a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if new:
                w.writerow(["수집시각", "요청장소", "응답장소", "인구기준시각", "혼잡도", "인구최소", "인구최대", "상권단계", "결제건수", "상권기준시각", "오류"])
            for r in rows:
                w.writerow([now.strftime("%Y-%m-%d %H:%M")] + r)
    time.sleep(600 - time.time() % 600 + 5)
