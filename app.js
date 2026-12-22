// 누리담 매장 점검 — 화면 동작. 규칙은 score.js, 저장은 db.js.
const D = window.SC_DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = CH.esc;
const AREAS = [...new Set(D.items.map((i) => i.area))];
const ITEM = Object.fromEntries(D.items.map((i) => [i.code, i]));
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => ymd(new Date());

let draft = null;          // 작성 중인 점검
let records = [];          // 저장된 점검(예시 포함)
const urls = new Map();    // 사진 Blob → 미리보기 주소

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2600); }
const photoSrc = (p) => (p === "sample" ? SAMPLE.PHOTO : (urls.get(p) || (urls.set(p, URL.createObjectURL(p)), urls.get(p))));

/* ───────── 점검 화면 ───────── */
const blank = (inspector = "") => ({ inspector, date: today(), storeCode: "", results: {} });

async function saveDraft() { await DB.set("draft", draft); }

function renderForm() {
  $("#f-inspector").value = draft.inspector;
  $("#f-date").value = draft.date;
  renderStorePicked();
  $("#areas").innerHTML = AREAS.map((a) => {
    const its = D.items.filter((i) => i.area === a);
    return `<div class="area" data-area="${esc(a)}"><h3>${esc(a)} <small>${its.length}개 · ${its.reduce((s, i) => s + i.points, 0)}점</small></h3>${its.map(itemHtml).join("")}</div>`;
  }).join("");
  refreshStatus();
}

function itemHtml(it) {
  const x = draft.results[it.code] || {};
  const extra = x.r === "부적합" ? `<div class="extra">
      <textarea data-memo="${it.code}" placeholder="메모 (무엇이 · 얼마나 · 조치)">${esc(x.memo || "")}</textarea>
      <div class="photos">${(x.photos || []).map((p, k) => `<div class="ph"><img src="${photoSrc(p)}" alt="사진 ${k + 1}"><button data-delph="${it.code}" data-k="${k}" aria-label="사진 지우기">×</button></div>`).join("")}
        <label class="addph">＋ 사진<input type="file" accept="image/*" capture="environment" data-photo="${it.code}"></label></div>
      ${SC.needsPhoto(it, x.r) && !(x.photos || []).length ? `<div class="need">사진필수 항목입니다. 사진이 없으면 저장되지 않습니다.</div>` : ""}
    </div>` : "";
  return `<div class="item ${x.r === "부적합" ? "flag" : ""}" id="it-${it.code}">
    <div class="name">${esc(it.name)}${it.critical ? '<span class="badge b-crit">중대</span>' : ""}${it.photo ? '<span class="badge b-photo">사진필수</span>' : ""}</div>
    <div class="meta">${esc(it.method)} · 배점 ${it.points}</div>
    <div class="choice">${SC.RESULTS.map((r) => `<button data-code="${it.code}" data-r="${r}" class="${x.r === r ? "on" : ""}">${r}</button>`).join("")}</div>
    ${extra}</div>`;
}

function rerenderItem(code) { $(`#it-${code}`).outerHTML = itemHtml(ITEM[code]); refreshStatus(); }

function refreshStatus() {
  const s = SC.score(D.items, draft.results);
  $("#prog").innerHTML = `<b>${s.answered}</b>/${D.items.length} 항목`;
  $("#prog-bar").style.width = (s.answered / D.items.length) * 100 + "%";
  $("#live-score").innerHTML = s.score == null ? "점수 —" : `점수 <b>${s.score.toFixed(1)}</b>`;
  $("#live-crit").textContent = s.critical.length ? `중대 부적합 ${s.critical.length}` : "";
  $("#problems").hidden = true;
}

function renderStorePicked() {
  const st = D.stores.find((s) => s.code === draft.storeCode);
  $("#store-picked").hidden = !st; $("#f-store-q").hidden = !!st; $("#store-hits").hidden = true;
  if (st) $("#store-picked").innerHTML = `<div><b>${esc(st.name)}</b><small>${st.code} · ${esc(st.region)} · ${st.type} · 담당SV ${esc(st.sv)}</small></div><button id="store-change">바꾸기</button>`;
}

