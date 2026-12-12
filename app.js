(function () {
  'use strict';
  var C = window.FormioCalc;
  var $ = function (id) { return document.getElementById(id); };
  var SENT_KEY = 'formio_sent', CONSENT_KEY = 'valyra_fb_consent';
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var state = { input: null, result: null, resultAt: 0, counted: false };
  var MONTHS = ['januári', 'februári', 'marci', 'apríli', 'máji', 'júni', 'júli', 'auguste', 'septembri', 'októbri', 'novembri', 'decembri'];

  function parse(v) { return parseFloat(String(v).replace(',', '.').trim()); }
  function num(n) { return Number(n).toLocaleString('sk'); }
  function inMonth(weeks) { var d = new Date(); d.setDate(d.getDate() + weeks * 7); return 'v ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }

  // ===== VÝPOČET =====
  function fail(msg, id) {
    $('calcErr').textContent = msg;
    var el = $(id); el.classList.add('bad'); el.setAttribute('aria-invalid', 'true'); el.focus();
    $('vysledok').hidden = true;
    return false;
  }
  function read() {
    var p = { gender: 'f', weight: parse($('weight').value), goal: parse($('goal').value), height: parse($('height').value), age: Math.round(parse($('age').value)), activity: parseFloat($('activity').value) };
    if (!(p.weight >= 45 && p.weight <= 200)) return fail('Zadaj dnešnú váhu od 45 do 200 kg.', 'weight');
    if (!(p.height >= 140 && p.height <= 210)) return fail('Zadaj výšku v centimetroch, od 140 do 210.', 'height');
    if (!(p.age >= 18 && p.age <= 80)) return fail('Zadaj vek od 18 do 80 rokov.', 'age');
    var min = C.minHealthyWeight(p.height);
    if (p.weight <= min) return fail('Pri tvojej výške už chudnúť nepotrebuješ. S číslami sa poraď s lekárom.', 'weight');
    if (!(p.goal < p.weight)) return fail('Cieľ musí byť nižší ako dnešná váha.', 'goal');
    if (p.goal < min) return fail('Pri tvojej výške daj cieľ aspoň ' + min + ' kg.', 'goal');
    return p;
  }
  function show(p) {
    var r = C.plan(p);
    state.input = p; state.result = r; state.resultAt = Date.now();
    $('rKcal').textContent = num(r.kcal);
    $('rWhen').textContent = r.reached ? 'Na ' + num(p.goal) + ' kg môžeš byť približne ' + inMonth(r.weeks) + '.'
      : 'Na ' + num(p.goal) + ' kg sa len úpravou jedla dostávaš veľmi pomaly. Pomôže viac pohybu.';
    $('vysledok').hidden = false;
    var sent = store.get(SENT_KEY);
    if (sent) done(sent); else ask();
  }
  $('calc').addEventListener('input', function (e) { e.target.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); $('calcErr').textContent = ''; });
  $('calc').addEventListener('submit', function (e) {
    e.preventDefault();
    $('calcErr').textContent = '';
    $('calc').querySelectorAll('.bad').forEach(function (el) { el.classList.remove('bad'); el.removeAttribute('aria-invalid'); });
    var p = read();
    if (!p) return;
    // Dokončenie počítame raz za návštevu, aj keď si človek údaje zmení a prepočíta.
    if (!state.counted) { state.counted = true; trackEvent('CompleteRegistration', { content_name: 'formio_calculator_completed' }); }
    show(p);
    $('vysledok').scrollIntoView({ block: 'start' });
  });

  // ===== PO ODOSLANÍ =====
  function ask() { $('gate').hidden = false; $('sent').hidden = true; $('konzultacia').hidden = true; }
  function done(sent) {
    $('gate').hidden = true;
    $('sentTo').textContent = sent.email;
    $('sent').hidden = false;
    $('konzultacia').hidden = false;
    $('bookedStep').hidden = !sent.booked;
    $('calStep').hidden = !!sent.booked;
    if (!sent.booked) loadCal(sent);
  }
  $('again').addEventListener('click', function () { ask(); $('lEmail').focus(); });

  // ===== FORMULÁR =====
  function hasConsent() { try { return localStorage.getItem(CONSENT_KEY) === 'granted'; } catch (e) { return false; } }
  $('lMeasureWrap').hidden = hasConsent();
  function getCookie(n) {
    var m = document.cookie.split('; ').filter(function (x) { return x.indexOf(n + '=') === 0; })[0];
    return m ? decodeURIComponent(m.slice(n.length + 1)) : '';
  }
  // Atribúcia: UTM a fbclid si zapamätáme pri vstupe.
  (function () {
    try {
      var q = new URLSearchParams(location.search), g = function (k, n) { return (q.get(k) || '').slice(0, n); };
      if (q.get('fbclid') || q.get('utm_source')) sessionStorage.setItem('formio_attr', JSON.stringify({
        fbclid: g('fbclid', 300), at: Date.now(), utmSource: g('utm_source', 100), utmMedium: g('utm_medium', 100), utmCampaign: g('utm_campaign', 150),
        utmContent: g('utm_content', 150) || g('ad_id', 150), utmTerm: g('utm_term', 150), landingUrl: location.href.slice(0, 1000)
      }));
    } catch (e) {}
  })();
  function attribution() {
    var a = {};
    try { a = JSON.parse(sessionStorage.getItem('formio_attr') || '{}') || {}; } catch (e) {}
    return {
      fbp: getCookie('_fbp').slice(0, 200), fbc: (getCookie('_fbc') || (a.fbclid ? 'fb.1.' + a.at + '.' + a.fbclid : '')).slice(0, 400), fbclid: a.fbclid || '',
      utmSource: a.utmSource || '', utmMedium: a.utmMedium || '', utmCampaign: a.utmCampaign || '', utmContent: a.utmContent || '', utmTerm: a.utmTerm || '',
      landingUrl: a.landingUrl || location.href.slice(0, 1000)
    };
  }
  function leadErr(msg, el) {
    $('leadErr').textContent = msg;
    if (el) { el.classList.add('bad'); el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }
  $('leadForm').addEventListener('input', function (e) { e.target.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); $('leadErr').textContent = ''; });

  function send(payload) {
    if (!IS_LIVE) { // testovací režim: nič sa neodosiela; ?track=group a ?fail=1 skúšajú ostatné stavy
      window.__lastLead = payload;
      var q = new URLSearchParams(location.search);
      return new Promise(function (ok, ko) { setTimeout(function () { if (q.get('fail')) ko(new Error('API 500')); else ok({ ok: true }); }, 300); });
    }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(CONFIG.lead.menuEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (out) {
        if (!res.ok) throw new Error(out.error || 'API ' + res.status);
        return out;
      });
    }).finally(function () { clearTimeout(timer); });
  }

  $('leadForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var p = state.input, r = state.result, btn = $('leadSubmit');
    if (btn.disabled) return;
    var email = $('lEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return leadErr('Skontroluj e-mail, niečo v ňom nesedí.', $('lEmail'));
    if (!$('lConsent').checked) return leadErr('Bez súhlasu so spracovaním údajov ti jedálniček neviem poslať.', $('lConsent'));
    if ($('lMeasure').checked) { try { localStorage.setItem(CONSENT_KEY, 'granted'); } catch (x) {} }

    var eventId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'formio-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    var payload = Object.assign({
      email: email, kcal: r.kcal, age: p.age, height: p.height, weight: p.weight, goal: p.goal, barrier: $('lBarrier').value,
      hp: $('lHp').value, elapsedMs: Date.now() - state.resultAt,
      consent: true, measurementConsent: $('lMeasure').checked || hasConsent(), eventId: eventId
    }, attribution());

    btn.disabled = true; btn.textContent = 'Posielam…';
    send(payload).then(function () {
      var sent = { email: email, at: Date.now() };
      trackEvent('Lead', { content_name: 'formio_jedalnicek' }, { eventID: eventId });
      store.set(SENT_KEY, sent);
      done(sent);
      $('sent').focus({ preventScroll: true });
      $('sent').scrollIntoView({ block: 'start' });
    }).catch(function (err) {
      var msg = String(err && err.message || '');
      if (/e-mail|súhlas|jedálniček|zajtra|kalórie/i.test(msg)) return leadErr(msg);
      $('leadErr').innerHTML = 'Odoslanie sa nepodarilo. Skús to ešte raz alebo mi napíš na <a href="https://wa.me/' + CONFIG.contact.whatsapp + '" target="_blank" rel="noopener">WhatsApp</a>.';
    }).then(function () { btn.disabled = false; btn.textContent = 'Pošli mi jedálniček'; });
  });

  // ===== CAL.COM =====
  function loadCal(lead) {
    if (window.__calLoaded) return;
    window.__calLoaded = true;
    (function (Cw, A, L) { var p = function (a, ar) { a.q.push(ar); }; var doc = Cw.document;
      Cw.Cal = Cw.Cal || function () { var cal = Cw.Cal; var ar = arguments;
        if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; doc.head.appendChild(doc.createElement('script')).src = A; cal.loaded = true; }
        if (ar[0] === L) { var api = function () { p(api, arguments); }; var namespace = ar[1]; api.q = api.q || [];
          if (typeof namespace === 'string') { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ['initNamespace', namespace]); }
          else p(cal, ar); return; }
        p(cal, ar); };
    })(window, 'https://app.cal.com/embed/embed.js', 'init');
    Cal('init', { origin: 'https://cal.com' });
    Cal('inline', { elementOrSelector: '#cal-inline', calLink: CONFIG.lead.calLink, config: { layout: 'column_view', email: lead.email } });
    Cal('ui', { theme: 'light', cssVarsPerTheme: { light: { 'cal-brand': '#A9523A' } }, hideEventTypeDetails: true });
    Cal('on', { action: 'bookingSuccessful', callback: function (e) {
      var det = (e && e.detail && e.detail.data) || {}, uid = (det.booking && det.booking.uid) || det.uid || '';
      trackEvent('Schedule', { content_name: 'formio_plan' }, uid ? { eventID: String(uid).slice(0, 200) } : {});
      var s = store.get(SENT_KEY) || lead; s.booked = true; store.set(SENT_KEY, s);
      $('calStep').hidden = true; $('bookedStep').hidden = false;
      $('konzultacia').scrollIntoView({ block: 'center' });
    } });
  }

  // ===== OSTATNÉ =====
  document.querySelectorAll('[data-contact]').forEach(function (a) {
    a.addEventListener('click', function () { trackEvent('Contact', { content_name: a.dataset.contact + '_footer' }); });
  });
  if (!IS_LIVE) document.body.insertAdjacentHTML('afterbegin', '<div class="testbar">Testovací režim: formulár nič neodosiela a nič sa nemeria.</div>');
})();
