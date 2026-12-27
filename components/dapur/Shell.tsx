"use client";
import { Box, ExternalLink, KeyRound, LayoutGrid, Lock, LogOut, MessageCircleQuestion, RotateCcw, Square, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { srcSetOf } from "@/lib/core/art";
import { cx } from "@/lib/core/format";
import type { NotifItem } from "@/lib/core/notif";
import { can } from "@/lib/core/perms";
import { STATIONS, ZONES, station, stationImg, type Station, type StationKey } from "@/lib/core/stations";
import type { Counts, MemberLite } from "@/lib/server/queries";
import { logout } from "@/lib/actions/auth";
import { resetDemo, switchRole } from "@/lib/actions/shop";
import { Logo, Mark } from "@/components/brand";
import { Chat } from "@/components/Chat";
import { Confirm, Dialog, IconButton, toast, useAct } from "@/components/ui";
import { NotifBell } from "./Bell";
import { MeProvider, type Me } from "./ctx";
import { Room3D } from "./Room3D";

type Props = { me: Me; shop: { name: string; slug: string; live: boolean }; counts: Counts; notifs: NotifItem[]; members: MemberLite[]; mode: "3d" | "2d"; children: ReactNode };
const allowed = (me: Me, s: Station) => !s.perm || (s.perm === "pemilik" ? me.isOwner : can(me, s.perm));
const Num = ({ n }: { n?: number }) => (n ? <span className="angka grid h-6 min-w-6 place-items-center rounded-md bg-beurre px-1.5 text-[0.95rem] font-bold text-ink">{n}</span> : null);

export function Shell({ me, shop, counts, notifs, members, mode: initial, children }: Props) {
  const path = usePathname();
  const router = useRouter();
  const [mode, setMode] = useState(initial);
  const [menu, setMenu] = useState(false);
  const [all, setAll] = useState(false);
  const [help, setHelp] = useState(false);
  const [reset, setReset] = useState(false);
  const { busy, go } = useAct();
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(0);
  const here = STATIONS.find((s) => (s.key === "bonjour" ? path === "/dapur/hari-ini" || (mode === "2d" && path === "/dapur") : path.startsWith(s.href)))?.key ?? null;
  const focus = mode === "3d" ? here : null;

  const choose = (m: "3d" | "2d") => {
    setMode(m);
    document.cookie = `miette_mode=${m}; path=/; max-age=31536000; samesite=lax`;
    if (path === "/dapur/hari-ini" && m === "2d") router.replace("/dapur");
  };
  const open = (k: StationKey) => {
    const s = station(k);
    if (!allowed(me, s)) return toast(`${s.name} belum dibuka untuk akunmu`, "salah", { sub: "Pemilik toko bisa mengaktifkannya di Tim & Tugas." });
    router.push(k === "bonjour" && mode === "3d" ? "/dapur/hari-ini" : s.href);
  };
  useEffect(() => { panel.current?.scrollTo(0, 0); if (mode === "2d") scrollTo(0, 0); }, [path, mode]);
  useEffect(() => {
    const m = () => {
      const w = stage.current?.clientWidth ?? 0;
      setInset(w >= 1100 ? Math.min(w * 0.66, 1080) : 0);
    };
    m();
    addEventListener("resize", m);
    return () => removeEventListener("resize", m);
  }, [mode]);
  useEffect(() => {
    if (!focus) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[aria-modal='true']")) router.push("/dapur"); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [focus, router]);
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    if (sp.get("ditolak")) toast("Halaman itu belum dibuka untuk akunmu", "salah", { sub: "Minta pemilik toko mengaktifkan izinnya di Tim & Tugas." });
    if (sp.get("selamat")) toast("Selamat datang di dapur barumu", "ok", { sub: "Mulai dari Stok Bahan: catat bahan yang ada, lalu buat menu pertamamu di Etalase & Menu." });
    if (sp.get("ditolak") || sp.get("selamat")) history.replaceState(null, "", location.pathname);
  }, []);

  const Item = ({ s, big }: { s: Station; big?: boolean }) => {
    const ok = allowed(me, s), on = here === s.key;
    return (
      <Link href={ok ? s.href : "#"} aria-disabled={!ok} aria-current={on ? "page" : undefined} onClick={(e) => { if (!ok || s.key === "bonjour") { e.preventDefault(); open(s.key); } if (ok) setAll(false); }}
        className={cx("group flex items-center gap-3 rounded-2xl pr-3 transition-colors", big ? "border border-line bg-white p-2.5" : "p-1.5", on ? "bg-white shadow-angkat" : "hover:bg-white/70", !ok && "opacity-50")}>
        <span className={cx("grid shrink-0 place-items-center rounded-[13px]", big ? "size-16" : "size-12")} style={{ background: s.tint }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stationImg(s.key)} srcSet={srcSetOf(stationImg(s.key))} sizes="60px" alt="" width={60} height={60} className={cx("object-contain transition-transform group-hover:scale-110", big ? "size-14" : "size-[2.7rem]")} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="judul block truncate text-[1.12rem]" style={{ color: on || big ? s.ink : undefined }}>{s.name}</span>
          <span className="block truncate text-[0.98rem] text-mute">{s.sub}</span>
        </span>
        {ok ? <Num n={counts[s.key]} /> : <Lock size={17} className="text-mute" />}
      </Link>
    );
  };

  const bar = "flex min-h-11 items-center gap-2 rounded-[10px] px-3 font-semibold transition-colors";
  const Toggle = (
    <div role="group" aria-label="Pilih tampilan" className="flex rounded-xl bg-bleu-50 p-1">
      {([["3d", "3D", Box], ["2d", "2D", Square]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => choose(k)} className={cx(bar, "!min-h-10", mode === k ? "bg-bleu text-white" : "text-mute hover:text-ink")}><I size={18} className="max-sm:hidden" />{l}</button>)}
    </div>
  );
  const Top = (
    <header className={cx("z-40 flex h-[4.25rem] shrink-0 items-center gap-1.5 border-b border-line bg-white px-3 sm:gap-2.5 sm:px-5", mode === "2d" && "sticky top-0")}>
      <Link href="/dapur" aria-label="Beranda dapur" className="shrink-0"><span className="block sm:hidden"><Mark size={42} /></span><span className="hidden sm:block"><Logo size={42} /></span></Link>
      <span className="hidden min-w-0 border-l border-line pl-3 leading-tight md:block"><span className="block truncate font-semibold">{shop.name}</span><span className="block text-[0.98rem] text-mute">{me.name}, {me.title.toLowerCase()}</span></span>
      <span className="flex-1" />
      {shop.live && <a href={`/toko/${shop.slug}`} target="_blank" rel="noopener" className={cx(bar, "hidden text-bleu-600 hover:bg-bleu-50 lg:flex")}>Lihat website<ExternalLink size={17} /></a>}
      {Toggle}
      <IconButton label="Tanya Miette" onClick={() => setHelp(true)}><MessageCircleQuestion size={23} /></IconButton>
      <NotifBell initial={notifs} />
      <button type="button" aria-label="Menu akun" onClick={() => setMenu(true)} className="judul grid size-11 shrink-0 place-items-center rounded-xl bg-beurre text-xl">{me.name[0]?.toUpperCase()}</button>
    </header>
  );
  const Demo = (me.isGuest || me.isDemo) && (
    <div className="z-40 flex min-h-12 shrink-0 items-center gap-x-2 bg-beurre px-3 py-1 sm:gap-x-4 sm:px-5">
      <p className="min-w-0 flex-1 truncate leading-snug max-sm:text-base"><b className="font-bold">{me.isGuest ? "Mode coba." : "Akun contoh."}</b> <span className="max-md:hidden">{me.isGuest ? "Toko ini salinan milikmu sendiri, bebas diubah dan terhapus setelah 2 hari." : "Dipakai bersama, isinya kembali seperti semula setiap hari."}</span></p>
      {me.isGuest ? (
        <label className="flex shrink-0 items-center gap-2"><span className="font-medium max-sm:sr-only">Lihat sebagai</span>
          <select aria-label="Lihat sebagai" value={me.memberId} disabled={busy} onChange={(e) => go(() => switchRole(e.target.value), () => { router.push("/dapur"); router.refresh(); })} className="min-h-10 rounded-lg border-0 bg-white px-2 font-semibold max-sm:w-[7.6rem]">
            {members.map((m) => <option key={m.id} value={m.id}>{m.name.split(" ")[0]} ({m.title})</option>)}
          </select>
        </label>
      ) : me.isOwner && <button type="button" onClick={() => setReset(true)} className={cx(bar, "shrink-0 !min-h-10 bg-white")}><RotateCcw size={17} /><span className="max-sm:sr-only">Kembalikan isi awal</span></button>}
      {shop.live && <a href={`/toko/${shop.slug}`} target="_blank" rel="noopener" className={cx(bar, "shrink-0 !min-h-10 bg-ink text-white hover:bg-bleu-600")}><span className="max-sm:hidden">Pesan lewat website</span><span className="sm:hidden">Website</span><ExternalLink size={17} /></a>}
    </div>
  );
  const quick: StationKey[] = (["comptoir", "fournee", "vitrine", "garde", "brigade", "caisse"] as StationKey[]).filter((k) => allowed(me, station(k))).slice(0, 3);
  // Menu bawah di HP sempit, jadi dua nama terpanjang dipendekkan.
  const SHORT: Partial<Record<StationKey, string>> = { fournee: "Jadwal", vitrine: "Etalase", garde: "Stok", brigade: "Tugas" };
  const Bottom = (
    <nav aria-label="Menu utama" className={cx("z-40 grid shrink-0 grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden", mode === "2d" && "fixed inset-x-0 bottom-0")}>
      {[{ k: "home", href: "/dapur", label: mode === "3d" ? "Ruang" : "Hari Ini", img: "/stasiun/bonjour.webp?v=2", on: path === "/dapur", n: 0 }, ...quick.map((k) => ({ k, href: station(k).href, label: SHORT[k] ?? station(k).name, img: stationImg(k), on: here === k, n: counts[k] ?? 0 }))].map((b) => (
        <Link key={b.k} href={b.href} aria-current={b.on ? "page" : undefined} className={cx("relative grid justify-items-center gap-0.5 px-1 pt-1.5 pb-2 text-[0.92rem] font-semibold", b.on ? "text-bleu" : "text-mute")}>
          {b.on && <span className="absolute inset-x-4 top-0 h-1 rounded-b bg-bleu" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.img} srcSet={srcSetOf(b.img)} sizes="36px" alt="" width={36} height={36} className="size-9 object-contain" />
          <span className="max-w-full truncate">{b.label}</span>
          {b.n > 0 && <span className="absolute top-1 right-[18%]"><Num n={b.n} /></span>}
        </Link>
      ))}
      <button type="button" onClick={() => setAll(true)} className="grid justify-items-center gap-0.5 px-1 pt-1.5 pb-2 text-[0.92rem] font-semibold text-mute"><span className="grid size-9 place-items-center"><LayoutGrid size={25} /></span>Semua</button>
    </nav>
  );

  return (
    <MeProvider value={me}>
      {mode === "3d" ? (
        <div className="fixed inset-0 flex h-dvh flex-col overflow-hidden">
          <div className="contents pendek:hidden">{Demo}</div>
          {Top}
          <div ref={stage} className="relative min-h-0 flex-1">
            <Room3D className="absolute inset-0" counts={counts} focus={focus} inset={inset} onOpen={open} locked={(k) => !allowed(me, station(k))} onFail={() => { choose("2d"); toast("Tampilan 3D tidak tersedia di perangkat ini", "kabar", { sub: "Kami pindahkan ke tampilan 2D. Semua fiturnya sama." }); }} />
            {focus && (
              <div key={focus} className="absolute inset-0 z-20 flex animate-geser justify-end max-[1099px]:pt-14">
                {inset === 0 && <button type="button" aria-label="Kembali ke ruang" onClick={() => router.push("/dapur")} className="absolute inset-x-0 top-0 h-14" />}
                <div className={cx("relative flex min-h-0 flex-col overflow-hidden bg-milk shadow-lapis", inset ? "h-full rounded-l-[26px]" : "w-full rounded-t-[26px]")} style={inset ? { width: inset } : undefined}>
                  <button type="button" onClick={() => router.push("/dapur")} className="absolute top-3 right-3 z-20 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3.5 font-semibold shadow-angkat hover:text-bleu"><span className="max-sm:hidden">Kembali ke ruang</span><X size={20} /></button>
                  <div ref={panel} className="gulir @container min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-16 pb-10 sm:px-7">{children}</div>
                </div>
              </div>
            )}
          </div>
          <div className="contents pendek:hidden">{Bottom}</div>
        </div>
      ) : (
        <div className="min-h-dvh">
          {Demo}
          {Top}
          <div className="mx-auto flex w-full max-w-[1560px]">
            <aside className="gulir sticky top-[4.25rem] hidden h-[calc(100dvh-4.25rem)] w-[20rem] shrink-0 overflow-y-auto border-r border-line bg-bleu-50 px-3.5 py-4 lg:block">
              {ZONES.map((z) => (
                <div key={z} className="mb-4"><p className="mb-1.5 px-2 font-semibold text-mute">{z}</p><nav aria-label={z} className="grid grid-cols-[minmax(0,1fr)] gap-1">{STATIONS.filter((s) => s.zone === z).map((s) => <Item key={s.key} s={s} />)}</nav></div>
              ))}
            </aside>
            <main className="@container min-w-0 flex-1 px-4 pt-6 pb-32 sm:px-7 lg:pb-14">{children}</main>
          </div>
          {Bottom}
        </div>
      )}

      <Dialog open={all} onClose={() => setAll(false)} title="Semua fitur" sub="Setiap benda di dapur 3D adalah satu fitur.">
        {ZONES.map((z) => <div key={z} className="mb-5"><p className="mb-2 font-semibold text-mute">{z}</p><div className="grid gap-2 sm:grid-cols-2">{STATIONS.filter((s) => s.zone === z).map((s) => <Item key={s.key} s={s} big />)}</div></div>)}
      </Dialog>
      <Dialog open={help} onClose={() => setHelp(false)} title="Tanya Miette" sub="Jawaban disusun AI dari keadaan tokomu. Periksa lagi sebelum mengambil keputusan penting.">
        <Chat inKitchen className="h-[min(56dvh,30rem)]" starters={["Apa yang harus kukerjakan sekarang?", "Bahan apa yang perlu dibeli?", "Bagaimana memasang diskon roti sisa?"]} />
      </Dialog>
      <Dialog open={menu} onClose={() => setMenu(false)} title={me.name} sub={`${me.title} di ${shop.name}`}>
        <div className="grid gap-2">
          <Link href="/dapur/pengaturan" onClick={() => setMenu(false)} className={cx(bar, "border border-line !min-h-13 bg-white hover:border-bleu")}><KeyRound size={20} />Pengaturan akun dan toko</Link>
          <Link href="/" className={cx(bar, "border border-line !min-h-13 bg-white hover:border-bleu")}><ExternalLink size={20} />Halaman depan Miette</Link>
          {me.isGuest && <Link href="/daftar" className={cx(bar, "!min-h-13 bg-beurre hover:bg-beurre-400")}>Buat akun untuk toko sungguhan</Link>}
          <form action={logout}><button type="submit" className={cx(bar, "w-full !min-h-13 bg-rose-50 text-framboise-600 hover:bg-rose-100")}><LogOut size={20} />Keluar</button></form>
        </div>
      </Dialog>
      <Confirm open={reset} onClose={() => setReset(false)} busy={busy} yes="Kembalikan" title="Kembalikan toko contoh ke isi awal?" onYes={() => go(() => resetDemo(), () => { setReset(false); location.assign("/masuk"); })}>Semua perubahan di Kenanga Boulangerie akan hilang, termasuk pesanan uji coba. Kamu perlu masuk lagi setelahnya.</Confirm>
    </MeProvider>
  );
}
