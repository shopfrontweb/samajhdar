"""Build the text of each recorded file, the same way the app's say() functions do.
Run: python -I build_texts.py <samajhdar folder> <output json>"""
import json, re, sys

root, out = sys.argv[1], sys.argv[2]
load = lambda p: json.load(open(f"{root}/data/{p}", encoding="utf-8"))
U = load("urdu-script.json")
cards = load("scam-cards.json")["cards"]
laws = load("kagaz-samjho-laws.json")["laws"]
helplines = load("helplines.json")["helplines"]

spell = lambda n: "، ".join(re.sub(r"\D", "", str(n)))
texts = {}

for c in cards:
    u = U["scam"][c["id"]]
    texts[f"scam-{c['id']}"] = f"{U['ui']['msgIntro']} {u['msg']} {U['ui']['ask']}"
    texts[f"scam-{c['id']}-answer"] = f"{u['msg']} {u['ans']}"

for l in laws:
    u, lb = U["laws"][l["id"]], U["lawlabels"]
    texts[f"law-{l['id']}"] = (f"{u['title']}۔ {lb['rule']}: {' '.join(u['rule'])} "
                               f"{lb['mistake']}: {u['mistake']} {lb['todo']}: {' '.join(u['todo'])}")

texts["helplines"] = (U["helplines"]["intro"] + " " +
    "۔ ".join(U["helplines"]["names"][h["name"]] + ("، " + spell(h["number"]) if h.get("number") else "") for h in helplines) + "۔")

up = U["upside"]
texts["upside"] = re.sub("۔۔", "۔", "۔ ".join([up["title"], *up["lines"], up["footer"]]))

bad = [k for k, v in texts.items() if re.search(r"undefined|NaN|\{|\}|null|None", v) or not v.strip()]
if bad: sys.exit(f"bad text in: {bad}")
json.dump(texts, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(texts), "texts;", sum(len(v) for v in texts.values()), "characters")
