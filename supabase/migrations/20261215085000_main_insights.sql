begin;
create schema pm_insight_store;
revoke all on schema pm_insight_store from public, anon, authenticated;
-- Keep only daily anonymous cohorts. A missing visit in a later read cannot erase the history.
create table pm_insight_store.words(
  d date not null, word text not null, kw text not null, grp text not null, ad text not null,
  n bigint not null, slices jsonb not null, primary key(d,word,kw,grp,ad)
);
alter table pm_insight_store.words enable row level security;
revoke all on pm_insight_store.words from public,anon,authenticated;

create function pm_insight_store.term(value text) returns text
language sql immutable set search_path='' as $$
  select regexp_replace(regexp_replace(regexp_replace(
    left(trim(coalesce(value,'')),100),
    '[[:alnum:]._%+-]+@[[:alnum:].-]+','[이메일]','g'),
    '([0-9][^가-힣A-Za-z0-9]{0,3}){7,}|[0-9]{2,3}[[:space:]]*[가-힣][[:space:]]*[0-9]{4}',
    '[번호]','g'),'[[:cntrl:]]',' ','g');
$$;

create function pm_insight_store.refresh_words() returns void
language sql set search_path='' as $$
with base as (
  select (created_at at time zone 'Asia/Seoul')::date d,
    payload p,payload->>'sessionId' s,event_type ev
  from public.site_logs
  where created_at<=now() and coalesce(actor_role,'') not in ('main','general','developer')
    and nullif(payload->>'sessionId','') is not null
    and event_type in ('session_start','reservation_click','phone_call','booking_complete')
    and coalesce(payload->>'view','') not like 'adm-%'
), starts as (
  select d,s,p,trim(coalesce(p->>'searchQuery','')) q,
    trim(coalesce(p->>'purchasedKeyword','')) k
  from base where ev='session_start' and p->>'channel'='네이버 검색광고'
), saved as (
  select j->>'id' bid,j->>'branch' office,j->>'status' st
  from public.site_data d cross join lateral jsonb_array_elements(d.payload) j
  where data_key='pm-bookings'
), matched as (
  select s,ev,regexp_replace(p->>'phone','[^0-9]','','g') digits,
    case when ev='booking_complete' then office else p->>'branch' end nm,bid,st
  from base left join saved on ev='booking_complete' and p->>'bookingId'=bid
  where ev in ('reservation_click','phone_call','booking_complete')
), contacts as (
  select s,ev,bid,st,case
    when ev='phone_call' and digits='0318319738' then 1
    when ev='phone_call' and digits='0314393986' then 2
    when ev='phone_call' and digits='0327139939' then 3
    when nm like '%새솔%' then 1 when nm like '%안산%' then 2
    when nm like '%부천%' then 3 else 0 end branch
  from matched
), actions as (
  select s,max((ev='reservation_click')::int) r,
    array[count(*) filter(where ev='phone_call' and branch=0),
          count(*) filter(where ev='phone_call' and branch=1),
          count(*) filter(where ev='phone_call' and branch=2),
          count(*) filter(where ev='phone_call' and branch=3)] calls,
    array[count(distinct bid) filter(where branch=0),
          count(distinct bid) filter(where branch=1),
          count(distinct bid) filter(where branch=2),
          count(distinct bid) filter(where branch=3)] bookings,
    array[count(distinct bid) filter(where branch=0 and st='취소'),
          count(distinct bid) filter(where branch=1 and st='취소'),
          count(distinct bid) filter(where branch=2 and st='취소'),
          count(distinct bid) filter(where branch=3 and st='취소')] cancelled
  from contacts group by s
), grouped as (
  select d,
    pm_insight_store.term(q) word, pm_insight_store.term(k) kw,
    case when p->>'adGroup' ~ '[0-9]{9}$' then right(p->>'adGroup',9) else '' end grp,
    case when p->>'adId' ~ '[0-9]{9}$' then right(p->>'adId',9) else '' end ad,
    coalesce(r,0) r,coalesce(calls,'{0,0,0,0}') c,coalesce(bookings,'{0,0,0,0}') b,
    coalesce(cancelled,'{0,0,0,0}') x,count(*) n
  from starts left join actions using(s) group by 1,2,3,4,5,6,7,8,9
)
insert into pm_insight_store.words as old(d,word,kw,grp,ad,n,slices)
select d,word,kw,grp,ad,sum(n),
  jsonb_agg(jsonb_build_array(d,word,kw,grp,ad,r,c,b,x,n) order by r,c,b,x)
from grouped group by 1,2,3,4,5 order by 1,2,3,4,5
on conflict(d,word,kw,grp,ad) do update set n=excluded.n,slices=excluded.slices
where excluded.n>=old.n and old.slices is distinct from excluded.slices;
$$;