function searchStores(q) {
  const k = q.replace(/\s+/g, "").toLowerCase();
  if (!k) return [];
  return D.stores.filter((s) => (s.name + s.code + s.region).replace(/\s+/g, "").toLowerCase().includes(k)).slice(0, 30);
}

$("#f-store-q").addEventListener("input", (e) => {
  const hits = searchStores(e.target.value), ul = $("#store-hits");
  ul.hidden = !e.target.value.trim();
  ul.innerHTML = hits.length ? hits.map((s) => `<li><button data-store="${s.code}">${esc(s.name)}<small>${s.code} · ${esc(s.region)}</small></button></li>`).join("") : `<li class="none">목록에 없는 매장입니다. 매장명이나 코드를 확인해 주세요.</li>`;
});
$(".form").addEventListener("click", (e) => {
  const b = e.target.closest("[data-store]");
  if (b) { draft.storeCode = b.dataset.store; $("#f-store-q").value = ""; $("#f-store-q").classList.remove("err"); renderStorePicked(); saveDraft(); }
  if (e.target.id === "store-change") { draft.storeCode = ""; renderStorePicked(); $("#f-store-q").focus(); saveDraft(); }
});
$("#f-inspector").addEventListener("input", (e) => { draft.inspector = e.target.value; e.target.classList.remove("err"); saveDraft(); DB.set("inspector", e.target.value.trim()); });
$("#f-date").addEventListener("change", (e) => { draft.date = e.target.value; saveDraft(); });

$("#areas").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-r]");
  if (b) {
    const code = b.dataset.code, prev = draft.results[code] || { memo: "", photos: [] };
    draft.results[code] = { ...prev, r: b.dataset.r };
    rerenderItem(code); saveDraft(); return;
  }
  const d = e.target.closest("button[data-delph]");
  if (d) { const x = draft.results[d.dataset.delph]; x.photos.splice(Number(d.dataset.k), 1); rerenderItem(d.dataset.delph); saveDraft(); return; }
  const img = e.target.closest(".ph img");
  if (img) openDialog(`<img class="big-photo" src="${img.src}" alt="">`);
});
$("#areas").addEventListener("input", (e) => {
  const code = e.target.dataset.memo; if (!code) return;
  draft.results[code].memo = e.target.value; saveDraft();
});
$("#areas").addEventListener("change", async (e) => {
  const code = e.target.dataset.photo; if (!code || !e.target.files.length) return;
  const x = draft.results[code];
  for (const f of e.target.files) { try { x.photos.push(await shrink(f)); } catch { toast("사진을 읽지 못했습니다. 다른 사진으로 해 보세요."); } }
  rerenderItem(code); saveDraft();
});

// 사진을 긴 변 1280px JPEG로 줄여 휴대폰 저장 공간을 아낀다
function shrink(file) {
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob((b) => (b ? ok(b) : no(new Error("변환 실패"))), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error("이미지 아님")); };
    img.src = u;
  });
}

