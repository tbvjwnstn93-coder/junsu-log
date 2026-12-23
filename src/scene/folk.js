import { T, V, shade } from './kit.js';
import { edgeOf, floorSpots, isOff, settle } from '../lib/floor.js';

// 말랑짐에 놀러 온 라니. 운동하라니의 src/scene/field-scene.js에서 풀어놓은 라니 부분을 옮겨 왔다.
const PI = Math.PI, ease = p => p * p * (3 - 2 * p), clamp = v => Math.min(1, Math.max(0, v)), lerp = (a, b, k) => a + (b - a) * k;

export function makeFolk({ scene, cam, under, onTap, onMoved, draw, wake, goHome, gone, reduced, still }) {
  // ── 풀어놓은 라니 ── 도감 그림을 카메라 쪽으로 세워 둔다. 집어서 옮길 수 있고, 바닥 밖에 놓으면 떨어졌다가 기어 올라온다.
  const TALL = 1.62, folk = new Map(), leaf = new T.PlaneGeometry(TALL, TALL);
  leaf.translate(0, TALL * 0.44, 0); // 그림 속 발이 땅에 닿는 높이
  let tint = '#ffffff', t = 0;
  let busy = [];
  function gather(want, moved, avoid, color) {
    busy = avoid;
    for (const [id, f] of folk) if (!want.includes(id)) { scene.remove(f.m, f.sh); f.m.material.map?.dispose(); f.m.material.dispose(); folk.delete(id); }
    const spots = floorSpots(want, moved, busy);
    want.forEach((id, i) => {
      let f = folk.get(id);
      if (!f) {
        f = { id, m: new T.Mesh(leaf, new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.04, depthWrite: false })), sh: shade(0.6, 0.46, 0.3), hop: 0, seed: i * 1.7 + 0.6, calm: 1, ox: 0, oz: 0, puff: 0 };
        f.m.visible = false; f.m.renderOrder = 2; folk.set(id, f); scene.add(f.m, f.sh);
        const img = new Image();
        img.onload = () => { if (gone() || folk.get(id) !== f) return; const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(img, 0, 0, 256, 256); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; f.m.material.map = map; f.m.material.needsUpdate = true; f.m.visible = true; f.hop = 1; if (reduced || still) { mill(0); draw(); } };
        img.src = `assets/stickers/rani-${id}.webp`;
      }
      [f.x, f.z] = spots[id]; tint = color; f.m.material.color.set(tint);
    });
  }
  // 발밑에 이는 흙먼지와 튀는 땀방울
  const ball = new T.SphereGeometry(1, 8, 6), bits = Array.from({ length: 22 }, () => { const m = new T.Mesh(ball, new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return { m, life: 0 }; });
  function toss(kind, x, y, z) {
    const b = bits.find(q => q.life <= 0); if (!b) return;
    const r = () => Math.random() - 0.5, sweat = kind === 'sweat';
    Object.assign(b, { life: 1, kind, vx: r() * (sweat ? 2 : 0.8), vz: r() * (sweat ? 2 : 0.8), vy: sweat ? 2.2 + Math.random() : 0.5 }); b.m.material.color.set(sweat ? '#7fd0f5' : '#f1e2cc').multiply(new T.Color(tint)); b.m.scale.setScalar(0.045); b.m.material.opacity = sweat ? 1 : 0.75; b.m.position.set(x + r() * 0.3, y, z + r() * 0.3); b.m.visible = true;
  }
  function dust(dt) {
    for (const b of bits) if (b.life > 0) {
      b.life -= dt * (b.kind === 'sweat' ? 1.7 : 2.1); if (b.kind === 'sweat') b.vy -= dt * 7;
      b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.scale.setScalar(b.kind === 'sweat' ? 0.045 : 0.07 + (1 - b.life) * 0.13); b.m.material.opacity = Math.max(0, b.life) * (b.kind === 'sweat' ? 1 : 0.75); b.m.visible = b.life > 0;
    }
  }
  // 떨어지고(0.8초), 잠깐 안 보이다가, 가장자리를 기어올라 제자리로 허겁지겁 뛰어온다.
  const FALL = 0.8, GONE = 1.15, CLIMB = 1.95;
  function comeBack(f, dt) {
    const r = f.run, s = t - r.at, [ex, ez] = r.edge, fall = s < FALL, climb = s >= GONE && s < CLIMB;
    f.m.visible = fall || s >= GONE; f.m.material.opacity = fall ? clamp((FALL - s) / 0.25) : 1; f.sh.visible = s >= CLIMB;
    if (fall) { const k = 1 - clamp(s / FALL) * 0.35; f.at.set(r.x, 0.45 + 1.1 * s - 9 * s * s, r.z); f.m.scale.setScalar(k); return s * 7 * r.side; }
    if (s < CLIMB) { const q = clamp((s - GONE) / (CLIMB - GONE)), up = (Math.floor(q * 4) + ease(clamp((q * 4 % 1) * 1.6))) / 4; f.at.set(ex, lerp(-1.75, 0.05, Math.min(1, up)), ez); if (climb && Math.random() < dt * 9) toss('sweat', ex, f.at.y + 1.2, ez); return Math.sin(s * 30) * 0.16; }
    const far = Math.hypot(f.x - ex, f.z - ez), took = Math.max(0.55, far / 4.4), q = (s - CLIMB) / took;
    if (q >= 1) { f.run = null; f.calm = 0; f.puff = 2.4; f.at.set(f.x, 0, f.z); say(f, 'back'); return 0; }
    f.at.set(lerp(ex, f.x, q), Math.abs(Math.sin(s * 19)) * 0.2, lerp(ez, f.z, q)); if (Math.random() < dt * 16) toss('dust', f.at.x, 0.08, f.at.z); if (Math.random() < dt * 9) toss('sweat', f.at.x, 1.25, f.at.z);
    return Math.sin(s * 19) * 0.2 + r.lean * 0.16;
  }
  // 제자리에서 숨 쉬고, 가끔 폴짝 뛰고, 천천히 옆으로 오간다.
  function mill(dt, now = t) {
    t = now;
    dust(dt);
    for (const f of folk.values()) {
      const s = t + f.seed * 3, c = s % 9; let y = 0, roll = 0, breath = 1 + Math.sin(s * 2.1) * 0.012; f.at ??= V(f.x, 0, f.z); f.m.scale.setScalar(1); if (f.hop > 0) f.hop = Math.max(0, f.hop - dt * 2.4);
      if (f.held) { // 손에 들려 버둥거린다. 밭 밖에서는 더 버둥거린다.
        const p = under(f.held.nx, f.held.ny), off = isOff(p.x + f.held.dx, p.z + f.held.dz); f.at.set(p.x + f.held.dx, 0.45, p.z + f.held.dz); roll = reduced ? 0 : Math.sin(t * (off ? 34 : 17)) * (off ? 0.2 : 0.11); f.sh.visible = !off; if (off && Math.random() < dt * 8) toss('sweat', f.at.x, 1.6, f.at.z);
      } else if (f.run) roll = comeBack(f, dt);
      else {
        f.calm = Math.min(1, f.calm + dt * 0.5); f.ox *= Math.exp(-dt * 9); f.oz *= Math.exp(-dt * 9); f.puff = Math.max(0, f.puff - dt); if (f.puff) { breath = 1 + Math.sin(t * 17) * 0.045; if (Math.random() < dt * 3) toss('sweat', f.x, 1.25, f.z); }
        const walk = Math.sin(s * 0.32) * 0.17 * f.calm, idle = c < 0.5 ? Math.sin((c / 0.5) * PI) * 0.13 * f.calm : 0; y = Math.max(idle, Math.sin((1 - f.hop) * PI) * 0.4 * (f.hop > 0 ? 1 : 0)); roll = Math.sin(s * 1.05) * 0.025;
        if (f.drop != null) { const d = t - f.drop; if (d > 0.55) f.drop = null; else { y = Math.max(0, 0.45 - 7 * d * d); if (!y) breath = 1 - Math.sin(clamp((d - 0.25) / 0.3) * PI) * 0.16; } }
        f.at.set(f.x + walk + f.ox, y, f.z - walk + f.oz); f.sh.visible = true;
      }
      f.m.position.set(f.at.x, f.at.y + 0.02, f.at.z); f.m.quaternion.copy(cam.quaternion); f.m.rotateZ(roll); f.m.scale.x *= 2 - breath; f.m.scale.y *= breath; f.sh.position.set(f.at.x, 0.06, f.at.z); f.sh.scale.setScalar(1 / (1 + Math.max(0, f.at.y)));
    }
  }
  // 말풍선을 머리 위에 띄운다.
  function say(f, kind) { const h = V(f.x, 1.35, f.z).project(cam); onTap({ kind, id: f.id, x: Math.min(72, Math.max(28, (h.x + 1) * 50)), y: Math.min(96, Math.max(22, (1 - h.y) * 50)) }); }
  function lift(f, nx, ny) { goHome(); onTap(null); const p = under(nx, ny); f.held = { nx, ny, dx: f.at.x - p.x, dz: f.at.z - p.z }; f.run = null; f.drop = null; f.puff = 0; f.hop = 0; f.m.material.opacity = 1; f.m.visible = true; f.m.renderOrder = 3; }
  function letGo(f, back = false) {
    const { x, z } = f.at; f.held = null; f.m.renderOrder = 2; f.sh.visible = true; wake();
    if (back) { f.ox = f.oz = 0; return; }
    if (isOff(x, z)) {
      if (reduced) { say(f, 'back'); return; }
      const edge = edgeOf(x, z); f.run = { at: t, x, z, edge, side: x > z ? -1 : 1, lean: Math.sign((edge[0] - f.x) - (edge[1] - f.z)) || 1 }; return;
    }
    const others = [...folk.values()].filter(o => o !== f).map(o => [o.x, o.z]);
    [f.x, f.z] = settle([x, z], [...busy, ...others]);
    f.ox = reduced ? 0 : x - f.x; f.oz = reduced ? 0 : z - f.z; f.calm = 0; f.drop = reduced ? null : t; onMoved(f.id, [f.x, f.z]);
  }

  // 손가락에서 가장 가까운 라니
  function near(nx, ny, half, vhalf, zoom) {
    const away = q => { const c = V(q.x, q.y + 0.62, q.z).project(cam); return Math.hypot((c.x - nx) * half, (c.y - ny) * vhalf); };
    return [...folk.values()].filter(f => f.m.visible && f.at && !(f.run && t - f.run.at < CLIMB)).map(f => ({ f, d: away(f.at) })).filter(q => q.d < 0.62 * zoom).sort((a, b) => a.d - b.d)[0]?.f ?? null;
  }
  return { folk, gather, mill, lift, letGo, near, spots: () => [...folk.values()].map(f => { const c = V(f.at.x, 0.6, f.at.z).project(cam); return { id: f.id, x: (c.x + 1) / 2, y: (1 - c.y) / 2, at: [f.x, f.z] }; }), moving: () => [...folk.values()].some(f => f.held || f.run) };
}
