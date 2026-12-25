// Every vehicle, animal and person in the game, modelled in code.
// Forward is -z, one unit is one metre.
import { THREE, M, bake, box, cyl, sph, mat, paint, tex, tmat, rng, ss } from './core.js';

const chrome = () => mat('#dfe5ea', { roughness: 0.18, metalness: 0.95 });
const rubber = () => mat('#1b1b1e', { roughness: 0.9 });

// profile in (forward,y), extruded across x
export function exX(pts, w, bev = 0.03, hole) {
  const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  if (hole) s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: w - 2 * bev,
    bevelEnabled: bev > 0,
    bevelSize: bev,
    bevelThickness: bev,
    bevelOffset: -bev,
    bevelSegments: 1,
    curveSegments: 7,
  });
  g.translate(0, 0, -(w - 2 * bev) / 2);
  g.rotateY(Math.PI / 2);
  return g;
}
export function warp(g, f) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = f(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, ...v);
  }
  g.computeVertexNormals();
  return g;
}
export function curveShape(cmds) {
  const s = new THREE.Shape();
  for (const c of cmds) {
    if (c[0] === 'm') s.moveTo(c[1], c[2]);
    if (c[0] === 'l') s.lineTo(c[1], c[2]);
    if (c[0] === 'q') s.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    if (c[0] === 'c') s.bezierCurveTo(...c.slice(1));
  }
  return s;
}
export function flower(c, x, y, r, col, cen = '#ffd54a', n = 8) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.46, r * 0.26, a, 0, 7);
    c.fill();
  }
  c.fillStyle = cen;
  c.beginPath();
  c.arc(x, y, r * 0.3, 0, 7);
  c.fill();
}
function leaf(c, x, y, a, l, col) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l / 2, -l * 0.35, l, 0);
  c.quadraticCurveTo(l / 2, l * 0.35, 0, 0);
  c.fill();
  c.restore();
}
function eye(c, x, y, s, f = 1) {
  c.save();
  c.translate(x, y);
  c.scale(f * s, s);
  c.fillStyle = '#ff9d1e';
  c.beginPath();
  c.moveTo(-62, 6);
  c.quadraticCurveTo(0, -52, 66, -8);
  c.quadraticCurveTo(10, 44, -62, 6);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(-52, 4);
  c.quadraticCurveTo(0, -38, 54, -5);
  c.quadraticCurveTo(8, 32, -52, 4);
  c.fill();
  c.strokeStyle = '#111';
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = '#111';
  c.beginPath();
  c.arc(4, -2, 17, 0, 7);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(10, -8, 5, 0, 7);
  c.fill();
  c.restore();
}
export const SKINS = {
  classic: {
    name: 'SINGULARITY RIDE',
    body: '#0d8a4a',
    dark: '#06592f',
    roof: '#ffc21f',
    a: '#ff5a36',
    b: '#ffd23f',
    c: '#ff7bb0',
    seat: '#8a1f38',
  },
  truck: {
    name: 'HIGHWAY RANI',
    body: '#d81b66',
    dark: '#8c0f48',
    roof: '#18b6c9',
    a: '#ffd23f',
    b: '#fff3d6',
    c: '#7be04b',
    seat: '#3b2a8c',
  },
  neon: {
    name: 'BOLLYWOOD NIGHTS',
    glow: '#00e5ff',
    body: '#15172b',
    dark: '#090a14',
    roof: '#2a1f5e',
    a: '#00e5ff',
    b: '#ff3df2',
    c: '#9dff3d',
    seat: '#111',
  },
  royal: {
    name: 'BARAAT EXPRESS',
    body: '#c2410c',
    dark: '#7a2606',
    roof: '#fff0d0',
    a: '#ffd23f',
    b: '#fff3d6',
    c: '#ff8fa3',
    seat: '#6d1a36',
  },
};
function artTex(k, w, h, mode) {
  return tex(w, h, (c) => {
    c.fillStyle = k.body;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = k.b;
    c.lineWidth = 7;
    c.strokeRect(12, 12, w - 24, h - 24);
    c.strokeStyle = k.a;
    c.lineWidth = 3;
    c.strokeRect(24, 24, w - 48, h - 48);
    for (let x = 30; x < w - 20; x += 26) {
      c.fillStyle = ((x / 26) | 0) % 2 ? k.a : k.b;
      c.beginPath();
      c.arc(x, h - 18, 7, 0, 7);
      c.fill();
    }
    if (mode === 'rear') {
      eye(c, 120, 92, 1.25, 1);
      eye(c, w - 120, 92, 1.25, -1);
      flower(c, w / 2, 80, 46, k.c);
      flower(c, w / 2, 80, 25, k.a);
      [-1, 1].forEach((s) => {
        leaf(c, w / 2 + s * 46, 80, s > 0 ? -0.3 : 3.44, 44, k.b);
        leaf(c, w / 2 + s * 46, 86, s > 0 ? 0.4 : 2.7, 38, k.b);
      });
    } else {
      eye(c, w * 0.3, h * 0.5, 1.3, -1);
      flower(c, w * 0.7, h * 0.45, 52, k.c);
      flower(c, w * 0.7, h * 0.45, 28, k.a);
      flower(c, w * 0.88, h * 0.66, 26, k.a);
      flower(c, w * 0.53, h * 0.68, 24, k.b, k.a);
      leaf(c, w * 0.62, h * 0.72, 0.4, 46, k.b);
      leaf(c, w * 0.79, h * 0.28, -0.5, 46, k.b);
    }
  });
}
export function label(txt, o = {}) {
  const { w = 512, h = 96, bg = '#b71c1c', fg = '#ffe14d', font = 64, ff = 'Baloo', border, lit } = o;
  const draw = (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = h * 0.07;
      c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
    }
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let f = font;
    c.font = `800 ${f}px ${ff}`;
    while (c.measureText(txt).width > w * 0.9 && f > 10) {
      f -= 3;
      c.font = `800 ${f}px ${ff}`;
    }
    c.fillText(txt, w / 2, h * 0.55);
  };
  return tex(w, h, draw, 0.6, !!lit);
}
const mari = ['#ff8a00', '#ffc400', '#ff8a00', '#fff4d8'];
let mg;
export function garland(pts, step = 0.075, r = 0.05, cols = mari) {
  mg =
    mg ||
    (() => {
      const g = new THREE.IcosahedronGeometry(1, 1);
      const p = g.attributes.position,
        R = rng(4),
        m = {};
      for (let i = 0; i < p.count; i++) {
        const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join();
        const s = m[k] || (m[k] = 0.8 + R() * 0.3);
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
      }
      g.computeVertexNormals();
      return g;
    })();
  const cu = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const n = Math.ceil(cu.getLength() / step);
  const G = new THREE.Group();
  for (let i = 0; i <= n; i++) {
    const p = cu.getPointAt(i / n);
    const m = M(mg, mat(cols[i % cols.length], { roughness: 0.8 }), p.x, p.y, p.z, i, i * 2, 0);
    m.scale.setScalar(r);
    G.add(m);
  }
  return G;
}
function wheel(r, w) {
  const G = new THREE.Group();
  G.add(M(new THREE.TorusGeometry(r - w * 0.42, w * 0.45, 8, 16), rubber(), 0, 0, 0, 0, Math.PI / 2));
  G.add(
    M(
      cyl(r * 0.68, r * 0.68, w * 0.55),
      mat('#c9ced3', { metalness: 0.7, roughness: 0.35 }),
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  G.add(M(cyl(r * 0.25, r * 0.25, w * 0.75), mat('#d32f2f'), 0, 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28;
    G.add(
      M(
        cyl(r * 0.09, r * 0.09, w * 0.62, 8),
        mat('#444'),
        0,
        Math.cos(a) * r * 0.45,
        Math.sin(a) * r * 0.45,
        0,
        0,
        Math.PI / 2,
      ),
    );
  }
  const b = bake(G);
  return b;
}
const skin = '#a5683f';
export function faceTex(sk, o = {}) {
  return tex(256, 128, (c) => {
    c.fillStyle = sk;
    c.fillRect(0, 0, 256, 128);
    const X = 64;
    /*u .25 -> +z*/ [-1, 1].forEach((s) => {
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(X + s * 12, 58, 6.4, 7.4, 0, 0, 7);
      c.fill();
      c.fillStyle = '#24130a';
      c.beginPath();
      c.arc(X + s * 12, 58.5, 5, 0, 7);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(X + s * 13 + 2, 57, 1.8, 0, 7);
      c.fill();
      c.strokeStyle = '#24130a';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(X + s * 6, 46);
      c.quadraticCurveTo(X + s * 14, 41, X + s * 21, 47);
      c.stroke();
    });
    c.fillStyle = '#fff';
    c.strokeStyle = '#5a2414';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(X - 13, 75);
    c.quadraticCurveTo(X, 79, X + 13, 75);
    c.quadraticCurveTo(X, 94, X - 13, 76);
    c.fill();
    c.stroke();
    if (o.stache) {
      c.fillStyle = '#1a0f08';
      c.beginPath();
      c.moveTo(X - 20, 70);
      c.quadraticCurveTo(X, 60, X + 20, 70);
      c.quadraticCurveTo(X, 77, X - 20, 70);
      c.fill();
    }
    if (o.bindi) {
      c.fillStyle = '#d50032';
      c.beginPath();
      c.arc(X, 42, 3.4, 0, 7);
      c.fill();
    }
    c.fillStyle = 'rgba(230,90,70,.25)';
    [-1, 1].forEach((s) => {
      c.beginPath();
      c.arc(X + s * 23, 71, 7, 0, 7);
      c.fill();
    });
  });
}
export function driver() {
  const G = new THREE.Group();
  const sk = mat(skin),
    wh = mat('#fbf3e2', { roughness: 0.85 }),
    red = mat('#d3202f', { roughness: 0.7 });
  G.add(M(new THREE.CapsuleGeometry(0.17, 0.28, 4, 10), wh, 0, 0.3, 0));
  G.add(M(box(0.37, 0.36, 0.3, 0.09), red, 0, 0.33, 0.0));
  G.add(M(box(0.13, 0.38, 0.32, 0.05), wh, 0, 0.33, -0.01));
  const hd = M(sph(0.155, 18, 12), tmat(faceTex(skin), { roughness: 0.65 }), 0, 0.71, 0, 0, Math.PI, 0);
  G.add(hd);
  for (let i = 0; i < 4; i++)
    G.add(
      M(
        new THREE.TorusGeometry(0.135 - 0.012 * i, 0.052, 6, 16),
        red,
        0,
        0.8 + i * 0.045,
        0.01 * i,
        Math.PI / 2 + 0.12 * (i % 2 ? 1 : -1),
        0,
        0,
      ),
    );
  G.add(M(sph(0.1), red, 0, 0.93, 0.02));
  G.add(M(sph(0.03), mat('#ffd23f', { metalness: 0.8, roughness: 0.3 }), 0, 0.86, -0.18));
  [-1, 1].forEach((s) => {
    G.add(M(new THREE.CapsuleGeometry(0.055, 0.26, 4, 10), wh, s * 0.23, 0.36, -0.12, 1.05, 0, s * 0.12));
    G.add(M(sph(0.055), sk, s * 0.25, 0.27, -0.34));
    G.add(M(new THREE.CapsuleGeometry(0.075, 0.26, 4, 10), wh, s * 0.1, 0.05, -0.16, 1.4, 0, 0));
  });
  return G;
}
export function makeAuto(skinName = 'classic', paintwork = {}) {
  const k = { ...SKINS[skinName], ...paintwork };
  const G = new THREE.Group(),
    S = new THREE.Group();
  const body = paint(k.body),
    dk = paint(k.dark),
    roof = mat(k.roof, { roughness: 0.5 }),
    ch = chrome(),
    blk = mat('#17181b', { roughness: 0.5 });
  // tub
  const tub = curveShape([
    ['m', -1.28, 0.42],
    ['l', -1.02, 0.36],
    ['q', -1.0, 0.62, -0.78, 0.62],
    ['q', -0.56, 0.62, -0.54, 0.36],
    ['l', -0.3, 0.33],
    ['l', -0.28, 0.86],
    ['l', -1.24, 0.9],
    ['q', -1.3, 0.9, -1.28, 0.42],
  ]);
  S.add(M(exX(tub, 1.36, 0.05), body));
  S.add(M(box(1.2, 0.3, 1.0, 0.05), blk, 0, 0.5, 0.78));
  S.add(M(box(1.2, 0.07, 1.2, 0.02), dk, 0, 0.33, -0.18));
  S.add(M(box(1.26, 0.05, 1.1, 0.02), ch, 0, 0.29, -0.1));
  // nose
  const tp = (x, y, z) => {
    const f = -z;
    return [x * (1 - 0.42 * ss(0.6, 1.42, f)), y, z];
  };
  const nose = curveShape([
    ['m', 0.6, 0.32],
    ['l', 0.95, 0.4],
    ['q', 1.08, 0.5, 1.3, 0.5],
    ['q', 1.42, 0.62, 1.34, 0.8],
    ['q', 1.24, 1.0, 1.02, 1.03],
    ['l', 0.86, 1.03],
    ['l', 0.6, 0.4],
  ]);
  S.add(M(warp(exX(nose, 1.24, 0.06), tp), body));
  const apr = curveShape([
    ['m', 1.335, 0.6],
    ['q', 1.4, 0.7, 1.34, 0.8],
    ['l', 1.37, 0.8],
    ['q', 1.44, 0.7, 1.38, 0.58],
  ]);
  S.add(M(warp(exX(apr, 0.9, 0.005), tp), mat(k.b)));
  // windshield + frame
  const wsA = [1.0, 1.02],
    wsB = [0.74, 1.62];
  const ln = Math.hypot(0.26, 0.6),
    an = Math.atan2(0.26, 0.6);
  const mid = [(wsA[0] + wsB[0]) / 2, (wsA[1] + wsB[1]) / 2];
  const glass = mat('#bfe6ee', { transparent: true });
  S.add(M(box(1.02, ln, 0.015, 0), glass, 0, mid[1], -mid[0], an, 0, 0));
  [-1, 1].forEach((s) =>
    S.add(M(box(0.07, ln + 0.08, 0.07, 0.03), body, s * 0.54, mid[1], -mid[0], an, 0, -s * 0.0)),
  );
  S.add(M(box(1.12, 0.07, 0.08, 0.03), body, 0, 1.03, -1.0));
  S.add(M(box(0.03, 0.42, 0.02, 0), blk, 0.18, mid[1] - 0.03, -mid[0] - 0.02, an, 0, 0.5));
  S.add(
    M(
      box(1.04, 0.15, 0.02, 0),
      tmat(label('HORN OK PLEASE', { bg: '#c81e2b' })),
      0,
      1.47,
      -0.835,
      -an,
      Math.PI,
      0,
    ),
  );
  // canopy
  const cz = curveShape([
    ['m', 0.8, 1.6],
    ['q', 0.72, 1.76, 0.3, 1.8],
    ['l', -0.7, 1.8],
    ['q', -1.16, 1.78, -1.24, 1.5],
    ['l', -1.28, 0.88],
    ['l', -0.62, 0.88],
    ['l', -0.62, 1.3],
    ['q', -0.6, 1.6, -0.36, 1.62],
    ['l', 0.8, 1.55],
  ]);
  S.add(
    M(
      warp(exX(cz, 1.4, 0.07), (x, y, z) => [
        x * (y > 1.5 ? 1 - 0.1 * ss(1.5, 1.8, y) : 1) * (1 - 0.12 * ss(0.4, 0.8, -z)),
        y + (1 - Math.abs(x) / 0.7) * 0.05 * ss(1.7, 1.8, y),
        z,
      ]),
      roof,
    ),
  );
  [-0.95, -0.5, 0, 0.45].forEach((f) =>
    S.add(
      M(box(1.06, 0.02, 0.035, 0.01), mat(k.a), 0, 1.842 - (f < -0.9 ? 0.055 : 0) - (f > 0.4 ? 0.03 : 0), -f),
    ),
  );
  [-1, 1].forEach((s) => {
    S.add(M(box(0.05, 0.72, 0.05, 0.02), blk, s * 0.6, 1.22, 0.3 + 0.0));
    S.add(M(box(0.03, 0.03, 0.8, 0.01), ch, s * 0.67, 0.98, -0.1));
    S.add(M(box(0.03, 0.09, 1.4, 0.01), mat(k.a), s * 0.665, 1.6, 0.0));
    for (let i = 0; i < 9; i++) S.add(M(sph(0.028, 8, 6), mat(k.b), s * 0.665, 1.54, -0.62 + i * 0.16));
  });
  // rear
  S.add(
    M(
      box(0.78, 0.3, 0.02, 0.01),
      mat('#16242c', { roughness: 0.12, metalness: 0.2 }),
      0,
      1.38,
      1.268,
      -0.06,
      0,
      0,
    ),
  );
  S.add(M(box(0.86, 0.38, 0.015, 0.01), mat(k.a), 0, 1.38, 1.258, -0.06, 0, 0));
  S.add(
    M(
      box(1.18, 0.36, 0.015, 0),
      tmat(artTex(k, 640, 200, 'rear'), { roughness: 0.35 }),
      0,
      0.71,
      1.292,
      -0.04,
    ),
  );
  S.add(
    M(
      box(0.92, 0.115, 0.015, 0),
      tmat(label('HORN OK PLEASE', { bg: '#c81e2b', border: '#ffd23f' })),
      0,
      1.085,
      1.285,
      -0.05,
    ),
  );
  S.add(M(box(1.34, 0.09, 0.1, 0.03), ch, 0, 0.47, 1.33));
  S.add(
    M(
      box(0.52, 0.13, 0.015, 0),
      tmat(label('MH 02 AR 2027', { bg: '#ffd21a', fg: '#111', font: 72, border: '#111' })),
      0,
      0.36,
      1.36,
    ),
  );
  const tl = mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.6 }),
    ind = mat('#ff9d1e', { emissive: '#ff8a00', emissiveIntensity: 1 });
  [-1, 1].forEach((s) => {
    S.add(M(cyl(0.065, 0.065, 0.04), tl, s * 0.52, 0.96, 1.27, Math.PI / 2));
    S.add(M(cyl(0.045, 0.045, 0.04), ind, s * 0.52, 0.83, 1.31, Math.PI / 2));
    S.add(M(box(0.24, 0.2, 0.015, 0), blk, s * 0.55, 0.26, 1.16));
    S.add(
      M(
        box(0.72, 0.4, 0.012, 0),
        tmat(artTex(k, 512, 288, 'side'), { roughness: 0.35 }),
        s * 0.684,
        0.72,
        0.78,
        0,
        (s * Math.PI) / 2,
        0,
      ),
    );
    // front lights
    S.add(M(cyl(0.1, 0.085, 0.08), ch, s * 0.3, 0.82, -1.26, Math.PI / 2));
    S.add(
      M(sph(0.085), mat('#fff7dc', { emissive: '#ffe9a8', emissiveIntensity: 1.3 }), s * 0.3, 0.82, -1.275),
    );
    S.add(M(sph(0.04), ind, s * 0.42, 0.68, -1.2));
    S.add(M(cyl(0.012, 0.012, 0.26, 8), ch, s * 0.66, 1.2, -0.86, 0, 0, s * -1.0));
    S.add(M(box(0.13, 0.19, 0.03, 0.03), blk, s * 0.78, 1.27, -0.86));
    S.add(M(box(0.11, 0.17, 0.01, 0.02), ch, s * 0.78, 1.27, -0.842));
  });
  S.add(
    M(
      box(0.42, 0.1, 0.02, 0),
      tmat(label('AUTORICK', { bg: '#ffd21a', fg: '#111', border: '#111' })),
      0,
      0.71,
      -1.44,
      0.0,
      Math.PI,
      0,
    ),
  );
  // front mudguard
  S.add(
    M(
      exX(
        (() => {
          const s = new THREE.Shape();
          s.absarc(1.08, 0.24, 0.33, 0.1, Math.PI - 0.3, false);
          s.absarc(1.08, 0.24, 0.28, Math.PI - 0.3, 0.1, true);
          return s;
        })(),
        0.24,
        0.01,
      ),
      body,
    ),
  );
  S.add(M(cyl(0.03, 0.03, 0.5, 10), ch, 0, 0.45, -1.02, 0.25));
  // interior
  const seat = mat(k.seat, { roughness: 0.7 });
  S.add(M(box(1.14, 0.16, 0.46, 0.06), seat, 0, 0.92, 0.72));
  S.add(M(box(1.14, 0.46, 0.12, 0.05), seat, 0, 1.2, 1.02, -0.12));
  S.add(M(box(0.66, 0.14, 0.36, 0.05), seat, 0, 0.78, -0.26));
  S.add(M(box(0.6, 0.4, 0.3, 0.04), dk, 0, 0.55, -0.24));
  S.add(M(cyl(0.018, 0.018, 0.7, 8), ch, 0, 1.02, -0.78, 0, 0, Math.PI / 2));
  [-1, 1].forEach((s) => S.add(M(cyl(0.026, 0.026, 0.13, 8), blk, s * 0.32, 1.02, -0.78, 0, 0, Math.PI / 2)));
  const d = driver();
  d.scale.setScalar(0.84);
  d.position.set(0, 0.78, -0.3);
  S.add(d);
  // topper
  const top = new THREE.Shape();
  top.moveTo(-0.46, 0);
  top.lineTo(-0.46, 0.14);
  top.quadraticCurveTo(-0.3, 0.2, -0.2, 0.22);
  top.quadraticCurveTo(0, 0.42, 0.2, 0.22);
  top.quadraticCurveTo(0.3, 0.2, 0.46, 0.14);
  top.lineTo(0.46, 0);
  const tg = new THREE.ExtrudeGeometry(top, {
    depth: 0.05,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 1,
  });
  S.add(M(tg, paint(k.a), 0, 1.79, -0.58));
  S.add(
    M(
      box(0.8, 0.14, 0.01, 0),
      tmat(label(k.name, { bg: k.dark, fg: '#fff3d6', border: k.b })),
      0,
      1.88,
      -0.6,
      0,
      Math.PI,
      0,
    ),
  );
  S.add(
    M(
      box(0.8, 0.14, 0.01, 0),
      tmat(label(k.name, { bg: k.dark, fg: '#fff3d6', border: k.b })),
      0,
      1.88,
      -0.51,
    ),
  );
  ['#ff3d3d', '#ffd23f', '#35c759', '#ff3d3d', '#3da5ff'].forEach((c, i) =>
    S.add(
      M(
        sph(0.042),
        mat(c, { emissive: c, emissiveIntensity: 0.8 }),
        -0.44 + i * 0.22,
        [1.98, 2.06, 2.17, 2.06, 1.98][i],
        -0.55,
      ),
    ),
  );
  if (k.glow)
    // light tubes along the sills and under the canopy
    [-1, 1].forEach((s) => {
      S.add(M(box(0.03, 0.035, 1.5, 0), mat(k.glow, { emissive: k.glow, emissiveIntensity: 1.1 }), s * 0.7, 0.4, 0.3));
      S.add(M(box(0.025, 0.03, 1.3, 0), mat(k.b, { emissive: k.b, emissiveIntensity: 1.1 }), s * 0.69, 1.66, 0));
    });
  // garlands
  S.add(
    garland(
      [
        [-0.56, 1.56, -0.86],
        [-0.5, 1.3, -0.95],
        [-0.54, 1.08, -1.03],
      ],
      0.07,
      0.045,
    ),
  );
  S.add(
    garland(
      [
        [0.56, 1.56, -0.86],
        [0.5, 1.3, -0.95],
        [0.54, 1.08, -1.03],
      ],
      0.07,
      0.045,
    ),
  );
  S.add(
    garland(
      [
        [-0.42, 1.05, -1.08],
        [-0.24, 0.94, -1.27],
        [0, 0.87, -1.36],
        [0.24, 0.94, -1.27],
        [0.42, 1.05, -1.08],
      ],
      0.07,
      0.05,
      ['#ff8a00', '#fff4d8', '#ffc400', '#ff5a9e'],
    ),
  );
  S.add(
    garland(
      [
        [-0.66, 1.62, 1.2],
        [-0.36, 1.5, 1.33],
        [0, 1.62, 1.26],
        [0.36, 1.5, 1.33],
        [0.66, 1.62, 1.2],
      ],
      0.075,
      0.046,
    ),
  );
  [-1, 1].forEach((s) =>
    S.add(
      garland(
        [
          [s * 0.68, 1.58, 1.16],
          [s * 0.71, 1.3, 1.22],
          [s * 0.71, 1.06, 1.24],
        ],
        0.075,
        0.045,
      ),
    ),
  );
  G.add(bake(S));
  // moving bits
  const wR = [-1, 1].map((s) => {
    const w = wheel(0.27, 0.15);
    w.position.set(s * 0.6, 0.27, 0.78);
    G.add(w);
    return w;
  });
  const wf = wheel(0.25, 0.14);
  wf.position.set(0, 0.25, -1.08);
  G.add(wf);
  G.add(
    bake(
      (() => {
        const g = new THREE.Group();
        g.add(M(cyl(0.008, 0.008, 0.6, 6), ch, 0.5, 2.05, 0.9));
        return g;
      })(),
    ),
  );
  const ft = tex(120, 80, (c) => {
    c.fillStyle = '#ff9933';
    c.fillRect(0, 0, 120, 27);
    c.fillStyle = '#fff';
    c.fillRect(0, 27, 120, 27);
    c.fillStyle = '#138808';
    c.fillRect(0, 54, 120, 27);
    c.strokeStyle = '#000080';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(60, 40, 10, 0, 7);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.moveTo(60, 40);
      c.lineTo(60 + 10 * Math.cos(i * 0.5236), 40 + 10 * Math.sin(i * 0.5236));
      c.lineWidth = 0.8;
      c.stroke();
    }
  });
  const flag = new THREE.Group();
  flag.add(bake(new THREE.Group().add(M(new THREE.PlaneGeometry(0.42, 0.28), tmat(ft), 0.21, 0, 0))));
  flag.position.set(0.5, 2.21, 0.9);
  G.add(flag);
  G.userData.tick = (t, dist) => {
    for (const w of [...wR, wf]) w.rotation.x = -dist / 0.26;
    flag.rotation.y = -Math.PI / 2 + Math.sin(t * 14) * 0.25;
  };
  return G;
}

