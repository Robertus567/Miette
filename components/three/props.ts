import * as THREE from "three";
import type { ArtKey } from "@/lib/core/art";
import type { StationKey } from "@/lib/core/stations";
import { makeBread } from "./breads";
import { bake, box, extrude, group, lathe, live, mesh, orb, paint, painted, put, rod, solid, wire, type P3 } from "./kit";

/** Warna ruang: kobalt dan putih susu dari lap dapur, mentega, kayu ek, kuningan. */
export const C = { bleu: "#2f4fb5", malam: "#22315f", susu: "#fbfaf5", putih: "#ffffff", mentega: "#ffd56b", kayu: "#d6a066", kayuTua: "#a86f3d", kuningan: "#d9a63a", besi: "#39415f", marmer: "#f1f3f8", rose: "#d6335c", daun: "#6fa35c", langit: "#bcd2f7", batu: "#e9e1d3" };
const wood = () => solid(C.kayu, 0.62);
const dark = () => solid(C.kayuTua, 0.6);
const brass = () => solid(C.kuningan, 0.28, { metalness: 0.75 });
const iron = () => solid(C.besi, 0.5, { metalness: 0.35 });
const milk = () => solid(C.susu, 0.5);
const blue = () => solid(C.bleu, 0.45);
const marble = () => solid(C.marmer, 0.22);
const glass = () => solid("#dfeaff", 0.06, { transparent: true, opacity: 0.2, metalness: 0.1, depthWrite: false } as THREE.MeshPhysicalMaterialParameters);
const bread = (k: ArtKey, p: P3, ry = 0, s = 0.2) => put(makeBread(k, true), p, ry, s);

export const stripes = (a: string, b: string, n: number, thin = false) =>
  paint(512, 64, (c) => {
    c.fillStyle = b;
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = a;
    const w = 512 / n;
    for (let i = 0; i < n; i++) c.fillRect(i * w, 0, thin ? w * 0.34 : w / 2, 64);
  });

/** Tenda toko: belang membujur dengan ujung berlekuk. */
export function makeAwning(w: number, depth = 0.9, drop = 0.42, n = 10, a = C.bleu, b = C.putih) {
  const g = group();
  const s = w / n;
  for (let i = 0; i < n; i++) {
    const m = solid(i % 2 ? b : a, 0.75, { side: THREE.DoubleSide });
    const x = -w / 2 + s * (i + 0.5);
    const L = Math.hypot(depth, drop);
    g.add(box(s * 1.002, 0.03, L, m, [x, -drop / 2, depth / 2], [Math.atan2(drop, depth), 0, 0], 0));
    const f = new THREE.Shape();
    f.moveTo(-s / 2, 0);
    f.lineTo(s / 2, 0);
    f.lineTo(s / 2, -0.1);
    f.absarc(0, -0.1, s / 2, 0, -Math.PI, true);
    g.add(extrude(f, 0.02, m, [x, -drop, depth - 0.01], [0, 0, 0], 0));
  }
  g.add(rod(0.025, 0.025, w, brass(), [0, -drop + 0.02, depth + 0.02], [0, 0, Math.PI / 2], 10));
  return g;
}

const scallop = (R: number, n: number, k = 0.075) => {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 8; i++) {
    const t = (i / (n * 8)) * Math.PI * 2;
    const r = R * (1 - k + k * Math.abs(Math.cos((t * n) / 2)));
    if (i) s.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    else s.moveTo(r, 0);
  }
  return s;
};

/** Burung pada lambang, dalam bentuk timbul untuk papan nama. */
function emblem(R: number) {
  const g = group(extrude(scallop(R, 18), 0.07, blue(), [0, 0, 0], [0, 0, 0], 0.015));
  const k = R / 30;
  const P = (x: number, y: number): [number, number] => [(x - 32) * k, (32 - y) * k];
  const b = new THREE.Shape();
  b.moveTo(...P(12.6, 30.2));
  b.lineTo(...P(20, 32.4));
  b.bezierCurveTo(...P(21.4, 24.2), ...P(28, 18.6), ...P(35.4, 18.9));
  b.bezierCurveTo(...P(37, 15), ...P(41, 13.2), ...P(44.7, 14.3));
  b.bezierCurveTo(...P(48.6, 15.5), ...P(50.7, 19.3), ...P(49.9, 23.3));
  b.lineTo(...P(49, 27.6));
  b.bezierCurveTo(...P(47, 36), ...P(39, 42.4), ...P(31, 42));
  b.bezierCurveTo(...P(25, 41.7), ...P(21, 38.6), ...P(19.7, 34.8));
  g.add(extrude(b, 0.05, solid(C.mentega, 0.4), [0, 0, 0.08], [0, 0, 0], 0.012));
  const w = new THREE.Shape();
  w.moveTo(...P(22.5, 33.5));
  w.bezierCurveTo(...P(26.7, 26.1), ...P(33.7, 23.8), ...P(39.8, 26.9));
  w.bezierCurveTo(...P(38.1, 33.6), ...P(31.1, 37.6), ...P(22.5, 33.5));
  g.add(extrude(w, 0.03, solid("#e39a3b", 0.5), [0, 0, 0.14], [0, 0, 0], 0.008));
  const beak = new THREE.Shape();
  beak.moveTo(...P(49.9, 23.3));
  beak.lineTo(...P(55, 25.9));
  beak.lineTo(...P(49, 27.6));
  g.add(extrude(beak, 0.05, solid("#f08a3c", 0.5), [0, 0, 0.08], [0, 0, 0], 0.005));
  const [ex, ey] = P(44.3, 20.8);
  g.add(orb(1.8 * k, solid("#1b2550", 0.3), [ex, ey, 0.145], 1, 12));
  for (const x of [30.5, 36]) g.add(rod(0.8 * k, 0.8 * k, 6 * k, solid(C.mentega, 0.4), [P(x, 45)[0], P(x, 45)[1], 0.11], [0, 0, 0], 8));
  return g;
}

/* ================= Benda untuk tiap fitur ================= */

