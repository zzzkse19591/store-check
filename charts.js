// 현황 차트 — 라이브러리 없이 SVG로(오프라인에서도 그려지게). 막대 · 꺾은선 모두 한 가지 색, 값은 글자색으로.
// 막대나 점을 누르면 아래 줄에 값이 나오고, «표로 보기»에 같은 숫자가 있다.
const CH = (() => {
  const C = { mark: "#2F7D5F", grid: "#E3E8E6", axis: "#9AA5A1", ink: "#1C2321", ink2: "#5A6663", surface: "#FFFFFF" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 가로 막대 — rows: [{label, value, text, tip}] , max: 축 끝값
  function bars(rows, { max, width = 340, above = false } = {}) {
    if (above) return barsAbove(rows, { max, width });
    const LW = 118, VW = 54, RH = 30, BH = 12, top = 4;
    const W = width, plot = W - LW - VW, H = top + rows.length * RH + 2;
    const mx = max || Math.max(1e-9, ...rows.map((r) => r.value));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    for (let g = 0; g <= 4; g++) { const x = LW + (plot * g) / 4; s += `<line x1="${x}" x2="${x}" y1="${top}" y2="${H - 2}" stroke="${C.grid}" stroke-width="1"/>`; }
    rows.forEach((r, i) => {
      const y = top + i * RH, w = Math.max(r.value > 0 ? 3 : 0, (plot * r.value) / mx), cy = y + RH / 2;
      const label = r.label.length > 9 ? r.label.slice(0, 8) + "…" : r.label;
      s += `<g class="hit" data-tip="${esc(r.tip)}" style="cursor:pointer">`;
      s += `<rect x="0" y="${y}" width="${W}" height="${RH}" fill="transparent"/>`;
      s += `<text x="${LW - 8}" y="${cy + 4}" text-anchor="end" font-size="12.5" fill="${C.ink}">${esc(label)}</text>`;
      // 막대 끝만 둥글게(시작은 축에 붙임)
      if (w > 0) s += `<path d="M${LW} ${cy - BH / 2} h${Math.max(0, w - 4)} a4 4 0 0 1 4 4 v${BH - 8} a4 4 0 0 1 -4 4 h${-Math.max(0, w - 4)} z" fill="${C.mark}"/>`;
      s += `<text x="${LW + w + 6}" y="${cy + 4}" font-size="12.5" fill="${C.ink}" font-weight="600">${esc(r.text)}</text></g>`;
    });
    s += `<line x1="${LW}" x2="${LW}" y1="${top}" y2="${H - 2}" stroke="${C.axis}" stroke-width="1"/>`;
    return s + "</svg>";
  }

  // 이름이 긴 항목용 — 이름을 막대 위에 한 줄로 다 쓰고, 막대는 축에서 시작
  function barsAbove(rows, { max, width = 340 } = {}) {
    const VW = 44, RH = 44, BH = 12, W = width, plot = W - VW, H = rows.length * RH + 2;
    const mx = max || Math.max(1e-9, ...rows.map((r) => r.value));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    rows.forEach((r, i) => {
      const y = i * RH, w = Math.max(r.value > 0 ? 3 : 0, (plot * r.value) / mx), by = y + 22;
      s += `<g class="hit" data-tip="${esc(r.tip)}" style="cursor:pointer"><rect x="0" y="${y}" width="${W}" height="${RH}" fill="transparent"/>`;
      s += `<text x="0" y="${y + 15}" font-size="12.5" fill="${C.ink}">${esc(r.label)}</text>`;
      if (w > 0) s += `<path d="M0 ${by} h${Math.max(0, w - 4)} a4 4 0 0 1 4 4 v${BH - 8} a4 4 0 0 1 -4 4 h${-Math.max(0, w - 4)} z" fill="${C.mark}"/>`;
      s += `<text x="${w + 6}" y="${by + 10}" font-size="12.5" fill="${C.ink}" font-weight="600">${esc(r.text)}</text></g>`;
    });
    return s + "</svg>";
  }

  // 꺾은선 — pts: [{label, value|null, tip}] . 세로축은 아래쪽을 잘라 차이가 보이게(lo~100)
  function line(pts, { width = 340, height = 190 } = {}) {
    const L = 34, R = 14, T = 12, B = 30, W = width, H = height, pw = W - L - R, ph = H - T - B;
    const vals = pts.map((p) => p.value).filter((v) => v != null);
    const lo = vals.length ? Math.max(0, Math.floor((Math.min(...vals) - 3) / 5) * 5) : 0, hi = 100;
    const X = (i) => L + (pts.length === 1 ? pw / 2 : (pw * i) / (pts.length - 1));
    const Y = (v) => T + ph - ((v - lo) / (hi - lo)) * ph;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    const step = (hi - lo) / 4;
    for (let g = 0; g <= 4; g++) { const v = lo + step * g, y = Y(v); s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${C.grid}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="${C.ink2}">${Math.round(v)}</text>`; }
    // 이어진 구간만 선으로
    let seg = [];
    const flush = () => { if (seg.length > 1) s += `<polyline points="${seg.join(" ")}" fill="none" stroke="${C.mark}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; seg = []; };
    pts.forEach((p, i) => { if (p.value == null) flush(); else seg.push(`${X(i)},${Y(p.value)}`); }); flush();
    const every = Math.ceil(pts.length / 6);
    pts.forEach((p, i) => {
      if (i % every === 0 || i === pts.length - 1) s += `<text x="${X(i)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="${C.ink2}">${esc(p.label)}</text>`;
      if (p.value == null) return;
      s += `<g class="hit" data-tip="${esc(p.tip)}" style="cursor:pointer"><rect x="${X(i) - pw / pts.length / 2}" y="${T}" width="${Math.max(16, pw / pts.length)}" height="${ph}" fill="transparent"/>`;
      s += `<circle cx="${X(i)}" cy="${Y(p.value)}" r="4" fill="${C.mark}" stroke="${C.surface}" stroke-width="2"/></g>`;
    });
    // 마지막 값만 글자로
    const lastI = pts.map((p) => p.value != null).lastIndexOf(true);
    if (lastI >= 0) s += `<text x="${Math.min(X(lastI), W - R - 2)}" y="${Y(pts[lastI].value) - 10}" text-anchor="end" font-size="12" font-weight="700" fill="${C.ink}">${pts[lastI].value.toFixed(1)}</text>`;
    s += `<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" stroke="${C.axis}"/>`;
    return s + "</svg>";
  }

  function table(head, rows) {
    return `<details><summary>표로 보기</summary><table><tr>${head.map((h, i) => `<th class="${i ? "n" : ""}">${esc(h)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((v, i) => `<td class="${i ? "n" : ""}">${esc(v)}</td>`).join("")}</tr>`).join("")}</table></details>`;
  }

  return { bars, line, table, esc };
})();
