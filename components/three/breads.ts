import * as THREE from "three";
import type { ArtKey } from "@/lib/core/art";
import { bake, crust, group, mesh, solid } from "./kit";

/**
 * Semua roti dibentuk dengan rumus, tanpa berkas model dari luar. Warna kerak ditulis per titik:
 * bagian yang menonjol lebih gelap karena lebih dekat ke panas, celahnya lebih pucat.
 */
type V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const col = (h: string) => new THREE.Color(h);
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
const fract = (n: number) => n - Math.floor(n);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Derau halus yang selalu sama untuk masukan yang sama. */
const noise = (x: number, y: number, z = 0) => Math.sin(x * 4.1 + y * 2.3 + 1.7 * Math.sin(z * 2.9)) * 0.5 + Math.sin(y * 5.3 - z * 3.1 + x * 1.3) * 0.3 + Math.sin(z * 7.1 + x * 6.3 - y * 4.7) * 0.2;

const CRUST = { pale: col("#f3c983"), light: col("#e5a04a"), gold: col("#cc7a2a"), brown: col("#a04f1b"), dark: col("#6b3110") };
const CREAM = "#fff6e2";
const CHOCO = "#4a2616";

/** Kerapatan titik. Diturunkan saat roti dibuat untuk ruang 3D yang berisi banyak benda. */
let detail = 1;

