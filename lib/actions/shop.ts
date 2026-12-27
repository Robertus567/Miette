"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizePerms } from "@/lib/core/perms";
import { NOTIF_KINDS } from "@/lib/core/notif";
import { cleanDoc } from "@/lib/core/site";
import { slugify } from "@/lib/core/format";
import { getDb, newId, one, q, tx } from "@/lib/server/db";
import { guard, Oops, startSession } from "@/lib/server/auth";
import * as v from "@/lib/server/guard-schema";
import { notify } from "@/lib/server/notify";
import { run, type Result } from "@/lib/server/result";
import { DEMO, ensureDemo } from "@/lib/server/seed";

const done = () => revalidatePath("/dapur", "layout");

/* ---------- Keuangan ---------- */

export async function addTransaction(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("caisse.kelola");
    const d = z.object({ kind: z.enum(["masuk", "keluar"]), category: v.name("Kategori", 40), amount: v.int("Jumlah", 1, 1_000_000_000), note: v.optional(160), at: v.epoch }).parse(input);
    if (d.at > Date.now() + 86_400_000) throw new Oops("Tanggalnya belum terjadi.");
    await q("insert into transactions (id, shop_id, kind, category, amount, note, at) values ($1,$2,$3,$4,$5,$6,to_timestamp($7::float8/1000))", [newId(), s.shopId, d.kind, d.category, d.amount, d.note, d.at]);
    done();
    return undefined;
  }, "Tercatat di Keuangan");
}

export async function deleteTransaction(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("caisse.kelola");
    const [r] = await q("delete from transactions where id=$1 and shop_id=$2 and not auto returning id", [v.id.parse(id), s.shopId]);
    if (!r) throw new Oops("Catatan otomatis tidak bisa dihapus dari sini. Ubah lewat pesanan atau belanjanya.");
    done();
    return undefined;
  }, "Catatan dihapus");
}

/* ---------- Tim dan tugas ---------- */

export async function moveTask(id: string, to: "antre" | "jalan" | "beres"): Promise<Result> {
  return run(async () => {
    const s = await guard();
    z.enum(["antre", "jalan", "beres"]).parse(to);
    await tx(async (q) => {
      const [t] = await q<{ title: string; assignee_id: string | null; batch_id: string | null; status: string }>("select title, assignee_id, batch_id, status from tasks where id=$1 and shop_id=$2 for update", [v.id.parse(id), s.shopId]);
      if (!t) throw new Oops("Tugas ini sudah tidak ada.");
      const boss = s.isOwner || s.perms.includes("brigade.atur");
      if (t.assignee_id !== s.memberId && !boss) throw new Oops("Ini tugas anggota lain.");
      if (t.batch_id) throw new Oops("Tugas membuat roti mengikuti Jadwal Produksi. Jalankan dari sana supaya stoknya ikut tercatat.");
      if (t.status === to) return;
      await q("update tasks set status=$2, done_at = case when $2='beres' then now() else null end where id=$1", [id, to]);
      if (to === "beres") await notify(q, s.shopId, [{ kind: "tugas_beres", title: `${s.name} menyelesaikan: ${t.title}`, href: "/dapur/tim", dedupe: `beres:${id}:${Date.now()}`, except: s.memberId }]);
    });
    done();
    return undefined;
  });
}

export async function deleteTask(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("brigade.atur");
    await q("delete from tasks where id=$1 and shop_id=$2 and batch_id is null", [v.id.parse(id), s.shopId]);
    done();
    return undefined;
  }, "Tugas dihapus");
}

const Member = z.object({
  id: z.string().max(80).optional(),
  name: v.name("Nama anggota", 60),
  title: v.name("Peran", 40),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{4,30}$/, "Nama pengguna 4 sampai 30 huruf kecil, angka, titik, atau garis.").optional(),
  password: z.string().max(72).optional(),
  perms: z.array(z.string()).max(40),
  active: z.boolean().default(true),
});

