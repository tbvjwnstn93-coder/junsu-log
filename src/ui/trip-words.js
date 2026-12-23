import { demo } from './state.js';
import { settings, status } from '../data/store.js';
import { MEMBERS } from '../lib/gym.js';

// 주간 원정에서 이 앱만 다른 것: 대장(쑥떡이), 빈자리를 채우는 떡 회원, 말, 글꼴. 나머지는 운동하라니와 같은 파일이다.
export const FONT = 'Tteok';
export const known = () => status.value.ready && (status.value.settled || demo.value);

const PALS = ['injeolmi', 'garae', 'songpyeon'];
export const leadName = () => '쑥떡이', leadPic = 'assets/stickers/member-ssuk.webp', LEADER = '쑥떡이';
export const palName = i => MEMBERS.find(m => m.id === PALS[i % 3]).name, palPic = i => `assets/stickers/member-${PALS[i % 3]}.webp`;
export const PALS_TEXT = '떡 회원들', FIELD = '말랑짐';

// 능력의 이름과 설명. 여기 없는 것은 src/lib/trip.js의 말을 그대로 쓴다.
export const CARD_WORDS = {
  paw: { name: '떡심 단련', text: '쑥떡이의 힘이 5 늘어요' }, yelp: { name: '첫 떡메', text: '싸움의 첫 공격이 4배로 들어가요' },
  grass: { name: '찜기에서 한숨', text: '한 바퀴 돌 때마다 체력이 3 차요' }, lunch: { name: '든든한 찰밥', text: '최대 체력이 15 늘고 그만큼 차요' },
  thorn: { name: '끈적끈적 반격', text: '맞은 만큼 그대로 돌려줘요' }, crit: { name: '네 번째 떡메', text: '네 번째 공격마다 3배로 들어가요' },
  split: { name: '골고루', text: '이번 주에 운동한 부위마다 쑥떡이의 힘이 1 늘어요' },
};

// 쑥떡이의 기술에 쓰는 모양. (0, 0)이 떡메의 머리다.
const INK = '#21321a';
export const SHAPES = {
  cake(g, s, c) { const w = s * 0.5, t = s * 0.2; g.lineWidth = Math.max(1.5, s * 0.045); g.strokeStyle = INK; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-w, -t * 0.6); g.lineTo(-w, t * 0.9); g.ellipse(0, t * 0.9, w, t, 0, Math.PI, 0, true); g.lineTo(w, -t * 0.6); g.closePath(); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(33,50,26,.18)'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, -t * 0.6, w, t, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.stroke(); g.fillStyle = 'rgba(255,253,243,.9)'; for (const [x, y, r] of [[-0.25, -0.16, 0.4], [0, -0.2, -0.3], [0.24, -0.13, 0.5], [-0.08, -0.05, -0.5]]) { g.beginPath(); g.ellipse(x * s, y * s, s * 0.055, s * 0.025, r, 0, Math.PI * 2); g.fill(); } },
  ball(g, s, c) { g.beginPath(); g.arc(0, 0, s * 0.5, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = Math.max(1.5, s * 0.05); g.strokeStyle = INK; g.stroke(); g.fillStyle = 'rgba(33,50,26,.35)'; for (const [x, y] of [[-0.2, -0.1], [0.12, -0.24], [0.22, 0.12], [-0.05, 0.24], [0, 0]]) { g.beginPath(); g.arc(x * s, y * s, s * 0.04, 0, Math.PI * 2); g.fill(); } },
  mallet(g, s) {
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, s * 0.06); g.strokeStyle = INK;
    g.beginPath(); g.roundRect(s * 0.2, -s * 0.07, s * 1.05, s * 0.14, s * 0.06); g.fillStyle = '#b98352'; g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-s * 0.24, -s * 0.46, s * 0.48, s * 0.92, s * 0.12); g.fillStyle = '#e2b178'; g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-s * 0.24, s * 0.26, s * 0.48, s * 0.2, s * 0.08); g.fillStyle = '#fffdf3'; g.fill(); g.stroke();
  },
  tteok(g, s, c) { g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.36, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = Math.max(1.5, s * 0.08); g.strokeStyle = INK; g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-s * 0.16, -s * 0.13, s * 0.12, s * 0.06, -0.4, 0, Math.PI * 2); g.fill(); },
};
// 떡메치기. 큰 한 방이면 떡메가 커지고 떡이 사방으로 튄다.
export const LEAD = { name: '떡메치기', play(f, a, b, big) {
  const s = big ? 150 : 84, hit = big ? 330 : 260;
  f.add(0, hit + 170, (g, k) => { const t = Math.min(1, (k * (hit + 170)) / hit), e = t * t * t; g.translate(b.x + s * 0.95, b.y + 6); g.rotate(1.45 * (1 - e)); g.translate(-s * 0.95, 0); g.globalAlpha = Math.min(1, (1 - k) * 6, k * 10); SHAPES.mallet(g, s); });
  f.burst('tteok', b, { at: hit, n: big ? 16 : 7, size: big ? 32 : 21, col: ['#8fb56a', '#fffdf3', '#f6a6c1'], speed: big ? 190 : 100, grav: 130, dur: big ? 640 : 440 });
  f.ring({ x: b.x, y: b.y + 40 }, { at: hit, r: big ? 170 : 90, flat: 0.4, col: '#fffdf3', dur: 340 });
  f.text(big ? '쿵떡!!' : '쿵떡!', { x: b.x - 74, y: b.y - 42 }, { at: hit, size: big ? 58 : 32, dur: 480 });
  return hit;
} };
export const PAL = { name: '콩고물 뿌리기', play(f, a, b) { f.fly('puff', a, b, { n: 9, gap: 18, dur: 280, size: 15, spread: 34, from: 8, col: ['#e8c37a', '#f3dca6', '#d9ab58'], arc: 24 }); f.burst('puff', b, { at: 300, n: 9, size: 13, col: ['#e8c37a', '#f3dca6'], speed: 60 }); return 300; } };
