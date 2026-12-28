import json, math, os, re, struct, subprocess, sys, wave

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_PREFIX = os.path.join(BASE, f"sugarpush-making-of-v2-{LANG}")
SLIDE_DIR = os.path.join(BASE, f"slides-{LANG}")

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))
clips_meta = {c["name"]: c for c in json.load(open(os.path.join(BASE, f"clips_meta_{LANG}.json"), encoding="utf-8"))}

LEAD_IN = 0.45
GAP = 0.40
OUTRO_TAIL = 2.40

segments = meta["segments"]
seg_windows = []
cursor = 0.0
for i, s in enumerate(segments):
    start_pad = LEAD_IN if i == 0 else GAP / 2.0
    end_pad = OUTRO_TAIL if i == len(segments) - 1 else GAP / 2.0
    win_start = cursor
    speech_start = cursor + start_pad
    speech_end = speech_start + float(s["duration"])
    win_end = speech_end + end_pad
    seg_windows.append({
        "id": s["id"],
        "wav": s["wav"],
        "subtitle_de": s["subtitle_de"],
        "subtitle_en": s["subtitle_en"],
        "win_start": win_start,
        "win_end": win_end,
        "win_dur": win_end - win_start,
        "speech_start": speech_start,
        "speech_end": speech_end,
    })
    cursor = win_end

TOTAL_DUR = cursor
print(f"[{LANG}] Total video duration: {TOTAL_DUR:.2f}s ({TOTAL_DUR/60:.2f} min)", flush=True)

# 1. Build 48kHz stereo voice + ducked ambient music WAV
SR = 48000
N = int(math.ceil(TOTAL_DUR * SR))
voice_L = [0.0] * N
voice_R = [0.0] * N


def load_wav_mono_48k(path):
    tmp = path + ".48k.wav"
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", path,
        "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", tmp
    ])
    with wave.open(tmp, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    return [s / 32768.0 for s in samples]


for w in seg_windows:
    i0 = int(w["speech_start"] * SR)
    samples = load_wav_mono_48k(w["wav"])
    for k, s in enumerate(samples):
        if i0 + k < N:
            voice_L[i0 + k] += s * 0.94
            voice_R[i0 + k] += s * 0.94

with wave.open(os.path.join(BASE, "sugarpush-ambient-bed.wav"), "rb") as wf:
    raw_m = wf.readframes(wf.getnframes())
m_samples = struct.unpack(f"<{len(raw_m)//2}h", raw_m)
m_L = m_samples[0::2]
m_R = m_samples[1::2]
m_len = len(m_L)


def music_gain(t):
    if t < 0.35:
        return 0.24 * (t / 0.35)
    if t < 3.6:
        return 0.22
    if t < 4.6:
        u = (t - 3.6) / 1.0
        return 0.22 + (0.065 - 0.22) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < seg_windows[-1]["speech_end"]:
        return 0.065
    if t < seg_windows[-1]["speech_end"] + 0.6:
        u = (t - seg_windows[-1]["speech_end"]) / 0.6
        return 0.065 + (0.24 - 0.065) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < TOTAL_DUR - 1.8:
        return 0.24
    u = max(0.0, min(1.0, (TOTAL_DUR - t) / 1.8))
    return 0.24 * (0.5 - 0.5 * math.cos(math.pi * u))


mix_wav = os.path.join(BASE, f"final_mix_{LANG}.wav")
with wave.open(mix_wav, "wb") as wf:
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
print(f"[{LANG}] Wrote {mix_wav}", flush=True)


# 2. Subtitles (.de.vtt & .en.vtt)
def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def split_sentences(text):
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    return parts if parts else [text.strip()]


def write_vtt(path, field):
    lines = ["WEBVTT", ""]
    cue_idx = 1
    for w in seg_windows:
        st, en = w["speech_start"], w["speech_end"]
        dur = en - st
        sents = split_sentences(w[field])
        total_chars = sum(len(s) for s in sents) or 1
        cur = st
        for sent in sents:
            sd = dur * (len(sent) / total_chars)
            lines.append(str(cue_idx))
            lines.append(f"{fmt_vtt(cur)} --> {fmt_vtt(cur + sd)}")
            lines.append(sent)
            lines.append("")
            cur += sd
            cue_idx += 1
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"[{LANG}] Wrote {path} ({cue_idx - 1} cues)", flush=True)


