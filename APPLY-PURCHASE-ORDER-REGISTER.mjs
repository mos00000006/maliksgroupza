import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = resolve(process.argv[2] || process.cwd());
const here = dirname(fileURLToPath(import.meta.url));
const page = resolve(root,'app/page.tsx');
if(!existsSync(page)||!existsSync(resolve(root,'app/api/access.ts'))) throw Error('Run from maliksgroupza root or pass repository directory as first argument.');
const files=['app/purchase-order-register.tsx','app/purchase-order-register.css','app/api/purchase-order-register/route.ts','drizzle/0078_purchase_order_register.sql','drizzle/0079_purchase_order_register_v2.sql','drizzle/0080_purchase_order_register_status.sql','drizzle/0081_po_register_archive.sql','app/api/purchase-order-register/sync/route.ts'];
const v1Hashes = {"app/purchase-order-register.tsx": "4d57c94d28ce978c5542db93ac13e658cda6f98c2c6f47b5a01989d887213a20", "app/purchase-order-register.css": "e458465dd978478e6fe5cda533fde9d4e712072841f5f07a3067f229e7674fb7", "app/api/purchase-order-register/route.ts": "813349e2dfff646162855789a2fa7ac7415b68e9af131035f6dab98a1c1cdfd4", "drizzle/0078_purchase_order_register.sql": "a5f2eeb1ea0f2a5ae0ad5f351cb1677ed98f5e94b7a2734cd99e73bdd3d0bc90"};
const v2Hashes = {"drizzle/0079_purchase_order_register_v2.sql": "95ce6f7a469e2c6c83a8cbb6b49431765037d9efc5ee721170332ade0c25d611", "drizzle/0078_purchase_order_register.sql": "a5f2eeb1ea0f2a5ae0ad5f351cb1677ed98f5e94b7a2734cd99e73bdd3d0bc90", "app/purchase-order-register.tsx": "afe47aa9179361903f8f8e9873760e3f7302b2c2e280495efe8b6c3ffa8d1bba", "app/purchase-order-register.css": "a669840ec280ca26298d8e13da56fa3f63ffb20e78618b54e94fd4e06c195ea7", "app/api/purchase-order-register/route.ts": "75d3ac9a970116811d02293bc2c2c672536a7ea600995f1b7ff2ded86f1e350f"};
const v3Hashes = {"app/api/purchase-order-register/route.ts":"9da474441df44f944497db41b12a190ae3855ca0a7f22a0c96202e0b2fb1ae20","app/purchase-order-register.tsx":"8fe48e45234044a9d54d25f93f114e731018b9b5590442d757e4455bc263cd0a"};
const v7UiHashes = {"app/purchase-order-register.tsx": "1349fdaaba5326ade915e5767dc9003eed84fd971c18423c101fc63e98591c0e", "app/purchase-order-register.css": "a669840ec280ca26298d8e13da56fa3f63ffb20e78618b54e94fd4e06c195ea7"};
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
let text=readFileSync(page,'utf8');
const already=text.includes('import PurchaseOrderRegister from "./purchase-order-register";');
function replace(before,after,count=1){const n=text.split(before).length-1;if(n!==count)throw Error(`Expected ${count} match(es), found ${n}: ${before.slice(0,120)}. No changes written.`);text=text.split(before).join(after);}
if(!already){
 replace('import StockOrdersWorkspace from "./stock-orders-workspace";','import StockOrdersWorkspace from "./stock-orders-workspace";\nimport PurchaseOrderRegister from "./purchase-order-register";');
 replace('  "Stock Orders",\n  "Wholesale Division",','  "Stock Orders",\n  "Purchase Order Register",\n  "Wholesale Division",');
 replace('    case "Wholesale Division":','    case "Purchase Order Register":\n      return (\n        <svg {...common}>\n          <path d="M8 4h8l4 4v12H4V4h4M16 4v5h4M8 12h8M8 16h5" />\n          <path d="m14 16 1.5 1.5L19 14" />\n        </svg>\n      );\n    case "Wholesale Division":');
 replace('["Buyer Workspace", "Stock Orders", "Store Specials", "Our Catalogue"]','["Buyer Workspace", "Stock Orders", "Purchase Order Register", "Store Specials", "Our Catalogue"]',2);
 replace('if (item === "Stock Orders") return','if (item === "Stock Orders" || item === "Purchase Order Register") return');
 replace('    "Stock Orders": "Branch replenishment orders sent to the Head Office warehouse buyer for confirmation, picking and dispatch.",','    "Stock Orders": "Branch replenishment orders sent to the Head Office warehouse buyer for confirmation, picking and dispatch.",\n    "Purchase Order Register": "Track purchase orders sent to Head Office, responses, follow-ups and receipts.",');
 replace('  const isStockOrdersView = active === "Stock Orders";','  const isStockOrdersView = active === "Stock Orders";\n  const isPurchaseOrderRegisterView = active === "Purchase Order Register";');
 replace('!isStockOrdersView && !isStoreSpecialsView','!isStockOrdersView && !isPurchaseOrderRegisterView && !isStoreSpecialsView',2);
 replace('        ) : isStockOrdersView ? (\n          <StockOrdersWorkspace currentUser={currentUser} />','        ) : isPurchaseOrderRegisterView ? (\n          <PurchaseOrderRegister />\n        ) : isStockOrdersView ? (\n          <StockOrdersWorkspace currentUser={currentUser} />');
 replace('This user can only access Buyer Workspace, Stock Orders, Store Specials and Our Catalogue.','This user can only access Buyer Workspace, Stock Orders, Purchase Order Register, Store Specials and Our Catalogue.');
} else if(!text.includes('isPurchaseOrderRegisterView')||!text.includes('<PurchaseOrderRegister />')) throw Error('Partial prior installation detected; inspect page.tsx before proceeding.');
// PO recovery V5: use the same permissions as the register API and guarantee one sidebar entry.
// No permission expansion: restricted HR, checkout and branch-stock-only identities remain isolated.
// Repair old V5 installations without changing the rendered sidebar map contract.
if(text.includes('const poSidebarNavigation =')) {
 replace('    sidebarNavigation = hrOnlyAccess','    baseSidebarNavigation = hrOnlyAccess');
 replace('const poSidebarNavigation =','const sidebarNavigation =');
 replace('const list = sidebarNavigation.filter','const list = baseSidebarNavigation.filter');
 replace('{poSidebarNavigation.map((n) => {','{sidebarNavigation.map((n) => {');
}
if(!text.includes('const sidebarNavigation =')) {
 replace('    sidebarNavigation = hrOnlyAccess','    baseSidebarNavigation = hrOnlyAccess');
 replace('        : availableNav;',`        : availableNav;
  const sidebarNavigation = (() => {
    const role = currentUser.role || "";
    const allowed = !["Human Resource (HR)", "Sales / Tills", "Branch Stock Orders"].includes(role) &&
      (["Owner / Admin", "Developer / Technical Admin", "Buyer", "Regional Manager", "Store Manager", "Department Manager"].includes(role) || currentUser.access_scope === "Full company");
    const list = baseSidebarNavigation.filter(n => n !== "Purchase Order Register");
    if (!allowed) return list;
    const index = list.indexOf("Stock Orders");
    list.splice(index < 0 ? list.length : index + 1, 0, "Purchase Order Register");
    return list;
  })();`);
 replace('              key={n}\n              className={active === n ? "active" : ""}', '              key={n}\n              data-po-register-nav={n === "Purchase Order Register" ? "v5" : undefined}\n              className={active === n ? "active" : ""}');
 // If the stateful navigation is unavailable for any reason, use the protected standalone page.
 replace('                setActive(n);\n                setSearch("");','                if (n === "Purchase Order Register" && !availableNav.includes(n)) {\n                  window.location.assign("/purchase-order-register");\n                  return;\n                }\n                setActive(n);\n                setSearch("");');
}
if(!text.includes('data-po-register-nav')||!text.includes('<PurchaseOrderRegister />')||!text.includes('sidebarNavigation.map'))throw Error('PO navigation repair incomplete. No changes written.');
const paiaMarker = text.indexOf('PAIA_MANUAL_SIDEBAR_BUTTON_V4');
if(paiaMarker<0 || paiaMarker>=text.indexOf('sidebarNavigation.map'))throw Error('PAIA sidebar ordering differs. No changes written.');
// PWA recovery: replace the old code-cache generation and prefer the network for executable UI assets.
const swPath=resolve(root,'public/sw.js');
let sw=readFileSync(swPath,'utf8');
const cacheMarker='maliks-group-hub-shell-v11-po-recovery';
if(!sw.includes(cacheMarker)) {
 const cachePattern=/const CACHE = "maliks-group-hub-shell-v[^"\n]+";/;
 if(!cachePattern.test(sw))throw Error('Service worker cache declaration differs. No changes written.');
 sw=sw.replace(cachePattern,`const CACHE = "${cacheMarker}";`);
 const fetchAnchor='  event.respondWith(\n    caches.match(request).then((cached) => {';
 if(sw.split(fetchAnchor).length!==2)throw Error('Service worker fetch handler differs. No changes written.');
 sw=sw.replace(fetchAnchor,`  // Network first for UI code; offline fallback only. Never cache API or document responses here.
  if (request.destination === "script" || request.destination === "style" || /\\.(?:m?js|css)$/.test(url.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-cache" });
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
${fetchAnchor}`);
}
// Permit only the exact machine endpoint; the route requires its own scoped bearer secret.
const worker=resolve(root,'worker/index.ts');
let workerText=readFileSync(worker,'utf8');
const syncMarker='// PO_SHEETS_SYNC_V3';
const workerAnchor='      // END PHASE 21 PUBLIC QUOTATION INTAKE';
if(!workerText.includes(syncMarker)){
 if(workerText.split(workerAnchor).length!==2)throw Error('Worker integration anchor changed. No changes written.');
 workerText=workerText.replace(workerAnchor,`      ${syncMarker}
      if (url.pathname === "/api/purchase-order-register/sync" && ["GET", "POST"].includes(request.method)) {
        const syncHeaders = new Headers(request.headers);
        syncHeaders.delete("x-maliks-hub-user-email");
        syncHeaders.delete("x-maliks-hub-user-name");
        return secure(await handler.fetch(new Request(request,{headers:syncHeaders}),env,ctx));
      }
${workerAnchor}`);
}
// Validate every source and destination before changing the repository.
for(const file of files){const source=resolve(here,'PATCH_FILES',file),dest=resolve(root,file);if(!existsSync(source))throw Error(`Missing patch file: ${file}`);if(existsSync(dest)&&!readFileSync(dest).equals(readFileSync(source))&&hash(dest)!==v1Hashes[file]&&hash(dest)!==v2Hashes[file]&&hash(dest)!==v3Hashes[file]&&hash(dest)!==v7UiHashes[file])throw Error(`Existing ${file} differs. No changes written.`);}
if(!already){const backup=page+'.before-po-register';if(!existsSync(backup))copyFileSync(page,backup);}
for(const file of files){const dest=resolve(root,file);mkdirSync(dirname(dest),{recursive:true});if(!existsSync(dest)||!readFileSync(dest).equals(readFileSync(resolve(here,'PATCH_FILES',file))))copyFileSync(resolve(here,'PATCH_FILES',file),dest);}
if(readFileSync(page,'utf8')!==text)writeFileSync(page,text,'utf8');
if(readFileSync(swPath,'utf8')!==sw)writeFileSync(swPath,sw,'utf8');
if(readFileSync(worker,'utf8')!==workerText)writeFileSync(worker,workerText,'utf8');
console.log('Purchase Order Register V5.1 verified below Stock Orders; V4 live refresh and V3 sync preserved.');
console.log('Next: npm run check; npm run db:migrate:production; deploy via existing GitHub workflow.');
