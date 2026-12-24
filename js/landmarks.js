// The sights of each city, one function per 48 m block. The block runs from z = 0 to z = -48,
// the road is 10.8 m wide and the pavements end 9.2 m either side of the middle.
import { THREE, M, bake, box, cyl, sph, mat, tex, tmat, rng, lerp } from './core.js';
import { label, garland, curveShape, exX, warp } from './models.js';
import { BLOCK, kit, pick, frontage, bazaar, lamp, palm, tree, cart, bystander, shine, chhatri, onion, glassFront } from './street.js';

const L = BLOCK;
const rough = (c, r = 0.92) => mat(c, { roughness: r });
/** A long box or strip, cut into slices so that it follows the curve of the road. */
const beam = (w, h, l = L) => new THREE.BoxGeometry(w, h, l, 1, 1, Math.max(1, Math.round(l / 4)));
const ground = (S, s, from, to, m, y = 0.12) => S.add(M(new THREE.PlaneGeometry(to - from, L, 1, 12), m, (s * (from + to)) / 2, y, -L / 2, -Math.PI / 2));
/** A wall with openings cut through it, facing +z and standing on y = 0. */
function archWall(w, h, d, holes, m) {
  const s = new THREE.Shape();
  // both start a little below the ground, so that no sill shows across the opening
  s.moveTo(-w / 2, -0.4);
  s.lineTo(-w / 2, h);
  s.lineTo(w / 2, h);
  s.lineTo(w / 2, -0.4);
  for (const { x = 0, w: a, h: y, pointed } of holes) {
    const p = new THREE.Path(),
      spring = y - (pointed ? a * 0.65 : a / 2);
    p.moveTo(x - a / 2, -0.35);
    p.lineTo(x + a / 2, -0.35);
    p.lineTo(x + a / 2, spring);
    if (pointed) {
      p.quadraticCurveTo(x + a / 2, y - a * 0.15, x, y);
      p.quadraticCurveTo(x - a / 2, y - a * 0.15, x - a / 2, spring);
    } else p.absarc(x, spring, a / 2, 0, Math.PI, false);
    p.lineTo(x - a / 2, -0.35);
    s.holes.push(p);
  }
  return M(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2), m);
}
const group = (S, x, z, ry, build) => {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  build(g);
  S.add(g);
  return g;
};
/** Turned to face the road from side s. */
const facing = (S, s, x, z, build) => group(S, s * x, z, (-s * Math.PI) / 2, build);
const sign = (text, bg, fg, w = 640) => tmat(label(text, { bg, fg, border: fg, w, h: 110, font: 84, lit: true }));
const flagTex = () =>
  tmat(
    tex(120, 80, (c) => {
      ['#ff9933', '#ffffff', '#138808'].forEach((k, i) => {
        c.fillStyle = k;
        c.fillRect(0, i * 27, 120, 27);
      });
      c.strokeStyle = '#000080';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(60, 40, 10, 0, 7);
      c.stroke();
    }),
  );
function flag(S, x, y, z, k = 1) {
  S.add(M(cyl(0.06 * k, 0.08 * k, 5 * k, 6), rough('#e8e8e8', 0.4), x, y + 2.5 * k, z));
  S.add(M(new THREE.PlaneGeometry(2.4 * k, 1.6 * k), flagTex(), x + 1.25 * k, y + 4.1 * k, z));
}
/** Lawn, trees and lamps on one side, with room for something grand behind them. */
function park(S, R, s, { trees = true, z = -L / 2 } = {}) {
  ground(S, s, 9.1, 75, kit.grass);
  S.add(M(beam(0.35, 0.5), rough('#d9c8a8'), s * 9.4, 0.25, -L / 2));
  if (trees)
    for (let q = -4; q > -L; q -= 8) {
      if (Math.abs(q - z) < 13) continue; // keep the view open
      tree(S, R, s * (11.5 + R() * 2), q, { size: 1.25 });
      tree(S, R, s * (22 + R() * 8), q - 3, { size: 1.6 });
    }
  lamp(S, s, -6, false);
  lamp(S, s, -30, false);
  for (let i = 0; i < 2; i++) bystander(S, R, s * (7.8 + R() * 0.6), -R() * L, s);
}

/** Open lawn on side s, so that whatever comes next on that side can be seen from far away. */
function lawn(s, seed) {
  const S = new THREE.Group(),
    R = rng(seed);
  park(S, R, -s);
  park(S, R, s, { trees: false });
  for (let z = -5; z > -L; z -= 6) S.add(M(sph(0.75, 8, 6), kit.leaf[(-z / 6) & 1], s * 11.2, 0.5, z)); // clipped bushes
  for (let i = 0; i < 9; i++) S.add(M(new THREE.CircleGeometry(1.1, 10), pick(R, [rough('#e84a7f'), rough('#ffc62e'), rough('#ff8a3d')]), s * (14 + R() * 10), 0.15, -R() * L, -Math.PI / 2));
  return { S };
}

