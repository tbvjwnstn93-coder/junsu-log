import { T, V, Batch, rbox, tube, disc, clay } from './kit.js';

// 부위마다 기구 하나. 각 기구는 앞(+z)을 보고 짓고, 놓을 자리와 방향은 PLACE가 정한다.
export const TONE = {
  가슴: ['#f59ab9', '#fbd0de', '#8b2350'], 등: ['#a5c684', '#d0e2bc', '#3a5828'], 어깨: ['#f8c95a', '#fbe4a8', '#744d00'], 하체: ['#b39be4', '#dbcff3', '#4a3385'], 둔근: ['#d9b1ec', '#eddaf6', '#6a3987'],
  이두: ['#f7a873', '#fbd2b5', '#86400e'], 삼두: ['#ed9184', '#f7cbc2', '#87291f'], 복근: ['#8fc2ea', '#cae2f5', '#1d5180'], 유산소: ['#86d6c3', '#c8ece3', '#145e4d'],
};
const FR = '#6a7560', SHELL = '#f6f1e4', STEEL = '#dcdfd6', DARK = '#4d5147';
const PI = Math.PI;

// x, z 자리와 방향(ry). mat은 바닥판 [너비, 깊이, 앞으로 민 거리], stack은 떡 쌓는 자리, aside는 쑥떡이가 오면 비켜서는 자리(모두 기구 기준 좌표)
export const PLACE = {
  등: { x: -2.15, z: -3.12, ry: 0, mat: [1.95, 2.2], stack: [-0.66, 0.78], aside: [1.28, 1.24] },
  어깨: { x: 0.12, z: -3.3, ry: 0, mat: [2.2, 1.85], stack: [-0.8, 0.6], aside: [-1.2, 1.35] },
  삼두: { x: 2.4, z: -3.26, ry: 0, mat: [1.95, 2.2, 0.12], stack: [-0.66, 0.74], aside: [-1.15, 1.2] },
  하체: { x: -3.08, z: -0.78, ry: PI / 2, mat: [2.05, 2.25], stack: [0.72, 0.8], aside: [0.95, 1.5] },
  유산소: { x: -3.1, z: 1.42, ry: PI / 2, mat: [1.7, 2.66, 0.18], stack: [0.62, 1.24], aside: [-0.5, 1.7] },
  둔근: { x: -3.12, z: 3.34, ry: PI / 2, mat: [1.75, 2.6, 0.2], stack: [0.6, 1.16], aside: [-0.2, 1.65] },
  가슴: { x: -0.35, z: -0.55, ry: 0, mat: [2.2, 2.25], stack: [-0.8, 0.8], aside: [-1.45, 0.4] },
  이두: { x: 2.42, z: -0.62, ry: 0, mat: [1.95, 2.06, 0.15], stack: [-0.68, 0.72], aside: [1.35, 0.5] },
  복근: { x: -0.35, z: 2.3, ry: 0, mat: [2.15, 1.8], stack: [-0.78, 0.6], aside: [-1.45, 0.4] },
};
export const PARTS = Object.keys(PLACE);

// 쇠줄. 두 점 사이를 잇는다.
function wire() {
  const m = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 1, 6), clay(DARK));
  m.userData.span = (a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  return m;
}
// 원판을 끼운 바. 원판 수는 이번 주 세트로 정해진다.
function bar(tone, w = 1.9, r = 0.24) {
  const g = new T.Group(), rod = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, w, 10), clay(STEEL, { rough: 0.35 })); rod.rotation.z = PI / 2; rod.castShadow = true; g.add(rod);
  const plates = [], cols = [tone[0], '#fffaf0', tone[1], tone[0]];
  for (let i = 0; i < 4; i++) { const b = new Batch(); for (const s of [-1, 1]) b.add(disc(r - i * 0.022, 0.075, 0.025, 30), cols[i], s * (w / 2 - 0.34 + i * 0.082), 0, 0, { rz: PI / 2 }).add(disc(r * 0.34, 0.082, 0.01, 18), tone[2], s * (w / 2 - 0.34 + i * 0.082), 0, 0, { rz: PI / 2 }); const m = b.mesh({ rough: 0.55 }); plates.push(m); g.add(m); }
  g.userData.load = n => plates.forEach((p, i) => { p.visible = i < n; });
  return g;
}
const wave = (t, s = 1.7) => (1 - Math.cos(t * s)) / 2;
const ease = p => p * p * (3 - 2 * p);