// ---------- traffic
function winStrip() {
  return mat('#1c2a35', { roughness: 0.1, metalness: 0.3 });
}
export function makeTaxi(col = '#17181b', top = '#ffc21f', sign = true, { plate = 'MH 01 BK 9024', stripe } = {}) {
  const S = new THREE.Group(),
    b = paint(col),
    t = paint(top),
    gl = winStrip(),
    ch = chrome();
  const low = curveShape([
    ['m', -1.9, 0.35],
    ['l', 1.9, 0.35],
    ['q', 2.02, 0.5, 1.96, 0.72],
    ['q', 1.9, 0.84, 1.0, 0.9],
    ['l', -1.35, 0.92],
    ['q', -1.95, 0.92, -1.97, 0.75],
    ['l', -1.98, 0.45],
  ]);
  S.add(M(exX(low, 1.66, 0.07), b));
  const cab = curveShape([
    ['m', 1.02, 0.88],
    ['q', 0.5, 1.42, 0.35, 1.44],
    ['l', -0.85, 1.44],
    ['q', -1.1, 1.4, -1.5, 0.9],
  ]);
  S.add(
    M(
      warp(exX(cab, 1.5, 0.05), (x, y, z) => [x * (1 - 0.14 * ss(0.9, 1.44, y)), y, z]),
      gl,
    ),
  );
  S.add(M(box(1.3, 0.08, 1.35, 0.04), t, 0, 1.45, 0.25));
  [-1, 1].forEach((s) => {
    S.add(M(box(0.05, 0.6, 0.08, 0.02), t, s * 0.7, 1.16, 0.22, 0, 0, s * 0.13));
    S.add(M(box(0.05, 0.06, 2.3, 0.02), t, s * 0.8, 0.9, 0.2));
    if (stripe) S.add(M(box(0.03, 0.13, 3.3, 0), mat(stripe), s * 0.83, 0.66, 0));
    S.add(
      M(
        box(0.36, 0.13, 0.05, 0.02),
        mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.2 }),
        s * 0.58,
        0.74,
        1.96,
      ),
    );
    S.add(
      M(
        cyl(0.09, 0.09, 0.05),
        mat('#fff', { emissive: '#ffeec0', emissiveIntensity: 1 }),
        s * 0.6,
        0.68,
        -1.96,
        Math.PI / 2,
      ),
    );
    S.add(M(box(0.1, 0.14, 0.08, 0.03), b, s * 0.88, 1.0, -0.7));
    [-1.2, 1.2].forEach((z) => {
      const w = wheel(0.31, 0.2);
      w.position.set(s * 0.74, 0.31, z);
      S.add(w);
    });
  });
  S.add(M(box(1.6, 0.1, 0.1, 0.03), ch, 0, 0.45, 1.98));
  S.add(M(box(1.6, 0.1, 0.1, 0.03), ch, 0, 0.45, -1.98));
  S.add(M(box(0.5, 0.12, 0.02, 0), tmat(label(plate, { bg: '#ffd21a', fg: '#111' })), 0, 0.6, 2.0));
  if (stripe) S.add(M(box(1.2, 0.1, 0.03, 0), mat(stripe), 0, 0.8, 1.97));
  if (sign)
    S.add(
      M(
        box(0.5, 0.17, 0.16, 0.04),
        tmat(label('TAXI', { bg: '#ffc21f', fg: '#111', w: 200 }), { emissive: '#664400' }),
        0,
        1.57,
        0.1,
      ),
    );
  return bake(S);
}
export function makeBus({ col, side, route, single }) {
  const S = new THREE.Group(),
    b = paint(col),
    cr = paint('#fff0cf'),
    gl = winStrip();
  const H = single ? 2.75 : 4.1;
  S.add(M(box(2.3, H - 0.5, 8.4, 0.16), b, 0, H / 2 + 0.25, 0));
  S.add(M(box(2.34, 0.13, 8.44, 0.05), cr, 0, 2.28, 0));
  S.add(M(box(2.2, 0.12, 8.2, 0.05), cr, 0, H + 0.02, 0));
  [-1, 1].forEach((s) => {
    for (let f = 0; f < (single ? 1 : 2); f++)
      for (let i = 0; i < 7; i++)
        S.add(M(box(0.05, 0.72, 0.94, 0.04), gl, s * 1.14, 1.72 + f * 1.62, -3.4 + i * 1.13));
    S.add(
      M(
        box(0.02, 0.36, 6.4, 0),
        tmat(
          tex(1024, 64, (c) => {
            c.fillStyle = '#ffd23f';
            c.fillRect(0, 0, 1024, 64);
            c.fillStyle = '#7a0f1c';
            c.font = '800 50px Baloo';
            c.textAlign = 'center';
            c.fillText(side, 512, 50, 980);
          }),
        ),
        s * 1.165,
        1.05,
        0,
        0,
        s > 0 ? 0 : 0,
        0,
      ),
    );
    [-2.6, 2.5].forEach((z) => {
      const w = wheel(0.46, 0.3);
      w.position.set(s * 1.0, 0.46, z);
      S.add(w);
    });
    S.add(
      M(
        box(0.2, 0.34, 0.05, 0.03),
        mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.3 }),
        s * 0.96,
        0.95,
        4.21,
      ),
    );
  });
  if (!single) S.add(M(box(1.7, 0.75, 0.05, 0.05), gl, 0, 3.34, 4.2), M(box(1.9, 0.9, 0.05, 0.05), gl, 0, 3.3, -4.2));
  S.add(M(box(1.5, 0.8, 0.05, 0.05), gl, 0, single ? 1.72 : 1.75, 4.2));
  S.add(
    M(
      box(2.0, 0.36, 0.04, 0),
      tmat(label(route, { bg: '#10130f', fg: '#ffb21a', border: '#333' }), { emissive: '#553300' }),
      0,
      single ? 2.42 : 2.62,
      4.215,
    ),
  );
  S.add(M(box(2.2, 0.16, 0.12, 0.04), mat('#222'), 0, 0.52, 4.22));
  S.add(
    M(box(1.3, 0.26, 0.02, 0), tmat(label('KEEP DISTANCE', { bg: '#ffd23f', fg: '#7a0f1c' })), 0, 0.98, 4.22),
  );
  S.add(M(box(1.9, 1, 0.05, 0.05), gl, 0, 1.75, -4.2));
  return bake(S);
}
/** The old Kolkata taxi: round in every direction. */
export function makeAmbassador({ body, stripe, plate }) {
  const S = new THREE.Group(),
    b = paint(body),
    gl = winStrip(),
    ch = chrome(),
    round = (k) => (x, y, z) => [x * (1 - k * ss(0.75, 1.5, y)) * (1 - 0.13 * ss(1.2, 2, Math.abs(z))), y, z];
  const low = curveShape([
    ['m', -1.8, 0.34],
    ['l', 1.8, 0.34],
    ['q', 2.02, 0.5, 1.9, 0.78],
    ['q', 1.7, 1.02, 0.95, 1.0],
    ['l', -1.1, 1.0],
    ['q', -1.75, 1.0, -1.93, 0.66],
    ['l', -1.92, 0.42],
  ]);
  S.add(M(warp(exX(low, 1.66, 0.12), round(0)), b));
  const cab = curveShape([
    ['m', 0.86, 0.95],
    ['q', 0.55, 1.5, 0.15, 1.56],
    ['l', -0.55, 1.56],
    ['q', -1.05, 1.5, -1.3, 0.95],
  ]);
  S.add(M(warp(exX(cab, 1.44, 0.1), round(0.2)), b));
  S.add(M(box(0.98, 0.3, 0.05, 0.05), gl, 0, 1.28, 1.08, -0.55));
  S.add(M(box(1.04, 0.32, 0.05, 0.05), gl, 0, 1.27, -0.67, 0.6));
  for (const s of [-1, 1]) {
    for (const z of [-0.18, 0.5]) S.add(M(box(0.04, 0.27, 0.54, 0.04), gl, s * 0.64, 1.25, z, 0, 0, s * 0.18));
    S.add(M(box(0.03, 0.1, 3.1, 0), mat(stripe), s * 0.835, 0.72, 0));
    S.add(M(sph(0.36, 14, 8), b, s * 0.66, 0.72, -1.3), M(sph(0.34, 14, 8), b, s * 0.66, 0.68, 1.35)); // wings
    S.add(M(cyl(0.12, 0.12, 0.1), mat('#fff', { emissive: '#ffeec0', emissiveIntensity: 1 }), s * 0.62, 0.78, -1.86, Math.PI / 2));
    S.add(M(box(0.13, 0.26, 0.06, 0.03), mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.2 }), s * 0.68, 0.72, 1.74));
    for (const z of [-1.2, 1.2]) {
      const w = wheel(0.31, 0.2);
      w.position.set(s * 0.72, 0.31, z);
      S.add(w);
    }
  }
  for (const z of [-1.95, 1.95]) S.add(M(box(1.5, 0.11, 0.1, 0.03), ch, 0, 0.44, z));
  for (let i = -3; i <= 3; i++) S.add(M(box(0.05, 0.3, 0.04, 0), ch, i * 0.1, 0.7, -1.93));
  S.add(M(box(0.5, 0.12, 0.02, 0), tmat(label(plate, { bg: '#ffd21a', fg: '#111' })), 0, 0.6, 1.93));
  S.add(M(box(0.5, 0.17, 0.16, 0.04), tmat(label('TAXI', { bg: '#1d3f8f', fg: '#fff', w: 200 })), 0, 1.66, -0.1));
  return bake(S);
}
/** A Kolkata tram: two old wooden cars on rails. */
export function makeTram() {
  const S = new THREE.Group(),
    cream = paint('#f6ead0'),
    blue = paint('#1f5fa8'),
    grey = mat('#7c858d', { roughness: 0.6 }),
    dark = mat('#26262a'),
    gl = winStrip();
  for (const [z, n] of [[-3.45, 0], [3.45, 1]]) {
    S.add(M(box(2.2, 1.35, 6.4, 0.2), blue, 0, 1.2, z));
    S.add(M(box(2.2, 1.25, 6.4, 0.16), cream, 0, 2.45, z));
    S.add(M(box(2.0, 0.26, 6.1, 0.12), grey, 0, 3.15, z));
    S.add(M(box(1.7, 0.4, 5, 0), dark, 0, 0.42, z));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) S.add(M(box(0.05, 0.72, 0.74, 0.03), gl, s * 1.1, 2.4, z - 2.4 + i * 0.96));
      S.add(M(box(0.02, 0.12, 6.2, 0), mat('#ffd23f'), s * 1.11, 1.72, z));
      for (const q of [-1.6, 1.6]) S.add(M(cyl(0.36, 0.36, 0.12, 14), grey, s * 0.72, 0.36, z + q, 0, 0, Math.PI / 2));
    }
    for (const e of [-1, 1]) {
      S.add(M(box(1.6, 0.8, 0.05, 0.04), gl, 0, 2.42, z + e * 3.2));
      if ((e < 0) === !n) S.add(M(box(1.5, 0.3, 0.05, 0), tmat(label('5  SHYAMBAZAR', { bg: '#10130f', fg: '#ffb21a', border: '#333' })), 0, 3.02, z + e * 3.22));
    }
  }
  S.add(M(box(0.3, 0.2, 0.9, 0), dark, 0, 0.7, 0));
  const back = 6.68;
  S.add(M(box(1.5, 0.34, 0.03, 0), tmat(label('I STOP FOR NOBODY', { bg: '#ffd23f', fg: '#1d3f8f' })), 0, 1.3, back));
  for (const s of [-1, 1]) S.add(M(box(0.2, 0.2, 0.05, 0.03), mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.3 }), s * 0.9, 0.85, back));
  // pantograph and the pole that reaches for the wire
  S.add(M(cyl(0.03, 0.03, 2.4, 6), dark, 0, 4.1, -2.6, 0.75));
  S.add(M(box(1.2, 0.06, 0.1, 0), dark, 0, 4.98, -1.78));
  return bake(S);
}
/** A cycle rickshaw with its hood up. */
export function makeCycle(col = '#d81b60', shirt = '#4fc3f7') {
  const S = new THREE.Group(),
    dark = mat('#26262a', { roughness: 0.6 }),
    c = paint(col),
    sk = mat(skin),
    sh = mat(shirt, { roughness: 0.8 }),
    trousers = mat('#5d4037', { roughness: 0.9 });
  const spoked = (x, z) => {
    S.add(M(new THREE.TorusGeometry(0.33, 0.03, 6, 18), dark, x, 0.36, z, 0, Math.PI / 2));
    for (let i = 0; i < 3; i++) S.add(M(cyl(0.01, 0.01, 0.64, 4), mat('#c9ced3'), x, 0.36, z, i * 1.047));
  };
  spoked(0, -0.95);
  for (const s of [-1, 1]) spoked(s * 0.48, 0.55);
  S.add(M(cyl(0.025, 0.025, 1.3, 6), c, 0, 0.62, -0.35, Math.PI / 2 - 0.12));
  S.add(M(cyl(0.02, 0.02, 0.75, 6), c, 0, 0.72, -0.85, 0.2), M(cyl(0.018, 0.018, 0.5, 6), dark, 0, 1.08, -0.78, 0, 0, Math.PI / 2));
  S.add(M(box(0.86, 0.36, 0.7, 0.05), c, 0, 0.72, 0.55), M(box(0.8, 0.12, 0.55, 0.05), mat('#fff3d6'), 0, 0.95, 0.5));
  // the hood, in painted segments
  for (let i = 0; i < 5; i++) {
    const a = -0.15 + i * 0.42;
    S.add(M(box(0.9, 0.36, 0.03, 0), mat(i % 2 ? '#ffd23f' : col, { roughness: 0.8 }), 0, 1.28 + Math.sin(a + 0.4) * 0.45, 0.42 + Math.cos(a + 0.4) * 0.5, -a - 0.4 + 0.3));
  }
  S.add(M(box(0.8, 0.26, 0.02, 0), tmat(label('SLOW IS ALSO SPEED', { bg: '#1465b8', fg: '#ffe14d', border: '#ffd23f' })), 0, 0.74, 0.92));
  S.add(M(box(0.12, 0.07, 0.03, 0), mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.3 }), 0, 0.5, 0.92));
  // the driver, standing on the pedals
  S.add(M(new THREE.CapsuleGeometry(0.16, 0.36, 4, 10), sh, 0, 1.36, -0.3, -0.35), M(sph(0.15, 14, 10), sk, 0, 1.82, -0.46), M(sph(0.158, 12, 6), mat('#17100c'), 0, 1.86, -0.43));
  for (const s of [-1, 1]) {
    S.add(M(new THREE.CapsuleGeometry(0.05, 0.42, 4, 8), sh, s * 0.21, 1.32, -0.58, 1.0));
    S.add(M(new THREE.CapsuleGeometry(0.07, 0.5, 4, 8), trousers, s * 0.11, 0.82, -0.34 + s * 0.1, s * 0.3));
  }
  return bake(S);
}
export function makeTruck() {
  const S = new THREE.Group(),
    k = { body: '#1465b8', a: '#ff5a36', b: '#ffd23f', c: '#ff7bb0' },
    or = paint('#ff7a1a'),
    bl = paint('#1465b8');
  S.add(M(box(2.2, 1.75, 4.6, 0.05), bl, 0, 1.75, 0.9));
  S.add(M(box(2.3, 0.14, 4.7, 0.04), or, 0, 2.65, 0.9));
  const load = mat('#d9b56a', { roughness: 1 });
  const R = rng(7);
  for (let i = 0; i < 14; i++)
    S.add(M(sph(0.55, 12, 8), load, (R() - 0.5) * 1.4, 2.72 + R() * 0.25, -0.9 + i * 0.27));
  S.add(M(box(2.14, 1.5, 1.5, 0.14), or, 0, 1.65, -2.2));
  S.add(M(box(1.8, 0.62, 0.05, 0.04), winStrip(), 0, 1.95, -2.96));
  S.add(
    M(
      box(2.12, 1.66, 0.02, 0),
      tmat(
        tex(640, 512, (c) => {
          c.fillStyle = '#1465b8';
          c.fillRect(0, 0, 640, 512);
          c.strokeStyle = '#ffd23f';
          c.lineWidth = 16;
          c.strokeRect(16, 16, 608, 480);
          c.strokeStyle = '#ff5a36';
          c.lineWidth = 7;
          c.strokeRect(38, 38, 564, 436);
          c.fillStyle = '#ff5a36';
          c.fillRect(70, 60, 500, 92);
          c.fillStyle = '#ffe14d';
          c.font = '800 74px Baloo';
          c.textAlign = 'center';
          c.fillText('HORN OK PLEASE', 320, 132, 480);
          flower(c, 320, 290, 96, '#ff7bb0');
          flower(c, 320, 290, 56, '#ffd23f', '#ff5a36');
          eye(c, 140, 280, 1.4, 1);
          eye(c, 500, 280, 1.4, -1);
          c.fillStyle = '#fff';
          c.font = '800 50px Baloo';
          c.fillText('फिर मिलेंगे', 320, 448);
        }),
        { roughness: 0.4 },
      ),
      0,
      1.74,
      3.215,
    ),
  );
  S.add(M(box(2.2, 0.16, 0.14, 0.04), mat('#222'), 0, 0.72, 3.2));
  [-1, 1].forEach((s) => {
    S.add(
      M(
        box(0.24, 0.16, 0.05, 0.02),
        mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.3 }),
        s * 0.92,
        0.74,
        3.28,
      ),
    );
    S.add(M(box(0.5, 0.5, 0.03, 0), mat('#111'), s * 0.75, 0.4, 3.1));
    [-2.1, 1.2, 2.2].forEach((z) => {
      const w = wheel(0.46, 0.32);
      w.position.set(s * 0.92, 0.46, z);
      S.add(w);
    });
    for (let i = 0; i < 5; i++)
      S.add(
        M(
          box(0.03, 1.2, 0.6, 0.02),
          mat(['#ff5a36', '#ffd23f', '#ff7bb0', '#ffd23f', '#35c759'][i]),
          s * 1.11,
          1.78,
          -0.9 + i * 0.92,
        ),
      );
  });
  S.add(
    garland(
      [
        [-1.05, 2.6, 3.3],
        [-0.5, 2.35, 3.35],
        [0, 2.55, 3.32],
        [0.5, 2.35, 3.35],
        [1.05, 2.6, 3.3],
      ],
      0.11,
      0.075,
    ),
  );
  return bake(S);
}
export function makeScooter(col = '#2aa9e0', hel = '#ffd23f', shirt = '#ff7043') {
  const S = new THREE.Group(),
    b = paint(col);
  const pr = curveShape([
    ['m', -0.8, 0.55],
    ['q', -0.82, 0.8, -0.4, 0.82],
    ['l', 0.1, 0.78],
    ['l', 0.12, 0.38],
    ['l', 0.5, 0.36],
    ['l', 0.72, 1.0],
    ['l', 0.8, 0.98],
    ['q', 0.72, 0.4, 0.52, 0.26],
    ['l', -0.1, 0.26],
    ['q', -0.6, 0.3, -0.8, 0.55],
  ]);
  S.add(M(exX(pr, 0.38, 0.06), b));
  S.add(M(box(0.32, 0.1, 0.75, 0.04), mat('#2a1a14'), 0, 0.86, 0.28));
  [-0.62, 0.62].forEach((z) => {
    const w = wheel(0.24, 0.12);
    w.position.set(0, 0.24, z);
    S.add(w);
  });
  S.add(M(cyl(0.02, 0.02, 0.62, 8), mat('#222'), 0, 1.08, -0.68, 0, 0, Math.PI / 2));
  S.add(M(sph(0.07), mat('#fff', { emissive: '#ffeec0', emissiveIntensity: 1 }), 0, 0.98, -0.78));
  S.add(
    M(
      box(0.2, 0.08, 0.04, 0.02),
      mat('#c40d08', { emissive: '#e00804', emissiveIntensity: 1.5 }),
      0,
      0.7,
      0.82,
    ),
  );
  const sh = mat(shirt, { roughness: 0.8 }),
    sk = mat(skin);
  S.add(M(new THREE.CapsuleGeometry(0.18, 0.34, 6, 14), sh, 0, 1.24, 0.18, -0.1));
  S.add(M(sph(0.17), paint(hel), 0, 1.72, 0.12));
  S.add(M(box(0.26, 0.09, 0.06, 0.03), mat('#111'), 0, 1.7, -0.02));
  [-1, 1].forEach((s) => {
    S.add(M(new THREE.CapsuleGeometry(0.055, 0.46, 4, 8), sh, s * 0.24, 1.26, -0.2, 1.15, 0, 0));
    S.add(M(new THREE.CapsuleGeometry(0.08, 0.4, 4, 8), mat('#283593'), s * 0.15, 0.86, -0.02, 1.35, 0, 0));
    S.add(M(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), mat('#283593'), s * 0.16, 0.6, -0.3));
  });
  return bake(S);
}
export function makeCow() {
  const S = new THREE.Group(),
    w = mat('#fbf4e8', { roughness: 0.85 }),
    g = mat('#d9c7b4', { roughness: 0.9 }),
    pk = mat('#e8a598'),
    hn = mat('#c98b3a', { roughness: 0.4 });
  const E = (r, m, x, y, z, sx, sy, sz, rx = 0) => {
    const o = M(sph(r, 14, 10), m, x, y, z, rx);
    o.scale.set(sx, sy, sz);
    S.add(o);
  };
  E(0.45, w, 0, 1.05, 0.1, 0.9, 0.95, 1.75);
  E(0.3, w, 0, 1.42, -0.42, 0.75, 0.75, 1);
  E(0.24, w, 0, 1.32, -0.78, 0.8, 1.2, 1.1, 0.5);
  E(0.21, w, 0, 1.55, -1.05, 0.85, 1, 1.3, 0.5);
  E(0.12, pk, 0, 1.42, -1.26, 1, 0.8, 0.8);
  [-1, 1].forEach((s) => {
    E(0.032, mat('#111'), s * 0.155, 1.62, -1.12, 1, 1, 1);
    E(0.12, w, s * 0.27, 1.62, -0.95, 1.3, 0.35, 0.6);
    S.add(
      M(new THREE.TorusGeometry(0.17, 0.035, 8, 14, 2.2), hn, s * 0.2, 1.8, -0.95, 0, 0, s > 0 ? -0.9 : 1.95),
    );
    [-0.5, 0.62].forEach((z) => {
      S.add(M(cyl(0.095, 0.075, 0.85, 12), w, s * 0.23, 0.45, z));
      S.add(M(cyl(0.08, 0.09, 0.1, 12), mat('#3a2a20'), s * 0.23, 0.05, z));
    });
  });
  E(0.13, pk, 0, 0.7, 0.5, 1, 0.7, 1);
  S.add(M(cyl(0.025, 0.02, 0.7, 8), w, 0, 0.95, 0.92, -0.15));
  E(0.07, mat('#4a3526'), 0, 0.58, 0.98, 1, 1.7, 1);
  S.add(
    garland(
      [
        [-0.24, 1.5, -0.62],
        [-0.3, 1.15, -0.72],
        [0, 0.88, -0.9],
        [0.3, 1.15, -0.72],
        [0.24, 1.5, -0.62],
      ],
      0.085,
      0.062,
      ['#ff8a00', '#ffc400', '#ff5a9e'],
    ),
  );
  S.add(M(sph(0.04), mat('#d50032'), 0, 1.72, -1.22));
  const c = tmat(label('✿ ❀ ✿ ❀ ✿', { bg: '#c2185b', fg: '#ffd23f', border: '#ffd23f' }));
  const cl = M(
    new THREE.CylinderGeometry(0.445, 0.445, 0.8, 20, 1, true, -1.5, 3),
    c,
    0,
    1.06,
    0.2,
    Math.PI / 2,
    0,
    Math.PI,
  );
  cl.rotation.set(Math.PI / 2, Math.PI, 0);
  cl.scale.set(0.96, 1, 1.0);
  S.add(cl);
  return bake(S);
}
export function makePerson(o = {}) {
  const { sari, kurta = '#ff9d1e', sk = '#9c623c', stache, hair = '#17100c', turban, shades } = o;
  const G = new THREE.Group(),
    S = new THREE.Group();
  const c = mat(sari || kurta, { roughness: 0.8 }),
    s2 = mat(sari ? '#ffd23f' : '#fbf3e2', { roughness: 0.85 }),
    sm = mat(sk);
  if (sari) {
    S.add(M(cyl(0.16, 0.27, 0.85, 20), c, 0, 0.45, 0));
    S.add(M(cyl(0.272, 0.28, 0.07, 20), s2, 0, 0.06, 0));
    S.add(M(new THREE.CapsuleGeometry(0.155, 0.25, 4, 10), mat('#ffd23f'), 0, 1.02, 0));
    S.add(M(box(0.15, 0.62, 0.36, 0.05), c, 0.05, 1.02, 0, 0, 0, 0.55));
    S.add(M(box(0.2, 0.75, 0.04, 0.02), c, -0.13, 0.92, -0.2));
  } else {
    S.add(M(cyl(0.17, 0.22, 0.62, 20), c, 0, 0.78, 0));
    S.add(M(new THREE.CapsuleGeometry(0.17, 0.22, 4, 10), c, 0, 1.08, 0));
    [-1, 1].forEach((s) => {
      S.add(M(cyl(0.075, 0.06, 0.5, 12), s2, s * 0.09, 0.27, 0));
      S.add(M(box(0.1, 0.07, 0.2, 0.03), mat('#4a2b17'), s * 0.09, 0.035, 0.03));
    });
  }
  S.add(M(cyl(0.055, 0.06, 0.1), sm, 0, 1.36, 0));
  S.add(M(sph(0.155, 18, 12), tmat(faceTex(sk, { bindi: !!sari, stache })), 0, 1.52, 0));
  const hr = mat(hair, { roughness: 0.5 });
  const hm = M(new THREE.SphereGeometry(0.167, 16, 8, 0, 6.3, 0, 1.5), hr, 0, 1.535, -0.015, -0.42);
  S.add(hm);
  if (sari) S.add(M(sph(0.085), hr, 0, 1.55, -0.19));
  if (turban) {
    const t = mat(turban, { roughness: 0.7 }),
      gold = mat('#ffd23f', { metalness: 0.6, roughness: 0.3 });
    for (let i = 0; i < 3; i++)
      S.add(M(new THREE.TorusGeometry(0.135 - 0.02 * i, 0.055, 6, 14), t, 0, 1.6 + i * 0.05, 0, Math.PI / 2 - 0.12));
    S.add(M(sph(0.1), t, 0, 1.7, -0.02));
    S.add(M(sph(0.035), gold, 0, 1.66, 0.17));
    S.add(garland([[-0.17, 1.28, 0.08], [-0.12, 0.95, 0.2], [0, 0.82, 0.22], [0.12, 0.95, 0.2], [0.17, 1.28, 0.08]], 0.06, 0.04));
  }
  if (shades) {
    const b = mat('#0c0c10', { roughness: 0.15 });
    for (const s of [-1, 1]) S.add(M(box(0.115, 0.075, 0.03), b, s * 0.068, 1.54, 0.143, 0, s * 0.35));
    S.add(M(box(0.05, 0.015, 0.02, 0), b, 0, 1.55, 0.16));
  }
  G.add(bake(S));
  const arm = (s) => {
    const A = new THREE.Group();
    const B = new THREE.Group();
    B.add(M(new THREE.CapsuleGeometry(0.048, 0.22, 4, 10), sari ? s2 : c, 0, -0.14, 0));
    B.add(M(new THREE.CapsuleGeometry(0.04, 0.2, 4, 10), sm, 0, -0.38, 0));
    B.add(M(sph(0.052), sm, 0, -0.53, 0));
    A.add(bake(B));
    A.position.set(s * 0.2, 1.2, 0);
    G.add(A);
    return A;
  };
  const L = arm(-1),
    Rr = arm(1);
  L.rotation.z = -0.15;
  Rr.rotation.z = 0.15;
  G.userData = { L, R: Rr };
  return G;
}

export const coinG = () => {
  const g = new THREE.Group();
  g.add(
    M(
      cyl(0.36, 0.36, 0.07, 28),
      mat('#ffc21f', { metalness: 0.75, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.8 }),
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  const t = tmat(
    tex(128, 128, (c) => {
      c.fillStyle = '#ffd23f';
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#c77d00';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(64, 64, 52, 0, 7);
      c.stroke();
      c.fillStyle = '#a85f00';
      c.font = '800 88px Baloo';
      c.textAlign = 'center';
      c.fillText('₹', 64, 95);
    }),
    { metalness: 0.4, roughness: 0.3, emissive: '#553300' },
  );
  [0, 1].forEach((i) =>
    g.add(M(new THREE.CircleGeometry(0.34, 28), t, 0, 0, i ? -0.037 : 0.037, 0, i ? Math.PI : 0, 0)),
  );
  return bake(g);
};
