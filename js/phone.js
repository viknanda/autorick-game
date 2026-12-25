// A drawing of a phone being held, seen from beside and above the player, that can be tipped to any angle.
// Used to explain the tilt controls, and to show the real phone moving while its level is being set.
const RAD = Math.PI / 180;
// The camera: turned to the player's right and looking down a little, so that a tip forward or back is easy to see.
const YAW = 52 * RAD,
  DOWN = 20 * RAD,
  FAR = 7,
  ZOOM = 505;
/** x to the player's right, y up, z towards the player: to a point in the 300 x 190 picture. */
function flat([x, y, z]) {
  const right = x * Math.cos(YAW) - z * Math.sin(YAW),
    near = x * Math.sin(YAW) + z * Math.cos(YAW),
    depth = FAR - (near * Math.cos(DOWN) + y * Math.sin(DOWN)),
    up = y * Math.cos(DOWN) - near * Math.sin(DOWN);
  return [146 + (ZOOM * right) / depth, 112 - (ZOOM * up) / depth];
}
/** A point on the phone: u across, v up the screen, w out of the glass. The hands stay put near its lower half. */
const on = (tip, wide) => {
  const s = Math.sin(tip * RAD),
    c = Math.cos(tip * RAD),
    grip = wide ? 0 : 0.3;
  return (u, v, w = 0) => {
    const a = v + grip;
    return flat([u, a * s + w * c, -a * c + w * s]);
  };
};
const path = (pts) => 'M' + pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z';
/** The outline of a rounded rectangle on the phone. */
function slab(at, x, y, r, w) {
  const pts = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]])
    for (let a = 0; a <= 90; a += 18) pts.push(at(sx * (x - r) + r * Math.cos((from + a) * RAD), sy * (y - r) + r * Math.sin((from + a) * RAD), w));
  return pts;
}
/** The outline around a set of points, for the solid edge between the front and the back. */
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    half = (list) => {
      const h = [];
      for (const q of list) {
        while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
        h.push(q);
      }
      return h.slice(0, -1);
    };
  return [...half(p), ...half(p.reverse())];
}

/** Draw into an <svg>. tip and level are how steeply the phone stands, in degrees: 0 flat, 90 upright. */
export function drawPhone(svg, tip, level = null, wide = false) {
  const X = wide ? 1.05 : 0.52,
    Y = wide ? 0.52 : 1.05,
    at = on(tip, wide),
    front = slab(at, X, Y, 0.14, 0.05),
    back = slab(at, X, Y, 0.14, -0.05),
    x = X - 0.07,
    y = Y - 0.07;
  let out = '';
  // the arrow and the outline of where level is
  if (level != null) {
    const base = on(level, wide),
      by = level - tip; // forwards is positive
    out += `<path class="ghost" d="${path(slab(base, X, Y, 0.14, 0))}"/>`;
    if (Math.abs(by) > 5) {
      const v = Y + 0.16,
        arc = [];
      for (let i = 0; i <= 12; i++) arc.push(on(level - (by * i) / 12, wide)(X, v));
      const [ax, ay] = arc[12],
        [bx, by2] = arc[10],
        a = Math.atan2(ay - by2, ax - bx),
        barb = (d) => `${(ax - 13 * Math.cos(a + d)).toFixed(1)} ${(ay - 13 * Math.sin(a + d)).toFixed(1)}`;
      out += `<path class="arrow ${by > 0 ? 'fwd' : 'back'}" d="${path(arc).slice(0, -1)}M${barb(0.6)}L${ax.toFixed(1)} ${ay.toFixed(1)}L${barb(-0.6)}"/>`;
    }
  }
  const n = (p) => p.map((v) => v.toFixed(1)).join(' '),
    line = (cls, a, b, c) => `<path class="${cls}" d="M${n(a)}${c ? `Q${n(b)} ${n(c)}` : `L${n(b)}`}"/>`,
    hand = (s) => {
      const v = wide ? 0 : -0.42;
      return {
        // fingers behind, thumb in front
        under: line('hand', at(s * (X + 0.05), v - 0.2, -0.12), at(s * (X - 0.12), v + 0.02, -0.16)) + line('hand', at(s * (X + 0.07), v - 0.42, -0.06), at(s * (X + 0.05), v - 0.1, -0.06)),
        over: line('thumb', at(s * (X + 0.08), v - 0.36, 0.05), at(s * (X + 0.03), v - 0.14, 0.12), at(s * (X - 0.17), v + 0.02, 0.1)),
      };
    },
    L = hand(-1),
    R = hand(1);
  out += L.under + R.under;
  out += `<path class="edge" d="${path(hull([...front, ...back]))}"/><path class="face" d="${path(front)}"/>`;
  // a street on the screen, so that it is plain which side is the screen and which way is up
  const w = 0.055,
    q = (...uv) => path(uv.map(([a, b]) => at(a * x, b * y, w)));
  out += `<path class="glass" d="${path(slab(at, x, y, 0.09, w))}"/>`;
  out += `<path class="ground" d="${q([-1, 0.25], [1, 0.25], [1, -0.85], [0.85, -1], [-0.85, -1], [-1, -0.85])}"/>`;
  out += `<path class="road" d="${q([-0.12, 0.25], [0.12, 0.25], [0.8, -1], [-0.8, -1])}"/>`;
  out += `<path class="auto" d="${q([-0.26, -0.1], [-0.18, 0.08], [0.18, 0.08], [0.26, -0.1], [0.26, -0.5], [-0.26, -0.5])}"/>`;
  out += L.over + R.over;
  svg.innerHTML = out;
}

/** Play a list of poses round and round: [degrees forward, seconds, name]. Returns a function that stops it. */
export function demo(svg, poses, onPose, level = 48) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let from = 0,
    i = 0,
    t = 0,
    last = 0,
    raf = 0;
  const wide = innerWidth > innerHeight;
  onPose?.(poses[0][2]);
  const step = (now) => {
    raf = requestAnimationFrame(step);
    t += Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (t > poses[i][1]) {
      from = poses[i][0];
      i = (i + 1) % poses.length;
      t = 0;
      onPose?.(poses[i][2]);
    }
    const k = still ? 1 : Math.min(1, t / 0.7),
      e = k * k * (3 - 2 * k);
    drawPhone(svg, level - (from + (poses[i][0] - from) * e), level, wide);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
