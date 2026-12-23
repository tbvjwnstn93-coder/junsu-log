import { T, V, Batch, clay, lump, painted, rbox, seeded, shade } from './kit.js';
import { YARD } from '../lib/floor.js';

// 말랑짐 앞마당. 계절마다 색이 바뀌고, 가장자리는 화면 바탕으로 스르르 이어진다.
export const seasonOf = month => (month <= 2 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn');
const LOOK = {
  winter: { ground: '#e3edf2', spot: '#d3e1ea', tuft: '#b9b488', leaf: '#e9f2ee', leaf2: '#cfdeda', stone: '#c9cfc6' },
  spring: { ground: '#c4dd9c', spot: '#b2d087', tuft: '#8fb95f', leaf: '#f5bccb', leaf2: '#ec9fb6', stone: '#dcd8c6' },
  summer: { ground: '#b5d68c', spot: '#a1c876', tuft: '#74a64a', leaf: '#7fae58', leaf2: '#6a9a47', stone: '#d8d5c3' },
  autumn: { ground: '#dcd39b', spot: '#cfc385', tuft: '#a99a54', leaf: '#e59a4d', leaf2: '#d67a3a', stone: '#d6cdb6' },
};
const R = Math.SQRT2, at = (u, v) => [(v + u) / R, (v - u) / R];           // 화면의 좌우와 앞뒤로 자리를 적는다
const TREES = [[-6.55, 0.9, 1], [6.6, 0.75, 1.08], [-7.1, 2.5, 0.62], [7.05, 2.4, 0.7]], DOLL = [6.05, 6.7];
export const YARD_BUSY = [[...at(...DOLL), 1.05], ...TREES.map(([u, v, k]) => [...at(u, v), 0.9 * k])];

export function buildYard(month) {
  const season = seasonOf(month), C = LOOK[season], g = new T.Group(), rnd = seeded(9), S = 30;
  const land = painted(S, S, c => {
    const m = S / 2, k = 2.1;                                                // 살짝 앞쪽을 가운데로 둔다
    c.clearRect(0, 0, S, S); c.fillStyle = C.ground; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 190; i++) { c.fillStyle = i % 3 ? C.spot : C.ground; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(rnd() * S, rnd() * S, 0.25 + rnd() * 0.8, 0.15 + rnd() * 0.45, rnd() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in';
    const f = c.createRadialGradient(m + k, m + k, 7.4, m + k, m + k, 10.6); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, 0, S, S);
    c.globalCompositeOperation = 'source-over';
  }, 34); land.paint();
  const ground = new T.Mesh(new T.PlaneGeometry(S, S), clay('#fff', { rough: 1, map: land.tex, transparent: true, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = YARD - 0.03; ground.renderOrder = -2; g.add(ground);

  const b = new Batch(), ball = lump(1, 1, 1, 1, 1, 18, 12), blade = new T.ConeGeometry(0.024, 0.2, 4); blade.translate(0, 0.1, 0);
  // 앞으로 돌아가는 디딤돌
  [[-6.3, 4.4], [-5.5, 4.35], [-4.7, 4.3], [-3.9, 4.55], [-3.2, 5.15], [-2.4, 5.95], [-1.5, 6.75], [-0.55, 7.35], [0.5, 7.4], [1.5, 6.8], [2.35, 6], [3.15, 5.2], [3.9, 4.6], [4.7, 4.35], [5.5, 4.4], [6.3, 4.45]].forEach(([u, v], i) => { const [x, z] = at(u, v), s = 0.3 + (i % 3) * 0.045; b.add(ball, C.stone, x, YARD - 0.01, z, { s: [s, 0.05, s * 0.82], ry: i * 1.3 }); if (season === 'winter') b.add(ball, '#ffffff', x - 0.05, YARD + 0.03, z - 0.05, { s: [s * 0.62, 0.04, s * 0.5] }); });
  // 풀 포기, 꽃, 낙엽, 눈더미
  for (let i = 0; i < 64; i++) {
    const u = (rnd() - 0.5) * 13.6, v = 7.1 - Math.abs(u) + rnd() * (Math.abs(u) + 1.6), [x, z] = at(u, v), s = 0.7 + rnd() * 0.6;
    for (const k of [-1, 0, 1]) b.add(blade, C.tuft, x + k * 0.04, YARD - 0.02, z, { rz: -k * 0.4, s });
    if (i % 3 === 0 && (season === 'spring' || season === 'summer')) b.add(ball, i % 2 ? '#fffdf2' : '#ffd76a', x + 0.16, YARD + 0.07, z, { s: [0.055, 0.03, 0.055] });
    if (i % 2 === 0 && season === 'autumn') b.add(ball, C[i % 4 ? 'leaf' : 'leaf2'], x + 0.2, YARD, z, { s: [0.1, 0.015, 0.06], ry: i });
    if (i % 5 === 0 && season === 'winter') b.add(ball, '#ffffff', x, YARD - 0.03, z + 0.1, { s: [0.3 + rnd() * 0.3, 0.09, 0.24] });
  }
  // 양옆의 둥근 나무. 겨울에는 눈을 얹는다.
  for (const [u, v, k] of TREES) {
    const [x, z] = at(u, v), y = YARD; b.add(new T.CylinderGeometry(0.1, 0.14, 0.9, 10), '#9a6b43', x, y + 0.42 * k, z, { s: k });
    b.add(ball, season === 'winter' ? '#8fae86' : C.leaf, x, y + 1.35 * k, z, { s: [0.72 * k, 0.68 * k, 0.72 * k] }).add(ball, season === 'winter' ? '#7d9d74' : C.leaf2, x + 0.38 * k, y + 1.05 * k, z + 0.3 * k, { s: 0.42 * k });
    if (season === 'winter') b.add(ball, '#ffffff', x - 0.04, y + 1.72 * k, z - 0.04, { s: [0.58 * k, 0.32 * k, 0.58 * k] }).add(ball, '#ffffff', x + 0.4 * k, y + 1.3 * k, z + 0.3 * k, { s: [0.32 * k, 0.17 * k, 0.32 * k] });
    const sh = shade(1.7 * k, 1.5 * k, 0.2); sh.position.set(x, YARD, z); g.add(sh);
  }
  // 한쪽에 하나: 겨울에는 찹쌀떡 눈사람, 다른 때는 나무 벤치
  const [dx, dz] = at(...DOLL), y = YARD;
  if (season === 'winter') {
    b.add(ball, '#fffdf8', dx, y + 0.36, dz, { s: [0.46, 0.4, 0.46] }).add(ball, '#fffdf8', dx, y + 0.92, dz, { s: [0.34, 0.3, 0.34] }).add(new T.TorusGeometry(0.26, 0.075, 8, 22), '#e0457c', dx, y + 0.68, dz, { rx: Math.PI / 2 }).add(rbox(0.12, 0.3, 0.06, 0.03), '#d33b70', dx + 0.2, y + 0.52, dz + 0.26, { ry: 0.8 });
    for (const s of [-1, 1]) b.add(ball, '#2b1d18', dx + 0.22 + s * 0.09, y + 0.98, dz + 0.22 - s * 0.09, { s: 0.036 }); b.add(ball, '#f1a42f', dx + 0.26, y + 0.9, dz + 0.26, { s: [0.05, 0.04, 0.05] });
  } else b.add(rbox(1.1, 0.09, 0.42, 0.03), '#c39360', dx, y + 0.4, dz, { ry: Math.PI / 4 }).add(rbox(1.1, 0.34, 0.07, 0.03), '#c39360', dx - 0.15, y + 0.72, dz - 0.15, { ry: Math.PI / 4 }).add(rbox(0.12, 0.36, 0.34, 0.04), '#a77845', dx - 0.3, y + 0.18, dz + 0.3, { ry: Math.PI / 4 }).add(rbox(0.12, 0.36, 0.34, 0.04), '#a77845', dx + 0.3, y + 0.18, dz - 0.3, { ry: Math.PI / 4 });
  const sh = shade(1.2, 1.1, 0.24); sh.position.set(dx, YARD, dz); g.add(sh, b.mesh({ rough: 0.95 }));
  return g;
}