/** Permukaan dari fungsi (u, v) -> titik dan warna. */
function surface(nu: number, nv: number, f: (u: number, w: number) => { p: V; c: THREE.Color }, flip?: boolean) {
  nu = Math.max(6, Math.round(nu * detail));
  nv = Math.max(10, Math.round(nv * detail));
  const pos: number[] = [];
  const colr: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const { p, c } = f(i / nu, j / nv);
      pos.push(p.x, p.y, p.z);
      colr.push(c.r, c.g, c.b);
    }
  const w = nv + 1;
  if (flip === undefined) {
    // Arah muka dihitung dari volume bertanda, jadi badan roti tidak pernah terbalik dan tampak bolong.
    const P = (k: number) => v(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]), o = v(0, 0, 0);
    for (let k = 0; k < pos.length / 3; k++) o.add(P(k));
    o.divideScalar(pos.length / 3);
    let vol = 0;
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = i * w + j, A = P(a).sub(o), B = P(a + 1).sub(o), C = P(a + w).sub(o), D = P(a + w + 1).sub(o);
        vol += A.dot(B.clone().cross(C)) + B.dot(D.cross(C));
      }
    flip = vol < 0;
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * w + j;
      if (flip) idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      else idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Sambungan keliling dihaluskan agar tidak terlihat garis.
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i <= nu; i++) {
    const a = i * w;
    const b = a + nv;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** Badan roti menyusuri lintasan mendatar. a = 0..1 keliling, atas = 0.25. */
function sweep(path: (t: number) => V, radius: (t: number, a: number) => number, color: (t: number, a: number) => THREE.Color, nt = 90, na = 36, wide = 1, tall = 1) {
  return surface(nt, na, (t, a) => {
    const p = path(t);
    const q = path(Math.min(1, t + 0.004));
    const o = path(Math.max(0, t - 0.004));
    const T = q.clone().sub(o).normalize();
    const S = v(-T.z, 0, T.x);
    const ang = a * Math.PI * 2;
    const r = radius(t, a);
    const y = Math.sin(ang) * r * tall;
    return { p: p.clone().addScaledVector(S, Math.cos(ang) * r * wide).add(v(0, y < 0 ? y * 0.62 : y, 0)), c: color(t, a) };
  }, true);
}

function croissantGeo() {
  const laps = 3.6;
  const lap = (t: number, a: number) => {
    const u = Math.abs(t * 2 - 1);
    const s = u * laps + 0.16 * Math.sin(a * Math.PI * 2) * (t < 0.5 ? -1 : 1) + 0.12;
    return { k: Math.floor(s), f: fract(s), u };
  };
  return sweep(
    (t) => {
      const th = (t * 2 - 1) * 1.28;
      return v(Math.sin(th) * 0.98, 0, (1 - Math.cos(th)) * 1.02 - 0.3);
    },
    (t, a) => {
      const { k, f, u } = lap(t, a);
      const body = 0.46 * (1 - 0.2 * k) * (1 - 0.13 * f * f);
      const tip = Math.sqrt(Math.max(0, 1 - u ** 7));
      return Math.max(0.004, body * tip * (1 + 0.012 * noise(t * 9, a * 6)));
    },
    (t, a) => {
      const { f, u } = lap(t, a);
      const top = Math.max(0, Math.sin(a * Math.PI * 2));
      let c = mix(CRUST.gold, CRUST.brown, smooth(0.35, 0, f) * 0.85 * (0.35 + 0.65 * top));
      c = mix(c, CRUST.pale, smooth(0.8, 1, f) * 0.85);
      c = mix(c, CRUST.light, 0.35 * (1 - top));
      c = mix(c, CRUST.dark, smooth(0.86, 1, u) * 0.5);
      return mix(c, CRUST.light, Math.max(0, Math.sin(f * 40)) * 0.16);
    },
    150, 48, 1.02, 0.94,
  );
}

function loafGeo(len: number, r: number, cuts: number, o: { taper?: number; flour?: number; slant?: number } = {}) {
  const taper = o.taper ?? 5;
  const cut = (t: number, a: number) => {
    const s = t * cuts + (a - 0.25) * (o.slant ?? 2.6);
    const d = Math.abs(fract(s) - 0.5) * 2;
    const top = smooth(0.62, 1, Math.sin(a * Math.PI * 2));
    const edge = smooth(0.04, 0.1, t) * smooth(0.96, 0.9, t);
    return smooth(0.34, 0.06, d) * top * edge;
  };
  return sweep(
    (t) => v((t - 0.5) * len, 0, 0),
    (t, a) => {
      const u = Math.abs(t * 2 - 1);
      const tip = Math.sqrt(Math.max(0, 1 - u ** taper));
      const c = cut(t, a);
      return Math.max(0.003, r * tip * (1 - 0.1 * c + 0.012 * noise(t * 14, a * 5)));
    },
    (t, a) => {
      const top = Math.max(0, Math.sin(a * Math.PI * 2));
      let c = mix(CRUST.gold, CRUST.brown, 0.25 + 0.5 * top + 0.2 * noise(t * 8, a * 3));
      c = mix(c, CRUST.pale, cut(t, a) * 0.95);
      return mix(c, col("#fff4dc"), (o.flour ?? 0) * smooth(0.1, 0.6, noise(t * 21, a * 13) * top));
    },
    180, 40, 1.12, 0.9,
  );
}

/** Roti bulat dengan goresan bilah berbentuk daun. */
function bouleGeo() {
  return surface(150, 130, (u, w) => {
    const th = w * Math.PI * 2;
    const ph = u * Math.PI;
    const y = Math.cos(ph);
    const x = Math.sin(ph) * Math.cos(th);
    const z = Math.sin(ph) * Math.sin(th);
    const top = smooth(0.12, 0.6, y);
    const line = smooth(0.075, 0.02, Math.abs(z + 0.05 * Math.sin(x * 3))) * smooth(0.86, 0.7, Math.abs(x));
    let leaf = 0;
    for (const k of [-0.5, -0.17, 0.16, 0.49]) leaf = Math.max(leaf, smooth(0.05, 0.012, Math.abs(x - k - Math.abs(z) * 0.55)) * smooth(0.08, 0.13, Math.abs(z)) * smooth(0.66, 0.5, Math.abs(z) + Math.abs(k) * 0.35));
    const cut = Math.max(line, leaf) * top;
    const r = 0.86 * (1 - 0.075 * cut + 0.014 * noise(x * 4, z * 4, y * 3));
    let c = mix(CRUST.gold, CRUST.brown, 0.35 + 0.35 * y + 0.25 * noise(x * 3, z * 3, y));
    // Cincin tepung bekas keranjang rotan, seperti boule yang diistirahatkan semalam.
    const ring = smooth(0.15, 0.75, Math.sin(ph * 25)) * smooth(0.02, 0.3, y) * (0.62 + 0.38 * noise(x * 5, z * 5, y));
    c = mix(c, col("#fff3da"), ring * 0.5);
    c = mix(c, CRUST.pale, cut);
    return { p: v(x * r, y * r * (y < 0 ? 0.45 : 0.72), z * r), c };
  });
}

/** Kubah roti kecil untuk roti sobek, brioche, dan muffin. */
function domeGeo(r: number, h: number, o: { from?: string; to?: string; rough?: number; power?: number } = {}) {
  const from = o.from ? col(o.from) : CRUST.light;
  const to = o.to ? col(o.to) : CRUST.brown;
  return surface(28, 40, (u, w) => {
    const th = w * Math.PI * 2;
    const ph = (u * Math.PI) / 2;
    const n = 1 + (o.rough ?? 0.015) * noise(Math.cos(th) * 5, Math.sin(th) * 5, u * 6);
    const e = o.power ?? 1;
    return { p: v(Math.sin(ph) ** e * Math.cos(th) * r * n, Math.cos(ph) * h * n, Math.sin(ph) ** e * Math.sin(th) * r * n), c: mix(to, from, u ** 1.7 + 0.12 * noise(th, u * 4)) };
  });
}

/** Wadah berlipit: kulit tart, alas brioche, dan kertas muffin. */
function flutedGeo(rTop: number, rBot: number, h: number, folds: number, depth: number, from: string, to: string) {
  const a = col(from), b = col(to);
  return surface(10, folds * 8, (u, w) => {
    const th = w * Math.PI * 2;
    const f = Math.cos(th * folds);
    const r = (rBot + (rTop - rBot) * u) * (1 + depth * f);
    return { p: v(Math.cos(th) * r, u * h, -Math.sin(th) * r), c: mix(a, b, u * 0.6 + 0.25 * (1 - f)) };
  });
}
const disc = (r: number, h: number, seg = 48) => new THREE.CylinderGeometry(r, r, h, seg);
const ball = (r: number, s = 24) => new THREE.SphereGeometry(r, s, Math.max(8, Math.round(s * 0.7)));

function dollop(r: number, c = CREAM) {
  const g = surface(24, 48, (u, w) => {
    const th = w * Math.PI * 2;
    const rr = r * (1 - u) ** 0.72 * (1 + 0.16 * Math.cos(th * 6 + u * 5)) * (u < 0.06 ? u / 0.06 : 1);
    return { p: v(Math.cos(th) * rr, u * r * 1.7, -Math.sin(th) * rr), c: col("#ffffff") };
  });
  return mesh(g, solid(c, 0.45, { sheen: 0.3 }));
}

function strawberry(s = 1) {
  const g = surface(24, 28, (u, w) => {
    const th = w * Math.PI * 2;
    const r = Math.sin(Math.PI * u ** 0.72) * 0.5 * (1 - 0.12 * u);
    const seed = Math.sin(u * 34) * Math.sin(th * 7 + Math.floor(u * 11) * 1.6) > 0.82;
    return { p: v(Math.cos(th) * r, (0.5 - u) * 1.15, -Math.sin(th) * r), c: seed ? col("#f4c96b") : mix(col("#c01f35"), col("#e23b48"), u) };
  });
  const leaf = new THREE.MeshStandardMaterial({ color: "#5c8f3c", roughness: 0.7 });
  const leaves = Array.from({ length: 6 }, (_, i) => mesh(new THREE.ConeGeometry(0.1, 0.34, 4), leaf, [Math.cos((i / 6) * 6.283) * 0.16, 0.58, Math.sin((i / 6) * 6.283) * 0.16], [Math.sin((i / 6) * 6.283) * 1.25, 0, -Math.cos((i / 6) * 6.283) * 1.25]));
  const o = group(mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.5 })), ...leaves);
  o.scale.setScalar(s);
  return o;
}
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
};
const ring = (n: number, r: number, f: (x: number, z: number, a: number, i: number) => THREE.Object3D) => Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, (i / n) * Math.PI * 2, i));

