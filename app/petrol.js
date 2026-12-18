// Petrol aaj: today's price with its date, a 30-day line, and what the family's vehicle costs a month.
import { petrolMonth } from "./model.js";
import { vehicleBlock } from "./vehicle.js";
import { esc, icon, rs, n1, shortDate } from "./ui.js";
import { count, countAll } from "./motion.js";

function chart(days) {
  const last = days.slice(-30);
  const ps = last.map(d => d.petrol);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const W = 300, H = 100, pad = 8;
  const x = i => pad + (i * (W - 2 * pad)) / (last.length - 1);
  const y = p => pad + ((hi - p) / (hi - lo || 1)) * (H - 2 * pad);
  const path = last.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.petrol).toFixed(1)}`).join(" ");
  const end = last[last.length - 1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img"
      aria-label="Petrol price from ${shortDate(last[0].date)} to ${shortDate(end.date)}: Rs ${last[0].petrol} to Rs ${end.petrol} a litre">
      <path d="${path}" vector-effect="non-scaling-stroke"/></svg>
    <div class="row sub num" style="border:0"><span>${shortDate(last[0].date)}: ${rs(last[0].petrol)}</span><span>${shortDate(end.date)}: ${rs(end.petrol)}</span></div>`;
}

function result(ctx) {
  const { S, D } = ctx;
  if (!S.vehicle) return `<p class="sub">Pick how you get around to see the monthly petrol cost.</p>`;
  const p = petrolMonth(S, D);
  const month = Math.round(p.rs);
  return `
    <div class="hero-num num" style="font-size:2rem">${count("pmonth", month, { prefix: "Rs " })}</div>
    <p class="sub">a month for about ${n1(p.litres)} litres at ${rs(D.petrol.petrol_rs_per_litre)} a litre.</p>
    <p class="num"><b>Fill about ${count("pweek", Math.round(p.weekly), { prefix: "Rs " })} a week.</b></p>
    <p class="foot">This is counted in your month on the Mahina tab.</p>`;
}

export default {
  html(ctx) {
    const { S, D } = ctx;
    const pt = D.petrol, prev = pt.previous;
    const diff = pt.petrol_rs_per_litre - prev.petrol;
    const trend = diff === 0 ? "Same as yesterday" : diff < 0 ? `${icon("down")}Rs ${Math.abs(diff)} less than ${shortDate(prev.from)}` : `${icon("up")}Rs ${diff} more than ${shortDate(prev.from)}`;
    const v = D.vehicles.vehicles.find(x => x.category === S.vehicle);
    const kmpl = S.kmpl || (v && v.km_per_litre_city) || 12;
    return `
      <h1>Petrol aaj</h1>
      <section class="card">
        <p class="sub" style="margin:0">Petrol, a litre, from ${shortDate(pt.effective_from)}</p>
        <div class="hero-num num">${count("pprice", Math.round(pt.petrol_rs_per_litre), { prefix: "Rs " })}</div>
        <p class="pill ${diff < 0 ? "down" : "up"}" style="margin:4px 0 0">${trend}</p>
        <p class="sub gap">Diesel ${rs(pt.diesel_rs_per_litre)} a litre. Source: OGRA, as reported by Business Recorder. ${esc(pt.note)}</p>
        <div class="gap">${chart(D.petrolHistory.days)}</div>
      </section>
      <section class="card">${vehicleBlock(S)}
        ${S.vehicle ? `<label class="field gap">Km per litre (change it if you know yours)
          <input type="number" inputmode="decimal" min="1" max="100" step="0.5" value="${kmpl}" data-onchange="kmpl" aria-label="Kilometres per litre"></label>
          <p class="src">${v && v.km_per_litre_city ? "Starting figure is a real-world city average, not the maker's claim." : "No standard figure: type yours."}</p>` : ""}
      </section>
      <section class="card"><h2>Your petrol</h2><div id="result">${result(ctx)}</div></section>
      <p class="foot">Prices change daily. The app shows the date of the price it has: ${shortDate(pt.effective_from)}. Diesel and CNG are not worked out here.</p>`;
  },
  // the price line draws itself once, when the screen opens (not on every tap of a chip)
  after(ctx, opened) { if (opened) document.querySelector(".chart")?.classList.add("draw"); },
  live(ctx) { const r = document.getElementById("result"); r.innerHTML = result(ctx); countAll(r); },
  act(name, el, ctx) {
    if (name !== "kmpl") return;
    const v = +el.value;
    if (!(v >= 1 && v <= 100)) { el.value = ctx.S.kmpl || ""; return; }
    ctx.set({ kmpl: v }); this.live(ctx);
  },
};
