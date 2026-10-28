# The 60 second advert

`advert.html` is the whole film: a timeline of animations that can be set to any moment (`seek(t)`), so each frame is
exact. The pictures in it are the real app (taken by `tests/e2e/advert-shots.spec.ts`), a real Apple TV and Apple Watch
screenshot from the simulators, and the photo from the website. The voice is the Mac's own `say`, the music and tap
sounds are made in `audio/mix.py`. Nothing here needs anything installed beyond what the project already uses.

The figures on screen, and where they come from (check them again before using the film after a year):

- 1.9 million children and young people with speech, language and communication needs: Speech and Language UK, 2023.
- 700,000 or more autistic people in the UK: Beyond Autism.
- About 316,000 people in the UK who could benefit from AAC: Communication Matters, *Shining a Light on AAC*.
- "Thousands of children still go without a communication aid": CYP Now.

To make it again (from the project folder):

```bash
npm run pack
ADVERT=1 npx playwright test tests/e2e/advert-shots.spec.ts      # the app pictures, into marketing/advert/shots
# add shots/tv-talk.png and shots/watch-0.png from the Apple TV and Apple Watch simulators
cd marketing/advert/audio && bash voice.sh && cd ..          # the voice, one file for each line in lines.txt
node render.mjs preview 3 21 41                              # a few pictures to look at, in preview/
node render.mjs                                              # all 1800 frames (30 a second), in frames/
python3 audio/mix.py                                         # voice, music and tap sounds into audio/mix.wav
swift encode.swift frames audio/mix.wav out/advert.mp4       # H.264 and AAC, with the Mac's own encoder
```
