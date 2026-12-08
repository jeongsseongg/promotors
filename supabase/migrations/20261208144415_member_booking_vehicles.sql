create schema if not exists pm_vehicle_private;
revoke all on schema pm_vehicle_private from public, anon, authenticated;

create table pm_vehicle_private.vehicles (
  id uuid primary key default gen_random_uuid(),
  login_id text not null references public.pm_accounts(login_id) on delete cascade,
  car text not null,
  model text not null,
  created_at timestamptz not null default now(),
  constraint member_vehicle_plate_unique unique (car)
);

create index member_vehicles_by_account on pm_vehicle_private.vehicles (login_id, created_at);
alter table pm_vehicle_private.vehicles enable row level security;
revoke all on pm_vehicle_private.vehicles from public, anon, authenticated;

create function pm_vehicle_private.customer(p_token text)
returns public.pm_accounts
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.pm_accounts;
begin
  select a.* into customer
    from public.pm_sessions s join public.pm_accounts a on a.login_id = s.login_id
   where s.token_hash = public.pm_token_hash(p_token)
     and s.expires_at > now() and a.active and a.role = 'customer'
   limit 1;
  if customer.login_id is null then
    raise exception 'AUTH_REQUIRED' using errcode = 'P0001';
  end if;
  return customer;
end;
$$;
revoke all on function pm_vehicle_private.customer(text) from public, anon, authenticated;

create function public.pm_member_vehicles(p_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.pm_accounts := pm_vehicle_private.customer(p_token);
begin
  return coalesce((
    select jsonb_agg(
      jsonb_build_object('id', v.id, 'car', v.car, 'model', v.model)
      order by v.created_at, v.id)
    from pm_vehicle_private.vehicles v
    where v.login_id = customer.login_id
      and v.car <> upper(regexp_replace(coalesce(customer.profile->>'car', ''), '\s', '', 'g'))
  ), '[]'::jsonb);
end;
$$;

create function public.pm_member_vehicle_add(p_token text, p_car text, p_model text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.pm_accounts;
  saved pm_vehicle_private.vehicles;
  plate text := upper(regexp_replace(coalesce(p_car, ''), '\s', '', 'g'));
  model_name text := btrim(coalesce(p_model, ''));
begin
  perform pm_privacy.before_write(p_token);
  customer := pm_vehicle_private.customer(p_token);
  select a.* into customer from public.pm_accounts a
    where a.login_id = customer.login_id and a.active and a.role = 'customer' for update;
  if not found then
    raise exception 'AUTH_REQUIRED' using errcode = 'P0001';
  end if;

  if plate !~ '^[[:alnum:]-]{4,24}$' or plate !~ '[0-9]'
     or char_length(model_name) not between 1 and 200 then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  if plate = upper(regexp_replace(coalesce(customer.profile->>'car', ''), '\s', '', 'g')) then
    return jsonb_build_object('id', '', 'car', customer.profile->>'car', 'model', customer.profile->>'model');
  end if;
  if exists (
    select 1 from public.pm_accounts a where a.role = 'customer' and a.login_id <> customer.login_id
      and upper(regexp_replace(coalesce(a.profile->>'car', ''), '\s', '', 'g')) = plate
  ) then
    raise exception 'DUPLICATE_CAR' using errcode = 'P0001';
  end if;
  select * into saved from pm_vehicle_private.vehicles v where v.car = plate;
  if saved.id is null then
    if (select count(*) from pm_vehicle_private.vehicles where login_id = customer.login_id) >= 20 then
      raise exception 'VEHICLE_LIMIT' using errcode = 'P0001';
    end if;
    insert into pm_vehicle_private.vehicles (login_id, car, model)
    values (customer.login_id, plate, model_name)
    on conflict (car) do nothing
    returning * into saved;
    if saved.id is null then
      select * into saved from pm_vehicle_private.vehicles v where v.car = plate;
    end if;
  end if;
  if saved.login_id is distinct from customer.login_id then
    raise exception 'DUPLICATE_CAR' using errcode = 'P0001';
  end if;
  return jsonb_build_object('id', saved.id, 'car', saved.car, 'model', saved.model);
end;
$$;

revoke all on function public.pm_member_vehicles(text) from public, anon, authenticated;
revoke all on function public.pm_member_vehicle_add(text, text, text) from public, anon, authenticated;
grant execute on function public.pm_member_vehicles(text) to anon, authenticated;
grant execute on function public.pm_member_vehicle_add(text, text, text) to anon, authenticated;

-- Keep the installed booking and privacy rules. Refuse a schema drift that changes
-- the known customer, vehicle, or booking payload boundary.
do $migration$
declare
  definition text := replace(pg_get_functiondef('public.pm_member_booking_create(text,jsonb,text)'::regprocedure), chr(13)||chr(10), chr(10));
  boundary text := E'  service_list := case\n';
begin
  if strpos(definition, 'account.profile->>''car''') = 0
     or strpos(definition, 'pm_privacy.before_write(p_token)') = 0
     or length(definition) - length(replace(definition, boundary, '')) <> length(boundary) then
    raise exception 'MEMBER_BOOKING_DEFINITION_CHANGED';
  end if;

  execute replace(definition, boundary, $selection$
  if nullif(p_booking->>'vehicleId', '') is not null then
    if p_booking->>'vehicleId' !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then
      raise exception 'VEHICLE_NOT_FOUND' using errcode = 'P0001';
    end if;
    select v.car, v.model into car_number, car_model
      from pm_vehicle_private.vehicles v
      where v.id = (p_booking->>'vehicleId')::uuid and v.login_id = account.login_id;
    if not found then
      raise exception 'VEHICLE_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;
$selection$ || boundary);
end;
$migration$;

notify pgrst, 'reload schema';
