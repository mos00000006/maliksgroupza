-- V11: operational checks, planned cycle counts and investigations. No ledger posting.
CREATE TABLE IF NOT EXISTS stock_checker_work (
 id TEXT PRIMARY KEY, branch_name TEXT NOT NULL, department TEXT NOT NULL COLLATE NOCASE CHECK(length(department) BETWEEN 1 AND 100),
 kind TEXT NOT NULL CHECK(kind IN ('Daily','Cycle count','Investigation','Corrective action','Requisition follow-up')),
 check_key TEXT NOT NULL DEFAULT '', title TEXT NOT NULL CHECK(length(title) BETWEEN 4 AND 200),
 due_date TEXT NOT NULL CHECK(length(due_date)=10), assignee TEXT NOT NULL COLLATE NOCASE,
 status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Submitted','Verified','Cancelled')),
 version INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
 last_actor TEXT NOT NULL COLLATE NOCASE, last_at TEXT NOT NULL, last_note TEXT NOT NULL,
 evidence TEXT NOT NULL DEFAULT '', submitted_by TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
 CHECK((kind='Daily' AND check_key IN ('availability','replenishment','accuracy','exceptions')) OR (kind<>'Daily' AND check_key=''))
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_checker_daily_once ON stock_checker_work(branch_name,department,due_date,check_key) WHERE kind='Daily';
CREATE UNIQUE INDEX IF NOT EXISTS stock_checker_cycle_once ON stock_checker_work(branch_name,evidence COLLATE NOCASE) WHERE kind='Cycle count' AND status IN ('Submitted','Verified');
CREATE INDEX IF NOT EXISTS stock_checker_work_branch_date ON stock_checker_work(branch_name,due_date,status);
CREATE INDEX IF NOT EXISTS stock_checker_work_assignee ON stock_checker_work(assignee,branch_name,due_date);
CREATE TABLE IF NOT EXISTS stock_checker_work_audit (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, work_id TEXT NOT NULL REFERENCES stock_checker_work(id), version INTEGER NOT NULL,
 status TEXT NOT NULL, assignee TEXT NOT NULL, actor TEXT NOT NULL, at TEXT NOT NULL, note TEXT NOT NULL, evidence TEXT NOT NULL,
 UNIQUE(work_id,version)
);
CREATE TRIGGER IF NOT EXISTS stock_checker_work_create_audit AFTER INSERT ON stock_checker_work BEGIN
 INSERT INTO stock_checker_work_audit(work_id,version,status,assignee,actor,at,note,evidence) VALUES(NEW.id,NEW.version,NEW.status,NEW.assignee,NEW.last_actor,NEW.last_at,NEW.last_note,NEW.evidence);
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_work_guard BEFORE UPDATE ON stock_checker_work WHEN
 NEW.id<>OLD.id OR NEW.branch_name<>OLD.branch_name OR NEW.department<>OLD.department OR NEW.kind<>OLD.kind OR NEW.check_key<>OLD.check_key OR NEW.title<>OLD.title OR NEW.due_date<>OLD.due_date OR NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at OR NEW.version<>OLD.version+1 OR
 NOT ((OLD.status='Pending' AND NEW.status='Submitted' AND NEW.assignee=OLD.assignee AND NEW.last_actor=OLD.assignee AND NEW.submitted_by=NEW.last_actor AND length(trim(NEW.evidence))>=4) OR
 (OLD.status='Submitted' AND NEW.status='Verified' AND NEW.assignee=OLD.assignee AND NEW.last_actor<>OLD.assignee AND NEW.last_actor<>OLD.submitted_by AND NEW.evidence=OLD.evidence) OR
 (OLD.status='Submitted' AND NEW.status='Pending' AND NEW.assignee=OLD.assignee AND NEW.last_actor<>OLD.submitted_by) OR
 (OLD.status='Pending' AND NEW.status='Cancelled' AND NEW.assignee=OLD.assignee) OR
 (OLD.status='Pending' AND NEW.status='Pending' AND NEW.assignee<>OLD.assignee))
BEGIN SELECT RAISE(ABORT,'Invalid stock work transition'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_work_update_audit AFTER UPDATE ON stock_checker_work BEGIN
 INSERT INTO stock_checker_work_audit(work_id,version,status,assignee,actor,at,note,evidence) VALUES(NEW.id,NEW.version,NEW.status,NEW.assignee,NEW.last_actor,NEW.last_at,NEW.last_note,NEW.evidence);
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_work_no_delete BEFORE DELETE ON stock_checker_work BEGIN SELECT RAISE(ABORT,'Stock work retained'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_work_audit_no_update BEFORE UPDATE ON stock_checker_work_audit BEGIN SELECT RAISE(ABORT,'Stock work audit immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_work_audit_no_delete BEFORE DELETE ON stock_checker_work_audit BEGIN SELECT RAISE(ABORT,'Stock work audit immutable'); END;
