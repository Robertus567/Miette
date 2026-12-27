// Merender model 3D menjadi gambar: roti ke public/roti, benda fitur ke public/stasiun.
// Jalankan: node scripts/render-gambar.mjs [roti|stasiun|orang] [kunci,kunci]
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const entry = `
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { makeBread } from "@/components/three/breads";
import { makeStation } from "@/components/three/props";
import { makePerson, makeSparrow, LOOKS, animateBird } from "@/components/three/characters";
const SIZE = 720;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(SIZE, SIZE); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.98;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
// Bayangan sentuh: siluet benda dilihat dari bawah, dikaburkan, lalu dipasang di lantai.
const contact = (o) => {
  const box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const half = Math.max(sz.x, sz.z) * 0.98, N = 320, t = new THREE.WebGLRenderTarget(N, N);
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, sz.y + 2);
  cam.up.set(0, 0, -1); cam.position.set(c.x, box.max.y + 1, c.z); cam.lookAt(c.x, 0, c.z);
  const s = new THREE.Scene(), home = o.parent; s.overrideMaterial = new THREE.MeshBasicMaterial({ color: "#fff", side: THREE.DoubleSide }); s.background = new THREE.Color("#000"); s.add(o);
  r.setRenderTarget(t); r.render(s, cam); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(t, 0, 0, N, N, px); r.setRenderTarget(null); home.add(o);
  const a = document.createElement("canvas"); a.width = a.height = N; const x = a.getContext("2d"), im = x.createImageData(N, N);
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const q = (i * N + k) * 4; im.data.set([27, 37, 80, px[((N - 1 - i) * N + k) * 4] > 90 ? 255 : 0], q); } x.putImageData(im, 0, 0);
  const b = document.createElement("canvas"); b.width = b.height = N; const y = b.getContext("2d");
  y.filter = "blur(12px)"; y.globalAlpha = 0.4; y.drawImage(a, 5, 6); y.filter = "blur(5px)"; y.globalAlpha = 0.3; y.drawImage(a, 0, 1);
  const tex = new THREE.CanvasTexture(b); tex.colorSpace = THREE.SRGBColorSpace;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  f.rotation.x = -Math.PI / 2; f.position.set(c.x, 0.002, c.z); return f;
};
window.shoot = (set, key) => {
  const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.42;
  let o; const wall = ["bonjour", "atur"].includes(key);
  if (set === "roti") { o = makeBread(key); o.rotation.y = key === "tawar" ? -0.55 : key === "baguette" ? 0.62 : -0.42; }
  else if (set === "stasiun") { o = makeStation(key); o.rotation.y = wall ? -0.3 : -0.45; const sign = o.getObjectByName("papan"); if (sign) sign.rotation.y = 0.35; }
  else { if (key === "miette") { const b = makeSparrow(); animateBird(b, 1.2); o = b.root; } else o = makePerson(LOOKS[key]).root; o.rotation.y = -0.35; }
  s.add(o); const low = new THREE.Box3().setFromObject(o).min.y; o.position.y -= low; if (set === "stasiun") { const f = 2 / new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).length(); o.scale.setScalar(f); o.position.y *= f; }
  const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); const R = b.getSize(new THREE.Vector3()).length() / 2;
  const sun = new THREE.DirectionalLight("#fff1d6", 3.1); sun.position.set(-3, 5.5, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); s.add(sun);
  const rim = new THREE.DirectionalLight("#bcd0ff", 1.1); rim.position.set(4, 2.5, -3); s.add(rim);
  if (!wall) s.add(contact(o));
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); const d = (R / Math.sin((13 * Math.PI) / 180)) * 0.74;
  cam.position.copy(c).add(new THREE.Vector3(0, set === "roti" ? 0.62 : wall ? 0.12 : 0.36, 1).normalize().multiplyScalar(d)); cam.lookAt(c); // Dirapatkan supaya roti memenuhi bingkai tanpa terpotong.
  const m = new THREE.Vector3(); let far = 0; cam.updateMatrixWorld();
  o.traverse((x) => { if (!x.isMesh) return; const g = x.geometry.attributes.position; for (let i = 0; i < g.count; i += 5) { m.fromBufferAttribute(g, i).applyMatrix4(x.matrixWorld).project(cam); far = Math.max(far, Math.abs(m.x), Math.abs(m.y)); } });
  cam.zoom = 0.84 / far; cam.updateProjectionMatrix(); r.render(s, cam);
  // Bayangan dipudarkan di dekat tepi supaya tidak terlihat terpotong. Bendanya sendiri tidak disentuh.
  const W = r.domElement.width, cv = document.createElement("canvas"); cv.width = cv.height = W; const x = cv.getContext("2d"); x.drawImage(r.domElement, 0, 0);
  const im = x.getImageData(0, 0, W, W), a = im.data, F = W * 0.16;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4 + 3; if (a[k] > 235 || !a[k]) continue; const t = Math.min(1, Math.min(i, j, W - 1 - i, W - 1 - j) / F); a[k] *= t * t * (3 - 2 * t); }
  x.putImageData(im, 0, 0);
  return cv.toDataURL("image/webp", 0.9);
};`;
const out = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, format: "iife", alias: { "@": process.cwd() } });
const SETS = {
  roti: ["croissant", "pain", "baguette", "boule", "tawar", "sobek", "brioche", "rol", "eclair", "tart", "kue", "bolu", "muffin", "kukis", "macaron", "donat"],
  stasiun: ["bonjour", "comptoir", "vitrine", "sisa", "enseigne", "fournee", "garde", "brigade", "prix", "caisse", "atur"],
  orang: ["baker", "kawan", "pembeli", "pembeli2", "miette"],
};
const sets = process.argv[2] ? [process.argv[2]] : Object.keys(SETS);
const b = await chromium.launch();
const p = await b.newPage();
p.on("pageerror", (e) => console.error(e.message));
const font = readFileSync("node_modules/@fontsource/yeseva-one/files/yeseva-one-latin-400-normal.woff2").toString("base64");
await p.setContent(`<style>@font-face{font-family:"Yeseva One";src:url(data:font/woff2;base64,${font})}</style><body style="font-family:Yeseva One">Miette</body>`);
await p.evaluate(() => document.fonts.load('40px "Yeseva One"'));
await p.addScriptTag({ content: out.outputFiles[0].text });
for (const set of sets) {
  mkdirSync(`public/${set}`, { recursive: true });
  for (const k of process.argv[3]?.split(",") ?? SETS[set]) {
    const url = await p.evaluate(([a, x]) => window.shoot(a, x), [set, k]);
    writeFileSync(`public/${set}/${k}.webp`, Buffer.from(url.split(",")[1], "base64"));
  }
}
await b.close();
console.log("Gambar selesai");
