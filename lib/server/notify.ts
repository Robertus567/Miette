import "server-only";
import { HOUR, MIN, clock, dayKey, daysBetween, duration, ms, when } from "../core/time";
import { qtyUnit } from "../core/format";
import { freshness } from "../core/freshness";
import { findClashes } from "../core/oven";
import { NOTIF, type NotifKind } from "../core/notif";
import { newId, q as globalQ, type Q } from "./db";

type Msg = {
  kind: NotifKind;
  title: string;
  body?: string;
  href?: string;
  /** Kunci unik: kejadian yang sama tidak dikirim dua kali ke orang yang sama. */
  dedupe: string;
  /** Hanya untuk satu anggota (mis. tugas). Tanpa ini: semua yang berizin. */
  to?: string | null;
  /** Pelaku tidak perlu diberi tahu soal perbuatannya sendiri. */
  except?: string;
};

type Target = { id: string; role: string; perms: string[]; muted: string[] };

export async function notify(q: Q, shopId: string, msgs: Msg[]) {
  if (!msgs.length) return;
  const members = await q<Target>("select id, role, perms, muted from members where shop_id=$1 and active", [shopId]);
  const rows: Record<string, unknown>[] = [];
  for (const m of msgs) {
    const perm = NOTIF[m.kind].perm;
    for (const t of members) {
      if (m.to !== undefined ? t.id !== m.to : perm && t.role !== "pemilik" && !t.perms.includes(perm)) continue;
      if (t.id === m.except || t.muted.includes(m.kind)) continue;
      rows.push({ id: newId(), shop_id: shopId, member_id: t.id, kind: m.kind, title: m.title.slice(0, 140), body: (m.body ?? "").slice(0, 300), href: m.href ?? "", dedupe: m.dedupe });
    }
  }
  if (!rows.length) return;
  const cols = ["id", "shop_id", "member_id", "kind", "title", "body", "href", "dedupe"];
  const params: unknown[] = [];
  const values = rows.map((r) => `(${cols.map((c) => `$${params.push(r[c])}`).join(",")})`);
  await q(`insert into notifications (${cols.join(",")}) values ${values.join(",")} on conflict (member_id, dedupe) do nothing`, params);
}

/** Bahan yang menyentuh batas aman. Dipanggil sesudah stok berkurang dan saat ronda. */
export async function checkIngredients(q: Q, shopId: string) {
  const now = Date.now();
  const today = dayKey(now);
  const low = await q<{ id: string; name: string; unit: string; min_qty: number; stock: number }>(
    `select i.id, i.name, i.unit, i.min_qty, coalesce(sum(l.qty),0)::float8 as stock
     from ingredients i left join ingredient_lots l on l.ingredient_id=i.id and (l.expires_on is null or l.expires_on >= $2::date)
     where i.shop_id=$1 and i.min_qty > 0 group by i.id having coalesce(sum(l.qty),0) <= i.min_qty`,
    [shopId, today],
  );
  const stale = await q<{ id: string; ingredient_id: string; name: string; unit: string; qty: number; expires: string }>(
    `select l.id, i.id as ingredient_id, i.name, i.unit, l.qty, l.expires_on::text as expires
     from ingredient_lots l join ingredients i on i.id=l.ingredient_id
     where i.shop_id=$1 and l.qty > 0.001 and l.expires_on <= $2::date + 3`,
    [shopId, today],
  );
  const msgs: Msg[] = low.map((i) => {
    const out = i.stock <= 0.001;
    return {
      kind: "bahan_tipis",
      title: out ? `${i.name} habis` : `${i.name} tinggal ${qtyUnit(i.stock, i.unit)}`,
      body: out ? "Adonan yang memakainya tidak bisa dimulai sampai kamu belanja lagi." : `Batas amannya ${qtyUnit(i.min_qty, i.unit)}. Masukkan ke daftar belanja hari ini.`,
      href: `/dapur/garde-manger?bahan=${i.id}`,
      dedupe: `bahan:${i.id}:${out ? "habis" : "tipis"}:${today}`,
    };
  });
  for (const s of stale) {
    const d = daysBetween(today, s.expires);
    msgs.push({
      kind: "bahan_basi",
      title: d < 0 ? `${s.name} sudah kedaluwarsa` : d === 0 ? `${s.name} kedaluwarsa hari ini` : `${s.name} kedaluwarsa ${d} hari lagi`,
      body: d < 0 ? `${qtyUnit(s.qty, s.unit)} tidak ikut dihitung sebagai stok. Singkirkan dari rak.` : `Pakai ${qtyUnit(s.qty, s.unit)} ini lebih dulu, atau jadwalkan roti yang membutuhkannya.`,
      href: `/dapur/garde-manger?bahan=${s.ingredient_id}`,
      dedupe: `basi:${s.id}:${d < 0 ? "lewat" : "dekat"}`,
    });
  }
  await notify(q, shopId, msgs);
}

/**
 * Ronda: hal-hal yang terjadi karena waktu berjalan, bukan karena tombol ditekan.
 * Dibatasi sekali per 45 detik per toko, dan aman diulang karena setiap pesan punya kunci unik.
 */
