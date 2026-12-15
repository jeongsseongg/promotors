// 공개 지점 안내 및 공식 네이버 블로그 RSS 확인본 (2026-12-15).
// 블로그 ID와 글 번호를 유지한다. 공동 블로그의 지점은 지역 표기와 본문을 함께 확인한다.
const branches = {
  ansan: {
    label: '안산점', city: '안산시', street: '단원구 고잔동 731-1 1층', area: '안산 고잔동',
    phone: '031-439-3986', blog: 'lsh861124', photo: 'branch-1783560110268-wkd8li8q2q',
    map: 'https://map.naver.com/p/entry/place/1287377214?placePath=%252Fhome%253Fentry%253Dplt&searchType=place&lng=126.8371540&lat=37.3141233&c=15.00,0,0,0,dh'
  },
  saesol: {
    label: '새솔점', city: '화성시', street: '만세구 새솔동 50-10 1층', area: '화성 새솔동',
    phone: '031-831-9738', blog: 'lsh861124', photo: 'branch-1783560128236-rlapn3870cf',
    map: 'https://map.naver.com/p/entry/place/2073180930?placePath=%2Fhome%3Fentry%3Dplt%26from%3Dmap%26fromPanelNum%3D1%26additionalHeight%3D76%26timestamp%3D202607091031%26locale%3Dko%26svcName%3Dmap_pcv5&searchType=place&lng=126.8137929&lat=37.2865224'
  },
  bucheon: {
    label: '부천점', city: '부천시', street: '원미구 상동 560-3 1층', area: '부천 상동',
    phone: '032-713-9939', blog: 'yjjs01251', photo: 'branch-1783581584270-xh8ecmcpgbi',
    map: 'https://map.naver.com/p/entry/place/1183139923?placePath=%2Fhome%3Fentry%3Dplt%26from%3Dmap%26fromPanelNum%3D1%26additionalHeight%3D76%26timestamp%3D202607091618%26locale%3Dko%26svcName%3Dmap_pcv5&searchType=place&lng=126.7556830&lat=37.5014184&c=15.00,0,0,0,dh'
  }
};

