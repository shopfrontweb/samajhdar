// Bijli (opens from Home): tick what the home owns, see units and the bill, get tips only for what is ticked.
import { unitsFor, billFor, tipsFor, lineNote, seasonOf } from "./bijli-calc.js";
import { esc, icon, rs, n1 } from "./ui.js";
import { count, updateCount } from "./motion.js";
import { syncDropdowns } from "./dropdown.js";
import { listenBtn, fill, stop } from "./suniye.js";

const $ = id => document.getElementById(id);
const METER_MAX = 400; // units at the right end of the meter; the 200-unit line is half way

const COUNTABLE = ["led_bulb", "energy_saver", "fan_ac", "fan_dc", "tv", "phone", "laptop", "ac_inverter", "ac_normal", "electric_heater"];
const START_COUNT = { led_bulb: 5, energy_saver: 2, fan_ac: 3, fan_dc: 3, phone: 3 };
const KW = [[1, "1 kW, small flat"], [2, "2 kW, family"], [3, "3 kW"], [5, "5 kW, big home"]];
const PRESET_NAMES = { small_flat: "Small flat", family_of_6: "Family of 6", family_heater_geyser: "Family, electric heater and geyser", big_home_ac: "Bigger home with AC" };

const home = S => S.home;

function compute(ctx) {
  const { S, D, today } = ctx;
  const season = seasonOf(S, today);
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const owned = home(S).owned;
  const u = unitsFor(D.appliances, owned, season, days);
  const h = { kw: home(S).kw, protectedHistory: home(S).prot };
  const bill = billFor(u.units, h, D.slabs);
  const tips = tipsFor({ appliances: D.appliances, tips: D.presets.actions, slabs: D.slabs }, owned, h, season, days).slice(0, 3);
  return { season, days, u, bill, tips, line: lineNote(u.units, h, D.slabs), any: Object.keys(owned).length > 0 };
}

function result(ctx) {
  const c = compute(ctx);
  if (!c.any) return `<p class="sub">Tick what your home has below and the estimate appears here.</p>`;
  const b = c.bill;
  const month = ctx.today.toLocaleDateString("en-GB", { month: "long" });
  const line = c.line
    ? (c.line.under
      ? `<p class="sub"><span class="pill good">${icon("check")}${c.line.headroom} units under the 200 line</span> Going over 200 would cost about ${rs(c.line.extra)} more this month and lose the protected rate.</p>`
      : `<p class="sub"><span class="pill warn">${icon("alert")}${c.line.cut} units over the 200 line</span> Cut ${c.line.cut} units to get back under it and save about ${rs(c.line.save)}.</p>`)
    : "";
  const tips = c.tips.length
    ? `<h3 class="gap">Save this month</h3><div class="rows">${c.tips.map(t => `<div class="row" style="align-items:flex-start;padding:12px 0"><div class="grow">
        <h3>${esc(t.title_en)}</h3><p class="sub" style="margin:0">${esc(t.title_ru)}</p>
        ${t.how ? `<p class="src">${esc(t.how)}</p>` : ""}</div>
        <div class="right num"><b class="good">${rs(t.rsSaved)}</b><div class="sub">${n1(t.unitsSaved)} units${t.costs_money ? ", costs a little" : ""}</div></div></div>`).join("")}</div>`
    : "";
  return `
    <p class="sub">Estimated ${month} bill: <b class="num">${rs(b.total)}</b> for about ${b.units} units, billed at the ${b.billedAs === "protected" ? "protected" : "non-protected"} rate.</p>
    ${line}
    ${listenBtn("bijli")}
    <button class="btn gap" data-act="use">Use ${rs(b.total)} in my month</button>
    ${tips}
    ${b.total >= 25000 ? '<p class="foot">Bills of Rs 25,000 or more can carry 7.5% advance income tax for people not on the FBR taxpayer list. This estimate leaves it out.</p>' : ""}`;
}

// The count and hours controls shown under a ticked appliance.
function moreFor(ctx, a) {
  const { S } = ctx;
  const season = seasonOf(S, ctx.today);
  const o = home(S).owned[a.id];
  if (!o) return "";
  const perDay = a["units_per_day_" + season] != null;
  const step = COUNTABLE.includes(a.id)
    ? `<div class="step"><button aria-label="Fewer ${esc(a.name)}" data-act="count" data-id="${a.id}" data-d="-1">${icon("minus")}</button>
        <span class="val num">${o.count ?? 1}</span>
        <button aria-label="More ${esc(a.name)}" data-act="count" data-id="${a.id}" data-d="1">${icon("plus")}</button></div>` : "";
  const hrs = !perDay
    ? `<label class="sub" style="display:flex;align-items:center;gap:8px">Hours a day
        <input class="price-edit" type="number" min="0" max="24" step="0.25" value="${o.hours ?? a["hours_per_day_" + season]}" data-onchange="hours" data-id="${a.id}" aria-label="Hours a day for ${esc(a.name)}"></label>` : "";
  return step || hrs ? `<div class="row" style="padding-top:4px;justify-content:${step ? "space-between" : "flex-end"}">${step}${hrs}</div>` : "";
}

