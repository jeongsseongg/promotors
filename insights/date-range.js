const DAY = 86400000;

export function seoulToday(now = new Date()) {
  return new Date(+now + 9 * 3600000).toISOString().slice(0, 10);
}

function dayNumber(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

export function validateDateRange(from, to, today = seoulToday()) {
  const start = dayNumber(from), end = dayNumber(to);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '시작일과 종료일을 모두 선택해 주세요.';
  if (start > end) return '종료일은 시작일보다 빠를 수 없습니다.';
  if (to > today) return '오늘 이후 날짜는 조회할 수 없습니다.';
  if ((end - start) / DAY + 1 > 366) return '한 번에 최대 366일까지 조회할 수 있습니다.';
  return '';
}
