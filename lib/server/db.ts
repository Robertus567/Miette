import "server-only";
import { SCHEMA, SCHEMA_VERSION, UPGRADES } from "./schema";

export type Row = Record<string, unknown>;
/** Satu fungsi query. Di dalam transaksi, selalu pakai Q yang diberikan, bukan `q` global. */
export type Q = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };

const store = globalThis as unknown as { __mietteDb?: Promise<Db> };

/** Tanggal dikirim sebagai teks ISO supaya aman lewat server ke browser. */
const plain = (rows: Row[]): Row[] =>
  rows.map((r) => {
    const o: Row = {};
    for (const k in r) o[k] = r[k] instanceof Date ? (r[k] as Date).toISOString() : r[k];
    return o;
  });

async function connectPostgres(url: string): Promise<Db> {
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, {
    prepare: false,
    max: 4,
    idle_timeout: 20,
    connect_timeout: 12,
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require",
    onnotice: () => undefined,
  });
  const via = (runner: { unsafe: typeof sql.unsafe }): Q =>
    (async (text: string, params: unknown[] = []) => plain((await runner.unsafe(text, params as never[])) as unknown as Row[])) as Q;
  const direct = via(sql);
  // Basis data gratis tertidur bila lama tidak dipakai. Hanya kegagalan menyambung yang diulang.
  const q: Q = async <T,>(text: string, params: unknown[] = []) => {
    for (let i = 0; ; i++) {
      try {
        return await direct<T>(text, params);
      } catch (e) {
        const code = String((e as { code?: string }).code ?? "");
        if (i >= 2 || !/CONNECT_TIMEOUT|ECONNREFUSED|EAI_AGAIN/.test(code)) throw e;
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  };
  return { q, tx: (fn) => sql.begin((t) => fn(via(t as unknown as typeof sql))) as unknown as Promise<never> };
}

async function connectLocal(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.VERCEL ? "/tmp/miette-db" : process.env.PGLITE_DIR || ".data/miette";
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  const q = (async (text: string, params: unknown[] = []) => plain((await db.query(text, params)).rows as Row[])) as Q;
  return {
    q,
    tx: (fn) =>
      db.transaction((t) => fn((async (text: string, params: unknown[] = []) => plain((await t.query(text, params)).rows as Row[])) as Q)) as Promise<never>,
  };
}

async function migrate(db: Db) {
  const version = async (q: Q) => {
    const [t] = await q<{ ada: boolean }>("select to_regclass('app_meta') is not null as ada");
    return t?.ada ? Number((await q<{ value: string }>("select value from app_meta where key='schema'"))[0]?.value ?? 0) : 0;
  };
  // Beberapa server bisa menyala bersamaan. Kunci ini memastikan tabel hanya dibuat oleh satu di antaranya.
  if ((await version(db.q)) < SCHEMA_VERSION)
    await db.tx(async (q) => {
      await q("select pg_advisory_xact_lock(90209)");
      const from = await version(q);
      if (from >= SCHEMA_VERSION) return;
      await q("create table if not exists app_meta (key text primary key, value text not null)");
      if (from === 0) for (const s of SCHEMA) await q(s);
      else for (let v = from + 1; v <= SCHEMA_VERSION; v++) for (const s of UPGRADES[v] ?? []) await q(s);
      await q("insert into app_meta (key,value) values ('schema',$1) on conflict (key) do update set value=excluded.value", [String(SCHEMA_VERSION)]);
    });
  const { ensureDemo } = await import("./seed");
  await ensureDemo(db);
}

export function getDb(): Promise<Db> {
  store.__mietteDb ??= (async () => {
    const url = process.env.DATABASE_URL;
    const db = url ? await connectPostgres(url) : await connectLocal();
    await migrate(db);
    return db;
  })().catch((e) => {
    store.__mietteDb = undefined;
    throw e;
  });
  return store.__mietteDb;
}

export const q: Q = async <T,>(text: string, params: unknown[] = []) => (await getDb()).q<T>(text, params);
export const one = async <T,>(text: string, params: unknown[] = []): Promise<T | null> => (await q<T>(text, params))[0] ?? null;
export const tx = async <T,>(fn: (q: Q) => Promise<T>): Promise<T> => (await getDb()).tx(fn);
export const newId = () => crypto.randomUUID();

/** Sisip banyak baris sekaligus supaya ruang coba dibuat dengan sedikit perjalanan ke basis data. */
export async function insertMany(q: Q, table: string, rows: Row[], json: string[] = []) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const size = Math.max(1, Math.floor(900 / cols.length));
  for (let i = 0; i < rows.length; i += size) {
    const part = rows.slice(i, i + size);
    const params: unknown[] = [];
    const values = part.map((r) => `(${cols.map((c) => `$${params.push(json.includes(c) ? JSON.stringify(r[c]) : r[c])}${json.includes(c) ? "::text::jsonb" : ""}`).join(",")})`);
    await q(`insert into ${table} (${cols.join(",")}) values ${values.join(",")}`, params);
  }
}
