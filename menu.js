// Vzorový týždeň. Hodnoty na 100 g sú približné: [kcal, bielkoviny g]. Gramy sú pre úrovne A, B, C (surový/suchý stav).
(function (root) {
  var F = {
    'ovsené vločky':[372,13],'skyr biely':[63,11],'tvaroh mäkký':[100,12],'cottage':[98,11],'biely jogurt':[65,5],
    'mlieko 1,5 %':[47,3.4],'vajcia':[143,12.6],'ražný chlieb':[240,8],'kuracie prsia':[110,23],'mleté hovädzie chudé':[170,20],
    'treska (filé)':[80,18],'tuniak vo vlastnej šťave':[110,25],'šošovica (suchá)':[340,24],'ryža (suchá)':[355,7],
    'cestoviny celozrnné (suché)':[350,13],'zemiaky':[77,2],'olej':[884,0],'maslo':[740,0.7],'syr eidam':[260,27],
    'šunka':[110,18],'banán':[90,1.1],'jablko':[52,0.3],'mrazené ovocie':[45,1],'zelenina':[25,1.5],
    'paradajkové pyré':[35,1.6],'orechy':[650,15]
  };
  function i(n,a,b,c){ return [n,a,b,c]; }
  var kasa = { n:'Ovsená kaša so skyrom a ovocím', s:[i('ovsené vločky',40,50,60),i('skyr biely',150,200,200),i('mrazené ovocie',100,100,150),i('orechy',5,10,15)] };
  var vajcia = { n:'Praženica s chlebom a zeleninou', s:[i('vajcia',110,110,165),i('ražný chlieb',50,70,90),i('zelenina',150,150,150),i('maslo',5,5,8)] };
  var tvarohChlieb = { n:'Chlieb s tvarohovou nátierkou a šunkou', s:[i('ražný chlieb',60,70,100),i('tvaroh mäkký',100,125,150),i('šunka',30,40,50),i('zelenina',150,150,150)] };
  var jogurt = { n:'Skyr s jablkom a orechmi', s:[i('skyr biely',150,150,200),i('jablko',150,150,150),i('orechy',10,15,20)] };
  var cottage = { n:'Cottage s chlebom a zeleninou', s:[i('cottage',150,180,200),i('ražný chlieb',30,40,60),i('zelenina',100,100,100)] };
  var tvarohBanan = { n:'Tvaroh s banánom', s:[i('tvaroh mäkký',150,180,200),i('banán',80,100,120),i('mlieko 1,5 %',30,50,50)] };

  var kura = { n:'Kuracie prsia s ryžou a šalátom', s:[i('kuracie prsia',120,130,160),i('ryža (suchá)',50,60,80),i('zelenina',200,200,200),i('olej',8,10,12)] };
  var bolonske = { n:'Cestoviny s mäsovou omáčkou', s:[i('mleté hovädzie chudé',100,120,140),i('cestoviny celozrnné (suché)',50,60,80),i('paradajkové pyré',150,150,150),i('zelenina',150,150,150),i('olej',5,7,10)] };
  var treska = { n:'Pečená treska so zemiakmi a zeleninou', s:[i('treska (filé)',160,180,200),i('zemiaky',200,250,320),i('zelenina',200,200,200),i('olej',8,10,15)] };
  var sosovica = { n:'Šošovicový prívarok s vajcom', s:[i('šošovica (suchá)',55,70,80),i('vajcia',55,55,110),i('ražný chlieb',30,40,60),i('zelenina',150,150,150),i('olej',5,7,10)] };
  var tuniak = { n:'Tuniakový šalát so zemiakmi a vajcom', s:[i('tuniak vo vlastnej šťave',100,110,130),i('vajcia',55,55,55),i('zemiaky',150,200,280),i('zelenina',250,250,250),i('olej',8,10,12)] };
  var rizoto = { n:'Kuracie rizoto so syrom', s:[i('kuracie prsia',100,120,140),i('ryža (suchá)',50,60,80),i('zelenina',200,200,200),i('syr eidam',15,20,25),i('olej',5,7,10)] };
  var zapecene = { n:'Zapečené zemiaky s vajcom a šunkou', s:[i('zemiaky',200,250,320),i('vajcia',110,110,110),i('šunka',50,60,70),i('syr eidam',20,25,35),i('biely jogurt',60,80,100),i('zelenina',150,150,150)] };

  var days = [
    ['Pondelok', kasa, kura, jogurt, tvarohChlieb],
    ['Utorok', vajcia, kura, tvarohBanan, bolonske],
    ['Streda', kasa, bolonske, cottage, treska],
    ['Štvrtok', tvarohChlieb, sosovica, jogurt, rizoto],
    ['Piatok', kasa, rizoto, tvarohBanan, tuniak],
    ['Sobota', vajcia, sosovica, jogurt, zapecene],
    ['Nedeľa', tvarohChlieb, treska, cottage, kura]
  ];
  var LEVELS = [{ id:'A', kcal:1300 },{ id:'B', kcal:1500 },{ id:'C', kcal:1800 }];
  // Doladí porcie tak, aby každý deň sedel na cieľ úrovne. Vajcia, zelenina a ovocie ostávajú v celých porciách.
  var FIXED = ['vajcia','zelenina','jablko','mrazené ovocie','banán'];
  days.forEach(function (d, di) {
    days[di] = d.map(function (m, k) { return k ? { n: m.n, s: m.s.map(function (x) { return x.slice(); }) } : m; });
    LEVELS.forEach(function (l, lv) {
      var fix = 0, rest = 0;
      days[di].slice(1).forEach(function (m) { m.s.forEach(function (x) {
        var k = F[x[0]][0] * x[1 + lv] / 100; if (FIXED.indexOf(x[0]) < 0) rest += k; else fix += k;
      }); });
      var f = (l.kcal - fix) / rest;
      days[di].slice(1).forEach(function (m) { m.s.forEach(function (x) {
        if (FIXED.indexOf(x[0]) < 0) x[1 + lv] = Math.max(5, Math.round(x[1 + lv] * f / 5) * 5);
      }); });
    });
  });

  function totals(meal, lv) {
    return meal.s.reduce(function (t, x) { var g = x[1 + lv], f = F[x[0]]; return [t[0] + f[0] * g / 100, t[1] + f[1] * g / 100]; }, [0, 0]);
  }
  function level(kcal) { return kcal < 1400 ? 0 : kcal <= 1650 ? 1 : 2; }
  function shopping(lv) {
    var sum = {};
    days.forEach(function (d) { d.slice(1).forEach(function (m) { m.s.forEach(function (x) { sum[x[0]] = (sum[x[0]] || 0) + x[1 + lv]; }); }); });
    return Object.keys(sum).sort(function (a, b) { return a.localeCompare(b, 'sk'); }).map(function (k) { return [k, Math.round(sum[k] / 5) * 5]; });
  }
  var api = { days: days, LEVELS: LEVELS, totals: totals, level: level, shopping: shopping, slots: ['Raňajky','Obed','Olovrant','Večera'] };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Menu = api;
})(this);
