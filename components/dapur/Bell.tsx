"use client";
import { Bell, BellRing, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/core/format";
import { NOTIF, type NotifItem } from "@/lib/core/notif";
import { ago } from "@/lib/core/time";
import { readNotifs } from "@/lib/actions/shop";
import { Button, Dialog, Empty, IconButton, Segment, toast } from "@/components/ui";

const TONE: Record<string, string> = { Pesanan: "#c22852", Dapur: "#c23f1c", Bahan: "#3f7a34", Tim: "#6a4fc0" };
/** Dua nada lonceng meja. Dibuat di browser, jadi tidak perlu berkas suara. */
function ding(ctx: AudioContext) {
  [[1318, 0], [1760, 0.13]].forEach(([f, d]) => {
    const t = ctx.currentTime + d, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 1);
  });
}

export function NotifBell({ initial, className }: { initial: NotifItem[]; className?: string }) {
  const router = useRouter();
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<string>("Semua");
  const [sound, setSound] = useState(true);
  const seen = useRef(new Set(initial.map((n) => n.id)));
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);
  const stamp = useRef("");

  useEffect(() => {
    const on = localStorage.getItem("miette:suara") !== "mati";
    setSound(on);
    soundRef.current = on;
    // Browser hanya mengizinkan suara setelah pengguna menyentuh halaman.
    const unlock = () => {
      const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (A && !audio.current) audio.current = new A();
      void audio.current?.resume();
    };
    addEventListener("pointerdown", unlock, { once: true });
    return () => removeEventListener("pointerdown", unlock);
  }, []);
  const poll = useCallback(async () => {
    if (document.hidden) return;
    try {
      const r = await fetch("/api/denyut", { cache: "no-store" });
      if (r.status === 401) return void location.assign("/masuk");
      if (!r.ok) return;
      const d = (await r.json()) as { notifs: NotifItem[]; stamp: string };
      const fresh = d.notifs.filter((n) => !seen.current.has(n.id) && !n.read_at);
      d.notifs.forEach((n) => seen.current.add(n.id));
      setList(d.notifs);
      if (fresh.length) {
        const n = fresh[0];
        toast(n.title, "kabar", { sub: fresh.length > 1 ? `dan ${fresh.length - 1} notifikasi lain` : n.body, href: n.href });
        if (soundRef.current && audio.current?.state === "running") ding(audio.current);
      }
      if (fresh.length || (stamp.current && stamp.current !== d.stamp)) router.refresh();
      stamp.current = d.stamp;
    } catch { /* Jaringan putus sebentar: dicoba lagi pada putaran berikutnya. */ }
  }, [router]);
  useEffect(() => {
    const first = setTimeout(poll, 1500);
    const t = setInterval(poll, 12_000);
    document.addEventListener("visibilitychange", poll);
    return () => { clearTimeout(first); clearInterval(t); document.removeEventListener("visibilitychange", poll); };
  }, [poll]);

  const unread = list.filter((n) => !n.read_at).length;
  const mark = (ids: string[] | "semua") => {
    setList((l) => l.map((n) => (ids === "semua" || ids.includes(n.id) ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)));
    void readNotifs(ids);
  };
  const shown = list.filter((n) => tab === "Semua" || NOTIF[n.kind]?.group === tab);
  const flip = () => { const v = !sound; setSound(v); soundRef.current = v; localStorage.setItem("miette:suara", v ? "hidup" : "mati"); if (v && audio.current) ding(audio.current); };
  return (
    <>
      <button type="button" aria-label={unread ? `${unread} notifikasi belum dibaca` : "Notifikasi"} onClick={() => setOpen(true)} className={cx("relative grid size-11 shrink-0 place-items-center rounded-xl hover:bg-bleu-50", className)}>
        {unread ? <BellRing size={23} /> : <Bell size={23} />}
        {unread > 0 && <span className="angka absolute -top-1 -right-1 grid h-6 min-w-6 place-items-center rounded-lg bg-framboise px-1 text-[0.9rem] font-bold text-white">{unread > 99 ? "99" : unread}</span>}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Notifikasi" sub={unread ? `${unread} belum dibaca` : "Semuanya sudah dibaca"}
        foot={<><IconButton label={sound ? "Matikan suara" : "Nyalakan suara"} onClick={flip} className="mr-auto">{sound ? <Volume2 size={22} /> : <VolumeX size={22} />}</IconButton><Button look="lembut" disabled={!unread} onClick={() => mark("semua")}>Tandai semua dibaca</Button></>}>
        <Segment label="Saring notifikasi" value={tab} onChange={setTab} options={["Semua", "Pesanan", "Dapur", "Bahan", "Tim"].map((v) => ({ value: v, label: v }))} />
        <ul className="mt-3 grid gap-2">
          {shown.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => { mark([n.id]); setOpen(false); if (n.href) router.push(n.href); }} className={cx("flex w-full gap-3 rounded-2xl border p-3.5 text-left transition-colors hover:border-bleu-400", n.read_at ? "border-line bg-white" : "border-beurre bg-beurre-50")}>
                <span className="mt-1 h-auto w-1.5 shrink-0 self-stretch rounded" style={{ background: TONE[NOTIF[n.kind]?.group ?? "Tim"] }} />
                <span className="min-w-0 flex-1">
                  <span className={cx("block leading-snug", !n.read_at && "font-semibold")}>{n.title}</span>
                  {n.body && <span className="mt-0.5 block text-base leading-snug text-mute">{n.body}</span>}
                  <span className="mt-1 block text-[0.95rem] text-mute">{ago(n.created_at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <Empty img="/orang/miette.webp" title="Belum ada notifikasi">Pesanan baru, waktu mulai membuat roti, dan bahan yang menipis akan muncul di sini.</Empty>}
      </Dialog>
    </>
  );
}
