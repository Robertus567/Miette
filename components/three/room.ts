import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { STATIONS, type StationKey } from "@/lib/core/stations";
import { minuteOfDay } from "@/lib/core/time";
import { bake, box, group, mesh, paint, put, rod, solid } from "./kit";
import { C, bread, makeAwning, makeBistro, makeKneading, makeLamp, makePlant, makeStation } from "./props";
import { animateBird, animatePerson, LOOKS, makePerson, makeSparrow } from "./characters";
import { createStage, damp, ndcOf, onTap } from "./stage";

export type View = "lihat" | "jalan";
export type RoomOptions = {
  labels: Map<StationKey, HTMLElement>;
  onOpen: (k: StationKey) => void;
  onNear?: (k: StationKey | null) => void;
  onHover?: (k: StationKey | null) => void;
  onFail?: () => void;
  onReady?: () => void;
  /** Pratinjau di Beranda: berputar pelan dan tidak menangkap gulir halaman. */
  preview?: boolean;
};
type Spot = { p: [number, number, number]; ry: number; label: [number, number, number]; stand: [number, number]; hit?: [number, number, number] };

/** Denah: dapur di kiri, meja layan di depan, teras jalan di kanan. */
const SPOT: Record<StationKey, Spot> = {
  fournee: { p: [-5.9, 0, -4.95], ry: 0, label: [-5.9, 3.7, -4.6], stand: [-5.9, -3.3] },
  garde: { p: [-2.95, 0, -5.62], ry: 0, label: [-2.95, 3.05, -5.4], stand: [-2.95, -4.3] },
  brigade: { p: [-0.35, 0, -5.88], ry: 0, label: [0.15, 2.95, -5.8], stand: [0.2, -4.6] },
  bonjour: { p: [-7.82, 2.75, -1.75], ry: Math.PI / 2, label: [-7.7, 3.85, -1.75], stand: [-6.7, -1.9] },
  atur: { p: [-7.84, 2.1, 2.7], ry: Math.PI / 2, label: [-7.7, 2.95, 2.7], stand: [-6.8, 2.7] },
  prix: { p: [-5.75, 0, 0.35], ry: 0.12, label: [-5.75, 2.35, 0.35], stand: [-5.7, 1.6] },
  comptoir: { p: [-3.1, 0, 2.5], ry: 0, label: [-3.1, 2.3, 2.5], stand: [-3.1, 3.7] },
  caisse: { p: [-0.95, 0, 2.5], ry: 0, label: [-0.95, 2.6, 2.5], stand: [-0.95, 3.7] },
  vitrine: { p: [1.65, 0, 2.5], ry: 0, label: [1.75, 2.3, 2.5], stand: [1.65, 3.75] },
  enseigne: { p: [6.35, 0, -5.8], ry: 0, label: [6.35, 3.35, -5.3], stand: [6.2, -4.5] },
  sisa: { p: [5.35, 0, -1.05], ry: 0.3, label: [5.35, 1.75, -1.05], stand: [5.5, 0.2] },
};
const BLOCKS: [number, number, number, number][] = [
  [-5.9, -4.95, 3.1, 1.7], [-2.95, -5.62, 2.7, 0.8], [-0.95, 2.5, 1.7, 1.0], [-3.1, 2.5, 2.4, 1.0], [1.65, 2.5, 3.2, 1.1], [-5.75, 0.35, 2.0, 1.1],
  [-2.3, -1.5, 2.1, 1.15], [6.35, -5.7, 2.8, 0.7], [5.35, -1.05, 1.5, 1.1], [6.55, 3.1, 1.0, 1.0], [3.62, -5.4, 0.4, 1.2], [1.95, -3.0, 0.9, 0.8], [7.75, 0.9, 0.6, 0.6],
];
const FRONT = 5, BACK = -6, LEFT = -8, RIGHT = 8.4, EDGE = 3.6;

