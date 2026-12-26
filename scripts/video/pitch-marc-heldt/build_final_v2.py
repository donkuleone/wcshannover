import json, os, subprocess, math, wave, struct, re

BASE = os.environ.get("OUT_DIR", "videos/pitch-marc-heldt")
OUT_PREFIX = os.path.join(BASE, "sugarpush-pitch-marc-heldt-v2-de")

meta = json.load(open(os.path.join(BASE, "tts", "meta_v2.json"), encoding="utf-8"))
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
        "subtitle": s["subtitle"],
        "win_start": win_start,
        "win_end": win_end,
        "win_dur": win_end - win_start,
        "speech_start": speech_start,
        "speech_end": speech_end,
    })
    cursor = win_end

TOTAL_DUR = cursor
print(f"Total pitch v2 duration: {TOTAL_DUR:.2f}s ({TOTAL_DUR/60:.2f} min)")

# 1. Build 48kHz stereo voice + ducked ambient music WAV
SR = 48000
N = int(math.ceil(TOTAL_DUR * SR))
voice_L = [0.0] * N
voice_R = [0.0] * N

def load_wav_mono_48k(path):
    tmp = path + ".48k.wav"
    if not os.path.exists(tmp):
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

mix_wav = os.path.join(BASE, "final_mix_v2.wav")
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
print("Wrote final_mix_v2.wav")

# 2. Subtitles (.de.vtt)
def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"

def split_sentences(text):
    parts = [p.strip() for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p.strip()]
    return parts if parts else [text.strip()]

vtt_lines = ["WEBVTT", ""]
cue_idx = 1
for w in seg_windows:
    st, en = w["speech_start"], w["speech_end"]
    dur = en - st
    sents = split_sentences(w["subtitle"])
    total_chars = sum(len(s) for s in sents) or 1
    cur = st
    for sent in sents:
        sd = dur * (len(sent) / total_chars)
        vtt_lines.append(str(cue_idx))
        vtt_lines.append(f"{fmt_vtt(cur)} --> {fmt_vtt(cur + sd)}")
        vtt_lines.append(sent)
        vtt_lines.append("")
        cur += sd
        cue_idx += 1

vtt_path = f"{OUT_PREFIX}.de.vtt"
with open(vtt_path, "w", encoding="utf-8") as f:
    f.write("\n".join(vtt_lines))
print(f"Wrote {vtt_path} ({cue_idx - 1} cues)")

# 3. WebP poster
poster_path = f"{OUT_PREFIX}-poster.webp"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "error", "-i", os.path.join(BASE, "intro.png"),
    "-c:v", "libwebp", "-quality", "88", poster_path
])

# 4. Reuse unchanged normalized segments; encode only 08_top5 and 09_bizplan!
seg_dir = os.path.join(BASE, "norm_segs")
os.makedirs(seg_dir, exist_ok=True)
NEW_IMG = {
    "08_top5": os.path.join(BASE, "slide_top5.png"),
    "09_bizplan": os.path.join(BASE, "slide_bizplan.png"),
}

concat_list = []
for w in seg_windows:
    sid = w["id"]
    dur = w["win_dur"]
    out_seg = os.path.join(seg_dir, f"{sid}.mp4")
    if sid in NEW_IMG:
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "warning",
            "-loop", "1", "-t", f"{dur:.3f}", "-i", NEW_IMG[sid],
            "-vf", "scale=1280:720,fps=30,format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-an",
            out_seg
        ])
        print(f"Encoded new {sid}: {dur:.2f}s")
    else:
        print(f"Reusing {sid}: {dur:.2f}s")
    concat_list.append(f"file '{out_seg}'")

list_path = os.path.join(seg_dir, "list_v2.txt")
with open(list_path, "w", encoding="utf-8") as f:
    f.write("\n".join(concat_list) + "\n")

mp4_path = f"{OUT_PREFIX}.mp4"
subprocess.check_call([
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
])
size_mb = os.path.getsize(mp4_path) / (1024 * 1024)
print(f"DONE V2! {mp4_path} ({size_mb:.2f} MB, {TOTAL_DUR:.2f}s)")
