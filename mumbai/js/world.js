// The endless Mumbai street. A handful of 48 m blocks are modelled once at load and then
// laid end to end in front of the player, sharing the same geometry.
import { THREE, M, bake, box, cyl, sph, mat, tex, tmat, patch, twin, rng, lerp, night, wet } from './core.js';
import { garland, label, makePerson, warp, curveShape, exX } from './models.js';

export const BLOCK = 48;
const AHEAD = 6;
const WALLS = ['#f2a65a', '#e98074', '#7fc8a9', '#6fb7d6', '#f4d06f', '#d98cb3', '#c7b198', '#8fa8d9', '#e8b4a0'];
const SHOPS = [
  ['चाय  CHAI POINT', '#7a2e0e', '#ffe08a'],
  ['SHARMA SWEETS', '#c2185b', '#fff'],
  ['KIRANA STORE', '#1b5e20', '#ffe14d'],
  ['VADA PAV', '#d84315', '#fff'],
  ['SAREE PALACE', '#6a1b9a', '#ffd23f'],
  ['MOBILE REPAIR', '#0d47a1', '#fff'],
  ['PAAN  पान', '#1b5e20', '#fff'],
  ['RAJU TAILORS', '#b71c1c', '#ffe14d'],
  ['जूस  JUICE', '#ef6c00', '#fff'],
  ['BOOKS & PENS', '#00695c', '#fff'],
];
const pick = (R, a) => a[(R() * a.length) | 0];

function facade(R, col) {
  return tmat(
    tex(
      512,
      768,
      (c, W, H) => {
        c.fillStyle = col;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) {
          c.fillStyle = `rgba(${R() < 0.5 ? '60,40,30' : '255,250,240'},${R() * 0.07})`;
          c.fillRect(R() * W, R() * H, 20 + R() * 120, 30 + R() * 260);
        }
        const nx = 4,
          ny = 5;
        for (let j = 0; j < ny; j++) {
          c.fillStyle = 'rgba(255,245,225,.5)';
          c.fillRect(0, (j * H) / ny, W, 10);
          c.fillStyle = 'rgba(60,30,20,.28)';
          c.fillRect(0, (j * H) / ny + 10, W, 6);
          for (let i = 0; i < nx; i++) {
            const x = (i * W) / nx + 24,
              y = (j * H) / ny + 38,
              w = W / nx - 48,
              h = 88;
            c.fillStyle = '#fdf1dc';
            c.fillRect(x - 7, y - 7, w + 14, h + 14);
            const lit = R() < 0.3;
            c.fillStyle = lit ? '#fff04d' : '#35505f';
            c.fillRect(x, y, w, h);
            if (!lit) {
              c.fillStyle = 'rgba(255,255,255,.16)';
              c.beginPath();
              c.moveTo(x, y + h);
              c.lineTo(x + w * 0.7, y);
              c.lineTo(x + w, y);
              c.lineTo(x + w * 0.3, y + h);
              c.fill();
            }
            c.fillStyle = pick(R, ['#2e7d6b', '#b5532d', '#2f5f9e', '#7b3f61']);
            c.fillRect(x - 7, y - 7, 15, h + 14);
            c.fillRect(x + w - 8, y - 7, 15, h + 14);
            c.strokeStyle = 'rgba(20,20,20,.6)';
            c.lineWidth = 2.5;
            for (let b = 1; b < 4; b++) {
              c.beginPath();
              c.moveTo(x + (b * w) / 4, y);
              c.lineTo(x + (b * w) / 4, y + h);
              c.stroke();
            }
          }
        }
      },
      0.6,
    ),
  );
}
function shopFront(R) {
  return tmat(
    tex(512, 256, (c) => {
      c.fillStyle = '#3a2418';
      c.fillRect(0, 0, 512, 256);
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#ffdc93');
      g.addColorStop(1, '#a8622a');
      c.fillStyle = g;
      c.fillRect(16, 14, 480, 242);
      for (let r = 0; r < 3; r++) {
        c.fillStyle = '#6b3d1c';
        c.fillRect(16, 72 + r * 58, 480, 7);
        for (let x = 24; x < 480; ) {
          const w = 12 + R() * 26,
            h = 18 + R() * 28;
          c.fillStyle = pick(R, ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#ec407a', '#fff8e1']);
          c.fillRect(x, 72 + r * 58 - h, w, h);
          x += w + 4;
        }
      }
      c.fillStyle = '#5a3216';
      c.fillRect(16, 200, 480, 56);
    }, 0.6, true),
  );
}
const awning = (col) =>
  tmat(
    tex(256, 64, (c) => {
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#fff8ea' : col;
        c.fillRect(i * 16, 0, 16, 64);
      }
    }),
  );

