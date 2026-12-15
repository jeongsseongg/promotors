const paths={
 home:'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10',
 form:'M8 4H5v17h14V4h-3M9 2h6v4H9zM8 11h8M8 15h6',
 click:'m6 3 13 9-6 1-3 6-4-16ZM15 16l4 5',
 source:'M4 20V10M10 20V4M16 20v-7M22 20V7',
 device:'M3 3h12v12H3zM6 20h6M9 15v5M18 9h5v12h-5z',
 arrow:'M5 12h14m-5-5 5 5-5 5',
 info:'M12 16v-4m0-4v-.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 calendar:'M3 5h18v16H3zM3 10h18M7 2v6m10-6v6',
 phone:'M8 3 4 5c-2 6 9 17 15 15l2-4-5-3-2 2-5-5 2-2-3-5Z',
 chat:'M21 11c0 5-5 8-10 8l-6 3 1-6c-2-1-3-3-3-5 0-5 4-8 9-8s9 3 9 8Z',
 check:'m5 12 4 4L19 6',
 clock:'M12 7v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 eye:'M2 12c5-9 15-9 20 0-5 9-15 9-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 warn:'M12 3 2 21h20L12 3ZM12 9v5m0 3v.1',
 chevron:'m9 5 7 7-7 7',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
};
export function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[name]||paths.grid);svg.append(p);return svg;
}
export function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
export function pill(text,tone='neutral'){return el('span',text,'pill '+tone);}
export function action(label,view,cls='text-link'){
 const a=el('a',undefined,cls);a.href='#'+view;a.append(el('span',label),icon('arrow'));return a;
}
export function panel(title,description='',cls=''){
 const p=el('section',undefined,'panel '+cls),head=el('div',undefined,'panel-heading'),copy=el('div');copy.append(el('h2',title));if(description)copy.append(el('p',description));head.append(copy);p.append(head);return p;
}
export function stat(label,value,note,name,cls=''){
 const p=el('article',undefined,'stat '+cls),top=el('div',undefined,'stat-top');top.append(el('span',label),icon(name));
 p.append(top,el('strong',String(value),'stat-value'),el('p',note,'stat-note'));return p;
}
export function meter(value,total,cls=''){
 const m=el('meter',undefined,'bar-meter '+cls);m.min=0;m.max=Math.max(1,total);m.value=value;m.setAttribute('aria-label',`${value} / ${total}`);return m;
}
export function listRow(title,sub,value,name='grid',cls=''){
 const row=el('div',undefined,'list-row '+cls),mark=el('span',undefined,'row-icon');mark.append(icon(name));
 const copy=el('div',undefined,'row-copy');copy.append(el('strong',title));if(sub)copy.append(el('small',sub));row.append(mark,copy,el('strong',String(value),'row-value'));return row;
}
export function sectionLink(p,label,view){p.querySelector('.panel-heading').append(action(label,view));return p;}
export const pct=(a,b)=>b?(a/b*100).toFixed(1)+'%':'—';
export const count=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('ko-KR'):'미수집';
export function button(label,run,cls='chip'){
 const b=el('button',label,cls);b.type='button';b.onclick=run;return b;
}
export function options(labels,current,choose){
 const group=el('div',undefined,'chips');
 labels.forEach(label=>{
  const b=button(label,()=>choose(label));
  b.setAttribute('aria-pressed',label===current);
  group.append(b);
 });
 return group;
}
export function detail(title,text){
 const node=el('details');node.append(el('summary',title),el('p',text));return node;
}
export function line(title,value,total,sub=''){
 const row=el('div',undefined,'platform-row'),head=el('div',undefined,'platform-line');
 head.append(el('strong',title),el('span',value+'회  ·  '+pct(value,total)));
 row.append(head,meter(value,total));if(sub)row.append(el('small',sub));return row;
}
export function grid(...items){
 const g=el('div',undefined,'pair');g.append(...items);return g;
}
