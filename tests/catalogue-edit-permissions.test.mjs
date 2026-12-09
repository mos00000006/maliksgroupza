import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canEditCatalogue, canManageCatalogue } from "../app/api/catalogue/shared.ts";

const member = (role, access_scope = "Assigned workspace") => ({ name: "Test", email: "test@example.invalid", role, access_scope, department: "Test", workspace_access: "[]" });
test("writable catalogue users can edit without being catalogue administrators", () => {
  for (const role of ["Owner / Admin", "Developer / Technical Admin", "Store Manager", "Regional Manager", "Department Manager", "Operations Manager", "Member / Contributor", "Buyer"]) {
    assert.equal(canEditCatalogue(member(role)), true, role);
  }
  assert.equal(canManageCatalogue("test@example.invalid"), false);
});
test("read-only, restricted and unauthenticated identities cannot edit catalogue", () => {
  for (const role of ["Viewer", "Read only", "Human Resource (HR)", "Branch Stock Orders", "Sales / Tills"]) assert.equal(canEditCatalogue(member(role)), false, role);
  assert.equal(canEditCatalogue(member("Store Manager", "Read only")), false);
  assert.equal(canEditCatalogue(null), false);
});
test("catalogue edit access is distinct from add and remove access in API and UI", () => {
  const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const api = read("app/api/catalogue/route.ts");
  const item = read("app/api/catalogue/[id]/route.ts");
  const ui = read("app/catalogue.tsx");
  assert.match(api, /can_edit: canEditCatalogue\(member\)/);
  assert.match(api.split("export async function POST")[1], /canManageCatalogue\(member.email\)/);
  assert.match(item.split("export async function DELETE")[0], /!canEditCatalogue\(member\)/);
  assert.match(item.split("export async function DELETE")[1], /!canManageCatalogue\(member.email\)/);
  assert.match(ui, /editing \? canEdit : canManage/);
  assert.match(ui, /\{canManage && <button className="dangerText"/);
});
