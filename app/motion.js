// Motion helpers. Movement only happens when the phone has not asked for reduced motion:
// that is the class "motion" on <html>. Fades are always allowed.
const query = matchMedia("(prefers-reduced-motion: no-preference)");

export function initMotion() {
  const set = () => document.documentElement.classList.toggle("motion", query.matches);
  set();
  query.addEventListener("change", set);
}
export const motionOn = () => document.documentElement.classList.contains("motion");

// ---- numbers that count to their value ----
// What each number last showed, by key, so a number that changes on the same screen
// rolls from where it was. Cleared when a screen opens, so it counts up from 0 on arrival.
const shown = new Map();
const running = new Map();
export const resetNumbers = () => shown.clear();

const ease = t => 1 - Math.pow(1 - t, 3);

// The text a number shows. Used for the markup and for every frame, so the last frame is exact.
export function fmtNum(v, { prefix = "", suffix = "", dec = 0 } = {}) {
  const n = Number(v).toLocaleString("en-PK", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return prefix + n + suffix;
}
const opts = el => ({ prefix: el.dataset.prefix || "", suffix: el.dataset.suffix || "", dec: +(el.dataset.dec || 0) });

// A number for the page. The digits are hidden from screen readers and the final value is
// spoken from a visually hidden copy, so nobody hears every frame of the count.
export function count(key, to, o = {}) {
  const final = fmtNum(to, o);
  const a = (n, v) => v ? ` data-${n}="${v}"` : "";
  return `<span class="count" data-count data-key="${key}" data-to="${to}"${a("prefix", o.prefix)}${a("suffix", o.suffix)}${a("dec", o.dec)} aria-hidden="true">${final}</span><span class="sr">${final}</span>`;
}

export function setNumber(el, to, ms = 700) {
  const key = el.dataset.key || el.id;
  cancelAnimationFrame(running.get(key));
  const from = shown.get(key) ?? 0;
  shown.set(key, to);
  const o = opts(el);
  if (!motionOn() || from === to) { el.textContent = fmtNum(to, o); return; }
  el.textContent = fmtNum(from, o); // no flash of the final value before the first frame
  const t0 = performance.now();
  const frame = now => {
    const p = Math.min(1, (now - t0) / ms);
    if (p < 1) { el.textContent = fmtNum(from + (to - from) * ease(p), o); running.set(key, requestAnimationFrame(frame)); }
    else el.textContent = fmtNum(to, o); // always end on the exact value
  };
  running.set(key, requestAnimationFrame(frame));
}
// Change a number that is already on the page: roll the digits and keep the spoken copy in step.
export function updateCount(key, to, ms = 500) {
  const el = document.querySelector(`[data-count][data-key="${key}"]`);
  if (!el) return;
  el.dataset.to = to;
  const sr = el.nextElementSibling;
  if (sr && sr.classList.contains("sr")) sr.textContent = fmtNum(to, opts(el));
  setNumber(el, to, ms);
}
// Show plain text in a number's place (like "All month") and stop any count that is still running,
// otherwise its last frame would write a date over the words.
export function setText(el, text) {
  const key = el.dataset.key || el.id;
  cancelAnimationFrame(running.get(key));
  shown.delete(key);
  el.textContent = text;
}
export const countAll = (root, ms) => root.querySelectorAll("[data-count]").forEach(el => setNumber(el, +el.dataset.to, ms));

// ---- entrance when a screen opens: its blocks rise in one after another ----
export function enter(main) {
  const nodes = [...main.children].flatMap(c => c.classList.contains("stagger") ? [...c.children] : [c]);
  nodes.forEach((n, i) => { n.style.setProperty("--i", Math.min(i, 7)); n.classList.add("rise"); });
  setTimeout(() => nodes.forEach(n => { n.classList.remove("rise"); n.style.removeProperty("--i"); }), 800);
}

// Run something once the browser has painted the start state, so a CSS transition has something to move from.
export const afterPaint = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
