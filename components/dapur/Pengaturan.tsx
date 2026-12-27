"use client";
import { LogOut, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cx, rupiah } from "@/lib/core/format";
import type { DayHours, Hours } from "@/lib/core/hours";
import { NOTIF, NOTIF_GROUPS, kindsIn } from "@/lib/core/notif";
import { overheadPer } from "@/lib/core/pricing";
import { dayName } from "@/lib/core/time";
import type { Oven, Shop } from "@/lib/server/queries";
import { logout } from "@/lib/actions/auth";
import { changePassword, deleteOven, muteNotifs, resetDemo, saveOven, saveSettings } from "@/lib/actions/shop";
import { Button, Confirm, Field, IconButton, Input, NumberInput, Segment, Stepper, Switch, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

export const BAGIAN = ["toko", "jam", "oven", "biaya", "diskon", "notif", "akun"] as const;
export type Bagian = (typeof BAGIAN)[number];
const NAMA: Record<Bagian, string> = { toko: "Toko", jam: "Jam buka", oven: "Oven", biaya: "Biaya", diskon: "Diskon", notif: "Notifikasi", akun: "Akun" };
const Box = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => <section className="kartu p-5 @2xl:p-6"><h2 className="judul judul-3">{title}</h2>{sub && <p className="mb-4 max-w-[64ch] text-mute">{sub}</p>}<div className={sub ? "" : "mt-4"}>{children}</div></section>;
const URUT = [1, 2, 3, 4, 5, 6, 0];

export function Pengaturan({ shop, ovens, muted, part }: { shop: Shop | null; ovens: Oven[]; muted: string[]; part: Bagian | null }) {
  const me = useMe();
  const { busy, go } = useAct();
  const tabs = BAGIAN.filter((b) => shop || b === "notif" || b === "akun");
  const [tab, setTab] = useState<Bagian>(part && tabs.includes(part) ? part : tabs[0]);
  const [toko, setToko] = useState(() => ({ name: shop?.name ?? "", tagline: shop?.tagline ?? "", phone: shop?.phone ?? "", address: shop?.address ?? "", city: shop?.city ?? "", instagram: shop?.instagram ?? "" }));
  const [jam, setJam] = useState(() => ({ kitchenOpen: shop?.kitchen_open ?? "05:00", kitchenClose: shop?.kitchen_close ?? "20:00", hours: (shop?.hours ?? []) as Hours }));
  const [biaya, setBiaya] = useState(() => ({ wagePerHour: shop?.wage_per_hour ?? 0, energyPerHour: shop?.energy_per_hour ?? 0, lossPct: shop?.loss_pct ?? 0, marginPct: shop?.margin_pct ?? 0, rentMonth: shop?.rent_month ?? 0, piecesMonth: shop?.pieces_month ?? 0 }));
  const [disc, setDisc] = useState(() => ({ auto: shop?.disc_auto ?? true, start: shop?.disc_start ?? 40, from: shop?.disc_from ?? 20, to: shop?.disc_to ?? 50 }));
  const [mute, setMute] = useState(muted);
  const [pw, setPw] = useState({ a: "", b: "" });
  const [reset, setReset] = useState(false);
  const save = (part: "toko" | "jam" | "diskon" | "biaya", data: unknown) => <div className="mt-6 flex justify-end"><Button busy={busy} onClick={() => go(() => saveSettings(part, data))}>Simpan</Button></div>;
  const setDay = (i: number, x: Partial<DayHours>) => setJam((o) => ({ ...o, hours: o.hours.map((d, k) => (k === i ? { ...d, ...x } : d)) }));
  const groups = NOTIF_GROUPS.map((g) => ({ ...g, kinds: kindsIn(g.key).filter((k) => { const p = NOTIF[k].perm; return !p || me.can(p); }) })).filter((g) => g.kinds.length);
  const slide = (k: "start" | "from" | "to", label: string, hint: string, min: number, max: number) => <label className="block"><span className="flex justify-between gap-3 font-semibold"><span>{label}</span><span className="angka">{disc[k]}%</span></span><input type="range" className="geser" min={min} max={max} step={5} value={disc[k]} style={{ "--isi": `${((disc[k] - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(e) => { const v = Number(e.target.value); setDisc((o) => ({ ...o, [k]: v, ...(k === "from" && v > o.to ? { to: v } : k === "to" && v < o.from ? { from: v } : {}) })); }} /><span className="block text-mute">{hint}</span></label>;
  return (
    <>
      <Kop k="atur" />
      <Segment label="Bagian pengaturan" tone="#3d4a73" value={tab} onChange={setTab} options={tabs.map((b) => ({ value: b, label: NAMA[b] }))} />
      <div className="mt-5 grid gap-4">
        {tab === "toko" && <Box title="Data toko" sub="Tampil di website toko, termasuk bagian paling bawahnya.">
          <div className="grid gap-4 @2xl:grid-cols-2">
            <Field label="Nama toko"><Input value={toko.name} maxLength={60} onChange={(e) => setToko({ ...toko, name: e.target.value })} /></Field>
            <Field label="Kalimat singkat"><Input value={toko.tagline} maxLength={120} onChange={(e) => setToko({ ...toko, tagline: e.target.value })} /></Field>
            <Field label="WhatsApp toko" hint="Pembeli menghubungi nomor ini."><Input inputMode="tel" value={toko.phone} maxLength={20} onChange={(e) => setToko({ ...toko, phone: e.target.value })} /></Field>
            <Field label="Instagram"><Input value={toko.instagram} maxLength={40} autoCapitalize="none" placeholder="nama akun" onChange={(e) => setToko({ ...toko, instagram: e.target.value })} /></Field>
            <Field label="Alamat"><Input value={toko.address} maxLength={200} onChange={(e) => setToko({ ...toko, address: e.target.value })} /></Field>
            <Field label="Kota"><Input value={toko.city} maxLength={60} onChange={(e) => setToko({ ...toko, city: e.target.value })} /></Field>
          </div>{save("toko", toko)}
        </Box>}
        {tab === "jam" && <>
          <Box title="Jam buka toko" sub="Pembeli hanya bisa memilih waktu ambil di jam ini. Website menampilkannya sendiri.">
            <ul className="grid gap-2">{URUT.map((i) => { const d = jam.hours[i]; return d && (
              <li key={i} className={cx("grid items-center gap-x-4 gap-y-2 rounded-2xl border border-line p-3 @xl:grid-cols-[7rem_8rem_1fr]", d.off && "bg-milk")}>
                <b className="px-1 font-semibold">{dayName(i)}</b>
                <Switch on={!d.off} onChange={(on) => setDay(i, { off: !on })} label={d.off ? "Tutup" : "Buka"} />
                {!d.off && <span className="flex items-center gap-2"><Input type="time" aria-label={`${dayName(i)} buka`} value={d.open} onChange={(e) => setDay(i, { open: e.target.value })} className="min-w-0" /><span className="text-mute">sampai</span><Input type="time" aria-label={`${dayName(i)} tutup`} value={d.close} onChange={(e) => setDay(i, { close: e.target.value })} className="min-w-0" /></span>}
              </li>); })}</ul>
            <Button size="sm" look="garis" className="mt-3" onClick={() => setJam((o) => { const m = o.hours[1]; return { ...o, hours: o.hours.map((d) => ({ ...d, open: m.open, close: m.close })) }; })}>Samakan jamnya dengan Senin</Button>
            <div className="mt-6 border-t border-line pt-5"><h3 className="font-semibold">Jam kerja dapur</h3><p className="mb-3 text-mute">Jadwal membuat roti disusun di dalam jam ini.</p><div className="grid max-w-md grid-cols-2 gap-4"><Field label="Mulai"><Input type="time" value={jam.kitchenOpen} onChange={(e) => setJam({ ...jam, kitchenOpen: e.target.value })} /></Field><Field label="Selesai"><Input type="time" value={jam.kitchenClose} onChange={(e) => setJam({ ...jam, kitchenClose: e.target.value })} /></Field></div></div>
            {save("jam", jam)}
          </Box>
        </>}
        {tab === "biaya" && <Box title="Biaya untuk menghitung modal" sub="Dipakai di Harga Jual. Cukup diisi sekali, lalu ubah bila biayanya berubah.">
          <div className="grid gap-4 @2xl:grid-cols-2">
            <Field label="Upah per jam" hint="Isi juga bila yang bekerja kamu sendiri."><NumberInput prefix="Rp" value={biaya.wagePerHour} max={1_000_000} onChange={(wagePerHour) => setBiaya({ ...biaya, wagePerHour })} /></Field>
            <Field label="Gas atau listrik oven per jam" hint="Tagihan sebulan dibagi jam oven menyala sebulan."><NumberInput prefix="Rp" value={biaya.energyPerHour} max={1_000_000} onChange={(energyPerHour) => setBiaya({ ...biaya, energyPerHour })} /></Field>
            <Field label="Sewa, internet, dan lainnya sebulan" hint="Kosongkan bila tidak ada."><NumberInput prefix="Rp" value={biaya.rentMonth} max={1_000_000_000} onChange={(rentMonth) => setBiaya({ ...biaya, rentMonth })} /></Field>
            <Field label="Roti terjual sebulan" hint={biaya.rentMonth > 0 ? biaya.piecesMonth > 0 ? `Berarti ${rupiah(overheadPer(biaya.rentMonth, biaya.piecesMonth))} untuk setiap roti.` : "Isi perkiraannya supaya biayanya bisa dibagi." : "Dipakai membagi biaya di sebelahnya."}><NumberInput unit="buah" value={biaya.piecesMonth} max={1_000_000} onChange={(n) => setBiaya({ ...biaya, piecesMonth: Math.round(n) })} /></Field>
            <Field label="Bahan yang terbuang" hint="Tepung di meja, adonan di mangkuk, telur pecah."><NumberInput unit="%" step={0.5} value={biaya.lossPct} max={50} onChange={(lossPct) => setBiaya({ ...biaya, lossPct })} /></Field>
            <Field label="Target untung dari modal" hint="100% berarti harga jual dua kali modal."><NumberInput unit="%" value={biaya.marginPct} max={500} onChange={(marginPct) => setBiaya({ ...biaya, marginPct })} /></Field>
          </div>{save("biaya", biaya)}
        </Box>}
        {tab === "diskon" && <Box title="Diskon roti yang belum laku" sub="Harga di website dan kasir berubah sendiri. Harganya tidak pernah turun di bawah modal bahan.">
          <Switch on={disc.auto} onChange={(auto) => setDisc({ ...disc, auto })} label="Diskon berjalan otomatis" hint="Bila mati, diskon dipasang sendiri di Roti Sisa." />
          {disc.auto && <div className="mt-4 grid gap-6">
            {slide("start", "Mulai didiskon saat sisa umur", `Roti yang tahan 24 jam mulai didiskon ${String(Math.round((24 * disc.start) / 100 * 10) / 10).replace(".", ",")} jam sebelum batas segarnya.`, 15, 90)}
            {slide("from", "Diskon awal", `Roti Rp20.000 menjadi ${rupiah(20000 * (1 - disc.from / 100))}.`, 5, 90)}
            {slide("to", "Diskon paling besar", `Naik sedikit demi sedikit sampai ${rupiah(20000 * (1 - disc.to / 100))}, lalu berhenti dijual.`, 5, 90)}
          </div>}
          <p className="mt-5 text-mute">Ada menu yang tidak boleh didiskon? Matikan di Etalase & Menu, bagian Waktu.</p>
          {save("diskon", disc)}
        </Box>}
        {tab === "oven" && <Box title="Oven di dapur" sub="Jumlah loyang menentukan berapa roti yang bisa dipanggang sekali masuk.">
          <ul className="grid gap-3">{ovens.map((o) => <OvenRow key={o.id} o={o} />)}<OvenRow key={`baru${ovens.length}`} /></ul>
        </Box>}
        {tab === "notif" && <Box title="Notifikasi untukmu" sub="Pilihan ini hanya berlaku untuk akunmu.">
          <div className="grid gap-3">{groups.map((g) => { const on = g.kinds.some((k) => !mute.includes(k)); return <Switch key={g.key} on={on} label={g.key} hint={g.hint} onChange={(v) => setMute(v ? mute.filter((k) => !(g.kinds as string[]).includes(k)) : [...new Set([...mute, ...g.kinds])])} />; })}</div>
          <div className="mt-5 flex justify-end"><Button busy={busy} onClick={() => go(() => muteNotifs(mute))}>Simpan</Button></div>
        </Box>}
        {tab === "akun" && <>
          <Box title={me.name} sub={`${me.title}.${me.isGuest ? " Kamu sedang di mode coba." : ""}`}>
            {!me.isGuest && !me.isDemo && <form className="grid gap-4 @2xl:grid-cols-2" onSubmit={(e) => { e.preventDefault(); go(() => changePassword(pw.a, pw.b), () => setPw({ a: "", b: "" })); }}><input type="text" name="username" autoComplete="username" hidden readOnly value={me.name} /><Field label="Kata sandi sekarang"><Input type="password" autoComplete="current-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></Field><Field label="Kata sandi baru" hint="Minimal 8 karakter."><Input type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></Field><div className="@2xl:col-span-2"><Button type="submit" busy={busy} disabled={!pw.a || pw.b.length < 8}>Ganti kata sandi</Button></div></form>}
            <div className="mt-4 flex flex-wrap gap-2">{me.isDemo && me.isOwner && <Button look="garis" onClick={() => setReset(true)}><RotateCcw size={19} />Kembalikan data contoh</Button>}<form action={logout}><Button type="submit" look="garis"><LogOut size={19} />Keluar</Button></form></div>
          </Box>
          <Confirm open={reset} onClose={() => setReset(false)} busy={busy} yes="Kembalikan" title="Kembalikan data contoh?" onYes={() => go(() => resetDemo(), () => { setReset(false); location.assign("/masuk"); })}>Semua perubahan di akun contoh ini diganti dengan isi awalnya. Kamu perlu masuk lagi setelahnya.</Confirm>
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
