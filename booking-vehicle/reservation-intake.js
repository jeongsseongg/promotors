import { mountVehiclePicker } from './vehicle-picker.js';

const contactFields = [
  {
    key: 'car', label: '차량번호', placeholder: '예: 123가4567', maxlength: 24,
    clean: value => value.trim().replace(/\s/g, '').toUpperCase(),
    ready: value => /\d{4}$/.test(value) && /[가-힣A-Z]/.test(value) && value.length >= 6,
    valid: value => /^[\p{L}\d-]{4,24}$/u.test(value) && /\d/.test(value),
    error: '차량번호를 확인해 주세요.',
  },
  {
    key: 'name', label: '성함', placeholder: '성함을 입력해 주세요', autocomplete: 'name', maxlength: 60,
    clean: value => value.trim(), ready: value => [...value].length >= 2, valid: Boolean,
    error: '성함을 입력해 주세요.',
  },
  {
    key: 'phone', label: '전화번호', placeholder: '휴대전화 번호를 입력해 주세요', type: 'tel', autocomplete: 'tel-national', maxlength: 18,
    clean: value => value.replace(/\D/g, ''), ready: value => /^\d{10,11}$/.test(value), valid: value => /^\d{9,11}$/.test(value),
    error: '전화번호를 확인해 주세요.',
  },
];

function fieldMarkup({ id, label, placeholder, type = 'text', inputmode = '', autocomplete = 'off', maxlength, enterkeyhint = 'next', hint }, optional = false) {
  return `<div class="pm-intake-field">
    <label for="${id}">${label} <span class="${optional ? 'is-optional' : ''}">${optional ? '선택' : '필수'}</span></label>
    <input id="${id}" type="${type}" inputmode="${inputmode || (type === 'tel' ? 'tel' : 'text')}"
      autocomplete="${autocomplete}" enterkeyhint="${enterkeyhint}" maxlength="${maxlength}" placeholder="${placeholder}"
      aria-describedby="${hint ? id + '-hint ' : ''}${id}-error" ${optional ? '' : 'required'}>
    ${hint ? `<p class="pm-intake-hint" id="${id}-hint">${hint}</p>` : ''}
    <p class="pm-intake-error" id="${id}-error" role="alert" hidden></p>
  </div>`;
}

function stageHeading(title) {
  return `<div class="pm-intake-nav"><button type="button" class="pm-intake-link" data-intake-back>‹ 이전</button></div>
    <h3 class="pm-intake-title" id="g-intake-title" tabindex="-1">${title}</h3>`;
}

function feedback(input, message) {
  const error = input.parentElement.querySelector('.pm-intake-error');
  error.textContent = message;
  error.hidden = !message;
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  } else input.removeAttribute('aria-invalid');
}