export async function patrol(shopId: string) {
  const q = globalQ;
  const [turn] = await q("update shops set swept_at=now() where id=$1 and (swept_at is null or swept_at < now() - interval '45 seconds') returning id", [shopId]);
  if (!turn) return;
  const now = Date.now();
  const msgs: Msg[] = [];

  const orders = await q<{ id: string; code: string; customer: string; due_at: string; status: string }>(
    "select id, code, customer, due_at, status from orders where shop_id=$1 and status in ('baru','diproses','siap') and due_at < now() + interval '3 hours'",
    [shopId],
  );
  for (const o of orders) {
    const left = ms(o.due_at) - now;
    const href = `/dapur/comptoir?pesanan=${o.id}`;
    if (left < 0) msgs.push({ kind: "pesanan_lewat", title: `Pesanan ${o.customer} lewat jam ambil`, body: `Dijanjikan ${when(o.due_at, now)}. ${o.status === "siap" ? "Rotinya sudah siap, hubungi pembelinya." : "Belum ditandai siap."}`, href, dedupe: `lewat:${o.id}` });
    else if (o.status !== "siap") msgs.push({ kind: "pesanan_dekat", title: `Pesanan ${o.customer} diambil ${duration(left / MIN)} lagi`, body: `${o.code} dijanjikan pukul ${clock(o.due_at)} dan belum siap.`, href, dedupe: `dekat:${o.id}` });
  }

  const batches = await q<{ id: string; name: string; qty: number; status: string; oven_id: string; oven: string; prep_start: string; bake_start: string; bake_end: string }>(
    `select b.id, p.name, b.qty, b.status, b.oven_id, o.name as oven, b.prep_start, b.bake_start, b.bake_end
     from batches b join products p on p.id=b.product_id join ovens o on o.id=b.oven_id
     where b.shop_id=$1 and b.status in ('rencana','aduk','panggang') and b.prep_start < now() + interval '36 hours'`,
    [shopId],
  );
  for (const b of batches) {
    const href = `/dapur/fournee?jadwal=${b.id}`;
    const label = `${b.name} (${b.qty} buah)`;
    if (b.status === "rencana" && ms(b.prep_start) - now < 15 * MIN) msgs.push({ kind: "oven_mulai", title: `Waktunya mengaduk ${b.name}`, body: `${label} dijadwalkan mulai ${when(b.prep_start, now)} supaya masuk ${b.oven} pukul ${clock(b.bake_start)}.`, href, dedupe: `aduk:${b.id}` });
    if (b.status === "aduk" && ms(b.bake_start) - now < 10 * MIN) msgs.push({ kind: "oven_masuk", title: `${b.name} siap masuk oven`, body: `${b.oven} dijadwalkan pukul ${clock(b.bake_start)}. Panaskan oven dari sekarang.`, href, dedupe: `masuk:${b.id}` });
    if (b.status === "panggang" && ms(b.bake_end) - now < 1 * MIN) msgs.push({ kind: "oven_angkat", title: `Angkat ${b.name} sekarang`, body: `Waktu panggang selesai pukul ${clock(b.bake_end)}.`, href, dedupe: `angkat:${b.id}` });
  }
  const clash = findClashes(batches.map((b) => ({ id: b.id, ovenId: b.oven_id, bakeStart: ms(b.bake_start), bakeEnd: ms(b.bake_end) })));
  for (const b of batches)
    if (clash.has(b.id) && b.status !== "panggang")
      msgs.push({ kind: "oven_bentrok", title: `${b.oven} bertabrakan pukul ${clock(b.bake_start)}`, body: `${b.name} memakai oven yang sama dengan jadwal lain. Geser salah satunya.`, href: `/dapur/fournee?jadwal=${b.id}`, dedupe: `bentrok:${b.id}:${b.bake_start}` });

  const lots = await q<{ id: string; name: string; qty: number; baked_at: string; best_until: string; discount_pct: number }>(
    "select l.id, p.name, l.qty, l.baked_at, l.best_until, l.discount_pct from product_lots l join products p on p.id=l.product_id where l.shop_id=$1 and l.qty > 0",
    [shopId],
  );
  for (const l of lots) {
    const f = freshness(l.baked_at, l.best_until, now);
    if (f.state === "segera" && !l.discount_pct) msgs.push({ kind: "roti_segera", title: `${l.qty} ${l.name} segar ${duration(f.hoursLeft * 60)} lagi`, body: "Pasang diskon di website atau sisihkan untuk donasi sebelum terlambat.", href: "/dapur/derniere-miette", dedupe: `segera:${l.id}` });
    if (f.state === "lewat") msgs.push({ kind: "roti_segera", title: `${l.qty} ${l.name} melewati batas segar`, body: "Turunkan dari etalase. Catat apakah diolah ulang atau dibuang.", href: "/dapur/derniere-miette", dedupe: `basi-roti:${l.id}` });
  }

  const tasks = await q<{ id: string; title: string; assignee_id: string | null; due_at: string }>(
    "select id, title, assignee_id, due_at from tasks where shop_id=$1 and status <> 'beres' and due_at < now() and due_at > now() - interval '3 days'",
    [shopId],
  );
  for (const t of tasks) if (t.assignee_id) msgs.push({ kind: "tugas_lewat", to: t.assignee_id, title: `Tugas lewat tenggat: ${t.title}`, body: `Tenggatnya ${when(t.due_at, now)}.`, href: "/dapur/brigade", dedupe: `tugas-lewat:${t.id}` });

  await notify(q, shopId, msgs);
  await checkIngredients(q, shopId);
  await q("delete from notifications where shop_id=$1 and created_at < now() - interval '30 days'", [shopId]);
  if (now % (6 * HOUR) < MIN) await q("delete from rate_limits where reset_at < now() - interval '1 day'");
}
