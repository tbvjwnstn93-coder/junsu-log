import { T, V, lump, clay, surfacePoints, sprinkle, seeded, Batch, tube, disc, rbox } from './kit.js';

// 떡짐 회원들. 모두 여기서 직접 빚은 모양이다. 앞은 +z, 발바닥은 y=0.

// 떡은 빛을 살짝 머금는다. 가장자리를 밝혀서 말랑해 보이게 한다.
export function mochi(color, { rim = 0.34, ...opt } = {}) {
  const m = clay(color, { rough: 0.62, ...opt });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float mochiRim = pow(1.0 - clamp(dot(geometryViewDir, normal), 0.0, 1.0), 2.4);
      outgoingLight += diffuseColor.rgb * mochiRim * ${rim.toFixed(2)} + vec3(mochiRim * 0.05);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `mochi${rim}`;
  return m;
}

const INK = '#2b1d18', CHEEK = '#f58ea6';
const eyeMat = new T.MeshStandardMaterial({ color: INK, roughness: 0.22, metalness: 0 });
const faceMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
const GRAIN = new T.SphereGeometry(1, 8, 6); GRAIN.scale(0.042, 0.016, 0.02);
const CRUMB = new T.IcosahedronGeometry(0.026, 0);

// 둥근 덩어리의 앞면 z
const front = ([a, b, c, e1, e2], x, y) => {
  const r = 1 - Math.abs(y / b) ** (2 / e1);
  if (r <= 0) return 0;
  const k = r ** (e1 / e2) - Math.abs(x / a) ** (2 / e2);
  return k > 0 ? c * k ** (e2 / 2) : 0;
};

// 얼굴. mood: open 눈 뜬 얼굴 / smile 웃는 눈 / sleep 자는 눈 / wow 놀람 / firm 힘주는 얼굴
function makeFace(at, { gap = 0.15, size = 1, mood = 'open', cheek = CHEEK, tilt = 0, ink = INK } = {}) {
  const g = new T.Group(), b = new Batch(), eyes = new T.Group();
  const ball = new T.SphereGeometry(1, 14, 10), arc = (r, t, a) => new T.TorusGeometry(r, t, 7, 14, a);
  for (const s of [-1, 1]) {
    const x = s * gap, z = at(x, 0);
    if (mood === 'open' || mood === 'wow' || mood === 'firm') {
      const e = new T.Mesh(ball, ink === INK ? eyeMat : clay(ink, { rough: 0.4 }));
      e.scale.set(0.043 * size, 0.056 * size, 0.026 * size); e.position.set(x, 0, z + 0.004);
      const w = new T.Mesh(ball, new T.MeshBasicMaterial({ color: '#ffffff' }));
      w.scale.setScalar(0.32); w.position.set(-0.34, 0.42, 0.82); e.add(w);
      eyes.add(e);
      if (mood === 'firm') b.add(rbox(0.12 * size, 0.026 * size, 0.03, 0.01), ink, x, 0.092 * size, z + 0.004, { rz: s * 0.42 });
    } else {
      const up = mood === 'smile';
      b.add(arc(0.052 * size, 0.0125 * size, Math.PI), ink, x, up ? -0.016 * size : 0.022 * size, z + 0.006, { rz: up ? 0 : Math.PI });
    }
    const cx = s * (gap + 0.125 * size), cy = -0.088 * size;
    b.add(ball, cheek, cx, cy, at(cx, cy) - 0.004, { s: [0.06 * size, 0.038 * size, 0.017], ry: s * 0.5 });
  }
  const my = -0.088 * size, mz = at(0, my) + 0.004;
  if (mood === 'wow') b.add(ball, '#7a2c36', 0, my - 0.012, mz, { s: [0.034 * size, 0.043 * size, 0.012] });
  else if (mood === 'firm') b.add(arc(0.04 * size, 0.0115 * size, Math.PI), ink, 0, my - 0.032 * size, mz);
  else if (mood === 'sleep') b.add(ball, '#7a2c36', 0, my, mz, { s: [0.018 * size, 0.016 * size, 0.01] });
  else if (mood === 'smile') { b.add(new T.CircleGeometry(0.058 * size, 18, Math.PI, Math.PI), '#7a2c36', 0, my + 0.018 * size, mz + 0.006); b.add(arc(0.058 * size, 0.0115 * size, Math.PI), ink, 0, my + 0.018 * size, mz + 0.004, { rz: Math.PI }); }
  else for (const s of [-1, 1]) b.add(arc(0.024 * size, 0.0105 * size, Math.PI), ink, s * 0.024 * size, my + 0.008, mz, { rz: Math.PI });
  const mesh = new T.Mesh(T.mergeGeometries(b.parts), faceMat);
  g.add(mesh, eyes); g.rotation.z = tilt;
  g.userData.eyes = eyes;
  return g;
}

