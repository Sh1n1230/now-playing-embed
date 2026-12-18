/**
 * The built Worker in a real browser. The specs in src/spec cover the behavior in detail, so this checks only what they
 * cannot: that the bundle runs on workerd, and that the browser lets the card through (CSP and iframes).
 */
import type { FrameLocator, Page } from '@playwright/test';

import { expect, test } from './fixtures.js';

async function expectTrack(root: Page | FrameLocator): Promise<void> {
  const card = root.getByRole('link', { name: 'Midnight Drive by Neon District' });
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('href', 'https://open.spotify.com/track/track-1');
  for (const image of ['.art', '.logo']) await expect(card.locator(image)).toHaveJSProperty('complete', true);
  for (const image of ['.art', '.logo']) await expect(card.locator(image)).not.toHaveJSProperty('naturalWidth', 0);
}

test('the demo page shows the card in an iframe, within its CSP', async ({ page, card, browserErrors }) => {
  const response = await page.goto(card);
  expect(response?.headers()['content-security-policy']).toContain("default-src 'none'");
  await expectTrack(page.frameLocator('iframe'));
  expect(browserErrors).toEqual([]);
});

test('the iframe shows the card on any site, within its CSP, and runs its script', async ({
  page,
  card,
  site,
  browserErrors,
}) => {
  site.serve(`<iframe src="${card}/embed" width="400" height="160"></iframe>`);
  const script = page.waitForResponse(`${card}/embed-refresh.js`);
  await page.goto(site.origin);
  await expectTrack(page.frameLocator('iframe'));
  expect((await script).status()).toBe(200);
  expect(browserErrors).toEqual([]);
});

test('a narrow card shrinks the artwork instead of squeezing the text', async ({ page, card, site }) => {
  // 240px for the card, and 4px of padding on each side for its focus ring
  site.serve(`<iframe src="${card}/embed" width="248" height="300" style="border:0"></iframe>`);
  await page.goto(site.origin);
  const frame = page.frameLocator('iframe');
  await expectTrack(frame);
  const box = async (selector: string) => (await frame.locator(selector).boundingBox()) ?? { width: 0, height: 0 };
  expect((await box('a.card')).width).toBeLessThanOrEqual(240);
  const art = await box('.art');
  expect(art.width).toBeGreaterThanOrEqual(64);
  expect(art.width).toBeLessThan(112);
  expect(art.height).toBeCloseTo(art.width, 0);
  expect((await box('.body')).width).toBeGreaterThanOrEqual(120);

  // With enough room, the artwork keeps its size
  await page.locator('iframe').evaluate((iframe) => iframe.setAttribute('width', '468'));
  await expect.poll(async () => (await box('.art')).width).toBe(112);
});

test('track information is not served without the card', async ({ page, card }) => {
  for (const path of ['/api/now-playing', '/embed.js']) {
    expect((await page.request.get(`${card}${path}`)).status()).toBe(404);
  }
});

test('the SVG card is drawn as an image, with the artwork embedded', async ({ page, card, site, browserErrors }) => {
  site.serve(`<img src="${card}/badge.svg" alt="Now playing">`);
  const badge = page.waitForResponse(`${card}/badge.svg`);
  await page.goto(site.origin);
  const svg = await (await badge).text();
  expect(svg).toContain('Midnight Drive');
  expect(svg).toContain('data:image/png;base64,');
  await expect(page.getByAltText('Now playing')).not.toHaveJSProperty('naturalWidth', 0);
  expect(browserErrors).toEqual([]);
});
