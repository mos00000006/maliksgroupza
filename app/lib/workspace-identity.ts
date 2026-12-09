// Explicit, reviewed spelling variants. Never use fuzzy matching for permission checks.
const groups = [
  ["Active Build Carletonville", "Power Build Carletonville", "Power Build Carltonville", "Active Build Carltonville"],
  ["Power Build Ext 6 / Cosmo City", "Power Build Cosmo City", "Powerbuild Cosmo City"],
  ["Power Build Ext 3 / Jackal Creek", "Power Build Jackal Creek", "Power Build Jackel Creek", "Power Build Ext 3 / Jackel Creek"],
  ["Power Build Roodepoort", "Power Build Roodeport", "Powerbuild Roodepoort"],
  ["Powerbuild Sungate", "Power Build Sungate", "Sungate PowerBuild"],
] as const;

export const workspaceNameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
export function workspaceIdentity(name: string): string {
  const key = workspaceNameKey(name);
  const group = groups.find(names => names.some(value => workspaceNameKey(value) === key));
  return group ? workspaceNameKey(group[0]) : key;
}

export function registeredWorkspaceName(name: string): string {
  const key = workspaceIdentity(name);
  return groups.find(names => workspaceNameKey(names[0]) === key)?.[0] || name.trim().replace(/\s+/g, " ");
}

export type WorkspaceIdentityRow = { name: string; active?: number; type?: string };

export function workspaceDuplicates(name: string, rows: WorkspaceIdentityRow[]) {
  return rows.filter(row => workspaceIdentity(row.name) === workspaceIdentity(name));
}

// Resolve ONLY explicitly submitted names against current registered records.
// Persist the actual database name; never broaden existing access at read time.
export function resolveWorkspaceAssignments(requested: string[], active: WorkspaceIdentityRow[]) {
  const names: string[] = [], invalid: string[] = [];
  for (const name of requested) {
    const matches = workspaceDuplicates(name, active.filter(row => row.active !== 0));
    if (matches.length !== 1) { invalid.push(name); continue; }
    if (!names.includes(matches[0].name)) names.push(matches[0].name);
  }
  return { names, invalid };
}
