import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { STATIONS, type StationKey } from "@/lib/core/stations";
import { minuteOfDay } from "@/lib/core/time";
import { bake, box, group, mesh, paint, put, rod, solid, type P3 } from "./kit";
import { C, bread, makeAwning, makeBistro, makeFridge, makeHouse, makeKneading, makeLamp, makeLights, makePlant, makeRug, makeStation, makeTree } from "./props";
import { animateBird, animatePerson, LOOKS, makePerson, makeSparrow } from "./characters";
import { createStage, damp, ndcOf, onTap } from "./stage";

export type View = "lihat" | "jalan";
export type RoomOptions = {
  labels: Map<StationKey, HTMLElement>;
  /** Garis dari label ke bendanya, dipakai saat label harus digeser. */
  lines?: Map<StationKey, SVGLineElement>;
  onOpen: (k: StationKey) => void;
  onNear?: (k: StationKey | null) => void;
  onFail?: () => void;
  onReady?: () => void;
  /** Bentuk layar berubah dari lebar ke tinggi atau sebaliknya, jadi denahnya perlu disusun ulang. */
  onShape?: () => void;
  /** Pratinjau di Beranda: berputar pelan dan tidak menangkap gulir halaman. */
  preview?: boolean;
};
type Spot = { p: P3; ry: number };
type Step = [x: number, z: number, face: number, stay: number];
type Denah = {
  left: number; right: number; back: number; front: number; edge: number; wood: number;
  spot: Record<StationKey, Spot>;
  table: P3; rack: P3; fridge: P3; door: number | null; window: number; bistro: P3; tree: P3; rug: [number, number, number, number]; lamps: number[]; lampZ: number;
  plants: [P3, "lavender" | "zaitun", number][];
  me: [number, number]; walk: Step[][]; perch: P3[];
};
const L90 = Math.PI / 2, H = 4.4, EYE = 1.95;

/** Denah lebar untuk laptop dan tablet: dapur di belakang, meja hitung di kiri, toko di depan, jalan di kanan. */
const LEBAR: Denah = {
  left: -10, right: 10.4, back: -7, front: 6.2, edge: 4.5, wood: 1.5,
  spot: {
    fournee: { p: [-7.5, 0, -5.9], ry: 0 }, garde: { p: [-4.1, 0, -6.62], ry: 0 }, brigade: { p: [-1.2, 0, -6.88], ry: 0 },
    bonjour: { p: [-9.82, 2.95, -2.6], ry: L90 }, atur: { p: [-9.84, 2.25, 4.1], ry: L90 },
    prix: { p: [-7.5, 0, -0.5], ry: 0.12 }, caisse: { p: [-7.3, 0, 2.9], ry: 0.1 },
    comptoir: { p: [-2.9, 0, 2.5], ry: 0 }, vitrine: { p: [1.95, 0, 2.5], ry: 0 },
    enseigne: { p: [7.7, 0, -6.8], ry: 0 }, sisa: { p: [6.9, 0, -1.5], ry: 0.25 },
  },
  table: [-2.9, 0, -2.2], rack: [1.3, 0, -3.6], fridge: [3.3, 0, -6.45], door: 5.55, window: -5, bistro: [7.7, 0, 3.3], tree: [9.35, 0, 0.6], rug: [-7.35, 1.25, 3.4, 5.9], lamps: [-4, -1.7, 0.8, 3], lampZ: 2.5,
  plants: [[[6.05, 0, -6.2], "lavender", 0.9], [[9.75, 0, -6.2], "lavender", 1], [[-9.3, 0, 5.5], "lavender", 1.15], [[-9.3, 0, -4.4], "zaitun", 0.85], [[3.9, 0, 5.4], "zaitun", 1]],
  me: [-0.6, 5.7],
  walk: [
    [[1.9, 4.1, Math.PI, 5], [-2.8, 4.1, Math.PI, 4], [-2.8, 5.1, 0, 0], [5.4, 5.3, 0, 0], [9.2, 5.3, -1.2, 5], [9.2, 2.2, 0, 0], [5.4, 1.4, 0, 0], [5.4, 4.4, 0, 0]],
    [[7.7, -4.9, Math.PI, 7], [5.3, -4.3, 0, 0], [5.3, 0.2, 0, 0], [7.0, 0.0, Math.PI, 6], [8.6, -0.4, 0, 0], [8.8, -4.4, 0, 0]],
  ],
  perch: [[7.9, 0.79, 3.45], [3.2, 1.6, 2.5], [-3.5, 1.27, 2.6], [0.6, 0, 5.3], [-4.6, 0, 4.7], [6.9, 0.98, -1.4], [8.6, 0, 1.6]],
};
/** Denah tinggi untuk HP: isinya sama, disusun ke belakang supaya tiap benda tetap besar di layar sempit. */
const TINGGI: Denah = {
  left: -7, right: 6.8, back: -9.6, front: 8, edge: 2.8, wood: 0.3,
  spot: {
    fournee: { p: [-5.1, 0, -8.5], ry: 0 }, garde: { p: [-2.2, 0, -9.22], ry: 0 }, brigade: { p: [0.2, 0, -9.48], ry: 0 },
    bonjour: { p: [-6.82, 2.95, -4.7], ry: L90 }, atur: { p: [-6.84, 2.25, 5.5], ry: L90 },
    prix: { p: [-5.1, 0, -1.7], ry: 0.12 }, caisse: { p: [-5.1, 0, 2.6], ry: 0.1 },
    comptoir: { p: [-1.1, 0, 1.6], ry: 0 }, vitrine: { p: [-0.9, 0, 5.6], ry: 0 },
    enseigne: { p: [4.75, 0, -9.4], ry: 0 }, sisa: { p: [4.7, 0, -1.4], ry: 0.2 },
  },
  table: [-1.7, 0, -4.7], rack: [1.6, 0, -5.4], fridge: [1.9, 0, -2.2], door: null, window: -7, bistro: [4.7, 0, 4.4], tree: [5.9, 0, 1.4], rug: [-5.1, 0.5, 3.2, 6.6], lamps: [-2.2, 0, 1.6], lampZ: 1.6,
  plants: [[[6.2, 0, -8.4], "lavender", 1], [[-6.3, 0, 7.2], "lavender", 1.15], [[2.1, 0, 7.2], "zaitun", 1]],
  me: [-3, 4.2],
  walk: [
    [[-0.9, 7, Math.PI, 6], [3.4, 7, 0, 0], [3.4, 1.8, 0, 0], [4.6, 0.1, Math.PI, 6], [3.4, 1.8, 0, 0], [3.4, 7, 0, 0]],
    [[4.7, -7.6, Math.PI, 7], [3.4, -7, 0, 0], [3.4, -1.4, 0, 3], [3.4, -7, 0, 0]],
  ],
  perch: [[4.9, 0.79, 4.55], [0.4, 1.6, 5.6], [-1.7, 1.27, 1.7], [1.8, 0, 3.8], [-3.2, 0, 6.4], [4.7, 0.98, -1.3], [4.2, 0, 6.6]],
};

