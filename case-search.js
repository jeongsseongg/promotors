import {brandLogo} from './booking-vehicle/vehicle-picker.js';
import {brands, normalize} from './booking-vehicle/vehicle-catalog.js';
import {modelPhotos} from './booking-vehicle/model-photos.js';

const labels = {brand:'브랜드', model:'모델', job:'정비 항목', branch:'지점'};
const shortJobs = {
  coolant:'냉각수',vibration:'진동',oil:'오일 교환',suspension:'에어서스',brakes:'브레이크',
  battery:'배터리',warnings:'경고등',climate:'냉난방',leaks:'오일 누유',chassis:'하체 소음',
  driveline:'구동축',transmission:'변속 불량',belts:'외부벨트',timing:'타이밍벨트',starting:'시동',
  charging:'충전·방전',exhaust:'배기 계통',intake:'흡기·터보',ignition:'점화·예열',fuel:'연료 계통',
  tires:'타이어', 'wheel-sensors':'휠 센서',locks:'잠금장치',electronics:'전장 장치',lights:'조명',inspection:'중고차 점검'
};
const stock = new Map(brands.map(b=>[b.id,b]));
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};
const button = (cls, text) => {
  const node = el('button',cls,text);
  node.type = 'button';
  return node;
};
const field = placeholder => {
  const wrap = el('div','pm-vehicle-search');
  const input = el('input');
  input.type = 'search';
  input.autocomplete = 'off';
  input.placeholder = placeholder;
  input.setAttribute('aria-label',placeholder);
  wrap.append(el('span','pm-vehicle-search-icon'),input);
  return wrap;
};

function family(make,model) {
  const catalog = modelPhotos[make] || {};
  if (catalog[model]) return model;
  if (make==='bmw' && /^[1-7]\d\d/.test(model)) return model[0]+'시리즈';
  if (make==='benz') {
    if (model.startsWith('마이바흐')) return 'Maybach S-Class';
    if (model.startsWith('AMG GT')) return 'AMG GT';
    return (model.match(/^[A-Z]+/)?.[0] || '')+'-Class';
  }
  if (make==='mini' && model.startsWith('쿠퍼')) return 'Cooper 3도어';
  if (make==='lexus') return model.slice(0,2);
  if (make==='porsche' && model.includes('박스터')) return model.startsWith('718')?'718 박스터':'박스터';
  if (make==='lamborghini' && model==='우루스') return 'Urus';
  if (make==='bentley' && model==='벤테이가') return 'Bentayga';
  if (make==='ferrari' && model.startsWith('458')) return '458';
  return Object.keys(catalog).sort((a,b)=>b.length-a.length).find(key=>model.startsWith(key+' '));
}

const postImage = r=>!r.image?'/images/logo-lockup.png':'https://promotors-site.pages.dev/api/naver-blog?img='+encodeURIComponent(r.image);

function tile(kind, entry, data, active) {
  const {key,name,make,row,count} = entry;
  const link = kind==='branch' && document.querySelector('.feed-tabs [data-select="'+key+'"]');
  const item = link ? el('a','cf-tile') : button('cf-tile');
  item.dataset.key=key;
  if (link) {
    item.href = link.href;
    if(active) item.setAttribute('aria-current','page');
  } else item.setAttribute('aria-pressed',String(active));
  const modelPath = kind==='model' && modelPhotos[make]?.[family(make,name)];
  const path = kind==='brand'?data.cars[key]:kind==='branch'?data.shops[key]:
    modelPath ? new URL('./booking-vehicle/'+modelPath,import.meta.url).href : '';
  const img = el('img',!path?'cf-sample':kind==='branch'?'cf-shop':'cf-car');
  img.alt='';
  img.loading='lazy';
  img.src=path || postImage(row);
  const text = el('span','cf-name');
  if (kind==='brand' && stock.has(key)) text.append(brandLogo(key));
  text.append(el('strong','',name));
  const sub = kind==='model'?entry.maker+' · ':'';
  item.append(img,text,el('span','cf-total',sub+count+'건'));
  return item;
}