// What nearly every home has comes first; the rest is one tap away (and opens by itself if a preset ticks any of it).
const COMMON = ["led_bulb", "fan_ac", "fridge", "tv", "iron", "washing_machine", "water_motor"];
const isCommon = a => COMMON.includes(a.id);

function applianceRows(ctx, common = true) {
  const { S, D } = ctx;
  return D.appliances.appliances.filter(a => isCommon(a) === common).map(a => `<div class="rowblock"><label class="check"><input type="checkbox" data-onchange="own" data-id="${a.id}" ${home(S).owned[a.id] ? "checked" : ""}>
      <span class="grow">${esc(a.name)}${a.watts ? ` <span class="sub">${a.watts} W</span>` : ""}</span></label><div id="more-${a.id}">${moreFor(ctx, a)}</div></div>`).join("");
}

// The meter stays at the top while the family ticks things further down the page.
function meterHTML(c) {
  const units = c.bill.units, w = Math.min(1, units / METER_MAX).toFixed(3);
  return `<section class="card meter" aria-label="Estimate so far">
      <div class="mtop"><span><b class="num">${count("m-units", units)}</b> <span class="sub">units</span></span>
        <b class="num" id="m-bill-wrap"${c.any ? "" : " hidden"}>${count("m-bill", Math.round(c.bill.total), { prefix: "Rs " })}</b></div>
      <div class="mtrack"><i id="m-fill" class="${units > 200 ? "over" : ""}" style="--w:${w}"></i><b class="mark" aria-hidden="true"></b><span class="mlabel" aria-hidden="true">200</span></div>
    </section>`;
}

const restOwned = ctx => ctx.D.appliances.appliances.some(a => !isCommon(a) && home(ctx.S).owned[a.id]);

// Chips keep their place on the page; only their pressed state changes.
function syncChips(ctx) {
  const { S } = ctx, h = home(S), season = seasonOf(S, ctx.today);
  const set = (act, on) => document.querySelectorAll(`[data-act="${act}"]`).forEach(b => b.setAttribute("aria-pressed", String(on(b.dataset.id))));
  set("preset", id => h.preset === id);
  set("season", id => season === id);
  set("prot", id => (id === "1") === h.prot);
  $("season-note").textContent = season === "winter" ? "Winter" : "Summer";
}

