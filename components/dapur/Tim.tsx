"use client";
import { Check, Flame, KeyRound, Pencil, Play, Plus, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cx } from "@/lib/core/format";
import { PERMS, PRESETS, normalizePerms, type Perm } from "@/lib/core/perms";
import { HOUR, ago, fromLocalInput, ms, toLocalInput, when } from "@/lib/core/time";
import type { MemberFull, MemberLite, Task } from "@/lib/server/queries";
import { assignOrderTask } from "@/lib/actions/orders";
import { deleteTask, moveTask, saveMember } from "@/lib/actions/shop";
import { Area, Badge, Button, Dialog, Empty, Field, IconButton, Input, Segment, Select, Switch, useAct, useNow } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

const HUE = ["#2f4fb5", "#c22852", "#3f7a34", "#a0541a", "#6a4bb0", "#157069"];
const Face = ({ name, i, size = "size-9" }: { name: string; i: number; size?: string }) => <span className={cx("judul grid shrink-0 place-items-center rounded-xl text-white", size)} style={{ background: HUE[Math.max(0, i) % HUE.length] }}>{name[0]}</span>;
const COL = { antre: "Menunggu", jalan: "Dikerjakan", beres: "Beres" } as const;

export function Tim({ tasks, members, team, boss, now0 }: { tasks: Task[]; members: MemberLite[]; team: MemberFull[]; boss: boolean; now0: number }) {
  const me = useMe();
  const [tab, setTab] = useState<"tugas" | "tim">("tugas");
  const [who, setWho] = useState("");
  const [col, setCol] = useState<Task["status"]>("antre");
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState<MemberFull | "baru" | null>(null);
  const list = tasks.filter((t) => !who || t.assignee_id === who);
  const open = tasks.filter((t) => t.status !== "beres").length;
  return (
    <>
      <Kop k="brigade" note={boss ? `${open} tugas terbuka untuk ${members.length} orang` : `${open} tugas untukmu`}>{boss && tab === "tugas" && <Button onClick={() => setAdd(true)}><Plus size={20} />Bagi tugas</Button>}{me.isOwner && tab === "tim" && <Button onClick={() => setEdit("baru")}><Plus size={20} />Tambah anggota</Button>}</Kop>
      {me.isOwner && <Segment label="Bagian Tim & Tugas" tone="#6a4bb0" value={tab} onChange={setTab} options={[{ value: "tugas", label: "Tugas", count: open }, { value: "tim", label: "Anggota", count: team.length }]} />}
      {tab === "tugas" ? (
        <>
          {boss && <div className="gulir-x mt-4 flex gap-1.5"><button type="button" aria-pressed={!who} onClick={() => setWho("")} className={cx("min-h-12 shrink-0 rounded-xl px-4 font-semibold", !who ? "bg-ink text-white" : "bg-white")}>Semua orang</button>{members.map((m, i) => <button key={m.id} type="button" aria-pressed={who === m.id} onClick={() => setWho(who === m.id ? "" : m.id)} className={cx("flex min-h-12 shrink-0 items-center gap-2 rounded-xl py-1.5 pr-4 pl-1.5 font-semibold", who === m.id ? "bg-ink text-white" : "bg-white")}><Face name={m.name} i={i} />{m.name.split(" ")[0]}</button>)}</div>}
          <div className="mt-4 @3xl:hidden"><Segment full label="Tahap tugas" tone="#6a4bb0" value={col} onChange={setCol} options={(Object.keys(COL) as Task["status"][]).map((c) => ({ value: c, label: COL[c], count: list.filter((t) => t.status === c).length }))} /></div>
          <div className="mt-4 grid items-start gap-4 @3xl:grid-cols-3">
            {(Object.keys(COL) as Task["status"][]).map((c) => { const l = list.filter((t) => t.status === c); return (
              <section key={c} className={cx("rounded-[22px] @3xl:bg-[#f1ecfa] @3xl:p-3", c !== col && "hidden @3xl:block")}>
                <h2 className="mb-2.5 hidden px-1.5 font-semibold @3xl:block">{COL[c]} <span className="angka text-mute">{l.length}</span></h2>
                <div className="grid gap-2.5">{l.map((t) => <TaskCard key={t.id} t={t} boss={boss} i={members.findIndex((m) => m.id === t.assignee_id)} now0={now0} />)}</div>
                {!l.length && <p className="px-3 py-7 text-center text-mute">{c === "antre" ? "Tidak ada tugas yang menunggu." : c === "jalan" ? "Belum ada yang mulai dikerjakan." : "Tugas yang beres dalam 3 hari tampil di sini."}</p>}
              </section>); })}
          </div>
          {!tasks.length && <div className="mt-4"><Empty img="/stasiun/brigade.webp?v=2" title="Belum ada tugas">Tugas membuat roti muncul di sini setelah jadwalnya ditentukan siapa yang mengerjakan.</Empty></div>}
        </>
      ) : (
        <div className="mt-5 grid gap-3 @2xl:grid-cols-2">
          {team.map((m, i) => (
            <article key={m.id} className={cx("kartu p-5", !m.active && "opacity-60")}>
              <div className="flex items-center gap-3.5"><Face name={m.name} i={i} size="size-14 text-2xl" /><div className="min-w-0 flex-1 leading-snug"><h3 className="text-lg font-semibold">{m.name}</h3><p className="break-words text-mute">{m.title}{m.username && `, ${m.username}`}</p></div>{m.role !== "pemilik" && <IconButton label={`Ubah ${m.name}`} onClick={() => setEdit(m)}><Pencil size={19} /></IconButton>}</div>
              <p className="mt-3">{m.open} tugas terbuka, {m.done7} beres minggu ini</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{m.role === "pemilik" ? <Badge tone="kuning">Semua izin</Badge> : !m.active ? <Badge tone="merah">Dinonaktifkan</Badge> : [...new Set(PERMS.filter((p) => m.perms.includes(p.key)).map((p) => p.group))].map((g) => <Badge key={g} tone="abu">{g}</Badge>)}</div>
            </article>
          ))}
        </div>
      )}
      {add && <AddTask members={members} onClose={() => setAdd(false)} />}
      {edit && <MemberForm key={edit === "baru" ? "baru" : edit.id} m={edit === "baru" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function TaskCard({ t, boss, i, now0 }: { t: Task; boss: boolean; i: number; now0: number }) {
  const me = useMe();
  const now = useNow(60_000, now0) || now0;
  const { busy, go } = useAct();
  const mine = t.assignee_id === me.memberId || boss, late = t.status !== "beres" && t.due_at && ms(t.due_at) < now;
  return (
    <article className="kartu p-4">
      <div className="flex items-start justify-between gap-2"><h3 className={cx("leading-snug font-semibold", t.status === "beres" && "text-mute line-through")}>{t.title}</h3>{boss && !t.batch_id && <IconButton label="Hapus tugas" className="-mt-2 -mr-2" onClick={() => go(() => deleteTask(t.id))}><Trash2 size={18} /></IconButton>}</div>
      {t.detail && <p className="mt-1 leading-snug text-mute">{t.detail}</p>}
      <p className="mt-2.5 flex items-center gap-2"><Face name={t.assignee ?? "?"} i={i} size="size-7 text-base" />{t.assignee?.split(" ")[0] ?? "Belum ditentukan"}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5" suppressHydrationWarning>{t.status === "beres" ? <Badge tone="hijau">Beres {ago(t.done_at!, now)}</Badge> : t.due_at && <Badge tone={late ? "merah" : "abu"}>{late ? "Terlewat " : ""}{when(t.due_at, now)}</Badge>}{t.order_code && <Link href={`/dapur/pesanan?pesanan=${t.order_id}`} className="font-semibold text-bleu underline underline-offset-4">{t.order_code}</Link>}</div>
      {mine && (t.batch_id ? t.status !== "beres" && me.can("fournee.lihat") && <Link href={`/dapur/jadwal?jadwal=${t.batch_id}`} className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-braise-50 font-semibold text-braise-700"><Flame size={18} />Kerjakan di Jadwal Produksi</Link> : (
        <div className="mt-3 flex gap-2">{t.status === "antre" && <Button size="sm" look="lembut" className="flex-1" busy={busy} onClick={() => go(() => moveTask(t.id, "jalan"))}><Play size={17} />Mulai</Button>}{t.status !== "beres" ? <Button size="sm" className="flex-1" busy={busy} onClick={() => go(() => moveTask(t.id, "beres"))}><Check size={18} />Beres</Button> : <Button size="sm" look="garis" busy={busy} onClick={() => go(() => moveTask(t.id, "jalan"))}><Undo2 size={17} />Buka lagi</Button>}</div>))}
    </article>
  );
}

function AddTask({ members, onClose }: { members: MemberLite[]; onClose: () => void }) {
  const { busy, go } = useAct();
  const [f, setF] = useState({ title: "", detail: "", who: "", due: toLocalInput(Math.ceil((Date.now() + 2 * HOUR) / HOUR) * HOUR) });
  return (
    <Dialog open onClose={onClose} tone="#6a4bb0" title="Bagi tugas" sub="Penerimanya langsung mendapat notifikasi." foot={<Button busy={busy} disabled={f.title.trim().length < 2 || !f.who} onClick={() => go(() => assignOrderTask({ title: f.title, detail: f.detail, assigneeId: f.who, dueAt: fromLocalInput(f.due) }), onClose)}>Bagikan</Button>}>
      <div className="grid gap-4">
        <Field label="Tugas"><Input value={f.title} maxLength={120} placeholder="Misalnya bersihkan loyang" onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Keterangan"><Area rows={2} maxLength={300} value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Untuk siapa"><Select value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })}><option value="">Pilih anggota</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field><Field label="Tenggat"><Input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field></div>
      </div>
    </Dialog>
  );
}