export function mount(root, { initial = {}, purpose = 'booking', onComplete, onBack }) {
  const draft = { vehicle: initial.vehicle || null, ...initial };
  const card = root.closest('[role="dialog"]');
  const isBooking = purpose === 'booking';
  const fieldsForPurpose = isBooking ? contactFields : contactFields.slice(0, 1);

  function complete() {
    const { selection, year } = draft.vehicle;
    return onComplete({ ...draft, model: year ? selection.model + ' · ' + year + '년식' : selection.model });
  }

  function setStage(html) {
    root.innerHTML = html;
    card.scrollTop = 0;
    const title = root.querySelector('.pm-intake-title');
    card.setAttribute('aria-labelledby', title.id);
    title.focus({ preventScroll: true });
  }

  function showPicker(initialBrand = null) {
    card.scrollTop = 0;
    mountVehiclePicker(root, {
      initialBrand,
      onBack,
      context: isBooking ? '정비예약' : '내 차량',
      onSelect(selection) {
        if (draft.vehicle?.selection.model !== selection.model) draft.vehicle = { selection, year: '' };
        showYear();
      },
    });
    card.setAttribute('aria-labelledby', 'g-vehicle-picker-title');
  }

  function showYear() {
    setStage(`<section class="pm-intake-stage" aria-labelledby="g-intake-title">
      ${stageHeading('연식을 입력하세요')}
      <p class="pm-intake-selected"></p>
      <form class="pm-intake-form" novalidate>
        ${fieldMarkup({
          id: 'g-vehicle-year', label: '연식', placeholder: '예: 2022', maxlength: 4, inputmode: 'numeric',
          hint: '연식을 모르시면 비워두고 다음으로 진행해 주세요.',
        }, true)}
        <div class="pm-intake-actions">
          <button type="submit" class="pm-booking-primary">${purpose === 'profile' ? '선택 완료' : '다음'}</button>
        </div>
      </form>
    </section>`);
    root.querySelector('.pm-intake-selected').textContent = draft.vehicle.selection.model;
    root.querySelector('[data-intake-back]').addEventListener('click', () => showPicker(draft.vehicle.selection.brand));
    const year = root.querySelector('#g-vehicle-year');
    year.value = draft.vehicle.year;
    year.addEventListener('input', () => feedback(year, ''));
    root.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const value = year.value.trim();
      if (value && (!/^\d{4}$/.test(value) || Number(value) < 1886 || Number(value) > new Date().getFullYear() + 1)) {
        feedback(year, '연식을 네 자리로 입력해 주세요.');
        return;
      }
      draft.vehicle.year = value;
      if (purpose === 'profile') complete();
      else showContact();
    });
  }

  function showContact() {
    setStage(`<section class="pm-intake-stage" aria-labelledby="g-intake-title">
      ${stageHeading('차량번호를 입력하세요')}
      <form id="guest-book-form" class="pm-intake-form" novalidate>
        ${fieldsForPurpose.map(field => fieldMarkup({
          ...field, id: 'g-' + field.key, enterkeyhint: field.key === 'phone' ? 'done' : 'next',
        })).join('')}
        <div class="pm-intake-actions"><button type="submit" class="pm-booking-primary">다음</button></div>
      </form>
    </section>`);
    const title = root.querySelector('.pm-intake-title');
    const form = root.querySelector('form');
    const submit = form.querySelector('button[type=submit]');
    const fields = fieldsForPurpose.map(field => {
      const input = root.querySelector('#g-' + field.key);
      input.value = draft[field.key] || '';
      return { ...field, input, row: input.parentElement };
    });
    let lastVisible = 0;

    const valueOf = ({ clean, input }) => clean(input.value);
    function revealAvailable() {
      const next = fields.findIndex(field => !field.ready(valueOf(field)));
      lastVisible = Math.max(lastVisible, next < 0 ? fields.length - 1 : next);
      fields.forEach(({ row }, index) => { row.hidden = index > lastVisible; });
      title.textContent = lastVisible > 0 ? '연락처를 입력하세요' : '차량번호를 입력하세요';
      submit.textContent = lastVisible === fields.length - 1 ? (isBooking ? '정비 항목 선택' : '차량 등록') : '다음';
    }

    function saveInputs() {
      for (const field of fields) draft[field.key] = valueOf(field);
    }

    fields.forEach((field, index) => {
      const { input } = field;
      input.addEventListener('input', () => {
        feedback(input, '');
        revealAvailable();
      });
      input.addEventListener('keydown', event => {
        const following = fields[index + 1];
        if (!following || event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (!field.valid(valueOf(field))) {
          feedback(input, field.error);
          return;
        }
        lastVisible = Math.max(lastVisible, index + 1);
        revealAvailable();
        following.input.focus();
      });
    });
    root.querySelector('[data-intake-back]').addEventListener('click', () => {
      saveInputs();
      showYear();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const invalid = fields.slice(0, lastVisible + 1).find(field => !field.valid(valueOf(field)));
      if (invalid) {
        feedback(invalid.input, invalid.error);
        return;
      }
      if (lastVisible < fields.length - 1) {
        ++lastVisible;
        revealAvailable();
        fields[lastVisible].input.focus();
        return;
      }
      saveInputs();
      submit.disabled = true;
      try { await complete(); }
      catch (error) { feedback(fields[0].input, error.message || '차량을 등록하지 못했습니다.'); }
      finally { submit.disabled = false; }
    });
    if (fields.every(field => field.valid(valueOf(field)))) lastVisible = fields.length - 1;
    revealAvailable();
  }

  showPicker();
}

export function bindVehicleIntake(trigger, { model, car, purpose }) {
  let selection;
  function updateLabel() { trigger.textContent = model.value ? '차량 다시 선택' : '내 차량 선택'; }
  updateLabel();
  trigger.addEventListener('click', () => {
    const card = trigger.closest('[role="dialog"]');
    const children = [...card.children].filter(element => !element.hidden);
    const previousLabel = card.getAttribute('aria-labelledby');
    const previousScroll = card.scrollTop;
    const root = document.createElement('div');
    root.className = 'pm-booking-screen pm-account-vehicle-intake';
    children.forEach(element => { element.hidden = true; });
    card.append(root);

    function returnToForm() {
      root.remove();
      children.forEach(element => { element.hidden = false; });
      if (previousLabel === null) card.removeAttribute('aria-labelledby');
      else card.setAttribute('aria-labelledby', previousLabel);
      card.scrollTop = previousScroll;
      trigger.focus({ preventScroll: true });
    }

    mount(root, { initial: { vehicle: selection, car: car.value }, purpose, onBack: returnToForm,
      onComplete(draft) {
        selection = draft.vehicle;
        for (const [input, value] of purpose === 'signup' ? [[model, draft.model], [car, draft.car]] : [[model, draft.model]]) {
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        updateLabel();
        returnToForm();
      },
    });
  });
}
