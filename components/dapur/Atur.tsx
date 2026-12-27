"use client";
import { LogOut, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cx } from "@/lib/core/format";
import { NOTIF, NOTIF_KINDS } from "@/lib/core/notif";
import { dayShort } from "@/lib/core/time";
import type { Oven, Shop } from "@/lib/server/queries";
import { logout } from "@/lib/actions/auth";
import { changePassword, deleteOven, muteNotifs, resetDemo, saveOven, saveSettings } from "@/lib/actions/shop";
import { Button, Confirm, Field, IconButton, Input, NumberInput, Segment, Stepper, Switch, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

type Tab = "toko" | "hitung" | "oven" | "notif" | "akun";
const Box = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <section className="kartu p-5 @2xl:p-6"><h2 className="judul judul-3">{title}</h2>{sub && <p className="mb-4 max-w-[64ch] text-mute">{sub}</p>}<div className={sub ? "" : "mt-4"}>{children}</div></section>;

export function Atur({ shop, ovens, muted }: { shop: Shop | null; ovens: Oven[]; muted: string[] }) {
  const me = useMe();
  const { busy, go } = useAct();
  const [tab, setTab] = useState<Tab>(shop ? "toko" : "notif");
  const [f, setF] = useState(() => shop && ({ name: shop.name, tagline: shop.tagline, phone: shop.phone, address: shop.address, city: shop.city, instagram: shop.instagram, kitchenOpen: shop.kitchen_open, kitchenClose: shop.kitchen_close, storeOpen: shop.store_open, storeClose: shop.store_close, closedDays: shop.closed_days.split(",").filter(Boolean).map(Number), wagePerHour: shop.wage_per_hour, energyPerHour: shop.energy_per_hour, lossPct: shop.loss_pct, marginPct: shop.margin_pct, appFeePct: shop.app_fee_pct, deliveryFee: shop.delivery_fee }));
  const [mute, setMute] = useState(muted);
  const [pw, setPw] = useState({ a: "", b: "" });
  const [reset, setReset] = useState(false);
  const set = (x: Partial<NonNullable<typeof f>>) => setF((o) => o && ({ ...o, ...x }));
  const save = <div className="mt-5 flex justify-end"><Button busy={busy} onClick={() => go(() => saveSettings(f))}>Simpan</Button></div>;
  const kinds = NOTIF_KINDS.filter((k) => { const p = NOTIF[k].perm; return !p || me.can(p); });
  return (
    <>
      <Kop k="atur" />
      <Segment label="Bagian pengaturan" tone="#3d4a73" value={tab} onChange={setTab} options={[...(shop ? ([{ value: "toko", label: "Toko" }, { value: "hitung", label: "Biaya" }, { value: "oven", label: "Oven" }] as const) : []), { value: "notif" as const, label: "Notifikasi" }, { value: "akun" as const, label: "Akun" }]} />
      <div className="mt-5 grid gap-4">
        {tab === "toko" && f && <>
          <Box title="Identitas toko" sub="Tampil di website toko dan pesan WhatsApp.">
            <div className="grid gap-4 @2xl:grid-cols-2">
              <Field label="Nama toko"><Input value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Kalimat singkat"><Input value={f.tagline} maxLength={120} onChange={(e) => set({ tagline: e.target.value })} /></Field>
              <Field label="WhatsApp toko" hint="Pembeli menghubungi nomor ini."><Input inputMode="tel" value={f.phone} maxLength={20} onChange={(e) => set({ phone: e.target.value })} /></Field>
              <Field label="Instagram"><Input value={f.instagram} maxLength={40} autoCapitalize="none" onChange={(e) => set({ instagram: e.target.value })} /></Field>
              <Field label="Alamat"><Input value={f.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} /></Field>
              <Field label="Kota"><Input value={f.city} maxLength={60} onChange={(e) => set({ city: e.target.value })} /></Field>
            </div>
          </Box>
          <Box title="Jam kerja" sub="Jam toko membatasi waktu ambil di website. Jam dapur membatasi jadwal oven.">
            <div className="grid grid-cols-2 gap-4 @2xl:grid-cols-4">{([["storeOpen", "Toko buka"], ["storeClose", "Toko tutup"], ["kitchenOpen", "Dapur mulai"], ["kitchenClose", "Dapur selesai"]] as const).map(([k, l]) => <Field key={k} label={l}><Input type="time" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>)}</div>
            <p className="mt-4 mb-2 font-semibold">Libur setiap</p>
            <div className="flex flex-wrap gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = f.closedDays.includes(d); return <button key={d} type="button" aria-pressed={on} onClick={() => set({ closedDays: on ? f.closedDays.filter((x) => x !== d) : [...f.closedDays, d] })} className={cx("min-h-11 min-w-14 rounded-xl px-3 font-semibold", on ? "bg-framboise text-white" : "bg-milk hover:bg-bleu-50")}>{dayShort(d)}</button>; })}</div>
            {save}
          </Box>
        </>}
        {tab === "hitung" && f && <Box title="Dasar perhitungan harga" sub="Dipakai Juste Prix untuk menghitung modal setiap roti.">
          <div className="grid gap-4 @2xl:grid-cols-2">
            <Field label="Upah per jam" hint="Termasuk bila yang bekerja adalah kamu sendiri."><NumberInput prefix="Rp" value={f.wagePerHour} max={1_000_000} onChange={(wagePerHour) => set({ wagePerHour })} /></Field>
            <Field label="Gas atau listrik oven per jam" hint="Bagi tagihan sebulan dengan jam pemakaian."><NumberInput prefix="Rp" value={f.energyPerHour} max={1_000_000} onChange={(energyPerHour) => set({ energyPerHour })} /></Field>
            <Field label="Susut bahan" hint="Tepung di meja, adonan di mangkuk, telur pecah."><NumberInput unit="%" step={0.5} value={f.lossPct} max={50} onChange={(lossPct) => set({ lossPct })} /></Field>
            <Field label="Target untung dari modal"><NumberInput unit="%" value={f.marginPct} max={500} onChange={(marginPct) => set({ marginPct })} /></Field>
            <Field label="Komisi aplikasi antar"><NumberInput unit="%" value={f.appFeePct} max={60} onChange={(appFeePct) => set({ appFeePct })} /></Field>
            <Field label="Ongkos antar sendiri" hint="Ditambahkan saat pembeli memilih diantar."><NumberInput prefix="Rp" value={f.deliveryFee} max={1_000_000} onChange={(deliveryFee) => set({ deliveryFee })} /></Field>
          </div>{save}
        </Box>}
        {tab === "oven" && <Box title="Oven di dapur" sub="Jumlah loyang menentukan berapa roti yang bisa dipanggang sekali masuk.">
          <ul className="grid gap-3">{ovens.map((o) => <OvenRow key={o.id} o={o} />)}<OvenRow key={`baru${ovens.length}`} /></ul>
        </Box>}
        {tab === "notif" && <Box title="Yang boleh berbunyi" sub="Pilihan ini hanya untuk akunmu. Notifikasi mengikuti izin yang kamu punya.">
          <div className="grid gap-x-8 gap-y-5 @2xl:grid-cols-2">{["Pesanan", "Dapur", "Bahan", "Tim"].map((g) => { const l = kinds.filter((k) => NOTIF[k].group === g); return l.length > 0 && <div key={g}><h3 className="mb-1 font-semibold">{g}</h3>{l.map((k) => <Switch key={k} on={!mute.includes(k)} onChange={(on) => setMute(on ? mute.filter((x) => x !== k) : [...mute, k])} label={NOTIF[k].label} />)}</div>; })}</div>
          <div className="mt-5 flex justify-end"><Button busy={busy} onClick={() => go(() => muteNotifs(mute))}>Simpan</Button></div>
        </Box>}
        {tab === "akun" && <>
          <Box title={me.name} sub={`${me.title}.${me.isGuest ? " Kamu sedang di mode coba." : ""}`}>
            {!me.isGuest && !me.isDemo && <form className="grid gap-4 @2xl:grid-cols-2" onSubmit={(e) => { e.preventDefault(); go(() => changePassword(pw.a, pw.b), () => setPw({ a: "", b: "" })); }}><input type="text" name="username" autoComplete="username" hidden readOnly value={me.name} /><Field label="Kata sandi sekarang"><Input type="password" autoComplete="current-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></Field><Field label="Kata sandi baru" hint="Minimal 8 karakter."><Input type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></Field><div className="@2xl:col-span-2"><Button type="submit" busy={busy} disabled={!pw.a || pw.b.length < 8}>Ganti kata sandi</Button></div></form>}
            <div className="mt-4 flex flex-wrap gap-2">{me.isDemo && me.isOwner && <Button look="garis" onClick={() => setReset(true)}><RotateCcw size={19} />Kembalikan data contoh</Button>}<form action={logout}><Button type="submit" look="garis"><LogOut size={19} />Keluar</Button></form></div>
          </Box>
          <Confirm open={reset} onClose={() => setReset(false)} busy={busy} yes="Kembalikan" title="Kembalikan data contoh?" onYes={() => go(() => resetDemo(), () => setReset(false))}>Semua perubahan di akun contoh ini diganti dengan isi awalnya.</Confirm>
        </>}
      </div>
    </>
  );
}

function OvenRow({ o }: { o?: Oven }) {
  const { busy, go } = useAct();
  const [f, setF] = useState({ name: o?.name ?? "", trays: o?.trays ?? 2 });
  const dirty = !o || f.name !== o.name || f.trays !== o.trays;
  return (
    <li className={cx("flex flex-wrap items-center gap-3 rounded-2xl p-3.5", o ? "border border-line" : "border-2 border-dashed border-line-deep")}>
      <Input aria-label="Nama oven" placeholder="Nama oven baru" maxLength={40} className="!w-auto min-w-44 flex-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <span className="flex items-center gap-2"><Stepper label="loyang" min={1} max={40} value={f.trays} onChange={(trays) => setF({ ...f, trays })} />loyang</span>
      {dirty && <Button size="sm" busy={busy} disabled={f.name.trim().length < 2} onClick={() => go(() => saveOven({ id: o?.id, ...f }))}>{o ? "Simpan" : <><Plus size={18} />Tambah</>}</Button>}
      {o && <IconButton label={`Hapus ${o.name}`} onClick={() => go(() => deleteOven(o.id))}><Trash2 size={18} /></IconButton>}
    </li>
  );
}
