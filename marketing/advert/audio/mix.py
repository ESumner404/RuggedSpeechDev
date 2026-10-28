# Mixes the voice-over, the music and the tap sounds into one stereo file (audio/mix.wav).
# Run it with the voice's own Python, which has numpy:  .voice/bin/python3 audio/mix.py
# The music is played by this file: a soft piano, a string pad, a low bass, a bell with an echo and a little shaker,
# through a hall made from noise, and it gets out of the way of the voice. No samples, nothing downloaded.
import json, os, wave
import numpy as np

SR = 44100
SECONDS = 60
N = SR * SECONDS
here = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(11)

def read_wav(path):
    with wave.open(path, 'rb') as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float64)
    return d / (np.max(np.abs(d)) or 1)

def mtof(m): return 440.0 * 2 ** ((np.asarray(m, dtype=float) - 69) / 12)

def put(buf, t0, sig, gain=1.0, pan=0.0):
    """Adds a mono sound into a stereo buffer at t0 seconds. pan: -1 left, 1 right."""
    s0 = int(round(t0 * SR))
    if s0 >= N or s0 + len(sig) <= 0: return
    a = max(0, -s0); b = min(len(sig), N - s0)
    seg = sig[a:b] * gain
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    buf[0, s0 + a:s0 + b] += seg * l
    buf[1, s0 + a:s0 + b] += seg * r

# ---------- voices ----------
CUES = json.load(open(os.path.join(here, 'cues.json')))
GAIN = {'n': 1.0, 'a': 0.9}
voice = np.zeros((2, N))
active = np.zeros(N)
for name, start in CUES.items():
    clip = read_wav(os.path.join(here, f'{name}.wav'))
    put(voice, start, clip, GAIN[name[0]])
    s0 = int(start * SR)
    active[max(0, s0 - 3000):min(N, s0 + len(clip) + 8000)] = 1.0

# ---------- instruments ----------
def piano(m, dur, vel=0.7):
    f = mtof(m)
    n = int(dur * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    B = 0.00012
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 9000: break
        decay = 1.6 + 0.9 * k + (4.0 if f > 600 else 0.0)
        amp = vel ** (1 + 0.15 * k) / k ** 1.15
        out += amp * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * decay / (1 + 0.5 * (f < 200)))
    hammer = rng.standard_normal(int(0.02 * SR)) * np.exp(-np.arange(int(0.02 * SR)) / (0.004 * SR)) * 0.05 * vel
    out[:len(hammer)] += hammer
    out *= np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.25)
    return out

def pad(freqs, dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for det, ph in ((0.997, 0.0), (1.0, 1.7), (1.004, 3.1)):
            for h, hv in ((1, 1.0), (2, 0.35), (3, 0.14)):
                out += hv * np.sin(2 * np.pi * f * det * h * t + ph * h + 0.4 * np.sin(2 * np.pi * 0.23 * t + ph))
    env = np.minimum(1, t / 2.2) * np.minimum(1, (dur - t) / 2.6)
    return out * env * amp / (len(freqs) * 3)

def bass(m, dur, amp):
    f = mtof(m); n = int(dur * SR); t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    return out * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.4) * amp

def bell(m, vel=0.6):
    f = mtof(m); n = int(2.4 * SR); t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 6) + 0.12 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t * 12)
    return out * np.exp(-t * 2.1) * np.minimum(1, t / 0.003) * vel

def kick(vel):
    n = int(0.35 * SR); t = np.arange(n) / SR
    ph = np.cumsum(2 * np.pi * (42 + 70 * np.exp(-t * 30)) / SR)
    return np.sin(ph) * np.exp(-t * 9) * vel

def shaker(vel):
    n = int(0.09 * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)  # brighter
    return x * np.exp(-t * 55) * np.minimum(1, t / 0.004) * vel

