// Výpočty kalkulačky – čisté funkcie bez DOM (dajú sa otestovať v Node: node test/calc.test.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FormioCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var KCAL_PER_KG = 7700;
  var DEFICIT = 500;
  var MAX_WEEKS = 156;
  var ACTIVITY = [1.2, 1.375, 1.55, 1.725];

  // Pod tieto hodnoty kalkulačka nikdy nejde.
  function kcalFloor(gender) { return gender === 'f' ? 1200 : 1500; }

  // Mifflin–St Jeor
  function bmr(p, weight) {
    return 10 * weight + 6.25 * p.height - 5 * p.age + (p.gender === 'f' ? -161 : 5);
  }
  function tdee(p, weight) { return bmr(p, weight) * p.activity; }
  function bmi(weight, height) { var m = height / 100; return weight / (m * m); }
  function round10(n) { return Math.round(n / 10) * 10; }

  // Najnižšia cieľová váha, ktorá je pri danej výške ešte v zdravom pásme (BMI 18,5).
  function minHealthyWeight(height) { var m = height / 100; return Math.ceil(18.5 * m * m); }

  // Týždeň po týždni: výdaj sa prepočítava podľa aktuálnej váhy, príjem nikdy neklesne pod minimum.
  function simulate(p, deficit) {
    var floor = kcalFloor(p.gender), w = p.weight, points = [w];
    while (w > p.goal && points.length <= MAX_WEEKS) {
      var out = tdee(p, w);
      var loss = (out - Math.max(out - deficit, floor)) * 7 / KCAL_PER_KG;
      if (loss < 0.05) return { reached: false, weeks: null, points: points };
      w = w - loss - p.goal < 1e-6 ? p.goal : w - loss;
      points.push(w);
    }
    var ok = w <= p.goal;
    return { reached: ok, weeks: ok ? points.length - 1 : null, points: points };
  }

  function plan(p) {
    var floor = kcalFloor(p.gender);
    var maintain = round10(tdee(p, p.weight));
    var kcal = Math.max(round10(tdee(p, p.weight) - DEFICIT), floor);
    var sim = simulate(p, DEFICIT), fast = simulate(p, 600), slow = simulate(p, 400);

    // Bielkoviny z cieľovej váhy – z aktuálnej by pri vyššej nadváhe vychádzali nereálne čísla.
    var protein = Math.round(p.goal * 1.8);
    var fat = Math.round(kcal * 0.28 / 9);
    var carbs = Math.max(Math.round((kcal - protein * 4 - fat * 9) / 4), 0);

    // Keď narazíme na minimum kalórií, ukážeme, čo spraví o stupeň viac pohybu.
    var boost = null, next = ACTIVITY[ACTIVITY.indexOf(p.activity) + 1];
    if (next) {
      var more = simulate(Object.assign({}, p, { activity: next }), DEFICIT);
      if (more.reached && (!sim.reached || sim.weeks - more.weeks >= 3)) boost = { weeks: more.weeks };
    }
    return {
      kcal: kcal, maintain: maintain, atFloor: kcal === floor,
      protein: protein, fat: fat, carbs: carbs,
      bmiNow: bmi(p.weight, p.height), bmiGoal: bmi(p.goal, p.height),
      diff: Math.round((p.weight - p.goal) * 10) / 10,
      reached: sim.reached, weeks: sim.weeks, points: sim.points,
      weeksFast: fast.weeks, weeksSlow: slow.weeks, boost: boost
    };
  }

  // Predbežný odhad v prvom kroku, keď ešte nepoznáme výšku, vek ani pohyb.
  function roughWeeks(weight, goal) { return Math.ceil((weight - goal) / (DEFICIT * 7 / KCAL_PER_KG) - 1e-6); }

  function bmiLabel(v) { return v < 18.5 ? 'podváha' : v < 25 ? 'norma' : v < 30 ? 'nadváha' : 'obezita'; }

  return { plan: plan, simulate: simulate, roughWeeks: roughWeeks, bmi: bmi, bmiLabel: bmiLabel, minHealthyWeight: minHealthyWeight, kcalFloor: kcalFloor };
});
