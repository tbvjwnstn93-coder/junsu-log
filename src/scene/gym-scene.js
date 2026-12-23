import { T, V, shade } from './kit.js';
import { makeFolk } from './folk.js';
import { HALF, SIZE, buildRoom, lightFor } from './room.js';
import { PARTS, assist, buildLabels, buildStacks, buildStation, restPose } from './stations.js';
import { buildShelf, buildTree, makeGoods } from './goods.js';
import { blink, makeMember, makeSsuk } from './tteok.js';
import { CROWD, givePoms, handsUp, makeSign, takePoms } from './crowd.js';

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

const rest = (ms = 0) => new Promise(r => setTimeout(r, ms));

// 운동 중에는 쑥떡이가 기구 그룹 안에 있다. 성장하면 그 부모에서 떼고 그림자는 계속 쓴다.
export function updateSsuk(scene, previous, stage) {
  if (previous?.look === stage.name) return previous;
  const g = makeSsuk({ muscle: stage.muscle, dough: stage.muscle === 0 });
  g.scale.setScalar(SSUK_K);
  const sh = previous?.sh ?? shade(1.6, 1.4, 0.3);
  previous?.g.removeFromParent();
  scene.add(g);
  if (!previous) scene.add(sh);
  return { id: 'ssuk', g, sh, look: stage.name, seed: 0 };
}

// 방석 오른편에 서되, 응원하는 회원들이 그쪽으로 오면 등과 하체 기구 사이로 비켜 선다.
export function placeGuest({ g, sh }, info) {
  g.visible = sh.visible = !!info.guest;
  const home = [3.85, 0.5];
  const crowded = info.mode === 'mid' && CROWD[info.part]?.slice(0, info.members.length).some(([x, z]) => Math.hypot(x - home[0], z - home[1]) < 1.4);
  const [x, z] = crowded ? [-3.75, -2.42] : home;
  g.position.set(x, g.position.y, z);
  sh.position.set(x, 0.02, z);
}

