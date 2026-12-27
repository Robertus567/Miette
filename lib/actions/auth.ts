"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { slugify } from "@/lib/core/format";
import { starterDoc } from "@/lib/core/site";
import { getDb, newId, one, tx } from "@/lib/server/db";
import { clientIp, endSession, Oops, rateLimit, startSession } from "@/lib/server/auth";
import { name } from "@/lib/server/guard-schema";
import { run, type Result } from "@/lib/server/result";
import { createGuest, DEMO, ensureDemo } from "@/lib/server/seed";

const Login = z.object({
  who: z.string().trim().toLowerCase().min(3, "Isi email atau nama pengguna."),
  password: z.string().min(1, "Isi kata sandi."),
});

export async function login(input: unknown): Promise<Result> {
  const r = await run(async () => {
    const d = Login.parse(input);
    await rateLimit(`masuk:${await clientIp()}`, 20, 600);
    await rateLimit(`masuk:${d.who}`, 10, 600);
    if ([DEMO.email, DEMO.baker, DEMO.kasir].includes(d.who)) await ensureDemo(await getDb());
    const u = await one<{ pass_hash: string; member_id: string | null; active: boolean | null }>(
      `select u.pass_hash, m.id as member_id, m.active from users u left join members m on m.user_id=u.id where (u.email=$1 or u.username=$1) and not u.is_guest order by m.active desc nulls last limit 1`,
      [d.who],
    );
    // Tetap membandingkan sandi walau akun tidak ada, supaya waktunya tidak membocorkan keberadaan akun.
    const good = await bcrypt.compare(d.password, u?.pass_hash || "$2b$10$CwTycUXWue0Thq9StjUM0uJ8yDk0vYQ2dYHk5cGq1u5p6cXG0Zb6K");
    if (!u || !good || !u.member_id) throw new Oops("Email atau kata sandi tidak cocok.");
    if (!u.active) throw new Oops("Akun ini sedang dinonaktifkan oleh pemilik toko.");
    await startSession(u.member_id);
  });
  if (r.ok) redirect("/dapur");
  return r as Result;
}

const Signup = z.object({
  name: name("Nama kamu", 60),
  shop: name("Nama toko", 60),
  city: z.string().trim().max(60).default(""),
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid.").max(120),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(72, "Kata sandi maksimal 72 karakter."),
});

export async function signup(input: unknown): Promise<Result> {
  const r = await run(async () => {
    const d = Signup.parse(input);
    await rateLimit(`daftar:${await clientIp()}`, 8, 3600);
    const hash = await bcrypt.hash(d.password, 10);
    const memberId = newId();
    await tx(async (q) => {
      if ((await q("select 1 from users where email=$1", [d.email])).length) throw new Oops("Email ini sudah terdaftar. Coba masuk.");
      const user = newId();
      const shop = newId();
      await q("insert into users (id, email, name, pass_hash) values ($1,$2,$3,$4)", [user, d.email, d.name, hash]);
      const base = slugify(d.shop) || "toko";
      let slug = base;
      for (let i = 2; (await q("select 1 from shops where slug=$1", [slug])).length; i++) slug = `${base}-${i}`;
      await q("insert into shops (id, owner_id, name, slug, city, site_draft) values ($1,$2,$3,$4,$5,$6::text::jsonb)", [shop, user, d.shop, slug, d.city, JSON.stringify(starterDoc({ name: d.shop, tagline: "" }))]);
      await q("insert into members (id, shop_id, user_id, role, title) values ($1,$2,$3,'pemilik','Pemilik')", [memberId, shop, user]);
      await q("insert into ovens (id, shop_id, name, trays) values ($1,$2,'Oven utama',2)", [newId(), shop]);
    });
    await startSession(memberId);
  });
  if (r.ok) redirect("/dapur?selamat=1");
  return r as Result;
}

export async function tryDemo(as: "pemilik" | "baker" = "pemilik", to = "/dapur"): Promise<Result> {
  const r = await run(async () => {
    await rateLimit(`coba:${await clientIp()}`, 12, 3600);
    await startSession(await createGuest(await getDb(), as === "baker" ? "baker" : "pemilik"));
  });
  if (r.ok) redirect(/^\/dapur(\/[a-z-]+)?$/.test(to) ? to : "/dapur");
  return r as Result;
}

export async function logout() {
  await endSession();
  redirect("/");
}
