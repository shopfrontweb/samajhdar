// Closing screen: what Pakistan gains if families get smarter with money. Every figure carries its source,
// a strength label, and is never added to another figure (they overlap and measure different things).
import { esc, icon } from "./ui.js";
import { listenBtn } from "./suniye.js";

const t = (o, lang) => (o && (o[lang] || o.en)) || "";

export default {
  say(key, { D }, U) {
    const c = D.upside.app_copy;
    return {
      ur: [U.upside.title, ...U.upside.lines, U.upside.footer].join("۔ ").replace(/۔۔/g, "۔"),
      en: [c.title.en, ...c.lines.map(l => l.en), c.footer.en].join(" "),
      file: "upside" };
  },
  html({ S, D }) {
    const u = D.upside, lang = S.lang;
    const figs = Object.fromEntries(u.figures.map(f => [f.id, f]));
    const strong = f => f.strength === "solid" ? `<span class="pill good">${icon("check")}Solid</span>` : `<span class="pill warn">${icon("alert")}Rough</span>`;
    return `
      <div class="topbar"><button class="back" data-go="bachao">${icon("back")}Bachao</button></div>
      <h1>${esc(t(u.app_copy.title, lang))}</h1>
      <div class="seg" role="group" aria-label="Language">
        <button data-set="lang" data-val="en" aria-pressed="${lang === "en"}">English</button>
        <button data-set="lang" data-val="ru" aria-pressed="${lang === "ru"}">Roman Urdu</button></div>
      ${listenBtn("upside")}
      <section class="card">${u.app_copy.lines.map(l => `<p>${esc(t(l, lang))}</p>`).join("")}
        <p class="foot">${esc(t(u.app_copy.footer, lang))}</p></section>
      <section class="card"><h2>The figures</h2>
        <p class="sub">${esc(t(u.not_found, lang))}</p>
        <div class="rows">${u.figures.map(f => `<div class="rowblock" style="padding:12px 0"><div class="row" style="align-items:flex-start"><div class="grow">
          <h3>${esc(t(f.topic, lang))}</h3><p style="margin:0">${esc(t(f.text, lang))}</p></div>${strong(f)}</div>
          <p class="src">${esc(f.strength_why)} Source: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a>${f.date ? `, ${esc(f.date)}` : ""}.</p></div>`).join("")}</div>
        <p class="foot">${u.rules.slice(2).map(esc).join(" ")}</p></section>
      <section class="card"><h2>What could change</h2><div class="rows">${u.opportunities.map(o => `<div class="row" style="align-items:flex-start;padding:12px 0"><p style="margin:0">${esc(t(o.text, lang))}</p></div>`).join("")}</div></section>`;
  },
};
