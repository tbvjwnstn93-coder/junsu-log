import { MATCHES } from '../lib/tteok.js';

// 떡을 던지는 연출과 떡 궁합 열두 가지. a는 쑥떡이, b는 보스, w와 h는 화면 크기.
export const TASTE_COLOR = { 가슴: '#f283ab', 등: '#86ad5e', 어깨: '#f6bf45', 하체: '#9b7fd6', 둔근: '#c58fe0', 이두: '#f39a5b', 삼두: '#d9604f', 복근: '#6fb3e6', 유산소: '#6dcfb8' };
const MOTIF = { hit: 'bang', heal: 'leaf', up: 'star', stun: 'z', burn: 'drop', front: 'streak', first: 'spark', soft: 'shield', wake: 'spark' };
const team = f => ({ x: f.w * 0.34, y: f.h * 0.78 });

export function throwCake(f, part, work, a, b) {
  const c = TASTE_COLOR[part], kind = Object.keys(MOTIF).find(k => work[k]) ?? 'hit', to = ['heal', 'up', 'front', 'first', 'wake'].includes(kind) ? team(f) : b;
  f.fly('cake', a, { x: to.x, y: to.y - 10 }, { dur: 460, arc: 120, spin: 1, size: 74, col: c });
  f.burst('cake', to, { at: 460, n: 8, size: 20, col: c, speed: 110, grav: 130 });
  f.burst(MOTIF[kind], to, { at: 470, n: kind === 'stun' ? 5 : 11, size: kind === 'hit' ? 34 : 26, col: [c, '#fffdf3'], speed: 100, grav: kind === 'heal' ? -70 : 10, dur: 620 });
  f.ring(to, { at: 460, r: 110, col: c, w: 12 });
  return { hit: 460, end: 900 };
}

