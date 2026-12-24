// The endless street of one city. A handful of 48 m blocks are modelled once at load and then
// laid end to end in front of the player, sharing the same geometry.
import { THREE, M, bake, patch, twin, rng, lerp, night, wet, dropBook } from './core.js';
import { BLOCK, makeKit, pick, shineMesh, shineMat } from './street.js';
import { BLOCKS, makeTrain } from './landmarks.js';
import { LOOKS } from './looks.js';

const AHEAD = 6;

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

function roadMaterial(rails) {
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
        if (rails)
          for (const x of [-68, 68]) {
            // tram rails, set flush in the middle lane
            c.fillStyle = '#2a282c';
            c.fillRect(W / 2 + x - 9, 0, 18, H);
            c.fillStyle = '#a9b0b8';
            c.fillRect(W / 2 + x - 4, 0, 8, H);
          }
      },
      1,
      BLOCK / 12,
    ),
    0.86,
    {},
    'road',
  );
}

function makeSky(stops) {
  const R = rng(3),
    c = document.createElement('canvas'),
    W = (c.width = 2048),
    H = (c.height = 1024),
    k = c.getContext('2d'),
    g = k.createLinearGradient(0, 0, 0, H * 0.56);
  for (const [p, col] of stops)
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
const NIGHT = [[0, '#0b0d2b'], [0.45, '#1a1b4d'], [0.75, '#3a2a6e'], [0.92, '#6b3f86'], [1, '#8a4c80']];
function makeNightSky(stops = NIGHT) {
  const R = rng(8),
    c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const k = c.getContext('2d'),
    g = k.createLinearGradient(0, 0, 0, 290);
  for (const [p, col] of stops) g.addColorStop(p, col);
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

export class World {
  constructor(scene, renderer, city) {
    const look = (this.look = LOOKS[city]);
    makeKit(look);
    this.scene = scene;
    this.sky = makeSky(look.sky);
    scene.add(this.sky);
    this.nightSky = makeNightSky(look.night);
    this.nightSky.renderOrder = -5;
    scene.add(this.nightSky);
    this.fog = look.fog.map((c) => new THREE.Color(c));
    scene.fog ||= new THREE.Fog('#ffbe80', 35, 215); // the same one for every city, so no shader is built twice
    scene.fog.color.copy(this.fog[0]);
    const env = new THREE.Scene(),
      ground = new THREE.Mesh(new THREE.CircleGeometry(380, 32), new THREE.MeshBasicMaterial({ color: '#8a6a52' }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -8;
    env.add(this.sky.clone(), ground);
    const pm = new THREE.PMREMGenerator(renderer);
    this.targets = [pm.fromScene(env, 0.03, 1, 1000)];
    this.nightSky.material.opacity = 1;
    env.children[0].visible = false;
    env.add(this.nightSky.clone());
    ground.material.color.set('#2a2140');
    this.targets.push(pm.fromScene(env, 0.03, 1, 1000));
    this.envs = this.targets.map((t) => t.texture);
    ground.geometry.dispose();
    ground.material.dispose();
    this.nightSky.material.opacity = 0;
    scene.environment = this.envs[0];
    scene.environmentIntensity = 0.8;
    pm.dispose();

    const kerbT = repeatTexture(
        64,
        16,
        (c) => {
          c.fillStyle = look.kerb[0];
          c.fillRect(0, 0, 32, 16);
          c.fillStyle = look.kerb[1];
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
    const road = M(new THREE.PlaneGeometry(10.8, BLOCK, 3, 16), roadMaterial(look.rails), 0, 0, -BLOCK / 2, -Math.PI / 2),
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
    // Water on either side of the road, or beyond a beach.
    const seaM = surface(seaT, 0.35, { metalness: 0.2, fog: false, color: look.water || '#ffffff' }),
      seaG = new THREE.PlaneGeometry(300, BLOCK, 6, 16);
    this.own = [road.material, kerbM, paveM, seaM]; // to throw away with the city

    this.R = rng(99);
    this.blocks = new Map();
    this.kinds = {};
    for (const name of new Set(look.loop)) {
      const { S, water = [], shore = 9, train } = BLOCKS[name](),
        g = bake(S, { cast: false });
      g.add(base.clone());
      if (S.userData.shine) g.add(shineMesh(S.userData.shine));
      for (const s of water) g.add(M(seaG, seaM, s * (150 + shore), -1.6, -BLOCK / 2, -Math.PI / 2));
      this.kinds[name] = { g, train };
    }
    if (look.rail) this.train = makeTrain();
  }
  /** Free everything this city put on the graphics chip. Shared materials stay, so the next city needs no new shaders. */
  dispose() {
    for (const b of this.blocks.values()) this.scene.remove(b.g);
    this.scene.remove(this.sky, this.nightSky);
    const free = (o) => o.isMesh && o.geometry.dispose();
    for (const k of Object.values(this.kinds)) k.g.traverse(free);
    this.train?.traverse(free);
    for (const m of [...this.own, this.sky.material, this.nightSky.material]) {
      m.map.dispose();
      m.dispose();
    }
    free(this.sky);
    free(this.nightSky);
    this.targets.forEach((t) => t.dispose());
    dropBook('city');
  }
  /** n: how dark, haze: how foggy, both 0 to 1. The rest of the light belongs to the Stage. */
  mood(n, haze = 0) {
    const S = this.scene;
    this.nightSky.material.opacity = n;
    S.fog.color.lerpColors(this.fog[0], this.fog[1], n);
    S.fog.near = lerp(35, 24, n);
    S.fog.far = lerp(215, 185, n);
    if (haze) {
      S.fog.near = lerp(S.fog.near, this.look.haze.near, haze);
      S.fog.far = lerp(S.fog.far, this.look.haze.far, haze);
    }
    S.environment = this.envs[n > 0.5 ? 1 : 0];
    S.environmentIntensity = 0.8 - 0.5 * Math.sin(Math.min(1, n) * Math.PI) + 0.25 * n;
    shineMat.opacity = n * (0.4 + 0.6 * wet.value);
    shineMat.visible = n > 0.01;
  }
  /** One of each kind of block, for drawing them all once at load. */
  everything() {
    return [...Object.values(this.kinds).map((k) => k.g), ...(this.train ? [this.train] : [])].map((g) => twin(g));
  }
  /** Which block sits at index i. */
  template(i) {
    const { loop } = this.look,
      n = loop.length;
    return this.kinds[loop[((i % n) + n) % n]];
  }
  /** back: how much street to keep behind the player, for when the camera looks that way. */
  update(s, t, back = 14) {
    const first = Math.floor((s - back) / BLOCK);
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
