#!/usr/bin/env python3
"""Generate English documentary TTS MP3 files (ch00.mp3 .. ch05.mp3).

Usage:
  python3 scripts/generate_tts.py            # auto (edge-tts -> macOS say fallback)
  python3 scripts/generate_tts.py --engine edge
  python3 scripts/generate_tts.py --engine say
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "assets" / "audio"

CHAPTER_SCRIPTS = [
    (
        "ch00",
        "Ladies and gentlemen. Welcome to the 2026 Annual Report of Dong. "
        "Engineered with cutting-edge artificial intelligence, and virtually zero actual substance. "
        "Please scan the code and prepare to roast.",
    ),
    (
        "ch01",
        "Chapter One. Global Mobility Leadership. "
        "Dong successfully completed his internship at BMW—redefining Bavarian automotive synergy, "
        "forging elite alliances, and still taking the subway home.",
    ),
    (
        "ch02",
        "Chapter Two. Bio-Hacking Optimization. "
        "Entering the F45 ecosystem, Dong pushed human physiology to its absolute limits—"
        "for forty-five agonizing minutes of questioning every life choice.",
    ),
    (
        "ch03",
        "Alert. Critical hardware failure detected yesterday at a local PC Bang. "
        "Following an outrageous ID rejection of an oh-three friend, Dong unleashed a furious kinetic strike. "
        "The wall sustained zero damage. His pinky finger, however, did not survive. "
        "Final classification: peak Egen-nam.",
    ),
    (
        "ch04",
        "And... one more thing. Amid all this glorious AI slop, one undeniable milestone awaits. "
        "Joining the Strategy Team at Yulchon. Yes, you already knew this. "
        "Now admire it in three dimensions.",
    ),
    (
        "ch05",
        "Thank you for enduring this over-engineered masterpiece of minimal substance. "
        "Questions, roasts, and medical advice for my pinky are now open.",
    ),
]


def run(cmd: list[str]) -> bool:
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f"  [warn] failed: {' '.join(cmd[:4])}... -> {result.stderr.strip()[:240]}")
        return False
    return True


def gen_with_edge(voice: str, rate: str) -> bool:
    uvx = shutil.which("uvx")
    edge_bin = shutil.which("edge-tts")
    if not uvx and not edge_bin:
        print("[info] neither uvx nor edge-tts found.")
        return False

    print(f"[edge-tts] Generating with voice={voice} rate={rate}...")
    for cid, text in CHAPTER_SCRIPTS:
        out_path = AUDIO_DIR / f"{cid}.mp3"
        if edge_bin:
            cmd = [edge_bin, "--voice", voice, f"--rate={rate}", "--text", text, "--write-media", str(out_path)]
        else:
            cmd = [
                uvx,
                "--from",
                "edge-tts",
                "edge-tts",
                "--voice",
                voice,
                f"--rate={rate}",
                "--text",
                text,
                "--write-media",
                str(out_path),
            ]
        if not run(cmd) or not out_path.exists() or out_path.stat().st_size < 10_000:
            return False
        print(f"  [ok] {out_path.name} ({out_path.stat().st_size // 1024} KB)")
    return True


def gen_with_say(voice: str, rate: str) -> bool:
    say = shutil.which("say")
    ffmpeg = shutil.which("ffmpeg")
    if not say or not ffmpeg:
        print("[error] macOS 'say' or 'ffmpeg' not available.")
        return False

    print(f"[say+ffmpeg] Generating with voice={voice} rate={rate}...")
    af_chain = "highpass=f=60,equalizer=f=120:width_type=o:width=1.2:g=5,aecho=0.8:0.88:28:0.18,loudnorm"
    with tempfile.TemporaryDirectory() as tmp:
        for cid, text in CHAPTER_SCRIPTS:
            aiff_path = Path(tmp) / f"{cid}.aiff"
            out_path = AUDIO_DIR / f"{cid}.mp3"
            if not run([say, "-v", voice, "-r", rate, "-o", str(aiff_path), text]):
                return False
            if not run(
                [
                    ffmpeg,
                    "-y",
                    "-i",
                    str(aiff_path),
                    "-af",
                    af_chain,
                    "-codec:a",
                    "libmp3lame",
                    "-b:a",
                    "128k",
                    str(out_path),
                ]
            ):
                return False
            if not out_path.exists() or out_path.stat().st_size < 10_000:
                return False
            print(f"  [ok] {out_path.name} ({out_path.stat().st_size // 1024} KB)")
    return True


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=["auto", "edge", "say"], default="auto")
    parser.add_argument("--edge-voice", default="en-GB-RyanNeural")
    parser.add_argument("--edge-rate", default="-5%")
    parser.add_argument("--say-voice", default="Daniel")
    parser.add_argument("--say-rate", default="160")
    args = parser.parse_args()

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    ok = False
    if args.engine in ("auto", "edge"):
        ok = gen_with_edge(args.edge_voice, args.edge_rate)
    if not ok and args.engine in ("auto", "say"):
        ok = gen_with_say(args.say_voice, args.say_rate)

    if not ok:
        print("[error] All TTS engines failed.", file=sys.stderr)
        return 1
    print("[done] All 6 chapter audio files ready in assets/audio/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