write_vtt(f"{OUT_PREFIX}.de.vtt", "subtitle_de")
write_vtt(f"{OUT_PREFIX}.en.vtt", "subtitle_en")

# 3. WebP poster from intro.png (Frame 0)
poster_path = f"{OUT_PREFIX}-poster.webp"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "error", "-i", os.path.join(SLIDE_DIR, "intro.png"),
    "-c:v", "libwebp", "-quality", "88", poster_path
])
print(f"[{LANG}] Wrote {poster_path}", flush=True)

# 4. Normalize each segment to exact window duration 1280x720 30fps
VISUAL_MAP = {
    "01_intro": ("img", os.path.join(SLIDE_DIR, "intro.png")),
    "02_origin_spa": ("img", os.path.join(SLIDE_DIR, "slide_origin.png")),
    "03_data_leap": ("img", os.path.join(SLIDE_DIR, "slide_data_growth.png")),
    "04_worldmap_live": ("clip", clips_meta["04_worldmap_live"]),
    "05_v5_four_languages": ("img", os.path.join(SLIDE_DIR, "slide_v5_i18n.png")),
    "06_fr_pl_live": ("clip", clips_meta["06_fr_pl_live"]),
    "07_seo_split": ("img", os.path.join(SLIDE_DIR, "slide_seo.png")),
    "08_pros_and_cities": ("clip", clips_meta["08_pros_and_cities"]),
    "09_regressions_honest": ("img", os.path.join(SLIDE_DIR, "slide_regressions.png")),
    "10_usps_brief": ("clip", clips_meta["10_usps_brief"]),
    "11_honest_opinion": ("img", os.path.join(SLIDE_DIR, "slide_opinion.png")),
    "12_outro": ("img", os.path.join(SLIDE_DIR, "outro.png")),
}

seg_dir = os.path.join(BASE, f"norm_segs_{LANG}")
os.makedirs(seg_dir, exist_ok=True)
concat_list = []

for w in seg_windows:
    sid = w["id"]
    dur = w["win_dur"]
    kind, src = VISUAL_MAP[sid]
    out_seg = os.path.join(seg_dir, f"{sid}.mp4")
    if kind == "img":
        cmd = [
            "ffmpeg", "-y", "-v", "warning",
            "-loop", "1", "-t", f"{dur:.3f}", "-i", src,
            "-vf", "scale=1280:720,fps=30,format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-an",
            out_seg,
        ]
    else:
        raw_p = src["rawPath"]
        raw_dur = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", raw_p,
        ]).decode().strip())
        trim_s = max(0.0, raw_dur - float(src["recordedSec"]))
        cmd = [
            "ffmpeg", "-y", "-v", "warning",
            "-i", raw_p,
            "-vf", f"trim=start={trim_s:.3f}:duration={dur:.3f},setpts=PTS-STARTPTS,scale=1280:720,fps=30,tpad=stop_mode=clone:stop_duration=5,format=yuv420p",
            "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-an",
            out_seg,
        ]
    subprocess.check_call(cmd)
    concat_list.append(out_seg)
    print(f"[{LANG}] Normalized {sid} ({dur:.2f}s)", flush=True)

concat_txt = os.path.join(seg_dir, "concat.txt")
with open(concat_txt, "w", encoding="utf-8") as f:
    for p in concat_list:
        f.write(f"file '{os.path.abspath(p)}'\n")

raw_video = os.path.join(BASE, f"video_only_{LANG}.mp4")
subprocess.check_call([
    "ffmpeg", "-y", "-v", "warning",
    "-f", "concat", "-safe", "0", "-i", concat_txt,
    "-c", "copy", raw_video,
])

# 5. Final Web/iOS compliant encode (H.264 High @ L3.1, yuv420p, -g 60, +faststart, AAC 48kHz 128k)
final_mp4 = f"{OUT_PREFIX}.mp4"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "warning",
    "-i", raw_video, "-i", mix_wav,
    "-c:v", "libx264", "-profile:v", "high", "-level", "3.1",
    "-pix_fmt", "yuv420p", "-crf", "26",
    "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
    "-movflags", "+faststart", "-shortest",
    final_mp4,
])
size_mb = os.path.getsize(final_mp4) / (1024 * 1024)
print(f"[{LANG}] DONE -> {final_mp4} ({TOTAL_DUR:.2f}s / {TOTAL_DUR/60:.2f} min / {size_mb:.2f} MB)", flush=True)
