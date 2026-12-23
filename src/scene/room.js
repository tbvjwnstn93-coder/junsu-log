import { T, V, Batch, rbox, tube, clay, painted, shade, seeded } from './kit.js';

// 떡 체육관 건물. 시루떡 한 판 위에 마룻바닥과 벽 두 장을 세웠다. 바닥 한 변은 SIZE, 원점은 바닥 한가운데.
export const SIZE = 8.8, HALF = SIZE / 2, WALL_H = 2.9;
const WOOD = '#bb8a50', WOOD_LIGHT = '#d9b17a', PAPER = '#fffcf3';

function slab(w, d, h, r, bevel) {
  const s = new T.Shape(), x = w / 2 - bevel, y = d / 2 - bevel, k = Math.max(0.01, r - bevel);
  s.moveTo(-x + k, -y); s.lineTo(x - k, -y); s.quadraticCurveTo(x, -y, x, -y + k); s.lineTo(x, y - k); s.quadraticCurveTo(x, y, x - k, y); s.lineTo(-x + k, y); s.quadraticCurveTo(-x, y, -x, y - k); s.lineTo(-x, -y + k); s.quadraticCurveTo(-x, -y, -x + k, -y);
  const g = new T.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
  g.deleteAttribute('uv');
  return g;
}

export function buildRoom({ reduced } = {}) {
  const g = new T.Group(), rnd = seeded(4), W = SIZE + 0.9;
  // 받침: 쌀 층, 팥 층, 쌀 층
  const base = new Batch();
  base.add(slab(W, W, 0.36, 0.7, 0.13), '#fffaf0', 0, -0.98, 0).add(slab(W - 0.06, W - 0.06, 0.2, 0.68, 0.06), '#82393d', 0, -0.68, 0).add(slab(W, W, 0.36, 0.7, 0.13), '#fffaf0', 0, -0.54, 0).add(slab(W - 0.1, W - 0.1, 0.2, 0.62, 0.05), WOOD_LIGHT, 0, -0.21, 0);
  const crumb = new T.IcosahedronGeometry(0.06, 0);
  for (let i = 0; i < 150; i++) { const a = (rnd() - 0.5) * (W - 1.1), s = 0.55 + rnd() * 0.75, c = ['#8f4549', '#6e2c31', '#a4575a'][i % 3]; i % 2 ? base.add(crumb, c, a, -0.585 + (rnd() - 0.5) * 0.13, W / 2 - 0.02, { s, ry: rnd() * 3 }) : base.add(crumb, c, W / 2 - 0.02, -0.585 + (rnd() - 0.5) * 0.13, a, { s, ry: rnd() * 3 }); }
  g.add(base.mesh({ rough: 0.85 }));

  // 마루
  const floor = painted(8, 8, (c) => {
    const tones = ['#ecd7b2', '#e8d0a7', '#efdcba', '#e6cda2'];
    for (let i = 0; i < 12; i++) {
      const y = (i * 8) / 12; let x = -rnd() * 2.4;
      while (x < 8) { const w = 1.7 + rnd() * 1.6; c.fillStyle = tones[Math.floor(rnd() * 4)]; c.fillRect(x, y, w, 0.67); c.fillStyle = 'rgba(146,104,58,.34)'; c.fillRect(x, y, 0.014, 0.67); x += w; }
      c.fillStyle = 'rgba(146,104,58,.3)'; c.fillRect(0, y, 8, 0.016);
    }
  }, 128); floor.paint();
  const f = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), clay('#fff', { rough: 0.7, map: floor.tex }));
  f.rotation.x = -Math.PI / 2; f.position.y = 0.004; f.receiveShadow = true; g.add(f);

  // 벽
  const wall = new Batch(), H = WALL_H, t = 0.2, L = SIZE + t;
  wall.add(rbox(L, H, t, 0.05), PAPER, -t / 2, H / 2 - 0.02, -HALF - t / 2).add(rbox(t, H, L, 0.05), PAPER, -HALF - t / 2, H / 2 - 0.02, -t / 2);
  // 아래쪽 쑥색 판벽과 나무 띠
  wall.add(rbox(SIZE, 1.02, 0.05, 0.02), '#bfd1a6', 0, 0.51, -HALF + 0.02).add(rbox(0.05, 1.02, SIZE, 0.02), '#bfd1a6', -HALF + 0.02, 0.51, 0);
  for (let i = 0; i < 12; i++) { const a = -HALF + 0.42 + i * 0.725; wall.add(rbox(0.035, 0.84, 0.03, 0.01), '#a9bf8c', a, 0.52, -HALF + 0.055).add(rbox(0.03, 0.84, 0.035, 0.01), '#a9bf8c', -HALF + 0.055, 0.52, a); }
  for (const [y, h] of [[1.04, 0.09], [0.06, 0.12]]) wall.add(rbox(SIZE, h, 0.09, 0.03), WOOD, 0, y, -HALF + 0.04).add(rbox(0.09, h, SIZE, 0.03), WOOD, -HALF + 0.04, y, 0);
  // 벽 윗단: 기와 대신 나무 갓
  wall.add(rbox(L + 0.16, 0.13, t + 0.14, 0.05), WOOD, -t / 2, H + 0.02, -HALF - t / 2).add(rbox(t + 0.14, 0.13, L + 0.16, 0.05), WOOD, -HALF - t / 2, H + 0.02, -t / 2);
  g.add(wall.mesh({ rough: 0.9 }));

  // 문살 창: 왼쪽 벽과 오른쪽 벽에 하나씩
  const sky = painted(1.9, 1.3, paintSky, 170), panes = [];
  const glass = new T.MeshBasicMaterial({ map: sky.tex, transparent: true });
  const patchTex = painted(2, 1.4, c => { c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(0.1 + i * 0.46, 0.08 + j * 0.64, 0.4, 0.58); }, 96); patchTex.paint();
  const patchMat = new T.MeshBasicMaterial({ map: patchTex.tex, transparent: true, opacity: 0.5, depthWrite: false, color: '#fff3c9' });
  for (const [side, along] of [['x', -1.15], ['z', -2.75]]) {
    const win = new T.Group(), b = new Batch(), w = 1.9, h = 1.3;
    b.add(rbox(w + 0.2, 0.11, 0.16, 0.03), WOOD, 0, h / 2 + 0.05, 0).add(rbox(w + 0.34, 0.12, 0.26, 0.04), WOOD, 0, -h / 2 - 0.05, 0.05).add(rbox(0.11, h + 0.2, 0.16, 0.03), WOOD, -w / 2 - 0.05, 0, 0).add(rbox(0.11, h + 0.2, 0.16, 0.03), WOOD, w / 2 + 0.05, 0, 0).add(rbox(0.07, h, 0.1, 0.02), WOOD, 0, 0, 0.02);
    for (const s of [-1, 1]) { for (const k of [-0.24, 0, 0.24]) b.add(rbox(0.028, h, 0.05, 0.01), WOOD_LIGHT, s * w / 4 + k, 0, 0.02); for (const y of [-0.52, -0.42, 0, 0.42, 0.52]) b.add(rbox(w / 2 - 0.05, 0.028, 0.05, 0.01), WOOD_LIGHT, s * w / 4, y, 0.02); }
    const pane = new T.Mesh(new T.PlaneGeometry(w, h), glass); pane.position.z = -0.01; win.add(pane, b.mesh({ rough: 0.8 })); panes.push(pane);
if (side === 'z') { win.position.set(along, 1.92, -HALF + 0.02); }
    else { win.position.set(-HALF + 0.02, 1.92, along); win.rotation.y = Math.PI / 2; }
    g.add(win);
  }
  const patch = new T.Mesh(new T.PlaneGeometry(2.6, 1.9), patchMat); patch.rotation.set(-Math.PI / 2, 0, -0.42); patch.position.set(1.02, 0.013, 0.95); patch.renderOrder = 1; g.add(patch);

  // 진짜 시각을 가리키는 벽시계
  const clock = new T.Group(), cb = new Batch();
  cb.add(new T.CylinderGeometry(0.36, 0.36, 0.09, 36), WOOD, 0, 0, 0, { rx: Math.PI / 2 }).add(new T.CylinderGeometry(0.3, 0.3, 0.02, 36), '#fffdf5', 0, 0, 0.045, { rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; cb.add(new T.SphereGeometry(i % 3 ? 0.012 : 0.02, 8, 6), '#54783b', Math.sin(a) * 0.245, Math.cos(a) * 0.245, 0.058); }
  const hand = (len, w, c) => { const m = new T.Mesh(rbox(w, len, 0.016, 0.007), clay(c)); m.geometry = m.geometry.clone(); m.geometry.translate(0, len / 2 - 0.025, 0); m.position.z = 0.068; return m; };
  const hh = hand(0.17, 0.035, '#33472a'), mh = hand(0.24, 0.024, '#cf3570'); mh.position.z = 0.078;
  clock.add(cb.mesh({ cast: false }), hh, mh); clock.position.set(0.55, 2.28, -HALF + 0.06); g.add(clock);

  // 바닥 그늘(페이지에 닿는 부분)
  const under = shade(W * 1.34, W * 1.34, 0.24); under.position.y = -1.02; g.add(under);

  let last = '';
  return {
    group: g,
    setTime(date, light) {
      const h = date.getHours(), m = date.getMinutes();
      hh.rotation.z = -((h % 12) + m / 60) / 12 * Math.PI * 2; mh.rotation.z = -m / 60 * Math.PI * 2;
      const key = `${light.name}${date.getMonth()}`;
      if (key !== last) { last = key; sky.paint(light.name, date.getMonth() + 1); patchMat.color.set(light.patch); patchMat.opacity = light.patchOpacity; }
    },
  };
}