const crumbs = (f, b, at, cols, n = 26) => f.burst('cake', b, { at, n, size: 30, col: cols, speed: 220, grav: 170, dur: 760 });
const PLAY = {
  storm(f, a, b, c) { for (let i = 0; i < 5; i++) f.fly('puff', { x: -40, y: f.h * (0.25 + i * 0.12) }, { x: f.w + 60, y: f.h * (0.16 + i * 0.1) }, { at: i * 60, n: 22, gap: 26, dur: 520, size: 26, from: 26, spread: 40, col: ['#f3dca6', '#e8c37a', '#f6bf45'], arc: 40 }); f.fly('cake', { x: -60, y: f.h * 0.5 }, b, { at: 260, n: 5, gap: 110, dur: 420, spin: 2, size: 60, col: c, arc: 60 }); return 900; },
  push(f, a, b, c) { f.fly('cake', { x: -150, y: b.y + 20 }, { x: b.x - 40, y: b.y + 10 }, { at: 200, dur: 620, size: 250, col: c[0], ease: k => k * k * k }); f.fly('cake', { x: -330, y: b.y + 40 }, { x: b.x - 150, y: b.y + 30 }, { at: 230, dur: 620, size: 230, col: c[1], ease: k => k * k * k }); f.fly('streak', { x: -40, y: b.y }, b, { at: 420, n: 14, gap: 18, dur: 260, size: 120, spread: 90, from: 90, face: true, col: '#fff' }); return 820; },
  pull(f, a, b) { f.beam(a, b, { at: 120, dur: 980, w: 64, col: '#e8c37a', core: '#fff6df', wave: -70 }); f.fly('puff', a, b, { at: 200, n: 30, gap: 22, dur: 300, size: 16, spread: 50, col: ['#e8c37a', '#d9ab58'] }); for (let i = 0; i < 3; i++) f.ring(b, { at: 420 + i * 170, r: 90 + i * 30, col: '#e8c37a' }); return 940; },
  thud(f, a, b, c) { [0, 260, 520].forEach((t, i) => { f.fly('mallet', { x: b.x + 10, y: -120 }, { x: b.x, y: b.y - 10 }, { at: 120 + t, dur: 240, size: 120 + i * 40, ease: k => k * k * k, col: '#fff' }); f.ring({ x: b.x, y: b.y + 80 }, { at: 360 + t, r: 130 + i * 60, flat: 0.35, col: c[i % 2], w: 16 }); f.burst('cake', b, { at: 360 + t, n: 9, size: 26, col: c, speed: 150, grav: 150 }); f.shake(360 + t, 6 + i * 4, 200); }); return 880; },
  dash(f, a, b, c) { for (let i = 0; i < 9; i++) f.fly('ball', { x: -40 - i * 10, y: f.h * 0.86 }, { x: f.w + 60, y: f.h * (0.2 + (i % 3) * 0.16) }, { at: i * 85, dur: 560, size: 58, spin: 3, arc: i % 2 ? 90 : 20, tail: 4, col: ['#fffdf3', ...c][i % 3] }); return 780; },
  arm(f, a, b) { for (let i = 0; i < 6; i++) { f.add(120 + i * 110, 200, (g, k) => { g.translate(b.x, b.y); g.rotate((i % 2 ? 1 : -1) * (1.25 - k * 1.1)); g.fillStyle = '#fffdf3'; g.strokeStyle = '#21321a'; g.lineWidth = 4; g.beginPath(); g.roundRect(-24, -190, 48, 240, 24); g.fill(); g.stroke(); }); f.burst('bang', b, { at: 240 + i * 110, n: 2, size: 58, col: ['#f39a5b', '#d9604f'], speed: 50, grav: 0, dur: 240 }); } return 850; },
  bloom(f, a, b, c) { for (let i = 0; i < 6; i++) f.add(120 + i * 60, 900 - i * 60, (g, k) => { const t = (i / 6) * Math.PI * 2, r = 92 * Math.min(1, k * 3); g.globalAlpha = Math.min(1, (1 - k) * 4); g.translate(b.x + Math.cos(t) * r, b.y + Math.sin(t) * r); g.rotate(t + Math.PI / 2); g.scale(1, 1.7); g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fillStyle = i % 2 ? c[0] : c[1]; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fffdf3'; g.stroke(); }); f.rain('leaf', { dur: 1200, n: 40, size: 24, col: [...c, '#fffdf3'], slant: 90, fall: 700 }); return 860; },
  wall(f, a, b, c) { for (let i = 0; i < 7; i++) f.fly('cake', { x: f.w * 0.3, y: -80 }, { x: f.w * 0.3, y: f.h * 0.9 - i * 42 }, { at: i * 80, dur: 1000 - i * 80, size: 150, col: [c[0], '#93323f', c[1], '#fffdf3'][i % 4], ease: k => Math.min(1, k * 4) ** 2 }); f.fly('shield', team(f), team(f), { at: 640, dur: 420, size: 190, col: c[1], grow: 1.3 }); return 900; },
  core(f, a, b) { for (let i = 0; i < 9; i++) f.fly('cake', { x: b.x + ((i % 3) - 1) * 74, y: -70 }, { x: b.x + ((i % 3) - 1) * 74, y: b.y + 80 - Math.floor(i / 3) * 52 }, { at: 80 + i * 70, dur: 860 - i * 50, size: 92, col: '#fffdf3', ease: k => Math.min(1, k * 3.4) ** 2 }); f.fly('z', b, { x: b.x + 40, y: b.y - 90 }, { at: 700, n: 3, gap: 120, dur: 600, size: 40, col: '#c9b8ff' }); return 820; },
  cool(f, a, b, c) { for (let i = 0; i < 4; i++) f.beam({ x: -30, y: f.h * (0.5 + i * 0.12) }, { x: f.w + 30, y: f.h * (0.42 + i * 0.12) }, { at: i * 90, dur: 900, w: 20, col: '#a9ecdc', core: '#ffffff', wave: i % 2 ? 60 : -60 }); f.burst('leaf', team(f), { at: 420, n: 26, size: 28, col: [c[1], '#d9fff5', '#86ad5e'], speed: 170, grav: -120, dur: 900 }); f.ring(team(f), { at: 560, r: 170, col: '#d9fff5', w: 20 }); return 640; },
  tower(f, a, b, c) { for (let i = 0; i < 8; i++) { f.fly('cake', { x: b.x - 10, y: -90 }, { x: b.x + (i % 2 ? 5 : -5), y: b.y + 100 - i * 34 }, { at: i * 90, dur: 1120 - i * 90, size: 150 - i * 11, col: [...c, '#fffdf3'][i % 3], ease: k => Math.min(1, k * 5) ** 2 }); f.shake(i * 90 + 200, 3, 90); } return 1000; },
  shine(f, a, b) { const C = ['#f283ab', '#f6bf45', '#86ad5e', '#6fb3e6', '#9b7fd6']; C.forEach((c, i) => f.add(i * 70, 1000, (g, k) => { g.globalAlpha = Math.min(1, (1 - k) * 4); g.lineWidth = 20; g.strokeStyle = c; g.lineCap = 'round'; g.beginPath(); g.arc(f.w / 2, f.h * 0.86, f.w * 0.62 - i * 21, Math.PI, Math.PI * (1 + Math.min(1, k * 2.4))); g.stroke(); })); f.rays(team(f), { at: 520, dur: 620, col: '#ffe48a', n: 12 }); f.burst('spark', team(f), { at: 600, n: 26, size: 34, col: [...C, '#fff'], speed: 200, grav: 0, glow: true, dur: 760 }); return 700; },
};
export function playMatch(f, id, a, b) {
  const m = MATCHES.find(x => x.id === id), c = m.of.map(p => TASTE_COLOR[p]);
  f.tint('#1d2a17', { dur: 1650, a: 0.68 });
  const hit = PLAY[id](f, a, b, c), main = m.hit || m.stun ? b : team(f);
  f.flash({ at: hit, dur: 240 }); f.shake(hit, 12, 460); f.ring(main, { at: hit, r: 220, w: 24, col: c[0], dur: 560 }); f.ring(main, { at: hit + 90, r: 280, w: 18, col: c[1], dur: 560 }); crumbs(f, main, hit, [...c, '#fffdf3']);
  return { hit, end: hit + 700 };
}
