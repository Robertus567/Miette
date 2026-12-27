import * as THREE from "three";
import type { ArtKey } from "@/lib/core/art";
import { bake, box, group, lathe, mesh, orb, paint, painted, put, rod, solid } from "./kit";
import { makeBread } from "./breads";
import { C, emblem, makeAwning, makePlant } from "./props";
import { LOOKS, animateBird, animatePerson, makePerson, makeSparrow } from "./characters";
import { createStage, damp, ndcOf, onTap } from "./stage";

const sized = (key: ArtKey, w: number) => {
  const b = makeBread(key);
  const s = new THREE.Box3().setFromObject(b), d = s.getSize(new THREE.Vector3());
  const k = w / Math.max(d.x, d.z);
  b.scale.setScalar(k);
  b.position.set(-((s.min.x + s.max.x) / 2) * k, -s.min.y * k, -((s.min.z + s.max.z) / 2) * k);
  return group(b);
};

/** Kios di beranda: roti di meja bisa dipilih, dan burung gereja melompat ke roti itu. */
export function createKios(host: HTMLElement, o: { keys: ArtKey[]; first: number; onPick: (i: number) => void; onReady?: () => void; onFail?: () => void }) {
  let sel = o.first, hover = -1, from = 0, jump = 1, aim = 0, turn = 0, drag: { x: number; a: number } | null = null;
  const st = createStage(host, { fov: 26, shadow: 4.6, tick, onFail: o.onFail });
  const { scene, camera, renderer } = st, el = renderer.domElement;
  el.style.touchAction = "pan-y";
  st.sun.position.set(-4.5, 8, 7);
  st.sun.target.position.set(0, 0.8, 0);
  scene.environmentIntensity = 0.5;

  const blue = solid(C.bleu, 0.55), deep = solid("#243e96", 0.6), white = solid("#fdfcf8", 0.6), marble = solid("#f6f4ef", 0.28, { clearcoat: 0.5 }), brass = solid("#d9a63a", 0.3, { metalness: 0.75 }), wood = solid(C.kayu, 0.65);
  const kiosk = group();
  // Lantai batu bundar.
  kiosk.add(rod(3.2, 3.27, 0.14, solid("#eef0f6", 0.9), [0, -0.07, 0.15], [0, 0, 0], 64), rod(2.98, 2.98, 0.02, solid("#dfe5f3", 0.95), [0, 0.01, 0.15], [0, 0, 0], 64));
  // Meja layan berpanel.
  kiosk.add(box(4.5, 0.98, 1.2, blue, [0, 0.53, 0], [0, 0, 0], 0.05), box(4.6, 0.12, 1.3, deep, [0, 0.08, 0], [0, 0, 0], 0.03), box(4.8, 0.1, 1.44, marble, [0, 1.07, 0.02], [0, 0, 0], 0.045), rod(0.018, 0.018, 4.4, brass, [0, 0.98, 0.64], [0, 0, Math.PI / 2], 8));
  for (let i = 0; i < 4; i++) kiosk.add(box(0.94, 0.62, 0.03, solid("#3a5cc6", 0.55), [-1.62 + i * 1.08, 0.55, 0.605], [0, 0, 0], 0.03), box(0.8, 0.48, 0.02, blue, [-1.62 + i * 1.08, 0.55, 0.618], [0, 0, 0], 0.02));
  // Dinding belakang dengan dua rak.
  kiosk.add(box(4.5, 3.1, 0.1, white, [0, 1.62, -1.32], [0, 0, 0], 0.03), box(4.5, 0.5, 0.12, solid("#dce6fb", 0.7), [0, 1.2, -1.31], [0, 0, 0], 0.02));
  for (const y of [1.72, 2.36]) kiosk.add(box(3.9, 0.07, 0.42, wood, [0, y, -1.06], [0, 0, 0], 0.02));
  for (const x of [-2.18, 2.18]) kiosk.add(box(0.14, 3.2, 0.14, blue, [x, 1.65, -1.24], [0, 0, 0], 0.03), box(0.12, 2.05, 0.12, blue, [x, 2.12, 0.42], [0, 0, 0], 0.03), box(0.1, 0.1, 1.7, blue, [x, 3.13, -0.4], [0, 0, 0], 0.02));
  kiosk.add(put(makeAwning(4.9, 1.05, 0.5, 11), [0, 3.42, 0.05]), box(4.7, 0.1, 1.45, deep, [0, 3.42, -0.62], [0, 0, 0], 0.03));
  // Papan nama.
  const sign = paint(1024, 200, (c) => { c.fillStyle = "#1b2550"; c.fillRect(0, 0, 1024, 200); c.strokeStyle = "#ffd56b"; c.lineWidth = 6; c.strokeRect(16, 16, 992, 168); c.fillStyle = "#fff3cf"; c.font = '104px "Yeseva One", Georgia, serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Miette", 512, 104); });
  kiosk.add(box(2.7, 0.52, 0.08, deep, [0, 3.78, -0.1], [-0.06, 0, 0], 0.03), mesh(new THREE.PlaneGeometry(2.6, 0.5), painted(sign), [0, 3.785, -0.054], [-0.06, 0, 0]));
  const shelf: [ArtKey, number, number, number, number][] = [["boule", -1.5, 1.76, 0.5, 0.2], ["boule", -0.95, 1.76, 0.46, 1.4], ["tawar", 0.98, 1.76, 0.46, 0.5], ["brioche", 1.52, 1.76, 0.48, 0], ["bolu", -1.45, 2.4, 0.46, 0], ["donat", 1.42, 2.4, 0.46, 0.4]];
  for (const [k, x, y, w, r] of shelf) kiosk.add(put(sized(k, w), [x, y, -1.04], r));
  // Keranjang baguette dan tanaman.
  const basket = group(lathe([[0.001, 0], [0.25, 0], [0.33, 0.55], [0.3, 0.55], [0.23, 0.04], [0.001, 0.04]], solid("#c98f55", 0.9)));
  for (let i = 0; i < 5; i++) { const b = sized("baguette", 1.15); b.rotation.set(0, i * 1.3, 1.32 + (i % 2) * 0.12, "YXZ"); b.position.set(Math.cos(i * 1.3) * 0.07, 0.62 + (i % 3) * 0.07, Math.sin(i * 1.3) * 0.07); basket.add(b); }
  kiosk.add(put(basket, [2.78, 0, 1.0], 0.4), put(makePlant("lavender"), [-2.78, 0, 0.95], 0, 0.82), put(makePlant("zaitun"), [-2.85, 0, -0.5], 0, 0.95));
  const em = put(emblem(0.36), [0, 0.56, 0.66]);
  kiosk.add(em);
  scene.add(bake(kiosk));

  const cook = makePerson(LOOKS.baker);
  const tall = new THREE.Box3().setFromObject(cook.root).getSize(new THREE.Vector3()).y;
  cook.root.scale.setScalar(2.18 / tall);
  cook.root.position.set(0.15, 0.36, -0.68);
  scene.add(cook.root);

  // Roti pilihan di atas dudukan putih, masing-masing dengan kartu harga kecil.
  const X = o.keys.map((_, i) => -1.72 + (i * 3.44) / Math.max(1, o.keys.length - 1));
  const items = o.keys.map((k, i) => {
    const stand = bake(group(lathe([[0.001, 0], [0.17, 0], [0.14, 0.03], [0.05, 0.06], [0.05, 0.12], [0.3, 0.15], [0.31, 0.18], [0.001, 0.18]], white)));
    const roti = bake(sized(k, k === "baguette" ? 0.78 : 0.58));
    const hit = mesh(new THREE.BoxGeometry(0.68, 0.72, 0.7), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.36, 0]);
    hit.castShadow = false;
    hit.userData.i = i;
    const spin = put(group(roti), [0, 0.18, 0]);
    const g = put(group(stand, spin, hit), [X[i], 1.12, 0.12]);
    scene.add(g);
    return { g, spin, hit, up: 0 };
  });

  const bird = makeSparrow();
  bird.root.scale.setScalar(0.52);
  scene.add(bird.root);
  const perch = (i: number) => X[i] + (i > o.keys.length / 2 - 0.5 ? -0.34 : 0.34);
  let bx = perch(sel);
  const crumbs = bake(group(...Array.from({ length: 9 }, (_, i) => orb(0.016 + (i % 3) * 0.006, solid("#e8b566", 0.9), [Math.sin(i * 2.4) * 0.12, 0.012, Math.cos(i * 2.4) * 0.08], 1, 6))));
  scene.add(crumbs);

  const ray = new THREE.Raycaster();
  const at = (p: THREE.Vector2) => { ray.setFromCamera(p, camera); return (ray.intersectObjects(items.map((x) => x.hit))[0]?.object.userData.i as number | undefined) ?? -1; };
  const pick = (i: number) => { if (i === sel || !items[i]) return; from = bx; sel = i; jump = 0; };
  const offTap = onTap(el, (p) => { const i = at(p); if (i >= 0) { pick(i); o.onPick(i); } });
  const move = (e: PointerEvent) => { if (drag) aim = THREE.MathUtils.clamp(drag.a - (e.clientX - drag.x) * 0.0042, -0.62, 0.62); else if (e.pointerType === "mouse") { hover = at(ndcOf(el, e)); el.style.cursor = hover >= 0 ? "pointer" : "grab"; } };
  const down = (e: PointerEvent) => { drag = { x: e.clientX, a: aim }; };
  const up = () => { drag = null; };
  el.addEventListener("pointermove", move); el.addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up);

  let dist = 12;
  st.onResize((w, h) => { const a = w / h, half = Math.tan((camera.fov * Math.PI) / 360); dist = Math.max(4.8 / 2 / half, 6.75 / 2 / (half * a)) + 0.5; });
  let ready = false;
  function tick(t: number, dt: number) {
    turn = damp(turn, aim, 6, dt);
    const a = turn + Math.sin(t * 0.32) * 0.05;
    camera.position.set(Math.sin(a) * dist, 2.75 + dist * 0.085, Math.cos(a) * dist);
    camera.lookAt(0, 1.88, 0);
    items.forEach((x, i) => {
      x.up = damp(x.up, i === sel ? 1 : i === hover ? 0.35 : 0, 8, dt);
      x.spin.position.y = 0.18 + x.up * 0.16;
      x.spin.scale.setScalar(1 + x.up * 0.2);
      x.spin.rotation.y = i === sel ? x.spin.rotation.y + dt * 0.8 : damp(x.spin.rotation.y % (Math.PI * 2), 0, 5, dt);
    });
    jump = Math.min(1, jump + dt / 0.75);
    const to = perch(sel), e = jump * jump * (3 - 2 * jump);
    bx = from ? THREE.MathUtils.lerp(from, to, e) : to;
    if (jump === 1) from = 0;
    const fly = Math.sin(Math.PI * jump);
    const beat = (t % 3.4) / 3.4, peck = jump === 1 && beat < 0.32 ? Math.abs(Math.sin((beat / 0.32) * Math.PI * 3)) : 0;
    animateBird(bird, t, { peck, flap: jump < 1 ? 1 : 0, hop: 0 });
    bird.root.position.set(bx, 1.12 + fly * 0.75, 0.5);
    bird.root.rotation.y = jump < 1 ? (to > bx ? 1.2 : -1.2) : to > X[sel] ? -0.55 : 0.55;
    crumbs.position.set(to + (to > X[sel] ? -0.13 : 0.13), 1.12, 0.63);
    crumbs.visible = jump === 1;
    animatePerson(cook, t, 0);
    cook.head.rotation.y = damp(cook.head.rotation.y, THREE.MathUtils.clamp((X[sel] - 0.15) * 0.32, -0.6, 0.6), 4, dt);
    if (!ready) { ready = true; o.onReady?.(); }
  }
  return { select: pick, dispose: () => { offTap(); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); st.dispose(); } };
}
export type Kios = ReturnType<typeof createKios>;
