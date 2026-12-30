"""Assemble Making of Sugar Push Episode 4 in Broadcast Mode (-16 LUFS EBU R128).

Combines:
- 4 editorial cards (01_intro, 06_engine_room, 07_copilot_take, 08_outro)
- 4 live Playwright screencasts (02_world_leap, 03_hero_and_ui, 04_filter_timeline, 05_youtube_trailer)
- Dedicated mobile-legible 1280x720 YouTube thumbnail PNG export (-thumbnail.png)
- WebP poster (-poster.webp)
- Micro edge fades (15ms in / 30ms out) on every speech clip
- Broadcast voice mastering + ambient music bed + EBU R128 loudnorm (-16 LUFS)
- Strict Web/iOS encoding: 1280x720, 30 fps, H.264 High@L3.1, yuv420p, -g 60, +faststart, AAC 48 kHz Stereo
- 4 subtitle tracks (.de.vtt, .en.vtt, .pl.vtt, .fr.vtt)
"""
import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import wave

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep4")
MUSIC_SRC = os.environ.get("MUSIC_WAV", os.path.join(BASE, "sugarpush-ambient-bed.wav"))
if not os.path.exists(MUSIC_SRC):
    fallback = "videos/making-of-sugarpush-ep3/sugarpush-ambient-bed.wav"
    if os.path.exists(fallback):
        MUSIC_SRC = fallback
    else:
        env = {**os.environ, "OUT_DIR": BASE}
        subprocess.check_call([sys.executable, "scripts/video/making-of-sugarpush/make_music.py"], env=env)

LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_PREFIX = os.path.join(BASE, f"sugarpush-making-of-ep4-v1-{LANG}")
CARD_DIR = os.path.join(BASE, f"cards-{LANG}")
CLIP_DIR = os.path.join(BASE, f"clips-{LANG}")
meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))

LIVE_IDS = {"02_world_leap", "03_hero_and_ui", "04_filter_timeline", "05_youtube_trailer"}

LEAD_IN = 0.65
GAP = 0.65
OUTRO_TAIL = 2.20

BROADCAST_VOICE_FILTER = (
    "highpass=f=85,"
    "equalizer=f=160:t=q:w=1.2:g=2.5,"
    "equalizer=f=380:t=q:w=1.5:g=-2.0,"
    "equalizer=f=3200:t=q:w=1.4:g=3.0,"
    "equalizer=f=9000:t=q:w=1.0:g=1.5,"
    "lowpass=f=15000,"
    "acompressor=threshold=-20dB:ratio=3.5:attack=10:release=120:makeup=4dB,"
    "alimiter=limit=0.92:attack=5:release=50"
)

segments = meta["segments"]
seg_windows = []
cursor = 0.0
for i, s in enumerate(segments):
    start_pad = LEAD_IN if i == 0 else GAP / 2.0
    end_pad = OUTRO_TAIL if i == len(segments) - 1 else GAP / 2.0
    dur = float(s["duration"])
    win_start = cursor
    speech_start = cursor + start_pad
    speech_end = speech_start + dur
    win_end = speech_end + end_pad
    seg_windows.append(
        {
            **s,
            "duration": dur,
            "win_start": win_start,
            "win_end": win_end,
            "win_dur": win_end - win_start,
            "speech_start": speech_start,
            "speech_end": speech_end,
        }
    )
    cursor = win_end

TOTAL_DUR = cursor
print(f"[{LANG}] Total duration (1.0x natural): {TOTAL_DUR:.2f}s ({TOTAL_DUR/60:.2f} min)", flush=True)
for w in seg_windows:
    mm, ss = divmod(int(w["win_start"]), 60)
    print(
        f"[{LANG}] CHAPTER {mm}:{ss:02d} ({w['win_start']:6.2f}s) -> {w['id']} "
        f"(speech {w['duration']:.2f}s, win {w['win_dur']:.2f}s)",
        flush=True,
    )

