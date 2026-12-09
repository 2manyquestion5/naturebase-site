// The charts of the Overview (viewer.js draws the tiles around them).
//
// The problem this solves: one kind of chart for everything says little.
// A chart is chosen by the question it answers (the server's rules,
// website/profile.py): a share gets a donut, sizes side by side a treemap,
// counts a waffle, time an area chart, many small against few large a
// pair of bars, typical sizes a box plot, named places circles, change
// between versions a slope line, a ranked list bars, a spread a histogram.
//
// Each function here takes numbers, words and colours that are already
// worked out and answers a piece of the page as text: an inline SVG
// picture (or, where plain boxes read better, a few HTML elements). No
// chart library: a chart is a handful of shapes.
//
// Words never come from here: the caller hands in every label, already in
// the reader's language. Colours are handed in too (as CSS values, so
// "var(--ink)" works); only the neutral parts name a colour of the theme.
//
// Names: nbCharts and everything in it is this project's own. In an SVG
// picture "viewBox" is the size of its own coordinate grid; a "path" is a
// line drawn from letters and numbers (M move, L line, A arc, Z close).
window.nbCharts = (() => {
  const esc = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (width, height, inside, label = "") => `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">${inside}</svg>`;
  const r1 = value => Math.round(value * 10) / 10;

  // How light a colour is, 0 (black) to 1 (white): to choose the text that reads on it.
  function lightness(colour) {
    const hex = /^#([0-9a-f]{6})$/i.exec(String(colour).trim());
    const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(String(colour).trim());
    const parts = hex ? [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)) : rgb ? rgb.slice(1, 4).map(Number) : null;
    if (!parts) return 0.5;
    const [r, g, b] = parts.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const dark = colour => lightness(colour) < 0.32;

  // A share of a whole: a ring, each part an arc, the total in the middle.
  // parts: [{ value, colour, edge }]; centre, under: the two lines in the middle.
  function donut({ parts, centre, under, size = 140, label }) {
    const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
    const middle = size / 2, radius = size * 0.39, thick = size * 0.165, around = 2 * Math.PI * radius;
    const gap = parts.length > 1 ? 2.2 : 0;
    let at = 0;
    const arcs = parts.map(part => {
      const long = part.value / total * around;
      const arc = `<circle cx="${middle}" cy="${middle}" r="${radius}" fill="none" stroke="${esc(part.colour)}" stroke-width="${thick}" stroke-dasharray="${Math.max(0.6, long - gap)} ${around}" stroke-dashoffset="${-at}" transform="rotate(-90 ${middle} ${middle})"/>`;
      at += long;
      return arc;
    }).join("");
    return svg(size, size, `${arcs}<text class="big" x="${middle}" y="${middle + 3}" text-anchor="middle">${esc(centre)}</text><text x="${middle}" y="${middle + 20}" text-anchor="middle">${esc(under || "")}</text>`, label);
  }

  // Sizes side by side: rectangles whose area is the amount. The largest
  // first, each strip filled along the shorter side of what is left.
  // items: [{ label, value, sub, colour }]
  function treemap({ items, width = 290, height = 150, label }) {
    const list = items.filter(item => item.value > 0);
    const total = list.reduce((sum, item) => sum + item.value, 0) || 1;
    let box = { x: 0, y: 0, w: width, h: height }, left = total;
    const placed = [];
    let index = 0;
    while (index < list.length) {
      // One strip: as many items as keep the pieces closest to square.
      const along = Math.min(box.w, box.h);
      let strip = [], worst = Infinity, sum = 0;
      for (let take = index; take < list.length; take++) {
        const next = sum + list[take].value;
        const depth = next / left * (box.w >= box.h ? box.w : box.h);
        const ratios = [...strip, list[take]].map(item => { const side = item.value / next * along; return Math.max(side / depth, depth / side); });
        const now = Math.max(...ratios);
        if (strip.length && now > worst) break;
        strip.push(list[take]); sum = next; worst = now;
      }
      const depth = sum / left * (box.w >= box.h ? box.w : box.h);
      let offset = 0;
      for (const item of strip) {
        const side = item.value / sum * along;
        placed.push(box.w >= box.h ? { item, x: box.x, y: box.y + offset, w: depth, h: side } : { item, x: box.x + offset, y: box.y, w: side, h: depth });
        offset += side;
      }
      box = box.w >= box.h ? { x: box.x + depth, y: box.y, w: box.w - depth, h: box.h } : { x: box.x, y: box.y + depth, w: box.w, h: box.h - depth };
      left -= sum; index += strip.length;
    }
    const drawn = placed.map(({ item, x, y, w, h }) => {
      const on = dark(item.colour) ? "on" : "strong";
      const fits = w > 62 && h > 17, tall = h > 34 && w > 70;
      const words = !fits ? "" : tall
        ? `<text class="${on}" x="${r1(x + 8)}" y="${r1(y + 17)}">${esc(item.label)}</text><text class="${on}" style="font-weight:400" x="${r1(x + 8)}" y="${r1(y + 31)}">${esc(item.sub)}</text>`
        : `<text class="${on}" style="font-weight:400" x="${r1(x + 7)}" y="${r1(y + h / 2 + 4)}">${esc(item.label)} · ${esc(item.sub)}</text>`;
      return `<rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(Math.max(0, w - 2))}" height="${r1(Math.max(0, h - 2))}" rx="2.5" fill="${esc(item.colour)}"><title>${esc(item.label)}: ${esc(item.sub)}</title></rect>${words}`;
    }).join("");
    return svg(width, height, drawn, label);
  }

  // Counts: small squares, one square a round number of objects.
  // parts: [{ squares, colour }]
  function waffle({ parts, columns = 20, width = 290, label }) {
    const cell = width / columns, side = cell - 3;
    const all = parts.flatMap(part => Array.from({ length: part.squares }, () => part.colour));
    const rows = Math.max(1, Math.ceil(all.length / columns));
    return svg(width, r1(rows * cell), all.map((colour, i) => `<rect x="${r1(i % columns * cell)}" y="${r1(Math.floor(i / columns) * cell)}" width="${r1(side)}" height="${r1(side)}" rx="2" fill="${esc(colour)}"/>`).join(""), label);
  }

  // Time: a line over the years with its area filled, the highest year marked.
  // years: [{ year, count }]; peakLabel: what stands at the highest point.
  function area({ years, peakLabel, colour = "var(--ink)", width = 290, height = 132, label }) {
    const first = years[0].year, last = years[years.length - 1].year, span = Math.max(1, last - first);
    const byYear = new Map(years.map(one => [one.year, one.count]));
    const most = Math.max(...years.map(one => one.count), 1);
    const left = 10, right = width - 10, top = 22, bottom = height - 22;
    const x = year => left + (year - first) / span * (right - left), y = count => bottom - count / most * (bottom - top);
    const points = [];
    for (let year = first; year <= last; year++) points.push([x(year), y(byYear.get(year) || 0)]);
    const line = points.map(([px, py], i) => `${i ? "L" : "M"}${r1(px)} ${r1(py)}`).join(" ");
    const peak = years.reduce((best, one) => (one.count > best.count ? one : best), years[0]);
    const step = span > 14 ? 4 : span > 6 ? 2 : 1;
    let ticks = "";
    for (let year = first; year <= last; year++) if ((year - first) % step === 0) ticks += `<text x="${r1(x(year))}" y="${height - 5}" text-anchor="middle">${String(year).slice(2)}</text>`;
    const px = x(peak.year), py = y(peak.count), onRight = px < width * 0.6;
    return svg(width, height, `<path d="${line} L${r1(right)} ${bottom} L${left} ${bottom} Z" fill="${esc(colour)}" opacity="0.13"/><path d="${line}" fill="none" stroke="${esc(colour)}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="${left}" x2="${right}" y1="${bottom}" y2="${bottom}" stroke="var(--hairline)"/>${ticks}
      <circle cx="${r1(px)}" cy="${r1(py)}" r="3" fill="${esc(colour)}"/><text class="strong" style="font-weight:500" x="${r1(px + (onRight ? 8 : -8))}" y="${r1(py + 3)}" text-anchor="${onRight ? "start" : "end"}">${esc(peakLabel)}</text>`, label);
  }

  // Many small or few large: per size class two bars from one middle line,
  // the share of the pieces to the left, the share of the amount to the right.
  // rows: [{ label, pieces, amount }] (shares in percent); heads: the two words above.
  function paired({ rows, heads, colours = ["var(--c-other)", "var(--ink)"], width = 290, label }) {
    const line = 21, top = 30, middle = 172, room = 82;
    const most = Math.max(1, ...rows.map(row => Math.max(row.pieces, row.amount)));
    const bars = rows.map((row, i) => {
      const y = top + i * line, a = row.pieces / most * room, b = row.amount / most * room;
      return `<text class="strong" style="font-weight:400" x="0" y="${y + 11}">${esc(row.label)}</text>
        <rect x="${r1(middle - 4 - a)}" y="${y + 2}" width="${r1(Math.max(a, row.pieces > 0 ? 1.5 : 0))}" height="11" rx="1.5" fill="${esc(colours[0])}"><title>${esc(heads[0])}: ${row.pieces}%</title></rect>
        <rect x="${middle + 4}" y="${y + 2}" width="${r1(Math.max(b, row.amount > 0 ? 1.5 : 0))}" height="11" rx="1.5" fill="${esc(colours[1])}"><title>${esc(heads[1])}: ${row.amount}%</title></rect>`;
    }).join("");
    return svg(width, top + rows.length * line + 2, `<text x="${middle - 6}" y="12" text-anchor="end">${esc(heads[0])}</text><text x="${middle + 6}" y="12">${esc(heads[1])}</text>
      <line x1="${middle}" x2="${middle}" y1="20" y2="${top + rows.length * line}" stroke="var(--hairline)"/>${bars}`, label);
  }

  // Typical sizes: per kind a box on a scale that grows ten times per step.
  // rows: [{ label, p10, q1, median, q3, p90, colour }]; tick(size): the word for a size.
  function boxes({ rows, tick, width = 290, label }) {
    const line = 19, top = 6, left = 100, right = width - 22;
    const low = Math.max(0.1, Math.min(...rows.map(row => row.p10))), high = Math.max(...rows.map(row => row.p90));
    const from = Math.floor(Math.log10(low)), to = Math.max(from + 1, Math.ceil(Math.log10(high)));
    const x = size => left + (Math.log10(Math.max(size, 10 ** from)) - from) / (to - from) * (right - left);
    let grid = "";
    for (let power = from; power <= to; power++) grid += `<line x1="${r1(x(10 ** power))}" x2="${r1(x(10 ** power))}" y1="${top}" y2="${top + rows.length * line}" stroke="var(--hairline)"/>` +
      ((to - from <= 5 || (power - from) % 2 === 0) ? `<text x="${r1(x(10 ** power))}" y="${top + rows.length * line + 13}" text-anchor="middle">${esc(tick(10 ** power))}</text>` : "");
    const drawn = rows.map((row, i) => {
      const y = top + i * line + line / 2;
      return `<text class="strong" style="font-weight:400" x="0" y="${y + 3.5}">${esc(row.label.length > 19 ? row.label.slice(0, 18) + "…" : row.label)}</text>
        <line x1="${r1(x(row.p10))}" x2="${r1(x(row.p90))}" y1="${y}" y2="${y}" stroke="var(--label)" stroke-width="1"/>
        <rect x="${r1(x(row.q1))}" y="${y - 4.5}" width="${r1(Math.max(2, x(row.q3) - x(row.q1)))}" height="9" rx="2" fill="${esc(row.colour)}" stroke="${esc(row.edge || "none")}" stroke-width="0.6"/>
        <line x1="${r1(x(row.median))}" x2="${r1(x(row.median))}" y1="${y - 6.5}" y2="${y + 6.5}" stroke="var(--ink)" stroke-width="1.6"/>`;
    }).join("");
    return svg(width, top + rows.length * line + 18, grid + drawn, label);
  }

  // Named places: circles whose area is the amount.
  // items: [{ label, sub, value }]
  function circles({ items, colour = "var(--c-other)", edge = "var(--label)", width = 290, height = 150, label }) {
    const shown = items.slice(0, 5), most = Math.max(...shown.map(item => item.value), 1);
    const widest = Math.min(42, (width / shown.length) * 0.46);
    const radius = item => Math.max(3, Math.sqrt(item.value / most) * widest);
    const least = Math.min(72, width / shown.length - 2);
    const total = shown.reduce((sum, item) => sum + Math.max(radius(item) * 2, least), 0), gap = Math.max(0, (width - total) / (shown.length + 1));
    let at = gap;
    const centre = height / 2 - 14;
    return svg(width, height, shown.map(item => {
      const r = radius(item), room = Math.max(r * 2, least), cx = at + room / 2;
      at += room + gap;
      const name = item.label.length > 13 ? item.label.slice(0, 12) + "…" : item.label;
      return `<circle cx="${r1(cx)}" cy="${centre}" r="${r1(r)}" fill="${esc(colour)}" stroke="${esc(edge)}" stroke-width="0.8"><title>${esc(item.label)}: ${esc(item.sub)}</title></circle>
        <text class="strong" style="font-weight:400;font-size:9.5px" x="${r1(cx)}" y="${height - 16}" text-anchor="middle">${esc(name)}</text><text style="font-size:9.5px" x="${r1(cx)}" y="${height - 4}" text-anchor="middle">${esc(item.sub)}</text>`;
    }).join(""), label);
  }

  // Change between versions: a line through them, the change written at the end.
  // points: [{ label, value, text }]; change: the words at the end ("+123 ha").
  function slope({ points, change, up = true, width = 290, height = 140, label }) {
    const values = points.map(point => point.value), low = Math.min(...values), high = Math.max(...values), room = (high - low) || 1;
    const left = 30, right = width - 60, top = 30, bottom = height - 40;
    const first = Number(points[0].label) || 0, last = Number(points[points.length - 1].label) || points.length - 1;
    const x = (point, i) => left + (last > first ? (Number(point.label) - first) / (last - first) : i / Math.max(1, points.length - 1)) * (right - left);
    const y = value => bottom - (value - low) / room * (bottom - top);
    const line = points.map((point, i) => `${i ? "L" : "M"}${r1(x(point, i))} ${r1(y(point.value))}`).join(" ");
    const end = points[points.length - 1], ex = x(end, points.length - 1), ey = y(end.value);
    return svg(width, height, `<path d="${line}" fill="none" stroke="var(--label)" stroke-width="1.6"/>
      ${points.map((point, i) => `<circle cx="${r1(x(point, i))}" cy="${r1(y(point.value))}" r="4" fill="var(--raised)" stroke="var(--ink)" stroke-width="1.6"/>
        <text class="strong" x="${r1(x(point, i))}" y="${r1(y(point.value) - 10)}" text-anchor="middle">${esc(point.text)}</text>
        <text x="${r1(x(point, i))}" y="${height - 8}" text-anchor="middle">${esc(point.label)}</text>`).join("")}
      <line x1="${left - 12}" x2="${right + 12}" y1="${height - 24}" y2="${height - 24}" stroke="var(--hairline)"/>
      <text style="fill:${up ? "var(--ok)" : "var(--bad)"};font-weight:600" x="${r1(ex + 10)}" y="${r1(ey + 4)}">${esc(change)}</text>`, label);
  }

  // A ranked list: the most common values, each with a bar.
  // items: [{ label, text, value }]
  function ranked({ items, colour = "var(--c-other)" }) {
    const most = Math.max(...items.map(item => item.value), 1);
    return `<div class="clegend" style="grid-template-columns:minmax(0,1.2fr) 1fr auto">${items.map(item =>
      `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(item.label)}</span><span style="height:8px;align-self:center;border-radius:2px;background:${esc(colour)};width:${Math.max(2, item.value / most * 100)}%"></span><span class="pc num">${esc(item.text)}</span>`).join("")}</div>`;
  }

  // A spread: how many values fall in each step.
  // edges: the steps' borders (one more than counts); tick(value): its word.
  function histogram({ edges, counts, tick, colour = "var(--c-other)", width = 290, height = 132, label }) {
    const most = Math.max(...counts, 1), left = 6, right = width - 6, top = 8, bottom = height - 22;
    const wide = (right - left) / counts.length;
    const bars = counts.map((count, i) => `<rect x="${r1(left + i * wide + 1)}" y="${r1(bottom - count / most * (bottom - top))}" width="${r1(Math.max(1, wide - 2))}" height="${r1(count / most * (bottom - top))}" rx="1.5" fill="${esc(colour)}"><title>${esc(tick(edges[i]))} – ${esc(tick(edges[i + 1]))}: ${count}</title></rect>`).join("");
    const every = Math.max(1, Math.ceil(counts.length / 5));
    const ticks = edges.map((edge, i) => (i % every === 0 && i < edges.length - 1 ? `<text x="${r1(left + (i + 0.5) * wide)}" y="${height - 6}" text-anchor="middle">${esc(tick(counts.length <= 12 && edges[1] - edges[0] === 1 ? edge + 0.5 : edge))}</text>` : "")).join("");
    return svg(width, height, `${bars}<line x1="${left}" x2="${right}" y1="${bottom}" y2="${bottom}" stroke="var(--hairline)"/>${ticks}`, label);
  }

  return { donut, treemap, waffle, area, paired, boxes, circles, slope, ranked, histogram, lightness };
})();
