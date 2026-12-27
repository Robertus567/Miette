import * as THREE from "three";
import { bake, box, group, lathe, live, mesh, orb, paint, painted, put, rod, solid, wire } from "./kit";
import { C } from "./props";

export type Person = { root: THREE.Group; body: THREE.Object3D; head: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; eyes: THREE.Object3D };
export type Outfit = { skin: string; hair: string; bun?: boolean; scarf: string; apron: string; stripe: string; hat: "toque" | "beret" | "none"; cloth?: string };
export const LOOKS: Record<"baker" | "kawan" | "pembeli" | "pembeli2", Outfit> = {
  baker: { skin: "#e8b184", hair: "#3a2420", bun: true, scarf: "#d6335c", apron: "#2f4fb5", stripe: "#2f4fb5", hat: "toque" },
  kawan: { skin: "#c98a5c", hair: "#241a1c", scarf: "#ffd56b", apron: "#ffffff", stripe: "#d6335c", hat: "toque" },
  pembeli: { skin: "#f0c29a", hair: "#5b3422", bun: true, scarf: "#6fa35c", apron: "", stripe: "", hat: "beret", cloth: "#f2b9c6" },
  pembeli2: { skin: "#b97d52", hair: "#1f1a22", scarf: "", apron: "", stripe: "", hat: "none", cloth: "#7fa7dc" },
};