/** Jadwal Produksi: oven batu berlapis ubin, dua ruang panggang, dan kayu bakar di bawahnya. */
function oven() {
  const g = group();
  const brick = solid("#c9785a", 0.85);
  const W = 2.7, H = 2.3;
  const face = new THREE.Shape();
  face.moveTo(-W / 2, 0);
  face.lineTo(W / 2, 0);
  face.lineTo(W / 2, H - 0.75);
  face.bezierCurveTo(W / 2, H, W / 4, H + 0.08, 0, H + 0.08);
  face.bezierCurveTo(-W / 4, H + 0.08, -W / 2, H, -W / 2, H - 0.75);
  const arch = (w: number, y: number, h: number) => {
    const p = new THREE.Path();
    p.moveTo(-w / 2, y);
    p.lineTo(w / 2, y);
    p.lineTo(w / 2, y + h * 0.45);
    p.bezierCurveTo(w / 2, y + h, -w / 2, y + h, -w / 2, y + h * 0.45);
    return p;
  };
  face.holes.push(arch(1.5, 1.02, 0.86), arch(1.0, 0.16, 0.6));
  g.add(extrude(face, 1.3, solid("#f4efe4", 0.7), [0, 0, -0.65], [0, 0, 0], 0.03));
  // Lengkung bata di atas mulut oven.
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12);
    g.add(box(0.2, 0.16, 0.12, brick, [Math.cos(a) * 0.87, 1.36 + Math.sin(a) * 0.5, 0.7], [0, 0, Math.atan2(Math.sin(a) * 0.87, Math.cos(a) * 0.5) - Math.PI / 2 + Math.PI / 2], 0.02));
  }
  for (const x of [-0.87, 0.87]) for (const y of [1.08, 1.24]) g.add(box(0.2, 0.14, 0.12, brick, [x, y, 0.7], [0, 0, 0], 0.02));
  g.add(box(1.96, 0.1, 0.36, marble(), [0, 0.97, 0.78]));
  // Rongga dan bara.
  g.add(box(1.7, 1.0, 0.06, solid("#3a1c12", 0.9), [0, 1.4, -0.5], [0, 0, 0], 0));
  g.add(box(1.6, 0.05, 1.1, solid("#7a4630", 0.9), [0, 1.02, 0.05], [0, 0, 0], 0));
  g.add(live(mesh(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshBasicMaterial({ color: "#ff8a3c", transparent: true, opacity: 0.85, map: paint(128, 64, (c) => { const f = c.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, "#ffd27a"); f.addColorStop(0.45, "#ff7a2f"); f.addColorStop(1, "rgba(120,30,10,0)"); c.fillStyle = f; c.fillRect(0, 0, 128, 64); }) }), [0, 1.3, -0.45]), "bara"));
  for (let i = 0; i < 3; i++) g.add(bread("boule", [-0.45 + i * 0.45, 1.06, 0.12], i, 0.2));
  g.add(box(1.1, 0.66, 0.06, solid("#2c2430", 0.9), [0, 0.45, -0.3], [0, 0, 0], 0));
  for (const [x, y] of [[-0.3, 0.27], [0, 0.27], [0.3, 0.27], [-0.15, 0.48], [0.15, 0.48]]) {
    g.add(rod(0.125, 0.125, 0.8, dark(), [x, y, 0.2], [Math.PI / 2, 0, 0], 12), rod(0.1, 0.1, 0.81, solid("#efd3a8", 0.8), [x, y, 0.2], [Math.PI / 2, 0, 0], 12));
  }
  // Pita ubin biru dan termometer.
  g.add(box(W + 0.08, 0.12, 1.42, blue(), [0, 0.06, 0]));
  for (let i = 0; i < 9; i++) g.add(box(0.16, 0.16, 0.02, i % 2 ? milk() : blue(), [-0.88 + i * 0.22, 2.08, 0.69], [0, 0, Math.PI / 4], 0));
  g.add(rod(0.15, 0.15, 0.06, brass(), [1.13, 1.45, 0.7], [Math.PI / 2, 0, 0]), rod(0.12, 0.12, 0.07, milk(), [1.13, 1.45, 0.705], [Math.PI / 2, 0, 0]), box(0.02, 0.1, 0.02, solid(C.rose), [1.15, 1.48, 0.745], [0, 0, -0.6], 0));
  g.add(rod(0.24, 0.3, 0.9, solid("#f4efe4", 0.7), [0, 2.75, -0.2]), rod(0.32, 0.32, 0.1, blue(), [0, 3.15, -0.2]));
  // Sekop roti.
  g.add(rod(0.022, 0.022, 1.75, wood(), [-1.55, 0.95, 0.42], [0.12, 0, 0.1], 8), box(0.4, 0.5, 0.03, wood(), [-1.65, 1.95, 0.54], [0.12, 0, 0.1], 0.012));
  return g;
}

const note = (w: number, h: number, p: P3, rot = 0, tone = "#ffffff") => {
  const t = paint(96, 128, (c) => {
    c.fillStyle = tone;
    c.fillRect(0, 0, 96, 128);
    c.fillStyle = "#2f4fb5";
    c.fillRect(12, 14, 52, 11);
    c.fillStyle = "#b6c3e4";
    for (let i = 0; i < 4; i++) c.fillRect(12, 42 + i * 18, i % 2 ? 50 : 70, 7);
  });
  return mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }), p, [0, 0, rot]);
};

/** Meja belang kobalt yang dipakai untuk melayani pembeli. */
function counterBase(w: number, d: number, h: number) {
  const g = group(box(w, h - 0.12, d, milk(), [0, (h - 0.12) / 2, 0]), box(w + 0.16, 0.1, d + 0.16, marble(), [0, h - 0.06, 0]), box(w + 0.04, 0.12, d + 0.04, dark(), [0, 0.06, 0]));
  const n = Math.round(w / 0.24);
  for (let i = 0; i < n; i++) if (i % 2 === 0) g.add(box(w / n, h - 0.32, 0.03, blue(), [-w / 2 + (i + 0.5) * (w / n), (h - 0.1) / 2 + 0.03, d / 2], [0, 0, 0], 0));
  return g;
}

/** Mesin kasir lama berwarna kobalt dengan tuts kuningan. */
function register() {
  const g = group();
  const s = new THREE.Shape();
  s.moveTo(0.34, 0);
  s.lineTo(0.34, 0.16);
  s.bezierCurveTo(0.3, 0.3, 0.08, 0.3, 0.02, 0.52);
  s.bezierCurveTo(0, 0.62, -0.06, 0.68, -0.14, 0.68);
  s.lineTo(-0.28, 0.68);
  s.lineTo(-0.28, 0);
  g.add(extrude(s, 0.8, solid(C.rose, 0.4), [0.4, 0.14, 0], [0, -Math.PI / 2, 0], 0.03));
  g.add(box(0.94, 0.16, 0.72, dark(), [0, 0.06, 0]), box(0.8, 0.1, 0.03, wood(), [0, 0.06, 0.37]), orb(0.03, brass(), [0, 0.06, 0.4]));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) g.add(rod(0.036, 0.036, 0.04, r === 2 && i === 5 ? solid(C.mentega) : i % 5 ? milk() : brass(), [-0.28 + i * 0.112, 0.34 + r * 0.055, 0.3 - r * 0.09], [0.85, 0, 0], 14));
  g.add(box(0.72, 0.3, 0.22, solid(C.rose, 0.4), [0, 0.95, -0.17], [0, 0, 0], 0.06), box(0.6, 0.18, 0.02, solid("#fff6dc", 0.6), [0, 0.96, -0.055], [0, 0, 0], 0));
  const t = paint(256, 80, (c) => {
    c.fillStyle = "#fff6dc";
    c.fillRect(0, 0, 256, 80);
    c.fillStyle = "#1b2550";
    c.font = '58px "Yeseva One", Georgia';
    c.textAlign = "center";
    c.fillText("28.500", 128, 60);
  });
  g.add(mesh(new THREE.PlaneGeometry(0.58, 0.17), painted(t), [0, 0.96, -0.04]));
  g.add(wire([[0.44, 0.33, 0], [0.56, 0.36, 0.02], [0.57, 0.6, 0.14]], 0.022, brass(), 14), orb(0.055, dark(), [0.57, 0.64, 0.16]));
  return g;
}

