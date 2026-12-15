import {icon,el,options,detail} from './ui.js';
import {calendar} from './calendar-picker.js';
import {shiftDay} from './calendar-presets.js';
import {scopes,report,branches,summary} from './report.js';
import {views} from './views.js';
import {keywordPage,querySeries} from './keywords.js';
const $=s=>document.querySelector(s);
const nav={
 home:['한눈에 보기','요약','grid','방문부터 전화와 예약 접수까지 지점별로 확인하세요.'],
 visits:['방문 · 유입','방문','source','어디서 들어와 어떤 기기로 봤는지 확인하세요.'],
 clicks:['클릭 · 작성','행동','click','예약 버튼을 누른 뒤 실제로 접수된 건을 구분해 보세요.'],
 ads:['광고 성과','광고','eye','고객이 검색한 말과 선택한 지점을 함께 확인하세요.'],
 keywords:['키워드 분석','키워드','chat','네이버 광고에서 어떤 검색어가 전화와 예약으로 이어졌는지 확인하세요.'],
 bookings:['고객 접수','접수','form','접수된 예약과 취소, 지점 알림 기록을 확인하세요.']
};
const modal=$('dialog');
function open(title,...items){
 $('#dialog-title').textContent=title;
 $('#body').replaceChildren(...items);modal.showModal();
}
function help(){
 open('통계를 읽는 방법',el('p','한국 시간으로 집계한 지난 방문 기록입니다. 화면에서 날짜를 바꿔도 운영 사이트는 바뀌지 않습니다.'),
 detail('방문은 어떻게 세나요?','사이트에 들어온 기록을 기준으로 셉니다. 한 사람이 여러 번 방문할 수 있습니다.'),
 detail('왜 지점별 합계가 다른가요?','한 번 방문해서 두 지점에 전화를 누르면 전체는 한 번, 지점별로는 각각 한 번입니다. 전화 연결 성공은 별도 확인이 필요합니다.'),
 detail('검색어와 등록 키워드는 어떻게 다른가요?','검색어는 고객이 실제로 찾은 말입니다. 등록 키워드는 광고주가 광고에 넣은 말로, 기록이 없으면 미확인으로 표시합니다.'),
 detail('예약이 접수되면 모두 실적인가요?','예약 목록에 저장된 건만 접수로 셉니다. 취소와 확정을 나누며 정비 완료와 매출은 별도 확인이 필요합니다.'));
}
function init([data,archive]){
 const normalEnd=shiftDay(data.start,data.days.length-1);
 const earliest=archive[0]?.[0]||data.start,latest=archive.at(-1)?.[0]||normalEnd;
 let keywordRange={from:earliest,to:latest},isKeyword=false;
 if(archive.length)data.queries=querySeries(archive,data.start,normalEnd);
 let first=Math.max(0,data.days.length-30),last=data.days.length-1,scope=scopes[0],timer;
 for(const [key,[title,short,name]] of Object.entries(nav)){
  for(const mobile of [true,false]){
   const a=el('a',undefined,'nav-item');a.href='#'+key;a.append(icon(name),el('span',mobile?short:title));
   $(mobile?'#mobile-nav':'#desktop-nav').append(a);
  }
 }
 $('#date-icon').append(icon('calendar'));$('#help').append(icon('info'));$('#help').onclick=help;
 $('#close').onclick=()=>modal.close();
 const index=date=>(Date.parse(date)-Date.parse(data.start))/86400000;
 const picker=calendar({
  dialog:$('#period-dialog'),min:data.start,max:shiftDay(data.start,data.days.length-1),
  range:()=>isKeyword?keywordRange:{from:shiftDay(data.start,first),to:shiftDay(data.start,last)},
  onSelect:({from,to})=>{
   if(isKeyword)keywordRange={from,to};else{first=index(from);last=index(to)}
   render();
  }
 });
 $('#period').onclick=()=>{
  picker.setBounds(isKeyword?earliest:data.start,isKeyword?latest:normalEnd);
  picker.open();
 };
 function render(){
  let [key,branch]=location.hash.slice(1).split('/');
  branch=branches.find(b=>encodeURIComponent(b)===branch);
  if(!Object.hasOwn(nav,key))key='home';
  const ads=key==='ads';
  isKeyword=key==='keywords';
  const collection=isKeyword?keywordPage(archive,keywordRange.from,keywordRange.to,data.live):null;
  const r=report(data,first,last,ads?scopes[0]:scope);
  document.querySelectorAll('.nav-item').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+key?'page':'false'));
  $('h1').textContent=$('#crumb').textContent=nav[key][0];$('#subtitle').textContent=nav[key][3];
  const {from,to}=picker.range();
  $('#range').textContent=from===to?from:from+' ~ '+to;
  $('#period .date-label').textContent=from===to?'하루':'기간';
  $('#scope').replaceChildren(ads?el('strong',scopes[0],'small'):options(scopes,scope,s=>{scope=s;render()}));
  if(isKeyword){
   const all=el('button','전체 누적','chip');
   all.setAttribute('aria-pressed',from===earliest&&to===latest);
   all.onclick=()=>{keywordRange={from:earliest,to:latest};render()};
   $('#scope').replaceChildren(all);
  }
  const copyText=collection?.summary||summary(r);
  $('#copy').onclick=async()=>{
    try{
     await navigator.clipboard.writeText(copyText);
     const msg=$('#notice');msg.hidden=false;msg.textContent=isKeyword?'키워드 요약을 복사했습니다.':'세 지점 요약을 복사했습니다.';
     clearTimeout(timer);timer=setTimeout(()=>msg.hidden=true,2200);
    }catch{open('통계 요약',el('pre',copyText))}
  };
  $('.timeline')?.cleanup();
  $('#view').replaceChildren(...(collection?.nodes||views(key,r,branch||'전체')));
  $('#foot').textContent='프로모터스  ·  '+to+'까지 선택  ·  한국 시간 기준  ·  '+(data.live?'새로고침하면 최신 자료를 불러옵니다.':'실시간 갱신 없음');
 }
 window.onhashchange=()=>{if(location.hash!=='#main'){render();if(location.hash.startsWith('#clicks/'))$('#view').lastElementChild.scrollIntoView();else window.scrollTo(0,0)}};
 render();
}
if(document.body.dataset.source==='live'){
 import('./live.js').then(module=>module.start(init)).catch(()=>{
  $('#access p').textContent='통계 화면을 불러오지 못했습니다. 새로고침해 주세요.';
 });
}else Promise.all(['/summary.json','/keywords.json'].map(url=>fetch(url).then(res=>res.json()))).then(init).catch(error=>{
 $('#view').textContent='방문 기록을 불러오지 못했습니다. 이 컴퓨터의 집계 파일을 확인하세요.';console.error(error);
});