function optionsFor(kind, rows, data) {
  const options = new Map();
  for (const r of rows) {
    const keys = kind==='job'?r.jobs:[r[kind]];
    for (const key of keys) {
      if(!key) continue;
      const name = kind==='model'?r.model:data[kind][key];
      const id=kind==='model'?r.brand+'|'+key:key;
      if(!options.has(id)) options.set(id,{key,name,make:r.brand,maker:data.brand[r.brand],row:r,count:0});
      const entry=options.get(id);
      entry.count++;
      if (kind==='job' && entry.row.jobs.length>1 && r.jobs.length===1 && !r.shared) entry.row=r;
    }
  }
  if(kind==='branch') return Object.keys(data.branch).map(k=>options.get(k)).filter(Boolean);
  return [...options.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ko',{numeric:true}));
}

function searchText(r,data) {
  const maker = stock.get(r.brand);
  const aliases = {climate:'냉방 에어콘 에어컨',coolant:'부동액 냉각수',battery:'밧데리 배터리',oil:'오일',
    transmission:'미션 변속기',suspension:'서스펜션',tires:'타이어',chassis:'하체',charging:'발전기',
    exhaust:'배기',ignition:'점화',starting:'시동',vibration:'진동',warnings:'경고등'};
  const fluid = /변속기\s*오일|미션\s*오일/.test(r.text)?'미션오일 변속기오일':'';
  return normalize([r.title,r.text,r.model,r.brand,data.brand[r.brand],maker?.aliases,family(r.brand,r.model),data.branch[r.branch],
    fluid,...r.jobs.flatMap(k=>[shortJobs[k],aliases[k]])].join(' '));
}

function resultCard(r, data) {
  const a = el('a','cf-card');
  const img = el('img');
  img.src = postImage(r);
  img.loading='lazy';
  img.alt = r.image?r.title+' 정비 글 대표 사진':'프로모터스';
  const branch = data.branch[r.branch]||'프로모터스';
  const date = r.date.replaceAll('-','.');
  const text = el('div','cf-copy');
  text.append(el('span','cf-date',branch+' · '+date),el('strong','',r.title),el('span','cf-desc',r.text));
  a.href = r.path;
  a.append(img,text);
  return a;
}

function matches(r,state,skip) {
  return Object.entries(state).every(([k,value])=>!value||k===skip||(skip==='brand'&&k==='model')||
    (k==='job'?r.jobs.includes(value):r[k]===value));
}

function restore(state,locked,rows,url) {
  for(const k of ['brand','model','job','branch']) {
    const value = url.searchParams.get(k);
    if (value && k!==locked && rows.some(r=>matches(r,{...state,[k]:value}))) state[k]=value;
  }
}

function persist(state,locked,text) {
  const url = new URL(location.href);
  for(const [k,value] of Object.entries({...state,q:text.trim()})) {
    if(k===locked) continue;
    if(value) url.searchParams.set(k,value);
    else url.searchParams.delete(k);
  }
  if(url.href!==location.href) history.replaceState(history.state,'',url);
}

const paths={
  brand:'M12 2 21 7 21 17 12 22 3 17 3 7Z M3 7 12 12 21 7 M12 12V22',
  model:'M3 11 5.5 5H18.5L21 11V18H3Z M3 11H21 M6 14H8 M16 14H18 M5 18V20 M19 18V20',
  job:'M14 4a6 6 0 0 0-2 7L3 19a2 2 0 0 0 3 3l8-9a6 6 0 0 0 7-8l-4 4-3-3 4-4a6 6 0 0 0-4 2Z',
  branch:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6'
};
function icon(k) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[k]);
  svg.append(path);
  return svg;
}

function controls(root,state,locked,data) {
  const search=field('차종, 증상, 작업명으로 검색');
  const query=search.querySelector('input');
  const reset=button('cf-reset','초기화');
  reset.prepend(icon('reset'));
  const row=el('div','cf-query'), fields=el('div','cf-fields');
  const panel=el('div','cf-options');
  panel.id='case-options';
  const buttons={};
  for (const [k,label] of Object.entries(labels)) {
    if(k===locked && k!=='branch') continue;
    const btn=button('cf-field');
    btn.dataset.field=k;
    btn.setAttribute('aria-controls',panel.id);
    btn.append(icon(k),el('span','',label));
    fields.append(btn);
    buttons[k]=btn;
  }
  row.append(search,reset);
  root.append(row,fields,panel);
  const update=(active,opened)=>{
    reset.disabled=!active;
    for(const [k,btn] of Object.entries(buttons)) {
      const text=(k==='model'?state[k]:data[k][state[k]])||labels[k];
      btn.lastChild.textContent=k==='job' && state.job?shortJobs[state.job]||text:text;
      btn.title=text;
      btn.setAttribute('aria-label',labels[k]+' 선택 · '+text);
      btn.setAttribute('aria-expanded',String(opened===k));
      btn.classList.toggle('selected',!!state[k]);
    }
  };
  return {buttons,reset,query,update,panel};
}

