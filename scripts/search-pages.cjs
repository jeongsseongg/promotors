const fs = require('node:fs');
const path = require('node:path');
const { branches, topics, brands, pictures } = require('./repair-records.cjs');
const {route,details,writeSitemap} = require('./repair-pages.cjs');
const archive = require('./repair-archive.json');
const updates = require('./repair-updates.json');
const notes = require('./repair-notes.json');
for (const post of updates) {
  if (!/^\d{9,15}$/.test(post.id) || !['lsh861124','yjjs01251'].includes(post.blog) ||
      (post.branch && !branches[post.branch]) || !post.sourceTitle || !post.cars.length) throw Error('자동 수집 데이터 오류');
  if (post.cars.some(c=>c.brand==='other') && !archive.brands.some(b=>b.slug==='other'))
    archive.brands.push({slug:'other',name:'기타 차량'});
  if (post.cars.some(c=>c.topics.includes('general')))
    archive.categories.general=['기타 정비','어떤 작업을 진행했나요?','프로모터스 지점별 기타 정비 기록과 네이버 원문을 확인하세요.','차종과 주행거리, 정비를 원하는 항목을 알려주세요.'];
  archive.posts.push(post);
}
const allBrands = Object.fromEntries(archive.brands.map(b=>[b.slug,b]));
const featured = Object.values(topics).flatMap(t=>t.cases);
const original = new Map(featured.map(row=>[row[2],row]));
const sources = new Map();
for (const [key, [name,question,summary,note]] of Object.entries(archive.categories)) {
  topics[key] = {name,question,summary,note,cases:[]};
}

function collect(post, car) {
  const {branch,date,id,blog,image} = post;
  const make = allBrands[car.brand];
  const name = make.name + ' ' + car.model + (car.chassis ? ' ' + car.chassis : '');
  const chosen = original.get(id);
  const row = chosen && (post.cars.length===1 || chosen[3]===name)
    ? chosen.slice() : [branch,date,id,name,car.text];
  row.path = route(id,car.variant);
  row.sourceTitle = post.sourceTitle;
  const note = notes[row.path.split('/').at(-2)];
  row.heading = note?.heading;
  row.excerpts = note?.excerpts || post.excerpts || [];
  if (note?.summary) row[4] = note.summary;
  row.preview = row[4].length <= 15 && row.excerpts.length
    ? row[4] + ' · ' + row.excerpts[0] : row[4];
  row.parts = note?.summary ? [] : (post.parts||[]);
  row.work = car.text;
  if (updates.includes(post)) row.automatic=true;
  row.model = car.model;
  row.make = car.brand;
  row.jobs = car.topics;
  row.shared = post.cars.length>1;
  sources.set(id,blog);
  pictures[id] ||= image;
  for (const job of car.topics) if (!topics[job]) throw Error('정비 분류 오류 '+job);
  return row;
}
const catalog = archive.posts.flatMap(p=>p.cars.map(c=>collect(p,c)))
  .sort((a,b)=>b[1].localeCompare(a[1]) || b[2].localeCompare(a[2]));
const postUrl = (key,id) => 'https://blog.naver.com/' + (sources.get(id)||branches[key].blog) + '/' + id;
const summaryOf = rows => [...new Set(rows.map(r=>r.model))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));

function resultArea(cards='') {
  return `<div data-case-results ${cards?'':'class="wrap cf-results" hidden'}>
    <div class="cf-count" role="status"></div>
        <div class="cf-empty" hidden>조건에 맞는 사례가 없습니다. 검색어나 필터를 변경해 보세요.</div>
        <div class="cf-list">${cards}</div>
        <button class="cf-more" type="button" hidden>더 보기</button>
  </div>`;
}

function catalogList(rows) {
  return '<div class="catalog">'+resultArea(rows.map(r=>record(r,null,catalog.indexOf(r))).join(''))+'</div>';
}

