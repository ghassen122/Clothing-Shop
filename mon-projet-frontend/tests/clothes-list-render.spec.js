import { test, expect } from '@playwright/test';

/**
 * Measures the actual end-to-end time to display the ClothesDisplay list
 * (product grid: image + name + price) — the specific symptom reported as
 * "slow": backend API latency + image load time, not just page navigation.
 */

test('ClothesDisplay list: backend fetch + render + image load timings', async ({ page }) => {
  const start = Date.now();

  const apiResponsePromise = page.waitForResponse(
    (resp) => resp.url().includes('/api/clothe/list'),
    { timeout: 60_000 }
  );

  await page.goto('/');

  const apiResponse = await apiResponsePromise;
  const apiReceivedAt = Date.now() - start;

  await page.waitForSelector('.clothes-item', { timeout: 60_000 });
  const firstItemRenderedAt = Date.now() - start;

  const itemCount = await page.locator('.clothes-item').count();

  await page.waitForFunction(
    () => {
      const imgs = document.querySelectorAll('.clothes-display-list img.img');
      return imgs.length > 0 && Array.from(imgs).every((img) => img.complete);
    },
    { timeout: 60_000 }
  );
  const allImagesLoadedAt = Date.now() - start;

  const firstPriceText = await page.locator('.clothes-item .price').first().textContent();

  console.log('\n=== ClothesDisplay render timeline ===');
  console.log(`Backend /api/clothe/list response (status ${apiResponse.status()}): ${apiReceivedAt}ms`);
  console.log(`First clothes-item in DOM: ${firstItemRenderedAt}ms`);
  console.log(`Item count rendered: ${itemCount}`);
  console.log(`All ${itemCount} product images loaded: ${allImagesLoadedAt}ms`);
  console.log(`First item price visible: "${firstPriceText}"`);
  console.log('=======================================\n');

  expect(apiResponse.ok()).toBeTruthy();
  expect(itemCount).toBeGreaterThan(0);
});
