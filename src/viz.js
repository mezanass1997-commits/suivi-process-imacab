/* Small SVG charts for the dashboard: horizontal bars (and Pareto), grouped columns, a line with its objective.
   No library. Every name goes in with textContent. Every chart has a tooltip (mouse and keyboard) and a table of its values. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (parent) parent.appendChild(e); return e; };
  const text = (parent, x, y, s, cls, anchor) => { const t = el('text', { x, y, class: cls || 'vz-t', 'text-anchor': anchor || 'start' }, parent); t.textContent = s; return t; };
  const cut = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const num = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('fr-FR');
  /* rounded data end (4px), square at the baseline */
  const hPath = (x0, y, w, h) => { const r = Math.min(4, w / 2, h / 2); return `M${x0},${y}H${x0 + w - r}Q${x0 + w},${y} ${x0 + w},${y + r}V${y + h - r}Q${x0 + w},${y + h} ${x0 + w - r},${y + h}H${x0}Z`; };
  const vPath = (x, yb, w, h) => { const r = Math.min(4, w / 2, h / 2), yt = yb - h; return `M${x},${yb}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + w - r}Q${x + w},${yt} ${x + w},${yt + r}V${yb}Z`; };
  /* clean axis maximum and step */
  const nice = (max, pct) => { if (!(max > 0)) return { max: pct ? 5 : 4, step: pct ? 1 : 1 }; const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p, st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; const s2 = pct ? st : Math.max(1, Math.round(st)); return { max: Math.ceil(max / s2) * s2, step: s2 }; };

  /* one tooltip for the page: value first, then the label */
  const tipBox = () => document.getElementById('vtip');
  function showTip(ev, lines) {
    const t = tipBox(); if (!t) return;
    t.replaceChildren(...lines.map((l, i) => { const d = document.createElement(i ? 'span' : 'b'); d.textContent = l; return d; }));
    t.hidden = false;
    const r = ev.clientX !== undefined && ev.type !== 'focus' ? { x: ev.clientX, y: ev.clientY } : (() => { const b = ev.target.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top }; })();
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.x + 14)) + 'px';
    t.style.top = Math.max(6, r.y - h - 12 < 6 ? r.y + 18 : r.y - h - 12) + 'px';
  }
  const hideTip = () => { const t = tipBox(); if (t) t.hidden = true; };
  function hover(node, lines) {
    node.setAttribute('tabindex', '0'); node.setAttribute('role', 'img'); node.setAttribute('aria-label', lines.join(' · '));
    node.addEventListener('pointermove', e => showTip(e, lines)); node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', e => showTip(e, lines)); node.addEventListener('blur', hideTip);
  }

  /* card: title, subtitle, chart, and its values in a table */
  function card(title, sub) {
    const f = document.createElement('figure'), c = document.createElement('figcaption'), b = document.createElement('b');
    f.className = 'vcard'; b.textContent = title; c.appendChild(b);
    if (sub) { const s = document.createElement('span'); s.textContent = sub; c.appendChild(s); }
    f.appendChild(c); return f;
  }
  function tableView(f, head, rows) {
    const d = document.createElement('details'), s = document.createElement('summary'), t = document.createElement('table'), tr = t.insertRow();
    s.textContent = 'Voir les valeurs'; d.append(s, t);
    head.forEach(h => { const th = document.createElement('th'); th.textContent = h; tr.appendChild(th); });
    rows.forEach(r => { const x = t.insertRow(); r.forEach(v => { x.insertCell().textContent = v; }); });
    f.appendChild(d); return f;
  }

  /* horizontal bars, biggest first. items: { label, value, shown, tip: [..], obj (objective of this bar), over }
     o: { pareto: cumulated % and the 80 % line; objAll: one objective for every bar; unit } */
  function hbars(items, o = {}) {
    const W = o.w || 600, sm = W < 450, LW = sm ? 110 : 190, VW = sm ? 60 : 70, X0 = LW + 8, PW = W - X0 - VW, RH = 28, BH = 16, top = o.objAll ? 22 : 6;
    const H = top + items.length * RH + (o.pareto ? 8 : 4);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.title || '' });
    const max = Math.max(...items.map(i => i.value), o.objAll || 0, ...items.map(i => i.obj || 0)) || 1, sx = v => PW * v / max;
    el('line', { x1: X0, x2: X0, y1: top - 2, y2: top + items.length * RH, class: 'vz-axis' }, svg);
    const tot = items.reduce((a, i) => a + i.value, 0); let cum = 0, cut80 = -1;
    items.forEach((it, k) => {
      const y = top + k * RH + (RH - BH) / 2, w = sx(it.value);
      cum += it.value; const cp = tot ? Math.round(1000 * cum / tot) / 10 : 0;
      if (o.pareto && cut80 < 0 && cp >= 80) cut80 = k;
      text(svg, LW, y + BH / 2 + 4, cut(it.label, sm ? 16 : 29), 'vz-l', 'end');
      if (w > 0) el('path', { d: hPath(X0, y, Math.max(w, 2), BH), class: 'vz-s1' }, svg);
      if (it.obj && !o.objAll) el('line', { x1: X0 + sx(it.obj), x2: X0 + sx(it.obj), y1: y - 4, y2: y + BH + 4, class: 'vz-ref' }, svg);
      /* the value goes after the bar, and after the objective mark when that mark is just behind the bar */
      const xo = it.obj && !o.objAll ? X0 + sx(it.obj) : 0, xv = (xo > X0 + w && xo < X0 + w + 46 ? xo : X0 + w) + 6;
      const v = text(svg, xv, y + BH / 2 + 4, '', 'vz-t');
      if (it.over) { const s = el('tspan', { class: 'vz-crit' }, v); s.textContent = '▲ '; }
      const s2 = el('tspan', {}, v); s2.textContent = it.shown;
      const hit = el('rect', { x: 0, y: top + k * RH, width: W, height: RH, class: 'vz-hit' }, svg);
      hover(hit, [...it.tip, ...(o.pareto ? ['cumul ' + num(cp, 1) + ' %'] : []), ...(it.go ? ['Cliquer pour voir les cas'] : [])]);
      if (it.go) { hit.classList.add('ck'); hit.setAttribute('role', 'link'); hit.addEventListener('click', () => { hideTip(); it.go(); }); hit.addEventListener('keydown', e => { if (e.key === 'Enter') { hideTip(); it.go(); } }); }
    });
    if (o.pareto && cut80 >= 0 && cut80 < items.length - 1) {
      const y = top + (cut80 + 1) * RH;
      el('line', { x1: X0, x2: W - 4, y1: y, y2: y, class: 'vz-ref' }, svg);
      text(svg, W - 4, y - 4, sm ? '80 %' : '80 % des cas au-dessus', 'vz-m', 'end');
    }
    if (o.objAll) {
      const x = X0 + sx(o.objAll);
      el('line', { x1: x, x2: x, y1: top - 4, y2: top + items.length * RH, class: 'vz-ref' }, svg);
      text(svg, x, 12, 'Objectif ' + num(o.objAll, 2) + (o.unit || ''), 'vz-m', 'middle');
    }
    return svg;
  }

  /* grouped columns. series: [{ name, values, cls }] (3 at most, in this order) */
  function cols(labels, series, o = {}) {
    const W = o.w || 600, H = W < 450 ? 220 : 250, L = 34, R = 8, T = 30, B = 26, PW = W - L - R, PH = H - T - B;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.title || '' });
    const n = series.length, max = Math.max(o.dec ? 0.1 : 1, o.obj || 0, ...series.flatMap(s => s.values.map(v => v || 0))), ax = nice(max, !!o.dec), D = o.dec || 0, u = o.unit || '', sy = v => PH * v / ax.max;
    for (let v = 0; v <= ax.max + 1e-9; v += ax.step) { const y = T + PH - sy(v); el('line', { x1: L, x2: W - R, y1: y, y2: y, class: v ? 'vz-grid' : 'vz-axis' }, svg); text(svg, L - 6, y + 4, num(v, D), 'vz-m', 'end'); }
    /* legend: one key per series */
    let lx = L; if (n > 1) series.forEach(s => { el('rect', { x: lx, y: 6, width: 12, height: 12, rx: 3, class: s.cls }, svg); const t = text(svg, lx + 17, 16, s.name, 'vz-t'); lx += 17 + s.name.length * 7 + 18; });
    const gw = PW / labels.length, bw = Math.max(3, Math.min(24, (gw - 10 - (n - 1) * 2) / n)), every = labels.length > (W < 450 ? 5 : 12) ? 2 : 1;
    labels.forEach((lab, i) => {
      const g0 = L + i * gw + (gw - (n * bw + (n - 1) * 2)) / 2;
      series.forEach((s, j) => { const h = sy(s.values[i] || 0); if (h > 0) el('path', { d: vPath(g0 + j * (bw + 2), T + PH, bw, h), class: s.cls }, svg); });
      if (i % every === 0) text(svg, L + i * gw + gw / 2, H - 8, lab, 'vz-m', 'middle');
      const hit = el('rect', { x: L + i * gw, y: T, width: gw, height: PH, class: 'vz-hit' }, svg);
      hover(hit, [(o.long || labels)[i], ...series.map(s => s.name + ' : ' + (s.values[i] == null ? 'pas de donnée' : num(s.values[i], D) + u)), ...(o.sub ? [o.sub[i]] : [])].filter(Boolean));
    });
    if (o.obj) { const y = T + PH - sy(o.obj); el('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'vz-ref' }, svg); text(svg, W - R, y - 5, 'Objectif ' + num(o.obj, 2) + u, 'vz-m', 'end'); }
    return svg;
  }

  /* line of a rate, with the objective as a dashed reference line */
  function line(points, o = {}) {
    const W = o.w || 600, H = W < 450 ? 220 : 250, L = 40, R = W < 450 ? 46 : 70, T = 16, B = 26, PW = W - L - R, PH = H - T - B, u = o.unit || '';
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.title || '' });
    const max = Math.max(...points.map(p => p.value), o.obj || 0) * 1.15, ax = nice(max, true), sy = v => T + PH - PH * v / ax.max;
    const sx = i => L + (points.length === 1 ? PW / 2 : PW * i / (points.length - 1));
    for (let v = 0; v <= ax.max + 1e-9; v += ax.step) { const y = sy(v); el('line', { x1: L, x2: L + PW, y1: y, y2: y, class: v ? 'vz-grid' : 'vz-axis' }, svg); text(svg, L - 6, y + 4, num(v, 1) + u, 'vz-m', 'end'); }
    const every = Math.ceil(points.length / (W < 450 ? 5 : 10));
    points.forEach((p, i) => { if (i % every === 0 || i === points.length - 1) text(svg, sx(i), H - 8, p.label, 'vz-m', 'middle'); });
    if (o.obj) { const y = sy(o.obj); el('line', { x1: L, x2: L + PW, y1: y, y2: y, class: 'vz-ref' }, svg); text(svg, L + 6, y - 6, 'Objectif ' + num(o.obj, 2) + u, 'vz-m'); }
    if (points.length > 1) el('path', { d: points.map((p, i) => (i ? 'L' : 'M') + sx(i) + ',' + sy(p.value)).join(''), class: 'vz-line' }, svg);
    const cross = el('line', { x1: 0, x2: 0, y1: T, y2: T + PH, class: 'vz-cross', visibility: 'hidden' }, svg);
    points.forEach((p, i) => el('circle', { cx: sx(i), cy: sy(p.value), r: 4, class: 'vz-dot' + (o.obj && p.value > o.obj ? ' over' : '') }, svg));
    const last = points[points.length - 1];
    if (last) { const t = text(svg, sx(points.length - 1) + 10, sy(last.value) + 4, num(last.value, 1) + u, 'vz-t'); t.setAttribute('font-weight', '600'); }
    /* crosshair: the nearest day */
    points.forEach((p, i) => {
      const x0 = i ? (sx(i - 1) + sx(i)) / 2 : L, x1 = i < points.length - 1 ? (sx(i) + sx(i + 1)) / 2 : L + PW;
      const hit = el('rect', { x: x0, y: T, width: Math.max(1, x1 - x0), height: PH, class: 'vz-hit' }, svg);
      hover(hit, [num(p.value, 1) + u, p.label, ...(p.sub ? [p.sub] : []), ...(o.obj ? [p.value > o.obj ? '▲ au-dessus de l\u2019objectif (' + num(o.obj, 2) + u + ')' : 'objectif ' + num(o.obj, 2) + u + ' respecté'] : [])]);
      const on = () => { cross.setAttribute('x1', sx(i)); cross.setAttribute('x2', sx(i)); cross.setAttribute('visibility', 'visible'); }, off = () => cross.setAttribute('visibility', 'hidden');
      hit.addEventListener('pointermove', on); hit.addEventListener('focus', on); hit.addEventListener('pointerleave', off); hit.addEventListener('blur', off);
    });
    return svg;
  }

  var Viz = window.Viz = { card, tableView, hbars, cols, line, num };
})();
