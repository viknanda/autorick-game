// The start screen's frame: the street seen through a cusped palace arch, drawn to fit any screen.
const lotus = (() => {
  // three rings of petals around a seed head, 100 units across
  const ring = (n, r0, r1, w, cls, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const m = (r0 + r1) / 2;
      return `<path class="${cls}" transform="rotate(${turn + (360 / n) * i})" d="M0 ${-r0}C${-w} ${-m} ${-w * 0.7} ${-r1 * 0.86} 0 ${-r1}C${w * 0.7} ${-r1 * 0.86} ${w} ${-m} 0 ${-r0}Z"/>`;
    }).join('');
  return `<symbol id="lotus" viewBox="-50 -50 100 100"><circle r="48.5" class="lotus-line"/><circle r="45" class="lotus-pearls"/>${ring(12, 14, 41, 8.5, 'lotus-leaf', 15)}${ring(12, 11, 39, 8, 'lotus-petal')}${ring(8, 6, 25, 7, 'lotus-petal lotus-in')}<circle r="8" class="lotus-seed"/></symbol>`;
})();
// a flowering sprig, repeated as the carved lattice behind everything
const sprig = `<pattern id="jaal" width="44" height="60" patternUnits="userSpaceOnUse"><g class="jaal"><path id="buta" d="M22 26C17 22 17 14 22 7C27 14 27 22 22 26ZM21 26C14 26 9 22 9 15C15 15 20 19 21 26ZM23 26C30 26 35 22 35 15C29 15 24 19 23 26ZM22 27V31"/><use href="#buta" x="-22" y="30"/><use href="#buta" x="22" y="30"/></g></pattern>`;

const at = (a, b, u) => a + (b - a) * u;
/** The arch from its left foot over the top to its right foot: scalloped cusps along a pointed curve. */
function arch(x0, x1, top, foot, lobes = 4) {
  const mid = (x0 + x1) / 2,
    half = (x1 - x0) / 2,
    rise = Math.min(half * 0.86, (foot - top) * 0.62),
    spring = top + rise,
    pts = [];
  for (let i = 0; i <= lobes; i++) {
    const a = (i / (lobes + 0.35)) * (Math.PI / 2);
    pts.push([half * Math.cos(a), spring - rise * 0.86 * Math.sin(a)]);
  }
  const f = (n) => n.toFixed(1),
    side = (s) => pts.map(([x, y]) => [mid + s * x, y]);
  const left = side(-1),
    right = side(1).reverse();
  let d = `M${f(x0)} ${f(foot)}V${f(spring)}`;
  const lobe = (p, q) => {
    const r = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.56;
    return `A${f(r)} ${f(r)} 0 0 1 ${f(q[0])} ${f(q[1])}`;
  };
  for (let i = 1; i < left.length; i++) d += lobe(left[i - 1], left[i]);
  // the last cusps sweep up to a point
  const [lx, ly] = left[lobes],
    [rx] = right[0];
  d += `C${f(at(lx, mid, 0.1))} ${f(at(ly, top, 0.75))} ${f(at(lx, mid, 0.9))} ${f(at(ly, top, 0.35))} ${f(mid)} ${f(top)}`;
  d += `C${f(at(mid, rx, 0.1))} ${f(at(ly, top, 0.35))} ${f(at(mid, rx, 0.9))} ${f(at(ly, top, 0.75))} ${f(rx)} ${f(ly)}`;
  for (let i = 1; i < right.length; i++) d += lobe(right[i - 1], right[i]);
  return { d: d + `V${f(foot)}`, spring };
}

/** Draw the frame into `svg` so that the opening fills `box`. */
export function drawArch(svg, w, h, box) {
  const a = arch(box.x0 + 12, box.x1 - 12, box.top, box.foot - 7),
    half = (box.x1 - box.x0) / 2,
    size = Math.min(half * 0.36, (a.spring - box.top) * 0.5, 84),
    y = box.top + size * 0.3;
  const rose = (x) => `<use href="#lotus" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"/>`;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = `<defs>${lotus}${sprig}<linearGradient id="dusk" x2="0.25" y2="1"><stop offset="0" class="dusk-0"/><stop offset="0.42" class="dusk-1"/><stop offset="1" class="dusk-2"/></linearGradient></defs>
    <path fill="url(#dusk)" fill-rule="evenodd" d="M0 0H${w}V${h}H0Z${a.d}Z"/>
    <path fill="url(#jaal)" fill-rule="evenodd" d="M0 0H${w}V${h}H0Z${a.d}Z"/>
    ${rose(box.x0 + size * 0.5)}${rose(box.x1 - size * 0.5)}
    <path class="edge" d="${a.d}Z"/><path class="groove" d="${a.d}Z"/><path class="beads" d="${a.d}Z"/>`;
}
