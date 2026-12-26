import wave, struct, math, os

OUT_DIR = os.environ.get("OUT_DIR", "videos/hannover-teaser-v3")
os.makedirs(OUT_DIR, exist_ok=True)
OUT = os.path.join(OUT_DIR, "hannover-ambient-bed.wav")
SR = 48000
DUR = 125.0  # comfortably longer than ~113s teaser video
N = int(SR * DUR)

# Chord progression: Fmaj9 -> Cmaj9 -> Am9 -> G6sus4 (6.0s per chord = 24.0s loop)
CHORDS = [
    # (pad_freqs, arp_freqs)
    ([174.61, 220.00, 261.63, 329.63, 392.00], [349.23, 440.00, 523.25, 659.25]),  # Fmaj9
    ([130.81, 196.00, 246.94, 293.66, 329.63], [261.63, 392.00, 493.88, 587.33]),  # Cmaj9
    ([110.00, 164.81, 196.00, 246.94, 261.63], [220.00, 329.63, 392.00, 493.88]),  # Am9
    ([196.00, 261.63, 293.66, 329.63, 392.00], [293.66, 392.00, 523.25, 659.25]),  # G6sus4
]
CHORD_DUR = 6.0

# Render one 24s stereo cycle, then tile to DUR (much faster in pure Python!)
CYCLE_N = int(SR * CHORD_DUR * len(CHORDS))
cycle_L = [0.0] * CYCLE_N
cycle_R = [0.0] * CYCLE_N

TWO_PI = 2.0 * math.pi

for ci, (pad_fs, arp_fs) in enumerate(CHORDS):
    t_start = ci * CHORD_DUR
    i0 = int(t_start * SR)
    dur_n = int(CHORD_DUR * SR)
    # Soft warm pad with crossfade envelope and slight stereo detune
    for k in range(dur_n):
        idx = (i0 + k) % CYCLE_N
        u = k / dur_n
        # Smooth raised-cosine fade in/out over 0.22 of chord length
        if u < 0.22:
            env = 0.5 - 0.5 * math.cos(math.pi * (u / 0.22))
        elif u > 0.78:
            env = 0.5 - 0.5 * math.cos(math.pi * ((1.0 - u) / 0.22))
        else:
            env = 1.0
        t = k / SR
        sL = 0.0
        sR = 0.0
        for fi, f in enumerate(pad_fs):
            det = 1.0 + (fi - 2) * 0.0014
            wL = math.sin(TWO_PI * f * det * t + fi * 0.7) + 0.16 * math.sin(TWO_PI * f * 2.0 * det * t)
            wR = math.sin(TWO_PI * f * (2.0 - det) * t + fi * 1.1) + 0.16 * math.sin(TWO_PI * f * 2.0 * (2.0 - det) * t)
            sL += wL
            sR += wR
        amp = env * 0.055
        cycle_L[idx] += sL * amp
        cycle_R[idx] += sR * amp

    # Gentle felt-piano arpeggio notes across the 6s chord
    for ni, f in enumerate(arp_fs):
        n_start = i0 + int((0.25 + ni * 1.35) * SR)
        n_len = int(2.8 * SR)
        pan = 0.35 + 0.3 * (ni / max(1, len(arp_fs) - 1))
        gL = math.sqrt(1.0 - pan)
        gR = math.sqrt(pan)
        for k in range(n_len):
            idx = (n_start + k) % CYCLE_N
            t = k / SR
            attack = 1.0 - math.exp(-t * 45.0)
            decay = math.exp(-t * 1.75)
            env = attack * decay * 0.12
            tone = (
                math.sin(TWO_PI * f * t)
                + 0.24 * math.sin(TWO_PI * f * 2.0 * t) * math.exp(-t * 2.5)
                + 0.06 * math.sin(TWO_PI * f * 3.0 * t) * math.exp(-t * 4.5)
            )
            cycle_L[idx] += tone * env * gL
            cycle_R[idx] += tone * env * gR

# Simple stereo delay reverb tail on the cycle
delay_L = int(SR * 0.29)
delay_R = int(SR * 0.37)
for i in range(CYCLE_N):
    jL = (i - delay_L) % CYCLE_N
    jR = (i - delay_R) % CYCLE_N
    cycle_L[i] += 0.22 * cycle_R[jL]
    cycle_R[i] += 0.22 * cycle_L[jR]

# Normalize softly
peak = max(max(abs(x) for x in cycle_L), max(abs(x) for x in cycle_R), 1e-6)
norm = 0.72 / peak

with wave.open(OUT, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    buf = bytearray()
    for i in range(N):
        c = i % CYCLE_N
        l = max(-1.0, min(1.0, cycle_L[c] * norm))
        r = max(-1.0, min(1.0, cycle_R[c] * norm))
        buf.extend(struct.pack("<hh", int(l * 32767), int(r * 32767)))
        if len(buf) >= 65536:
            wf.writeframes(buf)
            buf.clear()
    if buf:
        wf.writeframes(buf)

print(f"Wrote {OUT} ({os.path.getsize(OUT)} bytes, {DUR}s stereo 48kHz)")
