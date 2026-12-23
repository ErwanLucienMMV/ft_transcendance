import { expect, Page, test } from '@playwright/test';
import { signedIn, verifiedAccount } from './players';

/** Pages anyone can open; the address of a missing item must fail politely too. */
const PUBLIC_PAGES = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/board',
  '/puzzle',
  '/puzzle/archive',
  '/leaderboard',
  '/progression',
  '/live',
  '/status',
  '/rules',
  '/design',
  '/privacy',
  '/terms',
  '/players/not-an-id',
  '/replay/not-an-id',
  '/does-not-exist',
];
/** Pages of the signed-in player. */
const ACCOUNT_PAGES = ['/play', '/history', '/friends', '/messages', '/settings', '/session'];

/** Opens each page and returns the errors and warnings that the console and the page reported. */
async function visit(page: Page, paths: readonly string[]): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`${page.url()}: ${error.message}`));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      problems.push(`${page.url()}: ${message.text()}`);
  });
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible();
    // Late requests (lists, presence) report their errors after the first paint.
    await page.waitForLoadState('networkidle');
  }
  return problems;
}

test('every public page opens without a console message, and has one h1', async ({ page }) => {
  expect(await visit(page, PUBLIC_PAGES)).toEqual([]);
  for (const path of ['/', '/design', '/live'])
    await page.goto(path).then(() => expect(page.locator('h1')).toHaveCount(1));
});

test('every account page opens without a console message', async ({ browser, request }) => {
  const username = await verifiedAccount(request);
  const page = await signedIn(browser, username);
  const own = await page.getByRole('link', { name: username }).first().getAttribute('href');
  expect(await visit(page, [...ACCOUNT_PAGES, ...PUBLIC_PAGES, own!])).toEqual([]);
});

test('a game followed without a click in the page logs nothing', async ({ browser, request }) => {
  const host = await signedIn(browser, await verifiedAccount(request));
  const guest = await signedIn(browser, await verifiedAccount(request));
  await host.getByRole('navigation').getByRole('link', { name: 'Play', exact: true }).click();
  await host.getByRole('button', { name: /^Create a (casual|rated) game$/ }).click();
  await guest.goto(new URL(await host.getByLabel('Game link').inputValue()).pathname);
  const headline = (page: Page) => page.locator('#game-title');
  await expect(headline(host)).toHaveText(/^(Your|Opponent's) turn$/);
  await expect(headline(guest)).toHaveText(/^(Your|Opponent's) turn$/);
  const hostWhite = (await headline(host).textContent()) === 'Your turn';
  const [white, black] = hostWhite ? [host, guest] : [guest, host];

  // The reload forgets the earlier clicks. Playwright's locators count as a user gesture, so the
  // page is only watched from outside until the move has arrived.
  const problems: string[] = [];
  black.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  let received = '';
  black.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => (received += payload.toString())),
  );
  await black.reload();
  await expect.poll(() => received).toContain('GAME_STATE');
  await white.locator('[data-square="e2"]').click();
  await white.locator('[data-square="e4"]').click();
  await expect.poll(() => received).toContain('MOVE_PLAYED');
  await black.waitForTimeout(500);
  expect(problems).toEqual([]);
  await expect(black.locator('.move-list li')).toHaveCount(1);
});
