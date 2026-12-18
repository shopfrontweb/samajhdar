// Bazaar: what is going up and down, the family's basket (every price editable, every line sourced), and a shop price check.
import { model } from "./model.js";
import { esc, icon, rs, pct, n1, showUnit } from "./ui.js";
import { count, updateCount } from "./motion.js";

// The basket lines, grouped the way a family thinks about the month's shopping.
const GROUPS = [
  ["Atta and chawal", ["Wheat flour", "Rice"]],
  ["Daal", ["Daal chana (split gram)", "Daal mash", "Daal moong", "Daal masoor"]],
  ["Doodh and dahi", ["Fresh milk", "Dry milk", "Dahi"]],
  ["Meat and eggs", ["Mutton", "Beef", "Chicken", "Eggs"]],
  ["Sabzi and fruit", ["Potatoes", "Tomatoes", "Onions", "Other vegetables", "Bananas"]],
  ["Ghee and oil", ["Vegetable ghee", "Cooking oil"]],
  ["Chai, cheeni, masale", ["Sugar", "Gur", "Tea leaves", "Salt", "Chillies (dry)"]],
];

// Rs per group; a line that is in no group goes under "Other" so the bars always add up to the basket.
function spend(m) {
  const by = new Map(m.hh.lines.map(l => [l.key, l.rs]));
  const rows = GROUPS.map(([name, keys]) => ({ name, rs: keys.reduce((a, k) => a + (by.get(k) || 0), 0) }));
  const grouped = new Set(GROUPS.flatMap(g => g[1]));
  const other = m.hh.lines.filter(l => !grouped.has(l.key)).reduce((a, l) => a + l.rs, 0);
  if (other > 0) rows.push({ name: "Other", rs: other });
  if (m.hh.otherFood > 0) rows.push({ name: "Food not on the list", rs: m.hh.otherFood });
  return rows.filter(r => r.rs > 0);
}

// Bars are sized against the biggest group; the order is fixed when the screen opens.
function spendHTML(m, order) {
  const rows = spend(m);
  const max = Math.max(...rows.map(r => r.rs));
  if (!order) rows.sort((a, b) => b.rs - a.rs);
  else rows.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return `<div class="spend" id="spend">${rows.map((r, i) => `<div class="srow" data-name="${esc(r.name)}" style="--i:${i}">
      <span class="sname">${esc(r.name)}</span><span class="num">${count("sp-" + i, Math.round(r.rs), { prefix: "Rs " })}</span>
      <span class="sbar"><i style="--w:${(r.rs / max).toFixed(3)}"></i></span></div>`).join("")}</div>`;
}
let spendOrder = null;

function movers(ctx) {
  const { S, D } = ctx;
  const up = S.move !== "down";
  const items = D.changes.items.filter(i => (up ? i.wow_pct > 0 : i.wow_pct < 0))
    .sort((a, b) => (up ? b.wow_pct - a.wow_pct : a.wow_pct - b.wow_pct));
  const row = i => `<div class="row"><div class="grow"><h3>${esc(i.item)}</h3><span class="sub">${esc(i.unit)}, ${rs(i.price_2026_12_10)}</span></div>
      <div class="right"><span class="pill ${up ? "up" : "down"}">${icon(up ? "up" : "down")}${up ? "Up" : "Down"} ${Math.abs(i.wow_pct).toFixed(1)}%</span>
      <div class="sub num">${pct(i.yoy_pct)} on a year ago</div></div></div>`;
  const head = items.slice(0, 6).map(row).join("");
  const rest = items.slice(6).map(row).join("");
  return `<div class="seg" role="group" aria-label="Show prices going">
      <button data-set="move" data-val="up" aria-pressed="${up}">Going up</button>
      <button data-set="move" data-val="down" aria-pressed="${!up}">Going down</button></div>
    <div class="rows">${head}</div>${rest ? `<details><summary>${items.length - 6} more</summary><div class="rows">${rest}</div></details>` : ""}
    <p class="foot">National average prices, PBS week ended ${esc(D.changes.week_ended)}, against the week before. ${D.changes.headline.items_up} items up, ${D.changes.headline.items_down} down, ${D.changes.headline.items_same} the same.</p>`;
}

