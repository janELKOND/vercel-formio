// Každý deň jedálnička musí sedieť na cieľ úrovne (±60 kcal) a mať aspoň 85 g bielkovín.
var M = require('../menu.js'), assert = require('assert');
M.days.forEach(function (d) {
  M.LEVELS.forEach(function (l, v) {
    var t = d.slice(1).reduce(function (a, m) { var x = M.totals(m, v); return [a[0] + x[0], a[1] + x[1]]; }, [0, 0]);
    assert(Math.abs(t[0] - l.kcal) <= 60, d[0] + ' ' + l.id + ' kcal ' + t[0]);
    assert(t[1] >= 85, d[0] + ' ' + l.id + ' bielkoviny ' + t[1]);
  });
});
console.log('OK, jedálniček sedí');
