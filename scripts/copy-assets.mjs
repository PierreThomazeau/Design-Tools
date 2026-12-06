// Copie les images de inbox/inspi/ dans public/content/inspi/ pour que le site puisse les servir.
// Les fichiers d'origine ne sont jamais modifiés.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), process.env.CONTENT_DIR || ".");
const src = path.join(root, "inbox", "inspi");
const dest = path.join(process.cwd(), "public", "content", "inspi");
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
if (existsSync(src)) {
  for (const f of readdirSync(src)) {
    if (/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(f)) cpSync(path.join(src, f), path.join(dest, f));
  }
}
