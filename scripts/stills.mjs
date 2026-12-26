// Render several stills of one composition with a single bundle.
// usage: node scripts/stills.mjs <compId> <outDir> <scale> <frame,frame,...>
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "node:path";
const [comp, outDir, scale, framesArg] = process.argv.slice(2);
// BUNDLE=<dir> reuses a finished bundle (lets several browsers run in parallel)
const serveUrl = process.env.BUNDLE ? path.resolve(process.env.BUNDLE) : await bundle({ entryPoint: path.resolve("src/index.ts") });
const browser = await openBrowser("chrome", { browserExecutable: "/opt/pw-browsers/chromium", chromiumOptions: { gl: "swangle" } });
const composition = await selectComposition({ serveUrl, id: comp, puppeteerInstance: browser, chromiumOptions: { gl: "swangle" } });
for (const f of framesArg.split(",").map(Number)) {
  const out = path.join(outDir, `${comp}_${String(f).padStart(5, "0")}.png`);
  await renderStill({ serveUrl, composition, frame: f, output: out, scale: Number(scale), puppeteerInstance: browser, chromiumOptions: { gl: "swangle" } });
  console.log("ok", out);
}
await browser.close({ silent: true });