/** Pesanan: mesin kasir, lonceng, tiket pesanan, dan kantong yang menunggu diambil. */
function comptoir() {
  const g = counterBase(3, 0.85, 1.02);
  g.add(put(register(), [0.85, 1.02, 0]));
  g.add(rod(0.14, 0.17, 0.03, dark(), [0.12, 1.04, 0.22]), mesh(new THREE.SphereGeometry(0.13, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass(), [0.12, 1.06, 0.22]), orb(0.025, brass(), [0.12, 1.2, 0.22]));
  g.add(rod(0.02, 0.02, 0.75, brass(), [-1.36, 1.38, -0.24]), rod(0.02, 0.02, 0.75, brass(), [0.04, 1.38, -0.24]), box(1.5, 0.06, 0.05, brass(), [-0.66, 1.75, -0.24]));
  ["#ffffff", "#fff0bf", "#ffffff", "#fbd5df"].forEach((t, i) => g.add(note(0.27, 0.36, [-1.19 + i * 0.35, 1.55, -0.21], (i % 2 ? 1 : -1) * 0.04, t)));
  const bag = solid("#e2bd8a", 0.85);
  g.add(box(0.36, 0.5, 0.24, bag, [-1.09, 1.27, 0.12], [0, 0.2, 0], 0.02), box(0.37, 0.09, 0.25, blue(), [-1.09, 1.24, 0.12], [0, 0.2, 0], 0.01));
  for (const [x, r] of [[-1.15, 0.12], [-1.03, -0.1]]) { const b = makeBread("baguette", true); g.add(put(group(put(b, [0, 0, 0], 0, 0.33)), [x, 1.62, 0.12], 0.2)); g.children[g.children.length - 1].rotation.z = Math.PI / 2 + r; }
  g.add(box(0.44, 0.22, 0.44, solid("#fbd5df", 0.7), [-0.42, 1.13, 0.1], [0, -0.15, 0], 0.02), box(0.46, 0.03, 0.08, solid(C.rose), [-0.42, 1.25, 0.1], [0, -0.15, 0], 0.01), box(0.08, 0.03, 0.46, solid(C.rose), [-0.42, 1.25, 0.1], [0, -0.15, 0], 0.01));
  return g;
}

/** Etalase: lemari kaca dua tingkat berisi roti hari ini. */
function vitrine(w = 3) {
  const g = group(box(w, 0.55, 0.9, blue(), [0, 0.275, 0]), box(w + 0.06, 0.08, 0.96, brass(), [0, 0.58, 0], [0, 0, 0], 0.02), box(w + 0.04, 0.08, 0.94, dark(), [0, 0.04, 0]));
  for (let i = 0; i < 5; i++) g.add(box(w / 5 - 0.12, 0.34, 0.02, solid("#4a69cb", 0.45), [-w / 2 + (i + 0.5) * (w / 5), 0.29, 0.455], [0, 0, 0], 0));
  g.add(box(w - 0.08, 0.03, 0.8, milk(), [0, 0.64, 0]), box(w - 0.1, 0.025, 0.56, glass(), [0, 1.08, -0.1], [0, 0, 0], 0));
  g.add(box(w, 0.9, 0.02, glass(), [0, 1.08, 0.44], [0, 0, 0], 0), box(0.02, 0.9, 0.88, glass(), [-w / 2 + 0.01, 1.08, 0], [0, 0, 0], 0), box(0.02, 0.9, 0.88, glass(), [w / 2 - 0.01, 1.08, 0], [0, 0, 0], 0));
  g.add(box(w + 0.06, 0.06, 0.96, marble(), [0, 1.56, 0]));
  for (const x of [-w / 2, w / 2]) for (const z of [-0.44, 0.44]) g.add(box(0.045, 0.98, 0.045, brass(), [x, 1.07, z], [0, 0, 0], 0));
  const low: ArtKey[] = ["croissant", "kue", "muffin", "tart", "croissant", "rol"];
  const up: ArtKey[] = ["eclair", "macaron", "donat", "pain", "brioche", "macaron"];
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    g.add(rod(0.2, 0.18, 0.03, marble(), [x, 0.67, 0.12]), bread(low[i % 6], [x, 0.69, 0.12], 0.3 - i * 0.2, low[i % 6] === "kue" ? 0.19 : 0.185));
    g.add(box(0.36, 0.02, 0.28, brass(), [x, 1.1, -0.08], [0, 0, 0], 0), bread(up[i % 6], [x, 1.11, -0.08], 0.2 + i * 0.3, 0.165));
    g.add(box(0.16, 0.09, 0.015, milk(), [x, 0.7, 0.37], [-0.25, 0, 0], 0));
  }
  g.add(bread("kue", [-w / 2 + 0.42, 1.65, 0], 0.4, 0.26), rod(0.06, 0.12, 0.06, marble(), [-w / 2 + 0.42, 1.62, 0]));
  return g;
}

