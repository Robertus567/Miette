"use server";
import { z } from "zod";
import { HOUR, MIN, duration, whenIn } from "@/lib/core/time";
import { cleanHours, closedReason } from "@/lib/core/hours";
import { clientIp, Oops, rateLimit } from "@/lib/server/auth";
import { tx } from "@/lib/server/db";
import * as v from "@/lib/server/guard-schema";
import { run, type Result } from "@/lib/server/result";
import { createOrder } from "@/lib/server/services/orders";
import { feasible } from "@/lib/server/services/oven";

const Order = z.object({
  slug: z.string().max(60),
  customer: v.name("Nama", 60),
  phone: z.string().trim().max(20).refine((s) => s.replace(/\D/g, "").length >= 9, "Isi nomor WhatsApp yang bisa dihubungi."),
  note: v.optional(400),
  dueAt: v.epoch,
  items: z.array(z.object({ productId: v.id, lotId: z.string().max(80).nullish(), qty: v.int("Jumlah", 1, 200), price: z.number().int().min(0), note: v.optional(120) })).min(1, "Pilih minimal satu roti.").max(20),
  // Kolom jebakan: tidak terlihat oleh manusia, sering diisi oleh bot.
  website: z.string().max(0, "Permintaan ditolak.").default(""),
});

export async function placeOrder(input: unknown): Promise<Result<{ code: string; total: number }>> {
  return run(async () => {
    const d = Order.parse(input);
    await rateLimit(`pesan:${await clientIp()}`, 12, 900);
    return tx(async (q) => {
      // Baris toko dikunci supaya dua pesanan bersamaan tidak memakai sisa kapasitas oven yang sama.
      const [s] = await q<{ id: string; hours: unknown }>("select id, hours from shops where slug=$1 and published_at is not null for update", [d.slug]);
      if (!s) throw new Oops("Toko ini sedang tidak menerima pesanan.");
      const now = Date.now();
      if (d.dueAt < now + 20 * MIN) throw new Oops("Pilih jam ambil minimal 20 menit dari sekarang.");
      if (d.dueAt > now + 60 * 24 * HOUR) throw new Oops("Pesanan paling jauh 60 hari ke depan.");
      const hours = cleanHours(s.hours);
      const shut = closedReason(hours, d.dueAt);
      if (shut) throw new Oops(shut);
      const fresh = d.items.filter((i) => !i.lotId);
      const lead = await q<{ name: string; lead_hours: number }>("select name, lead_hours from products where shop_id=$1 and id = any($2::text[]) and lead_hours > 0", [s.id, fresh.map((i) => i.productId)]);
      for (const p of lead) if (d.dueAt < now + p.lead_hours * HOUR) throw new Oops(`${p.name} perlu dipesan minimal ${duration(p.lead_hours * 60)} sebelumnya. Paling cepat ${whenIn(now + p.lead_hours * HOUR)}.`, now + p.lead_hours * HOUR);
      if (fresh.length) {
        const f = await feasible(q, s.id, fresh, d.dueAt, (t) => !closedReason(hours, t));
        if (!f.ok) throw new Oops(f.readyAt ? `Dapur kami penuh untuk jam itu. Pesanan ini paling cepat siap ${whenIn(f.readyAt)}.` : "Dapur sedang tidak menerima pesanan baru. Hubungi toko lewat WhatsApp.", f.readyAt ?? undefined);
      }
      const o = await createOrder(q, s.id, { ...d, source: "website" });
      return { code: o.code, total: o.total };
    });
  });
}