$("#btn-save").addEventListener("click", async () => {
  draft.inspector = draft.inspector.trim();
  const probs = SC.problems(D, draft);
  $$(".err").forEach((x) => x.classList.remove("err"));
  if (probs.length) {
    const ul = $("#problems"); ul.hidden = false;
    ul.innerHTML = probs.slice(0, 8).map((p) => `<li>${p.code ? `<a href="#it-${p.code}">${esc(p.msg)}</a>` : esc(p.msg)}</li>`).join("") + (probs.length > 8 ? `<li>외 ${probs.length - 8}건</li>` : "");
    const f = probs[0];
    if (f.field === "inspector") { $("#f-inspector").classList.add("err"); $("#f-inspector").scrollIntoView({ block: "center" }); }
    else if (f.field === "store") { $("#f-store-q").classList.add("err"); $("#f-store-q").scrollIntoView({ block: "center" }); }
    else if (f.code) $(`#it-${f.code}`).scrollIntoView({ block: "center" });
    toast("저장하지 못했습니다 — 빨간 목록을 확인해 주세요");
    return;
  }
  const st = D.stores.find((s) => s.code === draft.storeCode);
  const id = SC.makeId(draft.date, st.code, new Set(records.map((r) => r.id)));
  const rec = { id, date: draft.date, storeCode: st.code, storeName: st.name, region: st.region, inspector: draft.inspector, results: draft.results, savedAt: Date.now(), sample: false };
  await DB.put(rec); records.push(rec);
  const s = SC.score(D.items, rec.results);
  draft = blank(draft.inspector); await saveDraft(); renderForm(); window.scrollTo(0, 0);
  openDialog(`<h2>저장했습니다</h2><p><b>${esc(st.name)}</b> · ${rec.date}<br>점수 <b style="font-size:22px">${s.score == null ? "—" : s.score.toFixed(1)}</b> · 부적합 ${s.fail}건${s.critical.length ? ` · <b style="color:var(--bad)">중대 부적합 ${s.critical.length}건</b>` : ""} · 사진 ${s.photos}장</p><p class="hint">점검ID ${id}. 기록 탭에서 다시 볼 수 있습니다.</p>`);
});
$("#btn-reset").addEventListener("click", async () => {
  const s = SC.score(D.items, draft.results);
  if (s.answered && !confirm("작성 중인 내용을 지우고 새 점검을 시작할까요?")) return;
  draft = blank(draft.inspector); await saveDraft(); renderForm(); window.scrollTo(0, 0);
});

/* ───────── 기록 ───────── */
function renderRecords() {
  const el = $("#records");
  const hasSample = records.some((r) => r.sample);
  const bar = sampleBar(hasSample);
  if (!records.length) { el.innerHTML = bar + `<div class="empty">아직 저장한 점검이 없습니다.</div>`; return; }
  const sorted = [...records].sort((a, b) => (b.date + b.savedAt > a.date + a.savedAt ? 1 : -1));
  let html = bar, day = "";
  for (const r of sorted) {
    if (r.date !== day) { day = r.date; html += `<div class="day">${day} (${"일월화수목금토"[new Date(day + "T00:00").getDay()]})</div>`; }
    const s = SC.score(D.items, r.results);
    html += `<button class="rec" data-id="${r.id}"><div><b>${esc(r.storeName)}</b>${r.sample ? '<span class="badge b-sample">예시</span>' : ""}<small>${esc(r.inspector)} · 부적합 ${s.fail}건 · 사진 ${s.photos}장</small></div>
      <div class="sc">${s.score == null ? "—" : s.score.toFixed(1)}${s.critical.length ? `<small>중대 ${s.critical.length}</small>` : ""}</div></button>`;
  }
  el.innerHTML = html;
}

function sampleBar(hasSample) {
  if (hasSample) return `<div class="sample-bar"><span>예시 데이터가 들어 있습니다. 실제로 쓰기 전에 지우세요. 실제 기록은 지워지지 않습니다.</span><button class="danger big" data-sample="clear">예시 데이터 지우기</button></div>`;
  const why = records.length < 5 ? "기록이 적어 차트가 비어 보입니다." : "차트 확인용으로";
  return `<div class="sample-bar"><span>${why} 최근 8주 · 매장 40곳 예시를 넣어 볼 수 있습니다(«예시» 표시 · CSV에서 빠짐).</span><button class="big" data-sample="add">예시 데이터 넣기</button></div>`;
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-sample]"); if (!b) return;
  if (b.dataset.sample === "add") {
    const recs = SAMPLE.make(D, new Date()); await DB.putMany(recs); records.push(...recs); toast(`예시 점검 ${recs.length}건을 넣었습니다`);
  } else {
    if (!confirm("예시 데이터를 모두 지울까요? 실제 점검 기록은 그대로 둡니다.")) return;
    const ids = records.filter((r) => r.sample).map((r) => r.id); await DB.delMany(ids);
    records = records.filter((r) => !r.sample); toast(`예시 ${ids.length}건을 지웠습니다`);
  }
  renderRecords(); renderStats(); renderExport();
});

