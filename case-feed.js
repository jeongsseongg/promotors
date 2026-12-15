// Use the same public endpoints, post IDs and branch labels as the main site.
const endpoint = 'https://promotors-site.pages.dev/api/naver-blog?';
const branches = {
  ansan: { blog: 'lsh861124', label: '안산점', keyword: '안산' },
  saesol: { blog: 'lsh861124', label: '새솔점', keyword: '새솔' },
  bucheon: { blog: 'yjjs01251', label: '부천점', keyword: '' }
};
const feed = document.querySelector('[data-feed]');
const dialog = document.querySelector('#case-dialog');
const cache = new Map();
const details = new Map();
let localPosts = new Set();
const plain = s => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const imageUrl = raw => endpoint + 'img=' + encodeURIComponent(raw);
const dateLabel = date => date.replaceAll('-', '. ');
const shortTitle = title => title.replace(/^(안산|부천|화성)\s*(새솔동\s*)?수입차\s*정비\s*[｜|]?\s*/u,'')
  .split(/[｜|]/)[0].trim() || title;

function parseEntry(node, blog) {
  const read = tag => node.querySelector(tag)?.textContent?.trim() || '';
  const raw = read('description');
  const text = plain(raw);
  const title = plain(read('title'));
  const id = read('link').split('?')[0].split('/').pop();
  const date = new Date(read('pubDate'));
  const src = raw.match(/<img\b[^>]*?\bsrc=["'](https:\/\/[a-z0-9.-]+\.pstatic\.net\/[^"']+)["']/i)?.[1];
  if (!/^\d+$/.test(id) || !title || !Number.isFinite(date.valueOf()) || !src) return null;
  if (!read('link').startsWith('https://blog.naver.com/' + blog + '/' + id)) return null;
  const clean = text.replace(/https?:\/\/\S+/gu, '').replace(/\*\*/g,'').trim();
  return {
    title: shortTitle(title), id, text: clean, full: title + ' ' + text,
    date: date.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}),
    photo: imageUrl(src.replaceAll('&amp;', '&')),
    link: 'https://blog.naver.com/' + blog + '/' + id
  };
}

async function readFeed(blog) {
  const url = 'https://rss.blog.naver.com/' + blog + '.xml';
  const response = await fetch(endpoint + 'url=' + encodeURIComponent(url), {signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error('RSS ' + response.status);
  const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
  const items = Array.from(doc.querySelectorAll('item'), node => parseEntry(node,blog)).filter(Boolean);
  if (!items.length || doc.querySelector('parsererror')) throw Error('No public posts');
  for (const item of items) details.set(item.link, item);
  return items;
}

function request(blog) {
  if (!cache.has(blog)) cache.set(blog,readFeed(blog).catch(err=>{cache.delete(blog);throw err;}));
  return cache.get(blog);
}

function setPhoto(anchor, row, key) {
  anchor.dataset.post = row.id;
  anchor.dataset.branch = key;
  if(localPosts.has(row.id)) {
    anchor.dataset.detail='';
    anchor.href='/cases/records/'+row.id+'/';
  } else anchor.href = row.link;
  anchor.setAttribute('aria-label', row.title + (localPosts.has(row.id)?' 상세 보기':' 미리보기'));
  const img = anchor.querySelector('img');
  img.alt = row.title;
  if (img.src !== row.photo) img.src = row.photo;
  const caption = anchor.querySelector('span');
  if (caption) caption.textContent = branches[key].label + ' · ' + dateLabel(row.date);
}

function element(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

function card(row, key) {
  const container = element('div');
  container.className = 'post';
  const anchor = element('a');
  anchor.className = 'case-photo';
  const img = element('img');
  img.loading = 'lazy';
  anchor.append(img);
  setPhoto(anchor, row, key);
  const time = element('time', dateLabel(row.date));
  time.dateTime = row.date;
  const title = element('h3',row.title);
  container.append(anchor,time,title);
  return container;
}

async function showBranch(key) {
  const {blog,keyword} = branches[key];
  const list = feed.querySelector('.posts');
  const more = feed.querySelector('.more');
  feed.setAttribute('aria-busy','true');
  try {
    const [posts,ids]=await Promise.all([request(blog),fetch('/case-links.json').then(r=>r.json()).catch(()=>[])]);
    localPosts=new Set(ids);
    const rows = posts.filter(item=>!keyword || item.full.includes(keyword)).slice(0,50);
    if (!rows.length) throw Error('No matching records');
    const cover = document.querySelector('.hero .case-photo');
    if (cover) setPhoto(cover,rows[0],key);
    list.replaceChildren();
    let next = 0;
    more.onclick = () => {
      const batch = rows.slice(next,next+6);
      list.append(...batch.map(row=>card(row,key)));
      next += batch.length;
      more.hidden = next >= rows.length;
    };
    more.onclick();
  } catch {
    // Keep the branch's static posts when the public feed is unavailable.
  } finally {
    feed.setAttribute('aria-busy','false');
  }
}

function preview(anchor) {
  const row = details.get(anchor.href);
  const article = anchor.closest('.work,.post');
  const img = dialog.querySelector('img');
  img.hidden = false;
  img.src = anchor.querySelector('img').src;
  img.alt = anchor.querySelector('img').alt;
  const date = row?.date || article?.querySelector('time')?.dateTime;
  dialog.querySelector('.meta').textContent = [branches[anchor.dataset.branch]?.label || '프로모터스', date && dateLabel(date)].filter(Boolean).join(' · ');
  dialog.querySelector('h2').textContent = article?.querySelector('h3')?.textContent || row?.title || img.alt;
  dialog.querySelector('p').textContent = article?.querySelector('small') ? article.querySelector('p').textContent + ' ' + article.querySelector('small').textContent : row?.text || article?.querySelector('p')?.textContent || '';
  dialog.querySelector('a').href = anchor.href;
  dialog.showModal();
  dialog.scrollTop = 0;
}

document.addEventListener('click',event=>{
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const anchor = event.target.closest('.case-photo') || event.target.closest('.post')?.querySelector('.case-photo');
  if (anchor?.hasAttribute('data-detail')) {
    if(!anchor.contains(event.target)) location.assign(anchor.href);
    return;
  }
  if (anchor) {
    event.preventDefault();
    preview(anchor);
  }
});
dialog.querySelector('button').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog) dialog.close();});
const finder = document.querySelector('[data-finder]');
if (finder) import('./case-search.js')
  .then(({mountSearch})=>mountSearch(finder))
  .catch(error=>console.warn('정비사례 필터',error));

function legacyBranchLink() {
  const key = location.hash.slice(1);
  if (location.pathname === '/cases/' && Object.hasOwn(branches,key)) {
    location.replace('/cases/branches/' + key + '/' + location.search);
  }
}

if (feed) showBranch(feed.dataset.feed);
else {
  legacyBranchLink();
  window.addEventListener('hashchange',legacyBranchLink);
  const photos = [...document.querySelectorAll('.case-photo:not([data-detail])')];
  const blogs = new Set(photos.map(el=>new URL(el.href).pathname.split('/')[1]).filter(id=>Object.values(branches).some(b=>b.blog===id)));
  for (const blog of blogs) request(blog).then(()=>{
    for (const el of photos) {
      const row = details.get(el.href);
      if (row && row.photo !== el.querySelector('img').src) el.querySelector('img').src = row.photo;
    }
  }).catch(()=>{ /* The verified post URLs remain available outside the RSS window. */ });
}