function withFinder(page) {
  const title = page.url==='/cases/'?'브랜드·증상·지점별 전체 목록':page.url==='/cases/brands/'?'전체 브랜드와 모델 보기':'전체 증상과 정비 항목 보기';
  page.picker=page.url==='/cases/symptoms/'?'data-start="job"':'data-start="brand"';
  page.body=resultArea()+'<details class="cf-directory"><summary class="wrap">'+title+'</summary>'+page.body+'</details>';
  return page;
}

function writeCatalog(out) {
  const names = (table,prop) => Object.fromEntries(entries(table).map(([k,v])=>[k,v[prop]]));
  const rows = catalog.map(r=>({
    branch:r[0],date:r[1],id:r[2],title:r[3],text:r.preview,brand:r.make,model:r.model,
    path:r.path,jobs:r.jobs,blog:sources.get(r[2]),image:pictures[r[2]],shared:r.shared
  }));
  fs.writeFileSync(path.join(out,'case-links.json'),JSON.stringify(archive.posts.map(p=>p.id)));
  const data = {brand:names(allBrands,'name'),job:names(topics,'name'),branch:names(branches,'label'),rows};
  data.cars = Object.fromEntries(archive.brands.filter(b=>b.image).map(b=>[b.slug,
    '/booking-vehicle/generated-model-photos/'+b.slug+'/model-'+b.image+'.webp']));
  data.shops = Object.fromEntries(entries(branches).map(([k,b])=>[k,photo(b)]));
  fs.writeFileSync(path.join(out,'case-index.json'),JSON.stringify(data));
}

const base = 'https://www.promotors.kr';
const logo = '/images/logo-lockup.png';
const photo = b => 'https://ytigiculewerivyytxza.supabase.co/storage/v1/object/public/promotors-public/' + b.photo;
const esc = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const menu = { '/branches/': '지점 안내', '/cases/': '정비사례', '/documents/': '예약 안내' };
const parents = {...menu, '/cases/brands/':'브랜드별 정비사례', '/cases/symptoms/':'증상별 정비사례'};
const link = (url, name) => `<a href="${esc(url)}">${esc(name)}</a>`;
const address = b => `경기 ${b.city} ${b.street}`;
const branchLink = key => !key ? '프로모터스' : link('/branches/' + key + '/', branches[key].label);
const topicLink = key => link('/cases/' + key + '/', topics[key].name);
const entries = Object.entries;

