// Menyiapkan dan menjalankan Miette di komputer sendiri. Dipanggil oleh Jalankan-Miette.bat atau `npm run jalankan`.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const win = process.platform === "win32", quiet = process.argv.includes("--tanpa-browser");
const say = (s) => console.log(`\n  ${s}`);
const stop = (s) => { console.error(`\n  GAGAL: ${s}\n`); process.exit(1); };
const npm = (args) => spawnSync("npm", args, { stdio: "inherit", shell: win }).status === 0;

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 9)) stop(`Node.js ${process.versions.node} terlalu lama. Pasang versi 20.9 atau lebih baru dari https://nodejs.org`);

const open = (url) => { if (quiet) return; const [c, a] = win ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]]; spawn(c, a, { stdio: "ignore", detached: true }).on("error", () => say(`Buka alamat ini di browser: ${url}`)).unref(); };
const alive = async (port) => { try { const r = await fetch(`http://localhost:${port}/api/hidup`, { signal: AbortSignal.timeout(2500) }); return (await r.text()).includes("miette"); } catch { return false; } };

// Basis data lokal hanya boleh dibuka satu proses. Bila Miette sudah menyala, cukup buka browsernya.
const lock = join(".data", "berjalan");
if (existsSync(lock)) { const port = Number(readFileSync(lock, "utf8")); if (port && (await alive(port))) { say(`Miette sudah menyala di http://localhost:${port}`); open(`http://localhost:${port}`); process.exit(0); } rmSync(lock, { force: true }); }

const print = (s) => createHash("sha1").update(s).digest("hex");
const same = (f, v) => existsSync(f) && readFileSync(f, "utf8") === v;
const deps = print(readFileSync("package-lock.json") + process.version + process.platform + process.arch), depsMark = join("node_modules", ".miette");
if (!same(depsMark, deps)) {
  say("Memasang komponen. Hanya terjadi sekali dan butuh internet.");
  if (!npm(["ci", "--include=dev", "--no-audit", "--no-fund"]) && !npm(["install", "--include=dev", "--no-audit", "--no-fund"])) stop("Komponen tidak terpasang. Periksa sambungan internet, lalu jalankan lagi.");
  writeFileSync(depsMark, deps);
}

const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
if (!/^AUTH_SECRET=.{16,}/m.test(env)) writeFileSync(".env.local", `${env.replace(/^AUTH_SECRET=.*\r?\n?/m, "").trimEnd()}\nAUTH_SECRET=${randomBytes(32).toString("hex")}\n`.trimStart());

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const src = ["app", "components", "lib", "public"].flatMap(walk).concat("next.config.ts", "package-lock.json").sort();
const code = print(src.map((f) => `${f}:${/\.(tsx?|css|json|svg)$/.test(f) ? print(readFileSync(f)) : statSync(f).size}`).join("\n")), codeMark = join(".next", "miette-build");
const next = join("node_modules", "next", "dist", "bin", "next");
if (!same(codeMark, code) || !existsSync(join(".next", "BUILD_ID"))) {
  say("Menyusun aplikasi. Sekitar satu sampai tiga menit saat pertama kali.");
  if (spawnSync(process.execPath, [next, "build"], { stdio: "inherit" }).status !== 0) stop("Penyusunan berhenti. Pesan di atas menunjukkan penyebabnya.");
  writeFileSync(codeMark, code);
}

const free = (port) => new Promise((ok) => { const s = createServer().once("error", () => ok(false)).once("listening", () => s.close(() => ok(true))).listen(port); });
let port = 3000;
while (!(await free(port))) if (++port > 3050) stop("Tidak ada port kosong antara 3000 dan 3050.");
const url = `http://localhost:${port}`;
const server = spawn(process.execPath, [next, "start", "-p", String(port)], { stdio: ["ignore", "inherit", "inherit"] });
mkdirSync(".data", { recursive: true });
writeFileSync(lock, String(port));
const end = () => { rmSync(lock, { force: true }); server.kill(); };
process.on("SIGINT", end); process.on("SIGTERM", end); process.on("SIGHUP", end);
server.on("exit", (c) => { rmSync(lock, { force: true }); process.exit(c ?? 0); });
for (let i = 0; i < 120 && !(await alive(port)); i++) await new Promise((r) => setTimeout(r, 500));
say(`Miette menyala di ${url}`);
say("Akun contoh: juri@miette.id, sandi remahroti9");
say("Biarkan jendela ini terbuka. Tutup jendela atau tekan Ctrl+C untuk berhenti.\n");
open(url);