/** Orang bertubuh 3,5 kepala: cukup lucu untuk ruang mini, tetap punya bahu, tangan, dan lutut. */
export function makePerson(o: Outfit): Person {
  const skin = solid(o.skin, 0.65);
  const hair = solid(o.hair, 0.7);
  const shirt = o.cloth
    ? solid(o.cloth, 0.8)
    : painted(paint(16, 128, (c) => { c.fillStyle = "#fdfcf8"; c.fillRect(0, 0, 16, 128); c.fillStyle = o.stripe; for (let i = 0; i < 8; i++) c.fillRect(0, i * 16 + 5, 16, 5.5); }), 0.85);
  const pants = solid(o.cloth ? "#3c4468" : "#33406e", 0.8);
  const root = new THREE.Group();

  const torso = group(lathe([[0, 0], [0.2, 0.01], [0.225, 0.08], [0.213, 0.24], [0.198, 0.36], [0.165, 0.43], [0.07, 0.49], [0, 0.49]], shirt, [0, 0, 0], 28));
  torso.children[0].scale.z = 0.82;
  if (o.apron) {
    const ap = solid(o.apron, 0.85);
    // Celemek mengikuti lengkung badan depan.
    const skirt = mesh(new THREE.CylinderGeometry(0.218, 0.275, 0.42, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84), solid(o.apron, 0.85, { side: THREE.DoubleSide }), [0, 0.0, 0], [0, 0, 0], [1.03, 1, 0.9]);
    const bib = mesh(new THREE.CylinderGeometry(0.2, 0.226, 0.24, 20, 1, true, -Math.PI * 0.24, Math.PI * 0.48), solid(o.apron, 0.85, { side: THREE.DoubleSide }), [0, 0.28, 0], [0, 0, 0], [1.03, 1, 0.88]);
    torso.add(skirt, bib, mesh(new THREE.TorusGeometry(0.226, 0.016, 8, 32), ap, [0, 0.18, 0], [Math.PI / 2, 0, 0], [1.02, 0.86, 1]));
    torso.add(box(0.17, 0.1, 0.012, solid(o.apron === "#ffffff" ? "#e6ecfa" : "#4a69cb", 0.85), [0, 0.02, 0.236], [0.06, 0, 0], 0.005));
    for (const s of [-1, 1]) torso.add(orb(0.055, ap, [s * 0.055, 0.19, -0.2], [1.2, 0.75, 0.5], 12));
  }
  if (o.scarf) torso.add(mesh(new THREE.TorusGeometry(0.095, 0.034, 10, 24), solid(o.scarf, 0.7), [0, 0.475, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.ConeGeometry(0.05, 0.12, 4), solid(o.scarf, 0.7), [0.03, 0.42, 0.13], [0.3, 0.4, Math.PI - 0.25]), mesh(new THREE.ConeGeometry(0.045, 0.1, 4), solid(o.scarf, 0.7), [-0.035, 0.42, 0.13], [0.3, 0.4, Math.PI + 0.35]));

  const skull = group(orb(0.215, skin, [0, 0, 0], [1, 1.02, 0.96], 28), orb(0.03, skin, [0, -0.02, 0.208], [1, 0.85, 0.9], 12));
  for (const s of [-1, 1]) {
    skull.add(orb(0.042, skin, [s * 0.208, -0.01, 0], [0.6, 1, 0.8], 12));
    skull.add(orb(0.034, solid("#ee8f86", 0.9, { transparent: true, opacity: 0.6 }), [s * 0.118, -0.062, 0.166], [1.15, 0.72, 0.35], 12));
    skull.add(wire([[s * 0.1, 0.082, 0.185], [s * 0.075, 0.094, 0.193], [s * 0.05, 0.088, 0.2]], 0.0075, hair, 6));
  }
  skull.add(wire([[-0.034, -0.078, 0.193], [0, -0.092, 0.194], [0.034, -0.078, 0.193]], 0.0065, solid("#9c3b3b", 0.8), 8));
  // Rambut: tempurung belakang, poni samping, dan sanggul.
  const cap = mesh(new THREE.SphereGeometry(0.228, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, [0, 0.012, -0.018], [-0.42, 0, 0]);
  // Poni menyamping: satu sapuan lebar, bukan gumpalan.
  skull.add(cap, mesh(new THREE.SphereGeometry(0.222, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), hair, [0.012, 0.012, 0.0], [0.52, 0, 0.3]));
  for (const s of [-1, 1]) skull.add(orb(0.07, hair, [s * 0.182, 0.035, 0.055], [0.42, 1.3, 0.85], 14));
  if (o.bun) skull.add(orb(0.1, hair, [0, 0.02, -0.25], 1, 16), mesh(new THREE.TorusGeometry(0.062, 0.018, 8, 18), solid(o.scarf || C.rose, 0.6), [0, 0.02, -0.19]));
  if (o.hat === "toque") {
    const w = solid("#ffffff", 0.85);
    skull.add(rod(0.178, 0.186, 0.11, w, [0, 0.2, -0.015], [-0.08, 0, 0], 28));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; skull.add(orb(0.105, w, [Math.cos(a) * 0.115, 0.325 + (i % 2) * 0.012, -0.03 + Math.sin(a) * 0.115], [1, 0.95, 1], 14)); }
    skull.add(orb(0.15, w, [0, 0.36, -0.03], [1.1, 0.7, 1.1], 18), rod(0.189, 0.19, 0.026, solid(o.stripe || C.bleu, 0.8), [0, 0.158, -0.013], [-0.08, 0, 0], 28));
  }
  if (o.hat === "beret") skull.add(orb(0.235, solid(C.rose, 0.85), [0.03, 0.175, -0.03], [1.08, 0.36, 1.05], 24), rod(0.012, 0.012, 0.05, solid(C.rose, 0.85), [0.04, 0.27, -0.03], [0, 0, -0.2], 8));
  const eyes = new THREE.Group();
  for (const s of [-1, 1]) eyes.add(orb(0.0235, solid("#22203a", 0.25), [s * 0.076, 0.018, 0.196], [0.9, 1.25, 0.5], 14), orb(0.0075, solid("#ffffff", 0.2), [s * 0.076 + 0.007, 0.03, 0.209], 1, 8));
  const head = group(bake(skull), eyes);

  const limb = (len: number, r1: number, r2: number, m: THREE.Material, bend = 0) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -len * 0.5, bend), new THREE.Vector3(0, -len, bend * 1.6)]), 10, (r1 + r2) / 2, 12), m);
  const sleeve = o.cloth ? solid(o.cloth, 0.8) : solid("#fdfcf8", 0.85);
  const arm = (s: number) => {
    const g = group(orb(0.056, sleeve, [0, 0, 0], 1, 16), limb(0.19, 0.056, 0.056, sleeve, 0.004), ...(o.cloth ? [] : [-0.05, -0.105, -0.16].map((y) => rod(0.0575, 0.0575, 0.022, solid(o.stripe, 0.85), [0, y, 0.002], [0, 0, 0], 18))), limb(0.33, 0.04, 0.036, skin, 0.018), orb(0.049, skin, [0, -0.345, 0.03], [0.85, 1.1, 1], 14), orb(0.02, skin, [-s * 0.035, -0.33, 0.055], [0.8, 1.3, 0.8], 8));
    return g;
  };
  const leg = () => group(limb(0.3, 0.075, 0.068, pants), rod(0.062, 0.058, 0.05, solid("#ffffff", 0.8), [0, -0.315, 0], [0, 0, 0], 14), mesh(new THREE.CapsuleGeometry(0.066, 0.1, 5, 14), solid(o.cloth ? "#8a5a34" : "#c4762f", 0.55), [0, -0.365, 0.045], [Math.PI / 2, 0, 0], [1, 1, 0.8]));

  const body = new THREE.Group();
  body.position.y = 0.44;
  const wrap = (g: THREE.Group, x: number, y: number) => put(group(bake(g)), [x, y, 0]);
  const armL = wrap(arm(-1), -0.196, 0.385), armR = wrap(arm(1), 0.196, 0.385);
  const legL = wrap(leg(), -0.088, 0.43), legR = wrap(leg(), 0.088, 0.43);
  armL.rotation.z = -0.24;
  armR.rotation.z = 0.24;
  head.position.y = 0.68;
  body.add(bake(torso), head, armL, armR);
  root.add(body, legL, legR);
  return { root, body, head, armL, armR, legL, legR, eyes };
}