export function createRoom(host: HTMLElement, o: RoomOptions) {
  const labels = o.labels;
  let view: View = "lihat";
  let focus: StationKey | null = null;
  let inset = 0;
  let near: StationKey | null = null;
  let hover: StationKey | null = null;
  let night = 0, nightTo = 0;
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };

  const st = createStage(host, { fov: 28, shadow: 11, onFail: o.onFail, tick });
  const { scene, camera, sun, hemi, renderer } = st;
  sun.position.set(-7, 14, 9);
  sun.target.position.set(0, 0, -0.5);
  // Pengisi dari kanan supaya dinding kiri tidak kusam. Tanpa bayangan.
  const fill = new THREE.DirectionalLight("#ffffff", 1.15);
  fill.position.set(12, 6, 4);
  scene.add(fill);

  /* ---------- Bangunan ---------- */
  const checker = paint(128, 128, (c) => {
    c.fillStyle = "#fbfaf5";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#c4d4f6";
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    c.strokeStyle = "rgba(120,140,190,.25)";
    c.lineWidth = 1.5;
    for (const p of [0, 64, 128]) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 128); c.moveTo(0, p); c.lineTo(128, p); c.stroke(); }
  }, [(EDGE - LEFT) / 1.5, (FRONT - BACK) / 1.5]);
  const paving = paint(256, 256, (c) => {
    c.fillStyle = "#d9dcea";
    c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
      c.fillStyle = ["#e9ebf4", "#e2e5f1", "#eeeff6", "#dfe3f0"][(x * 3 + y * 5 + 8) % 4];
      c.fillRect(x * 128 + (y % 2 ? 64 : 0) + 3, y * 64 + 3, 122, 58);
    }
  }, [(RIGHT - EDGE) / 2.4, (FRONT - BACK) / 2.4]);
  const tile = paint(128, 128, (c) => {
    c.fillStyle = "#d8e0f2";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#ffffff";
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) c.fillRect(x * 64 + (y % 2 ? 32 : 0) + 1.5, y * 32 + 1.5, 61, 29);
  }, [1, 1]);
  const flat = (w: number, d: number, t: THREE.Texture, x: number, z: number) => {
    const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }), [x, 0, z], [-Math.PI / 2, 0, 0]);
    m.castShadow = false;
    return m;
  };
  const wallMat = solid("#ffe7a6", 0.9), cap = solid(C.bleu, 0.5), facade = solid("#dbe6fc", 0.85);
  const H = 4.1, midX = (LEFT + EDGE) / 2, wIn = EDGE - LEFT, D = FRONT - BACK, midZ = (FRONT + BACK) / 2;
  const tiled = (w: number) => {
    const t = tile.clone();
    t.repeat.set(w / 0.9, 1.35 / 0.9);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 });
  };
  const shell = group(
    box(RIGHT - LEFT + 0.5, 0.42, D + 0.5, solid("#b9c9ef", 0.8), [(LEFT + RIGHT) / 2, -0.24, midZ], [0, 0, 0], 0.12),
    box(RIGHT - LEFT + 0.9, 0.12, D + 0.9, cap, [(LEFT + RIGHT) / 2, -0.5, midZ], [0, 0, 0], 0.05),
    box(wIn, H, 0.24, wallMat, [midX, H / 2, BACK - 0.12], [0, 0, 0], 0),
    box(0.24, H, D + 0.24, wallMat, [LEFT - 0.12, H / 2, midZ - 0.12], [0, 0, 0], 0),
    box(RIGHT - EDGE, H, 0.24, facade, [(EDGE + RIGHT) / 2, H / 2, BACK - 0.12], [0, 0, 0], 0),
    box(RIGHT - LEFT + 0.46, 0.16, 0.42, cap, [(LEFT + RIGHT) / 2, H + 0.06, BACK - 0.12], [0, 0, 0], 0.03),
    box(0.42, 0.16, D + 0.3, cap, [LEFT - 0.12, H + 0.06, midZ], [0, 0, 0], 0.03),
    box(wIn, 0.09, 0.06, cap, [midX, 1.4, BACK + 0.03], [0, 0, 0], 0.01),
    box(0.06, 0.09, D, cap, [LEFT + 0.03, 1.4, midZ], [0, 0, 0], 0.01),
    // Sekat antara toko dan jalan.
    box(0.26, H, 1.0, facade, [EDGE, H / 2, BACK + 0.5], [0, 0, 0], 0), box(0.42, 0.16, 1.1, cap, [EDGE, H + 0.06, BACK + 0.5], [0, 0, 0], 0.03),
    box(0.3, 0.07, D - 1, solid("#aebfe8", 0.7), [EDGE, 0.03, midZ + 0.5], [0, 0, 0], 0.02),
  );
  const wt1 = mesh(new THREE.PlaneGeometry(wIn, 1.35), tiled(wIn), [midX, 0.68, BACK + 0.012]);
  const wt2 = mesh(new THREE.PlaneGeometry(D, 1.35), tiled(D), [LEFT + 0.012, 0.68, midZ], [0, Math.PI / 2, 0]);
  // Pintu toko, jendela dapur, dan cerobong.
  const door = group(box(1.12, 2.5, 0.1, solid(C.bleu, 0.45), [0, 1.25, 0]), box(0.76, 1.35, 0.03, solid("#e9f1ff", 0.12), [0, 1.62, 0.05], [0, 0, 0], 0.02), box(0.76, 0.5, 0.03, solid("#4a69cb", 0.45), [0, 0.5, 0.05], [0, 0, 0], 0.02), box(0.04, 1.35, 0.04, solid(C.bleu, 0.45), [0, 1.62, 0.06], [0, 0, 0], 0), box(0.76, 0.04, 0.04, solid(C.bleu, 0.45), [0, 1.62, 0.06], [0, 0, 0], 0), rod(0.035, 0.035, 0.3, solid(C.kuningan, 0.3, { metalness: 0.7 }), [0.44, 1.15, 0.11]), box(1.4, 0.12, 0.5, solid("#c9cfe2", 0.8), [0, 0.05, 0.25]));
  const pane = solid("#d5e6ff", 0.2, { emissive: "#bcd6ff", emissiveIntensity: 0.35 });
  const win = group(box(1.9, 1.35, 0.06, pane, [0, 0, 0], [0, 0, 0], 0));
  for (const x of [-0.98, 0, 0.98]) win.add(box(0.09, 1.5, 0.14, solid(C.putih, 0.5), [x, 0, 0.02]));
  for (const y of [-0.72, 0, 0.72]) win.add(box(2.04, 0.09, 0.14, solid(C.putih, 0.5), [0, y, 0.02]));
  win.add(box(2.2, 0.07, 0.3, solid(C.kayu, 0.6), [0, -0.79, 0.12]));
  // Rak pendingin dengan loyang.
  const rack = group();
  for (const x of [-0.36, 0.36]) for (const z of [-0.28, 0.28]) rack.add(rod(0.022, 0.022, 1.7, solid("#97a3c4", 0.35, { metalness: 0.6 }), [x, 0.9, z], [0, 0, 0], 8));
  (["croissant", "sobek", "kukis", "pain", "donat"] as const).forEach((k, i) => {
    const y = 0.3 + i * 0.31;
    rack.add(box(0.76, 0.025, 0.6, solid("#aeb8d3", 0.35, { metalness: 0.6 }), [0, y, 0], [0, 0, 0], 0));
    for (let n = 0; n < 4; n++) rack.add(bread(k, [-0.18 + (n % 2) * 0.36, y + 0.015, -0.13 + Math.floor(n / 2) * 0.27], n, 0.115));
  });
  scene.add(
    bake(shell), flat(wIn, D, checker, midX, midZ), flat(RIGHT - EDGE, D, paving, (EDGE + RIGHT) / 2, midZ), wt1, wt2,
    bake(put(group(put(door, [4.4, 0, BACK + 0.05]), put(win, [LEFT + 0.04, 2.45, -4.35], Math.PI / 2), put(makeAwning(1.5, 0.5, 0.26, 6, C.rose, C.putih), [4.4, 2.95, BACK + 0.05]), put(rack, [1.95, 0, -3.0], -0.3)))),
    put(makeBistro(), [6.55, 0, 3.1], 0.3), put(makePlant("zaitun"), [7.75, 0, 0.9]), put(makePlant(), [4.85, 0, -4.95], 0, 0.95), put(makePlant(), [8.0, 0, -4.95], 0, 0.95), put(makePlant(), [-7.45, 0, 4.4], 0, 1.15), put(makePlant("zaitun"), [-7.4, 0, -3.1], 0, 0.8),
  );
  const lamps = [-3.1, -0.95, 1.65].map((x, i) => put(makeLamp(i === 1 ? C.mentega : C.bleu), [x, 3.2, 2.45]));
  const rail = rod(0.02, 0.02, 6.4, solid(C.besi, 0.5), [-0.7, 4.4, 2.45], [0, 0, Math.PI / 2], 8);
  scene.add(...lamps, rail);
  const lampLight = new THREE.PointLight("#ffcf7d", 0, 9, 1.4);
  lampLight.position.set(-0.7, 3, 3.1);
  const fire = new THREE.PointLight("#ff8a3c", 5, 5, 1.6);
  fire.position.set(-5.9, 1.4, -3.7);
  const street = new THREE.PointLight("#ffcf7d", 0, 9, 1.4);
  street.position.set(6.2, 2.6, -3.6);
  scene.add(lampLight, fire, street);

  /* ---------- Fitur ---------- */
  const nodes = new Map<StationKey, THREE.Group>();
  const hits: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const s of STATIONS) {
    const sp = SPOT[s.key];
    const g = put(new THREE.Group(), sp.p, sp.ry);
    const body = makeStation(s.key);
    g.add(body);
    const bb = new THREE.Box3().setFromObject(body);
    const c = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3()).addScalar(0.15);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(z.x, z.y, z.z), hitMat);
    hit.position.copy(c);
    hit.userData.key = s.key;
    g.add(hit);
    hits.push(hit);
    scene.add(g);
    nodes.set(s.key, g);
  }
  const ring = mesh(new THREE.RingGeometry(0.42, 0.52, 40), new THREE.MeshBasicMaterial({ color: C.mentega, transparent: true, opacity: 0.9, depthWrite: false }), [0, 0.02, 0], [-Math.PI / 2, 0, 0]);
  ring.receiveShadow = false;
  ring.visible = false;
  scene.add(ring);
  const kitchenTable = put(makeKneading(), [-2.3, 0, -1.5]);
  scene.add(kitchenTable);
  const bara = nodes.get("fournee")!.getObjectByName("bara") as THREE.Mesh;
  const neraca = nodes.get("prix")!.getObjectByName("neraca")!;
  const papan = nodes.get("enseigne")!.getObjectByName("papan")!;
  const jam = nodes.get("bonjour")!.getObjectByName("jam")!, menit = nodes.get("bonjour")!.getObjectByName("menit")!;
  const adonan = kitchenTable.getObjectByName("adonan")!;

  /* ---------- Tokoh ---------- */
  const baker = makePerson(LOOKS.baker), friend = makePerson(LOOKS.kawan), guest = makePerson(LOOKS.pembeli), guest2 = makePerson(LOOKS.pembeli2);
  for (const p of [baker, friend, guest, guest2]) p.root.scale.setScalar(1.18);
  put(friend.root, [-2.3, 0, -2.32], 0, 1.18);
  const me = { x: -5.1, z: 4.1, r: 0.5, v: 0 };
  put(baker.root, [me.x, 0, me.z], me.r, 1.18);
  const bird = makeSparrow();
  bird.root.scale.setScalar(0.72);
  const birdPos = new THREE.Vector3(6.2, 0.8, 3.1), birdTo = birdPos.clone();
  let birdMood = 0, birdClock = 0;
  const perches: [number, number, number][] = [[6.75, 0.79, 3.25], [2.75, 1.6, 2.5], [-0.95, 2.13, 2.33], [0.4, 0, 4.3], [-3.4, 0, 4.2], [5.4, 0.98, -0.95], [7.2, 0, 1.9], [-4.5, 0, 3.2]];
  scene.add(baker.root, friend.root, guest.root, guest2.root, bird.root);
  type Walk = { p: ReturnType<typeof makePerson>; path: [number, number, number, number][]; i: number; wait: number; x: number; z: number };
  // [x, z, arah saat berhenti, lama berhenti]
  const walkers: Walk[] = [
    { p: guest, path: [[1.5, 3.85, Math.PI, 5], [-0.9, 3.85, Math.PI, 4], [-0.9, 4.55, 0, 0], [4.6, 4.5, 0, 0], [7.5, 4.5, -1.2, 6], [7.6, 2.0, 0, 0], [4.7, 1.4, 0, 0], [4.7, 4.3, 0, 0]], i: 0, wait: 3, x: 1.5, z: 3.85 },
    { p: guest2, path: [[6.1, -3.9, Math.PI, 7], [4.4, -3.4, 0, 0], [4.4, 0.9, 0, 0], [5.5, 0.35, Math.PI, 6], [7.0, -0.2, 0, 0], [7.2, -3.6, 0, 0]], i: 0, wait: 2, x: 6.1, z: -3.9 },
  ];

  /* ---------- Kamera ---------- */
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enableDamping = true;
  ctl.dampingFactor = 0.09;
  ctl.minPolarAngle = 0.5;
  ctl.maxPolarAngle = 1.32;
  ctl.minAzimuthAngle = -0.35;
  ctl.maxAzimuthAngle = 1.15;
  ctl.screenSpacePanning = false;
  if (o.preview) {
    ctl.enableZoom = false;
    ctl.enablePan = false;
    renderer.domElement.style.touchAction = "pan-y";
  }
  const home = { t: new THREE.Vector3(0.1, 0.9, -0.6), dir: new THREE.Vector3(0.42, 0.74, 1).normalize(), d: 30 };
  const corners = [LEFT, RIGHT].flatMap((x) => [BACK, FRONT].flatMap((z) => [0, z === BACK || x === LEFT ? H + 0.4 : 0.4].map((y) => new THREE.Vector3(x, y, z))));
  const probe = new THREE.PerspectiveCamera();
  const v = new THREE.Vector3();
  /** Jarak terdekat yang masih memuat seluruh ruangan pada bentuk layar apa pun. */
  function fit() {
    const portrait = camera.aspect < 0.85;
    home.dir.set(portrait ? 0.62 : 0.34, portrait ? 0.95 : 0.72, 1).normalize();
    probe.copy(camera, false);
    let lo = 8, hi = 90;
    // Di HP ruangan boleh melewati tepi sedikit supaya bendanya tetap mudah diketuk. Di tablet harus utuh.
    const pad = o.preview ? 0.97 : portrait ? (st.size.w > 600 ? 1 : 1.28) : 0.94;
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2;
      probe.position.copy(home.t).addScaledVector(home.dir, d);
      probe.lookAt(home.t);
      probe.updateMatrixWorld();
      const ok = corners.every((c) => { v.copy(c).project(probe); return Math.abs(v.x) < pad && Math.abs(v.y) < (o.preview ? 0.82 : portrait ? 0.8 : 0.9); });
      if (ok) hi = d;
      else lo = d;
    }
    home.d = hi;
    ctl.minDistance = hi * 0.32;
    ctl.maxDistance = hi * 1.25;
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
    if (w <= 1) return;
    // Geseran ke atas memberi tempat untuk tombol di bawah layar.
    camera.setViewOffset(w, h, inset / 2, focus || o.preview ? 0 : Math.min(38, h * 0.05), w, h);
  }
  function aim() {
    if (!focus) return;
    const sp = SPOT[focus];
    const n = nodes.get(focus)!;
    const c = new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(Math.sin(sp.ry) * 1 + 0.32, 0.42, Math.cos(sp.ry) + 0.12).normalize();
    goalT.copy(c);
    goalP.copy(c).addScaledVector(dir, 8.2 / Math.min(1, Math.max(0.55, ((st.size.w - inset) / st.size.h) * 1.1)));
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
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const k = pick(ndcOf(renderer.domElement, e));
    if (k !== hover) {
      hover = k;
      renderer.domElement.style.cursor = k ? "pointer" : "grab";
      o.onHover?.(k);
    }
  };
  renderer.domElement.addEventListener("pointermove", move);
  const CODES: Record<string, string> = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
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
  const free = (x: number, z: number) => x > LEFT + 0.35 && x < RIGHT - 0.35 && z > BACK + 0.55 && z < FRONT - 0.3 && !BLOCKS.some(([bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + 0.24 && Math.abs(z - bz) < d / 2 + 0.24);

  /* ---------- Setiap bingkai ---------- */
  const fwd = new THREE.Vector3(), want = new THREE.Vector3();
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
    sun.intensity = 2.7 - 2.25 * night;
    sun.color.set("#fff0d2").lerp(new THREE.Color("#8fa8ff"), night);
    hemi.intensity = (st.low ? 0.9 : 0.55) - 0.3 * night;
    scene.environmentIntensity = (st.low ? 0.55 : 0.42) * (1 - 0.62 * night);
    fill.intensity = 1.15 - 0.95 * night;
    lampLight.intensity = 34 * night;
    street.intensity = 26 * night;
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
      const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
      if (w.wait > 0) {
        w.wait -= dt;
        w.p.root.rotation.y = turn(w.p.root.rotation.y, w.path[(w.i + w.path.length - 1) % w.path.length][2], 6, dt);
        animatePerson(w.p, t, 0);
      } else if (d < 0.06) {
        w.wait = stay;
        w.i = (w.i + 1) % w.path.length;
        if (stay) w.path[(w.i + w.path.length - 1) % w.path.length][2] = face;
      } else {
        const s = Math.min(d, 1.05 * dt);
        w.x += (dx / d) * s;
        w.z += (dz / d) * s;
        w.p.root.rotation.y = turn(w.p.root.rotation.y, Math.atan2(dx, dz), 8, dt);
        animatePerson(w.p, t, 0.75);
      }
      w.p.root.position.set(w.x, 0, w.z);
    }

    // Baker yang dikendalikan.
    let ix = 0, iy = 0;
    if (view === "jalan" && !focus) {
      ix = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0) + stick.x;
      iy = (keys.has("u") ? 1 : 0) - (keys.has("d") ? 1 : 0) + stick.y;
    }
    const L = Math.hypot(ix, iy);
    me.v = damp(me.v, L > 0.08 ? 1 : 0, 12, dt);
    if (L > 0.08) {
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      const k = (Math.min(1, L) / L) * 3.3 * dt;
      const vx = (fwd.x * iy - fwd.z * ix) * k, vz = (fwd.z * iy + fwd.x * ix) * k;
      if (free(me.x + vx, me.z)) me.x += vx;
      if (free(me.x, me.z + vz)) me.z += vz;
      me.r = turn(me.r, Math.atan2(vx, vz), 14, dt);
    }
    baker.root.position.set(me.x, 0, me.z);
    baker.root.rotation.y = me.r;
    animatePerson(baker, t, me.v);
    if (view !== "jalan") baker.armR.rotation.z = 0.24 + (t % 9 < 1.7 ? 2.2 + Math.sin(t * 12) * 0.25 : 0);

    let best: StationKey | null = null, bd = 1.35;
    if (view === "jalan" && !focus)
      for (const s of STATIONS) {
        const [x, z] = SPOT[s.key].stand;
        const d = Math.hypot(me.x - x, me.z - z);
        if (d < bd) {
          bd = d;
          best = s.key;
        }
      }
    if (best !== near) {
      near = best;
      o.onNear?.(near);
    }
    const hl = near ?? hover;
    ring.visible = view === "jalan" && !!near;
    if (near) {
      ring.position.set(SPOT[near].stand[0], 0.02, SPOT[near].stand[1]);
      ring.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    }
    for (const [k, n] of nodes) {
      const s = damp(n.scale.x, k === hl ? 1.045 : 1, 14, dt);
      n.scale.setScalar(s);
    }

    // Miette terbang antar tempat hinggap, atau mengikuti baker saat berjalan.
    birdClock -= dt;
    if (birdClock <= 0) {
      if (view === "jalan" && Math.random() < 0.7) birdTo.set(me.x + (Math.random() - 0.5) * 1.6, 0, me.z + 0.9 + Math.random() * 0.4);
      else birdTo.set(...perches[Math.floor(Math.random() * perches.length)]);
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

    // Kamera.
    if (view === "jalan" && !focus) {
      want.set(me.x, 1.0, me.z);
      ctl.target.lerp(want, 1 - Math.exp(-6 * dt));
      const portrait = camera.aspect < 0.85;
      want.add(v.set(1.9, portrait ? 7.4 : 5.6, portrait ? 10.5 : 8.6));
      camera.position.lerp(want, 1 - Math.exp(-4 * dt));
      camera.lookAt(ctl.target);
    } else if (glide > 0) {
      const k = 1 - Math.exp(-4.6 * dt);
      ctl.target.lerp(goalT, k);
      camera.position.lerp(goalP, k);
      camera.lookAt(ctl.target);
      if (camera.position.distanceTo(goalP) < 0.02) glide = 0;
    } else if (!focus) {
      if (o.preview) {
        if (!hover) camera.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.cos(t * 0.16) * 0.045 * dt);
      }
      ctl.target.x = THREE.MathUtils.clamp(ctl.target.x, -7, 7);
      ctl.target.z = THREE.MathUtils.clamp(ctl.target.z, -5, 5);
      ctl.target.y = THREE.MathUtils.clamp(ctl.target.y, 0, 2.5);
      ctl.update(dt);
    }
    if ((labelAt += dt) > 0.012) {
      labelAt = 0;
      placeLabels();
    }
  }

  const order = STATIONS.map((s) => s.key);
  /** Geseran label bila bertumpuk, dalam kelipatan ukurannya. Diurutkan dari yang paling dekat dengan bendanya. */
  const SHIFT = [[0, 0], [0, -0.6], [0, 0.6], [0.3, 0.6], [-0.3, 0.6], [0, -1.15], [0, 1.15], [0.35, 1.15], [-0.35, 1.15], [0.45, -0.8], [-0.45, -0.8], [0, 1.7], [0.45, 1.7], [-0.45, 1.7]];
  function placeLabels() {
    const { w, h } = st.size;
    camera.updateMatrixWorld();
    const used: [number, number, number, number][] = [];
    const rank = (k: StationKey) => (k === near || k === hover ? 0 : labels.get(k)?.dataset.ramai ? 1 : 2);
    for (const k of [...order].sort((a, b) => rank(a) - rank(b))) {
      const el = labels.get(k);
      if (!el) continue;
      v.set(...SPOT[k].label).project(camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      const bw = el.offsetWidth, bh = el.offsetHeight;
      let show = !focus && v.z < 1 && x > 10 && x < w - 10 && y > 40 && y < h - 10;
      const clampX = (n: number) => Math.min(w - bw / 2 - 8, Math.max(bw / 2 + 8, n));
      let cx = clampX(x);
      if (view === "jalan" && k !== near) show = false;
      let yy = y;
      if (show) {
        // Bila bertumpuk, coba geser sedikit sebelum menyerah.
        const free = SHIFT.find(([dx, dy]) => {
          const nx = clampX(x + dx * bw), ny = y + dy * bh;
          return !used.some(([ux, uy, uw, uh]) => Math.abs(ux - nx) < (uw + bw) / 2 + 4 && Math.abs(uy - ny) < (uh + bh) / 2 + 3);
        });
        if (!free) show = false;
        else {
          cx = clampX(x + free[0] * bw);
          yy = y + free[1] * bh;
        }
      }
      if (show) used.push([cx, yy, bw, bh]);
      el.style.transform = `translate3d(${cx - bw / 2}px, ${yy - bh}px, 0)`;
      el.style.opacity = show ? "1" : "0";
      el.style.pointerEvents = show ? "auto" : "none";
    }
  }

  return {
    setView(m: View) {
      if (view === m) return;
      view = m;
      keys.clear();
      stick.x = stick.y = 0;
      ctl.enabled = m === "lihat";
      if (m === "lihat") goHome();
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
      ctl.dispose();
      st.dispose();
    },
  };
}
export type Room = ReturnType<typeof createRoom>;
