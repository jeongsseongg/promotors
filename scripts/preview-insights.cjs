// Local preview. Only the keyword archive accepts same-origin additions.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {brotliCompressSync} = require('node:zlib');
const dir = path.resolve(__dirname,'../insights');
const port = 4837;
const {archive,receive}=require('./keyword-archive.cjs');
const dirName=process.env.PM_KEYWORD_DIR||path.join(require('node:os').homedir(),'Downloads','프로 웹','keywords.local');
const store=archive(dirName);
const files = new Map(['index.html','bellore.css','promotors.css','app.js','ui.js','report.js','views.js','paths.js','chart.js',
  'calendar.css','calendar-picker.js','calendar-presets.js','calendar-grid.js','date-range.js','keywords.js','keywords.css']
  .map(name=>['/'+name,name]));
files.set('/','index.html');
files.set('/summary.json','report.local');
files.set('/keywords.json','keywords.local');
files.set('/regular.woff2','../fonts/pretendard/static/Pretendard-Regular.subset.woff2');
files.set('/bold.woff2','../fonts/pretendard/static/Pretendard-Bold.subset.woff2');
const types = {html:'text/html',css:'text/css',js:'text/javascript',local:'application/json',woff2:'font/woff2'};
const cache = new Map();
function read(file){
  const target = path.join(dir,file);
  const stamp = fs.statSync(target).mtimeMs;
  if(cache.get(file)?.stamp===stamp)return cache.get(file);
  const bytes = fs.readFileSync(target);
  const data = {stamp,bytes,compressed:file.endsWith('.woff2')?null:brotliCompressSync(bytes)};
  cache.set(file,data);
  return data;
}
http.createServer((req,res)=>{
  const file=files.get(req.url);
  const page=file==='index.html'&&req.headers['sec-fetch-mode']==='navigate'
    &&req.headers['sec-fetch-dest']==='document';
  const external=['cross-site','same-site'].includes(req.headers['sec-fetch-site']);
  if(req.headers.host==='127.0.0.1:'+port&&file==='keywords.local'&&req.method==='POST')return receive(req,res,store);
  if(!file||req.headers.host!=='127.0.0.1:'+port||!['GET','HEAD'].includes(req.method)
    ||(external&&!page))return res.writeHead(404).end();
  try{
    const {bytes,compressed}=file==='keywords.local'?store.read():read(file);
    const br=compressed&&/\bbr\b/.test(req.headers['accept-encoding']);
    res.writeHead(200,{
      'Content-Type':types[file.split('.').pop()]+'; charset=utf-8',
      'Cache-Control':file.endsWith('.woff2')?'private, max-age=86400':'no-store',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'Cross-Origin-Resource-Policy':'same-origin',
      'X-Content-Type-Options':'nosniff','Vary':'Accept-Encoding',
      ...(br?{'Content-Encoding':'br'}:{})
    });
    res.end(br?compressed:bytes);
  }catch(err){
    const id=require('node:crypto').randomUUID();
    console.error(id,err.code);
    res.writeHead(500).end(id+' '+err.code);
  }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