/** Roti Sisa: peti kayu berisi roti terakhir, lengkap dengan label harga hemat. */
function sisa() {
  const crate = (w: number, h: number, d: number) => {
    const c = group();
    for (let i = 0; i < 3; i++) {
      const y = 0.07 + (i * (h - 0.06)) / 3;
      c.add(box(w, h / 3 - 0.04, 0.035, wood(), [0, y + 0.03, d / 2], [0, 0, 0], 0.01), box(w, h / 3 - 0.04, 0.035, wood(), [0, y + 0.03, -d / 2], [0, 0, 0], 0.01));
      for (const x of [-1, 1]) c.add(box(0.035, h / 3 - 0.04, d, wood(), [(x * w) / 2, y + 0.03, 0], [0, 0, 0], 0.01));
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.add(box(0.06, h, 0.06, dark(), [x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.02)], [0, 0, 0], 0.01));
    c.add(box(w - 0.05, 0.03, d - 0.05, dark(), [0, 0.05, 0], [0, 0, 0], 0));
    return c;
  };
  const g = group(crate(1.25, 0.5, 0.8), put(crate(1.15, 0.42, 0.74), [0.03, 0.5, 0], 0.05));
  g.add(box(1.02, 0.08, 0.62, solid("#fbfaf5", 0.9), [0.03, 0.78, 0], [0, 0.05, 0], 0.03));
  g.add(bread("boule", [-0.3, 0.8, 0.05], 0.2, 0.26), bread("croissant", [0.18, 0.83, 0.16], 0.5, 0.21), bread("tawar", [0.22, 0.8, -0.16], 0.4, 0.2), bread("baguette", [-0.05, 0.98, -0.2], 0.5, 0.26));
  const tag = paint(256, 160, (c) => {
    c.fillStyle = "#ffd56b";
    c.fillRect(0, 0, 256, 160);
    c.strokeStyle = "#1b2550";
    c.lineWidth = 8;
    c.strokeRect(14, 14, 228, 132);
    c.fillStyle = "#1b2550";
    c.font = '86px "Yeseva One", Georgia';
    c.textAlign = "center";
    c.fillText("-30%", 128, 110);
  });
  g.add(mesh(new THREE.BoxGeometry(0.56, 0.35, 0.02), painted(tag), [0.03, 0.7, 0.42], [0, 0.05, 0]));
  const bag = solid("#f3e3c8", 0.9);
  g.add(box(0.32, 0.46, 0.22, bag, [0.92, 0.23, 0.18], [0, -0.35, 0], 0.02), box(0.24, 0.34, 0.18, bag, [1.12, 0.17, -0.12], [0, 0.4, 0], 0.02));
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.07);
  heart.bezierCurveTo(-0.13, 0.02, -0.07, 0.1, 0, 0.045);
  heart.bezierCurveTo(0.07, 0.1, 0.13, 0.02, 0, -0.07);
  g.add(extrude(heart, 0.01, solid(C.rose), [0.875, 0.25, 0.29], [0, -0.35, 0], 0));
  return g;
}

/** Website Toko: jendela depan toko dengan tenda dan papan nama bergantung. */
function enseigne() {
  const g = group();
  g.add(box(2.5, 0.7, 0.16, blue(), [0, 0.35, 0]), box(2.5, 0.12, 0.2, blue(), [0, 2.1, 0]));
  for (const x of [-1.2, 0, 1.2]) g.add(box(0.1, 1.45, 0.16, blue(), [x, 1.38, 0]));
  g.add(box(2.3, 1.36, 0.02, glass(), [0, 1.38, 0], [0, 0, 0], 0), box(2.5, 0.07, 0.34, wood(), [0, 0.72, 0.06]));
  for (let i = 0; i < 2; i++) g.add(box(0.95, 0.42, 0.02, solid("#4a69cb", 0.45), [-0.6 + i * 1.2, 0.36, 0.085], [0, 0, 0], 0));
  g.add(bread("baguette", [-0.72, 0.78, 0.06], 0.1, 0.3), bread("boule", [-0.32, 0.76, 0.05], 0, 0.2), bread("croissant", [0.42, 0.78, 0.07], 0.2, 0.22), bread("kue", [0.86, 0.76, 0.02], 0, 0.2));
  g.add(put(makeAwning(2.7, 0.75, 0.36, 10), [0, 2.32, 0.06]));
  // Papan bergantung pada besi tempa.
  g.add(box(0.05, 0.62, 0.05, iron(), [1.42, 2.02, 0.06], [0, 0, 0], 0), wire([[1.42, 2.25, 0.06], [1.42, 2.3, 0.5], [1.42, 2.27, 1.02]], 0.022, iron()), wire([[1.42, 1.8, 0.06], [1.42, 1.98, 0.28], [1.42, 2.27, 0.56]], 0.016, iron()));
  const sign = group(put(emblem(0.42), [0, -0.52, -0.035]), put(emblem(0.42), [0, -0.52, 0.035], Math.PI), rod(0.012, 0.012, 0.14, iron(), [-0.16, -0.07, 0], [0, 0, 0], 6), rod(0.012, 0.012, 0.14, iron(), [0.16, -0.07, 0], [0, 0, 0], 6));
  g.add(live(put(bake(sign), [1.42, 2.27, 0.74], Math.PI / 2), "papan"));
  return g;
}

/** Stok Bahan: rak tepung, toples, telur, mentega, dan susu. */
function garde() {
  const g = group();
  const W = 2.5, H = 2.35, D = 0.55;
  for (const x of [-W / 2, W / 2]) g.add(box(0.09, H, D, wood(), [x, H / 2, 0]));
  g.add(box(W, H - 0.1, 0.04, solid("#eaf1e4", 0.8), [0, H / 2, -D / 2 + 0.02], [0, 0, 0], 0));
  const ys = [0.12, 0.92, 1.55, 2.3];
  for (const y of ys) g.add(box(W + 0.02, 0.07, D, wood(), [0, y, 0]));
  const top = new THREE.Shape();
  top.moveTo(-W / 2 - 0.08, 0);
  top.lineTo(W / 2 + 0.08, 0);
  top.lineTo(W / 2 + 0.08, 0.08);
  top.bezierCurveTo(W / 4, 0.1, W / 5, 0.3, 0, 0.3);
  top.bezierCurveTo(-W / 5, 0.3, -W / 4, 0.1, -W / 2 - 0.08, 0.08);
  g.add(extrude(top, 0.06, wood(), [0, H, D / 2 - 0.1]));
  // Karung tepung.
  const sack = (x: number, band: string) => group(lathe([[0, 0], [0.24, 0.01], [0.3, 0.12], [0.29, 0.36], [0.2, 0.5], [0.13, 0.55], [0.19, 0.64], [0, 0.62]], solid("#f3ead8", 0.95), [x, 0.16, 0]), rod(0.297, 0.297, 0.1, solid(band, 0.9), [x, 0.4, 0]), rod(0.145, 0.145, 0.03, dark(), [x, 0.71, 0]));
  g.add(sack(-0.85, C.bleu), sack(-0.2, C.rose));
  g.add(lathe([[0, 0], [0.26, 0], [0.32, 0.2], [0.3, 0.22], [0.24, 0.04], [0, 0.04]], solid("#b98447", 0.9), [0.72, 0.16, 0.02]));
  for (let i = 0; i < 9; i++) g.add(orb(0.075, solid(i % 3 ? "#e8b98a" : "#f6e4cf", 0.6), [0.72 + Math.cos(i * 2.4) * 0.05 * Math.sqrt(i) * 1.3, 0.36 + (i > 5 ? 0.08 : 0), 0.02 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i) * 1.3], [1, 1.25, 1], 12));
  // Toples.
  const jar = (x: number, y: number, fill: string, h = 0.3, r = 0.13) => group(rod(r - 0.015, r - 0.015, h * 0.72, solid(fill, 0.85), [x, y + h * 0.36, 0]), rod(r, r, h, glass(), [x, y + h / 2, 0]), rod(r + 0.008, r + 0.008, 0.05, dark(), [x, y + h + 0.02, 0]));
  ["#5a2f1b", "#f7f1e3", "#e6b24a", "#c22852", "#fbf6ea"].forEach((c, i) => g.add(jar(-0.95 + i * 0.34, 0.955, c, 0.3 + (i % 2) * 0.09)));
  const butter = solid("#ffe08a", 0.5);
  g.add(box(0.3, 0.13, 0.2, butter, [0.88, 1.03, 0.04]), box(0.3, 0.13, 0.2, butter, [0.92, 1.16, 0.02], [0, 0.2, 0]), box(0.1, 0.135, 0.21, blue(), [0.92, 1.16, 0.02], [0, 0.2, 0], 0.01));
  const bottle = (x: number, c: string) => lathe([[0, 0], [0.09, 0], [0.095, 0.24], [0.045, 0.34], [0.045, 0.42], [0, 0.42]], solid(c, 0.25), [x, 1.585, 0.03]);
  g.add(bottle(-0.98, "#ffffff"), bottle(-0.74, "#ffffff"), rod(0.05, 0.05, 0.03, blue(), [-0.98, 2.0, 0.03]), rod(0.05, 0.05, 0.03, blue(), [-0.74, 2.0, 0.03]), bottle(-0.48, "#c98b35"));
  g.add(lathe([[0, 0], [0.14, 0], [0.26, 0.17], [0.245, 0.17], [0.13, 0.02], [0, 0.02]], solid("#7e9be8", 0.4), [0.05, 1.585, 0.02]), lathe([[0, 0], [0.14, 0], [0.26, 0.17], [0.245, 0.17], [0.13, 0.02], [0, 0.02]], milk(), [0.05, 1.64, 0.02]));
  g.add(jar(0.55, 1.585, "#a96a35", 0.36, 0.14), jar(0.92, 1.585, "#8ab573", 0.28, 0.14));
  return g;
}

