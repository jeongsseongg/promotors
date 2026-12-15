import {seoulToday} from './date-range.js';
export const iso=date=>date.toISOString().slice(0,10);
export const parse=value=>new Date(value+'T12:00:00Z');
export const monthStart=value=>{const date=parse(value);date.setUTCDate(1);return date;};
export function shiftDay(value,days){const date=parse(value);date.setUTCDate(date.getUTCDate()+days);return iso(date);}
export function shiftMonth(value,months){
  const date=parse(value),day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+months);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(day,last));return iso(date);
}
export function presetRange(months,today=seoulToday()){
  return {from:shiftDay(shiftMonth(today,-months),1),to:today};
}
export const calendarPresets=[
  ['today','오늘'],['yesterday','어제'],['this_week','이번 주'],['last_week','지난주'],
  ['days7','최근 7일 (오늘 포함)'],['days7_previous','최근 7일 (오늘 제외)'],
  ['days14_previous','최근 14일 (오늘 제외)'],
  ['this_month','이번 달'],['last_month','지난달'],
  ['days30','최근 30일 (오늘 포함)'],['days30_previous','최근 30일 (오늘 제외)'],
  ['months1','1개월'],['months3','3개월'],['months6','6개월'],['months12','1년'],
];
export function quickRange(key,today=seoulToday()){
  const weekday=(parse(today).getUTCDay()+6)%7,monday=shiftDay(today,-weekday),first=iso(monthStart(today));
  const previousFirst=iso(monthStart(shiftMonth(first,-1)));
  const ranges={today:{from:today,to:today},yesterday:{from:shiftDay(today,-1),to:shiftDay(today,-1)},
    this_week:{from:monday,to:today},last_week:{from:shiftDay(monday,-7),to:shiftDay(monday,-1)},
    days7:{from:shiftDay(today,-6),to:today},days7_previous:{from:shiftDay(today,-7),to:shiftDay(today,-1)},
    days14_previous:{from:shiftDay(today,-14),to:shiftDay(today,-1)},
    this_month:{from:first,to:today},last_month:{from:previousFirst,to:shiftDay(first,-1)},
    days30:{from:shiftDay(today,-29),to:today},days30_previous:{from:shiftDay(today,-30),to:shiftDay(today,-1)}};
  if(Object.hasOwn(ranges,key))return ranges[key];
  const months=/^months(1|3|6|12)$/.exec(key)?.[1];
  if(months)return presetRange(Number(months),today);
  throw Error('UNKNOWN_CALENDAR_PRESET');
}
