// 인터넷이 없어도 열리게 앱 파일을 기기에 담아 둔다. 기록 자체는 여기서 다루지 않는다(Firestore와 기기 저장소가 맡는다).
// VERSION과 FILES는 npm run release가 채운다. 손으로 고치지 않는다.
const VERSION = '26.12.23-eafc7';
const FILES = [
  './',
  'assets/fonts/NanumSquareRoundB.woff2',
  'assets/fonts/NanumSquareRoundEB.woff2',
  'assets/fonts/NanumSquareRoundR.woff2',
  'assets/fonts/tteok.woff2',
  'assets/friend/gorani-yell.webp',
  'assets/friend/gorani.webp',
  'assets/friend/ssuk.webp',
  'assets/gym-first.webp',
  'assets/icons/apple-180.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable.png',
  'assets/stickers/cheer.webp',
  'assets/stickers/done.webp',
  'assets/stickers/gym.webp',
  'assets/stickers/hello.webp',
  'assets/stickers/member-baekseolgi.webp',
  'assets/stickers/member-chapssal.webp',
  'assets/stickers/member-dutteop.webp',
  'assets/stickers/member-garae.webp',
  'assets/stickers/member-gyeongdan.webp',
  'assets/stickers/member-hobak.webp',
  'assets/stickers/member-injeolmi.webp',
  'assets/stickers/member-jeolpyeon.webp',
  'assets/stickers/member-jeungpyeon.webp',
  'assets/stickers/member-kkultteok.webp',
  'assets/stickers/member-mujigae.webp',
  'assets/stickers/member-siru.webp',
  'assets/stickers/member-songpyeon.webp',
  'assets/stickers/member-ssuk.webp',
  'assets/stickers/member-yaksik.webp',
  'assets/stickers/rest.webp',
  'assets/stickers/steam.webp',
  'assets/stickers/think.webp',
  'firebase-config.js',
  'manifest.webmanifest',
  'src/app.js',
  'src/data/board.js',
  'src/data/cloud.js',
  'src/data/day-writer.js',
  'src/data/demo.js',
  'src/data/friend-door.js',
  'src/data/kv.js',
  'src/data/store.js',
  'src/lib/brands.js',
  'src/lib/bundle.js',
  'src/lib/classify.js',
  'src/lib/dates.js',
  'src/lib/defaults.js',
  'src/lib/export-text.js',
  'src/lib/finish.js',
  'src/lib/friend.js',
  'src/lib/gym.js',
  'src/lib/history.js',
  'src/lib/muscles.js',
  'src/lib/records.js',
  'src/lib/search.js',
  'src/lib/sessions.js',
  'src/lib/tomato-import.js',
  'src/lib/units.js',
  'src/lib/weekly.js',
  'src/lib/workout.js',
  'src/scene/crowd.js',
  'src/scene/goods.js',
  'src/scene/gorani.js',
  'src/scene/gym-scene.js',
  'src/scene/kit.js',
  'src/scene/room.js',
  'src/scene/stations.js',
  'src/scene/tteok.js',
  'src/ui/actions.js',
  'src/ui/baked.js',
  'src/ui/bits.js',
  'src/ui/calendar.js',
  'src/ui/cardio.js',
  'src/ui/finish.js',
  'src/ui/friend-link.js',
  'src/ui/friend-words.js',
  'src/ui/friend.js',
  'src/ui/gym-tab.js',
  'src/ui/icons.js',
  'src/ui/log.js',
  'src/ui/more.js',
  'src/ui/pad.js',
  'src/ui/part-bars.js',
  'src/ui/picker.js',
  'src/ui/sheets.js',
  'src/ui/state.js',
  'src/ui/timer.js',
  'src/ui/trend.js',
  'style.css',
  'vendor/firebase.js',
  'vendor/preact.js',
  'vendor/three.js',
  'src/version.js',
];

const NAME = `junsu-log-${VERSION}`;

self.addEventListener('install', e => {
  // 반쯤 받은 버전이 남지 않게, 하나라도 못 받으면 설치를 통째로 그만둔다.
  e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('junsu-log-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// 새 버전은 기다리고 있다가, 화면에서 '바꾸기'를 누르면 들어온다.
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(NAME);
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(e.request);
  })());
});
