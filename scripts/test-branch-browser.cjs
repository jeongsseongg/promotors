/* 외부 요청을 모두 대체하는 개발용 브라우저 회귀 검사 */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname,'..');
const host = 'https://www.promotors.kr';
const widths = [360,390,768,1024,1440];

async function fixture(browser, errors) {
  const page = await browser.newPage({serviceWorkers:'block',timezoneId:'Asia/Seoul'});
  page.setDefaultTimeout(4500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text().slice(0,150));});
  page.on('response',res=>{if(res.status()===404)errors.push(new URL(res.url()).pathname);});
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    if (url.origin!==(host)) return route.fulfill({status:200,json:[]});
    const file = path.resolve(base,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if (!file.startsWith(base+path.sep) || !fs.existsSync(file)) return route.fulfill({status:404,body:''});
    if (url.pathname==='/config.js') return route.fulfill({contentType:'text/javascript',body:'window.PROMOTORS_SUPABASE=null;'});
    if (url.pathname==='/analytics/naver-conversions.js') {
      const source = fs.readFileSync(file,'utf8').replace(/const account = '[^']*'/,"const account = 'fixture'");
      return route.fulfill({contentType:'text/javascript',body:source});
    }
    return route.fulfill({path:file});
  });
  await page.route('https://wcs.naver.net/wcslog.js',r=>r.fulfill({
    contentType:'text/javascript',body:'window.sent=[];window.wcs={inflow:d=>sent.push(d),trans:x=>sent.push(x)};window.wcs_do=()=>sent.push("PV");'
  }));
  await page.goto(host+'/?n_media=1&n_query=test&n_keyword=paid&n_match=2&n_keyword_id=nkw-a001-01-00000055555555');
  await page.evaluate(()=>{
    store.setLocal('pm-branches',PHONE_BOOKING_BRANCHES.map(b=>({name:'프로모터스 '+b.name+'점',tel:b.phone,addr:b.name,mobile:'01000000000'})));
    document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"],a[href^="sms:"], [data-stat-action="map"]'))e.preventDefault();});
    return renderBranches();
  });
  return page;
}

async function customer(page) {
  for (const width of widths) {
    await page.setViewportSize({width,height:740});
    const metrics = await page.evaluate(()=>['.logo','.desc','.btn-reserve'].map(s=>{
      const r=document.querySelector(s).getBoundingClientRect();
      return [r.width>0 && r.height>0 && r.top>=0 && r.bottom<=innerHeight,Math.round(r.bottom)];
    }).concat([document.documentElement.scrollWidth-innerWidth]));
    console.log('home',width,JSON.stringify(metrics));
    assert.equal(metrics.at(-1),0);
    if (width===390) assert.ok(metrics.slice(0,3).every(x=>x[0]));
  }
  for(const view of ['notice','location']) {
    await page.locator('.nav-btn[data-view="'+view+'"]').click();
    await page.locator('#view-'+view+'.active').waitFor();
  }
  await page.locator('#branch-2 [data-stat-action="map"]').click();
  for(const width of widths){
    await page.setViewportSize({width,height:740});
    const links=await page.locator('.branch-tel').evaluateAll(items=>items.map(el=>{
      const [a,b]=[...el.querySelectorAll('a')].map(n=>n.getBoundingClientRect());
      return b.height>=48 && b.right<=innerWidth+1 && (b.left>=a.right || b.top>=a.bottom) && el.scrollWidth<=el.clientWidth+1;
    }));
    assert.deepEqual(links,[true,true,true]);
  }
  await page.locator('#branch-1 a[href^="sms:"]').click();
  const payload=await page.evaluate(()=>store.get('pm-logs',[]).find(e=>e.payload.action==='sms')?.payload);
  assert.equal(payload.branch,'프로모터스 새솔점');
  assert.equal(payload.matchType,'2');
  assert.equal(payload.purchasedKeyword,'paid');
  assert.equal(payload.searchQuery,'test');
  assert.ok(!JSON.stringify(payload).includes('01000000000'));
  await page.locator('footer a[href^="tel:"]').first().evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));
  await page.locator('#branch-0 a[href^="tel:"]').click();
  await page.locator('.btn-reserve').click();
  await page.locator('#guest-booking-branches button').nth(1).click();
  await page.locator('#cal-grid').waitFor();
  await page.evaluate(()=>{closeModal();member={id:'fixture'};openBranchSelect();});
  await page.locator('#branch-select button').nth(2).click();
  await page.locator('#cal-grid').waitFor();
  const state=await page.evaluate(()=>{
    closeModal();
    PMNaver.booking('fixture'); PMNaver.booking('fixture');
    const logs=store.get('pm-logs',[]);
    return {sent,branches:logs.filter(l=>l.type==='branch_select').map(l=>l.payload.branch),
      phone:logs.filter(l=>l.type==='phone_call').map(l=>l.payload.branch)};
  });
  console.log(state);
  assert.deepEqual(state.phone,['안산','새솔']);
  assert.deepEqual(state.branches,['프로모터스 부천점','프로모터스 새솔점']);
  assert.deepEqual(state.sent,['promotors.kr','PV',{type:'custom006'},{type:'custom001'},{type:'schedule'}]);
}

