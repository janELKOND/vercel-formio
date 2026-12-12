(function () {
  'use strict';
  var C = window.FormioCalc, M = window.Menu;
  var $ = function (id) { return document.getElementById(id); };
  var LEAD_KEY = 'formio_lead', PLAN_KEY = 'formio_jedalnicek', CONSENT_KEY = 'valyra_fb_consent';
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
    var lead = store.get(LEAD_KEY);
    if (lead) unlock(lead); else { $('gate').hidden = false; $('plan').hidden = true; $('konzultacia').hidden = true; }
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

  // ===== JEDÁLNIČEK =====
  function meal(m, lv, slot) {
    return '<li><small>' + slot + '</small><b>' + m.n + '</b><p>' + m.s.map(function (x) { return x[0] + ' ' + x[1 + lv] + ' g'; }).join(', ') + '</p></li>';
  }
  function planText(lv) {
    return 'Môj týždeň jedál (' + M.LEVELS[lv].kcal + ' kcal)\n' + M.days.map(function (d) {
      return '\n' + d[0] + '\n' + d.slice(1).map(function (m, i) { return M.slots[i] + ': ' + m.n + ' (' + m.s.map(function (x) { return x[0] + ' ' + x[1 + lv] + ' g'; }).join(', ') + ')'; }).join('\n');
    }).join('\n') + '\n\nNákup: ' + M.shopping(lv).map(function (x) { return x[0] + ' ' + x[1] + ' g'; }).join(', ') + '\nhttps://kalkulacka.valyra.sk';
  }
  function unlock(lead) {
    var lv = M.level(state.result.kcal), size = M.LEVELS[lv].kcal;
    $('gate').hidden = true;
    $('plan').innerHTML = '<h2>Tvoj týždeň jedál</h2><p class="lead">Porcie na ' + num(size) + ' kcal'
      + (Math.abs(size - state.result.kcal) > 100 ? ', najbližšie k tvojim ' + num(state.result.kcal) + ' kcal' : '') + '. Suroviny sú vážené pred varením.</p>'
      + '<button type="button" class="ghost" id="savePlan">Uložiť jedálniček</button>'
      + M.days.map(function (d) { return '<div class="card"><h2>' + d[0] + '</h2><ol class="week">' + d.slice(1).map(function (m, i) { return meal(m, lv, M.slots[i]); }).join('') + '</ol></div>'; }).join('')
      + '<div class="card"><h2>Nákup na celý týždeň</h2><ul class="shop">' + M.shopping(lv).map(function (x) { return '<li>' + x[0] + ' ' + num(x[1]) + ' g</li>'; }).join('') + '</ul></div>';
    $('plan').hidden = false;
    $('savePlan').addEventListener('click', function () {
      clarityEvent('formio_plan_ulozeny');
      // Mobil: zdieľanie (v prehliadači Facebooku tlač nefunguje). Počítač: tlač alebo uloženie do PDF.
      if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: 'Môj jedálniček', text: planText(lv) }).catch(function () {});
      else window.print();
    });
    store.set(PLAN_KEY, state.input);

    var canBook = !lead.booked && lead.track !== 'group';
    $('konzultacia').hidden = false;
    $('bookedStep').hidden = !lead.booked;
    $('groupStep').hidden = !!lead.booked || lead.track !== 'group';
    $('calStep').hidden = !canBook;
    if (canBook) loadCal(lead);
  }

  // ===== FORMULÁR =====
  function hasConsent() { try { return localStorage.getItem(CONSENT_KEY) === 'granted'; } catch (e) { return false; } }
  $('lMeasureWrap').hidden = hasConsent();
  function phoneOk(v) {
    var d = v.replace(/[^\d+]/g, '');
    return /^\+\d{11,15}$/.test(d) || /^00\d{11,15}$/.test(d) || /^0\d{9}$/.test(d) || /^9\d{8}$/.test(d);
  }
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
      return new Promise(function (ok, ko) { setTimeout(function () { if (q.get('fail')) ko(new Error('API 500')); else ok({ ok: true, track: q.get('track') || 'individual' }); }, 300); });
    }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(CONFIG.lead.endpoint, {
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
    var name = $('lName').value.trim(), email = $('lEmail').value.trim(), phone = $('lPhone').value.trim();
    if (!name) return leadErr('Napíš mi svoje meno.', $('lName'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return leadErr('Skontroluj e-mail, niečo v ňom nesedí.', $('lEmail'));
    if (!phoneOk(phone)) return leadErr('Zadaj telefón v tvare 0900 123 456 alebo +421 900 123 456.', $('lPhone'));
    if (!$('lConsent').checked) return leadErr('Bez súhlasu so spracovaním údajov ti jedálniček neviem ukázať.', $('lConsent'));
    if ($('lMeasure').checked) { try { localStorage.setItem(CONSENT_KEY, 'granted'); } catch (x) {} }

    var eventId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'formio-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    var payload = Object.assign({
      source: p.age >= 40 ? CONFIG.lead.sourceWoman40 : CONFIG.lead.sourceWoman,
      name: name, email: email, phone: phone, age: p.age,
      kg: (num(p.weight) + ' → ' + num(p.goal) + ' kg (kalkulačka)').slice(0, 40),
      // Ján vidí v notifikácii hneď to najdôležitejšie na prvý hovor.
      barrier: ($('lBarrier').value || 'Brzdu neuviedla') + ' | Jedálniček z kalkulačky | ' + p.age + ' r., ' + p.height + ' cm, BMI ' + r.bmiNow.toFixed(1) + ', ' + r.kcal + ' kcal/deň',
      hp: $('lHp').value, elapsedMs: Date.now() - state.resultAt,
      consent: true, marketingConsent: false, measurementConsent: $('lMeasure').checked || hasConsent(), eventId: eventId
    }, attribution());

    btn.disabled = true; btn.textContent = 'Otváram…';
    send(payload).then(function (out) {
      var track = out.track || 'individual', lead = { name: name, email: email, track: track, at: Date.now() };
      trackEvent('Lead', { content_name: 'formio_plan', lead_track: track }, { eventID: eventId });
      if (track === 'individual') trackEvent('Contact', { content_name: 'formio_plan', lead_track: track }, { eventID: eventId + '-contact' });
      try { if (typeof clarity === 'function') clarity('set', 'lead_track', track); } catch (x) {}
      store.set(LEAD_KEY, lead);
      unlock(lead);
      $('plan').focus({ preventScroll: true });
      $('plan').scrollIntoView({ block: 'start' });
    }).catch(function (err) {
      var msg = String(err && err.message || '');
      if (/telef|e-mail|meno|súhlas/i.test(msg)) return leadErr(msg);
      $('leadErr').innerHTML = 'Odoslanie sa nepodarilo, tvoje údaje ostali vyplnené. Skús to ešte raz alebo mi napíš na <a href="https://wa.me/' + CONFIG.contact.whatsapp + '" target="_blank" rel="noopener">WhatsApp</a>.';
    }).then(function () { btn.disabled = false; btn.textContent = 'Ukázať jedálniček'; });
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
    Cal('inline', { elementOrSelector: '#cal-inline', calLink: CONFIG.lead.calLink, config: { layout: 'column_view', name: lead.name, email: lead.email } });
    Cal('ui', { theme: 'light', cssVarsPerTheme: { light: { 'cal-brand': '#A9523A' } }, hideEventTypeDetails: true });
    Cal('on', { action: 'bookingSuccessful', callback: function (e) {
      var det = (e && e.detail && e.detail.data) || {}, uid = (det.booking && det.booking.uid) || det.uid || '';
      trackEvent('Schedule', { content_name: 'formio_plan' }, uid ? { eventID: String(uid).slice(0, 200) } : {});
      var s = store.get(LEAD_KEY) || lead; s.booked = true; store.set(LEAD_KEY, s);
      $('calStep').hidden = true; $('bookedStep').hidden = false;
      $('konzultacia').scrollIntoView({ block: 'center' });
    } });
  }

  // ===== OSTATNÉ =====
  document.querySelectorAll('[data-contact]').forEach(function (a) {
    a.addEventListener('click', function () { trackEvent('Contact', { content_name: a.dataset.contact + '_footer' }); });
  });
  var saved = store.get(PLAN_KEY);
  if (saved && store.get(LEAD_KEY)) {
    ['weight', 'goal', 'height', 'age', 'activity'].forEach(function (k) { $(k).value = saved[k]; });
    state.counted = true; show(saved);
  }
  if (!IS_LIVE) document.body.insertAdjacentHTML('afterbegin', '<div class="testbar">Testovací režim: formulár nič neodosiela a nič sa nemeria.</div>');
})();
