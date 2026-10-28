# The 60 second advert

`advert.html` is the whole film, one day in the life of a child using the app (breakfast, school, feelings, play), with the tablet fixed in one place while the day changes around it: a timeline of animations that can be set to any moment (`seek(t)`), so each frame is
exact. The pictures in it are the real app (taken by `tests/e2e/advert-shots.spec.ts`), a real Apple TV and Apple Watch
screenshot from the simulators, and the photo from the website. The voices are Piper, a small neural text to speech that runs on the Mac with no internet once it is set up: Cori, a calm British woman, narrates, and Poppy is the voice the child's device speaks in. The music (a soft piano, strings, bass, a bell and a little shaker, through a hall) and the quiet tap
sounds are played by `audio/mix.py`, with no samples. Photographs are the real tablet in a garden, on a kitchen table and on a sofa at night (`assets/`, from the website).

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
cd marketing/advert
bash audio/setup-voice.sh                                    # once: Piper and two voices into .voice (about 200 MB, from huggingface.co/rhasspy/piper-voices)
.voice/bin/python3 audio/voice.py                            # one file for each line in audio/lines.txt (a clip is kept while its words are the same; delete it to speak it again)
node render.mjs preview 3 21 41                              # a few pictures to look at, in preview/
node render.mjs                                              # all 1800 frames (30 a second), and where each voice line starts (audio/cues.json)

.voice/bin/python3 audio/mix.py                              # voice, music and tap sounds into audio/mix.wav
swift encode.swift frames audio/mix.wav out/advert.mp4       # H.264 and AAC, with the Mac's own encoder
```

The lines are in `audio/lines.txt` (`id|narrator or app|words`), and `cue('n01', 0.3)` in `advert.html` says when each one starts.
To change a voice, edit `VOICES` in `audio/voice.py`: any other voice in the same collection will do.
