import {el as node} from './ui.js';
import {seoulToday,validateDateRange} from './date-range.js';
import {iso,monthStart,shiftMonth,calendarPresets,quickRange} from './calendar-presets.js';
import {calendarMonth,keyboardDate} from './calendar-grid.js';
const button=(text,name,cls)=>{const b=node('button',text,cls);b.type='button';if(name)b.setAttribute('aria-label',name);return b;};
const display=value=>value.replaceAll('-','.')+'.';
export function calendar(options){return new CalendarPicker(options);}
class CalendarPicker{
  constructor({dialog,range,min,max,onSelect,today=seoulToday,compact=()=>typeof matchMedia==='function'&&matchMedia('(max-width:600px)').matches}){
    Object.assign(this,{dialog,range,min,max,onSelect,today,compact});this.controls();this.quickControls();this.layout();
    this.start.addEventListener('click',()=>this.endpoint('start'));
    this.end.addEventListener('click',()=>this.endpoint('end'));
    this.cancel.addEventListener('click',()=>dialog.close());
    this.apply.addEventListener('click',()=>{if(this.apply.disabled)return;dialog.close();onSelect({...this.selection});});
    if(typeof ResizeObserver==='function'){
      this.resize=new ResizeObserver(()=>{
        if(this.dialog.open&&this.compact()!==this.renderedCompact)this.draw();
        this.revealPreset();
      });this.resize.observe(dialog);
    }
  }
  dates(key){
    const range=quickRange(key,this.today());
    if(['this_month','this_week'].includes(key)&&range.to>this.max&&range.from<=this.max)range.to=this.max;
    return range;
  }
  available(key){
    const {from,to}=this.dates(key);
    return from>=this.min&&to<=this.max;
  }
  controls(){
    this.start=button('','시작일 선택','calendar-date');this.end=button('','종료일 선택','calendar-date');
    this.cancel=button('취소',null,'calendar-cancel');this.apply=button('확인','선택 기간 조회','calendar-confirm');
    this.label=node('strong');this.months=node('div',undefined,'calendar-months');
    this.status=node('p',undefined,'calendar-help');this.status.id='calendar-status';this.status.setAttribute('role','status');
    this.nav=node('div',undefined,'calendar-nav');this.navButtons=[];
    for(const [text,label,offset]of [['«','이전 해',-12],['‹','이전 달',-1],['›','다음 달',1],['»','다음 해',12]]){
      const b=button(text,label);b.addEventListener('click',()=>this.move(offset));this.navButtons.push({b,offset});
    }
    this.nav.append(this.navButtons[0].b,this.navButtons[1].b,this.label,this.navButtons[2].b,this.navButtons[3].b);
  }
  quickControls(){
    this.quick=node('div',undefined,'calendar-quick');this.quick.setAttribute('aria-label','간편 기간 선택');this.quickButtons=[];
    for(const [key,label,name]of [['today','오늘','오늘 빠른 선택'],['yesterday','어제','어제 빠른 선택'],['days7_previous','7일','최근 7일 빠른 선택'],['this_month','이번달','이번달 빠른 선택']]){
      const b=button(label,name,'calendar-shortcut');b.disabled=!this.available(key);b.addEventListener('click',()=>this.preset(key));this.quick.append(b);this.quickButtons.push({b,key});
    }
    this.more=node('select',undefined,'calendar-more');this.more.setAttribute('aria-label','다른 기간 선택');
    const empty=node('option','더보기');empty.value='';this.more.append(empty);
    for(const [key,label]of calendarPresets){const option=node('option',label);option.value=key;option.disabled=!this.available(key);this.more.append(option);}
    this.more.addEventListener('change',()=>{if(this.more.value)this.preset(this.more.value);this.more.value='';});
    const moreControl=node('label',undefined,'calendar-more-control'),moreIcon=node('span','⋯');
    moreIcon.setAttribute('aria-hidden','true');moreControl.title='다른 기간 선택';moreControl.append(moreIcon,this.more);this.quick.append(moreControl);
  }
  layout(){
    const title=node('h2','조회 기간 선택');title.id='period-title';
    const top=node('header',undefined,'calendar-heading');top.append(title,node('span','한국 시간 · '+display(this.min)+' ~ '+display(this.max)));
    this.presets=node('nav',undefined,'calendar-presets');this.presets.setAttribute('aria-label','빠른 기간 선택');this.presetButtons=[];
    for(const [key,label]of calendarPresets){
      const b=button(label,null,'calendar-preset');b.dataset.preset=key;b.disabled=!this.available(key);
      b.addEventListener('click',()=>this.preset(key));this.presets.append(b);this.presetButtons.push({b,key});
    }
    const fields=node('div',undefined,'calendar-dates');fields.append(this.start,node('span','→','calendar-range-arrow'),this.end);
    const weekdays=node('div',undefined,'calendar-weekdays');
    for(const d of ['일','월','화','수','목','금','토'])weekdays.append(node('span',d,'calendar-weekday'));
    const pane=node('div',undefined,'calendar-pane');pane.append(fields,this.nav,weekdays,this.months);
    const body=node('div',undefined,'calendar-body');body.append(this.presets,pane);
    const footer=node('footer',undefined,'calendar-footer'),actions=node('div',undefined,'calendar-actions');
    actions.append(this.cancel,this.apply);footer.append(this.status,actions);
    this.dialog.classList.add('calendar-picker');this.dialog.setAttribute('aria-describedby',this.status.id);
    this.dialog.replaceChildren(top,this.quick,body,footer);
  }
  setBounds(min,max){
    this.min=min;this.max=max;
    this.dialog.querySelector('.calendar-heading span').textContent='한국 시간 · '+display(min)+' ~ '+display(max);
    for(const {b,key} of [...this.presetButtons,...this.quickButtons])b.disabled=!this.available(key);
    for(const opt of this.more.options)if(opt.value)opt.disabled=!this.available(opt.value);
  }
  open(){
    this.selection={...this.range()};this.month=monthStart(this.selection.to);this.phase='start';this.pending=false;
    this.focusDate=this.selection.to;this.presetKey=calendarPresets.find(([key])=>JSON.stringify(this.dates(key))===JSON.stringify(this.selection))?.[0];
    this.draw();this.dialog.showModal();
    this.revealPreset();
    this.start.focus?.({preventScroll:true});
  }
  revealPreset(){
    if(this.dialog.open&&!this.compact())this.presetButtons.find(row=>row.key===this.presetKey)?.b.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
  preset(key){
    if(!this.available(key))return;
    this.selection=this.dates(key);this.presetKey=key;this.phase='start';this.pending=false;
    this.focusDate=this.compact()?this.selection.to:this.selection.from;this.month=monthStart(this.focusDate);this.draw();
  }
  endpoint(phase){
    this.phase=phase;this.pending=false;const value=this.selection[phase==='start'?'from':'to'];
    this.month=monthStart(value);this.focusDate=value;this.draw();
  }
  choose(value){
    if(value<this.min||value>this.max)return;
    if(this.phase==='start'){this.selection={from:value,to:value};this.phase='end';this.pending=true;}
    else{const first=this.selection.from;this.selection={from:value<first?value:first,to:value<first?first:value};this.phase='start';this.pending=false;}
    this.presetKey=null;this.focusDate=value;this.draw(true);
  }
  canMove(offset){
    const next=shiftMonth(iso(this.month),offset);
    return next>=iso(monthStart(this.min))&&next<=iso(monthStart(this.max));
  }
  move(offset){
    const target=monthStart(shiftMonth(iso(this.month),offset));
    if(!this.canMove(offset))return;
    this.month=target;this.focusDate=iso(target)<this.min?this.min:iso(target);this.draw();
  }
  key(event,value){
    const target=keyboardDate(event.key,value);if(!target)return;event.preventDefault();
    if(target<this.min||target>this.max)return;this.focusDate=target;
    const last=shiftMonth(iso(this.month),this.compact()?1:3);
    if(target<iso(this.month)||target>=last)this.month=monthStart(target);
    this.draw(true);
  }
  draw(focus=false){
    const compact=this.compact();this.renderedCompact=compact;
    const top=this.months.scrollTop;this.months.replaceChildren();
    for(let i=0;i<(compact?1:3)&&shiftMonth(iso(this.month),i)<=this.max;i++)this.months.append(calendarMonth(monthStart(shiftMonth(iso(this.month),i)),{
      selection:this.selection,today:this.today(),min:this.min,max:this.max,focusDate:this.focusDate,onChoose:value=>this.choose(value),onKey:(e,value)=>this.key(e,value)}));
    this.months.scrollTop=focus?top:0;
    this.label.textContent=`${this.month.getUTCFullYear()}년 ${this.month.getUTCMonth()+1}월`;
    for(const {b,offset}of this.navButtons)b.disabled=!this.canMove(offset);
    this.start.textContent=display(this.selection.from);this.end.textContent=display(this.selection.to);
    this.start.setAttribute('aria-pressed',String(this.phase==='start'));this.end.setAttribute('aria-pressed',String(this.phase==='end'));
    for(const {b,key}of this.presetButtons)b.setAttribute('aria-pressed',String(key===this.presetKey));
    for(const {b,key}of this.quickButtons)b.setAttribute('aria-pressed',String(key===this.presetKey));
    const error=validateDateRange(this.selection.from,this.selection.to,this.today());
    const days=(Date.parse(this.selection.to)-Date.parse(this.selection.from))/86400000+1;
    const shortHint=days+'일 선택'+(this.presetKey?.endsWith('_previous')?' · 오늘 제외':['this_week','last_week'].includes(this.presetKey)?' · 월~일 기준':'');
    const tip=compact?shortHint:shortHint+' · 시작일과 종료일을 선택한 뒤 확인을 누르세요.';
    this.status.textContent=error||(this.pending?'종료일을 선택해 주세요. 같은 날을 다시 누르면 하루만 조회합니다.':tip);
    this.apply.disabled=Boolean(error)||this.pending;
    if(focus)this.months.querySelector('[data-date="'+this.focusDate+'"]')?.focus();
  }
}