export function createRoom(host: HTMLElement, o: RoomOptions) {
  const labels = o.labels;
  const isTall = () => host.clientWidth / Math.max(1, host.clientHeight) < 0.82;
  const tall = isTall(), d = tall ? TINGGI : LEBAR;
  const { left: LEFT, right: RIGHT, back: BACK, front: FRONT, edge: EDGE } = d;
  let view: View = "lihat";
  let focus: StationKey | null = null;
  let inset = 0;
  let near: StationKey | null = null;
  let hover: StationKey | null = null;
  let night = 0, nightTo = 0;
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };

  const st = createStage(host, { fov: 28, shadow: 14, onFail: o.onFail, tick });
  const { scene, camera, sun, hemi, renderer } = st;
  sun.position.set(-8, 16, 11);
  sun.target.position.set(0, 0, -0.5);
  // Pengisi dari kanan supaya dinding kiri tidak kusam. Tanpa bayangan.
  const fill = new THREE.DirectionalLight("#fff4f0", 1.05);
  fill.position.set(12, 6, 5);
  scene.add(fill);

  /* ---------- Bangunan ---------- */
  const checker = (w: number, dd: number) => paint(128, 128, (c) => {
    c.fillStyle = "#fffdf7";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#8fb0f2";
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    c.strokeStyle = "rgba(70,95,170,.22)";
    c.lineWidth = 1.5;
    for (const p of [0, 64, 128]) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 128); c.moveTo(0, p); c.lineTo(128, p); c.stroke(); }
  }, [w / 1.7, dd / 1.7]);
  const planks = (w: number, dd: number) => paint(256, 256, (c) => {
    const tone = ["#e3ad6e", "#d99f5e", "#ebb97d", "#dda667", "#e7b375", "#d49a58"];
    for (let i = 0; i < 4; i++) { c.fillStyle = tone[i]; c.fillRect(0, i * 64, 256, 64); c.fillStyle = tone[(i + 2) % 6]; c.fillRect((i * 97) % 200, i * 64, 118, 64); }
    c.fillStyle = "rgba(120,70,25,.34)";
    for (let i = 0; i < 4; i++) { c.fillRect(0, i * 64, 256, 2.5); c.fillRect((i * 97) % 200, i * 64, 2.5, 64); c.fillRect(((i * 97) % 200) + 118, i * 64, 2.5, 64); }
  }, [w / 2.4, dd / 2.4]);
  const paving = paint(256, 256, (c) => {
    c.fillStyle = "#dcc9b4";
    c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
      c.fillStyle = ["#f6e9d9", "#f0dfcb", "#f9efe3", "#ecd9c3"][(x * 3 + y * 5 + 8) % 4];
      c.fillRect(x * 128 + (y % 2 ? 64 : 0) + 3, y * 64 + 3, 122, 58);
    }
  }, [(RIGHT - EDGE) / 2.4, (FRONT - BACK) / 2.4]);
  const tile = paint(128, 128, (c) => {
    c.fillStyle = "#c9d6f3";
    c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { c.fillStyle = (x + y * 3) % 5 === 1 ? "#e6efff" : "#ffffff"; c.fillRect(x * 64 + (y % 2 ? 32 : 0) + 1.5, y * 32 + 1.5, 61, 29); }
  }, [1, 1]);
  const flat = (w: number, dd: number, t: THREE.Texture, x: number, z: number, rough = 0.6) => {
    const m = mesh(new THREE.PlaneGeometry(w, dd), new THREE.MeshStandardMaterial({ map: t, roughness: rough }), [x, 0, z], [-L90, 0, 0]);
    m.castShadow = false;
    return m;
  };
  const wallMat = solid("#ffd98a", 0.92), side = solid("#f9b7a4", 0.92), cap = solid(C.bleu, 0.5), facade = solid("#f7a8b8", 0.88), cream = solid("#fff6e3", 0.85);
  const midX = (LEFT + EDGE) / 2, wIn = EDGE - LEFT, D = FRONT - BACK, midZ = (FRONT + BACK) / 2, W = RIGHT - LEFT, cX = (LEFT + RIGHT) / 2;
  const tiled = (w: number) => {
    const t = tile.clone();
    t.repeat.set(w / 0.9, 1.35 / 0.9);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 });
  };
  const shell = group(
    box(W + 0.5, 0.42, D + 0.5, solid("#ffcf6b", 0.75), [cX, -0.24, midZ], [0, 0, 0], 0.14), box(W + 0.9, 0.14, D + 0.9, cap, [cX, -0.51, midZ], [0, 0, 0], 0.06),
    box(wIn, H, 0.24, wallMat, [midX, H / 2, BACK - 0.12], [0, 0, 0], 0),
    box(0.24, H, D + 0.24, side, [LEFT - 0.12, H / 2, midZ - 0.12], [0, 0, 0], 0),
    box(RIGHT - EDGE, H, 0.24, facade, [(EDGE + RIGHT) / 2, H / 2, BACK - 0.12], [0, 0, 0], 0),
    box(W + 0.46, 0.16, 0.42, cap, [cX, H + 0.06, BACK - 0.12], [0, 0, 0], 0.03), box(0.42, 0.16, D + 0.3, cap, [LEFT - 0.12, H + 0.06, midZ], [0, 0, 0], 0.03),
    box(wIn, 0.09, 0.06, cap, [midX, 1.4, BACK + 0.03], [0, 0, 0], 0.01), box(0.06, 0.09, D, cap, [LEFT + 0.03, 1.4, midZ], [0, 0, 0], 0.01),
    box(RIGHT - EDGE, 0.5, 0.08, cream, [(EDGE + RIGHT) / 2, 0.25, BACK + 0.04], [0, 0, 0], 0.01),
    // Sekat antara toko dan jalan.
    box(0.26, H, 1.0, cream, [EDGE, H / 2, BACK + 0.5], [0, 0, 0], 0), box(0.42, 0.16, 1.1, cap, [EDGE, H + 0.06, BACK + 0.5], [0, 0, 0], 0.03),
    box(0.34, 0.09, D - 1, cap, [EDGE, 0.03, midZ + 0.5], [0, 0, 0], 0.02),
  );
  const wt1 = mesh(new THREE.PlaneGeometry(wIn, 1.35), tiled(wIn), [midX, 0.68, BACK + 0.012]);
  const wt2 = mesh(new THREE.PlaneGeometry(D, 1.35), tiled(D), [LEFT + 0.012, 0.68, midZ], [0, L90, 0]);
  const decor = group();
  if (d.door !== null) {
    const door = group(box(1.12, 2.5, 0.1, cap, [0, 1.25, 0]), box(0.76, 1.35, 0.03, solid("#e9f1ff", 0.12), [0, 1.62, 0.05], [0, 0, 0], 0.02), box(0.76, 0.5, 0.03, solid("#4a69cb", 0.45), [0, 0.5, 0.05], [0, 0, 0], 0.02), box(0.04, 1.35, 0.04, cap, [0, 1.62, 0.06], [0, 0, 0], 0), box(0.76, 0.04, 0.04, cap, [0, 1.62, 0.06], [0, 0, 0], 0), rod(0.035, 0.035, 0.3, solid(C.kuningan, 0.3, { metalness: 0.7 }), [0.44, 1.15, 0.11]), box(1.4, 0.12, 0.5, cream, [0, 0.05, 0.25]));
    decor.add(put(door, [d.door, 0, BACK + 0.05]), put(makeAwning(1.5, 0.5, 0.26, 6, C.rose, C.putih), [d.door, 2.95, BACK + 0.05]));
  }
  const pane = solid("#d5e6ff", 0.2, { emissive: "#bcd6ff", emissiveIntensity: 0.35 });
  const makeWindow = () => {
    const w = group(box(1.9, 1.35, 0.06, pane, [0, 0, 0], [0, 0, 0], 0));
    for (const x of [-0.98, 0, 0.98]) w.add(box(0.09, 1.5, 0.14, solid(C.putih, 0.5), [x, 0, 0.02]));
    for (const y of [-0.72, 0, 0.72]) w.add(box(2.04, 0.09, 0.14, solid(C.putih, 0.5), [0, y, 0.02]));
    return w.add(box(2.2, 0.07, 0.3, solid(C.kayu, 0.6), [0, -0.79, 0.12]));
  };
  decor.add(put(makeWindow(), [LEFT + 0.04, 2.6, d.window], L90), put(makeWindow(), [LEFT + 0.04, 2.6, (d.spot.prix.p[2] + d.spot.caisse.p[2]) / 2], L90));
  // Rak pendingin dengan loyang.
  const rack = group();
  for (const x of [-0.36, 0.36]) for (const z of [-0.28, 0.28]) rack.add(rod(0.022, 0.022, 1.7, solid("#97a3c4", 0.35, { metalness: 0.6 }), [x, 0.9, z], [0, 0, 0], 8));
  (["croissant", "sobek", "kukis", "pain", "donat"] as const).forEach((k, i) => {
    const y = 0.3 + i * 0.31;
    rack.add(box(0.76, 0.025, 0.6, solid("#aeb8d3", 0.35, { metalness: 0.6 }), [0, y, 0], [0, 0, 0], 0));
    for (let n = 0; n < 4; n++) rack.add(bread(k, [-0.18 + (n % 2) * 0.36, y + 0.015, -0.13 + Math.floor(n / 2) * 0.27], n, 0.115));
  });
  decor.add(put(rack, d.rack, -0.3, 1.1));
  // Umbul-umbul di dinding dapur.
  const flags = [C.rose, C.bleu, "#ffffff", "#6fa35c"], span = wIn - 1.2, nf = Math.round(span / 0.62);
  for (let i = 0; i < nf; i++) { const t = (i + 0.5) / nf, tri = new THREE.Shape(); tri.moveTo(-0.17, 0); tri.lineTo(0.17, 0); tri.lineTo(0, -0.34); decor.add(mesh(new THREE.ShapeGeometry(tri), solid(flags[i % 4], 0.9, { side: THREE.DoubleSide }), [LEFT + 0.6 + span * t, 4.12 - Math.sin(((t * 3) % 1) * Math.PI) * 0.22, BACK + 0.06])); }
  scene.add(bake(shell), flat(wIn, d.wood - BACK, checker(wIn, d.wood - BACK), midX, (d.wood + BACK) / 2, 0.5), flat(wIn, FRONT - d.wood, planks(wIn, FRONT - d.wood), midX, (FRONT + d.wood) / 2, 0.7), flat(RIGHT - EDGE, D, paving, (EDGE + RIGHT) / 2, midZ, 0.9), wt1, wt2, bake(decor));
  scene.add(put(makeRug(d.rug[2], d.rug[3], "#7a63c9", "#ffe3a1"), [d.rug[0], 0, d.rug[1]]), put(makeBistro(), d.bistro, 0.3, 1.1), put(makeTree(1), d.tree), put(makeFridge(), d.fridge, tall ? -L90 : 0), ...d.plants.map(([p, k, s]) => put(makePlant(k), p, 0, s)));
  scene.add(makeLights([EDGE + 0.1, 4.2, BACK + 1], [RIGHT - 0.3, 4.1, BACK + 3.4], 10), makeLights([RIGHT - 0.3, 4.1, BACK + 3.4], [EDGE + 0.1, 3.9, BACK + 5.6], 10));
  scene.add(rod(0.045, 0.06, 4.2, solid(C.besi, 0.5), [RIGHT - 0.3, 2.1, BACK + 3.4], [0, 0, 0], 10));
  const lamps = d.lamps.map((x, i) => put(makeLamp([C.bleu, C.rose, "#3f9d8f", C.mentega][i % 4]), [x, 3.3, d.lampZ - 0.05], 0, 1.15));
  const rail = rod(0.022, 0.022, d.lamps[d.lamps.length - 1] - d.lamps[0] + 1, solid(C.besi, 0.5), [(d.lamps[0] + d.lamps[d.lamps.length - 1]) / 2, 4.55, d.lampZ - 0.05], [0, 0, L90], 8);
  scene.add(...lamps, rail);
  const lampLight = new THREE.PointLight("#ffcf7d", 0, 11, 1.4);
  lampLight.position.set((d.lamps[0] + d.lamps[d.lamps.length - 1]) / 2, 3.1, d.lampZ + 0.7);
  const fire = new THREE.PointLight("#ff8a3c", 5, 5, 1.6);
  fire.position.set(d.spot.fournee.p[0], 1.4, d.spot.fournee.p[2] + 1.25);
  const street = new THREE.PointLight("#ffcf7d", 0, 11, 1.4);
  street.position.set((EDGE + RIGHT) / 2, 3, BACK + 3.2);
  scene.add(lampLight, fire, street);

  /* ---------- Sisi yang hanya ada saat berjalan: atap, dinding depan, dan rumah di seberang ---------- */
  const inside = group();
  {
    const beam = solid(C.kayu, 0.7), ceil = solid("#fff3d9", 0.95, { emissive: "#fff0d0", emissiveIntensity: 0.42 }), hedge = solid("#7fb069", 0.95);
    inside.add(box(wIn + 0.3, 0.14, D + 0.2, ceil, [midX, H + 0.2, midZ], [0, 0, 0], 0));
    for (let z = BACK + 1.6; z < FRONT; z += 2.3) inside.add(box(wIn, 0.2, 0.2, beam, [midX, H + 0.05, z], [0, 0, 0], 0.02));
    // Dinding depan dengan jendela besar dan pintu masuk.
    const n = Math.max(3, Math.round(wIn / 2.6)), w = wIn / n;
    inside.add(box(wIn, 0.9, 0.2, cap, [midX, 0.45, FRONT + 0.1], [0, 0, 0], 0.02), box(wIn, H - 3.3, 0.2, wallMat, [midX, (H + 3.3) / 2 + 0.05, FRONT + 0.1], [0, 0, 0], 0), box(wIn, 2.5, 0.03, solid("#dfeaff", 0.06, { transparent: true, opacity: 0.16, depthWrite: false }), [midX, 2.1, FRONT + 0.1], [0, 0, 0], 0));
    for (let i = 0; i <= n; i++) inside.add(box(0.16, 2.6, 0.24, cream, [LEFT + i * w, 2.1, FRONT + 0.1], [0, 0, 0], 0.02));
    inside.add(box(wIn, 0.1, 0.24, cream, [midX, 2.2, FRONT + 0.1], [0, 0, 0], 0.02), box(wIn, 0.08, 0.5, solid(C.kayu, 0.6), [midX, 0.94, FRONT - 0.1], [0, 0, 0], 0.02));
    // Bukaan toko ke jalan.
    for (const z of [BACK + 1, midZ + 0.6, FRONT]) inside.add(box(0.26, H, 0.26, cream, [EDGE, H / 2, z], [0, 0, 0], 0.03));
    inside.add(box(0.28, 0.7, D - 1, cream, [EDGE, H - 0.35, midZ + 0.5], [0, 0, 0], 0.02), put(makeAwning(D - 1, 0.9, 0.42, Math.round(D * 1.6), C.bleu, C.putih), [EDGE + 0.14, H - 0.75, midZ + 0.5], L90));
    // Pagar tanaman, aspal, dan rumah.
    inside.add(box(0.5, 0.7, D, hedge, [RIGHT + 0.1, 0.35, midZ], [0, 0, 0], 0.14), box(RIGHT - EDGE, 0.7, 0.5, hedge, [(EDGE + RIGHT) / 2, 0.35, FRONT + 0.1], [0, 0, 0], 0.14));
    const road = mesh(new THREE.PlaneGeometry(90, 90), solid("#c8cede", 0.95), [cX, -0.06, midZ], [-L90, 0, 0]);
    inside.add(road);
    const tones = [["#ffd98a", "#2f4fb5"], ["#a9d3bd", "#c22852"], ["#f9b7a4", "#157069"], ["#bcd2f7", "#8a4b14"], ["#f7a8b8", "#2f4fb5"], ["#e9ddf7", "#6a4fc0"]];
    let i = 0;
    for (let z = BACK - 5; z < FRONT + 9; z += 5.2) { const [a, b] = tones[i % 6]; inside.add(put(makeHouse(5, 6 + ((i * 7) % 4) * 0.8, a, b), [RIGHT + 7, 0, z + 2.5], -L90)); i++; }
    for (let x = RIGHT + 1; x > LEFT - 8; x -= 5.2) { const [a, b] = tones[i % 6]; inside.add(put(makeHouse(5, 6 + ((i * 5) % 4) * 0.8, a, b), [x - 2.5, 0, FRONT + 8.5], Math.PI)); i++; }
    for (const z of [BACK + 1, midZ + 2, FRONT + 3]) inside.add(put(makeTree(1.25), [RIGHT + 3.6, 0, z]));
    for (const x of [LEFT + 3, midX + 2, EDGE + 2]) inside.add(put(makeTree(1.25), [x, 0, FRONT + 4.6]));
    // Atap tidak membayangi lantai, supaya terangnya sama dengan tampilan dari atas.
    inside.traverse((m) => { m.castShadow = false; });
    inside.visible = false;
    scene.add(inside);
  }

  /* ---------- Fitur ---------- */
  const nodes = new Map<StationKey, THREE.Group>();
  const hits: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const mid = new Map<StationKey, THREE.Vector3>(), stand = new Map<StationKey, [number, number]>(), tag = new Map<StationKey, THREE.Vector3>();
  const blocks: [number, number, number, number][] = [[d.table[0], d.table[2], 2.1, 1.2], [d.rack[0], d.rack[2], 1, 0.9], [d.fridge[0], d.fridge[2], 1.2, 1.2], [d.bistro[0], d.bistro[2], 1.2, 1.2], [d.tree[0], d.tree[2], 0.95, 0.95], [EDGE, BACK + 0.5, 0.4, 1.2]];
  for (const s of STATIONS) {
    const sp = d.spot[s.key];
    const g = put(new THREE.Group(), sp.p, sp.ry);
    const body = makeStation(s.key);
    g.add(body);
    const bb = new THREE.Box3().setFromObject(body);
    const c = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(z.x + 0.15, z.y + 0.15, z.z + 0.15), hitMat);
    hit.position.copy(c);
    hit.userData.key = s.key;
    g.add(hit);
    hits.push(hit);
    scene.add(g);
    nodes.set(s.key, g);
    g.updateMatrixWorld();
    const world = c.clone().applyMatrix4(g.matrixWorld);
    mid.set(s.key, world);
    tag.set(s.key, new THREE.Vector3(world.x, sp.p[1] + bb.max.y + 0.12, world.z));
    stand.set(s.key, [sp.p[0] + Math.sin(sp.ry) * (bb.max.z + 0.95), sp.p[2] + Math.cos(sp.ry) * (bb.max.z + 0.95)]);
    if (sp.p[1] < 0.5) blocks.push([world.x, world.z, z.x, z.z]);
  }
  const kitchenTable = put(makeKneading(), d.table);
  scene.add(kitchenTable);
  const bara = nodes.get("fournee")!.getObjectByName("bara") as THREE.Mesh;
  const neraca = nodes.get("prix")!.getObjectByName("neraca")!;
  const papan = nodes.get("enseigne")!.getObjectByName("papan")!;
  const jam = nodes.get("bonjour")!.getObjectByName("jam")!, menit = nodes.get("bonjour")!.getObjectByName("menit")!;
  const adonan = kitchenTable.getObjectByName("adonan")!;

  /* ---------- Tokoh ---------- */
  const baker = makePerson(LOOKS.baker), friend = makePerson(LOOKS.kawan), guest = makePerson(LOOKS.pembeli), guest2 = makePerson(LOOKS.pembeli2);
  for (const p of [baker, friend, guest, guest2]) p.root.scale.setScalar(1.18);
  put(friend.root, [d.table[0], 0, d.table[2] - 0.82], 0, 1.18);
  /** Tempat berdiri di mode jalan. `yaw` 0 menghadap ke dinding belakang. */
  const me = { x: d.me[0], z: d.me[1], yaw: 0, pitch: -0.06 };
  put(baker.root, [me.x, 0, me.z], 0.5, 1.18);
  const bird = makeSparrow();
  bird.root.scale.setScalar(0.72);
  const birdPos = new THREE.Vector3(...d.perch[0]), birdTo = birdPos.clone();
  let birdMood = 0, birdClock = 0;
  scene.add(baker.root, friend.root, guest.root, guest2.root, bird.root);
  const walkers = [guest, guest2].map((p, i) => ({ p, path: d.walk[i], i: 1, wait: 3 - i, x: d.walk[i][0][0], z: d.walk[i][0][1], face: Math.PI }));

  /* ---------- Kamera ---------- */
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enableDamping = true;
  ctl.dampingFactor = 0.09;
  ctl.minPolarAngle = 0.4;
  ctl.maxPolarAngle = 1.32;
  ctl.minAzimuthAngle = -0.35;
  ctl.maxAzimuthAngle = 1.15;
  ctl.screenSpacePanning = false;
  if (o.preview) {
    ctl.enableZoom = false;
    ctl.enablePan = false;
    renderer.domElement.style.touchAction = "pan-y";
  }
  const FOV = 28;
  const home = { t: new THREE.Vector3(cX, 0.9, midZ), dir: new THREE.Vector3(tall ? 0.2 : 0.3, tall ? 1.15 : 0.8, 1).normalize(), d: 30 };
  const corners = [LEFT, RIGHT].flatMap((x) => [BACK, FRONT].flatMap((z) => [-0.4, z === BACK || x === LEFT ? H + 0.3 : 0.4].map((y) => new THREE.Vector3(x, y, z))));
  const probe = new THREE.PerspectiveCamera();
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  /** Seluruh ruangan dimuat di bagian layar yang tidak tertutup tombol, lalu diletakkan tepat di tengahnya. */
  function fit() {
    const { w, h } = st.size, padX = Math.min(28, w * 0.025), top = o.preview ? 34 : 40, bottom = o.preview ? 22 : h < 380 && w > h ? 18 : 92;
    probe.copy(camera, false);
    probe.clearViewOffset();
    probe.fov = FOV;
    probe.aspect = w / h;
    probe.updateProjectionMatrix();
    home.t.set(cX, 0.9, midZ);
    const k = 2 * Math.tan((FOV * Math.PI) / 360);
    for (let i = 0; i < 9; i++) {
      probe.position.copy(home.t).addScaledVector(home.dir, home.d);
      probe.lookAt(home.t);
      probe.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) { v.copy(c).project(probe); const x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const px = (k * home.d) / h;
      v.setFromMatrixColumn(probe.matrixWorld, 0);
      v2.setFromMatrixColumn(probe.matrixWorld, 1);
      home.t.addScaledVector(v, ((x0 + x1) / 2 - w / 2) * px).addScaledVector(v2, -((y0 + y1) / 2 - (top + h - bottom) / 2) * px);
      home.d *= Math.max((x1 - x0) / (w - padX * 2), (y1 - y0) / (h - top - bottom)) ** 0.9;
    }
    ctl.minDistance = home.d * 0.3;
    ctl.maxDistance = home.d * 1.2;
  }
  const goalT = new THREE.Vector3(), goalP = new THREE.Vector3();
  let glide = 0;
  function goHome(jump = false) {
    goalT.copy(home.t);
    goalP.copy(home.t).addScaledVector(home.dir, home.d);
    if (jump) {
      camera.position.copy(goalP);
      ctl.target.copy(goalT);
      ctl.update();
      glide = 0;
    } else glide = 1;
  }
  let first = true;
  st.onResize(() => {
    if (!first && isTall() !== tall) return o.onShape?.();
    fit();
    offset();
    if (focus) aim();
    else if (view === "lihat") goHome(first);
    if (first) {
      first = false;
      o.onReady?.();
    }
  });
  /** Saat panel fitur terbuka di kanan, bagian ruang yang terlihat digeser ke tengah sisa layar. */
  function offset() {
    const { w, h } = st.size;
    if (w > 1) camera.setViewOffset(w, h, inset / 2, 0, w, h);
  }
  function aim() {
    if (!focus || view === "jalan") return;
    const sp = d.spot[focus], c = mid.get(focus)!;
    const dir = v.set(Math.sin(sp.ry) + 0.32, 0.42, Math.cos(sp.ry) + 0.12).normalize();
    goalT.copy(c);
    goalP.copy(c).addScaledVector(dir, 8.6 / Math.min(1, Math.max(0.55, ((st.size.w - inset) / st.size.h) * 1.1)));
    glide = 1;
  }
  const cancelGlide = () => { if (view === "lihat" && !focus) glide = 0; };
  renderer.domElement.addEventListener("pointerdown", cancelGlide);
  renderer.domElement.addEventListener("wheel", cancelGlide, { passive: true });

  /* ---------- Masukan ---------- */
  const ray = new THREE.Raycaster();
  const pick = (n: THREE.Vector2): StationKey | null => {
    ray.setFromCamera(n, camera);
    return (ray.intersectObjects(hits, false)[0]?.object.userData.key as StationKey) ?? null;
  };
  const offTap = onTap(renderer.domElement, (n) => {
    ray.setFromCamera(n, camera);
    if (ray.intersectObject(bird.root, true).length) {
      birdClock = 0;
      return;
    }
    const k = pick(n);
    if (k) o.onOpen(k);
  });
  // Di mode jalan, menggeser layar berarti menoleh.
  let look: { id: number; x: number; y: number } | null = null;
  const lookDown = (e: PointerEvent) => { if (view === "jalan" && !focus && !look) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* penunjuknya sudah lepas */ } } };
  const lookUp = (e: PointerEvent) => { if (look?.id === e.pointerId) look = null; };
  const move = (e: PointerEvent) => {
    if (look?.id === e.pointerId && view === "jalan") {
      const k = e.pointerType === "mouse" ? 0.0036 : 0.0052;
      me.yaw += (e.clientX - look.x) * k;
      me.pitch = THREE.MathUtils.clamp(me.pitch + (e.clientY - look.y) * k, -0.95, 0.75);
      look.x = e.clientX;
      look.y = e.clientY;
      return;
    }
    if (e.pointerType !== "mouse" || e.buttons) return;
    const k = pick(ndcOf(renderer.domElement, e));
    if (k !== hover) {
      hover = k;
      renderer.domElement.style.cursor = k ? "pointer" : "grab";
    }
  };
  renderer.domElement.addEventListener("pointerdown", lookDown);
  renderer.domElement.addEventListener("pointermove", move);
  renderer.domElement.addEventListener("pointerup", lookUp);
  renderer.domElement.addEventListener("pointercancel", lookUp);
  const CODES: Record<string, string> = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", KeyD: "r", ArrowLeft: "tl", ArrowRight: "tr", KeyQ: "tl" };
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(t.tagName);
  const kd = (e: KeyboardEvent) => {
    if (view !== "jalan" || focus || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (CODES[e.code]) {
      keys.add(CODES[e.code]);
      e.preventDefault();
    } else if ((e.code === "KeyE" || e.code === "Enter") && near && !(e.target instanceof HTMLButtonElement)) o.onOpen(near);
  };
  const ku = (e: KeyboardEvent) => void (CODES[e.code] && keys.delete(CODES[e.code]));
  const blur = () => keys.clear();
  if (!o.preview) {
    addEventListener("keydown", kd);
    addEventListener("keyup", ku);
    addEventListener("blur", blur);
  }
  const free = (x: number, z: number) => x > LEFT + 0.45 && x < RIGHT - 0.45 && z > BACK + 0.6 && z < FRONT - 0.45 && !blocks.some(([bx, bz, w, dd]) => Math.abs(x - bx) < w / 2 + 0.3 && Math.abs(z - bz) < dd / 2 + 0.3);

    /* ---------- Setiap bingkai ---------- */
  const eye = new THREE.Euler(0, 0, 0, "YXZ"), quat = new THREE.Quaternion();
  /** 0 = dilihat dari atas, 1 = dari mata orang yang berjalan. */
  let into = 0, speed = 0;
  const turn = (a: number, b: number, k: number, dt: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k * dt);
  let clockAt = 0, labelAt = 0;

  function tick(t: number, dt: number) {
    // Jam dinding mengikuti WIB.
    if (t > clockAt) {
      clockAt = t + 5;
      const m = minuteOfDay(Date.now());
      jam.rotation.z = -((m / 720) * Math.PI * 2);
      menit.rotation.z = -(((m % 60) / 60) * Math.PI * 2);
    }
    night = damp(night, nightTo, 3, dt);
    sun.intensity = 2.6 - 2.15 * night;
    sun.color.set("#fff0d2").lerp(new THREE.Color("#8fa8ff"), night);
    hemi.intensity = (st.low ? 0.9 : 0.55) - 0.3 * night;
    scene.environmentIntensity = (st.low ? 0.55 : 0.42) * (1 - 0.62 * night);
    fill.intensity = 1.05 - 0.85 * night;
    lampLight.intensity = 40 * night;
    street.intensity = 34 * night;
    const glow = 0.75 + Math.sin(t * 7) * 0.08 + Math.sin(t * 13.3) * 0.06;
    (bara.material as THREE.MeshBasicMaterial).opacity = glow;
    fire.intensity = (5 + 12 * night) * glow;
    neraca.rotation.z = Math.sin(t * 0.9) * 0.05;
    papan.rotation.x = Math.sin(t * 1.4) * 0.07;

    animatePerson(friend, t + 1, 0);
    const knead = Math.sin(t * 3.6);
    friend.armL.rotation.x = -1.05 + knead * 0.16;
    friend.armR.rotation.x = -1.05 - knead * 0.16;
    friend.body.rotation.x = 0.14 + knead * 0.03;
    friend.head.rotation.x = 0.18;
    adonan.scale.set(1.25 + knead * 0.09, 0.62 - knead * 0.07, 1 + knead * 0.05);

    for (const w of walkers) {
      const [tx, tz, face, stay] = w.path[w.i];
      const dx = tx - w.x, dz = tz - w.z, dist = Math.hypot(dx, dz);
      // Pengunjung berhenti sebentar bila kamu berdiri di depannya.
      const inWay = view === "jalan" && Math.hypot(me.x - w.x, me.z - w.z) < 1 && (me.x - w.x) * dx + (me.z - w.z) * dz > 0;
      if (w.wait > 0 || inWay) {
        w.wait -= dt;
        if (!inWay) w.p.root.rotation.y = turn(w.p.root.rotation.y, w.face, 6, dt);
        animatePerson(w.p, t, 0);
      } else if (dist < 0.06) {
        w.wait = stay;
        w.face = stay ? face : w.p.root.rotation.y;
        w.i = (w.i + 1) % w.path.length;
      } else {
        const s = Math.min(dist, 1.05 * dt);
        w.x += (dx / dist) * s;
        w.z += (dz / dist) * s;
        w.p.root.rotation.y = turn(w.p.root.rotation.y, Math.atan2(dx, dz), 8, dt);
        animatePerson(w.p, t, 0.75);
      }
      w.p.root.position.set(w.x, 0, w.z);
    }

    // Gerak orang pertama: maju dan mundur mengikuti arah pandang, kiri dan kanan bergeser atau menoleh.
    if (view === "jalan" && !focus && into > 0.9) {
      const ix = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0) + stick.x, iy = (keys.has("u") ? 1 : 0) - (keys.has("d") ? 1 : 0) + stick.y;
      me.yaw += ((keys.has("tl") ? 1 : 0) - (keys.has("tr") ? 1 : 0)) * 1.9 * dt;
      const L = Math.hypot(ix, iy);
      speed = damp(speed, L > 0.08 ? Math.min(1, L) : 0, 12, dt);
      if (L > 0.08) {
        const k = (speed / L) * 3.1 * dt, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw);
        const vx = (ix * cs - iy * sn) * k, vz = (-ix * sn - iy * cs) * k;
        if (free(me.x + vx, me.z)) me.x += vx;
        if (free(me.x, me.z + vz)) me.z += vz;
      }
    }
    baker.root.visible = into < 0.35;
    if (baker.root.visible) {
      baker.root.position.set(me.x, 0, me.z);
      baker.root.rotation.y = 0.5;
      animatePerson(baker, t, 0);
      baker.armR.rotation.z = 0.24 + (t % 9 < 1.7 ? 2.2 + Math.sin(t * 12) * 0.25 : 0);
    }

    // Benda yang bisa dibuka: yang dekat dan sedang dilihat.
    let best: StationKey | null = null, score = Infinity;
    if (view === "jalan" && !focus && into > 0.9)
      for (const [k, c] of mid) {
        const [sx, sz] = stand.get(k)!, dx = c.x - me.x, dz = c.z - me.z, far = Math.min(Math.hypot(dx, dz), Math.hypot(sx - me.x, sz - me.z) + 0.9);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - me.yaw), Math.cos(Math.atan2(-dx, -dz) - me.yaw)));
        if (far < 2.9 && off < 0.72 && far + off * 2 < score) {
          score = far + off * 2;
          best = k;
        }
      }
    if (best !== near) {
      near = best;
      o.onNear?.(near);
    }
    const hl = near ?? hover;
    for (const [k, n] of nodes) {
      const s = damp(n.scale.x, k === hl ? 1.045 : 1, 14, dt);
      n.scale.setScalar(s);
    }

    // Miette terbang antar tempat hinggap, atau mengikuti baker saat berjalan.
    birdClock -= dt;
    if (birdClock <= 0) {
      birdTo.set(...d.perch[Math.floor(Math.random() * d.perch.length)]);
      birdClock = 5 + Math.random() * 4;
      birdMood = Math.random();
    }
    const bdst = birdPos.distanceTo(birdTo);
    if (bdst > 0.04) {
      const s = Math.min(bdst, (2.4 + bdst * 0.5) * dt);
      birdPos.addScaledVector(v.copy(birdTo).sub(birdPos).normalize(), s);
      bird.root.rotation.y = turn(bird.root.rotation.y, Math.atan2(birdTo.x - birdPos.x, birdTo.z - birdPos.z), 9, dt);
      animateBird(bird, t, { flap: 1 });
      bird.root.position.set(birdPos.x, birdPos.y + Math.min(1.1, bdst * 0.45), birdPos.z);
    } else {
      const beat = birdMood > 0.4 ? Math.max(0, Math.sin(t * 6)) : 0;
      animateBird(bird, t, { peck: birdClock > 2 && birdPos.y < 1 ? beat : 0 });
      bird.root.position.set(birdPos.x, birdPos.y, birdPos.z);
      bird.root.rotation.y = turn(bird.root.rotation.y, 0.5, 2, dt);
    }

    // Kamera. Masuk ke mode jalan berarti turun dari atas ke setinggi mata, lalu atap dan dinding depan muncul.
    const walking = view === "jalan";
    into = walking ? Math.min(1, into + dt / 0.9) : Math.max(0, into - dt / 0.35);
    inside.visible = into > 0.82;
    const fov = THREE.MathUtils.lerp(FOV, camera.aspect < 0.85 ? 76 : 62, into * into * (3 - 2 * into));
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (walking) {
      if (focus) {
        const c = mid.get(focus)!, dx = c.x - me.x, dz = c.z - me.z;
        me.yaw = turn(me.yaw, Math.atan2(-dx, -dz), 6, dt);
        me.pitch = damp(me.pitch, Math.atan2(c.y - EYE, Math.hypot(dx, dz)), 6, dt);
      }
      eye.set(me.pitch, me.yaw, 0);
      quat.setFromEuler(eye);
      const k = into >= 1 ? 1 : 1 - Math.exp(-(3 + into * 14) * dt);
      camera.position.lerp(v.set(me.x, EYE, me.z), k);
      camera.quaternion.slerp(quat, k);
      ctl.target.set(me.x, 0.9, me.z);
    } else if (glide > 0) {
      const k = 1 - Math.exp(-4.6 * dt);
      ctl.target.lerp(goalT, k);
      camera.position.lerp(goalP, k);
      camera.lookAt(ctl.target);
      if (camera.position.distanceTo(goalP) < 0.02) glide = 0;
    } else if (!focus) {
      if (o.preview && !hover) camera.position.sub(ctl.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.cos(t * 0.16) * 0.03 * dt).add(ctl.target);
      ctl.target.x = THREE.MathUtils.clamp(ctl.target.x, LEFT, RIGHT);
      ctl.target.z = THREE.MathUtils.clamp(ctl.target.z, BACK, FRONT + 2);
      ctl.target.y = THREE.MathUtils.clamp(ctl.target.y, -2, 3);
      ctl.update(dt);
    }
    if ((labelAt += dt) > 0.012) {
      labelAt = 0;
      placeLabels();
    }
  }

  /** Label bisa digeser sampai beberapa baris. Yang paling dekat dengan bendanya dipilih lebih dulu. */
  const SHIFT: [number, number][] = [];
  for (let y = -8; y <= 8; y++) for (let x = -5; x <= 5; x++) SHIFT.push([x * 0.4, y * 0.55]);
  const slot = new Map<StationKey, number>();
  function placeLabels() {
    const { w, h } = st.size, m = 8;
    camera.updateMatrixWorld();
    const used: [number, number, number, number][] = [];
    const rank = (k: StationKey) => (k === near || k === hover ? 0 : 1);
    const walking = view === "jalan";
    const at = new Map<StationKey, [number, number, boolean]>();
    for (const s of STATIONS) {
      const p = v.copy(tag.get(s.key)!), far = walking ? Math.hypot(p.x - me.x, p.z - me.z) : 0;
      if (walking) p.y = Math.min(p.y, 2.7);
      p.project(camera);
      const x = (p.x * 0.5 + 0.5) * w, y = (0.5 - p.y * 0.5) * h;
      at.set(s.key, [x, y, !focus && p.z < 1 && x > 0 && x < w && y > 0 && y < h && (!walking || (into > 0.95 && far < 9))]);
    }
    for (const { key: k } of [...STATIONS].sort((a, b) => rank(a.key) - rank(b.key) || at.get(a.key)![1] - at.get(b.key)![1])) {
      const el = labels.get(k), line = o.lines?.get(k);
      if (!el) continue;
      const [x, y, seen] = at.get(k)!, bw = el.offsetWidth, bh = el.offsetHeight;
      let cx = x, cy = y, show = seen;
      if (show) {
        const clampX = (n: number) => Math.min(w - bw / 2 - m, Math.max(bw / 2 + m, n));
        const clampY = (n: number) => Math.min(h - (o.preview || (h < 380 && w > h) ? m : 84), Math.max(bh + m, n));
        let bestI = -1, cost = Infinity;
        for (let i = 0; i < SHIFT.length; i++) {
          const nx = clampX(x + SHIFT[i][0] * bw), ny = clampY(y + SHIFT[i][1] * bh);
          // Posisi sebelumnya dipertahankan selama masih kosong, supaya label tidak melompat.
          const c = Math.hypot(nx - x, (ny - y) * 1.25) - (slot.get(k) === i ? bh * 0.7 : 0);
          if (c >= cost || used.some(([ux, uy, uw, uh]) => Math.abs(ux - nx) < (uw + bw) / 2 + 4 && Math.abs(uy - ny) < (uh + bh) / 2 + 4)) continue;
          cost = c;
          bestI = i;
          cx = nx;
          cy = ny;
        }
        if (bestI < 0) show = false;
        else {
          slot.set(k, bestI);
          used.push([cx, cy, bw, bh]);
        }
      }
      el.style.transform = `translate3d(${Math.round(cx - bw / 2)}px, ${Math.round(cy - bh)}px, 0)`;
      el.style.opacity = show ? "1" : "0";
      el.style.pointerEvents = show ? "auto" : "none";
      if (line) {
        const away = show && Math.hypot(cx - x, cy - y) > bh * 0.75;
        line.style.opacity = away ? "1" : "0";
        if (away) for (const [a, n] of [["x1", cx], ["y1", cy - bh / 2], ["x2", x], ["y2", y + 6]] as const) line.setAttribute(a, n.toFixed(1));
      }
    }
  }

  return {
    setView(m: View) {
      if (view === m) return;
      view = m;
      keys.clear();
      stick.x = stick.y = 0;
      ctl.enabled = m === "lihat";
      look = null;
      hover = null;
      camera.near = m === "jalan" ? 0.06 : 0.5;
      if (m === "lihat") { me.yaw = 0; me.pitch = -0.06; if (focus) aim(); else goHome(); }
      else glide = 0;
    },
    setFocus(k: StationKey | null, right = 0) {
      if (k === focus && right === inset) return;
      focus = k;
      inset = k ? right : 0;
      offset();
      ctl.enabled = !k && view === "lihat";
      if (k) aim();
      else if (view === "lihat") goHome();
    },
    setNight: (n: boolean) => void (nightTo = n ? 1 : 0),
    setStick: (x: number, y: number) => void ((stick.x = x), (stick.y = y)),
    home: () => goHome(),
    zoom: (k: number) => {
      const d = camera.position.distanceTo(ctl.target);
      goalT.copy(ctl.target);
      goalP.copy(ctl.target).addScaledVector(v.copy(camera.position).sub(ctl.target).normalize(), THREE.MathUtils.clamp(d * k, ctl.minDistance, ctl.maxDistance));
      glide = 1;
    },
    dispose() {
      offTap();
      removeEventListener("keydown", kd);
      removeEventListener("keyup", ku);
      removeEventListener("blur", blur);
      for (const el of labels.values()) el.style.opacity = "0";
      ctl.dispose();
      st.dispose();
    },
  };
}
export type Room = ReturnType<typeof createRoom>;
