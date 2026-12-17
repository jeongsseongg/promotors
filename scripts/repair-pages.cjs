// Each post keeps its Naver ID. Additional cars use immutable variant numbers.
const route = (id,variant) => {
  if(!/^\d+$/.test(id) || (variant!==undefined && !/^[2-9]\d*$/.test(variant))) throw Error('잘못된 사례 번호');
  return '/cases/records/'+id+(variant?'-'+variant:'')+'/';
};
function label(row,topics) {
  const text = row[4];
  if (text.length<=30 && !/[.!?]$/.test(text)) return text;
  if(row.jobs[0]==='oil') {
    if(/미션오일|변속기 오일/.test(text)) return '미션오일 교환';
    if(/엔진오일/.test(text)) return '엔진오일 교환';
  }
  if(row.work.length<=30 && !/[.!?]$/.test(row.work)) return row.work;
  return topics[row.jobs[0]].name;
}

function related(row,catalog) {
  const same = catalog.filter(r=>r!==row && r[2]===row[2]);
  const others = catalog.filter(r=>r[2]!==row[2] && (r.make===row.make || r.jobs.includes(row.jobs[0])));
  const rank = r=>(r.make===row.make?4:0)+(r.model===row.model?3:0)+(r.jobs.includes(row.jobs[0])?2:0);
  return [...same,...others.sort((a,b)=>rank(b)-rank(a))].slice(0,3);
}

function details(row,ctx) {
  const {topics,branches,allBrands,esc,link,section,postUrl,catalog} = ctx;
  const [key,date,id,model,text]=row;
  const shop=branches[key], make=allBrands[row.make].name;
  const branch=shop?shop.label:'프로모터스';
  const brandUrl='/cases/brands/'+row.make+'/';
  const task=label(row,topics);
  const title=row.heading || (row.automatic?row.sourceTitle:model.replace(' 모델 미표기','')+' '+task);
  const parts=row.shared?[]:row.parts.filter(name=>!task.includes(name));
  const info=parts.length?'원문에서 다룬 항목 · '+parts.join(', '):'';
  const lead = text===task && row.excerpts.length ? row.excerpts[0] : '';
  const detail=lead || (row.automatic && text===title ? branch+' · '+topics[row.jobs[0]].name :
    text===task ? info || model.replace(' 모델 미표기','')+' 차량의 '+task+' 기록입니다.' : text);
  const remaining = row.excerpts.filter(s=>s!==lead && !detail.includes(s));
  const description=[model,branch,date,'정비사례'].join(' ')+' · '+row.preview;
  const evidence = remaining.length ? section('정비 과정', remaining.map(sentence=>
    '<p itemprop="articleBody">'+esc(sentence)+'</p>').join('')+
    '<small>프로모터스 공식 블로그 작업 기록에서 발췌</small>') : '';
  const intro=`<div class="record-byline">
    <span itemprop="author" itemscope itemtype="https://schema.org/Organization">
      <a href="/" itemprop="url"><span itemprop="name">프로모터스</span></a></span>
    ${shop?' · '+link('/branches/'+key+'/',shop.label):''} ·
    <time itemprop="datePublished" datetime="${date}">${date.replaceAll('-','. ')}</time></div>
    <p itemprop="articleBody">${esc(detail)}</p>`;
  const list=related(row,catalog).map(r=>
    `<a class="topic" href="${r.path}"><strong>${esc(r[3])}</strong>
      <span>${esc(label(r,topics))} · ${r[1].replaceAll('-','. ')}</span></a>`).join('');
  const context=row.shared?'여러 차량을 함께 소개한 글입니다. 사진은 원문의 대표 이미지입니다.':detail!==info?info:'';
  const reference=`${lead && !remaining.length?'<small>본문은 프로모터스 공식 블로그 기록에서 발췌했습니다.</small>':''}${context?'<p>'+esc(context)+'</p>':''}
    <a class="record-source" itemprop="isBasedOn" target="_blank" rel="noopener" href="${postUrl(key,id)}">${esc(row.sourceTitle)} ↗</a>`;
  const jobs=row.jobs.map(job=>link('/cases/'+job+'/',topics[job].name)).join('');
  const contact=shop?`<p>${link('/branches/'+key+'/',shop.label+' 오시는 길')} ·
    <a href="tel:${shop.phone.replaceAll('-','')}">${shop.phone}</a></p>`:link('/branches/','지점별 연락처 보기');
  return {
    url:row.path,parent:brandUrl,parentLabel:make+' 정비사례',type:'Article',heading:title,
    title:title+' | '+branch+' '+date,summary:description,cover:row,intro,
    body:evidence+section('네이버 블로그에서 작업 과정 보기',reference)+
      section('관련 정비사례',`<nav class="record-jobs" aria-label="정비 항목">${jobs}</nav>`+list)+
      section('방문 전 확인하세요',`<p>${esc(topics[row.jobs[0]].note)}</p>`+contact)
  };
}

function writeSitemap(out,base,pages) {
  const fs=require('node:fs'),path=require('node:path');
  const file=path.join(out,'sitemap.xml');
  const sitemap=fs.readFileSync(file,'utf8');
  const records=pages.filter(page=>page.type==='Article');
  const extras=pages.filter(p=>['/cases/general/','/cases/brands/other/'].includes(p.url));
  const links=[...records,...extras].map(page=>'  <url><loc>'+base+page.url+'</loc></url>').join('\n');
  const xml=sitemap.replace('</urlset>',links+'\n</urlset>');
  const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort();
  const expected=[base+'/',...pages.map(p=>base+p.url)].sort();
  if (new Set(urls).size!==urls.length || JSON.stringify(urls)!==JSON.stringify(expected))
    throw Error('사이트맵과 공개 페이지가 다르거나 중복된 주소가 있습니다.');
  const titles=new Set(), descriptions=new Set();
  for(const page of records) {
    const id=page.url.split('/').at(-2);
    if(titles.has(page.title)) page.title+=' · '+id;
    if(descriptions.has(page.summary)) page.summary+=' · 기록 '+id;
    titles.add(page.title);
    descriptions.add(page.summary);
  }
  if (new Set(records.map(p=>p.title)).size!==records.length ||
      new Set(records.map(p=>p.summary)).size!==records.length) throw Error('중복된 사례 제목 또는 설명');
  fs.writeFileSync(file,xml);
}

module.exports={route,details,writeSitemap};