/** Tim & Tugas: papan tulis pembagian kerja dengan celemek dan topi tergantung. */
function brigade() {
  const t = paint(768, 512, (c) => {
    c.fillStyle = "#2b3a63";
    c.fillRect(0, 0, 768, 512);
    c.fillStyle = "rgba(255,255,255,.05)";
    for (let i = 0; i < 60; i++) c.fillRect((i * 137) % 768, (i * 71) % 512, 140, 3);
    c.lineCap = "round";
    const row = (y: number, w: number, done: boolean, tone: string) => {
      c.strokeStyle = "#f4f6ff";
      c.lineWidth = 7;
      c.strokeRect(54, y, 44, 44);
      if (done) {
        c.strokeStyle = "#ffd56b";
        c.lineWidth = 11;
        c.beginPath();
        c.moveTo(62, y + 22);
        c.lineTo(74, y + 36);
        c.lineTo(104, y - 4);
        c.stroke();
      }
      c.strokeStyle = tone;
      c.lineWidth = 13;
      c.beginPath();
      c.moveTo(136, y + 22);
      c.lineTo(136 + w, y + 22);
      c.stroke();
    };
    c.fillStyle = "#ffd56b";
    c.font = '64px "Yeseva One", Georgia';
    c.fillText("Tugas hari ini", 50, 88);
    row(140, 360, true, "#dfe6ff");
    row(230, 270, true, "#dfe6ff");
    row(320, 420, false, "#ffb9cb");
    row(410, 310, false, "#c5e6b8");
    c.fillStyle = "#f4f6ff";
    [[640, 162], [640, 252], [640, 342]].forEach(([x, y], i) => {
      c.beginPath();
      c.arc(x, y, 26, 0, 7);
      c.fillStyle = ["#ffd56b", "#f5a3b8", "#a9c0ff"][i];
      c.fill();
    });
  });
  const g = group(box(2.1, 1.45, 0.08, wood(), [0, 1.75, 0]), mesh(new THREE.PlaneGeometry(1.92, 1.27), painted(t, 0.9), [0, 1.75, 0.045]), box(1.5, 0.05, 0.14, wood(), [0, 1.02, 0.08]));
  g.add(rod(0.02, 0.02, 0.16, milk(), [-0.3, 1.06, 0.1], [0, 0, Math.PI / 2], 8), rod(0.02, 0.02, 0.12, solid("#ffb9cb"), [0, 1.06, 0.1], [0, 0, Math.PI / 2], 8));
  g.add(box(1.0, 0.09, 0.06, wood(), [1.72, 2.1, 0]));
  const apron = (x: number, c: string) => {
    const s = new THREE.Shape();
    s.moveTo(-0.1, 0);
    s.lineTo(0.1, 0);
    s.lineTo(0.13, -0.26);
    s.bezierCurveTo(0.22, -0.32, 0.24, -0.4, 0.24, -0.95);
    s.lineTo(-0.24, -0.95);
    s.bezierCurveTo(-0.24, -0.4, -0.22, -0.32, -0.13, -0.26);
    return group(extrude(s, 0.03, solid(c, 0.9), [x, 1.95, 0.05]), box(0.22, 0.16, 0.02, solid("#ffffff", 0.9), [x, 1.37, 0.095], [0, 0, 0], 0.005), wire([[x - 0.1, 1.95, 0.06], [x, 2.1, 0.09], [x + 0.1, 1.95, 0.06]], 0.013, solid(c, 0.9), 12), orb(0.03, brass(), [x, 2.1, 0.07], 1, 10));
  };
  g.add(apron(1.44, C.bleu), apron(1.98, "#d6335c"));
  return g;
}

/** Harga Jual: timbangan kuningan. Satu sisi memikul roti, sisi lain memikul koin. */
function prix() {
  const g = group(box(1.9, 0.09, 0.95, marble(), [0, 0.95, 0]), box(1.7, 0.14, 0.78, wood(), [0, 0.84, 0]));
  for (const x of [-0.78, 0.78]) for (const z of [-0.32, 0.32]) g.add(rod(0.045, 0.03, 0.8, wood(), [x, 0.4, z], [0, 0, 0], 12));
  g.add(box(1.55, 0.04, 0.66, wood(), [0, 0.2, 0]), box(0.5, 0.24, 0.4, solid("#f3e3c8", 0.9), [-0.45, 0.34, 0], [0, 0.1, 0]), lathe([[0, 0], [0.16, 0], [0.27, 0.2], [0.25, 0.2], [0.14, 0.02], [0, 0.02]], blue(), [0.4, 0.22, 0]));
  g.add(lathe([[0, 0], [0.26, 0], [0.26, 0.04], [0.1, 0.09], [0.045, 0.16], [0.035, 0.7], [0.06, 0.74], [0, 0.8]], brass(), [0, 1.0, 0]), orb(0.055, brass(), [0, 1.83, 0]));
  const beam = group(wire([[-0.62, 0.02, 0], [-0.3, 0.05, 0], [0, 0, 0], [0.3, 0.05, 0], [0.62, 0.02, 0]], 0.024, brass(), 30));
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      beam.add(wire([[x, 0.02, 0], [x + Math.cos(a) * 0.24, -0.44, Math.sin(a) * 0.24]], 0.007, brass(), 2));
    }
    beam.add(lathe([[0, 0], [0.16, 0.012], [0.27, 0.06], [0.262, 0.066], [0.15, 0.024], [0, 0.014]], brass(), [x, -0.5, 0]));
  }
  beam.add(bread("croissant", [-0.62, -0.47, 0], 0.4, 0.18));
  const coin = solid("#f0c04a", 0.3, { metalness: 0.6 });
  for (const [x, z, n] of [[0.56, 0.05, 5], [0.68, -0.05, 3], [0.67, 0.11, 2]]) for (let i = 0; i < n; i++) beam.add(rod(0.062, 0.062, 0.022, coin, [x + (i % 2) * 0.006, -0.465 + i * 0.024, z], [0, 0, 0], 18));
  g.add(live(put(bake(beam), [0, 1.72, 0]), "neraca"));
  g.add(orb(0.1, solid("#f6e4cf", 0.6), [-0.72, 1.06, 0.3], [1, 0.8, 1], 14), orb(0.1, solid("#e8b98a", 0.6), [-0.55, 1.06, 0.36], [1.2, 0.8, 1], 14));
  g.add(box(0.34, 0.03, 0.42, solid(C.rose, 0.8), [0.66, 1.01, 0.26], [0, -0.3, 0], 0.01), box(0.3, 0.032, 0.38, milk(), [0.665, 1.018, 0.26], [0, -0.3, 0], 0.005));
  return g;
}

