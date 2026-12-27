"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dayKey } from "@/lib/core/time";
import { isArt } from "@/lib/core/art";
import { can } from "@/lib/core/perms";
import { guard, Oops } from "@/lib/server/auth";
import { newId, q, tx } from "@/lib/server/db";
import { checkIngredients } from "@/lib/server/notify";
import * as v from "@/lib/server/guard-schema";
import { run, type Result } from "@/lib/server/result";
import { liveLots } from "@/lib/server/services/lots";
import * as oven from "@/lib/server/services/oven";

const done = () => revalidatePath("/dapur", "layout");

/* ---------- Jadwal produksi ---------- */

export async function scheduleSuggested(keys: string[], assignee: string | null): Promise<Result<{ n: number }>> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    const wanted = z.array(z.string().max(200)).max(200).parse(keys);
    const n = await tx(async (q) => {
      await checkMember(q, s.shopId, assignee);
      const list = (await oven.suggest(q, s.shopId)).filter((l) => wanted.includes(l.key));
      if (!list.length) throw new Oops("Kebutuhannya sudah terpenuhi. Muat ulang untuk melihat jadwal terbaru.");
      await oven.addBatches(q, s.shopId, list, assignee, s);
      return list.length;
    });
    done();
    return { n };
  });
}

export async function previewSlot(productId: string, qty: number, readyBy: number): Promise<Result<oven.Suggestion[]>> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    return tx((q) => oven.findSlot(q, s.shopId, v.id.parse(productId), v.int("Jumlah", 1, 500).parse(qty), v.epoch.parse(readyBy)));
  });
}

export async function addExtraBatch(productId: string, qty: number, readyBy: number, assignee: string | null): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    await tx(async (q) => {
      await checkMember(q, s.shopId, assignee);
      const list = await oven.findSlot(q, s.shopId, v.id.parse(productId), v.int("Jumlah", 1, 500).parse(qty), v.epoch.parse(readyBy));
      await oven.addBatches(q, s.shopId, list, assignee, s);
    });
    done();
    return undefined;
  }, "Masuk ke jadwal");
}

async function checkMember(query: typeof q, shopId: string, id: string | null) {
  if (id && !(await query("select 1 from members where id=$1 and shop_id=$2 and active", [id, shopId])).length) throw new Oops("Anggota tidak ditemukan.");
}

export async function batchStep(id: string, step: "aduk" | "panggang", ): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    await tx((q) => (step === "aduk" ? oven.startMixing(q, s.shopId, v.id.parse(id), s.name) : oven.putInOven(q, s.shopId, v.id.parse(id))));
    done();
    return undefined;
  }, step === "aduk" ? "Stok bahan sudah dikurangi sesuai resep" : "Waktu oven mulai dihitung");
}

export async function batchDone(id: string, good: number): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    await tx((q) => oven.finishBatch(q, s.shopId, v.id.parse(id), v.int("Jumlah", 0, 1000).parse(good), s));
    done();
    return undefined;
  }, "Roti masuk ke etalase");
}

export async function batchMove(id: string, ovenId: string | null, start: number, qty: number, assignee: string | null): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    await tx(async (q) => {
      await checkMember(q, s.shopId, assignee);
      await oven.rescheduleBatch(q, s.shopId, v.id.parse(id), ovenId, v.epoch.parse(start), v.int("Jumlah", 1, 500).parse(qty));
      await oven.assignBatch(q, s.shopId, id, assignee, s.memberId);
    });
    done();
    return undefined;
  }, "Jadwal diperbarui");
}

export async function batchCancel(id: string, restore: boolean): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    await tx((q) => oven.cancelBatch(q, s.shopId, v.id.parse(id), restore, s.name));
    done();
    return undefined;
  }, "Jadwal dibatalkan");
}

/** Memakai susunan baru untuk jadwal yang terlewat atau bertabrakan. */
export async function useNewPlan(): Promise<Result> {
  return run(async () => {
    const s = await guard("fournee.kelola");
    const n = await tx((q) => oven.applyReplan(q, s.shopId, s));
    if (!n) throw new Oops("Jadwalnya sudah rapi. Tidak ada yang perlu diganti.");
    done();
    return undefined;
  }, "Jadwal baru dipakai");
}

