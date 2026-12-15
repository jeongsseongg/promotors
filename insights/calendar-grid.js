import {el as node} from './ui.js';
import {iso,parse,shiftMonth,shiftDay} from './calendar-presets.js';
export function calendarMonth(month,{selection,today,min,max,onChoose,onKey,focusDate}){
  const section=node('section',undefined,'calendar-month-block'),title=node('h3',`${month.getUTCFullYear()}년 ${month.getUTCMonth()+1}월`);
  title.id='calendar-month-'+iso(month).slice(0,7);section.setAttribute('aria-labelledby',title.id);
  const grid=node('div',undefined,'calendar-grid');
  for(let i=0;i<month.getUTCDay();i++)grid.append(node('span',undefined,'calendar-empty'));
  const last=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
  for(let day=1;day<=last;day++){
    const date=new Date(month);date.setUTCDate(day);const value=iso(date),b=node('button',undefined,'calendar-day');
    b.append(node('span',String(day)));
    b.type='button';b.dataset.date=value;b.disabled=value<min||value>max;b.tabIndex=value===focusDate?0:-1;
    b.setAttribute('aria-label',value);b.setAttribute('aria-pressed',String(value>=selection.from&&value<=selection.to));
    if(value>=selection.from&&value<=selection.to)b.classList.add('in-range');
    if(value===selection.from)b.classList.add('range-start','range-edge');
    if(value===selection.to)b.classList.add('range-end','range-edge');
    if(value===today){b.classList.add('calendar-today');b.setAttribute('aria-current','date');}
    b.addEventListener('click',()=>onChoose(value));b.addEventListener('keydown',event=>onKey(event,value));grid.append(b);
  }
  section.append(title,grid);return section;
}
export function keyboardDate(key,value){
  const days={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
  if(Object.hasOwn(days,key))return shiftDay(value,days[key]);
  if(key==='PageUp')return shiftMonth(value,-1);if(key==='PageDown')return shiftMonth(value,1);
  if(key==='Home')return shiftDay(value,-parse(value).getUTCDay());
  if(key==='End')return shiftDay(value,6-parse(value).getUTCDay());
  return null;
}
