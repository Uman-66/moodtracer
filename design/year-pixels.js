/**
 * Year in pixels: a rounded tray holding 60 square pixels in twelve month
 * columns and five week rows. The pointer picks the pixel under it from the
 * rest pose; the pixels around it rise on their own springs and fall off with
 * distance. At rest the pixels form a mood dune across the year. A 3 × 3 dot
 * mark rides the lid of the chosen pixel (the June peak at rest); pixels above
 * half height take the bright stroke. The slider is the radius, in cells.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, unproj, spring, stepS,
  flatDot, mk, place, pointer, put, reflect, register, disposer, solid,
} = HL;

const COLS = 12, ROWS = 5, CELL = 15, FOOT = 11.8, HMAX = 44, PB = 5;
const EX = COLS * CELL, EY = ROWS * CELL;
// Rest height of each month, 0..1: a mood curve across the year.
const YEAR = [0.24, 0.36, 0.31, 0.5, 0.64, 0.8, 0.66, 0.52, 0.38, 0.5, 0.72, 0.58];

/** Rest height of the pixel in month column i and week row j. */
const resting = (i, j) =>
  4 + (HMAX - 6) * clamp(YEAR[i] * 0.86 + 0.12 * (Math.cos((j - 2) * 1.15 + i * 0.55) + 1) / 2, 0.12, 0.94);

/** Share of full height at u radii from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.62);
  fit(C, [[-PB, -PB, -PB], [EX + PB, EY + PB, -PB], [EX + PB, -PB, -PB], [-PB, EY + PB, -PB], [0, 0, HMAX], [EX, 0, 0], [0, EY, 0], [EX, EY, 0]], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value * CELL, over = null, last = null;

  const g = mk("g", {}, svg), cols = [];
  const [outer, outerIn] = rings(-PB, -PB, EX + PB, EY + PB, 8, 2.2);
  reflect(svg, g, P, front, outer, 0, 13);
  put(solid(g), prism(P, front, outer, outerIn, -PB, 0));

  // Diagonal by diagonal from the back corner, so appending is painting back to front.
  for (let s = 0; s <= COLS + ROWS - 2; s++) for (let i = 0; i < COLS; i++) {
    const j = s - i;
    if (j < 0 || j >= ROWS) continue;
    const x0 = i * CELL + (CELL - FOOT) / 2, y0 = j * CELL + (CELL - FOOT) / 2;
    const [ring, inner] = rings(x0, y0, x0 + FOOT, y0 + FOOT, 2.4, 0.8);
    const rest = resting(i, j), cx = i * CELL + CELL / 2, cy = j * CELL + CELL / 2;
    const [sx, sy] = P(cx, cy, rest);
    cols.push({ i, j, rest, cx, cy, sx, sy, ring, inner, sp: spring(rest, { eps: 0.04 }), el: solid(g), drawn: NaN });
  }

  // The mark: a 3 × 3 of dots riding the lid of one pixel, moved in paint order to just after it.
  const mark = mk("g", {}, g), md = [];
  for (let k = 0; k < 9; k++) md.push(flatDot(mark, C, 0.55, k === 4 ? "dot" : "dot m"));
  const peak = cols.reduce((a, b) => (b.rest > a.rest ? b : a));
  let mc = null, want = peak;

  function drawMark() {
    if (want !== mc) { mc = want; mc.el.g.after(mark); }
    const h = Math.max(0.6, mc.sp.x);
    md.forEach((el, k) => place(el, P(mc.cx + ((k % 3) - 1) * 2.2, mc.cy + (Math.floor(k / 3) - 1) * 2.2, h)));
  }
  // A pixel whose spring has not moved keeps its paths.
  function drawCol(c) {
    const h = Math.max(0.6, c.sp.x);
    if (h === c.drawn) return;
    c.drawn = h;
    put(c.el, prism(P, front, c.ring, c.inner, 0, h));
    c.el.sil.classList.toggle("hi", h > HMAX * 0.5);
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const c of cols) { if (stepS(c.sp, dt)) m = true; drawCol(c); }
    drawMark();
    return m;
  });
  bag.add(B.unregister);

  /** The pixel whose rest-pose top centre is nearest the pointer, in screen units. */
  function pick(sx, sy) {
    let best = null, bd = Infinity;
    for (const c of cols) {
      const d = Math.hypot(sx - c.sx, (sy - c.sy) * 2);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function retarget(p) {
    last = p;
    const hit = p ? pick(p[0], p[1]) : null;
    // Unproject onto the chosen pixel's rest top, never the moving pose.
    over = hit ? unproj(C, p[0], p[1], hit.rest) : null;
    for (const c of cols) {
      if (!over) { c.sp.t = c.rest; continue; }
      c.sp.t = c.rest + (HMAX - c.rest) * falloff(Math.hypot(c.cx - over[0], c.cy - over[1]) / R);
    }
    want = hit ?? peak;
    read.textContent = hit ? `m ${String(hit.i + 1).padStart(2, "0")}·w ${hit.j + 1}` : "rest";
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => retarget(p), leave: () => retarget(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { R = v * CELL; if (last) retarget(last); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "year-pixels",
  means: "A tray of 60 square pixels in twelve month columns and five week rows; the pointer lifts a mound around it.",
  rules: [1, 3, 5, 9],
  range: [1.5, 2.6, 4.5],
  tour: [[157, 110], [191, 144], [243, 204], null],
  mount,
});
