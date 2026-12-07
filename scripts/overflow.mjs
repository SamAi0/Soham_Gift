import { chromium } from '../frontend/node_modules/playwright/index.mjs';

const BASE_URL = process.env.SHOTS_URL || 'http://localhost:5173';
const SLUG = process.env.PRODUCT_SLUG || 'RC_-_Ring_Bottle_(500ml)_-_1854';

const PAGES = ['/', '/products', `/products/${SLUG}`, `/products/${SLUG}?customize=1`, '/checkout'];
const WIDTHS = [360, 390, 430];

const browser = await chromium.launch({ channel: 'chrome' });

for (const width of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();

  for (const p of PAGES) {
    try {
      await page.goto(`${BASE_URL}${p}`, { waitUntil: 'networkidle', timeout: 25000 });
    } catch {
      await page.goto(`${BASE_URL}${p}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
    }
    await page.waitForTimeout(300);

    const overflowing = await page.evaluate(() => {
      const vw = window.innerWidth;
      if (document.documentElement.scrollWidth <= vw) return [];
      const results = [];
      for (const el of document.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > vw + 1) {
          results.push({
            tag: el.tagName.toLowerCase(),
            classes: typeof el.className === 'string' ? el.className.slice(0, 80) : '',
            right: Math.round(rect.right),
            vw,
            text: (el.innerText || '').trim().slice(0, 40),
          });
        }
      }
      return results.slice(0, 15);
    });

    if (overflowing.length > 0) {
      console.log(`[OVERFLOW] width=${width} page=${p} count=${overflowing.length}`);
      for (const item of overflowing) {
        console.log(`  <${item.tag}> right=${item.right}>${item.vw} class="${item.classes}" text="${item.text}"`);
      }
    } else {
      console.log(`[OK] width=${width} page=${p} (0 overflowing elements)`);
    }
  }
  await context.close();
}

await browser.close();
