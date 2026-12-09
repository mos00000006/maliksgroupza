-- Independent staging for externally supplied Touch365 daily reporting snapshots.
CREATE TABLE IF NOT EXISTS bi_touch365_connections (
  branch_id INTEGER PRIMARY KEY REFERENCES workspaces(id),
  source_id TEXT NOT NULL COLLATE NOCASE UNIQUE,
  token_hash TEXT NOT NULL CHECK(length(token_hash)=64),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bi_touch365_daily_stage (
  branch_id INTEGER NOT NULL REFERENCES bi_touch365_connections(branch_id),
  trading_date TEXT NOT NULL,
  source_as_of TEXT NOT NULL,
  turnover_ex_vat_cents INTEGER NOT NULL,
  cost_of_sales_cents INTEGER NOT NULL,
  invoice_count INTEGER NOT NULL CHECK(invoice_count>=0),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
  received_at TEXT NOT NULL,
  PRIMARY KEY(branch_id,trading_date,source_as_of)
);
CREATE INDEX IF NOT EXISTS bi_touch365_stage_received ON bi_touch365_daily_stage(branch_id,received_at DESC);
CREATE TABLE IF NOT EXISTS bi_touch365_connection_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('register','rotate','revoke')),
  actor TEXT NOT NULL,
  changed_at TEXT NOT NULL
);
