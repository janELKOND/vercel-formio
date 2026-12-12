(function () {
  'use strict';
  var C = window.FormioCalc;
  var $ = function (id) { return document.getElementById(id); };
  var LEAD_KEY = 'formio_lead', PLAN_KEY = 'formio_plan', CONSENT_KEY = 'valyra_fb_consent';
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // ===== TEXTY =====
  // Brzdy: rovnaké témy ako v teste na jankaras.valyra.sk/test. [voľba, nadpis vo výsledku, rada]
  var BRAKES = [
    ['Hlad a večerné chute', 'Hlad je signál, že ťa jedlo nezasýti',
      'Daj do každého jedla porciu bielkovín a veľa zeleniny a najedz sa poriadne už cez deň. Večerné nájazdy na chladničku väčšinou začínajú vynechaným obedom.'],
    ['Nemám na to čas', 'Stačí 3× týždenne 30 minút doma',
      'Svoju premenu som spravil tréningom doma, bez posilňovne. Jedlo si skladaj z toho, čo doma bežne varíš, a drž sa jednej zmeny týždenne.'],
    ['Neviem, čo mám jesť', 'Vyber si pár jedál a striedaj ich',
      'Nájdi si na raňajky, obed aj večeru po tri jedlá, ktoré ti chutia a majú dosť bielkovín. Deň si potom poskladáš za minútu z toho, čo je v chladničke.'],
    ['Po pár týždňoch to vzdám', 'Väčšina ľudí skončí, lebo na to ostane sama',
      'Dohodni si s niekým pravidelnú kontrolu raz týždenne. Keď sa týždeň pokazí, pokračuj najbližším jedlom a nečakaj na pondelok.'],
    ['Jem málo, a aj tak nechudnem', 'Pozri sa aj na to, kedy ješ',
      'Keď cez deň skoro nič nezješ, telo si to večer vypýta späť. Tri dni si zapisuj všetko vrátane dojedania po deťoch, kávy s mliekom a oleja na panvici. Zvyčajne sa tam tie kalórie nájdu.'],
    ['Jedálničky sú na mňa zložité', 'Zaobídeš sa aj bez jedálnička na gramy',
      'Jedz to isté čo rodina a uprav si pomer na tanieri: polovica zelenina, štvrtina mäso, ryba, vajcia alebo strukoviny, štvrtina príloha.']
  ];
  var MONTHS_IN = ['januári', 'februári', 'marci', 'apríli', 'máji', 'júni', 'júli', 'auguste', 'septembri', 'októbri', 'novembri', 'decembri'];
  var MONTHS = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];

  function weeksFromNow(w) { var d = new Date(); d.setDate(d.getDate() + w * 7); return d; }
  function inMonth(d) { return (d.getMonth() === 1 ? 'vo ' : 'v ') + MONTHS_IN[d.getMonth()] + ' ' + d.getFullYear(); }
  function monthYear(d) { return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function weeksText(n) { return n + ' ' + (n === 1 ? 'týždeň' : n >= 2 && n <= 4 ? 'týždne' : 'týždňov'); }
  function kg(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function thousands(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function parse(v) { var s = String(v).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN; }
  function radio(name) { var el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; }

  $('barriers').innerHTML = BRAKES.map(function (b, i) {
    return '<label><input type="radio" name="barrier" value="' + i + '"><span>' + b[0] + '</span></label>';
  }).join('');

  // ===== KRIVKA =====
  function curvePath(points, box) {
    var max = points[0], last = points.length - 1, span = (max - points[last]) || 1;
    var xy = points.map(function (w, i) {
      return [box.x0 + (box.x1 - box.x0) * i / (last || 1), box.y0 + (box.y1 - box.y0) * (max - w) / span];
    });
    var line = xy.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    return { xy: xy, line: line, area: line + 'L' + box.x1 + ' ' + box.base + 'L' + box.x0 + ' ' + box.base + 'Z' };
  }
  function dot(p, cls) { return '<circle class="dot ' + (cls || '') + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="6"/>'; }

  function drawPreview(weight, goal) {
    // V prvom kroku je to len náčrt; presnú krivku nakreslí výsledok. Sklon rastie s počtom kíl.
    var pts = [], i;
    for (i = 0; i <= 20; i++) pts.push(weight - (weight - goal) * (1 - Math.pow(1 - i / 20, 1.25)));
    var drop = Math.min(66, 18 + (weight - goal) * 2.4);
    var c = curvePath(pts, { x0: 8, x1: 312, y0: 26, y1: 26 + drop, base: 112 });
    $('previewCurve').innerHTML = '<path class="area" d="' + c.area + '"/><line class="base" x1="8" x2="312" y1="112" y2="112"/><path class="line" d="' + c.line + '"/>'
      + dot(c.xy[0]) + dot(c.xy[20], 'end')
      + '<text class="val" x="2" y="13">' + kg(weight) + ' kg</text>'
      + '<text class="val" x="318" y="' + (c.xy[20][1] - 14) + '" text-anchor="end">' + kg(goal) + ' kg</text>';
  }

  var chartData = null;
  function drawCurve(r) {
    var W = Math.max(260, Math.min(700, $('chart').clientWidth || 640)), H = W < 480 ? 220 : 270;
    var c = curvePath(r.points, { x0: 10, x1: W - 10, y0: 40, y1: H - 62, base: H - 28 });
    var svg = $('curve'), n = r.points.length - 1;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = '<path class="area" d="' + c.area + '"/><line class="base" x1="10" x2="' + (W - 10) + '" y1="' + (H - 28) + '" y2="' + (H - 28) + '"/>'
      + '<path class="line" d="' + c.line + '"/><g id="cross"></g>' + dot(c.xy[0]) + dot(c.xy[n], r.reached ? 'end' : '')
      + '<text class="val" x="4" y="20">' + kg(r.points[0]) + ' kg</text>'
      + '<text class="val" x="' + (W - 4) + '" y="' + (c.xy[n][1] - 16) + '" text-anchor="end">' + kg(r.points[n]) + ' kg</text>'
      + '<text x="4" y="' + (H - 8) + '">dnes</text><text x="' + (W - 4) + '" y="' + (H - 8) + '" text-anchor="end">' + monthYear(weeksFromNow(n)) + '</text>';
    chartData = { xy: c.xy, points: r.points, W: W, H: H };
  }
  function hover(e) {
    if (!chartData) return;
    var d = chartData, rect = $('curve').getBoundingClientRect(), n = d.points.length - 1;
    var i = Math.max(0, Math.min(n, Math.round((((e.clientX - rect.left) / rect.width * d.W) - 10) / (d.W - 20) * n)));
    $('cross').innerHTML = '<line class="cross" x1="' + d.xy[i][0] + '" x2="' + d.xy[i][0] + '" y1="34" y2="' + (d.H - 28) + '"/>' + dot(d.xy[i]);
    var tip = $('tip');
    tip.innerHTML = '<b>' + kg(d.points[i]) + ' kg</b>' + (i ? i + '. týždeň, ' + monthYear(weeksFromNow(i)) : 'dnes');
    tip.hidden = false;
    var half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(rect.width - half, d.xy[i][0] / d.W * rect.width)) + 'px';
  }
  $('chart').addEventListener('pointermove', hover);
  $('chart').addEventListener('pointerdown', hover);
  $('chart').addEventListener('pointerleave', function () { $('tip').hidden = true; if ($('cross')) $('cross').innerHTML = ''; });
  window.addEventListener('resize', function () { if (state.result && document.body.dataset.state === 'result') drawCurve(state.result); });

  // ===== KROKY =====
  var state = { step: 1, input: null, result: null, resultAt: 0, counted: false };

  function preview() {
    var w = parse($('weight').value), g = parse($('goal').value);
    var ok = w > g && w >= 40 && w <= 250 && g >= 40;
    $('previewMonth').textContent = ok ? inMonth(weeksFromNow(C.roughWeeks(w, g))) : '…';
    if (ok) drawPreview(w, g);
  }
  function setPair(id, v) { $(id).value = kg(v); $(id + 'R').value = v; }
  ['weight', 'goal'].forEach(function (id) {
    $(id).addEventListener('input', function () { var v = parse($(id).value); if (v) $(id + 'R').value = v; preview(); });
    $(id + 'R').addEventListener('input', function () {
      var v = Number($(id + 'R').value);
      // Cieľ ostáva vždy aspoň o kilo nižšie ako dnešná váha.
      if (id === 'weight') { v = Math.max(46, v); if (!(parse($('goal').value) < v)) setPair('goal', v - 1); }
      else { v = Math.min(149, v); if (!(parse($('weight').value) > v)) setPair('weight', v + 1); }
      setPair(id, v); clearErr(); preview();
    });
  });

  function clearErr() {
    $('calcErr').textContent = '';
    document.querySelectorAll('.calc .bad').forEach(function (el) { el.classList.remove('bad'); el.removeAttribute('aria-invalid'); });
  }
  function fail(msg, id, fix) {
    $('calcErr').textContent = msg;
    if (fix) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = fix.label; b.onclick = fix.run;
      $('calcErr').appendChild(document.createElement('br')); $('calcErr').appendChild(b);
    }
    if (id) { $(id).classList.add('bad'); $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); }
    return false;
  }
  function validate(step) {
    clearErr();
    var w = parse($('weight').value), g = parse($('goal').value);
    if (step === 1) {
      if (!(w >= 40 && w <= 250)) return fail('Zadaj dnešnú váhu od 40 do 250 kg.', 'weight');
      if (!(g >= 40 && g <= 250)) return fail('Zadaj cieľovú váhu od 40 kg.', 'goal');
      if (g >= w) return fail('Cieľ musí byť nižší ako dnešná váha.', 'goal');
    }
    if (step === 2) {
      var age = parse($('age').value), h = parse($('height').value);
      if (!radio('gender')) return fail('Vyber, či si žena alebo muž. Výpočet sa líši.');
      if (!(age >= 1)) return fail('Zadaj svoj vek.', 'age');
      if (age < 18) return fail('Kalkulačka je len pre dospelých. Telo do 18 rokov ešte rastie a tieto vzorce preň neplatia.', 'age');
      if (age > 80) return fail('Výpočet platí do 80 rokov. Nad týmto vekom sa, prosím, poraď s lekárom.', 'age');
      if (!(h >= 140 && h <= 210)) return fail('Zadaj výšku od 140 do 210 cm.', 'height');
      var min = C.minHealthyWeight(h);
      if (w <= min) return fail('Pri tvojej výške a váhe už nie je čo zdravo schudnúť, preto ti plán na chudnutie nedám. Ak ťa váha trápi, porozprávaj sa s lekárom.');
      if (g < min) return fail('Cieľ ' + kg(g) + ' kg je pri tvojej výške pod zdravou váhou. Najnižší rozumný cieľ je ' + min + ' kg.', null, {
        label: 'Nastaviť cieľ ' + min + ' kg',
        run: function () { setPair('goal', min); preview(); go(3); }
      });
    }
    if (step === 3 && !radio('activity')) return fail('Vyber možnosť, ktorá je tvojmu dňu najbližšie.');
    if (step === 4) {
      if (!radio('barrier')) return fail('Vyber, čo ti doteraz najviac bránilo.');
      if (!radio('start')) return fail('Vyber ešte, kedy chceš začať.');
    }
    return true;
  }
  function go(step) {
    state.step = step;
    document.querySelectorAll('.step').forEach(function (f) { f.hidden = Number(f.dataset.step) !== step; });
    $('progressText').textContent = 'Krok ' + step + ' zo 4';
    $('progressBar').style.width = step * 25 + '%';
    $('back').hidden = step === 1;
    $('next').textContent = step === 4 ? 'Ukázať môj výsledok' : 'Pokračovať';
    clearErr();
    document.querySelector('.step[data-step="' + step + '"] legend').focus({ preventScroll: true });
    var box = $('kalkulacka').getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) $('kalkulacka').scrollIntoView({ block: 'start' });
    clarityEvent('formio_krok_' + step);
  }
  $('kalkulacka').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(state.step)) return;
    if (state.step < 4) go(state.step + 1); else finish();
  });
  $('kalkulacka').addEventListener('change', function (e) { if (e.target.type === 'radio') clearErr(); });
  $('back').addEventListener('click', function () { go(state.step - 1); });

  function finish() {
    state.input = {
      weight: parse($('weight').value), goal: parse($('goal').value), gender: radio('gender'),
      age: Math.round(parse($('age').value)), height: parse($('height').value), activity: parseFloat(radio('activity')),
      barrier: Number(radio('barrier')), start: radio('start')
    };
    // Dokončenie počítame raz za návštevu, aj keď si človek údaje zmení a prepočíta.
    if (!state.counted) { state.counted = true; trackEvent('CompleteRegistration', { content_name: 'formio_calculator_completed' }); }
    showResult();
  }

  // ===== VÝSLEDOK =====
  function showResult() {
    var p = state.input, r = state.result = C.plan(p), b = BRAKES[p.barrier];
    state.resultAt = Date.now();
    document.body.dataset.state = 'result';

    if (r.reached) {
      $('rTitle').textContent = 'Na ' + kg(p.goal) + ' kg môžeš byť ' + inMonth(weeksFromNow(r.weeks));
      var a = r.weeksFast && monthYear(weeksFromNow(r.weeksFast)), z = r.weeksSlow && monthYear(weeksFromNow(r.weeksSlow));
      $('rSub').textContent = 'To je ' + kg(r.diff) + ' kg za približne ' + weeksText(r.weeks) + ' pri miernom deficite.'
        + (a && z && a !== z ? ' Podľa toho, ako sa ti bude dariť, rátaj s rozpätím ' + a + ' až ' + z + '.' : '');
    } else {
      $('rTitle').textContent = 'Cieľ ' + kg(p.goal) + ' kg si rozdeľ na etapy';
      $('rSub').textContent = 'Samotným jedlom by to pri tvojom bežnom dni trvalo viac ako tri roky alebo by sa váha cestou zastavila. Krivka ukazuje, kam sa dá dostať. Ďalej pomôže viac pohybu.';
    }
    drawCurve(r);
    $('curveDesc').textContent = 'Krivka váhy: dnes ' + kg(p.weight) + ' kg, po ' + (r.points.length - 1) + '. týždni ' + kg(r.points[r.points.length - 1]) + ' kg.';
    $('rKcal').textContent = thousands(r.kcal);
    $('rMaintain').textContent = thousands(r.maintain);
    $('rBmi').textContent = r.bmiNow.toFixed(1).replace('.', ',') + ' → ' + r.bmiGoal.toFixed(1).replace('.', ',');
    var l1 = C.bmiLabel(r.bmiNow), l2 = C.bmiLabel(r.bmiGoal);
    $('rBmiLabel').textContent = l1 === l2 ? l1 : l1 + ' → ' + l2;
    $('rBoost').hidden = !r.boost;
    if (r.boost) {
      $('rBoost').textContent = 'Nižšie ako ' + thousands(C.kcalFloor(p.gender)) + ' kcal ťa nepošlem. Keď sa cez deň začneš viac hýbať, '
        + (r.reached ? 'budeš v cieli o ' + weeksText(r.weeks - r.boost.weeks) + ' skôr.' : 'cieľ stihneš približne za ' + weeksText(r.boost.weeks) + '.');
    }
    $('rBrakeTitle').textContent = b[1];
    $('rBrakeTip').textContent = b[2];
    document.querySelectorAll('.fem').forEach(function (el) { el.hidden = p.gender !== 'f'; });

    var lead = store.get(LEAD_KEY);
    if (lead) unlock(lead);
    else { $('gate').hidden = false; $('plan').hidden = true; $('konzultacia').hidden = true; }
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('vysledok').focus({ preventScroll: true });
  }
  $('edit').addEventListener('click', function () {
    document.body.dataset.state = 'intro'; go(1); window.scrollTo({ top: 0, behavior: 'instant' });
  });

  // ===== PLÁN =====
  function milestones(r) {
    var rows = '', last = r.points.length - 1, i;
    // Po štyroch týždňoch; pri dlhej ceste redšie, aby tabuľka nemala viac ako 8 riadkov.
    var every = 4 * Math.max(1, Math.ceil(last / 32));
    for (i = every; i < last - 1; i += every) rows += '<tr><td>' + monthYear(weeksFromNow(i)) + '</td><td>' + i + '. týždeň</td><td>' + kg(r.points[i]) + ' kg</td></tr>';
    return rows + '<tr class="goal-row"><td>' + monthYear(weeksFromNow(last)) + '</td><td>' + (r.reached ? 'cieľ' : last + '. týždeň') + '</td><td>' + kg(r.points[last]) + ' kg</td></tr>';
  }
  function planHtml(p, r, showCta) {
    var steps = p.activity <= 1.2 ? '6 000' : p.activity <= 1.375 ? '8 000' : '10 000';
    var perMeal = Math.round(r.protein / 4 / 5) * 5, floor = C.kcalFloor(p.gender);
    var week = [
      ['Pondelok až streda', 'Jedz ako doteraz a všetko si zapíš', 'Aj kávu, dojedanie a olej na panvici. Zatiaľ nič nemeň. Po troch dňoch uvidíš, kedy cez deň zješ najviac.'],
      ['Štvrtok', 'Pridaj bielkoviny do každého jedla', 'Rozdeľ si ' + r.protein + ' g na tri jedlá a desiatu, teda asi ' + perMeal + ' g naraz. Približne 25 g má 110 g surových kuracích pŕs, 200 g tvarohu alebo 4 vajcia.'],
      ['Piatok', 'Prejdi na ' + thousands(r.kcal) + ' kcal', 'Uber tam, kde ti zápis ukázal najviac navyše. Začni sladkými nápojmi, maškrtením a druhou prílohou.'],
      ['Sobota', '20 minút doma', 'Tri kolá: 10 drepov na stoličku, 8 klikov o kuchynskú linku, 12× mostík na zemi, 20 sekúnd doska. Odteraz prejdi denne aspoň ' + steps + ' krokov.' + (p.gender === 'f' ? ' Po pôrode alebo pri diastáze dosku vynechaj a cviky prejdi s fyzioterapeutom.' : '')],
      ['Nedeľa', 'Odváž sa a zmeraj si pás', 'Ráno, pred jedlom. Zapíš si to do <a href="merania.html">Mojich meraní</a> a o týždeň porovnaj.' + (r.atFloor ? ' Ak sa dva týždne nič nepohne, pridaj kroky, jedlo už neuberaj.' : ' Ak sa dva týždne nič nepohne, uber 100 kcal. Pod ' + thousands(floor) + ' kcal však nechoď.')]
    ];
    return '<h2>Tvoj plán na ' + kg(p.goal) + ' kg</h2><p class="lead">' + thousands(r.kcal) + ' kcal denne. Začni najbližší pondelok.</p>'
      + '<div class="plan-actions">' + (showCta ? '<a class="btn" href="#konzultacia">Prejsť si plán s Jánom</a>' : '') + '<button type="button" class="ghost" id="savePlan">Uložiť plán</button></div>'
      + '<div class="card"><h2>Čo dať na tanier</h2><div class="macros">'
      + '<div><b>' + r.protein + ' g</b><p><strong>Bielkoviny</strong>Mäso, ryby, vajcia, tvaroh, skyr, strukoviny. Zasýtia a chránia svaly.</p></div>'
      + '<div><b>' + r.carbs + ' g</b><p><strong>Sacharidy</strong>Zemiaky, ryža, ovsené vločky, chlieb, ovocie. Najviac ich daj k obedu a k pohybu.</p></div>'
      + '<div><b>' + r.fat + ' g</b><p><strong>Tuky</strong>Olej, orechy, syr, avokádo. Lyžica oleja má okolo 10 g, preto ju odmeraj.</p></div></div></div>'
      + '<div class="card"><h2>Mesiac po mesiaci</h2><table><thead><tr><th scope="col">Kedy</th><th scope="col">Týždeň</th><th scope="col">Váha</th></tr></thead><tbody>' + milestones(r) + '</tbody></table></div>'
      + '<div class="card"><h2>Tvoj prvý týždeň</h2><ol class="week">' + week.map(function (w) { return '<li><small>' + w[0] + '</small><b>' + w[1] + '</b><p>' + w[2] + '</p></li>'; }).join('') + '</ol></div>';
  }
  function planText(p, r) {
    return 'Môj plán na ' + kg(p.goal) + ' kg\n' + r.kcal + ' kcal denne\nBielkoviny ' + r.protein + ' g, sacharidy ' + r.carbs + ' g, tuky ' + r.fat + ' g'
      + (r.reached ? '\nCieľ: ' + monthYear(weeksFromNow(r.weeks)) : '') + '\nhttps://kalkulacka.valyra.sk';
  }
  function unlock(lead) {
    var p = state.input, r = state.result, canBook = !lead.booked && lead.track !== 'group';
    $('gate').hidden = true;
    $('plan').innerHTML = planHtml(p, r, canBook);
    $('plan').hidden = false;
    $('savePlan').addEventListener('click', function () {
      clarityEvent('formio_plan_ulozeny');
      // Mobil: zdieľanie (v prehliadači Facebooku tlač nefunguje). Počítač: tlač alebo uloženie do PDF.
      if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: 'Môj plán', text: planText(p, r) }).catch(function () {});
      else window.print();
    });
    store.set(PLAN_KEY, p);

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
    if (!$('lConsent').checked) return leadErr('Bez súhlasu so spracovaním údajov ti plán neviem pripraviť.', $('lConsent'));
    if ($('lMeasure').checked) { try { localStorage.setItem(CONSENT_KEY, 'granted'); } catch (x) {} }

    var eventId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'formio-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    var payload = Object.assign({
      source: p.gender === 'm' ? CONFIG.lead.sourceMan : p.age >= 40 ? CONFIG.lead.sourceWoman40 : CONFIG.lead.sourceWoman,
      name: name, email: email, phone: phone, age: p.age,
      kg: (kg(p.weight) + ' → ' + kg(p.goal) + ' kg (kalkulačka)').slice(0, 40),
      // Ján vidí v notifikácii hneď to najdôležitejšie na prvý hovor.
      barrier: BRAKES[p.barrier][0] + ' | Chce začať: ' + p.start + ' | Kalkulačka: ' + (p.gender === 'm' ? 'muž' : 'žena') + ', ' + p.age + ' r., ' + p.height + ' cm, BMI '
        + r.bmiNow.toFixed(1) + ', ' + r.kcal + ' kcal/deň, ' + (r.reached ? 'cieľ o ~' + weeksText(r.weeks) : 'cieľ len s väčším pohybom'),
      hp: $('lHp').value, elapsedMs: Date.now() - state.resultAt,
      consent: true, marketingConsent: false, measurementConsent: $('lMeasure').checked || hasConsent(), eventId: eventId
    }, attribution());

    btn.disabled = true; btn.textContent = 'Odomykám…';
    send(payload).then(function (out) {
      var track = out.track || 'individual', lead = { name: name, email: email, track: track, at: Date.now() };
      trackEvent('Lead', { content_name: 'formio_plan', lead_track: track }, { eventID: eventId });
      if (track === 'individual') trackEvent('Contact', { content_name: 'formio_plan', lead_track: track }, { eventID: eventId + '-contact' });
      try { if (typeof clarity === 'function') { clarity('set', 'lead_track', track); clarity('set', 'start', p.start); } } catch (x) {}
      store.set(LEAD_KEY, lead);
      unlock(lead);
      $('plan').focus({ preventScroll: true });
      $('plan').scrollIntoView({ block: 'start' });
    }).catch(function (err) {
      var msg = String(err && err.message || '');
      if (/telef|e-mail|meno|súhlas/i.test(msg)) return leadErr(msg);
      $('leadErr').innerHTML = 'Odoslanie sa nepodarilo, tvoje údaje ostali vyplnené. Skús to ešte raz alebo mi napíš na <a href="https://wa.me/' + CONFIG.contact.whatsapp + '" target="_blank" rel="noopener">WhatsApp</a>.';
    }).then(function () { btn.disabled = false; btn.textContent = 'Odomknúť môj plán'; });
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
  if (saved && store.get(LEAD_KEY) && BRAKES[saved.barrier]) {
    $('resume').hidden = false;
    $('resume').addEventListener('click', function () { state.input = saved; state.counted = true; showResult(); });
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) {
    $('sticky').classList.toggle('show', !en[0].isIntersecting && en[0].boundingClientRect.top < 0);
  }).observe($('kalkulacka'));
  if (!IS_LIVE) document.body.insertAdjacentHTML('afterbegin', '<div class="testbar">Testovací režim: formulár nič neodosiela a nič sa nemeria.</div>');
  preview();
})();
