"""Make one MP3 per text with Microsoft's online Urdu voice (edge-tts).
Run with the venv python: make_audio.py <texts.json> <output folder> <voice> [only-key ...]
Only the app's own Urdu sentences are sent. Nothing about the user."""
import asyncio, json, os, sys
import edge_tts

texts_path, outdir, voice, *only = sys.argv[1:]
texts = json.load(open(texts_path, encoding="utf-8"))
os.makedirs(outdir, exist_ok=True)
keys = only or list(texts)

async def one(key, sem):
    path = os.path.join(outdir, key + ".mp3")
    async with sem:
        for attempt in range(1, 4):
            try:
                await edge_tts.Communicate(texts[key], voice, rate="-5%").save(path)
                if os.path.getsize(path) > 2000:
                    return key, os.path.getsize(path), None
                raise RuntimeError("file too small")
            except Exception as e:  # network hiccup: try again
                err = f"{type(e).__name__}: {e}"
                await asyncio.sleep(2 * attempt)
        return key, 0, err

async def main():
    sem = asyncio.Semaphore(3)
    for key, size, err in await asyncio.gather(*(one(k, sem) for k in keys)):
        print(("ok   " if not err else "FAIL ") + key, size, err or "")

asyncio.run(main())
