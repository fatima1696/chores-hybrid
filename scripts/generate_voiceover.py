import argparse, asyncio, json, os
import edge_tts

async def synth(lang):
    out_path = os.path.join("audio", f"voiceover_{lang}.mp3")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 10000:
        print(f"[tts] Using existing {out_path}")
        return
    with open("config/scripts.json", "r", encoding="utf-8") as f:
        cfg = json.load(f)[lang]
    os.makedirs("audio", exist_ok=True)
    comm = edge_tts.Communicate(
        cfg["text"],
        voice=cfg["voice"],
        rate=cfg.get("rate", "+0%"),
        pitch=cfg.get("pitch", "+0Hz"),
    )
    await comm.save(out_path)
    print(f"[tts] Generated {out_path} ({cfg['voice']})")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["en", "es"], default="en")
    args = ap.parse_args()
    asyncio.run(synth(args.lang))