const BUILD = {
  가슴(b, g, c) {
    b.add(rbox(0.66, 0.16, 1.62, 0.07), c[0], 0, 0.52, 0.12).add(rbox(0.12, 0.44, 0.12, 0.03), FR, 0, 0.24, 0.72).add(rbox(0.12, 0.44, 0.12, 0.03), FR, 0, 0.24, -0.42).add(rbox(0.5, 0.09, 0.12, 0.03), FR, 0, 0.07, 0.72).add(rbox(1.5, 0.1, 0.14, 0.04), FR, 0, 0.07, -0.72);
    for (const s of [-1, 1]) b.add(rbox(0.13, 1.42, 0.13, 0.04), FR, s * 0.66, 0.73, -0.72).add(rbox(0.13, 0.09, 0.26, 0.03), c[0], s * 0.66, 1.28, -0.6).add(rbox(0.13, 0.1, 0.4, 0.03), FR, s * 0.66, 0.07, -0.6);
    const br = bar(c, 2.1, 0.25); g.add(br);
    return { bar: br, seat: 0.6, act(o, t, k) {
      const p = o ? ease(wave(t, 1.6)) : 0;
      if (o) { o.rotation.set(-PI / 2, 0, 0); o.position.set(0, 0.6 + 0.3 * k, 0.12 + o.userData.h * k * 0.5); br.position.set(0, o.position.y + 0.5 * k + 0.06 + p * 0.34, -0.02); grip(o, br.position, 0.4); }
      else br.position.set(0, 1.36, -0.56);
    } };
  },
  등(b, g, c) {
    b.add(rbox(1.3, 2.5, 0.36, 0.12), SHELL, 0, 1.27, -0.82).add(rbox(0.86, 1.9, 0.06, 0.03), DARK, 0, 1.14, -0.63).add(rbox(1.42, 0.12, 0.5, 0.04), FR, 0, 0.08, -0.78).add(rbox(0.2, 0.17, 1.28, 0.05), FR, 0, 2.5, -0.28).add(rbox(0.18, 0.1, 1.2, 0.03), FR, 0, 0.07, -0.1).add(tube(0.12, 0.09, 22), c[0], 0, 2.4, 0.26, { rz: PI / 2 });
    for (let i = 0; i < 11; i++) b.add(rbox(0.6, 0.115, 0.09, 0.02), i < 4 ? c[0] : '#8a9180', 0, 1.72 - i * 0.13, -0.585);
    b.add(rbox(0.62, 0.16, 0.54, 0.07), c[0], 0, 0.52, 0.16).add(rbox(0.13, 0.42, 0.13, 0.03), FR, 0, 0.24, 0.16);
    const br = new T.Group(), bb = new Batch().add(tube(0.027, 1.1, 10), STEEL, 0, 0, 0, { rz: PI / 2 });
    for (const s of [-1, 1]) bb.add(tube(0.034, 0.34, 10), c[2], s * 0.68, -0.05, 0, { rz: PI / 2 + s * 0.34 });
    br.add(bb.mesh({ rough: 0.4 })); const line = wire(); g.add(br, line);
    return { act(o, t, k) {
      const p = o ? ease(wave(t, 1.5)) : 0, top = o ? 0.6 + o.userData.h * k + 0.42 : 2.02;
      if (o) { o.position.set(0, 0.58, 0.18); lean(o, -0.06 - p * 0.1); br.position.set(0, top - p * 0.42, 0.26); grip(o, br.position, 0.6); } else br.position.set(0, 1.92, 0.26);
      line.userData.span(V(0, 2.38, 0.28), br.position);
    } };
  },
  어깨(b, g, c) {
    for (const s of [-1, 1]) b.add(rbox(0.12, 1.12, 0.62, 0.05), FR, s * 1.0, 0.56, -0.58);
    [[0.28, -0.36, 0.105], [0.64, -0.54, 0.09], [1.0, -0.7, 0.075]].forEach(([y, z, r], row) => {
      b.add(rbox(2.0, 0.07, 0.36, 0.03), SHELL, 0, y, z, { rx: 0.32 });
      for (let i = 0; i < 5; i++) { const x = -0.74 + i * 0.37, col = (i + row) % 2 ? c[0] : '#fff7df'; b.add(tube(0.024, 0.2, 8), STEEL, x, y + 0.1, z, { rx: PI / 2 + 0.32 }); for (const s of [-1, 1]) b.add(disc(r, 0.085, 0.025, 18), col, x, y + 0.1 - s * 0.035, z + s * 0.115, { rx: PI / 2 + 0.32 }); }
    });
    const db = [hold(c), hold(c)]; g.add(...db);
    return { hands: db, act(o, t, k) {
      if (!o) { db.forEach((d, i) => d.position.set(i ? 0.24 : -0.24, 0.1, 0.42)); return; }
      const p = ease(wave(t, 1.8)), a = 0.35 + p * 1.25, L = 0.46 * k; o.position.set(0, 0, 0.34);
      sideReach(o, a, L, db);
    } };
  },
  하체(b, g, c) {
    for (const s of [-1, 1]) { b.add(rbox(0.14, 2.3, 0.14, 0.04), FR, s * 0.84, 1.16, -0.7).add(rbox(0.14, 0.1, 1.5, 0.04), FR, s * 0.84, 0.07, -0.05).add(rbox(0.12, 0.1, 0.72, 0.04), c[0], s * 0.84, 0.72, -0.36).add(rbox(0.16, 0.16, 0.2, 0.04), c[0], s * 0.84, 1.36, -0.58); for (const y of [0.42, 1.0]) b.add(disc(0.2, 0.1, 0.03, 26), y < 0.5 ? c[0] : '#fffaf0', s * 0.98, y, -0.7, { rz: PI / 2 }); }
    b.add(rbox(1.82, 0.16, 0.16, 0.05), FR, 0, 2.26, -0.7).add(rbox(1.82, 0.12, 0.14, 0.04), FR, 0, 0.07, -0.72).add(rbox(0.72, 0.2, 0.05, 0.03), c[0], 0, 2.26, -0.6);
    const br = bar(c, 2.3, 0.26); g.add(br);
    return { bar: br, act(o, t, k) {
      if (!o) { br.position.set(0, 1.44, -0.52); return; }
      const p = ease(wave(t, 1.5)), q = 1 - p * 0.27; o.position.set(0, 0, -0.02); squash(o, q);
      br.position.set(0, o.userData.h * k * 0.76 * q + 0.08, -0.36 * k); grip(o, br.position, 0.62);
    } };
  },
  이두(b, g, c) {
    b.add(rbox(1.66, 0.07, 1.36, 0.03), '#d8b07a', 0, 0.06, -0.06).add(rbox(1.3, 0.16, 0.34, 0.05), FR, 0, 0.14, -0.66);
    for (const [i, h] of [[-1, 1.24], [0, 1.4], [1, 1.12]]) { const x = i * 0.4; b.add(tube(0.024, h, 8), STEEL, x, h / 2 + 0.14, -0.66); for (const y of [0.34, h * 0.82]) b.add(disc(0.16, 0.13, 0.04, 22), i ? c[0] : '#fff3e2', x, y + 0.02, -0.66); }
    for (const [x, z, s] of [[-0.72, 0.36, 1], [-0.62, 0.02, 0.8]]) b.add(new T.SphereGeometry(0.15, 16, 12), c[2], x, 0.23, z, { s }).add(new T.TorusGeometry(0.085, 0.028, 8, 16), c[0], x, 0.38 * (0.55 + s * 0.45), z, { s });
    const br = bar(c, 1.5, 0.17); g.add(br);
    return { bar: br, act(o, t, k) {
      if (!o) { br.position.set(0.1, 0.26, 0.42); return; }
      const p = ease(wave(t, 1.9)), a = 0.25 + p * 1.95, y = shoulder(o) * k, L = Math.min(0.44 * k, y * 0.72); o.position.set(0, 0.08, -0.06);
      br.position.set(0, Math.max(0.29, 0.08 + y - Math.cos(a) * L), -0.06 + 0.3 * k + Math.sin(a) * L * 0.8); grip(o, br.position, 0.42);
    } };
  },
  삼두(b, g, c) {
    for (const s of [-1, 1]) { b.add(rbox(0.4, 2.34, 0.42, 0.1), SHELL, s * 0.72, 1.18, -0.68).add(rbox(0.24, 1.7, 0.05, 0.02), DARK, s * 0.72, 1.1, -0.46); for (let i = 0; i < 10; i++) b.add(rbox(0.2, 0.1, 0.07, 0.02), i < 4 ? c[0] : '#8a9180', s * 0.72, 1.6 - i * 0.12, -0.44); b.add(tube(0.09, 0.07, 18), c[0], s * 0.72, 2.0, -0.42, { rx: PI / 2 }); }
    b.add(rbox(1.84, 0.2, 0.3, 0.07), FR, 0, 2.4, -0.68).add(rbox(1.84, 0.1, 0.4, 0.04), FR, 0, 0.07, -0.68).add(tube(0.1, 0.08, 20), c[0], 0, 2.24, -0.6, { rz: PI / 2 });
    const br = new T.Group(); br.add(new Batch().add(tube(0.03, 0.36, 10), c[2], -0.1, 0, 0, { rz: PI / 2 - 0.35 }).add(tube(0.03, 0.36, 10), c[2], 0.1, 0, 0, { rz: PI / 2 + 0.35 }).mesh()); const line = wire(); g.add(br, line);
    return { act(o, t, k) {
      const p = o ? ease(wave(t, 1.8)) : 0;
      if (o) { o.position.set(0, 0, 0.26); lean(o, 0.1); br.position.set(0, o.userData.h * k + 0.1 + p * 0.3, -0.06 + p * 0.22); grip(o, br.position, 0.2); } else br.position.set(0, 1.5, -0.3);
      line.userData.span(V(0, 2.2, -0.56), br.position);
    } };
  },
  둔근(b, g, c) { // 힙 어브덕션. 앉아서 무릎 바깥쪽 패드를 벌린다
    b.add(rbox(0.96, 1.62, 0.34, 0.1), SHELL, 0, 0.83, -0.88).add(rbox(0.6, 1.2, 0.05, 0.02), DARK, 0, 0.88, -0.7).add(rbox(0.8, 0.18, 0.68, 0.07), c[0], 0, 0.5, 0).add(rbox(0.74, 0.78, 0.16, 0.07), c[0], 0, 0.95, -0.44, { rx: -0.16 });
    for (let i = 0; i < 8; i++) b.add(rbox(0.42, 0.105, 0.07, 0.02), i < 3 ? c[0] : '#8a9180', 0, 1.32 - i * 0.12, -0.665);
    b.add(rbox(0.18, 0.4, 0.5, 0.04), FR, 0, 0.24, -0.06).add(rbox(1.3, 0.1, 0.18, 0.04), FR, 0, 0.07, -0.74).add(rbox(0.18, 0.1, 1.76, 0.04), FR, 0, 0.07, 0.1).add(rbox(0.9, 0.08, 0.2, 0.03), FR, 0, 0.08, 0.92);
    for (const s of [-1, 1]) b.add(rbox(0.08, 0.3, 0.08, 0.03), FR, s * 0.56, 0.6, -0.16).add(rbox(0.09, 0.08, 0.34, 0.03), c[2], s * 0.56, 0.77, -0.06);
    const wings = [-1, 1].map(s => { const w = new T.Group(); w.add(new Batch().add(rbox(0.08, 0.08, 0.66, 0.03), FR, 0, 0, 0.33).add(rbox(0.13, 0.34, 0.42, 0.055), c[2], 0, 0.1, 0.56).mesh()); w.position.set(s * 0.34, 0.46, 0.3); g.add(w); return w; });
    return { act(o, t, k) {
      const p = o ? ease(wave(t, 1.6)) : 0; wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.06 + p * 0.7); });
      if (!o) return;
      o.position.set(0, 0.56, 0.02); lean(o, -0.07); o.userData.torso.scale.set(1 + p * 0.05, 1 - p * 0.05, 1 + p * 0.02); if (o.userData.legs) { o.userData.legs.rotation.x = -0.9; o.userData.legs.scale.x = 1 + p * 0.55; }
      grip(o, V(0, 0.8, 0.04), 0.58 * Math.max(1, k * 0.82));
    } };
  },
  복근(b, g, c) {
    b.add(rbox(1.7, 0.06, 0.98, 0.03), c[0], -0.1, 0.06, -0.04).add(new T.CylinderGeometry(0.1, 0.1, 0.98, 18), c[0], -0.98, 0.13, -0.04, { rx: PI / 2 });
    [[-0.3, 0.13], [0.0, 0.13], [-0.15, 0.36]].forEach(([x, y], i) => b.add(new T.CylinderGeometry(0.125, 0.125, 0.62, 18), [c[1], '#fff7ea', c[0]][i], x, y, -0.72, { rz: PI / 2 }));
    b.add(disc(0.17, 0.1, 0.03, 24), DARK, 0.78, 0.2, -0.5, { rz: PI / 2 }).add(tube(0.03, 0.5, 10), c[2], 0.78, 0.2, -0.5, { rz: PI / 2 });
    return { act(o, t, k) {
      if (!o) return;
      const p = ease(wave(t, 1.7)), a = -1.3 + p * 0.72; o.rotation.set(0, 0, 0); o.rotation.set(a, 0, 0); o.position.set(-0.1, 0.1 + 0.34 * k * Math.abs(Math.sin(a)), 0.36);
      const A = o.userData.arms; for (const s of ['l', 'r']) if (A[s]) A[s].rotation.set(-0.5 - p * 0.5, 0, (s === 'l' ? -1 : 1) * 2.3);
    } };
  },
  유산소(b, g, c) {
    b.add(rbox(1.24, 0.24, 2.0, 0.09), SHELL, 0, 0.17, -0.02).add(rbox(0.88, 0.03, 1.8, 0.01), DARK, 0, 0.29, -0.06);
    for (const s of [-1, 1]) b.add(rbox(0.12, 0.05, 1.9, 0.02), c[0], s * 0.54, 0.3, -0.04).add(rbox(0.1, 1.06, 0.12, 0.04), FR, s * 0.54, 0.74, 0.82, { rx: -0.12 }).add(rbox(0.09, 0.09, 0.8, 0.04), FR, s * 0.54, 1.06, 0.44);
    b.add(rbox(1.2, 0.34, 0.12, 0.05), SHELL, 0, 1.3, 0.76, { rx: -0.5 }).add(rbox(0.56, 0.2, 0.03, 0.01), c[2], 0, 1.33, 0.69, { rx: -0.5 });
    const lines = Array.from({ length: 5 }, () => { const m = new T.Mesh(rbox(0.8, 0.012, 0.05, 0.004), clay('#6b7064')); g.add(m); return m; });
    return { act(o, t) {
      lines.forEach((m, i) => { m.position.set(0, 0.306, -0.92 + (((o ? t * 1.5 : 0) + i * 0.35) % 1.72)); });
      if (!o) return;
      const s = Math.sin(t * 7); o.position.set(0, 0.31 + Math.abs(s) * 0.12, -0.2); lean(o, 0.1); o.rotation.z = s * 0.05;
      const A = o.userData.arms; if (A.l) { A.l.rotation.set(-0.7 + s * 0.8, 0, -0.3); A.r.rotation.set(-0.7 - s * 0.8, 0, 0.3); }
      if (o.userData.legs) o.userData.legs.rotation.x = s * 0.4;
    } };
  },
};

