// Electricity: units from what a home owns, then the bill from the NEPRA slabs.
// Method and checks are in data/bijli-appliances.json ("method") and the preset bills.

// owned: { applianceId: { count, hours } } (hours and count optional: the appliance's own defaults apply)
export function unitsFor(appliances, owned, season, days) {
  const lines = [];
  for (const a of appliances.appliances) {
    const o = owned[a.id];
    if (!o) continue;
    const count = o.count ?? 1;
    const perDay = a["units_per_day_" + season];
    const units = perDay != null
      ? perDay * count * days * (o.factor ?? 1)
      : (a.watts * (o.hours ?? a["hours_per_day_" + season]) * count / 1000) * days;
    lines.push({ id: a.id, name: a.name, count, units });
  }
  return { lines, units: lines.reduce((s, l) => s + l.units, 0) };
}

// Protected rate only if the last 6 bills were 200 units or less (the family says so) AND this month is 200 or less.
export function billFor(unitsRaw, { kw, protectedHistory }, slabs) {
  const units = Math.round(unitsRaw);
  if (units <= 0) return { units: 0, billedAs: "none", energy: 0, fixed: 0, adders: 0, gst: 0, total: 0 };
  const adders = units * (slabs.winter_per_unit_adders_rs.fuel_adjustment + slabs.winter_per_unit_adders_rs.quarterly_adjustment);
  let energy, fixed, billedAs;
  if (protectedHistory && units <= 200) {
    const [a, b] = slabs.slabs.protected;
    energy = Math.min(units, 100) * a.rs_per_unit + Math.max(0, units - 100) * b.rs_per_unit;
    fixed = kw * (units <= 100 ? a : b).fixed_rs_per_kw_month;
    billedAs = "protected";
  } else {
    const s = slabs.slabs.non_protected.find(x => units >= x.from && (x.to === null || units <= x.to));
    energy = units * s.rs_per_unit;
    fixed = kw * s.fixed_rs_per_kw_month;
    billedAs = "non_protected";
  }
  const gst = slabs.gst * (energy + fixed + adders);
  return { units, billedAs, energy, fixed, adders, gst, total: energy + fixed + adders + gst };
}

// Winter is November to February unless the family picked a season.
export const seasonOf = (S, today) => S.season || ([10, 11, 0, 1].includes(today.getMonth()) ? "winter" : "summer");

// How each saving tip changes what the home owns. Every tip needs an appliance the family ticked.
const EFFECTS = {
  heater_minus_1h: (own, a, s) => { own.electric_heater.hours = Math.max(0, hoursOf(a, own, "electric_heater", s) - 1); },
  geyser_timer: (own, a, s) => { own.electric_geyser.hours = hoursOf(a, own, "electric_geyser", s) * 0.5; },
  ac_heat_minus_1h: (own, a, s) => { own.ac_inverter.hours = Math.max(0, hoursOf(a, own, "ac_inverter", s) - 1); },
  ups_off_when_power_steady: own => { own.ups.factor = 0.5; },
  motor_once: (own, a, s) => { own.water_motor.hours = hoursOf(a, own, "water_motor", s) * (2 / 3); },
  iron_batch: (own, a, s) => { own.iron.hours = hoursOf(a, own, "iron", s) * 0.6; },
  lights_off_1h: (own, a, s) => { own.led_bulb.hours = Math.max(0, hoursOf(a, own, "led_bulb", s) - 1); },
  freezer_off: own => { delete own.deep_freezer; },
  cfl_to_led: own => { own.led_bulb = { ...(own.led_bulb || {}), count: (own.led_bulb?.count ?? 0) + own.energy_saver.count }; delete own.energy_saver; },
};
function hoursOf(appliances, own, id, season) {
  return own[id].hours ?? appliances.appliances.find(x => x.id === id)["hours_per_day_" + season];
}

export function tipsFor({ appliances, tips, slabs }, owned, home, season, days) {
  const before = billFor(unitsFor(appliances, owned, season, days).units, home, slabs);
  const out = [];
  for (const t of tips) {
    if (!owned[t.needs]) continue;
    const next = structuredClone(owned);
    // led and energy-saver counts matter, so make sure the entries exist with their counts
    for (const id of Object.keys(next)) next[id] = { count: 1, ...next[id] };
    EFFECTS[t.id](next, appliances, season);
    const after = billFor(unitsFor(appliances, next, season, days).units, home, slabs);
    const unitsSaved = unitsFor(appliances, owned, season, days).units - unitsFor(appliances, next, season, days).units;
    if (unitsSaved > 0.4) out.push({ ...t, unitsSaved, rsSaved: before.total - after.total });
  }
  // free tips first, then by rupees saved
  return out.sort((a, b) => (a.costs_money - b.costs_money) || (b.rsSaved - a.rsSaved));
}

// The bill after every free tip is done together. Not the tips added one by one: a bill is not a straight line in the units.
export function billAfterFreeTips({ appliances, tips, slabs }, owned, home, season, days) {
  const before = billFor(unitsFor(appliances, owned, season, days).units, home, slabs);
  const next = structuredClone(owned);
  for (const id of Object.keys(next)) next[id] = { count: 1, ...next[id] };
  let count = 0;
  for (const t of tips) {
    if (t.costs_money || !next[t.needs]) continue;
    EFFECTS[t.id](next, appliances, season);
    count++;
  }
  const after = billFor(unitsFor(appliances, next, season, days).units, home, slabs);
  return { count, before, after, saves: Math.max(0, before.total - after.total) };
}

// "Cut N units to stay under 200" for a protected home that is just over the line.
export function lineNote(units, home, slabs) {
  const u = Math.round(units);
  if (!home.protectedHistory) return null;
  if (u <= 200) {
    const extra = billFor(201, home, slabs).total - billFor(u, home, slabs).total;
    return { under: true, headroom: 200 - u, extra };
  }
  if (u <= 260) return { under: false, cut: u - 200, save: billFor(u, home, slabs).total - billFor(200, home, slabs).total };
  return null;
}
