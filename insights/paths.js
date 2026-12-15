import {el,panel,options,button,pill,pct,detail,listRow,grid} from './ui.js';
import {branches,performance,outcomes} from './report.js';

export function exportTable(headers,rows,name='프로모터스_지점별_기록'){
 const csv=[headers,...rows].map(row=>row.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 const link=el('a');link.download=name+'.csv';
 link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
export function table(headers,rows){
 if(!rows.length)return el('p','해당 조건에 맞는 기록이 없습니다.','soft-empty');
 const t=el('table'),thead=t.createTHead(),head=thead.insertRow(),body=t.createTBody();
 headers.forEach(h=>head.append(el('th',h)));
 rows.forEach(values=>{
  const tr=body.insertRow();
  values.forEach((value,i)=>{
   const cell=tr.insertCell();cell.dataset.title=headers[i];cell.append(value);
  });
 });
 return t;
}
function adLabel(e){
 return !e.ad||e.ad==='-'?'번호 미확인':'광고 '+e.ad.slice(-4);
}
function adInfo(e){
 return detail(adLabel(e),'광고 번호 끝자리 '+(e.ad||'미확인')+' · 광고그룹 끝자리 '+(e.group||'미확인'));
}
function outcome(e){
 return e.status==='전화'?('전화 '+e.times+'번'):e.status==='신규'?'접수 대기':e.status==='취소'?'예약 취소':
  e.status==='예약'?'예약 확정':e.status==='완료'?'정비 완료':'상태 확인';
}
function row(r,e){
 const keyword=el('div',e.query||e.source,'query');
 const also=r.calls.find(c=>c.id===e.id&&c.branch!==e.branch);
 if(also)keyword.append(el('small','같은 방문에서 '+also.branch+'도 클릭'));
 if(e.ad)keyword.append(el('small','등록 키워드 · '+(e.keyword||'미확인')));
 const ad=e.ad?adInfo(e):'미확인';
 const state=pill(outcome(e),e.status==='취소'?'warn':'neutral');
 return [r.short(e.day),keyword,ad,e.view,e.branch,state];
}
export function paths(r,branch='전체',receipts=false){
 const raw=receipts?r.saved:r.rows;
 const box=panel(receipts?'지점별 예약 내역':'검색부터 지점 선택까지',
   receipts?'저장된 예약과 현재 상태를 확인하세요.':'한 번 방문해 같은 지점의 전화 버튼을 여러 번 누르면 한 줄로 모았습니다.');
 const filters=el('div'),target=el('div'),summary=el('p','','small');
 const input=el('input');input.type='search';input.placeholder='검색어, 등록 키워드, 광고 번호';input.setAttribute('aria-label','기록 검색');
 const kind=el('select');kind.setAttribute('aria-label','결과 선택');
 const types=receipts?['모든 상태','예약 확정','접수 대기','예약 취소']:['모든 행동','전화','예약','취소'];
 types.forEach(t=>kind.add(new Option(t,t)));
 const headers=['날짜','고객이 찾은 말','클릭한 광고','본 화면','지점','결과'];
 const download=button('표 저장',()=>exportTable(['날짜','유입','검색어','등록 키워드','광고그룹 끝자리','광고 끝자리','화면','지점','결과'],
   shown.map(e=>[r.date(e.day),e.source,e.query||'',e.keyword,e.group||'',e.ad||'',e.view,e.branch,outcome(e)])),'date-button');
 const search=el('div',undefined,'search');search.append(input,kind,download);
 let shown=[];
 const paint=()=>{
  const q=input.value.trim().toLowerCase();
  shown=raw.filter(e=>(branch==='전체'||e.branch===branch)&&
   [e.branch,e.query,e.ad,e.group,e.keyword,e.source,e.view].join(' ').toLowerCase().includes(q)&&
   (!kind.selectedIndex||(kind.value==='예약'?e.status!=='전화':outcome(e).includes(kind.value))));
  const x=outcomes(shown);
  summary.replaceChildren();
  if(!receipts)summary.append(el('span','전화 버튼 '+x.press+'번 · 중복 제외 '+x.phone+'회'));
  summary.append(el('span','접수 '+x.saved.length+'건 · 취소 '+x.cancelled+'건 · 취소 제외 '+x.open+'건'));
  summary.className='small totals';
  target.replaceChildren(table(headers,shown.map(e=>row(r,e))));
  download.disabled=!shown.length;
 };
 const setBranch=b=>{
  branch=b;filters.replaceChildren(options(['전체',...branches],b,setBranch));paint();
 };
 setBranch(branch);input.oninput=kind.onchange=paint;
 box.append(filters,search,summary,target);
 return box;
}
export function rankings(r){
 const labels=['광고별','검색어별'];
 const box=panel('어떤 광고가 문의로 이어졌나요?','네이버 검색광고만 비교합니다. 광고 번호를 누르면 그룹 번호도 보입니다.');
 const filters=el('div'),target=el('div');
 const render=label=>{
  const ads=label===labels[0];
  const items=performance(r,ads?r.source.creatives:r.source.queries);
  const rows=items.map(x=>[
    ads?adInfo(x):x.query,x.visits+'회',x.interest+'회',x.phone+'회',x.saved.length+'건',
    x.cancelled+'건',[...new Set(x.matching.map(e=>e.branch))].join(' · ')||'—'
  ]);
  filters.replaceChildren(options(labels,label,render));
  target.replaceChildren(table([ads?'광고 번호':'고객이 찾은 말','방문','예약 클릭','전화 클릭','접수','취소','전화·접수 지점'],rows),
    el('p',ads?'번호 미확인은 광고 번호가 남지 않은 경우입니다.':'지난 기록과 등록 키워드는 키워드 분석에서 확인하세요.','small'));
 };
 render(labels[0]);box.append(filters,target);return box;
}
export function adQuality(r){
 const box=panel('어디까지 확인할 수 있나요?','네이버 검색광고 방문 '+r.naver+'회 기준입니다.');
 for(const [key,title] of [['queries','고객이 검색한 말'],['keywords','광고에 등록한 키워드'],['groups','광고그룹'],['ads','광고 번호']]){
  const n=r.daily.reduce((a,d)=>a+d[key],0);
  box.append(listRow(title,'미확인 '+(r.naver-n)+'회',pct(n,r.naver),'check'));
 }
 const cost=panel('광고비 대비 결과','선택한 기간의 네이버 검색광고 지출액을 입력하세요.');
 const money=el('input');money.type='number';money.min=0;money.placeholder='광고비 (원)';money.setAttribute('aria-label','네이버 검색광고 지출액');
 const result=el('div');
 money.oninput=()=>{
  result.replaceChildren();
  if(!money.value||!money.validity.valid)return;
  for(const [label,n] of [['방문 1회',r.naver],['전화 버튼을 누른 방문 1회',r.phone],['예약 접수 1건',r.saved.length],['취소 제외 1건',r.open]]){
   result.append(listRow(label,'',n?Math.round(+money.value/n).toLocaleString('ko-KR')+'원':'계산 불가','source'));
  }
 };
 cost.append(money,result,el('p','직접 입력한 금액은 저장하지 않습니다. 매출 자료가 없어 수익률은 계산하지 않습니다.','small'));
 return grid(box,cost);
}
