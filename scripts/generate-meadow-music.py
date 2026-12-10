"""Original 32-second G-major loop: mallet melody, plucked chords, bass and soft drums.
No sampled material, music service, or third-party composition. Python stdlib + ffmpeg.
Run from any directory; output is a bundled, offline-capable MP3.
"""
from array import array
from pathlib import Path
import math
import random
import subprocess
import tempfile
import wave

RATE = 24000
SECONDS = 32
track = array("f", [0.0]) * (RATE * SECONDS)
rng = random.Random(2319)

def note(start, length, midi, volume, voice="mallet"):
    frequency = 440 * 2 ** ((midi - 69) / 12)
    for i in range(int(length * RATE)):
        t = i / RATE
        attack = min(1, t / 0.012)
        release = min(1, (length - t) / 0.07)
        phase = 2 * math.pi * frequency * t
        if voice == "bass":
            sample = math.sin(phase) + 0.32 * math.sin(phase * 2)
            envelope = math.exp(-t * 4)
        elif voice == "chord":
            sample = math.sin(phase) + 0.16 * math.sin(phase * 3)
            envelope = math.exp(-t * 3)
        else:
            sample = math.sin(phase) + 0.25 * math.sin(phase * 2) * math.exp(-t * 15)
            envelope = math.exp(-t * 6)
        track[(int(start * RATE) + i) % len(track)] += sample * attack * release * envelope * volume

melodies = [
    [67, 71, 74, 76, 74, 71, 69, -1], [66, 69, 74, 78, 76, 74, 69, -1],
    [64, 67, 71, 74, 71, 67, 66, 64], [64, 67, 72, 76, 74, 72, 67, -1],
    [69, 72, 76, 74, 72, 69, 67, -1], [66, 69, 74, 72, 69, 66, 69, -1],
    [67, 71, 74, 79, 76, 74, 71, 69], [66, 69, 74, 72, 69, 66, 62, -1],
]
chords = [(43, [55, 59, 62]), (38, [54, 57, 62]), (40, [55, 59, 64]), (36, [55, 60, 64]),
          (33, [57, 60, 64]), (38, [54, 57, 62]), (43, [55, 59, 62]), (38, [54, 57, 62])]
for bar in range(16):
    root, harmony = chords[bar % 8]
    for step, pitch in enumerate(melodies[bar % 8]):
        if pitch >= 0:
            note(bar * 2 + step * 0.25, 0.36, pitch, 0.13 if step % 2 == 0 else 0.1)
    for beat in range(4):
        onset = bar * 2 + beat * 0.5
        note(onset, 0.42, root if beat % 2 == 0 else root + 7, 0.13, "bass")
        for pitch in harmony:
            note(onset + 0.25, 0.28, pitch, 0.035, "chord")
        for i in range(int(RATE * 0.12)):
            t = i / RATE
            noise = rng.uniform(-1, 1)
            drum = math.sin(2 * math.pi * (75 * t - 140 * t * t)) * math.exp(-t * 32) * 0.08
            shaker = noise * math.exp(-t * 65) * 0.025 * min(1, t / 0.003)
            track[(int(onset * RATE) + i) % len(track)] += (drum if beat % 2 == 0 else shaker)
        # A gentle off-beat shaker, deliberately quieter than spoken dialogue.
        for i in range(int(RATE * 0.06)):
            t = i / RATE
            track[(int((onset + 0.25) * RATE) + i) % len(track)] += rng.uniform(-1, 1) * math.exp(-t * 90) * 0.018

peak = max(abs(x) for x in track)
pcm = array("h", (int(x / max(peak, 0.01) * 24500) for x in track))
output = Path(__file__).resolve().parents[1] / "public/audio/forest/meadow-dance.mp3"
output.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    wav = Path(tmp) / "meadow.wav"
    with wave.open(str(wav), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(pcm.tobytes())
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav),
                    "-codec:a", "libmp3lame", "-b:a", "96k", str(output)], check=True)
print(f"Generated {output.name}: {output.stat().st_size} bytes, {SECONDS}s, 120 BPM")
