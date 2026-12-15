import {pct} from './ui.js';
export const branches=['새솔점','안산점','부천점'];
export const paidLabel='네이버 검색광고';
export const scopes=[paidLabel,'전체 방문'];
export const unique=rows=>new Set(rows.map(e=>e.id)).size;
export const sum=(rows,key)=>rows.reduce((n,e)=>n+e[key],0);
export function outcomes(rows){
 const calls=rows.filter(e=>e.status==='전화'),saved=rows.filter(e=>e.status!=='전화');
 const cancelled=saved.filter(e=>e.status==='취소').length;
 return {calls,saved,phone:unique(calls),press:sum(calls,'times'),cancelled,
   open:saved.length-cancelled,confirmed:saved.filter(e=>e.status==='예약').length};
}
export function report(data,first,last,scope){
 const paid=scope===paidLabel;
 const slice=data.days.slice(first,last+1);
 const daily=slice.map(d=>({...d,visits:paid?d.paid:d.total}));
 const metric=k=>sum(slice,paid?k:k+'All');
 const inside=d=>d>=first&&d<=last;
 const rows=data.events.filter(e=>inside(e.day)&&(!paid||e.source===paidLabel)).reverse();
 const date=d=>new Date(Date.parse(data.start)+d*86400000).toISOString().slice(0,10);
 const short=d=>date(d).slice(5).replace('-','/');
 const visits=sum(daily,'visits');
 const n=last-first+1;
 const previous=first<n?null:sum(data.days.slice(first-n,first),paid?'paid':'total');
 const result={daily,first,last,visits,previous,paid,scope,metric,rows,inside,date,short,
   ...outcomes(rows),total:sum(slice,'total'),naver:sum(slice,'paid'),mobile:metric('mobile'),
   range:date(first).replaceAll('-','.')+' – '+short(last).replace('/','.'),
   source:data,interest:metric('interest'),taps:metric('taps')};
 return result;
}
export function performance(r,items){
 return items.map(item=>{
   const series=item.visits.filter(([day])=>r.inside(day));
   const visits=series.reduce((s,[,v])=>s+v,0);
   const interest=series.reduce((s,[,,n=0])=>s+n,0);
   const matching=r.rows.filter(e=>e.ad&&(item.query?item.query===e.query:item.ad===e.ad&&item.group===e.group));
   return {...item,visits,interest,...outcomes(matching),matching};
 }).filter(x=>x.visits||x.matching.length||x.interest).sort((a,b)=>b.visits-a.visits);
}
export function summary(r){
 return ['프로모터스 · '+r.range+' · '+r.scope,
 '방문 '+r.visits+'회 중 전화 버튼을 누른 방문은 '+r.phone+'회입니다. 실제 통화 여부는 확인되지 않습니다.',
 '예약 버튼 '+r.taps+'번 · 중복 제외 '+r.interest+'회 · 방문 대비 '+pct(r.interest,r.visits),
 '예약 접수 '+r.saved.length+'건 · 취소 '+r.cancelled+'건 · 취소 제외 '+r.open+'건',
 ...branches.map(b=>{
  const x=outcomes(r.rows.filter(e=>e.branch===b));
  return b+' · 전화 버튼 '+x.press+'번 ('+x.phone+'회 방문) · 접수 '+x.saved.length+'건 · 취소 '+x.cancelled+'건';
 }), '한 방문에서 여러 지점을 누르면 지점마다 한 번씩 셉니다.'].join('\n');
}
