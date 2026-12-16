/**
 * The built Worker in a real browser. The specs in src/spec cover the behavior in detail, so this checks only what they
 * cannot: that the bundle runs on workerd, and that the browser lets the card through (CSP, CORS, and iframes).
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

test('the demo page shows the card within its CSP', async ({ page, card, browserErrors }) => {
  const response = await page.goto(card);
  expect(response?.headers()['content-security-policy']).toContain("default-src 'none'");
  await expectTrack(page);
  expect(browserErrors).toEqual([]);
});

test('embed.js shows the card on a site listed in CORS_ORIGIN', async ({ page, card, site, browserErrors }) => {
  site.serve(`<script src="${card}/embed.js"></script>`);
  await page.goto(site.origin);
  await expectTrack(page);
  expect(browserErrors).toEqual([]);
});

test('embed.js cannot read the API on a site that is not listed', async ({ page, card, site, browserErrors }) => {
  site.serve(`<script src="${card}/embed.js"></script>`);
  await page.goto(site.unlistedOrigin);
  await expect.poll(() => browserErrors.join('\n')).toContain('blocked by CORS policy');
  await expect(page.getByText('Midnight Drive')).toHaveCount(0);
});

test('the iframe shows the card on any site, within its CSP', async ({ page, card, site, browserErrors }) => {
  site.serve(`<iframe src="${card}/embed" width="400" height="160"></iframe>`);
  await page.goto(site.unlistedOrigin);
  await expectTrack(page.frameLocator('iframe'));
  expect(browserErrors).toEqual([]);
});

test('a narrow card shrinks the artwork instead of squeezing the text', async ({ page, card, site }) => {
  site.serve(`<div style="width: 240px"><script src="${card}/embed.js"></script></div>`);
  await page.goto(site.origin);
  await expectTrack(page);
  const box = async (selector: string) => (await page.locator(selector).boundingBox()) ?? { width: 0, height: 0 };
  expect((await box('a.card')).width).toBeLessThanOrEqual(240);
  const art = await box('.art');
  expect(art.width).toBeGreaterThanOrEqual(64);
  expect(art.width).toBeLessThan(112);
  expect(art.height).toBeCloseTo(art.width, 0);
  expect((await box('.body')).width).toBeGreaterThanOrEqual(120);

  // With enough room, the artwork keeps its size
  await page
    .locator('div')
    .first()
    .evaluate((parent) => (parent.style.width = '460px'));
  expect(await box('.art')).toMatchObject({ width: 112, height: 112 });
});

test('the SVG card is drawn as an image, with the artwork embedded', async ({ page, card, site, browserErrors }) => {
  site.serve(`<img src="${card}/badge.svg" alt="Now playing">`);
  const badge = page.waitForResponse(`${card}/badge.svg`);
  await page.goto(site.unlistedOrigin);
  const svg = await (await badge).text();
  expect(svg).toContain('Midnight Drive');
  expect(svg).toContain('data:image/png;base64,');
  await expect(page.getByAltText('Now playing')).not.toHaveJSProperty('naturalWidth', 0);
  expect(browserErrors).toEqual([]);
});
