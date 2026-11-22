# Mixes the voice-over, a small synthesised music bed and the tap sounds into one stereo file. Pure Python, no extra tools.
import json, math, random, struct, wave, array, os

SR = 44100
SECONDS = 60
N = SR * SECONDS
here = os.path.dirname(os.path.abspath(__file__))
random.seed(7)

# ---- voice-over: the narrator and the app's own voice, each line at the second advert.html says (cues.json)
CUES = json.load(open(os.path.join(here, 'cues.json')))
GAIN = {'n': 0.95, 'a': 0.85}

def read_wav(path):
    with wave.open(path, 'rb') as w:
        raw = w.readframes(w.getnframes())
        data = struct.unpack('<%dh' % (len(raw) // 2), raw)
    peak = max(abs(x) for x in data) or 1
    return [x / peak for x in data]

voice = [0.0] * N
vo_active = [0.0] * N
for name, start in CUES.items():
    clip = read_wav(os.path.join(here, f'{name}.wav'))
    g = GAIN[name[0]]
    s0 = int(start * SR)
    for i, v in enumerate(clip):
        if s0 + i < N:
            voice[s0 + i] += v * g
    for i in range(max(0, s0 - 2000), min(N, s0 + len(clip) + 6000)):
        vo_active[i] = 1.0

# ---- music
music = [0.0] * N
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)

def add_into(buf, t0, samples, gain=1.0):
    s0 = int(t0 * SR)
    for i, v in enumerate(samples):
        j = s0 + i
        if 0 <= j < N:
            buf[j] += v * gain

def pad(freq, dur, amp):
    n = int(dur * SR)
    out = []
    a, r = 1.4, 1.6
    for i in range(n):
        t = i / SR
        env = min(1.0, t / a) * min(1.0, (dur - t) / r)
        out.append((math.sin(2 * math.pi * freq * t) + 0.45 * math.sin(2 * math.pi * freq * 1.004 * t) + 0.2 * math.sin(2 * math.pi * freq * 2 * t)) * env * amp)
    return out

def pluck(freq, amp):
    n = int(1.3 * SR)
    return [(math.sin(2 * math.pi * freq * (i / SR)) * math.exp(-5.5 * i / SR) + 0.35 * math.sin(2 * math.pi * freq * 2 * (i / SR)) * math.exp(-9 * i / SR)) * amp for i in range(n)]

def bass(freq, dur, amp):
    n = int(dur * SR)
    return [math.sin(2 * math.pi * freq * (i / SR)) * math.exp(-2.2 * i / SR) * amp for i in range(n)]

def kick(amp):
    n = int(0.28 * SR)
    out, ph = [], 0.0
    for i in range(n):
        t = i / SR
        f = 45 + 90 * math.exp(-t * 28)
        ph += 2 * math.pi * f / SR
        out.append(math.sin(ph) * math.exp(-t * 11) * amp)
    return out

def hat(amp):
    n = int(0.05 * SR)
    return [(random.random() * 2 - 1) * math.exp(-i / SR * 90) * amp for i in range(n)]

BPM = 100
BEAT = 60.0 / BPM
BAR = BEAT * 4
CHORDS = {'Am': ([57, 60, 64], 45), 'F': ([53, 57, 60], 41), 'C': ([60, 64, 67], 48), 'G': ([55, 59, 62], 43)}
section_calm = ['Am', 'F', 'Am', 'F']          # 0 to 9: a little unsettled
section_up = ['C', 'G', 'Am', 'F']               # 9 on: lifted
t = 0.0
bar = 0
while t < SECONDS:
    calm = t < 9.0
    name = (section_calm if calm else section_up)[(bar // 2) % 4]
    tones, root = CHORDS[name]
    if bar % 2 == 0:
        for m in tones:
            add_into(music, t, pad(mtof(m), BAR * 2 + 0.8, 0.045 if calm else 0.05))
    # bass on 1 and 3
    for b in (0, 2):
        add_into(music, t + b * BEAT, bass(mtof(root), BEAT * 2, 0.16 if not calm else 0.10))
    if not calm:
        # arpeggio, eighths
        pattern = [0, 1, 2, 1, 2, 1, 0, 1]
        for k in range(8):
            when = t + k * BEAT / 2
            if when >= SECONDS: break
            note = tones[pattern[k]] + 12
            p = pluck(mtof(note), 0.075)
            add_into(music, when, p)
            add_into(music, when + BEAT * 0.75, p, 0.35)   # a soft echo
        for b in (0, 2):
            add_into(music, t + b * BEAT, kick(0.20))
        for k in range(4):
            add_into(music, t + k * BEAT + BEAT / 2, hat(0.05))
    else:
        add_into(music, t, kick(0.10))
        add_into(music, t + 2 * BEAT, kick(0.07))
    t += BAR
    bar += 1

# ---- tap sounds
SFX = json.load(open(os.path.join(here, 'sfx.json')))
sfx = [0.0] * N
def tick():
    n = int(0.06 * SR)
    return [(math.sin(2 * math.pi * 1500 * i / SR) * 0.7 + (random.random() * 2 - 1) * 0.3) * math.exp(-i / SR * 70) * 0.30 for i in range(n)]
def ding():
    n = int(0.7 * SR)
    return [(math.sin(2 * math.pi * 1318.5 * i / SR) + 0.6 * math.sin(2 * math.pi * 1975.5 * i / SR)) * math.exp(-i / SR * 6) * 0.17 for i in range(n)]
def whoosh():
    n = int(0.45 * SR)
    out, lp = [], 0.0
    for i in range(n):
        k = i / n
        alpha = 0.02 + 0.30 * math.sin(math.pi * k)
        lp += alpha * ((random.random() * 2 - 1) - lp)
        out.append(lp * math.sin(math.pi * k) * 0.55)
    return out
for when, kind in SFX:
    if kind == 'tick':   # only the soft tap tick: no sweeps, no bells
        add_into(sfx, float(when), tick())

# ---- mix: the music gets out of the way of the voice, swells at the end and fades out
def smooth(env, width):
    out, cur = [], 0.0
    k = 1.0 / width
    for v in env:
        cur += (v - cur) * k
        out.append(cur)
    return out
duck = smooth(vo_active, 2200)
mix = []
for i in range(N):
    sec = i / SR
    m_gain = 0.8 - 0.5 * duck[i]
    if sec > 55.0: m_gain = max(m_gain, 0.75)
    fade = 1.0 if sec < 59.0 else max(0.0, (60.0 - sec) / 1.0)
    mix.append((voice[i] * 1.0 + music[i] * m_gain + sfx[i]) * fade)
peak = max(abs(x) for x in mix) or 1
scale = 0.92 / peak if peak > 0.92 else 1.0
print('peak', round(peak, 3), 'scale', round(scale, 3))
frames = array.array('h')
for v in mix:
    s = int(max(-1.0, min(1.0, v * scale)) * 32767)
    frames.append(s)
    frames.append(s)
with wave.open(os.path.join(here, 'mix.wav'), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(frames.tobytes())
print('wrote mix.wav')
