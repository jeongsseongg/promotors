import { mountVehiclePicker } from './vehicle-picker.js';
import './reservation-review.js';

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

function mount(root, { initial = {}, onComplete }) {
  const draft = { vehicle: initial.vehicle || null, ...initial };
  const card = root.closest('[role="dialog"]');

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
          <button type="submit" class="pm-booking-primary">다음</button>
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
      showContact();
    });
  }

  function showContact() {
    setStage(`<section class="pm-intake-stage" aria-labelledby="g-intake-title">
      ${stageHeading('차량번호를 입력하세요')}
      <form id="guest-book-form" class="pm-intake-form" novalidate>
        ${contactFields.map(field => fieldMarkup({
          ...field, id: 'g-' + field.key, enterkeyhint: field.key === 'phone' ? 'done' : 'next',
        })).join('')}
        <div class="pm-intake-actions"><button type="submit" class="pm-booking-primary">다음</button></div>
      </form>
    </section>`);
    const title = root.querySelector('.pm-intake-title');
    const form = root.querySelector('form');
    const submit = form.querySelector('button[type=submit]');
    const fields = contactFields.map(field => {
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
      submit.textContent = lastVisible === fields.length - 1 ? '지점 선택' : '다음';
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
    form.addEventListener('submit', event => {
      event.preventDefault();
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
      const { selection, year } = draft.vehicle;
      onComplete({ ...draft, model: year ? selection.model + ' · ' + year + '년식' : selection.model });
    });
    if (fields.every(field => field.valid(valueOf(field)))) lastVisible = fields.length - 1;
    revealAvailable();
  }

  if (draft.vehicle?.selection) showContact();
  else showPicker();
}

window.PromotorsBookingIntake = { mount };
