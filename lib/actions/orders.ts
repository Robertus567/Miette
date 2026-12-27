"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MIN } from "@/lib/core/time";
import { rupiah } from "@/lib/core/format";
import { can } from "@/lib/core/perms";
import { guard, Oops } from "@/lib/server/auth";
import { newId, tx } from "@/lib/server/db";
import { notify } from "@/lib/server/notify";
import * as v from "@/lib/server/guard-schema";
import { run, type Result } from "@/lib/server/result";
import { createOrder, editOrder, METHODS, moveOrder, pay, refund } from "@/lib/server/services/orders";

const Item = z.object({ productId: z.string().max(80).nullish(), lotId: z.string().max(80).nullish(), name: z.string().trim().max(80).optional(), price: z.number().int().min(0).max(100_000_000).optional(), qty: v.int("Jumlah", 1, 1000), note: v.optional(120) });
const Order = z.object({
  id: z.string().max(80).optional(),
  customer: v.name("Nama pemesan", 60),
  phone: v.phone.default(""),
  note: v.optional(400),
  dueAt: v.epoch,
  source: z.enum(["chat", "manual"]).default("manual"),
  items: z.array(Item).max(30, "Maksimal 30 baris produk."),
}).refine((d) => d.id || d.items.length > 0, { message: "Pilih minimal satu produk." });
const Pay = z.enum(METHODS, { message: "Pilih cara bayarnya." });

const done = () => revalidatePath("/dapur", "layout");

export async function saveOrder(input: unknown): Promise<Result<{ id: string }>> {
  return run(async () => {
    const s = await guard("comptoir.kelola");
    const d = Order.parse(input);
    if (!d.id && d.dueAt < Date.now() - 10 * MIN) throw new Oops("Jam ambil tidak boleh sebelum sekarang.");
    const id = await tx(async (q) => {
      if (d.id) {
        await editOrder(q, s.shopId, d.id, d);
        return d.id;
      }
      return (await createOrder(q, s.shopId, d, { memberId: s.memberId })).id;
    });
    done();
    return { id };
  }, "Pesanan tersimpan");
}

export async function setOrderStatus(id: string, to: "diproses" | "siap" | "selesai", direct = false): Promise<Result> {
  return run(async () => {
    const s = await guard("comptoir.kelola");
    z.enum(["diproses", "siap", "selesai"]).parse(to);
    await tx((q) => moveOrder(q, s.shopId, v.id.parse(id), to, s.name, { direct }));
    done();
    return undefined;
  });
}

export async function cancelOrder(id: string, giveMoneyBack: boolean): Promise<Result> {
  return run(async () => {
    const s = await guard("comptoir.kelola");
    await tx(async (q) => {
      const o = await moveOrder(q, s.shopId, v.id.parse(id), "batal", s.name);
      if (giveMoneyBack && o.paid > 0) {
        if (!can(s, "comptoir.bayar")) throw new Oops("Mengembalikan uang butuh izin mencatat pembayaran.");
        await refund(q, s.shopId, o, s.memberId);
      }
      await notify(q, s.shopId, [{ kind: "pesanan_batal", title: `Pesanan ${o.customer} dibatalkan`, body: `${o.code}, ${rupiah(o.total)}. Dibatalkan oleh ${s.name}.`, href: `/dapur/pesanan?pesanan=${o.id}`, dedupe: `batal:${o.id}`, except: s.memberId }]);
    });
    done();
    return undefined;
  }, "Pesanan dibatalkan");
}

export async function payOrder(id: string, received: number, method: string): Promise<Result<{ full: boolean; back: number }>> {
  return run(async () => {
    const s = await guard("comptoir.bayar");
    const n = v.int("Jumlah uang", 1, 1_000_000_000).parse(received);
    const m = Pay.parse(method);
    const r = await tx((q) => pay(q, s.shopId, v.id.parse(id), n, { method: m, memberId: s.memberId }));
    done();
    return r;
  });
}

/** Kasir: pembeli datang langsung, roti diambil dari etalase dan dibayar saat itu juga. */
export async function sellNow(input: unknown): Promise<Result<{ code: string; total: number; back: number }>> {
  return run(async () => {
    const s = await guard("comptoir.bayar");
    const d = z.object({ customer: z.string().trim().max(60).default(""), items: z.array(Item).min(1, "Pilih minimal satu roti.").max(30), received: v.int("Uang diterima", 0, 1_000_000_000), method: Pay }).parse(input);
    const r = await tx(async (q) => {
      const o = await createOrder(q, s.shopId, { customer: d.customer || "Pembeli toko", phone: "", note: "", dueAt: Date.now(), source: "kasir", items: d.items });
      if (d.received < o.total) throw new Oops(`Uangnya kurang ${rupiah(o.total - d.received)}.`);
      await moveOrder(q, s.shopId, o.id, "siap", s.name);
      await moveOrder(q, s.shopId, o.id, "selesai", s.name);
      const p = o.total > 0 ? await pay(q, s.shopId, o.id, d.received, { method: d.method, memberId: s.memberId }) : { back: 0 };
      return { code: o.code, total: o.total, back: p.back };
    });
    done();
    return r;
  });
}

export async function assignOrderTask(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("brigade.atur");
    const d = z.object({ orderId: z.string().max(80).nullish(), title: v.name("Judul tugas", 120), detail: v.optional(300), assigneeId: v.id, dueAt: z.number().nullable() }).parse(input);
    await tx(async (q) => {
      const [m] = await q("select id from members where id=$1 and shop_id=$2 and active", [d.assigneeId, s.shopId]);
      if (!m) throw new Oops("Pilih anggota yang akan mengerjakan.");
      if (d.orderId && !(await q("select 1 from orders where id=$1 and shop_id=$2", [d.orderId, s.shopId])).length) throw new Oops("Pesanan tidak ditemukan.");
      const id = newId();
      await q("insert into tasks (id, shop_id, title, detail, order_id, assignee_id, created_by, due_at) values ($1,$2,$3,$4,$5,$6,$7,to_timestamp($8::float8/1000))", [id, s.shopId, d.title, d.detail, d.orderId ?? null, d.assigneeId, s.memberId, d.dueAt]);
      await notify(q, s.shopId, [{ kind: "tugas_baru", to: d.assigneeId, except: s.memberId, title: `Tugas baru: ${d.title}`, body: d.detail || `Dari ${s.name}.`, href: "/dapur/tim", dedupe: `tugas:${id}` }]);
    });
    done();
    return undefined;
  }, "Tugas dibagikan");
}
