// The 3D plant cell. Built only from simple three.js shapes, cut open like a
// textbook cross-section: the front-top quarter of the cell is removed, the
// cell wall is cut back further so the membrane shows as its own layer.
//
// This file is bundled on its own (dist/scene3d.js) and only downloaded when
// the device can run WebGL. Only the three.js parts used here are imported.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color,
  CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, FrontSide, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, PMREMGenerator, Path, PerspectiveCamera, Plane, PlaneGeometry, Points, PointsMaterial,
  Quaternion, Raycaster, SRGBColorSpace, Scene, Shape, ShapeGeometry, SphereGeometry, Spherical,
  TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const color = name => new Color(token(name) || '#888888');
const ms = name => { const v = token(name); return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : 0; };

// ---- Cell dimensions (world units) ----
const WALL = { w: 10, h: 6, d: 6, r: 0.6 };
const MEM = { w: 9.4, h: 5.4, d: 5.4, r: 0.32 };
const CUT_WALL = -0.7;    // the wall is cut back further than the inside
const CUT = 0;            // everything inside is cut on y = 0 and z = 0
const CAP_OPACITY = 0.22; // the cut face of the cytoplasm: a faint jelly tint
const VAC_OPACITY = 0.8;  // solid enough that parts behind it don't look like they're inside it
const DIM = 0.28;         // how far other parts fade when one is chosen
const DIM_SHELL = 0.45;   // the wall and membrane fade less, so you keep your bearings
const FOV = 32;
const FRAME = 0.4;        // a chosen part fills about 40% of the view
const NUC = { c: new Vector3(-3.0, 0.15, 0.15), r: 1.2 };
const VAC = { c: new Vector3(1.3, -0.15, -0.15), r: new Vector3(2.9, 1.75, 1.75) };
const ANIMAL_MISSING = ['cell-wall', 'chloroplasts', 'vacuole'];

// Removed region for a cut value c: y > c AND z > c.
const cutPlanes = c => [new Plane(new Vector3(0, -1, 0), c), new Plane(new Vector3(0, 0, -1), c)];
const inCut = (p, c) => p.y > c && p.z > c;

// cubic-bezier(0.2, 0, 0, 1): the --tl-ease curve
function ease(t) {
  const x1 = 0.2, y1 = 0, x2 = 0, y2 = 1;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 20; i++) {
    u = (lo + hi) / 2;
    const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
    if (x < t) lo = u; else hi = u;
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
}

