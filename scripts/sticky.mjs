import { chromium } from '../frontend/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.SHOTS_URL || 'http://localhost:5173';
const OUT_DIR = './shots/task2c';
const SLUG = process.env.PRODUCT_SLUG || 'RC_-_Ring_Bottle_(500ml)_-_1854';

fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await context.newPage();

// 1. Home
await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 25000 });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT_DIR, 'home.png') });
console.log('Saved shots/task2c/home.png');

// 2. Product page top & sticky bar after scrolling past main CTA
await page.goto(`${BASE_URL}/products/${SLUG}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: path.join(OUT_DIR, 'product-top.png') });
console.log('Saved shots/task2c/product-top.png');

await page.evaluate(() => window.scrollTo(0, 1200));
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT_DIR, 'product-sticky.png') });
console.log('Saved shots/task2c/product-sticky.png');

// 3. Customize view
await page.goto(`${BASE_URL}/products/${SLUG}?customize=1`, { waitUntil: 'domcontentloaded', timeout: 25000 });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT_DIR, 'customize.png') });
console.log('Saved shots/task2c/customize.png');

// 4. Checkout
await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded', timeout: 25000 });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT_DIR, 'checkout.png') });
console.log('Saved shots/task2c/checkout.png');

await browser.close();
