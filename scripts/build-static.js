const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'dist');
const files = ['index.html', 'style.css', 'search-pages.css', 'case-feed.js', 'case-search.js', 'case-search.css', 'config.js', 'app.js', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'sw.js', 'account-pages.css', '_headers'];
const dirs = ['analytics', 'app-launch', 'images', 'fonts', 'design-guidelines', 'notifications', 'privacy', 'account-deletion', 'booking-vehicle', '.well-known'];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

/* 캐시 무효화: 빌드 시각으로 ?v= 버전을 자동 갱신해 배포 후 이전 js/css 캐시가 남지 않게 한다 */
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12);

for (const file of files) {
  if (file === 'index.html') {
    const html = fs.readFileSync(path.join(root, file), 'utf8')
      .replace(/\?v=[\w.-]+/g, `?v=${stamp}`);
    fs.writeFileSync(path.join(outDir, file), html);
  } else {
    fs.copyFileSync(path.join(root, file), path.join(outDir, file));
  }
}

function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirectory(from, to);
    else fs.copyFileSync(from, to);
  }
}

for (const dir of dirs) {
  const src = path.join(root, dir);
  if (dir === 'notifications') {
    const dest = path.join(outDir, dir);
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (entry.isFile() && /\.(js|css|wav)$/.test(entry.name)) {
        fs.copyFileSync(path.join(src, entry.name), path.join(dest, entry.name));
      }
    }
    continue;
  }
  if (fs.existsSync(src)) copyDirectory(src, path.join(outDir, dir));
}

// Explicit allowlist. Local measurements, exports, SQL and screenshots must never be published.
const insightDir = path.join(outDir,'insights');
fs.mkdirSync(insightDir,{recursive:true});
const insightFiles = ['index.html','app.js','ui.js','views.js','report.js','paths.js','keywords.js','chart.js',
  'calendar-picker.js','calendar-presets.js','calendar-grid.js','date-range.js','live.js',
  'bellore.css','calendar.css','promotors.css','keywords.css','live.css'];
for(const file of insightFiles){
  let body=fs.readFileSync(path.join(root,'insights',file),'utf8')
    .replaceAll('/regular.woff2','/fonts/pretendard/static/Pretendard-Regular.subset.woff2')
    .replaceAll('/bold.woff2','/fonts/pretendard/static/Pretendard-Bold.subset.woff2');
  if(file==='index.html'){
    body=body.replace('</head>','<link rel="stylesheet" href="live.css"></head>')
      .replace('<body>','<body class="waiting" data-source="live"><section id="access" role="status"><strong>프로모터스 방문 통계</strong><p>관리자 권한을 확인하고 있습니다.</p><a href="/">홈으로 돌아가기</a></section>')
      .replace('로컬 미리보기','통합관리자').replace('내 컴퓨터에서만 보기','방문 통계');
    if(!body.includes('data-source="live"'))throw Error('Missing analytics access gate');
  }
  fs.writeFileSync(path.join(insightDir,file),body);
}
require('./search-pages.cjs').build(outDir);
console.log(`Built static site in ${outDir}`);
