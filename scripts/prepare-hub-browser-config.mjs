// Local browser CI only: reconcile duplicated generated bindings with the disposable migration DB.
import fs from "node:fs";
const path="dist/server/wrangler.json";
const config=JSON.parse(fs.readFileSync(path,"utf8"));
const local=JSON.parse(fs.readFileSync("infrastructure/wrangler.jsonc","utf8"));
const db=local.d1_databases.find(item=>item.binding==="DB");
if(!db||db.database_id!=="00000000-0000-4000-8000-000000000000")throw Error("Expected disposable placeholder database ID");
const generated=config.d1_databases||[];
if(!generated.some(item=>item.binding==="DB"))throw Error("Missing DB binding");
config.d1_databases=[...generated.filter(item=>item.binding!=="DB"),{binding:"DB",database_name:db.database_name,database_id:db.database_id}];
config.compatibility_flags=[...new Set(config.compatibility_flags||[])];
delete config.access;
config.vars={...config.vars,LOCAL_DEV_AUTH:"true"};
fs.writeFileSync(path,JSON.stringify(config,null,2));
