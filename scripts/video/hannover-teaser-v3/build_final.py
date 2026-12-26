import json, os, subprocess, math, wave, struct, re

BASE = os.environ.get("OUT_DIR", "videos/hannover-teaser-v3")
SOURCE_MP4 = os.path.join(BASE, "source-v2.mp4")
MUSIC_WAV = os.path.join(BASE, "hannover-ambient-bed.wav")
OUT_PREFIX = os.path.join(BASE, "wcs-hannover-teaser-v3")

meta = json.load(open(os.path.join(BASE, "tts", "meta.json"), encoding="utf-8"))

# Probe exact source video duration so we keep the identical video length
total_dur = float(subprocess.check_output([
    "ffprobe", "-v", "error", "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1", SOURCE_MP4,
]).decode().strip())
print(f"source_dur={total_dur:.3f}s")

SR = 48000
N = int(math.ceil(total_dur * SR))
voice_L = [0.0] * N
voice_R = [0.0] * N


def probe_duration(path):
    return float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path,
    ]).decode().strip())


def load_wav_mono_48k(path, tempo=1.0):
    tmp = path + f".t{tempo:.3f}.48k.wav"
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", path]
    if abs(tempo - 1.0) > 0.005:
        cmd += ["-af", f"atempo={tempo:.4f}"]
    cmd += ["-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", tmp]
    subprocess.check_call(cmd)
    with wave.open(tmp, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    return [s / 32768.0 for s in samples]


def normalize_speech(samples, target_peak=0.88):
    peak = max((abs(s) for s in samples), default=0.0)
    if peak < 1e-4:
        return samples
    gain = min(target_peak / peak, 3.0)
    return [s * gain for s in samples]


placed_segments = []
for seg in meta["segments"]:
    sid = seg["id"]
    slot_start = float(seg["slot_start"])
    slot_end = float(seg["slot_end"])
    slot_dur = slot_end - slot_start
    raw_dur = float(seg["duration"])

    tempo = 1.0
    if raw_dur > slot_dur:
        tempo = raw_dur / slot_dur
        if tempo > 1.12:
            print(f"WARNING: {sid} requires tempo={tempo:.3f}x (>1.12x)! Consider regenerating.")

    samples = load_wav_mono_48k(seg["wav"], tempo=tempo)
    samples = normalize_speech(samples, target_peak=0.88)
    actual_dur = len(samples) / SR

    # Center lightly if there is extra breathing room, else align at slot_start
    slack = max(0.0, slot_dur - actual_dur)
    start_sec = slot_start + min(slack * 0.25, 0.35)
    end_sec = start_sec + actual_dur

    i0 = int(start_sec * SR)
    fade_len = int(0.015 * SR)  # 15ms micro-fade to avoid clicks
    for k, s in enumerate(samples):
        idx = i0 + k
        if idx >= N:
            break
        if k < fade_len:
            s *= k / fade_len
        elif k > len(samples) - fade_len:
            s *= (len(samples) - k) / fade_len
        voice_L[idx] += s
        voice_R[idx] += s

    print(f"  placed {sid}: [{start_sec:.2f}s .. {end_sec:.2f}s] (dur={actual_dur:.2f}s, slot=[{slot_start:.2f}..{slot_end:.2f}], tempo={tempo:.3f}x)")
    placed_segments.append({
        "id": sid,
        "start": start_sec,
        "end": end_sec,
        "sub_de": seg["sub_de"],
        "sub_en": seg["sub_en"],
    })

# Load ambient music bed
with wave.open(MUSIC_WAV, "rb") as wf:
    n_fr = wf.getnframes()
    raw_m = wf.readframes(n_fr)
m_samples = struct.unpack(f"<{len(raw_m)//2}h", raw_m)
m_L = m_samples[0::2]
m_R = m_samples[1::2]
m_len = len(m_L)

first_speech_start = placed_segments[0]["start"]
last_speech_end = placed_segments[-1]["end"]


def music_gain(t):
    # Fade in 0..0.4s -> higher in intro -> smoothly duck under voice -> swell gently at outro -> fade out
    intro_hold_end = max(0.4, first_speech_start - 0.1)
    if t < 0.4:
        return 0.22 * (t / 0.4)
    if t < intro_hold_end:
        return 0.22
    if t < first_speech_start + 0.5:
        u = (t - intro_hold_end) / max(0.1, (first_speech_start + 0.5) - intro_hold_end)
        return 0.22 + (0.068 - 0.22) * (0.5 - 0.5 * math.cos(math.pi * u))
    if t < last_speech_end - 0.2:
        return 0.068
    swell_end = min(total_dur - 1.8, last_speech_end + 0.7)
    if t < swell_end:
        u = (t - (last_speech_end - 0.2)) / max(0.1, swell_end - (last_speech_end - 0.2))
        return 0.068 + (0.20 - 0.068) * (0.5 - 0.5 * math.cos(math.pi * u))
    fade_out_start = max(swell_end, total_dur - 1.8)
    if t < fade_out_start:
        return 0.20
    u = max(0.0, min(1.0, (total_dur - t) / 1.8))
    return 0.20 * (0.5 - 0.5 * math.cos(math.pi * u))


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
        l = max(-0.98, min(0.98, voice_L[i] + (m_L[mi] / 32768.0) * mg))
        r = max(-0.98, min(0.98, voice_R[i] + (m_R[mi] / 32768.0) * mg))
        buf.extend(struct.pack("<hh", int(l * 32767), int(r * 32767)))
        if len(buf) >= 65536:
            wf.writeframes(buf)
            buf.clear()
    if buf:
        wf.writeframes(buf)
print(f"Wrote {mix_wav}")


def fmt_vtt(sec):
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


def split_cues(text):
    parts = [p.strip() for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p.strip()]
    if len(parts) <= 2:
        return parts
    # Group into 2 balanced cues (like original v2 .en.vtt)
    total = sum(len(p) for p in parts)
    best_idx = 1
    best_diff = 10**9
    acc = 0
    for i in range(1, len(parts)):
        acc += len(parts[i - 1])
        diff = abs(acc - (total - acc))
        if diff < best_diff:
            best_diff = diff
            best_idx = i
    return [" ".join(parts[:best_idx]), " ".join(parts[best_idx:])]


for lang, key in [("de", "sub_de"), ("en", "sub_en")]:
    lines = ["WEBVTT", ""]
    cue_idx = 1
    for seg in placed_segments:
        st, en = seg["start"], seg["end"]
        dur = en - st
        cues = split_cues(seg[key])
        total_chars = sum(len(c) for c in cues) or 1
        cur = st
        for c in cues:
            cd = dur * (len(c) / total_chars)
            lines.append(str(cue_idx))
            lines.append(f"{fmt_vtt(cur)} --> {fmt_vtt(cur + cd)}")
            lines.append(c)
            lines.append("")
            cur += cd
            cue_idx += 1
    vtt_path = f"{OUT_PREFIX}.{lang}.vtt"
    with open(vtt_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Wrote {vtt_path} ({cue_idx - 1} cues)")

# Re-encode video stream strictly to Web/iOS standard (High@L3.1, yuv420p, 30fps, -g 60, +faststart)
# keeping exact visual content of source-v2.mp4 and replacing audio with final_mix.wav
mp4_path = f"{OUT_PREFIX}.mp4"
cmd = [
    "ffmpeg", "-y", "-v", "warning",
    "-i", SOURCE_MP4,
    "-i", mix_wav,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-vf", "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=30",
    "-t", f"{total_dur:.3f}",
    "-c:v", "libx264",
    "-profile:v", "high",
    "-level", "3.1",
    "-pix_fmt", "yuv420p",
    "-preset", "medium",
    "-crf", "27",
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
