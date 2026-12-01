-- Stock Checker V5: monitoring policy only; never modifies stock balances.
CREATE TABLE IF NOT EXISTS stock_checker_minimums (
 branch_name TEXT NOT NULL,
 catalogue_product_id INTEGER NOT NULL,
 minimum_milli INTEGER CHECK(minimum_milli IS NULL OR (typeof(minimum_milli)='integer' AND minimum_milli BETWEEN 1 AND 1000000000)),
 updated_by TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason))>0),
 PRIMARY KEY(branch_name,catalogue_product_id)
);
CREATE TABLE IF NOT EXISTS stock_checker_minimum_audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 branch_name TEXT NOT NULL,
 catalogue_product_id INTEGER NOT NULL,
 previous_milli INTEGER,
 minimum_milli INTEGER,
 actor_email TEXT NOT NULL,
 changed_at TEXT NOT NULL,
 reason TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS stock_checker_minimum_insert AFTER INSERT ON stock_checker_minimums BEGIN
 INSERT INTO stock_checker_minimum_audit(branch_name,catalogue_product_id,previous_milli,minimum_milli,actor_email,changed_at,reason)
 VALUES(NEW.branch_name,NEW.catalogue_product_id,NULL,NEW.minimum_milli,NEW.updated_by,NEW.updated_at,NEW.reason);
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_minimum_update AFTER UPDATE ON stock_checker_minimums BEGIN
 INSERT INTO stock_checker_minimum_audit(branch_name,catalogue_product_id,previous_milli,minimum_milli,actor_email,changed_at,reason)
 VALUES(NEW.branch_name,NEW.catalogue_product_id,OLD.minimum_milli,NEW.minimum_milli,NEW.updated_by,NEW.updated_at,NEW.reason);
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_minimum_no_delete BEFORE DELETE ON stock_checker_minimums BEGIN SELECT RAISE(ABORT,'Disable minimum instead of deleting'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_minimum_audit_no_update BEFORE UPDATE ON stock_checker_minimum_audit BEGIN SELECT RAISE(ABORT,'Minimum history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_minimum_audit_no_delete BEFORE DELETE ON stock_checker_minimum_audit BEGIN SELECT RAISE(ABORT,'Minimum history is immutable'); END;
