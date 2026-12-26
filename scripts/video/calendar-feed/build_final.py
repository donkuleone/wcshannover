import json, os, subprocess, math, wave, struct

BASE = os.environ.get("OUT_DIR", "videos/calendar-feed")
OUT_PREFIX = f"{BASE}/sugarpush-calendar-feed-de"

meta = json.load(open(f"{BASE}/tts/meta.json", encoding="utf-8"))
tl = json.load(open(f"{BASE}/timeline.json", encoding="utf-8"))

raw_video = tl["rawVideo"]
total_dur = float(tl["totalDur"])
intro_end = float(tl["introCardEnd"])
outro_start = float(tl["outroCardStart"])
recorded_sec = float(tl["recordedSec"])
seg_times = tl["segTimes"]

# Probe raw video duration to skip the pre-load wait accurately
raw_dur = float(subprocess.check_output([
    "ffprobe", "-v", "error", "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1", raw_video
]).decode().strip())
trim_start = max(0.0, raw_dur - recorded_sec)
print(f"raw_dur={raw_dur:.2f}s recorded_sec={recorded_sec:.2f}s trim_start={trim_start:.2f}s total_dur={total_dur:.2f}s")

# 1. Build combined voiceover + ducked ambient music WAV (48kHz stereo)
SR = 48000
N = int(math.ceil(total_dur * SR))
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

for seg in meta["segments"]:
    sid = seg["id"]
    st = seg_times[sid]["start"]
    i0 = int(st * SR)
    samples = load_wav_mono_48k(seg["wav"])
    for k, s in enumerate(samples):
        if i0 + k < N:
            voice_L[i0 + k] += s * 0.92
            voice_R[i0 + k] += s * 0.92

# Load ambient music bed
with wave.open(f"{BASE}/sugarpush-ambient-bed.wav", "rb") as wf:
    n_fr = wf.getnframes()
    raw_m = wf.readframes(n_fr)
m_samples = struct.unpack(f"<{len(raw_m)//2}h", raw_m)
m_L = m_samples[0::2]
m_R = m_samples[1::2]
m_len = len(m_L)

def music_gain(t):
    # Higher in intro (0..intro_end) & outro (outro_start..total_dur), soft under speech
    if t < 0.4:
        return 0.24 * (t / 0.4)
    if t < intro_end - 0.6:
        return 0.24
    if t < intro_end + 0.4:
        u = (t - (intro_end - 0.6)) / 1.0
        return 0.24 + (0.068 - 0.24) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < outro_start - 0.5:
        return 0.068
    if t < outro_start + 0.6:
        u = (t - (outro_start - 0.5)) / 1.1
        return 0.068 + (0.24 - 0.068) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < total_dur - 2.2:
        return 0.24
    u = max(0.0, min(1.0, (total_dur - t) / 2.2))
    return 0.24 * (0.5 - 0.5 * math.cos(math.pi * u))

mix_wav = f"{BASE}/final_mix.wav"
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

# 2. Generate synchronized .de.vtt subtitles
def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"

def split_sentences(text):
    import re
    parts = [p.strip() for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p.strip()]
    return parts if parts else [text.strip()]

vtt_lines = ["WEBVTT", ""]
cue_idx = 1
for seg in meta["segments"]:
    sid = seg["id"]
    st = seg_times[sid]["start"]
    en = seg_times[sid]["end"]
    dur = en - st
    sents = split_sentences(seg["subtitle"])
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

# 3. Render poster WebP
poster_path = f"{OUT_PREFIX}-poster.webp"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "error", "-i", f"{BASE}/intro.png",
    "-c:v", "libwebp", "-quality", "88", poster_path
])
print(f"Wrote {poster_path}")

# 4. Compose final MP4 following Web/iOS encoding standard from GEMINI.md / docs/video-skripte.md
mp4_path = f"{OUT_PREFIX}.mp4"
intro_fade_start = max(0.5, intro_end - 0.6)
outro_fade_dur = 0.6

fc = (
    f"[0:v]trim=start={trim_start:.3f}:duration={total_dur:.3f},setpts=PTS-STARTPTS,"
    f"scale=1280:720,fps=30,tpad=stop_mode=clone:stop_duration=15,format=yuva420p[base];"
    f"[1:v]scale=1280:720,fps=30,format=yuva420p,"
    f"fade=t=out:st={intro_fade_start:.3f}:d=0.600:alpha=1[intro];"
    f"[2:v]scale=1280:720,fps=30,format=yuva420p,"
    f"fade=t=in:st={outro_start:.3f}:d={outro_fade_dur:.3f}:alpha=1[outro];"
    f"[base][intro]overlay=0:0:eof_action=pass[tmp];"
    f"[tmp][outro]overlay=0:0:eof_action=pass,format=yuv420p[vout]"
)

cmd = [
    "ffmpeg", "-y", "-v", "warning",
    "-i", raw_video,
    "-loop", "1", "-t", f"{total_dur:.3f}", "-i", f"{BASE}/intro.png",
    "-loop", "1", "-t", f"{total_dur:.3f}", "-i", f"{BASE}/outro.png",
    "-i", mix_wav,
    "-filter_complex", fc,
    "-map", "[vout]",
    "-map", "3:a",
    "-t", f"{total_dur:.3f}",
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
    mp4_path,
]
print("Running ffmpeg final compose...")
subprocess.check_call(cmd)
size_mb = os.path.getsize(mp4_path) / (1024 * 1024)
print(f"DONE! {mp4_path} ({size_mb:.2f} MB, {total_dur:.2f}s)")
