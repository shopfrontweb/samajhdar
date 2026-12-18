// Suniye: the listen button. When it is tapped, the app tries, in this order:
//   1. a recorded file in app/audio/ (named in audio/index.json), the same on every phone;
//   2. the phone's own Urdu voice, reading the Urdu-script text from data/urdu-script.json;
//   3. an English voice reading the English text, with a short note saying so.
// Nothing leaves the phone: the voices are the phone's own and there is no server call.
import { icon } from "./ui.js";

export const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
// "0800-55055" -> "0، 8، 0، 0، 5، 5، 0، 5، 5": phone numbers are read one digit at a time
export const spellUr = n => String(n).replace(/\D/g, "").split("").join("، ");
export const spellEn = n => String(n).replace(/\D/g, "").split("").join(" ");

const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
let U = null;            // the Urdu-script text
let files = new Set();   // recorded files that exist
let loading = null;
let run = 0;             // changes whenever speech starts or stops, so a sentence from an old run never carries on
let playing = null;      // { key, audio }

// Loaded when the app opens, so the tap itself can start speaking straight away (some phones only allow that).
export function preload() {
  if (loading) return loading;
  synth?.getVoices(); // starts the voice list loading
  loading = Promise.all([
    fetch("../data/urdu-script.json").then(r => { if (!r.ok) throw new Error("urdu-script.json: " + r.status); return r.json(); }),
    fetch("audio/index.json").then(r => (r.ok ? r.json() : { files: [] })),
  ]).then(([u, f]) => { U = u; files = new Set(f.files); })
    .catch(err => { loading = null; console.error("Suniye could not load its text:", err); });
  return loading;
}

const norm = l => l.replace("_", "-").toLowerCase();
const urduVoice = () => {
  const v = synth.getVoices();
  return v.find(x => norm(x.lang) === "ur-pk") || v.find(x => norm(x.lang).startsWith("ur"));
};
const englishVoice = () => {
  const v = synth.getVoices();
  for (const l of ["en-pk", "en-in", "en-gb", "en-us"]) { const hit = v.find(x => norm(x.lang) === l); if (hit) return hit; }
  return v.find(x => norm(x.lang).startsWith("en"));
};

// The button, its note and its caption. Screens put this where the listen button belongs.
export const listenBtn = key => !synth ? "" :
  `<div class="listen-box" data-key="${key}"><button type="button" class="listen" data-listen="${key}" aria-pressed="false">
      <span class="li">${icon("speaker")}</span><span class="lt">Suniye</span></button>
    <span class="listen-note" role="status"></span>
    <p class="listen-cap" aria-hidden="true" hidden></p></div>`;

const boxOf = key => document.querySelector(`.listen-box[data-key="${CSS.escape(key)}"]`);

// All buttons on the page show whether they are the one playing. Call after a screen is drawn.
export function refresh() {
  document.querySelectorAll("[data-listen]").forEach(b => {
    const on = !!playing && b.dataset.listen === playing.key;
    b.classList.toggle("playing", on);
    b.setAttribute("aria-pressed", String(on));
    b.querySelector(".lt").textContent = on ? "Rokiye" : "Suniye";
    b.querySelector(".li").innerHTML = icon(on ? "stop" : "speaker");
  });
}

function note(key, text) { const b = boxOf(key); if (b) b.querySelector(".listen-note").textContent = text; }
function caption(key, text, urdu) {
  const b = boxOf(key); if (!b) return;
  const c = b.querySelector(".listen-cap");
  c.hidden = !text;
  c.textContent = text || "";
  c.classList.toggle("ur", !!urdu);
  c.lang = urdu ? "ur" : "en";
  c.dir = urdu ? "rtl" : "ltr";
  c.style.animation = "none"; void c.offsetWidth; c.style.animation = ""; // each sentence fades in
}

export function stop() {
  run++;
  synth?.cancel();
  if (playing?.audio) playing.audio.pause();
  const was = playing; playing = null;
  if (was) { caption(was.key, ""); note(was.key, ""); }
  refresh();
}
function finish(id) { if (id !== run) return; const was = playing; playing = null; if (was) caption(was.key, ""); refresh(); }
function fail(id, key, msg) { if (id !== run) return; synth?.cancel(); playing = null; caption(key, ""); note(key, msg); refresh(); }

// Short pieces, so that no phone stops in the middle of a long line, and so the caption follows the voice.
function chunks(text) {
  // split after each full stop, question mark or exclamation mark, but keep the mark: the voice uses it for its tone
  const bits = text.split(/(۔|؟|!|\?|\.(?=\s|$))\s*/);
  const parts = [];
  for (let i = 0; i < bits.length; i += 2) { const t = (bits[i] + (bits[i + 1] || "")).trim(); if (t) parts.push(t); }
  const out = [];
  for (const p of parts) {
    if (out.length && out[out.length - 1].length < 28) out[out.length - 1] += " " + p; else out.push(p);
  }
  return out;
}

function viaVoice(id, key, script) {
  if (!synth) return fail(id, key, "This phone cannot read aloud.");
  const ur = script.ur ? urduVoice() : null;
  const voice = ur || englishVoice();
  const text = ur ? script.ur : script.en;
  const isUr = !!ur;
  note(key, !ur && script.ur ? "No Urdu voice on this phone, so this is read in English." : "");
  if (synth.speaking || synth.pending) synth.cancel(); // a cancel right before speak() can make Chrome drop the new sentence
  synth.resume(); // clears a stuck "paused" state that leaves some phones silent
  const parts = chunks(text);
  let i = 0, started = false;
  // some phones accept the request and then never speak: say so rather than leaving the button stuck
  const guard = setTimeout(() => { if (!started) fail(id, key, "This phone could not read it aloud."); }, 8000);
  const next = () => {
    if (id !== run) return;
    if (i >= parts.length) { clearTimeout(guard); finish(id); return; }
    const part = parts[i++];
    const u = new SpeechSynthesisUtterance(part);
    u.lang = voice ? voice.lang : (isUr ? "ur-PK" : "en-GB");
    if (voice) u.voice = voice;
    u.rate = 0.92;
    u.onstart = () => { started = true; if (id === run) caption(key, part, isUr); };
    // an engine that "finishes" at once without ever starting is not speaking (no audio device, no usable voice)
    const t0 = performance.now();
    u.onend = () => { if (!started && performance.now() - t0 < 250) { clearTimeout(guard); fail(id, key, "This device did not play any sound. Try the phone's own browser, or turn the volume up."); return; } next(); };
    u.onerror = e => { if (e.error === "interrupted" || e.error === "canceled") return; clearTimeout(guard); fail(id, key, "This phone could not read it aloud."); };
    synth.speak(u);
  };
  next();
}

function begin(key, screen, ctx) {
  const script = screen.say && screen.say(key, ctx, U);
  if (!script) return;
  const id = ++run;
  playing = { key };
  refresh();
  if (script.file && files.has(script.file)) {
    const a = new Audio(`audio/${script.file}.mp3`);
    playing.audio = a;
    a.onended = () => finish(id);
    a.onerror = () => { if (id === run) viaVoice(id, key, script); };
    a.play().catch(() => { if (id === run) viaVoice(id, key, script); });
    return;
  }
  viaVoice(id, key, script);
}

export function toggle(key, screen, ctx) {
  if (playing && playing.key === key) { stop(); return; }
  stop();
  if (U) { begin(key, screen, ctx); return; }
  note(key, "Getting ready…");
  preload().then(() => { if (U) { note(key, ""); begin(key, screen, ctx); } else note(key, "Suniye could not load its text."); });
}
