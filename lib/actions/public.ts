"use server";
import { z } from "zod";
import { HOUR, MIN, atClock, dayName, duration, weekday, when } from "@/lib/core/time";
import { clientIp, Oops, rateLimit } from "@/lib/server/auth";
import { tx } from "@/lib/server/db";
import * as v from "@/lib/server/guard-schema";
import { run, type Result } from "@/lib/server/result";
import { createOrder } from "@/lib/server/services/orders";
import { feasible } from "@/lib/server/services/oven";
import { closedList } from "@/lib/server/store";

const Order = z.object({
  slug: z.string().max(60),
  customer: v.name("Nama", 60),
  phone: z.string().trim().max(20).refine((s) => s.replace(/\D/g, "").length >= 9, "Isi nomor WhatsApp yang bisa dihubungi."),
  method: z.enum(["ambil", "antar"]),
  address: v.optional(200),
  note: v.optional(400),
  dueAt: v.epoch,
  items: z.array(z.object({ productId: v.id, lotId: z.string().max(80).nullish(), qty: v.int("Jumlah", 1, 200), note: v.optional(120) })).min(1, "Pilih minimal satu roti.").max(20),
  // Kolom jebakan: tidak terlihat oleh manusia, sering diisi oleh bot.
  website: z.string().max(0, "Permintaan ditolak.").default(""),
});

export async function placeOrder(input: unknown): Promise<Result<{ code: string; total: number }>> {
  return run(async () => {
    const d = Order.parse(input);
    if (d.method === "antar" && d.address.length < 6) throw new Oops("Isi alamat pengantaran dengan lengkap.");
    await rateLimit(`pesan:${await clientIp()}`, 12, 900);
    return tx(async (q) => {
      // Baris toko dikunci supaya dua pesanan bersamaan tidak memakai sisa kapasitas oven yang sama.
      const [s] = await q<{ id: string; store_open: string; store_close: string; closed_days: string }>("select id, store_open, store_close, closed_days from shops where slug=$1 and published_at is not null for update", [d.slug]);
      if (!s) throw new Oops("Toko ini sedang tidak menerima pesanan.");
      const now = Date.now();
      if (d.dueAt < now + 20 * MIN) throw new Oops("Pilih jam ambil minimal 20 menit dari sekarang.");
      if (d.dueAt > now + 60 * 24 * HOUR) throw new Oops("Pesanan paling jauh 60 hari ke depan.");
      if (closedList(s.closed_days).includes(weekday(d.dueAt))) throw new Oops(`Toko tutup setiap hari ${dayName(weekday(d.dueAt))}. Pilih hari lain.`);
      if (d.dueAt < atClock(d.dueAt, s.store_open) || d.dueAt > atClock(d.dueAt, s.store_close)) throw new Oops(`Pilih jam antara ${s.store_open.replace(":", ".")} dan ${s.store_close.replace(":", ".")}.`);
      const fresh = d.items.filter((i) => !i.lotId);
      const lead = await q<{ name: string; lead_hours: number }>("select name, lead_hours from products where shop_id=$1 and id = any($2::text[]) and lead_hours > 0", [s.id, fresh.map((i) => i.productId)]);
      for (const p of lead) if (d.dueAt < now + p.lead_hours * HOUR) throw new Oops(`${p.name} perlu dipesan minimal ${duration(p.lead_hours * 60)} sebelumnya. Paling cepat ${when(now + p.lead_hours * HOUR).toLowerCase()}.`);
      if (d.items.some((i) => i.lotId)) {
        const lots = await q<{ best_until: string }>("select best_until from product_lots where shop_id=$1 and id = any($2::text[])", [s.id, d.items.map((i) => i.lotId ?? "")]);
        const until = Math.min(...lots.map((l) => Date.parse(l.best_until)));
        if (d.dueAt > until) throw new Oops(`Roti hemat hanya bisa diambil sebelum ${when(until).toLowerCase()}. Pisahkan pesanannya bila ingin mengambil roti lain nanti.`);
      }
      if (fresh.length) {
        const f = await feasible(q, s.id, fresh, d.dueAt);
        if (!f.ok) throw new Oops(f.readyAt ? `Oven kami penuh untuk jam itu. Pesanan ini paling cepat siap ${when(Math.ceil(f.readyAt / (15 * MIN)) * 15 * MIN).toLowerCase()}.` : "Dapur sedang tidak menerima pesanan baru. Hubungi toko lewat WhatsApp.");
      }
      const o = await createOrder(q, s.id, { ...d, source: "website" });
      return { code: o.code, total: o.total };
    });
  });
}