/** Ayunan langkah. `speed` 0 = diam (bernapas), 1 = berjalan. */
export function animatePerson(p: Person, t: number, speed: number) {
  const s = Math.sin(t * 9) * 0.62 * speed;
  p.legL.rotation.x = s;
  p.legR.rotation.x = -s;
  p.armL.rotation.x = -s * 0.8;
  p.armR.rotation.x = s * 0.8;
  p.body.position.y = 0.44 + Math.abs(Math.cos(t * 9)) * 0.03 * speed + Math.sin(t * 2.1) * 0.006 * (1 - speed);
  p.head.rotation.z = Math.sin(t * 1.3) * 0.03;
  p.eyes.scale.y = t % 3.7 < 0.13 ? 0.12 : 1;
}

export type Bird = { root: THREE.Group; body: THREE.Object3D; head: THREE.Object3D; wingL: THREE.Object3D; wingR: THREE.Object3D; tail: THREE.Object3D; eyes: THREE.Object3D };
/** Miette, burung gereja berbaret biru yang memungut remah. */
export function makeSparrow(): Bird {
  const top = solid("#c88545", 0.85), wing = solid("#9c5c2c", 0.85), belly = solid("#fbe8c6", 0.9), tip = solid("#6d3c1c", 0.85), leg = solid("#e58c3c", 0.6);
  const torso = group(orb(0.3, top, [0, 0, 0], [0.92, 0.88, 1.12], 28), orb(0.29, belly, [0, -0.012, 0.085], [0.86, 0.9, 0.97], 28));
  const headG = group(orb(0.215, top, [0, 0, 0], [1, 0.96, 1], 26), orb(0.12, belly, [-0.095, -0.05, 0.095], [1, 0.9, 0.88], 18), orb(0.12, belly, [0.095, -0.05, 0.095], [1, 0.9, 0.88], 18), orb(0.1, belly, [0, -0.09, 0.1], [1.3, 0.9, 0.9], 18), orb(0.045, solid("#5d3320", 0.85), [0, -0.095, 0.17], [1.15, 0.8, 0.6], 14));
  for (const s of [-1, 1]) headG.add(orb(0.042, solid("#f2a08e", 0.9), [s * 0.138, -0.052, 0.155], [1, 0.75, 0.45], 12));
  headG.add(mesh(new THREE.ConeGeometry(0.052, 0.125, 14), solid("#f0953f", 0.45), [0, -0.022, 0.262], [Math.PI / 2, 0, 0], [1, 1, 0.8]));
  // Baret biru miring dengan pita putih.
  const hat = group(orb(0.2, solid(C.bleu, 0.85), [0, 0.035, 0], [1.1, 0.4, 1.08], 24), rod(0.158, 0.165, 0.045, solid("#ffffff", 0.8), [0, -0.018, 0], [0, 0, 0], 24), rod(0.012, 0.012, 0.055, solid(C.bleu, 0.85), [0.01, 0.125, 0], [0, 0, -0.25], 8));
  hat.position.set(0.045, 0.165, -0.035);
  hat.rotation.set(-0.2, 0, -0.3);
  headG.add(hat);
  const eyes = new THREE.Group();
  for (const s of [-1, 1]) eyes.add(orb(0.034, solid("#1d1b30", 0.18), [s * 0.093, 0.022, 0.182], [0.85, 1.1, 0.6], 14), orb(0.011, solid("#ffffff", 0.2), [s * 0.093 + 0.01, 0.039, 0.202], 1, 8));
  const head = put(group(bake(headG), eyes), [0, 0.32, 0.14]);
  const mkWing = (s: number) => {
    const g = group(orb(0.18, wing, [0, -0.06, -0.06], [0.28, 0.78, 1.25], 20));
    for (let i = 0; i < 3; i++) g.add(orb(0.1, i ? tip : solid("#f7ead2", 0.9), [s * 0.02, -0.09 - i * 0.022, -0.13 - i * 0.07], [0.26, 0.34, 1.15], 12));
    return put(group(bake(g)), [s * 0.262, 0.08, 0.02]);
  };
  const wingL = mkWing(-1), wingR = mkWing(1);
  const tail = put(group(bake(group(box(0.13, 0.035, 0.3, tip, [0, 0, -0.14], [0, 0, 0], 0.017), box(0.1, 0.03, 0.26, wing, [-0.05, 0.02, -0.12], [0, 0.16, 0], 0.014), box(0.1, 0.03, 0.26, wing, [0.05, 0.02, -0.12], [0, -0.16, 0], 0.014)))), [0, 0.05, -0.28]);
  tail.rotation.x = 0.5;
  const body = put(group(bake(torso), head, wingL, wingR, tail), [0, 0.44, 0]);
  const legs = group();
  for (const s of [-1, 1]) {
    legs.add(rod(0.016, 0.016, 0.2, leg, [s * 0.09, 0.11, 0.02], [0, 0, 0], 8));
    for (const a of [-0.5, 0, 0.5]) legs.add(rod(0.012, 0.014, 0.1, leg, [s * 0.09 + Math.sin(a) * 0.045, 0.014, 0.02 + Math.cos(a) * 0.045], [Math.PI / 2, 0, -a], 6));
    legs.add(rod(0.012, 0.012, 0.06, leg, [s * 0.09, 0.014, -0.015], [Math.PI / 2, 0, 0], 6));
  }
  return { root: group(body, bake(legs)), body, head, wingL, wingR, tail, eyes };
}
/** peck 0..1: menunduk memungut remah. flap: kepak sayap saat terbang. */
export function animateBird(b: Bird, t: number, o: { peck?: number; flap?: number; hop?: number } = {}) {
  const peck = o.peck ?? 0, flap = o.flap ?? 0;
  b.body.rotation.x = peck * 0.78;
  b.head.rotation.x = peck * 0.42;
  b.head.rotation.y = peck ? 0 : Math.sin(t * 0.9) * 0.4;
  b.head.rotation.z = peck ? 0 : Math.sin(t * 1.4 + 1) * 0.1;
  b.tail.rotation.x = 0.5 + Math.sin(t * 5) * 0.09 - peck * 0.3;
  const w = flap ? Math.sin(t * 34) * 0.9 * flap - 0.7 * flap : 0;
  b.wingL.rotation.z = w;
  b.wingR.rotation.z = -w;
  b.root.position.y = (o.hop ?? 0) + (flap ? Math.sin(t * 34) * 0.02 * flap : 0);
  b.eyes.scale.y = t % 4.1 < 0.12 ? 0.1 : 1;
}
