import { chromium } from '../frontend/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.SHOTS_URL || 'http://localhost:5173';
const OUT_DIR = process.env.SHOTS_DIR || './shots/before';
const SLUG = process.env.PRODUCT_SLUG || 'RC_-_Ring_Bottle_(500ml)_-_1854';

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'products', path: '/products' },
  { name: 'product-detail', path: `/products/${SLUG}` },
  { name: 'customize', path: `/products/${SLUG}?customize=1` },
  { name: 'checkout', path: '/checkout' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

for (const p of PAGES) {
  const url = `${BASE_URL}${p.path}`;
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  } catch {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 350) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  const outPath = path.join(OUT_DIR, `${p.name}.png`);
  await page.screenshot({ path: outPath, fullPage: true });
  console.log(`Saved ${outPath}`);
}

await browser.close();