/** Keuangan: buku kas terbuka, tumpukan koin, dan kotak uang di atas meja kerja. */
function caisse() {
  const teal = solid("#1f8a80", 0.5), g = group(box(1.75, 0.09, 0.95, wood(), [0, 0.86, 0]), box(1.6, 0.14, 0.8, dark(), [0, 0.76, 0]));
  for (const x of [-0.74, 0.74]) for (const z of [-0.36, 0.36]) g.add(box(0.09, 0.74, 0.09, dark(), [x, 0.37, z]));
  g.add(box(0.5, 0.52, 0.76, teal, [0.5, 0.42, 0]));
  for (let i = 0; i < 2; i++) g.add(box(0.42, 0.2, 0.02, solid("#2ba598", 0.5), [0.5, 0.3 + i * 0.25, 0.385], [0, 0, 0], 0.01), orb(0.028, brass(), [0.5, 0.3 + i * 0.25, 0.41]));
  const page = (flip: boolean) => paint(256, 340, (c) => {
    c.fillStyle = "#fffdf6";
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = "#157069";
    c.font = '44px "Yeseva One", Georgia';
    c.fillText(flip ? "Keluar" : "Masuk", 24, 50);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = "#cfe3df";
      c.fillRect(24, 74 + i * 31, 208, 2);
      c.fillStyle = "#8fa3b8";
      c.fillRect(24, 86 + i * 31, 60 + ((i * 37) % 50), 9);
      c.fillStyle = flip ? "#c22852" : "#157069";
      c.fillRect(178 - ((i * 13) % 20), 86 + i * 31, 54, 9);
    }
  });
  // Buku kas terbuka, sedikit miring ke arah pembaca.
  const book = group(box(1.02, 0.035, 0.68, teal, [0, 0, 0], [0, 0, 0], 0.012));
  for (const s of [-1, 1]) {
    const leaf = group(box(0.49, 0.05, 0.64, solid("#fffdf6", 0.9), [0, 0, 0], [0, 0, 0], 0.012), mesh(new THREE.PlaneGeometry(0.46, 0.61), painted(page(s > 0), 0.9), [0, 0.0275, 0], [-Math.PI / 2, 0, 0]));
    leaf.position.set(s * 0.248, 0.038, 0);
    leaf.rotation.z = s * 0.05;
    book.add(leaf);
  }
  book.rotation.set(0.32, 0.08, 0);
  book.position.set(-0.28, 1.03, 0.08);
  g.add(book, box(0.9, 0.16, 0.1, wood(), [-0.28, 0.98, -0.2], [0, 0.08, 0]));
  const coin = solid("#f0c04a", 0.3, { metalness: 0.6 });
  for (const [x, z, n] of [[0.45, 0.28, 6], [0.62, 0.2, 9], [0.76, 0.3, 4]]) for (let i = 0; i < n; i++) g.add(rod(0.078, 0.078, 0.024, coin, [x + (i % 2) * 0.007, 0.917 + i * 0.026, z], [0, 0, 0], 18));
  // Kotak uang dengan gembok.
  g.add(box(0.46, 0.26, 0.32, solid(C.mentega, 0.45), [0.56, 1.04, -0.2], [0, -0.12, 0], 0.04), box(0.2, 0.02, 0.03, iron(), [0.56, 1.18, -0.2], [0, -0.12, 0], 0), box(0.08, 0.1, 0.03, iron(), [0.58, 1.05, -0.03], [0, -0.12, 0], 0.01));
  // Pensil di lipatan buku.
  g.add(rod(0.014, 0.014, 0.42, solid(C.rose), [-0.62, 0.925, 0.4], [0, 0.2, Math.PI / 2], 8));
  return g;
}

/** Hari Ini: jam dinding petit-beurre yang menunjukkan jam sungguhan. */
function bonjour() {
  const g = group(extrude(scallop(0.78, 22, 0.06), 0.1, solid("#e3ab5c", 0.65), [0, 0, 0], [0, 0, 0], 0.03), rod(0.61, 0.61, 0.05, milk(), [0, 0, 0.14], [Math.PI / 2, 0, 0], 48), mesh(new THREE.TorusGeometry(0.61, 0.035, 10, 48), blue(), [0, 0, 0.15]));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(i % 3 ? orb(0.024, blue(), [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.17], [1, 1, 0.5], 10) : box(0.05, 0.13, 0.025, blue(), [Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.17], [0, 0, -a], 0.01));
    const b = (i / 12) * Math.PI * 2 + 0.26;
    g.add(orb(0.02, solid("#b97b34", 0.8), [Math.sin(b) * 0.68, Math.cos(b) * 0.68, 0.13], [1, 1, 0.4], 8));
  }
  const hand = (l: number, w: number, c: string, z: number) => group(box(w, l, 0.02, solid(c, 0.5), [0, l / 2 - 0.05, z], [0, 0, 0], 0.008));
  const h = live(hand(0.33, 0.055, C.malam, 0.19), "jam");
  const m = live(hand(0.48, 0.036, C.rose, 0.21), "menit");
  h.rotation.z = -((7.5 / 12) * Math.PI * 2);
  m.rotation.z = -Math.PI;
  g.add(h, m, orb(0.045, brass(), [0, 0, 0.23], 1, 12));
  return g;
}

