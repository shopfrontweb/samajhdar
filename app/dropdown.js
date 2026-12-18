// Dropdown menus that look like the rest of the app: a button in the form, and a sheet that slides up with the choices.
// The real <select> stays on the page (hidden), so every screen keeps reading it as before. Picking a choice
// sets the select and fires its change event, exactly as if the person had used the phone's own menu.
import { esc } from "./ui.js";

const CHEV = '<svg class="dd-chev" viewBox="0 0 12 8" aria-hidden="true" focusable="false"><path d="M1 1.5l5 5 5-5"/></svg>';
const TICK = '<svg class="dd-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

let sheet = null, current = null, typed = "", typedAt = 0;

// the words next to the select ("How many are under 18?"), without the option texts
function labelOf(sel) {
  const label = sel.closest("label");
  if (!label) return sel.getAttribute("aria-label") || "Choose";
  return [...label.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(" ").replace(/\s+/g, " ").trim() || "Choose";
}
const shown = sel => (sel.options[sel.selectedIndex] || {}).text || "";

function paint(sel) {
  const btn = sel._dd;
  btn.innerHTML = `<span class="dd-val">${esc(shown(sel))}</span>${CHEV}`;
  btn.setAttribute("aria-label", `${labelOf(sel)}: ${shown(sel)}`);
}

// Call after the page changes a select's value from code (a change the person made is picked up by itself).
export function syncDropdowns(root = document) { root.querySelectorAll("select[data-dd]").forEach(paint); }

export function enhance(root) {
  root.querySelectorAll("select:not([data-dd])").forEach(sel => {
    sel.dataset.dd = "1";
    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");
    sel.classList.add("dd-native");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dd";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    sel.before(btn); // before the select, so tapping the label text opens the menu
    sel._dd = btn;
    paint(sel);
    btn.addEventListener("click", () => openSheet(sel));
    sel.addEventListener("change", () => paint(sel));
  });
}

function build() {
  const el = document.createElement("div");
  el.className = "dd-scrim";
  el.hidden = true;
  el.innerHTML = `<div class="dd-sheet" role="dialog" aria-modal="true" aria-labelledby="dd-title">
      <div class="dd-grab" aria-hidden="true"></div>
      <div class="dd-head"><b id="dd-title"></b><button type="button" class="dd-close">Close</button></div>
      <div class="dd-list" role="listbox" aria-labelledby="dd-title"></div></div>`;
  document.body.appendChild(el);
  el.addEventListener("click", e => { if (e.target === el || e.target.closest(".dd-close")) closeSheet(); });
  el.addEventListener("click", e => {
    const opt = e.target.closest(".dd-opt");
    if (opt) choose(opt.dataset.i);
  });
  el.addEventListener("keydown", onKey);
  return el;
}

function openSheet(sel) {
  if (!sheet) sheet = build();
  current = sel;
  sheet.querySelector("#dd-title").textContent = labelOf(sel);
  const list = sheet.querySelector(".dd-list");
  list.innerHTML = [...sel.options].map((o, i) => o.disabled ? "" :
    `<button type="button" role="option" class="dd-opt" data-i="${i}" aria-selected="${i === sel.selectedIndex}">${esc(o.text)}${i === sel.selectedIndex ? TICK : ""}</button>`).join("");
  sel._dd.setAttribute("aria-expanded", "true");
  sheet.hidden = false;
  document.documentElement.classList.add("dd-lock");
  // one frame later, so the sheet starts off-screen and slides up
  requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add("on")));
  const first = list.querySelector('[aria-selected="true"]') || list.querySelector(".dd-opt");
  first?.focus({ preventScroll: true });
  first?.scrollIntoView({ block: "center" });
}

function closeSheet() {
  if (!current) return;
  const sel = current; current = null;
  sheet.classList.remove("on");
  document.documentElement.classList.remove("dd-lock");
  sel._dd.setAttribute("aria-expanded", "false");
  sel._dd.focus({ preventScroll: true });
  setTimeout(() => { if (!current) sheet.hidden = true; }, 300);
}

function choose(i) {
  const sel = current;
  if (!sel) return;
  const changed = sel.selectedIndex !== +i;
  sel.selectedIndex = +i;
  paint(sel);
  closeSheet();
  if (changed) sel.dispatchEvent(new Event("change", { bubbles: true }));
}

function onKey(e) {
  const opts = [...sheet.querySelectorAll(".dd-opt")];
  const at = opts.indexOf(document.activeElement);
  const go = i => { const o = opts[Math.max(0, Math.min(opts.length - 1, i))]; o?.focus(); e.preventDefault(); };
  if (e.key === "Escape") { closeSheet(); e.preventDefault(); }
  else if (e.key === "ArrowDown") go(at + 1);
  else if (e.key === "ArrowUp") go(at < 0 ? 0 : at - 1);
  else if (e.key === "Home") go(0);
  else if (e.key === "End") go(opts.length - 1);
  else if (e.key === "Tab") { // keep the focus inside the sheet
    const all = [...sheet.querySelectorAll("button")];
    const i = all.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
    all[(i + all.length) % all.length].focus(); e.preventDefault();
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { // typing a letter jumps to the next choice that starts with it
    const now = Date.now();
    typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
    typedAt = now;
    const from = typed.length === 1 ? at + 1 : at;
    const hit = [...opts.slice(from), ...opts.slice(0, from)].find(o => o.textContent.trim().toLowerCase().startsWith(typed));
    if (hit) { hit.focus(); e.preventDefault(); }
  }
}

window.addEventListener("hashchange", () => { if (current) closeSheet(); });
