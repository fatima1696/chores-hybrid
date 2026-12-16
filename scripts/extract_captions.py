import argparse, json, os, subprocess
from faster_whisper import WhisperModel

def get_duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ], text=True).strip()
    return float(out)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["en", "es"], default="en")
    ap.add_argument("--model", default="base")
    args = ap.parse_args()

    audio_path = os.path.join("audio", f"voiceover_{args.lang}.mp3")
    out_path = f"captions_{args.lang}.json"
    duration = get_duration(audio_path)

    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio_path, language=args.lang, word_timestamps=True, vad_filter=True)

    all_words = []
    for seg in segments:
        for w in (seg.words or []):
            txt = (w.word or "").strip()
            if txt:
                all_words.append({"text": txt, "start": round(float(w.start), 3), "end": round(float(w.end), 3)})

    phrases = []
    buf = []
    for w in all_words:
        buf.append(w)
        joined = " ".join(x["text"] for x in buf)
        ends_punct = w["text"][-1:] in ".,!?;:—"
        if len(buf) >= 4 or len(joined) >= 28 or ends_punct:
            phrases.append({
                "start": buf[0]["start"],
                "end": buf[-1]["end"],
                "text": joined,
                "words": buf,
            })
            buf = []
    if buf:
        phrases.append({
            "start": buf[0]["start"],
            "end": buf[-1]["end"],
            "text": " ".join(x["text"] for x in buf),
            "words": buf,
        })

    payload = {"language": args.lang, "duration": round(duration, 4), "phrases": phrases}
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
    print(f"[captions] Wrote {out_path}: {len(phrases)} phrases, {duration:.2f}s")

if __name__ == "__main__":
    main()
