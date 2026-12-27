/** Mengecilkan foto di browser sebelum dikirim: sisi terpanjang 1400 piksel. */
export async function shrink(file: File, max = 1400): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("Berkas ini bukan gambar yang bisa dibaca."));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    for (const [type, q] of [["image/webp", 0.84], ["image/jpeg", 0.82], ["image/jpeg", 0.6]] as const) {
      const b = await new Promise<Blob | null>((r) => c.toBlob(r, type, q));
      // Safari lama mengabaikan WebP dan mengembalikan PNG yang besar.
      if (b && b.type === type && b.size < 1_400_000) return new File([b], type === "image/webp" ? "foto.webp" : "foto.jpg", { type });
    }
    throw new Error("Foto ini terlalu besar. Pilih foto lain.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