/* ---------- Stok bahan ---------- */

const Ingredient = z.object({
  id: z.string().max(80).optional(),
  name: v.name("Nama bahan", 60),
  category: v.name("Kelompok", 40),
  unit: z.enum(["g", "ml", "butir", "pcs", "lembar"]),
  minQty: v.decimal("Batas aman", 0, 10_000_000),
  unitCost: v.decimal("Harga per satuan", 0, 10_000_000),
  startQty: v.decimal("Stok awal", 0, 10_000_000).default(0),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
});

export async function saveIngredient(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("garde.kelola");
    const d = Ingredient.parse(input);
    await tx(async (q) => {
      const [dup] = await q("select id from ingredients where shop_id=$1 and lower(name)=lower($2) and id<>$3", [s.shopId, d.name, d.id ?? ""]);
      if (dup) throw new Oops(`${d.name} sudah ada di rak.`);
      if (d.id) {
        const [ok] = await q("update ingredients set name=$3, category=$4, unit=$5, min_qty=$6, unit_cost=$7 where id=$1 and shop_id=$2 returning id", [d.id, s.shopId, d.name, d.category, d.unit, d.minQty, d.unitCost]);
        if (!ok) throw new Oops("Bahan tidak ditemukan.");
      } else {
        const id = newId();
        await q("insert into ingredients (id, shop_id, name, category, unit, min_qty, unit_cost) values ($1,$2,$3,$4,$5,$6,$7)", [id, s.shopId, d.name, d.category, d.unit, d.minQty, d.unitCost]);
        if (d.startQty > 0) {
          await q("insert into ingredient_lots (id, ingredient_id, qty, expires_on) values ($1,$2,$3,$4::date)", [newId(), id, d.startQty, d.expiresOn ?? null]);
          await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, by_name) values ($1,$2,$3,$4,'Stok awal',$5)", [newId(), s.shopId, id, d.startQty, s.name]);
        }
      }
      await checkIngredients(q, s.shopId);
    });
    done();
    return undefined;
  }, "Bahan tersimpan");
}

/** Belanja: menambah stok, menghitung ulang harga rata-rata, dan mencatat uang keluar. */
export async function buyIngredient(input: unknown): Promise<Result> {
  return run(async () => {
    const s = await guard("garde.kelola");
    const d = z.object({ id: v.id, qty: v.decimal("Jumlah", 0.01, 10_000_000), total: v.int("Total harga", 0, 1_000_000_000), expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.").nullish() }).parse(input);
    if (d.expiresOn && d.expiresOn < dayKey(Date.now())) throw new Oops("Tanggal kedaluwarsanya sudah lewat. Periksa lagi kemasannya.");
    await tx(async (q) => {
      const [i] = await q<{ name: string; unit: string; unit_cost: number; stock: number }>(
        "select i.name, i.unit, i.unit_cost, coalesce((select sum(qty) from ingredient_lots where ingredient_id=i.id),0)::float8 as stock from ingredients i where i.id=$1 and i.shop_id=$2 for update",
        [d.id, s.shopId],
      );
      if (!i) throw new Oops("Bahan tidak ditemukan.");
      const cost = d.total > 0 ? (i.stock * i.unit_cost + d.total) / (i.stock + d.qty) : i.unit_cost;
      await q("update ingredients set unit_cost=$2 where id=$1", [d.id, cost]);
      await q("insert into ingredient_lots (id, ingredient_id, qty, expires_on) values ($1,$2,$3,$4::date)", [newId(), d.id, d.qty, d.expiresOn ?? null]);
      await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, by_name) values ($1,$2,$3,$4,'Belanja',$5)", [newId(), s.shopId, d.id, d.qty, s.name]);
      if (d.total > 0) await q("insert into transactions (id, shop_id, kind, category, amount, note, auto) values ($1,$2,'keluar','Belanja bahan',$3,$4,true)", [newId(), s.shopId, d.total, `${i.name} ${d.qty.toLocaleString("id-ID")} ${i.unit}`]);
    });
    done();
    return undefined;
  }, "Belanja tercatat di Stok dan Keuangan");
}

/** Samakan catatan dengan isi rak: hasil hitung fisik menggantikan stok yang tercatat. */
export async function countIngredient(id: string, actual: number): Promise<Result> {
  return run(async () => {
    const s = await guard("garde.kelola");
    const n = v.decimal("Jumlah", 0, 10_000_000).parse(actual);
    await tx(async (q) => {
      const [i] = await q("select id from ingredients where id=$1 and shop_id=$2 for update", [v.id.parse(id), s.shopId]);
      if (!i) throw new Oops("Bahan tidak ditemukan.");
      const lots = await q<{ id: string; qty: number }>("select id, qty from ingredient_lots where ingredient_id=$1 and qty>0 and (expires_on is null or expires_on >= $2::date) order by expires_on asc nulls last", [id, dayKey(Date.now())]);
      const have = lots.reduce((a, l) => a + l.qty, 0);
      let diff = have - n;
      if (Math.abs(diff) < 0.001) return;
      if (diff < 0) await q("insert into ingredient_lots (id, ingredient_id, qty) values ($1,$2,$3)", [newId(), id, -diff]);
      for (const l of lots) {
        if (diff <= 0) break;
        const cut = Math.min(l.qty, diff);
        await q("update ingredient_lots set qty=qty-$2 where id=$1", [l.id, cut]);
        diff -= cut;
      }
      await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, by_name) values ($1,$2,$3,$4,'Hitung ulang rak',$5)", [newId(), s.shopId, id, n - have, s.name]);
      await checkIngredients(q, s.shopId);
    });
    done();
    return undefined;
  }, "Stok disesuaikan");
}