SR = 48000
N = int(math.ceil(TOTAL_DUR * SR))
voice_L = [0.0] * N
voice_R = [0.0] * N
bcast_dir = os.path.join(BASE, f"bcast-{LANG}")
os.makedirs(bcast_dir, exist_ok=True)


def load_bcast(path, sid):
    out_wav = os.path.join(bcast_dir, f"{sid}.bcast.wav")
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            path,
            "-af",
            BROADCAST_VOICE_FILTER,
            "-ac",
            "1",
            "-ar",
            str(SR),
            "-sample_fmt",
            "s16",
            out_wav,
        ]
    )
    with wave.open(out_wav, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    samples = [x / 32768.0 for x in struct.unpack(f"<{len(frames)//2}h", frames)]
    # Micro edge fades (15ms in, 30ms out) to prevent any abrupt click
    fi = min(len(samples), int(SR * 0.015))
    fo = min(len(samples), int(SR * 0.030))
    for k in range(fi):
        samples[k] *= k / fi
    for k in range(fo):
        samples[-(k + 1)] *= k / fo
    return samples


for w in seg_windows:
    i0 = int(w["speech_start"] * SR)
    samples = load_bcast(w["wav"], w["id"])
    for k, s in enumerate(samples):
        if i0 + k < N:
            voice_L[i0 + k] += s * 0.92
            voice_R[i0 + k] += s * 0.92

with wave.open(MUSIC_SRC, "rb") as wf:
    raw_m = wf.readframes(wf.getnframes())
m_samples = struct.unpack(f"<{len(raw_m)//2}h", raw_m)
m_L, m_R = m_samples[0::2], m_samples[1::2]
m_len = len(m_L)


def music_gain(t):
    if t < 0.45:
        return 0.20 * (t / 0.45)
    if t < 2.2:
        return 0.18
    if t < 3.2:
        u = (t - 2.2) / 1.0
        return 0.18 + (0.055 - 0.18) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < seg_windows[-1]["speech_end"]:
        return 0.055
    if t < seg_windows[-1]["speech_end"] + 0.6:
        u = (t - seg_windows[-1]["speech_end"]) / 0.6
        return 0.055 + (0.20 - 0.055) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < TOTAL_DUR - 1.8:
        return 0.20
    u = max(0.0, min(1.0, (TOTAL_DUR - t) / 1.8))
    return 0.20 * (0.5 - 0.5 * math.cos(math.pi * u))


raw_mix = os.path.join(BASE, f"mix_raw_{LANG}.wav")
with wave.open(raw_mix, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    buf = bytearray()
    for i in range(N):
        t = i / SR
        mg = music_gain(t)
        mi = i % m_len
        l = max(-0.98, min(0.98, voice_L[i] + (m_L[mi] / 32768.0) * mg))
        r = max(-0.98, min(0.98, voice_R[i] + (m_R[mi] / 32768.0) * mg))
        buf.extend(struct.pack("<hh", int(l * 32767), int(r * 32767)))
        if len(buf) >= 65536:
            wf.writeframes(buf)
            buf.clear()
    if buf:
        wf.writeframes(buf)

final_mix = os.path.join(BASE, f"mix_broadcast_{LANG}.wav")
subprocess.check_call(
    [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        raw_mix,
        "-af",
        "loudnorm=I=-16:TP=-1.5:LRA=7",
        "-ar",
        str(SR),
        "-ac",
        "2",
        "-sample_fmt",
        "s16",
        final_mix,
    ]
)


def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def split_sentences(text):
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    return parts if parts else [text.strip()]


for sub_lang in ("de", "en", "pl", "fr"):
    vtt_path = f"{OUT_PREFIX}.{sub_lang}.vtt"
    lines = ["WEBVTT", ""]
    idx = 1
    for w in seg_windows:
        st, en = w["speech_start"], w["speech_end"]
        sents = split_sentences(w[sub_lang])
        total_chars = sum(len(x) for x in sents) or 1
        cur = st
        for sent in sents:
            sd = (en - st) * (len(sent) / total_chars)
            lines += [str(idx), f"{fmt_vtt(cur)} --> {fmt_vtt(cur + sd)}", sent, ""]
            cur += sd
            idx += 1
    with open(vtt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"[{LANG}] Wrote {vtt_path} ({idx - 1} cues)", flush=True)

poster_path = f"{OUT_PREFIX}-poster.webp"
subprocess.check_call(
    [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        os.path.join(CARD_DIR, "01_intro.png"),
        "-c:v",
        "libwebp",
        "-quality",
        "88",
        poster_path,
    ]
)
print(f"[{LANG}] Wrote {poster_path}", flush=True)

thumb_src = os.path.join(CARD_DIR, "youtube_thumbnail.png")
thumb_dst = f"{OUT_PREFIX}-thumbnail.png"
if os.path.exists(thumb_src):
    shutil.copy2(thumb_src, thumb_dst)
    print(f"[{LANG}] Wrote {thumb_dst} ({os.path.getsize(thumb_dst)/1024:.1f} KB)", flush=True)

seg_dir = os.path.join(BASE, f"segs_{LANG}")
os.makedirs(seg_dir, exist_ok=True)
concat_list = []

for w in seg_windows:
    sid, dur = w["id"], w["win_dur"]
    out_seg = os.path.join(seg_dir, f"{sid}.mp4")
    if sid in LIVE_IDS:
        src = os.path.join(CLIP_DIR, f"{sid}.mp4")
        assert os.path.exists(src), f"Missing live screencast clip: {src}"
        clip_dur = float(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    src,
                ]
            )
            .decode()
            .strip()
        )
        # Pad last frame gently if clip is slightly shorter than win_dur
        if clip_dur + 0.05 < dur:
            pad_s = dur - clip_dur + 0.2
            vf = f"scale=1280:720,fps=30,tpad=stop_mode=clone:stop_duration={pad_s:.3f},format=yuv420p"
        else:
            vf = "scale=1280:720,fps=30,format=yuv420p"
        subprocess.check_call(
            [
                "ffmpeg",
                "-y",
                "-v",
                "warning",
                "-i",
                src,
                "-t",
                f"{dur:.3f}",
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-crf",
                "20",
                "-an",
                out_seg,
            ]
        )
    else:
        src = os.path.join(CARD_DIR, f"{sid}.png")
        assert os.path.exists(src), f"Missing editorial card: {src}"
        subprocess.check_call(
            [
                "ffmpeg",
                "-y",
                "-v",
                "warning",
                "-loop",
                "1",
                "-t",
                f"{dur:.3f}",
                "-i",
                src,
                "-vf",
                "scale=1280:720,fps=30,format=yuv420p",
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-crf",
                "20",
                "-an",
                out_seg,
            ]
        )
    concat_list.append(out_seg)

concat_txt = os.path.join(seg_dir, "concat.txt")
with open(concat_txt, "w", encoding="utf-8") as f:
    for p in concat_list:
        f.write(f"file '{os.path.abspath(p)}'\n")

raw_video = os.path.join(BASE, f"video_only_{LANG}.mp4")
subprocess.check_call(
    ["ffmpeg", "-y", "-v", "warning", "-f", "concat", "-safe", "0", "-i", concat_txt, "-c", "copy", raw_video]
)

final_mp4 = f"{OUT_PREFIX}.mp4"
subprocess.check_call(
    [
        "ffmpeg",
        "-y",
        "-v",
        "warning",
        "-i",
        raw_video,
        "-i",
        final_mix,
        "-c:v",
        "libx264",
        "-profile:v",
        "high",
        "-level",
        "3.1",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "23",
        "-g",
        "60",
        "-keyint_min",
        "60",
        "-sc_threshold",
        "0",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-shortest",
        final_mp4,
    ]
)
size_mb = os.path.getsize(final_mp4) / (1024 * 1024)
print(f"[{LANG}] DONE -> {final_mp4} ({TOTAL_DUR:.2f}s / {TOTAL_DUR/60:.2f} min / {size_mb:.2f} MB)", flush=True)
