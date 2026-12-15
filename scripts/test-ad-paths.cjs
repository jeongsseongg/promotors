const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {PGlite} = require('@electric-sql/pglite');
const {sessionsFor} = require('../analytics/branch-conversions');
const {paths} = require('../analytics/ad-paths');
const entry={channel:'네이버 검색광고',searchQuery:'엔진오일볼보',purchasedKeyword:'볼보엔진오일',
  adId:'nad-a001-01-000000551511330',adGroup:'grp-a001-01-000000070095914'};
const event=(sessionId,event_type,branch,p={})=>({event_type,payload:{sessionId,branch,...p}});
const logs=[
  event('a','session_start','',entry),event('a','phone_call','새솔'),event('a','phone_call','새솔'),
  event('a','booking_slot','부천'),event('a','booking_complete','부천',{bookingId:'x'}),
  event('a','booking_complete','부천',{bookingId:'x'}),
  event('b','session_start','',{...entry,purchasedKeyword:''}),
  event('b','element_click','부천',{action:'sms'}),event('b','booking_failure','부천',{reason:'slot'}),
  event('c','session_start','',{channel:'직접 접속'}),event('c','phone_call','안산')
];
const visits=sessionsFor(logs,[{id:'x',branch:'안산',status:'취소'}]);
const messages=[{bid:'x',audience:'admin',state:'failed',n:4,reason:'key',kind:'reservation_received'}];
test('광고 계정 조회는 개발자 확인 후 그룹과 동일 소재의 제목만 매칭한다',async()=>{
  const {onRequest}=await import('../functions/api/naver-ads.js');
  const original=global.fetch;
  const json=body=>new Response(JSON.stringify(body));
  global.fetch=async url=>{
    const u=new URL(url);
    if(u.pathname.endsWith('pm_activity_read_v2'))return json([]);
    if(u.pathname==='/ncc/campaigns')return json([{nccCampaignId:'cmp-1',name:'캠페인'}]);
    if(u.pathname==='/ncc/adgroups')return json([{nccCampaignId:'cmp-1',nccAdgroupId:entry.adGroup,name:'수입차'}]);
    if(u.pathname==='/ncc/ads'&&u.searchParams.get('nccAdgroupId')===entry.adGroup)
      return json([{nccAdId:entry.adId,ad:{headline:'정비 예약'},private:'비공개'}]);
    return json([]);
  };
  try{
    const url='https://www.promotors.kr/api/naver-ads?directory=1';
    const env={NAVER_SEARCHADS_API_KEY:'fixture',NAVER_SEARCHADS_SECRET_KEY:'fixture',NAVER_SEARCHADS_CUSTOMER_ID:'fixture'};
    assert.equal((await onRequest({env,request:new Request(url)})).status,401);
    const response=await onRequest({env,request:new Request(url,{headers:{Authorization:'Bearer fixture'}})});
    const directory=await response.json();
    const r=paths(visits,'새솔',true,directory)[0];
    assert.deepEqual([r.campaign,r.group,r.title],['캠페인','수입차','정비 예약']);
    assert.ok(!JSON.stringify(directory).includes('비공개'));
  } finally {global.fetch=original;}
});
test('광고 검색어와 등록 키워드, 지점, 중복 클릭, 예약 원본과 메시지를 분리한다',()=>{
  const allPaths=paths(visits,'',true,{messages});
  const rows=allPaths.filter(r=>r.calls||r.sms||r.bookings);
  assert.deepEqual(allPaths.filter(r=>r.branch==='부천').map(r=>[r.keyword,r.times,r.stopped,r.sms,r.failed]).sort(),
    [['볼보엔진오일',1,1,0,0],['',0,0,1,1]].sort());
  assert.equal(allPaths.length,4);
  assert.equal(rows.length,3);
  const call=rows.find(r=>r.calls);
  assert.equal(call.calls,2);
  assert.equal(call.sessions,1);
  assert.equal(call.branch,'새솔');
  assert.equal(call.query,'엔진오일볼보');
  assert.equal(call.keyword,'볼보엔진오일');
  assert.equal(call.adId,entry.adId);
  const booked=rows.find(r=>r.bookings);
  assert.equal(booked.branch,'안산');
  assert.equal(booked.cancelled,1);
  assert.equal(booked.adminFailed,4);
  assert.equal(booked.customerFailed,0);
  assert.equal(paths(visits,'부천',true,{messages}).find(r=>r.sms).keyword,'');
  assert.equal(paths(visits,'안산',false,{messages}).length,2);
});
test('알림 조회는 개발자만 가능하고 대상 기간 예약의 집계 이외 개인정보를 반환하지 않는다',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;
      create table pm_sessions(login_id text,token_hash text,expires_at timestamptz);
      create table pm_accounts(login_id text,active boolean,profile jsonb);
      create function pm_token_hash(text) returns text language sql as 'select $1';
      create table site_logs(event_type text,created_at timestamptz,payload jsonb);
      create table pm_notification_queue(booking_id text,recipient_role text,event_type text,status text,
        error_message text,created_at timestamptz,recipient_phone text);
      insert into pm_accounts values ('one',true,'{"developer":true}'),('two',true,'{}');
      insert into pm_sessions values ('one','ok',now()+interval '1 day'),('two','regular',now()+interval '1 day');
      insert into site_logs values ('booking_complete',now(),'{"bookingId":"x"}');
      insert into pm_notification_queue select b,'admin','reservation_received','failed','ExpiredApiKey:private',now(),'private'
        from (values ('x'),('x'),('unrelated')) v(b);`);
    await db.exec(readFileSync(require.resolve('../supabase/migrations/20261215071000_conversion_messages.sql'),'utf8'));
    await db.exec('set role anon');
    const run=token=>db.query("select pm_conversion_messages_v1($1,now()-interval '1 day',now()) as data",[token]);
    await assert.rejects(run('regular'),/DEVELOPER_REQUIRED/);
    await assert.rejects(run('bad'),/DEVELOPER_REQUIRED/);
    assert.deepEqual((await run('ok')).rows[0].data,[{...messages[0],n:2}]);
  } finally {await db.close();}
});
