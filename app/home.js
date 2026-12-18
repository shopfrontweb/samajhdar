// Home, "Mahina chalega?": the day the food money runs out, and what is safe to spend this week.
// The hero card stays on the page and is updated in place, so the day rolls and the ring slides when the
// slider moves. The cards below it are redrawn, with their numbers rolling from the old value.
import { model } from "./model.js";
import { esc, icon, rs, n1, dayMonth, monthShort } from "./ui.js";
import { count, setNumber, setText, countAll, afterPaint } from "./motion.js";
import { listenBtn, fill } from "./suniye.js";

const RING = 2 * Math.PI * 52;
const $ = id => document.getElementById(id);

function heroShell() {
  return `<section class="card hero" id="hero" aria-labelledby="hero-lead">
    <span class="status" id="hero-status"></span>
    <div class="hero-grid"><div class="grow">
      <p class="sub" id="hero-lead" style="margin:0"></p>
      <div class="hero-num num" id="hero-big" data-key="hero-big" aria-hidden="true"></div>
      <p class="sr" id="hero-sr"></p>
      <p id="hero-tag" style="margin:6px 0 0;font-weight:600"></p>
      <p class="foot" id="hero-from" style="margin:4px 0 0"></p></div>
      <svg class="ring" id="ring" viewBox="0 0 120 120" aria-hidden="true">
        <circle class="track" cx="60" cy="60" r="52" stroke-width="12"/>
        <circle class="fill" id="ring-fill" cx="60" cy="60" r="52" stroke-width="12" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${RING.toFixed(1)}" transform="rotate(-90 60 60)"/>
        <text class="big" id="ring-n" data-key="ring-n" x="60" y="62"></text><text class="small" id="ring-of" x="60" y="82"></text></svg>
    </div>${listenBtn("home")}</section>`;
}

function paintHero({ S, D, today }) {
  const m = model(S, D, today), p = m.plan;
  const ms = S.reveal ? 1100 : 700;
  $("hero").style.setProperty("--ring-ms", ms + "ms");

  $("hero-status").className = "status " + (p.fine ? "ok" : "short");
  $("hero-status").innerHTML = p.fine ? `${icon("check")}Haan, chalega` : `${icon("alert")}Short this month`;
  const lead = p.fine ? "Food money covers" : "Food money lasts until";
  $("hero-lead").textContent = lead;

  const big = $("hero-big");
  big.className = "hero-num num " + (p.fine ? "ok" : "short");
  let said;
  if (p.fine || p.lastDay < 1) {
    said = p.fine ? "All month" : "Under 1 day";
    setText(big, said);
  } else {
    const last = m.cycle.dateOf(p.lastDay); // the real date, which may be in next month when the pay day is not the 1st
    big.dataset.suffix = " " + monthShort(last);
    setNumber(big, last.getDate(), ms);
    said = dayMonth(last);
  }
  $("hero-from").textContent = m.cycle.payDay === 1 ? "Counted from the 1st." : `Counted from your pay day, ${dayMonth(m.cycle.start)}.`;
  $("hero-sr").textContent = p.fine ? "Food money covers the whole month" : `${lead} ${said}`;

  const tag = $("hero-tag");
  tag.className = p.fine ? "good" : "warn";
  tag.textContent = p.fine
    ? `${rs(p.leftRs)} to spare after food`
    : `${p.shortDays} ${p.shortDays === 1 ? "day" : "days"} short.`; // the rupee gap is in the heading above

  $("ring").setAttribute("class", "ring " + (p.fine ? "ok" : "short"));
  setNumber($("ring-n"), p.fine ? m.days : p.lastDay, ms);
  $("ring-of").textContent = `of ${m.days} days`;
  const off = (RING * (1 - Math.min(1, p.covered / m.days))).toFixed(1);
  // the person may have left Home by the time this frame arrives, so the ring may be gone
  afterPaint(() => { const fill = $("ring-fill"); if (fill) fill.style.strokeDashoffset = off; });
}

// The heading at the top: food, bijli and petrol need more than the family has set aside for them (or the
// family already raised the budget). The raise is a button, never automatic, so the answer below stays honest.
// One main (green) button on Home: the raise while it is on offer, otherwise Make it last.
function syncCta({ S, D, today }) {
  const m = model(S, D, today);
  $("make-last").className = "btn" + (m.plan.shortRs > 0 && m.raiseLeft >= 1 ? " alt" : "");
}