let kit;
function makeKit() {
  const R = rng(4);
  kit = {
    walls: WALLS.map((c) => facade(R, c)),
    signs: SHOPS.map(([s, bg, fg]) => tmat(label(s, { bg, fg, border: fg, w: 768, h: 128, font: 92, lit: true }))),
    shops: [0, 1, 2, 3].map(() => shopFront(R)),
    awnings: ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa'].map(awning),
    conc: mat('#cdbba3', { roughness: 0.95 }),
    dark: mat('#2b2622', { roughness: 0.9 }),
    leaf: ['#3f8f3a', '#5aa845', '#2f7533'].map((c) => mat(c, { roughness: 0.9 })),
    palm: mat('#4c9a3c', { roughness: 0.8, side: THREE.DoubleSide }),
    bark: mat('#6b4a2f', { roughness: 1 }),
  };
}

const NEON = ['#ff2f86', '#22c8ff', '#ffa21f', '#46ff8a', '#a45bff'];
/** Remember a patch of coloured light on the ground. They become one mesh per block. */
function shine(S, x, z, w, l, color, power) {
  (S.userData.shine ||= []).push({ x, z, w, l, color, power });
}
let shineMat;
function shineMesh(list) {
  shineMat ||= patch(
    new THREE.MeshBasicMaterial({
      map: softSpot(),
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const pos = [],
    uv = [],
    col = [],
    c = new THREE.Color();
  for (const q of list) {
    c.set(q.color).multiplyScalar(q.power);
    const y = q.y ?? (Math.abs(q.x) > 5.5 ? 0.215 : 0.035);
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) {
      // y given: a halo standing up around a lamp, otherwise a patch lying on the ground
      if (q.y) pos.push(q.x + (a * q.w) / 2, y - (b * q.l) / 2, q.z);
      else pos.push(q.x + (a * q.w) / 2, y, q.z + (b * q.l) / 2);
      uv.push(a / 2 + 0.5, b / 2 + 0.5);
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, shineMat);
  m.name = 'shine';
  m.renderOrder = 1;
  return m;
}
export function softSpot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const k = c.getContext('2d'),
    g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.35, '#777');
  g.addColorStop(0.7, '#1c1c1c');
  g.addColorStop(1, '#000');
  k.fillStyle = g;
  k.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- pieces of street. s is the side: -1 left, 1 right
function building(S, R, s, zc, w) {
  const { conc, dark } = kit,
    fl = 2 + ((R() * 4) | 0),
    h = 3.4 + fl * 2.9,
    d = 8,
    x = s * (8.6 + d / 2),
    fx = s * 8.6;
  const g = new THREE.BoxGeometry(d, h - 3.2, w - 0.25),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * fl) / 5);
  S.add(M(g, pick(R, kit.walls), x, 3.2 + (h - 3.2) / 2, zc));
  S.add(M(box(d, 3.2, w - 0.25, 0), conc, x + s * 0.25, 1.6, zc));
  S.add(M(box(d + 0.4, 0.25, w, 0), conc, x, h + 0.1, zc));
  S.add(M(new THREE.PlaneGeometry(w - 1, 2.3), pick(R, kit.shops), fx + s * 0.23, 1.25, zc, 0, (-s * Math.PI) / 2));
  S.add(M(box(0.12, 0.85, w - 0.9, 0), mat('#222'), fx - s * 0.02, 3.05, zc));
  S.add(M(new THREE.PlaneGeometry(w - 1.05, 0.75), pick(R, kit.signs), fx - s * 0.1, 3.05, zc, 0, (-s * Math.PI) / 2));
  // neon tube under the sign, and the colour it throws on a wet road
  const neon = NEON[Math.floor(Math.abs(zc * 7 + s * 3)) % NEON.length];
  S.add(M(box(0.06, 0.07, w - 1.1, 0), mat(neon, { emissive: neon, emissiveIntensity: 0.35 }), fx - s * 0.14, 2.6, zc));
  shine(S, s * 4.4, zc + 2, 3.4, w * 1.4, neon, 0.4);
  const a = M(new THREE.PlaneGeometry(w - 1, 1.5), pick(R, kit.awnings), fx - s * 0.72, 2.42, zc);
  a.rotation.order = 'YXZ';
  a.rotation.set(-1.15, (-s * Math.PI) / 2, 0);
  S.add(a);
  for (let f = 1; f <= fl; f++) {
    if (R() > 0.6) continue;
    const y = 3.65 + (f - 1) * 2.9,
      bw = w * 0.38,
      z = zc + (R() - 0.5) * w * 0.45;
    S.add(M(box(1, 0.14, bw, 0), conc, fx - s * 0.5, y, z));
    S.add(M(box(0.05, 0.06, bw, 0), dark, fx - s * 0.98, y + 0.85, z));
    for (let q = 0; q <= 6; q++)
      S.add(M(box(0.04, 0.85, 0.04, 0), dark, fx - s * 0.98, y + 0.43, z - bw / 2 + (q * bw) / 6));
    if (R() < 0.6)
      for (let q = 0; q < 4; q++)
        S.add(
          M(
            box(0.03, 0.6, 0.42, 0),
            mat(pick(R, ['#ff5a8a', '#ffd23f', '#3fc1c9', '#ff8a3d', '#ffffff', '#8e6bd6']), { roughness: 0.95 }),
            fx - s,
            y + 0.52,
            z - bw / 2 + 0.4 + q * 0.62,
          ),
        );
  }
  if (R() < 0.45) S.add(M(cyl(0.8, 0.8, 1.2, 12), mat('#23272b'), x, h + 0.8, zc));
}
function tree(S, R, x, z) {
  S.add(M(cyl(0.14, 0.2, 3, 8), kit.bark, x, 1.5, z));
  for (let i = 0; i < 7; i++)
    S.add(
      M(
        new THREE.IcosahedronGeometry(0.85 + R() * 0.5, 1),
        kit.leaf[i % 3],
        x + (R() - 0.5) * 1.7,
        3.5 + R() * 1.4,
        z + (R() - 0.5) * 1.9,
      ),
    );
}
function palm(S, x, z, s) {
  for (let i = 0; i < 7; i++) {
    S.add(M(cyl(0.12, 0.15, 0.95, 7), kit.bark, x, 0.45 + i * 0.88, z, 0, 0, -0.05 * s));
    x += 0.045 * s;
  }
  for (let i = 0; i < 9; i++) {
    const g = warp(new THREE.PlaneGeometry(0.55, 2.5, 2, 5), (px, y) => {
      const u = (y + 1.25) / 2.5;
      return [px * (1 - u * 0.85), 0.5 * Math.sin(u * 2.6) - u * u * 1.1 - Math.abs(px) * 0.5, u * 2.4];
    });
    S.add(M(g, kit.palm, x, 6.4, z, 0, (i / 9) * 6.28, 0));
  }
}
function cart(S, R, x, z, s) {
  S.add(M(box(1, 0.1, 1.6), mat('#8b5a2b'), x, 0.85, z));
  S.add(M(box(0.95, 0.4, 1.5), mat(pick(R, ['#1e88e5', '#e53935', '#43a047'])), x, 0.6, z));
  for (const q of [-0.55, 0.55])
    S.add(M(new THREE.TorusGeometry(0.28, 0.04, 6, 14), kit.dark, x - s * 0.5, 0.3, z + q, 0, Math.PI / 2));
  S.add(M(cyl(0.025, 0.025, 1.7, 6), kit.dark, x, 1.7, z));
  const col = pick(R, ['#e53935', '#ff9800', '#d81b60']);
  for (let i = 0; i < 8; i++)
    S.add(
      M(
        new THREE.ConeGeometry(1.25, 0.45, 2, 1, true, i * 0.785, 0.785),
        mat(i % 2 ? '#fff3d6' : col, { side: THREE.DoubleSide }),
        x,
        2.6,
        z,
      ),
    );
  const fruit = ['#ff9800', '#fdd835', '#7cb342', '#e53935'];
  for (let i = 0; i < 20; i++)
    S.add(M(sph(0.1, 7, 5), mat(fruit[i % 4]), x - 0.35 + (i % 4) * 0.23, 0.97, z - 0.65 + ((i / 4) | 0) * 0.32));
}
function bystander(S, R, x, z, s) {
  const p = makePerson(
    R() < 0.5
      ? { sari: pick(R, ['#e91e63', '#00897b', '#7b1fa2', '#f4511e']) }
      : { kurta: pick(R, ['#fff3e0', '#4fc3f7', '#ffb300', '#81c784']), stache: R() < 0.5 },
  );
  p.position.set(x, 0.18, z);
  p.rotation.y = -s * (0.6 + R() * 0.9);
  S.add(p);
}
function lamp(S, s, z, wires = true) {
  const x = s * 6;
  S.add(M(cyl(0.06, 0.09, 6.6, 7), kit.dark, x, 3.3, z));
  S.add(M(box(1.6, 0.08, 0.08, 0), kit.dark, x - s * 0.75, 6.6, z));
  S.add(M(box(0.6, 0.08, 0.22, 0), mat('#fff3cf', { emissive: '#ffd58a', emissiveIntensity: 0.5 }), x - s * 1.4, 6.54, z));
  shine(S, s * 4.4, z + 1, 6, 11, '#ffb060', 0.3);
  shine(S, x - s * 1.4, z + 0.1, 2.4, 2.4, '#ffc98a', 0.8);
  S.userData.shine.at(-1).y = 6.5;
  if (!wires) return;
  for (let k = 0; k < 3; k++) {
    const y = 5.6 + k * 0.3,
      c = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(x + s * 0.3 * k, y - 0.7, z - 12),
        new THREE.Vector3(x, y, z - 24),
      );
    S.add(M(new THREE.TubeGeometry(c, 8, 0.016, 3), kit.dark));
  }
}
function bunting(S, z, flowers) {
  if (flowers) {
    const pts = [];
    for (let q = 0; q <= 12; q++)
      pts.push([-8.5 + (q * 17) / 12, 7.2 - Math.sin((q / 12) * Math.PI) * 1.1 - (q % 2 ? 0.35 : 0), z]);
    S.add(garland(pts, 0.32, 0.18));
    return;
  }
  const cols = ['#ff9933', '#ffffff', '#138808', '#e91e63', '#ffd23f', '#29b6f6'];
  for (let q = 0; q < 26; q++) {
    const u = (q + 0.5) / 26,
      x = -8.5 + u * 17,
      y = 7.1 - Math.sin(u * Math.PI) * 1.2,
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.27, y, z, x, y - 0.6, z, x + 0.27, y, z], 3));
    g.computeVertexNormals();
    S.add(M(g, mat(cols[q % 6], { side: THREE.DoubleSide, roughness: 0.9 })));
  }
}