const topics = {
  coolant: {
    name: '냉각수 감소와 누수', question: '냉각수를 보충했는데 또 경고등이 켜졌나요?',
    summary: '냉각수가 줄어든 BMW 5시리즈는 보조탱크와 리턴호스를, 아우디 A4는 워터펌프와 타이밍벨트를 교환했습니다.',
    note: '마지막으로 냉각수를 보충한 날과 경고등이 다시 켜진 날을 알려주세요. 이전에 냉각수 관련 부품을 교환했다면 그 내역도 도움이 됩니다.',
    cases: [
      ['ansan','2026-12-14','224515572693','BMW 5시리즈 G30','보조탱크 접합부에서 냉각수가 새고 리턴호스도 손상돼 두 부품을 함께 교환했습니다.'],
      ['bucheon','2026-12-12','224513347105','아우디 A4 2.0 TDI','냉각수를 보충한 지 며칠 만에 부족 경고등이 다시 켜졌습니다. 워터펌프와 타이밍벨트를 교환한 사례입니다.'],
      ['bucheon','2026-12-11','224508871015','벤츠 S400d W223','보충 이틀 뒤 냉각수 경고등이 다시 켜졌습니다. 외부에 누수 흔적이 보이지 않아 워셔액 상태까지 확인했습니다.'],
      ['saesol','2026-10-19','224446303056','미니 쿠퍼 S','엔진오일과 냉각수가 모두 새던 차량입니다. 오일필터 하우징과 냉각수 연결 부품인 워터커넥터를 교환했습니다.']
    ]
  },
  vibration: {
    name: '정차·변속 중 진동', question: '신호 대기 중이거나 기어를 바꿀 때 차가 떨리나요?',
    summary: '벤츠 GLC는 정차 중에, 미니 쿠퍼는 시동을 걸거나 기어를 바꿀 때 진동이 컸습니다. 두 차량에서 교환한 마운트의 종류를 비교해 보세요.',
    note: '시동 직후인지, 신호 대기 중인지, 기어를 바꾸는 순간인지 구분해 주세요. 핸들이나 시트 등 떨림을 느낀 위치도 알려주세요.',
    cases: [
      ['ansan','2026-12-07','224507037001','벤츠 GLC','정차 중 심한 진동으로 입고했습니다. 엔진을 받치는 좌우 마운트 두 개와 변속기 마운트 한 개를 교환했습니다.'],
      ['bucheon','2026-11-26','224493331036','미니 쿠퍼','시동을 걸거나 기어를 D 또는 R로 바꿀 때 심하게 떨렸습니다. 엔진마운트와 서포트 마운트를 교환했습니다.']
    ]
  },
  oil: {
    name: '엔진오일과 미션오일 교환', question: '오일을 교환할 때 어떤 필터를 함께 바꿨나요?',
    summary: 'BMW 520d는 엔진오일과 오일필터를, BMW X7은 미션오일과 오일팬 필터를 교환했습니다.',
    note: '원하는 오일 종류와 마지막 교환 시점, 당시 주행거리를 알려주세요. 정비 알림 문구를 그대로 전해도 좋습니다.',
    cases: [
      ['bucheon','2026-12-15','224515754579','BMW 520d G30','계기판에 여러 정비 알림이 떠 있었습니다. 엔진오일과 오일필터를 바꾸고 브레이크액도 교환했습니다.'],
      ['saesol','2026-12-14','224515640450','BMW X7 G07','ZF 8단 자동변속기 차량입니다. 미션오일을 교환하면서 오일팬 필터도 함께 교환했습니다.'],
      ['bucheon','2026-12-14','224515722058','아우디 A6 45 TFSI','2020년식 차량의 엔진오일 교환 사례입니다. 엔진으로 들어가는 공기를 거르는 에어클리너와 오일필터 작업도 소개합니다.'],
      ['saesol','2026-11-30','224498004264','벤츠 S580 하이브리드 W223','9단 자동변속기 오일과 함께 필터가 일체형으로 달린 오일팬을 교환했습니다.']
    ]
  },
  suspension: {
    name: '차체 처짐과 에어서스펜션', question: '주차한 뒤 차 앞쪽이나 뒤쪽이 낮아졌나요?',
    summary: '벤츠 CLS는 뒤쪽 에어스프링을 교환했습니다. 앞쪽이 내려앉은 BMW 7시리즈는 앞 에어쇼바를 교환했습니다.',
    note: '앞뒤 또는 좌우 중 낮아진 쪽과 처음 발견한 시점을 알려주세요. 계기판에 서스펜션 관련 문구가 떴다면 해당 내용도 전해 주세요.',
    cases: [
      ['ansan','2026-11-30','224498426011','벤츠 CLS C257','차 뒤쪽이 주저앉은 차량입니다. 뒤쪽 에어서스펜션의 에어스프링을 교환했습니다.'],
      ['saesol','2026-11-23','224488170258','BMW 7시리즈','차 앞쪽이 내려앉고 서스펜션 경고등이 켜졌습니다. 파손된 앞쪽 에어쇼바를 새 부품으로 교환했습니다.']
    ]
  },
  brakes: {
    name: '브레이크 소음과 마모', question: '브레이크를 밟으면 소리가 나거나 마모 경고가 뜨나요?',
    summary: '아우디 A3는 패드가 남아 있어도 소음이 났고, Q5는 앞 패드가 닳아 디스크도 함께 교환했습니다.',
    note: '소리가 나기 시작한 시점과 계기판에 표시된 문구를 알려주세요. 앞뒤 중 어느 쪽에서 들렸는지도 도움이 됩니다.',
    cases: [
      ['bucheon','2026-12-13','224513364494','아우디 A3','2023년식 차량입니다. 패드 두께는 충분했지만 주행 중 소음이 심해 뒤 브레이크 패드를 교환했습니다.'],
      ['bucheon','2026-11-23','224488917578','벤츠 GLC 350','브레이크 마모 점검 안내와 서비스 A 기한 알림이 함께 떴습니다. 두 알림을 구분해 점검한 사례입니다.'],
      ['bucheon','2026-09-21','224416832832','아우디 Q5','제동할 때 긁히는 소리가 났습니다. 앞 패드의 마찰재가 닳아 금속만 남은 상태로 패드와 디스크를 교환했습니다.']
    ]
  },
  battery: {
    name: '메인·보조 배터리 교환', question: '배터리 경고가 떴을 때 어떤 배터리를 교환했나요?',
    summary: '같은 벤츠 S클래스에서도 S450은 보조 배터리만, S400은 메인 배터리와 보조 배터리를 함께 교환했습니다.',
    note: '계기판에 표시된 배터리 관련 문구와 작동하지 않는 기능을 알려주세요. 이전에 교환한 배터리 종류도 확인해 주세요.',
    cases: [
      ['saesol','2026-12-07','224506876353','미니 쿠퍼','미니 두 대를 소개한 글입니다. 두 번째 차량은 AGM 배터리를 교환했고, 첫 번째 JCW는 외벨트와 댐퍼풀리를 교환했습니다.'],
      ['bucheon','2026-11-28','224493384346','벤츠 S400 W222','메인 배터리와 보조 배터리를 모두 교환했습니다. 글에서 두 배터리의 역할과 교환 과정을 확인할 수 있습니다.'],
      ['bucheon','2026-10-08','224435216385','벤츠 S450 W222','보조 배터리 이상 알림이 뜨고 크루즈 기능이 작동하지 않았습니다. 트렁크 오른쪽의 보조 배터리를 교환했습니다.']
    ]
  },
  warnings: {
    name: '엔진·구동장치 경고등', question: '계기판에 엔진 경고등이나 구동장치 점검 문구가 떴나요?',
    summary: 'BMW 520d는 매연저감장치와 센서를 정비했습니다. 벤츠 S580과 C200은 엔진 경고등이 켜졌지만 교환한 부품이 달랐습니다.',
    note: '경고등 모양과 계기판에 적힌 문구를 그대로 알려주세요. 처음 표시된 시점과 이후에도 계속 켜졌는지 함께 설명해 주세요.',
    cases: [
      ['saesol','2026-11-16','224478790898','BMW 520d F10','구동장치 점검 메시지로 입고했습니다. 매연저감장치(DPF)를 분리해 세척하고 차압센서와 배압센서를 교환했습니다.'],
      ['ansan','2026-11-12','224473093865','벤츠 S580 W223','배기가스 관련 경고등이 켜진 차량입니다. 연료 증발가스를 관리하는 장치의 진단펌프(EVAP)를 교환했습니다.'],
      ['ansan','2026-11-10','224470219330','벤츠 C200 W205','계기판에 엔진 경고등이 켜져 점검을 요청했습니다. 이 차량은 크랭크케이스 환기밸브를 교환했습니다.']
    ]
  }
};

