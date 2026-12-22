// 예시 데이터 — 빈 앱에서도 기록 · 현황 화면을 바로 확인하려고 넣는 지어낸 점검.
// sample: true 로 표시되어 목록에 «예시»가 붙고, CSV 내보내기에서는 빠진다. «예시 데이터 지우기»로 한 번에 지운다.
const SAMPLE = (() => {
  const MEMO = {
    "식품위생": ["위생모 미착용 1명", "종이타월 소진", "도마 색상 혼용", "세척 기록 2일 공란"],
    "보관 · 유통기한": ["개봉 소스류 라벨 없음", "냉장고 7.2℃", "냉동고 -14℃, 성에 과다", "유통기한 지난 우유 1팩", "바닥에 식자재 박스 적재"],
    "시설 · 설비": ["제빙기 내부 물때", "후드 필터 기름때", "배수구 냄새", "조명 1개 꺼짐"],
    "안전": ["비상구 앞 박스 적치", "소화기 점검표 지난달", "미끄럼 주의 표시 없음", "응급 키트 소독약 없음"],
    "고객 서비스": ["가격표 2개 불일치", "알레르기 안내판 없음", "명찰 미착용 1명", "테이블 정리 지연"],
  };
  // 매번 같은 예시가 나오도록 고정 난수
  function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

  function make(D, today) {
    const R = rng(20261222);
    const stores = [...D.stores].sort(() => R() - 0.5).slice(0, 40);
    const recs = [], taken = new Set();
    stores.forEach((st, k) => {
      const d = new Date(today); d.setDate(d.getDate() - Math.floor((k / 40) * 56) - 1);   // 최근 8주에 고르게
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const weak = 0.04 + R() * 0.14;   // 매장마다 부적합 확률이 다르게
      const results = {};
      for (const it of D.items) {
        const u = R();
        let r = u < 0.006 ? "해당없음" : u < 0.006 + weak * (it.critical ? 0.7 : 1) ? "부적합" : "적합";
        const x = { r, memo: "", photos: [] };
        if (r === "부적합") {
          const m = MEMO[it.area] || ["확인 필요"]; x.memo = m[Math.floor(R() * m.length)];
          if (it.photo || R() < 0.3) x.photos = ["sample"];
        }
        results[it.code] = x;
      }
      const id = SC.makeId(date, st.code, taken); taken.add(id);
      recs.push({ id, date, storeCode: st.code, storeName: st.name, region: st.region, inspector: st.sv, results, savedAt: d.getTime(), sample: true });
    });
    return recs;
  }

  // 예시 사진 자리 — 실제 사진 대신 «예시 사진»이라고 적힌 그림
  const PHOTO = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#E9EEF0"/>' +
    '<path d="M0 240 L110 120 L170 180 L220 140 L320 240Z" fill="#C9D3D7"/><circle cx="250" cy="70" r="22" fill="#C9D3D7"/>' +
    '<text x="160" y="128" font-size="28" text-anchor="middle" fill="#5B6B72" font-family="sans-serif" font-weight="700">예시 사진</text></svg>');

  return { make, PHOTO };
})();
