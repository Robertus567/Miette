// Membuat versi 256 piksel dari gambar roti dan benda fitur, untuk daftar dan ikon. Jalankan: node scripts/kecilkan.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch(), p = await b.newPage();
for (const set of ["roti", "stasiun"]) {
  mkdirSync(`public/${set}/kecil`, { recursive: true });
  for (const f of readdirSync(`public/${set}`).filter((x) => x.endsWith(".webp"))) {
    const url = await p.evaluate(async (d) => {
      const i = new Image(); i.src = `data:image/webp;base64,${d}`; await i.decode();
      const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, 256, 256);
      return c.toDataURL("image/webp", 0.84);
    }, readFileSync(`public/${set}/${f}`).toString("base64"));
    writeFileSync(`public/${set}/kecil/${f}`, Buffer.from(url.split(",")[1], "base64"));
  }
}
await b.close();