export async function saveMember(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("pemilik");
    const d = Member.parse(input);
    if (d.password && d.password.length < 8) throw new Oops("Kata sandi minimal 8 karakter.");
    const perms = JSON.stringify(normalizePerms(d.perms));
    await tx(async (q) => {
      if (d.id) {
        const [m] = await q<{ user_id: string }>("update members set title=$3, perms=$4::text::jsonb, active=$5 where id=$1 and shop_id=$2 and role='anggota' returning user_id", [d.id, s.shopId, d.title, perms, d.active]);
        if (!m) throw new Oops("Anggota tidak ditemukan.");
        await q("update users set name=$2 where id=$1", [m.user_id, d.name]);
        if (d.password) await q("update users set pass_hash=$2 where id=$1", [m.user_id, await bcrypt.hash(d.password, 10)]);
        if (!d.active) await q("update tasks set assignee_id=null where assignee_id=$1 and status<>'beres'", [d.id]);
        return;
      }
      if (!d.username || !d.password) throw new Oops("Isi nama pengguna dan kata sandi untuk anggota baru.");
      if (s.isGuest) throw new Oops("Di mode coba, akun anggota baru tidak bisa dibuat. Izin Bagas dan Nadia tetap bisa kamu ubah.");
      if ((await q("select 1 from users where username=$1", [d.username])).length) throw new Oops("Nama pengguna itu sudah dipakai.");
      const [n] = await q<{ n: number }>("select count(*)::int as n from members where shop_id=$1", [s.shopId]);
      if (n.n >= 30) throw new Oops("Satu toko bisa memiliki paling banyak 30 anggota.");
      const user = newId();
      await q("insert into users (id, username, name, pass_hash) values ($1,$2,$3,$4)", [user, d.username, d.name, await bcrypt.hash(d.password, 10)]);
      await q("insert into members (id, shop_id, user_id, role, title, perms) values ($1,$2,$3,'anggota',$4,$5::text::jsonb)", [newId(), s.shopId, user, d.title, perms]);
    });
    done();
    return undefined;
  }, "Anggota tersimpan");
}

/** Pemilik di ruang coba bisa berpindah peran untuk merasakan tampilan anggota. */
export async function switchRole(memberId: string): Promise<Result> {
  return run(async () => {
    const s = await guard();
    if (!s.isGuest) throw new Oops("Hanya tersedia di mode coba.");
    const m = await one<{ id: string }>("select id from members where id=$1 and shop_id=$2 and active", [v.id.parse(memberId), s.shopId]);
    if (!m) throw new Oops("Anggota tidak ditemukan.");
    await startSession(m.id);
    done();
    return undefined;
  });
}

/* ---------- Pengaturan ---------- */

const Day = z.object({ open: v.time, close: v.time, off: z.boolean() });
const Profile = z.object({ name: v.name("Nama toko", 60), tagline: v.optional(120), phone: v.phone, address: v.optional(200), city: v.optional(60), instagram: z.string().trim().max(40).transform((s) => s.replace(/^@/, "")) });
const Times = z.object({ kitchenOpen: v.time, kitchenClose: v.time, hours: z.array(Day).length(7) })
  .refine((d) => d.kitchenOpen < d.kitchenClose, { message: "Jam dapur tutup harus setelah jam mulai." })
  .refine((d) => d.hours.every((h) => h.off || h.open < h.close), { message: "Jam toko tutup harus setelah jam buka." })
  .refine((d) => d.hours.some((h) => !h.off), { message: "Toko perlu buka minimal satu hari." });
const Discount = z.object({ auto: z.boolean(), start: v.int("Mulai diskon", 15, 90), from: v.int("Diskon awal", 5, 90), to: v.int("Diskon paling besar", 5, 90) }).refine((d) => d.from <= d.to, { message: "Diskon paling besar tidak boleh di bawah diskon awal." });
const Costs = z.object({
  wagePerHour: v.int("Upah per jam", 0, 1_000_000), energyPerHour: v.int("Biaya oven per jam", 0, 1_000_000), lossPct: v.decimal("Bahan terbuang", 0, 50), marginPct: v.decimal("Target untung", 0, 500),
  rentMonth: v.int("Biaya tempat", 0, 1_000_000_000), piecesMonth: v.int("Roti terjual sebulan", 0, 1_000_000),
}).refine((d) => !d.rentMonth || d.piecesMonth > 0, { message: "Isi perkiraan roti terjual sebulan supaya biaya tempat bisa dibagi." });

