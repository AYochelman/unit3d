"""Synthesises the story soundtrack: a soft lo-fi bed and three effects (pop, cash, chime).
The original audio files were never in git; this makes the build reproducible without them.
usage: python3 synth_audio.py <outdir>"""
import sys, wave, os
import numpy as np
SR = 48000
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
def save(name, x):
    x = np.asarray(x, dtype=np.float64); x = x / max(1e-9, np.abs(x).max()) * 0.89
    st = np.stack([x, x], 1) if x.ndim == 1 else x
    with wave.open(os.path.join(out, name), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y
def tone(f, dur, d=0.6):
    n = int(dur * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.15) + 0.12 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.08)) * env(n, 0.006, d)
# pop: short pitched blip
n = int(0.12 * SR); t = np.arange(n) / SR
save('pop.wav', np.sin(2 * np.pi * (520 + 900 * np.exp(-t / 0.02)) * t) * env(n, 0.002, 0.03))
# cash: two bright bell hits
c = np.zeros(int(0.9 * SR))
for f, at in [(1318.5, 0.0), (1760.0, 0.09), (2637.0, 0.09)]:
    x = tone(f, 0.7, 0.22); i = int(at * SR); c[i:i + len(x)] += x[:len(c) - i]
save('cash.wav', c)
# chime: rising triad
c = np.zeros(int(1.6 * SR))
for k, f in enumerate([783.99, 987.77, 1174.66, 1567.98]):
    x = tone(f, 1.2, 0.45); i = int(k * 0.085 * SR); c[i:i + len(x)] += x[:len(c) - i]
save('chime.wav', c)
# lo-fi bed: 78 bpm, four jazzy chords, soft kick, brushed hat, a little tape noise
bpm = 78; beat = 60 / bpm; bars = 20; N = int(bars * 4 * beat * SR) + SR; m = np.zeros(N)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
def put(x, at, g=1.0):
    i = int(at * SR)
    if i < N: m[i:i + len(x)] += g * x[:N - i]
for b in range(bars):
    ch = chords[b % 4]; t0 = b * 4 * beat
    for k, nn in enumerate(ch): put(tone(hz(nn), 3.6 * beat, 1.1), t0 + k * 0.03, 0.22)
    put(tone(hz(ch[0] - 12), 1.8 * beat, 0.7), t0, 0.3); put(tone(hz(ch[0] - 12), 1.2 * beat, 0.5), t0 + 2.5 * beat, 0.22)
    put(tone(hz(ch[2] + 12), 0.8 * beat, 0.35), t0 + 1.5 * beat, 0.1); put(tone(hz(ch[3] + 12), 0.8 * beat, 0.35), t0 + 3 * beat, 0.09)
m = lp(m, 2200)
for b in range(bars * 4):
    t0 = b * beat
    if b % 4 in (0, 2):
        n = int(0.22 * SR); t = np.arange(n) / SR; put(np.sin(2 * np.pi * (48 + 70 * np.exp(-t / 0.03)) * t) * env(n, 0.002, 0.07), t0 + (0.0 if b % 4 == 0 else 0.5 * beat), 0.5)
    if b % 4 in (1, 3):
        n = int(0.14 * SR); put(lp(rng.standard_normal(n), 3000) * env(n, 0.002, 0.045), t0, 0.5)
    for off in (0, 0.58):
        n = int(0.05 * SR); h = rng.standard_normal(n); h = h - lp(h, 5000); put(h * env(n, 0.001, 0.012), t0 + off * beat, 0.07)
m += lp(rng.standard_normal(N), 900) * 0.006
save('lofi.wav', m)
