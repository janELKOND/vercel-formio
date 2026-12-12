// Spustenie: node test/calc.test.js
const assert = require('assert');
const C = require('../calc.js');
const base = { gender: 'f', age: 38, height: 168, weight: 80, goal: 70, activity: 1.375 };

// Mifflin–St Jeor ručne: 800 + 1050 − 190 − 161 = 1499; × 1,375 = 2061
let r = C.plan(base);
assert.strictEqual(r.maintain, 2060);
assert.strictEqual(r.kcal, 1560);
assert.strictEqual(r.weeks, 22); // 10 kg / (500×7/7700 kg) = 22 týždňov
assert.strictEqual(C.roughWeeks(80, 70), 22);
assert.strictEqual(r.protein, 126);
assert.ok(Math.abs(r.protein * 4 + r.fat * 9 + r.carbs * 4 - r.kcal) < 10, 'makrá sedia s kalóriami');
assert.ok(r.weeksFast < r.weeks && r.weeks < r.weeksSlow);
assert.strictEqual(r.boost, null);

// Drobná sedavá žena: narazí na minimum, ide pomalšie a pohyb jej pomôže
r = C.plan({ gender: 'f', age: 60, height: 155, weight: 62, goal: 56, activity: 1.2 });
assert.strictEqual(r.kcal, 1200);
assert.ok(r.atFloor && r.boost && (!r.reached || r.weeks > C.roughWeeks(62, 56)));

// Prehľad cez celý rozsah: nikdy pod minimum, váha vždy klesá, žiadne NaN
let n = 0;
for (const gender of ['f', 'm']) for (let age = 18; age <= 80; age += 6) for (let height = 140; height <= 210; height += 10)
  for (let weight = 45; weight <= 250; weight += 15) for (const activity of [1.2, 1.375, 1.55, 1.725]) {
    const goal = Math.max(C.minHealthyWeight(height), Math.round(weight * 0.85));
    if (goal >= weight) continue;
    const p = C.plan({ gender, age, height, weight, goal, activity }); n++;
    assert.ok(p.kcal >= C.kcalFloor(gender));
    assert.ok([p.kcal, p.maintain, p.protein, p.fat, p.carbs, p.bmiNow].every(Number.isFinite));
    assert.ok(p.points.every((v, i) => !i || v < p.points[i - 1]));
    assert.ok(C.bmi(goal, height) >= 18.5);
  }
console.log('OK, ' + n + ' kombinácií');
