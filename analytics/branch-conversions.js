/* 원본과 일치한 접수만 집계한다. 한 세션이 여러 지점에 관심을 가질 수 있다. */
(function () {
  'use strict';
  const branches = ['안산', '새솔', '부천'];
  const branchKey = name => branches.find(b => String(name || '').replace(/\s/g,'').match(
    new RegExp('^(프로모터스)?'+b+'(지점|점)?$'))) || '';
  const naver = '네이버 검색광고';
  const pageSize = 10000;

  async function readPeriod(fetchRange, from, to) {
    const result = [];
    async function load(a, b) {
      const rows = await fetchRange(new Date(a).toISOString(),new Date(b).toISOString(),pageSize);
      if (!Array.isArray(rows)) throw new Error('방문 통계 응답을 확인할 수 없습니다.');
      if (rows.length >= pageSize) {
        if (b - a <= 1000) throw new Error('방문 기록이 많아 분석 기간을 줄여주세요.');
        const mid = Math.floor((a+b)/2);
        await load(mid,b);
        await load(a,mid);
      } else result.push(...rows);
    }
    await load(+from,+to);
    return result;
  }

  function clean(value) {
    return String(value || '').trim().replace(/\s+/g,' ')
      .replace(/[\w.+-]+@[\w.-]+/g,'[이메일]')
      .replace(/(?:\d[\s.-]?){7,}/g,'[번호]')
      .replace(/\d{2,3}[가-힣]\d{4}/g,'[차량]').slice(0,70);
  }

  function sessionsFor(logs, bookings) {
    const stored = new Map(bookings.filter(b=>b.id).map(b=>[String(b.id),b]));
    const seenBookings = new Set();
    const visits = new Map();
    for (const item of logs) {
      const p = item.payload || {};
      if (!p.sessionId || p.view?.startsWith?.('adm-') || ['main','general'].includes(item.actor_role)) continue;
      const type = item.event_type;
      const v = visits.get(p.sessionId) || {events:[], branch:new Set(), source:{}};
      if (!visits.has(p.sessionId)) visits.set(p.sessionId,v);
      if (type==='session_start' || (!v.source.channel && p.channel)) v.source=p;
      const id = String(p.bookingId || '');
      const booking = type==='booking_complete' && id ? stored.get(id) : null;
      if (type==='booking_complete' && id) {
        if (seenBookings.has(id)) continue;
        seenBookings.add(id);
      }
      const name = branchKey(booking?.branch || p.branch);
      if (name) v.branch.add(name);
      v.events.push({type,name,p,booking});
    }
    return [...visits.values()];
  }

  function increment(map, key) {
    map.set(key,(map.get(key) || 0)+1);
  }
  function counters() {
    return {sessions:0, interest:0, picks:0, times:0, reviews:0, calls:0, callers:0,
      maps:0, clicks:0, bookings:0, cancelled:0, kept:0, completed:0, unmatched:0};
  }
  function visitTotals(events) {
    const count = counters();
    const has = type => Number(events.some(e=>e.type===type));
    count.sessions=1;
    count.interest=has('reservation_click');
    count.picks=Number(events.some(e=>e.type==='branch_select' && e.p.context==='booking'));
    count.times=has('booking_slot');
    count.reviews=has('booking_review');
    count.callers=has('phone_call');
    for (const {type,p,booking} of events) {
      if (type==='element_click') {
        count.clicks++;
        if (p.action==='map') count.maps++;
      }
      if (type==='phone_call') count.calls++;
      if (type!=='booking_complete') continue;
      if (!booking) { count.unmatched++; continue; }
      count.bookings++;
      const status = String(booking.status || '').trim();
      if (status==='취소') count.cancelled++;
      else count.kept++;
      if (['완료','출고 완료'].includes(status)) count.completed++;
    }
    return count;
  }
  function merge(map,key,values) {
    const row = map.get(key) || counters();
    for (const field of Object.keys(row)) row[field]+=values[field];
    map.set(key,row);
  }

  function report(visits, branch, paidOnly) {
    const chosen=branchKey(branch);
    const queries=new Map(), clicks=new Map(), channels=new Map(), totals=new Map();
    for (const visit of visits) {
      const s=visit.source;
      if (paidOnly && s.channel!==naver) continue;
      if (chosen && !visit.branch.has(chosen)) continue;
      const events = chosen ? visit.events.filter(e=>e.name===chosen ||
        (!e.name && e.type==='reservation_click' && visit.branch.size===1)) : visit.events;
      const stats=visitTotals(events);
      merge(totals,'all',stats);
      merge(channels,clean(s.channel)||'경로 미확인',stats);
      const query=clean(s.searchQuery);
      if (query || s.channel===naver) merge(queries,query || '검색어 미전달',stats);
      for (const e of events) {
        if (e.type!=='element_click') continue;
        const name=clean(e.p.label) || '미분류';
        increment(clicks,(e.name ? e.name+'점 · ' : '')+name);
      }
    }
    return {...(totals.get('all') || counters()),queries,targets:clicks,channels};
  }
  function summarize(logs,bookings,branch,paidOnly) {
    return report(sessionsFor(logs,bookings),branch,paidOnly);
  }
  const api={summarize, report, sessionsFor, branches, branchKey, readPeriod, clean};
  if (typeof module!=='undefined') module.exports=api;
  else window.PMConversions=api;
})();
