import * as THREE from "three";
import { bake, box, group, lathe, mesh, orb, paint, painted, put, rod, solid } from "./kit";
import { makeBread } from "./breads";
import { makeSparrow, animateBird } from "./characters";
import { createStage, damp, ndcOf, onTap } from "./stage";

const R = 2.15, TOP = 1.02;
/** Meja di halaman Tentang: remah yang jatuh dipatuk satu per satu, dan tiap patukan dihitung. */
export function createRemah(host: HTMLElement, o: { onEat: (eaten: number) => void; onReady?: () => void; onFail?: () => void }) {
  let aim = -0.25, turn = -0.25, drag: { x: number; a: number } | null = null, eaten = 0, rest = 0, peck = 0, ready = false;
  const st = createStage(host, { fov: 28, shadow: 3.6, tick, onFail: o.onFail });
  const { scene, camera, renderer } = st, el = renderer.domElement;
  el.style.touchAction = "pan-y";
  st.sun.position.set(-4, 8, 4.5);
  st.sun.target.position.set(0, 1, 0);
  const wood = solid("#cf9a5f", 0.6), dark = solid("#a86f3d", 0.7), white = solid("#fdfcf8", 0.35, { clearcoat: 0.4 }), blue = solid("#2f4fb5", 0.5);
  const cloth = paint(512, 512, (c) => { c.fillStyle = "#fdfcf8"; c.fillRect(0, 0, 512, 512); c.fillStyle = "rgba(47,79,181,.32)"; for (let i = 0; i < 8; i++) { c.fillRect(i * 64, 0, 32, 512); c.fillRect(0, i * 64, 512, 32); } });
  const table = group(
    rod(R, R, 0.12, wood, [0, TOP - 0.06, 0], [0, 0, 0], 72), rod(R - 0.08, R - 0.2, 0.08, dark, [0, TOP - 0.16, 0], [0, 0, 0], 64), rod(0.14, 0.2, 0.75, dark, [0, 0.5, 0], [0, 0, 0], 24), rod(0.85, 0.95, 0.09, dark, [0, 0.06, 0], [0, 0, 0], 40),
    mesh(new THREE.BoxGeometry(2.5, 0.012, 2.5), painted(cloth, 0.9), [0, TOP + 0.007, 0], [0, 0.5, 0]),
    box(1.3, 0.07, 0.86, dark, [-0.62, TOP + 0.05, -0.72], [0, 0.32, 0], 0.035),
    put(lathe([[0.001, 0], [0.15, 0], [0.2, 0.05], [0.23, 0.3], [0.2, 0.3], [0.17, 0.06], [0.001, 0.04]], white), [1.18, TOP + 0.012, -0.72]), rod(0.195, 0.195, 0.01, solid("#7a4a26", 0.3), [1.18, TOP + 0.27, -0.72], [0, 0, 0], 32), rod(0.34, 0.26, 0.03, white, [1.18, TOP + 0.022, -0.72], [0, 0, 0], 40),
  );
  const ear = mesh(new THREE.TorusGeometry(0.09, 0.022, 10, 24), white, [1.43, TOP + 0.17, -0.72]);
  table.add(ear, box(0.06, 0.05, 0.5, blue, [0.1, TOP + 0.11, -0.52], [0, 0.95, 0], 0.02), box(0.012, 0.075, 0.62, solid("#d8dde6", 0.25, { metalness: 0.7 }), [-0.33, TOP + 0.12, -0.23], [0, 0.95, 0.1], 0));
  for (const [k, w, x, z, r] of [["boule", 0.98, -0.72, -0.76, 0.4], ["croissant", 0.7, 0.42, -1.22, -0.5]] as const) {
    const b = makeBread(k), bb = new THREE.Box3().setFromObject(b), s = w / (bb.max.x - bb.min.x);
    table.add(put(b, [x, TOP + (k === "boule" ? 0.085 : 0.014) - bb.min.y * s, z], r, s));
  }
  scene.add(bake(table));

  const geo = new THREE.IcosahedronGeometry(0.05, 1);
  { const p = geo.getAttribute("position"); for (let i = 0; i < p.count; i++) { const n = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 133)); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * 0.75, p.getZ(i) * n); } geo.computeVertexNormals(); }
  const tones = ["#e8b566", "#d99746", "#f4d49a"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
  type Crumb = { m: THREE.Mesh; vy: number; vx: number; vz: number; land: boolean };
  const list: Crumb[] = [];
  const drop = (x: number, z: number, n: number, high = 1.1) => {
    for (let i = 0; i < n && list.length < 60; i++) {
      const m = new THREE.Mesh(geo, tones[i % 3]);
      m.castShadow = true;
      m.position.set(x, TOP + high * (0.7 + Math.random() * 0.5), z);
      m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      m.scale.setScalar(0.65 + Math.random() * 0.75);
      const a = Math.random() * 6.3, v = 0.15 + Math.random() * 0.55;
      scene.add(m);
      list.push({ m, vy: 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, land: false });
    }
  };
  drop(0.3, 0.5, 9, 0.3);

  const birds = [0, 1].map((i) => { const b = makeSparrow(); b.root.scale.setScalar(i ? 0.82 : 1); b.root.position.set(i ? 1.2 : -0.7, TOP, i ? 0.45 : 0.85); scene.add(b.root); return { b, face: i ? -0.6 : 0.5, step: 0, peck: 0, goal: null as Crumb | null, off: i * 1.7 }; });

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), hit = new THREE.Vector3();
  const offTap = onTap(el, (p) => { ray.setFromCamera(p, camera); if (!ray.ray.intersectPlane(plane, hit)) return; const l = Math.hypot(hit.x, hit.z), k = l > 1.6 ? 1.6 / l : 1; drop(hit.x * k, Math.max(-0.15, hit.z * k), 7); });
  const move = (e: PointerEvent) => { if (drag) aim = drag.a - (e.clientX - drag.x) * 0.005; else ndcOf(el, e); };
  const down = (e: PointerEvent) => { drag = { x: e.clientX, a: aim }; };
  const up = () => { drag = null; };
  el.style.cursor = "pointer";
  el.addEventListener("pointermove", move); el.addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  let dist = 9;
  st.onResize((w, h) => { const half = Math.tan((camera.fov * Math.PI) / 360); dist = Math.max(3.2 / 2 / half, 4.55 / 2 / (half * (w / h))) + 0.8; });

  function tick(t: number, dt: number) {
    turn = damp(turn, aim, 6, dt);
    camera.position.set(Math.sin(turn) * dist * 0.88, TOP + dist * 0.44, Math.cos(turn) * dist * 0.88);
    camera.lookAt(0, TOP + 0.12, 0);
    for (const c of list) if (!c.land) {
      c.vy -= 6 * dt;
      c.m.position.addScaledVector(new THREE.Vector3(c.vx, c.vy, c.vz), dt);
      if (c.m.position.y < TOP + 0.045) { c.m.position.y = TOP + 0.045; if (c.vy < -0.9) { c.vy *= -0.32; c.vx *= 0.6; c.vz *= 0.6; } else c.land = true; }
    }
    for (const u of birds) {
      const p = u.b.root.position;
      if (u.goal && !list.includes(u.goal)) u.goal = null;
      if (!u.goal && u.peck <= 0) u.goal = list.filter((c) => c.land && !birds.some((v) => v.goal === c)).sort((a, b) => a.m.position.distanceToSquared(p) - b.m.position.distanceToSquared(p))[0] ?? null;
      let hop = 0;
      if (u.goal && u.peck <= 0) {
        const g = u.goal.m.position, dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
        u.face += Math.atan2(Math.sin(want - u.face), Math.cos(want - u.face)) * Math.min(1, dt * 9);
        const reach = 0.5 * u.b.root.scale.x;
        if (d > reach + 0.03) { u.step += dt * 9; hop = Math.abs(Math.sin(u.step)) * 0.12; const s = Math.min(d - reach, dt * 1.25); p.x += (dx / d) * s; p.z += (dz / d) * s; }
        else if (d < reach - 0.12) { p.x -= (dx / (d || 1)) * dt * 0.8; p.z -= (dz / (d || 1)) * dt * 0.8; }
        else u.peck = 0.42;
      } else if (u.peck > 0) {
        const b4 = u.peck;
        u.peck -= dt;
        if (b4 > 0.2 && u.peck <= 0.2 && u.goal) { scene.remove(u.goal.m); list.splice(list.indexOf(u.goal), 1); u.goal = null; o.onEat(++eaten); }
      }
      peck = u.peck > 0 ? Math.sin((1 - u.peck / 0.42) * Math.PI) : 0;
      animateBird(u.b, t + u.off, { peck, hop });
      p.y = TOP + hop;
      u.b.root.rotation.y = u.face;
    }
    // Rotinya sendiri terus meremah, supaya meja tidak pernah kosong terlalu lama.
    if (!list.length && (rest += dt) > 2.2) { rest = 0; drop(Math.random() * 1.6 - 0.5, 0.3 + Math.random() * 0.8, 5, 0.6); }
    if (!ready) { ready = true; o.onReady?.(); }
  }
  return { drop: () => drop(Math.random() * 1.8 - 0.9, 0.2 + Math.random() * 1, 9), dispose: () => { offTap(); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); st.dispose(); } };
}
export type Remah = ReturnType<typeof createRemah>;