function budget({ S, D, today }) {
  const m = model(S, D, today), p = m.plan;
  const gap = p.shortRs, raised = m.topUp > 0;
  // what one tap on the raise button adds: the gap, or whatever is left of the pay if that is less
  const add = Math.min(gap, m.raiseLeft);
  if (!gap && !raised) return "";
  const parts = ["food", m.bijli ? "bijli" : "", m.pet.set ? "petrol" : ""].filter(Boolean);
  const names = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  const share = Math.round(S.share * 100), base = S.pay * S.share;
  let title, intro, actions;
  if (gap && !raised) {
    title = `Unfortunately, your ${names} budget is ${rs(gap)} short`;
    intro = `Together they need ${rs(p.needAll)} a month. You have set aside ${rs(p.kharcha)}, which is ${share}% of your pay.`;
    actions = add > 0 ? `<button class="btn" data-act="raise">Raise my budget by ${rs(add)}</button>` : "";
  } else if (gap) {
    title = `Still ${rs(gap)} short after your raise`;
    intro = `You raised the budget by ${rs(m.topUp)}, to ${rs(p.kharcha)}${m.raiseLeft < 1 ? ", all of your pay" : ""}. Together ${names} now need ${rs(p.needAll)}.`;
    actions = `${add > 0 ? `<button class="btn" data-act="raise">Raise it by ${rs(add)} more</button>` : ""}<button class="chip gap" data-act="unraise">Undo my raise</button>`;
  } else {
    const spare = Math.floor(p.kharcha - p.needAll);
    title = `Unfortunately, you had to raise your ${names} budget by ${rs(m.topUp)} a month`;
    intro = `Together they need ${rs(p.needAll)} a month, so the budget went from ${rs(base)} (${share}% of your pay) to ${rs(p.kharcha)}.${spare >= 10 ? ` That is ${rs(spare)} more than they need now.` : ""}`;
    actions = `<button class="chip" data-act="unraise">Undo</button>`;
  }
  const payLine = p.needAll > S.pay
    ? `Your pay of ${rs(S.pay)} does not cover ${names}: ${rs(p.needAll - S.pay)} is missing even if all of it went on them. That needs extra income, a loan or help.`
    : `Paying for ${names} in full leaves ${rs(S.pay - p.needAll)} of your ${rs(S.pay)} pay for rent, school, medicine and everything else.`;
  const yoy = D.raise.cpi.yoy_pct;
  return `<section class="card budget" aria-labelledby="budget-title">
      <h2 id="budget-title" tabindex="-1">${title}</h2>
      <p class="sub">${intro}</p>
      ${p.needAll > S.pay ? `<p class="sub warn">${payLine}</p>` : ""}
      <div class="gap">${actions}</div>
      <details class="gap"><summary>See the numbers</summary>
        <div class="rows num">
          <div class="row"><span class="grow">Food for the month</span><span>${rs(p.need)}</span></div>
          <div class="row"><span class="grow">Bijli</span><span>${m.bijli ? rs(m.bijli) : "Not added"}</span></div>
          <div class="row"><span class="grow">Petrol</span><span>${m.pet.set ? rs(m.pet.rs) : "Not added"}</span></div>
          <div class="row"><b class="grow">They need together</b><b>${rs(p.needAll)}</b></div>
          <div class="row"><span class="grow">Set aside (${share}% of pay${raised ? " + your raise" : ""})</span><span>${rs(p.kharcha)}</span></div>
          <div class="row"><b class="grow">${gap ? "Short" : "Covered"}</b><b>${gap ? rs(gap) : "Yes"}</b></div></div>
        ${p.needAll > S.pay ? "" : `<p class="sub gap">${payLine}</p>`}
        <p class="foot">For scale: prices are up ${yoy}% on a year ago (${esc(D.raise.cpi.source)}). ${rs(base)} would need to be ${rs(base * (1 + yoy / 100))} today to buy what it bought then. The ${share}% share is an estimate you can change below.</p>
      </details></section>`;
}

