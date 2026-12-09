import { env } from "cloudflare:workers";
import { allowedWorkspaces, canWrite, getHubMember } from "../access";
import { registeredWorkspaceName, workspaceDuplicates, workspaceNameKey } from "../../lib/workspace-identity";
const stores = [
  "Power Build Chamdor",
  "Power Build Mohlakeng",
  "Power Build Kagiso Mall",
  "Power Build Midway",
  "Power Build Azaadville",
  "Power Build Munsieville",
  "Power Build Randfontein",
  "Power Build Krugersdorp",
  "Power Build Roodepoort",
  "Power Build Ext 3 / Jackal Creek",
  "Power Build Lanseria",
  "Power Build Kya Sands",
  "Power Build Ext 6 / Cosmo City",
  "Active Build Carletonville",
  "Best Build Nelspruit",
  "Buster Build",
  "Best Build Kanyamazane",
  "Best Build Groblersdal",
  "Best Build Matsulu",
  "Powerbuild Sungate",
];
async function init() {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS workspaces (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,type TEXT NOT NULL,region TEXT NOT NULL DEFAULT 'Unassigned',manager TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL)`,
  ).run();
  const c = await env.DB.prepare(
    "SELECT COUNT(*) count FROM workspaces",
  ).first<{ count: number }>();
  if (!c?.count) {
    const now = new Date().toISOString();
    await env.DB.batch([
      ...stores.map((name) =>
        env.DB.prepare(
          "INSERT INTO workspaces (name,type,region,manager,active,created_at) VALUES (?,?,?,?,1,?)",
        ).bind(name, "Store", "Unassigned", "", now),
      ),
      ...["Power Build Warehouse", "Head Office", "Wholesale Division"].map(
        (name) =>
          env.DB.prepare(
            "INSERT INTO workspaces (name,type,region,manager,active,created_at) VALUES (?,?,?,?,1,?)",
          ).bind(
            name,
            name.includes("Warehouse") ? "DC" : name,
            "Group",
            "",
            now,
          ),
      ),
    ]);
  }
}
export async function GET() {
  await init();
  const member = await getHubMember();
  if (!member) return Response.json({ error: "Hub access is not active." }, { status: 403 });
  const { results } = await env.DB.prepare(
    "SELECT * FROM workspaces WHERE active=1 ORDER BY CASE type WHEN 'Head Office' THEN 0 WHEN 'DC' THEN 1 WHEN 'Wholesale Division' THEN 2 ELSE 3 END,name",
  ).all<Record<string, unknown>>();

  // A Store Manager is assigned through Access / Team Members. Historically the
  // workspace.manager field was only populated when a workspace was created,
  // so adding a Store Manager later did not update Company Workspaces. Resolve
  // the live manager from the team assignment and keep the stored value as a
  // fallback for older/manual workspaces.
  const managerByWorkspace = new Map<string, string>();
  try {
    const { results: managers } = await env.DB.prepare(
      "SELECT name,workspace_access FROM team_members WHERE active=1 AND role='Store Manager' ORDER BY name",
    ).all<{ name: string; workspace_access: string }>();
    for (const manager of managers) {
      let assigned: string[] = [];
      try {
        const parsed = JSON.parse(manager.workspace_access || "[]");
        if (Array.isArray(parsed)) assigned = parsed.map((value) => String(value).trim()).filter(Boolean);
      } catch {
        assigned = [];
      }
      for (const workspaceName of assigned) {
        if (!managerByWorkspace.has(workspaceName.toLowerCase())) {
          managerByWorkspace.set(workspaceName.toLowerCase(), manager.name);
        }
      }
    }
  } catch {
    // Team table may not yet exist during first-time bootstrap. In that case,
    // use the manager value already stored on the workspace record.
  }

  const enriched = results.map((workspace) => ({
    ...workspace,
    manager:
      managerByWorkspace.get(String(workspace.name || "").toLowerCase()) ||
      String(workspace.manager || ""),
  }));
  const allowed = allowedWorkspaces(member);
  return Response.json({
    workspaces: allowed === null ? enriched : enriched.filter((workspace) => allowed.includes(String(workspace.name))),
  });
}
export async function POST(req: Request) {
  await init();
  const member = await getHubMember();
  if (!member || !["Owner / Admin", "Developer / Technical Admin"].includes(member.role) || !canWrite(member))
    return Response.json({ error: "Only an administrator can create a store." }, { status: 403 });
  const p = (await req.json()) as Record<string, string>;
  if (!p.name?.trim())
    return Response.json({ error: "Workspace name required" }, { status: 400 });
  const name = registeredWorkspaceName(p.name);
  if (name.length > 150 || !["Store", "DC", "Head Office", "Wholesale Division"].includes(p.type || "Store"))
    return Response.json({ error: "Enter a valid workspace name and type." }, { status: 400 });
  const { results: existing } = await env.DB.prepare("SELECT name,active FROM workspaces").all<{name:string; active:number}>();
  const duplicates = workspaceDuplicates(name, existing);
  if (duplicates.length)
    return Response.json({ error: `This workspace already exists (${duplicates.map(row => row.name + (row.active === 0 ? " — inactive" : "")).join(", ")}). Review the existing record instead of creating a duplicate.` }, { status: 409 });
  const w = await env.DB.prepare(
    "INSERT INTO workspaces (name,type,region,manager,active,created_at) SELECT ?,?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM workspaces WHERE lower(trim(name))=?) RETURNING *",
  )
    .bind(
      name,
      p.type || "Store",
      p.region || "Unassigned",
      p.manager || "",
      new Date().toISOString(),
      workspaceNameKey(name),
    )
    .first();
  if (!w) return Response.json({error:"The workspace was created by another user. Refresh and use the existing record."}, {status:409});
  return Response.json({ workspace: w }, { status: 201 });
}
