import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { boardButton, completeFirstRun, enterParentMode, exitParentMode, launchApp, makeUserDataDir, openTab, setUpPin } from './helpers';

const OUT = join(__dirname, '..', '..', 'marketing', 'advert', 'shots');

// Takes the pictures the 60 second advert is made from, out of the real packaged app. It only runs when asked:
//   ADVERT=1 npx playwright test tests/e2e/advert-shots.spec.ts
test.skip(!process.env['ADVERT'], 'only run when making the advert');

test('app states for the advert', async () => {
  test.setTimeout(300_000);
  mkdirSync(OUT, { recursive: true });
  const user = makeUserDataDir('advert');
  const app = await launchApp(user.dir);
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]!;
    win.unmaximize();
    win.setContentSize(1280, 800);
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  const shot = async (name: string) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT, `${name}.png`) });
  };
  const taps: Record<string, [number, number]> = {};
  const tap = async (key: string, loc: import('@playwright/test').Locator) => {
    const b = await loc.boundingBox();
    if (b) taps[key] = [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
    await loc.click();
  };
  await completeFirstRun(page, '1357');

  // Names, family and a school day first, so every screen looks lived in
  await enterParentMode(page, '1357');
  await openTab(page, /^User$/);
  await page.locator('.parent-mode-screen__main input').first().fill('Lucy');
  await openTab(page, /^My family$/);
  for (const [who, kind] of [['Mum', 'family'], ['Dad', 'family'], ['Grandma', 'family'], ['Sam', 'friends']] as const) {
    await page.locator('.family-tab__add input[type="text"]').fill(who);
    await page.locator('.family-tab__add select').selectOption(kind);
    await page.getByRole('button', { name: 'Add person' }).click();
  }
  await openTab(page, /^School$/);
  await page.locator('button', { hasText: 'Turn School Mode on' }).click();
  await setUpPin(page, '2468');
  await setUpPin(page, '2468');
  await exitParentMode(page);
  await page.locator('.school-mode-button').click();
  await setUpPin(page, '2468');
  const school = (name: string) => page.locator('.parent-nav__tab', { hasText: new RegExp(`^${name}$`) }).click();
  await school('Lesson pages');
  for (const name of ['Registration', 'Lesson 1']) {
    await page.getByPlaceholder('New page name').fill(name);
    await page.getByRole('button', { name: 'Add page' }).click();
  }
  await school('Classroom set-up');
  await page.locator('button', { hasText: 'Start from a typical school day' }).click();
  await page.locator('button', { hasText: 'Link lesson pages to the timetable' }).click();
  await school('Today');
  await shot('school-today');
  await school('Timetable');
  await shot('school-timetable');
  await school('Targets');
  await page.locator('.targets-tab__form input[type="text"]').fill('Uses "I want" and a word to ask for what they need, four times a day.');
  await page.locator('.targets-tab__form').evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await shot('school-targets');
  await school('School pack');
  await shot('school-pack');
  await page.locator('.parent-mode-screen__exit').click();
  await expect(page.locator('.app-shell')).toBeVisible();

  // Top bar: Games and Movies-free set, so the bar reads well on screen
  await enterParentMode(page, '1357');
  await openTab(page, /^Quick Access$/);
  const slots = page.locator('.quick-access-tab__slot select');
  await slots.nth(5).selectOption('game');
  await exitParentMode(page);

  await shot('home-school');

  // Talk, one press at a time
  await page.locator('.home-screen__tile', { hasText: 'Talk' }).click();
  await shot('talk-0');
  await tap('talkI', boardButton(page, 'I'));
  await shot('talk-1');
  await tap('talkLike', boardButton(page, 'like'));
  await shot('talk-2');
  await tap('talkFood', boardButton(page, 'Food'));
  await shot('talk-3');
  await tap('talkDrinks', boardButton(page, 'Drinks'));
  await shot('talk-4');
  await tap('talkJuice', boardButton(page, 'juice'));
  await shot('talk-5');
  taps['speak'] = await page.locator('.sentence-strip__speak').boundingBox().then((b) => [Math.round(b!.x + b!.width / 2), Math.round(b!.y + b!.height / 2)] as [number, number]);

  // Feelings
  await page.locator('.quick-access-bar__button', { hasText: 'Help' }).click();
  await page.locator('.page-tabs__tab', { hasText: /^Feelings$/ }).click();
  await shot('feel-0');
  await tap('worried', page.locator('.feelings-help-screen .board-button', { hasText: 'worried' }));
  await shot('feel-1');
  await tap('feelALot', page.locator('.intensity-row__button', { hasText: 'a lot' }));
  await shot('feel-2');

  // My body
  await page.locator('.page-tabs__tab', { hasText: /^My body$/ }).click();
  await shot('body-0');
  const parts = await page.locator('.my-body__part').allTextContents();
  console.log('PARTS', JSON.stringify(parts));
  await tap('tummy', page.locator('.my-body__part', { hasText: /tummy/i }).first());
  await shot('body-1');
  await tap('hurts', page.locator('.my-body button', { hasText: 'Hurts' }).first());
  await tap('bodyALot', page.locator('.my-body button', { hasText: /^a lot$/ }).first());
  await shot('body-2');
  await page.locator('.page-tabs__tab', { hasText: /^Calm$/ }).click();
  await shot('calm');

  // Games
  await page.locator('.quick-access-bar__button', { hasText: 'Games' }).click();
  await shot('games-0');
  await tap('treeTile', page.locator('.games-menu__tile', { hasText: 'Make a tree' }));
  await shot('tree-0');
  const tool = (name: string) => page.locator('.tree-screen__tool', { hasText: name });
  const slot = (i: number) => page.locator('.tree-screen__slot').nth(i);
  await tool('Star').click(); await slot(0).click();
  const baubles: Array<[string, number[]]> = [['Red bauble', [1, 6, 11, 14]], ['Blue bauble', [2, 8, 12, 17]], ['Gold bauble', [3, 9, 13, 16]], ['Pink bauble', [4, 7, 10, 15]], ['Purple bauble', [5, 18]]];
  for (const [name, idx] of baubles) { await tool(name).click(); for (const i of idx) await slot(i).click(); }
  await tool('Red present').click(); await slot(19).click();
  await tool('Blue present').click(); await slot(20).click();
  await tool('Gold present').click(); await slot(21).click();
  await shot('tree-1');
  await page.locator('.games-shell__back').click();
  await page.locator('.games-menu__tile', { hasText: 'Snap' }).click();
  await page.getByRole('button', { name: 'Turn a card' }).click();
  await shot('snap-0');
  await page.locator('.games-shell__back').click();
  await page.locator('.games-menu__tile', { hasText: 'Piano' }).click();
  await shot('piano-0');
  await page.locator('.games-shell__back').click();
  await page.locator('.games-menu__tile', { hasText: 'Draw' }).click();
  await page.waitForTimeout(300);
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  if (box) {
    const stroke = async (pts: Array<[number, number]>) => {
      await page.mouse.move(box.x + pts[0]![0] * box.width, box.y + pts[0]![1] * box.height);
      await page.mouse.down();
      for (const [x, y] of pts.slice(1)) await page.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 8 });
      await page.mouse.up();
    };
    await stroke([[0.2, 0.7], [0.3, 0.3], [0.4, 0.7], [0.2, 0.7]]);
    await page.locator('.draw-screen__colour, [aria-label*="Red"]').first().click().catch(() => undefined);
    await stroke([[0.5, 0.7], [0.5, 0.3], [0.7, 0.3], [0.7, 0.7], [0.5, 0.7]]);
    await stroke([[0.15, 0.3], [0.5, 0.1], [0.75, 0.3]]);
  }
  await shot('draw-0');

  // My family
  await page.locator('.quick-access-bar__button', { hasText: 'Home' }).click();

  // A phone, held upright, and an iPad-shaped window
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.home-screen__tile', { hasText: 'Talk' }).click();
  await page.locator('.talk-screen__nav-button', { hasText: 'Back' }).click();
  await page.locator('.talk-screen__nav-button', { hasText: 'Back' }).click();
  await boardButton(page, 'I').click();
  await boardButton(page, 'want').click();
  await shot('phone-talk');
  await page.locator('.quick-access-bar__button', { hasText: 'Home' }).click();
  await shot('phone-home');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.locator('.home-screen__tile', { hasText: 'Talk' }).click();
  await page.locator('.sentence-strip__clear').click();
  await boardButton(page, 'I').click();
  await boardButton(page, 'want').click();
  await shot('ipad-talk');

  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(OUT, 'taps.json'), JSON.stringify(taps, null, 1));
  await app.close();
  user.remove();
});
