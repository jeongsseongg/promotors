// Repair intake includes older model lines customers may still drive.
const makes = [
  ['benz', '벤츠', 'Mercedes-Benz 메르세데스 벤츠', {
    sedan: 'E-Class|C-Class|S-Class|CLA-Class|CLA Electric|EQE|EQS|Maybach S-Class',
    suv: 'GLA-Class|GLB-Class|GLC-Class|GLE-Class|GLS-Class|G-Class|Electric G-Class|Electric GLB|Electric GLC|EQA|EQB|EQC|EQE SUV|EQS SUV|Maybach GLS|Maybach EQS SUV',
    hatch: 'A-Class|B-Class',
    coupe: 'CLE-Class|CLK-Class|CLS-Class|AMG GT|SL-Class|Maybach SL|SLC-Class',
    plain: 'M-Class (ML)|GLK-Class|V-Class',
  }],
  ['bmw', 'BMW', '비엠더블유 비엠', {
    sedan: '3시리즈|5시리즈|7시리즈|i4|i5|i7|M3|M5',
    suv: 'X1|X2|X3|X4|X5|X6|X7|iX|iX1|iX2|iX3|XM',
    hatch: '1시리즈|i3', coupe: '2시리즈|4시리즈|6시리즈|8시리즈|Z4|M2|M4|M8|i8',
  }],
  ['audi', '아우디', 'Audi', {
    sedan: 'A3|A4|A5|A6|A7|A8|A6 e-tron',
    suv: 'Q2|Q3|Q4 e-tron|Q5|Q6 e-tron|Q7|Q8|Q8 e-tron|e-tron',
    hatch: 'A1', coupe: 'TT|R8|e-tron GT',
  }],
  ['vw', '폭스바겐', 'Volkswagen VW', {
    sedan: '제타|파사트|아테온', suv: '티구안|투아렉|티록|ID.4|ID.5',
    hatch: '골프|폴로|비틀', plain: 'CC|시로코',
  }],
  ['volvo', '볼보', 'Volvo', {
    sedan: 'S60|S80|S90', suv: 'XC40|XC60|XC70|XC90|EX30|EX40|EX90|EC40|C40 Recharge',
    plain: 'V40|V60|V90',
  }],
  ['lexus', '렉서스', 'Lexus', {
    sedan: 'ES|IS|GS|LS', suv: 'UX|NX|RX|GX|LX|RZ', hatch: 'CT', coupe: 'LC|RC', plain: 'LM',
  }],
  ['toyota', '토요타', 'Toyota 도요타', {
    sedan: '캠리|크라운|코롤라', suv: 'RAV4|하이랜더|랜드크루저', hatch: '프리우스',
    coupe: 'GR86|GR 수프라', plain: '시에나|알파드|벤자',
  }],
  ['tesla', '테슬라', 'Tesla', {
    sedan: 'Model 3|Model S', suv: 'Model Y|Model X', plain: 'Cybertruck',
  }],
  ['land-rover', '랜드로버', 'Land Rover Range Rover', {
    suv: '레인지로버|레인지로버 스포츠|레인지로버 벨라|레인지로버 이보크|디펜더|디스커버리|디스커버리 스포츠|프리랜더',
  }],
  ['porsche', '포르쉐', 'Porsche', {
    sedan: '파나메라|타이칸', suv: '카이엔|마칸', coupe: '911|718 박스터|718 카이맨|박스터|카이맨',
  }],
  ['mini', '미니', 'MINI 쿠퍼', {
    hatch: 'Cooper 3도어|Cooper 5도어|Cooper Electric', suv: '컨트리맨|에이스맨',
    plain: '클럽맨|컨버터블|페이스맨',
  }],
  ['ford', '포드', 'Ford', {
    sedan: '퓨전|몬데오|토러스', suv: '익스플로러|이스케이프|엣지|브롱코|익스페디션',
    hatch: '포커스', coupe: '머스탱', plain: '레인저|F-150',
  }],
  ['lincoln', '링컨', 'Lincoln', {
    sedan: 'MKZ|컨티넨탈', suv: '코세어|노틸러스|에비에이터|내비게이터|MKC|MKX',
  }],
  ['jeep', '지프', 'Jeep', {
    suv: '랭글러|체로키|그랜드 체로키|레니게이드|컴패스|어벤저', plain: '글래디에이터',
  }],
  ['peugeot', '푸조', 'Peugeot', {
    sedan: '508', suv: '2008|e-2008|3008|408|5008', hatch: '208|308|e-208',
  }],
  ['cadillac', '캐딜락', 'Cadillac', {
    sedan: 'CTS|ATS|CT4|CT5|CT6', suv: 'XT4|XT5|XT6|에스컬레이드|리릭|옵틱',
  }],
  ['polestar', '폴스타', 'Polestar', { sedan: '폴스타 2', suv: '폴스타 3|폴스타 4' }],
  ['maserati', '마세라티', 'Maserati', {
    sedan: '기블리|콰트로포르테', suv: '르반떼|그레칼레', coupe: '그란투리스모|그란카브리오|MC20',
  }],
  ['honda', '혼다', 'Honda', { sedan: '어코드|시빅|인사이트', suv: 'CR-V|HR-V|파일럿', plain: '오딧세이' }],
  ['byd', 'BYD', '비야디 비와이디', { sedan: 'SEAL', suv: 'ATTO 3|SEALION 7', hatch: 'DOLPHIN' }],
  ['jaguar', '재규어', 'Jaguar', { sedan: 'XE|XF|XJ', suv: 'E-PACE|F-PACE|I-PACE', coupe: 'F-TYPE|XK' }],
  ['ferrari', '페라리', 'Ferrari', { coupe: 'Roma|Portofino|458|488|F8 Tributo|296 GTB|SF90', suv: 'Purosangue' }],
  ['lamborghini', '람보르기니', 'Lamborghini', { coupe: 'Gallardo|Huracán|Aventador|Revuelto|Temerario', suv: 'Urus' }],
  ['bentley', '벤틀리', 'Bentley', { sedan: 'Flying Spur|Mulsanne', suv: 'Bentayga', coupe: 'Continental GT' }],
  ['rolls-royce', '롤스로이스', 'Rolls-Royce', { sedan: 'Ghost|Phantom', suv: 'Cullinan', coupe: 'Spectre|Wraith|Dawn' }],
];

const featuredModels = {
  benz: ['E-Class', 'C-Class', 'GLC-Class', 'GLE-Class', 'S-Class', 'A-Class'],
  bmw: ['3시리즈', '5시리즈', 'X3', 'X4', 'X5', '7시리즈'],
  audi: ['A6', 'A4', 'Q5', 'Q3', 'A7', 'A8'],
};

export const brands = makes.map(([id, name, aliases, types]) => {
  const models = Object.entries(types).flatMap(([type, names]) => names.split('|').map(name => ({ type, name })));
  const featured = featuredModels[id] || [];
  const rank = model => featured.includes(model.name) ? featured.indexOf(model.name) : featured.length;
  models.sort((left, right) => rank(left) - rank(right));
  return { id, name, aliases, models };
});

export const normalize = text => text.toLocaleLowerCase('ko-KR')
  .replaceAll('클래스', 'class')
  .replaceAll('시리즈', 'series')
  .normalize('NFKD')
  .replace(/[\s\p{P}]/gu, '');