// 팔. 어깨를 축으로 돌아간다. bulk가 커지면 어깨와 알통이 붙는다.
function makeArm(side, mat, { len = 0.2, r = 0.072, bulk = 0 } = {}) {
  const g = new T.Group(), up = new T.Mesh(new T.CapsuleGeometry(r * (1 + bulk * 0.3), len, 6, 14), mat);
  up.position.y = -len / 2 - r * 0.4; up.castShadow = true; g.add(up);
  const hand = new T.Mesh(new T.SphereGeometry(r * (1.12 + bulk * 0.22), 14, 10), mat); hand.position.y = -len - r * 0.55; hand.castShadow = true; g.add(hand);
  if (bulk > 0.15) {
    const delt = new T.Mesh(new T.SphereGeometry(r * (1.1 + bulk * 0.95), 18, 12), mat); delt.scale.set(1, 0.94, 0.98); delt.castShadow = true; g.add(delt);
    const bi = new T.Mesh(new T.SphereGeometry(r * (0.9 + bulk * 0.62), 16, 10), mat); bi.scale.set(0.96, 1.24, 1); bi.position.set(-side * r * 0.1, -len * 0.5, r * bulk * 0.42); g.add(bi);
  }
  g.userData.hand = hand;
  return g;
}

function assemble({ shape, y, body, face, arms, legs, extra = [], armY, armX, armZ = 0.04, spread = 0.3 }) {
  const root = new T.Group(), torso = new T.Group();
  root.add(torso);
  body.position.y = y; body.castShadow = true; body.receiveShadow = true;
  torso.add(body, ...extra);
  if (face) torso.add(face);
  const A = {};
  if (arms) [-1, 1].forEach((s, i) => { const a = arms[i]; a.position.set(s * armX, armY, armZ); a.rotation.z = s * spread; torso.add(a); A[s < 0 ? 'l' : 'r'] = a; });
  if (legs) root.add(legs);
  root.userData = { torso, face, eyes: face?.userData.eyes, arms: A, h: y + shape[1] };
  return root;
}
function feet(color, x = 0.17, r = 0.085, z = 0.03) {
  const b = new Batch(), g = new T.SphereGeometry(1, 14, 10);
  for (const s of [-1, 1]) b.add(g, color, s * x, r * 0.62, z, { s: [r, r * 0.72, r * 1.24] });
  const m = b.mesh({ rough: 0.6 }); return m;
}

