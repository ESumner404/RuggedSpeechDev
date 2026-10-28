#!/bin/bash
# One voice-over file for each line of lines.txt, as 44.1 kHz mono WAV, with the Mac's own speech.
cd "$(dirname "$0")"
while IFS='|' read -r n t; do
  say -v "Flo (English (UK))" -r 180 -o "v$n.aiff" "$t"
  afconvert -f WAVE -d LEI16@44100 -c 1 "v$n.aiff" "v$n.wav"
done < lines.txt