function rest({ S, D, today }) {
  const m = model(S, D, today), p = m.plan;
  const site = location.origin + location.pathname.replace(/app\/?(index\.html)?$/, "");
  const said = p.fine ? `My food money covers the whole month in ${S.city}.` : `My food money lasts until ${dayMonth(m.cycle.dateOf(Math.max(1, p.lastDay)))} in ${S.city}.`;
  const shareUrl = D.wa.whatsapp_share.format.replace("<URL-encoded text>", encodeURIComponent(`${said} Check your month on Samajhdar: ${site}`));
  const setAside = (m.bijli || m.pet.set)
    ? `Set aside first: bijli ${rs(m.bijli)} · petrol ${rs(m.pet.rs)}`
    : "Add your bijli bill and petrol to make this exact";
  return `
    <section class="card">
      <h2>This week</h2>
      <div class="hero-num num" style="font-size:1.9rem">${count("week", Math.round(p.weeklySafe), { prefix: "Rs " })}</div>
      <p class="sub">safe to spend on food this week. Your family's food needs about ${rs(p.weeklyNeed)} a week.</p>
    </section>
    <section class="card">
      <h2>This month</h2>
      <p class="sub">${esc(setAside)}</p>
      <div class="rows">
        <div class="row"><span class="grow">${icon("bolt")} Bijli</span><span class="num">${m.bijli ? rs(m.bijli) : "Not added"}</span>
          <button class="chip" data-go="bijli">${m.bijli ? "Change" : "Add"}</button></div>
        <div class="row"><span class="grow">${icon("fuel")} Petrol (weekly)</span><span class="num">${m.pet.set ? rs(m.pet.weekly) : "Not added"}</span>
          <button class="chip" data-go="petrol">${m.pet.set ? "Change" : "Add"}</button></div>
        <div class="row"><span class="grow">${icon("basket")} Food, ${S.people} ${S.people === 1 ? "person" : "people"}</span><span class="num">${rs(m.hh.total)}</span></div>
      </div>
    </section>
    <a class="btn alt" style="margin-bottom:12px" href="${shareUrl}" target="_blank" rel="noopener">${icon("share")} Share my month on WhatsApp</a>
    <section class="card">
      <details><summary>How this is worked out</summary>
        <p class="sub num">Pay ${rs(S.pay)} × ${Math.round(S.share * 100)}%${m.topUp ? ` + your raise ${rs(m.topUp)}` : ""} = ${rs(p.kharcha)} for food, bijli and petrol.<br>
        ${m.cycle.payDay === 1 ? "Days are counted from the 1st" : `Days are counted from your last pay day, ${dayMonth(m.cycle.start)}`}, as if the whole month's pay came in then.<br>
        Take away bijli ${rs(m.bijli)} and petrol ${rs(m.pet.rs)}: food money ${rs(p.foodMoney)}.<br>
        A month of food at ${esc(S.city)} prices: ${rs(p.need)}${S.rise ? ` (with prices ${S.rise > 0 ? "up" : "down"} ${Math.abs(Math.round(S.rise * 100))}%)` : ""}.<br>
        ${rs(p.foodMoney)} ÷ (${rs(p.need)} ÷ ${m.days} days) = ${n1(p.covered)} days.</p>
        <p class="foot">Prices: PBS weekly prices, week ended ${esc(D.food.week_ended)}. Amounts: household survey HIES 2018-19, per person a month. The ${Math.round(S.share * 100)}% share is an estimate. Figures are estimates to plan with.</p>
      </details>
    </section>`;
}

export default {
  // what Suniye reads: the same answer as on the screen
  say(key, { S, D, today }, U) {
    const m = model(S, D, today), p = m.plan;
    const week = Math.round(p.weeklySafe);
    const last = m.cycle.dateOf(Math.max(1, p.lastDay));
    const lastEn = last.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    if (p.fine) return {
      ur: fill(U.home.fine, { left: Math.round(p.leftRs), week }),
      en: `Your food money covers the whole month in ${S.city}. About ${rs(p.leftRs)} is left after food. This week, up to ${rs(week)} is safe to spend on food.` };
    if (p.lastDay < 1) return {
      ur: fill(U.home.under1, { rs: Math.round(p.shortRs) }),
      en: `Your food money does not cover even one day this month. You need about ${rs(p.shortRs)} more.` };
    return {
      ur: fill(U.home.short, { day: last.getDate(), month: U.months[last.getMonth()], days: p.shortDays, rs: Math.round(p.shortRs), week }),
      en: `Your food money lasts until ${lastEn}. That is ${p.shortDays} ${p.shortDays === 1 ? "day" : "days"} short: you need about ${rs(p.shortRs)} more. This week, up to ${rs(week)} is safe to spend on food.` };
  },
  html(ctx) {
    const { S } = ctx;
    return `
      <h1>Mahina chalega?</h1>
      <div class="topbar"><button class="chip-link" style="margin:0" data-go="start" aria-label="Change family, pay or city">${esc(S.city)}, ${S.people} ${S.people === 1 ? "person" : "people"}. Edit</button></div>
      <div id="budget">${budget(ctx)}</div>
      ${heroShell()}
      <button class="btn" id="make-last" style="margin-bottom:12px" data-go="last">Make it last</button>
      <div id="live" class="stagger">${rest(ctx)}</div>
      <section class="card">
        <details><summary>Change the share of pay: <b id="share-val">${Math.round(S.share * 100)}%</b></summary>
          <label class="field gap" for="share"><span>Share of pay for food, bijli and petrol <span class="foot">(an estimate)</span></span></label>
          <input id="share" type="range" min="30" max="70" step="5" value="${Math.round(S.share * 100)}" data-range="share" data-scale="0.01">
        </details>
      </section>`;
  },
  after(ctx) {
    paintHero(ctx);
    syncCta(ctx);
    if (ctx.S.reveal) ctx.set({ reveal: false }); // the long first-time count-up plays once
  },
  act(name, el, ctx) {
    if (name === "raise") { const m = model(ctx.S, ctx.D, ctx.today); ctx.set({ topUp: m.topUp + Math.min(m.plan.shortRs, m.raiseLeft) }); }
    else if (name === "unraise") ctx.set({ topUp: 0 });
    else return;
    this.live(ctx);
    $("budget-title")?.focus({ preventScroll: true }); // the tapped button was redrawn, so keep the focus on the heading
  },
  live(ctx) {
    paintHero(ctx);
    syncCta(ctx);
    $("budget").innerHTML = budget(ctx);
    const live = $("live");
    live.innerHTML = rest(ctx);
    countAll(live);
    $("share-val").textContent = Math.round(ctx.S.share * 100) + "%";
  },
};
