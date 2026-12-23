// 말랑짐 바닥에서 라니가 설 자리. 체육관 한가운데가 (0, 0)이고 x와 z로 잰다. 벽은 x와 z가 작은 쪽, 앞은 트여 있다.
export const EDGE = 4.7, BACK = -3.9, FRONT = 4.15;      // 바닥 끝, 설 수 있는 안쪽과 앞쪽 끝
const clamp = v => Math.min(FRONT, Math.max(BACK, v)), round = v => Math.round(v * 100) / 100;
const FIRST = [[0.95, 3.95], [-0.6, 3.95], [2.3, 4.1]]; // 옮기기 전에 서는 자리. 앞쪽 왼편 가장자리
// 비스듬히 내려다보므로 앞뒤로 나란하면 앞의 라니가 뒤의 라니를 가린다. 옆으로 벌어졌거나 앞뒤로 충분히 멀어야 한다.
export const covers = ([ax, az], [bx, bz]) => Math.abs((ax - az) - (bx - bz)) < 1.3 && Math.abs((ax + az) - (bx + bz)) < 2.3;

export const isOff = (x, z) => x > EDGE || z > EDGE;     // 벽 쪽으로는 떨어지지 않는다
export const edgeOf = (x, z) => [Math.min(EDGE + 0.55, Math.max(BACK, x)), Math.min(EDGE + 0.55, Math.max(BACK, z))];

// busy: 비켜야 할 것들 [x, z, 반지름] 또는 [x, z, 반너비, 반깊이]. [x, z]만 있으면 다른 라니다
const hits = (x, z, busy) => busy.some(([bx, bz, a, b]) => (a == null ? covers([x, z], [bx, bz]) : b == null ? Math.hypot(x - bx, z - bz) < a : Math.abs(x - bx) < a && Math.abs(z - bz) < b));
// 원하는 자리에서 가장 가까운 빈자리. 다 찼으면 원하는 자리에 그대로 선다.
export function settle([x, z], busy) {
  x = clamp(x); z = clamp(z);
  if (!hits(x, z, busy)) return [round(x), round(z)];
  let best = null;
  for (let i = 0; BACK + i * 0.2 <= FRONT; i++) for (let j = 0; BACK + j * 0.2 <= FRONT; j++) {
    const a = round(BACK + i * 0.2), b = round(BACK + j * 0.2);
    const d = Math.hypot(a - x, b - z);
    if ((!best || d < best.d) && !hits(a, b, busy)) best = { d, at: [a, b] };
  }
  return best?.at ?? [round(x), round(z)];
}
const ok = v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
export function floorSpots(ids, moved = {}, busy = []) {
  const out = {}, taken = [];
  ids.forEach((id, i) => { out[id] = settle(ok(moved?.[id]) ? moved[id] : FIRST[i % FIRST.length], [...busy, ...taken]); taken.push(out[id]); });
  return out;
}
