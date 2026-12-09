import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workspaceIdentity, registeredWorkspaceName, workspaceDuplicates, resolveWorkspaceAssignments } from "../app/lib/workspace-identity.ts";

test("reviewed branch spellings identify the existing branch without fuzzy matching", () => {
  for (const [alias, canonical] of [
    ["Power Build Carltonville", "Active Build Carletonville"],
    ["Power Build Jackel Creek", "Power Build Ext 3 / Jackal Creek"],
    ["Power Build Roodeport", "Power Build Roodepoort"],
    ["Power Build Cosmo City", "Power Build Ext 6 / Cosmo City"],
    ["Power Build Sungate", "Powerbuild Sungate"],
  ]) {
    assert.equal(workspaceIdentity(alias), workspaceIdentity(canonical));
    assert.equal(registeredWorkspaceName(alias), canonical);
  }
  assert.notEqual(workspaceIdentity("Power Build Chamdor"), workspaceIdentity("Power Build Mohlakeng"));
  assert.notEqual(workspaceIdentity("Power Build Jackal"), workspaceIdentity("Power Build Ext 3 / Jackal Creek"));
});
test("inactive records still block duplicate workspace creation", () => {
  assert.equal(workspaceDuplicates("Power Build Carltonville", [{name:"Active Build Carletonville",active:0}]).length, 1);
  assert.equal(workspaceDuplicates(" power  build midway ", [{name:"Power Build Midway",active:1}]).length, 1);
});
test("assignment resolution persists real active names, rejects ambiguous and unknown identities", () => {
  const active = [{name:"Power Build Ext 6 / Cosmo City"},{name:"Power Build Roodepoort"},{name:"Power Build Midway",active:0}];
  assert.deepEqual(resolveWorkspaceAssignments(["Power Build Cosmo City","Power Build Roodeport","Power Build Midway"],active),{names:["Power Build Ext 6 / Cosmo City","Power Build Roodepoort"],invalid:["Power Build Midway"]});
  assert.deepEqual(resolveWorkspaceAssignments(["Power Build Cosmo City"], [...active,{name:"Power Build Cosmo City"}]),{names:[],invalid:["Power Build Cosmo City"]});
  assert.deepEqual(resolveWorkspaceAssignments(["Power Build Chamdor"],active),{names:[],invalid:["Power Build Chamdor"]});
});
test("workspace and team routes enforce duplicate and assignment checks", () => {
  const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const work = read("app/api/workspaces/route.ts"), team = read("app/api/team/route.ts");
  assert.match(work, /SELECT name,active FROM workspaces/);
  assert.match(work, /workspaceDuplicates\(name, existing\)/);
  assert.match(work, /WHERE NOT EXISTS \(SELECT 1 FROM workspaces/);
  assert.equal((team.match(/resolvedWorkspaces.invalid.length/g)||[]).length,2);
  assert.equal((team.match(/validWorkspaces.length !== 1/g)||[]).length,2);
  assert.equal((team.match(/The Hub owner must retain owner-level access/g)||[]).length,2);
  assert.match(work, /"Powerbuild Sungate"/);
});
