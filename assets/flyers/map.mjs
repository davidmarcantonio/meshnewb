// Draws the neighborhood map used on the flyers and the link-preview image: a tilted street grid of house footprints,
// a park, one diagonal avenue, and Meshtastic radios on some roofs. A message hops radio to radio across it.
// Seeded, so the same options always give the same picture. Returns an SVG string (attributes only, no inline style).

const mulberry = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function townMap(o) {
  const { w, h, seed = 7, angle = -9, id = "m", font = "Public Sans, sans-serif" } = o;
  const c = { paper: "#fff", ink: "#111", lot: "#dcdae6", lotEdge: "#c4c1d3", park: "#e9f0e6", tree: "#b9cdb3", street: "#8d8aa0",
    road: "#efeef5", accent: "#5d5294", ring: "#5d5294", label: "#6d6a80", ...o.colors };
  const rnd = mulberry(seed);
  const a = (angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), cx = w / 2, cy = h / 2;
  const toCanvas = ([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
  const toFrame = ([x, y]) => [cx + (x - cx) * cos + (y - cy) * sin, cy - (x - cx) * sin + (y - cy) * cos];

  // Street grid in the unrotated frame, oversized so the tilt never shows an edge.
  const pad = Math.max(w, h) * 0.35, ST = o.street ?? 11;
  const cols = [], rows = [];
  for (let x = -pad; x < w + pad; x += 78 + rnd() * 44) cols.push(x);
  for (let y = -pad; y < h + pad; y += 58 + rnd() * 26) rows.push(y);
  // A diagonal avenue through the frame: buildings inside its band are left out, so it reads as a road.
  const av = o.avenue ?? [[-pad, h * 0.95], [w + pad, h * 0.05]];
  const avDist = ([x, y]) => { const [[x1, y1], [x2, y2]] = av, dx = x2 - x1, dy = y2 - y1;
    return Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1) / Math.hypot(dx, dy); };
  const AVW = o.avenueWidth ?? 20;

  const blocks = [];
  for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < rows.length - 1; j++)
    blocks.push({ x: cols[i] + ST / 2, y: rows[j] + ST / 2, w: cols[i + 1] - cols[i] - ST, h: rows[j + 1] - rows[j] - ST, i, j });
  const parkAt = o.park ? toFrame(o.park) : null;
  const park = parkAt && blocks.reduce((best, b) => { const d = Math.hypot(b.x + b.w / 2 - parkAt[0], b.y + b.h / 2 - parkAt[1]);
    return d < best.d ? { b, d } : best; }, { d: Infinity }).b;

  const lots = [], houses = [], trees = [];
  for (const b of blocks) {
    if (b === park) { for (let k = 0; k < b.w * b.h / 90; k++) trees.push([b.x + 5 + rnd() * (b.w - 10), b.y + 5 + rnd() * (b.h - 10), 3 + rnd() * 3.5]); continue; }
    // Houses face the street on the top and bottom edges of each block.
    for (const edge of [0, 1]) {
      let x = b.x + 2 + rnd() * 4;
      while (true) {
        const hw = 10 + rnd() * 7, hd = 9 + rnd() * 6;
        if (x + hw > b.x + b.w - 2) break;
        const y = edge ? b.y + b.h - 3 - hd - rnd() * 3 : b.y + 3 + rnd() * 3;
        const ctr = [x + hw / 2, y + hd / 2];
        if (avDist(ctr) > AVW + 11) houses.push({ x, y, w: hw, h: hd, ctr });
        x += hw + 3 + rnd() * 5;
      }
    }
    if (avDist([b.x + b.w / 2, b.y + b.h / 2]) > AVW) lots.push(b);
  }

  // Radios: each requested point snaps to the nearest roof.
  const radios = (o.radios || []).map((p) => {
    const q = toFrame(p); let best = houses[0], bd = Infinity;
    for (const hs of houses) { const d = Math.hypot(hs.ctr[0] - q[0], hs.ctr[1] - q[1]); if (d < bd) { bd = d; best = hs; } }
    return toCanvas(best.ctr);
  });

  const s = [];
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${font}"${o.title ? ` role="img" aria-labelledby="${id}-t"` : ""}>`);
  if (o.title) s.push(`<title id="${id}-t">${esc(o.title)}</title>`);
  s.push(`<defs><clipPath id="${id}-clip"><rect width="${w}" height="${h}"/></clipPath></defs>`, `<g clip-path="url(#${id}-clip)">`);
  s.push(`<rect width="${w}" height="${h}" fill="${c.paper}"/>`);
  s.push(`<g transform="rotate(${angle} ${cx} ${cy})">`);
  s.push(`<path d="M${f(av[0][0])} ${f(av[0][1])} L${f(av[1][0])} ${f(av[1][1])}" stroke="${c.road}" stroke-width="${AVW * 2}"/>`);
  if (park) s.push(`<rect x="${f(park.x)}" y="${f(park.y)}" width="${f(park.w)}" height="${f(park.h)}" rx="3" fill="${c.park}"/>`,
    `<g fill="${c.tree}">${trees.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`).join("")}</g>`);
  s.push(`<g fill="${c.lot}" stroke="${c.lotEdge}" stroke-width=".6">${houses.map((r) => `<rect x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="${f(r.h)}" rx="1"/>`).join("")}</g>`);
  // Street names, set along the streets like a printed town map.
  if (o.streets) {
    s.push(`<g fill="${c.label}" font-size="${o.streetSize ?? 8.5}" font-weight="600" letter-spacing=".06em">`);
    for (const [name, axis, k, at] of o.streets) {
      if (axis === "x") { const y = rows[k]; s.push(`<text x="${f(at * w)}" y="${f(y + 3)}">${esc(name)}</text>`); }
      else { const x = cols[k]; s.push(`<text transform="translate(${f(x + 3)} ${f(at * h)}) rotate(90)">${esc(name)}</text>`); }
    }
    s.push(`</g>`);
  }
  s.push(`</g>`);
  if (o.avenueName) { const [[x1, y1], [x2, y2]] = av.map(toCanvas), t = o.avenueAt ?? 0.5;
    const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    s.push(`<text transform="translate(${f(x1 + (x2 - x1) * t)} ${f(y1 + (y2 - y1) * t)}) rotate(${f(deg)})" text-anchor="middle" dy="3" fill="${c.label}" font-size="${o.streetSize ?? 8.5}" font-weight="600" letter-spacing=".06em">${esc(o.avenueName)}</text>`); }

  // Coverage rings, then the hop path, then the radios on top.
  const R = o.ring ?? 0;
  if (R) s.push(`<g fill="${c.ring}" fill-opacity=".05" stroke="${c.ring}" stroke-opacity=".45" stroke-width="1.2" stroke-dasharray="3 4">${radios.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${R}"/>`).join("")}</g>`);
  if (o.hops && radios.length > 1) {
    const segs = [];
    for (let k = 0; k < radios.length - 1; k++) {
      const [x1, y1] = radios[k], [x2, y2] = radios[k + 1], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1);
      const bend = (k % 2 ? 1 : -1) * len * 0.16, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      // Stop short of each radio so the arrowhead sits outside the marker.
      const qx = mx + nx * bend, qy = my + ny * bend, gap = o.radioR ?? 7;
      const end = (px, py, tx, ty) => { const d = Math.hypot(tx - px, ty - py); return [px + ((tx - px) / d) * (gap + 3), py + ((ty - py) / d) * (gap + 3)]; };
      const [sx, sy] = end(x1, y1, qx, qy), [ex, ey] = end(x2, y2, qx, qy);
      segs.push(`<path d="M${f(sx)} ${f(sy)} Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}" marker-end="url(#${id}-arr)"/>`);
    }
    s.push(`<defs><marker id="${id}-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="${o.arrow ?? 4}" markerHeight="${o.arrow ?? 4}" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="${c.accent}"/></marker></defs>`);
    s.push(`<g fill="none" stroke="${c.accent}" stroke-width="${o.hopW ?? 2.6}" stroke-linecap="round">${segs.join("")}</g>`);
  }
  const rr = o.radioR ?? 7;
  s.push(`<g>${radios.map(([x, y], k) => `<circle cx="${f(x)}" cy="${f(y)}" r="${rr}" fill="${(o.ends && (k === 0 || k === radios.length - 1)) || (o.inkRadios || []).includes(k) ? c.ink : c.accent}" stroke="${c.paper}" stroke-width="${f(rr * 0.42)}"/>`).join("")}</g>`);

  // Speech bubbles at either end: [radioIndex, text, "left"|"right", "ink"|"accent"].
  for (const [k, text, side, tone] of o.bubbles || []) {
    const [x, y] = radios[k < 0 ? radios.length + k : k], fs = o.bubbleSize ?? 15, bw = text.length * fs * 0.56 + fs * 1.6, bh = fs * 2.2;
    const bx = side === "left" ? x - bw + fs * 0.9 : x - fs * 0.9, by = y - rr - 12 - bh, fill = tone === "accent" ? c.accent : c.ink;
    const tx = side === "left" ? x - 2 : x + 2;
    s.push(`<g><rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" rx="${f(bh / 2)}" fill="${fill}"/>`,
      `<path d="M${f(tx - 6)} ${f(by + bh - 1)} L${f(tx)} ${f(y - rr - 4)} L${f(tx + 6)} ${f(by + bh - 1)} Z" fill="${fill}"/>`,
      `<text x="${f(bx + bw / 2)}" y="${f(by + bh / 2 + fs * 0.36)}" text-anchor="middle" fill="${c.paper}" font-size="${fs}" font-weight="600">${esc(text)}</text></g>`);
  }
  for (const [k, text, dx, dy, anchor] of o.notes || []) {
    const [x, y] = radios[k];
    s.push(`<text x="${f(x + dx)}" y="${f(y + dy)}" text-anchor="${anchor || "start"}" fill="${c.ink}" font-size="${o.noteSize ?? 11}" font-weight="600" paint-order="stroke" stroke="${c.paper}" stroke-width="4" stroke-linejoin="round">${esc(text)}</text>`);
  }
  s.push(`</g></svg>`);
  return s.join("\n");
}
