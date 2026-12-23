import { T, V, Batch, rbox, tube, disc, lump, clay, painted, seeded, shade } from './kit.js';
import { HALF } from './room.js';
import { makePuff, makeSsuk, makeSteamer } from './tteok.js';

// 운동한 날이 쌓이면 하나씩 들어오는 물건. 각 함수는 { group, tick?(t, info), hit: 누르는 영역 [가로, 높이, 세로] }를 돌려준다.
const PI = Math.PI, WOOD = '#bb8a50', LIGHT = '#e2bd86';
const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

const leafy = (b, n, r, h, cols, rnd) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd() * 0.5, k = 0.55 + rnd() * 0.5, lean = 0.35 + rnd() * 0.6; b.add(new T.SphereGeometry(1, 12, 8), cols[i % cols.length], Math.cos(a) * r * k * 0.8, h * (0.62 + rnd() * 0.5), Math.sin(a) * r * k * 0.8, { ry: -a, rz: lean, s: [r * 0.62, 0.028, r * 0.26] }); } };

const MAKE = {
  plant() {
    const rnd = seeded(9), b = new Batch();
    b.add(new T.LatheGeometry([[0, 0], [0.2, 0], [0.25, 0.06], [0.3, 0.38], [0.33, 0.42], [0.29, 0.44], [0.26, 0.4], [0, 0.38]].map(p => new T.Vector2(...p)), 28), '#f4ede0', 0, 0, 0).add(new T.TorusGeometry(0.275, 0.022, 8, 28), '#a5c684', 0, 0.22, 0, { rx: PI / 2 });
    for (let i = 0; i < 5; i++) b.add(tube(0.016, 0.6, 6), '#6b8f4c', (rnd() - 0.5) * 0.2, 0.66, (rnd() - 0.5) * 0.2, { rz: (rnd() - 0.5) * 0.5, rx: (rnd() - 0.5) * 0.5 });
    leafy(b, 13, 0.46, 0.86, ['#79a559', '#5f8d45', '#93bb6d'], rnd);
    return { group: at(b.mesh(), -HALF + 0.52, 0, -HALF + 0.52), hit: [0.9, 1.4, 0.9] };
  },
  rug() {
    // 방석 셋과 작은 소반
    const g = new T.Group(), tab = new Batch();
    for (const [x, z, c, r] of [[-0.86, 0.3, '#f59ab9', 0.2], [0.34, -0.8, '#a5c684', 0.7], [0.82, 0.42, '#f8c95a', -0.3]]) { const m = new T.Mesh(lump(0.42, 0.075, 0.42, 0.7, 0.5, 32, 12), clay(c, { rough: 0.9 })); m.castShadow = m.receiveShadow = true; at(m, x, 0.08, z, r); g.add(m); }
    tab.add(disc(0.44, 0.06, 0.025, 36), WOOD, 0, 0.32, 0).add(new T.TorusGeometry(0.42, 0.022, 8, 40), LIGHT, 0, 0.355, 0, { rx: PI / 2 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; tab.add(rbox(0.07, 0.3, 0.07, 0.03), WOOD, Math.cos(a) * 0.28, 0.15, Math.sin(a) * 0.28, { rz: Math.cos(a) * 0.2, rx: -Math.sin(a) * 0.2 }); }
    // 상 위의 식혜와 귤
    tab.add(new T.CylinderGeometry(0.075, 0.055, 0.12, 18), '#fffdf6', -0.14, 0.41, 0.1).add(disc(0.062, 0.01, 0.003, 18), '#e9c987', -0.14, 0.472, 0.1);
    for (const [x, y, z] of [[0.12, 0.41, -0.05], [0.24, 0.41, 0.03], [0.14, 0.41, 0.12], [0.16, 0.5, 0.03]]) tab.add(new T.SphereGeometry(0.066, 14, 10), '#f39a2e', x, y, z, { s: [1, 0.86, 1] });
    g.add(tab.mesh());
    return { group: at(g, 2.42, 0, 1.55), hit: [2.2, 0.5, 1.8] };
  },
  water() {
    const g = new T.Group(), b = new Batch();
    b.add(rbox(0.5, 1.0, 0.46, 0.1), '#fbf8ef', 0, 0.52, 0).add(rbox(0.36, 0.34, 0.06, 0.03), '#d6e4ea', 0, 0.72, 0.21).add(tube(0.03, 0.07, 10), '#4f97d0', -0.09, 0.82, 0.24).add(tube(0.03, 0.07, 10), '#e5657e', 0.09, 0.82, 0.24).add(rbox(0.32, 0.03, 0.12, 0.01), '#a9b5b6', 0, 0.57, 0.24);
    const jug = new T.Mesh(new T.LatheGeometry([[0, 0], [0.1, 0], [0.12, 0.05], [0.2, 0.12], [0.21, 0.5], [0.18, 0.56], [0, 0.57]].map(p => new T.Vector2(...p)), 28), new T.MeshStandardMaterial({ color: '#8fc9ea', transparent: true, opacity: 0.62, roughness: 0.15 })); jug.position.y = 1.0;
    const bub = Array.from({ length: 4 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.024, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })); g.add(m); return m; });
    g.add(b.mesh({ rough: 0.5 }), jug);
    return { group: at(g, 3.98, 0, -HALF + 0.42), hit: [0.7, 1.7, 0.7], tick: t => bub.forEach((m, i) => { const k = (t * 0.32 + i * 0.27) % 1; m.position.set(Math.sin(i * 2.4) * 0.09, 1.1 + k * 0.4, Math.cos(i * 1.9) * 0.09); m.scale.setScalar(k < 0.9 ? 0.6 + k * 0.6 : 0.01); }) };
  },
  poster() {
    const p = painted(1.0, 1.32, c => {
      c.fillStyle = '#fdeec7'; c.fillRect(0, 0, 1, 1.32); c.fillStyle = '#f5b94a'; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(0.5, 0.6); const a = (i / 14) * 6.283; c.lineTo(0.5 + Math.cos(a) * 1.4, 0.6 + Math.sin(a) * 1.4); c.lineTo(0.5 + Math.cos(a + 0.22) * 1.4, 0.6 + Math.sin(a + 0.22) * 1.4); c.fill(); }
      const oval = (x, y, w, h, r, col) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fill(); c.restore(); };
      for (const s of [-1, 1]) { oval(0.5 + s * 0.3, 0.56, 0.12, 0.085, s * 0.5, '#6f9050'); oval(0.5 + s * 0.385, 0.42, 0.075, 0.13, s * -0.2, '#6f9050'); oval(0.5 + s * 0.33, 0.29, 0.07, 0.06, 0, '#6f9050'); }
      c.fillStyle = '#799a59'; c.beginPath(); c.moveTo(0.24, 0.46); c.quadraticCurveTo(0.24, 0.38, 0.34, 0.38); c.lineTo(0.66, 0.38); c.quadraticCurveTo(0.76, 0.38, 0.76, 0.46); c.lineTo(0.7, 0.8); c.quadraticCurveTo(0.68, 0.88, 0.6, 0.88); c.lineTo(0.4, 0.88); c.quadraticCurveTo(0.32, 0.88, 0.3, 0.8); c.fill();
      c.fillStyle = '#e0457c'; c.fillRect(0.245, 0.46, 0.51, 0.052);
      for (const s of [-1, 1]) { oval(0.5 + s * 0.09, 0.6, 0.026, 0.034, 0, '#2b1d18'); oval(0.5 + s * 0.17, 0.655, 0.036, 0.022, 0, '#f58ea6'); }
      c.strokeStyle = '#2b1d18'; c.lineWidth = 0.014; c.lineCap = 'round'; c.beginPath(); c.arc(0.5, 0.645, 0.035, 0.3, PI - 0.3); c.stroke();
      c.fillStyle = '#7a3a12'; c.font = '0.17px Tteok, sans-serif'; c.textAlign = 'center'; c.fillText('떡 벌어지자', 0.5, 1.13);
    }, 220); p.paint();
    const g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(1.0, 1.32), new T.MeshStandardMaterial({ map: p.tex, roughness: 0.9 })), b = new Batch();
    for (const [x, y] of [[-0.43, 0.6], [0.43, 0.6]]) b.add(new T.SphereGeometry(0.03, 10, 8), '#cf3570', x, y, 0.015);
    g.add(m, b.mesh({ cast: false }));
    return { group: at(g, -HALF + 0.03, 1.93, 1.36, PI / 2), hit: [0.2, 1.4, 1.1], center: true };
  },
  radio() {
    const g = new T.Group(), b = new Batch(), body = new T.Group();
    b.add(rbox(0.62, 0.4, 0.24, 0.1), '#ed9184', 0, 0.2, 0).add(new T.CylinderGeometry(0.115, 0.115, 0.03, 24), '#fff4df', -0.15, 0.2, 0.115, { rx: PI / 2 }).add(new T.CylinderGeometry(0.07, 0.07, 0.04, 20), '#7d4a3a', -0.15, 0.2, 0.118, { rx: PI / 2 }).add(rbox(0.2, 0.1, 0.03, 0.02), '#fff4df', 0.14, 0.26, 0.115).add(new T.TorusGeometry(0.2, 0.018, 8, 20, PI), '#fff4df', 0, 0.38, 0);
    for (const x of [0.08, 0.2]) b.add(new T.CylinderGeometry(0.025, 0.025, 0.03, 12), '#ffd98a', x, 0.13, 0.12, { rx: PI / 2 });
    body.add(b.mesh()); g.add(body);
    const note = painted(0.4, 0.4, c => { c.fillStyle = '#54783b'; c.strokeStyle = '#54783b'; c.lineWidth = 0.035; c.beginPath(); c.ellipse(0.14, 0.3, 0.065, 0.05, -0.4, 0, 7); c.fill(); c.beginPath(); c.moveTo(0.195, 0.28); c.lineTo(0.195, 0.08); c.quadraticCurveTo(0.24, 0.16, 0.3, 0.16); c.stroke(); }, 160); note.paint();
    const notes = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicMaterial({ map: note.tex, transparent: true, depthWrite: false })); g.add(m); return m; });
    return { group: at(g, -HALF + 0.24, 1.665, 3.62, PI / 2 - 0.15), hit: [0.7, 0.6, 0.8], face: notes, tick: t => { body.scale.y = 1 + Math.abs(Math.sin(t * 4.2)) * 0.05; notes.forEach((m, i) => { const k = (t * 0.34 + i * 0.5) % 1; m.position.set(0.16 + Math.sin(t * 2 + i * 2) * 0.09 + k * 0.1, 0.5 + k * 0.75, 0.14); m.material.opacity = Math.sin(k * PI); }); } };
  },
  trophy(info) {
    const g = new T.Group(), cup = (s, col) => { const b = new Batch(); b.add(new T.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.05], [0.05, 0.09], [0.04, 0.17], [0.12, 0.24], [0.17, 0.42], [0.15, 0.42], [0.1, 0.27], [0, 0.24]].map(p => new T.Vector2(...p)), 26), col, 0, 0.06, 0).add(rbox(0.3, 0.07, 0.3, 0.02), '#7b5232', 0, 0.03, 0); for (const k of [-1, 1]) b.add(new T.TorusGeometry(0.075, 0.018, 8, 16), col, k * 0.175, 0.38, 0); const m = b.mesh({ rough: 0.28 }); m.scale.setScalar(s); return m; };
    const n = 1 + (info.risen >= 50) + (info.risen >= 150);
    [[1.18, '#f3c14b', 0], [0.92, '#e9d9b0', 0.46], [0.86, '#d99a5f', -0.44]].slice(0, n).forEach(([s, c, x]) => g.add(at(cup(s, c), x, 0, 0)));
    return { group: at(g, -HALF + 0.22, 1.665, 2.75, PI / 2), hit: [0.6, 0.8, 1.2] };
  },
  sauna() {
    // 찜기 사우나. 쉬는 날 쑥떡이가 들어가 있다.
    const g = new T.Group(), st = makeSteamer(0.92, 0.46); g.add(st);
    const lid = new T.Group(), b = new Batch(); b.add(new T.SphereGeometry(0.93, 36, 10, 0, 6.3, 0, 1.15), LIGHT, 0, -0.35, 0, { s: [1, 0.62, 1] }).add(new T.TorusGeometry(0.86, 0.035, 8, 40), WOOD, 0, -0.13, 0, { rx: PI / 2 }).add(new T.TorusGeometry(0.1, 0.03, 8, 18), WOOD, 0, 0.27, 0);
    for (const r of [0.3, 0.58]) b.add(new T.TorusGeometry(r, 0.018, 6, 36), WOOD, 0, 0.17 - r * r * 0.42, 0, { rx: PI / 2 });
    lid.add(b.mesh()); lid.position.set(-1.12, 0.62, -0.16); lid.rotation.set(0.1, 0, 1.28); g.add(lid);
    const puffs = Array.from({ length: 6 }, () => { const p = makePuff(0.6); g.add(p); return p; });
    return { group: at(g, 3.05, 0, 3.08), hit: [1.9, 0.6, 1.9], seat: V(3.05, 0, 3.08), tick: t => puffs.forEach((p, i) => { const k = (t * 0.2 + i / 6) % 1, a = i * 2.2; p.position.set(Math.cos(a) * 0.4 + 0.52, 0.45 + k * 1.2, Math.sin(a) * 0.4 - 0.52 + Math.sin(t + i) * 0.05); if (i % 2) p.position.set(p.position.z, p.position.y, p.position.x); p.scale.setScalar(0.7 + k * 1.5); p.material.opacity = Math.sin(k * PI) * 0.5; }) };
  },
  neon(info) {
    const W = 1.6, draw = (c, name) => {
      let size = 0.5; c.font = `${size}px Tteok, NSR, sans-serif`; const w = c.measureText(name).width; if (w > 1.3) { size *= 1.3 / w; c.font = `${size}px Tteok, NSR, sans-serif`; } // 긴 이름은 간판에 맞춰 줄인다
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; const y = 0.42 + size * 0.36;
      c.shadowColor = '#ff4f93'; c.shadowBlur = 26; c.lineWidth = size * 0.1; c.strokeStyle = '#ff5c9c'; c.strokeText(name, W / 2, y); c.shadowBlur = 0; c.fillStyle = '#fff2f7'; c.fillText(name, W / 2, y);
    };
    const p = painted(W, 0.86, draw, 220); let shown = info.name; p.paint(shown);
    const g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(W, 0.86), new T.MeshBasicMaterial({ map: p.tex, transparent: true })), b = new Batch();
    m.position.z = 0.09; b.add(rbox(1.62, 0.7, 0.07, 0.05), '#4a5642', 0, -0.02, 0); g.add(b.mesh({ cast: false }), m);
    return { group: at(g, 2.42, 2.52, -HALF + 0.06), hit: [1.7, 0.9, 0.3], center: true, wear: i => { if (i.name !== shown) p.paint(shown = i.name); }, tick: (t, i) => { const k = i.lamp && (t % 7 > 6.7) && Math.sin(t * 60) > 0 ? 0.6 : 1; m.material.color.setScalar(k * (i.lamp ? 1.08 : 1)); } };
  },
  aquarium() {
    // 수정과 어항: 곶감 물고기와 잣
    const g = new T.Group(), b = new Batch(), W = 1.0, H = 0.62, D = 0.52;
    b.add(rbox(1.12, 0.4, 0.62, 0.06), WOOD, 0, 0.2, 0).add(rbox(1.08, 0.05, 0.6, 0.02), LIGHT, 0, 0.42, 0);
    const liquid = new T.Mesh(rbox(W, H * 0.84, D, 0.03), new T.MeshStandardMaterial({ color: '#a4552a', transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false })); liquid.position.y = 0.45 + H * 0.42; liquid.renderOrder = 3;
    const glass = new T.Mesh(rbox(W + 0.05, H + 0.03, D + 0.05, 0.03), new T.MeshStandardMaterial({ color: '#e7f4f2', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false })); glass.position.y = 0.45 + H / 2; glass.renderOrder = 4;
    for (const [x, z] of [[-0.3, 0.1], [0.1, -0.12], [0.34, 0.08], [-0.08, 0.16]]) b.add(new T.SphereGeometry(1, 10, 8), '#fbeec9', x, 0.45 + H * 0.85, z, { ry: x * 8, s: [0.05, 0.022, 0.028] });
    b.add(new T.CylinderGeometry(0.03, 0.03, 0.4, 10), '#6d3719', 0.26, 0.5, -0.1, { rz: PI / 2 - 0.2, ry: 0.5 });
    const fish = [0, 1].map(i => { const f = new Batch().add(new T.SphereGeometry(1, 16, 12), i ? '#e8702a' : '#f08a33', 0, 0, 0, { s: [0.1, 0.075, 0.05] }).add(new T.ConeGeometry(0.055, 0.09, 12), '#d85f1f', -0.13, 0, 0, { rz: -PI / 2, s: [1, 1, 0.4] }).add(new T.SphereGeometry(0.012, 8, 6), '#2b1d18', 0.06, 0.015, 0.045).add(new T.SphereGeometry(0.012, 8, 6), '#2b1d18', 0.06, 0.015, -0.045).add(new T.ConeGeometry(0.03, 0.03, 5), '#5f8d45', 0.0, 0.078, 0).mesh(); g.add(f); return f; });
    g.add(b.mesh(), liquid, glass);
    return { group: at(g, 3.9, 0, -1.95, -PI / 2 + 0.0), hit: [1.1, 1.2, 0.8], tick: t => fish.forEach((f, i) => { const s = Math.sin(t * 0.5 + i * 3), v = Math.cos(t * 0.5 + i * 3); f.position.set(s * 0.32, 0.62 + i * 0.15 + Math.sin(t * 1.3 + i) * 0.03, i ? 0.08 : -0.06); f.rotation.y = v > 0 ? 0 : PI; }) };
  },
  chandelier() {
    // 처마에 매단 곶감. 밤에는 등불이 된다.
    const g = new T.Group(), b = new Batch(), lampMat = clay('#f08a33', { rough: 0.5, emissive: '#ff9c3a', glow: 0.15 }), fruit = [];
    b.add(tube(0.045, 3.6, 10), WOOD, -0.2, 0, 0, { rz: PI / 2 });
    for (let i = 0; i < 4; i++) { const x = -1.45 + i * 0.86, n = 3 + (i % 2); b.add(tube(0.012, 0.2 + n * 0.27, 6), '#d9c7a0', x, -0.1 - n * 0.135, 0); for (let k = 0; k < n; k++) { const m = new T.Mesh(lump(0.115, 0.1, 0.115, 0.85, 1, 20, 12), lampMat); m.position.set(x, -0.27 - k * 0.27, 0); fruit.push(m); g.add(m); b.add(new T.ConeGeometry(0.06, 0.035, 5), '#8a6a3a', x, -0.17 - k * 0.27, 0); } }
    g.add(b.mesh()); const light = new T.PointLight('#ffb45e', 0, 6, 1.6); light.position.set(0, -0.6, 0.3); g.add(light);
    return { group: at(g, -HALF + 1.7, 3.05, -HALF + 1.7, PI / 4), hit: [2.6, 1.0, 2.6], hang: true, tick: (t, i) => { g.rotation.x = Math.sin(t * 0.8) * 0.03; lampMat.emissiveIntensity = i.lamp ? 0.75 : 0.12; light.intensity = i.lamp * 7; } };
  },
  statue(info) {
    const g = new T.Group(), b = new Batch(), s = makeSsuk({ muscle: 1, mood: 'smile' }), gold = new T.MeshStandardMaterial({ color: '#efbb45', roughness: 0.32, metalness: 0.15 });
    s.traverse(o => { if (o.isMesh && !(o.parent === s.userData.face)) o.material = gold; }); s.userData.arms.l.rotation.z = -2.4; s.userData.arms.r.rotation.z = 2.4; s.scale.setScalar(0.82); s.position.y = 0.42;
    b.add(rbox(0.96, 0.2, 0.8, 0.05), '#8b8f86', 0, 0.1, 0).add(rbox(0.78, 0.24, 0.62, 0.05), '#a7aba0', 0, 0.3, 0); g.add(b.mesh(), s);
    return { group: at(g, 1.02, 0, 3.86), hit: [1, 1.5, 0.9] };
  },
};