/** Setiap bagian pengaturan disimpan sendiri-sendiri. */
export async function saveSettings(part: "toko" | "jam" | "diskon" | "biaya", input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("pemilik");
    const set = (cols: string, vals: unknown[]) => q(`update shops set ${cols} where id=$1`, [s.shopId, ...vals]);
    if (part === "toko") {
      const d = Profile.parse(input);
      await set("name=$2, tagline=$3, phone=$4, address=$5, city=$6, instagram=$7", [d.name, d.tagline, d.phone, d.address, d.city, d.instagram]);
    } else if (part === "jam") {
      const d = Times.parse(input);
      await set("kitchen_open=$2, kitchen_close=$3, hours=$4::text::jsonb", [d.kitchenOpen, d.kitchenClose, JSON.stringify(d.hours)]);
    } else if (part === "diskon") {
      const d = Discount.parse(input);
      await set("disc_auto=$2, disc_start=$3, disc_from=$4, disc_to=$5", [d.auto, d.start, d.from, d.to]);
    } else if (part === "biaya") {
      const d = Costs.parse(input);
      await set("wage_per_hour=$2, energy_per_hour=$3, loss_pct=$4, margin_pct=$5, rent_month=$6, pieces_month=$7", [d.wagePerHour, d.energyPerHour, d.lossPct, d.marginPct, d.rentMonth, d.piecesMonth]);
    } else throw new Oops("Bagian pengaturan tidak dikenal.");
    revalidatePath("/", "layout");
    return undefined;
  }, "Pengaturan tersimpan");
}

export async function saveOven(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("pemilik");
    const d = z.object({ id: z.string().max(80).optional(), name: v.name("Nama oven", 40), trays: v.int("Jumlah loyang", 1, 40) }).parse(input);
    if (d.id) await q("update ovens set name=$3, trays=$4 where id=$1 and shop_id=$2", [d.id, s.shopId, d.name, d.trays]);
    else await q("insert into ovens (id, shop_id, name, trays) values ($1,$2,$3,$4)", [newId(), s.shopId, d.name, d.trays]);
    done();
    return undefined;
  }, "Oven tersimpan");
}

export async function deleteOven(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("pemilik");
    await tx(async (q) => {
      if ((await q("select 1 from batches where oven_id=$1 and shop_id=$2 and status in ('rencana','aduk','panggang') limit 1", [v.id.parse(id), s.shopId])).length) throw new Oops("Oven ini masih punya jadwal. Pindahkan jadwalnya dulu.");
      const [n] = await q<{ n: number }>("select count(*)::int as n from ovens where shop_id=$1", [s.shopId]);
      if (n.n <= 1) throw new Oops("Sisakan minimal satu oven supaya jadwal bisa dihitung.");
      await q("delete from ovens where id=$1 and shop_id=$2", [id, s.shopId]);
    });
    done();
    return undefined;
  }, "Oven dihapus");
}

export async function changePassword(current: string, next: string): Promise<Result> {
  return run(async () => {
    const s = await guard();
    if (s.isGuest || s.memberId.startsWith(`${DEMO.prefix}-`)) throw new Oops("Kata sandi akun contoh tidak bisa diganti.");
    if (typeof next !== "string" || next.length < 8 || next.length > 72) throw new Oops("Kata sandi baru 8 sampai 72 karakter.");
    const u = await one<{ pass_hash: string }>("select pass_hash from users where id=$1", [s.userId]);
    if (!u || !(await bcrypt.compare(String(current), u.pass_hash))) throw new Oops("Kata sandi lama tidak cocok.");
    await q("update users set pass_hash=$2 where id=$1", [s.userId, await bcrypt.hash(next, 10)]);
    return undefined;
  }, "Kata sandi diganti");
}

/** Mengembalikan akun contoh bersama ke isi awal. */
export async function resetDemo(): Promise<Result> {
  return run(async () => {
    const s = await guard("pemilik");
    if (!s.shopId.startsWith(`${DEMO.prefix}-`)) throw new Oops("Hanya untuk akun contoh.");
    await ensureDemo(await getDb(), true);
    revalidatePath("/", "layout");
    return undefined;
  }, "Data contoh dikembalikan seperti semula");
}

