// The 3D plant cell. Built only from simple three.js shapes, cut open like a
// textbook cross-section: the front-top quarter of the cell is removed, the
// cell wall is cut back further so the membrane shows as its own layer.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const color = name => new THREE.Color(token(name) || '#888888');
const ms = name => { const v = token(name); return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : 0; };

// ---- Cell dimensions (world units) ----
const WALL = { w: 10, h: 6, d: 6, r: 0.6 };
const MEM = { w: 9.4, h: 5.4, d: 5.4, r: 0.32 };
const CUT_WALL = -0.7;   // the wall is cut back further than the inside
const CUT = 0;           // everything inside is cut on y = 0 and z = 0
const CAP_OPACITY = 0.22; // the cut face of the cytoplasm: a faint jelly tint
const NUC = { c: new THREE.Vector3(-3.0, 0.15, 0.15), r: 1.2 };
const VAC = { c: new THREE.Vector3(1.3, -0.15, -0.15), r: new THREE.Vector3(2.9, 1.75, 1.75) };

// Removed region for a cut value c: y > c AND z > c.
const cutPlanes = c => [new THREE.Plane(new THREE.Vector3(0, -1, 0), c), new THREE.Plane(new THREE.Vector3(0, 0, -1), c)];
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

function roundedRect(shape, w, h, r, hole = false) {
  const x = -w / 2, y = -h / 2;
  const s = hole ? new THREE.Path() : shape;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function ellipsePath(cx, cy, rx, ry) {
  const p = new THREE.Path();
  p.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, true);
  return p;
}