async function dashboard(page) {
  await page.evaluate(async ()=>{
    member=null; isAdmin=true; adminRole='developer'; authToken='fixture';
    const now=new Date().toISOString();
    const row=(type,p)=>({event_type:type,created_at:now,visitor_key:'test',payload:{
      channel:'네이버 검색광고',sessionId:'1',view:'intro',searchQuery:'<img src=x onerror=alert(1)>',...p}});
    const data=[row('booking_complete',{bookingId:'abc',branch:'부천'}),row('phone_call',{branch:'안산',phone:'0318319738'}),
      row('session_start',{purchasedKeyword:'정비소',adGroup:'grp-a001-01-000000070095914',adId:'nad-a001-01-000000551511330'}),
      row('session_start',{sessionId:'2',channel:'직접 접속'})];
    store.setLocal('pm-bookings',[{id:'abc',branch:'프로모터스 안산점',status:'취소',createdAt:now}]);
    supabaseRpc=async name=>name==='pm_activity_read_v2'?data:
      [{bid:'abc',audience:'admin',kind:'reservation_received',state:'failed',reason:'key',n:4}];
    loadNaverAdPerformance=async()=>({configured:false});
    showView('adm-activity');
    await renderAdmActivity();
  });
  const tab=page.locator('[data-activity-section="conversions"]');
  if (!await tab.count()) throw Error((await page.locator('#adm-activity-body').innerText()).slice(0,200));
  await tab.click();
  const card = page.locator('.pm-conversions');
  await card.waitFor();
  assert.equal(await card.locator('img').count(),0);
  assert.match(await card.innerText(),/API 키 만료/);
  const filter=card.locator('[data-path-search]');
  await filter.fill('정비소');
  assert.match(await card.locator('[data-path-list]').innerText(),/551511330/);
  await filter.fill('없는키워드');
  assert.equal(await card.locator('[data-path-list] details').count(),0);
  await filter.fill('');
  await card.locator('[data-path-list] summary').first().click();
  assert.match(await card.locator('article').nth(0).innerText(),/취소\s*1건/);
  assert.match(await card.locator('article').nth(1).innerText(),/전화 클릭\s*1회/);
  for (const width of widths) {
    await page.setViewportSize({width,height:740});
    const issues=await page.evaluate(()=>[...document.querySelectorAll('.pm-conversions,.pm-conversions dt,.pm-conversions button,.activity-view-tabs button,.pm-conversions li')]
      .filter(e=>e.scrollWidth>e.clientWidth+1 || e.getBoundingClientRect().right>innerWidth+1).map(e=>e.textContent.slice(0,20)));
    console.log('analysis',width,issues);
    assert.deepEqual(issues,[]);
  }
  await card.locator('[data-paid="0"]').click();
  assert.match(await card.innerText(),/방문\s*2회/);
  await page.locator('[data-activity-branch*="새솔"]').click();
  await card.waitFor();
  assert.equal(await card.locator('article').count(),1);
  assert.match(await card.innerText(),/예약 접수\s*0건/);
  await page.evaluate(()=>{adminRole='general';return renderAdmActivity();});
  assert.equal(await card.count(),0);
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try {
    const page=await fixture(browser,errors);
    await customer(page);
    await dashboard(page);
    assert.deepEqual(errors,[]);
    console.log('OK');
  } finally { console.log('errors',errors.slice(0,5)); await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
