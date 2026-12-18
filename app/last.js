// Make it last: drag a price change or try a swap and watch the month's days flip.
import { model } from "./model.js";
import { priceBook } from "./calc.js";
import { stretchFor, MEAT } from "./stretch.js";
import { gridHTML, paintGrid } from "./monthgrid.js";
import { setNumber, setText } from "./motion.js";
import { listenBtn, fill, stop } from "./suniye.js";
import { esc, icon, rs, n1, showUnit, dayMonth, monthShort } from "./ui.js";

const slug = k => k.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

// Cheaper swaps worked out from the family's own amounts and the city's prices.
// A swap is only offered when it saves money today. Nothing is applied automatically.
// "touches" is the food lines a swap changes: two swaps that touch the same line would count one saving twice,
// so trying one turns the other off.
export function swapsFor(S, D, m) {
  const L = Object.fromEntries(m.hh.lines.map(l => [l.key, l]));
  const up = 1 + S.rise;
  const price = priceBook(D.food, S.city);
  const out = [];
  const add = (id, from, to, saves, note, touches) => { if (saves > 20) out.push({ id, from, to, saves: saves * up, note, touches }); };

  const chicken = L["Chicken"].unitRs;
  add("beef-chicken", "Beef", "Chicken", L["Beef"].qty * (L["Beef"].unitRs - chicken), "Meat price for chicken is the live price x 1.4 (an estimate).", ["Beef"]);
  add("mutton-chicken", "Mutton", "Chicken", L["Mutton"].qty * (L["Mutton"].unitRs - chicken), "Meat price for chicken is the live price x 1.4 (an estimate).", ["Mutton"]);
  add("beef-masoor", "Half of the beef", "Daal masoor", L["Beef"].qty * 0.5 * (L["Beef"].unitRs - L["Daal masoor"].unitRs), "Swapped kilo for kilo.", ["Beef"]);
  add("mash-chana", "Daal mash", "Daal chana", L["Daal mash"].qty * (L["Daal mash"].unitRs - L["Daal chana (split gram)"].unitRs), "Swapped kilo for kilo.", ["Daal mash"]);
  const irri = price(3);
  add("rice-irri", "Basmati broken rice", "IRRI rice", L["Rice"].qty * (L["Rice"].unitRs - irri.rs),
    irri.estimated ? "PBS has no IRRI price for " + S.city + ", so this uses the other cities' average." : "Assumes the family eats basmati broken now.", ["Rice"]);
  const tea = D.swaps.swaps.find(s => s.from.startsWith("Lipton"));
  add("tea-pack", "Lipton 190 g packet", "A 900 g pack", (L["Tea leaves"].qty / 1000) * (L["Tea leaves"].unitRs * 1000 - tea.price_to_rs), "Bigger pack of the same tea. 900 g price from Al-Fatah, seen 11 Dec.", ["Tea leaves"]);
  add("ghee-less", "Ghee", "Use 25% less", L["Vegetable ghee"].qty * 0.25 * L["Vegetable ghee"].unitRs, "Also healthier.", ["Vegetable ghee"]);
  add("sugar-less", "Sugar", "Use 25% less", L["Sugar"].qty * 0.25 * L["Sugar"].unitRs, "", ["Sugar"]);
  add("chicken-less", "Chicken", "Use 25% less", L["Chicken"].qty * 0.25 * L["Chicken"].unitRs, "", ["Chicken"]);
  // Ideas from what the family typed in the Bazaar: an amount above what a typical family like theirs uses,
  // or a price above the PBS average for the city. Only offered once they have typed something.
  for (const l of m.hh.lines) {
    const u = showUnit(l.unit);
    if (l.qtyEdited && l.qty > l.typicalQty * 1.15) {
      add("cut-" + slug(l.key), `${l.label}: ${n1(l.qty / u.f)} ${u.unit} a month`, `${n1(l.typicalQty / u.f)} ${u.unit}, typical for your family`,
        (l.qty - l.typicalQty) * l.unitRs, "Typical amounts come from the household survey (HIES 2018-19), for the adults and children you entered.", [l.key]);
    }
    if (l.edited && l.unitRs > l.marketUnitRs * 1.05) {
      add("price-" + slug(l.key), `${l.label} at Rs ${n1(l.unitRs * u.f)} a ${u.unit}`, `Rs ${n1(l.marketUnitRs * u.f)} a ${u.unit}, the PBS average in ${S.city}`,
        l.qty * (l.unitRs - l.marketUnitRs), "A shop or brand can charge more than the market average. Worth asking another shop.", [l.key]);
    }
  }
  // Days gained are measured the way the headline is: the month's food gets cheaper by the saving,
  // so the same food money lasts longer. Nothing to show once the month is already covered.
  const p = m.plan;
  return out.sort((a, b) => b.saves - a.saves)
    .map(s => ({ ...s, days: p.fine ? null : (p.foodMoney * m.days) / (p.need - s.saves) - p.covered }));
}