export async function dropExpired(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("garde.kelola");
    await tx(async (q) => {
      const rows = await q<{ qty: number }>("update ingredient_lots l set qty=0 from ingredients i, (select id, qty as old from ingredient_lots) o where o.id=l.id and l.ingredient_id=i.id and i.id=$1 and i.shop_id=$2 and l.qty>0 and l.expires_on < $3::date returning o.old as qty", [v.id.parse(id), s.shopId, dayKey(Date.now())]);
      const total = rows.reduce((a, r) => a + r.qty, 0);
      if (!total) throw new Oops("Tidak ada bahan yang kedaluwarsa.");
      await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, by_name) values ($1,$2,$3,$4,'Kedaluwarsa dibuang',$5)", [newId(), s.shopId, id, -total, s.name]);
    });
    done();
    return undefined;
  }, "Bahan kedaluwarsa disingkirkan");
}

export async function deleteIngredient(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("garde.kelola");
    await tx(async (q) => {
      const used = await q<{ name: string }>("select p.name from recipe_items r join products p on p.id=r.product_id where r.ingredient_id=$1 and p.shop_id=$2 and not p.archived", [v.id.parse(id), s.shopId]);
      if (used.length) throw new Oops(`Masih dipakai di resep ${used.map((u) => u.name).join(", ")}. Lepas dari resepnya dulu.`);
      await q("delete from ingredients where id=$1 and shop_id=$2", [id, s.shopId]);
    });
    done();
    return undefined;
  }, "Bahan dihapus");
}

/* ---------- Etalase dan menu ---------- */

const Product = z.object({
  id: z.string().max(80).optional(),
  name: v.name("Nama produk", 60),
  category: v.name("Kategori", 40),
  description: v.optional(300),
  price: v.int("Harga jual", 0, 100_000_000),
  art: z.string().refine(isArt, "Pilih gambar produk."),
  imageId: z.string().max(80).nullish(),
  yieldPcs: v.int("Isi satu adonan", 1, 1000),
  pcsPerTray: v.int("Isi satu loyang", 1, 500),
  prepMin: v.int("Lama menyiapkan", 1, 1440),
  bakeMin: v.int("Lama di oven", 0, 300),
  coolMin: v.int("Lama sampai siap diambil", 0, 720),
  chillOk: z.boolean(),
  bakeTemp: v.int("Suhu oven", 0, 350),
  laborMin: v.int("Menit kerja", 0, 1440),
  packagingCost: v.int("Biaya kemasan", 0, 1_000_000),
  shelfHours: v.int("Lama segar", 1, 2000),
  sellGap: v.decimal("Jeda berhenti dijual", 0, 200).nullable(),
  discountable: z.boolean(),
  leadHours: v.int("Minimal pesan", 0, 720),
  visible: z.boolean(),
  recipe: z.array(z.object({ ingredientId: v.id, qty: v.decimal("Takaran", 0.01, 1_000_000) })).max(40),
});