// ── 쑥떡이 ──
export const SSUK = '#799a59';
export function makeSsuk({ muscle = 0.12, mood = 'open', dough = false, band = true, seed = 7 } = {}) {
  const rnd = seeded(seed), m = muscle;
  const S = dough ? [0.45, 0.38, 0.42, 0.95, 1] : [0.44 + m * 0.03, 0.43 + m * 0.03, 0.36 + m * 0.03, 0.52, 0.56];
  const geo = lump(...S, 48, 32), p = geo.attributes.position, y0 = dough ? 0.38 : S[1] + 0.07;
  // 어깨 쪽이 넓어진다: 떡 벌어진 어깨
  const widen = y => { const t = Math.min(1, Math.max(0, (y / S[1] + 0.35) / 1.1)); return 1 + m * 0.34 * t * t * (3 - 2 * t) - m * 0.07 * (1 - t); };
  if (!dough) { for (let i = 0; i < p.count; i++) { const k = widen(p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1 + (k - 1) * 0.55)); } geo.computeVertexNormals(); fixSeam(geo, 48, 32); }
  const at = (x, y) => { const yy = y + (dough ? 0.03 : 0.07), k = dough ? 1 : widen(yy); return front(S, x / k, yy) * (dough ? 1 : 1 + (k - 1) * 0.55); };
  const mat = mochi(dough ? '#a9bd88' : SSUK), body = new T.Mesh(geo, mat);
  const keepFace = q => !(q.at.z > 0.12 && Math.abs(q.at.x) < 0.34 && q.at.y > -0.12 && q.at.y < 0.2);
  const spots = surfacePoints(geo, dough ? 16 : 72, rnd, (q, u) => keepFace({ at: q }) && u.y > -0.6);
  const grains = sprinkle(GRAIN, clay('#f7f0d2', { rough: 0.5 }), spots, { rnd, size: 0.94, sink: 0.55 });
  const dark = sprinkle(GRAIN, clay('#46652f', { rough: 0.7 }), surfacePoints(geo, dough ? 6 : 34, rnd, (q, u) => keepFace({ at: q }) && u.y > -0.6), { rnd, size: 0.6, sink: 0.6 });
  body.add(grains, dark);
  const extra = [];
  if (band && !dough) {
    // 머리띠
    const by = S[1] * 0.56, k = widen(by), ring = [], N = 56, w = 0.062;
    const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, r = (1 - (by / S[1]) ** (2 / S[3])) ** (S[3] / 2);
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2, x = S[0] * r * k * pw(Math.sin(t), S[4]) * 1.018, z = S[2] * r * (1 + (k - 1) * 0.55) * pw(Math.cos(t), S[4]) * 1.018; ring.push(V(x, 0, z)); pos.push(x * 1.012, -w / 2, z * 1.012, x * 0.985, w / 2, z * 0.985); }
    for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
    const bm = clay('#e0457c', { rough: 0.7 }); bm.side = T.DoubleSide;
    const bandMesh = new T.Mesh(bg, bm); bandMesh.position.y = y0 + by; extra.push(bandMesh);
    const knot = new Batch(), kx = S[0] * r * k * 0.86;
    knot.add(new T.SphereGeometry(0.044, 12, 8), '#e0457c', 0, 0, 0).add(rbox(0.05, 0.17, 0.022, 0.01), '#d33b70', 0.055, -0.075, -0.012, { rz: 0.5 }).add(rbox(0.05, 0.14, 0.022, 0.01), '#ec5b8d', 0.012, -0.085, 0.022, { rz: 0.1 });
    const km = knot.mesh({ rough: 0.7 }); km.position.set(kx, y0 + by, -S[2] * r * 0.52); extra.push(km);
  }
  const face = makeFace((x, y) => at(x, y), { gap: dough ? 0.12 : 0.145 + m * 0.012, size: dough ? 0.9 : 1.08, mood });
  face.position.set(0, y0 + (dough ? 0.03 : 0.07), 0);
  const armMat = mochi('#6f9050');
  const g = assemble({
    shape: S, y: y0, body, face, extra,
    arms: dough ? null : [makeArm(-1, armMat, { bulk: m, len: 0.17 + m * 0.03, r: 0.07 + m * 0.012 }), makeArm(1, armMat, { bulk: m, len: 0.17 + m * 0.03, r: 0.07 + m * 0.012 })],
    armY: y0 + S[1] * (0.1 + m * 0.24), armX: S[0] * widen(S[1] * 0.2) * 0.97 + m * 0.012, spread: 0.34 + m * 0.12,
    legs: dough ? null : feet('#688a4b', 0.18, 0.09),
  });
  return g;
}
function fixSeam(g, nu, nv) {
  const n = g.attributes.normal;
  for (let j = 0; j <= nv; j++) { const l = j * (nu + 1), r = l + nu, m = V(n.getX(l) + n.getX(r), n.getY(l) + n.getY(r), n.getZ(l) + n.getZ(r)).normalize(); n.setXYZ(l, m.x, m.y, m.z); n.setXYZ(r, m.x, m.y, m.z); }
}

// 층층이 색이 다른 떡(시루떡, 무지개떡)의 몸통
function layered(S, bands) {
  const geo = lump(...S, 44, 40), c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'); let from = 0;
  for (const [to, color] of bands) { g.fillStyle = color; g.fillRect(0, 256 * (1 - to), 4, 256 * (to - from) + 1); from = to; }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(geo, mochi('#ffffff', { rough: 0.8, map, rim: 0.2 }));
}
// 겉에 고물을 묻힌다
function crust(geo, count, colors, rnd, { size = 1, skip = () => false, geoCrumb = CRUMB, sink = 0.6 } = {}) {
  const g = new T.Group(), per = Math.ceil(count / colors.length);
  for (const c of colors) g.add(sprinkle(geoCrumb, clay(c, { rough: 0.95 }), surfacePoints(geo, per, rnd, (q, u) => !skip(q, u)), { rnd, size, sink }));
  return g;
}
const facePatch = (yc, w = 0.3, h = 0.17) => q => q.z > 0.1 && Math.abs(q.x) < w && Math.abs(q.y - yc) < h;

