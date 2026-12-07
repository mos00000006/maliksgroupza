import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const page = readFileSync("app/page.tsx", "utf8");
for (const marker of ["poSidebarNavigation.map", "data-po-register-nav", "<PurchaseOrderRegister />"]) {
  if (!page.includes(marker)) throw Error("PO register source missing: " + marker);
}
const root = "dist/client";
if (!existsSync(root)) throw Error("Client build missing; cannot verify purchase order navigation.");
function* files(dir) {
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.(?:m?js)$/.test(entry.name)) yield path;
  }
}
const markers = ["data-po-register-nav", "HEAD OFFICE PURCHASE ORDER CONTROL", "HEAD OFFICE PURCHASE ORDER TRACKER", "OUTSTANDING ITEMS"];
const missing = new Set(markers);
for (const path of files(root)) {
  const content = readFileSync(path, "utf8");
  for (const marker of missing) if (content.includes(marker)) missing.delete(marker);
  if (!missing.size) break;
}
if (missing.size) throw Error("Refusing deployment: PO register missing from client bundle: " + [...missing].join(", "));
console.log("PO V5 build verified: sidebar and all three register sections are in the client bundle.");
