import { describe, expect, it, vi } from 'vitest';
import { installAndroidSpeech, type SpeechShell } from './androidSpeech';

type FakeWindow = Window & {
  speechSynthesis: { getVoices: () => Array<{ voiceURI: string; name: string; localService: boolean }>; speak: (u: unknown) => void; cancel: () => void; addEventListener: (t: string, l: () => void) => void; speaking: boolean };
  SpeechSynthesisUtterance: new (text: string) => { text: string; rate: number; voice: unknown; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null; onstart: (() => void) | null };
};

function setup(overrides: Partial<SpeechShell> = {}) {
  const finishers: Array<(result: { ok: boolean }) => void> = [];
  const shell: SpeechShell = {
    ttsVoices: vi.fn(async () => ({ voices: [{ id: 'en-gb-x-gba-local', name: 'English (United Kingdom)', lang: 'en-GB', isDefault: true }] })),
    ttsSpeak: vi.fn(() => new Promise<{ ok: boolean }>((resolve) => finishers.push(resolve))),
    ttsCancel: vi.fn(async () => undefined),
    ...overrides,
  };
  const target = {} as unknown as FakeWindow;
  installAndroidSpeech(shell, target);
  return { shell, target, finishers };
}

describe('speech on Android', () => {
  it('leaves a web view that can already speak alone', () => {
    const own = { speechSynthesis: {} } as unknown as Window;
    installAndroidSpeech({ ttsVoices: vi.fn(), ttsSpeak: vi.fn(), ttsCancel: vi.fn() } as unknown as SpeechShell, own);
    expect(own.speechSynthesis).toEqual({});
  });

  it('offers the device’s installed voices, as offline voices, and says when they arrive', async () => {
    const { target } = setup();
    const changed = vi.fn();
    target.speechSynthesis.addEventListener('voiceschanged', changed);
    expect(target.speechSynthesis.getVoices()).toEqual([]);
    await vi.waitFor(() => expect(changed).toHaveBeenCalled());
    expect(target.speechSynthesis.getVoices()).toEqual([
      { voiceURI: 'en-gb-x-gba-local', name: 'English (United Kingdom)', lang: 'en-GB', localService: true, default: true },
    ]);
  });

  it('says one thing, then the next, and tells the page when each ends', async () => {
    const { shell, target, finishers } = setup();
    const ended: string[] = [];
    const a = new target.SpeechSynthesisUtterance('hello');
    const b = new target.SpeechSynthesisUtterance('world');
    a.onend = () => ended.push('a');
    b.onend = () => ended.push('b');
    target.speechSynthesis.speak(a);
    target.speechSynthesis.speak(b);
    expect(shell.ttsSpeak).toHaveBeenCalledTimes(1);
    expect(shell.ttsSpeak).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'hello', rate: 1, pitch: 1, volume: 1 }));
    finishers[0]!({ ok: true });
    await vi.waitFor(() => expect(shell.ttsSpeak).toHaveBeenCalledTimes(2));
    expect(ended).toEqual(['a']);
    finishers[1]!({ ok: true });
    await vi.waitFor(() => expect(ended).toEqual(['a', 'b']));
  });

  it('cutting something off tells the page it was cancelled, and ignores the engine’s late answer', async () => {
    const { shell, target, finishers } = setup();
    const events: string[] = [];
    const a = new target.SpeechSynthesisUtterance('long sentence');
    a.onend = () => events.push('end');
    a.onerror = (e) => events.push(`error:${e.error}`);
    target.speechSynthesis.speak(a);
    target.speechSynthesis.cancel();
    expect(shell.ttsCancel).toHaveBeenCalled();
    const b = new target.SpeechSynthesisUtterance('new');
    b.onend = () => events.push('b-end');
    target.speechSynthesis.speak(b);
    finishers[0]!({ ok: false });
    await Promise.resolve();
    expect(events).toEqual(['error:canceled']);
    finishers[1]!({ ok: true });
    await vi.waitFor(() => expect(events).toEqual(['error:canceled', 'b-end']));
  });

  it('carries the chosen voice and the speed to the engine, and reports a failure as an error', async () => {
    const { shell, target, finishers } = setup();
    const u = new target.SpeechSynthesisUtterance('hi');
    u.rate = 0.7;
    u.voice = { voiceURI: 'en-gb-x-gba-local' };
    let failed = false;
    u.onerror = () => (failed = true);
    target.speechSynthesis.speak(u);
    expect(shell.ttsSpeak).toHaveBeenCalledWith(expect.objectContaining({ voice: 'en-gb-x-gba-local', rate: 0.7 }));
    finishers[0]!({ ok: false });
    await vi.waitFor(() => expect(failed).toBe(true));
  });
});
