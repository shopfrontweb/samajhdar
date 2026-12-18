# Samajhdar: Mahina chalega?

Works out a Pakistani family's month from their city's prices and shows the day the food money runs out.

- `index.html`: forwards straight to the app and carries the link-preview tags (WhatsApp and others read these, they do not run the forward). `og.png` is the preview picture.
- `launch.html`: the earlier launch page (a film frame and a button to the app). Nothing links to it. Use it again by renaming it to `index.html`.
- `app/`: the web app. Plain HTML, CSS and JavaScript, no build step, no backend, no AI calls. Answers stay in the phone's `localStorage`.
- `data/`: every price and figure the app reads, each with its source and date (see the note at the top of each file).

## Run it

The app loads `data/*.json`, so it must be served, not opened by double-click.

```powershell
python -m http.server 8000
```

Then open http://localhost:8000/ (it forwards to the app). Any static host works (GitHub Pages, Vercel).

## Link preview and the site address

When the link is shared, WhatsApp shows `og.png` with the title and a line of text. Those tags need full web addresses, which are only known once the site is online, so run this once with the real address (and again if it changes):

```powershell
python -I tools\set_site_url.py https://your-name.github.io/samajhdar/
```

`tools/make_og.py` draws `og.png` again if the picture should change. On a laptop-sized screen (1240 px and wider) the app stays phone-width in the middle with a short pitch panel beside it; on a phone that panel is hidden.

## How the month is worked out

`app/calc.js` and `app/bijli-calc.js` hold all the maths and have no page code. The formula behind the Home number is printed on the Home screen under "How this is worked out". The basket reproduces the data pack's Rs 5,431 per person, Rs 5,994 per adult and Rs 4,796 per child for Lahore, and the bijli bills reproduce the pack's preset homes.

### Pay day

Start asks which day of the month the pay comes in (`S.payDay`, 1 to 28, default 1). `cycleOf()` in `model.js` turns that into the money period: from the latest pay day up to the day before the next one, 28 to 31 days. Pay day 1 is exactly the calendar month, so nothing changes for anyone who leaves it. Every screen shows real dates from `cycle.dateOf(n)` instead of "day n of the month", so a pay day of the 15th can honestly say "lasts until 2 Jan", and the Make it last calendar starts on the right weekday and marks today. The rupee maths is unchanged: a pay period is treated as one month's money and one month's food, and days are counted from the pay day as if the whole pay arrived then. Bijli stays billed by the calendar month.

### The budget heading, "raise my budget"

`monthPlan` in `calc.js` returns `needAll` (food + bijli + petrol) and `shortRs`, the one number every screen uses for "your budget is Rs X short". It is rounded up to the next rupee, and it counts bijli and petrol even when they alone are more than the money set aside. Home shows it as a heading at the top. The button "Raise my budget by Rs X" does not change the share-of-pay slider; it saves `S.topUp` (rupees added to the month's budget), and "Undo" sets it back to 0. It is a button on purpose: nothing is raised unless the person taps it. A raise can never take the budget above the whole pay (`raiseOf` and `raiseRoom` in `model.js`; every screen reads the limited figure, never `S.topUp` directly), so a family earning less than it needs is never told the month is fine. If the pay itself is smaller than food + bijli + petrol, the heading says so instead of pretending a raise fixes it.

### Your own food ration

In Bazaar every basket line has an "Amount a month" box next to the price box, saved in `S.qty` (the same way edited prices are saved in `S.prices`). Clearing a box goes back to the typical amount, which comes from the 2018-19 household survey (HIES) and the family's adults and children. "Other food you buy, Rs a month" (`S.otherFood`) covers food that is not on the list. `household()` in `calc.js` uses both and keeps `typicalQty` and `marketUnitRs` so other screens can compare. Make it last then adds two kinds of idea, only when the family typed something: "cut X back to the typical amount" and "pay the market price for X". Ration ideas are shown on screen only (Suniye does not read them).

### More ways to make it last

`app/stretch.js` (no page code) works out three extra levers shown on Make it last: meat-free days a week (meat swapped kilo for kilo with half masoor, half chana), driving less (only if a vehicle is set) and the free bijli tips together (only if the bijli bill came from the appliance estimate). They are saved as `S.meatFree`, `S.driveLess` and `S.bijliTips`. Swaps that change the same food (`touches` in `last.js`) cannot be tried together; picking meat-free days turns the meat swaps off.

## Fonts

`fonts/` holds Inter, Newsreader and Noto Nastaliq Urdu (all SIL Open Font License, text in `fonts/LICENSES.txt`). The app and the launch page load them from there, so nothing is fetched from a font service. The Urdu font is only downloaded by a phone when Urdu text is shown.

## Dropdowns

`app/dropdown.js` replaces the phone's own pop-up list with a sheet that slides up from the bottom and matches the app. The real `<select>` stays underneath, so the saved answers and the rest of the code are unchanged.

## Suniye (the listen button)

Each tap tries three things in order:

1. A recorded file, if `app/audio/index.json` lists it. 32 files are there now: `scam-<card id>` (the question), `scam-<card id>-answer`, `law-<law id>`, `helplines` and `upside`. They were made on 18 Dec 2026 with Microsoft's online voice `ur-PK-UzmaNeural` (`ur-PK-AsadNeural` is the male one), from the text in `data/urdu-script.json`. Home, Bijli and Make it last read numbers that change with the family, so they cannot be pre-recorded and always use a voice.
2. The phone's own Urdu voice, reading the Urdu-script text in `data/urdu-script.json`.
3. An English voice reading the English text, with a note saying so.

The Urdu script was written by Claude from the Roman Urdu in the data pack. A native Urdu speaker should read `data/urdu-script.json` before the app is shown to the public. If a line changes, the recorded files must be made again or they will say the old words. To make them again (needs Python and an internet connection; only the Urdu sentences are sent to Microsoft):

```powershell
python -m venv edge-venv
edge-venv\Scripts\pip install edge-tts
python -I tools\build_texts.py . texts.json
edge-venv\Scripts\python -I tools\make_audio.py texts.json app\audio ur-PK-UzmaNeural
```

`tools/build_texts.py` builds each text the same way the `say()` function of each screen does (checked word for word on 18 Dec). If a `say()` function changes, change it there too.

## Not built yet

- Nothing is recorded in a human voice; the audio is synthetic.
- The launch film.
