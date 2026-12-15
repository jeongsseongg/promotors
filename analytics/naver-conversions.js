/* 네이버에서 해당 도메인에 발급한 광고용 공통키만 사용한다. */
(function () {
  'use strict';
  const account = '';
  const branches = ['안산','새솔','부천'];
  const sent = new Set();
  const queue = [];
  let started = false, ready = false;

  function send(type) {
    if (!started) return;
    if (!ready) {
      if (queue.length < 30) queue.push(type);
      return;
    }
    try { window.wcs.trans({type}); } catch { /* 광고 차단 시에도 예약은 계속한다. */ }
  }

  function init() {
    if (started || !account || location.origin !== 'https://www.promotors.kr') return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    if (/@|%40|(?:\d[-.]?){9,}|(?:phone|email|password|token|pin|carNo)=/i.test(location.search.replace(/(?:[?&])(?:n_[\w]+|NaPm)=[^&]*/gi,''))) return;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://wcs.naver.net/wcslog.js';
    script.onload = () => {
      try {
        window.wcs_add = window.wcs_add || {};
        window.wcs_add.wa = account;
        window.wcs.inflow('promotors.kr');
        window.wcs_do();
        ready = true;
        queue.splice(0).forEach(send);
      } catch { started = false; }
    };
    script.onerror = () => { started = false; };
    started = true;
    document.head.append(script);
  }

  function action(kind, branch) {
    const index = branches.indexOf(window.PMConversions?.branchKey(branch));
    if (index < 0 || !['phone','map'].includes(kind)) return;
    send('custom00' + (index + (kind === 'phone' ? 1 : 4)));
  }

  function booking(id) {
    if (!started || !id || sent.has(id)) return;
    sent.add(id);
    send('schedule');
  }
  window.PMNaver = {init, action, booking};
})();
