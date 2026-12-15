"""Classify public Promotors posts. Keep the Naver title when the model is uncertain."""
import re

JOBS = {
    'leaks': r'누유|오일샘|헤드커버|오일이새',
    'coolant': r'냉각수|부동액|라디에이터|워터펌프|서모스탯|썸머스텟|누수',
    'brakes': r'브레이크|브래이크|브레이킹|브렘보|패드|디스크연마',
    'oil': r'(?:엔진|미션|변속기|디퍼렌셜)오일(?!누유)|오일필터|오일교환|오일팬|오일서비스',
    'battery': r'배터리|밧데리|베터리|바떼리|AGM',
    'suspension': r'쇼바|서스펜션|에어스프링|차고이상|주저앉|차고낮|쇼크업소버',
    'vibration': r'진동|떨림|마운트|미미교환',
    'warnings': r'경고등|엔진체크|경고메시지|경고문구|구동장치이상',
    'climate': r'에어컨|에어콘|에바포레이터|히터|냉방|송풍|냉매|실내필터|뜨거운바람',
    'chassis': r'하체|로어암|컨트롤암|어퍼암|텐션스트|볼조인트|부싱|스테빌|활대링크|베어링',
    'driveline': r'등속조인트|드라이브샤프트|구동축|디퍼렌셜|디퍼런셜|프로펠러샤프트',
    'transmission': r'변속불|변속충격|기어|변속기장애|미션수리|미션VGS|메카트로닉|미션고장|셀렉트레버|플라이휠|파킹버튼',
    'timing': r'타이밍벨트|타이밍체인',
    'belts': r'외부벨트|겉벨트|외벨트|댐퍼풀리|뎀퍼풀리|텐셔너|구동벨트|아이들러',
    'starting': r'시동불|시동꺼|시동안|시동지연|스타트모터|스타터모터',
    'charging': r'발전기|알터네이터|제너레이터|방전|충전불',
    'exhaust': r'DPF|EGR|요소수|촉매|배기|애드블루|ADBLU[ED]|NOX',
    'intake': r'터보|흡기|인터쿨러|출력|에어플로우',
    'ignition': r'점화|스파크플러그|미스파이어|예열|실화',
    'fuel': r'연료|인젝터|혼유|고압펌프',
    'tires': r'TPMS|타이어|공기압|락볼트',
    'wheel-sensors': r'ABS|ESP|휠속도|휠스피드',
    'locks': r'주유구|도어|트렁크|잠금',
    'electronics': r'시트|비상호출|창문|윈도우|파워윈도|전장|전동',
    'lights': r'라이트|헤드램프|후미등|테일램프|전조등',
    'inspection': r'중고차|구매전점검|인수점검',
}
ALIASES = {
    'bmw': '비엠더블유|비엠', 'benz': 'MERCEDES|메르세데스|BENZ|마이바흐|G바겐',
    'mini': '미니쿠퍼|미니컨트리맨|컨트리맨', 'land-rover': '레인지로버|디스커버리|LANDROVER',
    'vw': '폭스바겐|폴크스바겐|VOLKSWAGEN|티구안|투아렉|파사트',
    'porsche': '카이엔|파나메라|박스터|마칸', 'jaguar': '제규어', 'toyota': '도요타',
    'cadillac': '에스컬레이드'
}
MODEL = {
    'bmw': r'IX[123]?|I[3478]|X[1-7]M?|M[234568]|Z[34](?:[23]0I)?|[1-8]\d{2}(?:LI|LD|GT|D|I|E)?|[1-8]GT|[1-8]시리즈',
    'benz': r'(?:GL[ABCEKS]|CL[ASE]|EQ[ABCES]|[ABCEGSV])(?:\d{2,3}(?:CDI|D|E|L)?|클래스)|GL[ABCEKS]|CL[ASE]|EQ[ABCES]|AMGGT(?:\d{2})?|G바겐',
    'audi': r'(?:RS|SQ|A|S|Q|R)[1-8]L?|TT',
    'mini': r'컨트리맨|클럽맨|쿠퍼(?:JCW|S|D)?',
    'lexus': r'(?:IS|ES|LS|NX|RX|UX|GS|CT)\d{3}[HE]?',
    'volvo': r'(?:XC|S|V|C)\d{2}',
    'land-rover': r'레인지로버(?:스포츠|이보크|벨라|보그)?|디스커버리(?:스포츠|[34])?|디펜더',
}
DISALLOWED = r'공지사항|영업시간안내|휴무|명절인사|이벤트|직원모집|구인|채용|할인행사|오픈안내|이전안내|신년인사|예약안내|모집공고'
ACTION = r'교체|교환|정비사례|정비기록|불량|파손|수리|점검|고장|시공|진단|작업|소음|경고|안열림|복원|클리닝|제거|정비후기'


