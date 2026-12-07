import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = resolve(process.argv[2] || process.cwd());
const here = dirname(fileURLToPath(import.meta.url));
const page = resolve(root,'app/page.tsx');
if(!existsSync(page)||!existsSync(resolve(root,'app/api/access.ts'))) throw Error('Run from maliksgroupza root or pass repository directory as first argument.');
const files=['app/purchase-order-register.tsx','app/purchase-order-register.css','app/api/purchase-order-register/route.ts','drizzle/0078_purchase_order_register.sql','drizzle/0079_purchase_order_register_v2.sql','drizzle/0080_purchase_order_register_status.sql','app/api/purchase-order-register/sync/route.ts'];
const v1Hashes = {"app/purchase-order-register.tsx": "4d57c94d28ce978c5542db93ac13e658cda6f98c2c6f47b5a01989d887213a20", "app/purchase-order-register.css": "e458465dd978478e6fe5cda533fde9d4e712072841f5f07a3067f229e7674fb7", "app/api/purchase-order-register/route.ts": "813349e2dfff646162855789a2fa7ac7415b68e9af131035f6dab98a1c1cdfd4", "drizzle/0078_purchase_order_register.sql": "a5f2eeb1ea0f2a5ae0ad5f351cb1677ed98f5e94b7a2734cd99e73bdd3d0bc90"};
const v2Hashes = {"drizzle/0079_purchase_order_register_v2.sql": "95ce6f7a469e2c6c83a8cbb6b49431765037d9efc5ee721170332ade0c25d611", "drizzle/0078_purchase_order_register.sql": "a5f2eeb1ea0f2a5ae0ad5f351cb1677ed98f5e94b7a2734cd99e73bdd3d0bc90", "app/purchase-order-register.tsx": "afe47aa9179361903f8f8e9873760e3f7302b2c2e280495efe8b6c3ffa8d1bba", "app/purchase-order-register.css": "a669840ec280ca26298d8e13da56fa3f63ffb20e78618b54e94fd4e06c195ea7", "app/api/purchase-order-register/route.ts": "75d3ac9a970116811d02293bc2c2c672536a7ea600995f1b7ff2ded86f1e350f"};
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
for(const file of files){const source=resolve(here,'PATCH_FILES',file),dest=resolve(root,file);if(!existsSync(source))throw Error(`Missing patch file: ${file}`);if(existsSync(dest)&&!readFileSync(dest).equals(readFileSync(source))&&hash(dest)!==v1Hashes[file]&&hash(dest)!==v2Hashes[file])throw Error(`Existing ${file} differs. No changes written.`);}
if(!already){const backup=page+'.before-po-register';if(!existsSync(backup))copyFileSync(page,backup);}
for(const file of files){const dest=resolve(root,file);mkdirSync(dirname(dest),{recursive:true});if(!existsSync(dest)||!readFileSync(dest).equals(readFileSync(resolve(here,'PATCH_FILES',file))))copyFileSync(resolve(here,'PATCH_FILES',file),dest);}
if(!already)writeFileSync(page,text,'utf8');
if(readFileSync(worker,'utf8')!==workerText)writeFileSync(worker,workerText,'utf8');
console.log(already?'Purchase Order Register V3 files installed; sidebar preserved.':'Purchase Order Register added below Stock Orders.');
console.log('Next: npm run check; npm run db:migrate:production; deploy via existing GitHub workflow.');