const $ = id => document.getElementById(id);

// What the calendar shows: the month with the price change and the swaps the family is trying,
// against the month Home shows (no price change, no swaps).
function scenario({ S, D, today }) {
  const m = model(S, D, today);
  const home = model({ ...S, rise: 0 }, D, today);
  const swaps = swapsFor(S, D, m);
  const tried = swaps.filter(s => S.tried.includes(s.id));
  const saved = tried.reduce((a, s) => a + s.saves, 0);
  const st = stretchFor(S, D, m, today);
  const after = st.planWith(st.freed(), saved); // the swaps tried plus the extra ways chosen below
  const covered = Math.min(after.covered, m.days), base = Math.min(home.plan.covered, m.days);
  return { m, swaps, st, tried, after, covered, base, delta: covered - base };
}

function paintCal(ctx, sweep = false, sc = scenario(ctx)) {
  const { m, after, covered, base, delta } = sc;
  const ms = 600;
  const dateOf = n => m.cycle.dateOf(n); // day n of the money period as a real date

  $("cal-status").className = "status " + (after.fine ? "ok" : "short");
  $("cal-status").innerHTML = after.fine ? `${icon("check")}Haan, chalega` : `${icon("alert")}Short this month`;
  const big = $("cal-big");
  big.className = "hero-num num " + (after.fine ? "ok" : "short");
  let said;
  if (after.fine || after.lastDay < 1) { said = after.fine ? "All month" : "Under 1 day"; setText(big, said); }
  else { const last = dateOf(after.lastDay); big.dataset.suffix = " " + monthShort(last); setNumber(big, last.getDate(), ms); said = dayMonth(last); }
  $("cal-sr").textContent = after.fine ? "Food money covers the whole month" : `Food money lasts until ${said}`;

  const d = $("cal-delta");
  if (delta > 0.05) { d.className = "good"; d.textContent = `+${n1(delta)} days compared with today's prices`; }
  else if (delta < -0.05) { d.className = "warn"; d.textContent = `${n1(delta).replace("-", "−")} days compared with today's prices`; }
  else { d.className = "sub"; d.textContent = "Same as at today's prices"; }

  $("cal-note").textContent = after.fine
    ? `Every day this month is covered, with about ${rs(after.leftRs)} to spare.`
    : after.lastDay < 1 ? "The food money does not cover even the first day."
      : `Covered up to ${dayMonth(dateOf(after.lastDay))}. From ${dayMonth(dateOf(after.lastDay + 1))}, the food money has run out. About ${rs(after.shortRs)} more would cover the month.`;

  paintGrid($("cal"), { covered, base, days: m.days }, sweep);
}

function swapsHTML(ctx, sc) {
  const { S, D } = ctx;
  const { swaps } = sc;
  const own = Object.keys(S.qty).length > 0 || Object.keys(S.prices).length > 0;
  const card = s => {
    const on = S.tried.includes(s.id);
    return `<div class="row" style="align-items:flex-start;padding:12px 0"><div class="grow">
        <h3>${esc(s.from)} to ${esc(s.to)}</h3>
        <p class="sub num" style="margin:0">Saves ${rs(s.saves)} a month.${s.days == null ? "" : ` <b class="good">+${n1(s.days)} days</b>`}</p>
        ${s.note ? `<p class="src">${esc(s.note)}</p>` : ""}</div>
      <button class="chip" data-act="try" data-id="${s.id}" aria-pressed="${on}">${on ? "Trying" : "Try it"}</button></div>`;
  };
  const top = swaps.slice(0, 3).map(card).join("");
  const more = swaps.slice(3).map(card).join("");
  return `<section class="card"><h2>Swaps that buy days</h2>
      <p class="sub">Try one and watch the calendar. These are ideas, not changes to your month. Swaps that change the same food cannot be tried together. Worked out from ${esc(S.city)} prices and ${own ? "the amounts and prices you typed in the Bazaar" : "your family's amounts"}.</p>
      ${listenBtn("swaps")}
      <div class="rows">${top || '<p class="sub">No cheaper swap found at today\'s prices.</p>'}</div>
      ${more ? `<details><summary>More swaps</summary><div class="rows">${more}</div></details>` : ""}
      <p class="foot">Prices: PBS weekly prices, week ended ${esc(D.food.week_ended)}.</p></section>`;
}

