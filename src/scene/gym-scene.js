import { T, V, shade } from './kit.js';
import { HALF, SIZE, buildRoom, lightFor } from './room.js';
import { PARTS, buildLabels, buildStacks, buildStation, restPose } from './stations.js';
import { buildShelf, buildTree, makeGoods } from './goods.js';
import { blink, makeMember, makeSsuk } from './tteok.js';

// 떡 체육관 장면. 비스듬히 내려다보는 작은 모형이고, 누르면 그쪽으로 다가간다.
const K = 1.22, SSUK_K = 1.42;              // 회원과 쑥떡이의 크기

// 회원이 쓰는 기구(station)나 서 있는 자리(at: x, z, 방향)
const HOME = {
  injeolmi: { station: '가슴' }, kkultteok: { station: '이두' }, garae: { station: '하체' }, baekseolgi: { station: '둔근' }, songpyeon: { station: '어깨' },
  yaksik: { station: '복근' }, jeolpyeon: { station: '등' }, mujigae: { station: '유산소' }, chapssal: { station: '삼두' },
  siru: { station: '삼두', at: [0.95, 0.62, 0.75] },            // 찹쌀떡이 오기 전까지 케이블을 쓴다
  hobak: { at: [3.26, 1.98, 0.2], sit: 0.15 }, gyeongdan: { roll: true }, jeungpyeon: { station: '복근', at: [2.78, 0.76, 0.3], sit: 0.15 }, dutteop: { at: [-0.95, 3.92, 0.5] },
};
const REST = 0.13;                           // 쉬고 있을 때 숨 쉬는 폭

