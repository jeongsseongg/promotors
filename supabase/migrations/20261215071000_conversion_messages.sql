begin;
create function public.pm_conversion_messages_v1(p_token text,p_from timestamptz,p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not exists (
    select 1 from public.pm_sessions s join public.pm_accounts a on a.login_id=s.login_id
    where s.token_hash=public.pm_token_hash(p_token) and s.expires_at>now()
      and a.active and a.profile->>'developer'='true'
  ) then raise exception 'DEVELOPER_REQUIRED' using errcode='P0001'; end if;
  if p_from is null or p_to is null or p_to<=p_from or p_to-p_from>interval '90 days'
    then raise exception 'INVALID_DATE_RANGE'; end if;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into result from (
    select q.booking_id as bid, q.recipient_role as audience, q.event_type as kind,
      q.status as state, case
        when q.status not in ('failed','blocked') then ''
        when q.error_message like '%ExpiredApiKey%' then 'key'
        when q.error_message ilike '%template%' then 'template'
        else 'other' end as reason, count(*)::integer as n
    from public.pm_notification_queue q
    where q.created_at>=greatest(p_from,now()-interval '90 days')-interval '1 day'
      and exists (
        select 1 from public.site_logs l where l.event_type='booking_complete'
          and l.created_at>=greatest(p_from,now()-interval '90 days') and l.created_at<p_to
          and l.payload->>'bookingId'=q.booking_id
      )
    group by 1,2,3,4,5
  ) r;
  return result;
end $$;
revoke all on function public.pm_conversion_messages_v1(text,timestamptz,timestamptz) from public;
grant execute on function public.pm_conversion_messages_v1(text,timestamptz,timestamptz) to anon,authenticated;
commit;
