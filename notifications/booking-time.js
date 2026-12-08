(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PMBookingTime = api;
})(typeof window === 'object' ? window : null, function () {
  'use strict';

  function isFuture(date, time, now = Date.now()) {
    if (typeof date !== 'string' || typeof time !== 'string'
      || !/^\d{4}\.\d{2}\.\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
    const stamp = Date.parse(`${date.replace(/\./g, '-')}T${time}:00+09:00`);
    if (!Number.isFinite(stamp) || !Number.isFinite(now)) return false;
    const civil = new Date(stamp + 9 * 60 * 60 * 1000).toISOString();
    return civil.slice(0, 10).replace(/-/g, '.') === date && civil.slice(11, 16) === time && stamp > now;
  }

  return Object.freeze({isFuture});
});