export async function saveProduct(input: unknown): Promise<Result<{ id: string }>> {
  return run(async () => {
    const s = await guard("vitrine.kelola");
    const d = Product.parse(input);
    const id = d.id ?? newId();
    await tx(async (q) => {
      const vals = [d.name, d.category, d.description, d.price, d.art, d.imageId ?? null, d.yieldPcs, d.pcsPerTray, d.prepMin, d.bakeMin, d.coolMin, d.chillOk, d.bakeTemp, d.laborMin, d.packagingCost, d.shelfHours, d.sellGap, d.discountable, d.leadHours, d.visible];
      if (d.imageId && !(await q("select 1 from images where id=$1 and shop_id=$2", [d.imageId, s.shopId])).length) throw new Oops("Foto tidak ditemukan. Unggah ulang.");
      const cols = ["name", "category", "description", "price", "art", "image_id", "yield_pcs", "pcs_per_tray", "prep_min", "bake_min", "cool_min", "chill_ok", "bake_temp", "labor_min", "packaging_cost", "shelf_hours", "sell_gap", "discountable", "lead_hours", "visible"];
      if (d.id) {
        const [ok] = await q(`update products set ${cols.map((c, i) => `${c}=$${i + 3}`).join(", ")} where id=$1 and shop_id=$2 returning id`, [id, s.shopId, ...vals]);
        if (!ok) throw new Oops("Produk tidak ditemukan.");
      } else await q(`insert into products (id, shop_id, ${cols.join(", ")}) values ($1,$2,${cols.map((_, i) => `$${i + 3}`).join(",")})`, [id, s.shopId, ...vals]);
      await q("delete from recipe_items where product_id=$1", [id]);
      const own = new Set((await q<{ id: string }>("select id from ingredients where shop_id=$1", [s.shopId])).map((r) => r.id));
      const recipe = new Map<string, number>();
      for (const r of d.recipe) if (own.has(r.ingredientId)) recipe.set(r.ingredientId, (recipe.get(r.ingredientId) ?? 0) + r.qty);
      for (const [ing, qty] of recipe) await q("insert into recipe_items (product_id, ingredient_id, qty) values ($1,$2,$3)", [id, ing, qty]);
    });
    done();
    return { id };
  }, "Menu tersimpan");
}

export async function archiveProduct(id: string): Promise<Result> {
  return run(async () => {
    const s = await guard("vitrine.kelola");
    await tx(async (q) => {
      const open = await q("select 1 from order_items i join orders o on o.id=i.order_id where i.product_id=$1 and o.shop_id=$2 and o.status in ('baru','diproses') limit 1", [v.id.parse(id), s.shopId]);
      if (open.length) throw new Oops("Produk ini masih ada di pesanan yang berjalan. Selesaikan dulu pesanannya.");
      const busy = await q("select 1 from batches where product_id=$1 and shop_id=$2 and status in ('rencana','aduk','panggang') limit 1", [id, s.shopId]);
      if (busy.length) throw new Oops("Produk ini masih ada di jadwal oven. Batalkan jadwalnya dulu.");
      await q("update products set archived=true, visible=false where id=$1 and shop_id=$2", [id, s.shopId]);
    });
    done();
    return undefined;
  }, "Menu dihapus dari daftar");
}

export async function setPrice(id: string, price: number): Promise<Result> {
  return run(async () => {
    const s = await guard("prix.pakai");
    if (!can(s, "vitrine.kelola")) throw new Oops("Mengganti harga jual butuh izin mengubah produk.");
    await q("update products set price=$3 where id=$1 and shop_id=$2", [v.id.parse(id), s.shopId, v.int("Harga", 0, 100_000_000).parse(price)]);
    done();
    return undefined;
  }, "Harga jual diperbarui");
}