def branch_for(blog, category, title, intro):
    if blog == 'yjjs01251':
        return 'bucheon'
    for text in [category, title, intro[:130]]:
        saesol = bool(re.search('새솔|화성|송산그린', text))
        ansan = '안산' in text
        if ansan != saesol:
            return 'ansan' if ansan else 'saesol'
    return None


def brand_for(text, archive):
    if re.search('미니(?:쿠퍼|컨트리맨|클럽맨)|BMW미니', text):
        return 'mini'
    matches = []
    for b in archive['brands']:
        slug = b['slug']
        tokens = [b['name'], slug.replace('-', ''), *ALIASES.get(slug, '').split('|')]
        for token in tokens:
            if token and token.upper() in text:
                matches.append((text.index(token.upper()), slug))
    return min(matches)[1] if matches else None


def vehicle(brand, text, archive):
    chassis = ''
    if brand in ('bmw','benz'):
        match = re.search(r'(?:[FG]\d{2}|E[389]\d)' if brand=='bmw' else r'(?:[WX]\d{3}|C(?:117|118|207|209|218|236|238|253|254|257))(?!\d)', text)
        if match:
            chassis = match[0]
            text = text.replace(chassis,'')
    known = {c['model'] for p in archive['posts'] for c in p['cars']
             if c['brand']==brand and c['model']!='모델 미표기'}
    aliases = {m.replace(' ','').upper():m for m in sorted(known)}
    if brand in MODEL:
        if brand=='mini' and '쿠퍼S' in text:
            return '쿠퍼 S', chassis
        if brand=='benz':
            text=re.sub(r'GT(\d{2})AMG',r'AMGGT\1',text)
        hits = re.findall(MODEL[brand], text.split(' ',1)[0]) or re.findall(MODEL[brand], text)
        if hits:
            token = max(hits,key=lambda s:len(s) if brand in ('benz','mini') and '클래스' not in s else 0)
            if chassis=='E93' and token=='3시리즈' and '컨버터블' in text:
                token='3시리즈컨버터블'
            return aliases.get(token, token), chassis
    for token in sorted(aliases, key=len, reverse=True):
        if len(token)>=2 and not token.isnumeric() and token in text:
            return aliases[token], chassis
    return '모델 미표기', chassis


def classify(blog, category, title, intro, archive):
    primary = re.sub(r'\s+', '', title.upper())
    if re.search(DISALLOWED, primary+category.replace(' ','')) or '공지' in category or re.search(r'(^|\[)공지|휴가안내|추석연휴|설연휴|이벤트안내',primary):
        return None
    text = primary+' '+re.sub(r'\s+', '', intro[:220].upper())
    make = brand_for(primary, archive) or brand_for(text, archive)
    jobs = [key for key,pattern in JOBS.items() if re.search(pattern, primary)]
    if not jobs:
        jobs = [key for key,pattern in JOBS.items() if re.search(pattern, text)]
    if not (jobs or re.search(ACTION, primary) or (make and '정비' in primary)):
        return None
    if not make and not re.search(ACTION, primary) and not ('정비' in category and jobs):
        return None
    model, chassis = vehicle(make, text, archive)
    branch = branch_for(blog,category,title,intro)
    car = dict(brand=make or 'other',model=model,chassis=chassis,topics=jobs[:4] or ['general'])
    return branch, car
