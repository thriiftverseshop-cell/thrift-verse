import puppeteer from "puppeteer-core";
import path from "node:path";

const [, , htmlPath, outDir, fps = "30", dur = "4.2", stills = ""] = process.argv;
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--allow-file-access-from-files"],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await page.goto("file://" + path.resolve(htmlPath) + "#capture");
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => document.getElementById("logo").complete);
const stage = await page.$("#stage");

if (stills) {
  for (const t of stills.split(",")) {
    await page.evaluate((t) => window.render(+t), t);
    await stage.screenshot({ path: `${outDir}/still-${t}.png` });
  }
} else {
  const n = Math.round(+fps * +dur);
  for (let f = 0; f < n; f++) {
    await page.evaluate((t) => window.render(t), f / +fps);
    await stage.screenshot({ path: `${outDir}/f${String(f).padStart(4, "0")}.png` });
  }
}
await browser.close();
