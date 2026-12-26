"""Append eligible public posts from the two official Naver feeds."""
import html
import json
import os
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import quote, urlsplit
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from naver_vehicle import classify

ROOT = Path(__file__).resolve().parent
UPDATES = ROOT / 'repair-updates.json'
SITE = 'https://www.promotors.kr'
BLOGS = ('lsh861124', 'yjjs01251')
KST = timezone(timedelta(hours=9))
PRIVATE = re.compile(r'[\w.+-]+@[\w.-]+|0\d{1,2}[\s.-]*\d{3,4}[\s.-]*\d{4}|\d{2,3}\s*[가-힣]\s*\d{4}|https?://|[A-Z0-9]{17}',re.I)


def download(url):
    with urlopen(Request(url, headers={'User-Agent':'PromotorsBlogSync/1.0'}),timeout=18) as r:
        raw = r.read(4_000_001)
        if not raw or len(raw)>4_000_000:
            raise ValueError('Unexpected response size')
        return raw


def parse(raw, blog):
    if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():
        raise ValueError('Unexpected XML declaration')
    items = ET.fromstring(raw).findall('./channel/item')
    if not items or not all(post_id(item,blog) for item in items):
        raise ValueError('Feed missing or unexpected post URL for '+blog)
    return items


def post_id(item,blog):
    url = urlsplit((item.findtext('link') or '').strip())
    if url.scheme!='https' or url.hostname not in ('blog.naver.com','m.blog.naver.com'):
        return None
    match = re.fullmatch('/'+blog+r'/(\d{9,15})/?',url.path)
    return match[1] if match else None


def read_feed(blog):
    url='https://rss.blog.naver.com/'+blog+'.xml'
    proxy=SITE+'/api/naver-blog?url='+quote(url,safe='')
    for endpoint in (url,proxy,url):
        try:
            return parse(download(endpoint),blog)
        except (OSError,ValueError,ET.ParseError) as e:
            print('Feed retry',blog,type(e).__name__)
            time.sleep(2)
    raise RuntimeError('Cannot read official Naver feed '+blog)


def clean(text):
    text = html.unescape(html.unescape(text or ''))
    text = re.sub(r'<[^>]*>', ' ',text)
    return re.sub(r'\s+',' ',text).strip()


def photo(text):
    for src in re.findall(r'<img\b[^>]*?\bsrc=["\x27]([^"\x27]+)',html.unescape(text),re.I):
        if re.fullmatch(r'https://[a-zA-Z0-9.-]+\.pstatic\.net/[^<>"\s]+',src) and len(src)<=1800:
            return src
    return None


def repair_sentences(intro):
    parts=[]
    for s in re.split(r'(?<=[.!?])\s+',intro):
        if not 16<=len(s)<=105 or PRIVATE.search(s) or re.search(r'\d{6,}|담당|연락|비용|견적|대표|전화|이메일|카톡|번호판|카카오|타 업체|다른 차량|두 번째|두번째|[@&]',s) or not s.endswith(('다.','요.','습니다.')):
            continue
        if re.search(r'^하지만|^일반적으로|안녕|프로\s*모터스|전문점|소개|찾아주|문의|예약|고객님|차주님|사장님|대표님|주소|영업시간|감사|광고|[#<>]',s):
            continue
        if re.search(r'입고|교환|교체|점검|경고|고장|정비|진동|수리|증상|누유|누수|소음|진단|작업|주행',s):
            parts.append(s)
    return list(dict.fromkeys(parts))


def convert(item,blog,archive):
    ident=post_id(item,blog)
    title=clean(item.findtext('title'))
    if not title or len(title)>180 or PRIVATE.search(title) or re.search('[<>]', title):
        print('::warning::Skipped unsuitable title for '+ident)
        return None
    raw=item.findtext('description') or ''
    intro=clean(raw)
    result=classify(blog,clean(item.findtext('category')),title,intro,archive)
    if not result:
        print('Non-case or uncertain post:',ident)
        return None
    published=parsedate_to_datetime(item.findtext('pubDate')).astimezone(KST)
    if published>datetime.now(KST):
        return None
    branch,car=result
    sentences=repair_sentences(intro)
    car['text']=max(sentences,key=lambda s:bool(re.search(r'입고|교환|교체|진행|진단|작업',s)),default=title)
    excerpts=[s for s in sentences if s!=car['text'] and re.search(r'점검|확인|점등|교환|교체|탈거|진단|장착|분리|누수|누유|수리|세척|배출',s)]
    return dict(id=ident,date=published.date().isoformat(),branch=branch,blog=blog,
                image=photo(raw),sourceTitle=title,cars=[car],excerpts=excerpts[:2])


def additions(feeds, archive, previous):
    seen={p['id'] for p in archive['posts']+previous}
    fresh=[]
    for blog,items in feeds.items():
        print(blog,'public posts:',len(items))
        for item in items:
            ident=post_id(item,blog)
            if not ident or ident in seen:
                continue
            row=convert(item,blog,archive)
            if row:
                seen.add(ident)
                fresh.append(row)
    return sorted(fresh,key=lambda p:(p['date'],p['id']))


def site_paused():
    # Only an intentional website suspension should suppress publication.
    try:
        with urlopen(Request(SITE+'/', headers={'User-Agent':'PromotorsBlogSync/1.0'}, method='HEAD'), timeout=18):
            return False
    except HTTPError as exc:
        if exc.code == 503 and exc.headers.get('X-Promotors-Status') == 'site-paused':
            print('Public site paused. Retaining feed records without live publication.')
            return True
        raise


def missing_live(posts):
    if not posts:
        return []
    links=set(json.loads(download(SITE+'/case-links.json')))
    sitemap=ET.fromstring(download(SITE+'/sitemap.xml'))
    urls={node.text for node in sitemap.findall('.//{*}loc')}
    return [p['id'] for p in posts if p['id'] not in links or
            SITE+'/cases/records/'+p['id']+'/' not in urls]


def verify(posts):
    for _ in range(20):
        try:
            if not missing_live(posts):
                url=SITE+'/cases/records/'+posts[-1]['id']+'/'
                if ('rel="canonical" href="'+url+'"').encode() in download(url):
                    print('Published and listed',len(posts),'posts. Sample:',url)
                    return
        except (OSError,ValueError,ET.ParseError):
            pass
        time.sleep(15)
    raise RuntimeError('Production sitemap or detail page not updated')


def main():
    previous=json.loads(UPDATES.read_text(encoding='utf-8'))
    archive=json.loads((ROOT/'repair-archive.json').read_text(encoding='utf-8'))
    if '--verify' in sys.argv:
        verify(archive['posts']+previous)
        return
    feeds={blog:read_feed(blog) for blog in BLOGS}
    fresh=additions(feeds,archive,previous)
    print('New records:',len(fresh),'IDs:',[r['id'] for r in fresh])
    if '--preview' in sys.argv:
        return
    if fresh:
        UPDATES.write_text(json.dumps(previous+fresh,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    publish=not site_paused() and bool(fresh or missing_live(previous))
    if 'GITHUB_OUTPUT' in os.environ:
        with open(os.environ['GITHUB_OUTPUT'],'a',encoding='utf-8') as out:
            print('publish='+str(publish).lower(),file=out)
            print('changed='+str(bool(fresh)).lower(),file=out)


if __name__=='__main__':
    main()
