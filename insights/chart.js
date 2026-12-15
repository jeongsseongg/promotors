import {panel,el,options} from './ui.js';
function svg(tag,attrs,content){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(content!==undefined)node.textContent=content;
 return node;
}
function plot(r,values,output,width){
 const w=Math.max(232,width),h=192,left=24,right=w-21,base=h-26;
 const top=Math.max(4,Math.ceil(Math.max(...values)/4)*4);
 const x=i=>left+(right-left)*(values.length===1?.5:i/(values.length-1));
 const y=n=>base-(base-14)*n/top;
 const s=svg('svg',{viewBox:'0 0 '+w+' '+h,class:'chart',role:'group','aria-label':'날짜별 기록'});
 const fill=svg('linearGradient',{id:'wash',x1:0,x2:0,y1:0,y2:1});
 fill.append(svg('stop',{offset:0,'stop-color':'currentColor','stop-opacity':.19}),
   svg('stop',{offset:1,'stop-color':'currentColor','stop-opacity':.015}));
 const defs=svg('defs',{});defs.append(fill);s.append(defs);
 for(let i=0;i<=4;i++){
   const n=top*i/4;
   s.append(svg('path',{d:'M'+left+' '+y(n)+'H'+right,class:'guide'}),
     svg('text',{x:left-8,y:y(n)+4,'text-anchor':'end'},n));
 }
 const line=values.map((n,i)=>(i?'L':'M')+x(i)+' '+y(n)).join(' ');
 s.append(svg('path',{d:line+'V'+base+'H'+x(0)+'Z',fill:'url(#wash)'}),
   svg('path',{d:line,class:'trend'}));
 const marks=Math.min(values.length,Math.max(2,Math.floor(w/63)));
 for(let i=0;i<marks;i++){
   const j=Math.round(i*(values.length-1)/Math.max(1,marks-1));
   s.append(svg('text',{x:x(j),y:h-4,'text-anchor':'middle'},r.short(j+r.first)));
 }
 values.forEach((v,i)=>{
   const label=r.short(i+r.first)+' · '+v+'회';
   const dot=svg('circle',{cx:x(i),cy:y(v),r:3,class:'dot'});
   const hit=svg('rect',{x:x(i)-(right-left)/Math.max(1,values.length-1)/2,y:0,
     width:(right-left)/Math.max(1,values.length-1),height:base+4,fill:'transparent',tabindex:0,'aria-label':label});
   hit.onpointerenter=hit.onfocus=hit.onclick=()=>{
     s.querySelector('.picked')?.classList.remove('picked');
     dot.classList.add('picked');output.textContent=label;
   };
   s.append(dot,hit);
 });
 return s;
}
export function chart(r){
 const box=panel('날짜별 추이','','timeline');
 const node=el('div',undefined,'plot'),note=el('strong','','focus-day');
 const head=box.querySelector('.panel-heading');
 head.append(note);
 const labels=['방문','전화 클릭','예약 클릭'];
 let current=labels[0];
 const choose=label=>{
   current=label;
   const values=r.daily.map(d=>label===labels[0]?d.visits:label===labels[1]?
     new Set(r.calls.filter(e=>e.day===d.day).map(e=>e.id)).size:r.paid?d.interest:d.interestAll);
   const peak=Math.max(...values);
   note.textContent=peak?'최고 '+r.short(r.first+values.indexOf(peak))+' · '+peak+'회':'해당 기록 없음';
   node.replaceChildren(plot(r,values,note,node.clientWidth));
   controls.replaceChildren(options(labels,current,choose));
 };
 const controls=el('div');
 box.append(controls,node);
 const ro=new ResizeObserver(()=>{if(node.clientWidth)choose(current)});
 ro.observe(node);
 box.cleanup=()=>ro.disconnect();
 return box;
}