/** Dari Takaran: takaran baru menggantikan resep menu yang sudah ada. */
export async function saveRecipe(productId: string, yieldPcs: number, lines: { ingredientId: string; qty: number }[]): Promise<Result> {
  return run(async () => {
    const s = await guard("vitrine.kelola");
    const list = z.array(z.object({ ingredientId: v.id, qty: v.decimal("Takaran", 0.01, 1_000_000) })).min(1, "Resepnya masih kosong.").max(40).parse(lines);
    const y = v.int("Jumlah roti", 1, 1000).parse(yieldPcs);
    await tx(async (q) => {
      const [p] = await q("update products set yield_pcs=$3 where id=$1 and shop_id=$2 and not archived returning id", [v.id.parse(productId), s.shopId, y]);
      if (!p) throw new Oops("Menu tidak ditemukan.");
      const own = await q<{ id: string }>("select id from ingredients where shop_id=$1 and id = any($2::text[])", [s.shopId, list.map((l) => l.ingredientId)]);
      if (own.length !== new Set(list.map((l) => l.ingredientId)).size) throw new Oops("Ada bahan yang belum terdaftar di Stok Bahan.");
      await q("delete from recipe_items where product_id=$1", [productId]);
      for (const l of list) await q("insert into recipe_items (product_id, ingredient_id, qty) values ($1,$2,$3)", [productId, l.ingredientId, l.qty]);
    });
    done();
    return undefined;
  }, "Resep menu diperbarui");
}

/* ---------- Roti sisa ---------- */

/** `pct` null mengembalikan harga ke aturan otomatis. */
export async function setDiscount(lotId: string, pct: number | null): Promise<Result> {
  return run(async () => {
    const s = await guard("sisa.kelola");
    const n = pct === null ? 0 : v.int("Diskon", 0, 90).parse(pct);
    await tx(async (q) => {
      const [l] = await q("update product_lots set discount_pct=$3, disc_manual=$4, disc_since = case when $3 > 0 then coalesce(disc_since, now()) end where id=$1 and shop_id=$2 and qty>0 and sell_until > now() returning id", [v.id.parse(lotId), s.shopId, n, pct !== null]);
      if (!l) throw new Oops("Roti ini sudah berhenti dijual atau habis.");
      await liveLots(q, s.shopId);
    });
    done();
    return undefined;
  }, pct === null ? "Diskon kembali otomatis" : pct ? "Harga hemat tampil di website dan kasir" : "Roti ini tidak didiskon");
}

export async function rescueLot(lotId: string, qty: number, action: "donasi" | "olah" | "buang", note: string): Promise<Result> {
  return run(async () => {
    const s = await guard("sisa.kelola");
    const n = v.int("Jumlah", 1, 1000).parse(qty);
    const a = z.enum(["donasi", "olah", "buang"]).parse(action);
    await tx(async (q) => {
      const [l] = await q<{ id: string; qty: number; best_until: string; product_id: string; name: string }>(
        "select l.id, l.qty, l.best_until, l.product_id, p.name from product_lots l join products p on p.id=l.product_id where l.id=$1 and l.shop_id=$2 for update of l",
        [v.id.parse(lotId), s.shopId],
      );
      if (!l || l.qty < n) throw new Oops("Jumlahnya melebihi roti yang tersisa.");
      if (a === "donasi" && Date.parse(l.best_until) <= Date.now()) throw new Oops("Roti yang lewat batas segar tidak layak didonasikan.");
      await q("update product_lots set qty=qty-$2 where id=$1", [lotId, n]);
      await q("insert into rescues (id, shop_id, product_id, name, qty, action, note) values ($1,$2,$3,$4,$5,$6,$7)", [newId(), s.shopId, l.product_id, l.name, n, a, v.optional(160).parse(note)]);
    });
    done();
    return undefined;
  }, action === "donasi" ? "Donasi dicatat" : action === "olah" ? "Dicatat sebagai bahan olahan" : "Dicatat sebagai terbuang");
}
