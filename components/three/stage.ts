import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  size: { w: number; h: number };
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  onResize: (f: (w: number, h: number) => void) => void;
  dispose: () => void;
  /** Gambar satu bingkai segera, misalnya setelah gerakan dikurangi. */
  low: boolean;
};

export const webglReady = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
};

/**
 * Panggung 3D bersama. Berhenti menggambar saat tidak terlihat, dan menurunkan mutu sendiri
 * ketika perangkat kewalahan supaya tetap lancar di HP lama.
 */
export function createStage(host: HTMLElement, o: { fov?: number; shadow?: number; tick: (t: number, dt: number) => void; onFail?: () => void }): Stage {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const low = mem <= 3 || (coarse && (navigator.hardwareConcurrency ?? 8) <= 4);
  const renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: true, powerPreference: "high-performance" });
  let ratio = Math.min(devicePixelRatio || 1, low ? 1.25 : coarse ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const el = renderer.domElement;
  el.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
  host.appendChild(el);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = low ? 0.55 : 0.42;
  const hemi = new THREE.HemisphereLight("#ffffff", "#dbe4fb", low ? 0.9 : 0.55);
  const sun = new THREE.DirectionalLight("#fff0d2", 2.7);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const s = o.shadow ?? 5;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 60 });
  scene.add(hemi, sun, sun.target);
  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, 1, 0.1, 120);

  const size = { w: 1, h: 1 };
  const subs: ((w: number, h: number) => void)[] = [];
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === size.w && h === size.h)) return;
    size.w = w;
    size.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    subs.forEach((f) => f(w, h));
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let raf = 0, last = 0, t = 0, seen = true, dead = false, slow = 0, frames = 0;
  const loop = (now: number) => {
    raf = 0;
    if (dead) return;
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    const dt = Math.min(raw, 0.05);
    t += dt;
    o.tick(t, dt);
    renderer.render(scene, camera);
    // Dua tahap penghematan bila rata-rata di bawah 26 gambar per detik.
    if (raw < 0.5 && ++frames > 20) {
      slow = slow * 0.96 + raw * 0.04;
      if (frames > 80 && slow > 0.038) {
        frames = 0;
        slow = 0;
        if (ratio > 1) renderer.setPixelRatio((ratio = Math.max(1, ratio * 0.7)));
        else if (sun.castShadow) sun.castShadow = false;
        renderer.setSize(size.w, size.h, false);
      }
    }
    wake();
  };
  const wake = () => {
    if (!raf && seen && !document.hidden && !dead) raf = requestAnimationFrame(loop);
  };
  const vis = () => {
    last = 0;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else wake();
  };
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    last = 0;
    wake();
  }, { rootMargin: "80px" });
  io.observe(host);
  document.addEventListener("visibilitychange", vis);
  const lost = (e: Event) => {
    e.preventDefault();
    if (!dead) o.onFail?.();
  };
  el.addEventListener("webglcontextlost", lost);
  queueMicrotask(() => {
    if (dead) return;
    resize();
    wake();
  });

  return {
    renderer, scene, camera, size, sun, hemi, low,
    onResize: (f) => {
      subs.push(f);
      if (size.w > 1) f(size.w, size.h);
    },
    dispose: () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      el.removeEventListener("webglcontextlost", lost);
      env.dispose();
      pm.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      el.remove();
    },
  };
}

/** Membedakan ketukan dari geseran, lalu memberi koordinat untuk raycaster. */
export function onTap(el: HTMLElement, f: (ndc: THREE.Vector2, e: PointerEvent) => void) {
  let x = 0, y = 0, at = 0;
  const down = (e: PointerEvent) => { x = e.clientX; y = e.clientY; at = performance.now(); };
  const up = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - x, e.clientY - y) > 9 || performance.now() - at > 600) return;
    f(ndcOf(el, e), e);
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointerup", up);
  };
}
export const ndcOf = (el: HTMLElement, e: PointerEvent) => {
  const r = el.getBoundingClientRect();
  return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
};
export const damp = (a: number, b: number, k: number, dt: number) => THREE.MathUtils.damp(a, b, k, dt);