/** Pengaturan: gantungan kunci toko. */
function atur() {
  const g = group(extrude((() => { const s = new THREE.Shape(); s.moveTo(-0.75, -0.3); s.lineTo(0.75, -0.3); s.lineTo(0.75, 0.2); s.bezierCurveTo(0.4, 0.25, 0.3, 0.42, 0, 0.42); s.bezierCurveTo(-0.3, 0.42, -0.4, 0.25, -0.75, 0.2); return s; })(), 0.07, wood(), [0, 0, 0], [0, 0, 0], 0.02));
  const key = (x: number, c: THREE.Material, l: number, tag: string) => {
    const k = group(mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 24), c, [0, -0.09, 0]), rod(0.02, 0.02, l, c, [0, -0.17 - l / 2, 0], [0, 0, 0], 10), box(0.09, 0.035, 0.03, c, [0.05, -0.15 - l, 0], [0, 0, 0], 0), box(0.07, 0.035, 0.03, c, [0.04, -0.09 - l, 0], [0, 0, 0], 0));
    k.add(box(0.13, 0.2, 0.02, solid(tag, 0.7), [-0.09, -0.24, 0.03], [0, 0, 0.25], 0.03));
    return put(k, [x, -0.02, 0.15]);
  };
  for (const x of [-0.48, 0, 0.48]) g.add(rod(0.018, 0.018, 0.14, brass(), [x, 0.0, 0.13], [Math.PI / 2, 0, 0], 8), orb(0.03, brass(), [x, 0, 0.2], 1, 10));
  g.add(key(-0.48, brass(), 0.36, C.bleu), key(0, solid("#8f9bbd", 0.3, { metalness: 0.7 }), 0.46, C.mentega), key(0.48, brass(), 0.32, C.rose));
  return g;
}

const STATION: Record<StationKey, () => THREE.Group> = { bonjour, comptoir, vitrine: () => vitrine(3.4), sisa, enseigne, fournee: oven, garde, brigade, prix, caisse, atur };
export function makeStation(k: StationKey): THREE.Group {
  const g = bake(STATION[k]());
  g.name = k;
  return g;
}

/* ================= Perabot tanpa fitur ================= */

export function makePlant(kind: "lavender" | "zaitun" = "lavender") {
  const g = group(lathe([[0, 0], [0.17, 0], [0.24, 0.34], [0.26, 0.34], [0.26, 0.4], [0.2, 0.4], [0.2, 0.33], [0, 0.33]], kind === "lavender" ? solid("#f4f1ea", 0.7) : blue()));
  if (kind === "lavender") {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.05 + 0.035 * Math.sqrt(i), tilt = r * 1.7;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.5 + ((i * 7) % 5) * 0.045;
      const dx = Math.cos(a) * tilt * h, dz = Math.sin(a) * tilt * h;
      g.add(wire([[x, 0.33, z], [x + dx * 0.5, 0.33 + h * 0.5, z + dz * 0.5], [x + dx, 0.33 + h, z + dz]], 0.007, solid("#7da06a", 0.8), 4));
      g.add(mesh(new THREE.CapsuleGeometry(0.028, 0.13, 3, 7), solid(i % 2 ? "#8b78d8" : "#a593e6", 0.8), [x + dx * 1.1, 0.33 + h * 1.08, z + dz * 1.1], [dz, 0, -dx]));
    }
  } else {
    g.add(rod(0.03, 0.045, 0.9, dark(), [0, 0.75, 0], [0, 0, 0.04], 8));
    for (let i = 0; i < 60; i++) {
      const y = 1 - (i / 59) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      g.add(orb(0.09, solid(i % 3 ? "#7ea36b" : "#94b57f", 0.85), [Math.cos(a) * r * 0.38, 1.4 + y * 0.42, Math.sin(a) * r * 0.38], [1, 0.55, 0.8], 7));
    }
  }
  return bake(g);
}

export function makeBistro() {
  const seat = () => {
    const c = group(rod(0.23, 0.23, 0.05, blue(), [0, 0.48, 0]));
    for (const [x, z] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) c.add(rod(0.018, 0.018, 0.48, iron(), [x, 0.24, z], [0, 0, 0], 8));
    c.add(wire([[-0.2, 0.48, -0.17], [-0.21, 0.82, -0.22], [0, 1.0, -0.24], [0.21, 0.82, -0.22], [0.2, 0.48, -0.17]], 0.018, iron(), 20), wire([[0, 0.5, -0.2], [0, 0.75, -0.23], [0, 0.98, -0.24]], 0.014, iron(), 6));
    return c;
  };
  const g = group(rod(0.48, 0.48, 0.045, marble(), [0, 0.76, 0], [0, 0, 0], 36), mesh(new THREE.TorusGeometry(0.48, 0.018, 8, 36), brass(), [0, 0.76, 0], [Math.PI / 2, 0, 0]), rod(0.03, 0.03, 0.74, iron(), [0, 0.38, 0]), rod(0.24, 0.27, 0.04, iron(), [0, 0.02, 0]));
  g.add(put(seat(), [-0.78, 0, 0.1], 1.45), put(seat(), [0.72, 0, 0.32], -1.3));
  g.add(rod(0.13, 0.11, 0.015, milk(), [-0.16, 0.79, 0.12]), lathe([[0, 0], [0.05, 0], [0.075, 0.1], [0.068, 0.1], [0.045, 0.012], [0, 0.012]], milk(), [-0.16, 0.8, 0.12]), rod(0.062, 0.062, 0.004, solid("#6b3e22", 0.3), [-0.16, 0.885, 0.12]));
  g.add(rod(0.16, 0.14, 0.015, milk(), [0.16, 0.79, -0.06]), bread("croissant", [0.16, 0.8, -0.06], 0.7, 0.13));
  return bake(g);
}

/** Meja adonan tempat asisten menguleni. */
export function makeKneading() {
  const g = group(box(1.9, 0.09, 1.0, wood(), [0, 0.92, 0]), box(1.7, 0.12, 0.84, dark(), [0, 0.82, 0]));
  for (const x of [-0.8, 0.8]) for (const z of [-0.36, 0.36]) g.add(box(0.09, 0.8, 0.09, dark(), [x, 0.4, z]));
  g.add(box(1.6, 0.05, 0.74, dark(), [0, 0.22, 0]));
  g.add(lathe([[0, 0], [0.24, 0.01], [0.3, 0.12], [0.29, 0.3], [0.2, 0.42], [0.13, 0.45], [0, 0.45]], solid("#f3ead8", 0.95), [-0.5, 0.24, 0]));
  for (let i = 0; i < 3; i++) g.add(box(0.5, 0.03, 0.62, solid("#9aa6c6", 0.35, { metalness: 0.6 }), [0.42, 0.28 + i * 0.09, 0], [0, 0, 0], 0.01));
  g.add(orb(0.42, solid("#ffffff", 1), [0, 0.965, 0.06], [1.2, 0.012, 0.8], 24));
  g.add(live(mesh(new THREE.SphereGeometry(0.2, 24, 16), solid("#f6e2b8", 0.75), [0, 1.05, 0.05], [0, 0, 0], [1.25, 0.62, 1]), "adonan"));
  for (let i = 0; i < 3; i++) g.add(orb(0.085, solid("#f6e2b8", 0.75), [-0.62 + i * 0.2, 1.01, -0.25], [1, 0.75, 1], 14));
  g.add(rod(0.045, 0.045, 0.46, wood(), [0.6, 1.01, 0.18], [Math.PI / 2, 0, 0.5], 14), rod(0.02, 0.02, 0.66, dark(), [0.6, 1.01, 0.18], [Math.PI / 2, 0, 0.5], 8));
  g.add(lathe([[0, 0], [0.12, 0], [0.24, 0.17], [0.225, 0.17], [0.11, 0.015], [0, 0.015]], blue(), [0.62, 0.965, -0.25]));
  return bake(g);
}

