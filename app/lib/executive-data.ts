export const executiveSources = [
  { key: "pnl", title: "Financials & P&L", url: "/api/pnl", array: "reports" },
  { key: "wholesale", title: "Wholesale opportunities", url: "/api/wholesale", array: "opportunities" },
  { key: "visits", title: "Wholesale visits", url: "/api/wholesale/visits", array: "visits" },
  { key: "developments", title: "Developments", url: "/api/developments", array: "projects" },
  { key: "sops", title: "SOP & Manuals", url: "/api/sops", array: "documents" },
  { key: "controls", title: "Store controls", url: "/api/store-controls", array: "ranking" },
  { key: "tasks", title: "Tasks", url: "/api/tasks", array: "tasks" },
  { key: "workspaces", title: "Company workspaces", url: "/api/workspaces", array: "workspaces" },
] as const;

export type ExecutiveSource = typeof executiveSources[number];
export type ExecutiveSourceResult = {
  source: ExecutiveSource;
  data: Record<string, unknown> | null;
  reason: string;
};

export async function readExecutiveSource(
  source: ExecutiveSource,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<ExecutiveSourceResult> {
  try {
    const response = await request(source.url, { signal, cache: "no-store" });
    if (!response.ok) return { source, data: null, reason: response.status === 403 || response.status === 401 ? "Access unavailable" : "Request failed (" + response.status + ")" };
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data))
      return { source, data: null, reason: "Invalid response" };
    const body = data as Record<string, unknown>;
    const rows = body[source.array];
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== "object" || Array.isArray(row)))
      return { source, data: null, reason: "Invalid response" };
    if (source.key === "controls") {
      const summary = body.summary;
      if (!summary || typeof summary !== "object" || !["stores", "auditedStores", "todayChecklists", "overdueCorrectives", "averageScore"].every(k => typeof (summary as Record<string, unknown>)[k] === "number" && Number.isFinite((summary as Record<string, number>)[k])))
        return { source, data: null, reason: "Invalid store-control summary" };
    }
    return { source, data: body, reason: "" };
  } catch {
    return { source, data: null, reason: signal.aborted ? "Request timed out or cancelled" : "Connection or response error" };
  }
}
