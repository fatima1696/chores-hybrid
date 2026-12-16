import argparse, json, os, wave
import numpy as np

SR = 44100

def write_wav(path, stereo):
    stereo = np.clip(stereo, -0.98, 0.98)
    pcm = (stereo * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

def stereo_from_mono(m, spread=0.0):
    return np.stack([m * (1.0 - spread), m * (1.0 + spread)], axis=1)

def synth_ambient_pad(duration):
    n = int((duration + 0.5) * SR)
    t = np.linspace(0, duration + 0.5, n, endpoint=False)
    freqs = [146.83, 220.0, 261.63, 329.63]
    sig = np.zeros(n)
    for i, f in enumerate(freqs):
        lfo = 0.72 + 0.28 * np.sin(2 * np.pi * (0.08 + i * 0.03) * t + i)
        sig += np.sin(2 * np.pi * f * t) * lfo * (0.22 / (1 + i * 0.25))
    fade_in = np.minimum(1.0, t / 1.4)
    fade_out = np.minimum(1.0, (duration + 0.5 - t) / 2.0)
    sig *= fade_in * np.maximum(0.0, fade_out)
    return stereo_from_mono(sig * 0.55)

def synth_whoosh(dur=0.38, f0=210, f1=840):
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.5
    phase = 2 * np.pi * (f0 * t + 0.5 * (f1 - f0) * (t ** 2) / dur)
    noise = np.random.default_rng(42).normal(0, 0.14, n)
    sig = (0.45 * np.sin(phase) + noise) * env
    return stereo_from_mono(sig * 0.7)

def synth_pop():
    dur = 0.16
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.exp(-26 * t)
    sig = np.sin(2 * np.pi * (640 + 520 * t / dur) * t) * env
    return stereo_from_mono(sig * 0.7)

def synth_chime():
    dur = 0.82
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.exp(-4.2 * t)
    sig = (np.sin(2 * np.pi * 587.33 * t) + 0.65 * np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1174.66 * t)) * env * 0.28
    return stereo_from_mono(sig)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["en", "es"], default="en")
    args = ap.parse_args()

    cap_path = f"captions_{args.lang}.json"
    with open(cap_path, "r", encoding="utf-8") as f:
        cap = json.load(f)
    dur = float(cap.get("duration", 88.0))

    sfx_dir = os.path.join("audio", "sfx")
    os.makedirs(sfx_dir, exist_ok=True)
    write_wav(os.path.join(sfx_dir, "ambient_pad.wav"), synth_ambient_pad(dur))
    write_wav(os.path.join(sfx_dir, "whoosh_in.wav"), synth_whoosh(0.38, 210, 840))
    write_wav(os.path.join(sfx_dir, "whip_pan.wav"), synth_whoosh(0.24, 340, 1180))
    write_wav(os.path.join(sfx_dir, "pop_ui.wav"), synth_pop())
    write_wav(os.path.join(sfx_dir, "neural_chime.wav"), synth_chime())

    # 23 evenly spaced editorial transition cues (subtle -16 dB)
    files = ["whoosh_in.wav", "neural_chime.wav", "pop_ui.wav", "neural_chime.wav", "whoosh_in.wav", "neural_chime.wav", "whip_pan.wav", "pop_ui.wav", "whoosh_in.wav", "pop_ui.wav", "whip_pan.wav", "whoosh_in.wav", "whip_pan.wav", "pop_ui.wav", "neural_chime.wav", "pop_ui.wav", "whip_pan.wav", "neural_chime.wav", "whip_pan.wav", "neural_chime.wav", "pop_ui.wav", "whoosh_in.wav", "pop_ui.wav"]
    cues = [{"time": round((i / len(files)) * dur + 0.08, 3), "file": files[i]} for i in range(len(files))]

    manifest_path = os.path.join(sfx_dir, f"sfx_manifest_{args.lang}.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"duration": dur, "cues": cues}, f, indent=2)
    print(f"[sfx] Generated WAV stems + {len(cues)} cues -> {manifest_path}")

if __name__ == "__main__":
    main()
