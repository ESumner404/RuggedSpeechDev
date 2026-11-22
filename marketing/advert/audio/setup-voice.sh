#!/bin/bash
# Sets up the voice-over: Piper (a small neural text-to-speech that runs on this Mac, offline) and two British
# female voices from the rhasspy/piper-voices collection: Cori (the narrator) and Poppy (the app's own voice).
# Everything goes into marketing/advert/.voice, which git ignores. About 200 MB, once.
set -e
cd "$(dirname "$0")/.."
python3 -m venv .voice
.voice/bin/pip install --quiet piper-tts
mkdir -p .voice/models
base="https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB"
for v in cori/high semaine/medium; do
  n=${v%%/*}; q=${v##*/}
  for ext in onnx onnx.json; do
    [ -f ".voice/models/en_GB-$n-$q.$ext" ] || curl -sfL -o ".voice/models/en_GB-$n-$q.$ext" "$base/$n/$q/en_GB-$n-$q.$ext"
  done
done
# The macOS wheel looks for its speech data in the folder it was built in. Point it at the copy it ships with.
so=$(ls .voice/lib/python3*/site-packages/piper/espeakbridge.so)
data=$(ls -d .voice/lib/python3*/site-packages/piper/espeak-ng-data)
ln -sfn "$PWD/$data" /tmp/rugged-espeak
.voice/bin/python3 - "$so" <<'PY'
import sys
f = sys.argv[1]
b = open(f, 'rb').read()
old = b"/Users/runner/work/piper1-gpl/piper1-gpl/_skbuild/macosx-11.0-arm64-3.9/cmake-build/espeak_ng-install/share/espeak-ng-data"
if old in b:
    open(f, 'wb').write(b.replace(old, b"/tmp/rugged-espeak".ljust(len(old), b"\0")))
PY
codesign -f -s - "$so" 2>/dev/null || true
echo "Voice ready. Next: python3 audio/voice.py"