/** One side of a block: buildings from z0 to z1 with trees, carts and people in front. */
function frontage(S, R, s, z0, z1) {
  const n = Math.round((z0 - z1) / 9.6),
    raw = Array.from({ length: n }, () => 8 + R() * 4),
    k = (z0 - z1) / raw.reduce((a, b) => a + b, 0);
  let z = z0;
  for (const r0 of raw) {
    const w = r0 * k,
      zc = z - w / 2;
    building(S, R, s, zc, w);
    const r = R(),
      x = s * 6.95,
      pz = zc + (R() - 0.5) * 3;
    if (r < 0.36) tree(S, R, x, pz);
    else if (r < 0.52) palm(S, x, pz, s);
    else if (r < 0.78) cart(S, R, x, pz, s);
    if (R() < 0.7) bystander(S, R, s * (7.6 + R() * 0.6), zc + (R() - 0.5) * w * 0.8, s);
    z -= w;
  }
}
function bazaar(seed) {
  const R = rng(seed),
    S = new THREE.Group();
  for (const s of [-1, 1]) {
    frontage(S, R, s, 0, -BLOCK);
    lamp(S, s, -6);
    lamp(S, s, -30);
  }
  bunting(S, -18, seed % 2 === 0);
  return S;
}
/** The local train crosses overhead on an old stone bridge. */
function railBridge() {
  const R = rng(77),
    S = new THREE.Group(),
    stone = mat('#8d6f5e', { roughness: 0.95 }),
    trim = mat('#c9b08f', { roughness: 0.9 }),
    steel = mat('#3f6d68', { roughness: 0.6 });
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
  const sign = tmat(label('DADAR   दादर', { bg: '#ffd21a', fg: '#111', border: '#111', w: 640, h: 110, font: 84 }));
  S.add(M(box(5.6, 0.95, 0.1, 0), sign, 0, 6.55, -21.25));
  return S;
}
function localTrain() {
  const S = new THREE.Group(),
    white = mat('#efe9f2', { roughness: 0.4 }),
    purple = mat('#6a2c91', { roughness: 0.4 }),
    dark = mat('#1c2a35', { roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const x = i * 20.6;
    S.add(M(box(20, 2.7, 3, 0.2), white, x, 9, 0));
    for (const z of [-1.51, 1.51]) {
      S.add(M(box(19.6, 0.7, 0.04, 0), purple, x, 8.2, z));
      S.add(M(box(19.6, 0.25, 0.04, 0), purple, x, 10.05, z));
      for (let k = -8; k <= 8; k += 4) S.add(M(box(1.5, 2, 0.06, 0), dark, x + k, 8.75, z));
      for (let k = -6; k <= 6; k += 4) S.add(M(box(1.9, 0.75, 0.05, 0), dark, x + k, 9.25, z));
    }
  }
  return bake(S, { cast: false });
}
/** Marine Drive: open sea, promenade and palms on the left. */
function marineDrive(seed) {
  const R = rng(seed),
    S = new THREE.Group(),
    wall = mat('#e7d8bf', { roughness: 0.9 });
  frontage(S, R, 1, 0, -BLOCK);
  lamp(S, 1, -6);
  lamp(S, 1, -30);
  S.add(M(box(0.7, 0.75, BLOCK, 0), wall, -9.3, 0.5, -BLOCK / 2));
  for (let z = -4; z > -BLOCK; z -= 12) palm(S, -8.2, z, -1);
  for (let z = -10; z > -BLOCK; z -= 24) lamp(S, -1, z, false);
  for (let i = 0; i < 34; i++) {
    const r = box(1.1 + R() * 0.8, 0.55, 0.55, 0);
    S.add(
      M(r, mat('#8f8a86', { roughness: 1 }), -10.6 - R() * 2.6, -0.4 - R() * 0.5, -R() * BLOCK, R() * 3, R() * 3, R() * 3),
    );
  }
  for (let i = 0; i < 4; i++) bystander(S, R, -8.7, -R() * BLOCK, 1);
  const sailC = mat('#fff4dc', { side: THREE.DoubleSide });
  for (let i = 0; i < 2; i++) {
    const x = -45 - R() * 60,
      z = -R() * BLOCK;
    S.add(M(exX(curveShape([['m', -2.2, 0.9], ['l', 2.4, 1.1], ['q', 1.6, 0, 0, 0], ['q', -1.8, 0, -2.2, 0.9]]), 1.3), mat('#b5452c'), x, -1.6, z, 0, 0.8));
    S.add(M(new THREE.ConeGeometry(1.6, 4.4, 3, 1), sailC, x, 1.9, z).rotateY(0.4));
  }
  return S;
}

// ---------- surfaces that repeat
function repeatTexture(w, h, draw, rx, ry) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}
const surface = (map, roughness, extra = {}, kind = '') => patch(new THREE.MeshStandardMaterial({ map, roughness, ...extra }), kind);

