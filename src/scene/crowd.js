import { T, V, Batch, clay, painted, rbox, tube } from './kit.js';
import { TONE } from './stations.js';
import { stretch } from './tteok.js';

// 한창 운동하는 중의 말랑짐. 회원들이 하던 것을 놓고 쑥떡이 둘레에 모여 응원한다.
// 부위마다 설 자리 [x, z]. 앞에 적은 자리부터 채운다. 기구에 부딪히지 않고 쑥떡이 얼굴을 가리지 않는 곳만 골랐다.
export const CROWD = {
  가슴: [[0.8, 0.1], [1, -1.2], [-0.8, 0.9], [0.1, -2.2], [-1.3, -2.4], [-2.8, -0.8], [-0.6, 2.2], [2.3, -3.1], [0.9, -3.1], [-1.8, 1.4], [3.7, -0.7], [2.4, -0.7], [3, -2], [1.9, -1.8]],
  등: [[-3.8, -2.6], [-0.6, -1.9], [-1.7, -1], [-3.3, -1], [1, -2.9], [1, -1.4], [-0.7, 0.8], [2.2, -3.4], [-2.5, -0.3], [0.3, -0.5], [0.6, 0.7], [-1.8, 1.4], [2.2, -1.9], [0.2, -2.3]],
  어깨: [[-0.7, -1.8], [-1.3, -3.4], [1, -1.2], [2.3, -3.4], [-1.7, -0.9], [0.6, -0.1], [2.5, -0.7], [-3.2, -1], [-1.8, -2], [-0.8, 0.9], [3.7, -0.7], [2.8, -2.1], [0.6, 1.1], [1.8, 0.8]],
  하체: [[-1.7, -1], [-2.2, -2.3], [-0.8, 0.9], [-1.4, -3.1], [-0.3, -1.8], [0.6, 0.1], [-0.7, 2.2], [1, -1.2], [0.9, -2.6], [-1.8, 1.4], [-1.6, 3.5], [0.6, 1.2], [-2.7, 2.5], [-3.8, -2.6]],
  둔근: [[-1.8, 1.8], [-0.6, 3.6], [-0.5, 2.3], [-0.7, 0.9], [-3.4, -0.4], [-2.2, -0.5], [0.7, 2.3], [0.5, 0.5], [-1.8, 3.4], [-2.9, -1.2], [-1.1, -0.6], [-2.6, 2.4], [-3.9, 2.4], [1.1, 3]],
  이두: [[3.8, -0.9], [2.4, -2.1], [1.4, 0.8], [0.7, -0.4], [0.7, -1.6], [2.6, -3.3], [-0.1, 0.9], [-0.1, 2.4], [-1.1, 1], [3.8, 0.3], [3.9, -3.3], [1.1, 2.7], [3.2, -2.1], [-0.2, 3.2]],
  삼두: [[3.8, -3.2], [0.9, -3.1], [1.2, -1.8], [2.5, -0.7], [3.7, -0.8], [0.9, -0.3], [3.9, 0.3], [1.7, 0.9], [-0.4, -1.9], [-0.4, 0.7], [-1.2, -3.3], [0.5, 0.8], [3.1, -1.8], [-1.5, -1.9]],
  복근: [[0.9, 2.5], [0.4, 0.7], [-0.3, 3.6], [-1.6, 3.6], [1.7, 0.9], [0.5, -0.5], [-2.4, 0], [-0.4, -1.9], [1.2, -1.3], [2.5, -0.7], [3.7, 0.2], [-2.7, 2.5], [-1.1, -0.6], [0.9, -2.4]],
  유산소: [[-2.6, -0.2], [-3.6, -0.7], [-0.8, 0.9], [-1.6, 3.6], [-0.2, 2.3], [-0.4, 3.8], [-1.5, -1.9], [0.5, -0.4], [-3.7, 2.5], [0.3, 1], [1.4, 0.9], [-1.8, 1.4], [0.8, 2.4], [-1.1, -0.6]],
};

const PI = Math.PI, UP = V(0, 1, 0);

// 응원 수술. 부위 색으로 만든다.
const poms = new Map();
export function pomGeometry(part) {
  if (!poms.has(part)) {
    const b = new Batch(), spike = new T.ConeGeometry(0.07, 0.24, 6), n = 30, [a, c] = TONE[part]; spike.translate(0, 0.12, 0);
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963, q = new T.Quaternion().setFromUnitVectors(UP, V(Math.cos(th) * r, y, Math.sin(th) * r));
      b.add(spike, i % 3 === 2 ? '#fffaf0' : i % 3 ? a : c, 0, 0, 0, { parent: new T.Matrix4().compose(V(0, 0, 0), q, V(1, 1, 1)) });
    }
    poms.set(part, b.geometry());
  }
  return poms.get(part);
}
const pomMat = clay('#fff', { rough: 0.75, vertexColors: true });
export function givePoms(g, part) {
  const u = g.userData;
  if (!u.arms.l) return;
  u.poms ??= ['l', 'r'].map(s => { const arm = u.arms[s], m = new T.Mesh(pomGeometry(part), pomMat); m.position.y = -arm.userData.reach - 0.04; m.castShadow = true; arm.add(m); return m; });
  for (const m of u.poms) { m.geometry = pomGeometry(part); m.visible = true; }
}
export const takePoms = g => { for (const m of g.userData.poms ?? []) m.visible = false; };

// 두 손을 머리 위로 든다. out은 몸에서 벌린 거리, over는 머리 위 높이.
const hand = V(0, 0, 0);
export function handsUp(g, out, over, sway = 0) {
  const u = g.userData;
  ['l', 'r'].forEach((s, i) => { stretch(u.arms[s], hand.set((i ? 1 : -1) * out + sway, u.h + over, 0.06)); if (u.poms) u.poms[i].scale.y = 1 / u.arms[s].scale.y; });
}

// 응원 팻말
export function makeSign() {
  const g = new T.Group(), W = 1.16, H = 0.5, board = new Batch().add(rbox(W + 0.1, H + 0.1, 0.05, 0.02), '#bb8a50', 0, 0, 0).add(tube(0.026, 0.62, 10), '#bb8a50', 0, -0.5, -0.02).mesh({ rough: 0.8 });
  const p = painted(W, H, (c, ink) => {
    c.fillStyle = '#fffcf3'; c.fillRect(0, 0, W, H); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '0.34px Tteok, sans-serif'; c.fillText('하나 더!', W / 2, 0.375);
  }, 220);
  const face = new T.Mesh(new T.PlaneGeometry(W, H), clay('#fff', { rough: 0.9, map: p.tex })); face.position.z = 0.028;
  g.add(board, face); let shown = '';
  return { group: g, wear(part) { if (part !== shown) p.paint(TONE[shown = part][2]); } };
}
