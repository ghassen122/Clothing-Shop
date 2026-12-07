import { test, expect } from '@playwright/test';

/**
 * Performance testing with Playwright — Navigation Timing API metrics.
 *
 * One helper collects every measurement in a single page load; each test
 * then asserts one metric against its own threshold. Run with:
 *   npx playwright test tests/performance-metrics.spec.js --ui
 */

// Maximum allowed values per metric. Tune to the app's real targets.
// Note: request count is measured against the Vite DEV server, which serves
// every module as its own unbundled HTTP request — a production build
// (`vite build` + `vite preview`) will show a much lower count.
const THRESHOLDS = {
  ttfbMs: 2000,
  fcpMs: 5000,
  domContentLoadedMs: 6000,
  fullPageLoadMs: 12000,
  maxRequests: 150,
  maxTransferKB: 6000,
};

async function collectPerformanceMetrics(page, path) {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle');

  return page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const paintEntries = performance.getEntriesByType('paint');
    const fcpEntry = paintEntries.find((e) => e.name === 'first-contentful-paint');
    const resources = performance.getEntriesByType('resource');

    return {
      ttfb: nav ? nav.responseStart - nav.requestStart : null,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : null,
      fullPageLoad: nav ? nav.loadEventEnd : null,
      firstContentfulPaint: fcpEntry ? fcpEntry.startTime : null,
      requestCount: resources.length,
      totalTransferBytes: resources.reduce((sum, r) => sum + (r.transferSize || 0), 0),
    };
  });
}

// Run serially: each test loads the full page against the live backend,
// and parallel workers hammering it at once causes network contention
// that skews the very metrics we're trying to measure.
test.describe.configure({ mode: 'serial' });

test.describe('Home page performance metrics', () => {
  test('time to first byte stays under threshold', async ({ page }) => {
    const metrics = await collectPerformanceMetrics(page, '/');
    console.log(`TTFB: ${metrics.ttfb?.toFixed(0)}ms (limit ${THRESHOLDS.ttfbMs}ms)`);
    expect(metrics.ttfb).not.toBeNull();
    expect(metrics.ttfb).toBeLessThan(THRESHOLDS.ttfbMs);
  });

  test('first contentful paint stays under threshold', async ({ page }) => {
    const metrics = await collectPerformanceMetrics(page, '/');
    console.log(`FCP: ${metrics.firstContentfulPaint?.toFixed(0)}ms (limit ${THRESHOLDS.fcpMs}ms)`);
    test.skip(metrics.firstContentfulPaint === null, 'FCP not available in this browser/run');
    expect(metrics.firstContentfulPaint).toBeLessThan(THRESHOLDS.fcpMs);
  });

  test('DOM content loaded stays under threshold', async ({ page }) => {
    const metrics = await collectPerformanceMetrics(page, '/');
    console.log(`DOMContentLoaded: ${metrics.domContentLoaded?.toFixed(0)}ms (limit ${THRESHOLDS.domContentLoadedMs}ms)`);
    expect(metrics.domContentLoaded).not.toBeNull();
    expect(metrics.domContentLoaded).toBeLessThan(THRESHOLDS.domContentLoadedMs);
  });

  test('full page load stays under threshold', async ({ page }) => {
    const metrics = await collectPerformanceMetrics(page, '/');
    console.log(`Full page load: ${metrics.fullPageLoad?.toFixed(0)}ms (limit ${THRESHOLDS.fullPageLoadMs}ms)`);
    expect(metrics.fullPageLoad).not.toBeNull();
    expect(metrics.fullPageLoad).toBeLessThan(THRESHOLDS.fullPageLoadMs);
  });

  test('resource count and transfer size stay under thresholds', async ({ page }) => {
    const metrics = await collectPerformanceMetrics(page, '/');
    const transferKB = metrics.totalTransferBytes / 1024;
    console.log(`Requests: ${metrics.requestCount} (limit ${THRESHOLDS.maxRequests})`);
    console.log(`Transfer size: ${transferKB.toFixed(1)}KB (limit ${THRESHOLDS.maxTransferKB}KB)`);
    expect(metrics.requestCount).toBeLessThan(THRESHOLDS.maxRequests);
    expect(transferKB).toBeLessThan(THRESHOLDS.maxTransferKB);
  });
});