// Seeded random so the cell looks the same every visit.
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export function createScene3D(container, { onFail } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (e) { return null; }
  container.prepend(canvas);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(color('--tl-stage-bg'));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  // Soft studio lighting: a room environment for gentle ambient light,
  // one key light from the upper left and a hemisphere fill.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(color('--tl-light-sky'), color('--tl-light-ground'), 1.1));
  const key = new THREE.DirectionalLight(color('--tl-light-key'), 1.5);
  key.position.set(-6, 12, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(color('--tl-light-key'), 0.45);
  rim.position.set(8, 4, -6);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);

  // ---- Parts registry ----
  const parts = {};      // id -> { mats: [], meshes: [], fade: 1, fadeTarget: 1, anchor }
  const pickables = [];
  function reg(id, mesh, { cut = null, pick = true } = {}) {
    const p = parts[id] || (parts[id] = { mats: new Set(), meshes: [], fade: 1, fadeTarget: 1 });
    p.meshes.push(mesh);
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => p.mats.add(m));
    mesh.userData.part = id;
    mesh.userData.cut = cut;
    if (pick) pickables.push(mesh);
    root.add(mesh);
    return mesh;
  }
  function mat(tokenName, { cut = CUT, side = THREE.FrontSide, opacity = 1, rough = 0.78 } = {}) {
    const m = new THREE.MeshStandardMaterial({
      color: color(tokenName), roughness: rough, metalness: 0, side,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1
    });
    if (cut !== null) { m.clippingPlanes = cutPlanes(cut); m.clipIntersection = true; }
    m.userData.baseOpacity = opacity;
    m.userData.baseColor = m.color.clone();
    return m;
  }

  // ---- Cell wall: outer shell plus solid caps on the cut so it reads as thick ----
  const wallMat = mat('--tl-cell-wall', { cut: CUT_WALL, rough: 0.9 });
  reg('cell-wall', new THREE.Mesh(new RoundedBoxGeometry(WALL.w, WALL.h, WALL.d, 3, WALL.r), wallMat), { cut: CUT_WALL });
  const capMat = (normal) => {
    const m = mat('--tl-cell-wall-cut', { cut: null, side: THREE.DoubleSide, rough: 0.95 });
    m.clippingPlanes = [new THREE.Plane(normal, -CUT_WALL)];
    return m;
  };
  {
    const ringXY = roundedRect(new THREE.Shape(), WALL.w, WALL.h, WALL.r);
    ringXY.holes.push(roundedRect(null, MEM.w, MEM.h, MEM.r, true));
    const g1 = new THREE.ShapeGeometry(ringXY, 6); g1.translate(0, 0, CUT_WALL);
    reg('cell-wall', new THREE.Mesh(g1, capMat(new THREE.Vector3(0, 1, 0))));
    const ringXZ = roundedRect(new THREE.Shape(), WALL.w, WALL.d, WALL.r);
    ringXZ.holes.push(roundedRect(null, MEM.w, MEM.d, MEM.r, true));
    const g2 = new THREE.ShapeGeometry(ringXZ, 6); g2.rotateX(-Math.PI / 2); g2.translate(0, CUT_WALL, 0);
    reg('cell-wall', new THREE.Mesh(g2, capMat(new THREE.Vector3(0, 0, 1))));
  }

  // ---- Cell membrane: slightly translucent skin ----
  const memGeo = new RoundedBoxGeometry(MEM.w, MEM.h, MEM.d, 3, MEM.r);
  const memMesh = reg('cell-membrane', new THREE.Mesh(memGeo, mat('--tl-cell-membrane', { opacity: 0.7, rough: 0.5 })), { cut: CUT });
  memMesh.renderOrder = 2;
  // The inside face of the membrane: the pale lining you see through the cut.
  reg('cell-membrane', new THREE.Mesh(memGeo, mat('--tl-cell-membrane-inner', { side: THREE.BackSide, rough: 0.95 })), { cut: CUT });

  // ---- Cytoplasm: translucent faces on the cut, with holes where the nucleus and vacuole are ----
  function cytoCaps(withVacuole) {
    const group = [];
    const nucR = Math.sqrt(NUC.r * NUC.r - NUC.c.z * NUC.c.z);
    const k = Math.sqrt(1 - (VAC.c.z / VAC.r.z) ** 2);
    const sXY = roundedRect(new THREE.Shape(), MEM.w - 0.02, MEM.h - 0.02, MEM.r);
    sXY.holes.push(ellipsePath(NUC.c.x, NUC.c.y, nucR, nucR));
    if (withVacuole) sXY.holes.push(ellipsePath(VAC.c.x, VAC.c.y, VAC.r.x * k, VAC.r.y * k));
    const g1 = new THREE.ShapeGeometry(sXY, 10);
    const ky = Math.sqrt(1 - (VAC.c.y / VAC.r.y) ** 2);
    const nucRy = Math.sqrt(NUC.r * NUC.r - NUC.c.y * NUC.c.y);
    const sXZ = roundedRect(new THREE.Shape(), MEM.w - 0.02, MEM.d - 0.02, MEM.r);
    sXZ.holes.push(ellipsePath(NUC.c.x, -NUC.c.z, nucRy, nucRy));
    if (withVacuole) sXZ.holes.push(ellipsePath(VAC.c.x, -VAC.c.z, VAC.r.x * ky, VAC.r.z * ky));
    const g2 = new THREE.ShapeGeometry(sXZ, 10); g2.rotateX(-Math.PI / 2);
    const m1 = mat('--tl-cell-cytoplasm', { cut: null, side: THREE.DoubleSide, opacity: CAP_OPACITY, rough: 0.6 });
    m1.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
    const m2 = mat('--tl-cell-cytoplasm', { cut: null, side: THREE.DoubleSide, opacity: CAP_OPACITY, rough: 0.6 });
    m2.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)];
    group.push(new THREE.Mesh(g1, m1), new THREE.Mesh(g2, m2));
    group.forEach(m => { m.renderOrder = 3; });
    return group;
  }
  const capsPlant = cytoCaps(true), capsAnimal = cytoCaps(false);
  capsPlant.forEach(m => reg('cytoplasm', m));
  capsAnimal.forEach(m => { reg('cytoplasm', m, { pick: false }); m.visible = false; });

  // ---- Large central vacuole: translucent sac, cut open ----
  {
    const g = new THREE.SphereGeometry(1, 36, 20);
    const outer = new THREE.Mesh(g, mat('--tl-cell-vacuole', { side: THREE.DoubleSide, opacity: 0.55, rough: 0.35 }));
    outer.scale.copy(VAC.r); outer.position.copy(VAC.c); outer.renderOrder = 1;
    reg('vacuole', outer, { cut: CUT });
  }

  // ---- Nucleus: double-layer shell cut open, nucleolus inside, pores on the surface ----
  {
    const g = new THREE.SphereGeometry(NUC.r, 32, 20);
    const outer = new THREE.Mesh(g, mat('--tl-cell-nucleus', { rough: 0.7 }));
    outer.position.copy(NUC.c);
    reg('nucleus', outer, { cut: CUT });
    const inner = new THREE.Mesh(new THREE.SphereGeometry(NUC.r * 0.94, 32, 20), mat('--tl-cell-nucleus-inner', { side: THREE.BackSide, rough: 0.9 }));
    inner.position.copy(NUC.c);
    reg('nucleus', inner, { cut: CUT });
    const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 18), mat('--tl-cell-nucleolus', { cut: null, rough: 0.8 }));
    nucleolus.position.set(NUC.c.x - 0.05, -0.02, -0.02);
    reg('nucleolus', nucleolus);
    // Nuclear pores: small dark dimples
    const rand = rng(7);
    const poreGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6);
    const pores = new THREE.InstancedMesh(poreGeo, mat('--tl-cell-nucleolus', { rough: 0.9 }), 60);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    while (n < 60) {
      const v = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (v.lengthSq() > 1 || v.lengthSq() < 0.05) continue;
      v.normalize();
      q.setFromUnitVectors(up, v);
      m4.compose(v.clone().multiplyScalar(NUC.r).add(NUC.c), q, new THREE.Vector3(1, 1, 1));
      pores.setMatrixAt(n++, m4);
    }
    reg('nucleus', pores, { cut: CUT });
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
      const g = new THREE.TorusGeometry(R, 0.065, 6, 40, arc);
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
        dots.push(new THREE.Vector3(NUC.c.x + Math.cos(a) * d, NUC.c.y + Math.sin(a) * d, NUC.c.z + z + (rand() * 2 - 1) * 0.2));
      }
    });
    reg('rough-er', new THREE.Mesh(mergeGeometries(sheets), mat('--tl-cell-rough-er', { side: THREE.DoubleSide, rough: 0.7 })), { cut: CUT });
    const dg = new THREE.IcosahedronGeometry(0.04, 0);
    const im = new THREE.InstancedMesh(dg, riboBoundMat, dots.length);
    const m4 = new THREE.Matrix4();
    dots.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
    reg('rough-er', im, { cut: CUT });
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
    const geos = paths.map(pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 48, 0.085, 7, false));
    reg('smooth-er', new THREE.Mesh(mergeGeometries(geos), mat('--tl-cell-smooth-er', { rough: 0.6 })), { cut: CUT });
  }

  // ---- Golgi apparatus: a curved stack of flat sacs with vesicles budding off ----
  const golgiGroup = new THREE.Group();
  {
    const geos = [];
    const sizes = [0.95, 0.88, 0.8, 0.7, 0.58];
    sizes.forEach((r, i) => {
      const g = new THREE.CylinderGeometry(r, r, 0.055, 28, 1);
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
      const s = new THREE.SphereGeometry(0.075 + rand() * 0.03, 10, 8);
      const side = i % 2 ? 1 : -1;
      s.translate(side * (0.95 + rand() * 0.35), -0.15 + rand() * 0.55, (rand() * 2 - 1) * 0.35);
      geos.push(s);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g)), mat('--tl-cell-golgi', { rough: 0.65 }));
    golgiGroup.add(mesh);
    golgiGroup.position.set(-0.9, -0.95, 1.6);
    golgiGroup.rotation.set(0.35, -0.5, 0.12);
    root.add(golgiGroup);
    golgiGroup.updateMatrixWorld();
    mesh.geometry.applyMatrix4(golgiGroup.matrixWorld);
    golgiGroup.remove(mesh);
    reg('golgi', mesh, { cut: CUT });
  }

  // ---- Chloroplasts: half-shells, open side facing into the cell, grana inside ----
  // Their positions follow two streaming loops: the back wall and the floor.
  const loopBack = new THREE.CatmullRomCurve3([
    [-3.9, -1.55], [-1.5, -1.75], [1.5, -1.65], [3.95, -1.5], [4.1, 0.2], [3.9, 1.75], [1.5, 1.95], [-1.5, 1.85], [-3.95, 1.7], [-4.1, 0.1]
  ].map(([x, y]) => new THREE.Vector3(x, y, -2.28)), true, 'centripetal');
  const loopFloor = new THREE.CatmullRomCurve3([
    [-0.9, -1.55], [1.5, -1.6], [3.95, -1.45], [4.1, 0.3], [3.9, 2.0], [1.5, 2.1], [-0.9, 2.0], [-1.1, 0.2]
  ].map(([x, z]) => new THREE.Vector3(x, -2.28, z)), true, 'centripetal');
  const loops = [
    { curve: loopBack, normal: new THREE.Vector3(0, 0, 1), n: 12, speed: 0.006 },
    { curve: loopFloor, normal: new THREE.Vector3(0, 1, 0), n: 9, speed: -0.0075 }
  ];
  const chloroCount = loops.reduce((a, l) => a + l.n, 0);
  const chloro = [];
  {
    const shell = new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    shell.rotateX(-Math.PI / 2);
    shell.scale(0.5, 0.29, 0.22);
    const lip = new THREE.TorusGeometry(1, 0.06, 3, 22); lip.scale(0.5, 0.29, 1);
    const grana = [];
    [-0.24, 0, 0.24].forEach((x, i) => {
      for (let d = 0; d < 3; d++) {
        const c = new THREE.CylinderGeometry(0.085, 0.085, 0.03, 8);
        c.translate(x, (d - 1) * 0.045 + (i % 2 ? 0.03 : -0.03), -0.085);
        grana.push(c);
      }
    });
    const lamella = new THREE.BoxGeometry(0.62, 0.012, 0.02); lamella.translate(0, 0, -0.085);
    grana.push(lamella);
    const granaGeo = mergeGeometries(grana.map(g => g.index ? g.toNonIndexed() : g));
    const outerMat = mat('--tl-cell-chloroplast', { cut: null, rough: 0.7 });
    const innerMat = mat('--tl-cell-chloroplast-inner', { cut: null, side: THREE.BackSide, rough: 0.9 });
    const granaMat = mat('--tl-cell-granum', { cut: null, rough: 0.8 });
    const lipMat = mat('--tl-cell-chloroplast', { cut: null, rough: 0.7 });
    [[shell, outerMat], [shell, innerMat], [granaGeo, granaMat], [lip, lipMat]].forEach(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, chloroCount);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      chloro.push(im);
      reg('chloroplasts', im);
    });
  }
  const chloroState = [];
  loops.forEach((l, li) => { for (let i = 0; i < l.n; i++) chloroState.push({ li, t: i / l.n + 0.02 * Math.sin(i * 3), wob: i * 1.7 }); });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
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
      _q.multiply(new THREE.Quaternion().setFromAxisAngle(_z.set(0, 0, 1), 0.12 * Math.sin(time * 0.4 + c.wob)));
      _p.addScaledVector(l.normal, 0.03 * Math.sin(time * 0.7 + c.wob));
      _m.compose(_p, _q, _s);
      chloro.forEach(im => im.setMatrixAt(i, _m));
    });
    chloro.forEach(im => { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); });
  }

  // ---- Mitochondria: half-shells with folded cristae inside ----
  const mitoSpots = [
    [2.4, 2.15, -1.1, 0.2], [-1.4, 1.95, -1.3, 1.1], [3.6, -1.55, 1.25, 2.1], [0.5, -1.95, 1.95, 0.6],
    [4.2, 0.6, -0.9, 1.6], [0.6, 2.3, -1.6, 2.6], [-3.9, 1.55, -1.6, 0.9]
  ];
  const mito = [];
  const mitoBase = [];
  {
    const shell = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    shell.rotateX(-Math.PI / 2);
    shell.scale(0.46, 0.22, 0.2);
    const lip = new THREE.TorusGeometry(1, 0.07, 4, 24); lip.scale(0.46, 0.22, 1);
    const cr = [];
    for (let i = 0; i < 6; i++) {
      const top = i % 2 === 0;
      const b = new THREE.BoxGeometry(0.035, 0.24, 0.12);
      b.translate(-0.29 + i * 0.115, top ? 0.06 : -0.06, -0.07);
      cr.push(b);
    }
    const crGeo = mergeGeometries(cr.map(g => g.toNonIndexed()));
    const mats = [
      [shell, mat('--tl-cell-mitochondrion', { cut: null, rough: 0.65 })],
      [shell, mat('--tl-cell-mitochondrion-inner', { cut: null, side: THREE.BackSide, rough: 0.9 })],
      [crGeo, mat('--tl-cell-cristae', { cut: null, rough: 0.8 })],
      [lip, mat('--tl-cell-mitochondrion', { cut: null, rough: 0.65 })]
    ];
    const viewDir = new THREE.Vector3(0.45, 0.62, 0.65).normalize();
    mitoSpots.forEach(([x, y, z, roll]) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), viewDir);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
      mitoBase.push({ p: new THREE.Vector3(x, y, z), q, ph: roll * 2 });
    });
    mats.forEach(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, mitoSpots.length);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      mito.push(im);
      reg('mitochondria', im);
    });
  }
  const _q2 = new THREE.Quaternion(), _axis = new THREE.Vector3(0, 1, 0);
  function placeMito(time) {
    mitoBase.forEach((b, i) => {
      _p.copy(b.p); _p.y += 0.04 * Math.sin(time * 0.6 + b.ph);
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
    const golgiOk = p => p.distanceTo(golgiGroup.position) > 1.1;
    let tries = 0;
    while (freeRibo.length < 130 && tries++ < 20000) {
      const p = new THREE.Vector3((rand() * 2 - 1) * (MEM.w / 2 - 0.25), (rand() * 2 - 1) * (MEM.h / 2 - 0.25), (rand() * 2 - 1) * (MEM.d / 2 - 0.25));
      if (inCut(p, -0.08) || !nucOk(p) || !vacOk(p) || !golgiOk(p)) continue;
      freeRibo.push(p);
    }
  }
  const riboMat = mat('--tl-cell-ribosome', { cut: null, rough: 0.6 });
  const riboMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 7, 5), riboMat, freeRibo.length);
  {
    const m4 = new THREE.Matrix4();
    freeRibo.forEach((p, i) => riboMesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
  }
  reg('ribosomes', riboMesh);
  parts['ribosomes'].mats.add(riboBoundMat); // ribosomes on the rough ER light up with the free ones

  // ---- Cytoplasmic streaming: tiny specks drifting with the chloroplasts ----
  const STREAM_N = 220;
  const streamGeo = new THREE.BufferGeometry();
  const streamPos = new Float32Array(STREAM_N * 3);
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3));
  const streamState = [];
  {
    const rand = rng(41);
    for (let i = 0; i < STREAM_N; i++) {
      const li = i % 2;
      streamState.push({ li, t: rand(), off: new THREE.Vector3((rand() * 2 - 1) * 0.35, (rand() * 2 - 1) * 0.35, (rand() * 2 - 1) * 0.35), sp: 0.7 + rand() * 0.6 });
    }
  }
  const streamMat = new THREE.PointsMaterial({ color: color('--tl-cell-stream'), size: 0.07, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false });
  const stream = new THREE.Points(streamGeo, streamMat);
  stream.frustumCulled = false;
  root.add(stream);
  parts['cytoplasm'].mats.add(streamMat);
  const LUT = loops.map(l => l.curve.getSpacedPoints(400));
  function placeStream() {
    streamState.forEach((s, i) => {
      const pts = LUT[s.li];
      const t = ((s.t % 1) + 1) % 1;
      const p = pts[Math.floor(t * 400)];
      streamPos[i * 3] = p.x + s.off.x;
      streamPos[i * 3 + 1] = p.y + s.off.y * (s.li === 1 ? 0.4 : 1);
      streamPos[i * 3 + 2] = p.z + s.off.z * (s.li === 0 ? 0.4 : 1);
    });
    streamGeo.attributes.position.needsUpdate = true;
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
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(15, 9.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -3.25;
    scene.add(shadow);
  }

  // ---- Anchors (where a part's label points) and camera views ----
  const anchors = {
    'cell-wall': new THREE.Vector3(2.5, 3.0, -1.6),
    'cell-membrane': new THREE.Vector3(1.0, 2.7, -0.35),
    'cytoplasm': new THREE.Vector3(-1.2, 1.3, 0),
    'nucleus': new THREE.Vector3(-3.0, 1.2, -0.4),
    'nucleolus': new THREE.Vector3(-3.05, 0.25, 0.25),
    'ribosomes': freeRibo.reduce((best, p) => (p.distanceTo(new THREE.Vector3(1.0, 1.6, -1.2)) < best.distanceTo(new THREE.Vector3(1.0, 1.6, -1.2)) ? p : best), freeRibo[0]).clone(),
    'rough-er': new THREE.Vector3(-3.0, -1.6, 0.4),
    'smooth-er': new THREE.Vector3(-2.5, -2.2, 0.8),
    'golgi': new THREE.Vector3(-0.9, -0.5, 1.6),
    'chloroplasts': new THREE.Vector3(1.5, 1.95, -2.15),
    'mitochondria': new THREE.Vector3(2.4, 2.25, -1.1),
    'vacuole': new THREE.Vector3(1.3, -0.1, 1.2)
  };
  const HOME = { target: new THREE.Vector3(0, -0.55, 0), pos: new THREE.Vector3(8.6, 9.6, 15.4) };
  const VIEWS = {
    'cell-wall': { t: [0.5, 0.2, 0], d: [0.55, 0.6, 0.58], dist: 15 },
    'cell-membrane': { t: [0.8, 1.4, 0.6], d: [0.35, 0.75, 0.56], dist: 10 },
    'cytoplasm': { t: [-0.5, -0.3, 0], d: [0.4, 0.62, 0.68], dist: 12.5 },
    'nucleus': { t: [-3.0, 0.1, 0.1], d: [0.35, 0.55, 0.76], dist: 6.5 },
    'nucleolus': { t: [-3.05, 0.0, 0.0], d: [0.3, 0.55, 0.78], dist: 4.4 },
    'ribosomes': { t: [1.0, 1.5, -1.3], d: [0.25, 0.4, 0.88], dist: 6.5 },
    'rough-er': { t: [-3.0, -1.0, 0.2], d: [0.25, 0.75, 0.6], dist: 6.4 },
    'smooth-er': { t: [-2.8, -2.2, 0.6], d: [0.35, 0.8, 0.5], dist: 6.0 },
    'golgi': { t: [-0.9, -0.9, 1.6], d: [0.4, 0.8, 0.45], dist: 4.8 },
    'chloroplasts': { t: [1.3, 0.6, -2.1], d: [0.15, 0.32, 0.94], dist: 8.8 },
    'mitochondria': { t: [2.4, 2.0, -1.1], d: [0.3, 0.45, 0.85], dist: 5.2 },
    'vacuole': { t: [1.3, -0.3, 0], d: [0.35, 0.62, 0.7], dist: 10 }
  };

  // ---- Controls ----
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 32;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.target.copy(HOME.target);
  camera.position.copy(HOME.pos);

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMQ.matches;
  let motionOn = !reduced;
  let lowPower = false;
  controls.enableDamping = !reduced;
  controls.dampingFactor = 0.09;

  let fitScale = 1;
  let atHome = true;
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole cell in frame on tall, narrow screens.
    fitScale = Math.min(2.5, Math.max(1, 1.2 / camera.aspect));
    camera.updateProjectionMatrix();
    if (atHome && !flight) { const v = viewFor(null); controls.target.copy(v.target); camera.position.copy(v.pos); controls.update(); }
    dirty = true;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ---- Camera flights ----
  let flight = null;
  function viewFor(id) {
    if (!id || !VIEWS[id]) {
      const off = HOME.pos.clone().sub(HOME.target);
      return { target: HOME.target.clone(), pos: HOME.target.clone().add(off.multiplyScalar(fitScale)) };
    }
    const v = VIEWS[id];
    const target = new THREE.Vector3(...v.t);
    return { target, pos: target.clone().add(new THREE.Vector3(...v.d).normalize().multiplyScalar(v.dist * fitScale)) };
  }
  function flyTo(id) {
    atHome = !id;
    const to = viewFor(id);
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
  const _dq = new THREE.Quaternion();
  function stepFlight(now) {
    const f = flight;
    const k = Math.min(1, (now - f.start) / f.dur);
    const e = ease(k);
    controls.target.lerpVectors(f.fromT, f.toT, e);
    _dq.setFromUnitVectors(f.fromDir, f.toDir);
    const dir = f.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(_dq, e));
    camera.position.copy(controls.target).addScaledVector(dir, THREE.MathUtils.lerp(f.fromLen, f.toLen, e));
    if (k >= 1) flight = null;
  }
  controls.addEventListener('start', () => { flight = null; atHome = false; });
  controls.addEventListener('change', () => { dirty = true; });

  // ---- Highlight and selection ----
  let hoverId = null, selectedId = null;
  function applyLook() {
    Object.entries(parts).forEach(([id, p]) => {
      const level = id === selectedId ? 0.5 : id === hoverId ? 0.3 : 0;
      p.mats.forEach(m => {
        if (m.isPointsMaterial) { m.size = level ? 0.1 : 0.07; return; }
        m.emissive.copy(m.userData.baseColor).multiplyScalar(level);
      });
    });
    dirty = true;
  }

  // ---- Animal cell view: fade parts animal cells don't have ----
  const ANIMAL_MISSING = ['cell-wall', 'chloroplasts', 'vacuole'];
  let animal = false;
  let fadeStart = 0, fading = false;
  function setAnimal(on) {
    animal = on;
    ANIMAL_MISSING.forEach(id => { parts[id].fadeTarget = on ? 0.06 : 1; parts[id].fadeFrom = parts[id].fade; });
    parts.cytoplasm.fadeFrom = parts.cytoplasm.fade;
    fadeStart = performance.now(); fading = true;
    capsAnimal.forEach(m => { m.visible = true; });
  }
  function stepFade(now) {
    const dur = ms('--tl-duration-fade') || 1;
    const k = Math.min(1, (now - fadeStart) / dur);
    const e = ease(k);
    ANIMAL_MISSING.forEach(id => {
      const p = parts[id];
      p.fade = THREE.MathUtils.lerp(p.fadeFrom, p.fadeTarget, e);
      p.mats.forEach(m => {
        const base = m.userData.baseOpacity ?? 1;
        const wantT = base < 1 || p.fade < 0.999;
        if (m.transparent !== wantT) { m.transparent = wantT; m.needsUpdate = true; }
        m.opacity = base * p.fade;
        m.depthWrite = !wantT;
      });
      p.meshes.forEach(mesh => { mesh.visible = p.fade > 0.01; });
    });
    // Crossfade the cytoplasm faces: animal cells' cytoplasm fills where the vacuole was.
    const a = animal ? e : 1 - e;
    capsAnimal.forEach(m => { m.material.opacity = CAP_OPACITY * a; m.visible = a > 0.01; });
    capsPlant.forEach(m => { m.material.opacity = CAP_OPACITY * (1 - a); m.visible = 1 - a > 0.01; });
    if (k >= 1) {
      fading = false;
      capsPlant.forEach(m => { const i = pickables.indexOf(m); if (animal && i >= 0) pickables.splice(i, 1); if (!animal && i < 0) pickables.push(m); });
      capsAnimal.forEach(m => { const i = pickables.indexOf(m); if (!animal && i >= 0) pickables.splice(i, 1); if (animal && i < 0) pickables.push(m); });
    }
    dirty = true;
  }

  // ---- Picking ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    let cyto = null;
    for (const h of hits) {
      const o = h.object;
      const id = o.userData.part;
      if (!o.visible) continue;
      if (animal && ANIMAL_MISSING.includes(id)) continue;
      if (o.userData.cut !== null && o.userData.cut !== undefined && inCut(h.point, o.userData.cut)) continue;
      if (id === 'cytoplasm') { if (!cyto) cyto = id; continue; }
      if (cyto && (id === 'cell-membrane' || id === 'cell-wall')) return cyto;
      return id;
    }
    return cyto;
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
  canvas.addEventListener('pointerleave', () => { pendingMove = null; if (hoverId !== null) { handlers.hover(null); } });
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
  placeChloroplasts(0); placeMito(0); placeStream();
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
    if (motionOn) {
      time += dt;
      chloroState.forEach(c => { c.t += loops[c.li].speed * dt * 10 * 0.35; });
      streamState.forEach(s => { s.t += loops[s.li].speed * s.sp * dt * 10 * 0.35; });
      placeChloroplasts(time); placeMito(time); placeStream();
      dirty = true;
    }
    if (controls.update()) dirty = true;
    if (dirty) {
      renderer.render(scene, camera);
      dirty = false;
      if (labelCb) labelCb();
    }
  }
  let labelCb = null;
  requestAnimationFrame(frame);

  reduceMQ.addEventListener('change', e => {
    reduced = e.matches;
    controls.enableDamping = !reduced;
    if (reduced) motionOn = false;
  });

  const _v = new THREE.Vector3();
  return {
    kind: '3d',
    renderer,
    onHover(cb) { handlers.hover = cb; },
    onPick(cb) { handlers.pick = cb; },
    onFrame(cb) { labelCb = cb; },
    setHover(id) { hoverId = id; applyLook(); },
    setSelected(id) { selectedId = id; applyLook(); },
    flyTo,
    setAnimal,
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
      _v.copy(a).project(camera);
      if (_v.z > 1) return null;
      return { x: (_v.x + 1) / 2 * canvas.clientWidth, y: (1 - _v.y) / 2 * canvas.clientHeight };
    },
    orbit(dAz, dPol) {
      flight = null; atHome = false;
      const off = camera.position.clone().sub(controls.target);
      const sph = new THREE.Spherical().setFromVector3(off);
      sph.theta += dAz;
      sph.phi = THREE.MathUtils.clamp(sph.phi + dPol, 0.15, Math.PI - 0.15);
      off.setFromSpherical(sph);
      camera.position.copy(controls.target).add(off);
      controls.update(); dirty = true;
    },
    zoom(f) {
      flight = null; atHome = false;
      const off = camera.position.clone().sub(controls.target);
      const len = THREE.MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(off.setLength(len));
      controls.update(); dirty = true;
    },
    cameraPos() { return camera.position.toArray().map(v => v.toFixed(3)).join(','); },
    breakdown() { const out = {}; root.traverse(o => { if (!o.geometry || !o.isMesh) return; const g = o.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); out[o.userData.part] = (out[o.userData.part] || 0) + Math.round(t); }); return out; },
    stats() { return { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    destroy() {
      running = false; ro.disconnect(); controls.dispose(); renderer.dispose();
      canvas.remove();
    }
  };
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
