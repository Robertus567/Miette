import { cx } from "@/lib/core/format";

/** Tepi biskuit petit-beurre: 18 lekuk mengelilingi lingkaran. */
const SCALLOP = (() => {
  const n = 18, R = 29.2, r = 5.1;
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = (32 + Math.cos(a) * (R - 1.6)).toFixed(2), y = (32 + Math.sin(a) * (R - 1.6)).toFixed(2);
    d += i ? `A${r} ${r} 0 0 1 ${x} ${y}` : `M${x} ${y}`;
  }
  return `${d}Z`;
})();

/**
 * Lambang: burung gereja yang badannya roti (tiga goresan di sayap) di atas biskuit petit-beurre.
 * Ia menatap satu remah, karena untung bakery kecil sering hilang dari hal sekecil itu.
 */
export function Mark({ size = 44, className, bg = "#2f4fb5" }: { size?: number; className?: string; bg?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={cx("shrink-0", className)} aria-hidden="true">
      <path d={SCALLOP} fill={bg} />
      <path d="M12.6 30.2 20 32.4C21.4 24.2 28 18.6 35.4 18.9c1.6-3.9 5.6-5.7 9.3-4.6 3.9 1.2 6 5 5.2 9l4.7 2.6-5.6 1.7c-.3 1.4-.8 2.7-1.4 3.9C44.600 38.300 38 42.300 31 42c-6-.3-10-3.400-11.300-7.200Z" fill="#ffd56b" />
      <path d="M49.900 23.300 54.600 25.900 49 27.600Z" fill="#f08a3c" />
      <path d="M22.500 33.500c4.200-7.400 11.200-9.700 17.300-6.600-1.700 6.700-8.700 10.700-17.300 6.600Z" fill="#e39a3b" />
      <path d="M27.800 33.400c.9-2.300 2.300-4.100 4.100-5.400M32.300 33.200c.7-2 1.800-3.600 3.200-4.900" stroke="#fff3cf" strokeWidth="1.900" strokeLinecap="round" fill="none" />
      <circle cx="44.300" cy="20.800" r="1.700" fill="#1b2550" />
      <path d="M30.500 41.900v6M36 41.200v6.700M27.800 48.400h5.400M33.500 48.400h5.400" stroke="#ffd56b" strokeWidth="1.900" strokeLinecap="round" />
      <path d="M46.600 45.200 50 44.400l1.500 2.600-2 2.200-3.200-.9Z" fill="#fff3cf" />
    </svg>
  );
}

export function Logo({ size = 44, light = false, className }: { size?: number; light?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <Mark size={size} bg={light ? "#ffffff22" : undefined} />
      <span className={cx("judul leading-none", light ? "text-white" : "text-ink")} style={{ fontSize: size * 0.64 }}>Miette</span>
    </span>
  );
}

/** Tenda toko bergaris. Dipakai sebagai batas atas bagian halaman. */
export function Awning({ className, a = "#2f4fb5", b = "#ffffff", h = 44 }: { className?: string; a?: string; b?: string; h?: number }) {
  const id = `tenda${a.replace("#", "")}${h}`;
  return (
    <svg className={cx("block w-full", className)} height={h} aria-hidden="true">
      <defs>
        <pattern id={id} width="88" height={h} patternUnits="userSpaceOnUse">
          <path d={`M0 0h44v${h - 22}a22 22 0 0 1-44 0Z`} fill={a} />
          <path d={`M44 0h44v${h - 22}a22 22 0 0 1-44 0Z`} fill={b} />
          <path d={`M0 0h88v4H0Z`} fill="rgb(27 37 80 / .12)" />
        </pattern>
      </defs>
      <rect width="100%" height={h} fill={`url(#${id})`} />
    </svg>
  );
}
