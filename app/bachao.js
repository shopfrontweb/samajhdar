// Bachao: Scam ya Sach? cards, helplines, and Kagaz Samjho (common laws in plain words).
import { esc, icon } from "./ui.js";
import { count, countAll, resetNumbers } from "./motion.js";
import { listenBtn, spellUr, spellEn, stop } from "./suniye.js";

// the deck lives for as long as the page is open
let deck = null, at = 0, score = 0, picked = null, results = [];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const t = (o, lang) => (o && (o[lang] || o.en)) || "";
const tel = n => "tel:" + n.replace(/[^0-9+]/g, "");

function shareLink(text) {
  return "https://wa.me/?text=" + encodeURIComponent(text);
}
const siteUrl = () => location.origin + location.pathname.replace(/app\/?(index\.html)?$/, "");

function scamCard(ctx) {
  const { S, D } = ctx;
  const cards = D.scams.cards;
  if (!deck) { deck = shuffle(cards); at = 0; score = 0; picked = null; results = []; }
  if (at >= deck.length) {
    const text = `I got ${score} of ${deck.length} on Scam ya Sach? in Samajhdar. Try it: ${siteUrl()}`;
    return `<h2>You got ${count("score", score)} of ${deck.length}</h2>
      <p class="sub">${score >= deck.length - 2 ? "Sharp eyes. Share it so your family can try." : "Now you know the signs. Share it so your family knows them too."}</p>
      <a class="btn gap" href="${shareLink(text)}" target="_blank" rel="noopener">${icon("share", "")} Share on WhatsApp</a>
      <button class="btn alt gap" data-act="again">Play again</button>`;
  }
  const c = deck[at];
  const msg = S.lang === "ru" ? c.message_roman_urdu : c.message_en;
  let answer = "";
  if (picked) {
    const isScam = c.answer === "scam";
    const right = picked === c.answer;
    answer = `<div class="answer ${isScam ? "scam" : "real"}" role="status">
      <p style="margin:0"><span class="pill ${isScam ? "bad" : "good"}">${icon(isScam ? "cross" : "check")}${isScam ? "This is a scam" : "This one is genuine (sach)"}</span>
        <span class="sub"> You said ${right ? "right" : "wrong"}.</span></p>
      <ul>${c.signs.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
      <p class="gap"><b>What to do:</b> ${esc(c.what_to_do)}</p>
      <p class="src">Source: ${esc(c.source)}</p></div>
      <button class="btn gap" data-act="next">${at === deck.length - 1 ? "See my score" : "Next card"}</button>`;
  }
  const dots = deck.map((_, i) => `<i class="${results[i] === true ? "ok" : results[i] === false ? "miss" : i === at ? "now" : ""}"></i>`).join("");
  return `<p class="sub num" style="margin:0">Card ${at + 1} of ${deck.length}. Score ${score}.</p>
    <div class="dots" aria-hidden="true">${dots}</div>
    <div class="sms"><div class="from">From: ${esc(c.sender)}</div><p style="margin:0">${esc(msg)}</p></div>
    ${listenBtn("scam")}
    <p class="example" style="margin:0 0 8px">Example message written for this app</p>
    ${picked ? "" : `<div class="two"><button class="btn" style="background:var(--red);color:#fff" data-act="pick" data-id="scam">Scam</button>
      <button class="btn" data-act="pick" data-id="real">Sach</button></div>`}
    ${answer}`;
}

function law(l, lang) {
  const list = arr => `<ul>${arr.map(x => `<li>${esc(t(x, lang))}</li>`).join("")}</ul>`;
  return `<details class="rowblock"><summary>${esc(t(l.title, lang))}</summary>
    ${listenBtn("law:" + l.id)}
    <p class="sub">${esc(t(l.who, lang))}</p>
    <h3>The rule</h3>${list(l.rule)}
    <h3>How people lose money</h3><p>${esc(t(l.mistake, lang))}</p>
    <h3>Red flags</h3>${list(l.red_flags)}
    <h3>What to do</h3>${list(l.what_to_do)}
    <p class="src">${esc(t(l.disclaimer, lang))}</p></details>`;
}