export async function mountGym(canvas, first, { onTap = () => {}, onMoved = () => {}, reduced = false, still = false, now: clockNow } = {}) {
  await Promise.all([document.fonts?.load('20px Tteok', `${first.name ?? ''}가슴등어깨하체둔근이두삼두복근유산소합격0123456789`)].map(p => p?.catch?.(() => {})));
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: still });
  renderer.debug.checkShaderErrors = false;   // 셰이더를 하나씩 기다려 확인하지 않는다. 한꺼번에 뒤에서 준비한다
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);

  const hemi = new T.HemisphereLight('#fff', '#ccc', 1.6), key = new T.DirectionalLight('#fff', 2);
  key.position.set(3.2, 10, 7.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.intensity = 0.62;
  Object.assign(key.shadow.camera, { left: -7.4, right: 7.4, top: 7.4, bottom: -7.4, near: 1, far: 26 });
  const lampA = new T.PointLight('#ffc27a', 0, 9, 1.5), lampB = new T.PointLight('#ff9ec0', 0, 6, 1.6); lampA.position.set(-1.6, 3.1, -1.2); lampB.position.set(2.5, 2.4, -3.2);
  scene.add(hemi, key, lampA, lampB);

  // 한꺼번에 만들지 않고 토막마다 쉰다. 그사이에 단추를 눌러도 바로 넘어간다.
  await rest(); const room = buildRoom({ reduced }); scene.add(room.group); await rest();
  const stations = PARTS.map(buildStation), byPart = new Map(stations.map(s => [s.id, s])); stations.forEach(s => scene.add(s.group));
  const labels = buildLabels(stations), stacks = buildStacks(stations); scene.add(labels.mesh, stacks.mesh); await rest();

  let dead = false, info = first, light = lightFor(first.hour), t = 0;
  const goods = new Map(), members = new Map(), extras = [];
  let ssuk = null, shelf = null, tree = null, sign = null;
  const live = { lamp: 0 };
  const crew = makeFolk({ scene, cam, under: (x, y) => under(x, y), onTap: h => onTap(h), onMoved: (id, spot) => onMoved(id, spot), draw: () => draw(), wake: () => wake(), goHome: () => goHome(), gone: () => dead, reduced, still });
  const TINT = { dawn: '#fff1e2', dusk: '#ffe9d6', night: '#ffe6cf' };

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
    ssuk = updateSsuk(scene, ssuk, info.stage);
    seat(); visit(); invite();
  }

  // 누가 어디에 있는지 정한다. 운동 전(before)에는 저마다 제 기구를 쓰고, 하는 중(mid)에는 쑥떡이만 운동하고 모두 둘러서서 응원한다.
  // 마친 뒤(after)에는 쑥떡이가 그날 가장 많이 한 부위의 기구를 쓰고, 그 자리 회원이 옆에서 보조한다.
  function seat() {
    const st = byPart.get(info.part), cheering = info.mode === 'mid' && st;
    for (const s of stations) { s.user = s.helper = null; const n = info.sets[s.id] ?? 0; s.bar?.userData.load(n ? Math.min(4, 1 + Math.floor(n / 5)) : 1); }
    if (sign) sign.group.visible = false;
    if (cheering) gather(st); else usual(st);
    const spill = members.get('injeolmi'); if (spill) spill.g.userData.spill.visible = spill.mode !== 'train';
    if (st) { st.user = ssuk; ssuk.mode = 'train'; st.group.add(ssuk.g); }
    else { scene.add(ssuk.g); ssuk.mode = goods.has('sauna') ? 'steam' : 'stand'; ssuk.spot = [2.0, 3.2, 0.7]; ssuk.sit = 0; }
    [...members.values(), ssuk].forEach((m, i) => {
      restPose(m.g); m.g.position.set(0, 0, 0); m.g.scale.setScalar(m === ssuk ? SSUK_K : K);
      const place = `${m.mode}${m.spot ?? ''}${m.g.parent === scene ? '' : m.g.parent.uuid}`;
      if (m.place && m.place !== place && !reduced && !still) m.pop = -0.045 * i;
      m.place = place;
    });
  }
  function usual(st) {
    const has = id => members.has(id);
    for (const m of members.values()) {
      const h = HOME[m.id]; m.mode = 'stand'; m.spot = null; m.sit = 0; takePoms(m.g);
      if (h.roll) { m.mode = 'roll'; scene.add(m.g); continue; }
      const mine = h.station && !(m.id === 'siru' && has('chapssal')) && !(m.id === 'jeungpyeon' && has('yaksik'));
      if (mine) { const s = byPart.get(h.station); s.group.add(m.g); if (s === st) { m.mode = 'aid'; s.helper = m; if (s.aid.cheer) givePoms(m.g, s.id); } else { m.mode = 'train'; s.user = m; } continue; }
      scene.add(m.g); m.spot = [...h.at]; m.sit = h.sit ?? 0;
    }
  }
  function gather(st) {
    const list = [...members.values()].sort((a, b) => b.g.userData.h - a.g.userData.h), to = V(0, 0, 0.1).applyMatrix4(st.group.matrixWorld);
    // 먼 자리에는 키 큰 떡, 가까운 자리에는 작은 떡
    const spots = CROWD[info.part].slice(0, list.length).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    list.forEach((m, i) => { const [x, z] = spots[i % spots.length]; scene.add(m.g); m.mode = 'cheer'; m.sit = 0; m.beat = i * 0.9; m.spot = [x, z, turnToView(Math.atan2(to.x - x, to.z - z))]; if (list.length <= 8 || i % 2) givePoms(m.g, info.part); else takePoms(m.g); });
    const holder = list.find(m => m.g.userData.arms.l);
    if (!holder) return;
    if (!sign) sign = makeSign();
    takePoms(holder.g); holder.g.add(sign.group); sign.holder = holder; sign.wear(info.part); sign.group.visible = true;
    sign.group.position.set(0, holder.g.userData.h + 0.62, 0.02); sign.group.rotation.y = Math.PI / 4 - holder.spot[2];
  }
  // 고개를 카메라 쪽으로 조금 돌려서 얼굴이 보이게 한다.
  const turnToView = (a, most = 0.9) => { const d = Math.atan2(Math.sin(a - Math.PI / 4), Math.cos(a - Math.PI / 4)); return Math.PI / 4 + Math.max(-most, Math.min(most, d)); };

  const wp = V(0, 0, 0);
  // 응원: 파도타기처럼 차례로 뛰면서 팔을 흔든다
  function cheer(m) {
    const g = m.g, u = g.userData, [x, z, ry] = m.spot, up = Math.max(0, Math.sin(t * 5 - m.beat)), hop = up * 0.2 + (m.hop > 0 ? Math.sin((1 - m.hop) * Math.PI) * 0.3 : 0);
    restPose(g); g.position.set(x, 0, z); g.rotation.y = ry;
    if (u.balls) { u.balls.forEach((ball, i) => { const h = Math.max(0, Math.sin(t * 6 - i * 1.4)); ball.position.set((i - 1) * 0.42, h * 0.3, i === 1 ? 0.12 : 0); ball.rotation.y = 0; ball.userData.torso.scale.set(1.05 - h * 0.08, 0.92 + h * 0.14, 1.05 - h * 0.08); }); return; }
    g.position.y = hop; if (u.spill) u.spill.position.y = -hop / K; u.torso.scale.set(1.03 - up * 0.05, 0.96 + up * 0.08, 1.03 - up * 0.05);
    if (!u.arms.l) return;
    if (sign?.holder === m && sign.group.visible) { handsUp(g, 0.07, 0.17); sign.group.rotation.z = Math.sin(t * 5 - m.beat) * 0.08; return; }
    handsUp(g, u.half * 0.9 + 0.16, 0.06 + Math.sin(t * 10 - m.beat) * 0.05, Math.sin(t * 5 - m.beat) * 0.08);
  }
  function pose(m, dt) {
    const g = m.g, u = g.userData, b = Math.sin(t * 2.2 + m.seed);
    if (m.mode === 'train' || m.mode === 'aid') return;            // 기구가 움직인다
    if (m.mode === 'cheer') { cheer(m); return; }
    if (m.mode === 'roll') { u.balls.forEach((ball, i) => { const a = t * 0.42 - i * 0.19, x = 1.62 + Math.cos(a) * 0.62, z = 0.55 + Math.sin(a) * 1.9, hop = Math.abs(Math.sin(t * 5 - i * 0.9)); ball.position.set(x, hop * 0.26, z); ball.rotation.y = turnToView(Math.atan2(-Math.sin(a) * 0.62, Math.cos(a) * 1.9)); ball.userData.torso.scale.set(1.06 - hop * 0.08, 0.9 + hop * 0.14, 1.06 - hop * 0.08); }); m.sh.visible = false; return; }
    restPose(g);
    if (m.mode === 'steam') { // 찜기 안에서 쉰다
      const s = goods.get('sauna').seat; g.position.set(s.x, -0.1 + b * 0.012, s.z); g.rotation.y = Math.PI / 4; u.torso.scale.set(1 + b * 0.012, 1 - b * 0.016, 1 + b * 0.012);
      if (u.arms.l) { u.arms.l.rotation.set(-1.45, 0, 0.35); u.arms.r.rotation.set(-1.45, 0, -0.35); } return;
    }
    const [x, z, ry] = m.spot, jump = m.hop > 0 ? Math.sin((1 - m.hop) * Math.PI) * 0.36 : 0;
    g.position.set(x, (m.sit ?? 0) + jump, z); g.rotation.y = ry;
    const q = 1 + b * REST * 0.2 - (jump > 0 ? -jump * 0.18 : 0); u.torso.scale.set(2 - q, q, 2 - q);
    if (m.sit && u.legs) u.legs.rotation.x = -0.6;
    if (u.arms.l) { const up = m.hop > 0 ? 2.3 : 0.36 + b * 0.07; u.arms.l.rotation.z = -up; u.arms.r.rotation.z = up; }
  }

  function step(dt) {
    t += dt; stay(dt); crew.mill(dt, t);
    for (const m of [...members.values(), ssuk]) { if (m.hop > 0) m.hop = Math.max(0, m.hop - dt * 2.4); pose(m, dt); blink(m.g, t, m.seed); }
    for (const m of [...members.values(), ssuk]) if (m.pop < 1) m.g.scale.setScalar(m === ssuk ? SSUK_K : K);
    stations.forEach((s, i) => { if (s.user) restPose(s.user.g); s.act(s.user?.g ?? null, t + i * 1.3, s.user === ssuk ? SSUK_K : K, !!s.helper); if (s.step) s.step.visible = false; if (s.bar && !s.user) s.bar.rotation.set(0, 0, 0); if (s.user?.hop > 0) s.user.g.position.y += Math.sin((1 - s.user.hop) * Math.PI) * 0.12; if (s.helper) { assist(s, s.helper.g, t + i * 1.3, turnToView); if (s.aid.cheer) handsUp(s.helper.g, s.helper.g.userData.half * 0.9 + 0.16, 0.06 + Math.sin(t * 10) * 0.05, Math.sin(t * 5) * 0.08); } });
    for (const m of [...members.values(), ssuk]) if (m.mode !== 'roll') { m.g.getWorldPosition(wp); m.sh.visible = m.mode !== 'steam'; m.sh.position.set(wp.x, 0.056, wp.z); m.sh.scale.setScalar(1 / (1 + Math.max(0, wp.y) * 0.5)); }
    for (const g of goods.values()) g.tick?.(t, live);
    tree?.tick(t); stacks.tick(t);
    for (const m of [...members.values(), ssuk]) if (m.pop < 1) puff(m, dt);
  }
  // 새 자리로 옮길 때: 찜기에서 막 나온 떡처럼 작았다가 부풀어 오른다
  function puff(m, dt) {
    m.pop = Math.min(1, m.pop + dt * 2.6); const x = Math.max(0, m.pop) - 1, k = 1 + 2.4 * x * x * x + 1.4 * x * x, base = m === ssuk ? SSUK_K : K;
    m.g.visible = m.pop > 0; m.g.scale.setScalar(base * Math.max(0.05, k)); m.sh.scale.multiplyScalar(m.pop > 0 ? Math.max(0.05, k) : 0.01);
    if (m.pop < 0.5) for (const s of stations) if (s.legs && s.user === m) s.legs.visible = false;
  }

  // 놀러 온 친구. 친구가 오늘 운동한 날에만 파일을 받아서 세운다.
  let guest = null, calling = false;
  async function visit() {
    if (guest) return placeGuest(guest, info);
    if (!info.guest || calling) return;
    calling = true;
    try {
      const m = await import('./gorani.js');
      if (dead || guest) return;
      const g = m.makeGorani({ muscle: 0.4, tusk: 0.4, towel: true }), sh = shade(1.3, 1.1, 0.3); g.scale.setScalar(1.25); g.rotation.y = 0.62;
      guest = { g, sh, hop: 0, blink: m.blink }; scene.add(g, sh); visit(); invite(); if (reduced || still) { stay(0.001); draw(); }
    } catch { /* 못 받으면 카드로만 알린다 */ } finally { calling = false; }
  }
  function stay(dt) {
    if (!guest?.g.visible) return;
    const { g } = guest, u = g.userData, b = Math.sin(t * 2.1 + 0.8), wave = Math.max(0, Math.sin(t * 0.7)) ** 3;
    guest.hop = Math.max(0, guest.hop - dt * 2.4); g.position.y = 0 + (guest.hop ? Math.sin((1 - guest.hop) * Math.PI) * 0.34 : 0);
    u.torso.scale.set(1 - b * 0.012, 1 + b * 0.018, 1 - b * 0.012); u.arms.r.rotation.z = 2.45 + Math.sin(t * 9) * 0.22 * wave; u.arms.l.rotation.z = -0.34 - b * 0.06;
    guest.blink(g, t, 1.9);
  }

  // ── 놀러 온 라니 ── 기구, 쉬는 회원, 손님을 비켜서 빈 바닥에 선다.
  function invite() {
    if (!info.ranis?.length && !crew.folk.size) return;
    const busy = stations.map(s => { const turned = Math.abs(s.place.ry) > 0.1, [w, d, z = 0] = s.place.mat; return [s.place.x + (turned ? z : 0), s.place.z + (turned ? 0 : z), (turned ? d : w) / 2 + 0.25, (turned ? w : d) / 2 + 0.25]; });
    for (const g of goods.values()) if (g.hit && !g.hang && !g.center && !['rug', 'trophy', 'radio'].includes(g.id)) busy.push([g.group.position.x, g.group.position.z, Math.max(g.hit[0], g.hit[2]) / 2 + 0.35], ...(g.id === 'sauna' ? [[g.group.position.x + 0.7, g.group.position.z + 0.7, 1]] : []));
    for (const m of [...members.values(), ssuk]) if (m.mode === 'roll') busy.push([1.62, 0.55, 1.15, 2.4]); else if (m.g.parent === scene && m.spot) busy.push([m.spot[0], m.spot[1], 0.95]);
    if (ssuk.g.parent === scene) busy.push(ssuk.mode === 'steam' ? [ssuk.spot[0], ssuk.spot[1], 0.95] : [ssuk.spot[0], ssuk.spot[1]]);   // 쑥떡이 앞은 가리지 않는다
    if (tree) busy.push([-HALF + 0.86, -HALF + 0.86, 1.1]);
    if (guest?.g.visible) busy.push([guest.g.position.x, guest.g.position.z], [guest.g.position.x, guest.g.position.z, 0.95]);
    crew.gather(info.ranis ?? [], info.spots, busy, TINT[light.name] ?? '#ffffff');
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
    if (guest?.g.visible) {
      pt.copy(guest.g.position); pt.y += 0.1;
      see(hitBox(pt, 0.75, 1.25, 0.75), { kind: 'guest', id: 'guest', m: guest, top: 1.25, at: pt.clone() });
    }
    for (const m of [...members.values(), ssuk]) {
      if (m.g.userData.balls) { m.g.userData.balls.forEach(b => { b.getWorldPosition(pt); see(hitBox(pt, 0.6, 0.6, 0.6), { kind: 'member', id: m.id, m, top: 0.65, at: pt.clone() }); }); continue; }
      m.g.updateWorldMatrix(true, false); const h = m.g.userData.h; pt.set(0, h / 2, 0).applyMatrix4(m.g.matrixWorld); const s = m.g.scale.x, r = 1.0 * s; pt.y -= r * 0.5;
      see(hitBox(pt, r, r, r), { kind: m === ssuk ? 'ssuk' : 'member', id: m.id, m, top: r, at: pt.clone() });
    }
    const f = crew.near(nx, ny, half, vhalf, zoom); if (f && (!best || best.kind !== 'guest')) return { kind: 'rani', id: f.id, top: 1.35, m: f, at: V(f.at.x, 0, f.at.z) };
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
    onTap({ kind: hit.kind, id: hit.id, role: hit.m?.mode, x: Math.min(74, Math.max(26, (h.x + 1) * 50)), y: Math.min(96, Math.max(20, (1 - h.y) * 50)) });
    wake();
  }
  function goHome() { zoomTo = 1; lookTo.copy(HOMEV); homeAt = Infinity; }

  function under(nx, ny) { p2.set(nx, ny); ray.setFromCamera(p2, cam); const { origin: o, direction: d } = ray.ray, k = -o.y / d.y; return V(o.x + d.x * k, 0, o.z + d.z * k); } // 손가락 밑의 바닥
  let down = null;
  const spotOf = e => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
  const onDown = e => { if (down?.held) return; const hit = crew.folk.size ? find(...spotOf(e)) : null; down = { x: e.clientX, y: e.clientY, yaw: yawTo, moved: false, id: e.pointerId, rani: hit?.kind === 'rani' ? hit.m : null, at: spotOf(e) }; };
  // 라니를 집었을 때만 화면이 같이 밀리지 않게 한다. 다른 곳에서는 위아래로 그대로 넘어간다.
  const onTouch = e => { if (down?.rani && e.cancelable) e.preventDefault(); };
  const onMove = e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    if (down.rani) {
      if (!down.held) { if (Math.hypot(dx, e.clientY - down.y) < 7) return; if (crew.folk.get(down.rani.id) !== down.rani) { down = null; return; } down.held = true; canvas.setPointerCapture?.(e.pointerId); aim(); crew.lift(down.rani, ...down.at); }
      const [nx, ny] = spotOf(e); Object.assign(down.rani.held, { nx, ny }); wake(); return;
    }
    if (Math.abs(dx) > 8) { if (!down.moved) { down.moved = true; canvas.setPointerCapture?.(e.pointerId); } yawTo = Math.max(-0.6, Math.min(0.6, down.yaw - dx * 0.0052)); wake(); }
  };
  const onUp = e => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (d.held) { crew.mill(0, t); crew.letGo(d.rani); return; } if (d.moved) { yawTo = 0; return; } if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return; tap(...spotOf(e)); };
  const onCancel = () => { const d = down; down = null; yawTo = 0; if (d?.held) crew.letGo(d.rani, true); };
  canvas.addEventListener('touchstart', onTouch, { passive: false });
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onCancel);

  // ── 돌리기. 안 보이면 멈추고, 가만히 있을 때는 초당 30장만 그린다. ──
  let raf = 0, lastT = 0, seen = true, fast = 0;
  const wake = () => { fast = performance.now() + 900; };
  let beat = 0;
  function draw(all = true) { aim(); renderer.shadowMap.needsUpdate = all || beat++ % 2 === 0; renderer.render(scene, cam); } // 그림자는 두 번에 한 번만 다시 그린다
  function frame(ms) {
    raf = requestAnimationFrame(frame);
    if (!seen || document.hidden) { lastT = 0; return; }
    if (lastT && ms - lastT < (ms < fast || crew.moving() ? 12 : 31)) return;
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
  // 셰이더는 화면을 멈추지 않고 뒤에서 준비한다. 그동안 기록하기를 눌러도 바로 넘어간다.
  aim(); await Promise.race([renderer.compileAsync(scene, cam), rest(4000)]).catch(() => {});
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
    ranis: () => crew.spots(), bare() { for (const m of [...members.values(), ssuk]) m.g.visible = m.sh.visible = false; draw(); }, seek(s) { step(s); draw(); }, look(part, z = 2.6) { const s = byPart.get(part); look.set(s.place.x, 0.95, s.place.z); lookTo.copy(look); zoom = zoomTo = z; draw(); }, tap, settle() { zoom = zoomTo; look.copy(lookTo); yaw = yawTo; draw(); }, turn(y) { yaw = yawTo = y; draw(); }, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length }), programs: () => renderer.info.programs.map(p => [p.name, p.usedTimes, p.cacheKey]),
    stop() {
      dead = true; cancelAnimationFrame(raf); watch.disconnect(); size.disconnect();
      canvas.removeEventListener('touchstart', onTouch); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onCancel);
      scene.traverse(o => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) { m?.map?.dispose?.(); m?.dispose?.(); } });
      renderer.dispose();
    },
  };
}
