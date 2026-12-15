import {el} from './ui.js';
const session=()=>sessionStorage.getItem('pm-auth-token')||localStorage.getItem('pm-auth-token')||'';
const status=document.querySelector('#access');
let stopped=false;
function lock(message){
 stopped=true;
 window.onhashchange=null;
 document.querySelectorAll('dialog[open]').forEach(el=>el.close());
 document.querySelector('.timeline')?.cleanup();
 document.body.replaceChildren(status);
 document.body.className='waiting';
 status.querySelector('p').textContent=message;
 status.querySelector('a').textContent='홈으로 돌아가기';
}
function denied(){lock('통합관리자만 통계를 볼 수 있습니다. 관리자 계정으로 다시 로그인해 주세요.')}
async function request(token,check=false){
 const {url,anon}=window.PROMOTORS_SUPABASE;
 if(!token||session()!==token){denied();return}
 const response=await fetch(url+'/rest/v1/rpc/pm_insights_v1',{
  method:'POST',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),
  headers:{apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
  body:JSON.stringify({p_token:token,p_check:check})
 });
 if([401,403].includes(response.status)||token!==session()){denied();return}
 if(!response.ok)throw Error('REPORT_UNAVAILABLE');
 return response.json();
}
function monitor(token,expiry){
 const check=async()=>{
  if(stopped||document.hidden)return;
  if(session()!==token||Date.now()>=expiry){denied();return}
  try{
   const access=await request(token,true);
   if(access&&!stopped&&!document.hidden)document.body.classList.remove('waiting');
  }catch{lock('권한을 다시 확인할 수 없습니다. 새로고침해 주세요.')}
 };
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   document.body.classList.add('waiting');
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  }else check();
 });
 window.addEventListener('storage',event=>{
  if(!event.key||event.key==='pm-auth-token')denied();
 });
 window.addEventListener('pagehide',()=>document.body.classList.add('waiting'));
 window.addEventListener('pageshow',event=>{if(event.persisted)check()});
 setInterval(check,60000);
}
function creatives(archive,start,end){
 const result=new Map();
 for(const [date,,,group,ad,r,,,,n] of archive){
  if(date<start||date>end)continue;
  const key=group+'|'+ad;
  if(!result.has(key))result.set(key,{group:group||'-',ad:ad||'-',days:new Map()});
  const days=result.get(key).days;
  if(!days.has(date))days.set(date,[(Date.parse(date)-Date.parse(start))/86400000,0,0]);
  days.get(date)[1]+=n;days.get(date)[2]+=n*r;
 }
 return [...result.values()].map(({group,ad,days})=>({group,ad,visits:[...days.values()]}));
}
export async function start(init){
 const token=session();
 if(!token){denied();return}
 try{
  await import('/config.js');
  const result=await request(token);
  if(!result||stopped)return;
  const {report,keywords,expires}=result;
  const archive=keywords.flat();
  const last=new Date(Date.parse(report.start)+(report.days.length-1)*86400000).toISOString().slice(0,10);
  report.creatives=creatives(archive,report.start,last);
  report.queries=[];
  report.live=true;
  document.querySelector('.sidebar-note div').textContent='통합관리자 전용';
  const back=el('a','관리자 홈','back-admin');back.href='/';
  document.querySelector('.preview-badge').replaceWith(back);
  init([report,archive]);
  monitor(token,Date.parse(expires));
  if(!document.hidden)document.body.classList.remove('waiting');
 }catch{lock('통계를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.')}
}