create function pm_insight_store.summary(start_day date,end_day date) returns jsonb
language sql stable set search_path='' as $$
with logs as materialized (
  select (l.created_at at time zone 'Asia/Seoul')::date-start_day d,l.event_type ev,l.payload p,
    l.payload->>'sessionId' s,coalesce(l.payload->>'channel','') ch,
    coalesce(l.payload->>'channel'='네이버 검색광고',false) paid
  from public.site_logs l
  where l.created_at>=start_day::timestamp at time zone 'Asia/Seoul'
    and l.created_at<(end_day+1)::timestamp at time zone 'Asia/Seoul' and l.created_at<=now()
    and coalesce(l.actor_role,'') not in ('main','general','developer')
    and coalesce(l.payload->>'view','') not like 'adm-%' and nullif(l.payload->>'sessionId','') is not null
), saved as (
  select j->>'id' bid,j->>'branch' office,j->>'status' st
  from public.site_data sd cross join lateral jsonb_array_elements(sd.payload) j where sd.data_key='pm-bookings'
), actions as (
  select l.*,b.*,regexp_replace(coalesce(p->>'phone',p->>'tel',p->>'number',''),'[^0-9]','','g') digits,
    case when ev='booking_complete' then office else p->>'branch' end nm
  from logs l left join saved b on ev='booking_complete' and b.bid=l.p->>'bookingId'
  where ev='phone_call' or (ev='booking_complete' and b.bid is not null)
), visits as (
  select l.d,l.s,bool_or(l.paid) paid,bool_or(ev='session_start') visited,
    bool_or(ev='session_start' and p->>'device'='모바일') mobile,
    bool_or(ev='session_start' and ch like '%네이버%' and not paid) naver,
    bool_or(ev='session_start' and ch like '%직접%') direct,
    bool_or(ev='session_start' and coalesce(p->>'adGroup','')<>'') grp,
    bool_or(ev='session_start' and coalesce(p->>'adId','')<>'') ad,
    bool_or(ev='session_start' and coalesce(p->>'purchasedKeyword','')<>'') keyword,
    bool_or(ev='session_start' and coalesce(p->>'searchQuery','')<>'') query,
    count(*) filter(where ev='reservation_click') taps,
    count(*) filter(where ev='element_click') clicks,
    bool_or(ev='phone_call') called,bool_or(ev='booking_complete' and b.bid is not null) booked,
    bool_or(ev='guest_booking_click') guest,bool_or(ev='phone_booking_open') form,
    bool_or(ev='page_return') back,
    sum(case when ev='view_dwell' and p->>'seconds' ~ '^[0-9]{1,7}$' then (p->>'seconds')::int else 0 end) secs
  from logs l left join saved b on ev='booking_complete' and b.bid=l.p->>'bookingId' group by 1,2
), daily as (
  select day_idx,jsonb_build_object('day',day_idx,
    'total',count(*) filter(where v.visited),'paid',count(*) filter(where v.visited and v.paid),
    'groups',count(*) filter(where v.paid and v.grp),'ads',count(*) filter(where v.paid and v.ad),
    'keywords',count(*) filter(where v.paid and v.keyword),'queries',count(*) filter(where v.paid and v.query),
    'direct',count(*) filter(where v.direct),'naver',count(*) filter(where v.naver),
    'mobile',count(*) filter(where v.paid and v.visited and v.mobile),
    'mobileAll',count(*) filter(where v.visited and v.mobile),
    'taps',coalesce(sum(v.taps) filter(where v.paid),0),
    'tapsAll',coalesce(sum(v.taps),0),
    'clicks',coalesce(sum(v.clicks) filter(where v.paid),0),
    'clicksAll',coalesce(sum(v.clicks),0),
    'interest',count(*) filter(where v.paid and v.taps>0),
    'interestAll',count(*) filter(where v.taps>0),
    'guest',count(*) filter(where v.paid and v.guest),
    'guestAll',count(*) filter(where v.guest),
    'phoneForm',count(*) filter(where v.paid and v.form),
    'phoneFormAll',count(*) filter(where v.form),
    'back',count(*) filter(where v.paid and v.back),
    'backAll',count(*) filter(where v.back),
    'dwell',count(*) filter(where v.paid and v.secs>0),
    'dwellAll',count(*) filter(where v.secs>0),
    'long',count(*) filter(where v.paid and v.secs>=30),
    'longAll',count(*) filter(where v.secs>=30),
    'seconds',coalesce(sum(v.secs) filter(where v.paid),0),
    'secondsAll',coalesce(sum(v.secs),0),
    'withBooking',count(*) filter(where v.paid and v.taps>0 and v.booked),
    'withBookingAll',count(*) filter(where v.taps>0 and v.booked),
    'withPhone',count(*) filter(where v.paid and v.taps>0 and v.called),
    'withPhoneAll',count(*) filter(where v.taps>0 and v.called),
    'stopped',count(*) filter(where v.paid and v.taps>0 and not (v.booked or v.called)),
    'stoppedAll',count(*) filter(where v.taps>0 and not (v.booked or v.called))
  ) val from generate_series(0,end_day-start_day) day_idx left join visits v on v.d=day_idx group by day_idx
), contacts as (
  select d,s,ev,bid,paid,
    case when ev='phone_call' and digits='0318319738' then '새솔점'
         when ev='phone_call' and digits='0314393986' then '안산점'
         when ev='phone_call' and digits='0327139939' then '부천점'
         when nm like '%새솔%' then '새솔점' when nm like '%안산%' then '안산점'
         when nm like '%부천%' then '부천점' else '미확인' end branch,
    case when ev='phone_call' then '전화' when st='취소' then '취소'
         when st='신규' then '신규' when st in ('예약','확정','예약 확정','예약확정') then '예약'
         when st in ('완료','출고 완료') then '완료' else '기타' end state,
    case when paid then pm_insight_store.term(p->>'searchQuery') else '' end q,
    case when paid then pm_insight_store.term(p->>'purchasedKeyword') else '' end kw,
    case when paid and p->>'adGroup' ~ '[0-9]{9}$' then right(p->>'adGroup',9) else '' end grp,
    case when paid and p->>'adId' ~ '[0-9]{9}$' then right(p->>'adId',9) else '' end ad,
    case p->>'view' when 'cases' then '정비 사례' when 'location' then '오시는 길'
      when 'intro' then '소개' when 'notice' then '공지' else '그 외 화면' end page
  from actions
), grouped as (
  select d,s,paid,branch,state,bid,min(q) q,min(kw) kw,min(grp) grp,min(ad) ad,min(page) page,
    case when bid is null then count(*) else 1 end times
  from contacts group by 1,2,3,4,5,6
), failures as (
  select booking_id,count(*) n from public.pm_notification_queue
  where recipient_role='admin' and status in ('failed','blocked') group by 1
), journeys as (
  select d,jsonb_build_object('day',d,'id',dense_rank() over(order by s),'branch',branch,'status',state,
    'times',times,'source',case when paid then '네이버 검색광고' else '그 외 방문' end,
    'group',grp,'ad',ad,'query',q,'keyword',kw,'view',page,'failed',coalesce(f.n,0)) val
  from grouped g left join failures f on f.booking_id=g.bid
), buttons as (
  select d,p->>'label' label,count(*) filter(where paid) paid_n,count(*) n from logs
  where ev='element_click' and p->>'label' in ('앱 소개 닫기','블로그에서 더 보기','작업사례','비회원 예약',
    '날짜 선택','예약 신청하기','예약 확인하기','수입차정비 미리보기','전화연결','전화 연결','문자 문의',
    '지도 열기','예약 날짜 선택','예약 시간 선택','사진 보기','지점 정보 보기','예약하기','회원가입','로그인')
  group by 1,2
), btn as (
  select label,jsonb_agg(jsonb_build_array(d,paid_n,n) order by d) counts from buttons group by label
)
select jsonb_build_object('start',start_day,'days',(select jsonb_agg(val order by day_idx) from daily),
  'events',coalesce((select jsonb_agg(val order by d) from journeys),'[]'::jsonb),
  'buttons',coalesce((select jsonb_agg(jsonb_build_object('name',label,'counts',counts)) from btn),'[]'::jsonb));