export default {
  say(key, { D }, U) {
    if (key === "scam") {
      const c = deck[at];
      const u = U.scam[c.id];
      if (!picked) return {
        ur: `${U.ui.msgIntro} ${u.msg} ${U.ui.ask}`,
        en: `A message came from ${c.sender}. It says: ${c.message_en} Is this a scam, or genuine?`,
        file: `scam-${c.id}` };
      return {
        ur: `${u.msg} ${u.ans}`,
        en: `${c.message_en} ${c.answer === "scam" ? "This is a scam." : "This one is genuine."} ${c.signs.join(". ")}. What to do: ${c.what_to_do}`,
        file: `scam-${c.id}-answer` };
    }
    if (key === "helplines") {
      const hl = D.helplines.helplines;
      return {
        ur: `${U.helplines.intro} ${hl.map(h => U.helplines.names[h.name] + (h.number ? "، " + spellUr(h.number) : "")).join("۔ ")}۔`,
        en: `Helplines. ${hl.map(h => h.name + (h.number ? ", " + spellEn(h.number) : ", by email")).join(". ")}.`,
        file: "helplines" };
    }
    if (key.startsWith("law:")) {
      const id = key.slice(4);
      const l = D.laws.laws.find(x => x.id === id), u = U.laws[id], lb = U.lawlabels;
      return {
        ur: `${u.title}۔ ${lb.rule}: ${u.rule.join(" ")} ${lb.mistake}: ${u.mistake} ${lb.todo}: ${u.todo.join(" ")}`,
        en: `${l.title.en}. The rule: ${l.rule.map(r => r.en).join(" ")} The common mistake: ${l.mistake.en} What to do: ${l.what_to_do.map(r => r.en).join(" ")}`,
        file: `law-${id}` };
    }
  },
  html(ctx) {
    const { S, D } = ctx;
    const lang = S.lang;
    const helpRow = h => `<div class="row"><div class="grow"><h3>${esc(h.name)}</h3>
        <span class="sub">${esc([h.note || h.also, h.source && "Source: " + h.source].filter(Boolean).map(x => x.replace(/\.$/, "")).join(". "))}.</span></div>
        ${h.number ? `<a class="chip" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:inherit" href="${tel(h.number)}">${icon("phone")}${esc(h.number)}</a>`
      : `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="mailto:${esc(h.email)}">Email</a>`}</div>`;
    const all = D.helplines.helplines;
    // helplines already listed above are not repeated
    const listed = new Set(D.helplines.helplines.map(h => h.number).filter(Boolean));
    const aid = D.legal.contacts.filter(c => !listed.has(c.number)).map(c => `<div class="row"><div class="grow"><h3>${esc(c.name)}</h3><span class="sub">${esc(c.how)}. ${esc(c.where || "")}</span></div>
        ${c.number ? `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="${tel(c.number)}">${esc(c.number)}</a>` : ""}</div>`).join("");
    return `
      <h1>Bachao</h1>
      <p class="lead">Scams and unfair charges take money out of the month before it ends. Learn the signs, and who to call.</p>
      <div class="seg" role="group" aria-label="Language">
        <button data-set="lang" data-val="en" aria-pressed="${lang === "en"}">English</button>
        <button data-set="lang" data-val="ru" aria-pressed="${lang === "ru"}">Roman Urdu</button></div>
      <section class="card"><h2>Scam ya Sach?</h2><div id="scam">${scamCard(ctx)}</div></section>
      <section class="card"><h2>Helplines</h2>${listenBtn("helplines")}<div class="rows">${all.slice(0, 3).map(helpRow).join("")}</div>
        <details><summary>${all.length - 3} more helplines</summary><div class="rows">${all.slice(3).map(helpRow).join("")}</div></details></section>
      <section class="card"><h2>Kagaz Samjho</h2>
        <p class="sub">${esc(t(D.laws.disclaimer, lang))}</p>
        <div class="rows">${D.laws.laws.map(l => law(l, lang)).join("")}</div></section>
      <section class="card"><h2>Free legal help</h2><div class="rows">${aid}</div>
        <p class="foot">${esc(D.legal.not_found)}</p></section>
      <button class="btn alt" data-go="upside">If Pakistan gets smarter with money</button>`;
  },
  act(name, el, ctx) {
    stop(); // the card is changing, so what is being read is out of date
    const c = deck && deck[at];
    if (name === "pick" && !picked) { picked = el.dataset.id; results[at] = picked === c.answer; if (picked === c.answer) score++; }
    else if (name === "next") { at++; picked = null; }
    else if (name === "again") { deck = null; }
    const box = document.getElementById("scam");
    box.innerHTML = scamCard(ctx);
    // a new card slides in and its message drops in; an answer arrives with a stamp. Taps that change nothing stay still.
    const play = (el, cls, ms) => { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
    if (name === "next" || name === "again") { resetNumbers(); play(box, "card-in", 700); countAll(box, 900); }
    else if (name === "pick") play(box, "answer-in", 700);
    if (name === "pick") document.getElementById("scam").scrollIntoView({ block: "nearest" });
  },
};
