import { test, expect } from '@playwright/test';

/**
 * Performance audit focused on images: payload size, oversizing, lazy-loading,
 * and layout-shift risk (missing width/height). Run with:
 *   npx playwright test tests/image-performance.spec.js --headed
 * Open the HTML report with:
 *   npx playwright show-report
 */

const PAGES = [
  { name: 'Home', path: '/' },
];

for (const { name, path } of PAGES) {
  test(`${name} page: image performance audit`, async ({ page }) => {
    const imageRequests = [];

    page.on('response', async (response) => {
      const request = response.request();
      if (request.resourceType() !== 'image') return;
      try {
        const sizes = await response.body().then((b) => b.length).catch(() => null);
        const timing = request.timing();
        imageRequests.push({
          url: response.url(),
          status: response.status(),
          bytes: sizes,
          durationMs: timing ? Math.round(timing.responseEnd - timing.requestStart) : null,
        });
      } catch {
        // ignore bodies that fail to resolve (e.g. aborted/cached)
      }
    });

    const navStart = Date.now();
    await page.goto(path, { waitUntil: 'networkidle' });
    const navDurationMs = Date.now() - navStart;

    // Give lazy-loaded / below-the-fold images a chance to settle.
    await page.waitForTimeout(500);

    const imgElements = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img')).map((img) => ({
        src: img.currentSrc || img.src,
        alt: img.alt,
        loadingAttr: img.getAttribute('loading'),
        hasWidthAttr: img.hasAttribute('width'),
        hasHeightAttr: img.hasAttribute('height'),
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        renderedWidth: img.clientWidth,
        renderedHeight: img.clientHeight,
      }))
    );

    const totalBytes = imageRequests.reduce((sum, r) => sum + (r.bytes || 0), 0);
    const slowImages = imageRequests.filter((r) => (r.durationMs || 0) > 1000);
    const oversized = imgElements.filter(
      (img) =>
        img.renderedWidth > 0 &&
        img.naturalWidth > 0 &&
        img.naturalWidth > img.renderedWidth * 2
    );
    const missingDimensions = imgElements.filter(
      (img) => !img.hasWidthAttr || !img.hasHeightAttr
    );
    const missingLazy = imgElements.filter(
      (img) => img.loadingAttr !== 'lazy' && img.renderedWidth > 0
    );

    console.log(`\n=== Image performance report: ${name} (${path}) ===`);
    console.log(`Page load (networkidle): ${navDurationMs}ms`);
    console.log(`Images requested: ${imageRequests.length}`);
    console.log(`Total image payload: ${(totalBytes / 1024).toFixed(1)} KB`);
    console.log(`Images slower than 1000ms: ${slowImages.length}`);
    slowImages.forEach((r) => console.log(`  SLOW  ${r.durationMs}ms  ${r.url}`));
    console.log(`Images rendered 2x+ larger than natural size needs (no resizing applied): ${oversized.length}`);
    oversized.forEach((img) =>
      console.log(
        `  OVERSIZED  natural ${img.naturalWidth}x${img.naturalHeight} -> rendered ${img.renderedWidth}x${img.renderedHeight}  ${img.src}`
      )
    );
    console.log(`<img> tags missing explicit width/height (CLS risk): ${missingDimensions.length}`);
    missingDimensions.forEach((img) => console.log(`  NO-DIMENSIONS  ${img.src}`));
    console.log(`<img> tags missing loading="lazy": ${missingLazy.length}`);
    missingLazy.forEach((img) => console.log(`  NO-LAZY  ${img.src}`));
    console.log('================================================\n');

    // Soft budgets — tune these to the app's actual targets.
    expect(imageRequests.every((r) => r.status < 400), 'all images should load successfully').toBeTruthy();
  });
}