def clap(vel):
    n = int(0.14 * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = x - np.convolve(x, np.ones(6) / 6, mode='same')
    return x * (np.exp(-t * 38) + 0.5 * np.exp(-((t - 0.012) ** 2) * 9000)) * vel

# ---------- the piece ----------
BPM = 84
BEAT = 60.0 / BPM
BAR = 4 * BEAT
CH = {  # root, triad, bell notes
    'Am': (45, (57, 60, 64), (76, 81, 84)),
    'F': (41, (53, 57, 60), (72, 77, 81)),
    'C': (48, (60, 64, 67), (76, 79, 84)),
    'G': (43, (55, 59, 62), (74, 79, 83)),
}
LIFT = 9.0       # the film turns from the numbers to the app
MELODY = 13.0
END = 50.5       # the last part
dry = np.zeros((2, N))   # music that stays dry
send = np.zeros((2, N))  # music that goes to the hall
echo = np.zeros((2, N))

bar = 0
t = 0.0
while t < SECONDS - 0.2:
    sec1 = t < LIFT
    prog = ['Am', 'F', 'C', 'G'] if sec1 else ['C', 'G', 'Am', 'F']
    name = prog[bar % 4] if sec1 else prog[(bar - int(np.ceil(LIFT / BAR))) % 4]
    root, tri, bl = CH[name]
    final = t >= 55.2
    if final: name = 'C'; root, tri, bl = CH['C']
    level = 0.55 if sec1 else (0.85 if t < END else 1.0)

    # pad: one chord a bar (two bars in the intro), slow in and out
    if True:
        put(send, t, pad([mtof(m - 12 if m > 59 else m) for m in tri] + [mtof(tri[0] + 12)], BAR + 1.5, 1.0), 0.18 * level, -0.15)
        put(send, t + 0.02, pad([mtof(m) for m in tri], BAR + 1.5, 1.0), 0.10 * level, 0.25)
    # bass from the second bar
    if bar >= 1 and not final:
        put(dry, t, bass(root, BEAT * 3.6, 1.0), 0.30 * level)
        if not sec1: put(dry, t + 2 * BEAT, bass(root + (7 if bar % 2 else 0), BEAT * 1.8, 1.0), 0.20 * level)
    if final:
        put(dry, t, bass(root, 4.0, 1.0), 0.30)

    if sec1:
        # a few soft notes, a long way apart
        for k, (when, m, v) in enumerate(((0, tri[0] + 12, .42), (1.5, tri[2] + 12, .36), (3, tri[1] + 12, .33))):
            if bar == 0 and k == 0: when += 0.3
            put(send, t + when * BEAT, piano(m, 2.4, v), 0.55, 0.1 * (k - 1))
    elif final:
        for k, m in enumerate((tri[0], tri[1], tri[2], tri[0] + 12, tri[2] + 12)):
            put(send, t + k * 0.16, piano(m, 3.4, .5), 0.5, -0.1 + 0.05 * k)
    else:
        # eighth-note arpeggio with a little life in it
        pat = (0, 1, 2, 1, 0, 1, 2, 1)
        for k, ix in enumerate(pat):
            when = t + k * BEAT / 2 + rng.normal(0, 0.006)
            vel = (0.55 if k % 4 == 0 else 0.4) * level * (0.85 + 0.3 * rng.random())
            put(send, when, piano(tri[ix] + 12, 1.6, vel), 0.55, -0.25 + 0.07 * k)
        # soft pulse and shaker
        for b in (0, 2):
            put(dry, t + b * BEAT, kick(0.5 * level), 0.45)
        for b in (1, 3):
            put(send, t + b * BEAT, clap(0.4 * level), 0.20, 0.1)
        for k in range(8):
            put(dry, t + k * BEAT / 2 + BEAT / 4, shaker(0.5 * level * (1.0 if k % 2 else 0.6)), 0.10, 0.35 if k % 2 else -0.3)
        # a bell tune from the meeting onward
        if t >= MELODY:
            seq = ((0, 0), (1.5, 1), (2.5, 2), (3.0, 1)) if bar % 2 == 0 else ((0, 2), (1.0, 1), (2.0, 0), (3.5, 1))
            for when, ix in seq:
                s = bell(bl[ix], 0.55)
                put(send, t + when * BEAT, s, 0.30 * level, 0.2)
                put(echo, t + when * BEAT + 0.75 * BEAT, s, 0.30 * level * 0.5, -0.2)
    t += BAR
    bar += 1

# a hall made of noise that dies away, a little darker as it goes
def hall(seconds=2.6):
    n = int(seconds * SR); tt = np.arange(n) / SR
    out = []
    for _ in range(2):
        x = rng.standard_normal(n) * np.exp(-tt * 2.6)
        # darker with time: running low-pass whose cut-off falls
        y = np.zeros(n); a = 0.0
        coef = 0.5 * np.exp(-tt * 0.9) + 0.06
        for i in range(n):
            a += coef[i] * (x[i] - a)
            y[i] = a
        out.append(y)
    ir = np.array(out)
    ir[:, :int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))

