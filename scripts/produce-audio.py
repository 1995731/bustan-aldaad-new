"""Generate local teaching recordings, once per clip, using the bound ElevenLabs key."""
import argparse
import concurrent.futures
import json
import os
import re
from pathlib import Path
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
VOICE = "o0oG1TnHDWDdKbAeBgCO"  # Mona
MODEL = "eleven_v3"
URL = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_64"


def generate(entry, target, key):
    clip, text = entry
    path = target / f"{clip}.mp3"
    if path.exists():
        return f"{clip}: exists"
    settings = {"stability": 0.54, "similarity_boost": 0.75, "speed": 0.93, "use_speaker_boost": True}
    payload = {"text": text, "model_id": MODEL, "voice_settings": settings}
    url = URL
    if clip.startswith("ask-"):
        url = URL.replace("44100_64", "44100_128")
        payload.update(model_id="eleven_multilingual_v2", language_code="ar",
            previous_text="يَقْرَأُ الطُّلَّابُ بِاللُّغَةِ الْعَرَبِيَّةِ الْفُصْحَى، وَيَنْطِقُونَ الذَّالَ نُطْقًا سَلِيمًا.",
            voice_settings=dict(stability=.5, similarity_boost=.85, speed=.93))
    if clip in {"ask-061", "ask-062", "ask-064", "ask-065", "ask-066"}:
        payload["previous_text"] = "اِسْتَمِعْ إِلَى الْقِصَّةِ، ثُمَّ أَجِبْ عَنِ الْأَسْئِلَةِ بِاللُّغَةِ الْعَرَبِيَّةِ الْفُصْحَى. تَقْرَأُ الْمُعَلِّمَةُ بِوُضُوحٍ."
    body = json.dumps(payload, ensure_ascii=False)
    request = urllib.request.Request(url, data=body.encode(), headers={
        "xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg",
    })
    with urllib.request.urlopen(request, timeout=90) as response:
        audio = response.read()
        if not response.headers.get("Content-Type", "").startswith("audio/") or len(audio) < 1500:
            raise ValueError(f"{clip}: invalid audio response")
    part = path.with_suffix(".part")
    part.write_bytes(audio)
    part.replace(path)
    return f"{clip}: {len(audio)} bytes"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("clips", nargs="*", help="IDs to generate, or all clips if omitted")
    parser.add_argument("--target", type=Path, default=ROOT / "assets/audio/teacher")
    parser.add_argument("--plan", action="store_true")
    args = parser.parse_args()
    entries = json.loads((ROOT / "content/audio-scripts.json").read_text())
    if any(clip.startswith("ask-") for clip in args.clips):
        for name, text in json.loads((ROOT / "content/question-scripts.json").read_text()).items():
            entries[name] = re.sub(r"\s+", " ", text.replace(".،", "،").replace("..", ".").replace("«", "").replace("»", "")).strip()
        # Read punctuation options by name instead of passing bare symbols.
        formal = json.loads((ROOT / "content/question-fusha.json").read_text())
        for name in ("ask-054", "ask-059"):
            entries[name] = formal[name]
        entries.update(json.loads((ROOT / "content/listening-pronunciation.json").read_text()))
    selected = {clip: entries[clip] for clip in args.clips} if args.clips else entries
    if args.plan:
        print(f"{len(selected)} clips, {sum(map(len, selected.values()))} characters")
        return
    key = os.environ["ELEVENLABS_API_KEY"]
    args.target.mkdir(parents=True, exist_ok=True)
    failed = False
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        jobs = {pool.submit(generate, entry, args.target, key): entry[0] for entry in selected.items()}
        for job in concurrent.futures.as_completed(jobs):
            try:
                print(job.result(), flush=True)
            except urllib.error.HTTPError as error:
                detail = json.loads(error.read()).get("detail", {})
                status = detail.get("status", "unknown") if isinstance(detail, dict) else detail
                print(f"{jobs[job]}: HTTP {error.code} ({status})", flush=True)
                failed = True
            except (OSError, ValueError) as error:
                print(f"{jobs[job]}: {error}", flush=True)
                failed = True
    raise SystemExit(int(failed))


if __name__ == "__main__":
    main()