function paintOptions(ui,kind,options,data,state,choose) {
  const {panel}=ui;
  panel.hidden=!kind;
  panel.replaceChildren();
  if(!kind) return;
  const grid=el('div','cf-grid cf-'+kind);
  const clear=button('cf-clear',labels[kind]+' 해제');
  const expand=button('cf-expand');
  const tools=el('div','cf-tools');
  const branchPage=kind==='branch' && document.querySelector('.feed-tabs');
  if (state[kind] && !branchPage) tools.append(clear);
  clear.onclick=()=>choose(null);
  let limit=6;
  const draw=()=>{
    const group=options.slice(0,limit);
    grid.classList.toggle("expanded",limit>6);
    grid.replaceChildren(...group.map(o=>{
      const card=tile(kind,o,data,o.key===state[kind]);
      if (!card.href) card.onclick=()=>choose(o.key===state[kind]?null:o);
      return card;
    }));
    if(!group.length) grid.append(el('span','cf-no-match','선택할 수 있는 항목이 없습니다.'));
    expand.textContent=limit===6?labels[kind]+' 전체 보기 ('+options.length+')':'접기';
    expand.setAttribute('aria-expanded',String(limit>6));
  };
  if(options.length>6) tools.append(expand);
  expand.onclick=()=>{
    limit=limit===6?options.length:6;
    draw();
    if(limit===6) grid.scrollIntoView({block:'nearest'});
    else grid.children[6]?.focus();
  };
  panel.append(grid);
  if(tools.childElementCount) panel.append(tools);
  draw();
}

function resultsFor(subset,data) {
  const output=document.querySelector('[data-case-results]');
  const live=document.querySelector('[data-feed]')?.closest('section');
  const list=output.querySelector('.cf-list');
  const count=output.querySelector('.cf-count');
  const more=output.querySelector('.cf-more');
  const empty=output.querySelector('.cf-empty');
  const pageSize=subset?12:6;
  return (filtered,active)=>{
    if(live) live.hidden=active;
    output.hidden=!!live && !active;
    if(output.hidden) return;
    count.textContent=(active?'검색 결과 ':'전체 작업 ')+filtered.length.toLocaleString('ko-KR')+'건';
    empty.hidden=!!filtered.length;
    let limit=0;
    const draw=()=>{
      limit+=pageSize;
      more.hidden=filtered.length<=limit;
      const visible=filtered.slice(0,limit);
      if(subset) {
        const shown=new Set(visible);
        subset.forEach(card=>card.hidden=!shown.has(data.rows[card.dataset.row]));
      } else list.replaceChildren(...visible.map(r=>resultCard(r,data)));
    };
    more.onclick=draw;
    draw();
  };
}

export async function mountSearch(root) {
  const response=await fetch('/case-index.json');
  if(!response.ok) throw Error('사례 목록 불러오기 실패');
  const data=await response.json();
  const scoped=document.querySelector('.catalog');
  const subset=scoped?[...scoped.querySelectorAll('article')]:null;
  const rows=subset?subset.map(card=>data.rows[card.dataset.row]):data.rows;
  for(const r of rows) r.search=searchText(r,data);
  const url=new URL(location.href);
  const state={brand:'',model:'',job:'',branch:''};
  const locked=Object.keys(state).find(k=>root.dataset[k]);
  if(locked) state[locked]=root.dataset[locked];
  restore(state,locked,rows,url);
  const ui=controls(root,state,locked,data);
  const results=resultsFor(subset,data);
  ui.query.value=url.searchParams.get('q')||'';
  const active=()=>!!ui.query.value.trim()||Object.keys(state).some(k=>k!==locked&&state[k]);
  let opened=active()?'':root.dataset.start;
  function choose(item) {
    const kind=opened;
    state[kind]=item?.key||'';
    if(kind==='brand') state.model='';
    if(kind==='model' && item) state.brand=item.make;
    opened=kind==='brand' && item?'model':'';
    render();
    const target=ui.buttons[opened||kind];
    target.focus({preventScroll:true});
    if(ui.query.getBoundingClientRect().top<0) root.scrollIntoView({block:'start'});
  }
  function render(refresh=true) {
    const terms=ui.query.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const possible=rows.filter(r=>terms.every(word=>r.search.includes(word)));
    ui.update(active(),opened);
    const choices=opened?optionsFor(opened,opened==='branch' && locked==='branch'?rows:
      possible.filter(r=>matches(r,state,opened)),data):[];
    paintOptions(ui,opened,choices,data,state,choose);
    if(refresh) results(possible.filter(r=>matches(r,state)),active());
    persist(state,locked,ui.query.value);
  }
  for(const [k,btn] of Object.entries(ui.buttons)) btn.onclick=()=>{
    opened=opened===k?'':k;
    render(false);
  };
  ui.reset.onclick=()=>{
    for(const k in state) if(k!==locked) state[k]='';
    ui.query.value='';
    opened=root.dataset.start;
    render();
  };
  ui.query.oninput=()=>{opened=ui.query.value?'':root.dataset.start;render();};
  render();
  root.hidden=false;
}
