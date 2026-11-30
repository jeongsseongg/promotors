import { brands, normalize } from './vehicle-catalog.js';
import { modelPhotos } from './model-photos.js';

// Additional maker marks for identification from vehiclespecs/brand-logos v1.0.0.
const logoFiles = {
  toyota: 'toyota-logo.svg', tesla: 'tesla-logo.svg', ford: 'ford-logo.png',
  lincoln: 'lincoln-logo.svg', peugeot: 'peugeot-logo.svg', cadillac: 'cadillac-logo.png',
  polestar: 'polestar-logo.png', honda: 'honda-logo.png', byd: 'byd-logo.svg',
};
const domesticBrands = /^(?:현대|기아|제네시스|르노(?:코리아|삼성)|쌍용|쉐보레|대우|한국지엠|현대차|기아차|hyundai|kia|genesis|renaultkorea|ssangyong|chevrolet|daewoo|kgm|kg모빌리티)(?:자동차|모터스|motors)?$/i;
const manualPrompts = { brand: '브랜드를 작성해주세요', model: '차량명을 작성해주세요' };

const pickerMarkup = `
  <section class="pm-vehicle-shell" aria-labelledby="g-vehicle-picker-title">
      <header class="pm-vehicle-header">
        <div class="pm-intake-nav">
          <button type="button" class="pm-intake-link pm-vehicle-back" hidden>‹ 이전</button>
          <span class="pm-intake-context">정비예약</span>
        </div>
        <h3 class="pm-intake-title" id="g-vehicle-picker-title" tabindex="-1">수입차 브랜드를 선택하세요</h3>
        <div class="pm-vehicle-search">
          <span class="pm-vehicle-search-icon" aria-hidden="true"></span>
          <label class="pm-vehicle-visually-hidden" for="g-vehicle-search">브랜드 검색</label>
          <input type="search" id="g-vehicle-search" placeholder="브랜드 검색" maxlength="50" autocomplete="off" aria-describedby="g-vehicle-manual-error">
        </div>
        <p class="pm-vehicle-error pm-vehicle-manual-error" id="g-vehicle-manual-error" role="alert" hidden></p>
      </header>
      <div class="pm-vehicle-scroll">
        <div class="pm-vehicle-results"></div>
        <p class="pm-vehicle-no-results" role="status" hidden>검색 결과가 없어요.</p>
      </div>
      <footer class="pm-vehicle-footer">
        <a class="pm-vehicle-credits" href="booking-vehicle/model-photo-credits.html" target="_blank" rel="noopener" hidden>사진 출처</a>
        <button type="button" class="pm-intake-link" data-vehicle-dialog-manual>목록에 없어요 · 직접 입력</button>
        <div class="pm-vehicle-manual-actions" hidden>
          <button type="button" class="pm-intake-link" data-vehicle-list>목록으로</button>
          <button type="button" class="pm-booking-primary" data-vehicle-manual-continue>다음</button>
        </div>
      </footer>
  </section>`;

function makeChoice(className, name, media) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  const label = document.createElement('strong');
  label.textContent = name;
  if (media) button.append(media);
  button.append(label);
  return button;
}

