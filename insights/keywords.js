import {el,panel,stat,button,options,detail} from './ui.js';
import {table,exportTable} from './paths.js';
import {branches} from './report.js';

const labels=['고객이 검색한 말','광고에 등록한 키워드'];
const number=n=>n.toLocaleString('ko-KR');
const sum=a=>a.reduce((s,n)=>s+n,0);
const offices=['지점 미확인',...branches];
const headers=['방문일','고객이 검색한 말','등록 키워드','광고그룹 끝자리','광고 끝자리','방문','예약 버튼을 누른 방문',
 '전화 버튼을 누른 방문',...['전화 클릭','접수','취소'].flatMap(label=>offices.map(b=>b+' '+label))];
function csv(rows){
 exportTable(headers,rows.map(([d,q,k,g,a,r,c,b,x,n])=>[d,q||'미확인',k||'미확인',g,a,n,n*r,
  sum(c)?n:0,...[...c,...b,...x].map(v=>v*n)]),'프로모터스_키워드_누적');
}
function totals(rows){
 const t={visits:0,interest:0,phone:0,clicks:0,booked:0,cancel:0,branches:new Set()};
 for(const [,,,,,r,c,b,x,n] of rows){
  t.visits+=n;t.interest+=n*r;t.phone+=sum(c)?n:0;t.clicks+=sum(c)*n;
  t.booked+=sum(b)*n;t.cancel+=sum(x)*n;
  offices.forEach((name,i)=>{if(c[i]||b[i])t.branches.add(name)});
 }
 return t;
}
function cards(rows){
 const t=totals(rows),grid=el('div',undefined,'stats-grid');
 const known=rows.filter(r=>r[1]);
 const names=new Set(known.map(r=>r[1])).size;
 const registered=new Set(rows.map(r=>r[2]).filter(Boolean)).size;
 grid.append(stat('광고 방문',number(t.visits)+'회','네이버 검색광고','source','primary-stat'),
  stat('실제 검색어',number(names)+'개','검색어 미확인 '+number(t.visits-totals(known).visits)+'회','eye'),
  stat('등록 키워드',number(registered)+'개','확인된 방문 '+number(totals(rows.filter(r=>r[2])).visits)+'회','form'),
  stat('예약 접수',number(t.booked)+'건','취소 '+t.cancel+'건 · 취소 제외 '+(t.booked-t.cancel)+'건','calendar'));
 return grid;
}
function grouped(rows,column,filter,sort){
 const map=new Map(),query=filter.trim().toLowerCase();
 for(const row of rows){
  const word=row[column]||'미확인';
  if(query&&!word.toLowerCase().includes(query))continue;
  if(!map.has(word))map.set(word,[]);
  map.get(word).push(row);
 }
 return [...map].map(([word,batch])=>({word,batch,...totals(batch),last:batch.at(-1)[0]}))
  .sort((a,b)=>(sort==='last'?b.last.localeCompare(a.last):b[sort]-a[sort])||
   b.visits-a.visits||a.word.localeCompare(b.word,'ko'));
}
function detailsOf(item,column){
 const node=el('details');node.className='kw-detail';
 node.append(el('summary',item.word));
 const first=item.batch[0][0];
 node.append(el('p','첫 방문 '+first+' · 최근 방문 '+item.last));
 const other=new Set(item.batch.map(r=>r[column===1?2:1]||'미확인'));
 node.append(el('p',(column===1?'등록 키워드':'실제 검색어')+' · '+[...other].join(', ')));
 offices.forEach((name,i)=>{
  const [calls,saved,cancelled]=[6,7,8].map(j=>sum(item.batch.map(r=>r[j][i]*r[9])));
  if(calls||saved)node.append(el('p',name+' · 전화 클릭 '+calls+'번 · 예약 '+saved+'건 · 취소 '+cancelled+'건'));
 });
 const routes=el('details');
 routes.append(el('summary','광고그룹과 광고별 결과'));
 const pairs=new Map();
 for(const row of item.batch){
  const key=(row[3]||'미확인')+' / '+(row[4]||'미확인')+' · '+(row[column===1?2:1]||'미확인');
  if(!pairs.has(key))pairs.set(key,[]);
  pairs.get(key).push(row);
 }
 routes.append(el('small','광고그룹 / 광고 끝자리 · '+(column===1?'등록 키워드':'실제 검색어')));
 for(const [key,batch] of pairs){
  const result=totals(batch);
  routes.append(el('p',key+' · 방문 '+result.visits+'회'));
  offices.forEach((name,i)=>{
   const [calls,saved,cancelled]=[6,7,8].map(j=>sum(batch.map(r=>r[j][i]*r[9])));
   if(calls||saved)routes.append(el('small',name+' 전화 '+calls+'번 · 접수 '+saved+'건 · 취소 '+cancelled+'건'));
  });
 }
 node.append(routes);
 return node;
}
function viewRows(items,column){
 return table([column===1?'실제 검색어':'등록 키워드','방문','예약 클릭','전화 클릭','예약 접수','취소','전화·접수 지점'],
 items.map(x=>[detailsOf(x,column),number(x.visits)+'회',x.interest+'회',x.phone+'회',
 x.booked+'건',x.cancel+'건',[...x.branches].join(' · ')||'—']));
}
function list(rows){
 const box=panel('검색어와 지점별 결과','검색어를 누르면 첫 방문일, 최근 방문일과 연결된 광고·지점을 볼 수 있습니다.','keyword-list');
 const tabs=el('div'),filters=el('div',undefined,'search'),result=el('div'),pages=el('div',undefined,'kw-pages');
 let column=1,page=0,items=[];
 const input=el('input');input.type='search';input.setAttribute('aria-label','키워드 찾기');
 const sort=el('select');sort.setAttribute('aria-label','정렬');
 for(const [key,name] of Object.entries({visits:'방문 많은 순',last:'최근 방문 순',interest:'예약 클릭 순',phone:'전화 클릭 순',booked:'접수 많은 순'})){
  sort.add(new Option(name,key));
 }
 const save=button('전체 표 저장',()=>csv(items.flatMap(x=>x.batch)),'date-button');
 const counter=el('p',undefined,'small');
 const size=20;
 function paint(){
  const max=Math.ceil(items.length/size);
  const go=n=>{page=n;paint();box.scrollIntoView({block:'start'})};
  const prev=button('이전',()=>go(page-1)),next=button('다음',()=>go(page+1));
  prev.disabled=page===0;next.disabled=page+1>=max;
  result.replaceChildren(viewRows(items.slice(page*size,page*size+size),column));
  pages.replaceChildren(prev,el('span',(max?page+1:0)+' / '+max),next);
 }
 function search(){
  page=0;items=grouped(rows,column,input.value,sort.value);
  const count=items.filter(x=>x.word!=='미확인').length;
  const n=sum(items.map(x=>x.visits));
  counter.textContent='서로 다른 단어 '+number(count)+'개 · 방문 '+number(n)+'회 · 한 번만 찾은 단어도 포함합니다.';
  save.disabled=!items.length;
  save.textContent=input.value.trim()?'검색 결과 저장':'전체 표 저장';
  paint();
 }
 function pick(label){
  column=labels.indexOf(label)+1;input.placeholder=label+' 찾기';input.value='';
  tabs.replaceChildren(options(labels,label,pick));search();
 }
 input.oninput=sort.onchange=search;filters.append(input,sort,save);
 pick(labels[0]);box.append(tabs,filters,counter,result,pages);
 return box;
}
function importPanel(){
 const box=panel('누적 보관 안내','날짜를 바꿔도 원래 기록은 남습니다. 이 컴퓨터에 저장하며 자동으로 갱신되지는 않습니다.');
 box.append(detail('검색어가 미확인인 이유','방문 기록에 실제 검색어가 없으면 등록 키워드로 대신 채우지 않습니다. 전화와 예약 클릭은 같은 방문에서 한 번씩 셉니다.'));
 const form=el('details'),text=el('textarea'),note=el('p',undefined,'small');
 text.setAttribute('aria-label','익명 집계 자료');text.placeholder='프로모터스 키워드 집계 자료만 붙여넣으세요.';text.spellcheck=false;
 note.setAttribute('role','status');
 const add=button('누적 저장',async()=>{
  add.disabled=true;
  try{
   const res=await fetch('/keywords.json',{method:'POST',headers:{'Content-Type':'application/json'},body:text.value});
   if(!res.ok)throw Error();
   text.value='';
   note.textContent=res.status===201?'저장했습니다. 새로고침하면 반영됩니다.':'이미 보관한 자료입니다.';
  }catch{note.textContent='저장하지 못했습니다. 집계 형식과 개인정보 포함 여부를 확인하세요.'}
  finally{add.disabled=false}
 },'date-button');
 form.append(el('summary','집계 자료 추가'),text,add,note);box.append(form);return box;
}
export function keywordPage(rows,from,to,live=false){
 const selected=rows.filter(row=>row[0]>=from&&row[0]<=to);
 const t=totals(selected);
 const summary=['프로모터스 네이버 검색광고 · '+from+' ~ '+to,
 '광고 방문 '+t.visits+'회 · 실제 검색어 '+new Set(selected.map(row=>row[1]).filter(Boolean)).size+'개',
 '전화 버튼을 누른 방문 '+t.phone+'회 · 예약 접수 '+t.booked+'건 · 취소 '+t.cancel+'건'].join('\n');
 const note=live?panel('누적 보관 안내','날짜를 바꿔도 검색어 기록은 유지됩니다. 전달되지 않은 검색어는 미확인으로 표시합니다.'):importPanel();
 return {nodes:[cards(selected),list(selected),note],summary};
}
export function querySeries(rows,start,end){
 const result=new Map();
 for(const [d,q,,,,r,,,,n] of rows){
  if(d<start||d>end)continue;
  const name=q||'미확인';
  if(!result.has(name))result.set(name,new Map());
  const days=result.get(name);
  if(!days.has(d))days.set(d,[(Date.parse(d)-Date.parse(start))/86400000,0,0]);
  days.get(d)[1]+=n;days.get(d)[2]+=n*r;
 }
 return [...result].map(([query,days])=>({query,visits:[...days.values()]}));
}