function MemberForm({ m, onClose }: { m: MemberFull | null; onClose: () => void }) {
  const me = useMe();
  const { busy, go } = useAct();
  const [f, setF] = useState({ name: m?.name ?? "", title: m?.title ?? "Baker", username: "", password: "", active: m?.active ?? true });
  const [perms, setPerms] = useState<Perm[]>(normalizePerms(m?.perms ?? PRESETS[0].perms));
  const flip = (k: Perm, on: boolean) => {
    const drop = new Set<string>([k, ...PERMS.filter((p) => "needs" in p && p.needs === k).map((p) => p.key)]);
    setPerms(on ? normalizePerms([...perms, k]) : perms.filter((p) => !drop.has(p)));
  };
  const same = (a: Perm[]) => a.length === perms.length && a.every((p) => perms.includes(p));
  return (
    <Dialog open wide onClose={onClose} tone="#6a4bb0" title={m ? m.name : "Anggota baru"} sub="Anggota hanya melihat bagian toko yang kamu izinkan." foot={<Button busy={busy} onClick={() => go(() => saveMember({ id: m?.id, name: f.name, title: f.title, username: m ? undefined : f.username, password: f.password || undefined, perms, active: f.active }), onClose)}>Simpan</Button>}>
      {!m && me.isGuest && <p className="mb-4 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">Di mode coba, akun baru tidak bisa dibuat. Kamu tetap bisa mengubah izin anggota yang sudah ada, lalu melihat hasilnya lewat pilihan Lihat sebagai.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama"><Input value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Peran"><Input value={f.title} maxLength={40} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        {!m && <Field label="Nama pengguna" hint="Dipakai untuk masuk, tanpa email."><Input value={f.username} autoCapitalize="none" autoComplete="off" onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} /></Field>}
        {(!m || !me.isGuest) && <Field label={m ? "Kata sandi baru" : "Kata sandi"} hint={m ? "Kosongkan bila tidak diganti." : "Minimal 8 karakter."}><Input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>}
      </div>
      <p className="mt-5 mb-2 font-semibold"><KeyRound size={18} className="mr-1.5 inline" />Izin</p>
      <div className="grid gap-2 sm:grid-cols-3">{PRESETS.map((p) => <button key={p.name} type="button" aria-pressed={same(normalizePerms(p.perms))} onClick={() => setPerms(normalizePerms(p.perms))} className={cx("rounded-2xl border-[1.5px] p-3 text-left leading-snug", same(normalizePerms(p.perms)) ? "border-[#6a4bb0] bg-[#f1ecfa]" : "border-line-deep")}><b className="block font-semibold">{p.name}</b><span className="text-mute">{p.hint}</span></button>)}</div>
      <div className="mt-3 grid gap-x-6 sm:grid-cols-2">{PERMS.map((p) => <Switch key={p.key} on={perms.includes(p.key)} onChange={(v) => flip(p.key, v)} label={p.label} hint={p.group} />)}</div>
      {m && <div className="mt-4 border-t border-line pt-3"><Switch on={f.active} onChange={(active) => setF({ ...f, active })} label="Akun aktif" hint="Bila dimatikan, anggota tidak bisa masuk dan tugas terbukanya dilepas." /></div>}
    </Dialog>
  );
}