function brandLogo(id) {
  if (logoFiles[id]) {
    const img = document.createElement('img');
    img.className = 'pm-vehicle-logo-file';
    img.src = new URL('logos/' + logoFiles[id], import.meta.url).href;
    img.alt = '';
    return img;
  }
  const icon = document.createElement('span');
  icon.className = 'pm-vehicle-logo';
  icon.dataset.type = id;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

export function mountVehiclePicker(root, { initialBrand, onSelect }) {
  root.innerHTML = pickerMarkup;
  const get = selector => root.querySelector(selector);
  const heading = get('#g-vehicle-picker-title');
  const back = get('.pm-vehicle-back');
  const search = get('#g-vehicle-search');
  const searchWrap = get('.pm-vehicle-search');
  const searchLabel = get('label[for=g-vehicle-search]');
  const manualError = get('#g-vehicle-manual-error');
  const results = get('.pm-vehicle-results');
  const empty = get('.pm-vehicle-no-results');
  const list = get('.pm-vehicle-scroll');
  const credits = get('.pm-vehicle-credits');
  const manualButton = get('[data-vehicle-dialog-manual]');
  const manualActions = get('.pm-vehicle-manual-actions');
  const manualContinue = get('[data-vehicle-manual-continue]');
  let brand = initialBrand || null;
  let previousBrandQuery = '';
  let manual = false;

  function clearManualError() {
    manualError.hidden = true;
    manualError.textContent = '';
    search.removeAttribute('aria-invalid');
  }

  function shakeSearch() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    searchWrap.getAnimations().forEach(animation => animation.cancel());
    searchWrap.animate([-6, 5, -4, 3, 0].map(x => ({ transform: 'translateX(' + x + 'px)' })), {
      duration: 260, easing: 'ease-out',
    });
  }

  function selectModel(name) {
    const model = name.toLowerCase().startsWith(brand.name.toLowerCase() + ' ')
      ? name : brand.name + ' ' + name;
    onSelect({ brand, model });
  }

  function chooseBrand(item) {
    previousBrandQuery = search.value;
    brand = item;
    showStep();
    if (!item.models.length) startManual('', false);
  }

  function brandButton(item) {
    const button = makeChoice('pm-vehicle-brand', item.name, brandLogo(item.id));
    button.dataset.brand = item.id;
    button.addEventListener('click', () => chooseBrand(item));
    return button;
  }

  function modelButton(item) {
    const path = modelPhotos[brand.id]?.[item.name];
    const photo = path ? document.createElement('img') : null;
    if (photo) {
      photo.className = 'pm-vehicle-photo';
      photo.alt = '';
      photo.loading = 'lazy';
      photo.decoding = 'async';
      photo.addEventListener('error', () => photo.remove(), { once: true });
      photo.src = new URL(path, import.meta.url).href;
    }
    const arrow = document.createElement('span');
    arrow.className = 'pm-vehicle-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    const button = makeChoice('pm-vehicle-model', item.name, photo);
    const label = document.createElement('span');
    label.className = 'pm-vehicle-model-label';
    const maker = document.createElement('small');
    maker.textContent = brand.name;
    maker.setAttribute('aria-hidden', 'true');
    label.append(maker, button.querySelector('strong'));
    button.append(label, arrow);
    button.addEventListener('click', () => selectModel(item.name));
    return button;
  }

  function renderResults() {
    const query = normalize(search.value.trim());
    const matches = brand
      ? brand.models.filter(item => normalize(item.name).includes(query))
      : brands.filter(item => normalize(item.name + ' ' + item.aliases).includes(query));
    results.classList.toggle('pm-vehicle-brand-grid', !brand);
    results.replaceChildren(...(manual ? [] : matches.map(brand ? modelButton : brandButton)));
    empty.hidden = manual || matches.length > 0;
    list.scrollTop = 0;
  }

  function refreshMode() {
    const label = manual ? manualPrompts[brand ? 'model' : 'brand'] : brand ? '모델 검색' : '브랜드 검색';
    const example = !manual && brand?.models[0]?.name;
    search.type = manual ? 'text' : 'search';
    searchLabel.textContent = label;
    search.placeholder = example ? `${label} (예: ${example})` : label;
    searchWrap.classList.toggle('is-direct', manual);
    credits.hidden = manual || !brand || !modelPhotos[brand.id];
    manualButton.hidden = manual;
    manualActions.hidden = !manual;
    get('[data-vehicle-list]').hidden = manual && !!brand && !brand.models.length;
    manualContinue.textContent = brand ? '선택 완료' : '다음';
    clearManualError();
    renderResults();
  }

  function showStep(query = '') {
    manual = false;
    heading.textContent = brand ? '모델을 선택해 주세요' : '수입차 브랜드를 선택하세요';
    back.hidden = !brand;
    refreshMode();
    search.value = query;
    renderResults();
    heading.focus();
  }

  function startManual(value = search.value, shake = true) {
    manual = true;
    refreshMode();
    search.value = value;
    search.focus();
    if (shake) shakeSearch();
  }

  function continueManual() {
    const value = search.value.trim().replace(/\s+/g, ' ');
    let error = value ? '' : manualPrompts[brand ? 'model' : 'brand'];
    if (!brand && domesticBrands.test(value.replace(/[\s\p{P}]/gu, ''))) error = '수입차 브랜드를 입력해 주세요.';
    if (error) {
      manualError.textContent = error;
      manualError.hidden = false;
      search.setAttribute('aria-invalid', 'true');
      search.focus();
      shakeSearch();
      return;
    }
    if (brand) {
      selectModel(value);
      return;
    }
    const key = normalize(value);
    const known = brands.find(item => [item.name, ...item.aliases.split(' '), item.aliases].some(alias => normalize(alias) === key));
    chooseBrand(known || { id: '', name: value, models: [] });
  }

  back.addEventListener('click', () => {
    const previous = brand.id;
    brand = null;
    showStep(previousBrandQuery);
    if (previous) get('[data-brand="' + previous + '"]')?.focus();
  });
  manualButton.addEventListener('click', () => startManual());
  manualContinue.addEventListener('click', continueManual);
  get('[data-vehicle-list]').addEventListener('click', () => showStep(search.value));
  search.addEventListener('input', () => {
    clearManualError();
    if (!manual) renderResults();
  });
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (manual) continueManual();
  });
  showStep();
  if (brand && !brand.models.length) startManual('', false);
}
