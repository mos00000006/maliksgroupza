-- Interbranch requests are not stock movements. Accepted requests generate exactly one submitted transfer.
CREATE TABLE IF NOT EXISTS stock_checker_requests (
 id TEXT PRIMARY KEY, request_number TEXT NOT NULL UNIQUE,
 source_branch TEXT NOT NULL, destination_branch TEXT NOT NULL CHECK(destination_branch<>source_branch),
 status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN ('Submitted','Accepted','Rejected')),
 created_by TEXT NOT NULL, created_at TEXT NOT NULL, notes TEXT NOT NULL,
 reviewed_by TEXT NOT NULL DEFAULT '', reviewed_at TEXT NOT NULL DEFAULT '', decision_note TEXT NOT NULL DEFAULT '',
 dispatched_by TEXT NOT NULL DEFAULT '', dispatched_at TEXT NOT NULL DEFAULT '', dispatch_reference TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS stock_checker_requests_source ON stock_checker_requests(source_branch,created_at DESC);
CREATE INDEX IF NOT EXISTS stock_checker_requests_destination ON stock_checker_requests(destination_branch,created_at DESC);
CREATE TABLE IF NOT EXISTS stock_checker_request_lines (
 request_id TEXT NOT NULL REFERENCES stock_checker_requests(id), catalogue_product_id INTEGER NOT NULL,
 product_code TEXT NOT NULL, product_name TEXT NOT NULL,
 qty_milli INTEGER NOT NULL CHECK(typeof(qty_milli)='integer' AND qty_milli BETWEEN 1 AND 1000000000),
 PRIMARY KEY(request_id,catalogue_product_id)
);
CREATE TRIGGER IF NOT EXISTS stock_checker_requests_guard BEFORE UPDATE ON stock_checker_requests BEGIN
 SELECT CASE WHEN NEW.id<>OLD.id OR NEW.request_number<>OLD.request_number OR NEW.source_branch<>OLD.source_branch OR NEW.destination_branch<>OLD.destination_branch OR NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at OR NEW.notes<>OLD.notes THEN RAISE(ABORT,'Request identity is immutable') END;
 SELECT CASE WHEN NOT (
 (OLD.status='Submitted' AND NEW.status IN ('Accepted','Rejected') AND lower(NEW.reviewed_by)<>lower(OLD.created_by) AND NEW.reviewed_by<>'' AND NEW.reviewed_at<>'' AND NEW.decision_note<>'' AND NEW.dispatched_by='' AND NEW.dispatched_at='' AND NEW.dispatch_reference='')
 OR (OLD.status='Accepted' AND NEW.status='Accepted' AND OLD.dispatched_at='' AND NEW.dispatched_at<>'' AND NEW.dispatched_by<>'' AND NEW.dispatch_reference<>'' AND NEW.reviewed_by=OLD.reviewed_by AND NEW.reviewed_at=OLD.reviewed_at AND NEW.decision_note=OLD.decision_note AND EXISTS(SELECT 1 FROM stock_ops_documents WHERE id=OLD.id AND status='Approved'))
 ) THEN RAISE(ABORT,'Invalid request transition') END;
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_requests_no_delete BEFORE DELETE ON stock_checker_requests BEGIN SELECT RAISE(ABORT,'Request history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_request_lines_no_update BEFORE UPDATE ON stock_checker_request_lines BEGIN SELECT RAISE(ABORT,'Request lines are immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_request_lines_no_delete BEFORE DELETE ON stock_checker_request_lines BEGIN SELECT RAISE(ABORT,'Request lines are immutable'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_request_lines_guard BEFORE INSERT ON stock_checker_request_lines
WHEN NOT EXISTS(SELECT 1 FROM stock_checker_requests WHERE id=NEW.request_id AND status='Submitted') BEGIN SELECT RAISE(ABORT,'Request is closed'); END;
CREATE TRIGGER IF NOT EXISTS stock_checker_accept AFTER UPDATE OF status ON stock_checker_requests
WHEN OLD.status='Submitted' AND NEW.status='Accepted' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stock_checker_request_lines WHERE request_id=NEW.id) THEN RAISE(ABORT,'Request has no items') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stock_checker_request_lines l LEFT JOIN catalogue_products p ON p.id=l.catalogue_product_id AND p.active=1 WHERE l.request_id=NEW.id AND p.id IS NULL) THEN RAISE(ABORT,'Request contains inactive catalogue products') END;
 INSERT INTO stock_ops_documents(id,document_number,client_request_id,kind,branch_name,destination_branch,status,external_reference,notes,created_by,created_at,last_action_by)
 VALUES(NEW.id,'TRF-'||NEW.request_number,NEW.id,'TRANSFER',NEW.source_branch,NEW.destination_branch,'Draft',NEW.request_number,NEW.notes,NEW.reviewed_by,NEW.reviewed_at,NEW.reviewed_by);
 INSERT INTO stock_ops_document_lines(document_id,line_no,catalogue_product_id,product_code,product_name,document_quantity)
 SELECT NEW.id,ROW_NUMBER() OVER(ORDER BY catalogue_product_id),catalogue_product_id,product_code,product_name,qty_milli/1000.0 FROM stock_checker_request_lines WHERE request_id=NEW.id;
 UPDATE stock_ops_documents SET status='Submitted',submitted_at=NEW.reviewed_at,last_action_by=NEW.reviewed_by WHERE id=NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS stock_checker_require_dispatch BEFORE UPDATE OF status ON stock_ops_documents
WHEN NEW.status='Received' AND EXISTS(SELECT 1 FROM stock_checker_requests WHERE id=NEW.id AND dispatched_at='')
BEGIN SELECT RAISE(ABORT,'Record dispatch in Stock Checker before receipt'); END;