function roadMaterial() {
  const R = rng(5);
  return surface(
    repeatTexture(
      1024,
      1024,
      (c, W, H) => {
        const im = c.createImageData(W, H);
        for (let i = 0; i < W * H; i++) {
          const n = (R() - 0.5) * 22;
          im.data.set([70 + n, 66 + n, 72 + n, 255], i * 4);
        }
        c.putImageData(im, 0, 0);
        for (let i = 0; i < 9; i++) {
          c.fillStyle = `rgba(20,18,24,${0.1 + R() * 0.12})`;
          c.fillRect(R() * W, R() * H * 0.8, 60 + R() * 180, 40 + R() * 180);
        }
        for (const lane of [1 / 6, 3 / 6, 5 / 6])
          for (const s of [-1, 1]) {
            const x = W * lane + s * 70,
              g = c.createLinearGradient(x - 40, 0, x + 40, 0);
            g.addColorStop(0, 'rgba(15,14,20,0)');
            g.addColorStop(0.5, 'rgba(15,14,20,.28)');
            g.addColorStop(1, 'rgba(15,14,20,0)');
            c.fillStyle = g;
            c.fillRect(x - 40, 0, 80, H);
          }
        c.fillStyle = 'rgba(255,250,235,.92)';
        for (const x of [1 / 3, 2 / 3])
          for (const y of [60, 572]) c.fillRect(x * W - 7, y, 14, 360);
        c.fillStyle = 'rgba(255,205,60,.95)';
        c.fillRect(18, 0, 14, H);
        c.fillRect(W - 32, 0, 14, H);
      },
      1,
      BLOCK / 12,
    ),
    0.86,
    {},
    'road',
  );
}