function hold(c) { // 손에 드는 덤벨
  const b = new Batch().add(tube(0.026, 0.24, 8), STEEL, 0, 0, 0, { rx: PI / 2 });
  for (const s of [-1, 1]) b.add(disc(0.11, 0.09, 0.03, 20), c[0], 0, 0, s * 0.14, { rx: PI / 2 });
  return b.mesh({ rough: 0.5 });
}

// ── 자세 잡기. 떡이라서 팔이 필요한 만큼 늘어난다. ──
const inv = new T.Matrix4(), tmp = V(0, 0, 0), DOWN = V(0, -1, 0);
export function restPose(o) {
  o.rotation.set(0, 0, 0); const u = o.userData;
  u.torso.scale.set(1, 1, 1); if (u.torso !== o) { u.torso.rotation.set(0, 0, 0); u.torso.position.set(0, 0, 0); }
  for (const s of ['l', 'r']) if (u.arms[s]) { u.arms[s].rotation.set(0, 0, (s === 'l' ? -1 : 1) * 0.34); u.arms[s].scale.set(1, 1, 1); }
  if (u.legs) { u.legs.rotation.x = 0; u.legs.scale.x = 1; }
}
const lean = (o, a) => { o.userData.torso.rotation.x = a; };
const squash = (o, q) => { const k = 1 + (1 - q) * 0.42; o.userData.torso.scale.set(k, q, k); };
const shoulder = o => o.userData.arms.l?.position.y ?? 0.4;
function reach(o, side, target) {
  const arm = o.userData.arms[side]; if (!arm) return;
  o.updateMatrix(); o.userData.torso.updateMatrix(); inv.multiplyMatrices(o.matrix, o.userData.torso.matrix).invert();
  tmp.copy(target).applyMatrix4(inv).sub(arm.position);
  const len = tmp.length(); arm.quaternion.setFromUnitVectors(DOWN, tmp.normalize()); arm.scale.set(1, Math.max(0.6, len / arm.userData.reach), 1);
}
function grip(o, at, half) { reach(o, 'l', V(at.x - half, at.y, at.z)); reach(o, 'r', V(at.x + half, at.y, at.z)); }
function sideReach(o, a, L, props) {
  const k = o.scale.x;
  ['l', 'r'].forEach((s, i) => { const arm = o.userData.arms[s]; if (!arm) return; const d = i ? 1 : -1, p = V(o.position.x + arm.position.x * k + d * Math.sin(a) * L, o.position.y + arm.position.y * k - Math.cos(a) * L, o.position.z + 0.08); reach(o, s, p); props[i].position.copy(p); });
}

