import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { can, normalizePerms, type Perm } from "../core/perms";
import { one, q } from "./db";
import { Oops } from "./oops";

export { Oops };

const COOKIE = "miette_sesi";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return new TextEncoder().encode(s);
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET belum diisi (minimal 16 karakter).");
  return new TextEncoder().encode("miette-hanya-untuk-komputer-sendiri");
}

export type Session = {
  userId: string;
  name: string;
  isGuest: boolean;
  memberId: string;
  title: string;
  isOwner: boolean;
  perms: Perm[];
  shopId: string;
};

export async function startSession(memberId: string) {
  const token = await new SignJWT({ m: memberId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("14d").sign(secret());
  const h = await headers();
  const https = (h.get("x-forwarded-proto") ?? "http").split(",")[0] === "https";
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: 14 * 86400 });
}
export const endSession = async () => void (await cookies()).delete(COOKIE);

/** Izin dibaca dari basis data pada setiap permintaan, jadi akun yang dimatikan langsung tertolak. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let memberId: string;
  try {
    memberId = String((await jwtVerify(token, secret())).payload.m);
  } catch {
    return null;
  }
  const r = await one<{ user_id: string; name: string; is_guest: boolean; title: string; role: string; perms: unknown; shop_id: string }>(
    `select m.user_id, u.name, u.is_guest, m.title, m.role, m.perms, m.shop_id
     from members m join users u on u.id = m.user_id where m.id=$1 and m.active`,
    [memberId],
  );
  if (!r) return null;
  return { userId: r.user_id, name: r.name, isGuest: r.is_guest, memberId, title: r.title, isOwner: r.role === "pemilik", perms: normalizePerms(r.perms), shopId: r.shop_id };
});

/** Untuk halaman: belum masuk -> /masuk, tidak berizin -> beranda dapur. */
export async function requirePage(perm?: Perm | "pemilik"): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/masuk");
  if (perm === "pemilik" ? !s.isOwner : perm && !can(s, perm)) redirect("/dapur?ditolak=1");
  return s;
}

/** Untuk aksi server. */
export async function guard(perm?: Perm | "pemilik"): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Oops("Sesi sudah berakhir. Masuk lagi untuk melanjutkan.");
  if (perm === "pemilik" ? !s.isOwner : perm && !can(s, perm)) throw new Oops("Akunmu belum punya izin untuk ini. Minta pemilik toko mengaktifkannya.");
  return s;
}

export async function clientIp() {
  return ((await headers()).get("x-forwarded-for") ?? "lokal").split(",")[0].trim();
}

/** Pembatas laju di basis data, tetap berlaku walau server berganti. */
export async function rateLimit(key: string, max: number, seconds: number) {
  const [r] = await q<{ hits: number }>(
    `insert into rate_limits (key, hits, reset_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       hits = case when rate_limits.reset_at < now() then 1 else rate_limits.hits + 1 end,
       reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
     returning hits`,
    [key, seconds],
  );
  if (r.hits > max) throw new Oops("Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.");
}
