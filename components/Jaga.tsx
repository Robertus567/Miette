"use client";
import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui";

/** Bila satu bagian gagal tampil, bagian lain dan isian pengguna tetap ada. */
export class Jaga extends Component<{ children: ReactNode; watch?: unknown }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { console.error("[bagian]", e); }
  componentDidUpdate(p: { watch?: unknown }) { if (this.state.broken && p.watch !== this.props.watch) this.setState({ broken: false }); }
  render() {
    if (!this.state.broken) return this.props.children;
    return <div role="alert" className="rounded-2xl bg-rose-50 p-5 text-ink"><p className="font-semibold">Bagian ini gagal ditampilkan.</p><p className="mt-1 mb-3">Isianmu tidak hilang. Ubah angkanya atau coba tampilkan lagi.</p><Button look="garis" onClick={() => this.setState({ broken: false })}>Tampilkan lagi</Button></div>;
  }
}
