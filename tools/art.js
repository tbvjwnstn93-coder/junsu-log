// 앱에서 쓰는 떡 스티커와 아이콘을 3D 모형에서 찍어 낸다. (tools/art.py가 이 화면을 열어 그림을 받아 간다)
import * as T from '../vendor/three.js';
import * as M from '../src/scene/tteok.js';
import { Batch, clay, disc, lump, painted, rbox, seeded, shade } from '../src/scene/kit.js';

await document.fonts.load('20px Tteok', '합격떡짐Zz?!');
const canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;

function studio() {
  const s = new T.Scene();
  s.add(new T.HemisphereLight('#fffaf0', '#d3bfa8', 1.9));
  const k = new T.DirectionalLight('#fff3df', 2.1); k.position.set(-2.4, 4.4, 3.6); k.castShadow = true;
  k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 12 }); k.shadow.radius = 6; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.02; k.shadow.intensity = 0.5;
  const f = new T.DirectionalLight('#dbe8ff', 0.5); f.position.set(3, 1.4, 2);
  s.add(k, f);
  return s;
}
function shoot(build, { w = 480, h = w, size = 1.5, look = [0, 0.5, 0], from = [0.42, 0.36, 1], bg = null } = {}) {
  // 네 배로 그려서 줄이면 가장자리가 부드럽다.
  const k = 2; renderer.setPixelRatio(1); renderer.setSize(w * k, h * k, false);
  const s = studio(), cam = new T.OrthographicCamera(-size * w / h / 2, size * w / h / 2, size / 2, -size / 2, 0.1, 40);
  if (bg) s.background = new T.Color(bg);
  cam.position.set(...look).add(new T.Vector3(...from).normalize().multiplyScalar(12)); cam.lookAt(...look);
  s.add(build(cam)); renderer.render(s, cam);
  return canvas.toDataURL('image/png');
}
const G = (...xs) => { const g = new T.Group(); g.add(...xs); return g; };
const at = (o, x, y, z, r = {}) => { o.position.set(x, y, z); if (r.x) o.rotation.x = r.x; if (r.y) o.rotation.y = r.y; if (r.z) o.rotation.z = r.z; return o; };
const ground = (w = 1.3, d = 1.05, o = 0.3) => at(shade(w, d, o), 0, 0.004, 0);
// 카메라를 보는 글자 한 자
function letter(ch, size, color, cam, stroke = '#fffdf6') {
  const p = painted(1, 1, g => { g.font = '0.8px Tteok'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 0.13; g.strokeStyle = stroke; g.strokeText(ch, 0.5, 0.54); g.fillStyle = color; g.fillText(ch, 0.5, 0.54); });
  p.paint();
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: p.tex, transparent: true, depthWrite: false })); m.quaternion.copy(cam.quaternion); m.renderOrder = 5;
  return m;
}
const TONES = ['#f6a6c1', '#aecb90', '#f8cd68', '#bca6e6', '#9fcaeb', '#f8b384'];
function confetti(seed = 5, n = 26) {
  const r = seeded(seed), b = new Batch();
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 0.62 + r() * 0.36; b.add(i % 3 ? rbox(0.09, 0.03, 0.06, 0.012) : new T.SphereGeometry(0.036, 10, 8), TONES[i % 6], Math.cos(a) * d * 0.98, 0.66 + Math.sin(a) * d * 0.82, (r() - 0.5) * 0.3, { rx: r() * 6, ry: r() * 6, rz: r() * 6 }); }
  return b.mesh({ cast: false });
}
// 방석
function cushion(r = 0.6) {
  const c = new T.Mesh(lump(r, 0.09, r, 0.7, 0.5, 44, 16), clay('#e8a9bd', { rough: 0.9 })), b = new Batch().add(new T.SphereGeometry(0.035, 12, 8), '#fff4d6', 0, 0.085, 0);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add(new T.SphereGeometry(0.04, 10, 8), '#f8cd68', x * r * 0.86, 0, z * r * 0.86);
  c.castShadow = c.receiveShadow = true;
  return at(G(c, b.mesh()), 0, 0.09, 0);
}
const puffs = list => G(...list.map(([x, y, z, k, o]) => { const p = M.makePuff(o ?? 0.85); p.scale.setScalar(k); return at(p, x, y, z); }));

