import { z } from "zod";

/** Potongan validasi yang dipakai bersama oleh aksi server. */
export const id = z.string({ message: "Data tidak dikenal." }).min(1, "Data tidak dikenal.").max(80);
export const name = (label: string, max = 80) => z.string({ message: `${label} belum diisi.` }).trim().min(2, `${label} minimal 2 huruf.`).max(max, `${label} terlalu panjang.`);
export const optional = (max = 400) => z.string().trim().max(max, `Teks maksimal ${max} huruf.`).default("");
export const int = (label: string, min: number, max: number) =>
  z.coerce.number({ message: `${label} harus berupa angka.` }).int(`${label} harus bilangan bulat.`).min(min, `${label} minimal ${min.toLocaleString("id-ID")}.`).max(max, `${label} maksimal ${max.toLocaleString("id-ID")}.`);
export const decimal = (label: string, min: number, max: number) =>
  z.coerce.number({ message: `${label} harus berupa angka.` }).min(min, `${label} minimal ${min.toLocaleString("id-ID")}.`).max(max, `${label} maksimal ${max.toLocaleString("id-ID")}.`);
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam tidak valid.");
export const phone = z.string().trim().max(20, "Nomor WhatsApp terlalu panjang.").refine((v) => v === "" || v.replace(/\D/g, "").length >= 9, "Nomor WhatsApp minimal 9 angka.");
export const epoch = z.number({ message: "Tanggal dan jam belum diisi." }).finite("Tanggal dan jam belum diisi.");