function makeSky() {
  const R = rng(3),
    c = document.createElement('canvas'),
    W = (c.width = 2048),
    H = (c.height = 1024),
    k = c.getContext('2d'),
    g = k.createLinearGradient(0, 0, 0, H * 0.56);
  for (const [p, col] of [
    [0, '#3f3a9c'],
    [0.4, '#6d4bb8'],
    [0.6, '#c763b4'],
    [0.76, '#ff8478'],
    [0.9, '#ffb45e'],
    [1, '#ffdf94'],
  ])
    g.addColorStop(p, col);
  k.fillStyle = g;
  k.fillRect(0, 0, W, H);
  const X = W * 0.75,
    Y = H * 0.462,
    s = k.createRadialGradient(X, Y, 0, X, Y, H * 0.42);
  s.addColorStop(0, 'rgba(255,246,205,.95)');
  s.addColorStop(0.12, 'rgba(255,225,140,.6)');
  s.addColorStop(0.4, 'rgba(255,170,90,.22)');
  s.addColorStop(1, 'rgba(255,150,90,0)');
  k.fillStyle = s;
  k.fillRect(0, 0, W, H);
  k.fillStyle = '#fffbe2';
  k.beginPath();
  k.arc(X, Y, H * 0.017, 0, 7);
  k.fill();
  for (let i = 0; i < 34; i++) {
    const x = R() * W,
      y = H * (0.12 + R() * 0.32),
      l = 60 + R() * 200;
    for (let j = 0; j < 16; j++) {
      const u = j / 15 - 0.5,
        px = x + u * l,
        r = (1 - 3.2 * u * u) * (12 + R() * 20),
        q = k.createRadialGradient(px, y, 0, px, y, r * 1.5);
      q.addColorStop(0, 'rgba(255,220,200,.35)');
      q.addColorStop(1, 'rgba(255,220,200,0)');
      k.fillStyle = q;
      k.save();
      k.translate(0, y * 0.55);
      k.scale(1, 0.45);
      k.fillRect(px - r * 2, y - r * 2, r * 4, r * 4);
      k.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(400, 40, 24),
    new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }),
  );
}

