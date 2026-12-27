"use client";
import { useMemo, useState } from "react";
import { rupiah } from "@/lib/core/format";
import type { SellItem } from "@/lib/server/queries";
import { sellNow } from "@/lib/actions/orders";
import { Button, Dialog, useAct } from "@/components/ui";
import { Bayar, type Cara } from "./Bayar";
import { ProductPick, cartLines, cartTotal, type Cart } from "./ProductPick";

/** Pembeli yang datang langsung: pilih roti, terima uang, selesai. */
export function Kasir({ items, onClose }: { items: SellItem[]; onClose: () => void }) {
  const { busy, go } = useAct();
  const [cart, setCart] = useState<Cart>({});
  const [step, setStep] = useState<"pilih" | "bayar">("pilih");
  const [cash, setCash] = useState(0);
  const [how, setHow] = useState<Cara>("tunai");
  const [done, setDone] = useState<{ code: string; total: number; back: number } | null>(null);
  const stock = useMemo(() => [...items].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)), [items]);
  const lines = cartLines(stock, cart), total = cartTotal(stock, cart), n = lines.reduce((a, l) => a + l.qty, 0);
  const reset = () => { setDone(null); setCart({}); setCash(0); setHow("tunai"); setStep("pilih"); };
  if (done) return (
    <Dialog open onClose={onClose} tone="#157069" title="Terbayar" foot={<><Button look="garis" onClick={onClose}>Tutup</Button><Button onClick={reset}>Pembeli berikutnya</Button></>}>
      <div className="grid justify-items-center gap-1 py-6 text-center"><p className="text-mute">{done.back ? "Kembalian" : "Uangnya pas"}</p><p className="judul angka text-5xl">{rupiah(done.back || done.total)}</p><p className="mt-3 text-mute">{done.code}, total {rupiah(done.total)}. Stok etalase dan Keuangan sudah diperbarui.</p></div>
    </Dialog>
  );
  if (step === "bayar") return (
    <Dialog open onClose={onClose} tone="#157069" title={`Bayar ${rupiah(total)}`} sub={lines.map((l) => `${l.qty} ${l.name}`).join(", ")}
      foot={<><Button look="garis" className="mr-auto" onClick={() => setStep("pilih")}>Ubah roti</Button><Button busy={busy} disabled={cash < total} onClick={() => go(() => sellNow({ items: lines.map((l) => ({ productId: l.productId, lotId: l.lotId, qty: l.qty })), received: cash, method: how }), setDone)}>Selesaikan</Button></>}>
      <Bayar bill={total} amount={cash} onAmount={setCash} method={how} onMethod={setHow} />
    </Dialog>
  );
  return (
    <Dialog open wide onClose={onClose} tone="#157069" title="Kasir" sub="Untuk pembeli yang datang langsung. Pilih roti yang diambil dari etalase."
      foot={<><p className="mr-auto leading-snug"><span className="text-mute">{n ? `${n} roti` : "Belum ada roti dipilih"}</span><b className="judul angka block text-2xl font-normal">{rupiah(total)}</b></p><Button size="lg" disabled={!n} onClick={() => { setCash(how === "tunai" ? 0 : total); setStep("bayar"); }}>Lanjut bayar</Button></>}>
      <ProductPick items={stock} cart={cart} setCart={setCart} stockOnly />
    </Dialog>
  );
}
