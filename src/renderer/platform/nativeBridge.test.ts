import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildNativeBridge, installNativeBridge, nativePlatform, type NativeShell } from './nativeBridge';
import { printPage } from './print';

function fakeShell(overrides: Partial<NativeShell> = {}): NativeShell {
  return {
    info: vi.fn(async () => ({ version: '1.2.3' })),
    saveFile: vi.fn(async () => ({ ok: true })),
    openFile: vi.fn(async () => ({ ok: true, data: 'hello' })),
    printPage: vi.fn(async () => undefined),
    accessibility: vi.fn(async () => ({
      reduceMotion: true,
      increaseContrast: false,
      boldText: false,
      textScale: 1.25,
      voiceOver: false,
      switchControl: false,
      guidedAccess: false,
    })),
    haptic: vi.fn(async () => undefined),
    linkStart: vi.fn(async () => undefined),
    linkStop: vi.fn(async () => undefined),
    linkSend: vi.fn(async () => undefined),
    musicAccess: vi.fn(async () => ({ status: 'granted' as const })),
    musicList: vi.fn(async () => ({ songs: [{ id: '42', title: 'Twinkle', artist: 'A' }] })),
    schoolStart: vi.fn(async () => undefined),
    schoolStop: vi.fn(async () => undefined),
    schoolSend: vi.fn(async () => ({ sent: 3 })),
    schoolInbox: vi.fn(async () => ({ messages: ['{}'], peers: 2 })),
    moviePick: vi.fn(async () => ({ movies: [{ id: 'a.mov', title: 'Holiday', bytes: 10, seconds: 60 }] })),
    moviePlay: vi.fn(async () => ({ ok: true })),
    movieRemove: vi.fn(async () => undefined),
    appOpen: vi.fn(async () => ({ ok: true })),
    musicPlaylists: vi.fn(async () => ({ playlists: [{ id: '7', name: 'Bedtime', count: 3 }] })),
    musicPlay: vi.fn(async () => ({ ok: true })),
    musicPause: vi.fn(async () => undefined),
    musicResume: vi.fn(async () => undefined),
    musicStop: vi.fn(async () => undefined),
    musicState: vi.fn(async () => ({ state: 'playing' as const })),
    linkInbox: vi.fn(async () => ({ messages: ['{"type":"open","screen":"game"}', 'not json', '{"nope":1}'], peers: 2 })),
    ...overrides,
  };
}

