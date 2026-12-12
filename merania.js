// Týždenné merania. Kľúč aj tvar dát sú rovnaké ako v starej verzii, takže existujúce záznamy ostávajú.
(function () {
  'use strict';
  var STORE_KEY = 'formio_entries';
  var METRICS = [
    { key: 'weight', input: 'tWeight', label: 'Váha', unit: 'kg' },
    { key: 'waist', input: 'tWaist', label: 'Pás', unit: 'cm' },
    { key: 'hips', input: 'tHips', label: 'Boky', unit: 'cm' },
    { key: 'arm', input: 'tArm', label: 'Paža', unit: 'cm' },
    { key: 'thigh', input: 'tThigh', label: 'Stehno', unit: 'cm' }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var current = 'weight', chart = null, pendingPhoto = null;

  function entries() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (e) { return []; } }
  function has(v) { return v !== null && v !== undefined; }
  function num(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
  function dateText(iso) { var p = iso.split('-'); return Number(p[2]) + '. ' + Number(p[1]) + '. ' + p[0]; }
  function today() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function save(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); return true; }
    catch (e) { $('trackErr').textContent = 'V zariadení už nie je miesto na ďalšiu fotku. Ulož meranie bez nej alebo vymaž staršie.'; return false; }
  }

  $('trackDate').value = today();

  $('tPhoto').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return setPhoto(null);
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var MAX = 800, k = Math.min(1, MAX / img.width), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      setPhoto(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = function () { $('trackErr').textContent = 'Túto fotku sa nepodarilo otvoriť. Skús inú.'; };
    img.src = url;
  });
  function setPhoto(data) {
    pendingPhoto = data;
    $('photoPreview').hidden = !data;
    if (data) $('photoPreview').src = data; else $('tPhoto').value = '';
  }

  $('entry').addEventListener('submit', function (e) {
    e.preventDefault();
    $('trackErr').textContent = '';
    var date = $('trackDate').value, list = entries(), any = false, bad = null;
    if (!date) { $('trackErr').textContent = 'Vyber dátum merania.'; return; }
    var i = list.findIndex(function (x) { return x.date === date; }), old = i >= 0 ? list[i] : {}, entry = { date: date };
    METRICS.forEach(function (m) {
      var raw = $(m.input).value.trim().replace(',', '.');
      if (raw && !(parseFloat(raw) > 0 && /^\d+(\.\d+)?$/.test(raw))) bad = bad || m;
      if (raw) any = true;
      // Doplnenie k tomu istému dňu neprepíše hodnoty, ktoré si nezadal znova.
      entry[m.key] = raw ? parseFloat(raw) : (has(old[m.key]) ? old[m.key] : null);
    });
    if (bad) { $('trackErr').textContent = bad.label + ': zadaj číslo, napríklad 72,5.'; $(bad.input).focus(); return; }
    if (!any && !pendingPhoto) { $('trackErr').textContent = 'Zadaj aspoň jednu hodnotu.'; return; }
    entry.photo = pendingPhoto || old.photo || null;
    if (i >= 0) list[i] = entry; else list.push(entry);
    list.sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (!save(list)) return;
    trackCustom('FormioTrackingSaved', { content_name: 'tracking_entry', entry_count: list.length });
    METRICS.forEach(function (m) { $(m.input).value = ''; });
    setPhoto(null);
    render();
    window.scrollTo(0, 0);
  });

  function render() {
    var list = entries(), any = list.length > 0;
    ['statsCard', 'chartCard', 'historyCard'].forEach(function (id) { $(id).hidden = !any; });
    if (!any) return;
    var last = list[list.length - 1], prev = list[list.length - 2] || {};
    $('stats').innerHTML = METRICS.slice(0, 3).map(function (m) {
      var v = last[m.key], d = has(v) && has(prev[m.key]) ? v - prev[m.key] : null;
      return '<div><small>' + m.label + '</small><b>' + (has(v) ? num(v) : '–') + '</b><small class="' + (d < 0 ? 'down' : '') + '">'
        + (d === null ? m.unit : d === 0 ? 'bez zmeny' : (d > 0 ? '+' : '−') + num(Math.abs(d)) + ' ' + m.unit) + '</small></div>';
    }).join('');

    var avail = METRICS.filter(function (m) { return list.some(function (e) { return has(e[m.key]); }); });
    if (avail.length && !avail.some(function (m) { return m.key === current; })) current = avail[0].key;
    $('tabs').innerHTML = avail.map(function (m) { return '<button type="button" data-metric="' + m.key + '" aria-pressed="' + (m.key === current) + '">' + m.label + '</button>'; }).join('');
    $('chartCard').hidden = !avail.length;
    if (avail.length) drawChart(list);

    $('history').innerHTML = '';
    list.slice().reverse().forEach(function (e) {
      var li = document.createElement('li');
      if (e.photo) {
        var t = document.createElement('button'); t.type = 'button'; t.className = 'thumb'; t.setAttribute('aria-label', 'Otvoriť fotku z ' + dateText(e.date));
        var im = document.createElement('img'); im.src = e.photo; im.alt = ''; t.appendChild(im);
        t.onclick = function () { $('photoModalImg').src = e.photo; $('photoModal').showModal(); };
        li.appendChild(t);
      }
      var box = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = dateText(e.date);
      s.textContent = METRICS.filter(function (m) { return has(e[m.key]); }).map(function (m) { return m.label + ' ' + num(e[m.key]) + ' ' + m.unit; }).join(' · ') || 'fotka';
      box.appendChild(b); box.appendChild(s); li.appendChild(box);
      var del = document.createElement('button'); del.type = 'button'; del.className = 'back'; del.textContent = 'Vymazať'; del.setAttribute('aria-label', 'Vymazať meranie z ' + dateText(e.date));
      del.onclick = function () { if (confirm('Vymazať meranie z ' + dateText(e.date) + '?')) { save(entries().filter(function (x) { return x.date !== e.date; })); render(); } };
      li.appendChild(del);
      $('history').appendChild(li);
    });
  }

  function drawChart(list) {
    if (!window.Chart) return;
    var pts = list.filter(function (e) { return has(e[current]); });
    var m = METRICS.filter(function (x) { return x.key === current; })[0];
    if (chart) chart.destroy();
    chart = new Chart($('trackChart'), {
      type: 'line',
      data: { labels: pts.map(function (e) { return dateText(e.date).replace(/ \d{4}$/, ''); }),
        datasets: [{ label: m.label, data: pts.map(function (e) { return e[current]; }), borderColor: '#C8664A', backgroundColor: 'rgba(200,102,74,.1)', pointBackgroundColor: '#C8664A', pointRadius: 4, pointHoverRadius: 6, pointHitRadius: 18, borderWidth: 2, tension: .25, fill: true }] },
      options: { responsive: true, animation: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { displayColors: false, backgroundColor: '#2B2522', callbacks: { label: function (c) { return num(c.parsed.y) + ' ' + m.unit; } } } },
        scales: { x: { grid: { display: false }, ticks: { color: '#6B605A', maxTicksLimit: 6 } }, y: { grid: { color: '#E6DBD1' }, border: { display: false }, ticks: { color: '#6B605A', maxTicksLimit: 5 } } } }
    });
  }
  $('tabs').addEventListener('click', function (e) { if (e.target.dataset.metric) { current = e.target.dataset.metric; render(); } });
  render();
})();
