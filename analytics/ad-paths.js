(function(){
  'use strict';
  const {branchKey,clean} = typeof module!=='undefined' ? require('./branch-conversions') : window.PMConversions;
  const adCode = value=>/^(?:grp|nad|cmp|nkw|ncc|key)-[a-z0-9-]{4,70}$/i.test(value) ? value : clean(value);
  const kept = v=>String(v || '').trim();
  const counts=['calls','maps','sms','inquiries','chat','email','copied','picks','times','reviews','failed','unavailable',
    'bookings','unmatched','cancelled','confirmed','runs','completed','adminSent','adminFailed','customerSent','customerFailed','pending'];
  const types={phone_call:'calls',booking_slot:'times',booking_review:'reviews',booking_failure:'failed',
    no_slots:'unavailable',inquiry_sent:'inquiries',contact_copy:'copied'};
  const actions={map:'maps',sms:'sms',chat:'chat',email:'email'};
  const errors={slot:'시간 중복',expired:'시간 경과',closed:'영업시간 외',duplicate:'기존 예약',other:'기타 접수 오류'};
  const msgType={reservation_received:'접수',reservation_confirmed:'확정',reservation_cancelled:'취소',reservation_canceled:'취소'};
  const empty=()=>Object.fromEntries(counts.map(k=>[k,0]));

  function buildIndex(context){
    const groups=new Map((context.groups||[]).map(g=>[g.id,g]));
    const ads=new Map((context.ads||[]).map(a=>[a.id,a]));
    const messages=new Map();
    for(const m of context.messages||[]){
      if(!messages.has(m.bid)) messages.set(m.bid,[]);
      messages.get(m.bid).push(m);
    }
    return {groups,ads,messages,runs:context.runs||new Map()};
  }

  function sourceInfo(s,index) {
    const group=index.groups.get(s.adGroup);
    const ad=index.ads.get(s.adId);
    return {channel:clean(s.channel),campaign:clean(group?.campaign || (/^\d+$/.test(s.campaign)?'':s.campaign)),
      group:clean(group?.name), groupId:adCode(s.adGroup), adId:adCode(s.adId),
      title:clean(ad?.groupId===s.adGroup ? ad?.title : ''),
      query:clean(s.searchQuery),keyword:clean(s.purchasedKeyword),keywordId:adCode(s.keywordId),
      match:clean(s.matchType), media:clean(s.media), rank:clean(s.rank), device:clean(s.device),
      campaignType:clean(s.campaignType),groupType:clean(s.groupType)};
  }

  function delivery(row,m){
    const who=m.audience==='admin'?'admin':'customer';
    const fail=['blocked','failed'].includes(m.state);
    const status=fail ? (m.state==='blocked'?'차단':'실패') : m.state==='sent'?'발송 처리':'처리 중';
    row[fail ? who+'Failed' : m.state==='sent' ? who+'Sent' : 'pending']+=m.n;
    const cause=m.reason==='key'?' · API 키 만료':m.reason==='template'?' · 템플릿 확인':'';
    const label=(who==='admin'?'관리자':'고객')+' '+(msgType[m.kind]||'기타')+' '+status+cause;
    row.notes.set(label,(row.notes.get(label)||0)+m.n);
  }

  function account(row,e,index){
    const {type,booking:b,p}=e;
    const metric=type==='element_click'?actions[p.action]:types[type];
    if(counts.includes(metric))row[metric]++;
    if(type==='booking_failure')row.reasons.add(errors[p.reason]||errors.other);
    if(type==='branch_select' && p.context==='booking')row.picks++;
    if(type==='phone_call' || (type==='element_click' && metric)){
      row.positions.add(clean(p.placement || p.view || '위치 미전달'));
    }
    if(type!=='booking_complete')return;
    if(!b){row.unmatched++;return;}
    row.bookings++;
    if(b.status==='취소') row.cancelled++;
    if(['확정','예약','예약확정','예약 확정'].includes(b.status))row.confirmed++;
    const run=index.runs.get(String(b.id));
    if(run)row.runs++;
    if(['완료','출고 완료'].includes(b.status)||run==='completed')row.completed++;
    for(const m of index.messages.get(String(b.id))||[])delivery(row,m);
  }

  function paths(visits,selected,paid,context={}){
    const chosen=branchKey(selected),rows=new Map(),index=buildIndex(context);
    for(const v of visits){
      if(paid && v.source.channel!=='네이버 검색광고')continue;
      const source=sourceInfo(v.source,index);
      const perBranch=new Map();
      for(const e of v.events){
        if(chosen && e.name!==chosen)continue;
        const explicit=e.name || '미지정';
        if(!e.name && !types[e.type] && !actions[e.p.action] && e.type!=='booking_complete')continue;
        if(!perBranch.has(explicit))perBranch.set(explicit,[]);
        perBranch.get(explicit).push(e);
      }
      if(!perBranch.size && !chosen)perBranch.set('미지정',[]);
      for(const [branch,events] of perBranch){
        const key=JSON.stringify([branch,source]);
        if(!rows.has(key))rows.set(key,{...source,branch,...empty(),sessions:0,callVisits:0,stopped:0,
          notes:new Map(),reasons:new Set(),positions:new Set(),cross:0,dates:new Set(),also:new Set(),noAction:0});
        const row=rows.get(key);
        row.sessions++;
        if(events.some(e=>e.type==='phone_call'))row.callVisits++;
        if(!events.length)row.noAction++;
        if(v.branch.size>1){
          row.cross++;
          for(const other of v.branch)if(other!==branch)row.also.add(other+'점');
        }
        if(events.some(e=>e.type==='booking_slot')&&!events.some(e=>e.booking))row.stopped++;
        for(const e of events){
          account(row,e,index);
          if(e.p.statDay)row.dates.add(e.p.statDay);
        }
      }
    }
    return [...rows.values()].sort((a,b)=>b.bookings-a.bookings || b.calls-a.calls || b.sessions-a.sessions);
  }

  function pathHtml(row,esc){
    const r=row;
    const name=r.branch==='미지정'?'지점 미지정':r.branch+'점';
    const query=r.query||'미전달',kw=r.keyword||'미전달';
    const text=items=>esc(items.filter(Boolean).join(' · '));
    const tags=[['전화 클릭',r.calls],['접수',r.bookings],['취소',r.cancelled],['지도',r.maps],
      ['문자 열기',r.sms],['문의 전송',r.inquiries],['채팅 열기',r.chat],['메일 열기',r.email],['번호 복사',r.copied],
      ['접수 오류',r.failed],['알림 실패·차단',r.adminFailed+r.customerFailed]];
    const total=tags.filter(([,v])=>v).map(([label,n])=>label+' '+n).join(' · ')||
      (r.noAction?'지점 행동 없음':'지점 탐색');
    const notes=[...r.notes].map(([key,n])=>key+' '+n+'건');
    return `<details><summary><b>${esc(name)} · ${esc(total)}</b>
      <span>검색어 ${esc(query)} / 등록 키워드 ${esc(kw)}</span>
      <span>${text([r.campaign||r.channel,r.group||r.groupId||'그룹 미전달',r.title||r.adId||'소재 미전달'])}</span></summary>
      <p>${text([r.groupId,r.adId,r.keywordId,r.media&&'매체 '+r.media,r.match&&'매치 '+r.match,
        r.rank&&'노출 '+r.rank+'위',r.device,r.campaignType&&'캠페인 유형 '+r.campaignType,r.groupType&&'그룹 유형 '+r.groupType])}</p>
      ${r.also.size?'<p>같이 살펴본 지점 · '+text([...r.also])+'</p>':''}
      <p>관련 방문 ${r.sessions} · 여러 지점 탐색 ${r.cross} · 전화 클릭 방문 ${r.callVisits}
        ${r.positions.size?' · '+text([...r.positions]):''}</p>
      <p>지점 선택 ${r.picks} · 시간 선택 ${r.times} · 내용 확인 ${r.reviews} · 빈 시간 없음 ${r.unavailable}
       · 시간 선택 후 해당 지점 미접수 방문 ${r.stopped} ${text([...r.reasons])}</p>
      <p>접수 ${r.bookings} · 현재 확정 ${r.confirmed} · 취소 ${r.cancelled} · 작업 기록 ${r.runs}
         · 정비 완료 ${r.completed} · 원본 미확인 ${r.unmatched}</p>
      ${notes.length?'<p>'+text(notes)+'</p>':''}
      ${r.dates.size?'<p>활동일 '+text([...r.dates].sort())+'</p>':''}</details>`;
  }

  function summary(rows,context){
    const total=k=>rows.reduce((sum,r)=>sum+r[k],0);
    const ack=context.messages==null ? '알림 상태 조회 불가' :
      `관리자 발송 처리 ${total('adminSent')} · 실패·차단 ${total('adminFailed')} / 고객 발송 처리 ${total('customerSent')} · 실패·차단 ${total('customerFailed')} / 처리 중 ${total('pending')}`;
    const alerts=new Map();
    for(const row of rows)for(const [k,n] of row.notes)if(/실패|차단/.test(k))alerts.set(k,(alerts.get(k)||0)+n);
    return `<p>문자 앱 열기 ${total('sms')} · 사이트 문의 전송 ${total('inquiries')} · 전화번호 복사 ${total('copied')} · 예약 오류 ${total('failed')}</p>
       <p>${ack}</p>${alerts.size?'<p class="pm-path-warning">'+[...alerts].map(([k,n])=>k+' '+n+'건').join(' / ')+'</p>':''}`;
  }

  function mount(root,visits,selected,paid,context,esc){
    const rows=paths(visits,selected,paid,context);
    root.innerHTML=`<h3>광고·키워드별 지점 연결</h3>${summary(rows,context)}
      <p>같은 방문에서 누른 지점과 예약 원본을 기준으로 구분합니다. 한 방문이 여러 줄에 포함될 수 있습니다.
      문자 앱 열기와 서버 알림 처리 건수는 실제 수신을 보장하지 않습니다. 알림은 선택 기간 접수 건의 현재 상태입니다.</p>
      <label>광고·검색어·지점 찾기<input type="search" data-path-search autocomplete="off" placeholder="광고 그룹, 소재 ID, 검색어, 등록 키워드"></label>
      <select data-path-kind aria-label="행동 필터"><option value="">모든 지점 행동</option>
      <option value="calls">전화 클릭</option><option value="bookings">예약 접수</option><option value="cancelled">예약 취소</option>
      <option value="maps">지도·플레이스</option><option value="sms">문자 앱 열기</option><option value="inquiries">문의 전송</option>
      <option value="alerts">알림 실패·차단</option><option value="failed">예약 오류</option>
      <option value="stopped">시간 선택 후 미접수</option><option value="cross">여러 지점 탐색</option>
      <option value="noAction">지점 행동 없음</option><option value="copied">번호 복사</option>
      <option value="completed">정비 완료</option><option value="unavailable">선택 가능한 시간 없음</option></select>
      <p data-path-count aria-live="polite"></p><div data-path-list></div><button type="button" hidden>다음 20개 보기</button>`;
    const find=s=>root.querySelector(s),search=find('input'),kind=find('select'),more=find('button');
    let limit=20;
    function filter(){
      const q=search.value.trim().toLowerCase(),type=kind.value;
      const result=rows.filter(r=>[r.branch+'점',r.query,r.keyword,r.title,r.adId,r.group,r.groupId,r.campaign,r.keywordId,r.channel]
        .join(' ').toLowerCase().includes(q) && (!type||(type==='alerts'?r.adminFailed+r.customerFailed:r[type])));
      find('[data-path-count]').textContent=result.length?'조건에 맞는 경로 '+result.length+'개':'해당하는 지점 행동이 없습니다.';
      find('[data-path-list]').innerHTML=result.slice(0,limit).map(r=>pathHtml(r,esc)).join('');
      more.hidden=result.length<=limit;
    }
    search.oninput=kind.onchange=()=>{limit=20;filter();};
    more.onclick=()=>{limit+=20;filter();};
    filter();
  }

  if(typeof module!=='undefined')module.exports={paths};
  else window.PMAdPaths={mount};
})();
