-- Read-only aggregate for the local keyword archive. Asia/Seoul, by entry date.
-- Array positions for office actions: unknown, Saesol, Ansan, Bucheon.
with base as (
  select (created_at at time zone 'Asia/Seoul')::date d,
    payload p,payload->>'sessionId' s,event_type ev
  from public.site_logs
  where created_at<=now() and coalesce(actor_role,'') not in ('main','general')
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
    regexp_replace(regexp_replace(regexp_replace(left(q,100),
      '[[:alnum:]._%+-]+@[[:alnum:].-]+','[이메일]','g'),
      '([0-9][^가-힣A-Za-z0-9]{0,3}){7,}|[0-9]{2,3}[[:space:]]*[가-힣][[:space:]]*[0-9]{4}',
      '[번호]','g'),'[[:cntrl:]]',' ','g') word,
    regexp_replace(regexp_replace(regexp_replace(left(k,100),
      '[[:alnum:]._%+-]+@[[:alnum:].-]+','[이메일]','g'),
      '([0-9][^가-힣A-Za-z0-9]{0,3}){7,}|[0-9]{2,3}[[:space:]]*[가-힣][[:space:]]*[0-9]{4}',
      '[번호]','g'),'[[:cntrl:]]',' ','g') kw,
    case when p->>'adGroup' ~ '[0-9]{9}$' then right(p->>'adGroup',9) else '' end grp,
    case when p->>'adId' ~ '[0-9]{9}$' then right(p->>'adId',9) else '' end ad,
    coalesce(r,0) r,coalesce(calls,'{0,0,0,0}') c,coalesce(bookings,'{0,0,0,0}') b,
    coalesce(cancelled,'{0,0,0,0}') x,count(*) n
  from starts left join actions using(s) group by 1,2,3,4,5,6,7,8,9
)
select json_agg(json_build_array(d,word,kw,grp,ad,r,c,b,x,n)
  order by d,word,kw,grp,ad,r,c,b,x) as keywords from grouped;