/** Low monsoon cloud over the city, lit from below. Fades in over the sunset. */
function makeNightSky() {
  const R = rng(8),
    c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const k = c.getContext('2d'),
    g = k.createLinearGradient(0, 0, 0, 290);
  for (const [p, col] of [[0, '#0b0d2b'], [0.45, '#1a1b4d'], [0.75, '#3a2a6e'], [0.92, '#6b3f86'], [1, '#8a4c80']]) g.addColorStop(p, col);
  k.fillStyle = g;
  k.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 150; i++) {
    const x = R() * 1024,
      y = 60 + R() * 185,
      r = 25 + R() * 60,
      q = k.createRadialGradient(x, y, 0, x, y, r),
      low = y / 245;
    q.addColorStop(0, R() < 0.5 ? `rgba(${60 + 90 * low},${45 + 40 * low},${110 + 50 * low},.3)` : 'rgba(14,14,44,.38)');
    q.addColorStop(1, 'rgba(20,18,60,0)');
    k.fillStyle = q;
    k.save();
    k.translate(0, y * 0.5);
    k.scale(1, 0.5);
    k.fillRect(x - r, y - r, r * 2, r * 2);
    k.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(395, 40, 24),
    new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, transparent: true, opacity: 0 }),
  );
}
const FOG = ['#ffbe80', '#3a2d66'].map((c) => new THREE.Color(c));