/* ---------- Notifikasi ---------- */

export async function readNotifs(ids: string[] | "semua"): Promise<Result> {
  return run(async () => {
    const s = await guard();
    if (ids === "semua") await q("update notifications set read_at=now() where member_id=$1 and read_at is null", [s.memberId]);
    else await q("update notifications set read_at=now() where member_id=$1 and id = any($2::text[]) and read_at is null", [s.memberId, z.array(z.string()).max(100).parse(ids)]);
    return undefined;
  });
}
export async function muteNotifs(kinds: string[]): Promise<Result> {
  return run(async () => {
    const s = await guard();
    const clean = NOTIF_KINDS.filter((k) => kinds.includes(k));
    await q("update members set muted=$2::text::jsonb where id=$1", [s.memberId, JSON.stringify(clean)]);
    done();
    return undefined;
  }, "Pilihan notifikasi tersimpan");
}

/* ---------- Website toko ---------- */

export async function saveSite(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("enseigne.kelola");
    const doc = cleanDoc(input);
    if (!doc) throw new Oops("Isi website tidak terbaca. Muat ulang editor.");
    await q("update shops set site_draft=$2::text::jsonb where id=$1", [s.shopId, JSON.stringify(doc)]);
    return undefined;
  });
}

export async function publishSite(input: unknown, slugRaw: string): Promise<Result<{ slug: string }>> {
  return run(async () => {
    const s = await guard("enseigne.kelola");
    const doc = cleanDoc(input);
    if (!doc) throw new Oops("Isi website tidak terbaca. Muat ulang editor.");
    const slug = slugify(slugRaw);
    if (slug.length < 3) throw new Oops("Alamat website minimal 3 huruf.");
    if (await one("select 1 from shops where slug=$1 and id<>$2", [slug, s.shopId])) throw new Oops("Alamat itu sudah dipakai toko lain.");
    await q("update shops set site_draft=$2::text::jsonb, site_live=$2::text::jsonb, slug=$3, published_at=now() where id=$1", [s.shopId, JSON.stringify(doc), slug]);
    revalidatePath("/", "layout");
    return { slug };
  }, "Website terbit");
}

export async function unpublishSite(): Promise<Result> {
  return run(async () => {
    const s = await guard("enseigne.kelola");
    await q("update shops set published_at=null where id=$1", [s.shopId]);
    revalidatePath("/", "layout");
    return undefined;
  }, "Website ditutup sementara");
}

const SIGNATURE: Record<string, (b: Buffer) => boolean> = {
  "image/webp": (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/png": (b) => b.subarray(1, 4).toString() === "PNG",
};
/** Gambar sudah dikecilkan di browser. Di sini jenis berkas diperiksa dari isinya, bukan dari namanya. */
export async function uploadImage(fd: FormData): Promise<Result<{ id: string; url: string }>> {
  return run(async () => {
    const s = await guard();
    if (!s.isOwner && !s.perms.includes("enseigne.kelola") && !s.perms.includes("vitrine.kelola")) throw new Oops("Akunmu belum punya izin mengunggah foto.");
    const f = fd.get("file");
    if (!(f instanceof File)) throw new Oops("Pilih foto dulu.");
    if (f.size > 1_500_000) throw new Oops("Foto terlalu besar. Maksimal 1,5 MB.");
    const buf = Buffer.from(await f.arrayBuffer());
    if (!SIGNATURE[f.type]?.(buf)) throw new Oops("Gunakan foto JPG, PNG, atau WebP.");
    const [n] = await q<{ n: number }>("select count(*)::int as n from images where shop_id=$1", [s.shopId]);
    if (n.n >= (s.isGuest ? 12 : 200)) throw new Oops("Batas jumlah foto sudah tercapai.");
    const id = newId();
    await q("insert into images (id, shop_id, mime, data) values ($1,$2,$3,decode($4,'base64'))", [id, s.shopId, f.type, buf.toString("base64")]);
    return { id, url: `/api/gambar/${id}` };
  });
}
