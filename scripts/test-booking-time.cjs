const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const guardPath = path.join(root, 'notifications/booking-time.js');
const instant = value => Date.parse(value);

function functionSource(name) {
  const match = source.match(new RegExp('(?:async )?function ' + name + '\\([^]*?\\n\\}'));
  assert.ok(match, name + ' exists');
  return match[0];
}

async function submit({selected = '2026.12.07', time = '10:00', member = false, late = false, serverError = ''} = {}) {
  let handler, now = instant('2026-12-09T00:05:00+09:00');
  const requests = [], messages = [];
  const button = {isConnected: true, disabled: false};
  class Clock extends Date {static now() {return now;}}
  const context = {
    Date: Clock, console: {warn() {}}, Uint16Array, crypto: require('node:crypto').webcrypto,
    window: {}, cal: {branch: 'synthetic', y: 2026, m: 11, selDate: selected, selTime: time},
    authToken: member ? 'synthetic-only' : null, member: member ? {id: 'synthetic'} : null,
    reservationVehicle: null, sessionStorage: {getItem: () => null}, location: {href: 'https://synthetic.invalid'},
    bookingActor: () => ({id: member ? 'synthetic' : '', car: 'synthetic', name: 'synthetic', phone: 'synthetic', model: 'synthetic'}),
    $: selector => selector === '#svc-confirm' ? {addEventListener: (_, fn) => {handler = fn;}} : null,
    getBookings: () => [], todayKey: () => '2026.12.09', getSupabaseConfig: () => ({}),
    hydrateBranchHours: async () => true, branchHoursReady: true, getBranchHoursMap: () => ({synthetic: {}}),
    branchDateInfo: () => ({closed: false, day: 1, settings: {days: {1: {start: '09:00', end: '19:00'}}, lunchEnabled: false}}),
    loadBookingAvailability: async () => {if (late) now = instant('2026-12-10T00:05:00+09:00'); return new Set();},
    isActiveBooking: () => true, privateGuestBookingPin: () => '0000',
    supabaseRpc: async (name, args) => {requests.push({name, date: args.p_booking.date, time: args.p_booking.time}); throw new Error(serverError || 'SYNTHETIC_STOP');},
    pmAlert: async text => {messages.push(text);}, renderCalendar: text => {messages.push(text);},
    store: {setLocal() {}}, clearBookingAvailability() {},
  };
  vm.createContext(context);
  if (fs.existsSync(guardPath)) vm.runInContext(fs.readFileSync(guardPath, 'utf8'), context);
  const extra = source.match(/function ensureBookingTime\([^]*?\n\}/)?.[0] || '';
  vm.runInContext(functionSource('branchSlotReason') + '\n' + extra + '\n' + functionSource('bindBookingSubmission'), context);
  context.bindBookingSubmission(() => ({services: ['synthetic'], memo: ''}), {validate: () => true});
  await handler({currentTarget: button});
  return {requests, messages, button};
}

for (const member of [false, true]) {
  test((member ? 'member' : 'guest') + ' cannot submit a stale date from an open booking form', async () => {
    const result = await submit({member});
    assert.equal(result.requests.length, 0);
    assert.ok(result.messages.some(text => /다시 선택/.test(text)));
    assert.equal(result.button.disabled, false);
  });
  test((member ? 'member' : 'guest') + ' rechecks time after availability finishes', async () => {
    const result = await submit({member, selected: '2026.12.09', late: true});
    assert.equal(result.requests.length, 0);
    assert.ok(result.messages.some(text => /다시 선택/.test(text)));
  });
}

test('a future selection is submitted without changing the selected date or time', async () => {
  const {requests} = await submit({selected: '2026.12.10', time: '11:00'});
  assert.deepEqual(requests, [{name: 'pm_guest_booking_create_v2', date: '2026.12.10', time: '11:00'}]);
});

test('a server time rejection returns the customer to date selection', async () => {
  const result = await submit({selected: '2026.12.10', serverError: 'BOOKING_TIME_PASSED'});
  assert.ok(result.messages.some(text => /다시 선택/.test(text)));
});

test('calendar validation uses an absolute Korean appointment instant', () => {
  const guard = require(guardPath);
  const now = instant('2026-12-08T15:05:00Z');
  assert.equal(guard.isFuture('2026.12.08', '18:00', now), false);
  assert.equal(guard.isFuture('2026.12.09', '10:00', now), true);
  assert.equal(guard.isFuture('2026.12.09', '10:00', instant('2026-12-09T01:00:00Z')), false);
  assert.equal(guard.isFuture('2026.12.09', '10:00', instant('2026-12-09T00:59:59.999Z')), true);
  for (const date of ['2026.02.30', '2026.13.01', '2026.2.01', '', null]) assert.equal(guard.isFuture(date, '10:00', now), false);
  for (const time of ['24:00', '10:60', '9:00', '', null]) assert.equal(guard.isFuture('2026.12.10', time, now), false);
});
