const test = require('node:test');
const assert = require('node:assert/strict');
const { summarize, readPeriod, clean } = require('../analytics/branch-conversions.js');

function event(sessionId, event_type, branch, extra = {}) {
  return {event_type, visitor_key:'same', payload:{sessionId,branch,...extra}};
}
const logs = [
  event('a','session_start',null,{channel:'네이버 검색광고',searchQuery:'안산정비'}),
  event('a','reservation_click'),
  event('a','branch_select','프로모터스 안산점',{context:'booking'}),
  event('a','phone_call','새솔'),
  event('a','booking_complete','안산',{bookingId:'x'}),
  event('a','booking_complete','안산',{bookingId:'x'}),
  event('b','session_start',null,{channel:'직접 접속'}),
  event('b','booking_complete','부천',{bookingId:'y'}),
  event('b','booking_complete','부천',{bookingId:'unmatched'}),
  event('b','element_click',null,{label:'<img src=x onerror=alert(1)>'})
];
const bookings = [
  {id:'x',branch:'프로모터스 안산점',status:'취소'},
  {id:'y',branch:'부천점',status:'완료'}
];
test('한 방문자가 여러 지점과 채널을 이용해도 클릭과 접수를 섞지 않는다', () => {
  const a = summarize(logs, bookings, '안산', true);
  assert.equal(a.sessions,1);
  assert.equal(a.calls,0);
  assert.equal(a.bookings,1);
  assert.equal(a.cancelled,1);
  assert.equal(a.kept,0);
  assert.equal(summarize(logs,bookings,'새솔',true).calls,1);
  assert.equal(summarize(logs,bookings,'새솔',true).bookings,0);
  assert.equal(summarize(logs,bookings,'부천',true).sessions,0);
});
test('실제 취소와 완료, 원본 미확인 및 중복 접수를 구분한다', () => {
  const all = summarize(logs,bookings,'전체',false);
  assert.equal(all.sessions,2);
  assert.equal(all.bookings,2);
  assert.equal(all.kept,1);
  assert.equal(all.unmatched,1);
  assert.equal(all.completed,1);
  assert.equal(all.clicks,1);
});

test('조회 한도에 도달하면 앞뒤 구간을 손실 없이 나눠 읽는다',async()=>{
  const from = new Date('2026-12-01T00:00:00+09:00');
  const rows = Array.from({length:10005},(_,i)=>+from+i);
  const result = await readPeriod(async (a,b,limit)=>rows.filter(t=>t>=Date.parse(a) && t<Date.parse(b))
    .reverse().slice(0,limit),from,new Date(+from+10006));
  assert.deepEqual(result,rows.reverse());
});

test('차량번호, 이메일, 연락처는 클릭명이나 검색어에 표시하지 않는다',()=>{
  assert.equal(clean('123가4567 a@example.com 010-0000-0000'),'[차량] [이메일] [번호]');
});
