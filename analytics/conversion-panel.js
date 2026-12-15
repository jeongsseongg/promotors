(function () {
  'use strict';
  const {report, sessionsFor, branchKey, branches} = window.PMConversions;
  let paid = true;
  const number = n => n.toLocaleString('ko-KR');
  function figures(items) {
    return '<dl>'+items.map(([name,n,unit])=>`<div><dt>${name}</dt><dd>${number(n)}${unit}</dd></div>`).join('')+'</dl>';
  }

  function branchCard(name, counts) {
    const c = counts;
    return `<article class="settings-card"><h3>${name}점</h3>
      <p>관련 방문 ${number(c.sessions)}회 · 전화 클릭 방문 ${number(c.callers)}회</p>
      ${figures([['전화 클릭',c.calls,'회'],['지도·플레이스',c.maps,'회'],['예약 접수',c.bookings,'건'],
        ['취소',c.cancelled,'건'],['취소 제외',c.kept,'건'],['그중 정비 완료',c.completed,'건']])}
      </article>`;
  }

  function list(title, map, esc, clicks=false) {
    const entries = [...map].sort((a,b)=>clicks ? b[1]-a[1] : b[1].sessions-a[1].sessions);
    const row = ([key,c]) => `<li><strong>${esc(key)}</strong><span>${clicks ? number(c)+'회'
      : `방문 ${number(c.sessions)} · 전화 클릭 ${number(c.calls)} · 접수 ${number(c.bookings)} · 취소 ${number(c.cancelled)}`}</span></li>`;
    const more = entries.length>8 ? `<details><summary>나머지 ${number(entries.length-8)}개 보기</summary>
      <ul>${entries.slice(8).map(row).join('')}</ul></details>` : '';
    return `<section class="settings-card"><h3>${title}</h3>${entries.length
      ? '<ul>'+entries.slice(0,8).map(row).join('')+'</ul>'+more
      : '<p>선택한 조건에서 확인된 기록이 없습니다.</p>'}</section>`;
  }

  function mount(root,logs,bookings,selected,esc,context={}) {
    const visits = sessionsFor(logs,bookings);
    const key = branchKey(selected);
    function draw() {
      const c = report(visits,key,paid);
      const cards = (key ? [key] : branches).map(name=>branchCard(name,report(visits,name,paid)));
      const missing = c.unmatched ? `원본 미확인 ${number(c.unmatched)}건은 접수에서 제외했습니다.` : '';
      root.innerHTML = `<div class="pm-conversions">
        <section class="settings-card"><div class="pm-sources" role="group" aria-label="유입 구분">
          <button type="button" data-paid="1" aria-pressed="${paid}">네이버 검색광고</button>
          <button type="button" data-paid="0" aria-pressed="${!paid}">전체 유입</button></div>
          <h3>${key ? key+'점' : '전체 지점'} · ${paid ? '네이버 검색광고' : '전체 유입'}</h3>
          ${figures([['방문',c.sessions,'회'],['사이트 클릭',c.clicks,'회'],['전화 클릭',c.calls,'회'],
            ['예약 접수',c.bookings,'건'],['취소',c.cancelled,'건'],['취소 제외',c.kept,'건']])}
          <p>사이트 방문 기록 기준입니다. 전화 클릭은 통화 연결 여부를 알 수 없습니다.
          예약은 접수 기록과 예약 번호가 일치한 건만 현재 상태로 표시합니다. ${missing}</p></section>
        <div class="pm-branch-cards">${cards.join('')}</div>
        <section class="settings-card pm-paths"></section>
        <section class="settings-card"><h3>예약 단계별 방문</h3>
          ${figures([['예약 클릭',c.interest,'회'],['지점 선택',c.picks,'회'],['시간 선택',c.times,'회'],['내용 확인',c.reviews,'회']])}
          <p>단계마다 한 방문을 한 번 셉니다. 여러 지점을 이용한 방문은 각 지점에 포함되며 지점 미확인 활동은 전체에서 확인할 수 있습니다.
          지점·시간 선택과 내용 확인, 지도 클릭은 추적 추가 이후부터 집계됩니다.</p></section>
        ${list('유입 경로',c.channels,esc)}${list('유입 검색어',c.queries,esc)}
        ${list('사이트에서 누른 항목',c.targets,esc,true)}</div>`;
      window.PMAdPaths.mount(root.querySelector('.pm-paths'),visits,key,paid,context,esc);
      root.querySelectorAll('[data-paid]').forEach(button=>button.onclick=()=>{
        paid=button.dataset.paid==='1';
        draw();
        root.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      });
    }
    draw();
  }
  window.PMConversionPanel={mount};
})();
