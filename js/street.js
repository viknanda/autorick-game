// The pieces every street is built from: buildings, trees, carts, people and lamps.
// Which colours, shops and shapes they get comes from the city's entry in looks.js.
import { THREE, M, bake, box, cyl, sph, mat, tex, tmat, patch, rng, wet } from './core.js';
import { garland, label, makePerson, warp } from './models.js';

export const BLOCK = 48;
export const pick = (R, a) => a[(R() * a.length) | 0];

function facade(R, col, st) {
  if (st.glass && R() < st.glass) return glassFront(R);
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
          ny = 5,
          outline = (x, y, w, h, grow) => {
            // a plain window, or one with a pointed or round arch
            x -= grow;
            w += grow * 2;
            h += grow;
            c.beginPath();
            c.moveTo(x, y + h);
            if (st.arch) {
              const top = y - grow,
                k = y + h * 0.42;
              c.lineTo(x, k);
              if (st.arch === 'round') c.quadraticCurveTo(x, top, x + w / 2, top), c.quadraticCurveTo(x + w, top, x + w, k);
              else c.quadraticCurveTo(x, y + 6, x + w / 2, top - 12), c.quadraticCurveTo(x + w, y + 6, x + w, k);
            } else {
              c.lineTo(x, y - grow);
              c.lineTo(x + w, y - grow);
            }
            c.lineTo(x + w, y + h);
            c.closePath();
          };
        for (let j = 0; j < ny; j++) {
          c.fillStyle = st.band || 'rgba(255,245,225,.5)';
          c.fillRect(0, (j * H) / ny, W, 10);
          c.fillStyle = 'rgba(60,30,20,.28)';
          c.fillRect(0, (j * H) / ny + 10, W, 6);
          for (let i = 0; i < nx; i++) {
            const x = (i * W) / nx + 24,
              tall = st.tall || 0,
              y = (j * H) / ny + 38 - tall * 0.3,
              w = W / nx - 48,
              h = 88 + tall,
              wood = pick(R, st.shutters || ['#2e7d6b', '#b5532d', '#2f5f9e', '#7b3f61']);
            outline(x, y, w, h, 7);
            c.fillStyle = st.trim || '#fdf1dc';
            c.fill();
            const lit = R() < 0.3;
            outline(x, y, w, h, 0);
            c.fillStyle = lit ? '#fff04d' : '#35505f';
            c.fill();
            if (!lit) {
              c.save();
              c.clip();
              c.fillStyle = 'rgba(255,255,255,.16)';
              c.beginPath();
              c.moveTo(x, y + h);
              c.lineTo(x + w * 0.7, y);
              c.lineTo(x + w, y);
              c.lineTo(x + w * 0.3, y + h);
              c.fill();
              c.restore();
            }
            if (st.louvre) {
              // tall slatted shutters, some open, some closed
              const sw = lit ? w * 0.28 : R() < 0.45 ? w * 0.5 : w * 0.24;
              for (const q of [x, x + w - sw]) {
                c.fillStyle = wood;
                c.fillRect(q, y + h * 0.3, sw, h * 0.7);
                c.fillStyle = 'rgba(0,0,0,.25)';
                for (let b = y + h * 0.34; b < y + h; b += 6) c.fillRect(q + 2, b, sw - 4, 2);
              }
              continue;
            }
            c.fillStyle = wood;
            const from = st.arch ? y + h * 0.42 : y - 7,
              tallness = st.arch ? h * 0.58 : h + 14;
            c.fillRect(x - 7, from, 15, tallness);
            c.fillRect(x + w - 8, from, 15, tallness);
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
/** An office block: glass from edge to edge, with somebody always working late. */
export function glassFront(R) {
  const [a, b] = pick(R, [['#5fa8c9', '#2d6a8f'], ['#7cc4c0', '#2f7f86'], ['#8fa6d8', '#435a9c'], ['#9ab8c4', '#4d6b7c']]);
  return tmat(
    tex(512, 768, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.22)';
      c.beginPath();
      c.moveTo(W * 0.1, H);
      c.lineTo(W * 0.65, 0);
      c.lineTo(W * 0.95, 0);
      c.lineTo(W * 0.4, H);
      c.fill();
      for (let j = 0; j < 15; j++)
        for (let i = 0; i < 8; i++) {
          if (R() < 0.18) {
            c.fillStyle = '#fff04d';
            c.fillRect(i * 64 + 5, j * 51.2 + 8, 54, 36);
          }
        }
      c.fillStyle = '#e4ebee';
      for (let j = 0; j <= 15; j++) c.fillRect(0, j * 51.2 - 4, W, j % 3 ? 5 : 11);
      c.fillStyle = 'rgba(30,50,60,.55)';
      for (let i = 0; i <= 8; i++) c.fillRect(i * 64 - 2, 0, 4, H);
    }),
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

export let kit;
export function makeKit(look) {
  const R = rng(4);
  kit = {
    look,
    walls: look.walls.map((c) => facade(R, c, look.facade || {})),
    signs: look.shops.map(([s, bg, fg]) => tmat(label(s, { bg, fg, border: fg, w: 768, h: 128, font: 92, lit: true }))),
    shops: [0, 1, 2, 3].map(() => shopFront(R)),
    awnings: (look.awnings || ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa']).map(awning),
    conc: mat(look.concrete || '#cdbba3', { roughness: 0.95 }),
    dark: mat('#2b2622', { roughness: 0.9 }),
    leaf: ['#3f8f3a', '#5aa845', '#2f7533'].map((c) => mat(c, { roughness: 0.9 })),
    blossom: ['#f48fb1', '#f06ba0', '#ffb3cf'].map((c) => mat(c, { roughness: 0.9 })),
    grass: mat('#6d9c45', { roughness: 1 }),
    palm: mat('#4c9a3c', { roughness: 0.8, side: THREE.DoubleSide }),
    bark: mat('#6b4a2f', { roughness: 1 }),
  };
}

const NEON = ['#ff2f86', '#22c8ff', '#ffa21f', '#46ff8a', '#a45bff'];
/** Remember a patch of coloured light on the ground. They become one mesh per block. */
export function shine(S, x, z, w, l, color, power) {
  (S.userData.shine ||= []).push({ x, z, w, l, color, power });
}
export let shineMat;
export function shineMesh(list) {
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
  const { conc, dark, look } = kit,
    fl = (look.floors || 2) + ((R() * 4) | 0),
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
  roofTop(S, R, x, h, zc, w, fx, s);
}
function roofTop(S, R, x, h, z, w, fx, s) {
  const { conc, look } = kit,
    r = R();
  if (look.roof === 'chhatri' && r < 0.5) return chhatri(S, fx + s * 1.6, h + 0.2, z, 1.1, '#f3e3c8', '#c65a3a');
  if (look.roof === 'balustrade') {
    // a stone railing and a curved gable, like the old houses of north Kolkata
    for (let q = -w / 2 + 0.4; q < w / 2; q += 0.55) S.add(M(box(0.14, 0.6, 0.14, 0), conc, fx + s * 0.2, h + 0.5, z + q));
    S.add(M(box(0.3, 0.12, w, 0), conc, fx + s * 0.2, h + 0.85, z));
    if (r < 0.45) S.add(M(cyl(w * 0.2, w * 0.2, 0.3, 16), conc, fx + s * 0.2, h + 0.9, z, 0, 0, Math.PI / 2));
    return;
  }
  if (r < 0.45) S.add(M(cyl(0.8, 0.8, 1.2, 12), mat('#23272b'), x, h + 0.8, z));
}
/** A small dome on posts. */
export function chhatri(S, x, y, z, r, stone, dome) {
  for (let i = 0; i < 4; i++) S.add(M(box(r * 0.16, r * 1.3, r * 0.16, 0), mat(stone), x + (i & 1 ? 1 : -1) * r * 0.62, y + r * 0.65, z + (i & 2 ? 1 : -1) * r * 0.62));
  S.add(M(box(r * 1.9, r * 0.14, r * 1.9, 0), mat(stone), x, y + r * 1.35, z));
  S.add(M(onion(r * 0.78), mat(dome, { roughness: 0.7 }), x, y + r * 1.4, z));
}
/** A bulbous dome with a spike, standing on y = 0. */
export function onion(r, n = 14) {
  const pts = [[0.86, 0], [1, 0.28], [0.98, 0.6], [0.78, 0.95], [0.42, 1.2], [0.12, 1.36], [0.07, 1.5], [0.12, 1.58], [0.02, 1.85], [0, 1.9]];
  return new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a * r, b * r)), n);
}
export function tree(S, R, x, z, { leaves = kit.leaf, size = 1, lean = 0 } = {}) {
  S.add(M(cyl(0.14 * size, 0.2 * size, 3 * size, 8), kit.bark, x + lean * 0.4, 1.5 * size, z, 0, 0, -lean * 0.3));
  for (let i = 0; i < 7; i++)
    S.add(
      M(
        new THREE.IcosahedronGeometry((0.85 + R() * 0.5) * size, 1),
        leaves[i % 3],
        x + lean + (R() - 0.5) * 1.7 * size,
        (3.5 + R() * 1.4) * size,
        z + (R() - 0.5) * 1.9 * size,
      ),
    );
}
export function palm(S, x, z, s) {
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
export function cart(S, R, x, z, s) {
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
export function bystander(S, R, x, z, s) {
  const p = makePerson(
    R() < 0.5
      ? { sari: pick(R, ['#e91e63', '#00897b', '#7b1fa2', '#f4511e']) }
      : { kurta: pick(R, ['#fff3e0', '#4fc3f7', '#ffb300', '#81c784']), stache: R() < 0.5 },
  );
  p.position.set(x, 0.18, z);
  p.rotation.y = -s * (0.6 + R() * 0.9);
  S.add(p);
}
export function lamp(S, s, z, wires = true) {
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
export function bunting(S, z, flowers) {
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
export function frontage(S, R, s, z0, z1) {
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
    if (r < 0.36) tree(S, R, x, pz, R() < (kit.look.blossom || 0) ? { leaves: kit.blossom } : {});
    else if (r < 0.52) palm(S, x, pz, s);
    else if (r < 0.78) cart(S, R, x, pz, s);
    if (R() < 0.7) bystander(S, R, s * (7.6 + R() * 0.6), zc + (R() - 0.5) * w * 0.8, s);
    z -= w;
  }
}
export function bazaar(seed, extra) {
  const R = rng(seed),
    S = new THREE.Group();
  for (const s of [-1, 1]) {
    frontage(S, R, s, 0, -BLOCK);
    lamp(S, s, -6);
    lamp(S, s, -30);
  }
  if (extra) extra(S, R);
  else bunting(S, -18, seed % 2 === 0);
  return S;
}
