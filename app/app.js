// Shell: loads the data, keeps the family's answers on their phone, shows one screen at a time.
import { DEFAULTS } from "./model.js";
import { icon, esc } from "./ui.js";
import { initMotion, resetNumbers, countAll, enter } from "./motion.js";
import { enhance } from "./dropdown.js";
import { preload, toggle, stop, refresh } from "./suniye.js";
import start from "./start.js";
import home from "./home.js";
import last from "./last.js";
import bazaar from "./bazaar.js";
import petrol from "./petrol.js";
import bachao from "./bachao.js";
import bijli from "./bijli.js";
import upside from "./upside.js";

const FILES = {
  food: "food-prices-by-city", qty: "monthly-quantities", extra: "shop-prices-extra", family: "family-types",
  share: "household-and-food-share", wa: "share", petrol: "petrol", petrolHistory: "petrol-history", vehicles: "vehicles",
  changes: "price-changes-national", swaps: "make-it-last-swaps", scams: "scam-cards", helplines: "helplines",
  slabs: "bijli-slabs", appliances: "bijli-appliances", presets: "bijli-presets-and-savings",
  laws: "kagaz-samjho-laws", legal: "legal-aid", upside: "pakistan-upside", raise: "raise-figure",
};
const SCREENS = { start, home, last, bazaar, petrol, bachao, bijli, upside };
const TABS = [["home", "Mahina", "calendar"], ["bazaar", "Bazaar", "basket"], ["petrol", "Petrol", "fuel"], ["bachao", "Bachao", "shield"]];
// Screens that open from a tab keep that tab lit.
const TAB_OF = { last: "home", bijli: "home", upside: "bachao" };
const KEY = "samajhdar.v1";

let S = { ...DEFAULTS };
let D = null;
let lastRoute = null;

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...DEFAULTS }; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: keep going in memory */ } }

const ctx = {
  get S() { return S; }, get D() { return D; }, today: new Date(),
  set(patch) { S = { ...S, ...patch }; save(); },
  refresh() { render(); },
  go(route) { if (location.hash === "#/" + route) render(); else location.hash = "#/" + route; },
};

const routeNow = () => {
  const r = location.hash.replace(/^#\//, "");
  if (!S.done) return "start";
  return SCREENS[r] ? r : "home";
};

function render() {
  const route = routeNow();
  const screen = SCREENS[route];
  const main = document.getElementById("screen");
  const y = window.scrollY;
  const opened = route !== lastRoute; // only opening a screen animates; taps on it just update it
  if (opened) { stop(); resetNumbers(); if (screen.enter) screen.enter(ctx); }
  main.innerHTML = screen.html(ctx);
  enhance(main);
  window.scrollTo(0, opened ? 0 : y);
  lastRoute = route;
  drawTabs(route);
  if (opened) enter(main);
  countAll(main);
  if (screen.after) screen.after(ctx, opened);
  refresh();
  document.title = "Samajhdar: Mahina chalega?";
}

// The tab bar is built once, so its highlight can slide from one tab to the next.
function drawTabs(route) {
  const bar = document.getElementById("tabbar");
  bar.hidden = route === "start";
  if (!bar.firstChild) {
    bar.innerHTML = '<span class="pill-bg" aria-hidden="true"></span>' + TABS.map(([id, name, ic]) =>
      `<a class="tab" href="#/${id}" data-tab="${id}">${icon(ic)}<span>${name}</span></a>`).join("");
  }
  const lit = TAB_OF[route] || route;
  bar.querySelectorAll(".tab").forEach(a => {
    if (a.dataset.tab === lit) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  bar.style.setProperty("--tab", Math.max(0, TABS.findIndex(t => t[0] === lit)));
}

// ---- events: one listener each, screens only add data-* attributes ----
const screenNow = () => SCREENS[routeNow()];

document.addEventListener("click", e => {
  const el = e.target.closest("button, a");
  if (!el) return;
  const d = el.dataset;
  if (d.listen) { toggle(d.listen, screenNow(), ctx); return; }
  if (d.go) { ctx.go(d.go); return; }
  if (d.family) { start.onFamily(d.family, ctx); render(); return; }
  if (d.step) {
    const v = Math.min(+d.max, Math.max(+d.min, S[d.step] + +d.d));
    const patch = { [d.step]: v };
    if (d.step === "people" && S.kids !== null && S.kids > v) patch.kids = v;
    ctx.set({ ...patch, family: null }); render(); return;
  }
  if (d.set) {
    let v = d.num !== undefined ? +d.val : d.val;
    if (d.toggle !== undefined && S[d.set] === v) v = null;
    // a new vehicle starts from its own km per litre, not the last one's
    ctx.set(d.set === "vehicle" ? { vehicle: v, kmpl: null } : { [d.set]: v }); render(); return;
  }
  if (d.act && screenNow().act) { screenNow().act(d.act, el, ctx); return; }
});

document.addEventListener("change", e => {
  const own = e.target.closest("[data-onchange]");
  if (own) { screenNow().act(own.dataset.onchange, own, ctx); return; }
  const el = e.target.closest("[data-bind]");
  if (!el) return;
  const k = el.dataset.bind, kind = el.dataset.kind;
  let v;
  if (kind === "num") v = +el.value;
  else if (kind === "num-or-null") v = el.value === "" ? null : +el.value;
  else if (kind === "kids") v = el.value === "" ? null : +el.value;
  else if (kind === "bool") v = el.checked;
  else v = el.value;
  ctx.set({ [k]: v });
  if (el.dataset.quiet === undefined) render();
});

// sliders update the numbers underneath without replacing the slider you are dragging
document.addEventListener("input", e => {
  const el = e.target.closest("[data-range]");
  if (!el) return;
  stop(); // the numbers are changing, so what is being read is out of date
  ctx.set({ [el.dataset.range]: +el.value * +el.dataset.scale });
  const s = screenNow();
  if (s.live) s.live(ctx);
});

window.addEventListener("hashchange", () => { if (D) render(); });

async function boot() {
  initMotion();
  const main = document.getElementById("screen");
  main.innerHTML = '<p class="sub">Loading prices…</p>';
  try {
    const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
      const r = await fetch(`../data/${f}.json`);
      if (!r.ok) throw new Error(`${f}.json: ${r.status}`);
      return [k, await r.json()];
    }));
    D = Object.fromEntries(entries);
  } catch (err) {
    main.innerHTML = `<section class="card"><h2>The prices did not load</h2><p>${esc(err.message)}</p><p class="sub">Open this page from a web link, not by double-clicking the file.</p></section>`;
    throw err;
  }
  S = load();
  if (!D.food.cities.includes(S.city)) S.city = "Lahore";
  render();
  preload();
}
boot();
