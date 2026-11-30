const serviceMarkup = `
  <section class="pm-booking-services pm-booking-screen" aria-labelledby="booking-service-title">
    <h3 id="booking-service-title" tabindex="-1">정비 항목 선택</h3>
    <div class="svc-list" id="svc-list"></div>
    <label class="pm-service-memo" for="svc-memo">요청사항 <small>선택</small></label>
    <textarea id="svc-memo" rows="2" placeholder="필요한 정비나 증상을 적어 주세요."></textarea>
    <p class="pm-intake-error" id="booking-service-error" role="alert" hidden>정비 항목을 하나 이상 선택해 주세요.</p>
    <div class="modal-actions pm-review-actions">
      <button type="button" class="modal-submit" id="svc-review">다음</button>
    </div>
    <button type="button" class="pm-intake-link pm-booking-bottom-link" id="svc-back">‹ 방문 일정 수정</button>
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

window.PromotorsBookingReview = { serviceMarkup, markup, mountServices, mount };
