import json, os, subprocess, math, wave, struct, re

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-en")
OUT_PREFIX = os.path.join(BASE, "sugarpush-making-of-v1-en")

meta = json.load(open(os.path.join(BASE, "tts", "meta.json"), encoding="utf-8"))
clips_meta = {c["name"]: c for c in json.load(open(os.path.join(BASE, "clips_meta.json"), encoding="utf-8"))}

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
    speech_end = speech_start + s["duration"]
    win_end = speech_end + end_pad
    seg_windows.append({
        "id": s["id"],
        "wav": s["wav"],
        "subtitle_en": s["subtitle_en"],
        "subtitle_de": s["subtitle_de"],
        "win_start": win_start,
        "win_end": win_end,
        "win_dur": win_end - win_start,
        "speech_start": speech_start,
        "speech_end": speech_end,
    })
    cursor = win_end

TOTAL_DUR = cursor
print(f"Total EN video duration: {TOTAL_DUR:.2f}s ({TOTAL_DUR/60:.2f} min)")

# 1. Build 48kHz stereo voice + ducked ambient music WAV (reuse existing Sugar Push bed if present)
MUSIC_PATH = os.path.join(BASE, "sugarpush-ambient-bed.wav")
if not os.path.exists(MUSIC_PATH):
    ALT_MUSIC = os.path.join("videos", "making-of-sugarpush", "sugarpush-ambient-bed.wav")
    if os.path.exists(ALT_MUSIC):
        MUSIC_PATH = ALT_MUSIC
    else:
        raise SystemExit(f"Missing ambient music bed at {MUSIC_PATH} or {ALT_MUSIC}")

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

with wave.open(MUSIC_PATH, "rb") as wf:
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

mix_wav = os.path.join(BASE, "final_mix.wav")
with wave.open(mix_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    buf = bytearray()
    for i in range(N):
        t = i / SR
        mg = music_gain(t)
        mi = i % m_len
        l = voice_L[i] + (m_L[mi] / 32768.0) * mg
        r = voice_R[i] + (m_R[mi] / 32768.0) * mg
        l = max(-0.98, min(0.98, l))
        r = max(-0.98, min(0.98, r))
        buf.extend(struct.pack("<hh", int(l * 32767), int(r * 32767)))
        if len(buf) >= 65536:
            wf.writeframes(buf)
            buf.clear()
    if buf:
        wf.writeframes(buf)
print("Wrote final_mix.wav")

# 2. Subtitles (.en.vtt & .de.vtt synced to EN audio)
def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"

def split_sentences(text):
    parts = [p.strip() for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p.strip()]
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
    print(f"Wrote {path} ({cue_idx - 1} cues)")

write_vtt(f"{OUT_PREFIX}.en.vtt", "subtitle_en")
write_vtt(f"{OUT_PREFIX}.de.vtt", "subtitle_de")

# 3. WebP poster from intro.png (Frame 0)
poster_path = f"{OUT_PREFIX}-poster.webp"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "error", "-i", os.path.join(BASE, "intro.png"),
    "-c:v", "libwebp", "-quality", "88", poster_path
])
print(f"Wrote {poster_path}")

# 4. Normalize each segment to exact window duration 1280x720 30fps
VISUAL_MAP = {
    "01_intro": ("img", os.path.join(BASE, "intro.png")),
    "02_origin_spa": ("img", os.path.join(BASE, "slide_origin.png")),
    "03_hannover_live": ("clip", clips_meta["03_hannover_live"]),
    "04_data_evolution": ("img", os.path.join(BASE, "slide_data_growth.png")),
    "05_worldmap_live": ("clip", clips_meta["05_worldmap_live"]),
    "06_seo_split": ("img", os.path.join(BASE, "slide_seo.png")),
    "07_usps_planner": ("clip", clips_meta["07_usps_planner"]),
    "08_usps_board_pros": ("clip", clips_meta["08_usps_board_pros"]),
    "09_pros_live": ("clip", clips_meta["09_pros_live"]),
    "10_honest_opinion": ("img", os.path.join(BASE, "slide_opinion.png")),
    "11_outro": ("img", os.path.join(BASE, "outro.png")),
}

seg_dir = os.path.join(BASE, "norm_segs")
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
            out_seg
        ]
    else:
        raw_p = src["rawPath"]
        raw_dur = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", raw_p
        ]).decode().strip())
        trim_s = max(0.0, raw_dur - float(src["recordedSec"]))
        cmd = [
            "ffmpeg", "-y", "-v", "warning",
            "-i", raw_p,
            "-vf", f"trim=start={trim_s:.3f}:duration={dur:.3f},setpts=PTS-STARTPTS,scale=1280:720,fps=30,tpad=stop_mode=clone:stop_duration=5,format=yuv420p",
            "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-an",
            out_seg
        ]
    subprocess.check_call(cmd)
    concat_list.append(f"file '{os.path.abspath(out_seg)}'")
    print(f"Normalized {sid}: {dur:.2f}s ({kind})")

list_path = os.path.join(seg_dir, "list.txt")
with open(list_path, "w", encoding="utf-8") as f:
    f.write("\n".join(concat_list) + "\n")

# 5. Concat + mux final MP4 strictly per Web/iOS encoding standard
mp4_path = f"{OUT_PREFIX}.mp4"
cmd_final = [
    "ffmpeg", "-y", "-v", "warning",
    "-f", "concat", "-safe", "0", "-i", list_path,
    "-i", mix_wav,
    "-map", "0:v", "-map", "1:a",
    "-t", f"{TOTAL_DUR:.3f}",
    "-c:v", "libx264",
    "-profile:v", "high",
    "-level", "3.1",
    "-pix_fmt", "yuv420p",
    "-preset", "medium",
    "-crf", "23",
    "-g", "60",
    "-keyint_min", "60",
    "-sc_threshold", "0",
    "-movflags", "+faststart",
    "-c:a", "aac",
    "-b:a", "128k",
    "-ar", "48000",
    "-ac", "2",
    mp4_path
]
print("Encoding final EN MP4...")
subprocess.check_call(cmd_final)
size_mb = os.path.getsize(mp4_path) / (1024 * 1024)
print(f"DONE EN! {mp4_path} ({size_mb:.2f} MB, {TOTAL_DUR:.2f}s)")
