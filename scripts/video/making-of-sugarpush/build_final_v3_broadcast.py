import json, math, os, re, struct, subprocess, sys, wave

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
OUT_BASE = os.environ.get("OUT_DIR_V3", "videos/making-of-sugarpush-v3")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

os.makedirs(OUT_BASE, exist_ok=True)
OUT_PREFIX = os.path.join(OUT_BASE, f"sugarpush-making-of-v3-{LANG}")

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))

LEAD_IN = 0.45
GAP = 0.40
OUTRO_TAIL = 2.40

# Broadcast voice chain:
# - highpass 85 Hz: remove sub-rumble / plosives
# - warmth (+2.5 dB @ 160 Hz), de-mud (-2.0 dB @ 380 Hz), presence (+3.0 dB @ 3.2 kHz), air (+1.5 dB @ 9 kHz)
# - lowpass 15 kHz: remove harsh ultrasonic hiss
# - acompressor: tight, smooth radio/podcast voice density
# - alimiter: safe peak ceiling before mixing with music bed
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
print(f"[{LANG}] Broadcast v3 duration: {TOTAL_DUR:.2f}s ({TOTAL_DUR/60:.2f} min)", flush=True)

# 1. Process each voice segment through the broadcast mastering chain
SR = 48000
N = int(math.ceil(TOTAL_DUR * SR))
voice_L = [0.0] * N
voice_R = [0.0] * N
bcast_dir = os.path.join(OUT_BASE, f"voice-bcast-{LANG}")
os.makedirs(bcast_dir, exist_ok=True)


def load_broadcast_voice_mono(path, seg_id):
    out_wav = os.path.join(bcast_dir, f"{seg_id}.bcast.wav")
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", path,
        "-af", BROADCAST_VOICE_FILTER,
        "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16",
        out_wav,
    ])
    with wave.open(out_wav, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    return [s / 32768.0 for s in samples]


for w in seg_windows:
    i0 = int(w["speech_start"] * SR)
    samples = load_broadcast_voice_mono(w["wav"], w["id"])
    for k, s in enumerate(samples):
        if i0 + k < N:
            voice_L[i0 + k] += s * 0.92
            voice_R[i0 + k] += s * 0.92

# 2. Mix with ducked ambient music bed (slightly cleaner bed under broadcast voice)
with wave.open(os.path.join(BASE, "sugarpush-ambient-bed.wav"), "rb") as wf:
    raw_m = wf.readframes(wf.getnframes())
m_samples = struct.unpack(f"<{len(raw_m)//2}h", raw_m)
m_L = m_samples[0::2]
m_R = m_samples[1::2]
m_len = len(m_L)


def music_gain(t):
    if t < 0.35:
        return 0.22 * (t / 0.35)
    if t < 3.6:
        return 0.20
    if t < 4.6:
        u = (t - 3.6) / 1.0
        return 0.20 + (0.055 - 0.20) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < seg_windows[-1]["speech_end"]:
        return 0.055
    if t < seg_windows[-1]["speech_end"] + 0.6:
        u = (t - seg_windows[-1]["speech_end"]) / 0.6
        return 0.055 + (0.22 - 0.055) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < TOTAL_DUR - 1.8:
        return 0.22
    u = max(0.0, min(1.0, (TOTAL_DUR - t) / 1.8))
    return 0.22 * (0.5 - 0.5 * math.cos(math.pi * u))


raw_mix_wav = os.path.join(OUT_BASE, f"mix_pre_norm_{LANG}.wav")
with wave.open(raw_mix_wav, "wb") as wf:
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

# 3. EBU R128 loudness normalization (-16 LUFS, True Peak -1.5 dBTP, LRA 7)
final_mix_wav = os.path.join(OUT_BASE, f"final_mix_broadcast_{LANG}.wav")
subprocess.check_call([
    "ffmpeg", "-y", "-v", "error", "-i", raw_mix_wav,
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=7",
    "-ar", str(SR), "-ac", "2", "-sample_fmt", "s16",
    final_mix_wav,
])
print(f"[{LANG}] Broadcast master mix ready -> {final_mix_wav}", flush=True)

# 4. Copy subtitles & poster with v3 filenames
for ext in (".de.vtt", ".en.vtt", "-poster.webp"):
    src = os.path.join(BASE, f"sugarpush-making-of-v2-{LANG}{ext}")
    dst = f"{OUT_PREFIX}{ext}"
    with open(src, "rb") as f_in, open(dst, "wb") as f_out:
        f_out.write(f_in.read())
    print(f"[{LANG}] Wrote {dst}", flush=True)

# 5. Remux existing v2 video stream (exact same H.264 High@L3.1, yuv420p, -g 60) with new Broadcast AAC audio
src_v2_mp4 = os.path.join(BASE, f"sugarpush-making-of-v2-{LANG}.mp4")
final_mp4 = f"{OUT_PREFIX}.mp4"
subprocess.check_call([
    "ffmpeg", "-y", "-v", "warning",
    "-i", src_v2_mp4, "-i", final_mix_wav,
    "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "copy",
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
    "-movflags", "+faststart", "-shortest",
    final_mp4,
])
size_mb = os.path.getsize(final_mp4) / (1024 * 1024)
print(f"[{LANG}] DONE -> {final_mp4} ({TOTAL_DUR:.2f}s / {TOTAL_DUR/60:.2f} min / {size_mb:.2f} MB)", flush=True)
