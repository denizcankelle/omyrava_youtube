// Paneli ve worker'i tek komutla baslatir: npm run dev:all (gelistirme) ya da
// npm run start:all (derlenmis panel; BASLAT.bat bunu kullanir: dosya izleme ve surekli
// yeniden yukleme yok, daha hizli).
// Worker beklenmedik sekilde kapanirsa otomatik yeniden baslatilir; panel kapanirsa hepsi kapanir.
//
// Kendini guncelleme (yalniz start:all): proje klasorunde ".yeniden-baslat" dosyasi belirirse
// ve o anda calisan is yoksa panel yeniden derlenir, panel ve worker yeni kodla yeniden baslar.
// Boylece kod guncellemesinden sonra pencereyi elle kapatip acmak gerekmez.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const win = process.platform === "win32";
const npm = win ? "npm.cmd" : "npm";
const shell = win;
const prod = process.argv.includes("--prod");
const root = process.cwd();
const FLAG = path.join(root, ".yeniden-baslat");
const HEARTBEAT = path.join(root, process.env.DATA_DIR || "data", "worker.json");

let stopping = false;
let updating = false;
let worker = null;
let web = null;
let restarts = 0;

/** Alt sureci tum cocuklariyla kapatir (Windows'ta npm.cmd'nin altindaki node dahil). */
function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (win) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(-child.pid, "SIGTERM"); // surec grubu (npm + altindaki node)
    } catch {
      child.kill("SIGTERM");
    }
  }
}

function startWorker() {
  const w = spawn(npm, ["run", "worker"], { stdio: "inherit", shell, detached: !win });
  worker = w;
  w.on("exit", (code) => {
    if (stopping || updating || worker !== w) return;
    restarts++;
    console.log(`[worker] kapandi (${code}); ${restarts}. kez yeniden baslatiliyor...`);
    setTimeout(
      () => {
        if (!stopping && !updating && worker === w) startWorker();
      },
      Math.min(30000, 2000 * restarts),
    );
  });
}

function startWeb() {
  const p = spawn(npm, ["run", prod ? "start" : "dev"], {
    stdio: "inherit",
    shell,
    detached: !win,
  });
  web = p;
  p.on("exit", (code) => {
    if (updating || web !== p) return;
    console.log(`[web] kapandi (${code})`);
    stopping = true;
    killTree(worker);
    process.exit(code ?? 0);
  });
}

function activeJobs() {
  try {
    const hb = JSON.parse(fs.readFileSync(HEARTBEAT, "utf8"));
    // Sinyal eskiyse worker calismiyor demektir: bekleme
    return Date.now() - hb.at < 20000 ? Number(hb.active) || 0 : 0;
  } catch {
    return 0;
  }
}

function waitExit(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    setTimeout(resolve, 8000);
  });
}

async function selfUpdate() {
  if (!prod || stopping || updating || !fs.existsSync(FLAG)) return;
  if (activeJobs() > 0) return; // calisan is bitsin
  updating = true;
  try {
    fs.rmSync(FLAG, { force: true });
    console.log("");
    console.log(
      "=== Guncelleme bulundu: panel yeniden derleniyor, program yeniden baslatiliyor ===",
    );
    const oldWorker = worker;
    const oldWeb = web;
    killTree(oldWorker);
    killTree(oldWeb);
    await Promise.all([waitExit(oldWorker), waitExit(oldWeb)]);
    const b = spawnSync(npm, ["run", "build"], { stdio: "inherit", shell });
    if (b.status !== 0) console.log("UYARI: derleme basarisiz oldu; eski panelle devam ediliyor.");
    startWeb();
    startWorker();
    console.log("=== Guncelleme tamam ===");
  } finally {
    updating = false;
  }
}

startWeb();
startWorker();
if (prod) setInterval(() => void selfUpdate(), 15000);

process.on("SIGINT", () => {
  stopping = true;
  killTree(web);
  killTree(worker);
});