// "Saves about Rs X a month, +N days" for one of the extra ways. Days are measured on its own, like a swap's.
const result = (saves, days, fine) =>
  `Saves about ${rs(saves)} a month${days > 0.05 && !fine ? `, <b class="good">+${n1(days)} days</b>` : ""}.`;

// The extra ways to make the month last. A way only shows up when the family has what it needs (meat in the
// basket, a vehicle, a bijli estimate from the appliances they ticked); the rest are one tap away on their screens.
function leversHTML(ctx, sc) {
  const { S } = ctx;
  const { st, m } = sc;
  const fine = m.plan.fine;
  const group = (label, cur, opts, act, attr) => `<div class="chips" role="group" aria-label="${label}">${opts.map(([v, text]) =>
    `<button class="chip" data-act="${act}" data-${attr}="${v}" aria-pressed="${cur === v}">${text}</button>`).join("")}</div>`;
  const rows = [];
  if (st.meat.on) {
    rows.push(`<div class="lever"><h3>Meat-free days a week</h3><p class="sub">Daal and sabzi instead of meat on some days.</p>
      ${group("Meat-free days a week", S.meatFree, [[0, "None"], [1, "1"], [2, "2"], [3, "3"]], "meatfree", "n")}
      ${S.meatFree ? `<p class="sub num lever-out">${result(st.meat.saves(S.meatFree), st.meat.days(S.meatFree), fine)}</p>` : ""}</div>`);
  }
  if (st.drive.on) {
    const pct = Math.round(S.driveLess * 100);
    rows.push(`<div class="lever"><h3>Drive less by</h3><p class="sub">Fewer trips, shared rides, or the bus some days. Petrol is ${rs(m.pet.rs)} a month now.</p>
      ${group("Drive less by", pct, [[0, "Same"], [10, "10%"], [20, "20%"], [30, "30%"]], "drive", "n")}
      ${pct ? `<p class="sub num lever-out">${result(st.drive.saves(S.driveLess), st.drive.days(S.driveLess), fine)}</p>` : ""}</div>`);
  }
  if (st.bijli.on) {
    rows.push(`<div class="lever"><h3>Free bijli tips</h3><p class="sub">${st.bijli.count} free ${st.bijli.count === 1 ? "tip" : "tips"} for the appliances you ticked, done together.</p>
      <div class="chips"><button class="chip" data-act="bijlitips" aria-pressed="${S.bijliTips}">${S.bijliTips ? "Doing them" : "Do them"}</button></div>
      ${S.bijliTips ? `<p class="sub num lever-out">${result(st.bijli.saves, st.bijli.days(), fine)}</p>` : ""}</div>`);
  }
  // what is missing, so the family can add it
  const add = [];
  if (!m.pet.set) add.push(`<button class="chip" data-go="petrol">Add petrol</button>`);
  if (!(m.bijli > 0)) add.push(`<button class="chip" data-go="bijli">Add bijli</button>`);
  else if (S.bijliFrom !== "estimate") add.push(`<button class="chip" data-go="bijli">Estimate bijli</button>`);
  const hint = add.length ? `<div class="lever"><p class="sub">More ways appear when you add what your home uses.</p><div class="chips">${add.join("")}</div></div>` : "";
  if (!rows.length && !hint) return "";
  return `<section class="card"><h2>More ways to make it last</h2>
      <p class="sub">Choose one and watch the calendar. They are previews of your own month, not changes to it.${st.meat.on ? " Meat-free days replace the meat swaps above, so choosing one turns the other off." : ""}</p>
      ${rows.join("")}${hint}</section>`;
}

const touchesMeat = s => s.touches.some(k => MEAT.includes(k));

