// Memotret website toko contoh untuk halaman publik dan README. Jalankan saat server hidup: node scripts/cuplikan.mjs http://localhost:3000
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.argv[2] ?? "http://localhost:3000";
const b = await chromium.launch();
for (const [n, width, height, s, path] of [["toko-pc", 1280, 820, 1.25, "/toko/kenanga"], ["toko-hp", 390, 850, 1.6, "/toko/kenanga"], ["beranda", 1366, 768, 1.2, "/"]]) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: s });
  await p.goto(`${base}${path}`, { waitUntil: "load", timeout: 60000 });
  await p.addStyleTag({ content: "nextjs-portal{display:none}" });
  await p.waitForTimeout(path === "/" ? 6000 : 1500);
  const png = (await p.screenshot()).toString("base64");
  const url = await p.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.86); }, png);
  writeFileSync(`public/cuplikan/${n}.webp`, Buffer.from(url.split(",")[1], "base64"));
}
await b.close();
