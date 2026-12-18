// The month as a calendar: each day is a dot. Days the food money covers fill green; the rest stay grey.
// Days that a swap or a price change flips get a mark of their own (a ring or a dashed outline),
// so the change shows by shape as well as colour. Cells are updated in place, so they ripple.
import { afterPaint } from "./motion.js";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];

// cycle comes from cycleOf() in model.js: the money period, which starts on the pay day.
export function gridHTML({ start, days, todayN, dateOf }) {
  const first = (start.getDay() + 6) % 7; // Monday first
  const head = DOW.map(d => `<span class="dow">${d}</span>`).join("");
  const blanks = "<span></span>".repeat(first);
  const cells = Array.from({ length: days }, (_, i) =>
    `<span class="day${i + 1 === todayN ? " today" : ""}" data-d="${i + 1}" style="--d:${i}"><b>${dateOf(i + 1).getDate()}</b></span>`).join("");
  return `<div class="cal in" aria-hidden="true">${head}${blanks}${cells}</div>`;
}

// covered and base are in days (may be fractional). base is the month as Home shows it, for comparing.
export function paintGrid(root, { covered, base, days }, sweep = false) {
  const lastFull = Math.floor(covered), lastBase = Math.floor(base);
  root.style.setProperty("--step", sweep ? "22ms" : "14ms");
  const apply = () => root.querySelectorAll(".day").forEach(el => {
    const d = +el.dataset.d;
    const on = d <= lastFull;
    el.classList.toggle("on", on);
    el.classList.toggle("part", !on && d === lastFull + 1 && covered - lastFull >= 0.25 && covered < days);
    el.classList.toggle("gain", on && d > lastBase);
    el.classList.toggle("lost", !on && d <= lastBase);
    // the change ripples out from where the money now ends; a first paint sweeps left to right
    el.style.setProperty("--k", sweep ? d : Math.min(12, Math.abs(d - lastFull)));
  });
  if (sweep) afterPaint(apply); else apply();
}

export const ordinal = n => n + (["th", "st", "nd", "rd"][(n % 100 >= 11 && n % 100 <= 13) ? 0 : (n % 10 < 4 ? n % 10 : 0)]);
