// Everything you see: turns the state of the Sim into a moving 3D picture.
import { THREE, M, bake, box, mat, patch, twin, project, bend, clamp, damp, lerp, ss, night, wet, lamp, cyl, setBook } from './core.js';
import { makeAuto, makeTaxi, makeAmbassador, makeBus, makeTram, makeTruck, makeScooter, makeCycle, makeCow, makePerson, coinG } from './models.js';
import { LOOKS } from './looks.js';
import { World } from './world.js';
import { softSpot } from './street.js';
import { RIDERS } from './riders.js';
import { ZONE } from './sim.js';
import { Bars } from './bars.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (c) => new THREE.Color(c);
const DAY = { sky: C('#ffe3cf'), ground: C('#7a5a4a'), sun: C('#ffd19a'), rim: C('#ffb070') };
const NIGHT = { sky: C('#8f9cff'), ground: C('#4a3566'), sun: C('#a9b8ff'), rim: C('#ff7ac0') };
const RED = C('#ff1a10');
const WARM = C('#ffcf8a');
const CYAN = C('#00c8ff');
const COL = new THREE.Color();
const HEAD = V(0, 0.85, -1.2);
const GOLD = ['#ff8a00', '#ffc400', '#ff5a9e', '#fff4d8'];

function radial(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const k = c.getContext('2d'),
    g = k.createRadialGradient(32, 32, 4, 32, 32, 32);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  k.fillStyle = g;
  k.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- rain. One mesh each, moved entirely by the graphics chip.
function quads(n) {
  const seed = [],
    corner = [],
    index = [];
  for (let i = 0; i < n; i++) {
    const q = [Math.random(), Math.random(), Math.random()];
    for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      seed.push(...q);
      corner.push(...c);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(seed, 3)); // really a random seed
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
  g.setIndex(index);
  return g;
}
function shaderMesh(n, uniforms, vertexShader, fragmentShader) {
  const m = new THREE.Mesh(
    quads(n),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}
const makeRain = (n) =>
  shaderMesh(
    n,
    { uAt: { value: V(0, 0, 0) }, uFall: { value: 0 }, uPass: { value: 0 }, uLean: { value: new THREE.Vector2(0.3, 0) } },
    `attribute vec2 corner; uniform vec3 uAt; uniform float uFall,uPass; uniform vec2 uLean;
    void main(){
      vec3 p=uAt+vec3(position.x*18.-9.,mod(position.y*11.-uFall,11.),-mod(position.z*26.-uPass,26.));
      p.x+=corner.x*.007; p.yz+=corner.y*uLean;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    'void main(){ gl_FragColor=vec4(.79,.84,1.,.42); }',
  );
const makeRipples = (n) =>
  shaderMesh(
    n,
    { uAt: { value: V(0, 0, 0) }, uT: { value: 0 }, uPass: { value: 0 } },
    `attribute vec2 corner; uniform vec3 uAt; uniform float uT,uPass; varying vec2 vC; varying float vA;
    void main(){
      float a=position.z+uT, k=floor(a); vC=corner; vA=1.-fract(a);
      vec2 h=fract(position.xy+vec2(.618,.755)*mod(k,97.));
      vec3 p=uAt+vec3(h.x*10.4-5.2,0.,-mod(h.y*26.-uPass,26.));
      p.xz+=corner*(.04+fract(a)*.22);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    `varying vec2 vC; varying float vA;
    void main(){ float d=length(vC); if(d>1.||d<.72) discard; gl_FragColor=vec4(.79,.84,1.,.4*vA); }`,
  );

export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    const S = (this.scene = new THREE.Scene());
    this.cam = new THREE.PerspectiveCamera(56, 0.5, 0.2, 900);
    this.hemi = new THREE.HemisphereLight('#ffe3cf', '#7a5a4a', 0.95);
    S.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight('#ffd19a', 3.1));
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 30, bottom: -14, far: 70 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    S.add(sun, sun.target);
    const rim = (this.rim = new THREE.DirectionalLight('#ffb070', 1.4));
    S.add(rim, rim.target);
    this.bars = new Bars();
    this.level = 0;
    this.kick = 0;
    this.flash = 0;
    this.shake = 0;
    this.camX = 0;
    this.camD = 7.6;
    this.tilt = 0;
    this.used = new Map();
    this.spare = {};
  }
  /** Put the player in this rickshaw. Each one is built the first time it is shown. */
  setRide(ride, paint = {}) {
    const key = ride + (paint.body || '');
    if (!this.rides[key]) {
      const a = (this.rides[key] = makeAuto(ride, paint.body ? { body: paint.body, dark: paint.dark } : {}));
      a.traverse((o) => o.isMesh && (o.receiveShadow = true));
      this.scene.add(a);
    }
    if (this.auto) this.auto.visible = false;
    this.auto = this.rides[key];
    this.auto.visible = true;
    this.bars.dress(ride, paint.body);
    this.underglow = ride === 'neon';
    this.flames?.forEach((f) => this.auto.add(f));
  }
  async build(step, ride, paint, city) {
    await step('Parking the taxis');
    const one = (g) => bake(g);
    this.models = {
      scooter: [one(makeScooter()), one(makeScooter('#ef5350', '#1e88e5', '#66bb6a')), one(makeScooter('#ffb300', '#d32f2f', '#7e57c2'))],
      truck: [one(makeTruck())],
      cow: [one(makeCow())],
    };
    await step('Decorating rickshaws');
    this.autos = ['truck', 'royal', 'neon'].map((k) => one(makeAuto(k)));
    this.rides = {};
    this.setRide(ride, paint);
    await step('Calling the passengers');
    this.people = Object.fromEntries(
      RIDERS.map((r) => {
        const p = makePerson(r.look);
        p.visible = false;
        this.scene.add(p);
        return [r.id, p];
      }),
    );
    await this.visit(city, step);
    this.buildEffects();
    this.portraits();
  }
  /** Leave the city we are in, if any, and build this one: its streets and its traffic. */
  async visit(city, step) {
    await step('Laying the road');
    this.world?.dispose();
    for (const set of Object.values(this.local || {})) for (const m of set) m.traverse((o) => o.isMesh && o.geometry.dispose());
    for (const m of [...this.used.values(), ...Object.values(this.spare || {}).flat()]) this.scene.remove(m);
    this.used.clear();
    this.spare = {};
    setBook('city');
    this.world = new World(this.scene, this.renderer, city);
    await step('Waking up the traffic');
    const { taxi: t, bus, auto } = LOOKS[city],
      own = { plate: t.plate },
      one = (g) => bake(g);
    this.local = {
      taxi: [t.shape === 'ambassador' ? makeAmbassador(t) : makeTaxi(t.body, t.top, true, t)],
      car: [['#e8ebee'], ['#1976d2'], ['#c62828']].map(([c]) => makeTaxi(c, c === '#e8ebee' ? '#ffffff' : c, false, own)),
      bus: bus.map(makeBus),
      cycle: [makeCycle(), makeCycle('#1e88e5', '#ffb300')],
      tram: LOOKS[city].rails ? [makeTram()] : [],
    };
    Object.assign(this.models, this.local);
    if (auto) this.local.auto = [one(makeAuto('classic', auto))];
    // your colourful colleagues are everywhere, but most rickshaws wear the city's colours
    this.models.auto = auto ? [this.local.auto[0], this.autos[0], this.local.auto[0], this.autos[1]] : this.autos;
    setBook('game');
  }
  buildEffects() {
    const S = this.scene,
      add = (o) => (S.add(o), o),
      glow = (o) => patch(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...o }));
    // soft contact shadows, one per vehicle
    const blob = radial([[0, 'rgba(20,8,30,.62)'], [1, 'rgba(20,8,30,0)']]);
    this.blobs = add(
      new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glow({ map: blob, fog: true }), 48),
    );
    this.blobs.frustumCulled = false;
    // coins
    const coin = coinG();
    this.coinMeshes = coin.children.map((m) => {
      const im = add(new THREE.InstancedMesh(m.geometry, m.material, 48));
      im.frustumCulled = false;
      return im;
    });
    // horn rings
    this.rings = [0, 1, 2].map(() =>
      add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40), glow({ color: '#ffe14d', blending: THREE.AdditiveBlending }))),
    );
    this.hornT = 9;
    // petals for blessings and drop-offs, sparks for crashes
    this.wind = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 1), glow({ color: '#fff6e0' }), 54));
    this.wind.frustumCulled = false;
    // kept to the sides and above, so they never hide the road
    this.windData = Array.from({ length: 54 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return { x: side * (2 + Math.random() * 3), y: 0.4 + Math.random() * 5, z: Math.random() * 30 };
    });
    this.bits = add(
      new THREE.InstancedMesh(
        new THREE.CircleGeometry(0.07, 6),
        patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 })),
        110,
      ),
    );
    this.bits.frustumCulled = false;
    this.bitData = Array.from({ length: 110 }, (_, i) => {
      this.bits.setColorAt(i, new THREE.Color(GOLD[i % 4]));
      return { p: V(0, -9, 0), v: V(0, 0, 0), t: 9 };
    });
    this.nextBit = 0;
    // passenger stop: painted bay, soft beam and a bobbing arrow
    const bay = document.createElement('canvas');
    bay.width = 128;
    bay.height = 512;
    const k = bay.getContext('2d');
    k.fillStyle = 'rgba(255,255,255,.28)';
    k.fillRect(0, 0, 128, 512);
    k.strokeStyle = '#fff';
    k.lineWidth = 12;
    k.strokeRect(8, 8, 112, 496);
    k.lineWidth = 14;
    for (let y = 70; y < 470; y += 62) {
      k.beginPath();
      k.moveTo(92, y);
      k.lineTo(40, y + 26);
      k.lineTo(92, y + 52);
      k.stroke();
    }
    const beam = document.createElement('canvas');
    beam.width = 4;
    beam.height = 128;
    const b = beam.getContext('2d'),
      g = b.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,.75)');
    b.fillStyle = g;
    b.fillRect(0, 0, 4, 128);
    const stop = (this.stopG = new THREE.Group());
    this.stopMats = [glow({ map: new THREE.CanvasTexture(bay) }), glow({ map: new THREE.CanvasTexture(beam), side: THREE.DoubleSide }), glow({})];
    const pad = M(new THREE.PlaneGeometry(3.3, ZONE.half * 2, 2, 6), this.stopMats[0], -3.65, 0.03, 0, -Math.PI / 2);
    const col = M(new THREE.CylinderGeometry(0.9, 0.9, 9, 20, 1, true), this.stopMats[1], -6.2, 7, 0);
    this.arrow = M(new THREE.ConeGeometry(0.42, 0.8, 4), this.stopMats[2], -6.2, 2.7, 0, Math.PI);
    stop.add(pad, col, this.arrow);
    stop.visible = false;
    add(stop);
    const sign = new THREE.Group();
    sign.add(M(box(0.08, 3, 0.08, 0), mat('#2b2622'), 0, 1.5, 0), M(box(1.1, 0.8, 0.08), mat('#138a4b'), 0, 3, 0));
    sign.add(M(box(0.5, 0.42, 0.1, 0), mat('#ffffff'), 0, 3, 0));
    this.sign = bake(sign);
    this.sign.position.set(-6.2, 0.18, -1.6);
    stop.add(this.sign);
    this.dummy = new THREE.Object3D();
    // chai turbo: flames from the exhaust
    this.flames = [-0.3, 0.3].map((x) => {
      const g = new THREE.Group();
      [['#ff5a1f', 0.2, 1.7], ['#ffd23f', 0.12, 1.1]].forEach(([c, r, l]) =>
        g.add(M(new THREE.ConeGeometry(r, l, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, l / 2), glow({ color: c, opacity: 0.6, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))),
      );
      g.position.set(x, 0.42, 1.3);
      this.auto.add(g);
      return g;
    });
    // night: tail lights, and light from every vehicle on the road
    const spot = softSpot(),
      light = (geo, n) => {
        const m = add(new THREE.InstancedMesh(geo, glow({ map: spot, blending: THREE.AdditiveBlending }), n));
        m.frustumCulled = false;
        m.setColorAt(0, new THREE.Color());
        m.renderOrder = 2;
        return m;
      };
    this.tails = light(new THREE.PlaneGeometry(1, 1), 80);
    this.pools = light(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 80);
    // monsoon: rain near the camera, rings where it lands, puddles and an umbrella
    this.rainM = add(makeRain(420));
    this.rippleM = add(makeRipples(70));
    this.puddleM = add(
      new THREE.InstancedMesh(
        new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
        patch(new THREE.MeshStandardMaterial({ color: '#7484d8', roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.85, depthWrite: false })),
        12,
      ),
    );
    this.puddleM.frustumCulled = false;
    this.sprayM = add(new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 5, 4), glow({ color: '#dfe9ff', opacity: 0.8 }), 90));
    this.sprayM.frustumCulled = false;
    this.spray = Array.from({ length: 90 }, () => ({ p: V(0, -9, 0), v: V(0, 0, 0), t: 9 }));
    this.nextDrop = 0;
    const um = new THREE.Group();
    for (let i = 0; i < 8; i++)
      um.add(M(new THREE.ConeGeometry(0.85, 0.42, 1, 1, true, i * 0.785, 0.785), mat(i % 2 ? '#fff3d6' : '#e6195f', { side: THREE.DoubleSide }), 0, 0.2, 0));
    um.add(M(cyl(0.018, 0.018, 1.1, 6), mat('#2b2622'), 0, -0.25, 0));
    this.umbrella = bake(um);
    this.umbrella.scale.setScalar(1.25);
    this.umbrella.visible = false;
    add(this.umbrella);
    this.bolt = 0;
    this.nextBolt = 6;
  }
  /** Small head shots for the passenger card, taken with the real models. */
  portraits() {
    const S = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10),
      sun = new THREE.DirectionalLight('#fff0dc', 2.6),
      size = 160,
      r = this.renderer;
    S.background = new THREE.Color('#ffb84d');
    S.environment = this.scene.environment;
    sun.position.set(1, 1.5, 3);
    S.add(sun, new THREE.HemisphereLight('#ffffff', '#c08060', 1.2));
    cam.position.set(0.25, 1.55, 1.75);
    cam.lookAt(0, 1.47, 0);
    const old = bend.value.clone();
    bend.value.set(0, 0);
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    this.faces = {};
    for (const [id, p] of Object.entries(this.people)) {
      p.visible = true;
      S.add(p);
      r.render(S, cam);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d').drawImage(r.domElement, 0, 0);
      this.faces[id] = c.toDataURL('image/jpeg', 0.85);
      this.scene.add(p);
      p.visible = false;
    }
    bend.value.copy(old);
  }

  /**
   * Draw one frame with everything in it, day and night, while the loading screen is still up. Otherwise
   * the phone prepares each new thing the first time it appears, and the game stops while it does.
   */
  warmUp(sim) {
    const S = this.scene,
      extra = new THREE.Group(),
      was = [];
    for (const set of Object.values(this.models)) for (const m of new Set(set)) extra.add(twin(m));
    extra.add(...this.world.everything());
    S.add(extra);
    this.render(sim, 0.001, 'run');
    this.mood(1, 1, 0, 'load');
    S.traverse((o) => {
      was.push([o, o.visible, o.frustumCulled, o.count]);
      o.visible = true;
      o.frustumCulled = false;
      if (o.isInstancedMesh) o.count = Math.max(1, o.count);
      if (o.material) o.material.visible = true;
    });
    this.sun.shadow.autoUpdate = true;
    this.renderer.render(S, this.cam);
    for (const [o, visible, culled, count] of was) {
      o.visible = visible;
      o.frustumCulled = culled;
      if (o.isInstancedMesh) o.count = count;
    }
    S.remove(extra);
  }

  // ---------- picture quality. Drops a level when the phone cannot keep up.
  static LEVELS = [
    { name: 'High', ratio: 2, shadow: true },
    { name: 'Medium', ratio: 1.5, shadow: true },
    { name: 'Low', ratio: 1.25, shadow: false },
    { name: 'Lowest', ratio: 1, shadow: false },
  ];
  resize(w, h, level = this.level) {
    this.level = level;
    this.w = w;
    this.h = h;
    const q = Stage.LEVELS[level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.ratio));
    this.renderer.setSize(w, h, false);
    this.shadows = q.shadow; // see mood(): switching castShadow would rebuild every shader and freeze the game
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.bars.resize(w, h);
  }

  // ---------- moments
  burst(pos, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const b = this.bitData[(this.nextBit = (this.nextBit + 1) % this.bitData.length)],
        a = Math.random() * 6.28,
        sp = (1 + Math.random() * 3) * power;
      b.p.copy(pos);
      b.v.set(Math.cos(a) * sp, 2.5 + Math.random() * 4 * power, Math.sin(a) * sp);
      b.t = 0;
    }
  }
  splash(x, s) {
    for (let i = 0; i < 40; i++) {
      const b = this.spray[(this.nextDrop = (this.nextDrop + 1) % 90)],
        side = i % 2 ? 1 : -1;
      b.p.set(x + side * (0.5 + Math.random() * 0.4), 0.1, -s - Math.random());
      b.v.set(side * (1.5 + Math.random() * 4), 2 + Math.random() * 3.5, -6 - Math.random() * 6);
      b.t = 0;
    }
  }
  /** Sunset to monsoon night. n: darkness, r: rain, both 0 to 1. */
  mood(n, r, dt, mode, haze = 0) {
    night.value = n;
    wet.value = r;
    if (r > 0.6 && (this.nextBolt -= dt) < 0) {
      this.nextBolt = 9 + Math.random() * 9;
      this.bolt = 1;
      if (mode === 'run') this.onThunder?.();
    }
    this.bolt = Math.max(0, this.bolt - dt * 2.4);
    const f = this.bolt > 0.75 || (this.bolt > 0.3 && this.bolt < 0.5) ? this.bolt : 0; // a double flicker
    this.hemi.color.lerpColors(DAY.sky, NIGHT.sky, n);
    this.hemi.groundColor.lerpColors(DAY.ground, NIGHT.ground, n);
    this.hemi.intensity = lerp(0.95, 0.85, n) + f * 1.6;
    this.sun.color.lerpColors(DAY.sun, NIGHT.sun, n);
    this.sun.intensity = lerp(3.1, 0.75, n) + f * 1.5;
    this.rim.color.lerpColors(DAY.rim, NIGHT.rim, n);
    this.rim.intensity = lerp(1.4, 0.9, n);
    this.world.mood(n, haze);
    // By night the lamps wash the sun's shadows out, so stop drawing them: that is half the work of a frame.
    const dark = this.shadows ? 1 - ss(0.5, 0.95, n) : 0;
    this.sun.shadow.intensity = dark;
    this.sun.shadow.autoUpdate = dark > 0;
    // the headlight as the camera sees it (last frame's camera is close enough)
    lamp.value.copy(this.auto.position).add(HEAD).applyMatrix4(this.cam.matrixWorldInverse);
  }
  weather(sim, dt, z) {
    const d = this.dummy,
      r = wet.value,
      n = night.value;
    const list = (m, i) => {
      m.count = i;
      m.visible = i > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    };
    d.rotation.set(0, 0, 0);
    // lights of the traffic
    let a = 0,
      b = 0;
    if (n > 0.02) {
      const put = (m, i, x, y, zz, w, h, l, c, k) => {
        d.position.set(x, y, zz);
        d.scale.set(w, h, l);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
        m.setColorAt(i, COL.copy(c).multiplyScalar(k * n));
      };
      const vehicle = (x, s, hw, hl, y, up) => {
        const back = -s + hl;
        for (const q of [-1, 1]) if (a < 78) put(this.tails, a++, x + q * hw * 0.75, y + up, back + 0.06, 0.38, 0.38, 1, RED, 0.9);
        if (up || b > 76) return;
        put(this.pools, b++, x, 0.045, back + 2.2, hw * 3, 1, 5, RED, 0.15 + 0.3 * r);
        put(this.pools, b++, x, 0.045, -s - hl - 4.5, hw * 4, 1, 10, WARM, 0.4);
      };
      for (const c of sim.cars) if (c.kind !== 'cow' && c.s < sim.s + 90) vehicle(c.x, c.s, c.hw, c.hl, c.big ? 0.95 : 0.72, c.fly?.y || 0);
      vehicle(sim.x, sim.s, 0.7, 1.35, 0.55, 0);
      if (this.underglow) put(this.pools, b++, sim.x, 0.05, z, 3.4, 1, 4.6, CYAN, 1);
      put(this.pools, b++, sim.x, 0.05, z - 11, 5.5, 1, 20, WARM, 0.4);
    }
    list(this.tails, a);
    list(this.pools, b);
    // puddles
    let k = 0;
    for (const p of sim.puddles) {
      if (k > 11) break;
      d.position.set(p.x, 0.028, -p.s);
      d.scale.set(p.hw, 1, p.hl);
      d.updateMatrix();
      this.puddleM.setMatrixAt(k++, d.matrix);
    }
    list(this.puddleM, k);
    // The rain itself moves in its shader. It leans towards you as you speed up.
    const few = this.level > 1 ? 0.5 : 1,
      u = this.rainM.material.uniforms,
      w = this.rippleM.material.uniforms,
      lean = clamp(sim.v / 30) * 0.9;
    this.rainT = ((this.rainT || 0) + dt) % 1100;
    this.rainM.visible = this.rippleM.visible = r > 0.01;
    u.uAt.value.set(this.camX * 0.8, 0, z + 6);
    u.uFall.value = (this.rainT * 17) % 11;
    u.uPass.value = (sim.s * 0.9) % 26;
    u.uLean.value.set(Math.cos(lean), Math.sin(lean)).multiplyScalar(0.28 + lean * 0.25);
    this.rainM.geometry.setDrawRange(0, Math.round(420 * few * r) * 6);
    w.uAt.value.set(0, 0.04, z + 3);
    w.uT.value = this.rainT * 2.6;
    w.uPass.value = sim.s % 26;
    this.rippleM.geometry.setDrawRange(0, Math.round(70 * few * r) * 6);
    // splashes
    let live = 0;
    this.spray.forEach((q) => {
      if ((q.t += dt) > 0.9) return;
      q.v.y -= 12 * dt;
      q.p.addScaledVector(q.v, dt);
      d.position.copy(q.p);
      d.scale.setScalar(1.2 * (1 - q.t));
      d.updateMatrix();
      this.sprayM.setMatrixAt(live++, d.matrix);
    });
    list(this.sprayM, live);
  }
  honk() {
    this.hornT = 0;
  }
  crash() {
    this.shake = 1;
    this.burst(V(this.auto.position.x, 0.8, this.auto.position.z - 1.5), 16, 0.9);
  }
  startRide(who, from) {
    this.move = { who, t: 0, from, into: true };
  }
  endRide(who) {
    this.move = { who, t: 0, into: false, z: this.auto.position.z };
  }
  reset() {
    this.move = null;
    this.leaving = null;
    for (const p of Object.values(this.people)) p.visible = false;
    this.camX = 0;
    this.shake = 0;
  }

  // ---------- one frame
  carMesh(c) {
    let m = this.used.get(c.id);
    if (m) return m;
    const set = this.models[c.kind],
      key = c.kind + ((c.look * set.length) | 0);
    m = this.spare[key]?.pop() || twin(set[(c.look * set.length) | 0]);
    m.userData.key = key;
    m.visible = true;
    if (!m.parent) this.scene.add(m);
    this.used.set(c.id, m);
    return m;
  }
  render(sim, dt, mode, honking = false, lean = 0) {
    const t = (this.time = (this.time || 0) + dt),
      a = this.auto,
      z = -sim.s,
      d = this.dummy;
    this.mood(sim.night, sim.rain, mode === 'over' ? 0 : dt, mode, sim.fog);
    this.world.update(sim.s, t, mode === 'menu' ? 130 : 14);

    // the rickshaw
    const slow = clamp(sim.v / 8);
    this.tilt += (sim.vx - this.tilt) * damp(10, dt);
    a.position.set(sim.x, Math.abs(Math.sin(t * 19)) * 0.014 * (0.3 + slow), z);
    this.nod = (this.nod || 0) + ((sim.braking && sim.v > 1 ? -0.035 : sim.gas && sim.v < sim.target - 2 ? 0.04 : 0.006) - (this.nod || 0)) * damp(8, dt);
    a.rotation.set(this.nod, -this.tilt * 0.05, -this.tilt * 0.014 + (this.shake > 0 ? Math.sin(t * 40) * 0.05 * this.shake : 0));
    if (mode === 'garage') a.rotation.y = this.spin += dt * 0.7;
    else this.spin = 0;
    a.userData.tick(t, sim.s);
    a.visible = !(sim.safe > 0 && !sim.over && Math.sin(t * 28) > 0.55);

    // traffic
    const alive = new Set();
    let blob = 0;
    const shade = (x, zz, w, l) => {
      if (blob >= 48) return;
      d.position.set(x, 0.022, zz);
      d.rotation.set(0, 0, 0);
      d.scale.set(w * 2.9, 1, l * 2.6);
      d.updateMatrix();
      this.blobs.setMatrixAt(blob++, d.matrix);
    };
    shade(sim.x, z, 0.72, 1.4);
    for (const c of sim.cars) {
      alive.add(c.id);
      const m = this.carMesh(c);
      m.position.set(c.x, c.fly ? c.fly.y : c.kind === 'cow' ? 0 : Math.abs(Math.sin(t * 17 + c.id)) * 0.01, -c.s);
      m.rotation.x = c.fly ? c.fly.turn * 0.4 : 0;
      m.rotation.y = c.kind === 'cow' ? 0.5 + c.look * 0.5 : -c.vx * 0.06;
      m.rotation.z = c.fly ? c.fly.turn : c.kind === 'scooter' ? -c.vx * 0.06 : 0;
      shade(c.x, -c.s, c.hw, c.hl);
    }
    for (const [id, m] of this.used)
      if (!alive.has(id)) {
        m.visible = false;
        (this.spare[m.userData.key] ||= []).push(m);
        this.used.delete(id);
      }
    this.blobs.count = blob;
    this.blobs.instanceMatrix.needsUpdate = true;

    // coins
    let n = 0;
    for (const c of sim.coins) {
      if (c.got || n >= 48) continue;
      d.position.set(c.x, 0.95 + Math.sin(t * 3 + c.s) * 0.06, -c.s);
      d.rotation.set(0, t * 3.4 + c.s, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      for (const m of this.coinMeshes) m.setMatrixAt(n, d.matrix);
      n++;
    }
    for (const m of this.coinMeshes) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }

    this.passengers(sim, t, dt);
    this.weather(sim, dt, z);
    const hot = sim.turbo > 0;
    this.boost = (this.boost || 0) + ((hot ? 1 : 0) - (this.boost || 0)) * damp(6, dt);
    this.flames.forEach((f, i) => {
      f.visible = this.boost > 0.03;
      f.scale.set(1, 1, this.boost * (0.8 + 0.35 * Math.sin(t * 55 + i * 2)));
    });

    // horn rings
    this.hornT += dt;
    this.rings.forEach((r, i) => {
      const u = (this.hornT - i * 0.12) / 0.75;
      r.visible = u > 0 && u < 1;
      if (!r.visible) return;
      r.position.set(sim.x, 1.1, z - 2 - u * 26);
      r.scale.setScalar(0.6 + u * 3.6);
      r.material.opacity = 1 - u;
    });
    // petals
    this.bitData.forEach((b, i) => {
      b.t += dt;
      if (b.t < 2.2) {
        b.v.y -= 6.5 * dt;
        b.p.addScaledVector(b.v, dt);
        b.p.y = Math.max(0.05, b.p.y);
        d.position.copy(b.p);
        d.rotation.set(t * 5 + i, t * 4, i);
        d.scale.setScalar(1.3);
      } else d.scale.setScalar(0);
      d.updateMatrix();
      this.bits.setMatrixAt(i, d.matrix);
    });
    this.bits.instanceMatrix.needsUpdate = true;

    // wind: pale streaks that appear with speed
    const rush = mode === 'menu' ? 0 : clamp((sim.v - 18) / 11);
    this.wind.visible = rush > 0.02;
    if (this.wind.visible) {
      this.wind.material.opacity = rush * 0.7;
      this.windData.forEach((w, i) => {
        d.position.set(w.x, w.y, z + 4 - ((((w.z - sim.s * 1.5) % 30) + 30) % 30));
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1.5 + rush * 4);
        d.updateMatrix();
        this.wind.setMatrixAt(i, d.matrix);
      });
      this.wind.instanceMatrix.needsUpdate = true;
    }

    this.camera(sim, t, dt, mode, z);
    this.sun.position.set(sim.x - 9, 13, z + 4);
    this.sun.target.position.set(sim.x, 0, z - 7);
    this.rim.position.set(sim.x + 6, 9, z - 20);
    this.rim.target.position.set(sim.x, 0, z);
    this.renderer.render(this.scene, this.cam);
    if (mode === 'run' || mode === 'over') {
      this.lock = this.bars.update(sim, dt, honking, lean);
      this.bars.render(this.renderer, this);
    }
  }
  passengers(sim, t, dt) {
    const st = sim.stop,
      G = this.stopG;
    let dry = true;
    G.visible = !!st;
    if (st) {
      const pickup = st.type === 'pickup',
        col = pickup ? '#ffd21a' : '#3dff9a';
      G.position.z = -st.s;
      this.stopMats.forEach((m) => m.color.set(col));
      this.stopMats[0].opacity = 0.65 + 0.3 * Math.sin(t * 6);
      this.stopMats[1].opacity = 0.5;
      this.arrow.position.y = (pickup ? 2.7 : 4.3) + Math.sin(t * 5) * 0.2;
      this.arrow.rotation.y = t * 2;
      this.sign.visible = !pickup;
      if (pickup) {
        const p = this.people[st.who.id],
          near = clamp((40 - Math.abs(st.s - sim.s)) / 30);
        p.visible = true;
        p.scale.setScalar(1.12);
        p.position.set(-6.2, 0.18 + Math.abs(Math.sin(t * 7)) * 0.08 * near, -st.s);
        p.rotation.set(0, 0.55, 0);
        p.userData.R.rotation.z = 2.6 + Math.sin(t * 11) * 0.4;
        this.waiting = p;
        if (wet.value > 0.25) {
          this.umbrella.position.set(-6, 2.35, -st.s + 0.1);
          dry = false;
        }
      }
    }
    this.umbrella.visible = !dry;
    if (this.waiting && (!st || st.type !== 'pickup') && !(this.move && this.people[this.move.who.id] === this.waiting)) {
      this.waiting.visible = false;
      this.waiting = null;
    }
    const seat = V(sim.x - 0.36, 0.42, -sim.s + 0.5),
      mv = this.move;
    if (mv) {
      const p = this.people[mv.who.id],
        u = ss(0, 0.75, (mv.t += dt)),
        k = mv.into ? u : 1 - u,
        out = V(-6.2, 0.18, mv.into ? -mv.from : mv.z);
      this.waiting = null;
      p.visible = true;
      p.position.lerpVectors(out, seat, k);
      p.position.y += Math.sin(k * Math.PI) * 0.55;
      p.scale.setScalar(lerp(1.12, 0.72, k));
      p.rotation.y = lerp(mv.into ? 0.9 : 0.3, Math.PI, k);
      p.userData.R.rotation.z = mv.into ? 0.2 : 2.6 + Math.sin(t * 11) * 0.4;
      if (mv.t > (mv.into ? 0.75 : 3.5)) {
        this.move = null;
        if (mv.into) this.seated = p;
        else p.visible = false;
      }
      if (!mv.into) this.seated = null;
    } else if (this.seated && sim.rider) {
      this.seated.position.copy(seat);
      this.seated.visible = true;
    } else if (this.seated) {
      this.seated.visible = false;
      this.seated = null;
    }
  }
  camera(sim, t, dt, mode, z) {
    const c = this.cam,
      wide = clamp((c.aspect - 0.62) / 0.8);
    if (mode !== 'menu' && c.view?.enabled) c.clearViewOffset();
    this.shake = Math.max(sim.turbo > 0 && mode === 'run' ? 0.22 : 0, this.shake - dt * 2.2);
    if (mode === 'menu') {
      // The rickshaw stands in the middle of the start screen's arch, as big as the arch allows.
      const an = 3.55 + Math.sin(t * 0.22) * 0.32,
        o = this.opening || { x: this.w / 2, y: this.h / 2, w: this.w, h: this.h },
        tall = Math.max(3.5, (3.5 * o.h) / o.w); // metres to fit into the height of the arch
      c.fov = (Math.atan((tall * this.h) / o.h / 2 / 7.6) * 360) / Math.PI;
      c.position.set(sim.x + Math.sin(an) * 7.6, 1.7, z + Math.cos(an) * 7.6);
      c.lookAt(sim.x, 1.2, z);
      c.setViewOffset(this.w, this.h, this.w / 2 - o.x, this.h / 2 - o.y, this.w, this.h);
      bend.value.set(0, 0);
    } else if (mode === 'garage') {
      // the panel covers the lower half, so look low to lift the rickshaw above it
      c.fov = 46;
      c.position.set(sim.x - 3.2, 2.1, z - 7.4);
      c.lookAt(sim.x, lerp(-0.75, 0.2, wide), z);
      bend.value.set(0, 0);
    } else {
      this.camX += (sim.x - this.camX) * damp(9, dt);
      const fast = clamp((sim.v - 14) / 18),
        parked = 1 - clamp(sim.v / 9);
      this.camD += (lerp(8.8, 7.6, parked) - this.camD) * damp(3, dt);
      c.fov = lerp(57, 74, fast) + 7 * (this.boost || 0) - 6 * wide;
      const k = this.shake * this.shake * 0.25;
      c.position.set(this.camX * 0.76 + Math.sin(t * 71) * k, 4 + Math.sin(t * 57) * k, z + this.camD);
      c.lookAt(this.camX * 0.86, 0.95, z - 6);
      c.rotateZ(-this.tilt * 0.0022);
      bend.value.set(0.0011 * Math.sin(sim.s / 150) * clamp(sim.s / 120), -0.0004);
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  screen(x, y, s) {
    return project(V(x, y, -s), this.cam, this.w, this.h);
  }
}