const brands = {
  bmw: {
    name: 'BMW', image: '002', models: '5시리즈 · 7시리즈 · X7',
    summary: '5시리즈의 냉각수 누수와 구동장치 경고, 7시리즈의 차체 처짐, X7의 미션오일 교환 기록을 모았습니다.',
    heading: '520d의 정비 알림은 어떻게 달랐나요?',
    detail: 'G30은 엔진오일과 브레이크액 교환 알림이 떴습니다. F10은 구동장치 점검 문구가 떠서 DPF와 센서를 정비했습니다.'
  },
  benz: {
    name: '벤츠', image: '003', models: 'GLC · CLS · C클래스 · S클래스',
    summary: '벤츠의 정차 중 진동과 차체 처짐, 엔진 경고등, 배터리 교환 사례를 모델별로 살펴보세요.',
    heading: '같은 GLC라도 어떤 증상을 알려야 할까요?',
    detail: '정차 중 떨림이 컸던 GLC는 마운트를 교환했습니다. GLC 350은 브레이크 마모와 서비스 기한 알림이 함께 떴습니다.'
  },
  audi: {
    name: '아우디', image: '002', models: 'A3 · A4 · A6 · Q5',
    summary: '아우디 A3와 Q5의 브레이크 소음, A4의 냉각수 경고, A6의 엔진오일 교환 사례를 비교하세요.',
    heading: '브레이크 소음 때문에 디스크도 교환했나요?',
    detail: 'A3는 뒤 패드에 마찰재가 남아 있어도 소음이 커서 패드를 바꿨습니다. Q5는 앞 패드가 모두 닳아 디스크까지 교환했습니다.'
  },
  mini: {
    name: '미니', image: '001', models: '쿠퍼 · 쿠퍼 S',
    summary: '미니 쿠퍼의 시동·변속 시 떨림, 배터리 교환, 쿠퍼 S의 엔진오일 누유와 냉각수 누수 기록을 확인하세요.',
    heading: '시동을 걸 때 떨린 미니는 무엇을 교환했나요?',
    detail: '부천점의 미니 쿠퍼는 시동 직후와 기어를 바꿀 때 떨려 마운트를 교환했습니다. 새솔점의 배터리 교환은 다른 차량의 기록입니다.'
  }
};
// 공식 RSS 대표 사진. 목록에서 밀려난 글도 동일한 글 번호로 연결한다.
const pictures = {
  "224515572693": "https://blogthumb.pstatic.net/MjAyNjEyMTRfOTMg/MDAxNzk3MjI0OTU5NzE4.yBA5Hb-SwV1d-Wiu5_nQEIRcvmHlsbT8KlKfDMO-YX8g.5gcohQlFduSGi4f9_Y36UigFlB8jfBUStEEGQXwbHZUg.JPEG/KakaoTalk_20261109_184502332.jpg?type=s3",
  "224513347105": "https://blogthumb.pstatic.net/MjAyNjEyMTBfMTI4/MDAxNzk2ODYyNzg2OTYx.AiiOwTKtRCDP2q3R7S5EhXwAddxnzz9kNyAqPJ1fyIUg.JqAjMwu6vycv1It4ch72fJstceOWeMwo3kTllQ2iHe8g.JPEG/KakaoTalk_20261208_160313254_01.jpg?type=s3",
  "224508871015": "https://blogthumb.pstatic.net/MjAyNjEyMDhfNDUg/MDAxNzk2NzE5OTE4OTYw.LBxHib9yTOXKppE48VeW6VTW7uUGm46wo0IYH6LCllYg.F_Z7FMyksJXAGl7YCLaynGCw5pAeW4nVMzgQzf5Ieagg.JPEG/KakaoTalk_20261208_160931992.jpg?type=s3",
  "224446303056": "https://blogthumb.pstatic.net/MjAyNjEwMTlfMjY2/MDAxNzkyMzc0MDg2MDY3.44aT84LAmyIjcQNDUFuZ82o-bbyXbDA7bjydgqL52RIg.V_1lFPuLhjeBSBY1wC6BEMyp17A1eR9F6xfRlTGZd4Ig.JPEG/KakaoTalk_20261006_104632531.jpg?type=s3",
  "224507037001": "https://blogthumb.pstatic.net/MjAyNjEyMDdfNyAg/MDAxNzk2NjEzMjY5NDA0.esJ07roWSBWfU--jnMUTZcy8paxejWIw2wpi56i4Zksg.kCfD5IZs9VU56A86diuplo3j7Htj_28IPF6nKhOgG2gg.JPEG/KakaoTalk_20261113_181056009.jpg?type=s3",
  "224493331036": "https://blogthumb.pstatic.net/MjAyNjExMjZfMTUw/MDAxNzk1Njc5NjEwOTU5.k7wGPqxw9zXjvwl1C0-BUFZa2Otl95hQ_FIrQk9DQXIg.IEioP2s6Ss8g9FToSctzFiPkWD3rYpTXTzyzgxEB9IYg.JPEG/KakaoTalk_20261123_093344166_08.jpg?type=s3",
  "224515754579": "https://blogthumb.pstatic.net/MjAyNjEyMTRfMjk1/MDAxNzk3MjMxNTA5Mjgy.efERSt2XgKm0s_SQnAz3g3JeGdVU1agCc8j_iRlHpD0g.HPTWJ59mcczA00EN6Opn4YSJWf1NKpfunXyHGik8Cmcg.JPEG/KakaoTalk_20261209_114452042_01.jpg?type=s3",
  "224515640450": "https://blogthumb.pstatic.net/MjAyNjEyMTRfNDkg/MDAxNzk3MjI1ODM2NjUx.5K4G8ZHDR07g3GOASBNcMRhuUyGOpnxO0_FGnJ2Iw6wg.WMD30D7rdrYzRtNlJC19VY0P6Sq1wU98ngmHrilrxukg.JPEG/KakaoTalk_20261130_111648499.jpg?type=s3",
  "224515722058": "https://blogthumb.pstatic.net/MjAyNjEyMTRfMTI3/MDAxNzk3MjI4NTcyMDU1.nbyXkLAjB2wBd0hP0corQ6DWTT9XgNDPIpcOe8zdorkg.WcaV4_ds6VdesFUJcwSWFznrducT44P4GqhkziNvqlsg.JPEG/KakaoTalk_20261214_145906607.jpg?type=s3",
  "224498004264": "https://blogthumb.pstatic.net/MjAyNjExMzBfMjU2/MDAxNzk2MDA2MzQ1NjY5.3JnDKXjavECkwN5zUMZtwCY_b2w1UBf_hS0HfNnniO0g.6ESZ9SnvJAFzyWCNHsKmQAoYQXktpiM7V2qt_dWvtQAg.PNG/%C6%C4%B6%F5_%B9%F8%C8%A3%C6%C7%C0%C7_%C7%C1%B7%CE_%B8%F0%C5%CD%BD%BA_%B8%DE%B8%A3%BC%BC%B5%A5%BD%BA.png?type=s3",
  "224498426011": "https://blogthumb.pstatic.net/MjAyNjExMzBfMTA4/MDAxNzk2MDIzNzc0ODM0.-JwKovJOTQtFW8zOJpn_S671cYwOW559A-QZ2SeXQqMg.8uahysRlATxF8wLJD_X6FJ4EMZqSpx3me3Qo_bUf8nkg.JPEG/KakaoTalk_20261124_175113849.jpg?type=s3",
  "224488170258": "https://blogthumb.pstatic.net/MjAyNjExMjNfMjIw/MDAxNzk1NDAyMjAxMzIz.DxRlFITEui3i-QVdrpSmrEomerFJQpWlsjGKjNPDDfMg.uWzqKXZ2UmDvyYDUajBXc0qDZJ1bUGqUN9B1MZFagS8g.JPEG/KakaoTalk_20261110_182535878.jpg?type=s3",
  "224513364494": "https://blogthumb.pstatic.net/MjAyNjEyMTJfODIg/MDAxNzk3MDQyNTgzNTM2.hVB2aMrt_FiUBJsw4OfzfUdqRfo4iBlVyS0kOTRNroEg.0yMVKl5UYVq8weVR9fSLKBZlNskdWAYMhoDyJZjW9nEg.JPEG/KakaoTalk_20261212_111611726.jpg?type=s3",
  "224488917578": "https://blogthumb.pstatic.net/MjAyNjExMjNfMjY0/MDAxNzk1Mzk0Mzc3MjA4.YYfCWAf_XVpinoXTlWi942x9SwejGJOWsIaU7u0b0bEg.Bmbp5w0HXuQlAEEsm2eDIW-51yDHPQC0gOsR8MX7A0gg.JPEG/KakaoTalk_20261005_091745824.jpg?type=s3",
  "224416832832": "https://blogthumb.pstatic.net/MjAyNjA5MTlfMjY1/MDAxNzg5NzgyMzcyNDg5.LyYzF27hrHhRINiIgtcCzpEsaL6PMF6cdD6UMKZFZIYg.sD9Qt3ulR1-QXdIvU_mk4VHI2is-8jv_8EBoDExKxSog.JPEG/KakaoTalk_20260919_102932744.jpg?type=s3",
  "224506876353": "https://blogthumb.pstatic.net/MjAyNjEyMDdfNDYg/MDAxNzk2NjA2Mjg5NjIw.VEIa4vKFXpNPMYS-YzQ5gKNBgWw7PoyyrPhQrNkydhgg.SckergcJekUh7HfOYCTc01I5vMYonq-XLGJhsk0e0usg.JPEG/KakaoTalk_20261130_111751308.jpg?type=s3",
  "224493384346": "https://blogthumb.pstatic.net/MjAyNjExMjZfMjU0/MDAxNzk1NjgxNzgyMDc1.Up1W7_SSrCp8clhPd-jd3GMjQFiS1Zr9_VJDQd5cCbUg.q3Z2psEd-pUYs4Ag8Z5i3cpxqBp42O8IJ3AC_xQsqC0g.JPEG/KakaoTalk_20261123_093239352.jpg?type=s3",
  "224435216385": "https://blogthumb.pstatic.net/MjAyNjEwMDhfNzMg/MDAxNzkxNDM2NDk3ODU1.CDhsCssJ9lgcRWZFW2u6JXHlayAEZ-F7lrz160VAWg4g.kDQSClB92Uu5ykIh-faRmVZugtoCE2ilu2wSDD_KHlQg.JPEG/KakaoTalk_20261008_121828372.jpg?type=s3",
  "224478790898": "https://blogthumb.pstatic.net/MjAyNjExMTZfMTQw/MDAxNzk0NzkyNjE5NTcw.w1J94Ii7iXdYNfjzL0QE8T88LekC1x7CXOx9UZ3YJ-Ug.JpapDd01IsIdWVK5dSPKlt_JCNv1Gawa5dPTQ_Rl09Mg.JPEG/KakaoTalk_20261111_154809074.jpg?type=s3",
  "224473093865": "https://blogthumb.pstatic.net/MjAyNjExMTFfMjMw/MDAxNzk0MzgwNjEzNzY3.EtY06goRumCMBI8fgLiY1zTJwfzrMqIvxJJQn1bxe0Mg.75maUZOjfihwlVylpH8Nbhjeb-664fxtwufPF6wVZnwg.JPEG/KakaoTalk_20261111_095143349.jpg?type=s3",
  "224470219330": "https://blogthumb.pstatic.net/MjAyNjExMDlfOTAg/MDAxNzk0MTk3OTczODk5.TIv6X6kLtCc1B_LjfxQfXLCUEClnt7UklrigINaermog.uYj6dPeRqv2cbp38ib-AU-FilRFntW-IUsNnFyUrOOAg.JPEG/KakaoTalk_20261109_115536817.jpg?type=s3"
};
module.exports = { branches, topics, brands, pictures };