const simple = (S, y, body, { faceY = 0.05, mood = 'open', gap = 0.14, size = 1, limb, extra, armY, arm = {}, noLegs, spread } = {}) => {
  const face = makeFace((x, dy) => front(S, x, faceY + dy), { gap, size, mood });
  face.position.y = y + faceY;
  const mat = mochi(limb);
  return assemble({ shape: S, y, body, face, extra, armY: y + (armY ?? -0.02), armX: S[0] * 0.95, spread, arms: [makeArm(-1, mat, { len: 0.12, r: 0.06, ...arm }), makeArm(1, mat, { len: 0.12, r: 0.06, ...arm })], legs: noLegs ? null : feet(limb, S[0] * 0.42, 0.078) });
};

const MAKERS = {
  injeolmi({ mood }) {
    const rnd = seeded(11), S = [0.42, 0.36, 0.38, 0.42, 0.42], geo = lump(...S, 40, 26), body = new T.Mesh(geo, mochi('#dcb56d', { rough: 0.95, rim: 0.2 }));
    body.add(crust(geo, 230, ['#ecca86', '#c89a4c', '#f3dba4'], rnd, { size: 0.72, skip: facePatch(0.02, 0.25, 0.13) }));
    const spill = new Batch(); // 바닥에 흘린 콩고물
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = 0.3 + rnd() * 0.34; spill.add(CRUMB, rnd() < 0.5 ? '#e6c37e' : '#cfa156', Math.cos(a) * r, 0.012, Math.sin(a) * r, { s: 0.6 + rnd() * 0.7 }); }
    const g = simple(S, 0.42, body, { mood, faceY: 0.03, limb: '#d3a95d' }); g.add(spill.mesh({ cast: false })); return g;
  },
  kkultteok({ mood }) {
    const S = [0.37, 0.32, 0.36, 0.92, 1], geo = lump(...S, 40, 26), body = new T.Mesh(geo, mochi('#f4a3b8', { rough: 0.18, rim: 0.42 }));
    const honey = new T.Mesh(new T.LatheGeometry([[0, 0.17], [0.012, 0.15], [0.035, 0.09], [0.062, 0.04], [0.066, 0.005], [0.045, -0.03], [0, -0.04]].map(p => new T.Vector2(...p)), 20), mochi('#e79a1f', { rough: 0.12, rim: 0.8 }));
    honey.position.set(0.03, 0.72, 0); honey.rotation.z = -0.12;
    return simple(S, 0.37, body, { mood, faceY: 0, gap: 0.12, size: 0.92, limb: '#ee94ac', extra: [honey], arm: { r: 0.05, len: 0.08 } });
  },
  garae({ mood }) {
    const S = [0.25, 0.68, 0.25, 0.42, 1], geo = new T.CapsuleGeometry(0.25, 0.86, 14, 36), body = new T.Mesh(geo, mochi('#fbf8ef', { rough: 0.34, rim: 0.2 }));
    return simple(S, 0.74, body, { mood, faceY: 0.3, gap: 0.095, size: 0.86, limb: '#f0ece0', armY: 0.02, arm: { r: 0.05, len: 0.18 } });
  },
  baekseolgi({ mood }) {
    const rnd = seeded(23), S = [0.5, 0.46, 0.46, 0.3, 0.32], geo = lump(...S, 44, 30), body = new T.Mesh(geo, mochi('#fdfbf5', { rough: 0.98, rim: 0.12 }));
    body.add(crust(geo, 150, ['#ffffff', '#efe9dc'], rnd, { size: 0.62, skip: facePatch(0.05, 0.3, 0.16) }));
    const top = new Batch(), bean = new T.SphereGeometry(1, 12, 9);
    [[-0.2, 0.1, 0.4], [0.12, 0.2, 1.2], [0.24, -0.12, 2.2], [-0.08, -0.2, 0.2], [-0.3, -0.16, 1], [0.02, 0.0, 2]].forEach(([x, z, r]) => top.add(bean, r % 2 < 1 ? '#6b2737' : '#7f3342', x, 0.98 + 0.004, z, { ry: r, s: [0.062, 0.036, 0.044] }));
    return simple(S, 0.53, body, { mood, faceY: 0.06, gap: 0.16, size: 1.12, limb: '#f3eee3', extra: [top.mesh({ rough: 0.4 })], arm: { r: 0.085, len: 0.12, bulk: 0.35 }, armY: 0.02 });
  },
  siru({ mood }) {
    const rnd = seeded(31), S = [0.44, 0.42, 0.4, 0.3, 0.32], RED = '#7c3a3c', RICE = '#fbf6ea';
    const body = layered(S, [[0.13, RED], [0.42, RICE], [0.52, RED], [0.84, RICE], [1, RED]]), geo = body.geometry;
    const inRed = q => { const t = (q.y / S[1] + 1) / 2; return t < 0.12 || (t > 0.43 && t < 0.51) || t > 0.85; };
    body.add(crust(geo, 210, ['#8c4546', '#67292d', '#a35a55'], rnd, { size: 0.95, skip: q => !inRed(q) || (q.z > 0.2 && Math.abs(q.x) < 0.24 && q.y < 0.3 && q.y > -0.1) }));
    return simple(S, 0.49, body, { mood, faceY: 0.13, gap: 0.14, limb: '#f2ebdd' });
  },
  songpyeon({ mood }) {
    // 반달 모양. 솔기에 주름을 잡고 솔잎을 얹었다.
    const S = [0.52, 0.36, 0.27, 0.86, 0.9], geo = lump(...S, 52, 34), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = Math.max(0, y / S[1]), pinch = 1 - 0.62 * up ** 2.2;
      p.setXYZ(i, x * (1 + 0.08 * up), y < 0 ? y * 0.82 : y * (1 - 0.34 * (x / S[0]) ** 2), z * pinch + (up > 0.55 ? Math.sin(x * 34) * 0.016 * (up - 0.55) * 2.2 : 0));
    }
    geo.computeVertexNormals(); fixSeam(geo, 52, 34);
    const body = new T.Mesh(geo, mochi('#cdb0e6', { rough: 0.24, rim: 0.42 })), pine = new Batch();
    for (let i = 0; i < 6; i++) pine.add(new T.CylinderGeometry(0.008, 0.012, 0.3, 5), i % 2 ? '#3f6b3a' : '#5a8a46', 0.02 + i * 0.006, 0.12, 0, { rz: -0.62 + i * 0.26, rx: (i % 3 - 1) * 0.3 });
    pine.add(new T.SphereGeometry(0.026, 8, 6), '#7a5233', 0.02, 0, 0);
    const leaf = pine.mesh(); leaf.position.set(0.02, 0.73, 0);
    return simple([0.52, 0.36, 0.265, 0.86, 0.9], 0.38, body, { mood, faceY: -0.02, gap: 0.14, limb: '#c2a2df', extra: [leaf], arm: { r: 0.052, len: 0.1 } });
  },
  yaksik({ mood }) {
    // 찰밥 알갱이가 보이는 갈색 몸에 대추, 잣, 밤을 박았다.
    const rnd = seeded(47), S = [0.42, 0.36, 0.38, 0.66, 0.72], geo = lump(...S, 44, 30), body = new T.Mesh(geo, mochi('#7b4a26', { rough: 0.3 })), skip = facePatch(0.02, 0.25, 0.13);
    const rice = GRAIN.clone(); rice.scale(0.8, 1.2, 1.05);
    body.add(crust(geo, 420, ['#8a552e', '#9a6436', '#74441f'], rnd, { geoCrumb: rice, sink: 0.3, skip }));
    body.children.forEach(g => g.children.forEach(m => { m.material.roughness = 0.24; }));
    const spots = surfacePoints(geo, 9, rnd, (q, u) => !skip(q) && u.y > 0.1), nut = new T.SphereGeometry(1, 12, 9); nut.scale(0.05, 0.024, 0.026);
    body.add(sprinkle(disc(0.06, 0.022, 0.01, 16), clay('#a5302b', { rough: 0.35 }), spots.slice(0, 4), { rnd, sink: -0.5 }), sprinkle(nut, clay('#f7e6bb', { rough: 0.35 }), spots.slice(4), { rnd, sink: -0.6 }));
    return simple(S, 0.42, body, { mood, faceY: 0.03, limb: '#8a552e' });
  },
  jeolpyeon({ mood }) {
    // 떡살로 꽃무늬를 찍은 납작한 떡
    const S = [0.45, 0.45, 0.17, 0.5, 0.5], geo = lump(...S, 48, 36), body = new T.Mesh(geo, mochi('#eef3dd', { rough: 0.16, rim: 0.4 })), pat = new Batch(), LINE = '#c9d9a8';
    const ring = (r, t) => new T.TorusGeometry(r, t, 8, 44);
    pat.add(ring(0.15, 0.013), LINE, 0, 0, 0).add(new T.SphereGeometry(0.034, 12, 8), LINE, 0, 0, 0, { s: [1, 1, 0.5] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; pat.add(new T.SphereGeometry(1, 10, 8), LINE, Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0, { rz: a, s: [0.042, 0.02, 0.014] }); }
    const front1 = pat.mesh({ rough: 0.3, cast: false }); front1.position.set(0, -0.17, 0.172);
    const back = front1.clone(); back.scale.set(2.1, 2.1, 1); back.position.set(0, 0, -0.176); body.add(front1, back);
    return simple(S, 0.51, body, { mood, faceY: 0.17, gap: 0.13, limb: '#e2ebca', arm: { r: 0.055 } });
  },
  mujigae({ mood }) {
    const S = [0.42, 0.45, 0.38, 0.28, 0.32];
    const body = layered(S, [[0.2, '#c9b2ea'], [0.4, '#a9cf92'], [0.6, '#fbf8ef'], [0.8, '#fbd978'], [1, '#f7a9c0']]);
    return simple(S, 0.52, body, { mood, faceY: 0.02, limb: '#fbd978' });
  },
  hobak({ mood }) {
    const rnd = seeded(59), S = [0.42, 0.37, 0.39, 0.46, 0.5], geo = lump(...S, 42, 28), body = new T.Mesh(geo, mochi('#f6b73c', { rough: 0.6, rim: 0.4 })), skip = facePatch(0.02, 0.26, 0.14);
    const strip = rbox(0.13, 0.026, 0.05, 0.012);
    body.add(sprinkle(strip, clay('#e8851f', { rough: 0.5 }), surfacePoints(geo, 13, rnd, (q, u) => !skip(q) && u.y > -0.3), { rnd, sink: 0.75, size: 0.92 }), sprinkle(GRAIN, clay('#fff1c9'), surfacePoints(geo, 22, rnd, (q, u) => !skip(q) && u.y > -0.3), { rnd }));
    const top = new Batch().add(new T.CylinderGeometry(0.026, 0.042, 0.12, 8), '#6d8b3a', 0, 0.05, 0, { rz: 0.2 }).add(new T.SphereGeometry(1, 12, 8), '#7fa347', 0.1, 0.035, 0.02, { s: [0.1, 0.018, 0.062], rz: 0.24 });
    const stem = top.mesh(); stem.position.y = 0.79;
    return simple(S, 0.43, body, { mood, faceY: 0.03, limb: '#eda52c', extra: [stem] });
  },
  gyeongdan({ mood }) {
    // 고물이 다른 셋이서 한 세트
    const root = new T.Group(), balls = [];
    [['#f3d274', ['#f8e29a', '#e4bb52'], -0.4, 3], ['#575055', ['#6f666c', '#403a3c'], 0, 5], ['#b9606a', ['#c97a80', '#9a4551'], 0.4, 8]].forEach(([c, cr, x, seed], i) => {
      const S = [0.23, 0.215, 0.23, 1, 1], geo = lump(...S, 30, 20), body = new T.Mesh(geo, mochi(c, { rough: 0.95, rim: 0.2 }));
      body.add(crust(geo, 120, cr, seeded(seed), { size: 0.66, skip: facePatch(0, 0.15, 0.09) }));
      const face = makeFace((a, b) => front(S, a, b + 0.01), { gap: 0.075, size: 0.72, mood: mood === 'open' && i === 1 ? 'smile' : mood, ink: i === 1 ? '#fff3df' : INK, cheek: i === 1 ? '#ef8ea2' : i === 2 ? '#ffb9c4' : CHEEK });
      face.position.y = 0.225;
      const one = assemble({ shape: S, y: 0.215, body, face });
      one.position.set(x, 0, i === 1 ? 0.12 : 0); root.add(one); balls.push(one);
    });
    root.userData = { torso: root, balls, arms: {}, h: 0.44, eyes: null };
    return root;
  },
  chapssal({ mood }) {
    // 녹말가루를 묻힌 하얀 떡. 합격 띠를 둘렀다.
    const S = [0.45, 0.34, 0.42, 0.86, 1], geo = lump(...S, 46, 30), body = new T.Mesh(geo, mochi('#fdf8f3', { rough: 0.92, rim: 0.16 }));
    const c = document.createElement('canvas'); c.width = 1312; c.height = 48; const g = c.getContext('2d');
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 1312, 48); g.fillStyle = '#d5303d'; g.font = "40px Tteok, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('합 격', 656, 27); g.fillRect(0, 0, 1312, 3); g.fillRect(0, 45, 1312, 3);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const y = 0.17, r = (1 - (y / S[1]) ** (2 / S[3])) ** (S[3] / 2), r2 = (1 - ((y + 0.09) / S[1]) ** (2 / S[3])) ** (S[3] / 2);
    const band = new T.Mesh(new T.CylinderGeometry(S[0] * r2 * 1.02, S[0] * r * 1.03, 0.092, 48, 1, true, Math.PI), new T.MeshStandardMaterial({ map: tex, roughness: 0.8, side: T.DoubleSide }));
    band.scale.z = S[2] / S[0]; band.position.y = 0.4 + y + 0.045;
    const knot = new Batch().add(rbox(0.06, 0.17, 0.02, 0.01), '#fffdf8', 0.05, -0.07, 0, { rz: 0.5 }).add(rbox(0.06, 0.15, 0.02, 0.01), '#f3ece2', -0.03, -0.08, 0, { rz: -0.35 }).mesh(); knot.position.set(0, 0.4 + y + 0.045, -S[2] * r * 1.03);
    return simple(S, 0.4, body, { mood, faceY: 0.0, gap: 0.14, limb: '#f5ede5', extra: [band, knot] });
  },
  jeungpyeon({ mood }) {
    // 술로 발효한 폭신한 떡. 위에 대추꽃, 석이, 잣 고명.
    const rnd = seeded(71), S = [0.46, 0.33, 0.44, 0.7, 0.96], geo = lump(...S, 44, 30), body = new T.Mesh(geo, mochi('#f8f1dc', { rough: 0.8, rim: 0.26 })), skip = facePatch(0.0, 0.26, 0.13);
    const hole = new T.SphereGeometry(0.014, 7, 5);
    body.add(sprinkle(hole, clay('#dccfae', { rough: 1 }), surfacePoints(geo, 54, rnd, (q, u) => !skip(q) && u.y > -0.4), { rnd, sink: 0.5 }));
    const top = new Batch();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; top.add(new T.SphereGeometry(1, 10, 8), '#b8323a', Math.cos(a) * 0.055, 0.008, Math.sin(a) * 0.055, { ry: -a, s: [0.042, 0.014, 0.025] }); }
    top.add(new T.SphereGeometry(0.022, 8, 6), '#f6dd8a', 0, 0.014, 0).add(new T.SphereGeometry(1, 10, 8), '#6b9148', 0.13, -0.004, 0.05, { ry: -0.5, s: [0.06, 0.01, 0.026] }).add(new T.SphereGeometry(1, 10, 8), '#6b9148', -0.12, -0.004, 0.06, { ry: 0.7 + 3.1, s: [0.06, 0.01, 0.026] });
    for (const [x, z] of [[-0.2, -0.05], [0.2, -0.1], [-0.05, 0.2], [0.09, -0.2], [0.24, 0.1]]) top.add(new T.SphereGeometry(1, 7, 5), '#2f2a28', x, -0.028, z, { ry: x * 9, s: [0.022, 0.009, 0.012] });
    const t = top.mesh({ rough: 0.5 }); t.position.y = 0.39 + S[1];
    return simple(S, 0.39, body, { mood, faceY: 0.0, gap: 0.14, limb: '#eee4c8', extra: [t] });
  },
  dutteop({ mood }) {
    // 임금님 생신상에 오르던 떡. 익선관을 썼다.
    const rnd = seeded(83), S = [0.44, 0.36, 0.41, 0.8, 0.9], geo = lump(...S, 44, 30), body = new T.Mesh(geo, mochi('#c99a62', { rough: 0.98, rim: 0.18 }));
    body.add(crust(geo, 280, ['#dcb27a', '#b38049', '#ebcb9a'], rnd, { size: 1.05, skip: q => q.y < -0.1 || facePatch(0.05, 0.26, 0.13)(q) }));
    const hat = new Batch(), BK = '#2c2730';
    hat.add(lump(0.235, 0.12, 0.21, 0.6, 0.9, 28, 14), BK, 0, 0.05, 0).add(lump(0.15, 0.13, 0.12, 0.7, 0.9, 24, 14), '#383140', 0, 0.15, -0.06).add(new T.TorusGeometry(0.222, 0.016, 8, 32), '#c79a3a', 0, -0.02, 0, { rx: Math.PI / 2, s: [1, 0.9, 1] });
    for (const s of [-1, 1]) hat.add(new T.SphereGeometry(1, 14, 10), '#4d4459', s * 0.1, 0.235, -0.135, { rz: -s * 0.55, s: [0.05, 0.088, 0.014] });
    const h = hat.mesh({ rough: 0.5 }); h.position.y = 0.42 + S[1] - 0.035;
    const line = [];
    for (let i = 0; i <= 16; i++) { const y = -S[1] * 0.99 + (i / 16) * (S[1] * 0.99 - 0.125); line.push(new T.Vector2(S[0] * 1.045 * (1 - Math.abs(y / S[1]) ** (2 / S[3])) ** (S[3] / 2) + 0.004, y)); }
    const robe = new T.Mesh(new T.LatheGeometry(line, 44), clay('#b8323b', { rough: 0.75 })); robe.scale.z = (S[2] / S[0]) * 1.02; robe.position.y = 0.42; robe.castShadow = true;
    const badge = new Batch().add(new T.TorusGeometry(0.062, 0.011, 8, 26), '#f0c65a', 0, 0, 0).add(new T.CircleGeometry(0.056, 24), '#cf9d30', 0, 0, 0).add(new T.TorusGeometry(0.026, 0.01, 7, 18, 4.6), '#fbe08e', 0, 0, 0.006).mesh({ rough: 0.35, cast: false });
    badge.position.set(0, 0.42 - 0.2, front(S, 0, -0.2) * 1.07); badge.rotation.x = 0.3;
    return simple(S, 0.42, body, { mood, faceY: 0.03, gap: 0.14, limb: '#b8323b', extra: [h, robe, badge] });
  },
};
export const MEMBER_IDS = Object.keys(MAKERS);
export const makeMember = (id, opt = {}) => MAKERS[id]({ mood: 'open', ...opt });

