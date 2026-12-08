begin;

create schema if not exists pm_booking_private;
revoke all on schema pm_booking_private from public, anon, authenticated;

create or replace function pm_booking_private.assert_future(booking jsonb)
returns void language plpgsql volatile security invoker set search_path = '' as $$
declare
  day_text text := booking->>'date';
  time_text text := booking->>'time';
  appointment timestamptz;
begin
  if day_text is null or time_text is null or day_text !~ '^\d{4}\.\d{2}\.\d{2}$'
    or time_text !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    raise exception 'BOOKING_INVALID_DATE' using errcode = 'P0001';
  end if;
  begin
    appointment := (replace(day_text, '.', '-') || 'T' || time_text || ':00+09:00')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise exception 'BOOKING_INVALID_DATE' using errcode = 'P0001';
  end;
  if to_char(appointment at time zone 'Asia/Seoul', 'YYYY.MM.DD HH24:MI') <> day_text || ' ' || time_text then
    raise exception 'BOOKING_INVALID_DATE' using errcode = 'P0001';
  end if;
  -- Transaction-start now() can precede a long wait for the bookings row lock.
  if appointment <= clock_timestamp() then
    raise exception 'BOOKING_TIME_PASSED' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function pm_booking_private.assert_future(jsonb) from public, anon, authenticated;

-- Retain the installed privacy, ownership, vehicle, slot, notification and PIN logic.
-- Validate after the existing row lock, immediately before constructing the saved row.
do $migration$
declare
  signature text;
  definition text;
  boundary text := '  clean_booking := jsonb_build_object(';
begin
  foreach signature in array array[
    'public.pm_guest_booking_create(jsonb,text)',
    'public.pm_member_booking_create(text,jsonb,text)'
  ] loop
    definition := replace(pg_get_functiondef(signature::regprocedure), chr(13) || chr(10), chr(10));
    if strpos(definition, 'pm_booking_private.assert_future(p_booking)') > 0 then continue; end if;
    if strpos(lower(definition), 'for update') = 0
      or strpos(lower(definition), 'public.site_data') = 0
      or length(definition) - length(replace(definition, boundary, '')) <> length(boundary) then
      raise exception 'BOOKING_TIME_DEFINITION_CHANGED: %', signature;
    end if;
    definition := regexp_replace(definition, '\mcurrent_date\M',
      '(clock_timestamp() at time zone ''Asia/Seoul'')::date', 'gi');
    execute replace(definition, boundary,
      E'  perform pm_booking_private.assert_future(p_booking);\n' || boundary);
  end loop;
end;
$migration$;

notify pgrst, 'reload schema';
commit;