$("#records").addEventListener("click", (e) => {
  const b = e.target.closest(".rec"); if (!b) return;
  const r = records.find((x) => x.id === b.dataset.id), s = SC.score(D.items, r.results);
  let html = `<h2 style="margin:0">${esc(r.storeName)}${r.sample ? ' <span class="badge b-sample">예시</span>' : ""}</h2>
    <p class="hint">${r.date} · ${esc(r.inspector)} · ${r.id}</p>
    <p>점수 <b style="font-size:22px">${s.score == null ? "—" : s.score.toFixed(1)}</b> (${s.got}/${s.max}점) · 적합 ${s.pass} · 부적합 ${s.fail} · 해당없음 ${s.na}${s.critical.length ? `<br><b style="color:var(--bad)">중대 부적합: ${s.critical.map((c) => esc(ITEM[c].name)).join(", ")}</b>` : ""}</p>`;
  for (const a of AREAS) {
    html += `<h3 style="margin:14px 0 2px;font-size:14px">${esc(a)}</h3>`;
    for (const it of D.items.filter((i) => i.area === a)) {
      const x = r.results[it.code] || {};
      html += `<div class="dres"><div>${esc(it.name)}${it.critical ? '<span class="badge b-crit">중대</span>' : ""}${x.memo ? `<small>${esc(x.memo)}</small>` : ""}
        ${(x.photos || []).length ? `<div class="dphotos">${x.photos.map((p) => `<img src="${photoSrc(p)}" alt="사진">`).join("")}</div>` : ""}</div>
        <div class="r ${x.r === "부적합" ? "fail" : x.r === "해당없음" ? "na" : ""}">${x.r || "—"}</div></div>`;
    }
  }
  html += `<button class="big danger" data-del="${r.id}">이 점검 삭제</button>`;
  openDialog(html);
});

function openDialog(html) { $("#dlg-body").innerHTML = html; const d = $("#dlg"); if (!d.open) d.showModal(); d.scrollTop = 0; }
$("#dlg").addEventListener("click", async (e) => {
  const img = e.target.closest(".dphotos img");
  if (img) { openDialog(`<img class="big-photo" src="${img.src}" alt="">`); return; }
  const del = e.target.closest("[data-del]");
  if (del) {
    if (!confirm("이 점검을 삭제할까요? 되돌릴 수 없습니다.")) return;
    await DB.del(del.dataset.del); records = records.filter((r) => r.id !== del.dataset.del);
    $("#dlg").close(); renderRecords(); renderStats(); renderExport(); toast("삭제했습니다");
  }
});

/* ───────── 현황 ───────── */
let period = 28;
$("#period").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-p]"); if (!b) return;
  period = Number(b.dataset.p); $$("#period button").forEach((x) => x.classList.toggle("on", x === b)); renderStats();
});

function inPeriod(days) {
  if (!days) return records;
  const from = new Date(); from.setDate(from.getDate() - days + 1);
  const f = ymd(from); return records.filter((r) => r.date >= f && r.date <= today());
}

function stats(recs, days) {
  let pass = 0, fail = 0, sum = 0, n = 0;
  const critStores = new Set(), area = {}, item = {};
  AREAS.forEach((a) => (area[a] = { pass: 0, fail: 0 }));
  for (const r of recs) {
    const s = SC.score(D.items, r.results);
    if (s.score != null) { sum += s.score; n++; }
    pass += s.pass; fail += s.fail;
    if (s.critical.length) critStores.add(r.storeCode);
    for (const it of D.items) {
      const x = r.results[it.code]; if (!x) continue;
      if (x.r === "적합") area[it.area].pass++;
      if (x.r === "부적합") { area[it.area].fail++; item[it.code] = (item[it.code] || 0) + 1; }
    }
  }
  // 주별: 오늘부터 7일씩 거슬러. 전체면 가장 오래된 점검까지
  const oldest = recs.length ? recs.reduce((m, r) => (r.date < m ? r.date : m), today()) : today();
  const span = days || Math.max(7, Math.round((new Date(today()) - new Date(oldest)) / 864e5) + 1);
  const weeks = Math.min(26, Math.ceil(span / 7));
  const wk = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = new Date(); end.setDate(end.getDate() - w * 7); const start = new Date(end); start.setDate(start.getDate() - 6);
    const a = ymd(start), b = ymd(end), rs = recs.filter((r) => r.date >= a && r.date <= b);
    const sc = rs.map((r) => SC.score(D.items, r.results).score).filter((v) => v != null);
    wk.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, from: a, to: b, n: rs.length, value: sc.length ? sc.reduce((x, y) => x + y, 0) / sc.length : null });
  }
  return { count: recs.length, avg: n ? sum / n : null, failRate: pass + fail ? fail / (pass + fail) : null, critStores: critStores.size, area, item, wk };
}

