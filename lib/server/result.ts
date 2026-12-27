import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { Oops } from "./auth";

export type Result<T = undefined> = { ok: true; data: T; message?: string } | { ok: false; error: string; at?: number };

/** Membungkus aksi server: galat yang dikenal menjadi kalimat, sisanya dicatat dan disamarkan. */
export async function run<T>(fn: () => Promise<T | { data: T; message: string }>, message?: string): Promise<Result<T>> {
  try {
    const data = (await fn()) as T;
    return { ok: true, data, message };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof Oops) return { ok: false, error: e.message, at: e.at };
    if (e instanceof ZodError) return { ok: false, error: e.issues[0]?.message ?? "Isian belum lengkap." };
    console.error("[miette]", e);
    return { ok: false, error: "Ada gangguan di server. Perubahan belum tersimpan, coba sekali lagi." };
  }
}
