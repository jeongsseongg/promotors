const serviceScreen = member => `
  <section class="pm-booking-services pm-booking-screen" aria-labelledby="booking-service-title">
    <h3 id="booking-service-title" tabindex="-1">정비 항목 선택</h3>
    <p class="pm-booking-appointment" data-booking-appointment></p>
    <section class="pm-booking-vehicle-card" aria-label="예약 차량">
      <small>예약 차량</small>
      <strong data-booking-model></strong>
      <span data-booking-plate></span>
      ${member ? `<div class="pm-booking-vehicle-actions" data-vehicle-actions hidden>
        <button type="button" data-vehicle-change>차량 변경</button>
        <button type="button" data-vehicle-add>차량 추가</button>
      </div>` : ''}
    </section>
    <div class="svc-list" id="svc-list"></div>
    <label class="pm-service-memo" for="svc-memo">요청사항 <small>선택</small></label>
    <textarea id="svc-memo" rows="2" placeholder="필요한 정비나 증상을 적어 주세요."></textarea>
    ${member ? `<details class="pm-booking-coupon pm-review-detail">
      <summary class="pm-review-row">쿠폰 사용</summary>
      <label class="field-label" for="booking-coupon">사용할 쿠폰</label>
      <select id="booking-coupon"><option value="">사용 안 함</option></select>
      <p class="cal-msg" id="booking-coupon-msg" role="status">사용 가능한 쿠폰을 불러오는 중입니다.</p>
    </details>` : '<p class="pm-intake-error" id="booking-service-error" role="alert" hidden>정비 항목을 하나 이상 선택해 주세요.</p>'}
    <div class="modal-actions pm-review-actions">
      <button type="button" class="modal-submit" id="${member ? 'svc-confirm' : 'svc-review'}">${member ? '예약 신청하기' : '다음'}</button>
    </div>
    <button type="button" class="pm-intake-link pm-booking-bottom-link" id="svc-back">‹ 방문 일정 수정</button>
  </section>
`;

const vehicleListMarkup = `
  <section class="pm-booking-services pm-booking-screen" aria-labelledby="booking-vehicle-title" id="booking-vehicle-list">
    <h3 id="booking-vehicle-title" tabindex="-1">예약 차량 선택</h3>
    <div class="pm-vehicle-options" data-vehicle-options></div>
    <p class="pm-intake-hint" role="status" data-vehicle-status>등록 차량을 불러오는 중입니다.</p>
    <button type="button" class="pm-booking-primary" data-vehicle-add>차량 추가</button>
    <button type="button" class="pm-intake-link pm-booking-bottom-link" data-vehicle-back>‹ 정비 항목 선택</button>
  </section>
`;

const markup = `
  <section class="pm-booking-review pm-booking-screen" aria-labelledby="booking-review-title">
    <h3 id="booking-review-title" tabindex="-1">예약 확인</h3>
    <div class="pm-review-phone"><span>연락처</span><strong data-review-phone></strong></div>
    <details class="pm-review-detail">
      <summary class="pm-review-row">예약 정보 보기</summary>
      <dl class="pm-review-info">
        <div><dt>방문 지점</dt><dd data-review-branch></dd></div>
        <div><dt>방문 일정</dt><dd data-review-appointment></dd></div>
        <div><dt>예약 차량</dt><dd data-review-vehicle></dd></div>
        <div><dt>성함</dt><dd data-review-name></dd></div>
        <div data-review-services-row><dt>정비 항목</dt><dd data-review-services></dd></div>
        <div data-review-memo-row><dt>요청사항</dt><dd data-review-memo></dd></div>
      </dl>
    </details>
    <div class="pm-review-consent">
      <div class="pm-review-consent-row">
        <label for="booking-review-consent">
          <input id="booking-review-consent" type="checkbox" required aria-describedby="booking-review-privacy-note booking-review-consent-error">
          <span>개인정보 수집·이용 동의</span>
        </label>
        <small class="pm-review-required">필수</small>
      </div>
      <p class="pm-review-privacy-note" id="booking-review-privacy-note">연락처는 예약 확인과 방문 안내에 사용해요.</p>
      <p class="pm-intake-error" id="booking-review-consent-error" role="alert" hidden>개인정보 수집·이용에 동의해 주세요.</p>
    </div>
    <div class="modal-actions pm-review-actions">
      <button type="button" class="modal-submit" id="svc-confirm">예약 신청하기</button>
    </div>
    <button type="button" class="pm-intake-link pm-booking-bottom-link" id="svc-back">‹ 정비 항목 수정</button>
  </section>
`;