export default {
  html(ctx) {
    const { S, D } = ctx;
    const season = seasonOf(S, ctx.today);
    const presets = D.presets.presets.map(p =>
      `<button class="chip" data-act="preset" data-id="${p.id}" aria-pressed="${home(S).preset === p.id}">${esc(PRESET_NAMES[p.id] || p.name)}</button>`).join("");
    const kw = KW.map(([v, name]) => `<option value="${v}"${home(S).kw === v ? " selected" : ""}>${name}</option>`).join("");
    const known = S.bijli
      ? `<p class="sub">In your month now: <b class="num">${rs(S.bijli)}</b> (${S.bijliFrom === "bill" ? "your bill" : "estimate"}).</p>` : "";
    return `
      <div class="topbar"><button class="back" data-go="home">${icon("back")}Mahina</button></div>
      <h1>Bijli</h1>
      <p class="lead">Your bijli bill comes out of the same money as food, so it is set aside first.</p>
      ${meterHTML(compute(ctx))}
      <section class="card"><h2>Your last bill</h2>${known}
        <label class="field">Last bill, Rs
          <input type="number" inputmode="numeric" min="0" step="100" id="bill-in" placeholder="For example 4300"></label>
        <button class="btn alt gap" data-act="usebill">Use this bill</button></section>
      <section class="card"><h2>Or estimate it</h2>
        <p class="sub">Start from a typical home, then tick what you have. <span id="season-note">${season === "winter" ? "Winter" : "Summer"}</span> hours are used.</p>
        <div class="chips">${presets}</div>
        <div class="chips" role="group" aria-label="Season">
          <button class="chip" data-act="season" data-id="winter" aria-pressed="${season === "winter"}">Winter</button>
          <button class="chip" data-act="season" data-id="summer" aria-pressed="${season === "summer"}">Summer</button></div>
        <label class="field">Sanctioned load (printed on your bill)
          <select data-onchange="kw" id="kw-select">${kw}</select></label>
        <div class="gap"><h3>Were your last 6 bills all 200 units or less?</h3>
          <div class="chips" role="group" aria-label="Protected history">
            <button class="chip" data-act="prot" data-id="1" aria-pressed="${home(S).prot}">Yes</button>
            <button class="chip" data-act="prot" data-id="0" aria-pressed="${!home(S).prot}">No</button></div></div>
      </section>
      <section class="card"><h2>What does your home have?</h2><div class="rows" id="appliances">${applianceRows(ctx)}</div>
        <details id="more-appliances"${restOwned(ctx) ? " open" : ""}><summary>More appliances (${D.appliances.appliances.filter(a => !isCommon(a)).length})</summary>
          <div class="rows" id="appliances-rest">${applianceRows(ctx, false)}</div></details></section>
      <section class="card" id="result-card"><h2>Estimate</h2><div id="result">${result(ctx)}</div></section>
      <p class="foot">Rates: NEPRA tariff from February 2026 billing, with December to February fuel and quarterly adjustments and 18% GST. ${esc(D.slabs.january_2027_status.summary)} Wattages are typical values; this is an estimate, not a bill.</p>`;
  },

  // numbers and the meter change in place; the meter's fill slides because it is the same element
  say(key, ctx, U) {
    const c = compute(ctx);
    if (!c.any) return { ur: U.bijli.none, en: "Tick what your home has first, then listen to the estimate." };
    const b = c.bill;
    const monthEn = ctx.today.toLocaleDateString("en-GB", { month: "long" });
    let ur = fill(U.bijli.estimate, { month: U.months[ctx.today.getMonth()], bill: Math.round(b.total), units: b.units });
    let en = `Your estimated ${monthEn} bill is ${rs(b.total)} for about ${b.units} units.`;
    if (c.line && c.line.under) {
      ur += " " + fill(U.bijli.under, { n: c.line.headroom });
      en += ` You are ${c.line.headroom} units under the 200 unit line.`;
    } else if (c.line) {
      ur += " " + fill(U.bijli.over, { n: c.line.cut, save: Math.round(c.line.save) });
      en += ` You are ${c.line.cut} units over the 200 unit line. Cut them and save about ${rs(c.line.save)}.`;
    }
    if (c.tips.length) {
      ur += " " + U.bijli.tipsIntro + " " + c.tips.map(t => fill(U.bijli.tip, { title: U.tips[t.id], rs: Math.round(t.rsSaved) })).join(" ");
      en += " Ways to save. " + c.tips.map(t => `${t.title_en}, about ${rs(t.rsSaved)}.`).join(" ");
    }
    return { ur, en };
  },

  live(ctx) {
    stop(); // the numbers are changing, so what is being read is out of date
    const c = compute(ctx);
    $("result").innerHTML = result(ctx);
    $("m-fill").style.setProperty("--w", Math.min(1, c.bill.units / METER_MAX).toFixed(3));
    $("m-fill").classList.toggle("over", c.bill.units > 200);
    $("m-bill-wrap").hidden = !c.any;
    updateCount("m-units", c.bill.units);
    updateCount("m-bill", Math.round(c.bill.total));
  },

  // rows: "all" redraws the list, "one" redraws one appliance's extras, "count" changes one number
  sync(ctx, rows, id) {
    syncChips(ctx);
    if (rows === "all") {
      $("appliances").innerHTML = applianceRows(ctx);
      $("appliances-rest").innerHTML = applianceRows(ctx, false);
      if (restOwned(ctx)) $("more-appliances").open = true;
    }
    else if (rows === "one") $("more-" + id).innerHTML = moreFor(ctx, ctx.D.appliances.appliances.find(a => a.id === id));
    else if (rows === "count") $("more-" + id).querySelector(".val").textContent = home(ctx.S).owned[id].count ?? 1;
    this.live(ctx);
  },

  act(name, el, ctx) {
    const { S, D } = ctx;
    const h = { ...home(S), owned: { ...home(S).owned } };
    const id = el.dataset.id;
    const apply = rows => { ctx.set({ home: h }); this.sync(ctx, rows, id); };
    if (name === "own") {
      if (el.checked) h.owned[id] = START_COUNT[id] ? { count: START_COUNT[id] } : {};
      else delete h.owned[id];
      h.preset = null; apply("one");
    } else if (name === "count") {
      const o = { ...h.owned[id] }; o.count = Math.max(1, (o.count ?? 1) + +el.dataset.d); h.owned[id] = o; h.preset = null; apply("count");
    } else if (name === "hours") {
      const v = +el.value;
      if (!(v >= 0 && v <= 24)) { el.value = D.appliances.appliances.find(a => a.id === id)["hours_per_day_" + seasonOf(S, ctx.today)]; return; }
      h.owned[id] = { ...h.owned[id], hours: v }; ctx.set({ home: h }); this.live(ctx);
    } else if (name === "kw") {
      h.kw = +el.value; ctx.set({ home: h }); this.live(ctx);
    } else if (name === "prot") {
      h.prot = id === "1"; apply(null);
    } else if (name === "season") {
      ctx.set({ season: id }); this.sync(ctx, "all");
    } else if (name === "preset") {
      const p = D.presets.presets.find(x => x.id === id);
      h.owned = Object.fromEntries(p.items.map(i => [i.id, { ...(i.count ? { count: i.count } : {}), ...(i.hours != null ? { hours: i.hours } : {}) }]));
      h.kw = p.load_kw; h.prot = p.protected_history; h.preset = id;
      $("kw-select").value = h.kw; syncDropdowns(); apply("all");
    } else if (name === "use") {
      ctx.set({ bijli: Math.round(compute(ctx).bill.total), bijliFrom: "estimate" }); ctx.go("home");
    } else if (name === "usebill") {
      const v = +document.getElementById("bill-in").value;
      if (!(v > 0)) { document.getElementById("bill-in").focus(); return; }
      ctx.set({ bijli: Math.round(v), bijliFrom: "bill" }); ctx.go("home");
    }
  },
};