// ---------- a railway bridge over the road, in every city's own colours
function railBridge() {
  const R = rng(77),
    q = kit.look.rail,
    S = new THREE.Group(),
    stone = mat(q.stone || '#8d6f5e', { roughness: 0.95 }),
    trim = mat(q.trim || '#c9b08f', { roughness: 0.9 }),
    steel = mat(q.steel || '#3f6d68', { roughness: 0.6 });
  for (const s of [-1, 1]) {
    frontage(S, R, s, 0, -18);
    frontage(S, R, s, -30, -BLOCK);
    S.add(M(box(16, 6.2, 5.4, 0), stone, s * 14.4, 3.1, -24));
    S.add(M(box(16.2, 0.4, 5.8, 0), trim, s * 14.4, 6.3, -24));
    for (let y = 0; y < 6; y++) S.add(M(box(0.5, 0.5, 5.9, 0), trim, s * 6.6, 0.5 + y, -24));
  }
  S.add(M(box(80, 0.6, 5.2, 0), steel, 0, 6.6, -24));
  for (const z of [-21.4, -26.6]) {
    S.add(M(box(80, 0.12, 0.1, 0), steel, 0, 7.7, z));
    for (let x = -39; x <= 39; x += 1.5) S.add(M(box(0.07, 0.8, 0.07, 0), steel, x, 7.3, z));
    for (let x = -6; x < 6; x += 1.5) {
      S.add(M(box(0.12, 1.6, 0.12, 0), steel, x + 0.75, 6.1, z, 0, 0, 0.7));
      S.add(M(box(0.12, 1.6, 0.12, 0), steel, x + 0.75, 6.1, z, 0, 0, -0.7));
    }
    S.add(M(box(13.4, 0.2, 0.2, 0), steel, 0, 5.5, z));
  }
  S.add(M(box(5.6, 0.95, 0.1, 0), sign(q.sign, '#ffd21a', '#111'), 0, 6.55, -21.25));
  return { S, train: true };
}
export function makeTrain() {
  const S = new THREE.Group(),
    [body, stripe] = kit.look.rail.train,
    white = mat(body, { roughness: 0.4 }),
    band = mat(stripe, { roughness: 0.4 }),
    dark = mat('#1c2a35', { roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const x = i * 20.6;
    S.add(M(box(20, 2.7, 3, 0.2), white, x, 9, 0));
    for (const z of [-1.51, 1.51]) {
      S.add(M(box(19.6, 0.7, 0.04, 0), band, x, 8.2, z));
      S.add(M(box(19.6, 0.25, 0.04, 0), band, x, 10.05, z));
      for (let k = -8; k <= 8; k += 4) S.add(M(box(1.5, 2, 0.06, 0), dark, x + k, 8.75, z));
      for (let k = -6; k <= 6; k += 4) S.add(M(box(1.9, 0.75, 0.05, 0), dark, x + k, 9.25, z));
    }
  }
  return bake(S, { cast: false });
}

// ---------- Mumbai
/** Marine Drive: open sea, promenade and palms on the left. */
function marineDrive(seed, gate) {
  const R = rng(seed),
    S = new THREE.Group(),
    wall = mat('#e7d8bf', { roughness: 0.9 });
  frontage(S, R, 1, 0, -BLOCK);
  lamp(S, 1, -6);
  lamp(S, 1, -30);
  S.add(M(beam(0.7, 0.75), wall, -9.3, 0.5, -BLOCK / 2));
  for (let z = -4; z > -BLOCK; z -= 12) if (!gate) palm(S, -8.2, z, -1);
  for (let z = -10; z > -BLOCK; z -= 24) lamp(S, -1, z, false);
  for (let i = 0; i < 34; i++) {
    const r = box(1.1 + R() * 0.8, 0.55, 0.55, 0);
    S.add(M(r, mat('#8f8a86', { roughness: 1 }), -10.6 - R() * 2.6, -0.4 - R() * 0.5, -R() * BLOCK, R() * 3, R() * 3, R() * 3));
  }
  for (let i = 0; i < 4; i++) bystander(S, R, -8.7, -R() * BLOCK, 1);
  boats(S, R, -1);
  if (gate) gateway(S);
  return { S, water: [-1] };
}
function boats(S, R, s, near = 45) {
  const sailC = mat('#fff4dc', { side: THREE.DoubleSide });
  for (let i = 0; i < 2; i++) {
    const x = s * (near + R() * 50),
      z = -R() * BLOCK;
    S.add(M(exX(curveShape([['m', -2.2, 0.9], ['l', 2.4, 1.1], ['q', 1.6, 0, 0, 0], ['q', -1.8, 0, -2.2, 0.9]]), 1.3), mat('#b5452c'), x, -1.6, z, 0, 0.8));
    S.add(M(new THREE.ConeGeometry(1.6, 4.4, 3, 1), sailC, x, 1.9, z).rotateY(0.4));
  }
}
/** The Gateway of India on its own stone quay. */
function gateway(S) {
  const stone = rough('#d8a765'),
    pale = rough('#edc88c'),
    dark = rough('#5a3b2a');
  S.add(M(box(20, 1.6, 30, 0), pale, -19.6, -0.6, -24));
  facing(S, -1, 18, -24, (g) => {
    g.add(archWall(20, 13, 7, [{ w: 6, h: 10.4, pointed: true }, { x: -7, w: 3, h: 6.4, pointed: true }, { x: 7, w: 3, h: 6.4, pointed: true }], stone));
    g.add(M(box(19.4, 12.6, 0.2, 0), dark, 0, 6.3, -3.2));
    for (const y of [11.2, 13.1]) g.add(M(box(20.6, 0.5, 7.6, 0), pale, 0, y, 0));
    g.add(M(box(11, 2.2, 6, 0), stone, 0, 14.3, 0));
    g.add(M(sph(3.1, 18, 8), pale, 0, 14.8, 0));
    for (const x of [-4.4, 4.4])
      for (const z of [-3, 3]) {
        g.add(M(cyl(0.75, 0.9, 16.5, 8), pale, x, 8.2, z));
        g.add(M(onion(0.95, 10), stone, x, 16.4, z));
      }
    for (let x = -8; x <= 8; x += 1) g.add(M(box(0.5, 0.7, 0.4, 0), pale, x, 13.6, 3.5));
  });
}
/** Bandra-Worli Sea Link: open water both sides, and every second block a tower with its fan of cables. */
function seaLink(tower) {
  const S = new THREE.Group(),
    R = rng(tower ? 51 : 52),
    conc = rough('#dcd8d2', 0.7),
    cable = rough('#f6f1e4', 0.5);
  for (const s of [-1, 1]) {
    S.add(M(beam(0.4, 0.9), conc, s * 9.3, 0.5, -L / 2));
    S.add(M(beam(0.14, 0.14), conc, s * 9.3, 1.4, -L / 2));
    for (let z = -2; z > -L; z -= 4) S.add(M(box(0.14, 0.6, 0.14, 0), conc, s * 9.3, 1.1, z));
    S.add(M(beam(1.2, 1.6), rough('#aaa6a2'), s * 9.4, -0.8, -L / 2));
    lamp(S, s, -8, false);
    lamp(S, s, -32, false);
    if (!tower) boats(S, R, s, 30);
  }
  if (tower) {
    const top = 46,
      z = -L / 2;
    for (const s of [-1, 1]) {
      // legs lean out from the sea, then in to meet at the top
      const leg = (x0, y0, x1, y1, w) => {
        const dx = x1 - x0,
          dy = y1 - y0;
        S.add(M(box(w, Math.hypot(dx, dy) + 0.6, 2.6, 0), conc, s * ((x0 + x1) / 2), (y0 + y1) / 2, z, 0, 0, s * -Math.atan2(dx, dy)));
      };
      leg(10.2, -3, 11.4, 9, 1.9);
      leg(11.4, 9, 1.3, 34, 1.7);
      for (let i = 1; i <= 9; i++)
        for (const d of [-1, 1]) {
          const a = new THREE.Vector3(s * 1.1, 33 + i * 1.3, z),
            b = new THREE.Vector3(s * 9.3, 1, z + d * (5 + i * 4.6)),
            len = a.distanceTo(b),
            c = M(cyl(0.075, 0.075, len, 4), cable);
          c.position.copy(a).lerp(b, 0.5);
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
          S.add(c);
        }
    }
    S.add(M(box(3.4, top - 32, 2.6, 0), conc, 0, 32 + (top - 32) / 2, z));
    S.add(M(box(21.5, 1.2, 2.2, 0), conc, 0, 9, z));
    S.add(M(box(9, 1.1, 0.1, 0), sign('BANDRA-WORLI SEA LINK', '#0d47a1', '#fff', 900), 0, 9, z + 1.2));
    S.add(M(sph(0.5, 8, 6), mat('#ff3b30', { emissive: '#ff2010', emissiveIntensity: 1 }), 0, top + 0.4, z));
  }
  return { S, water: [-1, 1] };
}

// ---------- Delhi
/** The Red Fort's long sandstone wall, with the Lahori Gate in the middle block. */
function redFort(gate) {
  const R = rng(gate ? 61 : 62),
    S = new THREE.Group(),
    red = rough('#b9472f'),
    deep = rough('#93341f'),
    white = rough('#f5ead6'),
    X = -17;
  frontage(S, R, 1, 0, -L);
  lamp(S, 1, -6);
  lamp(S, 1, -30);
  ground(S, -1, 9.1, 40, kit.grass);
  S.add(M(beam(0.3, 0.5), rough('#d9c8a8'), -9.4, 0.25, -L / 2));
  lamp(S, -1, -12, false);
  lamp(S, -1, -36, false);
  S.add(M(beam(2, 12), red, X, 6, -L / 2));
  for (const y of [3.2, 8.6]) S.add(M(beam(2.3, 0.35), deep, X, y, -L / 2));
  for (let z = -0.8; z > -L; z -= 1.6) {
    // pointed merlons along the top
    S.add(M(box(0.6, 1.1, 1.1, 0), red, X + 0.6, 12.5, z));
    S.add(M(cyl(0, 0.6, 0.6, 4), red, X + 0.6, 13.3, z, 0, Math.PI / 4));
  }
  const tower = (z, r, h) => {
    S.add(M(cyl(r, r * 1.08, h, 12), red, X + 0.8, h / 2, z));
    for (const y of [3.2, 8.6, h - 0.4]) S.add(M(cyl(r * 1.12, r * 1.12, 0.4, 12), deep, X + 0.8, y, z));
    chhatri(S, X + 0.8, h, z, r * 0.85, '#d9785a', '#f5ead6');
  };
  if (!gate) {
    tower(-12, 2.6, 13.5);
    tower(-36, 2.6, 13.5);
    for (let i = 0; i < 3; i++) tree(S, R, -11.8, -5 - i * 18, {});
  } else {
    tower(-15, 3.4, 18);
    tower(-33, 3.4, 18);
    facing(S, -1, 13.5, -24, (g) => {
      g.add(archWall(15, 16, 3, [{ w: 6, h: 10, pointed: true }], red));
      g.add(M(box(14, 14, 0.2, 0), rough('#4a1d12'), 0, 7, -1.3));
      g.add(archWall(7.6, 11.4, 0.4, [{ w: 6, h: 10, pointed: true }], white).translateZ(1.6));
      for (const x of [-5.6, 5.6]) for (const y of [3, 7, 11]) g.add(M(box(1.8, 2.4, 0.2, 0), deep, x, y, 1.55));
      g.add(M(box(15.4, 0.6, 3.6, 0), white, 0, 14, 0));
      for (let i = -3; i <= 3; i++) chhatri(g, i * 1.9, 16, 0, 0.85, '#d9785a', '#fffaf0');
    });
    flag(S, X + 2, 17.5, -24, 1.7);
    for (let i = 0; i < 4; i++) bystander(S, R, -8.4, -14 - i * 6, -1);
    cart(S, R, -7, -40, -1);
  }
  return { S };
}
/** Kartavya Path: lawns and tall trees on both sides. */
function avenue(seed) {
  const S = new THREE.Group(),
    R = rng(seed);
  for (const s of [-1, 1]) {
    park(S, R, s);
    S.add(M(new THREE.PlaneGeometry(4.5, L, 1, 12), mat('#4f7fa8', { roughness: 0.1, metalness: 0.3 }), s * 17.5, 0.16, -L / 2, -Math.PI / 2)); // the long pools
  }
  cart(S, R, 7, -20, 1);
  return { S };
}
/** India Gate, wide enough to drive through. */
function indiaGate() {
  const S = new THREE.Group(),
    R = rng(66),
    stone = rough('#e3bd80'),
    pale = rough('#f0d3a0'),
    z = -26;
  for (const s of [-1, 1]) park(S, R, s, { z });
  group(S, 0, z, 0, (g) => {
    g.add(archWall(32, 25, 8, [{ w: 18.8, h: 18.5 }], stone));
    for (const s of [-1, 1]) {
      g.add(M(box(7.4, 1.6, 9.2, 0), pale, s * 13, 0.8, 0));
      g.add(archWall(4, 9, 8.3, [{ w: 2.4, h: 6 }], pale).translateX(s * 12.8).translateY(1.6));
      g.add(M(box(2.4, 6, 8.1, 0), rough('#6b4a2c'), s * 12.8, 4, 0));
      for (const f of [-1, 1]) g.add(M(sph(1.1, 14, 8), pale, s * 12.8, 14.5, f * 3.7));
    }
    // cornices, attic steps and the shallow bowl on top
    for (const [w, h, y] of [[33.5, 0.9, 20], [33, 0.6, 25], [26, 2.4, 26.5], [21, 1.6, 28.4], [14, 1.2, 29.8]]) g.add(M(box(w, h, y > 25.5 ? 7 - (y - 26) * 0.4 : 9.2, 0), y === 20 || y === 25 ? pale : stone, 0, y, 0));
    g.add(M(cyl(4, 2.6, 1.3, 20), pale, 0, 31, 0));
    for (const f of [-1, 1]) g.add(M(box(9, 1.9, 0.1, 0), tmat(label('INDIA', { bg: '#e3bd80', fg: '#7a5426', w: 420, h: 100, font: 92 })), 0, 22.6, f * 4.06, 0, f < 0 ? Math.PI : 0));
  });
  shine(S, 0, z, 16, 14, '#ffb060', 0.5);
  flag(S, -20, 0, z - 6, 2.2);
  cart(S, R, -7.1, -8, -1);
  return { S };
}
/** The Lotus Temple across its pools. */
function lotus() {
  const S = new THREE.Group(),
    R = rng(67),
    white = mat('#fffaf2', { roughness: 0.55, side: THREE.DoubleSide }),
    z = -24;
  park(S, R, 1);
  park(S, R, -1, { z });
  const petal = (w, h, reach, curl) =>
    warp(new THREE.PlaneGeometry(1, 1, 6, 8), (px, py) => {
      const u = px * 2,
        v = py + 0.5,
        half = w * Math.sqrt(1 - v) * (0.75 + 0.5 * v);
      return [u * half, v * h, reach * (1 - curl * v * v) + (1 - u * u) * w * 0.38 * (1 - v)];
    });
  group(S, -23, z, 0, (g) => {
    g.scale.setScalar(0.95);
    g.add(M(cyl(15, 16, 0.8, 27), rough('#e7ddcb'), 0, 0.5, 0));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.add(M(new THREE.CircleGeometry(3.4, 14), mat('#4fa6c9', { roughness: 0.1, metalness: 0.2 }), Math.cos(a + 0.35) * 16.4, 0.3, Math.sin(a + 0.35) * 16.4, -Math.PI / 2));
      g.add(M(petal(4.3, 6.5, 8.5, -0.35), white, 0, 0.8, 0, 0, a));
      g.add(M(petal(4, 11.5, 6.6, 0.35), white, 0, 0.8, 0, 0, a + 0.35));
      g.add(M(petal(3.2, 15.5, 5, 0.86), white, 0, 0.8, 0, 0, a));
    }
  });
  return { S };
}
/** The Qutub Minar behind a ruined screen of arches. */
function qutub() {
  const S = new THREE.Group(),
    R = rng(68),
    red = rough('#c4704a'),
    buff = rough('#e0b58a'),
    z = -26;
  park(S, R, 1, { z });
  frontage(S, R, -1, 0, -L);
  lamp(S, -1, -6);
  lamp(S, -1, -30);
  let y = 0,
    r = 4;
  for (const [h, r1, m] of [[15, 3.25, red], [9.5, 2.7, red], [7.5, 2.2, red], [5.5, 1.75, buff], [4.5, 1.4, red]]) {
    // fluted like the real one: every other edge pulled in
    const g = new THREE.CylinderGeometry(r1, r, h, 28, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (Math.round((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI) * 14 + 28) % 2) p.setXYZ(i, p.getX(i) * 0.9, p.getY(i), p.getZ(i) * 0.9);
    g.computeVertexNormals();
    S.add(M(g, m, 24, y + h / 2, z));
    y += h;
    S.add(M(cyl(r1 * 1.35, r1 * 1.05, 0.8, 24), buff, 24, y, z));
    r = r1 * 0.92;
  }
  S.add(M(onion(1.1), buff, 24, y + 0.3, z));
  facing(S, 1, 16.5, z + 11, (g) => g.add(archWall(11, 8.5, 1.2, [{ w: 4, h: 7, pointed: true }, { x: -4, w: 2, h: 4.4, pointed: true }, { x: 4, w: 2, h: 4.4, pointed: true }], red)));
  return { S };
}

// ---------- Bengaluru
/** Tabebuia in bloom: branches meet over the road and petals cover the tar. */
function blossomAvenue(seed) {
  const S = new THREE.Group(),
    R = rng(seed);
  for (const s of [-1, 1]) {
    park(S, R, s, { trees: false });
    for (let z = -4; z > -L; z -= 8) tree(S, R, s * 9.9, z - R() * 2, { leaves: kit.blossom, size: 1.95, lean: -s * 1.6 });
    for (let z = -8; z > -L; z -= 11) tree(S, R, s * (19 + R() * 9), z, { size: 1.7, leaves: R() < 0.4 ? kit.blossom : kit.leaf });
  }
  for (let i = 0; i < 90; i++) {
    const x = (R() - 0.5) * 17;
    S.add(M(new THREE.CircleGeometry(0.09 + R() * 0.12, 5), kit.blossom[i % 3], x, Math.abs(x) > 5.4 ? 0.21 : 0.025, -R() * L, -Math.PI / 2, 0, R() * 6));
  }
  cart(S, R, -7, -26, -1);
  return { S };
}
/** Vidhana Soudha: granite, columns, and the most polite motto any office ever had. */
function soudha() {
  const S = new THREE.Group(),
    R = rng(72),
    stone = rough('#d8cbb2'),
    pale = rough('#ece2cd'),
    dark = rough('#6d6353'),
    z = -24;
  park(S, R, 1);
  park(S, R, -1, { z });
  facing(S, -1, 23, z, (g) => {
    g.add(M(box(44, 12, 11, 0), stone, 0, 6, -3));
    for (const x of [-16, 16]) g.add(M(box(10, 14, 13, 0), pale, x, 7, -2.5));
    for (const y of [4, 8, 12.2]) g.add(M(box(45, 0.45, 12, 0), pale, 0, y, -3));
    for (let x = -20; x <= 20; x += 2.5)
      for (const y of [2.2, 6, 10]) if (Math.abs(x) > 7) g.add(M(box(1.2, 2.1, 0.2, 0), dark, x, y, Math.abs(x) > 11 ? 4.05 : 2.55));
    for (let i = 0; i < 7; i++) g.add(M(box(15 + (6 - i) * 0.9, 0.35, 1, 0), pale, 0, 0.2 + i * 0.35, 10 - i * 0.95)); // steps
    for (let x = -6; x <= 6; x += 2) g.add(M(cyl(0.45, 0.5, 9.6, 12), pale, x, 7.2, 4));
    g.add(M(box(15, 1.7, 4.4, 0), stone, 0, 12.8, 3));
    g.add(M(box(12, 1.05, 0.1, 0), sign('ಸರ್ಕಾರದ ಕೆಲಸ ದೇವರ ಕೆಲಸ', '#d8cbb2', '#5a4630', 760), 0, 12.8, 5.26));
    g.add(M(box(9, 3, 8, 0), pale, 0, 15, -2));
    g.add(M(cyl(4, 4.2, 2, 20), stone, 0, 17.4, -2));
    g.add(M(onion(4.1, 22), pale, 0, 18.2, -2));
    for (const x of [-16, 16]) {
      g.add(M(cyl(2, 2.1, 1.4, 14), stone, x, 14.6, -2.5));
      g.add(M(onion(2.1, 16), pale, x, 15.2, -2.5));
    }
  });
  flag(S, -15, 0, -10, 1.6);
  return { S };
}
/** Glass towers behind a lawn, and everybody late for a meeting. */
function techPark(seed) {
  const S = new THREE.Group(),
    R = rng(seed),
    white = rough('#f1f3f4', 0.5);
  frontage(S, R, -1, 0, -L);
  lamp(S, -1, -6);
  lamp(S, -1, -30);
  park(S, R, 1, { trees: false });
  const names = seed % 2 ? ['IDLI SOFT', 'BUG BAZAAR'] : ['CHAI++ LABS', 'NAMMA CLOUD'];
  [-12, -36].forEach((z, i) => {
    const h = 26 + R() * 22,
      w = 15,
      x = 25;
    const g = new THREE.BoxGeometry(13, h, w);
    S.add(M(g, glassFront(R), x, h / 2, z));
    S.add(M(box(13.6, 1, w + 0.6, 0), white, x, h, z));
    S.add(M(box(0.5, h, 0.9, 0), white, x - 6.6, h / 2, z - w / 2));
    S.add(M(box(4, 0.4, 9, 0), white, x - 8, 4, z));
    for (const q of [-4, 4]) S.add(M(cyl(0.16, 0.16, 4, 8), white, x - 9.5, 2, z + q));
    S.add(M(box(0.2, 2.2, 10, 0), white, x - 6.75, h - 2.4, z));
    S.add(M(new THREE.PlaneGeometry(9.6, 1.9), sign(names[i], pick(R, ['#0d47a1', '#6a1b9a', '#00695c']), '#fff', 560), x - 6.9, h - 2.4, z, 0, -Math.PI / 2));
    tree(S, R, 11.6, z + 9, { size: 1.2 });
    palm(S, 13.5, z - 6, 1);
    palm(S, 13.5, z + 5, 1);
  });
  for (let i = 0; i < 3; i++) bystander(S, R, 8, -8 - i * 14, 1);
  return { S };
}
/** Overhead signs that tell the truth about the traffic. */
function jamGantry() {
  const S = bazaar(74, (S) => {
    const steel = rough('#8f989e', 0.5);
    for (const s of [-1, 1]) S.add(M(box(0.35, 8.4, 0.35, 0), steel, s * 7.1, 4.2, -22));
    for (const y of [7, 8.3]) S.add(M(box(14.5, 0.2, 0.3, 0), steel, 0, y, -22));
    for (const [x, t] of [[-3.5, 'SILK BOARD  2 km'], [3.5, 'YOUR TURN  2 hours']]) S.add(M(box(6.4, 1.9, 0.1, 0), tmat(label(t, { bg: '#0b6b3a', fg: '#fff', border: '#fff', w: 640, h: 190, font: 96, lit: true })), x, 7.7, -21.75));
  });
  return { S };
}

// ---------- Chennai
/** Marina Beach: sand, stalls and fishing boats, then the sea. */
function marina(seed, light) {
  const S = new THREE.Group(),
    R = rng(seed),
    sand = rough('#ecd09a', 1);
  frontage(S, R, 1, 0, -L);
  lamp(S, 1, -6);
  lamp(S, 1, -30);
  lamp(S, -1, -14, false);
  lamp(S, -1, -38, false);
  S.add(M(beam(0.4, 0.5), rough('#d8c49e'), -9.4, 0.3, -L / 2));
  ground(S, -1, 9.1, 34, sand, 0.1);
  S.add(M(new THREE.PlaneGeometry(9, L, 1, 12), rough('#cfa873', 0.5), -37.6, -0.8, -L / 2, -Math.PI / 2, 0.24)); // wet sand
  S.add(M(new THREE.PlaneGeometry(1.6, L, 1, 12), rough('#ffffff'), -41.5, -1.45, -L / 2, -Math.PI / 2)); // surf
  for (let z = -4; z > -L; z -= 14) palm(S, -10.6, z, -1);
  for (let i = 0; i < 2; i++) cart(S, R, -13 - R() * 3, -10 - i * 22, -1);
  for (let i = 0; i < 5; i++) {
    const p = i < 2 ? -8.5 : -14 - R() * 16;
    bystander(S, R, p, -R() * L, 1);
  }
  const hull = curveShape([['m', -3.2, 1.3], ['l', 3.4, 1.7], ['q', 2.2, 0, 0, 0], ['q', -2.4, 0, -3.2, 1.3]]);
  for (let i = 0; i < 3; i++) {
    const c = pick(R, ['#1e88e5', '#e53935', '#43a047', '#fdd835']);
    S.add(M(exX(hull, 1.5), rough(c), -26 - R() * 5, 0.1, -7 - i * 15, 0, 1.3 + R() * 0.5, 0.1));
  }
  const kite = ['#e91e63', '#ffeb3b', '#00bcd4'];
  for (let i = 0; i < 3; i++) S.add(M(new THREE.CircleGeometry(1, 4), mat(kite[i], { side: THREE.DoubleSide }), -16 - R() * 14, 10 + R() * 9, -6 - i * 16, 0.4, 0.5, 0.3));
  if (light) {
    // the lighthouse: tall, square-shouldered, red and white
    const x = -19,
      z = -26;
    for (let i = 0; i < 8; i++) S.add(M(cyl(2.4 - i * 0.12, 2.52 - i * 0.12, 3.6, 3), rough(i % 2 ? '#fdfaf3' : '#d62828'), x, 1.8 + i * 3.6, z, 0, 0.5));
    S.add(M(cyl(2.8, 2, 0.8, 12), rough('#fdfaf3'), x, 29.2, z));
    S.add(M(cyl(1.2, 1.2, 2.2, 10), mat('#fff3c4', { emissive: '#ffd98a', emissiveIntensity: 0.7 }), x, 30.6, z));
    S.add(M(cyl(0.1, 1.7, 1.2, 10), rough('#d62828'), x, 32.2, z));
    S.add(M(box(7, 4, 7, 0), rough('#fdfaf3'), x, 2, z));
  } else boats(S, R, -1, 62);
  return { S, water: [-1], shore: 42 };
}
/** A temple gateway tower: storey upon storey of painted figures. */
function temple() {
  const S = new THREE.Group(),
    R = rng(83),
    z = -25,
    figures = tmat(
      tex(1024, 200, (c) => {
        const cols = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#ec407a', '#ff9800', '#26c6da', '#8e24aa'];
        c.fillStyle = '#f3dcae';
        c.fillRect(0, 0, 1024, 200);
        c.fillStyle = '#c2185b';
        c.fillRect(0, 0, 1024, 14);
        c.fillStyle = '#1976d2';
        c.fillRect(0, 182, 1024, 18);
        for (let i = 0; i < 16; i++) {
          const x = 32 + i * 64;
          // a niche between two little columns, with someone standing in it
          c.fillStyle = i % 2 ? '#8d3b2a' : '#205a6b';
          c.beginPath();
          c.roundRect(x - 22, 40, 44, 142, 22);
          c.fill();
          c.fillStyle = cols[i % 8];
          c.fillRect(x - 32, 24, 7, 158);
          c.fillRect(x - 13, 98, 26, 74);
          c.fillStyle = cols[(i + 3) % 8];
          c.beginPath();
          c.moveTo(x - 17, 182);
          c.lineTo(x, 118);
          c.lineTo(x + 17, 182);
          c.fill();
          c.fillStyle = ['#7ec8f2', '#f0b98a', '#ffd6a8'][i % 3];
          c.beginPath();
          c.arc(x, 82, 12, 0, 7);
          c.fill();
          c.fillRect(x - 20, 106 - (i % 2) * 16, 9, 26);
          c.fillRect(x + 11, 106 - ((i + 1) % 2) * 16, 9, 26);
          c.fillStyle = '#ffd23f';
          c.beginPath();
          c.moveTo(x - 12, 74);
          c.lineTo(x, 48);
          c.lineTo(x + 12, 74);
          c.fill();
        }
      }, 0.8),
    );
  frontage(S, R, -1, 0, -L);
  lamp(S, -1, -6);
  lamp(S, -1, -30);
  lamp(S, 1, -6, false);
  lamp(S, 1, -42, false);
  ground(S, 1, 9.1, 60, rough('#d9c095'));
  // the striped wall
  for (let q = 0; q < L; q += 1.2) {
    if (Math.abs(q + 0.6 + z) < 7.5) continue;
    S.add(M(box(0.6, 3.4, 1.2, 0), rough((q / 1.2) % 2 < 1 ? '#f7f1e3' : '#c5352b'), 12.4, 1.7, -q - 0.6));
  }
  facing(S, 1, 16, z, (g) => {
    g.add(archWall(15.5, 7.4, 9, [{ w: 4.4, h: 6 }], rough('#d8c19a')));
    g.add(M(box(5, 6, 0.3, 0), rough('#5b2c17'), 0, 3, -2));
    let y = 7.4;
    for (let i = 0; i < 7; i++) {
      const w = 15 - i * 1.55,
        h = 3.2 - i * 0.16;
      g.add(M(new THREE.CylinderGeometry((w - 1.2) * 0.7071, w * 0.7071, h, 4, 1, true, Math.PI / 4).scale(1, 1, 0.62 + i * 0.012), figures, 0, y + h / 2, 0));
      g.add(M(box(w + 0.4, 0.35, w * 0.62 + 0.4, 0), rough(['#e53935', '#1e88e5', '#fdd835', '#43a047'][i % 4]), 0, y + 0.1, 0));
      y += h;
    }
    g.add(M(cyl(1.7, 1.7, 5.8, 14), rough('#e8b04a'), 0, y + 0.6, 0, 0, 0, Math.PI / 2));
    for (let i = -2; i <= 2; i++) g.add(M(onion(0.34, 8), mat('#ffcf3a', { metalness: 0.7, roughness: 0.25 }), i * 1.2, y + 2.2, 0));
    g.add(garland([[-2.2, 5.6, 4.6], [-1.1, 5, 4.7], [0, 5.5, 4.7], [1.1, 5, 4.7], [2.2, 5.6, 4.6]], 0.3, 0.16));
  });
  for (let i = 0; i < 4; i++) bystander(S, R, 8.2, z - 9 + i * 6, 1);
  cart(S, R, 7.1, -8, 1);
  return { S };
}
/** The temple tank: a square lake with steps down to the water and a little hall in the middle. */
function tank() {
  const S = new THREE.Group(),
    R = rng(84),
    z = -24;
  frontage(S, R, -1, 0, -L);
  lamp(S, -1, -6);
  lamp(S, -1, -30);
  lamp(S, 1, -18, false);
  ground(S, 1, 9.1, 60, rough('#d9c095'));
  S.add(M(new THREE.PlaneGeometry(28, 38, 3, 8), mat('#3f9a94', { roughness: 0.08, metalness: 0.3 }), 28, 0.2, z, -Math.PI / 2));
  for (let i = 0; i < 3; i++) {
    const m = rough(i % 2 ? '#c5352b' : '#f7f1e3'),
      y = 0.75 - i * 0.2;
    S.add(M(beam(0.7, 0.3, 40 - i * 1.4), m, 12.6 + i * 0.7, y, z));
    for (const q of [-1, 1]) S.add(M(box(29, 0.3, 0.7, 0), m, 28, y, z + q * (19.7 - i * 0.7)));
  }
  group(S, 25, z, 0, (g) => {
    g.add(M(box(6, 1, 6, 0), rough('#f7f1e3'), 0, 0.5, 0));
    for (const x of [-2, 2]) for (const q of [-2, 2]) g.add(M(cyl(0.22, 0.26, 3.4, 8), rough('#f7f1e3'), x, 2.6, q));
    for (let i = 0; i < 4; i++) g.add(M(box(5.6 - i * 1.3, 0.8, 5.6 - i * 1.3, 0), rough(['#e8b04a', '#d6336c', '#1c8a8a', '#e8b04a'][i]), 0, 4.6 + i * 0.8, 0));
    g.add(M(onion(0.7), mat('#ffcf3a', { metalness: 0.7, roughness: 0.25 }), 0, 7.8, 0));
  });
  for (let i = 0; i < 3; i++) bystander(S, R, 8.2, -8 - i * 13, 1);
  return { S };
}
/** Napier Bridge: a row of white bowstring arches on either side. */
function napier() {
  const S = new THREE.Group(),
    white = rough('#fbf7ec', 0.7);
  for (const s of [-1, 1]) {
    S.add(M(beam(0.6, 0.8), white, s * 9.6, 0.4, -L / 2));
    S.add(M(beam(1.6, 1.4), rough('#c9c2b2'), s * 9.6, -0.7, -L / 2));
    for (const z of [-12, -36]) {
      const outer = new THREE.Shape();
      outer.moveTo(-11.6, 0);
      outer.quadraticCurveTo(0, 15.5, 11.6, 0);
      outer.lineTo(10.2, 0);
      outer.quadraticCurveTo(0, 13.4, -10.2, 0);
      S.add(M(new THREE.ExtrudeGeometry(outer, { depth: 0.7, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -0.35).rotateY(Math.PI / 2), white, s * 9.6, 0.4, z));
      for (let q = -8; q <= 8; q += 2) S.add(M(box(0.28, 7.2 * (1 - (q / 11.2) ** 2), 0.28, 0), white, s * 9.6, 0.4 + 3.6 * (1 - (q / 11.2) ** 2), z + q));
      S.add(M(box(1.4, 1.8, 1.4, 0), white, s * 9.6, 0.9, z + 12));
      shine(S, s * 9.2, z, 7, 14, ['#ff8a3d', '#46ff8a'][z === -12 ? 0 : 1], 0.35);
    }
    lamp(S, s, -24, false);
  }
  return { S, water: [-1, 1] };
}
/** Chennai Central: red walls, white trim, and the clock everyone is late by. */
function central() {
  const S = new THREE.Group(),
    R = rng(86),
    red = rough('#b8402f'),
    white = rough('#fbf3e2'),
    dark = rough('#3d2a26'),
    z = -24,
    face = tmat(
      tex(128, 128, (c) => {
        c.fillStyle = '#b8402f';
        c.fillRect(0, 0, 128, 128);
        c.fillStyle = '#fffbe8';
        c.beginPath();
        c.arc(64, 64, 56, 0, 7);
        c.fill();
        c.strokeStyle = '#222';
        c.lineWidth = 6;
        c.stroke();
        for (let i = 0; i < 12; i++) {
          c.beginPath();
          c.moveTo(64 + Math.cos(i * 0.5236) * 44, 64 + Math.sin(i * 0.5236) * 44);
          c.lineTo(64 + Math.cos(i * 0.5236) * 51, 64 + Math.sin(i * 0.5236) * 51);
          c.stroke();
        }
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(64, 24);
        c.lineTo(64, 64);
        c.lineTo(90, 78);
        c.stroke();
      }, 0.8, true),
    );
  frontage(S, R, 1, 0, -L);
  lamp(S, 1, -6);
  lamp(S, 1, -30);
  lamp(S, -1, -4, false);
  lamp(S, -1, -44, false);
  ground(S, -1, 9.1, 40, rough('#cdbb9c'));
  facing(S, -1, 19, z, (g) => {
    g.add(archWall(42, 9, 9, [-17, -12.4, -7.8, 7.8, 12.4, 17].map((x) => ({ x, w: 3, h: 5.4 })), red));
    g.add(M(box(41, 8, 0.2, 0), dark, 0, 4, 3.4));
    for (const y of [6.3, 9.2]) g.add(M(box(42.6, 0.45, 9.6, 0), white, 0, y, 0));
    for (let x = -20; x <= 20; x += 1.6) g.add(M(box(0.8, 0.8, 0.3, 0), white, x, 9.8, 4.5));
    for (const x of [-20, 20]) {
      g.add(M(box(4, 13, 10, 0), red, x, 6.5, 0));
      g.add(M(box(4.5, 0.5, 10.5, 0), white, x, 13, 0));
      g.add(M(cyl(0, 3, 4, 4), rough('#8a2f24'), x, 15, 0, 0, Math.PI / 4));
    }
    // clock tower
    g.add(M(box(7, 24, 7, 0), red, 0, 12, 1.4));
    g.add(archWall(7.2, 8, 0.6, [{ w: 4, h: 6.6 }], white).translateZ(5));
    g.add(M(box(4, 6.6, 0.2, 0), dark, 0, 3.3, 4.95));
    for (const y of [9.2, 15.5, 24]) g.add(M(box(7.8, 0.55, 7.8, 0), white, 0, y, 1.4));
    for (const x of [-3.4, 3.4]) g.add(M(box(0.6, 24, 0.6, 0), white, x, 12, 4.8));
    g.add(M(new THREE.PlaneGeometry(5, 5), face, 0, 19.8, 4.96));
    for (const s of [-1, 1]) g.add(M(new THREE.PlaneGeometry(5, 5), face, s * 3.55, 19.8, 1.4, 0, (s * Math.PI) / 2));
    g.add(M(cyl(0, 5.2, 6.5, 4), rough('#8a2f24'), 0, 27.4, 1.4, 0, Math.PI / 4));
    g.add(M(box(9, 1.3, 0.1, 0), sign('CHENNAI CENTRAL  சென்னை சென்ட்ரல்', '#ffd21a', '#111', 760), 0, 10.7, 5.2));
  });
  for (let i = 0; i < 5; i++) bystander(S, R, -8.3, -6 - i * 8, -1);
  cart(S, R, -7, -38, -1);
  return { S };
}

// ---------- Kolkata
/**
 * Howrah Bridge across four blocks. The top of the steel climbs to the first tower, dips over the
 * middle of the river, climbs to the second tower and comes down again.
 */
function howrah(part) {
  const S = new THREE.Group(),
    R = rng(90 + part),
    steel = rough('#96a3ae', 0.55),
    dark = rough('#6d7a86', 0.6),
    X = 10.2,
    top = (z) => {
      const u = (part * L - z) / (4 * L); // 0 to 1 along the whole bridge
      return u < 0.25 ? lerp(7, 34, u / 0.25) : u > 0.75 ? lerp(34, 7, (u - 0.75) / 0.25) : 13 + 21 * Math.pow(Math.abs(u - 0.5) / 0.25, 1.6);
    },
    bar = (a, b, w, m = steel) => {
      const A = new THREE.Vector3(...a),
        B = new THREE.Vector3(...b),
        o = M(box(w, w, A.distanceTo(B) + w * 0.5, 0), m);
      o.position.copy(A).lerp(B, 0.5);
      o.lookAt(B);
      S.add(o);
    };
  for (const s of [-1, 1]) {
    S.add(M(beam(0.9, 1.1), steel, s * X, 0.4, -L / 2));
    S.add(M(beam(0.1, 0.1), dark, s * 9.2, 1.35, -L / 2));
    for (let z = -1; z > -L; z -= 2) S.add(M(box(0.07, 1.2, 0.07, 0), dark, s * 9.2, 0.75, z));
    for (let z = 0; z > -L; z -= 8) {
      const y0 = top(z),
        y1 = top(z - 8),
        x = s * X;
      bar([x, y0, z], [x, y1, z - 8], 0.8);
      bar([x, 0.6, z], [x, y0, z], y0 > 30 ? 1.3 : 0.55);
      // K-shaped bracing, as on the real bridge
      const mid = (0.6 + y1) / 2;
      bar([x, 0.6, z], [x, mid, z - 8], 0.36, dark);
      bar([x, y0, z], [x, mid, z - 8], 0.36, dark);
      if (y0 > 18) bar([x, y0 / 2, z], [x, y1 / 2, z - 8], 0.3, dark);
    }
    lamp(S, s, -12, false);
    lamp(S, s, -36, false);
    for (let i = 0; i < 2; i++) bystander(S, R, s * 8, -R() * L, s);
    boats(S, R, s, 24);
  }
  for (let z = 0; z > -L; z -= 8) {
    const y = top(z);
    if (y < 9.5) continue;
    bar([-X, y, z], [X, y, z], 0.5);
    const low = Math.max(8.6, y - 5);
    if (y > 12) {
      bar([-X, low, z], [X, low, z], 0.4);
      bar([-X, low, z], [0, y, z], 0.28, dark);
      bar([X, low, z], [0, y, z], 0.28, dark);
    }
    bar([-X, y, z], [X, top(z - 8), z - 8], 0.24, dark);
    bar([X, y, z], [-X, top(z - 8), z - 8], 0.24, dark);
  }
  if (part === 0) S.add(M(box(9, 1.2, 0.12, 0), sign('HOWRAH BRIDGE  হাওড়া ব্রিজ', '#1c4fa0', '#fff', 800), 0, 7.6, -9), M(box(20.4, 0.4, 0.4, 0), steel, 0, 8.4, -9.1));
  return { S, water: [-1, 1] };
}
/** The Victoria Memorial, all white marble, beyond its garden and pool. */
function victoria() {
  const S = new THREE.Group(),
    R = rng(95),
    white = rough('#fbf7ee', 0.6),
    shade = rough('#dcd6c8'),
    dark = rough('#8b8678'),
    z = -24;
  park(S, R, 1);
  park(S, R, -1, { z });
  S.add(M(new THREE.PlaneGeometry(3, 30, 1, 7), mat('#4f86a8', { roughness: 0.08, metalness: 0.3 }), -11.4, 0.17, z, -Math.PI / 2));
  facing(S, -1, 24, z, (g) => {
    g.add(M(box(46, 1.6, 20, 0), shade, 0, 0.8, 0));
    g.add(M(box(38, 9, 13, 0), white, 0, 6, -1));
    for (const x of [-14.5, -10.5, 10.5, 14.5]) g.add(archWall(3.6, 7.6, 0.5, [{ w: 2, h: 5.6 }], shade).translateX(x).translateY(1.8).translateZ(5.7), M(box(2, 5.4, 0.1, 0), dark, x, 4.6, 5.62));
    g.add(archWall(12, 13.5, 3, [{ w: 6, h: 10 }], white).translateY(1.5).translateZ(6.4));
    g.add(M(box(6, 9.6, 0.2, 0), dark, 0, 6.3, 5.6));
    for (const y of [10.4, 15]) g.add(M(box(y > 12 ? 12.8 : 39, 0.6, y > 12 ? 4 : 14, 0), shade, 0, y, y > 12 ? 6.4 : -1));
    for (const x of [-20, 20])
      for (const q of [-7, 6]) {
        g.add(M(box(5, 13, 5, 0), white, x, 7, q));
        g.add(M(box(5.6, 0.5, 5.6, 0), shade, x, 13.4, q));
        chhatri(g, x, 13.6, q, 2, '#fbf7ee', '#fbf7ee');
      }
    g.add(M(box(14, 5, 12, 0), white, 0, 13, -2));
    for (let i = 0; i < 16; i++) g.add(M(cyl(0.35, 0.35, 4.2, 6), white, Math.cos(i * 0.3927) * 5.6, 17.4, Math.sin(i * 0.3927) * 5.6 - 2));
    g.add(M(cyl(4.9, 4.9, 4.4, 20), shade, 0, 17.4, -2));
    g.add(M(cyl(6.2, 6.2, 0.6, 24), white, 0, 19.7, -2));
    g.add(M(new THREE.SphereGeometry(5.6, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 19.9, -2));
    g.add(M(cyl(1.1, 1.3, 1.6, 10), white, 0, 26, -2), M(cyl(0.12, 0.5, 3.2, 8), dark, 0, 28, -2));
  });
  return { S };
}
/** The Maidan: open green, a tea stall and a cricket match that never ends. */
function maidan() {
  const S = new THREE.Group(),
    R = rng(96);
  for (const s of [-1, 1]) {
    park(S, R, s, { trees: s > 0 });
  }
  const wood = rough('#e3c27a');
  for (const z of [-15, -33]) for (const q of [-0.25, 0, 0.25]) S.add(M(cyl(0.05, 0.05, 1, 5), wood, -19 + q, 0.6, z));
  S.add(M(new THREE.PlaneGeometry(3, 20, 1, 5), rough('#cfae74'), -19, 0.15, -24, -Math.PI / 2));
  for (const [x, z] of [[-19.6, -16], [-18.2, -31], [-14, -20], [-25, -26], [-13, -33], [-28, -14]]) bystander(S, R, x, z, x > -19 ? 1 : -1);
  cart(S, R, -7.1, -40, -1);
  return { S };
}
/** A Durga Puja gate over the road, covered in bulbs. */
function pandal() {
  const S = bazaar(97, (S) => {
    const z = -24,
      red = rough('#c62828'),
      gold = rough('#ffc62e', 0.5),
      cream = rough('#fff3d6');
    group(S, 0, z, 0, (g) => {
      for (const s of [-1, 1]) {
        g.add(M(box(1.5, 9, 2, 0), red, s * 6.5, 4.5, 0));
        for (let y = 1; y < 9; y += 2) g.add(M(box(1.7, 0.3, 2.2, 0), gold, s * 6.5, y, 0));
        g.add(M(onion(1.1), gold, s * 6.5, 9, 0));
      }
      g.add(archWall(11.6, 4.4, 1.4, [{ w: 10, h: 2.6 }], cream).translateY(6));
      g.add(M(box(13, 1.6, 1.6, 0), red, 0, 11, 0), M(box(9, 1.6, 1.4, 0), cream, 0, 12.5, 0), M(box(5, 1.4, 1.2, 0), red, 0, 14, 0));
      g.add(M(onion(1.7, 16), gold, 0, 14.6, 0));
      g.add(M(box(9, 1.25, 0.1, 0), sign('শুভ দুর্গাপূজা', '#7b1022', '#ffe14d', 640), 0, 11, 0.86));
      // rows of bulbs along every edge
      const bulb = (x, y, i) => g.add(M(new THREE.OctahedronGeometry(0.13), mat(['#ffe14d', '#ff5a9e', '#7df5ff', '#8dff9a'][i % 4], { emissive: ['#ffc400', '#ff2f86', '#22c8ff', '#46ff8a'][i % 4], emissiveIntensity: 0.9 }), x, y, 1.05));
      for (let i = 0; i <= 24; i++) {
        bulb(-6.4 + (i * 12.8) / 24, 10.15, i);
        if (i > 3 && i < 21) bulb(-6.4 + (i * 12.8) / 24, 13.3, i + 1);
      }
      for (const s of [-1, 1]) for (let y = 0.8; y < 9; y += 0.7) bulb(s * 5.75, y, (y * 10) | 0);
    });
    for (const [c, d] of [['#ff2f86', 3], ['#ffa21f', -4], ['#22c8ff', 10]]) shine(S, 0, z + d, 11, 9, c, 0.6);
    S.add(garland([[-5.6, 6.6, z + 1.2], [-3, 7.9, z + 1.2], [0, 7.6, z + 1.2], [3, 7.9, z + 1.2], [5.6, 6.6, z + 1.2]], 0.3, 0.17));
    // strings of lights down the street
    const colours = ['#ffc400', '#ff2f86', '#46ff8a', '#22c8ff'];
    for (const q of [-8, -38])
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        S.add(M(new THREE.OctahedronGeometry(0.11), mat(colours[i % 4], { emissive: colours[i % 4], emissiveIntensity: 0.9 }), -8.5 + u * 17, 7.4 - Math.sin(u * Math.PI) * 1.3, q));
      }
  });
  return { S };
}

/** Every block a city's loop can name. S: the models. water: sides with water instead of land. */
export const BLOCKS = {
  a: () => ({ S: bazaar(11) }),
  b: () => ({ S: bazaar(4) }),
  c: () => ({ S: bazaar(23) }),
  d: () => ({ S: bazaar(8) }),
  rail: railBridge,
  marine: () => marineDrive(31),
  marine2: () => marineDrive(32),
  gateway: () => marineDrive(33, true),
  link: () => seaLink(false),
  linkTower: () => seaLink(true),
  fort: () => redFort(false),
  fortGate: () => redFort(true),
  lawnLeft: () => lawn(-1, 63),
  lawnRight: () => lawn(1, 64),
  avenue: () => avenue(65),
  indiaGate,
  lotus,
  qutub,
  blossom: () => blossomAvenue(70),
  blossom2: () => blossomAvenue(71),
  soudha,
  techPark: () => techPark(75),
  techPark2: () => techPark(76),
  jam: jamGantry,
  marina: () => marina(80),
  marina2: () => marina(81),
  lighthouse: () => marina(82, true),
  temple,
  tank,
  napier,
  central,
  howrahIn: () => howrah(0),
  howrah: () => howrah(1),
  howrah2: () => howrah(2),
  howrahOut: () => howrah(3),
  victoria,
  maidan,
  pandal,
};