// 눈 깜빡임
export function blink(g, t, seed = 0) {
  const e = g.userData.eyes;
  if (!e) { g.userData.balls?.forEach((b, i) => blink(b, t, seed + i * 1.3)); return; }
  const k = (t + seed * 1.7) % (3.4 + (seed % 1.6)), shut = k < 0.13 ? Math.abs(k / 0.065 - 1) : 1;
  e.children.forEach(o => { o.scale.y = 0.056 * (0.12 + 0.88 * shut); });
}

// ── 운동 기구로 드는 물건 ──
export function makeDumbbell(color = '#e0457c', s = 1) {
  const b = new Batch();
  b.add(tube(0.022, 0.2), '#d9dbd6', 0, 0, 0, { rz: Math.PI / 2 });
  for (const k of [-1, 1]) b.add(disc(0.085, 0.07, 0.024, 22), color, k * 0.12, 0, 0, { rz: Math.PI / 2 }).add(disc(0.062, 0.04, 0.016, 22), color, k * 0.172, 0, 0, { rz: Math.PI / 2 });
  const m = b.mesh({ rough: 0.45 }); m.scale.setScalar(s); return m;
}
export function makeBarbell(colors = ['#e0457c', '#f1a42f'], w = 1.1) {
  const b = new Batch().add(tube(0.02, w), '#dfe1dc', 0, 0, 0, { rz: Math.PI / 2 });
  for (const k of [-1, 1]) colors.forEach((c, i) => b.add(disc(0.17 - i * 0.03, 0.055, 0.018, 28), c, k * (w / 2 - 0.05 - i * 0.062), 0, 0, { rz: Math.PI / 2 }));
  return b.mesh({ rough: 0.45 });
}

