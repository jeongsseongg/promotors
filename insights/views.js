import {el,panel,pct,stat,grid,button,detail,line,listRow,sectionLink,icon,meter,action} from './ui.js';
import {branches,outcomes,sum,performance,report} from './report.js';
import {chart} from './chart.js';
import {paths,rankings,adQuality} from './paths.js';

function cards(r){
 const box=el('div',undefined,'stats-grid');
 const change=r.previous===null?'모바일 '+pct(r.mobile,r.visits):'직전 '+r.daily.length+'일 대비 '+
  (r.visits===r.previous?'동일':Math.abs(r.visits-r.previous)+'회 '+(r.visits>r.previous?'증가':'감소'));
 box.append(stat(r.paid?'광고로 들어온 방문':'전체 방문',r.visits+'회',change,'source','primary-stat'),
  stat('전화 버튼을 누른 방문',r.phone+'회','총 '+r.press+'번 클릭 · 중복 제외','phone'),
  stat('예약 버튼을 누른 방문',r.interest+'회','총 '+r.taps+'번 클릭 · 중복 제외','click'),
  stat('예약 접수',r.saved.length+'건','취소 '+r.cancelled+'건 · 남은 예약 '+r.open+'건','calendar'));
 return box;
}
function branchPanel(r){
 const p=panel('지점별 전화와 예약','지점을 누르면 검색어와 광고를 볼 수 있어요.');
 for(const branch of branches){
  const x=outcomes(r.rows.filter(e=>e.branch===branch));
  const a=el('a',undefined,'branch');a.href=(r.paid?'#ads/':'#clicks/')+branch;
  const head=el('div',undefined,'branch-title');
  head.append(el('strong',branch),el('span','전화 '+x.press+'번  ·  접수 '+x.saved.length+'건'),icon('chevron'));
  a.append(head,meter(x.press,Math.max(1,r.press)));
  p.append(a);
 }
 p.append(el('p','막대는 전체 전화 클릭에서 각 지점이 차지하는 비중입니다.','small'));
 return p;
}
function advice(r){
 const box=el('div',undefined,'message');
 const copy=el('div');
 const a=r.saved.filter(e=>e.failed);
 const repeat=r.press-r.phone;
 const head=a.length?'지점에 보낸 예약 알림이 실패했습니다':repeat?'전화 버튼을 여러 번 누른 방문이 있습니다':
 r.saved.length?'취소를 제외한 접수는 '+r.open+'건입니다':'이 기간에는 접수된 예약이 없습니다';
 const text=a.length?[...new Set(a.map(e=>e.branch))].join(' · ')+' 관리자 알림 '+sum(a,'failed')+'회가 실패하거나 차단됐습니다. 접수 내역을 확인하세요.':
 repeat?'전화 버튼은 총 '+r.press+'번 눌렸고, 한 방문에서 여러 번 누른 경우를 합치면 '+r.phone+'회입니다.':
 '전화 버튼을 누른 뒤 실제로 통화했는지는 지점의 통화 기록과 대조해야 합니다.';
 copy.append(el('strong',head),el('p',text));
 box.append(icon(a.length?'warn':'info'),copy,action(a.length?'접수 보기':'행동 보기',a.length?'bookings':'clicks'));
 return box;
}
function leading(r){
 const box=panel('문의로 이어진 검색어','네이버 광고에서 전화 또는 예약 접수가 있었던 검색어입니다.');
 const hits=performance(r,r.source.queries).filter(x=>x.matching.length).sort((a,b)=>b.phone+b.saved.length-a.phone-a.saved.length);
 for(const x of hits.slice(0,4)){
  box.append(listRow(x.query,[...new Set(x.matching.map(e=>e.branch))].join(' · '),
   '전화 '+x.phone+'회 · 접수 '+x.saved.length+'건','click'));
 }
 if(!hits.length)box.append(el('p','해당 기간에는 연결된 검색어가 없습니다.','small'));
 return sectionLink(box,'광고 보기','ads');
}
function conversion(r){
 const box=panel('방문 중 얼마나 행동했나요?','같은 방문에서 한 행동을 여러 번 해도 한 번만 셉니다.');
 box.append(line('예약 버튼',r.interest,r.visits),line('전화 버튼',r.phone,r.visits),
 line('예약 접수',r.saved.length,r.visits),line('취소 제외',r.open,r.visits),
 detail('숫자를 읽는 방법','각 행동을 방문 수로 나눈 값입니다. 전화를 누른 뒤 예약도 할 수 있어 비율을 더하면 중복될 수 있습니다.'));
 return box;
}
function engagement(r){
 const d=r.metric('dwell');
 const box=panel('얼마나 오래 봤나요?','머문 시간이 남아 있는 기록만 계산했습니다.');
 box.append(listRow('평균 머문 시간','기록이 있는 방문 기준',d?Math.round(r.metric('seconds')/d)+'초':'미확인','clock'),
  listRow('30초 이상 본 방문','시간 기록 '+d+'회 중',r.metric('long')+'회','eye'),
  listRow('화면으로 돌아온 방문','다른 창에서 이 사이트로 복귀',r.metric('back')+'회','arrow'),
  el('p','하루 안에서는 같은 방문을 한 번만 셉니다. 자정을 넘기면 날짜마다 한 번씩 포함됩니다.','small'));
 return box;
}
function followUp(r){
 const p=panel('예약 버튼을 누른 '+r.interest+'회의 방문에서 생긴 일','같은 날 같은 방문 안에서 확인한 행동입니다.');
 const stop=r.metric('stopped');
 p.append(line('실제 예약 접수',r.metric('withBooking'),r.interest),
   line('전화 버튼도 클릭',r.metric('withPhone'),r.interest),
   line('전화·접수 기록 없음',stop,r.interest),
   el('p',stop?'다른 날 다시 연락하거나 번호를 직접 입력한 경우는 확인할 수 없습니다.':'기록이 없는 방문은 이 기간에 확인되지 않았습니다.','small'));
 return p;
}
function buttons(r){
 const b=panel('어떤 버튼을 많이 눌렀나요?','화면에 적힌 이름으로 구분한 일부 버튼입니다. 반복 클릭을 포함합니다.');
 const hits=r.source.buttons.map(item=>[item.name,item.counts.reduce((n,[day,paid,total])=>
   n+(r.inside(day)?r.paid?paid:total:0),0)]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 for(const [name,n] of hits)b.append(listRow(name,'',n+'번','click'));
 if(!hits.length)b.append(el('p','선택한 기간의 주요 버튼 기록이 없습니다.'));
 b.append(el('p','같은 기능도 화면마다 이름이 다를 수 있습니다. 예약·전화 성과는 위의 전용 기록을 기준으로 보세요.','small'));
 return b;
}
function compare(r){
 const box=panel('기간별 변화','선택한 기간의 처음과 마지막을 같은 일수로 비교합니다.');
 const length=Math.floor(r.daily.length/2);
 if(!length){box.append(el('p','이틀 이상 선택하면 비교할 수 있습니다.'));return box}
 const a=report(r.source,r.first,r.first+length-1,r.scope);
 const b=report(r.source,r.last-length+1,r.last,r.scope);
 box.append(el('p',a.range+'  →  '+b.range,'small'));
 for(const [label,before,after] of [['방문',a.visits,b.visits],['전화 버튼을 누른 방문',a.phone,b.phone],
   ['예약 버튼을 누른 방문',a.interest,b.interest],['접수',a.saved.length,b.saved.length],['취소 제외',a.open,b.open]]){
  const unit=['접수','취소 제외'].includes(label)?'건':'회';
  box.append(listRow(label,before+unit+' → '+after+unit,after===before?'변화 없음':Math.abs(after-before)+unit+(after>before?' 증가':' 감소'),'source'));
 }
 if(r.daily.length%2)box.append(el('p','일수를 맞추기 위해 가운데 하루는 제외했습니다.','small'));
 if(a.phone&&b.visits&&!b.phone)box.append(el('p','뒤 기간에도 방문은 있었지만 전화 클릭 기록이 없습니다. 전화 버튼과 기록이 정상인지 먼저 확인하세요.','small'));
 return box;
}
function visits(r){
 const source=panel('방문 경로','전체 방문 '+r.total+'회 기준입니다.');
 const n=sum(r.daily,'naver'),d=sum(r.daily,'direct');
 source.append(line('네이버 검색광고',r.naver,r.total),line('네이버의 다른 경로',n,r.total),
  line('직접 방문으로 기록',d,r.total),line('그 밖의 경로',r.total-r.naver-n-d,r.total));
 const device=panel('어떤 기기로 봤나요?',r.scope+' 기준입니다.');
 device.append(line('모바일',r.mobile,r.visits),line('모바일 외',r.visits-r.mobile,r.visits));
 const zero=r.daily.filter(d=>!d.paid&&d.total).map(d=>r.short(d.day));
 if(zero.length)device.append(detail('광고 방문이 없었던 날 · '+zero.length+'일',zero.join(', ')+'에는 다른 경로의 방문만 있었습니다. 광고 운영 여부와 기록 누락을 함께 확인하세요.'));
 return [grid(source,device),grid(chart(r),engagement(r)),grid(compare(r),adQuality(r).firstChild)];
}
function actions(r,branch){
 const box=panel('예약 전 어떤 버튼을 눌렀나요?','방문 한 번에 여러 버튼을 누르면 버튼마다 한 번씩 셉니다.');
 box.append(listRow('예약 버튼','전체 클릭 '+r.taps+'번',r.interest+'회','calendar'),
  listRow('비회원 예약 선택','회원가입 없이 예약하기',r.metric('guest')+'회','form'),
  listRow('전화 예약 화면 열기','지점 전화번호 보기',r.metric('phoneForm')+'회','eye'),
  listRow('전화 버튼','실제 통화 여부 미확인',r.phone+'회','phone'),
  listRow('화면 클릭 기록','여러 번 누른 횟수 포함',r.metric('clicks')+'번','click'));
 const more=panel('추가로 확인할 행동','이 기간의 자료만으로는 아래 행동을 구분할 수 없습니다.');
 for(const [title,hint] of [['예약을 멈춘 정확한 단계','지점 선택, 시간 선택, 최종 확인, 마감·접수 실패를 구분합니다.'],
  ['문자와 상담','문자 앱 열기, 대화 시작, 문의 접수, 연락처 복사를 따로 확인합니다.'],
  ['지도와 길찾기','지도 열기는 실제 방문으로 계산하지 않습니다.'],
  ['화면 비교','서로 다른 화면을 보여 준 기록이 없어 어떤 화면에서 예약을 더 했는지 알 수 없습니다.']]){
   more.append(detail(title+' · 기록 부족',hint));
 }
 return [grid(followUp(r),box),grid(buttons(r),more),paths(r,branch)];
}
function suggestions(r){
 const p=panel('어떤 광고를 먼저 살펴볼까요?','이번 기간의 전화 클릭과 예약을 기준으로 정리했습니다.');
 const terms=performance(r,r.source.queries);
 const noLead=terms.find(x=>x.visits>=5&&!x.phone&&!x.saved.length);
 const multi=terms.find(x=>new Set(x.matching.map(e=>e.branch)).size>1);
 if(noLead)p.append(listRow(noLead.query+' · 방문 '+noLead.visits+'회',
  '전화 클릭과 접수가 없었습니다. 검색한 서비스의 가격과 예약 방법이 첫 화면에 보이는지 확인하세요.','','eye'));
 if(multi)p.append(listRow(multi.query+' · 여러 지점에 관심',
  '실제로 선택한 지점은 '+[...new Set(multi.matching.map(e=>e.branch))].join(', ')+'입니다. 검색어의 지역명만으로 지점을 정하지 마세요.','','source'));
 const missing=r.naver-sum(r.daily,'keywords');
 if(missing)p.append(listRow('등록 키워드가 빠진 방문 '+missing+'회',
  '고객이 검색한 말과 광고에 등록한 단어가 다를 수 있습니다. 빠진 단어는 추측하지 않았습니다.','','info'));
 if(!noLead&&!multi&&!missing)p.append(el('p','비교할 만한 방문 기록이 아직 부족합니다.'));
 return p;
}
function bookings(r){
 const b=panel('예약 처리 현황','신규 접수와 확정, 취소를 나눴습니다.');
 b.append(listRow('접수 대기','',r.saved.filter(e=>e.status==='신규').length+'건','clock'),listRow('예약 확정','',r.confirmed+'건','check'),
 listRow('예약 취소','',r.cancelled+'건','calendar'));
 for(const [state,label] of [['완료','정비 완료'],['기타','상태 확인']]){
  const n=r.saved.filter(e=>e.status===state).length;
  if(n)b.append(listRow(label,'',n+'건','form'));
 }
 const m=panel('문자와 알림','예약과 연결된 관리자 알림의 실패·차단 기록입니다.');
 const failed=r.saved.filter(e=>e.failed);
 failed.forEach(e=>m.append(listRow(e.branch+' · '+r.short(e.day),'관리자 알림 실패·차단',e.failed+'회 실패','warn')));
 if(!failed.length)m.append(el('p','이 자료에서 확인된 실패·차단 기록이 없습니다.'));
 m.append(el('p','고객의 문자 앱 열기와 실제 발송·수신 여부는 이 자료에서 확인할 수 없습니다.','small'));
 return [grid(b,m),paths(r,'전체',true)];
}
export function views(tab,r,branch){
 switch(tab){
 case 'visits':return visits(r);
 case 'clicks':return actions(r,branch);
 case 'ads':return [paths(r,branch),suggestions(r),rankings(r),adQuality(r)];
 case 'bookings':return bookings(r);
 default:return [cards(r),grid(chart(r),branchPanel(r)),advice(r),grid(leading(r),followUp(r)),grid(conversion(r),compare(r))];
 }
}
