const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {PGlite} = require('@electric-sql/pglite');
const root = path.resolve(__dirname, '..');
const migration = fs.readdirSync(path.join(root, 'supabase/migrations')).find(name => name.endsWith('_booking_time_guard.sql'));

async function database() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create schema extensions; create schema pm_privacy;
    create table public.pm_accounts(login_id text primary key, role text, active boolean, branches jsonb, profile jsonb);
    create table public.pm_sessions(login_id text, token_hash text primary key, expires_at timestamptz, last_seen_at timestamptz);
    create table public.site_data(data_key text primary key, payload jsonb, page_url text, updated_at timestamptz);
    create function public.pm_token_hash(text) returns text language sql as 'select md5($1)';
    create function extensions.gen_random_bytes(n integer) returns bytea language sql as $$select decode(repeat('00',n),'hex')$$;
    create function pm_privacy.before_write(text) returns void language plpgsql as $$begin return; end$$;
    insert into pm_accounts values ('synthetic','customer',true,'[]','{"car":"12가0000","model":"synthetic","name":"synthetic","phone":"01000000000"}');
    insert into pm_sessions values ('synthetic',md5('synthetic'),now()+interval '1 hour',null);
    insert into site_data(data_key,payload) values ('pm-branches','[{"name":"synthetic"}]');`);
  await db.exec(fs.readFileSync(path.join(root, 'supabase-guest-booking-migration.sql'), 'utf8'));
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261012171448_member_booking_hours_guard.sql'), 'utf8'));
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations', migration), 'utf8'));
  await db.exec(`insert into site_data(data_key,payload) values ('pm-branch-hours',
    '{"synthetic":{"days":{"0":{"open":true,"start":"09:00","end":"19:00"},"1":{"open":true,"start":"09:00","end":"19:00"},"2":{"open":true,"start":"09:00","end":"19:00"},"3":{"open":true,"start":"09:00","end":"19:00"},"4":{"open":true,"start":"09:00","end":"19:00"},"5":{"open":true,"start":"09:00","end":"19:00"},"6":{"open":true,"start":"09:00","end":"19:00"}}}}')
    on conflict(data_key) do update set payload=excluded.payload;`);
  return db;
}

test('the private server guard rejects an elapsed Korean appointment in every session timezone', async () => {
  const db = await database();
  try {
    for (const zone of ['UTC', 'Asia/Seoul', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
      await db.exec(`set timezone='${zone}'`);
      const past = (await db.query("select jsonb_build_object('date',to_char(clock_timestamp() at time zone 'Asia/Seoul' - interval '10 minutes','YYYY.MM.DD'),'time',to_char(clock_timestamp() at time zone 'Asia/Seoul' - interval '10 minutes','HH24:MI')) as value")).rows[0].value;
      await assert.rejects(db.query('select pm_booking_private.assert_future($1::jsonb)', [JSON.stringify(past)]), /BOOKING_TIME_PASSED/);
    }
    await assert.rejects(db.query("select pm_booking_private.assert_future('{\"date\":\"2026.02.30\",\"time\":\"10:00\"}')"), /BOOKING_INVALID_DATE/);
    await assert.rejects(db.query("select pm_booking_private.assert_future('{\"date\":\"2099.01.01\",\"time\":\"24:00\"}')"), /BOOKING_INVALID_DATE/);
    await db.exec('set role anon');
    await assert.rejects(db.query("select pm_booking_private.assert_future('{}')"), /permission denied/);
  } finally {await db.close();}
});

for (const member of [false, true]) {
  test((member ? 'member' : 'guest') + ' RPC keeps future dates and refuses past dates without saving', async () => {
    const db = await database();
    try {
      const date = (await db.query("select to_char(clock_timestamp() at time zone 'Asia/Seoul' + interval '1 day','YYYY.MM.DD') as value")).rows[0].value;
      const booking = {id: 'synthetic', branch: 'synthetic', date, time: '10:00', car: '12가0000', model: 'synthetic', name: 'synthetic', phone: '01000000000', services: ['synthetic']};
      await db.exec('set role anon');
      const sql = member ? "select public.pm_member_booking_create('synthetic',$1::jsonb,null) as value" : 'select public.pm_guest_booking_create($1::jsonb,null) as value';
      const saved = (await db.query(sql, [JSON.stringify(booking)])).rows[0].value;
      assert.equal(saved.date, date);
      assert.equal(saved.time, '10:00');
      const past = {...booking, id: 'synthetic-past', date: '2020.01.01', time: '11:00'};
      await assert.rejects(db.query(sql, [JSON.stringify(past)]), /BOOKING_INVALID_DATE|BOOKING_TIME_PASSED/);
      await db.exec('reset role');
      const rows = (await db.query("select payload from site_data where data_key='pm-bookings'")).rows[0].payload;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].date, date);
    } finally {await db.close();}
  });
}
