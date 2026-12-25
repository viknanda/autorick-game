// The handlebar you hold while driving: two grips to press for left and right, a throttle that twists, a brake lever, a bulb horn and a
// speedometer. It is drawn over the street in a small scene of its own, where one unit is one
// CSS pixel and (0, 0) is the middle of the dial, so that main.js can lay touch areas over it.
import { THREE, M, bake, box, mat, paint, patch, cyl, sph, clamp, lerp, damp, night } from './core.js';
import { SKINS } from './models.js';

const UNIT = 1 / 200, // keeps the scene close to its camera, where the street's curve does not reach
  FAR = 4.5;
const LIFT = 48; // how far the grips rise and fall at full lock
const skin = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true }), 'plain');

/** Where the handlebar goes on a screen of this size. main.js uses the same numbers.
 *  pedals: the left thumb steers and the right one drives, so the bar sits higher, with a brake pedal under its right grip. */
export function barsLayout(w, h, pedals = false) {
  const flat = h < 560, // a phone on its side
    span = Math.min(w, flat ? 720 : 520),
    grip = clamp(span * 0.27, 84, 126);
  return { flat, half: span / 2, grip, gripX: span / 2 - 10 - grip / 2, up: flat ? (pedals ? 94 : 58) : pedals ? 122 : 80, brake: flat ? 54 : 66, dial: flat ? 34 : clamp(span * 0.108, 34, 46) };
}