// 대나무 찜기
export function makeSteamer(r = 0.62, h = 0.4, { lid = false } = {}) {
  const b = new Batch(), wall = [[r - 0.07, -h / 2], [r, -h / 2], [r, h / 2], [r - 0.07, h / 2], [r - 0.07, -h / 2]].map(p => new T.Vector2(...p));
  b.add(new T.LatheGeometry(wall, 40), '#e8c589', 0, h / 2, 0);
  for (const y of [0.05, h - 0.05]) b.add(new T.TorusGeometry(r + 0.004, 0.022, 7, 44), '#c4934c', 0, y, 0, { rx: Math.PI / 2 });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; b.add(rbox(0.05, h - 0.1, 0.02, 0.008), i % 2 ? '#dcb271' : '#efd3a0', Math.cos(a) * r, h / 2, Math.sin(a) * r, { ry: Math.PI / 2 - a }); }
  b.add(tube(r - 0.07, 0.02, 32), '#d8b176', 0, h * 0.52, 0);
  if (lid) b.add(new T.SphereGeometry(r, 32, 12, 0, 6.3, 0, 1.2), '#e8c589', 0, h, 0, { s: [1, 0.42, 1] });
  return b.mesh({ rough: 0.75 });
}
// 김 한 덩이
export function makePuff(opacity = 0.75) { return new T.Mesh(new T.SphereGeometry(0.12, 14, 10), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false })); }