describe('the phone and tablet bridge', () => {
  it('says what a phone or tablet cannot do, so the page can hide it', () => {
    const bridge = buildNativeBridge(fakeShell(), 'ios', '1.0');
    expect(bridge.platform).toBe('ios');
    expect(bridge.capabilities).toEqual({ fullscreen: false, startup: false, deviceAccessibility: true, haptics: true, link: true, music: true, movies: true, school: true, apps: true });
    expect(bridge.versions.app).toBe('1.0');
  });

  it('saves a backup under a dated name with the backup extension', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect(await bridge.backup.save('{"a":1}')).toEqual({ ok: true });
    const call = vi.mocked(shell.saveFile).mock.calls[0]![0];
    expect(call.data).toBe('{"a":1}');
    expect(call.name).toMatch(/^rugged-speech-backup-\d{4}-\d{2}-\d{2}\.mwbackup$/);
  });

  it('reports a cancelled save as not saved, not as an error', async () => {
    const bridge = buildNativeBridge(fakeShell({ saveFile: async () => ({ ok: false }) }), 'ios', '1.0');
    expect(await bridge.files.save('x', { suggestedName: 'a.csv', filterName: 'CSV', extensions: ['csv'] })).toEqual({
      ok: false,
    });
  });

  it('survives the native side failing', async () => {
    const boom = async (): Promise<never> => {
      throw new Error('no');
    };
    const bridge = buildNativeBridge(fakeShell({ saveFile: boom, openFile: boom }), 'ios', '1.0');
    expect(await bridge.backup.save('x')).toEqual({ ok: false });
    expect(await bridge.backup.restore()).toEqual({ ok: false });
    expect(await bridge.files.open({ filterName: 'Page', extensions: ['obf'] })).toEqual({ ok: false });
  });

  it('opens a file by the kind asked for and hands back only its text', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect(await bridge.files.open({ filterName: 'Page', extensions: ['obf'] })).toEqual({ ok: true, data: 'hello' });
    expect(shell.openFile).toHaveBeenCalledWith({ extensions: ['obf'] });
    expect(await bridge.backup.restore()).toEqual({ ok: true, data: 'hello' });
    expect(shell.openFile).toHaveBeenLastCalledWith({ extensions: ['mwbackup'] });
  });

  it('treats a picked file with no text as not opened', async () => {
    const bridge = buildNativeBridge(fakeShell({ openFile: async () => ({ ok: true }) }), 'ios', '1.0');
    expect(await bridge.backup.restore()).toEqual({ ok: false });
  });

  it('asks the device which accessibility settings are on, and can buzz', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect((await bridge.deviceAccessibility!()).reduceMotion).toBe(true);
    await bridge.haptic!();
    expect(shell.haptic).toHaveBeenCalled();
  });

  it('passes link messages through as objects and drops what it cannot read', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    await bridge.link!.start('1234');
    expect(shell.linkStart).toHaveBeenCalledWith({ code: '1234' });
    await bridge.link!.send({ type: 'state', screen: 'home' });
    expect(shell.linkSend).toHaveBeenCalledWith({ json: '{"type":"state","screen":"home"}' });
    expect(await bridge.link!.inbox()).toEqual({ messages: [{ type: 'open', screen: 'game' }], peers: 2 });
  });

  it('lists and plays songs from the device’s own Music library', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect(await bridge.music!.access()).toBe('granted');
    expect(await bridge.music!.list()).toEqual([{ id: '42', title: 'Twinkle', artist: 'A' }]);
    expect(await bridge.music!.playlists()).toEqual([{ id: '7', name: 'Bedtime', count: 3 }]);
    await bridge.music!.list({ playlistId: '7', search: 'tw' });
    expect(shell.musicList).toHaveBeenLastCalledWith({ playlistId: '7', search: 'tw' });
    expect(await bridge.music!.play('42')).toBe(true);
    expect(shell.musicPlay).toHaveBeenCalledWith({ id: '42' });
    expect(await bridge.music!.state()).toBe('playing');
  });

  it('picks, plays and removes movies kept on the device', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect(await bridge.movies!.pick('photos')).toEqual([{ id: 'a.mov', title: 'Holiday', bytes: 10, seconds: 60 }]);
    expect(shell.moviePick).toHaveBeenCalledWith({ source: 'photos' });
    expect(await bridge.movies!.play('a.mov')).toBe(true);
    await bridge.movies!.remove('a.mov');
    expect(shell.movieRemove).toHaveBeenCalledWith({ id: 'a.mov' });
  });

  it('opens another app from a link, and refuses a web address without asking the device', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    expect(await bridge.apps!.open(' facetime:// ')).toBe(true);
    expect(shell.appOpen).toHaveBeenCalledWith({ link: 'facetime://' });
    expect(await bridge.apps!.open('https://example.com')).toBe(false);
    expect(shell.appOpen).toHaveBeenCalledTimes(1);
  });

  it('hands a school pack one way over the school’s wifi', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'ios', '1.0');
    await bridge.school!.start('sender', '1234');
    expect(shell.schoolStart).toHaveBeenCalledWith({ role: 'sender', code: '1234' });
    expect(await bridge.school!.send('pack')).toBe(3);
    expect(await bridge.school!.inbox()).toEqual({ messages: ['{}'], peers: 2 });
  });

  it('on Android keeps files, printing, accessibility and the buzz, and hides what only the iPhone and iPad have', async () => {
    const shell = fakeShell();
    const bridge = buildNativeBridge(shell, 'android', '1.0');
    expect(bridge.platform).toBe('android');
    expect(bridge.capabilities).toEqual({
      fullscreen: false,
      startup: false,
      deviceAccessibility: true,
      haptics: true,
      link: false,
      music: false,
      movies: false,
      school: false,
      apps: false,
    });
    expect(bridge.link).toBeUndefined();
    expect(bridge.music).toBeUndefined();
    expect(bridge.movies).toBeUndefined();
    expect(bridge.school).toBeUndefined();
    expect(bridge.apps).toBeUndefined();
    expect(await bridge.backup.restore()).toEqual({ ok: true, data: 'hello' });
    expect(await bridge.files.save('x', { suggestedName: 'a.csv', filterName: 'Spreadsheet', extensions: ['csv'] })).toEqual({ ok: true });
    expect((await bridge.deviceAccessibility!()).textScale).toBe(1.25);
  });

  it('has no start-up setting and stays full screen', async () => {
    const bridge = buildNativeBridge(fakeShell(), 'ios', '1.0');
    expect(await bridge.startup.getOpenAtLogin()).toBe(false);
    expect(await bridge.parentMode.isFullscreen()).toBe(true);
  });
});

describe('knowing which shell the page is in', () => {
  afterEach(() => {
    delete (window as unknown as { Capacitor?: unknown }).Capacitor;
    delete (window as unknown as { myWords?: unknown }).myWords;
    document.documentElement.removeAttribute('data-platform');
    vi.restoreAllMocks();
  });

  it('is nothing in a plain browser or on the desktop', async () => {
    expect(nativePlatform()).toBeUndefined();
    await installNativeBridge();
    expect(window.myWords).toBeUndefined();
  });

  it('is ios inside the iPhone and iPad app', () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    expect(nativePlatform()).toBe('ios');
  });

  it('is android inside the Android app, and nothing for any other shell', () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
    expect(nativePlatform()).toBe('android');
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'electron' };
    expect(nativePlatform()).toBeUndefined();
  });

  it('leaves the desktop bridge alone when one is already there', async () => {
    const existing = { versions: { app: 'desktop' } };
    (window as unknown as { myWords: unknown }).myWords = existing;
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    await installNativeBridge();
    expect(window.myWords).toBe(existing);
  });
});

describe('printing', () => {
  afterEach(() => {
    delete (window as unknown as { myWords?: unknown }).myWords;
    vi.restoreAllMocks();
  });

  it('uses the shell’s own print sheet when it has one', () => {
    const print = vi.fn(async () => undefined);
    (window as unknown as { myWords: unknown }).myWords = { print };
    const windowPrint = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    printPage();
    expect(print).toHaveBeenCalled();
    expect(windowPrint).not.toHaveBeenCalled();
  });

  it('uses the browser’s print otherwise', () => {
    (window as unknown as { myWords: unknown }).myWords = {};
    const windowPrint = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    printPage();
    expect(windowPrint).toHaveBeenCalled();
  });
});