/* ---------- Resep bentuk ---------- */
const MAKE: Record<ArtKey, () => THREE.Group> = {
  croissant: () => group(mesh(croissantGeo(), crust(0.48), [0, 0.3, 0])),

  pain: () => {
    const g = sweep(
      (t) => v((t - 0.5) * 1.5, 0, 0),
      (t, a) => {
        const u = Math.abs(t * 2 - 1);
        const s = Math.sin(a * Math.PI * 2), c = Math.cos(a * Math.PI * 2);
        const box = 1 / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2;
        return 0.48 * box * Math.sqrt(1 - u ** 26) * (1 + 0.02 * Math.sin(a * 60) + 0.015 * noise(t * 8, a * 8)) * (1 - 0.06 * smooth(0.05, 0, Math.abs(c)) * Math.max(0, s));
      },
      (t, a) => {
        const u = Math.abs(t * 2 - 1);
        const s = Math.max(0, Math.sin(a * Math.PI * 2));
        const c = mix(mix(CRUST.gold, CRUST.brown, s * 0.65 + 0.15 * noise(t * 7, a * 5)), CRUST.pale, Math.max(0, Math.sin(a * 60)) * 0.4 * (1 - s));
        return mix(c, CRUST.pale, smooth(0.94, 1, u) * 0.8);
      }, 90, 90, 1.05, 0.62);
    const bar = solid(CHOCO, 0.4);
    const ends = [-0.74, 0.74].flatMap((x) => [-0.2, 0.2].map((z) => mesh(new THREE.CapsuleGeometry(0.075, 0.04, 6, 14), bar, [x, 0.31, z], [0, 0, Math.PI / 2])));
    return group(mesh(g, crust(0.48), [0, 0.3, 0]), ...ends);
  },

  baguette: () => {
    const g = loafGeo(3, 0.27, 5, { taper: 8, flour: 0.35, slant: 1.7 });
    return group(mesh(g, crust(0.62), [0, 0.18, 0.24], [0, 0.1, 0]), mesh(g, crust(0.62), [0.05, 0.18, -0.36], [0, -0.05, 0]));
  },

  boule: () => group(mesh(bouleGeo(), crust(0.72), [0, 0.38, 0])),

  tawar: () => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.bezierCurveTo(0.53, 0.3, 0.5, 0.5, 0.5, 0.6);
    s.bezierCurveTo(0.74, 0.74, 0.58, 1.06, 0.26, 1.04);
    s.bezierCurveTo(0.1, 1.1, -0.1, 1.1, -0.26, 1.04);
    s.bezierCurveTo(-0.58, 1.06, -0.74, 0.74, -0.5, 0.6);
    s.bezierCurveTo(-0.5, 0.5, -0.53, 0.3, -0.5, 0);
    const crumb = solid("#fdeccb", 0.9), skin = solid("#c57a35", 0.55);
    const slice = (d: number) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14 });
    const part = (d: number, z: number, x = 0, tilt = 0, y = 0) => {
      const face = new THREE.Mesh(new THREE.ShapeGeometry(s, 14), crumb);
      face.scale.set(0.93, 0.93, 1);
      face.position.set(0, 0.035, d + 0.033);
      const m = group(mesh(slice(d), skin), face);
      m.position.set(x, 0.03 + y, z);
      m.rotation.set(tilt, 0, 0);
      return m;
    };
    return group(part(1.15, -0.95), part(0.13, 0.4, 0.02, 0.22), part(0.13, 0.68, -0.03, 0.42, 0));
  },

  sobek: () => {
    const g = domeGeo(0.44, 0.56, { from: "#f0bd73", to: "#96491a", power: 0.66 });
    const parts: THREE.Object3D[] = [];
    for (let x = 0; x < 4; x++) for (let z = 0; z < 2; z++) parts.push(mesh(g, crust(0.36), [(x - 1.5) * 0.58, 0.02, (z - 0.5) * 0.62], [0, x + z, 0], [0.84, 1.16, 0.9]));
    const sugar = Array.from({ length: 34 }, (_, i) => {
      const x = (fract(i * 0.618) - 0.5) * 2.1, z = (fract(i * 0.377) - 0.5) * 1;
      const dx = fract((x / 0.6) + 2) - 0.5, dz = fract(z / 0.64 + 1) - 0.5;
      const y = 0.12 + 0.56 * Math.sqrt(Math.max(0, 1 - (dx * dx + dz * dz) * 2.2));
      return mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), solid("#fffaf0", 0.4), [x, y, z], [i, i * 2, 0]);
    });
    return group(mesh(new THREE.BoxGeometry(2.2, 0.2, 1.06), solid("#c98540", 0.7), [0, 0.1, 0]), ...parts, ...sugar);
  },

  brioche: () => {
    const one = (x: number, z: number, s: number) => {
      const o = group(
        mesh(flutedGeo(0.6, 0.36, 0.42, 14, 0.055, "#a65c26", "#e0a052"), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })),
        mesh(domeGeo(0.61, 0.34, { from: "#eeb665", to: "#b2682c" }), crust(0.32), [0, 0.4, 0]),
        mesh(domeGeo(0.27, 0.42, { from: "#e2a04c", to: "#9c5321", power: 0.8 }), crust(0.28), [0, 0.6, 0]),
      );
      o.position.set(x, 0, z);
      o.scale.setScalar(s);
      return o;
    };
    return group(one(-0.5, -0.12, 0.92), one(0.56, 0.28, 0.82));
  },

  rol: () => {
    const turns = 3.1;
    const curve = (t: number) => {
      const a = t * turns * Math.PI * 2;
      const r = 0.1 + 0.62 * t;
      return v(Math.cos(a) * r, 0, Math.sin(a) * r);
    };
    const g = surface(220, 20, (t, a) => {
      const p = curve(t), q = curve(Math.min(1, t + 0.004)), o = curve(Math.max(0, t - 0.004));
      const T = q.sub(o).normalize();
      const S = v(-T.z, 0, T.x);
      const ang = a * Math.PI * 2;
      const c = Math.cos(ang), s = Math.sin(ang);
      const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.94) / 0.06) ** 3));
      return { p: p.addScaledVector(S, Math.sign(c) * Math.abs(c) ** 0.8 * 0.108 * end).add(v(0, (Math.sign(s) * Math.abs(s) ** 0.85 * 0.29 + (1 - t) * 0.1) * (0.7 + 0.3 * end), 0)), c: mix(col("#8a4a20"), mix(CRUST.light, CRUST.gold, t * 0.7), t > 0.655 && c < 0 ? 1 : smooth(0.62, 0.95, s)) };
    }, true);
    const icing = Array.from({ length: 7 }, (_, i) => {
      const x = (i - 3) * 0.165;
      const half = Math.sqrt(Math.max(0.02, 0.34 - x * x));
      const pts = Array.from({ length: 7 }, (_, k) => v(x + 0.05 * Math.sin(k * 2 + i), 0.58 + 0.05 * Math.cos((k / 6 - 0.5) * 3) - 0.05 * Math.abs(k / 3 - 1) ** 3, (k / 3 - 1) * half));
      return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.038, 8), solid("#fffdf6", 0.25, { clearcoat: 0.6 }));
    });
    return group(mesh(g, crust(0.55), [0, 0.28, 0]), mesh(disc(0.7, 0.1), solid("#7b3f1a", 0.7), [0, 0.06, 0]), ...icing);
  },

  eclair: () => {
    const shell = loafGeo(1.7, 0.3, 0.01, { taper: 5 });
    const glaze = sweep((t) => v((t - 0.5) * 1.56, 0, 0), (t, a) => 0.315 * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 5)) * (Math.sin(a * Math.PI * 2) > 0.28 + 0.1 * Math.sin(t * 26) ? 1.02 : 0.9), () => col("#ffffff"), 100, 60, 1.12, 0.9);
    const one = (z: number, c: string, dots: string) => group(
      mesh(shell, crust(0.6), [0, 0.2, z]),
      mesh(glaze, solid(c, 0.18, { clearcoat: 0.8, clearcoatRoughness: 0.15 }), [0, 0.215, z]),
      ...Array.from({ length: 5 }, (_, i) => mesh(ball(0.032, 10), solid(dots, 0.4), [(i - 2) * 0.27, 0.505, z + 0.03 * Math.sin(i * 2)])),
    );
    return group(one(-0.4, CHOCO, "#f4c96b"), one(0.42, "#f6d9de", "#c22852"));
  },

  tart: () => {
    const fruit = [...ring(6, 0.4, (x, z, a) => at(strawberry(0.36), x, 0.52, z, 0.5 * Math.sin(a), 0, -0.5 * Math.cos(a))), at(strawberry(0.42), 0, 0.64, 0)];
    const berries = ring(6, 0.56, (x, z, a) => mesh(ball(0.075, 14), solid("#32406f", 0.45), [Math.cos(a + 0.52) * 0.56, 0.45, Math.sin(a + 0.52) * 0.56]));
    return group(
      mesh(flutedGeo(0.84, 0.7, 0.36, 26, 0.03, "#b86f31", "#eab566"), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })),
      mesh(disc(0.7, 0.02), solid("#c98540"), [0, 0.01, 0]),
      mesh(domeGeo(0.8, 0.12, { from: "#fbe9bd", to: "#fff6dc" }), crust(0.4), [0, 0.31, 0]),
      ...fruit, ...berries,
    );
  },

  kue: () => {
    const layers = [0, 1, 2].flatMap((i) => [mesh(disc(0.86, 0.17, 64), solid("#f6cf8b", 0.9), [0, 0.14 + i * 0.25, 0]), mesh(disc(0.88, 0.08, 64), solid(i === 1 ? "#f3a9b6" : "#fffaf0", 0.45), [0, 0.265 + i * 0.25, 0])]);
    const top = mesh(new THREE.LatheGeometry([[0, 0.9], [0.8, 0.9], [0.88, 0.86], [0.905, 0.76], [0.9, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 64), solid("#fffaf0", 0.4, { side: THREE.DoubleSide }));
    const drips = ring(16, 0.885, (x, z, a, i) => mesh(new THREE.CapsuleGeometry(0.055, 0.08 + 0.1 * fract(i * 0.618), 6, 12), solid("#fffaf0", 0.4), [x, 0.68 - 0.04 * fract(i * 0.618), z]));
    const deco = ring(8, 0.62, (x, z, a, i) => (i % 2 ? at(dollop(0.17), x, 0.89, z) : at(group(dollop(0.17), at(strawberry(0.27), 0, 0.3, 0)), x, 0.89, z)));
    return group(mesh(disc(1.12, 0.05, 64), solid("#e6edfb", 0.35), [0, 0.02, 0]), mesh(new THREE.TorusGeometry(1.12, 0.03, 10, 64), solid("#2f4fb5", 0.35), [0, 0.045, 0], [Math.PI / 2, 0, 0]), ...layers, top, ...drips, ...deco, at(strawberry(0.36), -0.12, 1.08, 0.05, 0.3), at(strawberry(0.32), 0.17, 1.05, -0.05, 0, 0, -0.5));
  },

  bolu: () => {
    const g = surface(48, 144, (u, w) => {
      const a = u * Math.PI * 2, th = w * Math.PI * 2;
      const flute = 1 + 0.085 * Math.abs(Math.cos(th * 6 + Math.sin(a) * 0.5)) * Math.max(0, Math.cos(a) * 0.6 + 0.5);
      const r = 0.6 + Math.cos(a) * 0.33 * flute;
      const y = Math.sin(a) * 0.36;
      return { p: v(Math.cos(th) * r, Math.max(-0.3, y * (y > 0 ? 1.15 * flute : 1)), Math.sin(th) * r), c: mix(col("#9bb95a"), col("#64883a"), 0.5 + 0.5 * Math.cos(a) * Math.abs(Math.sin(th * 6)) + 0.1 * noise(th, a)) };
    });
    const glaze = surface(20, 144, (u, w) => {
      const th = w * Math.PI * 2;
      const drip = 0.2 * (0.5 + 0.5 * Math.sin(th * 8 + Math.sin(th * 3))) ** 1.2;
      const a = Math.PI * (0.34 - drip) + u * Math.PI * (0.34 + drip * 1.7);
      const flute = 1 + 0.085 * Math.abs(Math.cos(th * 6 + Math.sin(a) * 0.5)) * Math.max(0, Math.cos(a) * 0.6 + 0.5);
      const lift = 0.018 * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.4;
      return { p: v(Math.cos(th) * (0.6 + Math.cos(a) * (0.33 * flute + lift)), Math.sin(a) * (0.414 * flute + lift), Math.sin(th) * (0.6 + Math.cos(a) * (0.33 * flute + lift))), c: col("#ffffff") };
    });
    return group(mesh(g, crust(0.7), [0, 0.3, 0]), mesh(glaze, solid("#fffdf3", 0.25, { side: THREE.DoubleSide, clearcoat: 0.5 }), [0, 0.3, 0]));
  },

  muffin: () => {
    const one = (x: number, z: number, s: number, paper: string, paper2: string) => {
      const o = group(
        mesh(flutedGeo(0.52, 0.37, 0.5, 22, 0.045, paper, paper2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })),
        mesh(domeGeo(0.61, 0.46, { from: "#e3a453", to: "#b1682c", rough: 0.06, power: 0.7 }), crust(0.7), [0, 0.46, 0]),
        ...Array.from({ length: 9 }, (_, i) => {
          const a = i * 2.4, r = 0.1 + 0.045 * i;
          return mesh(ball(0.055, 10), solid(CHOCO, 0.4), [Math.cos(a) * r, 0.46 + 0.46 * Math.sqrt(Math.max(0, 1 - (r / 0.6) ** 2.6)), Math.sin(a) * r], [0, 0, 0], [1, 0.8, 1]);
        }),
      );
      o.position.set(x, 0, z);
      o.scale.setScalar(s);
      return o;
    };
    return group(one(-0.46, -0.1, 0.95, "#2f4fb5", "#7f9be6"), one(0.58, 0.3, 0.86, "#c22852", "#ee8fa6"));
  },

  kukis: () => {
    const g = surface(20, 56, (u, w) => {
      const th = w * Math.PI * 2, ph = u * Math.PI;
      const n = 1 + 0.03 * noise(Math.cos(th) * 3, Math.sin(th) * 3);
      return { p: v(Math.sin(ph) ** 0.55 * Math.cos(th) * 0.62 * n, Math.cos(ph) * 0.13 + 0.02 * noise(Math.cos(th) * u * 8, Math.sin(th) * u * 8), Math.sin(ph) ** 0.55 * Math.sin(th) * 0.62 * n), c: mix(col("#e0a45a"), col("#b06d30"), smooth(0.25, 0.55, u) + 0.2 * noise(th * 2, u * 9)) };
    });
    const one = (p: [number, number, number], r: [number, number, number]) => {
      const chips = Array.from({ length: 11 }, (_, i) => mesh(new THREE.DodecahedronGeometry(0.07 + 0.03 * fract(i * 0.7)), solid(CHOCO, 0.35), [Math.cos(i * 2.4) * (0.06 + 0.043 * i), 0.115, Math.sin(i * 2.4) * (0.06 + 0.043 * i)], [i, i * 2, 0], [1, 0.6, 1]));
      const salt = Array.from({ length: 8 }, (_, i) => mesh(new THREE.BoxGeometry(0.03, 0.02, 0.03), solid("#ffffff", 0.2), [Math.cos(i * 1.9 + 1) * (0.15 + 0.04 * i), 0.145, Math.sin(i * 1.9 + 1) * (0.15 + 0.04 * i)], [0, i, 0]));
      const o = group(mesh(g, crust(0.85)), ...chips, ...salt);
      o.position.set(...p);
      o.rotation.set(...r);
      return o;
    };
    return group(one([-0.18, 0.13, 0], [0, 0, 0]), one([-0.12, 0.37, 0.03], [0, 1.2, 0.03]), one([-0.2, 0.61, -0.02], [0.02, 2.4, 0]), one([0.62, 0.52, 0.32], [0.35, 0.6, -1.12]));
  },

  macaron: () => {
    const cap = (up: number) => new THREE.LatheGeometry([[0, 0.23], [0.2, 0.225], [0.38, 0.18], [0.48, 0.1], [0.5, 0.03], [0.49, 0]].map(([x, y]) => new THREE.Vector2(x, y * up)), 48);
    const foot = surface(10, 120, (u, w) => {
      const th = w * Math.PI * 2, a = u * Math.PI;
      const r = 0.47 + Math.sin(a) * 0.055 * (1 + 0.5 * noise(th * 9, u * 5));
      return { p: v(Math.cos(th) * r, -u * 0.07, Math.sin(th) * r), c: col("#ffffff") };
    });
    const one = (c: string, fill: string) => {
      const m = solid(c, 0.55, { side: THREE.DoubleSide });
      return group(mesh(cap(1), m, [0, 0.33, 0]), mesh(foot, m, [0, 0.335, 0]), mesh(disc(0.44, 0.1), solid(fill, 0.5), [0, 0.225, 0]), mesh(foot, m, [0, 0.185, 0]), mesh(cap(1), m, [0, 0.12, 0], [Math.PI, 0, 0], [1, 0.52, 1]));
    };
    return group(at(one("#e8829a", "#fff3e4"), -0.5, 0, 0.12), at(one("#a8bf7c", "#fbf1d2"), 0.52, 0, 0.18), at(one("#f8dc9a", "#c22852"), 0, 0.5, 0.02, 0.05, 0, 0.06), at(one("#8fa6e6", "#fff3e4"), 0.05, 0, -0.75));
  },

  donat: () => {
    const base = surface(40, 80, (u, w) => {
      const a = u * Math.PI * 2, th = w * Math.PI * 2;
      const r = 0.58 + Math.cos(a) * 0.32;
      return { p: v(Math.cos(th) * r, Math.sin(a) * 0.28, Math.sin(th) * r), c: mix(CRUST.gold, col("#fbe2ae"), smooth(0.3, 0, Math.abs(Math.sin(a) * 0.28)) * 0.7) };
    });
    const glaze = (c: string) => mesh(surface(20, 120, (u, w) => {
      const th = w * Math.PI * 2;
      const wave = 0.07 * Math.sin(th * 7) + 0.05 * Math.sin(th * 4 + 1);
      const a = Math.PI * (0.04 + wave) + u * Math.PI * (0.92 - wave * 1.6);
      return { p: v(Math.cos(th) * (0.58 + Math.cos(a) * 0.345), Math.sin(a) * 0.32, Math.sin(th) * (0.58 + Math.cos(a) * 0.345)), c: col("#ffffff") };
    }), solid(c, 0.2, { side: THREE.DoubleSide, clearcoat: 0.7 }));
    const tones = ["#f4c96b", "#ffffff", "#2f4fb5", "#7fb069"];
    const sprinkles = Array.from({ length: 64 }, (_, i) => {
      const th = i * 2.39996, a = Math.PI * (0.16 + 0.6 * fract(i * 0.7548 + 0.31 * Math.sin(i)));
      return mesh(new THREE.CapsuleGeometry(0.014, 0.06, 3, 6), solid(tones[i % 4], 0.4), [Math.cos(th) * (0.58 + Math.cos(a) * 0.35), Math.sin(a) * 0.335, Math.sin(th) * (0.58 + Math.cos(a) * 0.35)], [Math.PI / 2, i, i * 1.3]);
    });
    return group(at(group(mesh(base, crust(0.6)), glaze("#e8829a"), ...sprinkles), 0, 0.3, 0));
  },
};

const cache = new Map<string, THREE.Group>();
/** Salinan ringan: geometri dan bahan dipakai bersama. `light` memakai titik lebih sedikit untuk ruang 3D. */
export function makeBread(key: ArtKey, light = false): THREE.Group {
  const id = `${key}${light ? ":ringan" : ""}`;
  if (!cache.has(id)) {
    detail = light ? 0.42 : 1;
    const g = MAKE[key]();
    detail = 1;
    cache.set(id, light ? bake(g) : g);
  }
  return cache.get(id)!.clone(true);
}
export { strawberry, domeGeo, surface, sweep, noise, smooth, v, col };
