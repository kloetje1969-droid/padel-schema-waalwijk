import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const widths = [320, 360, 390];
const baseURL = process.env.BASE_URL || "http://127.0.0.1:4173/";
fs.mkdirSync("artifacts", { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
let failures = 0;

try {
  for (const width of widths) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true
    });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    const response = await page.goto(baseURL, {
      waitUntil: "domcontentloaded",
      timeout: 45000
    });
    await page.waitForTimeout(2500);

    const metrics = await page.evaluate(() => ({
      title: document.title,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body?.scrollWidth ?? 0,
      horizontalOverflow:
        document.documentElement.scrollWidth > window.innerWidth + 1
    }));

    const safeTitle = (metrics.title || "app").replace(/[^a-z0-9_-]+/gi, "-").slice(0, 40);
    await page.screenshot({
      path: path.join("artifacts", `${safeTitle}-${width}px.png`),
      fullPage: true
    });

    const result = {
      width,
      status: response?.status() ?? null,
      ...metrics,
      pageErrors
    };
    results.push(result);

    if (!response || !response.ok()) {
      failures++;
      console.error(`HTTP response failed at ${width}px: ${result.status}`);
    }
    if (metrics.horizontalOverflow) {
      failures++;
      console.error(`Horizontal overflow at ${width}px: document is ${metrics.documentWidth}px wide`);
    }
    if (pageErrors.length) {
      failures++;
      console.error(`JavaScript page errors at ${width}px:`, pageErrors);
    }
    await page.close();
  }
} finally {
  await browser.close();
}

fs.writeFileSync("artifacts/report.json", JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
if (failures) process.exit(1);
