// Local append-only batches. Never store visitor identifiers, full URLs or raw logs.
const fs=require('node:fs');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {brotliCompressSync}=require('node:zlib');
const limit=12*1024*1024;
const reject=()=>{throw new TypeError('INVALID_KEYWORDS')};
const term=v=>typeof v==='string'&&v.length<=100&&v===v.trim()&&
 !/[@\u0000-\u001f]|(?:\d[\s.()\-]*){7,}|\d{2,3}\s*[가-힣]\s*\d{4}|https?:|www\./i.test(v);
const code=v=>typeof v==='string'&&/^(?:\d{9})?$/.test(v);
const vector=v=>Array.isArray(v)&&v.length===4&&v.every(n=>Number.isSafeInteger(n)&&n>=0&&n<10000);
function validate(input){
 if(!Array.isArray(input)||!input.length||input.length>100000)reject();
 const seen=new Set();
 for(const row of input){
  if(!Array.isArray(row)||row.length!==10)reject();
  const [d,q,k,g,a,r,c,b,x,n]=row;
  if(typeof d!=='string'||!/^20\d\d-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||
    new Date(d).toISOString().slice(0,10)!==d||d>new Date(Date.now()+32400000).toISOString().slice(0,10))reject();
  if(!term(q)||!term(k)||!code(g)||!code(a)||![0,1].includes(r)||![c,b,x].every(vector))reject();
  if(!Number.isSafeInteger(n)||n<1||n>100000||x.some((count,i)=>count>b[i]))reject();
  const key=JSON.stringify(row.slice(0,-1));
  if(seen.has(key))reject();
  seen.add(key);
 }
 return input;
}
function merge(batches){
 // A date + search + registered term + group + creative is one cohort.
 // A new complete snapshot may add actions to old visits, never add the same visits twice.
 const saved=new Map();
 for(const batch of batches){
  const update=new Map();
  for(const row of batch){
   const key=JSON.stringify(row.slice(0,5));
   if(!update.has(key))update.set(key,{visits:0,rows:[]});
   const item=update.get(key);
   item.visits+=row[9];item.rows.push(row);
  }
  for(const [key,item] of update){
   if(!saved.has(key)||saved.get(key).visits<=item.visits)saved.set(key,item);
  }
 }
 return [...saved.values()].flatMap(item=>item.rows).sort((a,b)=>a[0].localeCompare(b[0]));
}
function archive(dir){
 fs.mkdirSync(dir,{recursive:true});
 const list=()=>fs.readdirSync(dir).filter(name=>/^[0-9]{13}-[0-9a-f]{64}\.json$/.test(name)).sort();
 let cache;
 function read(){
  if(cache)return cache;
  const names=list();
  const rows=merge(names.map(name=>{
   const content=fs.readFileSync(path.join(dir,name),'utf8');
   if(!name.includes(createHash('sha256').update(content).digest('hex')))throw Error('BATCH_MISMATCH');
   return validate(JSON.parse(content));
  }));
  const bytes=Buffer.from(JSON.stringify(rows));
  cache={bytes,compressed:brotliCompressSync(bytes)};
  return cache;
 }
 function append(raw){
  const rows=validate(JSON.parse(raw));
  const content=JSON.stringify(rows);
  const hash=createHash('sha256').update(content).digest('hex');
  if(list().some(name=>name.includes(hash)))return false;
  const name=Date.now()+'-'+hash+'.json';
  const pending=path.join(dir,randomUUID()+'.pending');
  fs.writeFileSync(pending,content,{flag:'wx',mode:0o600,flush:true});
  fs.renameSync(pending,path.join(dir,name));
  cache=null;return true;
 }
 return {read,append};
}
async function receive(req,res,store){
 res.setHeader('Cache-Control','no-store');
 if(req.headers.origin!=='http://'+req.headers.host||req.headers['sec-fetch-site']!=='same-origin'||
   req.headers['content-type']!=='application/json')return res.writeHead(403).end();
 try{
  let length=0;const parts=[];
  for await(const part of req){
   length+=part.length;if(length>limit)return res.writeHead(413).end();
   parts.push(part);
  }
  const added=store.append(Buffer.concat(parts).toString('utf8'));
  res.writeHead(added?201:200).end();
 }catch(error){
  if(error instanceof SyntaxError||error.message==='INVALID_KEYWORDS')return res.writeHead(400).end();
  const id=randomUUID();console.error(id,error.code||'ARCHIVE_WRITE');
  res.writeHead(500).end(id+' ARCHIVE_WRITE');
 }
}
module.exports={archive,receive,merge,validate};