export function buildStation(id) {
  const g = new T.Group(), p = PLACE[id], c = TONE[id], b = new Batch();
  b.add(rbox(p.mat[0], 0.05, p.mat[1], 0.025), c[1], 0, 0.022, p.mat[2] ?? 0);
  const made = BUILD[id](b, g, c);
  g.add(b.mesh({ rough: 0.72 }));
  g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; g.updateMatrixWorld(true);
  return { id, group: g, place: p, tone: c, ...made };
}

// 바닥판 앞쪽에 적는 부위 이름과 이번 주 세트 수. 아홉 개를 한 장에 모아 그린다.
export function buildLabels(stations) {
  const W = 340, H = 110, c = document.createElement('canvas'); c.width = W * 3; c.height = H * 3;
  const g = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const pos = [], uv = [], idx = [];
  stations.forEach((s, i) => {
    const [mw, md, mz = 0] = s.place.mat, right = s.place.stack[0] < 0, w = 1.34, h = w * H / W, x0 = right ? mw / 2 - w + 0.02 : -mw / 2 + 0.07, z1 = mz + md / 2 - 0.02, u0 = (i % 3) / 3, v1 = 1 - Math.floor(i / 3) / 3;
    [[x0, z1 - h], [x0 + w, z1 - h], [x0, z1], [x0 + w, z1]].forEach(([x, z], k) => { const v = V(x, 0.0515, z).applyMatrix4(s.group.matrixWorld); pos.push(v.x, v.y, v.z); uv.push(u0 + (k % 2) / 3, v1 - (k > 1 ? 1 : 0) / 3); });
    idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); mesh.renderOrder = 2;
  return { mesh, paint(sets) {
    g.clearRect(0, 0, c.width, c.height);
    stations.forEach((s, i) => {
      const x = (i % 3) * W + 6, y = Math.floor(i / 3) * H + H - 22, n = sets[s.id] ?? 0;
      g.textBaseline = 'alphabetic'; g.fillStyle = s.tone[2]; g.font = '76px Tteok, sans-serif'; g.fillText(s.id, x, y);
      const w = g.measureText(s.id).width; if (n) { g.globalAlpha = 0.72; g.font = '62px Tteok, sans-serif'; g.fillText(String(n), x + w + 18, y); g.globalAlpha = 1; }
    });
    tex.needsUpdate = true;
  } };
}

// 떡 쌓기: 이번 주에 마친 세트만큼 떡이 한 장씩 쌓인다.
export function buildStacks(stations) {
  const MAX = 30, STEP = 0.082, mesh = new T.InstancedMesh(disc(0.29, STEP, 0.03, 22), new T.MeshStandardMaterial({ roughness: 0.55 }), stations.length * MAX);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
  const at = stations.map(s => V(s.place.stack[0], 0.05, s.place.stack[1]).applyMatrix4(s.group.matrixWorld));
  const m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color(), up = V(0, 1, 0), spot = V(0, 0, 0), size = V(0, 0, 0);
  let cakes = [], busy = true;             // { i: 기구, k: 몇 번째 장, born: 떨어지기 시작하는 시각 }
  return { mesh,
    // drop: 'all' 처음부터 와르르 / 'new' 늘어난 것만 / 'none' 그냥 놓여 있음
    set(sets, t, drop) {
      const old = new Map(cakes.map(c => [`${c.i}.${c.k}`, c])); cakes = [];
      stations.forEach((s, i) => {
        const n = Math.min(MAX, sets[s.id] ?? 0); let fresh = 0;
        for (let k = 0; k < n; k++) cakes.push(old.get(`${i}.${k}`) ?? { i, k, born: drop === 'none' ? -1e9 : t + (drop === 'all' ? 0.3 + i * 0.06 + k * 0.05 : fresh++ * 0.12) });
      });
      cakes.forEach((c, j) => mesh.setColorAt(j, col.set(c.k % 5 === 4 ? '#fffaf0' : stations[c.i].tone[0]).offsetHSL(0, 0, (c.k % 2) * 0.012)));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = cakes.length; busy = true;
    },
    tick(t) {
      if (!busy) return;
      busy = false;
      cakes.forEach(({ i, k, born }, j) => {
        const d = t - born; let y = STEP / 2 + k * STEP, sc = 1, sy = 1;
        if (d < 0.42) {
          busy = true; const f = Math.min(1, Math.max(0, d) / 0.26);
          sc = Math.min(1, Math.max(0, d) / 0.1); y += (1 - f * f) * 0.9; if (f >= 1) sy = 1 - Math.sin((d - 0.26) / 0.16 * PI) * 0.3;
        }
        q.setFromAxisAngle(up, k * 1.7);
        mesh.setMatrixAt(j, m.compose(spot.set(at[i].x + Math.sin(k * 2.3 + i) * 0.018, at[i].y + y, at[i].z + Math.cos(k * 3.1 + i) * 0.018), q, size.set(sc, sc * sy, sc)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
