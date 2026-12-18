# Link previews (WhatsApp, X, Facebook) need full web addresses in the share tags, and the real address is only known
# once the site is online. Run this once with that address, and again if it changes.
# Usage: python -I tools/set_site_url.py https://your-name.github.io/samajhdar/
import re, sys

site = sys.argv[1].rstrip("/") + "/"
if not site.startswith("https://"):
    sys.exit("The site address must start with https://")
for path, app in (("index.html", ""), ("app/index.html", "app/")):
    s = open(path, encoding="utf-8").read()
    s, n1 = re.subn(r'(property="og:url" content=")[^"]*', lambda m: m.group(1) + site + app, s)
    s, n2 = re.subn(r'(property="og:image" content=")[^"]*', lambda m: m.group(1) + site + "og.png", s)
    if n1 != 1 or n2 != 1:
        sys.exit(f"{path}: expected one og:url and one og:image tag, found {n1} and {n2}")
    open(path, "w", encoding="utf-8").write(s)
    print("updated", path)
