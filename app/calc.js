// The month's maths. No page code lives here, so Node can check it on its own.
// Every number comes from the files in /data; nothing is typed in twice.

// How each survey food (monthly-quantities.json) is priced from the PBS weekly
// list (food-prices-by-city.json). "per" turns a pack price into a price per
// unit: a 20 kg bag is divided by 20, a 200 g packet by 200 (grams).
// "mult" is for chicken: PBS prices live birds, meat is 1.4 times that.
const CORE = {
  "Wheat flour":             { line: 1,  per: 20 },
  "Rice":                    { line: 2,  per: 1 },
  "Daal chana (split gram)": { line: 20, per: 1 },
  "Daal mash":               { line: 19, per: 1 },
  "Daal moong":              { line: 18, per: 1 },
  "Daal masoor":             { line: 17, per: 1 },
  "Fresh milk":              { line: 8,  per: 1 },
  "Dahi":                    { line: 9,  per: 1 },
  "Vegetable ghee":          { line: 15, per: 1 },
  "Cooking oil":             { line: 13, per: 5 },
  "Mutton":                  { line: 6,  per: 1 },
  "Beef":                    { line: 5,  per: 1 },
  "Chicken":                 { line: 7,  per: 1, mult: 1.4 },
  "Eggs":                    { line: 11, per: 12 },
  "Bananas":                 { line: 16, per: 12 },
  "Potatoes":                { line: 21, per: 1 },
  "Tomatoes":                { line: 23, per: 1 },
  "Onions":                  { line: 22, per: 1 },
  "Salt":                    { line: 26, per: 0.8 },
  "Chillies (dry)":          { line: 27, per: 200 },
  "Sugar":                   { line: 24, per: 1 },
  "Gur":                     { line: 25, per: 1 },
  "Tea leaves":              { line: 29, per: 190 },
};

// What people see. Urdu food names, English words around them.
export const LABELS = {
  "Wheat flour": "Atta (wheat flour)", "Rice": "Chawal (rice)",
  "Daal chana (split gram)": "Daal chana", "Daal mash": "Daal mash",
  "Daal moong": "Daal moong", "Daal masoor": "Daal masoor",
  "Fresh milk": "Doodh (fresh milk)", "Dry milk": "Powdered milk", "Dahi": "Dahi",
  "Vegetable ghee": "Ghee", "Cooking oil": "Cooking oil (tel)",
  "Mutton": "Mutton", "Beef": "Beef", "Chicken": "Chicken (murghi)",
  "Eggs": "Eggs (anday)", "Bananas": "Bananas (kela)",
  "Potatoes": "Aloo", "Tomatoes": "Tamatar", "Onions": "Pyaaz",
  "Other vegetables": "Other sabzi", "Salt": "Namak", "Chillies (dry)": "Lal mirch",
  "Sugar": "Cheeni (sugar)", "Gur": "Gur", "Tea leaves": "Chai (tea leaves)",
};

const MEAT = ["Beef", "Mutton", "Chicken"];
const DAIRY = ["Fresh milk", "Dry milk", "Dahi"];
const EGG_KG = 0.06; // one egg is about 60 g; used only to swap eggs for daal in the vegan basket

// Prices of one city. A missing PBS price is replaced by the other cities' average
// and flagged, so nothing downstream ever sees null or NaN.
export function priceBook(food, city) {
  const byNo = new Map(food.items.map(i => [i.no, i]));
  return function price(no) {
    const it = byNo.get(no);
    if (!it) throw new Error("PBS line " + no + " is missing from food-prices-by-city.json");
    const own = it.prices[city];
    if (typeof own === "number") return { rs: own, estimated: false, item: it };
    const others = Object.values(it.prices).filter(v => typeof v === "number");
    if (!others.length) throw new Error("PBS line " + no + " has no price in any city");
    return { rs: others.reduce((a, b) => a + b, 0) / others.length, estimated: true, item: it };
  };
}

