// Shared 3D building blocks: maths helpers, a texture atlas, and a "bake" step that
// squashes a detailed model into one or two draw calls so a phone can render the whole street.
import * as THREE from '../vendor/three.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
export { THREE };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Frame-rate independent smoothing factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- shader patch: curves the world with distance, lifts saturation slightly, and
// handles night: lamps and signs glow, the rickshaw's headlight shines, the road gets wet.
export const bend = { value: new THREE.Vector2(0, 0) };
export const night = { value: 0 };
export const wet = { value: 0 };
export const lamp = { value: new THREE.Vector3(0, -2, -6) }; // headlight, as the camera sees it
/** kind: '' ordinary, 'plain' baked colours, 'atlas' pictures, 'lit' pictures that glow at night, 'road'. */
export function patch(m, kind = '') {
  const plain = kind === 'plain';
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend;
    s.uniforms.uNight = night;
    s.uniforms.uWet = wet;
    s.uniforms.uLamp = lamp;
    s.vertexShader =
      'uniform vec2 uBend;\n' +
      (plain ? 'attribute vec3 aSurf;varying vec3 vSurf;\n' : '') +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        { float bz=max(0.,-mvPosition.z-6.); mvPosition.xy+=uBend*bz*bz; gl_Position=projectionMatrix*mvPosition; }
        ${plain ? 'vSurf=aSurf;' : ''}`,
      );
    let f = s.fragmentShader.replace(
      '#include <colorspace_fragment>',
      `#include <colorspace_fragment>
      { vec3 k=gl_FragColor.rgb; k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.16); gl_FragColor.rgb=clamp((k-.5)*1.05+.5,0.,1.); }`,
    );
    if (plain) {
      f =
        'varying vec3 vSurf;\n' +
        f
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vSurf.z*(1.+uNight*1.6);\n#include <emissivemap_fragment>');
    }
    if (kind === 'road')
      // puddly sheen that repeats with the road texture, so there are no seams
      f = f.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float pv=vMapUv.y*6.2832, pud=smoothstep(.1,1.1,sin(vMapUv.x*11.+sin(pv)*1.7)+sin(pv+vMapUv.x*7.)*.8);
        roughnessFactor=mix(roughnessFactor,mix(.42,.1,pud),uWet); diffuseColor.rgb*=1.-uWet*(.35+.2*pud);`,
      );
    if (m.isMeshStandardMaterial) {
      const glow = {
        // windows with the lights on are the only thing painted this yellow
        atlas: 'totalEmissiveRadiance+=vec3(1.,.62,.2)*uNight*1.1*(1.-smoothstep(.05,.11,distance(diffuseColor.rgb,vec3(1.,.871,.074))));',
        lit: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.85;',
      };
      f =
        'uniform float uNight,uWet;uniform vec3 uLamp;\n' +
        f.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          ${glow[kind] || ''}
          if(uNight>.01){ vec3 ld=-vViewPosition-uLamp; float ll=length(ld);
            float beam=smoothstep(.8,.97,dot(ld/ll,normalize(vec3(0.,-.03,-1.))))/(1.+ll*ll*.004);
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.6)*beam*uNight*.95; }`,
        );
    }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'bend-' + kind;
  return m;
}
/** World position to screen, including the same curve the shader applies. */
export function project(v, cam, w, h) {
  const p = v.clone().applyMatrix4(cam.matrixWorldInverse);
  const bz = Math.max(0, -p.z - 6);
  p.x += bend.value.x * bz * bz;
  p.y += bend.value.y * bz * bz;
  const behind = p.z > -0.1;
  p.applyMatrix4(cam.projectionMatrix);
  return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, behind };
}

// ---------- materials used while modelling. bake() turns them into the shared ones below.
const cache = {};
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  return (cache[k] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o }));
}
export const paint = (c) => mat(c, { roughness: 0.28, metalness: 0.15 });

const PAGE = 2048;
const pages = [];
let book = 'game';
/** Pictures drawn from now on belong to this book, so that a city's can be thrown away when you leave it. */
export function setBook(name) {
  book = name;
}
export function dropBook(name) {
  for (let i = pages.length - 1; i >= 0; i--) {
    if (pages[i].book !== name) continue;
    pages[i].texture.dispose();
    pages[i].material.dispose();
    pages.splice(i, 1);
  }
}
function newPage(lit) {
  const size = lit ? 1024 : PAGE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const p = { book, lit, size, canvas, texture, ctx: canvas.getContext('2d'), shelves: [], y: 0 };
  p.material = patch(
    new THREE.MeshStandardMaterial({
      map: texture,
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: 0.16,
      roughness: 0.6,
      side: THREE.DoubleSide,
    }),
    lit ? 'lit' : 'atlas',
  );
  pages.push(p);
  return p;
}
/** Draw a picture into the shared atlas. Returns the region it landed in. lit: it glows at night. */
export function tex(w, h, draw, scale = 0.6, lit = false) {
  const W = Math.ceil(w * scale),
    H = Math.ceil(h * scale),
    pad = 4;
  for (let i = 0; ; i++) {
    const p = pages[i] || newPage(lit);
    if (p.lit !== lit || p.book !== book) continue;
    const PAGE = p.size;
    let s = p.shelves.find((q) => q.h >= H && q.h < H * 1.4 + 8 && q.x + W + pad <= PAGE);
    if (!s && p.y + H + pad <= PAGE) {
      s = { y: p.y, h: H, x: 0 };
      p.y += H + pad;
      p.shelves.push(s);
    }
    if (!s) continue;
    const c = p.ctx;
    c.save();
    c.translate(s.x, s.y);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.scale(W / w, H / h);
    draw(c, w, h);
    c.restore();
    const r = { page: p, u: (s.x + 1) / PAGE, v: 1 - (s.y + H - 1) / PAGE, du: (W - 2) / PAGE, dv: (H - 2) / PAGE };
    s.x += W + pad;
    p.texture.needsUpdate = true;
    return r;
  }
}
export function tmat(region) {
  const m = new THREE.MeshBasicMaterial();
  m.userData.region = region;
  return m;
}

const plainMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), 'plain');
const plainMat2 = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'plain');
const glassMat = patch(
  new THREE.MeshStandardMaterial({ color: '#bfe6ee', roughness: 0.05, transparent: true, opacity: 0.25 }),
);

export function M(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
export const box = (w, h, d, r = 0.03) =>
  r > 0.015
    ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
    : new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);

/** Merge a group into one mesh for plain colours, one per atlas page, and one for glass. */
export function bake(group, { cast = true, receive = false } = {}) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(),
    by = new Map(),
    c = new THREE.Color();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    let shared = m,
      g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const region = m.userData.region;
    if (region) {
      const uv = g.attributes.uv;
      for (let i = 0; i < n; i++)
        uv.setXY(i, region.u + clamp(uv.getX(i)) * region.du, region.v + clamp(uv.getY(i)) * region.dv);
      shared = region.page.material;
    } else if (m.transparent) shared = glassMat;
    else if (m.isMeshStandardMaterial && !m.map && m !== plainMat && m !== plainMat2 && !m.userData.keep) {
      const glow = m.emissive.r + m.emissive.g + m.emissive.b > 0 ? m.emissiveIntensity * 0.9 : 0;
      c.copy(m.color);
      const col = new Float32Array(n * 3),
        surf = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        col.set([c.r, c.g, c.b], i * 3);
        surf.set([m.roughness, m.metalness, glow], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 3));
      shared = m.side === THREE.DoubleSide ? plainMat2 : plainMat;
    }
    const plain = shared === plainMat || shared === plainMat2;
    if (plain) g.deleteAttribute('uv');
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv', 'color', 'aSurf'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.clearGroups();
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if (!by.has(shared)) by.set(shared, []);
    by.get(shared).push(g);
  });
  const out = new THREE.Group();
  for (const [m, gs] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(gs), m);
    mesh.castShadow = cast && !m.transparent;
    mesh.receiveShadow = receive && !m.transparent;
    out.add(mesh);
  }
  return out;
}
/** Another copy of a baked model that shares its geometry. */
export function twin(g) {
  return g.clone(true);
}