const SHOTS = {
  hello: { size: 1.5, look: [-0.03, 0.57, 0], build: () => { const s = M.makeSsuk({ muscle: 0.4, mood: 'smile' }); s.userData.arms.l.rotation.z = -2.5; s.userData.arms.r.rotation.z = 0.5; s.rotation.z = 0.05; return G(s, ground()); } },
  rest: { size: 1.5, look: [0.05, 0.56, 0], build: cam => { const s = M.makeSsuk({ muscle: 0.4, mood: 'sleep' }); s.position.y = 0.13; s.scale.set(1.04, 0.93, 1.04); s.rotation.z = -0.06; s.userData.arms.l.rotation.set(-0.7, 0, 0.25); s.userData.arms.r.rotation.set(-0.7, 0, -0.25); return G(s, cushion(), ground(1.6, 1.4), at(letter('Z', 0.27, '#54783b', cam), 0.5, 1.02, 0.1), at(letter('z', 0.2, '#54783b', cam), 0.66, 1.2, 0.1)); } },
  think: { size: 1.4, look: [0.02, 0.58, 0], build: cam => { const s = M.makeSsuk({ muscle: 0.4 }); s.userData.arms.l.rotation.set(-1.9, 0.5, 0.95); s.rotation.z = -0.07; s.userData.face.position.y += 0.03; return G(s, ground(), at(letter('?', 0.4, '#cf3570', cam), 0.42, 1.08, 0.2)); } },
  steam: { size: 1.6, look: [0, 0.55, 0], build: () => { const s = M.makeSsuk({ muscle: 0.4, mood: 'smile' }); s.position.set(0, -0.06, -0.02); s.scale.setScalar(1); s.userData.arms.l.rotation.set(-1.5, 0, 0.3); s.userData.arms.r.rotation.set(-1.5, 0, -0.3); return G(s, M.makeSteamer(0.63, 0.36), ground(1.8, 1.6), puffs([[-0.5, 0.78, 0.2, 1, 0.9], [-0.62, 1.0, 0.1, 0.7, 0.75], [0.55, 0.86, 0.16, 0.95, 0.85], [0.68, 1.12, 0, 0.62, 0.7], [-0.44, 1.2, -0.1, 0.5, 0.6]])); } },
  cheer: { size: 1.72, look: [0, 0.68, 0], build: () => { const s = M.makeSsuk({ muscle: 0.62, mood: 'smile' }); s.position.y = 0.16; s.userData.arms.l.rotation.z = -2.55; s.userData.arms.r.rotation.z = 2.55; return G(s, at(shade(0.95, 0.75, 0.24), 0, 0.004, 0), confetti()); } },
  done: { size: 1.72, look: [-0.05, 0.64, 0], build: () => { const s = M.makeSsuk({ muscle: 0.62, mood: 'smile' }), a = s.userData.arms, d = M.makeDumbbell('#f1a42f', 1.15); a.l.rotation.z = -2.75; a.r.rotation.set(0, 0, 0.72); d.position.set(0, -0.31, 0.02); d.rotation.y = 0.35; a.l.add(d); return G(s, ground()); } },
};
for (const id of M.MEMBER_IDS) {
  const wide = { garae: [1.62, 0.72], gyeongdan: [1.4, 0.34], baekseolgi: [1.42, 0.55], dutteop: [1.42, 0.6], kkultteok: [1.24, 0.48], songpyeon: [1.36, 0.5] }[id] ?? [1.3, 0.5];
  SHOTS[`member-${id}`] = { w: 264, size: wide[0], look: [0, wide[1], 0], build: () => G(M.makeMember(id), ground(id === 'gyeongdan' ? 1.6 : 1.2, 0.95, 0.26)) };
}
SHOTS['member-ssuk'] = { w: 264, size: 1.3, look: [0, 0.5, 0], build: () => G(M.makeSsuk({ muscle: 0.55 }), ground(1.25, 1, 0.26)) };
// 3D가 안 되는 기기에서 보여 줄 단체 사진
SHOTS.gym = { w: 900, h: 680, size: 4.0, look: [0.12, 0.85, 0], from: [0.1, 0.42, 1], build: () => {
  const g = new T.Group(), rows = [['garae', 'baekseolgi', 'siru', 'mujigae', 'dutteop'], ['injeolmi', 'songpyeon', 'jeungpyeon', 'hobak'], ['kkultteok', 'yaksik', 'chapssal']];
  rows.forEach((r, j) => r.forEach((id, i) => { const m = M.makeMember(id, { mood: (i + j) % 3 ? 'open' : 'smile' }); g.add(at(m, (i - (r.length - 1) / 2) * 1.02 + (j === 2 && i > 0 ? 0 : 0), 0, -1.5 + j * 1.0), at(shade(1.15, 0.95, 0.26), m.position.x, 0.004, m.position.z)); }));
  const s = M.makeSsuk({ muscle: 0.7, mood: 'smile' }); s.scale.setScalar(1.22); s.userData.arms.l.rotation.z = -2.5; s.userData.arms.r.rotation.z = 2.5; g.add(at(s, 0, 0, 1.55), at(shade(1.6, 1.3, 0.3), 0, 0.005, 1.55));
  return g;
} };
// 홈 화면 아이콘. 쑥떡이가 화면 아래에서 고개를 내민다.
const icon = (size, y) => ({ w: 512, size, look: [0, y, 0], from: [0.16, 0.12, 1], bg: '#f6d3df', build: () => { const s = M.makeSsuk({ muscle: 0.3, mood: 'open' }); s.userData.arms.l.visible = s.userData.arms.r.visible = false; return s; } });
SHOTS['icon-512'] = icon(1.04, 0.6); SHOTS['icon-maskable'] = icon(1.34, 0.6);

window.names = Object.keys(SHOTS);
window.take = name => { const { build, ...o } = SHOTS[name]; return shoot(build, o); };
window.ready = true;
