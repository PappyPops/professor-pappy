"""Records Professor Pappy's voice lines with the free, offline Piper voice.

Usage (from the repo root):
  node scripts/voice-lines.mjs > /tmp/lines.json
  python3 scripts/voice.py /tmp/lines.json --voice-dir /path/to/voices [--voice en_US-john-medium]

Writes public/voice/<key>.ogg (Opus, small) and public/voice/manifest.json.
Only new lines are recorded; switching --voice re-records everything.
Lines are spoken with the name fixes in src/lib/lines.js pronounce() (Selah = SAY-lah).
"""
import argparse, json, os, subprocess, sys, tempfile, wave, re
import warnings

warnings.filterwarnings("ignore", category=DeprecationWarning)
from piper import PiperVoice, SynthesisConfig  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("lines")
ap.add_argument("--voice", default="en_US-john-medium")
ap.add_argument("--voice-dir", default=os.path.expanduser("~/voices"))
ap.add_argument("--out", default="public/voice")
ap.add_argument("--pace", type=float, default=1.02, help=">1 is slower, friendlier")
a = ap.parse_args()

def pronounce(t: str) -> str:
    return re.sub(r"\bSelah\b", "Say-lah", t)

os.makedirs(a.out, exist_ok=True)
man_path = os.path.join(a.out, "manifest.json")
manifest = {"voice": a.voice, "keys": []}
if os.path.exists(man_path):
    old = json.load(open(man_path))
    if old.get("voice") == a.voice:
        manifest = old

lines = json.load(open(a.lines))
wanted = {l["key"] for l in lines}
have = set(manifest["keys"]) & wanted
todo = [l for l in lines if l["key"] not in have or not os.path.exists(os.path.join(a.out, l["key"] + ".ogg"))]

voice = PiperVoice.load(os.path.join(a.voice_dir, a.voice + ".onnx"))
cfg = SynthesisConfig(length_scale=a.pace, noise_scale=0.6, noise_w_scale=0.8, sentence_silence=0.25)

with tempfile.TemporaryDirectory() as tmp:
    for n, l in enumerate(todo, 1):
        wav = os.path.join(tmp, "x.wav")
        with wave.open(wav, "wb") as w:
            voice.synthesize_wav(l.get("say") or pronounce(l["text"]), w, syn_config=cfg)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "apad=pad_dur=0.15",
             "-c:a", "libopus", "-b:a", "28k", "-application", "voip",
             os.path.join(a.out, l["key"] + ".ogg")],
            check=True,
        )
        have.add(l["key"])
        if n % 50 == 0:
            print(f"  recorded {n}/{len(todo)}", file=sys.stderr)

# drop recordings no longer used
for f in os.listdir(a.out):
    if f.endswith(".ogg") and f[:-4] not in wanted:
        os.remove(os.path.join(a.out, f))

manifest = {"voice": a.voice, "keys": sorted(have & wanted)}
json.dump(manifest, open(man_path, "w"))
print(f"voice {a.voice}: {len(todo)} new, {len(manifest['keys'])} total")