function basketRows(lines) {
  return lines.map(l => {
    const s = showUnit(l.unit);
    const num = v => v.toFixed(2).replace(/\.?0+$/, "");
    return `<details class="rowblock"><summary style="justify-content:space-between;gap:12px">
        <span class="grow">${esc(l.label)}${l.edited || l.qtyEdited ? ' <span class="sub">(edited)</span>' : ""}<span class="sub" style="display:block;font-weight:400"><span data-qty="${esc(l.key)}">${n1(l.qty / s.f)}</span> ${s.unit} a month</span></span>
        <span class="num" data-rs="${esc(l.key)}">${rs(l.rs)}</span></summary>
      <div class="gap" style="padding-bottom:10px">
        <label class="field">Amount a month, ${s.unit}
          <input class="price-edit" style="width:100%;text-align:left" type="number" inputmode="decimal" min="0" step="any" value="${num(l.qty / s.f)}" data-onchange="qty" data-key="${esc(l.key)}" data-f="${s.f}"></label>
        <p class="src">Typical for your family: ${n1(l.typicalQty / s.f)} ${s.unit} (household survey HIES 2018-19). Clear the box to go back to it.</p>
        <label class="field gap">Price per ${s.unit}, Rs
          <input class="price-edit" style="width:100%;text-align:left" type="number" inputmode="decimal" min="0" step="any" value="${num(l.unitRs * s.f)}" data-onchange="price" data-key="${esc(l.key)}" data-f="${s.f}"></label>
        <p class="src">${esc(l.source)}${l.estimated && !/Estimated/.test(l.source) ? " (estimate)" : ""}</p></div></details>`;
  }).join("");
}

function checkResult(ctx) {
  const { S, D } = ctx;
  const it = D.food.items.find(i => i.no === S.checkItem);
  const lh = it && it.low_high && it.low_high[S.city];
  const v = S.checkPrice;
  if (!v) return `<p class="sub">Type what the shop charges and tap Check.</p>`;
  if (!lh) return `<p class="sub">PBS has no low and high for this item in ${esc(S.city)}.</p>`;
  const avg = it.prices[S.city];
  const cmp = avg != null ? `<p class="sub num">PBS ${esc(S.city)}: low ${rs(lh.low)}, average ${rs(avg)}, high ${rs(lh.high)}.</p>` : `<p class="sub num">PBS ${esc(S.city)}: low ${rs(lh.low)}, high ${rs(lh.high)}.</p>`;
  let verdict;
  if (v > lh.high) verdict = `<span class="pill warn">${icon("alert")}Above the highest market price</span><p>${rs(v - lh.high)} more than the highest PBS recorded in ${esc(S.city)} this week. Worth asking another shop.</p>`;
  else if (v < lh.low) verdict = `<span class="pill good">${icon("check")}Below the lowest market price</span><p>That is cheaper than any market PBS recorded. Check the quality and weight.</p>`;
  else verdict = `<span class="pill good">${icon("check")}Within the market range</span><p>${v > (avg ?? lh.high) ? "A little above" : "At or below"} the ${esc(S.city)} average.</p>`;
  return verdict + cmp;
}

