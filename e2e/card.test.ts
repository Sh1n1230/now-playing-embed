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
  site.serve(`<iframe src="${card}/embed" width="400" height="240"></iframe>`);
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

test('an iframe too narrow for the card side by side stacks it, and a narrower one says that it is too small', async ({
  page,
  card,
  site,
}) => {
  site.serve(`<iframe src="${card}/embed" width="160" height="400" style="border:0"></iframe>`);
  await page.goto(site.origin);
  const frame = page.frameLocator('iframe');
  await expectTrack(frame);
  const box = async (selector: string) =>
    (await frame.locator(selector).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  const art = await box('.art');
  const body = await box('.body');
  const logo = await box('.logo');
  expect(art.width).toBe(112);
  expect(body.y).toBeGreaterThanOrEqual(art.y + art.height);
  // The whole logo is inside the iframe, at its full width
  expect(logo.width).toBe(80);
  expect(logo.x + logo.width).toBeLessThanOrEqual(160);
  await expect(frame.locator('.too-small')).toBeHidden();

  // So is the text that names the link to Spotify, down to the smallest width that shows the track
  for (const width of ['160', '118']) {
    await page.locator('iframe').evaluate((iframe, value) => iframe.setAttribute('width', value), width);
    await expect.poll(async () => (await box('a.card')).width).toBeLessThanOrEqual(Number(width) - 8);
    const overflow = await frame.locator('.listen').evaluate((band) => {
      const text = document.createRange();
      text.selectNodeContents(band);
      const [inner, outer] = [text.getBoundingClientRect(), band.getBoundingClientRect()];
      return Math.max(outer.left - inner.left, inner.right - outer.right, inner.bottom - outer.bottom, 0);
    });
    expect(overflow, `${width}px`).toBeLessThan(1);
  }

  await page.locator('iframe').evaluate((iframe) => iframe.setAttribute('width', '110'));
  await expect(frame.locator('.too-small')).toBeVisible();
  await expect(frame.locator('.too-small')).toHaveText('Too small to show the track');
  await expect(frame.locator('main.root')).toBeHidden();
});

test('an iframe too low for the whole card shows no track, and says so to whoever added it', async ({
  page,
  card,
  site,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  site.serve(`<iframe src="${card}/embed" width="468" height="150" style="border:0"></iframe>`);
  await page.goto(site.origin);
  const frame = page.frameLocator('iframe');
  const resize = (name: string, value: number) =>
    page.locator('iframe').evaluate((iframe, [n, v]) => iframe.setAttribute(String(n), String(v)), [name, value]);
  await expect(frame.locator('.too-small')).toBeVisible();
  await expect(frame.locator('a.card')).toBeHidden();
  await expect.poll(() => errors.join()).toContain('The iframe is 150px high, but this card needs');

  // It appears as soon as it fits, and exactly then
  await resize('height', 240);
  await expect(frame.locator('a.card')).toBeVisible();
  await expect(frame.locator('.too-small')).toBeHidden();
  const box = await frame.locator('a.card').evaluate((element) => element.getBoundingClientRect().bottom);
  await resize('height', Math.ceil(box));
  await expect(frame.locator('a.card')).toBeVisible();
  await resize('height', Math.ceil(box) - 1);
  await expect(frame.locator('a.card')).toBeHidden();

  // A narrower iframe makes the card taller
  await resize('height', 240);
  await expect(frame.locator('a.card')).toBeVisible();
  await resize('width', 160);
  await expect(frame.locator('a.card')).toBeHidden();
  await expect(frame.locator('.too-small')).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the card is shown only in an iframe as large as in the documents', async ({ page, card }) => {
    for (const [width, height, visible] of [
      [468, 240, true],
      [468, 239, false],
      [237, 400, false],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`${card}/embed`);
      await expect(page.locator('a.card')).toBeVisible({ visible });
      await expect(page.locator('.too-small')).toBeVisible({ visible: !visible });
    }
  });
});

test('track information is not served without the card', async ({ page, card }) => {
  for (const path of ['/api/now-playing', '/embed.js']) {
    expect((await page.request.get(`${card}${path}`)).status()).toBe(404);
  }
});

test(
  'the logo on the SVG card is never drawn narrower than 70px, however small the page shows it',
  { tag: '@every-browser' },
  async ({ page, card, site }) => {
    // Draw only the logo, in a color that nothing else has, and measure it on the screen
    const svg = await (await page.request.get(`${card}/badge.svg?theme=light`)).text();
    const onlyLogo = svg.replace(
      /<\/svg>\s*$/,
      '<style>rect, text, image { visibility: hidden; } .now-playing-logo { fill: #f0f; }</style></svg>',
    );
    site.serve(`<img id="card" src="data:image/svg+xml;base64,${Buffer.from(onlyLogo).toString('base64')}">`);
    await page.goto(site.origin);

    const logoWidth = async (style: string): Promise<number> => {
      await page.locator('#card').evaluate((image, value) => image.setAttribute('style', value), style);
      const screenshot = (await page.locator('#card').screenshot()).toString('base64');
      return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No canvas');
        context.drawImage(image, 0, 0);
        const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
        let [left, right] = [Infinity, -1];
        for (let i = 0; i < pixels.length; i += 4) {
          // Magenta on white. Green falls as the logo covers more of the pixel
          if ((pixels[i + 1] ?? 255) > 200) continue;
          const x = (i / 4) % image.width;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
        return right < 0 ? 0 : right - left + 1;
      }, screenshot);
    };

    // Every 10px, and on both sides of each width at which the layout changes, where the logo is at its smallest
    const limits = [...svg.matchAll(/max-width: (\d+)px/g)].map((match) => Number(match[1]));
    expect(limits).toHaveLength(2);
    const widths = [
      ...Array.from({ length: 46 }, (_, i) => 20 + i * 10),
      ...limits.flatMap((limit) => [limit, limit + 1]),
    ];
    const drawn = [];
    for (const width of widths) drawn.push({ width, logo: await logoWidth(`width: ${width}px`) });
    expect(drawn.filter(({ logo }) => logo > 0 && logo < 70)).toEqual([]);
    // It disappears only below the narrow layout, which is reached by the width or by the height that follows from it.
    // Chromium and WebKit round that height to whole pixels, so 1px above the width limit can already be below it.
    // No layout drops the artwork to keep a larger logo (#120)
    const smallest = Math.min(...limits);
    const lowest = Math.min(...[...svg.matchAll(/max-height: (\d+)px/g)].map((match) => Number(match[1])));
    const cardSize = /<svg[^>]* width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    const [cardWidth, cardHeight] = [Number(cardSize?.[1]), Number(cardSize?.[2])];
    if (!cardWidth || !cardHeight) throw new Error('No size of the card');
    const belowNarrow = (width: number) => width <= smallest || Math.round((width * cardHeight) / cardWidth) <= lowest;
    expect(drawn.filter(({ width, logo }) => logo === 0 && !belowNarrow(width))).toEqual([]);
    expect(drawn.filter(({ width, logo }) => width <= smallest && logo > 0)).toEqual([]);

    // A low box shrinks the card as well, and below the narrow layout it shows no logo either
    for (const height of [Math.round(cardHeight * 0.86), lowest + 1]) {
      expect(await logoWidth(`width: 460px; height: ${height}px; object-fit: contain`)).toBeGreaterThanOrEqual(70);
    }
    expect(await logoWidth(`width: 460px; height: ${lowest}px; object-fit: contain`)).toBe(0);
  },
);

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