// 창밖 풍경. 시간대에 따라 하늘이 바뀌고, 겨울에는 눈이 쌓인다.
function paintSky(c, name = 'day', month = 6) {
  const sky = { dawn: ['#ffd9c4', '#ffeccb'], day: ['#a9d8f2', '#e4f5fb'], dusk: ['#f29a7d', '#ffd99a'], night: ['#22305c', '#4a5a92'] }[name];
  const g = c.createLinearGradient(0, 0, 0, 1.3); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, 1.9, 1.3);
  const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  if (name === 'night') { blob(1.42, 0.34, 0.16, '#fff6d2'); blob(1.36, 0.3, 0.14, sky[0]); for (const [x, y] of [[0.2, 0.2], [0.5, 0.42], [0.8, 0.16], [1.08, 0.5], [1.72, 0.62], [0.34, 0.66]]) blob(x, y, 0.014, '#fff'); }
  else { if (name !== 'day') blob(0.62, name === 'dusk' ? 0.8 : 0.66, 0.17, '#fff3c4'); for (const [x, y, s] of [[0.42, 0.36, 1], [1.4, 0.26, 0.8], [1.2, 0.58, 0.6]]) for (const [dx, r] of [[-0.12, 0.075], [0, 0.11], [0.13, 0.08]]) blob(x + dx * s, y, r * s, 'rgba(255,255,255,.85)'); }
  const winter = month === 12 || month <= 2, hill = winter ? (name === 'night' ? '#b9c6e4' : '#ffffff') : month <= 4 ? '#f3bccb' : month <= 8 ? '#93bf74' : '#dd9a55';
  c.fillStyle = hill; c.beginPath(); c.moveTo(0, 1.3); c.lineTo(0, 1.02); c.quadraticCurveTo(0.45, 0.82, 0.95, 1.02); c.quadraticCurveTo(1.45, 1.18, 1.9, 0.92); c.lineTo(1.9, 1.3); c.fill();
  if (winter) for (let i = 0; i < 34; i++) blob((i * 0.377) % 1.9, (i * 0.251 + (i % 5) * 0.07) % 1.1, 0.012 + (i % 3) * 0.005, 'rgba(255,255,255,.95)');
}

// 시간대별 빛
export function lightFor(hour) {
  if (hour >= 6 && hour < 9) return { name: 'dawn', key: '#ffe2bd', keyI: 2.0, sky: '#fff3e6', ground: '#e0c3a6', hemi: 1.62, lamp: 0, patch: '#ffd9a0', patchOpacity: 0.62 };
  if (hour >= 9 && hour < 17) return { name: 'day', key: '#fff2da', keyI: 2.25, sky: '#fdfaf2', ground: '#d8c3a8', hemi: 1.7, lamp: 0, patch: '#fff3c6', patchOpacity: 0.55 };
  if (hour >= 17 && hour < 20) return { name: 'dusk', key: '#ffc792', keyI: 2.0, sky: '#ffeadb', ground: '#d9ae96', hemi: 1.45, lamp: 0.5, patch: '#ffb06a', patchOpacity: 0.55 };
  return { name: 'night', key: '#d5dcff', keyI: 1.25, sky: '#e6e8fb', ground: '#c9a98c', hemi: 1.22, lamp: 1, patch: '#b8c8ff', patchOpacity: 0.3 };
}