def convolve(sig, ir):
    n = len(sig) + len(ir) - 1
    nfft = 1 << (n - 1).bit_length()
    F = np.fft.rfft(sig, nfft)
    return np.fft.irfft(F * np.fft.rfft(ir, nfft), nfft)[:len(sig)]

IR = hall()
send = send + echo
wet = np.stack([convolve(send[0], IR[0]), convolve(send[1], IR[1])])
music = dry + send * 0.45 + wet * 1.6
# the voice gets a very small room of its own
room = np.stack([convolve(voice[0], IR[0]), convolve(voice[1], IR[1])]) * 0.07

# ---------- tap sounds: only the soft tick, and no sweeps or bells ----------
SFX = json.load(open(os.path.join(here, 'sfx.json')))
sfx = np.zeros((2, N))
n = int(0.05 * SR); tt = np.arange(n) / SR
tick = (np.sin(2 * np.pi * 1700 * tt) * 0.7 + rng.standard_normal(n) * 0.3) * np.exp(-tt * 80) * 0.14
for when, kind in SFX:
    if kind == 'tick': put(sfx, float(when), tick)

# ---------- mix: the music steps back for the voice, swells for the end card and fades out ----------
def smooth(x, width):
    k = 1.0 / width
    out = np.empty_like(x); cur = 0.0
    for i, v in enumerate(x):
        cur += (v - cur) * k
        out[i] = cur
    return out
duck = smooth(active[::20], 110)  # width in samples/20
duck = np.interp(np.arange(N), np.arange(0, N, 20)[:len(duck)], duck)
sec = np.arange(N) / SR
m_gain = (0.46 - 0.40 * duck)
m_gain = np.where(sec > 55.0, np.maximum(m_gain, 0.5), m_gain)
fade = np.where(sec < 58.8, 1.0, np.clip((60.0 - sec) / 1.2, 0, 1))
mix = (voice * 1.0 + room + music * m_gain * 1.0 + sfx) * fade
mix = np.tanh(mix * 1.1) / np.tanh(1.1)       # a soft limiter
print('voice rms', round(float(np.sqrt(np.mean(voice[:, active > 0] ** 2))), 3), 'music rms under voice', round(float(np.sqrt(np.mean((music * m_gain)[:, active > 0] ** 2))), 3), 'music rms between', round(float(np.sqrt(np.mean((music * m_gain)[:, active == 0] ** 2))), 3))
peak = np.max(np.abs(mix))
mix *= 0.89 / peak
rms = np.sqrt(np.mean(mix ** 2))
print('peak', round(float(peak), 3), 'rms', round(float(rms), 3))
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open(os.path.join(here, 'mix.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.T.reshape(-1).tobytes())
print('wrote mix.wav')
