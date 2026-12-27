import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type P3 = [number, number, number];
/** Bahan disimpan supaya benda dengan warna yang sama memakai satu bahan. */
const mats = new Map<string, THREE.Material>();
const keep = <T extends THREE.Material>(k: string, f: () => T): T => {
  if (!mats.has(k)) mats.set(k, f());
  return mats.get(k) as T;
};
export const crust = (rough = 0.6) => keep(`kerak${rough}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }));
export const solid = (color: string, roughness = 0.6, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
  keep(`${color}|${roughness}|${JSON.stringify(extra)}`, () => (extra.clearcoat || extra.transmission ? new THREE.MeshPhysicalMaterial({ color, roughness, ...extra }) : new THREE.MeshStandardMaterial({ color, roughness, ...extra })));

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], s: number | P3 = 1) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...p);
  o.rotation.set(...r);
  if (typeof s === "number") o.scale.setScalar(s);
  else o.scale.set(...s);
  o.castShadow = !m.transparent;
  o.receiveShadow = true;
  return o;
};
export const group = (...o: THREE.Object3D[]) => {
  const g = new THREE.Group();
  if (o.length) g.add(...o);
  return g;
};
export const put = <T extends THREE.Object3D>(o: T, p: P3 = [0, 0, 0], ry = 0, s = 1): T => {
  o.position.set(...p);
  o.rotation.y = ry;
  o.scale.setScalar(s);
  return o;
};
export const box = (w: number, h: number, d: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], round = 0.03) =>
  mesh(round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), m, p, r);
export const rod = (r1: number, r2: number, h: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m, p, r);
export const orb = (r: number, m: THREE.Material, p: P3 = [0, 0, 0], s: number | P3 = 1, seg = 20) => mesh(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), m, p, [0, 0, 0], s);
export const lathe = (pts: [number, number][], m: THREE.Material, p: P3 = [0, 0, 0], seg = 32) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m, p);
export const wire = (pts: P3[], r: number, m: THREE.Material, seg = 24) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((x) => new THREE.Vector3(...x))), seg, r, 7), m);
export const extrude = (s: THREE.Shape, depth: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], bevel = 0.02) =>
  mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 }), m, p, r);

/** Tekstur dari kanvas: garis kain, papan tulis, struk. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
export const painted = (t: THREE.Texture, roughness = 0.7) => new THREE.MeshStandardMaterial({ map: t, roughness });

const signature = (m: THREE.MeshPhysicalMaterial) =>
  [m.type, m.color?.getHexString(), m.roughness, m.metalness, m.map?.uuid, m.vertexColors, m.emissive?.getHexString(), m.emissiveIntensity, m.transparent, m.opacity, m.clearcoat, m.side].join("|");
/** Menggabungkan benda diam yang bahannya sama, supaya kartu grafis menggambar jauh lebih sedikit kali. */
export function bake(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const sets = new Map<string, { m: THREE.MeshPhysicalMaterial; list: THREE.BufferGeometry[]; shadow: boolean }>();
  const loose: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    if (o.userData.live) return void loose.push(o);
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.MeshPhysicalMaterial;
      const g = (o.geometry as THREE.BufferGeometry).clone();
      const M = inv.clone().multiply(o.matrixWorld);
      g.applyMatrix4(M);
      if (!g.index) g.setIndex([...Array(g.getAttribute("position").count).keys()]);
      if (M.determinant() < 0) {
        const ix = g.index!;
        for (let i = 0; i < ix.count; i += 3) {
          const a = ix.getX(i);
          ix.setX(i, ix.getX(i + 1));
          ix.setX(i + 1, a);
        }
      }
      for (const n of Object.keys(g.attributes)) if (!(n === "position" || n === "normal" || (n === "uv" && m.map) || (n === "color" && m.vertexColors))) g.deleteAttribute(n);
      g.morphAttributes = {};
      const k = signature(m) + o.castShadow;
      if (!sets.has(k)) sets.set(k, { m, list: [], shadow: o.castShadow });
      sets.get(k)!.list.push(g);
    }
    o.children.forEach(visit);
  };
  root.children.forEach(visit);
  const out = new THREE.Group();
  for (const { m, list, shadow } of sets.values()) {
    const g = list.length > 1 ? mergeGeometries(list, false) : list[0];
    if (!g) continue;
    const o = new THREE.Mesh(g, m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    out.add(o);
  }
  for (const o of loose) {
    const M = inv.clone().multiply(o.matrixWorld);
    o.removeFromParent();
    M.decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  out.name = root.name;
  Object.assign(out.userData, root.userData);
  return out;
}
/** Benda yang bergerak sendiri tidak ikut digabung. */
export const live = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.userData.live = true;
  o.name = name;
  return o;
};
