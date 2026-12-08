const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const load = (name) => fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations', name), 'utf8');

test('additional cars stay with their owner and reservations use the selected plate', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema pm_privacy;
      create table public.pm_accounts(login_id text primary key, role text, active boolean, profile jsonb);
      create table public.pm_sessions(login_id text, token_hash text primary key, expires_at timestamptz, last_seen_at timestamptz);
      create table public.site_data(data_key text primary key, payload jsonb, page_url text, updated_at timestamptz);
      create function public.pm_token_hash(text) returns text language sql as 'select md5($1)';
      create function pm_privacy.before_write(text) returns void language plpgsql as $guard$
      begin
        if current_setting('request.headers', true)::jsonb->>'x-promotors-data-epoch' is distinct from '1' then
          raise exception 'PRIVACY_EPOCH_MISMATCH';
        end if;
      end $guard$;
      insert into public.pm_accounts values
        ('member-a', 'customer', true, '{"car":"12가0000","model":"BMW 520d","name":"예시 회원","phone":"01000000000"}'),
        ('member-b', 'customer', true, '{"car":"34나0000","model":"다른 차량","name":"예시 회원","phone":"01000000000"}');
      insert into public.pm_sessions values
        ('member-a',md5('a'),now()+interval '1 hour',null),
        ('member-b',md5('b'),now()+interval '1 hour',null);
      insert into public.site_data(data_key,payload) values
        ('pm-branches','[{"name":"안산점"}]'),('pm-branch-hours','{"안산점":{"sundayClosed":false}}');
    `);
    await db.exec(load('20261012171448_member_booking_hours_guard.sql'));
    await db.exec(load(process.env.PM_VEHICLE_MIGRATION || '20261208144415_member_booking_vehicles.sql'));
    await db.exec('set role anon');
    const rpc = async (sql, args = []) => (await db.query('select ' + sql + ' as value', args)).rows[0].value;
    const add = (token, plate, model) => rpc('public.pm_member_vehicle_add($1,$2,$3)', [token, plate, model]);
    const list = token => rpc('public.pm_member_vehicles($1)', [token]);

    await assert.rejects(list('expired'), /AUTH_REQUIRED/);
    await assert.rejects(add('a', '123다4567', '벤츠 E-Class'), /PRIVACY_EPOCH_MISMATCH/);
    await db.exec(`set request.headers='{"x-promotors-data-epoch":"1"}'`);
    await assert.rejects(add('a', '34나0000', '벤츠 E-Class'), /DUPLICATE_CAR/);
    const extra = await add('a', ' 123다 4567 ', '벤츠 E-Class');
    assert.equal(extra.car, '123다4567');
    assert.equal((await add('a', '123다4567', '벤츠 E-Class')).id, extra.id);
    assert.deepEqual(await list('a'), [extra]);
    assert.deepEqual(await list('b'), []);
    await assert.rejects(add('b', '123다4567', '벤츠 E-Class'), /DUPLICATE_CAR/);
    await assert.rejects(db.query('select * from pm_vehicle_private.vehicles'), /permission denied/);

    const appointment = {id: 'local-test', branch: '안산점', date: await rpc("to_char(current_date + 1,'YYYY.MM.DD')"), time:'10:00', services:['점검']};
    const reserve = (token, data) => rpc('public.pm_member_booking_create($1,$2::jsonb,null)', [token, JSON.stringify(data)]);
    await assert.rejects(reserve('b', {...appointment, vehicleId:extra.id}), /VEHICLE_NOT_FOUND/);
    const saved = await reserve('a', {...appointment, vehicleId:extra.id, car:'무시할 번호'});
    assert.deepEqual([saved.memberId, saved.car, saved.model], ['member-a', extra.car, extra.model]);
    const legacy = await reserve('b', {...appointment, id:'legacy-test', time:'11:00'});
    assert.deepEqual([legacy.memberId, legacy.car], ['member-b', '34나0000']);
    await db.exec("reset role; delete from public.pm_accounts where login_id='member-a'");
    assert.equal((await db.query('select count(*)::int as remaining from pm_vehicle_private.vehicles')).rows[0].remaining, 0);
  } finally { await db.close(); }
});