// One person-equivalent's food for a month in a city, as lines you can show and edit.
// diet: "default" | "vegetarian" | "vegan"
export function personLines({ qty, food, extra }, city, diet = "default") {
  const price = priceBook(food, city);
  const q = Object.fromEntries(qty.items.map(i => [i.item, i]));
  const amount = name => q[name].per_person_month;

  // quantities in kg or litres (or grams where the survey uses grams)
  const base = {};
  for (const name of Object.keys(CORE)) base[name] = amount(name);
  base["Dry milk"] = amount("Dry milk (adults)") + amount("Dry milk (children)");
  base["Other vegetables"] = amount("Other vegetables");

  if (diet === "vegetarian" || diet === "vegan") {
    const meatKg = MEAT.reduce((s, m) => s + base[m], 0);
    MEAT.forEach(m => { base[m] = 0; });
    base["Daal masoor"] += meatKg / 2;
    base["Daal chana (split gram)"] += meatKg / 2;
  }
  if (diet === "vegan") {
    base["Daal chana (split gram)"] += base["Eggs"] * EGG_KG;
    base["Eggs"] = 0;
    DAIRY.forEach(d => { base[d] = 0; });
  }

  const lines = [];
  for (const [name, rule] of Object.entries(CORE)) {
    const p = price(rule.line);
    const unitRs = (p.rs / rule.per) * (rule.mult || 1);
    lines.push(line(name, base[name], q[name].unit, unitRs, p));
  }
  const nido = price(10);
  lines.push(line("Dry milk", base["Dry milk"], "g", nido.rs / 390, nido));
  const veg = extra.vegetables.other_veg_basket_rs_per_kg_estimate;
  lines.push({
    key: "Other vegetables", qty: base["Other vegetables"], unit: "kg", unitRs: veg.rs_per_kg,
    rs: base["Other vegetables"] * veg.rs_per_kg, estimated: true,
    source: "Estimated from Lahore mandi rates (AMIS Punjab, 14 Dec 2026) x 1.5; used for every city",
  });
  return lines.map(l => ({ ...l, label: LABELS[l.key] || l.key }));

  function line(key, qtyAmount, unit, unitRs, p) {
    const note = (CORE[key] && CORE[key].mult) ? "; meat price = live price x " + CORE[key].mult + " (estimate)" : "";
    return {
      key, qty: qtyAmount, unit, unitRs, rs: qtyAmount * unitRs, estimated: p.estimated,
      source: "PBS weekly prices, " + p.item.item + ", week ended " + food.week_ended + (p.estimated ? " (no price in this city: other cities' average)" : "") + note,
    };
  }
}

// Food for the whole household. A household is "mixed" (every person counts as the
// all-ages average) until the family says how many are under 18.
// overrides: unit prices the family typed. amounts: the household's own monthly amounts by line (not scaled by
// people). otherFood: Rs a month on food that is not on the list. All three are empty unless the family fills them in.
export function household(data, { city, people, kids = null, diet = "default", formula = false, overrides = {}, amounts = {}, otherFood = 0 }) {
  const adultScale = 1 / data.family.scale.all_ages_average;
  const childScale = data.family.scale.under_18 / data.family.scale.all_ages_average;
  const scale = kids === null ? people : (people - kids) * adultScale + kids * childScale;

  const lines = personLines(data, city, diet).map(l => {
    const unitRs = overrides[l.key] != null ? overrides[l.key] : l.unitRs;
    const typicalQty = l.qty * scale;
    const qty = amounts[l.key] != null ? amounts[l.key] : typicalQty;
    return { ...l, qty, typicalQty, marketUnitRs: l.unitRs, unitRs, rs: qty * unitRs, edited: overrides[l.key] != null, qtyEdited: amounts[l.key] != null };
  });
  const foodRs = lines.reduce((s, l) => s + l.rs, 0);

  const f = data.family.types.find(t => t.id === "infant").formula;
  const formulaRs = formula ? (f.rs_a_month_range[0] + f.rs_a_month_range[1]) / 2 : 0;
  return { lines, scale, foodRs, formulaRs, otherFood, total: foodRs + formulaRs + otherFood, formulaRange: f.rs_a_month_range };
}

export const daysInMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

// The one formula behind the hero number. Printed on screen under it.
//   kharcha   = pay x share of pay that goes on food, bijli and petrol, plus any raise the family added (topUp)
//   food money = kharcha - bijli - petrol
//   lasts for  = food money / (month's food / days in the month)
// shortRs is how much the budget must go up for food, bijli and petrol together. Rounded up, so raising the
// budget by exactly shortRs always covers the month.
export function monthPlan({ pay, share, bijli = 0, petrol = 0, basket, days, rise = 0, topUp = 0 }) {
  const need = basket * (1 + rise);
  const kharcha = pay * share + topUp;
  const foodMoney = Math.max(0, kharcha - bijli - petrol);
  const perDay = need / days;
  const covered = perDay > 0 ? foodMoney / perDay : days;
  const EPS = 1e-9; // a month that is covered to the rupee must not read as one day short because of float dust
  const lastDay = Math.min(days, Math.floor(covered + EPS));
  const needAll = need + bijli + petrol;
  return {
    need, needAll, kharcha, foodMoney, perDay, covered, lastDay,
    fine: covered >= days - EPS,
    shortDays: Math.max(0, Math.ceil(days - covered - EPS)),
    shortRs: Math.max(0, Math.ceil(needAll - kharcha - 1e-6)),
    leftRs: Math.max(0, Math.round(foodMoney - need)),
    weeklySafe: foodMoney / (days / 7),
    weeklyNeed: need / (days / 7),
  };
}

export const rs = n => "Rs " + Math.round(n).toLocaleString("en-PK");