export class World {
  constructor(scene, renderer) {
    makeKit();
    this.scene = scene;
    this.sky = makeSky();
    scene.add(this.sky);
    this.nightSky = makeNightSky();
    this.nightSky.renderOrder = -5;
    scene.add(this.nightSky);
    scene.fog = new THREE.Fog('#ffbe80', 35, 215);
    const env = new THREE.Scene(),
      ground = new THREE.Mesh(new THREE.CircleGeometry(380, 32), new THREE.MeshBasicMaterial({ color: '#8a6a52' }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -8;
    env.add(this.sky.clone(), ground);
    const pm = new THREE.PMREMGenerator(renderer);
    this.envs = [pm.fromScene(env, 0.03, 1, 1000).texture];
    this.nightSky.material.opacity = 1;
    env.children[0].visible = false;
    env.add(this.nightSky.clone());
    ground.material.color.set('#2a2140');
    this.envs.push(pm.fromScene(env, 0.03, 1, 1000).texture);
    this.nightSky.material.opacity = 0;
    scene.environment = this.envs[0];
    scene.environmentIntensity = 0.8;
    pm.dispose();

    const kerbT = repeatTexture(
        64,
        16,
        (c) => {
          c.fillStyle = '#ffcf1f';
          c.fillRect(0, 0, 32, 16);
          c.fillStyle = '#26262a';
          c.fillRect(32, 0, 32, 16);
        },
        BLOCK / 2.4,
        1,
      ),
      paveT = repeatTexture(
        256,
        256,
        (c) => {
          for (let i = 0; i < 8; i++)
            for (let j = 0; j < 8; j++) {
              c.fillStyle = '#b9a78f';
              c.fillRect(i * 32, j * 32, 32, 32);
              c.fillStyle = (i + j) % 2 ? '#c4af93' : '#a8927a';
              c.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
            }
        },
        2,
        BLOCK / 2.5,
      ),
      seaR = rng(1),
      seaT = repeatTexture(
        512,
        512,
        (c) => {
          c.fillStyle = '#5a6cae';
          c.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 1500; i++) {
            c.fillStyle = pick(seaR, ['rgba(255,190,140,.5)', 'rgba(90,120,190,.55)', 'rgba(60,70,140,.5)', 'rgba(255,230,190,.55)']);
            c.fillRect(seaR() * 512, seaR() * 512, 8 + seaR() * 46, 1.5 + seaR() * 2);
          }
        },
        14,
        3,
      );
    this.seaT = seaT;
    const road = M(new THREE.PlaneGeometry(10.8, BLOCK, 3, 16), roadMaterial(), 0, 0, -BLOCK / 2, -Math.PI / 2),
      kerbM = surface(kerbT, 0.7),
      paveM = surface(paveT, 0.95),
      base = new THREE.Group();
    road.receiveShadow = true;
    base.add(road);
    const strip = (w, m) => new THREE.PlaneGeometry(w, BLOCK, 1, 16);
    for (const s of [-1, 1]) {
      const face = M(new THREE.PlaneGeometry(BLOCK, 0.2, 16, 1), kerbM, s * 5.4, 0.1, -BLOCK / 2, 0, (-s * Math.PI) / 2),
        top = M(new THREE.PlaneGeometry(BLOCK, 0.25, 16, 1), kerbM, s * 5.52, 0.201, -BLOCK / 2);
      top.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      const pave = M(strip(3.6), paveM, s * 7.4, 0.19, -BLOCK / 2, -Math.PI / 2);
      pave.receiveShadow = true;
      base.add(face, top, pave);
    }
    const sea = M(new THREE.PlaneGeometry(300, BLOCK, 6, 16), surface(seaT, 0.35, { metalness: 0.2, fog: false }), -159, -1.6, -BLOCK / 2, -Math.PI / 2);

    const make = (S, withSea) => {
      const g = bake(S, { cast: false });
      g.add(base.clone());
      if (S.userData.shine) g.add(shineMesh(S.userData.shine));
      if (withSea) g.add(sea);
      return g;
    };
    this.kinds = {
      bazaar: [11, 4, 23, 8].map((s) => make(bazaar(s))),
      bridge: make(railBridge()),
      marine: [31, 32].map((s) => make(marineDrive(s), true)),
    };
    this.train = localTrain();
    this.blocks = new Map();
    this.R = rng(99);
  }
  /** n: how dark, 0 to 1. The rest of the light belongs to the Stage. */
  mood(n) {
    const S = this.scene;
    this.nightSky.material.opacity = n;
    S.fog.color.lerpColors(FOG[0], FOG[1], n);
    S.fog.near = lerp(35, 24, n);
    S.fog.far = lerp(215, 185, n);
    S.environment = this.envs[n > 0.5 ? 1 : 0];
    S.environmentIntensity = 0.8 - 0.5 * Math.sin(Math.min(1, n) * Math.PI) + 0.25 * n;
    shineMat.opacity = n * (0.4 + 0.6 * wet.value);
    shineMat.visible = n > 0.01;
  }
  /** One of each kind of block, for drawing them all once at load. */
  everything() {
    return [...this.kinds.bazaar, this.kinds.bridge, ...this.kinds.marine, this.train].map((g) => twin(g));
  }
  /** Which block sits at index i: bazaar, with a rail bridge and a run of Marine Drive in every loop. */
  template(i) {
    const n = ((i % 22) + 22) % 22;
    if (n === 7) return { g: this.kinds.bridge, train: true };
    if (n >= 13 && n <= 18) return { g: this.kinds.marine[n % 2] };
    return { g: this.kinds.bazaar[(n * 3 + ((n / 4) | 0)) % 4] };
  }
  update(s, t, dt) {
    const first = Math.floor((s - 14) / BLOCK);
    for (const [i, b] of this.blocks)
      if (i < first || i > first + AHEAD) {
        this.scene.remove(b.g);
        this.blocks.delete(i);
      }
    for (let i = first; i <= first + AHEAD; i++) {
      let b = this.blocks.get(i);
      if (!b) {
        const k = this.template(i);
        b = { g: twin(k.g) };
        b.g.position.z = -i * BLOCK;
        if (k.train) {
          b.train = twin(this.train);
          b.train.position.z = -24;
          b.g.add(b.train);
        }
        this.scene.add(b.g);
        this.blocks.set(i, b);
      }
      // coloured light on the ground only matters close by, and is costly to draw
      b.shine ||= b.g.getObjectByName('shine');
      if (b.shine) b.shine.visible = i < first + 4;
      if (b.train) b.train.position.x = 120 - ((t * 15) % 260);
    }
    this.nightSky.position.z = -s;
    this.nightSky.visible = night.value > 0.002;
    this.sky.visible = night.value < 0.998; // no point painting two skies
    this.seaT.offset.y = Math.sin(t * 0.25) * 0.06;
    this.sky.position.z = -s;
  }
}