// Straight sides are split into short steps so the outline can bend when the
// cell relaxes into its rounder animal shape.
function roundedRect(shape, w, h, r, hole = false) {
  const x = -w / 2, y = -h / 2;
  const s = hole ? new Path() : shape;
  const line = (x1, y1) => {
    const p = s.currentPoint, n = Math.max(1, Math.ceil(Math.hypot(x1 - p.x, y1 - p.y) / 0.35));
    for (let i = 1; i <= n; i++) s.lineTo(p.x + (x1 - p.x) * i / n, p.y + (y1 - p.y) * i / n);
  };
  s.moveTo(x + r, y);
  line(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  line(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  line(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  line(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A rounded box with its flat faces divided into a grid (finer near the edges),
// so it can bend smoothly into the animal cell shape.
function softBoxGeometry(w, h, d, r, segs) {
  const g = new BoxGeometry(w, h, d, ...segs);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const half = [w / 2, h / 2, d / 2];
  const pos = g.attributes.position, v = new Vector3(), inner = new Vector3();
  const squeeze = (c, hh) => { const t = Math.min(1, Math.abs(c) / hh); return Math.sign(c) * hh * (1 - (1 - t) ** 1.8); };
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.set(squeeze(v.x, half[0]), squeeze(v.y, half[1]), squeeze(v.z, half[2]));
    inner.set(MathUtils.clamp(v.x, -half[0] + r, half[0] - r), MathUtils.clamp(v.y, -half[1] + r, half[1] - r), MathUtils.clamp(v.z, -half[2] + r, half[2] - r));
    const off = v.clone().sub(inner);
    if (off.lengthSq() > 1e-9) v.copy(inner).add(off.setLength(r));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  return merged;
}
function ellipsePath(cx, cy, rx, ry) {
  const p = new Path();
  p.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, true);
  return p;
}

// Seeded random so the cell looks the same every visit.
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// ---- Animal cell shape ----
// With no wall to hold it, the cell relaxes from a box into a rounded,
// egg-like shape: a little shorter, a little plumper, with no corners.
// Every point moves along its line from the center by the same share as the
// surface does in that direction, so parts deep inside move together with the
// membrane and nothing ends up poking outside it.
const BOXH = { a: MEM.w / 2, b: MEM.h / 2, c: MEM.d / 2 };
const SOFT = { a: 4.5, b: 2.95, c: 2.95, n: 2.2 };
function relax(p, out = new Vector3()) {
  const rbox = Math.max(Math.abs(p.x) / BOXH.a, Math.abs(p.y) / BOXH.b, Math.abs(p.z) / BOXH.c);
  if (rbox < 1e-6) return out.copy(p);
  const s = Math.pow(Math.abs(p.x / SOFT.a) ** SOFT.n + Math.abs(p.y / SOFT.b) ** SOFT.n + Math.abs(p.z / SOFT.c) ** SOFT.n, 1 / SOFT.n);
  return out.copy(p).multiplyScalar(rbox / s);
}
// Adds the relaxed shape to a geometry (in world space) as a morph target.
function addRelaxMorph(geo) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const v = new Vector3(), o = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    relax(v.fromBufferAttribute(pos, i), o);
    arr[i * 3] = o.x; arr[i * 3 + 1] = o.y; arr[i * 3 + 2] = o.z;
  }
  const tmp = new BufferGeometry();
  tmp.setAttribute('position', new BufferAttribute(arr, 3));
  if (geo.index) tmp.setIndex(geo.index);
  tmp.computeVertexNormals();
  geo.morphAttributes.position = [new BufferAttribute(arr, 3)];
  geo.morphAttributes.normal = [tmp.attributes.normal];
  return geo;
}

export function createScene3D(container, { onFail } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (e) { return null; }
  container.prepend(canvas);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(color('--tl-stage-bg'));

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120);

  // Soft studio lighting: a room environment for gentle ambient light,
  // one key light from the upper left, a rim light and a hemisphere fill.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new HemisphereLight(color('--tl-light-sky'), color('--tl-light-ground'), 1.1));
  const key = new DirectionalLight(color('--tl-light-key'), 1.5);
  key.position.set(-6, 12, 8);
  scene.add(key);
  const rim = new DirectionalLight(color('--tl-light-key'), 0.45);
  rim.position.set(8, 4, -6);
  scene.add(rim);

  const root = new Group();
  scene.add(root);

  // ---- Parts registry ----
  const parts = {};      // id -> { mats: Set, meshes: [], fade, fadeFrom, fadeTarget }
  const pickables = [];
  const morphMeshes = [];
  function reg(id, mesh, { cut = null, pick = true, morph = false } = {}) {
    const p = parts[id] || (parts[id] = { mats: new Set(), meshes: [], fade: 1, fadeFrom: 1, fadeTarget: 1 });
    p.meshes.push(mesh);
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => own(id, m));
    mesh.userData.part = id;
    mesh.userData.cut = cut;
    if (pick) pickables.push(mesh);
    if (morph) { if (!mesh.geometry.morphAttributes.position) addRelaxMorph(mesh.geometry); mesh.morphTargetInfluences = [0]; morphMeshes.push(mesh); }
    root.add(mesh);
    return mesh;
  }
  function own(id, m) {
    const p = parts[id] || (parts[id] = { mats: new Set(), meshes: [], fade: 1, fadeFrom: 1, fadeTarget: 1 });
    p.mats.add(m);
    (m.userData.owners || (m.userData.owners = new Set())).add(id);
  }
  function mat(tokenName, { cut = CUT, side = FrontSide, opacity = 1, rough = 0.78 } = {}) {
    const m = new MeshStandardMaterial({
      color: color(tokenName), roughness: rough, metalness: 0, side,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1
    });
    if (cut !== null) { m.clippingPlanes = cutPlanes(cut); m.clipIntersection = true; }
    m.userData.baseOpacity = opacity;
    m.userData.baseColor = m.color.clone();
    return m;
  }

  // ---- Cell wall: outer shell plus solid caps on the cut so it reads as thick ----
  reg('cell-wall', new Mesh(new RoundedBoxGeometry(WALL.w, WALL.h, WALL.d, 3, WALL.r), mat('--tl-cell-wall', { cut: CUT_WALL, rough: 0.9 })), { cut: CUT_WALL });
  const capMat = (normal) => {
    const m = mat('--tl-cell-wall-cut', { cut: null, side: DoubleSide, rough: 0.95 });
    m.clippingPlanes = [new Plane(normal, -CUT_WALL)];
    return m;
  };
  {
    const ringXY = roundedRect(new Shape(), WALL.w, WALL.h, WALL.r);
    ringXY.holes.push(roundedRect(null, MEM.w, MEM.h, MEM.r, true));
    const g1 = new ShapeGeometry(ringXY, 6); g1.translate(0, 0, CUT_WALL);
    reg('cell-wall', new Mesh(g1, capMat(new Vector3(0, 1, 0))));
    const ringXZ = roundedRect(new Shape(), WALL.w, WALL.d, WALL.r);
    ringXZ.holes.push(roundedRect(null, MEM.w, MEM.d, MEM.r, true));
    const g2 = new ShapeGeometry(ringXZ, 6); g2.rotateX(-Math.PI / 2); g2.translate(0, CUT_WALL, 0);
    reg('cell-wall', new Mesh(g2, capMat(new Vector3(0, 0, 1))));
  }

  // ---- Cell membrane: slightly translucent skin, with a pale lining inside ----
  const memGeo = softBoxGeometry(MEM.w, MEM.h, MEM.d, MEM.r, [18, 12, 12]);
  const memMesh = reg('cell-membrane', new Mesh(memGeo, mat('--tl-cell-membrane', { opacity: 0.7, rough: 0.5 })), { cut: CUT, morph: true });
  memMesh.renderOrder = 2;
  reg('cell-membrane', new Mesh(memGeo, mat('--tl-cell-membrane-inner', { side: BackSide, rough: 0.95 })), { cut: CUT, morph: true });

  // ---- Cytoplasm: translucent faces on the cut, with holes where the nucleus and vacuole are ----
  function cytoCaps(withVacuole) {
    const nucR = Math.sqrt(NUC.r * NUC.r - NUC.c.z * NUC.c.z);
    const k = Math.sqrt(1 - (VAC.c.z / VAC.r.z) ** 2);
    const sXY = roundedRect(new Shape(), MEM.w - 0.02, MEM.h - 0.02, MEM.r);
    sXY.holes.push(ellipsePath(NUC.c.x, NUC.c.y, nucR, nucR));
    if (withVacuole) sXY.holes.push(ellipsePath(VAC.c.x, VAC.c.y, VAC.r.x * k, VAC.r.y * k));
    const g1 = new ShapeGeometry(sXY, 12);
    const ky = Math.sqrt(1 - (VAC.c.y / VAC.r.y) ** 2);
    const nucRy = Math.sqrt(NUC.r * NUC.r - NUC.c.y * NUC.c.y);
    const sXZ = roundedRect(new Shape(), MEM.w - 0.02, MEM.d - 0.02, MEM.r);
    sXZ.holes.push(ellipsePath(NUC.c.x, -NUC.c.z, nucRy, nucRy));
    if (withVacuole) sXZ.holes.push(ellipsePath(VAC.c.x, -VAC.c.z, VAC.r.x * ky, VAC.r.z * ky));
    const g2 = new ShapeGeometry(sXZ, 12); g2.rotateX(-Math.PI / 2);
    const m1 = mat('--tl-cell-cytoplasm', { cut: null, side: DoubleSide, opacity: CAP_OPACITY, rough: 0.6 });
    m1.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0)];
    const m2 = mat('--tl-cell-cytoplasm', { cut: null, side: DoubleSide, opacity: CAP_OPACITY, rough: 0.6 });
    m2.clippingPlanes = [new Plane(new Vector3(0, 0, 1), 0)];
    const out = [new Mesh(g1, m1), new Mesh(g2, m2)];
    out.forEach(m => { m.renderOrder = 3; });
    return out;
  }
  const capsPlant = cytoCaps(true), capsAnimal = cytoCaps(false);
  capsPlant.forEach(m => reg('cytoplasm', m, { morph: true }));
  capsAnimal.forEach(m => { reg('cytoplasm', m, { pick: false, morph: true }); m.visible = false; });

  // ---- Large central vacuole: a pale sac, cut open ----
  {
    const g = new SphereGeometry(1, 36, 20);
    const outer = new Mesh(g, mat('--tl-cell-vacuole', { side: DoubleSide, opacity: VAC_OPACITY, rough: 0.35 }));
    outer.scale.copy(VAC.r); outer.position.copy(VAC.c); outer.renderOrder = 1;
    reg('vacuole', outer, { cut: CUT });
  }

  // ---- Nucleus: double-layer shell cut open, nucleolus inside, pores on the surface ----
  {
    const outer = new Mesh(new SphereGeometry(NUC.r, 32, 20), mat('--tl-cell-nucleus', { rough: 0.7 }));
    outer.position.copy(NUC.c);
    reg('nucleus', outer, { cut: CUT });
    const inner = new Mesh(new SphereGeometry(NUC.r * 0.94, 32, 20), mat('--tl-cell-nucleus-inner', { side: BackSide, rough: 0.9 }));
    inner.position.copy(NUC.c);
    reg('nucleus', inner, { cut: CUT });
    const nucleolus = new Mesh(new SphereGeometry(0.46, 28, 18), mat('--tl-cell-nucleolus', { cut: null, rough: 0.8 }));
    nucleolus.position.set(NUC.c.x - 0.05, -0.02, -0.02);
    reg('nucleolus', nucleolus);
    const rand = rng(7);
    const pores = new InstancedMesh(new CylinderGeometry(0.06, 0.06, 0.05, 6), mat('--tl-cell-nucleolus', { rough: 0.9 }), 60);
    const m4 = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
    let n = 0;
    while (n < 60) {
      const v = new Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (v.lengthSq() > 1 || v.lengthSq() < 0.05) continue;
      v.normalize();
      q.setFromUnitVectors(up, v);
      m4.compose(v.clone().multiplyScalar(NUC.r).add(NUC.c), q, new Vector3(1, 1, 1));
      pores.setMatrixAt(n++, m4);
    }
    reg('nucleus', pores, { cut: CUT });
  }

  // Instanced dots that slide to their relaxed places in the animal cell view.
  const movingDots = [];
  function dotMesh(geo, material, points) {
    const im = new InstancedMesh(geo, material, points.length);
    const relaxed = points.map(p => relax(p));
    const m4 = new Matrix4();
    points.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
    movingDots.push({ im, points, relaxed });
    return im;
  }

  // ---- Rough ER: wavy flattened sacs wrapped around the nucleus, studded with ribosomes ----
  const riboBoundMat = mat('--tl-cell-ribosome', { rough: 0.6 });
  {
    const sheets = [];
    const dots = [];
    const rand = rng(11);
    const specs = [];
    [-1.1, -0.45, 0.2].forEach((z, j) => {
      [[1.5, 215, 315], [1.75, 218, 312], [2.0, 222, 306], [1.5, 130, 212]].forEach(([R, a0, a1], k) => specs.push({ z, R, a0, a1, k: k + j * 3 }));
    });
    specs.forEach(({ z, R, a0, a1, k }) => {
      const arc = (a1 - a0) * Math.PI / 180;
      const g = new TorusGeometry(R, 0.065, 6, 40, arc);
      const pos = g.attributes.position;
      const wave = (th) => 0.07 * Math.sin(th * 7 + k);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const th = Math.atan2(y, x), d = Math.hypot(x, y);
        const nd = d + wave(th);
        pos.setXYZ(i, Math.cos(th) * nd, Math.sin(th) * nd, pos.getZ(i) * 3.6);
      }
      g.rotateZ(a0 * Math.PI / 180);
      g.translate(NUC.c.x, NUC.c.y, NUC.c.z + z);
      g.computeVertexNormals();
      sheets.push(g);
      const count = Math.round(arc * R * 6.5);
      for (let i = 0; i < count; i++) {
        const th = rand() * arc;
        const side = rand() < 0.5 ? -1 : 1;
        const d = R + wave(th) + side * 0.075;
        const a = th + a0 * Math.PI / 180;
        dots.push(new Vector3(NUC.c.x + Math.cos(a) * d, NUC.c.y + Math.sin(a) * d, NUC.c.z + z + (rand() * 2 - 1) * 0.2));
      }
    });
    reg('rough-er', new Mesh(mergeGeometries(sheets), mat('--tl-cell-rough-er', { side: DoubleSide, rough: 0.7 })), { cut: CUT, morph: true });
    reg('rough-er', dotMesh(new IcosahedronGeometry(0.04, 0), riboBoundMat, dots), { cut: CUT });
  }

  // ---- Smooth ER: a tangle of smooth tubes on the floor of the cell ----
  {
    const paths = [
      [[-4.25, -2.1, -1.5], [-3.7, -2.3, -0.7], [-3.1, -2.05, 0.1], [-2.5, -2.3, 0.8], [-1.9, -2.15, 1.5], [-1.5, -2.3, 2.15]],
      [[-4.2, -2.35, 0.2], [-3.6, -2.0, 0.9], [-3.0, -2.35, 1.5], [-2.4, -2.1, 2.1]],
      [[-3.7, -2.3, -0.7], [-3.2, -2.4, -1.3], [-2.4, -2.15, -1.6], [-1.8, -2.35, -0.9], [-2.5, -2.3, 0.8]],
      [[-4.2, -2.0, 1.6], [-3.6, -2.25, 2.2], [-3.0, -2.35, 1.5]],
      [[-1.9, -2.15, 1.5], [-2.7, -2.4, 2.25]]
    ];
    const geos = paths.map(pts => new TubeGeometry(new CatmullRomCurve3(pts.map(p => new Vector3(...p))), 48, 0.085, 7, false));
    reg('smooth-er', new Mesh(mergeGeometries(geos), mat('--tl-cell-smooth-er', { rough: 0.6 })), { cut: CUT, morph: true });
  }

  // ---- Golgi apparatus: a curved stack of flat sacs with vesicles budding off ----
  const GOLGI = new Vector3(-0.9, -0.95, 1.6);
  {
    const geos = [];
    [0.95, 0.88, 0.8, 0.7, 0.58].forEach((r, i) => {
      const g = new CylinderGeometry(r, r, 0.055, 28, 1);
      g.scale(1, 1, 0.55);
      const pos = g.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v);
        pos.setY(v, pos.getY(v) - 0.32 * (x / 0.95) ** 2 + i * 0.19);
      }
      g.computeVertexNormals();
      geos.push(g);
    });
    const rand = rng(23);
    for (let i = 0; i < 9; i++) {
      const s = new SphereGeometry(0.075 + rand() * 0.03, 10, 8);
      const side = i % 2 ? 1 : -1;
      s.translate(side * (0.95 + rand() * 0.35), -0.15 + rand() * 0.55, (rand() * 2 - 1) * 0.35);
      geos.push(s);
    }
    const geo = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g));
    const holder = new Group();
    holder.position.copy(GOLGI);
    holder.rotation.set(0.35, -0.5, 0.12);
    holder.updateMatrixWorld();
    geo.applyMatrix4(holder.matrixWorld);
    reg('golgi', new Mesh(geo, mat('--tl-cell-golgi', { rough: 0.65 })), { cut: CUT, morph: true });
  }

  // ---- Chloroplasts: half-shells, open side facing into the cell, grana inside ----
  // They stream in a loop through the thin layer of cytoplasm on the back wall,
  // above the vacuole and never behind or under it, where you can see them
  // from the starting view. (A floor lane was hidden by the front wall.)
  const loopBack = new CatmullRomCurve3([
    [-4.0, 1.62], [-1.5, 1.66], [1.5, 1.62], [4.0, 1.62], [4.3, 1.31], [4.0, 1.0], [1.5, 0.97], [-1.5, 1.0], [-4.0, 1.0], [-4.3, 1.31]
  ].map(([x, y]) => new Vector3(x, y, -2.28)), true, 'centripetal');
  const loops = [
    { curve: loopBack, normal: new Vector3(0, 0, 1), n: 16, speed: 0.006 }
  ];
  const chloroCount = loops.reduce((a, l) => a + l.n, 0);
  const chloro = [];
  {
    const shell = new SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    shell.rotateX(-Math.PI / 2);
    shell.scale(0.5, 0.29, 0.22);
    const lip = new TorusGeometry(1, 0.06, 3, 22); lip.scale(0.5, 0.29, 1);
    const grana = [];
    [-0.24, 0, 0.24].forEach((x, i) => {
      for (let d = 0; d < 3; d++) {
        const c = new CylinderGeometry(0.085, 0.085, 0.03, 8);
        c.translate(x, (d - 1) * 0.045 + (i % 2 ? 0.03 : -0.03), -0.085);
        grana.push(c);
      }
    });
    const lamella = new BoxGeometry(0.62, 0.012, 0.02); lamella.translate(0, 0, -0.085);
    grana.push(lamella);
    const granaGeo = mergeGeometries(grana.map(g => g.index ? g.toNonIndexed() : g));
    [[shell, mat('--tl-cell-chloroplast', { cut: null, rough: 0.7 })],
      [shell, mat('--tl-cell-chloroplast-inner', { cut: null, side: BackSide, rough: 0.9 })],
      [granaGeo, mat('--tl-cell-granum', { cut: null, rough: 0.8 })],
      [lip, mat('--tl-cell-chloroplast', { cut: null, rough: 0.7 })]].forEach(([g, m]) => {
      const im = new InstancedMesh(g, m, chloroCount);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      chloro.push(im);
      reg('chloroplasts', im);
    });
  }
  const chloroState = [];
  loops.forEach((l, li) => { for (let i = 0; i < l.n; i++) chloroState.push({ li, t: i / l.n + 0.02 * Math.sin(i * 3), wob: i * 1.7 }); });
  const _m = new Matrix4(), _q = new Quaternion(), _q3 = new Quaternion(), _p = new Vector3(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _s = new Vector3(1, 1, 1), _zAxis = new Vector3(0, 0, 1);
  function placeChloroplasts(time) {
    chloroState.forEach((c, i) => {
      const l = loops[c.li];
      const t = ((c.t % 1) + 1) % 1;
      l.curve.getPointAt(t, _p);
      l.curve.getTangentAt(t, _x);
      _z.copy(l.normal);
      _y.crossVectors(_z, _x).normalize();
      _x.crossVectors(_y, _z).normalize();
      _m.makeBasis(_x, _y, _z);
      _q.setFromRotationMatrix(_m);
      _q.multiply(_q3.setFromAxisAngle(_zAxis, 0.12 * Math.sin(time * 0.4 + c.wob)));
      _p.addScaledVector(l.normal, 0.03 * Math.sin(time * 0.7 + c.wob));
      _m.compose(_p, _q, _s);
      chloro.forEach(im => im.setMatrixAt(i, _m));
    });
    chloro.forEach(im => { im.instanceMatrix.needsUpdate = true; });
  }

  // ---- Mitochondria: half-shells with folded cristae inside ----
  const mitoSpots = [
    [2.4, 2.15, -1.1, 0.2], [-1.4, 1.95, -1.3, 1.1], [3.6, -1.55, 1.25, 2.1], [0.4, -1.7, 2.2, 0.6],
    [4.2, 0.6, -0.9, 1.6], [0.6, 2.3, -1.6, 2.6], [-3.9, 1.55, -1.6, 0.9]
  ];
  const mito = [];
  const mitoBase = [];
  {
    const shell = new SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    shell.rotateX(-Math.PI / 2);
    shell.scale(0.46, 0.22, 0.2);
    const lip = new TorusGeometry(1, 0.07, 4, 24); lip.scale(0.46, 0.22, 1);
    const cr = [];
    for (let i = 0; i < 6; i++) {
      const b = new BoxGeometry(0.035, 0.24, 0.12);
      b.translate(-0.29 + i * 0.115, i % 2 === 0 ? 0.06 : -0.06, -0.07);
      cr.push(b);
    }
    const crGeo = mergeGeometries(cr.map(g => g.toNonIndexed()));
    const viewDir = new Vector3(0.45, 0.62, 0.65).normalize();
    mitoSpots.forEach(([x, y, z, roll]) => {
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), viewDir);
      q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll));
      const p = new Vector3(x, y, z);
      mitoBase.push({ p, relaxed: relax(p), q, ph: roll * 2 });
    });
    [[shell, mat('--tl-cell-mitochondrion', { cut: null, rough: 0.65 })],
      [shell, mat('--tl-cell-mitochondrion-inner', { cut: null, side: BackSide, rough: 0.9 })],
      [crGeo, mat('--tl-cell-cristae', { cut: null, rough: 0.8 })],
      [lip, mat('--tl-cell-mitochondrion', { cut: null, rough: 0.65 })]].forEach(([g, m]) => {
      const im = new InstancedMesh(g, m, mitoSpots.length);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      mito.push(im);
      reg('mitochondria', im);
    });
  }
  const _q2 = new Quaternion(), _axis = new Vector3(0, 1, 0);
  function placeMito(time) {
    mitoBase.forEach((b, i) => {
      _p.lerpVectors(b.p, b.relaxed, morph); _p.y += 0.04 * Math.sin(time * 0.6 + b.ph);
      _q2.copy(b.q).multiply(_q.setFromAxisAngle(_axis, 0.08 * Math.sin(time * 0.45 + b.ph)));
      _m.compose(_p, _q2, _s);
      mito.forEach(im => im.setMatrixAt(i, _m));
    });
    mito.forEach(im => { im.instanceMatrix.needsUpdate = true; });
  }

  // ---- Free ribosomes scattered through the cytoplasm ----
  const freeRibo = [];
  {
    const rand = rng(31);
    const nucOk = p => p.distanceTo(NUC.c) > NUC.r + 0.15;
    const vacOk = p => ((p.x - VAC.c.x) / (VAC.r.x + 0.2)) ** 2 + ((p.y - VAC.c.y) / (VAC.r.y + 0.2)) ** 2 + ((p.z - VAC.c.z) / (VAC.r.z + 0.2)) ** 2 > 1;
    const golgiOk = p => p.distanceTo(GOLGI) > 1.1;
    const laneOk = p => p.z > -1.95; // keep clear of the chloroplast lane on the back wall
    let tries = 0;
    while (freeRibo.length < 130 && tries++ < 20000) {
      const p = new Vector3((rand() * 2 - 1) * (MEM.w / 2 - 0.25), (rand() * 2 - 1) * (MEM.h / 2 - 0.25), (rand() * 2 - 1) * (MEM.d / 2 - 0.25));
      if (inCut(p, -0.08) || !nucOk(p) || !vacOk(p) || !golgiOk(p) || !laneOk(p)) continue;
      freeRibo.push(p);
    }
  }
  const riboMat = mat('--tl-cell-ribosome', { cut: null, rough: 0.6 });
  const riboMesh = reg('ribosomes', dotMesh(new SphereGeometry(0.06, 7, 5), riboMat, freeRibo));
  own('ribosomes', riboBoundMat); // ribosomes on the rough ER light up with the free ones

  // ---- Cytoplasmic streaming: tiny specks drifting with the chloroplasts ----
  const STREAM_N = 200;
  const streamGeo = new BufferGeometry();
  const streamPos = new Float32Array(STREAM_N * 3);
  streamGeo.setAttribute('position', new BufferAttribute(streamPos, 3));
  const streamState = [];
  {
    const rand = rng(41);
    for (let i = 0; i < STREAM_N; i++) {
      streamState.push({ li: 0, t: rand(), off: new Vector3((rand() * 2 - 1) * 0.35, (rand() * 2 - 1) * 0.35, (rand() * 2 - 1) * 0.35), sp: 0.7 + rand() * 0.6 });
    }
  }
  const streamMat = new PointsMaterial({ color: color('--tl-cell-stream'), size: 0.07, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false });
  streamMat.userData.baseOpacity = 0.9;
  const stream = new Points(streamGeo, streamMat);
  stream.frustumCulled = false;
  root.add(stream);
  own('cytoplasm', streamMat);
  parts.cytoplasm.meshes.push(stream);
  const LUT = loops.map(l => l.curve.getSpacedPoints(400));
  const _r = new Vector3();
  function placeStream() {
    streamState.forEach((s, i) => {
      const p = LUT[s.li][Math.floor((((s.t % 1) + 1) % 1) * 400)];
      _p.set(p.x + s.off.x, p.y + s.off.y * (s.li === 1 ? 0.4 : 1), p.z + s.off.z * (s.li === 0 ? 0.4 : 1));
      if (morph > 0) _p.lerp(relax(_p, _r), morph);
      streamPos[i * 3] = _p.x; streamPos[i * 3 + 1] = _p.y; streamPos[i * 3 + 2] = _p.z;
    });
    streamGeo.attributes.position.needsUpdate = true;
  }

  // ---- Follow a protein: a gold bead (with an ink outline, like the brand's chart marker) ----
  const PROTEIN_PATH = [
    [-2.62, 0.3, 0.45],   // 0 inside the nucleus: the instructions are copied
    [-2.05, -0.62, 0.45], // 1 out through a nuclear pore
    [-1.62, -1.12, 0.42], // 2 onto a ribosome on the rough ER
    [-1.28, -1.42, 0.62], // 3 inside the rough ER, then budding off in a vesicle
    [-0.95, -0.9, 1.6],   // 4 through the Golgi
    [0.2, -0.38, 2.62]    // 5 to the cell membrane and out
  ].map(p => new Vector3(...p));
  const cargo = new Group();
  {
    const bead = new Mesh(new SphereGeometry(0.11, 20, 14), new MeshStandardMaterial({ color: color('--tl-color-gold'), roughness: 0.5, emissive: color('--tl-color-gold'), emissiveIntensity: 0.25 }));
    const ring = new Mesh(new SphereGeometry(0.135, 20, 14), new MeshBasicMaterial({ color: color('--tl-color-ink'), side: BackSide }));
    const vesicle = new Mesh(new SphereGeometry(0.22, 20, 14), new MeshStandardMaterial({ color: color('--tl-cell-golgi'), roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false }));
    vesicle.name = 'vesicle';
    cargo.add(ring, bead, vesicle);
    cargo.visible = false;
    cargo.renderOrder = 5;
    scene.add(cargo);
  }
  let cargoMove = null, cargoStep = null;
  function setCargo(step) {
    if (step === null || step === undefined) { cargo.visible = false; cargoMove = null; cargoStep = null; dirty = true; return; }
    const to = PROTEIN_PATH[step];
    cargo.getObjectByName('vesicle').visible = step >= 3;
    const dur = reduced ? 0 : ms('--tl-duration-scene') * 1.4;
    const from = cargoStep;
    cargoStep = step;
    if (!cargo.visible || !dur || from === null) { cargo.visible = true; cargo.position.copy(to); cargoMove = null; dirty = true; return; }
    // Glide through the stops in between, so the bead follows the real route.
    const pts = [cargo.position.clone()];
    const dir = step > from ? 1 : -1;
    for (let i = from + dir; i !== step; i += dir) pts.push(PROTEIN_PATH[i].clone());
    pts.push(to.clone());
    cargoMove = { curve: new CatmullRomCurve3(pts), start: performance.now(), dur: dur * Math.max(1, Math.abs(step - from) * 0.7) };
  }

  // ---- Soft contact shadow under the cell (a canvas texture, not a CSS gradient) ----
  {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const ink = color('--tl-color-ink');
    const rgb = `${Math.round(ink.r * 255)},${Math.round(ink.g * 255)},${Math.round(ink.b * 255)}`;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, `rgba(${rgb},0.30)`); grad.addColorStop(0.6, `rgba(${rgb},0.10)`); grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
    const shadow = new Mesh(new PlaneGeometry(15, 9.5), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -3.25;
    scene.add(shadow);
  }

  // ---- Anchors (where a part's label or challenge number points) ----
  const nearest = (pts, to) => pts.reduce((b, p) => (p.distanceTo(to) < b.distanceTo(to) ? p : b), pts[0]).clone();
  const anchors = {
    'cell-wall': new Vector3(2.5, 3.0, -1.6),
    'cell-membrane': new Vector3(-1.6, 2.7, -0.35),
    'cytoplasm': new Vector3(-1.0, 1.0, 0),
    'nucleus': new Vector3(-3.0, 1.25, -0.4),
    'nucleolus': new Vector3(-3.05, 0.25, 0.25),
    'ribosomes': nearest(freeRibo, new Vector3(1.4, -1.5, 1.9)),
    'rough-er': new Vector3(-3.2, -1.65, 0.45),
    'smooth-er': new Vector3(-3.0, -2.25, 1.5),
    'golgi': new Vector3(-0.8, -0.5, 1.7),
    'chloroplasts': new Vector3(2.6, 1.62, -2.2),
    'mitochondria': new Vector3(4.2, 0.6, -0.9),
    'vacuole': new Vector3(1.8, -0.1, 1.4)
  };

  // ---- Camera framing ----
  // Each part has a focus sphere. The camera backs off until that sphere fills
  // about 40% of the view, so you always see some of the cell around it.
  // Whole-cell parts use the overview.
  const HOME = { target: new Vector3(0, -0.55, 0), dir: new Vector3(8.6, 10.15, 15.4).normalize(), dist: 19.8 };
  const FOCUS = {
    'cell-membrane': { c: [0.6, 1.0, -0.2], r: 3.4, d: [0.4, 0.7, 0.6] },
    'nucleus': { c: [-3.0, 0.15, 0.15], r: 1.3, d: [0.35, 0.55, 0.76] },
    'nucleolus': { c: [-3.0, 0.05, 0.05], r: 0.75, d: [0.3, 0.55, 0.78] },
    'ribosomes': { c: [1.0, 1.5, -1.1], r: 1.3, d: [0.25, 0.45, 0.86] },
    'rough-er': { c: [-2.9, -0.8, -0.1], r: 2.1, d: [0.25, 0.72, 0.65] },
    'smooth-er': { c: [-2.8, -2.2, 0.4], r: 1.8, d: [0.35, 0.8, 0.5] },
    'golgi': { c: [-0.9, -0.95, 1.6], r: 1.1, d: [0.4, 0.8, 0.45] },
    'chloroplasts': { c: [1.0, 1.3, -2.2], r: 2.3, d: [0.2, 0.5, 0.84] },
    'mitochondria': { c: [2.4, 2.15, -1.1], r: 0.8, d: [0.3, 0.45, 0.85] },
    'vacuole': { c: [1.3, -0.3, -0.1], r: 3.0, d: [0.35, 0.62, 0.7] }
  };
  PROTEIN_PATH.forEach((p, i) => { FOCUS['protein-' + i] = { c: p.toArray(), r: i === 5 ? 1.4 : 1.15, d: i >= 4 ? [0.38, 0.78, 0.5] : [0.3, 0.62, 0.72] }; });
  const halfTan = Math.tan(MathUtils.degToRad(FOV / 2));
  function frameDistance(r) {
    // Fit the sphere's diameter to FRAME of the shorter side of the view.
    const k = Math.min(1, camera.aspect || 1);
    return r / (FRAME * halfTan * k);
  }

  // ---- Controls ----
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 45;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.target.copy(HOME.target);
  camera.position.copy(HOME.target).addScaledVector(HOME.dir, HOME.dist);

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMQ.matches;
  let motionOn = !reduced;
  let lowPower = false;
  controls.enableDamping = !reduced;
  controls.dampingFactor = 0.09;

  let fitScale = 1;
  let viewId = null;      // what the camera is framing; null = the whole cell
  let userMoved = false;  // once someone drags or zooms, resizing leaves the camera alone
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fitScale = Math.min(2.5, Math.max(1, 1.2 / camera.aspect)); // keep the whole cell in frame on narrow screens
    camera.updateProjectionMatrix();
    if (!userMoved && !flight) { const v = viewFor(viewId); controls.target.copy(v.target); camera.position.copy(v.pos); controls.update(); }
    dirty = true;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ---- Camera flights ----
  let flight = null;
  function viewFor(id) {
    const f = id && FOCUS[id];
    if (!f) return { target: HOME.target.clone(), pos: HOME.target.clone().addScaledVector(HOME.dir, HOME.dist * fitScale) };
    const target = new Vector3(...f.c);
    return { target, pos: target.clone().addScaledVector(new Vector3(...f.d).normalize(), frameDistance(f.r)) };
  }
  function flyTo(id) {
    viewId = id || null;
    userMoved = false;
    const to = viewFor(viewId);
    const dur = reduced ? 0 : ms('--tl-duration-scene');
    if (!dur) {
      flight = null;
      controls.target.copy(to.target); camera.position.copy(to.pos); controls.update();
      dirty = true;
      return;
    }
    const fromOff = camera.position.clone().sub(controls.target);
    const toOff = to.pos.clone().sub(to.target);
    flight = {
      start: performance.now(), dur,
      fromT: controls.target.clone(), toT: to.target,
      fromDir: fromOff.clone().normalize(), toDir: toOff.clone().normalize(),
      fromLen: fromOff.length(), toLen: toOff.length()
    };
  }
  const _dq = new Quaternion(), _dq2 = new Quaternion(), _dir = new Vector3();
  function stepFlight(now) {
    const f = flight;
    const k = Math.min(1, (now - f.start) / f.dur);
    const e = ease(k);
    controls.target.lerpVectors(f.fromT, f.toT, e);
    _dq.setFromUnitVectors(f.fromDir, f.toDir);
    _dir.copy(f.fromDir).applyQuaternion(_dq2.identity().slerp(_dq, e));
    // Distance eases on a log scale so a long pull-back feels as calm as a short move.
    const len = Math.exp(MathUtils.lerp(Math.log(f.fromLen), Math.log(f.toLen), e));
    camera.position.copy(controls.target).addScaledVector(_dir, len);
    if (k >= 1) flight = null;
  }
  controls.addEventListener('start', () => { flight = null; userMoved = true; });
  controls.addEventListener('change', () => { dirty = true; });

  // ---- Highlight, focus fades and the animal cell view ----
  let hoverId = null, selectedId = null;
  let animal = false;
  let morph = 0, morphFrom = 0, morphTarget = 0, morphStart = 0, morphDur = 0;
  let capMix = 0, capFrom = 0, capTarget = 0;  // 0 = plant cytoplasm faces, 1 = animal ones
  let fadeStart = 0, fading = false;

  function applyLook() {
    Object.entries(parts).forEach(([id, p]) => {
      const level = id === selectedId ? 0.5 : id === hoverId ? 0.3 : 0;
      p.mats.forEach(m => {
        if (m.isPointsMaterial) { m.size = level ? 0.1 : 0.07; return; }
        if (!m.userData.owners || m.userData.owners.size < 2 || level) m.emissive.copy(m.userData.baseColor).multiplyScalar(level);
      });
    });
    // Shared materials (ribosomes on the rough ER) take the strongest highlight of their owners.
    Object.values(parts).forEach(p => p.mats.forEach(m => {
      if (!m.isMeshStandardMaterial || !m.userData.owners || m.userData.owners.size < 2) return;
      let level = 0;
      m.userData.owners.forEach(id => { level = Math.max(level, id === selectedId ? 0.5 : id === hoverId ? 0.3 : 0); });
      m.emissive.copy(m.userData.baseColor).multiplyScalar(level);
    }));
    dirty = true;
  }
  function fadeTargetFor(id) {
    if (animal && ANIMAL_MISSING.includes(id)) return 0.06;
    if (!selectedId || id === selectedId) return 1;
    if (selectedId === 'nucleolus' && id === 'nucleus') return 0.55;
    if (selectedId === 'ribosomes' && id === 'rough-er') return 0.55;
    return id === 'cell-wall' || id === 'cell-membrane' ? DIM_SHELL : DIM;
  }
  function retargetFades() {
    Object.entries(parts).forEach(([id, p]) => { p.fadeFrom = p.fade; p.fadeTarget = fadeTargetFor(id); });
    capFrom = capMix; capTarget = animal ? 1 : 0;
    fadeStart = performance.now(); fading = true;
    capsAnimal.forEach(m => { m.visible = true; });
    capsPlant.forEach(m => { m.visible = true; });
    dirty = true;
  }
  function stepFade(now) {
    const dur = ms('--tl-duration-fade') || 1;
    const k = Math.min(1, (now - fadeStart) / dur);
    const e = ease(k);
    Object.values(parts).forEach(p => { p.fade = MathUtils.lerp(p.fadeFrom, p.fadeTarget, e); });
    capMix = MathUtils.lerp(capFrom, capTarget, e);
    // A material shared by two parts shows the stronger of the two.
    const seen = new Set();
    Object.values(parts).forEach(p => p.mats.forEach(m => {
      if (seen.has(m)) return; seen.add(m);
      let f = 0;
      m.userData.owners.forEach(id => { f = Math.max(f, parts[id].fade); });
      const base = m.userData.baseOpacity ?? 1;
      const wantT = base < 1 || f < 0.999;
      if (m.transparent !== wantT) { m.transparent = wantT; m.needsUpdate = true; }
      m.opacity = base * f;
      m.depthWrite = !wantT;
    }));
    Object.entries(parts).forEach(([id, p]) => p.meshes.forEach(mesh => { mesh.visible = p.fade > 0.01; }));
    // Crossfade the cytoplasm faces: an animal cell's cytoplasm fills where the vacuole was.
    const cf = parts.cytoplasm.fade;
    capsAnimal.forEach(m => { m.material.opacity = CAP_OPACITY * capMix * cf; m.visible = capMix > 0.01; });
    capsPlant.forEach(m => { m.material.opacity = CAP_OPACITY * (1 - capMix) * cf; m.visible = capMix < 0.99; });
    if (k >= 1) {
      fading = false;
      capsPlant.forEach(m => { const i = pickables.indexOf(m); if (animal && i >= 0) pickables.splice(i, 1); if (!animal && i < 0) pickables.push(m); });
      capsAnimal.forEach(m => { const i = pickables.indexOf(m); if (!animal && i >= 0) pickables.splice(i, 1); if (animal && i < 0) pickables.push(m); });
    }
    dirty = true;
  }
  function setAnimal(on) {
    animal = on;
    morphFrom = morph; morphTarget = on ? 1 : 0; morphStart = performance.now();
    morphDur = reduced ? 0 : ms('--tl-duration-scene');
    retargetFades();
  }
  function stepMorph(now) {
    const k = morphDur ? Math.min(1, (now - morphStart) / morphDur) : 1;
    morph = MathUtils.lerp(morphFrom, morphTarget, ease(k));
    morphMeshes.forEach(m => { m.morphTargetInfluences[0] = morph; });
    movingDots.forEach(({ im, points, relaxed }) => {
      points.forEach((p, i) => { _p.lerpVectors(p, relaxed[i], morph); im.setMatrixAt(i, _m.makeTranslation(_p.x, _p.y, _p.z)); });
      im.instanceMatrix.needsUpdate = true;
    });
    if (!motionOn) { placeMito(time); placeStream(); }
    dirty = true;
  }

  // ---- Picking: the part the learner sees in front ----
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  function pickAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    let cyto = null, faint = null;
    for (const h of hits) {
      const o = h.object;
      const id = o.userData.part;
      if (!o.visible) continue;
      if (animal && ANIMAL_MISSING.includes(id)) continue;
      if (o.userData.cut !== null && o.userData.cut !== undefined && inCut(h.point, o.userData.cut)) continue;
      // The cytoplasm's cut faces are see-through jelly: look past them.
      if (id === 'cytoplasm') { if (!cyto) cyto = id; continue; }
      // While one part is chosen the others are faded: a bright part behind a faded one wins.
      if (parts[id].fade < 0.6) { if (!faint) faint = id; continue; }
      if (cyto && (id === 'cell-membrane' || id === 'cell-wall')) return cyto;
      return id;
    }
    return faint || cyto;
  }

  // ---- Events ----
  const handlers = { hover: () => {}, pick: () => {} };
  let downAt = null;
  let pendingMove = null;
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pendingMove = { x: e.clientX, y: e.clientY };
    dirty = true;
  });
  canvas.addEventListener('pointerleave', () => { pendingMove = null; if (hoverId !== null) handlers.hover(null); });
  canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    const quick = performance.now() - downAt.t < 600;
    downAt = null;
    if (moved < 6 && quick) {
      const r = canvas.getBoundingClientRect();
      handlers.pick(pickAt(e.clientX, e.clientY), { x: e.clientX - r.left, y: e.clientY - r.top });
    }
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (onFail) onFail(); });

  // ---- Loop ----
  let dirty = true;
  let last = performance.now();
  let lastFrame = 0;
  let time = 0;
  let running = true;
  const frameTimes = [];
  let labelCb = null;
  placeChloroplasts(0); placeMito(0); placeStream();
  // Instances move, so give their bounds some room for picking.
  [...chloro, ...mito].forEach(im => { im.computeBoundingSphere(); im.boundingSphere.radius += 1; });
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (lowPower && now - lastFrame < 32) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; lastFrame = now;
    if (frameTimes.length < 90) frameTimes.push(dt);
    if (pendingMove) {
      const r = canvas.getBoundingClientRect();
      const id = pickAt(pendingMove.x, pendingMove.y);
      handlers.hover(id, { x: pendingMove.x - r.left, y: pendingMove.y - r.top });
      pendingMove = null;
    }
    if (flight) { stepFlight(now); dirty = true; }
    if (fading) stepFade(now);
    if (morph !== morphTarget) stepMorph(now);
    if (cargoMove) {
      const k = Math.min(1, (now - cargoMove.start) / cargoMove.dur);
      cargoMove.curve.getPoint(ease(k), cargo.position);
      if (k >= 1) cargoMove = null;
      dirty = true;
    }
    if (motionOn) {
      time += dt;
      chloroState.forEach(c => { c.t += loops[c.li].speed * dt * 3.5; });
      streamState.forEach(s => { s.t += loops[s.li].speed * s.sp * dt * 3.5; });
      placeChloroplasts(time); placeMito(time); placeStream();
      if (cargo.visible && !cargoMove) cargo.children[1].scale.setScalar(1 + 0.06 * Math.sin(time * 2.2));
      dirty = true;
    }
    if (controls.update()) dirty = true;
    if (dirty) {
      renderer.render(scene, camera);
      dirty = false;
      if (labelCb) labelCb();
    }
  }
  requestAnimationFrame(frame);

  reduceMQ.addEventListener('change', e => {
    reduced = e.matches;
    controls.enableDamping = !reduced;
    if (reduced) motionOn = false;
  });

  const _v = new Vector3();
  const project = p => { _v.copy(p).project(camera); return _v.z > 1 ? null : { x: (_v.x + 1) / 2 * canvas.clientWidth, y: (1 - _v.y) / 2 * canvas.clientHeight }; };
  return {
    kind: '3d',
    renderer,
    onHover(cb) { handlers.hover = cb; },
    onPick(cb) { handlers.pick = cb; },
    onFrame(cb) { labelCb = cb; },
    setHover(id) { hoverId = id; applyLook(); },
    setSelected(id) {
      if (id === selectedId) return;
      selectedId = id; applyLook(); retargetFades();
    },
    flyTo,
    setAnimal,
    setCargo,
    setMotion(on) { motionOn = on && !reduced; dirty = true; },
    get motion() { return motionOn; },
    get reduced() { return reduced; },
    setLowPower(on) {
      lowPower = on;
      riboMesh.count = on ? Math.floor(freeRibo.length * 0.6) : freeRibo.length;
      streamGeo.setDrawRange(0, on ? Math.floor(STREAM_N * 0.4) : STREAM_N);
      resize();
    },
    // Median frame time of the first second or so, to suggest low power.
    sampleFrameTime() {
      if (frameTimes.length < 40) return null;
      const s = frameTimes.slice(10).sort((a, b) => a - b);
      return s[Math.floor(s.length / 2)];
    },
    screenPos(id) {
      const a = anchors[id]; if (!a) return null;
      return project(animal ? relax(a, new Vector3()) : a);
    },
    redraw() { dirty = true; },
    orbit(dAz, dPol) {
      flight = null; userMoved = true;
      const off = camera.position.clone().sub(controls.target);
      const sph = new Spherical().setFromVector3(off);
      sph.theta += dAz;
      sph.phi = MathUtils.clamp(sph.phi + dPol, 0.15, Math.PI - 0.15);
      off.setFromSpherical(sph);
      camera.position.copy(controls.target).add(off);
      controls.update(); dirty = true;
    },
    zoom(f) {
      flight = null; userMoved = true;
      const off = camera.position.clone().sub(controls.target);
      const len = MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(off.setLength(len));
      controls.update(); dirty = true;
    },
    // ---- For tests ----
    cameraPos() { return camera.position.toArray().map(v => v.toFixed(3)).join(','); },
    // Share of the view's shorter side that a part's focus sphere covers.
    focusFraction(id) {
      const f = FOCUS[id]; if (!f) return null;
      const d = camera.position.distanceTo(new Vector3(...f.c));
      return f.r / (d * halfTan * Math.min(1, camera.aspect));
    },
    fadeOf(id) { return parts[id] ? +parts[id].fade.toFixed(2) : null; },
    get morph() { return morph; },
    pickAtView(fx, fy) { const r = canvas.getBoundingClientRect(); return pickAt(r.left + fx * r.width, r.top + fy * r.height); },
    chloroplastScreenPoints() {
      const out = [];
      chloroState.forEach((c, i) => { chloro[0].getMatrixAt(i, _m); _p.setFromMatrixPosition(_m); const s = project(_p); if (s) out.push(s); });
      return out;
    },
    breakdown() { const out = {}; root.traverse(o => { if (!o.geometry || !o.isMesh) return; const g = o.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); out[o.userData.part] = (out[o.userData.part] || 0) + Math.round(t); }); return out; },
    stats() { return { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    destroy() {
      running = false; ro.disconnect(); controls.dispose(); renderer.dispose();
      canvas.remove();
    }
  };
}