/** A rubber grip with ribs along it, so that you can see it twist. */
function gripG(r, len) {
  const g = new THREE.CylinderGeometry(r, r, len, 72, 1, true),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + 0.075 * clamp(Math.cos(a * 12) * 2, -1, 1);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g.rotateZ(Math.PI / 2);
}
function pipe(points, r, m) {
  return M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 20, r, 8), m);
}
function dialFace() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const k = c.getContext('2d');
  k.fillStyle = '#fff6df';
  k.fillRect(0, 0, 256, 256);
  k.translate(128, 128);
  k.lineCap = 'butt';
  for (const [a, b, col] of [[0, 0.52, '#2fa84f'], [0.52, 0.78, '#ffb01f'], [0.78, 1, '#e5322d']]) {
    k.strokeStyle = col;
    k.lineWidth = 15;
    k.beginPath();
    k.arc(0, 0, 108, Math.PI * (0.8 + a * 1.4), Math.PI * (0.8 + b * 1.4));
    k.stroke();
  }
  k.strokeStyle = '#2b1152';
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.8 + i * 0.1),
      r = i % 2 ? 90 : 80;
    k.lineWidth = i % 2 ? 4 : 8;
    k.beginPath();
    k.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    k.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
    k.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Bars {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 12);
    this.cam.position.z = FAR;
    this.hemi = new THREE.HemisphereLight('#ffffff', '#7a5a6a', 1.3);
    this.key = new THREE.DirectionalLight('#ffffff', 2.4);
    this.key.position.set(-2, 5, 4);
    this.scene.add(this.hemi, this.key);
    this.mat = skin();
    this.angle = this.twist = this.squeeze = this.squash = this.needle = this.tip = 0;

    const root = new THREE.Group();
    root.scale.setScalar(UNIT);
    this.turn = new THREE.Group();
    root.add(this.turn);
    this.scene.add(root);
    const steel = mat('#cfd4da', { roughness: 0.22, metalness: 0.85 }),
      black = mat('#1d1d22', { roughness: 0.55 });
    const add = (to, ...parts) => {
      const g = new THREE.Group();
      g.add(...parts);
      const b = this.own(g);
      to.add(b);
      return b;
    };

    // the bar itself, stretched to fit
    this.bar = add(this.turn, M(cyl(8, 8, 2, 20), steel, 0, 0, 0, 0, 0, Math.PI / 2));

    // the dial
    this.dial = new THREE.Group();
    this.turn.add(this.dial);
    add(this.dial, M(new THREE.TorusGeometry(1, 0.13, 12, 48), steel, 0, 0, 0.62), M(cyl(1.02, 1.02, 0.6, 40), black, 0, 0, 0.3, Math.PI / 2));
    this.face = new THREE.Mesh(new THREE.CircleGeometry(0.97, 40), new THREE.MeshBasicMaterial({ map: dialFace(), toneMapped: false }));
    this.face.position.z = 0.63;
    this.dial.add(this.face);
    this.pointer = new THREE.Group();
    this.pointer.position.z = 0.7;
    this.dial.add(this.pointer);
    add(this.pointer, M(box(0.66, 0.075, 0.03, 0), mat('#e5322d', { emissive: '#e5322d', emissiveIntensity: 0.5 }), 0.36, 0, 0), M(cyl(0.12, 0.12, 0.08, 18), black, 0, 0, 0.02, Math.PI / 2));

    // right hand: it twists as you speed up, and turns orange when you are really moving
    this.right = new THREE.Group();
    this.left = new THREE.Group();
    this.turn.add(this.right, this.left);
    this.throttle = new THREE.Group();
    this.right.add(this.throttle);
    const grip = (col, stripe) => {
      const rubber = mat(col, { roughness: 0.6 }),
        parts = [M(gripG(19, 100), rubber)];
      for (const s of [-1, 1]) parts.push(M(new THREE.CylinderGeometry(24, 24, 7, 32), rubber, s * 50, 0, 0, 0, 0, Math.PI / 2));
      // painted stripes that roll round with the grip
      if (stripe) for (const a of [0.15, 1.0, 1.85]) parts.push(M(box(88, 5, 4, 0), mat(stripe, { roughness: 0.4 }), 0, Math.sin(a) * 19.5, Math.cos(a) * 19.5, -a));
      return parts;
    };
    this.go = add(this.throttle, ...grip('#26262d', '#ffcf4a'));
    this.fast = add(this.throttle, ...grip('#ff7a12', '#ffe14d'));

    // left hand: the brake
    this.hold = add(this.left, ...grip('#26262d'));
    this.lever = new THREE.Group();
    this.left.add(this.lever);
    const red = paint('#e5322d');
    const blade = pipe([[0, 0, 0], [-26, 5, 3], [-62, 2, 6], [-104, 7, 7]], 6.5, red);
    add(this.lever, blade, M(sph(9.5, 16, 12), red, -105, 7, 7), M(cyl(9, 9, 15, 16), steel, 0, 0, 0, Math.PI / 2));
    this.clamps = [this.left, this.right].map((side, i) => add(side, M(box(20, 27, 30, 5), black, 0, 0, 0), ...(i ? [] : [M(box(12, 24, 14, 3), steel, 0, 16, 2)])));

    // the bulb horn, clamped above the left hand
    this.horn = new THREE.Group();
    this.left.add(this.horn);
    const brass = mat('#e9a91c', { roughness: 0.2, metalness: 0.75 });
    const flare = new THREE.LatheGeometry([[5, 0], [6, 24], [9, 38], [16, 49], [27, 56], [28.5, 57], [27, 58], [15, 51], [4, 40]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
    add(
      this.horn,
      M(flare, brass, 30, 9, -4, -0.5, 0, -1.0),
      M(cyl(7.5, 9, 12, 20), brass, 25, 7, -2, 0, 0, -1.2),
      pipe([[20, 2, -6], [26, -18, -6], [34, -52, -4]], 4, steel),
    );
    this.bulb = add(this.horn, M(sph(25, 30, 22), mat('#1f1f26', { roughness: 0.32 })), M(new THREE.TorusGeometry(24.6, 1.7, 8, 40), mat('#3a3a44', { roughness: 0.4 }), 0, 0, 0, 0, 1.2));
    this.bulb.scale.set(1.08, 0.94, 1);

    // a brake pedal under the right hand, for when that thumb does the driving
    this.pedal = new THREE.Group();
    this.right.add(this.pedal);
    add(this.pedal, M(box(104, 44, 12, 8), red), ...[-1, 0, 1].map((i) => M(box(88, 4, 5, 1), mat('#8f1512', { roughness: 0.7 }), 0, i * 13, 7)));
    this.arms = add(this.right, ...[-1, 1].map((s) => M(cyl(4, 4, 50, 10), steel, s * 34, -34, -14)));

    // cables looping back to the headlamp
    this.cables = new THREE.Group();
    this.turn.add(this.cables);
    this.black = black;
    this.steel = steel;
  }
  /** Bake a few parts into one mesh, wearing this scene's own material. */
  own(g) {
    const b = bake(g, { cast: false });
    for (const m of b.children) {
      m.material = this.mat;
      m.frustumCulled = false;
    }
    return b;
  }
  /** The cowl under the dial matches the rickshaw. */
  dress(ride, body) {
    const col = body || SKINS[ride].body;
    if (col === this.col) return;
    this.col = col;
    this.cowl?.children.forEach((m) => m.geometry.dispose());
    this.cowl?.removeFromParent();
    const g = new THREE.Group(),
      p = paint(col);
    const hood = M(sph(1, 40, 28), p, 0, -0.12, -0.35);
    hood.scale.set(1.62, 1.42, 0.8);
    const neck = M(cyl(0.95, 1.25, 3, 32), p, 0, -1.9, -0.5);
    neck.scale.z = 0.6;
    const trim = M(new THREE.TorusGeometry(1, 0.035, 8, 60), this.steel, 0, -0.12, -0.33);
    trim.scale.set(1.63, 1.43, 1);
    g.add(hood, neck, trim);
    this.cowl = this.own(g);
    this.dial.add(this.cowl);
  }
  resize(w, h) {
    const L = (this.at = barsLayout(w, h, this.pedals)),
      k = L.grip / 107;
    this.cam.aspect = w / h;
    this.cam.fov = (Math.atan((h * UNIT) / 2 / FAR) * 360) / Math.PI;
    this.cam.setViewOffset(w, h, 0, L.up - h / 2, w, h);
    this.cam.updateProjectionMatrix();
    this.bar.scale.x = L.half - 30;
    this.dial.scale.setScalar(L.dial);
    this.right.position.x = L.gripX;
    this.left.position.x = -L.gripX;
    this.throttle.scale.x = this.hold.scale.x = k;
    const inner = L.grip / 2 + 7;
    this.clamps[0].position.x = inner;
    this.clamps[1].position.x = -inner;
    this.lever.position.set(inner, 27, 6);
    this.lever.scale.x = k;
    // the horn moves over to the hand that is not steering
    const side = this.pedals ? 1 : -1;
    (this.pedals ? this.right : this.left).add(this.horn);
    this.horn.position.set(side * (L.grip / 2 - 36), L.flat ? 68 : 82, 0);
    this.horn.scale.x = -side;
    this.horn.rotation.z = this.pedals ? -0.75 : 0;
    this.lever.visible = !this.pedals;
    this.pedal.visible = this.arms.visible = !!this.pedals;
    this.pedal.scale.x = this.arms.scale.x = k;
    this.cables.children.forEach((c) => c.children.forEach((m) => m.geometry.dispose()));
    this.cables.clear();
    const g = new THREE.Group(),
      x = L.gripX - inner;
    g.add(
      pipe([[-x, 14, 0], [-x + 14, 34, -8], [-L.dial * 1.5, 34, -20], [-L.dial * 0.9, 10, -30]], 2.6, this.black),
      pipe([[x, 8, 0], [x - 10, 28, -8], [L.dial * 1.6, 32, -20], [L.dial * 0.9, 10, -30]], 2.6, this.black),
    );
    this.cables.add(this.own(g));
  }
  /** Follow the driving. Returns how far the bar has turned, clockwise, in radians. */
  update(sim, dt, honking, lean = 0) {
    const ease = (k, to, rate) => (this[k] += (to - this[k]) * damp(rate, dt));
    // where the thumb is asking to go, and how fast we are already going there
    const ask = clamp((sim.tx - sim.x) * 3.2 + sim.vx * 0.35, -6, 6) / 6;
    ease('angle', (LIFT / this.at.half) * Math.sin((ask * Math.PI) / 2), 13);
    ease('twist', sim.turbo > 0 ? 1.25 : sim.gas ? 0.35 + 0.65 * sim.push : 0, 16);
    ease('tip', clamp(lean / 18, -1, 1), 14);
    ease('squeeze', sim.braking ? 1 : 0, 22);
    ease('squash', honking ? 1 : 0, 26);
    ease('needle', clamp((sim.v * 3.6) / 140), 9);
    const a = this.angle;
    this.turn.rotation.set(0.12 - this.tip * 0.3, // tips with the phone
      a * 1.1, -a, 'ZXY');
    this.throttle.rotation.x = this.twist * 0.95;
    this.fast.visible = sim.racing || sim.turbo > 0;
    this.go.visible = !this.fast.visible;
    this.lever.rotation.z = this.squeeze * 0.13;
    this.lever.position.y = lerp(33, 24, this.squeeze);
    this.pedal.position.set(0, -this.at.brake - this.squeeze * 3, -this.squeeze * 14);
    this.pedal.rotation.x = -this.squeeze * 0.35;
    const q = this.squash;
    this.bulb.scale.set(1.08 + q * 0.16, 0.94 - q * 0.3, 1);
    this.pointer.rotation.z = -Math.PI * (0.8 + this.needle * 1.4);
    return a;
  }
  render(renderer, stage) {
    const n = night.value;
    this.hemi.color.copy(stage.hemi.color);
    this.hemi.intensity = lerp(1.5, 1.15, n);
    this.key.color.copy(stage.sun.color);
    this.key.intensity = lerp(2.6, 2.4, n);
    this.scene.environment = stage.scene.environment;
    this.face.material.color.setScalar(lerp(1, 0.86, n));
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.cam);
    renderer.autoClear = true;
  }
}
