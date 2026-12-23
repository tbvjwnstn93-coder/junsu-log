// 말랑짐 앞마당에서 라니가 설 자리. 체육관 한가운데가 (0, 0)이고 x와 z로 잰다. 회원은 안에서, 라니는 마당에서 논다.
// 비스듬히 내려다보므로 화면의 좌우(u)와 앞뒤(v)로 바꿔서 생각한다. 체육관 앞 두 변의 바깥, 화면에 보이는 데까지가 마당이다.
const R = Math.SQRT2, round = v => Math.round(v * 100) / 100, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const YARD = -1;                                  // 마당은 체육관 바닥보다 한 층 낮다
export const WALL = 5.3, SIDE = 5.9, NEAR = 7.3;         // 체육관에서 떨어질 거리, 좌우 끝, 앞쪽 끝
const toUV = (x, z) => [(x - z) / R, (x + z) / R], toXZ = (u, v) => [(v + u) / R, (v - u) / R];
const FIRST = [[-5.2, 3.2], [5.2, 3.2], [-3.7, 5], [3.7, 5], [-5.3, 6.1]].map(([u, v]) => toXZ(u, v)); // 옮기기 전에 서는 자리

export const isInside = (x, z) => Math.max(x, z) < WALL - 0.25;
const legal = (x, z) => { const [u, v] = toUV(x, z); return Math.max(x, z) >= WALL && Math.abs(u) <= SIDE && v <= NEAR; };
// 앞뒤로 나란하면 앞의 라니가 뒤의 라니를 가린다. 옆으로 벌어졌거나 앞뒤로 충분히 멀어야 한다.
export const covers = ([ax, az], [bx, bz]) => Math.abs((ax - az) - (bx - bz)) < 1.35 && Math.abs((ax + az) - (bx + bz)) < 2.3;

// 원하는 자리에서 가장 가까운 빈자리. busy는 나무 같은 것 [x, z, 반지름], others는 다른 라니 [x, z]. 자리가 없으면 겹쳐 서도 마당 안에 둔다.
export function settle([x, z], busy = [], others = []) {
  const free = (a, b, tight) => legal(a, b) && busy.every(([p, q, r]) => Math.hypot(a - p, b - q) >= r) && (tight || others.every(o => !covers([a, b], o)));
  if (free(x, z)) return [round(x), round(z)];
  for (const tight of [false, true]) {
    let best = null;
    for (let u = -SIDE; u <= SIDE + 0.01; u += 0.2) for (let v = 1; v <= NEAR + 0.01; v += 0.2) {
      const [a, b] = toXZ(clamp(u, -SIDE, SIDE), Math.min(v, NEAR)).map(round), d = Math.hypot(a - x, b - z);
      if ((!best || d < best.d) && free(a, b, tight)) best = { d, at: [a, b] };
    }
    if (best) return best.at;
  }
  return FIRST[0].map(round);
}
const ok = v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
export function floorSpots(ids, moved = {}, busy = []) {
  const out = {}, taken = [];
  // 옮겨 둔 라니의 자리부터 정하고, 나머지가 빈자리를 채운다.
  for (const id of [...ids].sort((a, b) => ok(moved?.[b]) - ok(moved?.[a]))) { out[id] = settle(ok(moved?.[id]) ? moved[id] : FIRST[ids.indexOf(id) % FIRST.length], busy, taken); taken.push(out[id]); }
  return out;
}
