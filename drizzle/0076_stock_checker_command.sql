-- Stock Controller V10: management reference costs and saved purchasing scenarios.
-- These are not accounting valuations or changes to the inventory ledger.
CREATE TABLE IF NOT EXISTS stock_checker_cost_history (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, branch_name TEXT NOT NULL, product_id INTEGER NOT NULL,
 unit_cost_cents INTEGER NOT NULL CHECK(unit_cost_cents BETWEEN 0 AND 100000000),
 reference TEXT NOT NULL CHECK(length(reference) BETWEEN 4 AND 160), created_by TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS stock_checker_cost_lookup ON stock_checker_cost_history(branch_name,product_id,seq DESC);
CREATE TRIGGER IF NOT EXISTS stock_checker_cost_no_update BEFORE UPDATE ON stock_checker_cost_history BEGIN SELECT RAISE(ABORT,'Cost history immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_cost_no_delete BEFORE DELETE ON stock_checker_cost_history BEGIN SELECT RAISE(ABORT,'Cost history immutable'); END;
CREATE TABLE IF NOT EXISTS stock_checker_policy_history (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, branch_name TEXT NOT NULL, supplier TEXT NOT NULL COLLATE NOCASE,
 lead_days INTEGER NOT NULL CHECK(lead_days BETWEEN 0 AND 365), safety_days INTEGER NOT NULL CHECK(safety_days BETWEEN 0 AND 365),
 review_days INTEGER NOT NULL CHECK(review_days BETWEEN 1 AND 365), pack INTEGER NOT NULL CHECK(pack BETWEEN 1 AND 100000),
 reference TEXT NOT NULL CHECK(length(reference) BETWEEN 4 AND 160), created_by TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS stock_checker_policy_lookup ON stock_checker_policy_history(branch_name,supplier,seq DESC);
CREATE TRIGGER IF NOT EXISTS stock_checker_policy_no_update BEFORE UPDATE ON stock_checker_policy_history BEGIN SELECT RAISE(ABORT,'Policy history immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_policy_no_delete BEFORE DELETE ON stock_checker_policy_history BEGIN SELECT RAISE(ABORT,'Policy history immutable'); END;
