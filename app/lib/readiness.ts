import { workspaceIdentity } from "./workspace-identity";

export const expectedPoBranches = [
  "Active Build Carletonville", "Best Build Groblersdal", "Best Build Kanyamazane", "Best Build Matsulu",
  "Best Build Nelspruit", "Buster Build", "Power Build Azaadville", "Power Build Chamdor",
  "Power Build Ext 3 / Jackal Creek", "Power Build Ext 6 / Cosmo City", "Power Build Kagiso Mall",
  "Power Build Krugersdorp", "Power Build Lanseria", "Power Build Midway", "Power Build Mohlakeng",
  "Power Build Munsieville", "Power Build Randfontein", "Power Build Roodepoort", "Powerbuild Sungate",
] as const;
export type ReadinessStatus = "pass" | "attention" | "unverified";
export type ReadinessCheck = { name: string; status: ReadinessStatus; detail: string };
export type BranchRow = {name:string; type:string; active:number};
export function inspectPoScope(rows: BranchRow[], configured: string[]) {
  // The API matches actual stored names, not aliases. Aliases identify diagnostic candidates only.
  const active = rows.filter(row => Number(row.active) === 1 && row.type === "Store");
  const key = (name:string) => name.trim().toLowerCase();
  const expected = expectedPoBranches.map(name => {
    const matches = active.filter(row => workspaceIdentity(row.name) === workspaceIdentity(name));
    return { expected: name, registered: matches.map(row => row.name), authorized: matches.length === 1 && configured.some(value => key(value) === key(matches[0].name)) };
  });
  const duplicates = expected.filter(row => row.registered.length > 1).map(row => row.expected);
  const missing = expected.filter(row => !row.registered.length).map(row => row.expected);
  const unauthorized = expected.filter(row => row.registered.length === 1 && !row.authorized).map(row => row.registered[0]);
  const extraConfigured = configured.filter(name => !expected.some(row => row.registered.length === 1 && key(row.registered[0]) === key(name)));
  return {expected, duplicates, missing, unauthorized, extraConfigured, authorizedCount:expected.filter(row => row.authorized).length};
}
export function snapshotState(size: number, object: {size:number} | null): ReadinessCheck {
  return {name:"Latest snapshot object",status:object && size > 0 && object.size === size ? "pass":"attention",detail:object && size > 0 && object.size === size ? "R2 object exists and size matches the register. Contents and restoration are NOT verified." : "Latest snapshot is missing or its size does not match. Review Backups."};
}
export function duplicatesOfActiveBranches(rows:BranchRow[]) {
  const byIdentity = new Map<string,string[]>();
  for (const row of rows.filter(row => Number(row.active) === 1 && row.type === "Store")) {
    const key = workspaceIdentity(row.name), names = byIdentity.get(key) || [];
    names.push(row.name); byIdentity.set(key,names);
  }
  return [...byIdentity.values()].filter(names => names.length>1);
}
