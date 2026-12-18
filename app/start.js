// Start: four short questions, one at a time. Who is at home, pay, city, and (optional) bijli and petrol.
import { esc, icon, rs } from "./ui.js";
import { vehicleBlock } from "./vehicle.js";
import { afterPaint } from "./motion.js";
import { payDayOf } from "./model.js";
import { ordinal } from "./monthgrid.js";

const FAMILY = [
  ["family", "Family", 6, null], ["couple", "Couple", 2, 0],
  ["alone", "Living alone", 1, 0], ["students", "Students sharing", 3, 0],
];
const DIETS = [["default", "Everything"], ["vegetarian", "No meat"], ["vegan", "No meat, eggs or dairy"]];
// The cities most people pick are chips; the others sit in one dropdown, so the step is one quick tap for most.
const COMMON_CITIES = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Peshawar"];
const STEPS = [
  { name: "Family", title: "Who is at home?", lead: "Samajhdar shows the day your family's food money runs out, from your city's prices. Four quick questions." },
  { name: "Pay", title: "What does the household earn a month?", lead: "Everyone's pay together. This stays on your phone." },
  { name: "City", title: "Which city do you shop in?", lead: "Prices come from your city's market list." },
  { name: "Extras", title: "Anything to set aside first?", lead: "Bijli and petrol come out of the same money. You can skip this." },
];

let step = 0;     // the question on screen
let shownStep = 0; // the question the progress bar last showed, so it can move
let slide = null;  // "fwd" or "back" for the next draw only, so taps on a question never re-animate it

function body(ctx) {
  const { S, D } = ctx;
  if (step === 0) {
    const fam = FAMILY.map(([id, name]) =>
      `<button class="chip" data-family="${id}" aria-pressed="${S.family === id}">${name}</button>`).join("");
    const kidOpts = ['<option value="">Not sure</option>']
      .concat(Array.from({ length: S.people + 1 }, (_, i) => `<option value="${i}"${S.kids === i ? " selected" : ""}>${i}</option>`)).join("");
    const diets = DIETS.map(([id, name]) =>
      `<button class="chip" data-set="diet" data-val="${id}" aria-pressed="${S.diet === id}">${name}</button>`).join("");
    const f = D.family.types.find(t => t.id === "infant").formula;
    return `<section class="card">
        <div class="chips" role="group" aria-label="Family type" style="margin-top:0">${fam}</div>
        <div class="row gap"><span class="grow">People at home</span>
          <div class="step">
            <button aria-label="Fewer people" data-step="people" data-d="-1" data-min="1" data-max="15">${icon("minus")}</button>
            <span class="val num" aria-live="polite">${S.people}</span>
            <button aria-label="More people" data-step="people" data-d="1" data-min="1" data-max="15">${icon("plus")}</button>
          </div></div>
        <label class="field">How many are under 18?
          <select data-bind="kids" data-kind="kids" data-quiet>${kidOpts}</select></label>
        <details class="gap"><summary>More options</summary>
          <h3>What does the family eat?</h3><div class="chips" role="group" aria-label="Diet">${diets}</div>
          <label class="check gap"><input type="checkbox" data-bind="formula" data-kind="bool" ${S.formula ? "checked" : ""}>
            <span>A baby under 1 drinks formula (adds about ${rs((f.rs_a_month_range[0] + f.rs_a_month_range[1]) / 2)} a month, rough)</span></label>
        </details></section>`;
  }
  if (step === 1) {
    const presets = D.share.pay_presets.map(p =>
      `<button class="chip" data-set="pay" data-val="${p.rs_month}" data-num aria-pressed="${S.pay === p.rs_month}">${esc(p.label)} ${rs(p.rs_month)}</button>`).join("");
    const payDays = Array.from({ length: 28 }, (_, i) =>
      `<option value="${i + 1}"${payDayOf(S) === i + 1 ? " selected" : ""}>${i === 0 ? "1st (the calendar month)" : ordinal(i + 1)}</option>`).join("");
    return `<section class="card">
        <label class="field">Rs a month
          <input type="number" inputmode="numeric" min="1000" step="500" id="pay-in" value="${S.pay}" data-onchange="pay"></label>
        <div class="chips">${presets}</div>
        <label class="field gap">Which day does the pay come in?
          <select data-bind="payDay" data-kind="num" data-quiet>${payDays}</select></label>
        <p class="foot">The month is counted from this day. The 1st means the calendar month.</p>
        <p class="error bad" id="err" role="alert" hidden></p></section>`;
  }
  if (step === 2) {
    const chip = c => `<button class="chip" data-act="city" data-id="${c}" aria-pressed="${c === S.city}">${c}</button>`;
    const others = D.food.cities.filter(c => !COMMON_CITIES.includes(c)).sort();
    const opts = others.map(c => `<option value="${c}"${c === S.city ? " selected" : ""}>${c}</option>`).join("");
    return `<section class="card"><div class="chips" role="group" aria-label="City" style="margin-top:0">${COMMON_CITIES.map(chip).join("")}</div>
        <label class="field gap">Another city
          <select data-onchange="othercity"><option value="" disabled${others.includes(S.city) ? "" : " selected"}>Choose a city</option>${opts}</select></label></section>`;
  }
  return `<section class="card">
      <label class="field">Last bijli bill, Rs
        <input type="number" inputmode="numeric" min="0" step="100" value="${S.bijli == null ? "" : Math.round(S.bijli)}" placeholder="Skip to add later" data-bind="bijli" data-kind="num-or-null" data-quiet></label>
      <details class="gap"${S.vehicle ? " open" : ""}><summary>Add petrol</summary>${vehicleBlock(S)}</details></section>`;
}