// 라디오와 트로피가 올라가는 벽 선반. 둘 중 하나라도 있으면 단다.
export function buildShelf() {
  const b = new Batch().add(rbox(0.44, 0.07, 1.95, 0.03), WOOD, -HALF + 0.22, 1.63, 3.15);
  for (const z of [2.4, 3.9]) b.add(rbox(0.3, 0.26, 0.06, 0.03), WOOD, -HALF + 0.17, 1.5, z);
  return b.mesh();
}

// 12월: 떡을 매단 트리
export function buildTree() {
  const g = new T.Group(), b = new Batch(), rnd = seeded(12), COL = ['#f59ab9', '#fffaf0', '#f8c95a', '#b39be4', '#ed9184', '#8fc2ea'];
  b.add(new T.CylinderGeometry(0.1, 0.12, 0.3, 14), '#8d6238', 0, 0.3, 0).add(new T.CylinderGeometry(0.27, 0.22, 0.24, 24), '#d8675f', 0, 0.12, 0).add(new T.TorusGeometry(0.265, 0.03, 8, 26), '#fffaf0', 0, 0.23, 0, { rx: PI / 2 });
  [[0.62, 0.72, 0.42], [0.5, 0.64, 0.82], [0.36, 0.56, 1.2]].forEach(([r, h, y], i) => { b.add(new T.ConeGeometry(r, h, 26), ['#5f8d45', '#6b9a4f', '#79a85b'][i], 0, y + h / 2, 0); for (let k = 0; k < 9 - i * 2; k++) { const a = (k / (9 - i * 2)) * 6.283 + i, q = 0.12 + (k % 2) * 0.18; b.add(k % 3 ? new T.SphereGeometry(0.052, 12, 10) : rbox(0.085, 0.085, 0.085, 0.025), COL[(k + i) % 6], Math.cos(a) * r * (1 - q) * 1.02, y + h * q, Math.sin(a) * r * (1 - q) * 1.02, { ry: rnd() * 3 }); } });
  const star = new Batch(); for (let i = 0; i < 5; i++) star.add(new T.ConeGeometry(0.055, 0.17, 8), '#ffd75e', Math.sin(i * 1.2566) * 0.085, Math.cos(i * 1.2566) * 0.085, 0, { rz: -i * 1.2566, s: [1, 1, 0.5] }); star.add(new T.SphereGeometry(0.06, 12, 8), '#ffd75e', 0, 0, 0, { s: [1, 1, 0.6] });
  const sm = star.mesh({ rough: 0.4 }); sm.position.y = 1.86; sm.rotation.y = PI / 4;
  // 선물 상자처럼 묶은 떡
  for (const [x, z, s, c, r] of [[0.52, 0.24, 0.3, '#f59ab9', '#fffaf0'], [0.24, 0.6, 0.24, '#fffaf0', '#cf3570'], [0.66, 0.6, 0.2, '#f8c95a', '#54783b']]) b.add(rbox(s, s * 0.8, s, 0.05), c, x, s * 0.4, z).add(rbox(s + 0.012, s * 0.8 + 0.012, 0.05, 0.01), r, x, s * 0.4, z).add(rbox(0.05, s * 0.8 + 0.012, s + 0.012, 0.01), r, x, s * 0.4, z).add(new T.TorusGeometry(0.035, 0.014, 6, 12), r, x - 0.03, s * 0.86, z, { ry: 0.6 }).add(new T.TorusGeometry(0.035, 0.014, 6, 12), r, x + 0.03, s * 0.86, z, { ry: -0.6 });
  g.add(b.mesh({ rough: 0.75 }), sm);
  const mats = COL.slice(0, 3).map(c => new T.MeshBasicMaterial({ color: '#fff1b8' })), bulbs = [];
  for (let i = 0; i < 18; i++) { const y = 0.5 + i * 0.07, a = i * 1.15, r = 0.6 * (1 - (i / 21)) * 0.93; const m = new T.Mesh(new T.SphereGeometry(0.024, 8, 6), mats[i % 3]); m.position.set(Math.cos(a) * r, y, Math.sin(a) * r); bulbs.push(m); g.add(m); }
  return { group: g, tick: t => mats.forEach((m, i) => { m.color.set('#fff1b8').multiplyScalar(0.55 + 0.6 * Math.max(0, Math.sin(t * 2 + i * 2.1))); }) };
}

export const makeGoods = (id, info) => MAKE[id]?.(info) ?? null;