export async function mountGym(canvas, first, { onTap = () => {}, reduced = false, still = false, now: clockNow } = {}) {
  await Promise.all([document.fonts?.load('20px Tteok', `${first.name ?? ''}가슴등어깨하체둔근이두삼두복근유산소합격0123456789`)].map(p => p?.catch?.(() => {})));
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: still });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);

  const hemi = new T.HemisphereLight('#fff', '#ccc', 1.6), key = new T.DirectionalLight('#fff', 2);
  key.position.set(3.2, 10, 7.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.intensity = 0.62;
  Object.assign(key.shadow.camera, { left: -7.4, right: 7.4, top: 7.4, bottom: -7.4, near: 1, far: 26 });
  const lampA = new T.PointLight('#ffc27a', 0, 9, 1.5), lampB = new T.PointLight('#ff9ec0', 0, 6, 1.6); lampA.position.set(-1.6, 3.1, -1.2); lampB.position.set(2.5, 2.4, -3.2);
  scene.add(hemi, key, lampA, lampB);

  const room = buildRoom({ reduced }); scene.add(room.group);
  const stations = PARTS.map(buildStation), byPart = new Map(stations.map(s => [s.id, s])); stations.forEach(s => scene.add(s.group));
  const labels = buildLabels(stations), stacks = buildStacks(stations); scene.add(labels.mesh, stacks.mesh);

  let info = first, light = lightFor(first.hour), t = 0;
  const goods = new Map(), members = new Map(), extras = [];
  let ssuk = null, shelf = null, tree = null;
  const live = { lamp: 0 };

  function wear() { // 장면을 info에 맞춘다
    light = lightFor(info.hour); live.lamp = light.lamp;
    hemi.color.set(light.sky); hemi.groundColor.set(light.ground); hemi.intensity = light.hemi; key.color.set(light.key); key.intensity = light.keyI;
    lampA.intensity = light.lamp * 15; lampB.intensity = info.goods.includes('neon') ? light.lamp * 6 : 0;
    room.setTime(clockNow ? new Date(clockNow) : new Date(), light);
    labels.paint(info.sets);
    for (const id of info.goods) if (!goods.has(id)) { const it = makeGoods(id, info); if (it) { goods.set(id, { id, ...it }); scene.add(it.group); if (it.hit && !it.hang && !it.center && id !== 'trophy' && id !== 'radio' && id !== 'rug') { const s = shade(it.hit[0] * 1.35, it.hit[2] * 1.35, 0.26); s.position.set(it.group.position.x, 0.008, it.group.position.z); scene.add(s); } } }
    for (const g of goods.values()) g.wear?.(info);
    if (!shelf && (goods.has('radio') || goods.has('trophy'))) scene.add(shelf = buildShelf());
    if (info.month === 12 && !tree) { tree = buildTree(); tree.group.position.set(-HALF + 0.86, 0, -HALF + 0.86); scene.add(tree.group); if (goods.has('plant')) goods.get('plant').group.position.set(4.0, 0, 1.62); }
    for (const id of info.members) if (!members.has(id)) { const g = makeMember(id); g.scale.setScalar(K); const sh = shade(1.25, 1.1, 0.26); scene.add(g, sh); members.set(id, { id, g, sh, seed: members.size * 1.7 + 0.6 }); }
    const look = `${info.stage.name}`;
    if (!ssuk || ssuk.look !== look) { if (ssuk) scene.remove(ssuk.g, ssuk.sh); const g = makeSsuk({ muscle: info.stage.muscle, dough: info.stage.muscle === 0 }); g.scale.setScalar(SSUK_K); const sh = shade(1.6, 1.4, 0.3); scene.add(g, sh); ssuk = { id: 'ssuk', g, sh, look, seed: 0 }; }
    seat();
  }

  // 누가 어느 기구를 쓰는지 정한다. 오늘 운동한 부위는 쑥떡이 차지다.
  function seat() {
    const spill = members.get('injeolmi')?.g.userData.spill; if (spill) spill.visible = info.part === '가슴';
    for (const s of stations) { s.user = null; const n = info.sets[s.id] ?? 0; s.bar?.userData.load(n ? Math.min(4, 1 + Math.floor(n / 5)) : 1); }
    const has = id => members.has(id);
    for (const m of members.values()) {
      const h = HOME[m.id]; m.mode = 'stand'; m.spot = null;
      const taken = h.station && (h.station === info.part || (m.id === 'siru' && has('chapssal')) || (m.id === 'yaksik' && has('jeungpyeon') && false));
      if (h.roll) { m.mode = 'roll'; scene.attach(m.g); continue; }
      if (h.station && !taken && !(m.id === 'jeungpyeon' && has('yaksik'))) { m.mode = 'train'; const s = byPart.get(h.station); s.user = m; s.group.add(m.g); continue; }
      scene.add(m.g);
      if (h.at) { m.spot = [...h.at]; m.sit = h.sit ?? 0; if (m.id === 'siru' && has('chapssal')) m.spot = [0.95, 0.62, 0.75]; if (m.id === 'siru' && !has('chapssal') && taken) m.spot = null; }
      if (!m.spot) { const s = byPart.get(h.station), p = V(s.place.aside[0], 0, s.place.aside[1]).applyMatrix4(s.group.matrixWorld), q = Math.atan2(s.place.x - p.x, s.place.z - p.z); m.spot = [p.x, p.z, turnToView(q)]; m.sit = 0; m.cheer = true; }
      else m.cheer = false;
    }
    const st = byPart.get(info.part);
    if (st) { st.user = ssuk; ssuk.mode = 'train'; st.group.add(ssuk.g); }
    else { scene.add(ssuk.g); ssuk.mode = goods.has('sauna') ? 'steam' : 'stand'; ssuk.spot = [2.0, 3.2, 0.7]; ssuk.sit = 0; }
    for (const m of [...members.values(), ssuk]) { restPose(m.g); m.g.position.set(0, 0, 0); m.g.userData.torso.position.set(0, 0, 0); }
  }
  // 고개를 카메라 쪽으로 조금 돌려서 얼굴이 보이게 한다.
  const turnToView = a => { const d = Math.atan2(Math.sin(a - Math.PI / 4), Math.cos(a - Math.PI / 4)); return Math.PI / 4 + Math.max(-0.9, Math.min(0.9, d)); };

  const wp = V(0, 0, 0);
  function pose(m, dt) {
    const g = m.g, u = g.userData, b = Math.sin(t * 2.2 + m.seed);
    if (m.mode === 'train') return;            // 기구가 움직인다
    if (m.mode === 'roll') { u.balls.forEach((ball, i) => { const a = t * 0.42 - i * 0.19, x = 1.62 + Math.cos(a) * 0.62, z = 0.55 + Math.sin(a) * 1.9, hop = Math.abs(Math.sin(t * 5 - i * 0.9)); ball.position.set(x, hop * 0.26, z); ball.rotation.y = turnToView(Math.atan2(-Math.sin(a) * 0.62, Math.cos(a) * 1.9)); ball.userData.torso.scale.set(1.06 - hop * 0.08, 0.9 + hop * 0.14, 1.06 - hop * 0.08); }); m.sh.visible = false; return; }
    restPose(g);
    if (m.mode === 'steam') { // 찜기 안에서 쉰다
      const s = goods.get('sauna').seat; g.position.set(s.x, -0.1 + b * 0.012, s.z); g.rotation.y = Math.PI / 4; u.torso.scale.set(1 + b * 0.012, 1 - b * 0.016, 1 + b * 0.012);
      if (u.arms.l) { u.arms.l.rotation.set(-1.45, 0, 0.35); u.arms.r.rotation.set(-1.45, 0, -0.35); } return;
    }
    const [x, z, ry] = m.spot, jump = m.cheer ? Math.max(0, Math.sin(t * 5 + m.seed)) * 0.2 : m.hop > 0 ? Math.sin((1 - m.hop) * Math.PI) * 0.36 : 0;
    g.position.set(x, (m.sit ?? 0) + jump, z); g.rotation.y = ry;
    const q = 1 + b * REST * 0.2 - (jump > 0 ? -jump * 0.18 : 0); u.torso.scale.set(2 - q, q, 2 - q);
    if (m.sit && u.legs) u.legs.rotation.x = -0.6;
    if (u.arms.l) { const up = m.cheer ? 2.35 + Math.sin(t * 10 + m.seed) * 0.2 : m.hop > 0 ? 2.3 : 0.36 + b * 0.07; u.arms.l.rotation.z = -up; u.arms.r.rotation.z = up; }
  }

  function step(dt) {
    t += dt;
    for (const m of [...members.values(), ssuk]) { if (m.hop > 0) m.hop = Math.max(0, m.hop - dt * 2.4); pose(m, dt); blink(m.g, t, m.seed); }
    stations.forEach((s, i) => { if (s.user) restPose(s.user.g); s.act(s.user?.g ?? null, t + i * 1.3, s.user?.g.scale.x ?? 1); if (s.bar && !s.user) s.bar.rotation.set(0, 0, 0); if (s.user?.hop > 0) s.user.g.position.y += Math.sin((1 - s.user.hop) * Math.PI) * 0.12; });
    for (const m of [...members.values(), ssuk]) if (m.mode !== 'roll') { m.g.getWorldPosition(wp); m.sh.visible = m.mode !== 'steam'; m.sh.position.set(wp.x, 0.056, wp.z); m.sh.scale.setScalar(1 / (1 + Math.max(0, wp.y) * 0.5)); }
    for (const g of goods.values()) g.tick?.(t, live);
    tree?.tick(t); stacks.tick(t);
  }

  // ── 카메라 ──
  const HOMEV = V(0, 0.9, 0), look = HOMEV.clone(), lookTo = HOMEV.clone(); let zoom = 1, zoomTo = 1, yaw = 0, yawTo = 0, half = 7, vhalf = 7;
  const ELEV = 0.66;
  function aim(target = look, z = zoom, y = yaw) {
    const a = Math.PI / 4 + y; cam.position.set(target.x + Math.sin(a) * Math.cos(ELEV) * 30, target.y + Math.sin(ELEV) * 30, target.z + Math.cos(a) * Math.cos(ELEV) * 30); cam.lookAt(target);
    cam.left = -half / z; cam.right = half / z; cam.top = vhalf / z; cam.bottom = -vhalf / z; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  function fit() {
    const w = canvas.clientWidth || 390, h = canvas.clientHeight || 390;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    const needW = (SIZE + 0.95) / Math.SQRT2 * 1.0, needH = 5.62; // 화면에 담아야 하는 반쪽 너비와 높이
    half = Math.max(needW, needH * w / h); vhalf = half * h / w;
  }

  // ── 누르기 ──
  const ray = new T.Raycaster(), box = { min: V(0, 0, 0), max: V(0, 0, 0) }, p2 = new T.Vector2(), pt = V(0, 0, 0);
  const hitBox = (o, d, h, w) => { // 광선과 상자의 만남(축에 나란한 상자)
    let lo = 0, hi = 1e9; const c = [o.x, o.y, o.z], e = [[-w / 2, w / 2], [0, h], [-d / 2, d / 2]], ro = ray.ray.origin.toArray(), rd = ray.ray.direction.toArray();
    for (let i = 0; i < 3; i++) { const a = (c[i] + e[i][0] - ro[i]) / rd[i], b = (c[i] + e[i][1] - ro[i]) / rd[i]; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); }
    return lo < hi ? lo : null;
  };
  function find(nx, ny) {
    p2.set(nx, ny); aim(); ray.setFromCamera(p2, cam);
    let best = null; const see = (d, hit) => { if (d != null && (!best || d < best.d)) best = { d, ...hit }; };
    for (const m of [...members.values(), ssuk]) {
      if (m.mode === 'roll') { m.g.userData.balls.forEach(b => { b.getWorldPosition(pt); see(hitBox(pt, 0.6, 0.6, 0.6), { kind: 'member', id: m.id, m, top: 0.65, at: pt.clone() }); }); continue; }
      m.g.updateWorldMatrix(true, false); const h = m.g.userData.h; pt.set(0, h / 2, 0).applyMatrix4(m.g.matrixWorld); const s = m.g.scale.x, r = 1.0 * s; pt.y -= r * 0.5;
      see(hitBox(pt, r, r, r), { kind: m === ssuk ? 'ssuk' : 'member', id: m.id, m, top: r, at: pt.clone() });
    }
    if (best) return best;
    for (const g of goods.values()) { const [w, h, d] = g.hit, o = g.group.position; pt.set(o.x, g.center ? o.y - h / 2 : g.hang ? o.y - h : o.y, o.z); see(hitBox(pt, d, h, w), { kind: 'goods', id: g.id, top: h, at: pt.clone() }); }
    if (best) return best;
    for (const s of stations) { const turned = Math.abs(s.place.ry) > 0.1, [mw, md, mz = 0] = s.place.mat, [w, d] = turned ? [md, mw] : [mw, md]; pt.set(s.place.x + (turned ? mz : 0), 0, s.place.z + (turned ? 0 : mz)); see(hitBox(pt, d, 1.7, w), { kind: 'station', id: s.id, top: 1.5, at: pt.clone() }); }
    return best;
  }
  let homeAt = Infinity;
  function tap(nx, ny) {
    const hit = find(nx, ny);
    if (!hit) { goHome(); onTap(null); return; }
    if (hit.m) hit.m.hop = 1;
    zoomTo = 1.62; lookTo.set(hit.at.x, hit.at.y + hit.top * 0.55, hit.at.z).lerp(HOMEV, 0.16); homeAt = performance.now() + 4300;
    // 다가간 뒤의 화면에서 머리 위가 어디인지 미리 재서 말풍선 자리를 정한다.
    aim(lookTo, zoomTo, yawTo); const h = V(hit.at.x, hit.at.y + hit.top, hit.at.z).project(cam); aim();
    onTap({ kind: hit.kind, id: hit.id, x: Math.min(74, Math.max(26, (h.x + 1) * 50)), y: Math.min(96, Math.max(20, (1 - h.y) * 50)) });
    wake();
  }
  function goHome() { zoomTo = 1; lookTo.copy(HOMEV); homeAt = Infinity; }

  let down = null;
  const onDown = e => { down = { x: e.clientX, y: e.clientY, yaw: yawTo, moved: false, id: e.pointerId }; };
  const onMove = e => { if (!down || e.pointerId !== down.id) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 8) { if (!down.moved) { down.moved = true; canvas.setPointerCapture?.(e.pointerId); } yawTo = Math.max(-0.6, Math.min(0.6, down.yaw - dx * 0.0052)); wake(); } };
  const onUp = e => { if (!down) return; const d = down; down = null; if (d.moved) { yawTo = 0; return; } if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return; const r = canvas.getBoundingClientRect(); tap(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); };
  const onCancel = () => { down = null; yawTo = 0; };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onCancel);

  // ── 돌리기. 안 보이면 멈추고, 가만히 있을 때는 초당 30장만 그린다. ──
  let raf = 0, lastT = 0, seen = true, fast = 0, dead = false;
  const wake = () => { fast = performance.now() + 900; };
  let beat = 0;
  function draw(all = true) { aim(); renderer.shadowMap.needsUpdate = all || beat++ % 2 === 0; renderer.render(scene, cam); } // 그림자는 두 번에 한 번만 다시 그린다
  function frame(ms) {
    raf = requestAnimationFrame(frame);
    if (!seen || document.hidden) { lastT = 0; return; }
    if (lastT && ms - lastT < (ms < fast ? 12 : 31)) return;
    const dt = lastT ? Math.min(0.06, (ms - lastT) / 1000) : 0.016; lastT = ms;
    if (ms > homeAt) { goHome(); wake(); }
    const k = 1 - Math.exp(-dt * 7); zoom += (zoomTo - zoom) * k; look.lerp(lookTo, k); yaw += (yawTo - yaw) * k;
    if (!reduced) step(dt);
    draw(false);
  }
  const watch = new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; }); watch.observe(canvas);
  const size = new ResizeObserver(() => { if (dead) return; fit(); draw(); }); size.observe(canvas);

  fit(); wear(); stacks.set(info.sets, 0, reduced || still ? 'none' : 'all');
  if (reduced || still) step(1.1);
  draw();
  if (!still) raf = requestAnimationFrame(frame);

  return {
    update(next) { if (dead) return; info = next; wear(); stacks.set(info.sets, t, reduced ? 'none' : 'new'); if (reduced) { step(0.001); draw(); } wake(); },
    // 다른 화면에 가 있는 동안 멈춰 두었다가 이어서 돌린다.
    pause() { cancelAnimationFrame(raf); raf = 0; }, play() { if (!dead && !raf && !still) { lastT = 0; goHome(); zoom = 1; look.copy(HOMEV); draw(); raf = requestAnimationFrame(frame); } },
    // 쑥떡이 머리 위가 화면의 어디인지(%). 먼저 말을 걸 때 쓴다.
    head() { if (!ssuk) return null; ssuk.g.updateWorldMatrix(true, false); aim(HOMEV, 1, 0); const h = V(0, ssuk.g.userData.h + 0.25, 0).applyMatrix4(ssuk.g.matrixWorld).project(cam); aim(); return { x: Math.min(74, Math.max(26, (h.x + 1) * 50)), y: Math.min(96, Math.max(20, (1 - h.y) * 50)) }; },
    // 지금 모습을 바탕색 위에 찍은 사진. 다음에 앱을 열 때 3D가 준비되기 전에 먼저 보여 준다.
    photo(back) { draw(); const c = document.createElement('canvas'), k = Math.min(1, 900 / canvas.width); c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k); const g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85); },
    // 그림을 점검하거나 찍을 때 쓰는 손잡이
    seek(s) { step(s); draw(); }, tap, settle() { zoom = zoomTo; look.copy(lookTo); yaw = yawTo; draw(); }, turn(y) { yaw = yawTo = y; draw(); }, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    stop() {
      dead = true; cancelAnimationFrame(raf); watch.disconnect(); size.disconnect();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onCancel);
      scene.traverse(o => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) { m?.map?.dispose?.(); m?.dispose?.(); } });
      renderer.dispose();
    },
  };
}