export default {
  enter() { step = 0; shownStep = 0; slide = null; },

  html(ctx) {
    const dir = slide; slide = null;
    const t = STEPS[step];
    const last = step === STEPS.length - 1;
    const bars = STEPS.map((s, i) =>
      `<button data-act="jump" data-to="${i}" aria-label="Step ${i + 1} of ${STEPS.length}: ${s.name}"${i === step ? ' aria-current="step"' : ""}>
        <i class="${i <= shownStep ? "done" : ""}"></i></button>`).join("");
    return `
      <div class="prog">${bars}</div>
      <div class="stepbody${dir ? " step-" + dir : ""}">
        <h1>${t.title}</h1>
        <p class="lead">${t.lead}</p>
        ${body(ctx)}
        <div class="navrow${step ? " two" : ""}">
          ${step ? '<button class="btn alt" data-act="back">Back</button>' : ""}
          <button class="btn" data-act="next">${last ? "Show my month" : "Next"}</button></div>
        <p class="foot gap">Free, no sign-up. Figures are estimates to plan with. Nothing you type leaves your phone.</p>
      </div>`;
  },

  // the progress bar fills to the current question after the new one is on screen
  after() {
    afterPaint(() => {
      document.querySelectorAll(".prog i").forEach((el, i) => el.classList.toggle("done", i <= step));
      shownStep = step;
    });
  },

  // The type buttons are shortcuts. "Living alone" and "Couple" set the number, because the words are the number.
  // "Family" and "Students" keep any number (2 or more) the person already chose, and their under-18 answer,
  // unless it came from Alone or Couple. Otherwise a family of 4 would be pushed back to 6.
  onFamily(id, ctx) {
    const [, , preset, presetKids] = FAMILY.find(x => x[0] === id);
    const { people, kids, family } = ctx.S;
    const wordsGiveNumber = id === "alone" || id === "couple";
    const keep = !wordsGiveNumber && people >= 2 && family !== "alone" && family !== "couple";
    // a "0 under 18" that the old type set is not the person's answer, so it does not carry over
    const prev = FAMILY.find(x => x[0] === family);
    const kidsAreTheirs = !prev || prev[3] === null;
    ctx.set({ family: id, people: keep ? people : preset, kids: keep && kidsAreTheirs && presetKids !== 0 ? kids : presetKids });
  },

  act(name, el, ctx) {
    const go = (to, dir) => { step = to; slide = dir; ctx.refresh(); window.scrollTo(0, 0); };
    if (name === "pay") {
      const v = +el.value;
      ctx.set({ pay: v });
      // keep the preset chips honest without redrawing the form under the finger
      document.querySelectorAll('[data-set="pay"]').forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.val === v)));
    } else if (name === "city") {
      ctx.set({ city: el.dataset.id }); ctx.refresh();
    } else if (name === "othercity") {
      if (!el.value) return;
      ctx.set({ city: el.value }); ctx.refresh();
    } else if (name === "back") {
      go(step - 1, "back");
    } else if (name === "next" || name === "jump") {
      const to = name === "next" ? step + 1 : +el.dataset.to;
      if (to === step) return;
      if (step === 1 && to > 1 && !this.payOk(ctx)) return;
      if (to >= STEPS.length) return this.finish(ctx);
      go(to, to > step ? "fwd" : "back");
    }
  },

  // The pay field is read at the tap, in case the tap came before the field's own change event.
  payOk(ctx) {
    const input = document.getElementById("pay-in");
    if (input) ctx.set({ pay: +input.value });
    if (ctx.S.pay >= 1000) return true;
    const err = document.getElementById("err");
    err.textContent = "Please enter the household's monthly pay (at least Rs 1,000).";
    err.hidden = false;
    input.focus();
    return false;
  },

  finish(ctx) {
    // someone who jumped past the pay question with a bad pay goes back to it
    if (!(ctx.S.pay >= 1000)) { step = 1; slide = "back"; ctx.refresh(); return; }
    ctx.set({ done: true, reveal: true });
    ctx.go("home");
  },
};