function renderStats() {
  const el = $("#stats");
  const recs = inPeriod(period), S = stats(recs, period);
  const pct = (v) => (v == null ? "—" : (v * 100).toFixed(1));
  let html = sampleBar(records.some((r) => r.sample));
  html += `<div class="kpis">
    <div class="kpi"><small>점검 수</small><b>${S.count}<i>건</i></b></div>
    <div class="kpi"><small>평균 점수</small><b>${S.avg == null ? "—" : S.avg.toFixed(1)}<i>점</i></b></div>
    <div class="kpi"><small>부적합률 (건수 기준)</small><b>${pct(S.failRate)}<i>%</i></b></div>
    <div class="kpi"><small>중대 부적합 매장</small><b>${S.critStores}<i>곳</i></b></div></div>`;
  if (!S.count) { el.innerHTML = html + `<div class="empty">이 기간에는 점검이 없습니다.</div>`; return; }
  const ar = AREAS.map((a) => { const x = S.area[a], t = x.pass + x.fail; return { label: a, value: t ? x.fail / t : 0, text: t ? (x.fail / t * 100).toFixed(1) + "%" : "—", tip: `${a}: 부적합 ${x.fail}건 / 판정 ${t}건 = ${t ? (x.fail / t * 100).toFixed(1) : "—"}%`, f: x.fail, t }; });
  const top = Object.entries(S.item).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5)
    .map(([c, n]) => ({ label: ITEM[c].name, value: n, text: `${n}건`, tip: `${ITEM[c].name} (${ITEM[c].area}${ITEM[c].critical ? " · 중대" : ""}): ${n}건` }));
  const wk = S.wk.map((w) => ({ ...w, tip: `${w.from} ~ ${w.to}: ${w.n ? `평균 ${w.value.toFixed(1)}점 · 점검 ${w.n}건` : "점검 없음"}` }));
  html += `<div class="card chart"><h2>영역별 부적합률<small>부적합 ÷ (적합 + 부적합), 건수 기준</small></h2>${CH.bars(ar, { max: Math.max(0.05, ...ar.map((r) => r.value)) })}<div class="tip"></div>
      ${CH.table(["영역", "부적합", "판정", "부적합률"], ar.map((r) => [r.label, r.f, r.t, r.text]))}</div>
    <div class="card chart"><h2>주별 평균 점수<small>오늘부터 7일씩 · 세로축 아래를 잘라 차이가 보이게</small></h2>${CH.line(wk)}<div class="tip"></div>
      ${CH.table(["주 시작", "점검", "평균 점수"], wk.map((w) => [w.from, w.n, w.value == null ? "—" : w.value.toFixed(1)]))}</div>
    <div class="card chart"><h2>자주 나온 부적합 항목 상위 5개</h2>${top.length ? CH.bars(top, { above: true }) : '<p class="hint">부적합이 없습니다.</p>'}<div class="tip"></div>
      ${CH.table(["항목", "건수"], top.map((t) => [t.label, t.value]))}</div>`;
  el.innerHTML = html;
}
$("#stats").addEventListener("click", (e) => {
  const g = e.target.closest(".hit"); if (!g) return;
  const card = g.closest(".chart"); $(".tip", card).textContent = g.dataset.tip;
});

/* ───────── 내보내기 ───────── */
function exportRecs() { return SC.inRange(records, $("#x-from").value, $("#x-to").value); }
function rangeName() { const f = $("#x-from").value, t = $("#x-to").value, rs = exportRecs();
  const a = f || (rs[0] && rs[0].date) || today(), b = t || (rs.length && rs.reduce((m, r) => (r.date > m ? r.date : m), "")) || today();
  return `${a.replace(/-/g, "")}-${b.replace(/-/g, "")}`; }