export default {
  enter() { spendOrder = null; },
  // the bars grow once when the screen opens; taps on it only update them
  after(ctx, opened) {
    if (spendOrder === null) spendOrder = [...document.querySelectorAll(".srow")].map(r => r.dataset.name);
    if (!opened) return;
    const el = document.getElementById("spend");
    el.classList.add("in");
    setTimeout(() => el.classList.remove("in"), 1400);
  },
  html(ctx) {
    const { S, D, today } = ctx;
    const m = model(S, D, today);
    const anyEdit = Object.keys(S.prices).length > 0 || Object.keys(S.qty).length > 0;
    const items = D.food.items.map(i => `<option value="${i.no}"${i.no === (S.checkItem ?? 1) ? " selected" : ""}>${esc(i.item)}</option>`).join("");
    const cur = D.food.items.find(i => i.no === (S.checkItem ?? 1));
    return `
      <h1>Bazaar</h1>
      <section class="card"><h2>This week's prices</h2>${movers(ctx)}</section>

      <section class="card"><h2>Your month's basket</h2>
        <p class="sub">${S.people} ${S.people === 1 ? "person" : "people"} in ${esc(S.city)}. This is where the month's food money goes. Tap a line below to see its source, or to type the amount and price your family really uses.</p>
        ${spendHTML(m, spendOrder)}
        ${(() => {
          const lines = m.hh.lines.filter(l => l.qty > 0 || l.qtyEdited).sort((a, b) => b.rs - a.rs);
          return `<div class="rows">${basketRows(lines.slice(0, 6))}</div>
            ${lines.length > 6 ? `<details><summary>The other ${lines.length - 6} items</summary><div class="rows">${basketRows(lines.slice(6))}</div></details>` : ""}`;
        })()}
        <div class="row" style="border-top:1px solid var(--hair);margin-top:8px;padding-top:12px"><b>Food for the month</b><b class="num">${count("btotal", Math.round(m.hh.foodRs), { prefix: "Rs " })}</b></div>
        ${m.hh.formulaRs ? `<div class="row sub"><span>Baby formula (rough)</span><span class="num">${rs(m.hh.formulaRs)}</span></div>` : ""}
        <label class="field gap">Other food you buy, Rs a month
          <input type="number" inputmode="numeric" min="0" step="100" value="${S.otherFood || ""}" placeholder="For example 3000" data-onchange="otherfood"></label>
        <p class="foot">Restaurants, biscuits, cold drinks and packed food. It is added to your food for the month.</p>
        <button class="chip gap" data-act="resetprices" id="reset-prices" ${anyEdit ? "" : "hidden"}>Put the typical amounts and PBS prices back</button>
        <button class="btn alt gap" data-go="last">See swap ideas for this basket</button>
        <p class="foot">Amounts: household survey HIES 2018-19, per person a month, adjusted for adults and children. Spices other than chilli, packed and branded items are not counted. Other vegetables are estimated from Lahore mandi rates.</p>
      </section>

      <section class="card"><h2>Dukaan price check</h2>
        <p class="sub">Is the shop's price fair for ${esc(S.city)}?</p>
        <label class="field">Item<select data-onchange="checkitem" id="check-item">${items}</select></label>
        <label class="field">Shop price, Rs (${esc(cur ? cur.unit : "")})
          <input type="number" inputmode="decimal" min="0" step="any" id="check-price" value="${S.checkPrice ?? ""}" placeholder="For example 150"></label>
        <button class="btn alt gap" data-act="check">Check</button>
        <div class="gap" id="check-result" aria-live="polite">${checkResult(ctx)}</div>
      </section>`;
  },

  act(name, el, ctx) {
    const { S } = ctx;
    if (name === "price" || name === "qty") {
      const v = parseFloat(el.value);
      const key = el.dataset.key, f = +el.dataset.f;
      // prices are Rs per unit and amounts are units a month, both kept in the line's own unit
      const field = name === "price" ? "prices" : "qty";
      const next = { ...S[field] };
      if (el.value === "" || !(v >= 0)) delete next[key]; else next[key] = name === "price" ? v / f : v * f;
      ctx.set({ [field]: next });
      // update the numbers in place so the open line stays open
      const m = model(ctx.S, ctx.D, ctx.today);
      for (const l of m.hh.lines) {
        const cell = document.querySelector(`[data-rs="${CSS.escape(l.key)}"]`);
        if (cell) cell.textContent = rs(l.rs);
        const amt = document.querySelector(`[data-qty="${CSS.escape(l.key)}"]`);
        if (amt) amt.textContent = n1(l.qty / showUnit(l.unit).f);
      }
      updateCount("btotal", Math.round(m.hh.foodRs));
      const rows = spend(m), max = Math.max(...rows.map(r => r.rs));
      document.querySelectorAll(".srow").forEach((row, i) => {
        const g = rows.find(r => r.name === row.dataset.name);
        row.querySelector("i").style.setProperty("--w", ((g ? g.rs : 0) / max).toFixed(3));
        if (g) updateCount("sp-" + i, Math.round(g.rs));
      });
      document.getElementById("reset-prices").hidden = Object.keys(ctx.S.prices).length === 0 && Object.keys(ctx.S.qty).length === 0;
    } else if (name === "otherfood") {
      const v = parseFloat(el.value);
      ctx.set({ otherFood: v > 0 ? Math.round(v) : 0 }); ctx.go("bazaar"); // a new bar may appear, so draw it again
    } else if (name === "resetprices") {
      ctx.set({ prices: {}, qty: {} }); ctx.go("bazaar");
    } else if (name === "checkitem") {
      ctx.set({ checkItem: +el.value }); ctx.go("bazaar");
    } else if (name === "check") {
      const v = parseFloat(document.getElementById("check-price").value);
      ctx.set({ checkItem: +document.getElementById("check-item").value, checkPrice: v > 0 ? v : null });
      const out = document.getElementById("check-result");
      out.innerHTML = checkResult(ctx);
      out.classList.remove("rise"); void out.offsetWidth; out.classList.add("rise"); // the verdict arrives, it does not just appear
      setTimeout(() => out.classList.remove("rise"), 600);
    }
  },
};
