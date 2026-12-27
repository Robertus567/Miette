/** Kesalahan yang aman ditampilkan ke pengguna. */
export class Oops extends Error {
  /** `at`: waktu pengganti yang bisa langsung dipakai, bila ada. */
  constructor(message: string, public at?: number) { super(message); }
}
