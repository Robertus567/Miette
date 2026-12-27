// Merender model 3D roti menjadi gambar /public/roti/*.webp. Jalankan: node scripts/render-roti.mjs
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const entry = `
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { makeBread } from "@/components/three/breads";
const SIZE = 720;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(SIZE, SIZE); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.98;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
window.shoot = (key) => {
  const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.42;
  const o = makeBread(key); o.rotation.y = key === "tawar" ? -0.55 : key === "baguette" ? 0.62 : -0.42; s.add(o);
  const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); const R = b.getSize(new THREE.Vector3()).length() / 2;
  const sun = new THREE.DirectionalLight("#fff1d6", 3.1); sun.position.set(-3, 5.5, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); s.add(sun);
  const rim = new THREE.DirectionalLight("#bcd0ff", 1.1); rim.position.set(4, 2.5, -3); s.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.2, color: "#1b2550" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); const d = (R / Math.sin((13 * Math.PI) / 180)) * 0.74;
  cam.position.copy(c).add(new THREE.Vector3(0, 0.62, 1).normalize().multiplyScalar(d)); cam.lookAt(c); // Dirapatkan supaya roti memenuhi bingkai tanpa terpotong.
  const m = new THREE.Vector3(); let far = 0; cam.updateMatrixWorld();
  o.traverse((x) => { if (!x.isMesh) return; const g = x.geometry.attributes.position; for (let i = 0; i < g.count; i += 5) { m.fromBufferAttribute(g, i).applyMatrix4(x.matrixWorld).project(cam); far = Math.max(far, Math.abs(m.x), Math.abs(m.y)); } });
  cam.zoom = 0.84 / far; cam.updateProjectionMatrix(); r.render(s, cam);
  return r.domElement.toDataURL("image/webp", 0.9);
};`;
const out = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, format: "iife", alias: { "@": process.cwd() } });
const keys = process.argv[2] ? process.argv[2].split(",") : ["croissant", "pain", "baguette", "boule", "tawar", "sobek", "brioche", "rol", "eclair", "tart", "kue", "bolu", "muffin", "kukis", "macaron", "donat"];
mkdirSync("public/roti", { recursive: true });
const b = await chromium.launch();
const p = await b.newPage();
p.on("pageerror", (e) => console.error(e.message));
await p.setContent("<body></body>");
await p.addScriptTag({ content: out.outputFiles[0].text });
for (const k of keys) {
  const url = await p.evaluate((x) => window.shoot(x), k);
  writeFileSync(`public/roti/${k}.webp`, Buffer.from(url.split(",")[1], "base64"));
}
await b.close();
console.log(`${keys.length} gambar selesai`);
