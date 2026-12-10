# Forest dialogue audio

15 Mandarin speech clips, generated offline from this project's original dialogue by eSpeak NG 1.51 and encoded with FFmpeg. Speaker/pitch varies between the protagonist and six animal species. No voice cloning, paid API, browser TTS dependency, microphone, or runtime network service is used.

These are intelligible synthetic prototype voices, not professional actor recordings. Child/parent listening UAT and real iPhone Safari HTTPS playback remain required; replace these files with licensed studio voices if the synthetic timbre is unsuitable.

Scripts, subtitles, durations and paths: `src/data/dialogue.json`. Reproduce with `python3 scripts/generate-forest-voices.py` after installing eSpeak NG (Mandarin data) and FFmpeg. App builds do not need either tool. eSpeak NG is GPL-3.0-or-later software, https://github.com/espeak-ng/espeak-ng. Its executable/data are not shipped in this application; only synthesized audio from original scripts is distributed. The project grants use and redistribution of these generated original dialogue recordings with this game.


## meadow-dance.mp3

本次为本项目原创生成的 32 秒、120 BPM G 大调背景曲。音色由正弦谐波、包络及带种子的噪声合成，未采样商业音乐；旋律及和声编排见 `scripts/generate-meadow-music.py`。音频为 mono / 24 kHz / 96 kbps MP3。重建：`python3 scripts/generate-meadow-music.py`（需要 Python 3 与 ffmpeg）。运行游戏不需要这些工具，也不请求第三方音频服务。
