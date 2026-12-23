import { conflicts, settings, status } from '../data/store.js';
import { isClosed, sessions } from '../lib/sessions.js';
import { minute, today, user } from './state.js';

export const W = {
  prefix: 'junsu-log', host: true, beat: minute,
  settled() {
    const s = status.value;
    return !!(s.friendReady && s.ready && s.online && !s.unsynced && !s.pending && !s.queued
      && !s.error && !s.writeError && !Object.keys(conflicts.value).length);
  },
  pic: 'gorani', picBoth: 'gorani-yell', picMe: 'ssuk',
  cheerIn: '당근', cheerOut: '떡', cheerInSub: '먹고 힘내라니',
  visitIn: () => `${settings.value.gymName}에 놀러 왔어요`, visitOut: () => '쑥떡이가 친구 밭에 놀러 갔어요',
  nick: () => user.value?.displayName?.trim() || '떡', rowSub: '운동하라니를 쓰는 친구와 소식 주고받기',
  loginWhy: '소식 게시판이 친구 앱 쪽에 있어서 Google 로그인을 한 번 더 해요. 내 운동 기록은 옮겨지지 않아요.',
  inviteText: '준수 로그랑 운동하라니 이어서 같이 운동 소식 주고받자. 운동하라니의 더보기, 친구와 잇기에서 번호를 넣으라니.', inviteHow: '친구가 운동하라니의 더보기, 친구와 잇기에서 넣으면 돼요.',
  overItems(day, date, posted, now) { return posted ? day.items : sessions(day).filter(s => isClosed(s, date, today.value, now)).flatMap(s => s.items); },
};