export default {
  // Suniye reads the swaps that have an Urdu name; ideas built from the family's own ration are on screen only.
  say(key, ctx, U) {
    const top = scenario(ctx).swaps.filter(s => U.swaps.names[s.id]).slice(0, 3);
    if (!top.length) return { ur: U.swaps.none, en: "No cheaper swap was found at today's prices." };
    return {
      ur: U.swaps.intro + " " + top.map(s => fill(U.swaps.each, { name: U.swaps.names[s.id], saves: Math.round(s.saves), days: s.days == null ? "" : fill(U.swaps.days, { d: n1(s.days) }) })).join(" "),
      en: "Swaps that buy days. " + top.map(s => `${s.from} to ${s.to}: saves about ${rs(s.saves)} a month${s.days == null ? "" : `, about ${n1(s.days)} more days`}.`).join(" ") };
  },
  html(ctx) {
    const { S } = ctx;
    const r = Math.round(S.rise * 100);
    const sc = scenario(ctx);
    const cy = sc.m.cycle;
    return `
      <div class="topbar"><button class="back" data-go="home">${icon("back")}Mahina</button></div>
      <h1>Make it last</h1>
      <section class="card">
        <label class="field" for="rise"><span>What if prices ${r < 0 ? "fall" : "rise"}? <b id="rise-val">${r > 0 ? "+" : ""}${r}%</b></span></label>
        <input id="rise" type="range" min="-10" max="25" step="1" value="${r}" data-range="rise" data-scale="0.01">
        <p class="foot">A what-if, not a forecast. Prices are up ${ctx.D.changes.headline.year_on_year_pct}% on a year ago (PBS, week ended ${esc(ctx.D.food.week_ended)}).</p>
      </section>
      <section class="card" aria-labelledby="cal-lead">
        <span class="status" id="cal-status"></span>
        <p class="sub" id="cal-lead" style="margin:10px 0 0">Food money lasts until</p>
        <div class="hero-num num" id="cal-big" data-key="cal-big" aria-hidden="true"></div>
        <p class="sr" id="cal-sr"></p>
        <p id="cal-delta" style="margin:4px 0 12px;font-weight:600"></p>
        <p class="foot" style="margin:0 0 8px">${dayMonth(cy.start)} to ${dayMonth(cy.dateOf(cy.days))}${cy.payDay === 1 ? "" : ", from your pay day"}</p>
        <div id="cal">${gridHTML(cy)}</div>
        <p class="sub gap" id="cal-note"></p>
        <div class="key" aria-label="Key">
          <span><i class="dot on"></i>Covered</span><span><i class="dot"></i>Not covered</span>
          <span><i class="dot gain"></i>Gained</span><span><i class="dot lost"></i>Lost</span></div>
      </section>
      <div id="live" class="stagger">${swapsHTML(ctx, sc)}${leversHTML(ctx, sc)}</div>`;
  },
  after(ctx) { paintCal(ctx, true); },
  live(ctx) {
    stop();
    const r = Math.round(ctx.S.rise * 100);
    $("rise-val").textContent = (r > 0 ? "+" : "") + r + "%";
    const sc = scenario(ctx);
    paintCal(ctx, false, sc);
    // the button that was tapped is redrawn, so hand the focus to its new copy
    const was = document.activeElement;
    const mark = was && $("live").contains(was) && was.dataset.act
      ? `[data-act="${was.dataset.act}"]${was.dataset.id ? `[data-id="${CSS.escape(was.dataset.id)}"]` : ""}${was.dataset.n ? `[data-n="${was.dataset.n}"]` : ""}` : null;
    $("live").innerHTML = swapsHTML(ctx, sc) + leversHTML(ctx, sc);
    if (mark) $("live").querySelector(mark)?.focus();
  },
  act(name, el, ctx) {
    const { S } = ctx;
    if (name === "try") {
      const { swaps } = scenario(ctx);
      const me = swaps.find(s => s.id === el.dataset.id);
      if (!me) return;
      if (S.tried.includes(me.id)) ctx.set({ tried: S.tried.filter(x => x !== me.id) });
      else {
        // swaps that change the same food would count one saving twice, so only one at a time
        const clash = id => { const o = swaps.find(s => s.id === id); return o && o.touches.some(k => me.touches.includes(k)); };
        ctx.set({ tried: [...S.tried.filter(id => !clash(id)), me.id], ...(S.meatFree && touchesMeat(me) ? { meatFree: 0 } : {}) });
      }
    } else if (name === "meatfree") {
      const n = +el.dataset.n;
      const { swaps } = scenario(ctx);
      ctx.set({ meatFree: n, ...(n ? { tried: S.tried.filter(id => { const o = swaps.find(s => s.id === id); return !(o && touchesMeat(o)); }) } : {}) });
    } else if (name === "drive") {
      ctx.set({ driveLess: +el.dataset.n / 100 });
    } else if (name === "bijlitips") {
      ctx.set({ bijliTips: !S.bijliTips });
    } else return;
    this.live(ctx);
  },
};
