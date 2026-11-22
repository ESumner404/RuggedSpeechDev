# One voice-over file for each line of lines.txt, as 44.1 kHz mono WAV, and how long each one is (durations.json).
# Run it with the voice's own Python:  .voice/bin/python3 audio/voice.py   (set it up first: bash audio/setup-voice.sh)
import json, os, subprocess, sys, wave
from piper import PiperVoice, SynthesisConfig

here = os.path.dirname(os.path.abspath(__file__))
models = os.path.join(here, '..', '.voice', 'models')
VOICES = {
    # name: (model, speaker, length_scale: above 1 is slower)
    'narrator': ('en_GB-cori-high', None, 1.04),      # a calm, warm British woman
    'app': ('en_GB-semaine-medium', 3, 1.0),          # Poppy: the voice the child's device speaks in
}
loaded = {}
# lines already spoken with the same words keep their clip (a new take changes the timing); delete a clip to speak it again
kept = set(open(os.path.join(here, 'spoken.txt'), encoding='utf-8').read().splitlines()) if os.path.exists(os.path.join(here, 'spoken.txt')) else set()
durations = {}
spoken = []
for row in open(os.path.join(here, 'lines.txt'), encoding='utf-8'):
    row = row.strip()
    if not row:
        continue
    name, who, text = row.split('|', 2)
    spoken.append((name, text))
    model, speaker, scale = VOICES[who]
    if model not in loaded:
        loaded[model] = PiperVoice.load(os.path.join(models, model + '.onnx'))
    cfg = SynthesisConfig(speaker_id=speaker, length_scale=scale, noise_scale=0.6, noise_w_scale=0.75)
    out = os.path.join(here, f'{name}.wav')
    if os.path.exists(out) and f'{name}|{text}' in kept:
        with wave.open(out, 'rb') as w:
            durations[name] = round(w.getnframes() / w.getframerate(), 2)
        print(name, durations[name], '(kept)')
        continue
    raw = os.path.join(here, f'{name}-raw.wav')
    with wave.open(raw, 'wb') as w:
        loaded[model].synthesize_wav(text, w, syn_config=cfg)
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', raw, out], check=True)
    os.remove(raw)
    with wave.open(out, 'rb') as w:
        durations[name] = round(w.getnframes() / w.getframerate(), 2)
    print(name, durations[name], text[:60])
open(os.path.join(here, 'spoken.txt'), 'w', encoding='utf-8').write('\n'.join(f'{n}|{t}' for n, t in spoken))
json.dump(durations, open(os.path.join(here, 'durations.json'), 'w'), indent=1)