function renderExport() {
  const rs = exportRecs(), samples = records.filter((r) => r.sample).length;
  $("#x-count").textContent = `내보낼 점검 ${rs.length}건 (항목별 ${rs.length * D.items.length}행)` + (samples ? ` · 예시 ${samples}건은 빠짐` : "");
  const photos = records.reduce((s, r) => s + SC.score(D.items, r.results).photos, 0);
  $("#x-store").textContent = `저장된 점검 ${records.length}건(예시 ${samples}건 포함) · 사진 ${photos}장`;
  $("#x-items").disabled = $("#x-summary").disabled = !rs.length;
}
["#x-from", "#x-to"].forEach((s) => $(s).addEventListener("change", renderExport));
function download(name, text) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $("#x-msg").textContent = `내려받음: ${name}`;
}
$("#x-items").addEventListener("click", () => download(`점검이력_${rangeName()}.csv`, SC.itemCsv(D, exportRecs())));
$("#x-summary").addEventListener("click", () => download(`점검요약_${rangeName()}.csv`, SC.summaryCsv(D, exportRecs())));
// 휴대폰: 공유 시트로 카카오톡 · 메일에 바로 보내기
const canShareFile = () => { try { return navigator.canShare && navigator.canShare({ files: [new File(["a"], "a.csv", { type: "text/csv" })] }); } catch { return false; } };
if (canShareFile()) $("#x-share").hidden = false;
$("#x-share").addEventListener("click", async () => {
  const name = `점검이력_${rangeName()}.csv`, f = new File([SC.itemCsv(D, exportRecs())], name, { type: "text/csv" });
  try { await navigator.share({ files: [f], title: name }); $("#x-msg").textContent = `공유함: ${name}`; } catch (e) { if (e.name !== "AbortError") $("#x-msg").textContent = "공유하지 못했습니다. «항목별 CSV»로 내려받아 주세요."; }
});

/* ───────── 탭 · 설치 · 오프라인 ───────── */
function showTab(t) {
  $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
  $$(".tab").forEach((s) => (s.hidden = s.id !== "tab-" + t));
  if (t === "records") renderRecords(); if (t === "stats") renderStats(); if (t === "export") renderExport();
  window.scrollTo(0, 0); history.replaceState(null, "", "#" + t);
}
$(".tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (b) showTab(b.dataset.t); });

let installEvt = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("#btn-install").hidden = false; });
$("#btn-install").addEventListener("click", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("#btn-install").hidden = true; });
addEventListener("appinstalled", () => { $("#btn-install").hidden = true; toast("홈 화면에 설치했습니다"); });

async function offlineReady() {
  const el = $("#offline-state");
  if (!("serviceWorker" in navigator)) { el.textContent = "이 브라우저는 오프라인 실행을 지원하지 않습니다"; return; }
  try {
    await navigator.serviceWorker.register("sw.js");
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys(), ok = keys.some((k) => k.startsWith("store-check-"));
    el.textContent = ok ? "✓ 오프라인 준비 완료" : "오프라인 준비 중…"; el.classList.toggle("ok", ok);
    if (!ok) setTimeout(offlineReady, 1500);
    void reg;
  } catch (e) { el.textContent = location.protocol === "file:" ? "파일로 열면 오프라인 기능이 꺼집니다(HTTPS 주소에서 열어 주세요)" : "오프라인 준비 실패: " + e.message; }
}

/* ───────── 시작 ───────── */
(async () => {
  $("#sv-list").innerHTML = [...new Set(D.stores.map((s) => s.sv))].map((n) => `<option value="${esc(n)}">`).join("");
  records = (await DB.all()) || [];
  draft = (await DB.get("draft")) || blank((await DB.get("inspector")) || "");
  renderForm();
  const t = (location.hash || "#check").slice(1);
  showTab(["check", "records", "stats", "export"].includes(t) ? t : "check");
  offlineReady();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