$$;

revoke all on all functions in schema pm_insight_store from public,anon,authenticated;

create function public.pm_insights_v1(p_token text,p_check boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  until_at timestamptz;
  last_day date:=(now() at time zone 'Asia/Seoul')::date;
  result jsonb;
begin
  if nullif(trim(p_token),'') is null then
    raise exception 'MAIN_ADMIN_REQUIRED' using errcode='42501';
  end if;
  select max(s.expires_at) into until_at
  from public.pm_sessions s join public.pm_accounts a on a.login_id=s.login_id
  where s.token_hash=public.pm_token_hash(p_token) and s.expires_at>now()
    and a.active and a.role='main';
  if until_at is null then raise exception 'MAIN_ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_check then return jsonb_build_object('expires',until_at); end if;
  perform pm_insight_store.refresh_words();
  select jsonb_build_object('expires',until_at,
     'report',pm_insight_store.summary(last_day-89,last_day),
     'keywords',coalesce((select jsonb_agg(w.slices order by w.d,w.word,w.kw,w.grp,w.ad)
       from pm_insight_store.words w),'[]'::jsonb)) into result;
  return result;
end $$;
revoke all on function public.pm_insights_v1(text,boolean) from public,anon,authenticated;
grant execute on function public.pm_insights_v1(text,boolean) to anon,authenticated;
select pm_insight_store.refresh_words();
notify pgrst,'reload schema';
commit;