function focusHeading(root, selector) {
  const heading = root.querySelector(selector);
  root.setAttribute('aria-labelledby', heading.id);
  heading.focus({ preventScroll: true });
}

function mountVehicle(root, vehicle, schedule, actions) {
  focusHeading(root, '#booking-service-title');
  root.querySelector('[data-booking-appointment]').textContent = [schedule.branch, schedule.selDate, schedule.selTime].join(' · ');
  root.querySelector('[data-booking-model]').textContent = vehicle.model || (vehicle.car ? '등록 차량' : '예약할 차량을 추가해 주세요');
  root.querySelector('[data-booking-plate]').textContent = vehicle.car || '';
  if (!actions) return;
  const change = root.querySelector('[data-vehicle-change]');
  change.addEventListener('click', actions.change);
  root.querySelector('[data-vehicle-add]').addEventListener('click', actions.add);
  return () => { root.querySelector('[data-vehicle-actions]').hidden = false; };
}

function mountVehicleList(root, { primary, selected, choose, add, back }) {
  const list = root.querySelector('[data-vehicle-options]');
  const status = root.querySelector('[data-vehicle-status]');
  root.querySelector('#booking-vehicle-title').focus();
  root.querySelector('[data-vehicle-back]').addEventListener('click', back);
  root.querySelector('[data-vehicle-add]').addEventListener('click', add);
  function render(vehicles) {
    list.replaceChildren();
    for (const vehicle of vehicles) {
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('aria-pressed', String(selected === vehicle.id));
      const title = document.createElement('strong');
      const plate = document.createElement('span');
      title.textContent = vehicle.model || '등록 차량';
      plate.textContent = vehicle.car;
      row.append(title, plate);
      row.addEventListener('click', () => choose(vehicle));
      list.append(row);
    }
  }
  render(primary ? [primary] : []);
  return {
    populate(vehicles) {
      render([...(primary ? [primary] : []), ...(Array.isArray(vehicles) ? vehicles : [])]);
      status.hidden = list.childElementCount > 0;
      status.textContent = '등록된 차량이 없습니다.';
    },
    failed() { status.textContent = '추가 차량을 불러오지 못했습니다. 다시 시도해 주세요.'; },
  };
}

function mountServices(root, requestMemo, onContinue) {
  focusHeading(root, '#booking-service-title');
  const list = root.querySelector('#svc-list');
  const memo = root.querySelector('#svc-memo');
  const error = root.querySelector('#booking-service-error');
  memo.value = requestMemo;
  list.addEventListener('change', () => { error.hidden = true; });
  memo.addEventListener('input', () => { error.hidden = true; });
  root.querySelector('#svc-review').addEventListener('click', () => {
    const services = [...list.querySelectorAll('input:checked')].map(input => input.value);
    const request = memo.value.trim();
    if (!services.length) {
      error.hidden = false;
      error.scrollIntoView({ block: 'nearest' });
      return;
    }
    onContinue({ services, memo: request });
  });
}

function mount(root, { branch, date, time, model, car, name, phone, services, memo }) {
  const get = selector => root.querySelector(selector);
  focusHeading(root, '#booking-review-title');
  const digits = String(phone || '');
  const phonePattern = digits.startsWith('02') ? /^(\d{2})(\d{3,4})(\d{4})$/ : /^(\d{3})(\d{3,4})(\d{4})$/;
  get('[data-review-phone]').textContent = digits.replace(phonePattern, '$1-$2-$3');
  get('[data-review-branch]').textContent = branch;
  get('[data-review-appointment]').textContent = date + ' ' + time;
  get('[data-review-vehicle]').textContent = model + ' · ' + car;
  get('[data-review-name]').textContent = name;
  get('[data-review-services]').textContent = services.join(', ');
  get('[data-review-services-row]').hidden = !services.length;
  get('[data-review-memo]').textContent = memo;
  get('[data-review-memo-row]').hidden = !memo;

  const consent = get('#booking-review-consent');
  const consentError = get('#booking-review-consent-error');
  consent.addEventListener('change', () => {
    if (!consent.checked) return;
    consentError.hidden = true;
    consent.removeAttribute('aria-invalid');
  });

  return {
    validate() {
      if (!consent.checked) {
        consentError.hidden = false;
        consent.setAttribute('aria-invalid', 'true');
        consent.focus();
        return false;
      }
      return true;
    },
  };
}

window.PromotorsBookingReview = { serviceMarkup: serviceScreen(false), memberServiceMarkup: serviceScreen(true), vehicleListMarkup, markup, mountVehicle, mountVehicleList, mountServices, mount };
