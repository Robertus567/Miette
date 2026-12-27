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
const SIZE = 640;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(SIZE, SIZE); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.98;
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.2, color: "#1b2550" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; if (!wall) s.add(floor);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); const d = (R / Math.sin((13 * Math.PI) / 180)) * 0.74;
  cam.position.copy(c).add(new THREE.Vector3(0, set === "roti" ? 0.62 : wall ? 0.12 : 0.36, 1).normalize().multiplyScalar(d)); cam.lookAt(c); // Dirapatkan supaya roti memenuhi bingkai tanpa terpotong.
  const m = new THREE.Vector3(); let far = 0; cam.updateMatrixWorld();
  o.traverse((x) => { if (!x.isMesh) return; const g = x.geometry.attributes.position; for (let i = 0; i < g.count; i += 5) { m.fromBufferAttribute(g, i).applyMatrix4(x.matrixWorld).project(cam); far = Math.max(far, Math.abs(m.x), Math.abs(m.y)); } });
  cam.zoom = 0.84 / far; cam.updateProjectionMatrix(); r.render(s, cam);
  return r.domElement.toDataURL("image/webp", 0.9);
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