function layout({url, title, heading, summary, body, parent, parentLabel, image, intro, cover, picker, type = 'CollectionPage'}) {
  const canonical = base + url;
  const nav = entries(menu).map(([href,name]) => link(href,name)).join('');
  const article=type==='Article';
  const crumb = parent ? link(parent,parentLabel||parents[parent]) : link('/','프로모터스 홈');
  const first = picker ? `<div class="hero cf-hero"><div class="wrap">
    <div class="cf-intro"><div><div class="back">← ${crumb}</div>
    <h1 itemprop="name">${esc(heading || title)}</h1>
    ${intro || '<p itemprop="description">'+esc(summary)+'</p>'}</div>
    <a class="action" href="/?reserve=1">정비 예약하기</a></div>
    </div></div><div class="wrap cf-dock" id="records"><div class="case-finder" data-finder ${picker} hidden></div></div>`
    : `<div class="hero"><div class="wrap${image || cover ? ' split' : ''}"><div>
<div class="back">← ${crumb}</div>
<h1 itemprop="${article?'headline':'name'}">${esc(heading || title)}</h1>
${intro || `<p itemprop="description">${esc(summary)}</p>`}
<a class="action" href="/?reserve=1">정비 예약하기</a>
</div>${image ? `<img itemprop="image" src="${image}" alt="${heading} 지점 안내">` : article ? `<img itemprop="image" fetchpriority="high" src="${esc(picture(cover[2]))}" alt="${pictures[cover[2]]?esc(cover[3])+' 정비 기록 대표 사진':'프로모터스'}">` : cover ? pictureLink(cover,true) : ''}</div></div>`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | 프로모터스</title>
<meta name="description" content="${esc(summary)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${article?'article':'website'}">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="프로모터스">
<meta property="og:title" content="${esc(title)} | 프로모터스">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${esc(image || (cover ? picture(cover[2]) : base+logo))}">
<link rel="icon" href="/images/logo-icon.png">
<link rel="stylesheet" href="/fonts/pretendard/pretendard.css">
<link rel="stylesheet" href="/search-pages.css">
<link rel="stylesheet" href="/booking-vehicle/reservation.css">
<link rel="stylesheet" href="/booking-vehicle/vehicle-picker.css">
<link rel="stylesheet" href="/case-search.css">
${article?'':'<script type="module" src="/case-feed.js"></script>'}
</head>
<body>
<header><div class="wrap"><a href="/"><img src="${logo}" alt="프로모터스 홈"></a>
<nav aria-label="주요 메뉴">${nav}</nav></div></header>
<main itemscope itemtype="https://schema.org/${type}">
<link itemprop="url" href="${canonical}">
${article?'<meta itemprop="description" content="'+esc(summary)+'">':''}
${first}${body}</main>
<footer><div class="wrap"><strong>프로모터스</strong><nav aria-label="지점">${Object.keys(branches).map(branchLink).join('')}</nav>
${link('/privacy/','개인정보 처리방침')}</div></footer>
${article?'':`<dialog id="case-dialog" aria-labelledby="case-title"><div class="detail">
  <img hidden alt="정비사례 대표 사진"><div class="copy"><div class="meta"></div>
  <h2 id="case-title"></h2><p></p></div></div>
  <div class="dialog-actions"><a href="/cases/" target="_blank" rel="noopener">블로그에서 더 보기</a>
  <button type="button">닫기</button></div></dialog>`}
</body></html>\n`;
}

function section(title, body) {
  return `<section><div class="wrap"><h2>${esc(title)}</h2>${body}</div></section>`;
}

function branchCards(prefix = '/branches/') {
  return '<div class="grid">' + entries(branches).map(([key,b]) =>
    `<a class="shop" href="${prefix}${key}/"><img loading="lazy" src="${photo(b)}" alt="프로모터스 ${b.label} 지점 안내">
    <strong>${b.area} · ${b.label} →</strong><span>${address(b)}</span><span>${b.phone}</span></a>`
  ).join('') + '</div>';
}

function topicList(exclude) {
  return entries(topics).filter(([key]) => key !== exclude).map(([key,t]) =>
    `<a class="topic" href="/cases/${key}/"><strong>${t.name} →</strong><span>${t.question}</span></a>`
  ).join('');
}

const imageProxy = 'https://promotors-site.pages.dev/api/naver-blog?img=';
const picture = id => {
  if (pictures[id]===null) return base+logo;
  if (!pictures[id]) throw Error('Missing blog image ' + id);
  return imageProxy + encodeURIComponent(pictures[id]);
};

function pictureLink(row, featured = false) {
  const [key, date, id, model] = row;
  const url = row.path || route(id);
  return `<a class="case-photo" data-detail href="${url}" data-post="${id}" data-branch="${key || ''}" aria-label="${model} 작업 상세 보기">
    <img ${featured ? 'fetchpriority="high"' : 'loading="lazy"'} src="${esc(picture(id))}" alt="${model} 정비사례 대표 사진">
    ${featured ? `<span>${branches[key]?.label || '프로모터스'} · ${model}</span>` : ''}</a>`;
}

function record(row, topic, index) {
  const [key, date, id, model, text] = row;
  const url = postUrl(key,id);
  return `<article class="work" ${index==null?'':'data-row="'+index+'"'}><div><div class="meta">${topic ? topicLink(topic) : branchLink(key)}
    <time datetime="${date}">${date.replaceAll('-','. ')}</time></div>
    <h3>${link(row.path||route(id),model)}</h3><p>${esc(row.preview || text)}</p>${row.shared ? '<small>여러 차량을 다룬 글의 대표 사진입니다.</small>' : ''}
    <a class="source" href="${url}" target="_blank" rel="noopener" aria-label="${model} 공식 블로그 원문 보기">블로그 원문 보기 ↗</a></div>
    ${pictureLink(row)}</article>`;
}

function orderedCases(key) {
  return featured.filter(r=>r[0]===key)
    .sort((a,b)=>b[1].localeCompare(a[1]));
}

function liveCases(key) {
  const rows = orderedCases(key).slice(0,6);
  return `<div class="feed" data-feed="${key}" data-blog="${branches[key].blog}">
    <div class="posts">${rows.map(row=>`<div class="post">${pictureLink(row)}
      <time datetime="${row[1]}">${row[1].replaceAll('-','. ')}</time><h3>${row[3]}</h3><p>${row[4]}</p></div>`).join('')}</div>
    <button class="more" hidden type="button">더 보기</button></div>`;
}

function caseIndex() {
  return {url:'/cases/', title:'수입차 브랜드·증상별 정비사례', heading:'수입차 정비사례',
    summary:'내 차와 같은 브랜드를 선택하거나 증상별로 찾아보세요. 지점별 작업 내용과 정비 사진이 담긴 원문을 확인할 수 있습니다.',
    intro:'<p itemprop="description">내 차와 같은 <a href="/cases/brands/">브랜드</a>를 선택하거나 <a href="/cases/symptoms/">증상별</a>로 찾아보세요. 정비 사진과 작업 내용을 확인할 수 있습니다.</p>',
    body:section('최근 정비사례',catalog.slice(0,5).map(r=>
      '<a class="topic" href="'+r.path+'"><strong>'+esc(r[3])+'</strong><span>'+
      esc(r.work.length<=30?r.work:r.preview.split('. ')[0])+'</span></a>').join('')) +
      section('어떤 증상이나 작업을 찾으세요?',topicList()) +
      section('브랜드별 정비사례',brandPicker()) +
      section('지점별 작업 보기',branchCards('/cases/branches/'))};
}

function brandIndex() {
  const models = entries(allBrands).map(([key,b]) =>{
    const names = summaryOf(catalog.filter(r=>r.make===key));
    const href = '/cases/brands/'+key+'/';
    const list = names.map(n=>link(href+'?model='+encodeURIComponent(n)+'#records',n)).join('');
    return `<div class="topic"><strong>${link(href,b.name+' →')}</strong><nav class="model-links" aria-label="${b.name} 모델">${list}</nav></div>`;
  }).join('');
  return {url:'/cases/brands/', parent:'/cases/', title:'브랜드별 정비사례',
    summary:'내 차의 브랜드와 모델을 선택해 정비 사진과 작업 내용을 확인하세요.',
    body:section('브랜드별 정비사례',brandPicker()) + section('모델별 작업 보기',models)};
}

function symptomIndex() {
  const items = entries(topics).map(([key,t]) =>
    `<a class="topic" href="/cases/${key}/"><strong>${t.name} →</strong><span>${t.summary}</span></a>`
  ).join('');
  return {url:'/cases/symptoms/', parent:'/cases/', title:'증상별 정비사례',
    summary:'냉각수 누수부터 브레이크 소음까지, 증상별로 점검과 교환 기록을 찾아보세요.',
    body:section('어떤 증상이나 작업을 찾으세요?',items)};
}

function latestPage(key,b) {
  const tabs = entries(branches).map(([slug,branch])=>
    `<a data-select="${slug}" href="/cases/branches/${slug}/"${key===slug?' aria-current="page"':''}>${branch.label}</a>`).join('');
  return {url:'/cases/branches/'+key+'/',parent:'/cases/',title:b.label+' 정비사례',
    summary:b.area+' 프로모터스 '+b.label+'의 최신 정비 사진과 작업 내용을 확인하세요.',
    cover:orderedCases(key)[0], picker:'data-branch="'+key+'" data-start="branch"',
    intro:`<p itemprop="description">방문할 지점을 선택하고 실제 정비 사진과 작업 내용을 확인하세요.</p>
      <nav class="feed-tabs" aria-label="지점별 정비사례">${tabs}</nav>`,
    body:resultArea()+section(b.label+' 정비사례',liveCases(key)) +
      section('지점 안내',link('/branches/'+key+'/',b.label+' 위치와 전화번호 →'))};
}

function branchIndex() {
  return {url:'/branches/',title:'안산·화성 새솔·부천 수입차 정비 지점 안내',
    summary:'안산 고잔동, 화성 새솔동, 부천 상동 중 가까운 지점을 선택해 전화번호와 지도, 정비사례를 확인하세요.',
    body:section('가까운 지점 찾기',branchCards()) + section('증상별 정비사례',topicList())};
}

function branchPage(key,b) {
  const name = '프로모터스 ' + b.label;
  const records = catalog.filter(row=>row[0]===key).slice(0,5).map(row=>record(row,row.jobs[0]));
  return {
    url: '/branches/' + key + '/', parent: '/branches/', type: 'AutoRepair', image: photo(b),
    title: b.area + ' 수입차 정비 · ' + b.label + ' 위치와 예약', heading: name,
    summary: `${name}은 ${address(b)}에 있습니다. 수입차 정비 문의 ${b.phone}. 네이버 지도와 실제 작업 사례를 확인하고 방문 일정을 선택하세요.`,
    intro: `<p itemprop="description">${b.area} 수입차 정비 · 방문 예약</p>
      <p itemprop="address" itemscope itemtype="https://schema.org/PostalAddress">
      <meta itemprop="addressCountry" content="KR"><span itemprop="addressRegion">경기</span>
      <span itemprop="addressLocality">${b.city}</span> <span itemprop="streetAddress">${b.street}</span></p>
      <div class="contact"><a itemprop="telephone" href="tel:${b.phone.replaceAll('-','')}">${b.phone}</a>
      <a itemprop="hasMap" href="${esc(b.map)}">네이버 지도 ↗</a>
      <a itemprop="sameAs" href="https://m.place.naver.com/place/${b.map.match(/place\/(\d+)/)[1]}/home">네이버 플레이스 ↗</a></div>`,
    body: section(b.label + ' 정비사례', records.join('') +
      `<a class="source" href="/cases/branches/${key}/">${b.label} 최신 정비사례 보기 →</a> · <a class="source" itemprop="sameAs" href="https://blog.naver.com/${b.blog}">공식 블로그 보기 ↗</a>`) +
      section('방문 예약은 어떻게 하나요?',`<p>예약 화면에서 ${name}을 선택한 뒤 날짜와 시간을 고르세요. 비회원도 신청할 수 있습니다.</p>
      ${link('/documents/','예약 신청과 확인 방법')} · ${link('/cases/symptoms/','증상별 정비사례')}`)
  };
}

function brandPicker() {
  const cards = entries(allBrands).map(([slug,b])=>{
    const src = b.image ? `/booking-vehicle/generated-model-photos/${slug}/model-${b.image}.webp` :
      picture(catalog.find(r=>r.make===slug)[2]);
    return `<a href="/cases/brands/${slug}/"><img alt="" loading="lazy" src="${esc(src)}"><strong>${b.name} →</strong></a>`;
  }).join('');
  return `<nav class="makes extra" aria-label="브랜드별 정비사례">${cards}</nav>`;
}

function brandPage(slug,b) {
  const rows = catalog.filter(r=>r.make===slug);
  if (!rows.length) throw Error('작업 기록이 없는 브랜드 ' + b.name);
  const names = summaryOf(rows);
  const relevant = [...new Set(rows.flatMap(r=>r.jobs))];
  const focus = brands[slug];
  const summary = focus?.summary || b.name+' '+names[0]+(names.length>1?' 등':'')+' 차량의 '+relevant.slice(0,1).map(k=>topics[k].name).join('')+' 관련 정비 사진과 작업 기록을 확인하세요.';
  const body = catalogList(rows);
  const explanation = focus ? section(focus.heading,`<p>${focus.detail}</p>`) : '';
  return {
    url: '/cases/brands/' + slug + '/', parent:'/cases/brands/', title: b.name + ' 정비사례 | ' + (focus?.models||names.slice(0,3).join(' · ')),
    heading: b.name + ' 정비사례', summary, cover:rows[0], picker:'data-brand="'+slug+'" data-start="model"',
    body: section(b.name+' 작업 기록',body) + explanation +
      section('관련 정비 항목',`<nav class="topics" aria-label="관련 정비 항목">${relevant.map(topicLink).join('')}</nav>`) +
      section('방문 전에 확인하세요',`<p>작업 내용은 차량마다 다릅니다. 방문할 지점에 모델명과 연식, 증상이나 경고 문구를 알려주세요.</p>
      ${link('/branches/','지점별 위치와 전화번호')} · ${link('/documents/','비회원 예약 안내')}`)
  };
}

function topicPage(key,t) {
  const matches = catalog.filter(r=>r.jobs.includes(key));
  return {
    url: '/cases/' + key + '/', parent: '/cases/symptoms/', title: '수입차 ' + t.name + ' 정비사례',
    heading: t.question, summary: t.summary, cover:matches[0], picker:'data-job="'+key+'" data-start="brand"',
    body: section(t.name + ' 사례',catalogList(matches)) +
      section('예약할 때 무엇을 알려야 하나요?',`<p>${t.note}</p>
      <p>위 사례는 해당 차량의 작업 기록입니다. 내 차에 필요한 정비는 점검 후 달라질 수 있습니다.</p>
      ${link('/documents/','비회원 예약 안내')} · ${link('/branches/','가까운 지점 찾기')}`) +
      section('다른 정비사례',topicList(key))
  };
}

function bookingGuide() {
  return {
    url: '/documents/', type: 'WebPage', title: '수입차 정비 예약과 비회원 조회 방법',
    summary: '세 지점 모두 비회원 예약이 가능합니다. 조회할 때는 신청 시 입력한 전화번호와 네 자리 확인번호가 필요합니다.',
    body: section('비회원은 어떻게 예약하나요?',`<ol>
      <li>방문할 지점과 가능한 날짜, 시간을 선택합니다.</li>
      <li>차량 브랜드와 모델을 고르고 차량 정보와 연락처를 입력합니다.</li>
      <li>정비 항목을 선택하고 신청 전 지점과 방문 일정을 다시 확인합니다.</li></ol>
      ${link('/branches/','지점별 주소와 전화번호')}`) +
      section('신청하면 바로 확정되나요?',`<p>신청 직후에는 접수 상태입니다. 지점에서 신청 내용을 확인한 뒤 예약이 확정됩니다.</p>
      <p>방문 전 비회원 예약조회에서 전화번호와 네 자리 확인번호로 예약 상태를 확인하세요.</p>`) +
      section('증상은 어떻게 설명하면 좋을까요?',topicList())
  };
}

function build(out) {
  const pages = [
    branchIndex(),
    ...entries(branches).map(([key,b]) => branchPage(key,b)),
    ...[caseIndex(),brandIndex(),symptomIndex()].map(withFinder),
    ...entries(branches).map(([key,b]) => latestPage(key,b)),
    ...entries(topics).map(([key,t]) => topicPage(key,t)),
    ...entries(allBrands).map(([slug,b]) => brandPage(slug,b)), bookingGuide()
  ];
  const ctx={topics,branches,allBrands,esc,link,section,postUrl,catalog};
  pages.push(...catalog.map(row=>details(row,ctx)));
  writeSitemap(out,base,pages);
  writeCatalog(out);
  for (const page of pages) {
    const dir = path.join(out, page.url);
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'index.html'),layout(page));
  }
  fs.writeFileSync(path.join(out,'404.html'),`<!doctype html><html lang="ko"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
    <title>페이지를 찾을 수 없습니다 | 프로모터스</title></head><body><main><h1>페이지를 찾을 수 없습니다</h1>
    <a href="/">프로모터스 홈으로</a></main></body></html>`);
}
module.exports = { build };