/** Kulkas adonan bergaya lama, warna pistachio. */
export function makeFridge() {
  const mint = solid("#8fcfb4", 0.35), g = group(box(1.15, 2.15, 0.8, mint, [0, 1.17, 0], [0, 0, 0], 0.14), box(1.0, 0.1, 0.7, iron(), [0, 0.06, 0]));
  g.add(box(1.02, 0.62, 0.05, solid("#a5dcc5", 0.35), [0, 1.84, 0.4], [0, 0, 0], 0.08), box(1.02, 1.28, 0.05, solid("#a5dcc5", 0.35), [0, 0.82, 0.4], [0, 0, 0], 0.08));
  g.add(rod(0.025, 0.025, 0.34, brass(), [-0.38, 1.76, 0.47]), rod(0.025, 0.025, 0.5, brass(), [-0.38, 1.12, 0.47]));
  g.add(note(0.24, 0.32, [0.2, 1.2, 0.432], 0.06, "#fff0bf"), orb(0.03, solid(C.rose), [0.2, 1.35, 0.44], 1, 8));
  g.add(put(group(lathe([[0, 0], [0.16, 0], [0.24, 0.2], [0.22, 0.2], [0.14, 0.02], [0, 0.02]], solid(C.rose, 0.5))), [0.25, 2.25, 0]), box(0.36, 0.2, 0.3, solid("#f3e3c8", 0.9), [-0.25, 2.34, 0], [0, 0.2, 0], 0.02));
  return bake(g);
}

/** Pohon jalan di dalam bak kayu. */
export function makeTree(s = 1) {
  const g = group(box(0.9, 0.5, 0.9, wood(), [0, 0.25, 0]), box(0.78, 0.06, 0.78, solid("#6b4a2f", 1), [0, 0.49, 0], [0, 0, 0], 0), rod(0.07, 0.11, 1.7, dark(), [0, 1.3, 0], [0, 0, 0.03], 10));
  for (const [x, y, z, r, c] of [[0, 2.5, 0, 0.78, "#7fb069"], [-0.45, 2.2, 0.2, 0.5, "#8fc079"], [0.48, 2.25, -0.1, 0.54, "#6fa35c"], [0.1, 2.95, 0.15, 0.5, "#9ccb86"], [0.05, 2.2, 0.45, 0.46, "#7fb069"]] as const) g.add(orb(r, solid(c, 0.95), [x, y, z], [1, 0.86, 1], 14));
  return put(bake(group(put(g, [0, 0, 0], 0, s))));
}

/** Tali lampu yang menjuntai di antara dua titik. */
export function makeLights(a: P3, b: P3, n = 9, sag = 0.5) {
  const at = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  const g = group(wire(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.012, iron(), 36));
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); g.add(rod(0.03, 0.03, 0.06, iron(), [x, y - 0.03, z], [0, 0, 0], 8), mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffe9a8" }), [x, y - 0.11, z])); }
  return bake(g);
}

/** Karpet bertepi garis. */
export function makeRug(w: number, d: number, a: string, b: string) {
  const t = paint(256, 256, (c) => { c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.strokeStyle = b; c.lineWidth = 9; c.strokeRect(14, 14, 228, 228); c.lineWidth = 3; c.strokeRect(27, 27, 202, 202); });
  const m = mesh(new THREE.BoxGeometry(w, 0.022, d), painted(t, 0.95), [0, 0.012, 0]);
  m.castShadow = false;
  return m;
}

/** Rumah di seberang jalan, hanya terlihat saat berjalan di dalam bakery. */
export function makeHouse(w: number, h: number, wall: string, door: string, roof = "#5b6ea8") {
  const t = paint(256, Math.round((256 * h) / w), (c) => {
    const H = Math.round((256 * h) / w), rows = Math.max(1, Math.round((h - 2.6) / 2.1));
    c.fillStyle = wall; c.fillRect(0, 0, 256, H);
    c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(0, H - (2.9 / h) * H, 256, 5);
    for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) { const x = 24 + i * 78, y = 26 + r * (2.1 / h) * H; c.fillStyle = "#ffffff"; c.fillRect(x - 5, y - 5, 62, (1.45 / h) * H + 10); c.fillStyle = "#a9c6f5"; c.fillRect(x, y, 52, (1.45 / h) * H); c.fillStyle = "#ffffff"; c.fillRect(x + 24, y, 4, (1.45 / h) * H); }
    c.fillStyle = door; c.fillRect(30, H - (2.2 / h) * H, 54, (2.2 / h) * H); c.fillStyle = "#ffffff"; c.fillRect(116, H - (2.1 / h) * H, 114, (1.5 / h) * H); c.fillStyle = "#cfe0ff"; c.fillRect(122, H - (2.02 / h) * H, 102, (1.34 / h) * H);
  });
  const plain = solid(wall, 0.9), g = group(new THREE.Mesh(new THREE.BoxGeometry(w, h, 2), [plain, plain, plain, plain, painted(t, 0.9), plain]));
  g.children[0].position.y = h / 2;
  const top = new THREE.Shape(); top.moveTo(-w / 2 - 0.15, 0); top.lineTo(w / 2 + 0.15, 0); top.lineTo(w / 2 - 0.5, 1.2); top.lineTo(-w / 2 + 0.5, 1.2);
  g.add(extrude(top, 2.2, solid(roof, 0.8), [0, h, -1.1], [0, 0, 0], 0));
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

export function makeLamp(shade: string = C.bleu) {
  return bake(group(rod(0.008, 0.008, 1.1, iron(), [0, 0.7, 0], [0, 0, 0], 6), mesh(new THREE.ConeGeometry(0.3, 0.24, 32, 1, true), solid(shade, 0.5, { side: THREE.DoubleSide }), [0, 0.12, 0]), rod(0.05, 0.05, 0.08, brass(), [0, 0.25, 0]), mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff1c4" }), [0, 0.05, 0])));
}
export { bread, emblem };
