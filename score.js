// 점검 규칙 — 점수 · 저장 조건 · CSV. 화면(app.js)과 시험이 같은 함수를 쓴다.
const SC = (() => {
  const RESULTS = ["적합", "부적합", "해당없음"];

  // 사진필수 항목은 «부적합»일 때만 사진을 요구한다. 적합에도 요구하려면 여기만 바꾼다.
  const needsPhoto = (item, r) => item.photo && r === "부적합";

  // 점수 = 적합 배점 ÷ (적합 + 부적합 배점) × 100. 해당없음은 빼고 계산
  function score(items, results) {
    let got = 0, max = 0, pass = 0, fail = 0, na = 0, photos = 0;
    const critical = [], failed = [];
    for (const it of items) {
      const x = results[it.code]; if (!x || !x.r) continue;
      photos += (x.photos || []).length;
      if (x.r === "해당없음") { na++; continue; }
      max += it.points;
      if (x.r === "적합") { got += it.points; pass++; }
      else { fail++; failed.push(it.code); if (it.critical) critical.push(it.code); }
    }
    return { score: max ? Math.round((got / max) * 1000) / 10 : null, got, max, pass, fail, na, answered: pass + fail + na, critical, failed, photos };
  }

  // 저장을 막는 이유 목록 — 비어 있으면 저장 가능
  function problems(D, rec) {
    const out = [];
    if (!rec.inspector || !rec.inspector.trim()) out.push({ field: "inspector", msg: "점검자 이름을 적어 주세요" });
    if (!D.stores.some((s) => s.code === rec.storeCode)) out.push({ field: "store", msg: "매장 목록에서 매장을 골라 주세요" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.date || "")) out.push({ field: "date", msg: "점검일을 골라 주세요" });
    const left = D.items.filter((it) => !(rec.results[it.code] && rec.results[it.code].r));
    if (left.length) out.push({ code: left[0].code, msg: `아직 누르지 않은 항목 ${left.length}개` });
    for (const it of D.items) {
      const x = rec.results[it.code];
      if (x && needsPhoto(it, x.r) && !(x.photos || []).length) out.push({ code: it.code, msg: `사진 필요: ${it.name}` });
    }
    return out;
  }

  const COLS = ["점검ID", "점검일", "매장코드", "매장명", "권역", "점검자", "항목코드", "영역", "점검항목", "배점", "결과", "메모", "사진수"];
  const SUM_COLS = ["점검ID", "점검일", "매장코드", "매장명", "권역", "점검자", "점수", "획득배점", "평가배점", "적합", "부적합", "해당없음", "중대부적합", "중대부적합항목", "사진수"];

  // 지난 분기 파일과 같은 방식: UTF-8(BOM) · CRLF · 필요할 때만 따옴표
  const q = (v) => { const s = String(v == null ? "" : v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const toCsv = (rows) => "\uFEFF" + rows.map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
  const clean = (s) => String(s || "").replace(/\s*[\r\n]+\s*/g, " ").trim();

  function inRange(recs, from, to) {
    return recs.filter((r) => !r.sample && (!from || r.date >= from) && (!to || r.date <= to))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  // 항목별 CSV — 점검 1건이 36행, 점검ID → 항목코드 순(지난 분기 파일과 같은 정렬)
  function itemCsv(D, recs) {
    const byCode = [...D.items].sort((a, b) => (a.code < b.code ? -1 : 1));
    const rows = [COLS];
    for (const r of recs) for (const it of byCode) {
      const x = r.results[it.code] || {};
      rows.push([r.id, r.date, r.storeCode, r.storeName, r.region, r.inspector, it.code, it.area, it.name, it.points, x.r || "", clean(x.memo), (x.photos || []).length]);
    }
    return toCsv(rows);
  }

  function summaryCsv(D, recs) {
    const rows = [SUM_COLS];
    for (const r of recs) {
      const s = score(D.items, r.results);
      const crit = s.critical.map((c) => D.items.find((i) => i.code === c).name).join(" / ");
      rows.push([r.id, r.date, r.storeCode, r.storeName, r.region, r.inspector, s.score == null ? "" : s.score.toFixed(1), s.got, s.max, s.pass, s.fail, s.na, s.critical.length, crit, s.photos]);
    }
    return toCsv(rows);
  }

  // 점검ID = IN-YYYYMMDD-매장번호. 같은 날 같은 매장을 또 점검하면 -2, -3을 붙인다
  function makeId(date, storeCode, taken) {
    const base = `IN-${date.replace(/-/g, "")}-${storeCode.replace(/^\D+-?/, "")}`;
    let id = base, n = 2;
    while (taken.has(id)) id = `${base}-${n++}`;
    return id;
  }

  return { RESULTS, needsPhoto, score, problems, itemCsv, summaryCsv, inRange, makeId, COLS, SUM_COLS };
})();
if (typeof module !== "undefined") module.exports = SC;
