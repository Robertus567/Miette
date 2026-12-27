"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { login, signup } from "@/lib/actions/auth";
import { Button, Field, Input } from "@/components/ui";
import { useAct } from "@/components/ui";
import { Try } from "./Try";

function Sandi({ value, onChange, auto, hint }: { value: string; onChange: (s: string) => void; auto: string; hint?: string }) {
  const [see, setSee] = useState(false);
  return <div><Field label="Kata sandi" hint={hint}><Input type={see ? "text" : "password"} value={value} required autoComplete={auto} maxLength={72} onChange={(e) => onChange(e.target.value)} className="pr-14" /></Field><button type="button" className="relative float-right -mt-[3rem] grid size-12 place-items-center text-mute" style={hint ? { marginTop: "-5rem" } : undefined} aria-label={see ? "Sembunyikan sandi" : "Lihat sandi"} onClick={() => setSee(!see)}>{see ? <EyeOff size={21} /> : <Eye size={21} />}</button></div>;
}
const Bingkai = ({ title, sub, children, foot }: { title: string; sub: string; children: ReactNode; foot: ReactNode }) => (
  <div className="wadah grid max-w-[68rem] items-stretch py-8 lg:grid-cols-[1fr_1.05fr] lg:py-14">
    <div className="hidden place-content-center justify-items-center rounded-l-[28px] bg-beurre p-10 text-center lg:grid">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/orang/kawan.webp" alt="" width={300} height={300} className="h-72 object-contain" /><p className="judul mt-5 max-w-[16ch] text-[1.8rem]">Selamat datang di dapur</p></div>
    <div className="rounded-[28px] border border-line bg-white p-6 sm:p-10 lg:rounded-l-none"><h1 className="judul text-[clamp(2rem,1.6rem+1.6vw,2.7rem)]">{title}</h1><p className="mt-2 mb-7 text-mute">{sub}</p>{children}<div className="mt-7 border-t border-line pt-6">{foot}</div></div>
  </div>
);
export function Masuk() {
  const { busy, go } = useAct();
  const [who, setWho] = useState(""), [password, setPass] = useState("");
  return (
    <Bingkai title="Masuk" sub="Pemilik memakai email. Anggota tim memakai nama pengguna dari pemilik toko." foot={<div className="grid gap-4"><p>Belum punya toko? <Link href="/daftar" className="font-semibold text-bleu-600 underline underline-offset-4">Daftar gratis</Link></p><Try look="lembut" size="md">Coba tanpa akun</Try></div>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); go(() => login({ who, password })); }}><Field label="Email atau nama pengguna"><Input value={who} required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={120} onChange={(e) => setWho(e.target.value)} /></Field><Sandi value={password} onChange={setPass} auto="current-password" /><Button type="submit" size="lg" busy={busy} className="mt-2">Masuk ke dapur</Button></form>
    </Bingkai>
  );
}
export function Daftar() {
  const { busy, go } = useAct();
  const [f, setF] = useState({ name: "", shop: "", city: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Bingkai title="Buka tokomu" sub="Gratis. Setelah ini kamu bisa mencatat produk pertama dan menyalakan oven." foot={<div className="grid gap-4"><p>Sudah punya akun? <Link href="/masuk" className="font-semibold text-bleu-600 underline underline-offset-4">Masuk</Link></p><Try look="lembut" size="md">Coba tanpa akun</Try></div>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); go(() => signup(f)); }}>
        <Field label="Nama kamu"><Input value={f.name} required minLength={2} maxLength={60} autoComplete="name" onChange={set("name")} /></Field>
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]"><Field label="Nama bakery"><Input value={f.shop} required minLength={2} maxLength={60} autoComplete="organization" onChange={set("shop")} /></Field><Field label="Kota"><Input value={f.city} maxLength={60} autoComplete="address-level2" onChange={set("city")} /></Field></div>
        <Field label="Email"><Input type="email" value={f.email} required maxLength={120} autoComplete="email" onChange={set("email")} /></Field>
        <Sandi value={f.password} onChange={(password) => setF({ ...f, password })} auto="new-password" hint="Minimal 8 karakter." />
        <Button type="submit" size="lg" busy={busy} className="mt-2">Buka toko</Button>
      </form>
    </Bingkai>
  );
}
