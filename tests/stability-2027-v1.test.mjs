import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { executiveSources, readExecutiveSource } from "../app/lib/executive-data.ts";

const signal = new AbortController().signal;
const source = executiveSources.find(s => s.key === "pnl");
test("executive source distinguishes actual empty report data from an outage", async () => {
  const good = await readExecutiveSource(source, signal, async () => Response.json({ reports: [] }));
  assert.deepEqual(good.data, { reports: [] });
  for (const response of [Response.json({ error: "denied" }, { status: 403 }), Response.json({ error: "outage" }, { status: 503 }), Response.json({}), new Response("<html>Login</html>")]) {
    const result = await readExecutiveSource(source, signal, async () => response);
    assert.equal(result.data, null);
    assert.ok(result.reason);
  }
  assert.equal((await readExecutiveSource(source, signal, async () => { throw Error("network"); })).data, null);
});
test("store control summary must contain actual numeric values", async () => {
  const controls = executiveSources.find(s => s.key === "controls");
  assert.equal((await readExecutiveSource(controls, signal, async () => Response.json({ ranking: [], summary: {} }))).data, null);
  assert.ok((await readExecutiveSource(controls, signal, async () => Response.json({ ranking: [], summary: { stores: 0, auditedStores: 0, todayChecklists: 0, overdueCorrectives: 0, averageScore: 0 } }))).data);
});
test("dashboard gates financial figures and alerts on source availability", () => {
  const ui = readFileSync(new URL("../app/executive-overview.tsx", import.meta.url), "utf8");
  assert.match(ui, /financeReady = ready\("pnl"\) && ready\("workspaces"\) && monthReports.length > 0/);
  assert.match(ui, /Not a complete group total/);
  assert.match(ui, /alertsComplete && !alerts.length/);
  assert.match(ui, /ready\("controls"\) && controlsRated/);
  assert.match(ui, /Retry data sources/);
});
test("catalogue update uses original editor timestamp and atomic stale-write guard", () => {
  const route = readFileSync(new URL("../app/api/catalogue/[id]/route.ts", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../app/catalogue.tsx", import.meta.url), "utf8");
  assert.match(ui, /form.append\("expected_updated_at", editing.updated_at\)/);
  assert.match(route, /expectedUpdatedAt !== String\(existing.updated_at/);
  const sql = route.match(/`UPDATE catalogue_products SET[\s\S]*?RETURNING \*`/)[0].slice(1,-1);
  assert.match(sql, /WHERE id=\? AND active=1 AND updated_at=\?/);
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE catalogue_products (id INTEGER PRIMARY KEY, code TEXT,name TEXT,description TEXT,category TEXT,image_name TEXT,image_type TEXT,image_size INTEGER,image_key TEXT,updated_by TEXT,updated_at TEXT,active INTEGER); INSERT INTO catalogue_products (id,updated_at,active) VALUES (1,'old',1)");
  const update = db.prepare(sql);
  const values = (name,version,expected) => ["SKU",name,"desc","General","","",0,"","actor",version,1,expected];
  assert.equal(update.get(...values("first","new","old")).name,"first");
  assert.equal(update.get(...values("stale","later","old")),undefined);
  db.exec("UPDATE catalogue_products SET active=0 WHERE id=1");
  assert.equal(update.get(...values("removed","later","new")),undefined);
  db.close();
});
